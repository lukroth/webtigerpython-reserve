import { createWorkingDir, mountFS, syncFS } from "@/file_system/fs_worker";
import pythonPackageUrl from "@/python/python_package.tar.gz?url";
import { AudioWorkerAPI } from "@/sound/fakeAudioContext";
import {
  borderFill,
  injectWorker,
  takeScreenshot,
} from "@/ui/CanvasTabs/gpanel/gpanel";
import * as Comlink from "comlink";
import * as PIXI from "pixi.js";
import { PyodideInterface } from "pyodide";
import {
  loadPyodideAndPackage,
  makeRunnerCallback,
  pyodideExpose,
  PyodideFatalErrorReloader,
} from "pyodide-worker-runner";

PIXI.DOMAdapter.set(PIXI.WebWorkerAdapter);

let runner: any;
let WTPSessionID: string;
let idbfsMounted = false;

function createMissingDirsForFile(pyodide: PyodideInterface, filePath: string) {
  let parent = pyodide.PATH.dirname(filePath);
  // @ts-ignore
  if (!pyodide.FS.analyzePath(parent).exists) {
    createMissingDirsForFile(pyodide, parent);
    // @ts-ignore
    pyodide.FS.mkdir(parent);
  }
}

async function eagerLoadAsset(
  pyodide: PyodideInterface,
  assetSourceUrl: string,
  assetTargetPath: string,
) {
  let response = await fetch(assetSourceUrl);
  let buffer = new Uint8Array(await response.arrayBuffer());
  createMissingDirsForFile(pyodide, assetTargetPath);
  pyodide.FS.writeFile(assetTargetPath, buffer);
}

async function lazyLoadAsset(
  pyodide: PyodideInterface,
  assetSourceUrl: string,
  assetTargetPath: string,
) {
  let parent = pyodide.PATH.dirname(assetTargetPath);
  let filename = pyodide.PATH.basename(assetTargetPath);
  createMissingDirsForFile(pyodide, assetTargetPath);
  // @ts-ignore
  pyodide.FS.createLazyFile(parent, filename, assetSourceUrl, true, false);
}

// This is the reloader that will be used to reload Pyodide and assets in case of a fatal error
const reloader = new PyodideFatalErrorReloader(async () => {
  const pyodide = await loadPyodideAndPackage({
    url: pythonPackageUrl,
    format: "tar",
  });

  let assets_source_dir = "/assets/pygame_assets/";
  let assets_target_dir = "/home/pyodide/" + WTPSessionID + "/";
  createWorkingDir(pyodide, WTPSessionID);
  //get list of available assets
  let assets_file = await fetch(
    pyodide.PATH.join(assets_source_dir, "available_assets.json"),
  );
  let assets = await assets_file.json();

  let asset_loading_mode = "lazy";
  // load all assets
  for (let asset of assets) {
    // fix for windows, which uses forward slashes for the file tree
    asset = asset.replace("\\", "/");
    let current_asset_source_path = pyodide.PATH.join(assets_source_dir, asset);
    let current_asset_target_path = pyodide.PATH.join(assets_target_dir, asset);
    if (asset_loading_mode === "eager")
      await eagerLoadAsset(
        pyodide,
        current_asset_source_path,
        current_asset_target_path,
      );
    else if (asset_loading_mode === "lazy")
      await lazyLoadAsset(
        pyodide,
        current_asset_source_path,
        current_asset_target_path,
      );
    else throw Error("Invalid asset loading mode");
  }

  return pyodide;
});

async function initPyodideRunner(_WTPSessionID: string) {
  const start = Date.now();
  WTPSessionID = _WTPSessionID;
  await reloader.withPyodide(async (pyodide: PyodideInterface) => {
    pyodide.registerJsModule("PIXI", { ...PIXI });
    pyodide.registerJsModule("gpanel_js", {
      borderFill,
      takeScreenshot,
    });
    await pyodide.loadPackage("micropip");
    runner = pyodide.pyimport("runner");
  });
  const end = Date.now();
  console.log(`pyodide loading time: ${end - start} ms`);
}

async function initCanvas(
  canvas: OffscreenCanvas,
  size: [number, number],
  timestamp: string,
) {
  await reloader.withPyodide(async (pyodide: PyodideInterface) => {
    injectWorker(pyodide, canvas, timestamp);
    runner = pyodide.pyimport("runner");
    await pyodide.runPython(
      "from gpanel import resize\nresize(" + Math.min(size[0], size[1]) + ")",
    );
  });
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
    if (flags.multiFiles) {
      if (!idbfsMounted) {
        await mountFS(pyodide);
        idbfsMounted = true;
      }
      await syncFS(pyodide, true);
    }
    runner = pyodide.pyimport("runner");
    runner.set_callback(callback);

    //load packages if needed
    await pyodide.loadPackagesFromImports(code);
    if (code.includes("database1")) {
      await pyodide.loadPackage("sqlite3");
    }
    await runner.run_async(code, flags);
    if (flags.multiFiles && flags.multiFiles == true) {
      await syncFS(pyodide, false);
    }
  });
});

Comlink.expose({
  runCode,
  initPyodideRunner,
  initCanvas,
  AudioWorkerAPI,
});
