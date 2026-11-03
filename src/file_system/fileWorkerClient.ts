import type { FileWorkerApi } from "@/file_system/fileWorker";
import * as Comlink from "comlink";

/**
 * Payload of the `files-fs-changed` window event. `changedFiles` is the
 * full batch of paths affected by one logical file-worker operation (e.g.
 * a rename touches two paths, a bulk clear touches none specifically) -
 * consumers that only care "did anything change" (the file tree) can
 * ignore it; consumers that care about one specific path (the editor
 * refreshing its currently-open file) check membership once per event
 * instead of the event firing once per path. It's `undefined` when a
 * caller triggers a refresh without knowing the exact affected set (see
 * `triggerFileSystemUpdate` in `fs_main.ts`) - treat that as "anything
 * might have changed", not "nothing changed".
 */
export type FilesChangedDetail = { changedFiles?: string[] };

let fileWorker: Worker | null = null;
let remote: Comlink.Remote<FileWorkerApi> | null = null;
let initPromise: Promise<Comlink.Remote<FileWorkerApi>> | null = null;

const ENCRYPTION_KEY_STORAGE_KEY = "fsEncryptionKey";

// The file worker can't read sessionStorage itself (dedicated Workers only
// get WorkerGlobalScope APIs - indexedDB and crypto.subtle, not
// sessionStorage/localStorage), so the key lives here on the main thread
// and is handed to the worker as an init() argument instead.
async function getOrCreateEncryptionKeyBase64(): Promise<string> {
  const existing = sessionStorage.getItem(ENCRYPTION_KEY_STORAGE_KEY);
  if (existing) return existing;
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
  let binary = "";
  for (let i = 0; i < raw.length; i++) binary += String.fromCharCode(raw[i]);
  const base64 = btoa(binary);
  sessionStorage.setItem(ENCRYPTION_KEY_STORAGE_KEY, base64);
  return base64;
}

/**
 * The one place the (one per tab) file worker actually gets created -
 * called only from `appStateStore.ts`'s `initFileSystem()`. Deliberately
 * separate from `getFileWorkerRemote()` below: every other call site in the
 * app only ever wants to *use* an already-running file worker, never to
 * accidentally spin one up as a side effect of forgetting an
 * guard. Idempotent/safe to call repeatedly - creation only happens once.
 */
export function createFileWorker(): void {
  if (initPromise) return;

  fileWorker = new Worker(new URL("./fileWorker.ts", import.meta.url), {
    type: "module",
  });
  remote = Comlink.wrap<FileWorkerApi>(fileWorker);

  initPromise = (async () => {
    const sessionId = sessionStorage.getItem("WTPsessionID");
    const persistConfig = sessionId
      ? { sessionId, keyBase64: await getOrCreateEncryptionKeyBase64() }
      : undefined;
    await remote!.init(persistConfig);
    await remote!.onFilesChanged(Comlink.proxy(onFilesChanged));
    return remote!;
  })();
}

/**
 * Awaits the already-running file worker. Throws if `createFileWorker()`
 * hasn't been called yet (i.e. multi-file mode isn't on) instead of lazily
 * creating one - a caller that reaches this before initFileSystem()
 * first is a bug, and this makes it fail loudly and immediately rather than
 * silently spinning up a worker against a workspace that may not be ready
 * for it (see FILESYSTEM.md).
 */
export function getFileWorkerRemote(): Promise<Comlink.Remote<FileWorkerApi>> {
  if (!initPromise) {
    throw new Error(
      "getFileWorkerRemote() called before the file worker was created - " +
        "was initFileSystem() called first? See FILESYSTEM.md.",
    );
  }
  return initPromise;
}

/**
 * Persists the workspace now instead of waiting out the file worker's debounce
 * (PERSIST_DEBOUNCE_MS in fileWorker.ts, 2s). Call after anything that saves on
 * the user's behalf and could be followed straight away by a reload - starting
 * a program is the obvious one, since people reload to re-run.
 */
export async function flushWorkspace(): Promise<void> {
  const remote = await getFileWorkerRemote();
  await remote.persistWorkspace();
}

/**
 * Single place every file change (whether from the UI, git/OneDrive, or a
 * running Python script writing through the shared mount) surfaces on the
 * main thread. Purely a forwarder: translates the file worker's raw
 * notification into one typed window event and leaves every interested
 * party (the file tree in useFileSystemState.ts, the editor in
 * codeStore.ts) to listen for it and decide its own reaction, rather than
 * this transport module reaching into specific feature stores itself.
 */
function onFilesChanged(changedFiles: string[]): void {
  window.dispatchEvent(
    new CustomEvent<FilesChangedDetail>("files-fs-changed", {
      detail: { changedFiles },
    }),
  );
}

/**
 * Sends one end of a MessageChannel to the file worker so it can expose its
 * low-level, Synclink-based op surface to the Pyodide worker directly -
 * bypassing the main thread, which may be unavailable to broker every call
 * while Python is running. The only reason anything outside this module
 * needs to reach the raw Worker at all - so that need is exposed as this one
 * specific operation rather than handing out the Worker itself.
 */
export function sendSharedFsPort(port: MessagePort): void {
  if (!fileWorker) {
    throw new Error(
      "getFileWorkerRemote() must be called before sendSharedFsPort()",
    );
  }
  fileWorker.postMessage({ __sharedFsPort: true, port }, [port]);
}

/**
 * Fallback counterpart to sendSharedFsPort() for when crossOriginIsolated
 * isn't available (Synclink's Atomics-based .syncify() hard-requires a real
 * SharedArrayBuffer, no way around it). `channel` is a sync-message
 * serviceWorker-type channel (plain, structured-cloneable object, not a
 * port) shared by both workers; `port` carries the actual op requests.
 */
export function sendSharedFsRequestPort(
  port: MessagePort,
  channel: unknown,
): void {
  if (!fileWorker) {
    throw new Error(
      "getFileWorkerRemote() must be called before sendSharedFsRequestPort()",
    );
  }
  fileWorker.postMessage({ __sharedFsRequestPort: true, port, channel }, [
    port,
  ]);
}
