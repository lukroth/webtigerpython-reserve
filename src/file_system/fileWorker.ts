import { getTypeFromExtension } from "@/file_system/fileTypeUtils";
import * as Comlink from "comlink";
// @ts-ignore - built by `npm run buildfilefs`, see scripts/build/build_filefs.py
import createFileFsModule from "./memfs/filefs.js";

// The compiled module locates its .wasm by a relative URL derived from
// import.meta.url at runtime, which breaks once Vite relocates the bundled
// worker chunk. filefs.wasm is served instead as a plain static asset from
// public/memfs/ at this fixed, bundler-independent path.
const FILEFS_WASM_URL = "/memfs/filefs.wasm";

// One file worker instance backs exactly one tab/session's workspace, so
// paths are rooted directly at MEMFS's own "/" rather than replicating the
// `/home/pyodide/<sessionID>` prefix `fs_main.ts` used to need for sharing a
// single IndexedDB namespace across sessions.
const ROOT = "/workspace";

type FsModule = {
  FS: any;
  ERRNO_CODES: Record<string, number>;
};

let fsModule: FsModule;
let errnoNumberToName: Map<number, string>;

// Directory bookkeeping MEMFS itself has no concept of - normalized dir
// path (no leading/trailing slash) -> flags.
const directoryFlags = new Map<
  string,
  { isGitRepoFolder?: boolean; isOneDriveFolder?: boolean }
>();

let onChanged: ((changedPaths: string[]) => void) | null = null;

// Set once `init()` is called with a persistence config - `sessionStorage`
// (where the session ID and encryption key live) isn't reachable from a
// dedicated Worker, so the main thread reads both and hands them in as
// init() arguments rather than a separate postMessage handshake, which
// would race init()'s own restore against the key becoming available.
// null means "no config was passed" (e.g. the Node test harness calling
// `api.init()` bare) - persistence is then a no-op throughout.
let persistConfig: { sessionId: string; key: CryptoKey } | null = null;
let persistDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const PERSIST_DEBOUNCE_MS = 2000;
const PRUNE_AGE_MS = 30 * 24 * 60 * 60 * 1000;

async function init(config?: {
  sessionId: string;
  keyBase64: string;
}): Promise<void> {
  if (fsModule) return;
  const Module = await createFileFsModule({
    locateFile: (path: string) =>
      path.endsWith(".wasm") ? FILEFS_WASM_URL : path,
  });
  fsModule = Module as FsModule;
  fsModule.FS.mkdir(ROOT);
  errnoNumberToName = new Map(
    Object.entries(fsModule.ERRNO_CODES).map(([name, code]) => [code, name]),
  );
  if (config) {
    const key = await crypto.subtle.importKey(
      "raw",
      base64ToBytes(config.keyBase64) as BufferSource,
      "AES-GCM",
      false,
      ["encrypt", "decrypt"],
    );
    persistConfig = { sessionId: config.sessionId, key };
    // Restoring here, before init() returns, matters: the caller
    // (getFileWorkerRemote()) awaits this Comlink call before resolving,
    // and the UI's initializeFileSystem() only creates a default main.py
    // if the workspace looks empty - so any persisted snapshot must already
    // be in place before that emptiness check ever runs.
    await restoreFromIndexedDB();
    pruneOldSnapshots().catch((e) =>
      console.error("Failed to prune old persisted workspace snapshots", e),
    );
  }
}

export function onFilesChanged(cb: (changedPaths: string[]) => void): void {
  onChanged = cb;
}

function notifyChanged(paths: string[]): void {
  onChanged?.(paths);
  schedulePersist();
}

// Covers every mutation site uniformly (UI-driven and Python os.* writes
// via Synclink alike, since both funnel through notifyChanged/mknodPath
// etc.), debounced so a burst of edits doesn't encrypt+write on every
// keystroke-adjacent action. `runPyodide`'s finally() in pyodideStore.ts
// additionally flushes immediately after each run completes, so a
// just-finished run's output doesn't wait out the debounce window.
function schedulePersist(): void {
  if (!persistConfig) return;
  if (persistDebounceTimer) clearTimeout(persistDebounceTimer);
  persistDebounceTimer = setTimeout(() => {
    persistDebounceTimer = null;
    persistWorkspace().catch((e) =>
      console.error("Failed to persist workspace snapshot", e),
    );
  }, PERSIST_DEBOUNCE_MS);
}

function normalize(p: string): string {
  return p.replace(/^\/+/, "").replace(/\/+$/, "");
}

function fullPath(relPath: string): string {
  const normalized = normalize(relPath);
  return normalized ? `${ROOT}/${normalized}` : ROOT;
}

function isNotFound(e: any): boolean {
  return e?.errno === fsModule.ERRNO_CODES.ENOENT;
}

function ensureDir(dirFullPath: string): void {
  const { FS } = fsModule;
  const segments = dirFullPath.split("/").filter(Boolean);
  let current = "";
  for (const segment of segments) {
    current += "/" + segment;
    try {
      FS.mkdir(current);
    } catch (e: any) {
      if (e?.errno !== fsModule.ERRNO_CODES.EEXIST) throw e;
    }
  }
}

function parentDir(fullFilePath: string): string {
  const idx = fullFilePath.lastIndexOf("/");
  return idx > 0 ? fullFilePath.substring(0, idx) : ROOT;
}

async function toUint8Array(
  data: string | Blob | ArrayBuffer,
): Promise<Uint8Array> {
  if (typeof data === "string") return new TextEncoder().encode(data);
  if (data instanceof Blob) return new Uint8Array(await data.arrayBuffer());
  return new Uint8Array(data);
}

// ---------------------------------------------------------------------------
// File ops
// ---------------------------------------------------------------------------

// `as` is an explicit request from the caller, not a guess made here: callers
// that know they want source code (the editor, the run-file loader, a git
// diff) ask for "text"; callers that just move bytes around (git/OneDrive
// hashing and upload, isomorphic-git's fs shim) ask for "bytes" and get a
// Blob unconditionally, whatever the file's extension. Deciding "is this
// probably text" centrally here used to silently pick the wrong shape for
// extensionless files (e.g. everything under .git/objects/) and forced every
// caller that wanted "the other" representation to reconstruct it by hand
// (`result.blob || new Blob([result.content])` / `result.blob.text()`) -
// see FILESYSTEM.md.
async function readFileFS(
  filePath: string,
  as: "text" | "bytes" = "bytes",
): Promise<{ content: string; blob: Blob | null }> {
  const { FS } = fsModule;
  const path = fullPath(filePath);
  let contents: Uint8Array;
  try {
    contents = FS.readFile(path);
  } catch (e) {
    if (isNotFound(e)) throw new Error(`File not found: ${filePath}`);
    throw e;
  }
  if (as === "text") {
    return { content: new TextDecoder("utf-8").decode(contents), blob: null };
  }
  const mime = getTypeFromExtension(filePath);
  return {
    content: "",
    blob: new Blob([contents as unknown as BlobPart], { type: mime }),
  };
}

async function addFileFS(
  filePath: string,
  data: string | Blob | ArrayBuffer,
  updateTree: boolean = true,
): Promise<null> {
  const { FS } = fsModule;
  const path = fullPath(filePath);
  const bytes = await toUint8Array(data);
  ensureDir(parentDir(path));
  FS.writeFile(path, bytes);
  if (updateTree) notifyChanged([filePath]);
  return null;
}

async function removeFileFS(
  filePath: string,
  updateTree: boolean = true,
): Promise<null> {
  const { FS } = fsModule;
  try {
    FS.unlink(fullPath(filePath));
  } catch (e) {
    if (!isNotFound(e)) throw e;
  }
  if (updateTree) notifyChanged([filePath]);
  return null;
}

async function copyFileFS(
  sourcePath: string,
  destinationPath: string,
): Promise<null> {
  const { FS } = fsModule;
  const src = fullPath(sourcePath);
  const dst = fullPath(destinationPath);
  const bytes = FS.readFile(src);
  ensureDir(parentDir(dst));
  FS.writeFile(dst, bytes);
  notifyChanged([sourcePath, destinationPath]);
  return null;
}

async function moveFileFS(
  sourcePath: string,
  destinationPath: string,
  updateTree: boolean = true,
): Promise<null> {
  const { FS } = fsModule;
  const src = fullPath(sourcePath);
  const dst = fullPath(destinationPath);
  ensureDir(parentDir(dst));
  FS.rename(src, dst);
  if (updateTree) notifyChanged([sourcePath, destinationPath]);
  return null;
}

async function renameFileFS(filePath: string, newName: string): Promise<null> {
  const lastSlashIndex = filePath.lastIndexOf("/");
  const directoryPath =
    lastSlashIndex !== -1 ? filePath.substring(0, lastSlashIndex) : "";
  const newFilePath = directoryPath ? `${directoryPath}/${newName}` : newName;
  return moveFileFS(filePath, newFilePath);
}

// ---------------------------------------------------------------------------
// Directory ops
// ---------------------------------------------------------------------------

function forEachDirFlagUnder(
  normalizedDirPrefix: string,
  fn: (path: string) => void,
): void {
  for (const key of directoryFlags.keys()) {
    if (
      key === normalizedDirPrefix ||
      key.startsWith(normalizedDirPrefix + "/")
    ) {
      fn(key);
    }
  }
}

async function createDirectoryFS(
  dirPath: string,
  updateTree: boolean = true,
  isGitRepoFolder: boolean = false,
  isOneDriveFolder: boolean = false,
): Promise<null> {
  const path = fullPath(dirPath);
  ensureDir(path);
  const normalized = normalize(dirPath);
  if (isGitRepoFolder || isOneDriveFolder) {
    directoryFlags.set(normalized, {
      ...(isGitRepoFolder ? { isGitRepoFolder: true } : {}),
      ...(isOneDriveFolder ? { isOneDriveFolder: true } : {}),
    });
  }
  if (updateTree) notifyChanged([dirPath]);
  return null;
}

function recursiveRemoveDir(fullDirPath: string): void {
  const { FS } = fsModule;
  for (const entry of FS.readdir(fullDirPath)) {
    if (entry === "." || entry === "..") continue;
    const entryPath = `${fullDirPath}/${entry}`;
    const st = FS.lstat(entryPath);
    if (FS.isDir(st.mode)) {
      recursiveRemoveDir(entryPath);
    } else {
      FS.unlink(entryPath);
    }
  }
  FS.rmdir(fullDirPath);
}

async function removeDirectoryFS(
  dirPath: string,
  recursive: boolean = false,
): Promise<null> {
  const { FS } = fsModule;
  const path = fullPath(dirPath);
  const contents = await listDirectoryKeysFS(dirPath);
  const hasContents =
    contents.files.length > 0 || contents.directories.length > 0;
  if (hasContents && !recursive) {
    throw new Error(
      `Directory ${dirPath} is not empty. Use recursive=true to remove contents.`,
    );
  }
  if (recursive) {
    recursiveRemoveDir(path);
  } else {
    FS.rmdir(path);
  }
  const normalized = normalize(dirPath);
  forEachDirFlagUnder(normalized, (key) => directoryFlags.delete(key));
  notifyChanged([dirPath]);
  return null;
}

async function moveDirectoryFS(
  sourcePath: string,
  destinationPath: string,
  updateTree: boolean = true,
): Promise<null> {
  const { FS } = fsModule;
  if (!(await existsFS(sourcePath))) {
    throw new Error(`Source directory does not exist: ${sourcePath}`);
  }
  if (await existsFS(destinationPath)) {
    throw new Error(`Destination directory already exists: ${destinationPath}`);
  }
  const src = fullPath(sourcePath);
  const dst = fullPath(destinationPath);
  ensureDir(parentDir(dst));
  FS.rename(src, dst);

  const normalizedSrc = normalize(sourcePath);
  const normalizedDst = normalize(destinationPath);
  const moved: [
    string,
    { isGitRepoFolder?: boolean; isOneDriveFolder?: boolean },
  ][] = [];
  forEachDirFlagUnder(normalizedSrc, (key) => {
    moved.push([
      key.replace(normalizedSrc, normalizedDst),
      directoryFlags.get(key)!,
    ]);
    directoryFlags.delete(key);
  });
  for (const [key, flags] of moved) directoryFlags.set(key, flags);

  if (updateTree) notifyChanged([sourcePath, destinationPath]);
  return null;
}

async function renameDirectoryFS(
  dirPath: string,
  newName: string,
): Promise<null> {
  const normalizedDirPath = normalize(dirPath);
  const pathSegments = normalizedDirPath.split("/").filter(Boolean);
  const parentPath = pathSegments.slice(0, -1).join("/");
  const newFullPath = parentPath ? `${parentPath}/${newName}` : newName;
  return moveDirectoryFS(dirPath, newFullPath);
}

function recursiveCopyDir(fullSrc: string, fullDst: string): void {
  const { FS } = fsModule;
  ensureDir(fullDst);
  for (const entry of FS.readdir(fullSrc)) {
    if (entry === "." || entry === "..") continue;
    const srcEntry = `${fullSrc}/${entry}`;
    const dstEntry = `${fullDst}/${entry}`;
    const st = FS.lstat(srcEntry);
    if (FS.isDir(st.mode)) {
      recursiveCopyDir(srcEntry, dstEntry);
    } else {
      FS.writeFile(dstEntry, FS.readFile(srcEntry));
    }
  }
}

async function copyDirectoryFS(
  sourcePath: string,
  destinationPath: string,
): Promise<null> {
  if (!(await existsFS(sourcePath))) {
    throw new Error(`Source directory does not exist: ${sourcePath}`);
  }
  recursiveCopyDir(fullPath(sourcePath), fullPath(destinationPath));

  const normalizedSrc = normalize(sourcePath);
  const normalizedDst = normalize(destinationPath);
  forEachDirFlagUnder(normalizedSrc, (key) => {
    directoryFlags.set(
      key.replace(normalizedSrc, normalizedDst),
      directoryFlags.get(key)!,
    );
  });

  notifyChanged([sourcePath, destinationPath]);
  return null;
}

// ---------------------------------------------------------------------------
// Getters
// ---------------------------------------------------------------------------

async function listDirectoryKeysFS(
  dirPath: string = "",
): Promise<{ files: string[]; directories: string[] }> {
  const { FS } = fsModule;
  const path = fullPath(dirPath);
  const files: string[] = [];
  const directories: string[] = [];
  let entries: string[];
  try {
    entries = FS.readdir(path);
  } catch (e) {
    if (isNotFound(e)) return { files, directories };
    throw e;
  }
  for (const entry of entries) {
    if (entry === "." || entry === "..") continue;
    const st = FS.lstat(`${path}/${entry}`);
    if (FS.isDir(st.mode)) directories.push(entry);
    else files.push(entry);
  }
  files.sort();
  directories.sort();
  return { files, directories };
}

const SYSTEM_FILES = ["__wtp_loop__.py", "__wtp_debug__.py"];

function walk(
  fullDirPath: string,
  relPrefix: string,
  onFile: (relPath: string, fullFilePath: string) => void,
  onDir: (relPath: string) => void,
): void {
  const { FS } = fsModule;
  let entries: string[];
  try {
    entries = FS.readdir(fullDirPath);
  } catch (e) {
    if (isNotFound(e)) return;
    throw e;
  }
  for (const entry of entries) {
    if (entry === "." || entry === "..") continue;
    const entryFullPath = `${fullDirPath}/${entry}`;
    const relPath = relPrefix ? `${relPrefix}/${entry}` : entry;
    const st = FS.lstat(entryFullPath);
    if (FS.isDir(st.mode)) {
      onDir(relPath);
      walk(entryFullPath, relPath, onFile, onDir);
    } else {
      onFile(relPath, entryFullPath);
    }
  }
}

function isSystemFile(relPath: string): boolean {
  return SYSTEM_FILES.some((sysFile) => relPath.includes(sysFile));
}

async function getAllFilePathsFS(): Promise<{
  files: string[];
  directories: string[];
}> {
  const files: string[] = [];
  const directories: string[] = [];
  walk(
    ROOT,
    "",
    (relPath) => {
      if (!isSystemFile(relPath)) files.push(relPath);
    },
    (relPath) => directories.push(relPath + "/"),
  );
  return { files, directories };
}

async function getAllFilesAndDirectoriesFS(): Promise<{
  files: Record<
    string,
    { name: string; path: string; data: string | Blob | Uint8Array }
  >;
  directories: string[];
}> {
  const { FS } = fsModule;
  const files: Record<
    string,
    { name: string; path: string; data: string | Blob | Uint8Array }
  > = {};
  const directories: string[] = [];
  walk(
    ROOT,
    "",
    (relPath, fullFilePath) => {
      if (isSystemFile(relPath)) return;
      const name = relPath.split("/").pop() || relPath;
      files[relPath] = {
        name,
        path: relPath,
        data: FS.readFile(fullFilePath),
      };
    },
    (relPath) => directories.push(relPath + "/"),
  );
  return { files, directories };
}

async function getAllPythonFilesFS(): Promise<Record<string, string>> {
  const { FS } = fsModule;
  const pythonFiles: Record<string, string> = {};
  walk(
    ROOT,
    "",
    (relPath, fullFilePath) => {
      if (!relPath.endsWith(".py")) return;
      const fileName = relPath.split("/").pop() || "";
      if (fileName.startsWith("__") && fileName !== "__init__.py") return;
      if (relPath.includes("/__pycache__/")) return;
      pythonFiles[relPath] = new TextDecoder("utf-8").decode(
        FS.readFile(fullFilePath),
      );
    },
    () => {},
  );
  return pythonFiles;
}

async function getAllGitFilesFS(): Promise<Record<string, Uint8Array>> {
  const { FS } = fsModule;
  const gitFiles: Record<string, Uint8Array> = {};
  walk(
    ROOT,
    "",
    (relPath, fullFilePath) => {
      if (!relPath.includes(".git/")) return;
      gitFiles[relPath] = FS.readFile(fullFilePath);
    },
    () => {},
  );
  return gitFiles;
}

async function existsFS(filePath: string): Promise<boolean> {
  const { FS } = fsModule;
  try {
    FS.lstat(fullPath(filePath));
    return true;
  } catch (e) {
    if (isNotFound(e)) return false;
    throw e;
  }
}

async function getMetadataFS(pathOrFile: string): Promise<{
  type: "file" | "directory";
  size: number;
  created: Date;
  modified: Date;
}> {
  const { FS } = fsModule;
  let st;
  try {
    st = FS.stat(fullPath(pathOrFile));
  } catch (e) {
    if (isNotFound(e)) throw new Error(`Path not found: ${pathOrFile}`);
    throw e;
  }
  return {
    type: FS.isDir(st.mode) ? "directory" : "file",
    size: FS.isDir(st.mode) ? 0 : st.size,
    created: st.ctime,
    modified: st.mtime,
  };
}

async function clearAllFS(): Promise<null> {
  const { FS } = fsModule;
  for (const entry of FS.readdir(ROOT)) {
    if (entry === "." || entry === "..") continue;
    const entryPath = `${ROOT}/${entry}`;
    const st = FS.lstat(entryPath);
    if (FS.isDir(st.mode)) recursiveRemoveDir(entryPath);
    else FS.unlink(entryPath);
  }
  directoryFlags.clear();
  notifyChanged([]);
  return null;
}

async function getDirectoryMetadataFS(): Promise<
  Record<string, { isGitRepoFolder?: boolean; isOneDriveFolder?: boolean }>
> {
  const result: Record<
    string,
    { isGitRepoFolder?: boolean; isOneDriveFolder?: boolean }
  > = {};
  walk(
    ROOT,
    "",
    () => {},
    (relPath) => {
      result[relPath + "/"] = directoryFlags.get(relPath) ?? {};
    },
  );
  return result;
}

// ---------------------------------------------------------------------------
// Encrypted IndexedDB persistence. One record per WTPsessionID (out-of-line
// keyed), plaintext is a JSON snapshot (files' bytes base64-encoded,
// directories, and directoryFlags), encrypted with AES-GCM using a key that
// only ever lives in the main thread's sessionStorage - it's handed to us
// once via init()'s config and never itself written to disk. This protects
// against plaintext student code lingering in IndexedDB after the tab
// closes and its sessionStorage-held key is gone; it does not protect
// against another script running on the same origin, which could read both
// the key and the store just as this worker does.
// ---------------------------------------------------------------------------

const IDB_NAME = "wtp-fs-persistence";
const IDB_STORE = "snapshots";

type PersistedSnapshot = {
  files: Record<string, string>;
  directories: string[];
  directoryFlags: Record<
    string,
    { isGitRepoFolder?: boolean; isOneDriveFolder?: boolean }
  >;
};

type PersistedRecord = { iv: string; ciphertext: string; timestamp: number };

function openPersistenceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbGet<T>(db: IDBDatabase, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const req = db
      .transaction(IDB_STORE, "readonly")
      .objectStore(IDB_STORE)
      .get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbPut(
  db: IDBDatabase,
  key: string,
  value: PersistedRecord,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Keys die with their tab's sessionStorage, but IndexedDB entries outlive
// it, so every closed session otherwise leaves a permanently-undecryptable
// blob behind forever. Pruning by age (rather than "delete everything but
// the current session") is required here: with multiple tabs open, another
// tab's session is still live and must not be wiped just because it isn't
// *this* worker's session.
function idbPruneOlderThan(db: IDBDatabase, cutoff: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    const req = tx.objectStore(IDB_STORE).openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return;
      if ((cursor.value as PersistedRecord).timestamp < cutoff) cursor.delete();
      cursor.continue();
    };
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function pruneOldSnapshots(): Promise<void> {
  const db = await openPersistenceDb();
  try {
    await idbPruneOlderThan(db, Date.now() - PRUNE_AGE_MS);
  } finally {
    db.close();
  }
}

async function persistWorkspace(): Promise<void> {
  if (!persistConfig) return;
  const { FS } = fsModule;
  const files: Record<string, string> = {};
  const directories: string[] = [];
  walk(
    ROOT,
    "",
    (relPath, fullFilePath) => {
      if (isSystemFile(relPath)) return;
      files[relPath] = bytesToBase64(FS.readFile(fullFilePath));
    },
    (relPath) => directories.push(relPath),
  );
  const flags: PersistedSnapshot["directoryFlags"] = {};
  for (const [key, value] of directoryFlags.entries()) flags[key] = value;

  const snapshot: PersistedSnapshot = {
    files,
    directories,
    directoryFlags: flags,
  };
  const plaintext = new TextEncoder().encode(JSON.stringify(snapshot));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      persistConfig.key,
      plaintext,
    ),
  );

  const db = await openPersistenceDb();
  try {
    await idbPut(db, persistConfig.sessionId, {
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(ciphertext),
      timestamp: Date.now(),
    });
  } finally {
    db.close();
  }
}

async function restoreFromIndexedDB(): Promise<void> {
  if (!persistConfig) return;
  const db = await openPersistenceDb();
  let record: PersistedRecord | undefined;
  try {
    record = await idbGet<PersistedRecord>(db, persistConfig.sessionId);
  } finally {
    db.close();
  }
  if (!record) return;

  let snapshot: PersistedSnapshot;
  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(record.iv) as BufferSource },
      persistConfig.key,
      base64ToBytes(record.ciphertext) as BufferSource,
    );
    snapshot = JSON.parse(new TextDecoder("utf-8").decode(plaintext));
  } catch (e) {
    // Wrong/rotated key or a corrupted record - fall back to an empty
    // workspace rather than failing the whole worker's init().
    console.error("Failed to decrypt persisted workspace snapshot", e);
    return;
  }

  const { FS } = fsModule;
  for (const dir of snapshot.directories) ensureDir(fullPath(dir));
  for (const [relPath, base64Content] of Object.entries(snapshot.files)) {
    const full = fullPath(relPath);
    ensureDir(parentDir(full));
    FS.writeFile(full, base64ToBytes(base64Content));
  }
  for (const [dir, flags] of Object.entries(snapshot.directoryFlags)) {
    directoryFlags.set(dir, flags);
  }
}

// ---------------------------------------------------------------------------
// Low-level ops for the Pyodide-side custom FS module (SharedFS), reached
// over Synclink instead of Comlink so Python's blocking os.* syscalls can
// synchronously wait for a result. Errno codes are Emscripten-build-specific
// (this module and Pyodide's own bundled Emscripten runtime may come from
// different emsdk versions), so failures cross the wire as a plain
// `{ errnoName }` object (a symbolic name, e.g. "ENOENT") rather than a raw
// numeric errno or an Error instance - see fileWorkerFS.ts for the other side.
// Plain objects (not Error instances) survive Synclink's throw-serialization
// with their properties intact; thrown Errors would lose everything but
// message/name/stack.
// ---------------------------------------------------------------------------

function throwFsError(e: any): never {
  if (typeof e?.errno === "number") {
    throw { errnoName: errnoNumberToName.get(e.errno) ?? "EIO" };
  }
  throw e;
}

function relPathOf(fullFilePath: string): string {
  return fullFilePath.startsWith(ROOT + "/")
    ? fullFilePath.substring(ROOT.length + 1)
    : fullFilePath;
}

function lstatPath(path: string): {
  mode: number;
  size: number;
  atimeMs: number;
  mtimeMs: number;
  ctimeMs: number;
} {
  const { FS } = fsModule;
  try {
    const st = FS.lstat(fullPath(path));
    return {
      mode: st.mode,
      size: st.size,
      atimeMs: +st.atime,
      mtimeMs: +st.mtime,
      ctimeMs: +st.ctime,
    };
  } catch (e) {
    throwFsError(e);
  }
}

function mknodPath(path: string, mode: number): void {
  const { FS } = fsModule;
  const full = fullPath(path);
  try {
    if (FS.isDir(mode)) FS.mkdir(full, mode);
    else FS.writeFile(full, new Uint8Array(0));
  } catch (e) {
    throwFsError(e);
  }
  notifyChanged([relPathOf(full)]);
}

function renamePath(oldPath: string, newPath: string): void {
  const { FS } = fsModule;
  const oldFull = fullPath(oldPath);
  const newFull = fullPath(newPath);
  try {
    FS.rename(oldFull, newFull);
  } catch (e) {
    throwFsError(e);
  }
  notifyChanged([relPathOf(oldFull), relPathOf(newFull)]);
}

function unlinkPath(path: string): void {
  const { FS } = fsModule;
  const full = fullPath(path);
  try {
    FS.unlink(full);
  } catch (e) {
    throwFsError(e);
  }
  notifyChanged([relPathOf(full)]);
}

function rmdirPath(path: string): void {
  const { FS } = fsModule;
  const full = fullPath(path);
  try {
    FS.rmdir(full);
  } catch (e) {
    throwFsError(e);
  }
  notifyChanged([relPathOf(full)]);
}

function readdirPath(path: string): string[] {
  const { FS } = fsModule;
  try {
    return FS.readdir(fullPath(path)).filter(
      (e: string) => e !== "." && e !== "..",
    );
  } catch (e) {
    throwFsError(e);
  }
}

function symlinkPath(newPath: string, targetPath: string): void {
  const { FS } = fsModule;
  const full = fullPath(newPath);
  try {
    FS.symlink(targetPath, full);
  } catch (e) {
    throwFsError(e);
  }
  notifyChanged([relPathOf(full)]);
}

function readlinkPath(path: string): string {
  const { FS } = fsModule;
  try {
    return FS.readlink(fullPath(path));
  } catch (e) {
    throwFsError(e);
  }
}

// Synclink's `.syncify()` return path JSON-encodes the value to ship it
// across the Atomics buffer (see syncResponse in synclink's source) rather
// than structured-cloning it, which silently turns a Uint8Array into a
// plain `{0: .., 1: ..}` object. Every binary payload crossing this
// low-level (sync) API therefore travels as base64 instead, encoded/decoded
// right at the boundary - see the matching decode/encode in fileWorkerFS.ts.
function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++)
    binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function readRangeBytes(
  path: string,
  position: number,
  length: number,
): string {
  const { FS } = fsModule;
  const full = fullPath(path);
  try {
    const stream = FS.open(full, "r");
    const buffer = new Uint8Array(length);
    const bytesRead = FS.read(stream, buffer, 0, length, position);
    FS.close(stream);
    return bytesToBase64(buffer.subarray(0, bytesRead));
  } catch (e) {
    throwFsError(e);
  }
}

function writeRangeBytes(
  path: string,
  position: number,
  base64Bytes: string,
): number {
  const { FS } = fsModule;
  const full = fullPath(path);
  const bytes = base64ToBytes(base64Bytes);
  try {
    let stream;
    try {
      stream = FS.open(full, "r+");
    } catch {
      stream = FS.open(full, "w+");
    }
    const written = FS.write(stream, bytes, 0, bytes.length, position);
    FS.close(stream);
    notifyChanged([relPathOf(full)]);
    return written;
  } catch (e) {
    throwFsError(e);
  }
}

function setattrPath(
  path: string,
  attr: { size?: number; mode?: number },
): void {
  const { FS } = fsModule;
  const full = fullPath(path);
  try {
    if (attr.size !== undefined) FS.truncate(full, attr.size);
    if (attr.mode !== undefined) FS.chmod(full, attr.mode);
  } catch (e) {
    throwFsError(e);
  }
  notifyChanged([relPathOf(full)]);
}

export const syncApi = {
  lstatPath,
  mknodPath,
  renamePath,
  unlinkPath,
  rmdirPath,
  readdirPath,
  symlinkPath,
  readlinkPath,
  readRangeBytes,
  writeRangeBytes,
  setattrPath,
  readFileBytesFS: (path: string): string | null => {
    const { FS } = fsModule;
    try {
      return bytesToBase64(FS.readFile(fullPath(path)));
    } catch (e) {
      if (isNotFound(e)) return null;
      throwFsError(e);
    }
  },
  getAllPythonFilesFS,
};

export type FileWorkerSyncApi = typeof syncApi;

// The main thread hands us one end of a MessageChannel whose other end went
// to the Pyodide worker, so Pyodide's blocking os.* syscalls can talk to us
// over Synclink without ever routing through the main thread (which may be
// busy, or absent from the equation entirely once this handshake is done).
if (typeof self !== "undefined") {
  self.addEventListener("message", async (ev: MessageEvent) => {
    if (ev.data?.__sharedFsPort) {
      await init();
      const Synclink = await import("synclink");
      Synclink.expose(syncApi, ev.data.port as MessagePort);
    } else if (ev.data?.__sharedFsRequestPort) {
      // Fallback wiring for when crossOriginIsolated isn't available (see
      // fileWorkerSyncMessageProxy.ts on the Pyodide-worker side for the
      // other half of this bridge). Same syncApi, same blocking contract -
      // just answered over a plain request port + sync-message's
      // service-worker channel instead of Synclink/Atomics.
      await init();
      const { writeMessageFromWorker } = await import(
        "./syncMessageWorkerBridge"
      );
      const requestPort = ev.data.port as MessagePort;
      const channel = ev.data.channel;
      requestPort.onmessage = async (reqEv: MessageEvent) => {
        const { op, args, messageId } = reqEv.data as {
          op: keyof typeof syncApi;
          args: unknown[];
          messageId: string;
        };
        let payload: { result?: unknown; error?: unknown };
        try {
          const fn = syncApi[op] as (...a: unknown[]) => unknown;
          payload = { result: await fn(...args) };
        } catch (e) {
          // Mirrors throwFsError()'s plain-object shape ({ errnoName }) for
          // FS errors so it survives JSON.stringify intact; normalizes real
          // Error instances (whose own properties aren't enumerable, so
          // they'd otherwise serialize to `{}`) into an equivalent plain
          // object instead.
          payload = {
            error:
              e instanceof Error
                ? { message: e.message, name: e.name, stack: e.stack }
                : e,
          };
        }
        await writeMessageFromWorker(channel, payload, messageId);
      };
    }
  });
}

export const api = {
  init,
  onFilesChanged,
  readFileFS,
  addFileFS,
  removeFileFS,
  copyFileFS,
  moveFileFS,
  renameFileFS,
  createDirectoryFS,
  removeDirectoryFS,
  moveDirectoryFS,
  renameDirectoryFS,
  copyDirectoryFS,
  clearAllFS,
  listDirectoryKeysFS,
  getAllFilePathsFS,
  getAllFilesAndDirectoriesFS,
  getAllPythonFilesFS,
  getAllGitFilesFS,
  existsFS,
  getMetadataFS,
  getDirectoryMetadataFS,
  persistWorkspace,
};

export type FileWorkerApi = typeof api;

// Guarded so this module can also be imported directly (e.g. in tests)
// without a Worker global scope.
if (typeof self !== "undefined") {
  Comlink.expose(api);
}
