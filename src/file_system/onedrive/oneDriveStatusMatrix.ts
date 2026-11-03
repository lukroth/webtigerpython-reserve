/**
 * oneDriveStatusMatrix.ts
 *
 * Tracks file changes between the initial OneDrive import state and the
 * current file system, enabling efficient incremental exports.
 *
 * StatusMatrix format: [filepath, ImportStatus, WorkdirStatus, StageStatus]
 *
 * Status codes:
 * - ImportStatus: 0 = absent at import, 1 = present at import
 * - WorkdirStatus: 0 = deleted, 1 = identical to import, 2 = new or modified
 * - StageStatus: always mirrors WorkdirStatus (no separate staging step)
 */

import { listDirectoryKeysFS, readFileFS } from "../fs_main";
import { oneDriveStorage, STORAGE_KEYS } from "../sessionStorageManager";

// #region Types

type Filename = string;
type ImportStatus = 0 | 1;
type WorkdirStatus = 0 | 1 | 2;
type StageStatus = 0 | 1 | 2;
type StatusRow = [Filename, ImportStatus, WorkdirStatus, StageStatus];
type StatusMatrix = StatusRow[];

interface StatusMatrixOptions {
  dir: string;
  filepaths?: string[];
  filter?: (filepath: string) => boolean;
}

/** Persisted snapshot: maps relative filepath → content hash, and records known folders. */
interface OneDriveSnapshot {
  folderName: string;
  files: Map<string, string>;
  folders: Set<string>;
  timestamp: number;
}

// #endregion

// #region Hashing

/**
 * Compute a SHA-1 hash of file content using the git blob format
 * (`"blob {size}\0{content}"`) for consistency with git tooling.
 */
async function getFileHash(content: Uint8Array): Promise<string> {
  const header = `blob ${content.byteLength}\0`;
  const headerBytes = new TextEncoder().encode(header);

  const combined = new Uint8Array(headerBytes.length + content.length);
  combined.set(headerBytes, 0);
  combined.set(content, headerBytes.length);

  const hashBuffer = await crypto.subtle.digest("SHA-1", combined);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// #endregion

// #region Snapshot I/O

/**
 * Capture the current state of `folderName` as the clean baseline.
 * Called after a successful import or export so future status checks
 * detect only changes made since then.
 */
export async function createOneDriveSnapshotFS(
  folderName: string,
): Promise<void> {
  const files = await getAllWorkdirFiles(folderName);
  const folders = await getAllWorkdirFolders(folderName);
  const fileMap = new Map<string, string>();

  for (const filepath of files) {
    try {
      const fullPath = `${folderName}/${filepath}`;
      const result = await readFileFS(fullPath, "bytes");
      const fileBuffer = await result.blob!.arrayBuffer();
      const hash = await getFileHash(new Uint8Array(fileBuffer));
      fileMap.set(filepath, hash);
    } catch {
      // Skip files that cannot be read
    }
  }

  const snapshotData = {
    folderName,
    files: Object.fromEntries(fileMap),
    folders: Array.from(folders),
    timestamp: Date.now(),
  };

  oneDriveStorage.setSnapshot(JSON.stringify(snapshotData));
}

/** Load the file hash map from the stored snapshot. Returns an empty map if none exists. */
async function getOneDriveSnapshotFS(
  _folderName: string,
): Promise<Map<string, string>> {
  const snapshotJson = oneDriveStorage.getSnapshot();
  if (!snapshotJson) return new Map();

  try {
    const snapshotData = JSON.parse(snapshotJson);
    return new Map<string, string>(Object.entries(snapshotData.files));
  } catch {
    return new Map();
  }
}

/** Load the folder set from the stored snapshot. Returns an empty set if none exists. */
async function getOneDriveFoldersFromSnapshot(
  _folderName: string,
): Promise<Set<string>> {
  const snapshotJson = oneDriveStorage.getSnapshot();
  if (!snapshotJson) return new Set();

  try {
    const snapshotData = JSON.parse(snapshotJson);
    return new Set<string>(snapshotData.folders ?? []);
  } catch {
    return new Set();
  }
}

/**
 * Remove the snapshot for a folder.
 * The `folderName` parameter is accepted for API consistency but is not used
 * internally — only one snapshot is stored at a time.
 */
export function deleteOneDriveSnapshotFS(_folderName: string): void {
  sessionStorage.removeItem(STORAGE_KEYS.ONEDRIVE_SNAPSHOT);
}

/** Reset the snapshot to the current working-directory state after a successful export. */
export async function resetOneDriveSnapshotFS(
  folderName: string,
): Promise<void> {
  await createOneDriveSnapshotFS(folderName);
}

// #endregion

// #region Working Directory Traversal

/** Recursively collect all file paths under `folderName`, relative to it. */
async function getAllWorkdirFiles(
  folderName: string,
  subPath: string = "",
): Promise<string[]> {
  const fullPath = subPath ? `${folderName}/${subPath}` : folderName;
  const files: string[] = [];

  try {
    const { files: fileNames, directories: dirNames } =
      await listDirectoryKeysFS(fullPath);

    for (const fileName of fileNames) {
      files.push(subPath ? `${subPath}/${fileName}` : fileName);
    }
    for (const dirName of dirNames) {
      const relativePath = subPath ? `${subPath}/${dirName}` : dirName;
      files.push(...(await getAllWorkdirFiles(folderName, relativePath)));
    }
  } catch {
    // Directory may not exist yet
  }

  return files;
}

/** Recursively collect all directory paths under `folderName`, relative to it. */
async function getAllWorkdirFolders(
  folderName: string,
  subPath: string = "",
): Promise<string[]> {
  const fullPath = subPath ? `${folderName}/${subPath}` : folderName;
  const folders: string[] = [];

  try {
    const { directories: dirNames } = await listDirectoryKeysFS(fullPath);

    for (const dirName of dirNames) {
      const relativePath = subPath ? `${subPath}/${dirName}` : dirName;
      folders.push(relativePath);
      folders.push(...(await getAllWorkdirFolders(folderName, relativePath)));
    }
  } catch {
    // Directory may not exist yet
  }

  return folders;
}

// #endregion

// #region Status Matrix Core

/**
 * Compare the current on-disk content of `filepath` against the snapshot hash.
 * Returns 1 (identical), 2 (modified / new), or 0 (absent / unreadable).
 */
async function compareFileContent(
  folderName: string,
  filepath: string,
  snapshotHash: string | undefined,
): Promise<WorkdirStatus> {
  if (snapshotHash === undefined) return 2; // new file

  try {
    const result = await readFileFS(`${folderName}/${filepath}`, "bytes");
    const workdirHash = await getFileHash(
      new Uint8Array(await result.blob!.arrayBuffer()),
    );
    return workdirHash === snapshotHash ? 1 : 2;
  } catch {
    return 0; // deleted or unreadable
  }
}

/**
 * Generate a status matrix for `options.dir` by comparing the stored snapshot
 * against the current file system.
 *
 * @returns Array of `[filepath, importStatus, workdirStatus, stageStatus]` rows,
 *   sorted alphabetically by path.
 */
export async function statusMatrix(
  options: StatusMatrixOptions,
): Promise<StatusMatrix> {
  const { dir, filepaths, filter } = options;

  const snapshotFiles = await getOneDriveSnapshotFS(dir);
  const workdirFiles = await getAllWorkdirFiles(dir);

  let filesToProcess = Array.from(
    new Set([...snapshotFiles.keys(), ...workdirFiles]),
  );
  if (filepaths?.length) {
    filesToProcess = filesToProcess.filter((f) => filepaths.includes(f));
  }
  if (filter) {
    filesToProcess = filesToProcess.filter(filter);
  }
  filesToProcess.sort();

  const matrix: StatusMatrix = [];

  for (const filepath of filesToProcess) {
    const inSnapshot = snapshotFiles.has(filepath);
    const inWorkdir = workdirFiles.includes(filepath);

    let importStatus: ImportStatus;
    let workdirStatus: WorkdirStatus;

    if (inSnapshot && inWorkdir) {
      importStatus = 1;
      workdirStatus = await compareFileContent(
        dir,
        filepath,
        snapshotFiles.get(filepath),
      );
    } else if (inSnapshot && !inWorkdir) {
      importStatus = 1;
      workdirStatus = 0; // deleted
    } else if (!inSnapshot && inWorkdir) {
      importStatus = 0;
      workdirStatus = 2; // new
    } else {
      continue;
    }

    matrix.push([filepath, importStatus, workdirStatus, workdirStatus]);
  }

  return matrix;
}

// #endregion

// #region Matrix Helpers

/** Files that were deleted from the working directory since the snapshot. */
export function getDeletedFiles(matrix: StatusMatrix): string[] {
  return matrix.filter((row) => row[2] === 0).map((row) => row[0]);
}

/** Files that are new (not present in the snapshot). */
export function getNewFiles(matrix: StatusMatrix): string[] {
  return matrix
    .filter((row) => row[1] === 0 && row[2] === 2)
    .map((row) => row[0]);
}

/** Files that existed at import but have been modified. */
export function getModifiedFiles(matrix: StatusMatrix): string[] {
  return matrix
    .filter((row) => row[1] === 1 && row[2] === 2)
    .map((row) => row[0]);
}

/**
 * Folders that existed at import time but no longer exist in the working directory.
 * Sorted deepest-first so child folders are deleted before their parents.
 */
export async function getDeletedFolders(folderName: string): Promise<string[]> {
  const snapshotFolders = await getOneDriveFoldersFromSnapshot(folderName);
  const currentFolders = new Set(await getAllWorkdirFolders(folderName));

  return [...snapshotFolders]
    .filter((f) => !currentFolders.has(f))
    .sort((a, b) => b.split("/").length - a.split("/").length);
}

// #endregion
