import {
  getFileWorkerRemote,
  type FilesChangedDetail,
} from "@/file_system/fileWorkerClient";

export { getTypeFromExtension, isTextFile } from "@/file_system/fileTypeUtils";

// =============================================================================
// #region legacy/flat helpers
// =============================================================================

export async function setFilesFS(
  files: Record<string, { name: string; data: string }>,
): Promise<void> {
  try {
    await clearAllFS();
  } finally {
    for (const name in files) {
      const file = files[name];
      await addFileFS(file.name, file.data);
    }
  }
}

export async function clearAllFS(): Promise<null> {
  const remote = await getFileWorkerRemote();
  return remote.clearAllFS();
}

/**
 * Check if the workspace is empty or contains only trivial default files.
 * Lists paths only (no content fetch) unless the workspace turns out to be
 * exactly one file named main.py, in which case that one file's content is
 * read to check whether it's blank.
 * @returns true if workspace is empty or only contains default main.py
 */
export async function isWorkspaceEmpty(): Promise<boolean> {
  const { files, directories } = await getAllFilePathsFS();
  if (files.length === 0 && directories.length === 0) return true;

  if (files.length === 1 && directories.length === 0) {
    const [path] = files;
    if (path === "main.py" || path === "/main.py") {
      const { content } = await readFileFS(path, "text");
      return content.trim().length === 0;
    }
  }

  return false;
}

//#endregion
// =============================================================================
// #region file access
// =============================================================================

/**
 * Read a file from the file system.
 * @param filePath - Path to the file (can include directories)
 * @param as - "text" decodes as UTF-8 and returns it in `content`; "bytes"
 *   (the default) returns the raw content as `blob`, whatever the file's
 *   extension - callers decide which they need, nothing is guessed here.
 * @returns Object containing text content and/or blob (exactly one is set)
 */
export async function readFileFS(
  filePath: string,
  as: "text" | "bytes" = "bytes",
): Promise<{
  content: string;
  blob: Blob | null;
}> {
  const remote = await getFileWorkerRemote();
  return remote.readFileFS(filePath, as);
}

//#endregion
// =============================================================================
// #region file management
// =============================================================================

/**
 * Add/upload a file to the file system
 * Is also used to save/update files (readd to overwrite existing files)
 * @param filePath - Path to the file (can include directories)
 * @param data - File content
 * @param updateTree - Whether to notify listeners so the UI tree updates (defaults to true)
 */
export async function addFileFS(
  filePath: string,
  data: string | Blob | ArrayBuffer,
  updateTree: boolean = true,
): Promise<null> {
  const remote = await getFileWorkerRemote();
  return remote.addFileFS(filePath, data, updateTree);
}

/**
 * Remove a file from the file system
 * @param filePath - Path to the file to remove
 */
export async function removeFileFS(
  filePath: string,
  updateTree: boolean = true,
): Promise<null> {
  const remote = await getFileWorkerRemote();
  return remote.removeFileFS(filePath, updateTree);
}

/**
 * Copy a file (to a new location) (aka duplicate)
 * @param sourcePath - Source file path
 * @param destinationPath - Destination file path
 */
export async function copyFileFS(
  sourcePath: string,
  destinationPath: string,
): Promise<null> {
  const remote = await getFileWorkerRemote();
  return remote.copyFileFS(sourcePath, destinationPath);
}

/**
 * Move a file to a new location (can also be used for file renaming)
 * @param sourcePath - Source file path
 * @param destinationPath - Destination file path
 * @param updateTree - Whether to notify listeners so the UI tree updates (defaults to true)
 */
export async function moveFileFS(
  sourcePath: string,
  destinationPath: string,
  updateTree: boolean = true,
): Promise<null> {
  const remote = await getFileWorkerRemote();
  return remote.moveFileFS(sourcePath, destinationPath, updateTree);
}

/**
 * Rename a file (uses moveFileFS)
 * @param filePath - Current file path
 * @param newName - New filename (just the name, not the full path)
 */
export async function renameFileFS(
  filePath: string,
  newName: string,
): Promise<null> {
  const remote = await getFileWorkerRemote();
  return remote.renameFileFS(filePath, newName);
}

// =============================================================================
// #region directory management
// =============================================================================

/**
 * Create a directory
 * @param dirPath - Path of the directory to create
 * @param updateTree - Whether to notify listeners so the UI tree updates (defaults to true)
 * @param isGitRepoFolder - Whether this directory is a git repository folder (defaults to false)
 */
export async function createDirectoryFS(
  dirPath: string,
  updateTree: boolean = true,
  isGitRepoFolder: boolean = false,
  isOneDriveFolder: boolean = false,
  isLocalFolder: boolean = false,
): Promise<null> {
  const remote = await getFileWorkerRemote();
  return remote.createDirectoryFS(
    dirPath,
    updateTree,
    isGitRepoFolder,
    isOneDriveFolder,
  );
}

/**
 * Remove a directory and optionally its contents
 * @param dirPath - Path of the directory to remove
 * @param recursive - Whether to remove contents recursively (defaults to false)
 */
export async function removeDirectoryFS(
  dirPath: string,
  recursive: boolean = false,
): Promise<null> {
  const remote = await getFileWorkerRemote();
  return remote.removeDirectoryFS(dirPath, recursive);
}

/**
 * Rename a directory (uses moveDirectoryFS)
 * @param dirPath - Current directory path
 * @param newName - New name for the directory (just the name, not the full path)
 */
export async function renameDirectoryFS(
  dirPath: string,
  newName: string,
): Promise<null> {
  const remote = await getFileWorkerRemote();
  return remote.renameDirectoryFS(dirPath, newName);
}

/**
 * Move a directory to a new location
 * @param sourcePath - Source directory path
 * @param destinationPath - Destination directory path
 * @param updateTree - Whether to notify listeners so the UI tree updates (defaults to true)
 */
export async function moveDirectoryFS(
  sourcePath: string,
  destinationPath: string,
  updateTree: boolean = true,
): Promise<null> {
  const remote = await getFileWorkerRemote();
  return remote.moveDirectoryFS(sourcePath, destinationPath, updateTree);
}

/**
 * Copy a directory and its contents to a new location
 * @param sourcePath - Source directory path
 * @param destinationPath - Destination directory path
 */
export async function copyDirectoryFS(
  sourcePath: string,
  destinationPath: string,
): Promise<null> {
  const remote = await getFileWorkerRemote();
  return remote.copyDirectoryFS(sourcePath, destinationPath);
}

//#endregion

// =============================================================================
// #region File System getters
// =============================================================================

/**
 * List all files and subdirectories within a directory (one level deep)
 * @param dirPath - Path of the directory to list (empty string for root)
 */
export async function listDirectoryKeysFS(dirPath: string = ""): Promise<{
  files: string[];
  directories: string[];
}> {
  const remote = await getFileWorkerRemote();
  return remote.listDirectoryKeysFS(dirPath);
}

/**
 * Get all Python files from the filesystem with their content
 */
export async function getAllPythonFilesFS(): Promise<Record<string, string>> {
  const remote = await getFileWorkerRemote();
  return remote.getAllPythonFilesFS();
}

/**
 * Get all files within the .git folder with their content
 */
export async function getAllGitFilesFS(): Promise<Record<string, Uint8Array>> {
  const remote = await getFileWorkerRemote();
  return remote.getAllGitFilesFS();
}

/**
 * Get all file and directory paths from the filesystem (without content)
 */
export async function getAllFilePathsFS(): Promise<{
  files: string[];
  directories: string[];
}> {
  const remote = await getFileWorkerRemote();
  return remote.getAllFilePathsFS();
}

/**
 * Get all files and directories with their full paths from the filesystem
 */
export async function getAllFilesAndDirectoriesFS(): Promise<{
  files: Record<
    string,
    { name: string; path: string; data: string | Blob | Uint8Array }
  >;
  directories: string[];
}> {
  const remote = await getFileWorkerRemote();
  return remote.getAllFilesAndDirectoriesFS();
}

//#endregion
// =============================================================================
// #region Helper functions
// =============================================================================

/**
 * Manually trigger a file system tree update - used after batched operations
 * (e.g. archive extraction, git checkout) that intentionally skip the
 * per-call `updateTree` notification and fire one summary event instead.
 * `changedFiles` is omitted when the exact set of affected paths isn't known
 * at the call site; listeners that care which file changed (see
 * `codeStore.ts`) treat a missing list as "assume anything could be
 * affected" rather than "nothing changed".
 */
export function triggerFileSystemUpdate(changedFiles?: string[]): void {
  window.dispatchEvent(
    new CustomEvent<FilesChangedDetail>("files-fs-changed", {
      detail: { changedFiles },
    }),
  );
}

/**
 * Check if a path exists (file or directory)
 * @param filePath - Path to check
 * @returns True if path exists
 */
export async function existsFS(filePath: string): Promise<boolean> {
  const remote = await getFileWorkerRemote();
  return remote.existsFS(filePath);
}

//#endregion
// =============================================================================
// #region Metadata management
// =============================================================================

/**
 * Get metadata for a file or directory
 * @param pathOrFile - Path to get metadata for
 */
export async function getMetadataFS(pathOrFile: string): Promise<{
  type: "file" | "directory";
  size: number;
  created: Date;
  modified: Date;
}> {
  const remote = await getFileWorkerRemote();
  return remote.getMetadataFS(pathOrFile);
}

/**
 * Get directory metadata including special flags (like isGitRepoFolder)
 * @returns Object mapping directory paths to their metadata
 */
export async function getDirectoryMetadataFS(): Promise<
  Record<string, { isGitRepoFolder?: boolean; isOneDriveFolder?: boolean }>
> {
  const remote = await getFileWorkerRemote();
  return remote.getDirectoryMetadataFS();
}

//#endregion
