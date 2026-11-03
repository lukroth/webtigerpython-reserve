import { EventName } from "chokidar/handler.js";
import { contextBridge, ipcRenderer } from "electron";
import { ElectronAPI } from "./types";

contextBridge.exposeInMainWorld("electronAPI", {
  openFolder: () => ipcRenderer.invoke("dialog:openFolder"),
  readDirectory: (dirPath: string) =>
    ipcRenderer.invoke("fs:readDirectory", dirPath),
  watchFolder: async (
    dirPath: string,
    callback: (args: { event: EventName; path: string }) => void,
  ) => {
    await ipcRenderer.invoke("fs:watchFolder", dirPath);
    console.log("Watching folder:", dirPath);
    ipcRenderer.removeAllListeners("file-tree-update");
    ipcRenderer.on("file-tree-update", (_event, args) => {
      callback(args);
    });
  },
  readFile: (filePath: string) => ipcRenderer.invoke("fs:readFile", filePath),
  writeFile: (filePath: string, content: string | ArrayBuffer) =>
    ipcRenderer.invoke("fs:writeFile", filePath, content),
  createItem: (parentPath: string, type: "file" | "directory", name: string) =>
    ipcRenderer.invoke("fs:createItem", parentPath, type, name),
  moveItem: (oldPath: string, newPath: string) =>
    ipcRenderer.invoke("fs:moveItem", oldPath, newPath),
  copyItem: (source: string, destination: string) =>
    ipcRenderer.invoke("fs:copyItem", source, destination),
  deleteItem: (path: string) => ipcRenderer.invoke("fs:deleteItem", path),
} satisfies ElectronAPI);
