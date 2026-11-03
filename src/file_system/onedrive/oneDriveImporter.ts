/**
 * OneDrive Folder/Files Importer
 *
 * Purpose
 * -------
 * Handles importing entire folders and files from OneDrive into the WTP file system.
 * Recursively downloads files and folders, preserving directory structure.
 */

import { findAndSetRunFile } from "../../ui/FileSystem/composables/useFileSystemState";
import { findAndOpenFile } from "../../ui/FileSystem/utils/fileSystemUtils";
import { addFileFS, createDirectoryFS } from "../fs_main";
import { oneDriveStorage } from "../sessionStorageManager";
import {
  downloadOneDriveFileItem,
  downloadSharedOneDriveFile,
  getDriveItemFromShareLink,
  listOneDriveFolder,
  listSharedOneDriveFolder,
  type OneDriveItem,
} from "./oneDriveClient";
import { createOneDriveSnapshotFS } from "./oneDriveStatusMatrix";

// #region Type Definitions

/**
 * Progress callback for import operations
 */
export interface ImportProgress {
  phase: "listing" | "downloading" | "complete";
  currentFile?: string;
  filesProcessed: number;
  totalFiles: number;
  message?: string;
}

/**
 * Options for importing OneDrive folders
 */
export interface ImportOptions {
  onProgress?: (progress: ImportProgress) => void;
  targetPath?: string; // Target path in WTP file system
  oneDrivePath?: string; // OneDrive path from which this is being imported
  webUrl?: string; // Direct web URL for the root folder on onedrive.live.com
}

/**
 * OneDrive folder metadata stored in sessionStorage
 * Note: Only one OneDrive folder is allowed in the workspace at a time
 */
export interface OneDriveFolderMetadata {
  name: string; // Local folder name
  oneDrivePath?: string; // OneDrive path (undefined for root)
}

//#endregion
// #region Utility Functions

/**
 * Split an array into chunks of specified size
 */
function chunkArray<T>(array: T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += chunkSize) {
    chunks.push(array.slice(i, i + chunkSize));
  }
  return chunks;
}

/**
 * Retry a function with exponential backoff
 * @param fn - Function to retry
 * @param maxRetries - Maximum number of retries (default: 3)
 * @param baseDelay - Base delay in milliseconds (default: 1000)
 * @returns Result of the function
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000,
): Promise<T> {
  let lastError: any;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;

      if (attempt === maxRetries) {
        break;
      }

      const isRetryable =
        error?.message?.includes("429") ||
        error?.message?.includes("rate limit") ||
        error?.message?.includes("network") ||
        error?.message?.includes("fetch");

      if (!isRetryable) {
        throw error;
      }

      const delay = baseDelay * Math.pow(2, attempt);
      console.warn(
        `Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms:`,
        error.message,
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

// #endregion
// #region Import Handlers

type ImportResult = {
  success: boolean;
  fileToOpen?: string;
  error?: string;
};

/**
 * Shared import workflow: check for folder name collision, run the import,
 * then trigger post-import tasks.
 *
 * @param folderName - Name of the target folder (used for collision check)
 * @param importFn - Async function that performs the actual import
 * @param errorContext - Prefix string used in console.error on failure
 * @returns Result object; sets `shouldPromptOverwrite` when the folder already exists
 */
async function executeImport(
  folderName: string,
  importFn: () => Promise<unknown>,
  errorContext: string,
): Promise<ImportResult> {
  try {
    await importFn();
    await handlePostImport();
    return { success: true };
  } catch (e: any) {
    console.error(errorContext, e);
    return { success: false, error: `Import failed: ${e.message || e}` };
  }
}

/**
 * Handler for importing an entire folder from OneDrive
 * @param folder - The OneDrive folder item to import
 * @param navigationStack - Array of folder navigation history
 * @param options - Import options including onProgress callback
 * @returns Object with success status, fileToOpen path, shouldPromptOverwrite flag, and error if any
 */
export async function importFolderHandler(
  folder: OneDriveItem,
  navigationStack: Array<{ id?: string; name: string }>,
  options: ImportOptions = {},
): Promise<ImportResult> {
  if (!folder.folder) {
    return { success: false, error: "Item is not a folder" };
  }

  const oneDrivePath =
    navigationStack.length > 0
      ? "/" + navigationStack.map((f) => f.name).join("/") + "/" + folder.name
      : "/" + folder.name;

  return executeImport(
    folder.name,
    () =>
      importOneDriveFolder(folder.id, folder.name, {
        oneDrivePath,
        webUrl: folder.webUrl,
        onProgress: options.onProgress,
      }),
    "Failed to import folder:",
  );
}

/**
 * Handler for importing a folder from OneDrive using a public share link
 * @param shareLink - Public OneDrive share link (e.g., https://1drv.ms/f/s!...)
 * @param options - Import options including onProgress callback
 * @returns Object with success status, fileToOpen path, shouldPromptOverwrite flag, and error if anything went wrong
 */
export async function importFolderFromShareLinkHandler(
  shareLink: string,
  options: ImportOptions = {},
): Promise<ImportResult> {
  let sharedFolder: OneDriveItem;
  try {
    sharedFolder = await getDriveItemFromShareLink(shareLink);
  } catch (e: any) {
    return { success: false, error: `Import failed: ${e.message || e}` };
  }

  if (!sharedFolder.name) {
    return {
      success: false,
      error: "Unable to determine folder name from share link",
    };
  }

  return executeImport(
    sharedFolder.name,
    () =>
      importOneDriveFolderFromShareLink(shareLink, sharedFolder, {
        onProgress: options.onProgress,
      }),
    "Failed to import folder from share link:",
  );
}

//#endregion
// #region Core Import Functions

/**
 * File entry representing a file to be downloaded
 */
interface FileEntry {
  item: OneDriveItem; // OneDrive item metadata
  localPath: string; // Local file system path
}

/**
 * Recursively walk a folder and create matching local directories,
 * returning a flat list of every file together with its target local path.
 *
 * @param listFn - API call that lists items for a given itemId/driveId
 * @param itemId - Item ID to list (undefined for root)
 * @param localPath - Destination path in the local file system
 * @param isOneDriveRoot - When true the created directory is marked as the tracked OneDrive folder
 * @param driveId - Drive ID threaded through for shared-folder subfolder access
 */
async function discoverContent(
  listFn: (
    itemId: string | undefined,
    driveId?: string,
  ) => Promise<OneDriveItem[]>,
  itemId: string | undefined,
  localPath: string,
  isOneDriveRoot: boolean,
  driveId?: string,
  onProgress?: (progress: ImportProgress) => void,
): Promise<FileEntry[]> {
  const fileEntries: FileEntry[] = [];

  const items = await listFn(itemId, driveId);
  const files = items.filter((item) => item.file);
  const folders = items.filter((item) => item.folder);

  // Lazily extract driveId when listing a shared folder root
  // (needed so subfolder calls can use the drives API instead of the shares API)
  if (!driveId && items.length > 0 && items[0].parentReference?.driveId) {
    driveId = items[0].parentReference.driveId;
  }

  if (files.length > 0 || folders.length > 0) {
    try {
      await createDirectoryFS(localPath, false, false, isOneDriveRoot);
    } catch (error) {
      console.warn(`Directory may already exist: ${localPath}`, error);
    }
  }

  for (const file of files) {
    fileEntries.push({ item: file, localPath: `${localPath}/${file.name}` });
  }

  for (const folder of folders) {
    try {
      const subEntries = await discoverContent(
        listFn,
        folder.id,
        `${localPath}/${folder.name}`,
        false,
        driveId,
        onProgress,
      );
      fileEntries.push(...subEntries);
    } catch (error) {
      throw new Error(
        `Failed to access subfolder "${folder.name}": ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  return fileEntries;
}

/**
 * Download all files in parallel with concurrency limit
 * Phase 2: Parallel Downloads
 *
 * @param fileEntries - Array of files to download
 * @param downloadFn - Function to download a single file item, returns ArrayBuffer content
 * @param onProgress - Progress callback
 * @returns Array of downloaded files with content
 */
async function downloadFilesInParallel(
  fileEntries: FileEntry[],
  downloadFn: (item: OneDriveItem) => Promise<ArrayBuffer>,
  onProgress?: (progress: ImportProgress) => void,
): Promise<Array<{ localPath: string; content: ArrayBuffer }>> {
  const downloadedFiles: Array<{ localPath: string; content: ArrayBuffer }> =
    [];
  let filesProcessed = 0;
  const totalFiles = fileEntries.length;
  const CONCURRENCY_LIMIT = 6;
  const fileChunks = chunkArray(fileEntries, CONCURRENCY_LIMIT);

  for (const chunk of fileChunks) {
    const chunkResults = await Promise.all(
      chunk.map(async (fileEntry) => {
        if (onProgress) {
          onProgress({
            phase: "downloading",
            currentFile: fileEntry.item.name,
            filesProcessed,
            totalFiles,
            message: `Downloading ${fileEntry.item.name}...`,
          });
        }

        try {
          const content = await retryWithBackoff(
            () => downloadFn(fileEntry.item),
            3,
            1000,
          );
          filesProcessed++;
          return { localPath: fileEntry.localPath, content };
        } catch (error) {
          console.error(`Failed to download ${fileEntry.item.name}:`, error);
          throw error;
        }
      }),
    );
    downloadedFiles.push(...chunkResults);
  }

  return downloadedFiles;
}

/**
 * Add all downloaded files to the file system
 * Phase 3: File System Writes
 *
 * @param downloadedFiles - Array of downloaded files with content
 * @param onProgress - Progress callback
 */
async function addFilesToFileSystem(
  downloadedFiles: Array<{ localPath: string; content: ArrayBuffer }>,
  onProgress?: (progress: ImportProgress) => void,
): Promise<void> {
  let filesProcessed = 0;
  const totalFiles = downloadedFiles.length;

  for (const file of downloadedFiles) {
    try {
      await addFileFS(file.localPath, file.content, false);
      filesProcessed++;

      if (onProgress) {
        onProgress({
          phase: "downloading",
          currentFile: file.localPath.split("/").pop() || "",
          filesProcessed,
          totalFiles,
        });
      }
    } catch (error) {
      console.error(`Failed to add ${file.localPath} to file system:`, error);
      throw error;
    }
  }
}

/**
 * Shared 3-phase import pipeline: discover folder contents, download all files
 * in parallel, then write them to the local file system.
 *
 * @param listFn - API call that lists the items of a given folder ID
 * @param downloadFn - API call that downloads a single file, returning its ArrayBuffer
 * @param rootItemId - ID of the folder to list (undefined for a share-link root)
 * @param localPath - Destination path in the local file system
 * @param folderName - Display name used in progress messages
 * @param isOneDriveRoot - When true, the root directory is tagged as the tracked OneDrive folder
 * @param onProgress - Optional callback invoked with progress updates
 * @returns Number of files imported
 */
async function runImportPipeline(
  listFn: (id: string | undefined, driveId?: string) => Promise<OneDriveItem[]>,
  downloadFn: (item: OneDriveItem) => Promise<ArrayBuffer>,
  rootItemId: string | undefined,
  localPath: string,
  folderName: string,
  isOneDriveRoot: boolean,
  onProgress?: (progress: ImportProgress) => void,
): Promise<number> {
  if (onProgress) {
    onProgress({
      phase: "listing",
      filesProcessed: 0,
      totalFiles: 0,
      message: `Discovering contents of ${folderName}...`,
    });
  }

  const fileEntries = await discoverContent(
    listFn,
    rootItemId,
    localPath,
    isOneDriveRoot,
    undefined,
    onProgress,
  );

  if (fileEntries.length === 0) {
    throw new Error("The folder contains no files and cannot be imported.");
  }

  const downloadedFiles = await downloadFilesInParallel(
    fileEntries,
    downloadFn,
    onProgress,
  );
  await addFilesToFileSystem(downloadedFiles, onProgress);

  if (onProgress) {
    onProgress({
      phase: "complete",
      filesProcessed: downloadedFiles.length,
      totalFiles: downloadedFiles.length,
      message: `Import complete! ${downloadedFiles.length} files imported.`,
    });
  }

  return downloadedFiles.length;
}

/**
 * Import a folder from the authenticated user's OneDrive into the local file system.
 * When the folder is imported as a root-level entry, OneDrive metadata and a snapshot
 * are persisted so that subsequent sync operations can detect changes.
 *
 * @param folderId - OneDrive item ID of the folder (undefined for the drive root)
 * @param folderName - Display name used as the local folder name
 * @param options - Optional import settings (progress callback, target path, OneDrive path)
 * @returns Number of files imported
 */
async function importOneDriveFolder(
  folderId: string | undefined,
  folderName: string,
  options: ImportOptions = {},
): Promise<number> {
  const { onProgress, targetPath = "" } = options;
  const localPath = targetPath ? `${targetPath}/${folderName}` : folderName;
  const isRootOneDriveFolder = !targetPath;

  const fileCount = await runImportPipeline(
    (id) => listOneDriveFolder(id),
    downloadOneDriveFileItem,
    folderId,
    localPath,
    folderName,
    isRootOneDriveFolder,
    onProgress,
  );

  if (isRootOneDriveFolder) {
    oneDriveStorage.setFolder({
      name: folderName,
      oneDrivePath: options.oneDrivePath,
      webUrl: options.webUrl,
    });
    try {
      await createOneDriveSnapshotFS(folderName);
    } catch (error) {
      console.error(
        `[OneDrive] Failed to create snapshot for ${folderName}:`,
        error,
      );
    }
  }

  return fileCount;
}

/**
 * Import a publicly shared OneDrive folder into the local file system.
 * No sync metadata or snapshot is created — files are treated as plain local copies.
 *
 * @param shareLink - Public OneDrive share link (e.g. https://1drv.ms/f/s!…)
 * @param sharedFolder - Resolved OneDrive item for the share-link root
 * @param options - Optional import settings (progress callback)
 * @returns Number of files imported
 */
async function importOneDriveFolderFromShareLink(
  shareLink: string,
  sharedFolder: OneDriveItem,
  options: ImportOptions = {},
): Promise<number> {
  const folderName = sharedFolder.name || "SharedFolder";

  return runImportPipeline(
    (id, driveId) => listSharedOneDriveFolder(shareLink, id, driveId),
    (item) => downloadSharedOneDriveFile(shareLink, item),
    undefined,
    folderName,
    folderName,
    false,
    options.onProgress,
  );
}

//#endregion
// #region Post-Import Helper

/** Set the run file and open the best candidate file after a successful import. */
async function handlePostImport(): Promise<void> {
  try {
    await findAndSetRunFile();
    await findAndOpenFile();
  } catch (e) {
    console.warn("Failed to handle post-import tasks:", e);
  }
}
