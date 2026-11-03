import chokidar, { FSWatcher } from "chokidar";
import { dialog } from "electron";
import fs from "node:fs";
import path from "node:path";
import {
  getTypeFromExtension,
  isTextFile,
} from "../src/file_system/fileTypeUtils";

const activeWatchers = new Map<number, FSWatcher>();

/**
 * The folder the user picked, per window. Everything the renderer asks for has
 * to resolve inside it.
 */
const allowedRoots = new Map<number, string>();

/**
 * Resolves a renderer-supplied path and refuses anything outside the opened
 * folder.
 *
 * The renderer hands these handlers absolute paths, and the renderer is the
 * untrusted side - it runs user Python and page script - so without this check
 * every fs: channel is a read/write primitive for the whole disk. Symlinks are
 * resolved as far as the path exists, so a link inside the folder cannot be
 * used to step out of it.
 */
async function resolveInsideRoot(
  event: Electron.IpcMainInvokeEvent,
  candidate: string,
): Promise<string> {
  const root = allowedRoots.get(event.sender.id);
  if (!root) {
    throw new Error("No folder is open");
  }
  const realRoot = await fs.promises.realpath(root);
  const resolved = await realpathOfNearestExisting(
    path.resolve(realRoot, candidate),
  );
  if (resolved !== realRoot && !resolved.startsWith(realRoot + path.sep)) {
    throw new Error(
      `Refusing to touch "${candidate}": outside the opened folder`,
    );
  }
  return resolved;
}

/**
 * realpath() for a path that may not exist yet, as when creating a file:
 * resolves the deepest existing ancestor and re-appends the rest.
 */
async function realpathOfNearestExisting(target: string): Promise<string> {
  try {
    return await fs.promises.realpath(target);
  } catch {
    const parent = path.dirname(target);
    if (parent === target) {
      return target;
    }
    return path.join(
      await realpathOfNearestExisting(parent),
      path.basename(target),
    );
  }
}

export async function handleOpenFolder(event: Electron.IpcMainInvokeEvent) {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ["openDirectory"],
  });

  if (canceled) {
    return null;
  }

  // Opening a folder is the only way a path becomes reachable at all.
  allowedRoots.set(event.sender.id, await fs.promises.realpath(filePaths[0]));

  return filePaths[0];
}

export async function handleReadDirectory(
  event: Electron.IpcMainInvokeEvent,
  dirPath: string,
) {
  try {
    const safeDir = await resolveInsideRoot(event, dirPath);
    const items = await fs.promises.readdir(safeDir, {
      withFileTypes: true,
      recursive: true,
    });

    return (
      items
        .filter((item) => !item.name.startsWith("."))
        // A symlink is the one entry whose contents can sit outside the folder.
        .filter((item) => !item.isSymbolicLink())
        .map((item) => {
          const itemPath = item.parentPath
            ? path.join(item.parentPath, item.name)
            : item.name;
          return {
            name: item.name,
            path: itemPath,
            isDirectory: item.isDirectory(),
            content: item.isFile() ? readFile(itemPath) : null,
          };
        })
    );
  } catch (error) {
    console.error("Failed to read directory: ", error);
    throw error;
  }
}

export async function handleWatchFolder(
  event: Electron.IpcMainInvokeEvent,
  dirPath: string,
) {
  const safeDir = await resolveInsideRoot(event, dirPath);
  const watcher = activeWatchers.get(event.sender.id);
  watcher?.close();

  const fileWatcher = chokidar.watch(safeDir, {
    ignored: /(^|[\/\\])\../,
    persistent: true,
    awaitWriteFinish: {
      pollInterval: 100,
      stabilityThreshold: 200,
    },
  });

  activeWatchers.set(event.sender.id, fileWatcher);

  fileWatcher.on("all", (eventName, filePath) => {
    event.sender.send("file-tree-update", {
      event: eventName, // 'add', 'unlink', 'addDir', 'unlinkDir', 'change'
      path: filePath,
    });
  });

  event.sender.once("destroyed", () => {
    const watcher = activeWatchers.get(event.sender.id);
    if (watcher) {
      watcher.close();
      activeWatchers.delete(event.sender.id);
    }
    allowedRoots.delete(event.sender.id);
  });
}

export async function handleReadFile(
  event: Electron.IpcMainInvokeEvent,
  filePath: string,
) {
  return readFile(await resolveInsideRoot(event, filePath));
}

export async function handleWriteFile(
  event: Electron.IpcMainInvokeEvent,
  filePath: string,
  content: string | ArrayBuffer,
) {
  try {
    const safePath = await resolveInsideRoot(event, filePath);
    if (typeof content === "string") {
      await fs.promises.writeFile(safePath, content, "utf-8");
    } else {
      const buffer = Buffer.from(content);
      await fs.promises.writeFile(safePath, buffer);
    }
  } catch (error) {
    console.error("Failed to write file: ", error);
    throw error;
  }
}

export async function handleCreateItem(
  event: Electron.IpcMainInvokeEvent,
  parentPath: string,
  type: "file" | "directory",
  name: string,
) {
  try {
    // The joined path is what gets checked, so a "../" in the name is caught
    // here rather than relying on the renderer having validated it.
    const newPath = await resolveInsideRoot(event, path.join(parentPath, name));
    if (type === "file") {
      await fs.promises.writeFile(newPath, "", "utf-8");
    } else {
      await fs.promises.mkdir(newPath, { recursive: true });
    }
  } catch (error) {
    console.error("Failed to write file: ", error);
    throw error;
  }
}

export async function handleMoveItem(
  event: Electron.IpcMainInvokeEvent,
  oldPath: string,
  newPath: string,
) {
  try {
    await fs.promises.rename(
      await resolveInsideRoot(event, oldPath),
      await resolveInsideRoot(event, newPath),
    );
  } catch (error) {
    console.error("Failed to move item: ", error);
    throw error;
  }
}

export async function handleCopyItem(
  event: Electron.IpcMainInvokeEvent,
  source: string,
  destination: string,
) {
  try {
    await fs.promises.cp(
      await resolveInsideRoot(event, source),
      await resolveInsideRoot(event, destination),
      { recursive: true },
    );
  } catch (error) {
    console.error("Failed to move item: ", error);
    throw error;
  }
}

export async function handleDeleteItem(
  event: Electron.IpcMainInvokeEvent,
  itemPath: string,
) {
  try {
    const safePath = await resolveInsideRoot(event, itemPath);
    const stat = await fs.promises.stat(safePath);
    if (stat.isDirectory()) {
      await fs.promises.rmdir(safePath, { recursive: true });
    } else {
      await fs.promises.unlink(safePath);
    }
  } catch (error) {
    console.error("Failed to delete item: ", error);
    throw error;
  }
}

function readFile(filePath: string) {
  try {
    const mimeType = getTypeFromExtension(filePath);
    if (isTextFile(mimeType, filePath)) {
      return fs.readFileSync(filePath, "utf-8");
    } else {
      const { buffer } = fs.readFileSync(filePath, null);
      return buffer;
    }
  } catch (error) {
    console.error("Failed to read file: ", error);
    throw error;
  }
}
