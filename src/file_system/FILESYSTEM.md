# The shared filesystem

The app runs in one of two modes, single-file or multi-file, indicated by the `multiFile` flag in`appStateStore.ts`.

| Mode                  | Flag                  | Synopsis                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Single-file (default) | `multiFile === false` | No file worker, no Pyodide-side SharedFS mount. The editor's only file, `main.py`, lives purely in `codeStore`'s in-memory `fileContents` map, mirrored live to `sessionStorage["code"]` (`codeStore.ts`'s `autoSave()`) so it survives a reload. Python's `os.*` calls run against Pyodide's own private, unshared local MEMFS — `os.listdir('.')` showing `main.py` there is the runner's own bookkeeping copy (for traceback/import purposes), not the workspace file. |
| Multi-file            | `multiFile === true`  | The file worker exists, SharedFS is mounted, everything below applies.                                                                                                                                                                                                                                                                                                                                                                                                    |

`enableMultiFile()` in `appStateStore.ts` is the canonical way multi-file
mode gets (re-)activated, currently triggered by opening the
FileSystemSidebar pane and/or loading a multi-file share link. It calls `createFileWorker()`. On a reload where `multiFile` was already `true`,
`appStateStore.ts` also calls `createFileWorker()` directly, synchronously
at store setup.

The remainder of this document covers multi-file mode, where the architecture below applies in full.

## Conceptual overview

The workspace (the files a student sees in the sidebar, edits, and runs
Python against) lives in exactly one place: a real Emscripten **MEMFS**
instance, hosted inside a dedicated **file worker** (`fileWorker.ts`). Every
other part of the app — the main-thread UI and the Pyodide worker running
user code — talks to that one store instead of keeping a copy of its own.

```
┌──────────────┐        Comlink (async)        ┌───────────────┐
│  Main thread │ ────────────────────────────► │  File worker  │
│              │ ◄──────────────────────────── │  (fileWorker) │
└──────────────┘   file tree, editor, git, …   │               │
                                               │  real MEMFS   │
┌──────────────┐    Synclink (blocking sync)   │  instance     │
│   Pyodide    │ ────────────────────────────► │               │
│   worker     │ ◄──────────────────────────── │               │
└──────────────┘   os.*, open(), mmap, …       └───────┬───────┘
                                                       │ encrypted
                                                       │ snapshot
                                                       ▼
                                               ┌───────────────┐
                                               │   IndexedDB   │
                                               │  (encrypted)  │
                                               └───────────────┘
```

- **Main thread ↔ file worker**: plain Comlink, async, request/response.
  Used by the file tree, editor, git integration, and OneDrive integration.
- **Pyodide worker ↔ file worker**: Synclink, which lets the Pyodide
  worker make blocking calls (`.syncify()`, backed by
  `SharedArrayBuffer`/`Atomics.wait`). Required because Python's
  `os.*`/`open()` syscalls are synchronous — CPython can't `await` a promise
  mid-syscall — so the custom Emscripten filesystem type mounted in the
  Pyodide worker (`fileWorkerFS.ts`) has to block until the file worker
  answers.
- Both links run **concurrently** against the same MEMFS instance, so a
  write from Python and a write from the UI land in the same store with no
  reconciliation step needed afterward.

Why a real MEMFS instance instead of a hand-rolled TS tree: arbitrary
Python code can call `os.symlink`, `os.stat`, `os.chmod`, `mmap.mmap`, etc.
directly. Getting POSIX semantics right by hand (dangling symlinks, mode
bits, `ELOOP`, mmap/msync) is exactly what Emscripten's MEMFS already does.

The multi-file workspace survives a reload via an
encrypted IndexedDB snapshot — see the dedicated section below.

## Conventions

- **Paths are always relative to the workspace root**, no leading slash, on
  every call surface. The file worker's internal `/workspace` prefix
  (`fullPath()`/`normalize()`) never leaks outside that module.
- **Binary data crossing the Synclink boundary travels as base64.**
  Synclink's `.syncify()` return path JSON-encodes the value rather than
  structured-cloning it, which would silently corrupt a raw `Uint8Array`
  into a plain object. `readRangeBytes`/`writeRangeBytes`/`readFileBytesFS`
  encode/decode base64 right at the boundary — matching `bytesToBase64`/
  `base64ToBytes` pairs in `fileWorker.ts` and `fileWorkerFS.ts`. Comlink
  (main-thread, async) doesn't need this — it structured-clones properly.
- **Errno codes cross the wire as symbolic names, not numbers or `Error`s.**
  The file worker and Pyodide's bundled Emscripten runtime can come from
  different emsdk builds, so raw numeric errno values aren't guaranteed to
  line up. Failures throw as a plain `{ errnoName: "ENOENT" }` object
  (plain objects survive Synclink's throw-serialization intact; `Error`
  instances don't) and get re-translated to a real `FS.ErrnoError` using
  `pyodide.ERRNO_CODES` on the receiving side (`fileWorkerFS.ts`'s
  `translate()`). Note it's `pyodide.ERRNO_CODES`, _not_
  `pyodide.FS.ERRNO_CODES` — the latter only exists on the file worker's own
  from-scratch `filefs.js` module.
- **`mmap`/`msync` use `pyodide._module.mmapAlloc`/`HEAPU8` directly**, not
  a `PyProxy` — Pyodide's reentrancy guard rejects any `PyProxy`
  interaction from within a call stack Python's own `mmap()` initiated. The
  private-but-present `pyodide._module` gives raw WASM memory primitives
  that bypass the interpreter, the same ones Emscripten's own NODEFS/MEMFS
  mmap implementations use. Undocumented/unversioned — could potentially break after a
  Pyodide upgrade.
- **Writes are only visible once flushed**, same as any real OS — a write
  loop that never `flush()`es or closes won't show up live in the UI. Not a
  filesystem limitation, normal CPython buffering.

## Persistence: encrypted IndexedDB snapshots

The multi-file workspace survives a reload (not a closed tab — see below).
This is done by writing and reading encrypted snapshots of the workspace to the IndexedDB. The key is stored in the session storage.

- **Key + session handoff.** Dedicated Workers can't read `sessionStorage`,
  only `indexedDB`/`crypto.subtle`. So `createFileWorker()` in `fileWorkerClient.ts` reads `sessionStorage["WTPsessionID"]` and a per-tab AES-GCM-256 key `sessionStorage["fsEncryptionKey"]` on the
  main thread, and passes both as `init({ sessionId, keyBase64 })`.
- **Restore happens inside `init()`, before it returns.** `init()` decrypts
  and repopulates MEMFS (files, directories, and `directoryFlags` — the
  git/OneDrive folder metadata) from any existing record before resolving.
  This matters because `initializeFileSystem()` auto-creates a blank
  `main.py` if the workspace looks empty, so the restore must land first.
- **What triggers a write.** `notifyChanged()` (every mutating op, UI and
  Python alike) schedules a debounced (2s) `persistWorkspace()`, and
  `pyodideStore.ts`'s `runPyodide()` additionally flushes immediately once
  a run finishes.
- **Storage**: one IndexedDB record per `WTPsessionID` (db
  `wtp-fs-persistence`, store `snapshots`), value `{ iv, ciphertext,
timestamp }` — AES-GCM, fresh random IV per write. Records older than 30
  days are pruned by age on every file worker startup (age-based, not
  "every record but this session's" — that would let one tab wipe another
  tab's still-live session).
- **What this does and doesn't protect against.** `sessionStorage` (the
  key) is scoped to the tab that created it, unlike `IndexedDB` (the
  ciphertext), which is shared across every tab of the origin — this is
  exactly why the key lives in `sessionStorage` rather than `localStorage`
  or IndexedDB itself. A same-origin script in a _different_ tab can see
  the ciphertext but not this tab's key, so it can't decrypt it.

## Known gotchas

- **`synclink exception: ...` console warnings are expected noise.**
  Synclink's `Task.poll()` unconditionally `console.warn`s every thrown
  SharedFS op, including ordinary control flow (`os.path.exists()` probing,
  `os.makedirs(..., exist_ok=True)`, import resolution). `fileWorkerFS.ts`
  filters that one exact message out; everything else still logs normally.

## Testing

`tests/e2e/file_system_tests.spec.ts` is the acceptance bar for changes
here — it drives the real UI (create/rename/move/delete/upload/drag-drop)
and exercises Python-side `os` module visibility end-to-end, including a
`Symlinks and Memory Mapping` suite (`os.symlink`/`readlink`/dangling-link
semantics, `mmap`/`msync` read-modify-flush round-trips) and a
`Persistence` suite (reload survival via the encrypted IndexedDB snapshot).
