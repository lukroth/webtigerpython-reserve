/**
 * gitStatusMatrix.ts
 *
 * Custom implementation of git status matrix for our IndexedDB-backed filesystem.
 * This tracks file changes between HEAD (last committed state) and WORKDIR (current filesystem).
 *
 * Simplified model (no separate staging area):
 * - Users clone a repo
 * - Make edits using fs_main functions
 * - Commit all changes at once
 *
 * StatusMatrix format (same as in isomorphic-git):
 * [filepath, HEADStatus, WorkdirStatus, StageStatus]
 *
 * Status codes:
 * - HEADStatus: 0 (absent) or 1 (present)
 * - WorkdirStatus: 0 (absent), 1 (identical to HEAD), or 2 (different from HEAD)
 * - StageStatus: We simplify this - always same as WorkdirStatus (no separate staging)
 */

import { listDirectoryKeysFS, readFileFS } from "../fs_main";
import { getHeadSnapshotFS } from "./gitHeadTracker";

type Filename = string;
type HeadStatus = 0 | 1;
type WorkdirStatus = 0 | 1 | 2;
type StageStatus = 0 | 1 | 2 | 3;
type StatusRow = [Filename, HeadStatus, WorkdirStatus, StageStatus];
type StatusMatrix = StatusRow[];

interface StatusMatrixOptions {
  dir: string;
  filepaths?: string[];
  filter?: (filepath: string) => boolean;
}

async function getGitBlobHash(content: Uint8Array): Promise<string> {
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

/**
 * Get all files tracked in HEAD (last commit) as a map of filepath → blob hash.
 * Uses the HEAD snapshot stored in IndexedDB by gitHeadTracker.
 */
async function getHeadFiles(repoDir: string): Promise<Map<string, string>> {
  const headSnapshot = await getHeadSnapshotFS(repoDir);
  const headFiles = new Map<string, string>();
  headSnapshot.forEach((entry, filepath) => headFiles.set(filepath, entry.oid));
  return headFiles;
}

/** Recursively lists all working-directory files (excluding .git and __wtp_ entries). Exported for gitHeadTracker. */
export async function getAllWorkdirFiles(
  repoDir: string,
  subPath: string = "",
): Promise<string[]> {
  const fullPath = subPath ? `${repoDir}/${subPath}` : repoDir;
  const files: string[] = [];

  try {
    const { files: fileNames, directories: dirNames } =
      await listDirectoryKeysFS(fullPath);

    for (const fileName of fileNames) {
      const relativePath = subPath ? `${subPath}/${fileName}` : fileName;
      if (relativePath.startsWith(".git/") || relativePath === ".git") continue;
      if (fileName.startsWith("__wtp_")) continue;
      files.push(relativePath);
    }

    for (const dirName of dirNames) {
      if (dirName === ".git") continue;
      const relativePath = subPath ? `${subPath}/${dirName}` : dirName;
      files.push(...(await getAllWorkdirFiles(repoDir, relativePath)));
    }
  } catch (e) {
    console.error(`Error listing directory ${fullPath}:`, e);
  }

  return files;
}

/**
 * Compare file content between HEAD and working directory
 */
async function compareFileContent(
  repoDir: string,
  filepath: string,
  headOid: string | null,
): Promise<WorkdirStatus> {
  if (headOid === null) return 2; // new file

  try {
    const fullPath = `${repoDir}/${filepath}`;
    const result = await readFileFS(fullPath, "bytes");
    const fileContent = new Uint8Array(await result.blob!.arrayBuffer());
    const workdirOid = await getGitBlobHash(fileContent);
    return workdirOid === headOid ? 1 : 2;
  } catch {
    return 0; // absent / deleted
  }
}

/**
 * Core: Generate a status matrix for the repository
 *
 * @param options - Configuration options
 * @returns Promise resolving to StatusMatrix
 */
export async function statusMatrix(
  options: StatusMatrixOptions,
): Promise<StatusMatrix> {
  const { dir, filepaths, filter } = options;

  const headFiles = await getHeadFiles(dir);
  const workdirFiles = await getAllWorkdirFiles(dir);
  const allFiles = new Set<string>([...headFiles.keys(), ...workdirFiles]);

  let filesToProcess = Array.from(allFiles);
  if (filepaths && filepaths.length > 0) {
    filesToProcess = filesToProcess.filter((f) => filepaths.includes(f));
  }
  if (filter) {
    filesToProcess = filesToProcess.filter(filter);
  }

  filesToProcess.sort();

  const matrix: StatusMatrix = [];

  for (const filepath of filesToProcess) {
    const inHead = headFiles.has(filepath);
    const inWorkdir = workdirFiles.includes(filepath);

    let headStatus: HeadStatus;
    let workdirStatus: WorkdirStatus;
    let stageStatus: StageStatus;

    if (inHead && inWorkdir) {
      headStatus = 1;
      workdirStatus = await compareFileContent(
        dir,
        filepath,
        headFiles.get(filepath) ?? null,
      );
      stageStatus = workdirStatus as StageStatus;
    } else if (inHead && !inWorkdir) {
      headStatus = 1;
      workdirStatus = 0;
      stageStatus = 0;
    } else if (!inHead && inWorkdir) {
      headStatus = 0;
      workdirStatus = 2;
      stageStatus = 0;
    } else {
      continue;
    }

    matrix.push([filepath, headStatus, workdirStatus, stageStatus]);
  }

  return matrix;
}

/** Files that are new, modified, or deleted (i.e. need staging). */
export function getFilesToStage(matrix: StatusMatrix): string[] {
  const FILE = 0,
    HEAD = 1,
    WORKDIR = 2;

  return matrix
    .filter((row) => row[HEAD] !== row[WORKDIR]) // Changed files
    .map((row) => row[FILE]);
}

export function getDeletedFiles(matrix: StatusMatrix): string[] {
  const FILE = 0,
    WORKDIR = 2;

  return matrix.filter((row) => row[WORKDIR] === 0).map((row) => row[FILE]);
}

export function getNewFiles(matrix: StatusMatrix): string[] {
  const FILE = 0,
    HEAD = 1,
    WORKDIR = 2;

  return matrix
    .filter((row) => row[HEAD] === 0 && row[WORKDIR] === 2)
    .map((row) => row[FILE]);
}

export function getModifiedFiles(matrix: StatusMatrix): string[] {
  const FILE = 0,
    HEAD = 1,
    WORKDIR = 2;

  return matrix
    .filter((row) => row[HEAD] === 1 && row[WORKDIR] === 2)
    .map((row) => row[FILE]);
}
