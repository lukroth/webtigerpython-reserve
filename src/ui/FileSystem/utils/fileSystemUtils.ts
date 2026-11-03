/**
 * File System Utility Functions
 *
 * Collection of pure utility functions for file system path manipulation, validation,
 * and file operations.
 *
 * Core Categories:
 * - Path Manipulation: Extract names and construct paths
 * - Workspace Context: Get workspace root folder path
 * - File Extension Handling: Split name into base and extension
 * - Name Validation: Validate file/directory names (used in renaming)
 * - Path Comparison: Check relationships between paths and directory structures
 * - File Opening: Automatically select and opens a file in the editor (e.g., after import/upload/clone)
 *
 * Used throughout the file system interface for consistent path handling,
 * name validation, and file opening across different components.
 */

//#region Path Manipulation

/**
 * Extracts the item name (file or directory name) from a full path
 * @param path - Full path (e.g., "folder/subfolder/file.txt")
 * @returns Item name (e.g., "file.txt")
 */
export function getItemNameFromPath(path: string): string {
  return path.includes("/") ? path.split("/").pop()! : path;
}

/**
 * Constructs a new path by joining a directory path with an item name
 * @param directoryPath - Parent directory path (empty string for root)
 * @param itemName - Name of the file or directory
 * @returns Combined path
 */
export function constructPath(directoryPath: string, itemName: string): string {
  return directoryPath ? `${directoryPath}/${itemName}` : itemName;
}

//#endregion

//#region Workspace Context

/**
 * Get the current workspace root folder
 * The workspace root can be:
 * - A Git repository folder (when working with git)
 * - A OneDrive synced folder (when working with OneDrive)
 * - Empty string (for standard file system without special folders)
 *
 * Priority: OneDrive folder > Git repository folder > Empty
 * @returns The workspace root folder name, or empty string if no root is set
 */
export function getWorkspaceRoot(): string {
  // Check for OneDrive folder
  try {
    const oneDriveFolderJson = sessionStorage.getItem(
      "webtiger:onedrive:folder",
    );
    if (oneDriveFolderJson) {
      const oneDriveFolder: { name: string; oneDrivePath?: string } =
        JSON.parse(oneDriveFolderJson);
      return oneDriveFolder.name;
    }
  } catch (error) {
    console.warn("Failed to parse OneDrive folder metadata:", error);
  }

  // Check for Git repository folder
  const gitRepoDir = sessionStorage.getItem("webtiger:git:lastRepoDir");
  if (gitRepoDir) {
    return gitRepoDir;
  }

  // No special root folder
  return "";
}

//#endregion

//#region File Extension Handling

/**
 * Gets the file extension from a filename
 * @param fileName - Name of the file (e.g., "document.txt")
 * @returns File extension including dot (e.g., ".txt") or empty string if no extension
 */
export function getFileExtension(fileName: string): string {
  const lastDotIndex = fileName.lastIndexOf(".");
  return lastDotIndex === -1 ? "" : fileName.substring(lastDotIndex);
}

/**
 * Gets the base name (without extension) from a filename
 * @param fileName - Name of the file (e.g., "document.txt")
 * @returns Base name (e.g., "document")
 */
export function getBaseName(fileName: string): string {
  const lastDotIndex = fileName.lastIndexOf(".");
  return lastDotIndex === -1 ? fileName : fileName.substring(0, lastDotIndex);
}

//#endregion

//#region Name Validation

/**
 * Validates a file or directory name.
 *
 * One plain name, not a path: the separators are rejected along with the other
 * characters filesystems reserve, so nesting is expressed by where an item is
 * created rather than by typing "a/b/c".
 *
 * @param name - Name to validate
 * @param kind - Whether this names a file or a folder, for the error wording
 * @returns isValid, plus a localisation key for the reason when it is not
 */
export function validateFileName(
  name: string,
  kind: "file" | "folder" = "file",
): {
  isValid: boolean;
  error?: string;
} {
  const trimmed = name?.trim() ?? "";
  const key = (reason: string) => `UI-error.${kind}-name-${reason}`;

  if (!trimmed) {
    return { isValid: false, error: key("empty") };
  }
  if (/[<>:"/\\|?*]/.test(trimmed)) {
    return { isValid: false, error: key("invalid-chars") };
  }
  if (trimmed === "." || trimmed === "..") {
    return { isValid: false, error: key("reserved") };
  }
  if (trimmed.length > 255) {
    return { isValid: false, error: key("too-long") };
  }

  return { isValid: true };
}

//#endregion

//#region Path Comparison

/**
 * Checks if a path is a descendant of another path
 * @param childPath - Path to check
 * @param parentPath - Potential parent path
 * @returns True if childPath is inside parentPath
 */
export function isDescendantPath(
  childPath: string,
  parentPath: string,
): boolean {
  if (parentPath === "") return true; // Root contains everything
  return childPath.startsWith(parentPath + "/");
}

//#endregion

//#region File Opening

/**
 * Select the best file to open from a list of files.
 * Priority: main.py > main.py in subdirs > .py in root > any .py > text files > first file
 * @param files - Array of file paths (already filtered for visibility)
 * @returns The selected file path or null if no suitable file found
 */
function selectFileToOpen(files: string[]): string | null {
  if (files.length === 0) return null;

  // 1st preference: main.py in root
  if (files.includes("main.py")) {
    return "main.py";
  }

  // 2nd preference: main.py in subdirectories (closest to root)
  const mainPyInSubdir = files.find((file) => file.endsWith("/main.py"));
  if (mainPyInSubdir) {
    return mainPyInSubdir;
  }

  // 3rd preference: any .py file in root
  const pyInRoot = files.find(
    (file) => file.endsWith(".py") && !file.includes("/"),
  );
  if (pyInRoot) {
    return pyInRoot;
  }

  // 4th preference: any .py file anywhere
  const anyPy = files.find((file) => file.endsWith(".py"));
  if (anyPy) {
    return anyPy;
  }

  // 5th preference: any text file (common extensions)
  const textExtensions = [
    ".txt",
    ".md",
    ".json",
    ".xml",
    ".yml",
    ".yaml",
    ".html",
    ".css",
    ".js",
    ".ts",
  ];
  const textFile = files.find((file) =>
    textExtensions.some((ext) => file.endsWith(ext)),
  );
  if (textFile) {
    return textFile;
  }

  // 6th preference: just open the first visible file
  return files[0];
}

/**
 * Open a file in the editor after import/upload/clone operations.
 * If no file path is provided, automatically scans the filesystem and selects
 * the most suitable file to open based on priority rules.
 * Updates editor state and dispatches event for proper integration.
 * @param filePath - Optional path to the file to open. If not provided, automatically selects a file.
 */
export async function findAndOpenFile(filePath?: string): Promise<void> {
  try {
    let fileToOpen = filePath;

    // If no file path provided, scan filesystem and select best file
    if (!fileToOpen) {
      const { getAllFilePathsFS } = await import(
        "../../../file_system/fs_main"
      );
      const { isExcludedFromTree } = await import(
        "../composables/useFileSystemState"
      );

      const { files } = await getAllFilePathsFS();
      const visibleFiles = files.filter((file) => !isExcludedFromTree(file));

      const selectedFile = selectFileToOpen(visibleFiles);

      if (!selectedFile) {
        console.log("No suitable file found to open");
        return;
      }

      fileToOpen = selectedFile;
    } else {
      // An explicitly requested path is not necessarily a workspace file. The
      // error handler passes the filename out of a traceback, and a failure
      // with no user frame (e.g. `from does.not.exist import *`) reports the
      // runtime's own /tmp/python_runner/runner.py - which would otherwise be
      // "opened" here, leaving the editor pointed at a file that cannot exist.
      const { existsFS } = await import("../../../file_system/fs_main");
      if (!(await existsFS(fileToOpen))) {
        console.warn(`Not a workspace file, not opening: ${fileToOpen}`);
        return;
      }
    }

    const { codeStore } = await import("../../Editor/codeStore");
    const { editorStorage } = await import(
      "../../../file_system/sessionStorageManager"
    );
    const store = codeStore();

    // Update the currently open file state in codeStore and persist to sessionStorage
    store.currentOpenFile = fileToOpen;
    editorStorage.setCurrentOpenFile(fileToOpen);

    // Dispatch the same event used by FileSystemSidebar for consistency
    window.dispatchEvent(
      new CustomEvent("open-file-from-fs", {
        detail: { fileName: fileToOpen },
      }),
    );

    console.log(`Opened file: ${fileToOpen}`);
  } catch (e) {
    console.warn("Failed to open file:", e);
  }
}

//#endregion
