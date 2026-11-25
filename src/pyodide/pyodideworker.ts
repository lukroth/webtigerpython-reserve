import type { FileWorkerSyncApi } from "@/file_system/fileWorker";
import { loadAssets } from "@/pyodide/jythonAssets";
import { mountFileWorkerFS } from "@/file_system/fileWorkerFS";
import pythonPackageUrl from "@/python/python_package.tar.gz?url";
import { replaceTPloops } from "@/TigerPythonUtils";
import { borderFill, takeScreenshot } from "@/ui/CanvasTabs/gpanel/gpanel";
import { AnimatedGIF } from "@pixi/gif";
import * as Comlink from "comlink";
import { codeToKeyCodeMapping } from "keytrack";
import * as PIXI from "pixi.js";
import { loadPyodide, PyodideInterface } from "pyodide";
import {
  loadPyodideAndPackage,
  makeRunnerCallback,
  pyodideExpose,
  PyodideFatalErrorReloader,
} from "pyodide-worker-runner";
import type { Remote } from "synclink";
import type { HostBridgehead } from "./host_bridge/host";
import { WorkerBridgehead } from "./host_bridge/worker";

PIXI.DOMAdapter.set(PIXI.WebWorkerAdapter);

let runner: any;
let WTPSessionID: string;
let sharedFsMounted = false;
const workerBridgehead = new WorkerBridgehead();
const isElectron =
  typeof process !== "undefined" &&
  typeof process.versions === "object" &&
  !!process.versions.electron;
// Packaged Electron serves the app from a custom protocol, where the absolute
// "/pyodide/" of the web build does not resolve.
const PYODIDE_INDEX_URL = isElectron
  ? new URL("../pyodide/", import.meta.url).toString()
  : "/pyodide/";

/**
 * Creates a working directory in the Pyodide file system and changes the
 * current working directory to it - this is the path SharedFS later gets
 * mounted at (see mountFileWorkerFS/initFSWorker below).
 * @param pyodide
 * @param workDir the working directory name, typically the session ID
 */
function createWorkingDir(pyodide: PyodideInterface, workDir: string) {
  // @ts-ignore
  pyodide.FS.mkdir(workDir);
  pyodide.runPython(`import os \nos.chdir('${workDir}')`);
}

/**
 * Evicts cached user modules from sys.modules so that edited files are
 * reloaded on the next import. Only needed in vanilla Python mode - TigerPython
 * mode handles cleanup via the import hook.
 * @param pyodide
 */
async function clearPythonModuleCache(pyodide: PyodideInterface) {
  const clearCacheCode = `
import sys
import os

current_dir = os.getcwd()
modules_to_remove = [
    name for name, mod in list(sys.modules.items())
    if mod is not None
    and getattr(mod, '__file__', None) is not None
    and os.path.commonpath([current_dir, mod.__file__]) == current_dir
]
for name in modules_to_remove:
    sys.modules.pop(name, None)
len(modules_to_remove)
`;

  const start = Date.now();
  const removedCount = pyodide.runPython(clearCacheCode);
  console.log(
    `[clearPythonModuleCache] Cleared ${removedCount} module(s) in ${Date.now() - start} ms`,
  );
}

// The main thread hands us one end of a MessageChannel whose other end went
// to the file worker, right after this worker is created (see
// pyodideStore.ts). Resolves once that port arrives so initFSWorker() can
// wait for it instead of racing it.
let resolveFileWorkerProxy: (proxy: Remote<FileWorkerSyncApi>) => void;
const fileWorkerProxyPromise = new Promise<Remote<FileWorkerSyncApi>>(
  (resolve) => {
    resolveFileWorkerProxy = resolve;
  },
);
self.addEventListener("message", async (ev: MessageEvent) => {
  if (ev.data?.__sharedFsPort) {
    const Synclink = await import("synclink");
    resolveFileWorkerProxy(
      Synclink.wrap<FileWorkerSyncApi>(ev.data.port as MessagePort),
    );
  } else if (ev.data?.__sharedFsRequestPort) {
    // Fallback path for when crossOriginIsolated isn't available - see
    // fileWorkerSyncMessageProxy.ts. The proxy it returns duck-types
    // Remote<FileWorkerSyncApi> closely enough (every call site here already
    // does `(proxy.op(args) as any).syncify()`) that nothing downstream of
    // fileWorkerProxyPromise needs to know which path was taken.
    const { makeSyncMessageProxy } = await import(
      "@/file_system/fileWorkerSyncMessageProxy"
    );
    resolveFileWorkerProxy(
      makeSyncMessageProxy(
        ev.data.port as MessagePort,
        ev.data.channel,
      ) as Remote<FileWorkerSyncApi>,
    );
  }
});

// This is the reloader that will be used to reload Pyodide and assets in case of a fatal error
const reloader = new PyodideFatalErrorReloader(async () => {
  const pyodide = await loadPyodideAndPackage(
    {
      url: pythonPackageUrl,
      format: "tar",
    },
    () =>
      loadPyodide({
        indexURL: PYODIDE_INDEX_URL,
      }),
  );

  // Create session directory and set as working directory
  createWorkingDir(pyodide, WTPSessionID);
  loadAssets(pyodide);
  return pyodide;
});

async function initPyodideRunner(
  _WTPSessionID: string,
  hostBridgehead: Comlink.Remote<HostBridgehead>,
) {
  const start = Date.now();
  WTPSessionID = _WTPSessionID;
  await reloader.withPyodide(async (pyodide: PyodideInterface) => {
    pyodide.registerJsModule("PIXI", { ...PIXI });
    pyodide.registerJsModule("gpanel_js", {
      codeToKeyCodeMapping,
      borderFill,
      takeScreenshot,
      AnimatedGIF,
    });
    pyodide.registerJsModule("TigerPythonJs", { replaceTPloops });
    workerBridgehead.init(pyodide, hostBridgehead);
    workerBridgehead.registerAsPyModule();
    await pyodide.loadPackage("micropip");
    runner = pyodide.pyimport("runner");
  });
  const end = Date.now();
  console.log(`pyodide loading time: ${end - start} ms`);
}

async function initFSWorker() {
  const start = Date.now();

  const proxy = await fileWorkerProxyPromise;
  // Firefox can hold back the first message on a freshly transferred port
  // until this worker's event loop runs again, so a blocking .syncify() call
  // right away waits forever. Awaiting the proxy call directly (no .syncify())
  // goes through Synclink's plain async round trip instead, letting the port
  // settle first. (In the non-isolated sync-message fallback this is already
  // a blocking XHR either way, so it's just one harmless extra round trip there.)
  await proxy.lstatPath("");
  await reloader.withPyodide(async (pyodide: PyodideInterface) => {
    if (!sharedFsMounted) {
      console.log("[initFSWorker] Mounting shared filesystem...");
      mountFileWorkerFS(pyodide, proxy);
      sharedFsMounted = true;
    }
  });
  const end = Date.now();
  console.log(`fs init time: ${end - start} ms`);
}

const runCode = pyodideExpose(async function runCode(
  extras: any,
  code: string,
  flags: Record<string, any>,
  updateOutput: (text: Array<Object>) => void,
  handleInput: (prompt: string, type?: string) => Promise<void>,
  handleMain: (type: string, data: unknown) => Promise<void>,
) {
  const callback = makeRunnerCallback(extras, {
    output: (outputText: Array<Object>) => updateOutput(outputText),
    input(prompt: string) {
      handleInput(prompt);
    },
    other: (type: string, data: unknown) => {
      handleMain(type, structuredClone(data));
      return extras.readMessage();
    },
  });

  return await reloader.withPyodide(async (pyodide: PyodideInterface) => {
    if (extras.interruptBuffer) {
      pyodide?.setInterruptBuffer(extras.interruptBuffer);
    }

    const prepStart = Date.now();

    // Scan all workspace .py files (used for [AssetLoader] and [loadPackagesFromImports])
    let allCodeToScan = code;
    let pythonFilesContent: Record<string, string> = { "main.py": code };

    if (sharedFsMounted) {
      try {
        const proxy = await fileWorkerProxyPromise;
        pythonFilesContent = await proxy.getAllPythonFilesFS();
        for (const content of Object.values(pythonFilesContent)) {
          allCodeToScan += "\n" + content;
        }
      } catch (err) {
        console.warn(
          "[Asset Loader] Error reading workspace Python files:",
          err,
        );
      }
    }

    // Runner setup: ensure micropip is available, re-import the runner module, attach per-run callbacks
    await pyodide.loadPackage("micropip");
    runner = pyodide.pyimport("runner");
    runner.set_callback(callback);

    // Module cache clear: only needed in vanilla Python mode (TigerPython mode cleans up via the import hook)
    if (flags.vanillaPython) {
      await clearPythonModuleCache(pyodide);
    }

    // Load packages required by user code (scans all workspace files to catch imports in user modules)
    const pkgStart = Date.now();
    const codeToScan = replaceTPloops(allCodeToScan);
    const pyodidepy = pyodide.pyimport("pyodide");
    const imports: string[] = pyodidepy.code.find_imports(codeToScan).copy();
    // Maps import names to package names (sklearn -> scikit-learn)
    try {
      await pyodide.loadPackagesFromImports(codeToScan, {
        checkIntegrity: false,
        messageCallback: () => {},
        errorCallback: (msg: string) => console.warn("[runCode]", msg),
      });
    } catch (e) {
      console.warn("[runCode] Loading packages failed:", e);
    }
    flags.imports = imports;
    console.log(`[runCode] Packages loaded in ${Date.now() - pkgStart} ms`);

    console.log(
      `[runCode] Pre-run preparation complete in ${Date.now() - prepStart} ms`,
    );

    // CORE RUN FUNCTION
    await runner.run_async(code, pythonFilesContent, flags);
  });
});

Comlink.expose({
  runCode,
  initPyodideRunner,
  initFSWorker,
  workerBridgehead,
});
