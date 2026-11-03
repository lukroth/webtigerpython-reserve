import {
  addFileFS,
  clearAllFS,
  createDirectoryFS,
  existsFS,
  removeDirectoryFS,
  removeFileFS,
  triggerFileSystemUpdate,
} from "@/file_system/fs_main";
import { codeStore } from "@/ui/Editor/codeStore";
import { checkAndUpdateRunFile } from "./useFileSystemState";

export function useLocalFolder({
  emitOpenFile,
}: {
  emitOpenFile: (filePath: string) => void;
}) {
  async function loadFolder(dirPath: string) {
    await clearAllFS();

    const items = await window.electronAPI.readDirectory(dirPath);

    for (const item of items) {
      const filePath = item.path
        .replace(/\\/g, "/")
        .replace(/^\//, "")
        .substring(dirPath.length);
      if (item.isDirectory) {
        if (!(await existsFS(filePath))) {
          await createDirectoryFS(filePath, false);
        }
      } else {
        await addFileFS(filePath, item.content || "", false);
      }
    }

    codeStore().setIsLocalFolder(true);
    codeStore().setLocalFolderPath(dirPath);

    triggerFileSystemUpdate();
    await checkAndUpdateRunFile();
    emitOpenFile(codeStore().runFile);

    window.electronAPI.watchFolder(dirPath, async ({ event, path }) => {
      const relativePath = path
        .replace(/\\/g, "/")
        .replace(/^\//, "")
        .substring(dirPath.length);
      switch (event) {
        case "change":
        case "add":
          const fileContent = await window.electronAPI.readFile(path);
          await addFileFS(relativePath, fileContent);
          break;
        case "unlink":
          await removeFileFS(relativePath);
          break;
        case "addDir":
          if (!(await existsFS(relativePath))) {
            await createDirectoryFS(relativePath);
          }
          break;
        case "unlinkDir":
          await removeDirectoryFS(relativePath, true);
          break;
      }
      emitOpenFile(codeStore().currentOpenFile);
    });
  }

  async function openFolder(dirPath?: string) {
    const targetDirPath = dirPath || (await window.electronAPI.openFolder());
    if (!targetDirPath) {
      return;
    }

    await loadFolder(targetDirPath);
  }

  return { openFolder };
}
