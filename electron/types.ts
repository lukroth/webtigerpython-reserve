import { EventName } from "chokidar/handler";

export type ElectronAPI = {
  openFolder: () => Promise<string | null>;
  readDirectory: (dirPath: string) => Promise<
    {
      name: string;
      path: string;
      isDirectory: boolean;
      content: string | ArrayBuffer | null;
    }[]
  >;
  watchFolder: (
    dirPath: string,
    callback: (args: { event: EventName; path: string }) => void,
  ) => void;
  readFile: (filePath: string) => Promise<string | ArrayBuffer>;
  writeFile: (filePath: string, content: string | ArrayBuffer) => Promise<void>;
  createItem: (
    parentPath: string,
    type: "file" | "directory",
    name: string,
  ) => Promise<void>;
  moveItem: (oldPath: string, newPath: string) => Promise<void>;
  copyItem: (source: string, destination: string) => Promise<void>;
  deleteItem: (path: string) => Promise<void>;
};
