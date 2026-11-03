/**
 * File Operations Composable
 *
 * Purpose
 * -------
 * Handles all file and directory CRUD operations for the file system UI.
 * Calls the appropriate fs_main.ts functions and manages editor integration.
 * Calls animation handlers for visual feedback during file system changes.
 *
 * Core Sections:
 * - Utility Functions: Helper functions for path manipulation, type checking, and generating unique filenames
 * - Open File Operation: Handles opening files in the editor with auto-saving and cursor position management
 * - Create Operations: Create new files and directories with user input, including intermediate directories
 * - Duplicate Operations: Duplicate files/directories with "(copy)" suffix
 * - Rename: Rename files/directories with editor state updates
 * - Delete: Remove files/directories with editor switching
 * - Move: Drag-and-drop operations with editor path updates
 *
 * Architecture
 * ------------
 * Uses dependency injection pattern via initFileOperations() to receive:
 * - File system state (fileNames, directories, rootPath)
 * - Tree manipulation functions (expandDirectoryAndParents, updateFileTree)
 * - Editor integration (emitOpenFile)
 * - Animation callbacks
 *
 * State Management:
 * - Local state: renamingFile (tracks which item is being renamed)
 * - Injected state: fileNames, directories, rootPath (reactive refs from parent)
 * - Editor state: Syncs with codeStore for currentOpenFile and runFile
 * - Animation state: Tracked by parent component, callbacks notify state changes
 * 
 * Integrates with:
 * - fs_main.ts: All file system backend operations
 * - codeStore: Editor state (currentOpenFile, runFile, code content)
 * - FileSystemSidebar.vue: Animation state and tree rendering
 * - fileSystemUtils.ts: Path manipulation utilities
 *
 * Potential Future Improvements as this file is large
 * ----------------------------------
 *
 * 1. UTIL CLEANUP: Path manipulation logic scattered across functions
 *    - Example: Extracting directory paths, constructing paths, normalizing trailing slashes
 *    - Consider: More utility functions in fileSystemUtils.ts
 *    - generateUniquePath should be in utils
 *
 * 2. MONOLITHIC STRUCTURE: Since this composable handles all operations
 *    - Consider splitting into:
 *      • useFileCreate - createEmptyFile, createDirectory, createIntermediateDirectories
 *      • useFileDuplicate - duplicateFile, duplicateDirectory
 *      • useFileDelete - deleteFileOrDirectory, deleteAllFiles, handleFileSwitch
 *      • useFileMove - moveFileOrDirectory, all animation coordination
 *      • useFileRename - renameFile, renameDirectory, rename state management
 *      • useFileOpen - openFile, runPythonFile, file switching logic
 *

 */

//#region Imports
import {
  addFileFS,
  copyDirectoryFS,
  copyFileFS,
  createDirectoryFS,
  getAllFilePathsFS,
  listDirectoryKeysFS,
  moveDirectoryFS,
  moveFileFS,
  readFileFS,
  removeDirectoryFS,
  removeFileFS,
  renameDirectoryFS,
  renameFileFS,
} from "@/file_system/fs_main";
import { getTypeFromExtension, isTextFile } from "@/file_system/fileTypeUtils";
import { pyodideStore } from "@/pyodide/pyodideStore";
import { alertStore } from "@/ui/Alerts/alertStore";
import { deviceStore } from "@/devices/deviceStore";
import { isFlatFilesystemDevice } from "@/devices/flatFilesystem";
import { ref } from "vue";
import { codeStore } from "../../Editor/codeStore";
import { userInputStore } from "../../UserInput/userInputStore";
import {
  constructPath,
  getItemNameFromPath,
  validateFileName,
} from "../utils/fileSystemUtils";
import {
  checkAndUpdateRunFile,
  getRunFile,
  setRunFile,
} from "./useFileSystemState";
//#endregion

export function useFileOperations() {
  //#region State Management

  // Rename state management
  const renamingFile = ref<string>("");

  // Dependencies - will be injected via initialization
  let fileNames = ref<string[]>([]);
  let directories = ref<string[]>([]);
  let rootPath = ref<string>("");
  let expandDirectoryAndParents: (path: string) => void = () => {};
  let updateFileTree: () => Promise<void> = async () => {};
  let emitOpenFile: (fileName: string) => void = () => {};

  // Animation dependencies - will be injected via initialization
  let startMoveOutAnimation:
    | ((
        sourcePath: string | string[],
        newPath?: string,
        targetPath?: string,
      ) => void)
    | null = null;
  let waitForMoveOutAnimation: (() => Promise<void>) | null = null;
  let startMoveInAnimation:
    | ((newPath: string, targetDir?: string, isNewItem?: boolean) => void)
    | null = null;
  let waitForMoveInAnimation: (() => Promise<void>) | null = null;
  let cleanupAnimationState:
    | ((
        sourcePath: string | string[],
        newPath?: string,
        isNewItem?: boolean,
      ) => void)
    | null = null;
  let cleanupAnimationStateOnError:
    | ((sourcePath: string | string[]) => void)
    | null = null;
  //#endregion

  //#region Utility Functions
  /**
   * Helper function to determine if a file should be treated as text based on its extension
   * Uses the isTextFile function from fs_main.ts for consistency
   * @param filePath - Path to the file
   * @returns True if file should be treated as text
   */
  function isTextFileWrapper(filePath: string): boolean {
    if (!filePath) return false;
    const mimeType = getTypeFromExtension(filePath);
    return isTextFile(mimeType, filePath);
  }

  /**
   * Utility function to determine if a path is a file or directory
   * Directories in the directories array now always end with "/"
   * @param filePath - Path to check
   * @returns "file", "directory", or null if not found
   */
  function getItemType(filePath: string): "file" | "directory" | null {
    if (!filePath) return null;

    // Check if path exists in our current data
    if (fileNames.value.includes(filePath)) {
      return "file";
    }
    // For directories, check both with and without trailing slash since input might vary
    else if (
      directories.value.includes(
        filePath.endsWith("/") ? filePath : filePath + "/",
      )
    ) {
      return "directory";
    }
    console.warn(`getItemType: Couldn't determine type for ${filePath}`);
    return null;
  }

  /**
   * Helper function to create all intermediate directories in a path
   * For example, for path "a/b/c" it creates "a/", "a/b/", and "a/b/c/"
   * @param directoryPath - The full directory path (e.g., "a/b/c")
   * @returns Array of newly created directory paths (without trailing slashes)
   */
  async function createIntermediateDirectories(
    directoryPath: string,
  ): Promise<string[]> {
    const newlyCreatedDirs: string[] = [];
    if (!directoryPath) return newlyCreatedDirs;

    // Split the path into individual directory names
    const pathParts = directoryPath
      .split("/")
      .filter((part) => part.length > 0);

    // Create each directory level progressively
    let currentPath = "";

    for (const part of pathParts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const currentPathWithSlash = currentPath + "/";

      // Check if this directory already exists in our current directories list
      if (directories.value.includes(currentPathWithSlash)) {
        console.log(`Directory ${currentPath} already exists`);
      } else {
        // Directory doesn't exist, create it
        console.log(`Creating intermediate directory: ${currentPath}`);
        await createDirectoryFS(currentPath, false);
        // Add to our local directories list immediately to avoid duplicate creation
        directories.value.push(currentPathWithSlash);
        // Track this as a newly created directory
        newlyCreatedDirs.push(currentPath);
      }
    }

    return newlyCreatedDirs;
  }

  /**
   * Helper function to generate a unique filename by adding counter suffixes (1), (2), etc.
   * @param filePath - The desired file path (including directory and filename)
   * @returns A unique file path that doesn't conflict with existing files
   */
  function generateUniquePath(filePath: string): string {
    // Extract directory path and filename
    const pathParts = filePath.split("/");
    const parentDir =
      pathParts.length > 1 ? pathParts.slice(0, -1).join("/") : "";
    const originalName = pathParts[pathParts.length - 1];

    // Extract base name and extension
    let baseName: string;
    let extension: string;

    if (!originalName.includes(".")) {
      // File without extension
      baseName = originalName;
      extension = "";
    } else {
      // File with extension
      const lastDotIndex = originalName.lastIndexOf(".");
      baseName = originalName.substring(0, lastDotIndex);
      extension = originalName.substring(lastDotIndex);
    }

    // Check for duplicates and add counter if needed
    let finalName = originalName;
    let counter = 0;

    while (true) {
      // Construct the test path
      const testPathParts = parentDir ? [parentDir, finalName] : [finalName];
      const testPath = testPathParts.join("/");

      // Check if this file name already exists
      const isDuplicate = fileNames.value.includes(testPath);

      if (!isDuplicate) {
        // Found a unique name
        break;
      }

      // Name exists, increment counter and try again
      counter++;
      finalName = `${baseName}(${counter})${extension}`;
    }

    // Return the final unique path
    return parentDir ? `${parentDir}/${finalName}` : finalName;
  }

  /**
   * Recursively get all files and directories within a directory
   * @param dirPath - The directory path to scan
   * @returns Array of all file and directory paths within the directory
   */
  async function getAllItemsInDirectory(dirPath: string): Promise<string[]> {
    const allItems: string[] = [];

    try {
      const contents = await listDirectoryKeysFS(dirPath);

      // Add all files in this directory
      for (const file of contents.files) {
        const filePath = dirPath ? `${dirPath}/${file}` : file;
        allItems.push(filePath);
      }

      // Add all subdirectories and recursively get their contents
      for (const dir of contents.directories) {
        const dirFullPath = dirPath ? `${dirPath}/${dir}` : dir;
        allItems.push(dirFullPath);

        // Recursively get contents of subdirectory
        const subItems = await getAllItemsInDirectory(dirFullPath);
        allItems.push(...subItems);
      }
    } catch (error) {
      console.error(`Error getting items in directory ${dirPath}:`, error);
    }

    return allItems;
  }
  //#endregion

  //#region Initialization
  /**
   * Initialize function to set dependencies from parent component
   */
  function initFileOperations(deps: {
    fileNames: typeof fileNames;
    directories: typeof directories;
    rootPath: typeof rootPath;
    expandDirectoryAndParents: typeof expandDirectoryAndParents;
    updateFileTree: typeof updateFileTree;
    emitOpenFile: typeof emitOpenFile;
    // Animation functions
    startMoveOutAnimation: (
      sourcePath: string | string[],
      newPath?: string,
      targetPath?: string,
    ) => void;
    waitForMoveOutAnimation: () => Promise<void>;
    startMoveInAnimation: (
      newPath: string,
      targetDir?: string,
      isNewItem?: boolean,
    ) => void;
    waitForMoveInAnimation: () => Promise<void>;
    cleanupAnimationState: (
      sourcePath: string | string[],
      newPath?: string,
      isNewItem?: boolean,
    ) => void;
    cleanupAnimationStateOnError: (sourcePath: string | string[]) => void;
  }) {
    fileNames = deps.fileNames;
    directories = deps.directories;
    rootPath = deps.rootPath;
    expandDirectoryAndParents = deps.expandDirectoryAndParents;
    updateFileTree = deps.updateFileTree;
    emitOpenFile = deps.emitOpenFile;

    // Animation functions
    startMoveOutAnimation = deps.startMoveOutAnimation;
    waitForMoveOutAnimation = deps.waitForMoveOutAnimation;
    startMoveInAnimation = deps.startMoveInAnimation;
    waitForMoveInAnimation = deps.waitForMoveInAnimation;
    cleanupAnimationState = deps.cleanupAnimationState;
    cleanupAnimationStateOnError = deps.cleanupAnimationStateOnError;
  }
  //#endregion

  //#region Open File Operation
  /**
   * Opens a file in the editor by emitting an event for Editor.vue to handle
   * @param filePath - Full path of file to open (including directory path)
   * @param autoSaveCurrent - Whether to auto-save the current file before switching (default: true)
   * @param skipIfAlreadyOpen - If true, skips opening if the file is already open (default: false) (used for file upload: file already open gets overwritten by upload)
   */
  async function openFile(
    filePath: string,
    autoSaveCurrent: boolean = true,
    skipIfAlreadyOpen: boolean = false,
  ) {
    const store = codeStore();
    const currentFileName = store.currentOpenFile;
    // Prevent unnecessary operations if file is already open
    if (!skipIfAlreadyOpen && filePath === currentFileName) {
      return;
    }

    try {
      // Save cursor position for current file before switching
      if (currentFileName && isTextFileWrapper(currentFileName)) {
        store.saveCursorPosition(currentFileName);
      }

      // Auto-save current file before switching (only for text files)
      const { files } = await getAllFilePathsFS();
      if (
        currentFileName &&
        autoSaveCurrent &&
        files.includes(currentFileName) &&
        isTextFileWrapper(currentFileName)
      ) {
        await addFileFS(currentFileName, store.code, false);
      }

      // Open the requested file in the Editor
      emitOpenFile(filePath);
    } catch (error) {
      alertStore().showAlert(
        "warning",
        `Failed to save current file before switching: ${error}`,
      );
      // Still try to open the new file even if saving failed
      emitOpenFile(filePath);
    }
  }

  //#region Create Operations

  /**
   * Creates a new empty file with user-specified name at the given path
   * @param parentPath - Parent directory path (empty string for root)
   */
  async function createEmptyFile(parentPath: string = "") {
    //PART 1: Prompt user for filename & validate input
    const promptText = "UI-dialog.enter-file-name";
    const filename = await userInputStore().textInput(
      promptText,
      "new.py",
      "filename",
    );
    const trimmed = filename.trim();
    if (!trimmed) {
      alertStore().showAlert("warning", "UI-error.file-name-empty", 8000);
      return;
    }
    // Backstop for the dialog's live rule: one plain name, never a path.
    const fileNameCheck = validateFileName(trimmed);
    if (!fileNameCheck.isValid) {
      alertStore().showAlert("error", fileNameCheck.error!, 8000);
      return;
    }

    // Get effective parent path (rootPath.value if parentPath is empty and we're in git or onedrive mode)
    const effectiveParentPath =
      !parentPath && rootPath.value ? rootPath.value : parentPath;
    let finalPath = effectiveParentPath
      ? `${effectiveParentPath}/${trimmed}`
      : trimmed;

    // If no file extension provided, add .py extension
    if (!/\.[^.\s]+$/.test(trimmed)) {
      finalPath += ".py";
    }

    // PART 2: Generate unique filename if duplicates exist
    finalPath = generateUniquePath(finalPath);

    //PART 3: Create intermediate directories if needed and then create the file
    try {
      // Check if the file path contains directories that need to be created
      const fullDirectoryPath = finalPath.includes("/")
        ? finalPath.substring(0, finalPath.lastIndexOf("/"))
        : "";

      let newlyCreatedDirs: string[] = [];
      if (fullDirectoryPath) {
        newlyCreatedDirs =
          await createIntermediateDirectories(fullDirectoryPath);
      }

      // ===== MOVE-IN ANIMATION =====
      // Step 1: Auto-expand parent directories
      const expandPath = parentPath || fullDirectoryPath;
      if (expandPath) {
        expandDirectoryAndParents(expandPath);
      }

      // Step 2: Set move-in animation
      // Use startMoveInAnimation with isNewItem=true for newly created items
      if (startMoveInAnimation) {
        const moveInAnimFn = startMoveInAnimation;
        // Animate the file itself
        moveInAnimFn(finalPath, fullDirectoryPath || "", true);

        // Also animate any newly created intermediate directories
        newlyCreatedDirs.forEach((dir) => {
          const dirParent = dir.includes("/")
            ? dir.substring(0, dir.lastIndexOf("/"))
            : "";
          moveInAnimFn(dir, dirParent, true);
        });
      }

      // Step 3: Create the file in the file system
      // This triggers "files-fs-changed" event which auto-rebuilds tree
      await addFileFS(finalPath, "");
      if (codeStore().isLocalFolder) {
        await window.electronAPI.writeFile(
          [codeStore().localFolderPath, finalPath].join("/"),
          "",
        );
      }

      // Step 4: Wait for move-in animation to complete
      if (waitForMoveInAnimation) {
        await waitForMoveInAnimation();
      }
      // ===== ANIMATION END =====

      // Open the newly created file in the editor
      await openFile(finalPath);
    } catch (error) {
      alertStore().showAlert("error", `Failed to create file: ${error}`);
    } finally {
      // Clean up animation state after file creation
      if (cleanupAnimationState) {
        cleanupAnimationState(finalPath, finalPath, true);
        // Also clean up any intermediate directories that were created
        const fullDirectoryPath = finalPath.includes("/")
          ? finalPath.substring(0, finalPath.lastIndexOf("/"))
          : "";
        if (fullDirectoryPath) {
          const pathParts = fullDirectoryPath
            .split("/")
            .filter((part) => part.length > 0);
          let currentPath = "";
          for (const part of pathParts) {
            currentPath = currentPath ? `${currentPath}/${part}` : part;
            cleanupAnimationState(currentPath, currentPath, true);
          }
        }
      }
    }
  }

  /**
   * Creates a new directory with user-specified name at the given path
   * @param parentPath - Parent directory path (empty string for root)
   */
  async function createDirectory(parentPath: string = "") {
    // The micro:bit/Calliope filesystem has no directories at all, so creating
    // one here would only produce a workspace that can't be flashed (and that
    // the next device switch would have to undo).
    if (isFlatFilesystemDevice(deviceStore().currentDeviceName)) {
      alertStore().showAlert("warning", "device.flat-fs-no-folders");
      return;
    }
    const promptText = "UI-dialog.enter-folder-name";
    const directoryName = await userInputStore().textInput(
      promptText,
      "newdir",
      "foldername",
    );
    const trimmed = directoryName.trim();
    if (!trimmed) {
      alertStore().showAlert("warning", "UI-error.folder-name-empty");
      return;
    }
    // Backstop for the dialog's live rule: one folder, never a path.
    const dirNameCheck = validateFileName(trimmed, "folder");
    if (!dirNameCheck.isValid) {
      alertStore().showAlert("error", dirNameCheck.error!, 8000);
      return;
    }

    // Prepend rootPath if we're in git or onedrive mode and parentPath is empty (root)
    const effectiveParentPath =
      !parentPath && rootPath.value ? rootPath.value : parentPath;
    // Construct the full path
    let fullPath = effectiveParentPath
      ? `${effectiveParentPath}/${trimmed}`
      : trimmed;

    try {
      // ===== MOVE-IN ANIMATION =====
      // Step 1: Auto-expand parent directories
      const expandPath =
        parentPath ||
        (fullPath.includes("/")
          ? fullPath.substring(0, fullPath.lastIndexOf("/"))
          : "");
      if (expandPath) {
        expandDirectoryAndParents(expandPath);
      }

      // Step 2: Set move-in animation state BEFORE creating the directory
      if (startMoveInAnimation) {
        startMoveInAnimation(fullPath, expandPath, true);
      }

      // Step 3: Create the directory
      // Check if the directory path contains intermediate directories that need to be created
      // If fullPath contains "/", we need to create all intermediate directories
      let newlyCreatedDirs: string[] = [];
      if (fullPath.includes("/")) {
        // Create all intermediate directories including the final one
        newlyCreatedDirs = await createIntermediateDirectories(fullPath);

        // Animate any newly created intermediate directories (excluding the final one)
        if (startMoveInAnimation) {
          const moveInAnimFn = startMoveInAnimation;
          newlyCreatedDirs.slice(0, -1).forEach((dir) => {
            const dirParent = dir.includes("/")
              ? dir.substring(0, dir.lastIndexOf("/"))
              : "";
            moveInAnimFn(dir, dirParent, true);
          });
        }

        await updateFileTree();
      } else {
        // Simple single-level directory, create directly
        await createDirectoryFS(fullPath);
      }

      if (codeStore().isLocalFolder) {
        await window.electronAPI.createItem(
          codeStore().localFolderPath,
          "directory",
          fullPath,
        );
      }

      // Step 4: Wait for move-in animation to complete
      if (waitForMoveInAnimation) {
        await waitForMoveInAnimation();
      }
      // ===== ANIMATION END =====

      console.log(`Directory '${fullPath}' created successfully`);
    } catch (error) {
      alertStore().showAlert("error", `Failed to create directory: ${error}`);
    } finally {
      // Always clean up animation state after directory creation
      if (cleanupAnimationState) {
        cleanupAnimationState(fullPath, fullPath, true);
        // Also clean up any intermediate directories that were created
        if (fullPath.includes("/")) {
          const pathParts = fullPath
            .split("/")
            .filter((part) => part.length > 0);
          let currentPath = "";
          for (const part of pathParts.slice(0, -1)) {
            // Exclude the final directory
            currentPath = currentPath ? `${currentPath}/${part}` : part;
            cleanupAnimationState(currentPath, currentPath, true);
          }
        }
      }
    }
  }

  /**
   * Helper function for directory actions - creates a new file in the specified directory
   * @param dirPath - Directory path to create file in
   */
  function addFileToDirectory(dirPath: string) {
    if (dirPath === "/") {
      dirPath = "";
    }
    createEmptyFile(dirPath);
  }

  /**
   * Helper function for directory actions - creates a new directory in the specified directory
   * @param dirPath - Directory path to create directory in
   */
  function addDirectoryToDirectory(dirPath: string) {
    if (dirPath === "/") {
      dirPath = "";
    }
    createDirectory(dirPath);
  }

  //#endregion
  //#region Duplicate Operation

  /**
   * Duplicate a file or directory to a new location with "(copy)" suffix
   * Saves editor content before copying and opens the copy afterwards
   * @param filePath - Path of the file or directory to copy
   */
  async function duplicateFileOrDirectory(filePath: string) {
    const itemType = getItemType(filePath);
    let newFilePath: string = "";

    try {
      const store = codeStore();

      // PART 1: Save current editor content if this file is currently open
      if (store.currentOpenFile && isTextFileWrapper(store.currentOpenFile)) {
        //The currently open file is being copied directly or is inside a directory being copied
        if (
          store.currentOpenFile === filePath ||
          store.currentOpenFile.startsWith(filePath + "/")
        ) {
          await addFileFS(store.currentOpenFile, store.code, false);
        }
      }

      // PART 2: Generate new filename with "(copy)" suffix and handle duplicates
      const fileName = filePath.split("/").pop() || filePath;
      const pathParts = filePath.split("/");

      // Create a copy with "(copy)" suffix before the extension
      const lastDotIndex = fileName.lastIndexOf(".");
      let copyFileName: string;

      if (lastDotIndex > 0) {
        const nameWithoutExt = fileName.substring(0, lastDotIndex);
        const extension = fileName.substring(lastDotIndex);
        copyFileName = `${nameWithoutExt}(copy)${extension}`;
      } else {
        copyFileName = `${fileName}(copy)`;
      }

      // Construct the initial copy path
      const initialCopyPathParts = [...pathParts];
      initialCopyPathParts[initialCopyPathParts.length - 1] = copyFileName;
      const initialCopyPath = initialCopyPathParts.join("/");

      // Generate unique path using the utility function (only for files)
      if (itemType === "directory") {
        // For directories, this will lead to an error if the copy already exists
        newFilePath = initialCopyPath;
      } else {
        // For files, use the unique path generator
        newFilePath = generateUniquePath(initialCopyPath);
      }

      // PART 3: Auto-expand parent directory
      const parentPath = newFilePath.includes("/")
        ? newFilePath.substring(0, newFilePath.lastIndexOf("/"))
        : "";
      if (parentPath) {
        expandDirectoryAndParents(parentPath);
      }

      // ===== MOVE-IN ANIMATION =====
      // Step 1: Set move-in animation state
      if (startMoveInAnimation) {
        startMoveInAnimation(newFilePath, parentPath, true);
      }

      // Step 2: Perform the duplicate operation
      if (itemType === "directory") {
        // Case 1: It is a directory
        // Check if target directory already exists
        const targetDirWithSlash = newFilePath.endsWith("/")
          ? newFilePath
          : newFilePath + "/";

        if (directories.value.includes(targetDirWithSlash)) {
          alertStore().showAlert(
            "error",
            `Directory with the name ${copyFileName} already exists at target location`,
            7000,
          );
          return;
        }

        // Normalize paths with trailing slashes and copy
        const normalizedSourcePath = filePath.endsWith("/")
          ? filePath
          : filePath + "/";
        const normalizedDestPath = targetDirWithSlash;

        await copyDirectoryFS(normalizedSourcePath, normalizedDestPath);
        if (codeStore().isLocalFolder) {
          await window.electronAPI.copyItem(
            [codeStore().localFolderPath, normalizedSourcePath].join("/"),
            [codeStore().localFolderPath, normalizedDestPath].join("/"),
          );
        }

        // For directories, also animate all items inside
        const allItemsInCopy = await getAllItemsInDirectory(newFilePath);
        if (startMoveInAnimation) {
          const moveInAnimFn = startMoveInAnimation;
          allItemsInCopy.forEach((itemPath) => {
            const itemParent = itemPath.includes("/")
              ? itemPath.substring(0, itemPath.lastIndexOf("/"))
              : "";
            moveInAnimFn(itemPath, itemParent, true);
          });
        }
      } else if (itemType === "file") {
        // Case 2: It is a file
        await copyFileFS(filePath, newFilePath);
        if (codeStore().isLocalFolder) {
          await window.electronAPI.copyItem(
            [codeStore().localFolderPath, filePath].join("/"),
            [codeStore().localFolderPath, newFilePath].join("/"),
          );
        }
      } else {
        // Item type not found - this shouldn't happen
        alertStore().showAlert(
          "error",
          "Could not determine if this is a file or directory",
        );
        return;
      }

      // Step 3: Wait for move-in animation to complete
      if (waitForMoveInAnimation) {
        await waitForMoveInAnimation();
      }
      // ===== ANIMATION END =====

      // Open the copied file in the editor (for files only)
      if (itemType === "file") {
        await openFile(newFilePath, false);
      }
    } catch (error) {
      console.error("Failed to copy file/directory:", error);
      alertStore().showAlert("error", `Failed to copy: ${error}`, 7000);
    } finally {
      // Always clean up animation state after duplication
      // Use the newFilePath that was calculated in the try block to ensure consistency
      if (cleanupAnimationState && newFilePath) {
        const cleanupAnimFn = cleanupAnimationState;
        cleanupAnimFn(newFilePath, newFilePath, true);

        // For directories, clean up all items inside (await to ensure cleanup completes)
        if (itemType === "directory") {
          try {
            const allItemsInCopy = await getAllItemsInDirectory(newFilePath);
            allItemsInCopy.forEach((itemPath) => {
              cleanupAnimFn(itemPath, itemPath, true);
            });
          } catch (err) {
            console.error("Error cleaning up directory animation state:", err);
          }
        }
      }
    }
  }

  //#endregion

  //#region Rename Operations
  /**
   * Renames a file and updates the store reference if needed
   * @param oldFilePath - Current file path
   * @param newFileName - New file name (not full path)
   */
  async function renameFile(oldFilePath: string, newFileName: string) {
    const store = codeStore();

    // Extract directory path and construct new full path
    const lastSlashIndex = oldFilePath.lastIndexOf("/");
    const directoryPath =
      lastSlashIndex !== -1 ? oldFilePath.substring(0, lastSlashIndex) : "";
    const newFilePath = directoryPath
      ? `${directoryPath}/${newFileName}`
      : newFileName;

    // Perform the rename operation
    await renameFileFS(oldFilePath, newFileName);
    if (codeStore().isLocalFolder) {
      await window.electronAPI.moveItem(
        [codeStore().localFolderPath, oldFilePath].join("/"),
        [codeStore().localFolderPath, newFilePath].join("/"),
      );
    }

    // Update runFile if the renamed file is the current runFile
    if (getRunFile() === oldFilePath) {
      await setRunFile(newFilePath);
    }

    // Handle file switching based on whether the renamed file was open
    const isCurrentlyOpen = store.currentOpenFile === oldFilePath;
    if (isCurrentlyOpen) {
      // File being renamed is currently open - save content to new path and switch without autosave
      if (isTextFileWrapper(newFilePath)) {
        await addFileFS(newFilePath, store.code, false);
      }
      await openFile(newFilePath, false);
    } else {
      // Different file is open - use autosave to save current file before switching
      await openFile(newFilePath, true);
    }
    console.log(`Successfully renamed file to ${newFileName}`);
  }

  /**
   * Renames a directory and updates any open file paths within it
   * @param oldFilePath - Current directory path
   * @param newFileName - New directory name (not full path)
   */
  async function renameDirectory(oldFilePath: string, newFileName: string) {
    const store = codeStore();

    // Extract directory path and construct new full path
    const lastSlashIndex = oldFilePath.lastIndexOf("/");
    const directoryPath =
      lastSlashIndex !== -1 ? oldFilePath.substring(0, lastSlashIndex) : "";
    const newFilePath = directoryPath
      ? `${directoryPath}/${newFileName}`
      : newFileName;

    // Check if the currently open file is inside this directory
    if (
      store.currentOpenFile &&
      store.currentOpenFile.startsWith(oldFilePath + "/")
    ) {
      // Calculate the new path for the currently open file
      const relativePath = store.currentOpenFile.substring(
        oldFilePath.length + 1,
      );
      const newOpenFilePath = newFilePath + "/" + relativePath;

      // Save current content to the old path first (in case rename fails, only for text files)
      if (isTextFileWrapper(store.currentOpenFile)) {
        await addFileFS(store.currentOpenFile, store.code);
      }

      // Perform the directory rename
      await renameDirectoryFS(oldFilePath, newFileName);

      // Update the store with the new file path
      emitOpenFile(newOpenFilePath);
    } else {
      // No currently open file affected, just rename the directory
      await renameDirectoryFS(oldFilePath, newFileName);
    }
    if (codeStore().isLocalFolder) {
      await window.electronAPI.moveItem(
        [codeStore().localFolderPath, oldFilePath].join("/"),
        [codeStore().localFolderPath, newFileName].join("/"),
      );
    }

    // Update runFile if it's inside the renamed directory
    const currentRunFile = getRunFile();
    if (currentRunFile && currentRunFile.startsWith(oldFilePath + "/")) {
      const runFileRelativePath = currentRunFile.substring(
        oldFilePath.length + 1,
      );
      const newRunFilePath = newFilePath + "/" + runFileRelativePath;
      await setRunFile(newRunFilePath);
    }
  }

  /**
   * Start renaming a file or directory: show input in place of name
   */
  function startRename(filePath: string) {
    renamingFile.value = filePath;
  }

  /**
   * Confirm rename: performs the actual file system rename operation
   * All validation and duplicate checking is handled by RenameInput.vue
   * @param oldFilePath - Current file path
   * @param newFileName - New file name (already validated)
   */
  async function confirmRename(oldFilePath: string, newFileName: string) {
    // Determine if this is a file or directory
    const itemType = getItemType(oldFilePath);

    if (!itemType) {
      alertStore().showAlert(
        "error",
        "Could not determine if this is a file or directory. Rename cancelled.",
      );
      cancelRename();
      return;
    }

    try {
      // Call the appropriate function based on item type
      if (itemType === "directory") {
        await renameDirectory(oldFilePath, newFileName);
      } else {
        await renameFile(oldFilePath, newFileName);
      }
    } catch (error) {
      alertStore().showAlert("error", `Failed to rename ${itemType}: ${error}`);
      // Refresh file tree to ensure consistency
      await updateFileTree();
    } finally {
      cancelRename();
    }
  }

  /**
   * Cancel the current rename operation and/or clear rename state
   */
  function cancelRename() {
    renamingFile.value = "";
  }
  //#endregion

  //#region Delete Operations
  /**
   * Deletes a file or directory from the file system and updates the UI
   * with a move-out animation before deletion.
   *
   * Animation Sequence:
   * 1. Start delete animation (item fades out, including all subitems for directories)
   * 2. Wait for animation to complete (300ms)
   * 3. Perform actual file system deletion
   * 4. Handle file switching if needed
   * 5. Clean up animation state
   *
   * @param filePath - Path of file or directory to delete (including directory path)
   */
  async function deleteFileOrDirectory(filePath: string) {
    if (!filePath) {
      console.error("deleteFileOrDirectory called with empty filePath");
      return;
    }

    // Determine if the path is a file or directory
    const itemType = getItemType(filePath);
    if (!itemType) {
      alertStore().showAlert(
        "error",
        "Could not determine if this is a file or directory. Delete cancelled.",
      );
      return;
    }

    // Track all items to animate (for cleanup in finally block)
    let allItemsToAnimate: string[] = [filePath];

    try {
      const store = codeStore();

      // ===== DELETE ANIMATION SEQUENCE START =====

      // Step 1: Start delete animation
      // For directories, animate all items inside it too
      if (itemType === "directory") {
        // Get all files and subdirectories recursively
        const subItems = await getAllItemsInDirectory(filePath);
        allItemsToAnimate = [filePath, ...subItems];
      }

      // Mark all items as animating (triggers 'moving-out' CSS class)
      if (startMoveOutAnimation) {
        startMoveOutAnimation(allItemsToAnimate);
      }

      // Step 2: Wait for delete animation to complete
      if (waitForMoveOutAnimation) {
        await waitForMoveOutAnimation();
      }

      // Step 3: Perform the actual file system deletion
      if (itemType === "directory") {
        await removeDirectoryFS(filePath, true);
      } else {
        await removeFileFS(filePath);
      }

      if (codeStore().isLocalFolder) {
        await window.electronAPI.deleteItem(
          [codeStore().localFolderPath, filePath].join("/"),
        );
      }

      // ===== DELETE ANIMATION SEQUENCE END =====

      // Check if we need to switch files after deletion
      const needsFileSwitch =
        itemType === "file"
          ? store.currentOpenFile === filePath
          : store.currentOpenFile &&
            store.currentOpenFile.startsWith(filePath + "/");

      if (needsFileSwitch) {
        store.currentOpenFile = "";
        await handleFileSwitch();
      }

      // Check if run file still exists, auto-switch to another .py file if needed
      await checkAndUpdateRunFile();
    } catch (error) {
      alertStore().showAlert("error", `Failed to delete ${itemType}: ${error}`);
    } finally {
      // clean up animation state after deletion
      if (cleanupAnimationState) {
        cleanupAnimationState(allItemsToAnimate);
      }
    }
  }

  /**
   * Deletes all files from the file system,
   * then automatically re-adds a main.py file.
   */
  async function deleteAllFiles(needsConfirmation: boolean = true) {
    try {
      const wasDeleted = await codeStore().clearFiles(needsConfirmation);
      // Only proceed if user confirmed the deletion
      if (!wasDeleted) {
        return;
      }

      // Clear local state immediately
      fileNames.value = [];
      // Clear sessionStorage to prevent stale data
      sessionStorage.removeItem("code");

      // Add main.py after clearing
      await addFileFS("main.py", "");

      emitOpenFile("main.py");

      // Check if run file still exists, auto-switch to another .py file if needed
      await checkAndUpdateRunFile();
    } catch (error) {
      alertStore().showAlert("error", `Failed to delete all files: ${error}`);
    }
  }

  /**
   * Helper: Handles switching to an available file after deletion, or creates main.py if none exist
   * Called after deleting files or directories that may contain the currently open file
   */
  async function handleFileSwitch() {
    const store = codeStore();

    // Clear editor state
    store.code = "";
    sessionStorage.removeItem("code");

    // Try to open another file if available
    if (fileNames.value.length > 0) {
      let fileToOpen: string | null = null;
      await updateFileTree();

      // 1st preference: main.py if it exists
      if (fileNames.value.includes("main.py")) {
        fileToOpen = "main.py";
      } else {
        // 2nd preference: any file with extension
        fileToOpen =
          fileNames.value.find(
            (file) => file.includes(".") && !file.endsWith("/"),
          ) || null;
      }

      // Open the file if found
      if (fileToOpen) {
        console.log(`Switching to file: ${fileToOpen}`);
        await openFile(fileToOpen, false);
      } else {
        // If no suitable file found, create main.py
        console.log(
          "handleFileSwitch: No files left to open, creating main.py",
        );
        const effectivePath = rootPath.value
          ? `${rootPath.value}/main.py`
          : "main.py";
        await addFileFS(effectivePath, "", true);
        await openFile(effectivePath, false);
      }
    } else {
      // Automatically add main.py if all files are deleted
      console.log("handleFileSwitch: No files remaining, creating main.py");
      const effectivePath = rootPath.value
        ? `${rootPath.value}/main.py`
        : "main.py";
      await addFileFS(effectivePath, "", true);
      await openFile(effectivePath, false);
    }
  }

  //#endregion

  //#region Move Operations

  /**
   * Moves a file or directory to a new parent directory using the file system backend
   * with animation support.
   *
   * Animation Sequence:
   * 1. Start move-out animation (item fades out from current location)
   * 2. Perform actual file system move operation
   * 3. Rebuild tree to reflect changes
   * 4. Start move-in animation (item fades in at new location)
   * 5. Clean up animation state
   *
   * @param sourcePath - Path of the item to move
   * @param targetDirectoryPath - Path of the target directory
   * @throws Errors if validation checks fail (e.g. moving directory into itself, name conflicts in target directory, etc.)
   */
  async function moveFileOrDirectory(
    sourcePath: string,
    targetDirectoryPath: string,
  ) {
    const store = codeStore();

    // Extract the item name from the source path using utility function
    const itemName = getItemNameFromPath(sourcePath);

    // Construct the new path using utility function
    const newPath = constructPath(targetDirectoryPath, itemName);

    // Determine item type before try block so it's accessible in catch/finally
    const itemType = getItemType(sourcePath);

    // Track whether the move succeeded for cleanup logic
    let moveSucceeded = false;

    try {
      // ===== VALIDATION CHECKS START =====

      // Validate that we're not trying to move a directory into itself or its subdirectories
      if (itemType === "directory") {
        if (
          targetDirectoryPath.startsWith(sourcePath + "/") ||
          targetDirectoryPath === sourcePath
        ) {
          throw new Error(
            "Cannot move a directory into itself or its subdirectories.",
          );
        }
      }

      // If the source and target paths are the same, this is a no-op (throw error to prevent animation)
      if (sourcePath === newPath) {
        throw new Error(
          `Item is already at the target location - no move needed`,
        );
      }

      // Check if an item with the same name already exists in the target directory
      const targetContents = await listDirectoryKeysFS(targetDirectoryPath);

      if (itemType === "directory") {
        if (targetContents.directories.includes(itemName)) {
          throw new Error(
            `A directory named "${itemName}" already exists at the target location. Move cancelled.`,
          );
        }
      } else {
        if (targetContents.files.includes(itemName)) {
          throw new Error(
            `A file named "${itemName}" already exists at the target location. Move cancelled.`,
          );
        }
      }

      // ===== VALIDATION CHECKS END =====

      // Update editor reference if the currently open file is being moved or is inside a moved directory
      let currentFileIsBeingMoved = false;
      let newCurrentFilePath = "";

      if (store.currentOpenFile) {
        if (store.currentOpenFile === sourcePath) {
          // The currently open file is being moved
          currentFileIsBeingMoved = true;
          newCurrentFilePath = newPath;
          if (isTextFileWrapper(store.currentOpenFile)) {
            await addFileFS(store.currentOpenFile, store.code, false); // Save current content
          }
        } else if (store.currentOpenFile.startsWith(sourcePath + "/")) {
          // The currently open file is inside a directory being moved
          currentFileIsBeingMoved = true;
          const relativePath = store.currentOpenFile.substring(
            sourcePath.length + 1,
          );
          newCurrentFilePath = constructPath(newPath, relativePath);
          if (isTextFileWrapper(store.currentOpenFile)) {
            await addFileFS(store.currentOpenFile, store.code, false); // Save current content
          }
        }
      }

      // Update runFile if it's being moved or is inside a moved directory
      let runFileIsBeingMoved = false;
      let newRunFilePath = "";
      const currentRunFile = getRunFile();

      if (currentRunFile) {
        if (currentRunFile === sourcePath) {
          // The runFile itself is being moved
          runFileIsBeingMoved = true;
          newRunFilePath = newPath;
        } else if (currentRunFile.startsWith(sourcePath + "/")) {
          // The runFile is inside a directory being moved
          runFileIsBeingMoved = true;
          const relativePath = currentRunFile.substring(sourcePath.length + 1);
          newRunFilePath = constructPath(newPath, relativePath);
        }
      }

      // ===== ANIMATION SEQUENCE START =====

      // Step 1: Get all items in directory if moving a directory (for animating subitems)
      let allItemsBeingMoved: string[] = [sourcePath];
      if (itemType === "directory") {
        const subItems = await getAllItemsInDirectory(sourcePath);
        allItemsBeingMoved = [sourcePath, ...subItems];
      }

      // Step 2: Start move-out animation (item and all subitems fade out from current location)
      if (startMoveOutAnimation) {
        const moveOutAnimFn = startMoveOutAnimation;
        allItemsBeingMoved.forEach((itemPath) => {
          // Calculate the new path for each item
          const relativePath = itemPath.substring(sourcePath.length);
          const itemNewPath = newPath + relativePath;
          moveOutAnimFn(itemPath, itemNewPath, targetDirectoryPath);
        });
      }

      // Step 3: Wait for move-out animation to complete
      if (waitForMoveOutAnimation) {
        await waitForMoveOutAnimation();
      }

      // Step 4: Perform the actual file system move operation
      if (itemType === "directory") {
        await moveDirectoryFS(sourcePath, newPath, false);
      } else {
        await moveFileFS(sourcePath, newPath, false);
      }

      if (codeStore().isLocalFolder) {
        await window.electronAPI.moveItem(
          [codeStore().localFolderPath, sourcePath].join("/"),
          [codeStore().localFolderPath, newPath].join("/"),
        );
      }

      console.log(`Successfully moved ${itemType} ${sourcePath} to ${newPath}`);

      // Mark move as successful
      moveSucceeded = true;

      // Step 5: Start move-in animation state (BEFORE tree rebuild)
      if (startMoveInAnimation) {
        const moveInAnimFn = startMoveInAnimation;
        allItemsBeingMoved.forEach((itemPath) => {
          // Calculate the new path for each item
          const relativePath = itemPath.substring(sourcePath.length);
          const itemNewPath = newPath + relativePath;
          moveInAnimFn(itemNewPath);
        });
      }

      // Step 6: Rebuild the tree to reflect the changes
      // Items will now render with animation classes applied
      await updateFileTree();

      // Step 7: Wait for move-in animation to complete
      if (waitForMoveInAnimation) {
        await waitForMoveInAnimation();
      }

      // ===== ANIMATION SEQUENCE END =====

      // If we moved the currently open file, emit an event to update the editor & FileNameBar
      if (currentFileIsBeingMoved && newCurrentFilePath) {
        emitOpenFile(newCurrentFilePath);
      }

      // If we moved the runFile, update it
      if (runFileIsBeingMoved && newRunFilePath) {
        await setRunFile(newRunFilePath);
      }

      // Auto-expand the target directory to show the moved item
      expandDirectoryAndParents(targetDirectoryPath);
    } catch (error) {
      // Clean up animation state on error (before tree rebuild)
      if (cleanupAnimationStateOnError) {
        const cleanupErrorAnimFn = cleanupAnimationStateOnError;
        // For directories, clean up all subitems too
        if (itemType === "directory") {
          try {
            // Use sourcePath since move failed - items are still at original location
            const subItems = await getAllItemsInDirectory(sourcePath);
            const allItems = [sourcePath, ...subItems];
            allItems.forEach((itemPath) => {
              cleanupErrorAnimFn(itemPath);
            });
          } catch (err) {
            console.error("Error cleaning up animation state on error:", err);
            cleanupErrorAnimFn(sourcePath);
          }
        } else {
          cleanupErrorAnimFn(sourcePath);
        }
      }
      // Re-throw the error so calling code can handle it
      throw error;
    } finally {
      // Only do success cleanup if move succeeded
      // This prevents double-cleanup and trying to access items at newPath that don't exist
      if (moveSucceeded && cleanupAnimationState) {
        const cleanupAnimFn = cleanupAnimationState;
        // Get all items that were moved
        if (itemType === "directory") {
          // For directories, we need to clean up all subitems (await to ensure cleanup completes)
          try {
            const subItems = await getAllItemsInDirectory(newPath);
            subItems.forEach((itemPath) => {
              // Calculate the original path for each item
              const relativePath = itemPath.substring(newPath.length);
              const originalPath = sourcePath + relativePath;
              cleanupAnimFn(originalPath, itemPath);
            });
          } catch (err) {
            console.error(
              "Error cleaning up animation state for subitems:",
              err,
            );
          }
        }
        // Always clean up the main item
        cleanupAnimFn(sourcePath, newPath);
      }
    }
  }
  //#endregion
  //#region Run Python File
  /**
   * Runs a Python file directly without changing the default run file setting.
   * Saves the currently open editor file to the file system before execution so the
   * worker has the latest content when it syncs from IndexedDB.
   * Restores the sessionStorage runCode key after execution so the parent-frame
   * "code" state reflects the default run file, not the temporarily executed file.
   *
   * @param filePath - Path of the Python file to execute
   */
  async function runPythonFile(filePath: string) {
    const store = codeStore();
    const savedRunCode = sessionStorage.getItem("runCode");

    try {
      store.currentlyExecutingFile = filePath;
      await store.autoSave();

      const { content } = await readFileFS(filePath, "text");
      await pyodideStore().runPyodide(content, false, filePath);
    } finally {
      if (savedRunCode !== null) {
        sessionStorage.setItem("runCode", savedRunCode);
      }
    }
  }

  //#endregion
  //#region Return Values
  return {
    // State
    renamingFile,

    // Functions
    initFileOperations,
    openFile,
    createEmptyFile,
    duplicateFileOrDirectory,
    runPythonFile,
    getItemType,
    isTextFile: isTextFileWrapper,
    startRename,
    confirmRename,
    cancelRename,
    deleteFileOrDirectory,
    handleFileSwitch,
    deleteAllFiles,
    createDirectory,
    createIntermediateDirectories,
    moveFileOrDirectory,
    addFileToDirectory,
    addDirectoryToDirectory,
  };
  //#endregion
}
