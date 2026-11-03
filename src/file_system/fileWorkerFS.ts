import type { FileWorkerSyncApi } from "@/file_system/fileWorker";
import type * as Comlink from "comlink";
import { PyodideInterface } from "pyodide";
import type { Remote } from "synclink";

// A custom Emscripten filesystem, mounted at the working directory in place
// of the old IDBFS mount. Every node_ops/
// stream_ops call blocks (via Synclink's .syncify()) on a request to the
// file worker's real MEMFS instance - the same one the main thread talks to
// asynchronously over Comlink (fileWorkerClient.ts) - so Python's writes and
// the UI's writes land in one canonical store with no separate sync step.
//
// Modeled on Emscripten's own NODEFS (src/lib/libnodefs.js): each local node
// only remembers its path (via its parent chain), no content is cached
// locally, and every op is a synchronous round-trip to the real backing
// store. libmemfs.js/libidbfs.js were the other references consulted (see
// FILESYSTEM.md's plan) but NODEFS's path-passthrough shape is the closer
// match since we, like NODEFS wrapping Node's fs, have no local storage of
// our own to keep in sync.

const S_IFLNK = 0o120000; // POSIX mode bit, not Emscripten-build-specific
const SEEK_CUR = 1;
const SEEK_END = 2;

// Synclink's Task.poll() (dist/esm/synclink.mjs) unconditionally
// console.warn()s every thrown SharedFS op with no way to opt out - and a
// thrown op is the normal way POSIX reports "doesn't exist yet" (os.path.exists,
// os.makedirs's exist_ok probing, import resolution, etc.), so this fires
// constantly on ordinary, successful runs. There's no library flag for this;
// filter that one exact message out of console.warn rather than patching the
// vendored library. Everything else still logs normally.
const SYNCLINK_EXCEPTION_PREFIX = "synclink exception:";
const originalConsoleWarn = console.warn.bind(console);
console.warn = (...args: unknown[]) => {
  if (args[0] === SYNCLINK_EXCEPTION_PREFIX) return;
  originalConsoleWarn(...args);
};

type SyncProxy = Remote<FileWorkerSyncApi>;

function realPath(node: any): string {
  const parts: string[] = [];
  while (node.parent !== node) {
    parts.push(node.name);
    node = node.parent;
  }
  parts.reverse();
  return parts.join("/");
}

function join2(a: string, b: string): string {
  return a ? `${a}/${b}` : b;
}

// Errno codes live on `pyodide.ERRNO_CODES`, not `pyodide.FS.ERRNO_CODES` -
// `FS.ERRNO_CODES` doesn't exist on Pyodide's actual public object at all
// (confirmed empirically; it's only present on our own from-scratch
// compiled filefs.js module, which explicitly requests it via
// EXPORTED_RUNTIME_METHODS). `errnoCodes` here is that top-level table.
function translate(e: any, FS: any, errnoCodes: Record<string, number>): never {
  if (e && typeof e.errnoName === "string" && errnoCodes[e.errnoName]) {
    throw new FS.ErrnoError(errnoCodes[e.errnoName]);
  }
  throw e;
}

// Mirrors fileWorker.ts's bytesToBase64/base64ToBytes - binary payloads
// cross the sync (.syncify()) boundary as base64 since Synclink's blocking
// return path JSON-encodes values rather than structured-cloning them.
function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// `bytes` here often comes straight from Emscripten's write/msync stream_ops
// call, which - depending on the Emscripten build - can hand over a signed
// HEAP8 view rather than HEAPU8. Masking with & 0xff normalizes either case
// to an unsigned byte value; without it, a negative Int8 value fails
// String.fromCharCode's implicit ToUint16 conversion into a code unit above
// 0xFF, which btoa() then rejects with "characters outside of Latin1 range".
function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++)
    binary += String.fromCharCode(bytes[i] & 0xff);
  return btoa(binary);
}

// mmap emulation. Pyodide's public API exposes no way to allocate WASM heap
// memory (no `_malloc`, no `HEAPU8`) - the first approach tried here backed
// a mapping with a Python bytearray (CPython's allocator doesn't relocate
// live objects, so its pointer is stable) but that turned out to be a dead
// end: mmap() runs synchronously inside a call stack Python's own mmap()
// call initiated, and Pyodide's reentrancy guard rejects *any* PyProxy
// interaction from within that stack ("NoGilError: Attempted to use PyProxy
// when Python GIL not held") - including simply calling an already-held
// PyProxy, not just fresh `runPython`. There's no way around that from
// outside Pyodide's public API.
//
// What does work: `pyodide._module` - undocumented/private, but present at
// runtime - exposes `mmapAlloc` and `HEAPU8`/`HEAP8` directly, the same
// primitives Emscripten's own NODEFS/MEMFS mmap implementations use
// (src/lib/libnodefs.js). These are plain WASM memory operations, not
// interpreter calls, so the reentrancy guard doesn't apply. `allocated:
// true` is correct here (unlike the bytearray attempt) since the pointer
// really did come from the proper allocator, so musl's own munmap path can
// safely `free()` it - no cleanup hook needed on our side. The trade-off is
// depending on an internal, unversioned property that could disappear in a
// future Pyodide release; a Pyodide upgrade should re-check this still
// works (see the mmap round-trip test in FILESYSTEM.md's plan writeup).
export function createSharedFsType(
  pyodide: PyodideInterface,
  proxy: SyncProxy,
) {
  const FS: any = pyodide.FS;
  const errnoCodes: Record<string, number> = (pyodide as any).ERRNO_CODES;
  const module: any = (pyodide as any)._module;

  function call<T>(fn: () => T): T {
    try {
      return fn();
    } catch (e) {
      throw translate(e, FS, errnoCodes);
    }
  }

  const SharedFS: any = {
    mount() {
      const st = call(() => (proxy.lstatPath("") as any).syncify());
      return SharedFS.createNode(null, "/", st.mode, 0);
    },
    createNode(parent: any, name: string, mode: number, dev: number) {
      const node = FS.createNode(parent, name, mode, dev);
      node.node_ops = SharedFS.node_ops;
      node.stream_ops = SharedFS.stream_ops;
      return node;
    },
    node_ops: {
      getattr(node: any) {
        const st = call(() =>
          (proxy.lstatPath(realPath(node)) as any).syncify(),
        );
        return {
          dev: 1,
          ino: node.id,
          mode: st.mode,
          nlink: 1,
          uid: 0,
          gid: 0,
          rdev: 0,
          size: st.size,
          atime: new Date(st.atimeMs),
          mtime: new Date(st.mtimeMs),
          ctime: new Date(st.ctimeMs),
          blksize: 4096,
          blocks: Math.ceil(st.size / 4096),
        };
      },
      setattr(node: any, attr: any) {
        call(() =>
          (
            proxy.setattrPath(realPath(node), {
              size: attr.size,
              mode: attr.mode,
            }) as any
          ).syncify(),
        );
        if (attr.mode != null) node.mode = attr.mode;
      },
      lookup(parent: any, name: string) {
        const path = join2(realPath(parent), name);
        const st = call(() => (proxy.lstatPath(path) as any).syncify());
        return SharedFS.createNode(parent, name, st.mode, 0);
      },
      mknod(parent: any, name: string, mode: number, dev: number) {
        const path = join2(realPath(parent), name);
        call(() => (proxy.mknodPath(path, mode) as any).syncify());
        return SharedFS.createNode(parent, name, mode, dev);
      },
      rename(oldNode: any, newDir: any, newName: string) {
        const oldPath = realPath(oldNode);
        const newPath = join2(realPath(newDir), newName);
        call(() => (proxy.renamePath(oldPath, newPath) as any).syncify());
        oldNode.name = newName;
      },
      unlink(parent: any, name: string) {
        call(() =>
          (proxy.unlinkPath(join2(realPath(parent), name)) as any).syncify(),
        );
      },
      rmdir(parent: any, name: string) {
        call(() =>
          (proxy.rmdirPath(join2(realPath(parent), name)) as any).syncify(),
        );
      },
      readdir(node: any) {
        return call(() => (proxy.readdirPath(realPath(node)) as any).syncify());
      },
      symlink(parent: any, newName: string, targetPath: string) {
        const path = join2(realPath(parent), newName);
        call(() => (proxy.symlinkPath(path, targetPath) as any).syncify());
        return SharedFS.createNode(parent, newName, 0o777 | S_IFLNK, 0);
      },
      readlink(node: any) {
        return call(() =>
          (proxy.readlinkPath(realPath(node)) as any).syncify(),
        );
      },
    },
    stream_ops: {
      read(
        stream: any,
        buffer: Uint8Array,
        offset: number,
        length: number,
        position: number,
      ) {
        const base64 = call(() =>
          (
            proxy.readRangeBytes(realPath(stream.node), position, length) as any
          ).syncify(),
        );
        const bytes = base64ToBytes(base64);
        buffer.set(bytes, offset);
        return bytes.length;
      },
      write(
        stream: any,
        buffer: Uint8Array,
        offset: number,
        length: number,
        position: number,
      ) {
        const slice = buffer.subarray(offset, offset + length);
        const written = call(() =>
          (
            proxy.writeRangeBytes(
              realPath(stream.node),
              position,
              bytesToBase64(slice),
            ) as any
          ).syncify(),
        );
        stream.node.mtime = stream.node.ctime = Date.now();
        return written;
      },
      llseek(stream: any, offset: number, whence: number) {
        let position = offset;
        if (whence === SEEK_CUR) {
          position += stream.position;
        } else if (whence === SEEK_END) {
          const st = call(() =>
            (proxy.lstatPath(realPath(stream.node)) as any).syncify(),
          );
          position += st.size;
        }
        if (position < 0) {
          throw new FS.ErrnoError(errnoCodes.EINVAL);
        }
        return position;
      },
      mmap(stream: any, length: number, position: number) {
        if (!FS.isFile(stream.node.mode)) {
          throw new FS.ErrnoError(errnoCodes.ENODEV);
        }
        const path = realPath(stream.node);
        const base64 = call(() =>
          (proxy.readRangeBytes(path, position, length) as any).syncify(),
        );
        const bytes = base64ToBytes(base64);

        // Sized exactly to `length` (not just however many bytes were
        // actually read back) so a mapping past current EOF still gets the
        // full zero-filled region POSIX promises for MAP_SHARED/PRIVATE.
        const ptr = module.mmapAlloc(length);
        module.HEAPU8.set(bytes, ptr);
        return { ptr, allocated: true };
      },
      msync(stream: any, buffer: Uint8Array, offset: number, length: number) {
        // `buffer` here is already the live HEAPU8 slice at the mapped
        // address (Emscripten's generic doMsync extracts it before calling
        // us), and `offset` is the file position - not a sub-offset into
        // `buffer` - matching mmap's own `position` argument. MAP_PRIVATE
        // mappings never reach here; doMsync filters those out upstream.
        const path = realPath(stream.node);
        call(() =>
          (
            proxy.writeRangeBytes(path, offset, bytesToBase64(buffer)) as any
          ).syncify(),
        );
        return 0;
      },
    },
  };

  return SharedFS;
}

/** Mounts the shared file worker's MEMFS at the current working directory. */
export function mountFileWorkerFS(
  pyodide: PyodideInterface,
  proxy: SyncProxy,
): void {
  const FS: any = pyodide.FS;
  FS.filesystems.SHAREDFS = createSharedFsType(pyodide, proxy);
  FS.mount(FS.filesystems.SHAREDFS, {}, ".");
}
