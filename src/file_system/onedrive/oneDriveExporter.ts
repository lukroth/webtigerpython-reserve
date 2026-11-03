/**
 * OneDrive Folder/Files Exporter
 *
 * Purpose
 * -------
 * Handles exporting files and folders from the WTP file system to OneDrive.
 * Uses status matrix for efficient sync - only uploads changed/new files and deletes removed files.
 */

import { setRunFile } from "../../ui/FileSystem/composables/useFileSystemState";
import { readFileFS } from "../fs_main";
import { oneDriveStorage } from "../sessionStorageManager";
import {
  createOneDriveFolder,
  deleteOneDriveItem,
  findOneDriveItemByName,
  listOneDriveFolder,
  uploadOneDriveFile,
} from "./oneDriveClient";
import {
  getDeletedFiles,
  getDeletedFolders,
  getModifiedFiles,
  getNewFiles,
  resetOneDriveSnapshotFS,
  statusMatrix,
} from "./oneDriveStatusMatrix";

// ============================================================================
// Type Definitions
// ============================================================================

/** Progress callback for export operations. */
export interface ExportProgress {
  phase: "preparing" | "uploading" | "complete";
  currentFile?: string;
  filesProcessed: number;
  totalFiles: number;
  message?: string;
}

/** Options for exporting to OneDrive. */
export interface ExportOptions {
  onProgress?: (progress: ExportProgress) => void;
  /** Override the target folder ID instead of resolving it from sessionStorage. */
  targetFolderId?: string;
}

// ============================================================================
// Helper Functions
// ============================================================================

/** Save the currently open editor file before export to ensure latest changes are included. */
async function saveCurrentOpenFile(): Promise<void> {
  try {
    const { codeStore } = await import("../../ui/Editor/codeStore");
    const store = codeStore();
    if (store.code && store.currentOpenFile) {
      const { addFileFS } = await import("../fs_main");
      await addFileFS(store.currentOpenFile, store.code, false);
    }
  } catch (error) {
    console.warn("Could not save current file before export:", error);
  }
}

/**
 * Resolve an OneDrive path string (e.g. `"Projects/MyApp"`) to a folder ID,
 * creating missing intermediate folders along the way.
 */
async function resolveOneDrivePath(
  oneDrivePath: string,
): Promise<string | undefined> {
  const pathParts = oneDrivePath.split("/").filter(Boolean);
  let currentFolderId: string | undefined = undefined;

  for (const folderName of pathParts) {
    const items = await listOneDriveFolder(currentFolderId);
    const folder = items.find(
      (item) => item.folder && item.name === folderName,
    );

    if (folder) {
      currentFolderId = folder.id;
    } else {
      const newFolder = await createOneDriveFolder(folderName, currentFolderId);
      currentFolderId = newFolder.id;
    }
  }

  return currentFolderId;
}

/**
 * Return metadata about the OneDrive folder currently connected to the workspace,
 * as stored in sessionStorage.
 *
 * Note: only one OneDrive folder is allowed per workspace.
 */
export function getOneDriveFolderMetadata(): {
  isOneDriveFolder: boolean;
  folderName?: string;
  oneDrivePath?: string;
} {
  try {
    const folderMetadata = oneDriveStorage.getFolder();
    if (folderMetadata) {
      return {
        isOneDriveFolder: true,
        folderName: folderMetadata.name,
        oneDrivePath: folderMetadata.oneDrivePath,
      };
    }
  } catch (error) {
    console.warn("Could not check OneDrive folder status:", error);
  }
  return { isOneDriveFolder: false };
}

// ============================================================================
// Core Export Functions
// ============================================================================

/**
 * Sync the workspace's connected OneDrive folder back to OneDrive.
 *
 * Uses the status matrix to determine which files are new, modified, or deleted
 * since the last snapshot, and only transfers those — making it efficient for
 * incremental saves.
 *
 * The target location is read from sessionStorage (set when the folder was first
 * imported or converted). Pass `options.targetFolderId` to override it.
 *
 * @param options - Export options including an optional progress callback
 * @returns Number of file operations performed (uploads + deletes)
 */
export async function exportOneDriveFolder(
  options: ExportOptions = {},
): Promise<number> {
  const { onProgress } = options;

  const metadata = getOneDriveFolderMetadata();
  if (!metadata.isOneDriveFolder || !metadata.folderName) {
    onProgress?.({
      phase: "complete",
      filesProcessed: 0,
      totalFiles: 0,
      message: "No OneDrive folder to export.",
    });
    return 0;
  }

  const { folderName, oneDrivePath } = metadata;
  await saveCurrentOpenFile();

  onProgress?.({
    phase: "preparing",
    filesProcessed: 0,
    totalFiles: 0,
    message: `Analyzing changes in ${folderName}...`,
  });

  // Consult the local status matrix before making any network calls —
  // if nothing has changed we can exit immediately without touching OneDrive.
  const matrix = await statusMatrix({ dir: folderName });
  const filesToUpload = [...getNewFiles(matrix), ...getModifiedFiles(matrix)];
  const deletedFiles = getDeletedFiles(matrix);
  const deletedFolders = await getDeletedFolders(folderName);
  const totalOperations =
    filesToUpload.length + deletedFiles.length + deletedFolders.length;

  if (totalOperations === 0) {
    onProgress?.({
      phase: "complete",
      filesProcessed: 0,
      totalFiles: 0,
      message: "No changes to export.",
    });
    return 0;
  }

  // Changes exist — resolve the target folder ID (network call) only now.
  const targetFolderId =
    options.targetFolderId ??
    (oneDrivePath ? await resolveOneDrivePath(oneDrivePath) : undefined);

  const ensureFolderPath = createFolderPathResolver(targetFolderId);
  let processed = 0;

  processed = await uploadFilesToOneDrive(
    filesToUpload,
    folderName,
    ensureFolderPath,
    onProgress,
    processed,
    totalOperations,
  );
  processed = await deleteItemsFromOneDrive(
    deletedFiles,
    false,
    ensureFolderPath,
    onProgress,
    processed,
    totalOperations,
  );
  processed = await deleteItemsFromOneDrive(
    deletedFolders,
    true,
    ensureFolderPath,
    onProgress,
    processed,
    totalOperations,
  );

  const parts: string[] = [];
  if (filesToUpload.length > 0) parts.push(`${filesToUpload.length} uploaded`);
  if (deletedFiles.length > 0)
    parts.push(`${deletedFiles.length} files deleted`);
  if (deletedFolders.length > 0)
    parts.push(`${deletedFolders.length} folders deleted`);

  onProgress?.({
    phase: "complete",
    filesProcessed: processed,
    totalFiles: totalOperations,
    message: `Export complete! ${parts.join(", ")}.`,
  });

  try {
    await resetOneDriveSnapshotFS(folderName);
  } catch (error) {
    console.error(
      `[OneDrive] Failed to reset snapshot for ${folderName}:`,
      error,
    );
  }

  return processed;
}

/**
 * Upload a list of relative file paths to OneDrive, creating parent folders as needed.
 *
 * @param filePaths - Paths relative to `localRoot`
 * @param localRoot - Root directory in the local FS (empty string means paths are absolute)
 * @param ensureFolderPath - Resolver that maps a relative directory path to its OneDrive folder ID
 */
async function uploadFilesToOneDrive(
  filePaths: string[],
  localRoot: string,
  ensureFolderPath: (path: string) => Promise<string>,
  onProgress?: (progress: ExportProgress) => void,
  operationsProcessed = 0,
  totalOperations = 0,
): Promise<number> {
  let processed = operationsProcessed;

  for (const relativePath of filePaths) {
    onProgress?.({
      phase: "uploading",
      currentFile: relativePath,
      filesProcessed: processed,
      totalFiles: totalOperations,
      message: `Uploading ${relativePath}...`,
    });

    const filePath = localRoot ? `${localRoot}/${relativePath}` : relativePath;
    const parts = relativePath.split("/");
    const fileName = parts.pop() || relativePath;
    const parentFolderId = await ensureFolderPath(parts.join("/"));

    const result = await readFileFS(filePath, "bytes");
    await uploadOneDriveFile(fileName, result.blob!, parentFolderId);

    processed++;
  }

  return processed;
}

/**
 * Delete a list of OneDrive items identified by their relative paths.
 * Errors are swallowed per item so one failure does not block the rest.
 *
 * @param relativePaths - Paths of items to delete, relative to the export root
 * @param expectFolder - When true, only delete items that are folders
 */
async function deleteItemsFromOneDrive(
  relativePaths: string[],
  expectFolder: boolean,
  ensureFolderPath: (path: string) => Promise<string>,
  onProgress?: (progress: ExportProgress) => void,
  operationsProcessed = 0,
  totalOperations = 0,
): Promise<number> {
  let processed = operationsProcessed;

  for (const relativePath of relativePaths) {
    onProgress?.({
      phase: "uploading",
      currentFile: relativePath,
      filesProcessed: processed,
      totalFiles: totalOperations,
      message: `Deleting ${relativePath}...`,
    });

    try {
      const parts = relativePath.split("/");
      const itemName = parts.pop() || relativePath;
      const parentFolderId = await ensureFolderPath(parts.join("/"));
      const item = await findOneDriveItemByName(itemName, parentFolderId);

      if (item && (!expectFolder || item.folder)) {
        await deleteOneDriveItem(item.id);
      } else {
        console.warn(`[OneDrive] Item not found for deletion: ${relativePath}`);
      }
    } catch (error) {
      console.error(`[OneDrive] Failed to delete ${relativePath}:`, error);
    }

    processed++;
  }

  return processed;
}

/**
 * Return a memoised function that maps a relative directory path to its
 * OneDrive folder ID, creating missing folders on demand.
 *
 * @param rootFolderId - OneDrive folder ID of the export root
 */
function createFolderPathResolver(
  rootFolderId: string | undefined,
): (relativePath: string) => Promise<string> {
  const cache = new Map<string, string>();

  return async (relativePath: string): Promise<string> => {
    if (!relativePath) return rootFolderId || "root";

    const parts = relativePath.split("/");
    let currentPath = "";
    let currentFolderId = rootFolderId;

    for (const dirName of parts) {
      currentPath = currentPath ? `${currentPath}/${dirName}` : dirName;

      if (cache.has(currentPath)) {
        currentFolderId = cache.get(currentPath)!;
      } else {
        const existing = await findOneDriveItemByName(dirName, currentFolderId);
        if (existing?.folder) {
          currentFolderId = existing.id;
        } else {
          const newFolder = await createOneDriveFolder(
            dirName,
            currentFolderId,
          );
          currentFolderId = newFolder.id;
        }
        cache.set(currentPath, currentFolderId);
      }
    }

    return currentFolderId || rootFolderId || "root";
  };
}

/**
 * Upload the entire local workspace to a user-chosen OneDrive location and
 * convert the workspace to an OneDrive-backed folder.
 *
 * Unlike {@link exportOneDriveFolder}, this uploads *every* file regardless of
 * change status — it is intended for the initial push when the workspace is not
 * yet connected to OneDrive.
 *
 * After a successful upload the local file structure is reorganised under
 * `folderName/` and sessionStorage metadata is written so that future saves
 * use the incremental {@link exportOneDriveFolder} path.
 *
 * @param folderName - Name for the new folder to create in OneDrive
 * @param targetFolderId - Parent OneDrive folder ID (undefined = drive root)
 * @param oneDrivePath - OneDrive path stored in metadata for future syncs
 * @param options - Export options including an optional progress callback
 * @returns Number of files uploaded
 */
export async function exportAndConvertToOneDrive(
  folderName: string,
  targetFolderId: string | undefined,
  oneDrivePath: string,
  options: ExportOptions = {},
): Promise<number> {
  const { onProgress } = options;

  await saveCurrentOpenFile();

  onProgress?.({
    phase: "preparing",
    filesProcessed: 0,
    totalFiles: 0,
    message: "Preparing to export workspace...",
  });

  const { getAllFilesAndDirectoriesFS } = await import("../fs_main");
  const { files: allFiles } = await getAllFilesAndDirectoriesFS();
  const filePaths = Object.keys(allFiles);

  if (filePaths.length === 0) {
    onProgress?.({
      phase: "complete",
      filesProcessed: 0,
      totalFiles: 0,
      message: "No files to export.",
    });
    return 0;
  }

  let createdFolderId: string;
  let createdFolderWebUrl: string | undefined;
  try {
    const newFolder = await createOneDriveFolder(folderName, targetFolderId);
    createdFolderId = newFolder.id;
    createdFolderWebUrl = newFolder.webUrl;
  } catch (error) {
    throw new Error(
      `Failed to create folder in OneDrive: ${error instanceof Error ? error.message : error}`,
    );
  }

  const ensureFolderPath = createFolderPathResolver(createdFolderId);
  const filesProcessed = await uploadFilesToOneDrive(
    filePaths,
    "",
    ensureFolderPath,
    onProgress,
    0,
    filePaths.length,
  );

  onProgress?.({
    phase: "complete",
    filesProcessed,
    totalFiles: filePaths.length,
    message: `Export complete! ${filesProcessed} files uploaded.`,
  });

  await convertWorkspaceToOneDriveBacked(
    folderName,
    oneDrivePath,
    createdFolderWebUrl,
  );

  return filesProcessed;
}

// ============================================================================
// Workspace Conversion
// ============================================================================

/**
 * Moves every top-level file and directory in the workspace under
 * `folderName/`. OneDrive-specific orchestration (built on the general
 * moveFileFS/moveDirectoryFS primitives from fs_main.ts) rather than a core
 * filesystem operation - this is a one-way "adopt an existing workspace as
 * OneDrive-backed" step; there's currently no reverse ("un-adopt", moving
 * everything back out to root) operation anywhere in the app.
 * @param folderName - Name of the folder to move everything under
 * @returns Number of top-level entries moved
 */
async function moveAllEntriesUnderFolder(folderName: string): Promise<number> {
  const { listDirectoryKeysFS, moveFileFS, moveDirectoryFS } = await import(
    "../fs_main"
  );
  const { files, directories } = await listDirectoryKeysFS("");

  let moved = 0;
  for (const file of files) {
    await moveFileFS(file, `${folderName}/${file}`, false);
    moved++;
  }
  for (const dir of directories) {
    if (dir === folderName) continue;
    await moveDirectoryFS(dir, `${folderName}/${dir}`, false);
    moved++;
  }

  console.log(`[oneDriveExporter] Successfully moved ${moved} entries`);
  return moved;
}

/**
 * Reorganise the local file system so every file lives under `folderName/`,
 * write OneDrive metadata to sessionStorage, and take an initial snapshot for
 * future incremental syncs via {@link exportOneDriveFolder}.
 */
async function convertWorkspaceToOneDriveBacked(
  folderName: string,
  oneDrivePath: string,
  webUrl?: string,
): Promise<void> {
  const { codeStore } = await import("../../ui/Editor/codeStore");
  const { getRunFile } = await import(
    "../../ui/FileSystem/composables/useFileSystemState"
  );
  const store = codeStore();
  const oldOpenFilePath = store.currentOpenFile;
  const oldRunFilePath = getRunFile();

  const { createDirectoryFS } = await import("../fs_main");
  await createDirectoryFS(folderName, false, false, true);
  await moveAllEntriesUnderFolder(folderName);

  if (oldOpenFilePath) {
    window.dispatchEvent(
      new CustomEvent("open-file-from-fs", {
        detail: { fileName: `${folderName}/${oldOpenFilePath}` },
      }),
    );
  }

  if (oldRunFilePath) {
    await setRunFile(`${folderName}/${oldRunFilePath}`);
  }

  window.dispatchEvent(new Event("files-fs-changed"));
  oneDriveStorage.setFolder({ name: folderName, oneDrivePath, webUrl });

  const { createOneDriveSnapshotFS } = await import("./oneDriveStatusMatrix");
  await createOneDriveSnapshotFS(folderName);
}
