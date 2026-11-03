/**
 * fs_isogit_wrapper.ts
 *
 * Promise-style fs wrapper for isomorphic-git
 *
 * This file adapts the project's IndexedDB-backed filesystem implementation
 * (functions in `src/file_system/fs_main.ts`) into a Node-like
 * `fs.promises`-style object that can be passed to isomorphic-git. Each
 * method lazily imports and delegates to the corresponding `fs_main` functions
 * (readFileFS, addFileFS, removeFileFS, listDirectoryKeysFS,
 * createDirectoryFS, removeDirectoryFS, getMetadataFS, existsFS, etc.).
 *
 * The wrapper intentionally implements a minimal, promise-only subset of
 * Node's fs API tailored for git operations (readFile, writeFile, readdir,
 * mkdir, rmdir, stat, lstat, unlink, ...). Some advanced features such as
 * symlinks, POSIX modes and recursive readdir are left as TODOs or
 * approximated when the backing store doesn't support them.
 *
 * ! Be aware that this implementation may not cover all edge cases or
 * ! behaviors of Node's fs module. Further enhancements may be needed based
 * ! on specific use cases and requirements.
 */

export const fsIsogit = {
  promises: {
    async readFile(
      path: string | Buffer,
      options?: any,
    ): Promise<string | Uint8Array> {
      const p = typeof path === "string" ? path : path.toString();

      // Lazily import
      const { readFileFS } = await import("./fs_main");

      let encoding: string | null | undefined;

      if (typeof options === "string") {
        encoding = options;
      } else if (options && typeof options === "object") {
        encoding = options.encoding;
        // options.signal (AbortSignal) is ignored for now, see https://nodejs.org/api/fs.html#filehandlereadfileoptions for more info
      }

      // If encoding is specified and not null, return a string
      if (encoding !== null && encoding !== undefined) {
        const result = await readFileFS(p, "text");
        if (
          encoding.toLowerCase() !== "utf-8" &&
          encoding.toLowerCase() !== "utf8"
        ) {
          console.warn(
            `fs_isogit_wrapper.readFile: encoding "${encoding}" is not utf-8; returning JS string.`,
          );
        }
        return result.content;
      }

      // No encoding specified => return binary as Uint8Array
      const result = await readFileFS(p, "bytes");
      const arrayBuffer = await result.blob!.arrayBuffer();
      return new Uint8Array(arrayBuffer);
    },

    // writeFile wrapper
    // Info: https://nodejs.org/api/fs.html#filehandlewritefiledata-options accepts more types of data
    // data <string> | <Buffer> | <TypedArray> | <DataView> | <AsyncIterable> | <Iterable> | <Stream>
    async writeFile(
      file: string | Buffer,
      data: string | Uint8Array | ArrayBuffer,
      options?: any,
    ): Promise<void> {
      const p = typeof file === "string" ? file : file.toString();

      // Lazily import addFileFS
      const { addFileFS } = await import("./fs_main");

      let encoding: string | undefined;
      if (typeof options === "string") {
        encoding = options;
      } else if (options && typeof options === "object") {
        encoding = options.encoding;
        // options.signal (AbortSignal) is ignored for now, see https://nodejs.org/api/fs.html#filehandlewritefiledata-options for more info
      }

      let toWrite: string | Blob | ArrayBuffer;

      // If data is a string, use as-is (addFileFS will TextEncode it)
      if (typeof data === "string") {
        if (
          encoding &&
          encoding.toLowerCase() !== "utf8" &&
          encoding.toLowerCase() !== "utf-8"
        ) {
          console.warn(
            `fs_isogit_wrapper.writeFile: encoding "${encoding}" is not utf-8; writing as UTF-8.`,
          );
        }
        toWrite = data;
      } else if (data instanceof ArrayBuffer) {
        toWrite = data;
      } else if (ArrayBuffer.isView(data)) {
        const view = data as ArrayBufferView;
        toWrite = view.buffer.slice(
          view.byteOffset,
          view.byteOffset + view.byteLength,
        ) as ArrayBuffer;
      } else if (typeof (data as any)[Symbol.asyncIterator] === "function") {
        const chunks: Uint8Array[] = [];
        for await (const chunk of data as AsyncIterable<Uint8Array>) {
          chunks.push(chunk);
        }
        const total = chunks.reduce((s, c) => s + c.byteLength, 0);
        const combined = new Uint8Array(total);
        let offset = 0;
        for (const c of chunks) {
          combined.set(c, offset);
          offset += c.byteLength;
        }
        toWrite = combined.buffer.slice(
          combined.byteOffset,
          combined.byteOffset + combined.byteLength,
        );
      } else if (typeof (data as any)[Symbol.iterator] === "function") {
        const chunks: Uint8Array[] = [];
        for (const chunk of data as Iterable<Uint8Array>) {
          chunks.push(chunk);
        }
        const total = chunks.reduce((s, c) => s + c.byteLength, 0);
        const combined = new Uint8Array(total);
        let offset = 0;
        for (const c of chunks) {
          combined.set(c, offset);
          offset += c.byteLength;
        }
        toWrite = combined.buffer.slice(
          combined.byteOffset,
          combined.byteOffset + combined.byteLength,
        );
      } else if (typeof Blob !== "undefined" && (data as any) instanceof Blob) {
        toWrite = data;
      } else {
        console.warn(
          `fs_isogit_wrapper.writeFile: unsupported data type, coercing to string.`,
        );
        toWrite = String(data as any);
      }

      await addFileFS(p, toWrite, false);
      return;
    },

    async unlink(path: string | Buffer): Promise<void> {
      const p = typeof path === "string" ? path : path.toString();
      const { removeFileFS } = await import("./fs_main");
      await removeFileFS(p);
      return;
    },

    async readdir(path: string | Buffer, options?: any): Promise<any[]> {
      const p = typeof path === "string" ? path : path.toString();
      const { listDirectoryKeysFS } = await import("./fs_main");

      let withFileTypes = false;
      let recursive = false;

      if (options && typeof options === "object") {
        withFileTypes = !!options.withFileTypes;
        recursive = !!options.recursive;
      }

      if (withFileTypes)
        throw new Error(
          "fs_isogit_wrapper.readdir: withFileTypes not implemented",
        );
      if (recursive)
        throw new Error("fs_isogit_wrapper.readdir: recursive not implemented");

      const { files, directories } = await listDirectoryKeysFS(p);
      return directories.concat(files);
    },

    async mkdir(
      path: string | Buffer | URL,
      options?: any,
    ): Promise<string | undefined> {
      const rawPath =
        path instanceof URL
          ? path.pathname
          : typeof path === "string"
            ? path
            : path.toString();

      let recursive = false;
      let mode: number | undefined = undefined;

      if (typeof options === "number") {
        mode = options;
      } else if (options && typeof options === "object") {
        recursive = !!options.recursive;
        mode = options.mode;
      }

      if (typeof mode !== "undefined") {
        // POSIX modes are not supported in this environment.
        console.warn("fs_isogit_wrapper.mkdir: 'mode' option is ignored.");
      }

      const normalized = rawPath
        .replace(/^\/+/, "")
        .replace(/\\+/g, "/")
        .replace(/\/+$/, "");

      if (!normalized) {
        const err: any = new Error(
          `EPERM: operation not permitted, mkdir '${rawPath}'`,
        );
        err.code = "EPERM";
        throw err;
      }

      const { createDirectoryFS, existsFS, getMetadataFS } = await import(
        "./fs_main"
      );

      // Helper to create a single directory and return whether it was created
      async function createOne(dir: string): Promise<boolean> {
        const exists = await existsFS(dir);
        if (exists) {
          const md = await getMetadataFS(dir);
          if (md.type === "directory") return false;
          const err: any = new Error(
            `ENOTDIR: not a directory, mkdir '${dir}'`,
          );
          err.code = "ENOTDIR";
          throw err;
        }
        await createDirectoryFS(dir, false);
        return true;
      }

      if (recursive) {
        // Build ancestor list and create as needed
        const parts = normalized.split("/").filter(Boolean);
        let current = "";
        let firstCreated: string | undefined = undefined;

        for (let i = 0; i < parts.length; i++) {
          current = i === 0 ? parts[0] : `${current}/${parts[i]}`;
          const created = await createOne(current);
          if (created && !firstCreated) firstCreated = current;
        }
        return firstCreated; // Node returns the first newly created path, or undefined
      }

      // non-recursive behavior: if directory exists -> error EEXIST, else create
      const exists = await existsFS(normalized);
      if (exists) {
        const err: any = new Error(
          `EEXIST: file already exists, mkdir '${rawPath}'`,
        );
        err.code = "EEXIST";
        throw err;
      }

      await createDirectoryFS(normalized, false);
      return undefined;
    },

    async rmdir(path: string | Buffer | URL, options?: any): Promise<void> {
      const rawPath =
        path instanceof URL
          ? path.pathname
          : typeof path === "string"
            ? path
            : path.toString();

      let recursive = false;
      if (typeof options === "boolean") {
        recursive = options; // legacy boolean signature
      } else if (options && typeof options === "object") {
        recursive = !!options.recursive;
      }

      const normalized = rawPath
        .replace(/^\/+/, "")
        .replace(/\\+/g, "/")
        .replace(/\/+$/, "");

      if (!normalized) {
        const err: any = new Error(
          `EPERM: operation not permitted, rmdir '${rawPath}'`,
        );
        err.code = "EPERM";
        throw err;
      }

      const { removeDirectoryFS, existsFS, getMetadataFS } = await import(
        "./fs_main"
      );

      const exists = await existsFS(normalized);
      if (!exists) {
        const err: any = new Error(
          `ENOENT: no such file or directory, rmdir '${rawPath}'`,
        );
        err.code = "ENOENT";
        throw err;
      }

      const md = await getMetadataFS(normalized);
      if (md.type === "file") {
        const err: any = new Error(
          `ENOTDIR: not a directory, rmdir '${rawPath}'`,
        );
        err.code = "ENOTDIR";
        throw err;
      }

      await removeDirectoryFS(normalized, recursive);
    },

    async stat(path: string | Buffer, options?: any): Promise<any> {
      const rawPath =
        path instanceof URL
          ? path.pathname
          : typeof path === "string"
            ? path
            : path.toString();

      const normalized = rawPath.replace(/^\/+/, "").replace(/\/*$/, "");

      const { getMetadataFS } = await import("./fs_main");

      let md;
      try {
        md = await getMetadataFS(normalized);
      } catch (e) {
        const err: any = new Error(
          `ENOENT: no such file or directory, stat '${rawPath}'`,
        );
        err.code = "ENOENT";
        throw err;
      }

      const useBigInt = !!(
        options &&
        typeof options === "object" &&
        options.bigint
      );

      const mode = md.type === "directory" ? 16877 : 33206;
      const sizeNum = md.size || 0;
      const mtime = md.modified || new Date();
      const ctime = md.modified || new Date();
      const birthtime = md.created || new Date();

      if (useBigInt) {
        const size = BigInt(sizeNum);
        const mtimeMs = BigInt(Math.floor(mtime.getTime()));
        const ctimeMs = BigInt(Math.floor(ctime.getTime()));
        const birthtimeMs = BigInt(Math.floor(birthtime.getTime()));

        const atimeMs = mtimeMs;

        const nsFactor = BigInt(1000000);

        const stats = {
          dev: 0n,
          ino: 0n,
          mode: BigInt(mode),
          nlink: 1n,
          uid: 0n,
          gid: 0n,
          rdev: 0n,
          size: size,
          blksize: 4096n,
          blocks: BigInt(Math.ceil(Number(size) / 512)),
          atimeMs: atimeMs,
          mtimeMs: mtimeMs,
          ctimeMs: ctimeMs,
          birthtimeMs: birthtimeMs,
          atimeNs: atimeMs * nsFactor,
          mtimeNs: mtimeMs * nsFactor,
          ctimeNs: ctimeMs * nsFactor,
          birthtimeNs: birthtimeMs * nsFactor,
          atime: new Date(Number(atimeMs)),
          mtime: new Date(Number(mtimeMs)),
          ctime: new Date(Number(ctimeMs)),
          birthtime: new Date(Number(birthtimeMs)),
          isFile() {
            return md.type === "file";
          },
          isDirectory() {
            return md.type === "directory";
          },
          isSymbolicLink() {
            return false;
          },
        } as any;

        return stats;
      }

      // number-based stats
      const atimeMs = mtime.getTime();
      const mtimeMs = mtime.getTime();
      const ctimeMs = ctime.getTime();
      const birthtimeMs = birthtime.getTime();

      const stats = {
        dev: 0,
        ino: 0,
        mode: mode,
        nlink: 1,
        uid: 0,
        gid: 0,
        rdev: 0,
        size: sizeNum,
        blksize: 4096,
        blocks: Math.ceil(sizeNum / 512),
        atimeMs: atimeMs,
        mtimeMs: mtimeMs,
        ctimeMs: ctimeMs,
        birthtimeMs: birthtimeMs,
        atime: new Date(atimeMs),
        mtime: new Date(mtimeMs),
        ctime: new Date(ctimeMs),
        birthtime: new Date(birthtimeMs),
        isFile() {
          return md.type === "file";
        },
        isDirectory() {
          return md.type === "directory";
        },
        isSymbolicLink() {
          return false;
        },
      } as any;

      return stats;
    },

    async lstat(path: string | Buffer, options?: any): Promise<any> {
      // No symlink support; lstat behaves identically to stat.
      return this.stat(path, options);
    },

    async readlink(_path: string | Buffer, _options?: any): Promise<string> {
      throw new Error("fs_isogit_wrapper.readlink: symlinks not supported");
    },

    async symlink(
      _target: string | Buffer,
      _path: string | Buffer,
    ): Promise<void> {
      throw new Error("fs_isogit_wrapper.symlink: symlinks not supported");
    },

    async chmod(_path: string | Buffer, _mode: number): Promise<void> {
      throw new Error("fs_isogit_wrapper.chmod: POSIX modes not supported");
    },
  },
};

export default fsIsogit;
