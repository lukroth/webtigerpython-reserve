import {
  moveFileFS,
  removeDirectoryFS,
  removeFileFS,
} from "@/file_system/fs_main";
import { getTypeFromExtension, isTextFile } from "@/file_system/fileTypeUtils";

/**
 * The micro:bit and Calliope mini run MicroPython on a genuinely flat
 * filesystem: it has no directories at all, so `import helper` only ever
 * resolves `helper.py` in the root. A workspace using folders therefore can't
 * be represented on the device - previously this failed silently at flash time
 * (the file simply wasn't written), which surfaced as an unexplained
 * ImportError on the device. Instead the workspace is required to already be
 * flat before one of these devices can be selected, so what the file tree
 * shows is what the device actually gets.
 */
export const FLAT_FILESYSTEM_DEVICES = [
  "micro:bit",
  "Calliope mini 1/2",
  "Calliope mini 3",
] as const;

export function isFlatFilesystemDevice(deviceName: string): boolean {
  return (FLAT_FILESYSTEM_DEVICES as readonly string[]).includes(deviceName);
}

/**
 * MicroPython on these boards always executes main.py on boot - there is no
 * way to point it at a different entry point - so the run file isn't a user
 * choice while one of them is selected.
 */
export const FLAT_DEVICE_RUN_FILE = "main.py";

/** A file that has to move out of a folder to the top level. */
export interface PlannedMove {
  from: string;
  to: string;
}

/** Two or more surviving files that would end up with the same flat name. */
export interface FlatNameConflict {
  name: string;
  paths: string[];
}

export interface WorkspaceAdaptation {
  /** Files inside folders, to be moved to the top level. */
  toMove: PlannedMove[];
  /** Non-text files, which the device cannot store, to be deleted. */
  toDelete: string[];
  /** Directories to remove once they have been emptied. */
  directoriesToRemove: string[];
  /**
   * Collisions that flattening cannot resolve. Renaming one of the files
   * wouldn't help: the import statements pointing at them would still be
   * wrong, so this blocks the switch instead of being auto-fixed.
   */
  conflicts: FlatNameConflict[];
  /** True when the workspace is already flat and text-only. */
  isCompatible: boolean;
}

function basename(path: string): string {
  return path.split("/").pop() || path;
}

/**
 * Works out what would have to change for the workspace to be usable on a flat
 * filesystem device. Pure - performs no filesystem access - so the result can
 * be shown to the user for confirmation before anything is touched.
 *
 * @param files keyed by workspace-relative path, as returned by
 *   getAllFilesAndDirectoriesFS
 * @param directories workspace-relative directory paths (trailing "/")
 */
export function analyzeWorkspace(
  files: Record<string, unknown>,
  directories: string[],
): WorkspaceAdaptation {
  const toMove: PlannedMove[] = [];
  const toDelete: string[] = [];

  for (const path of Object.keys(files)) {
    if (!isTextFile(getTypeFromExtension(path), path)) {
      // Images and other binaries can't live on the device at all.
      toDelete.push(path);
      continue;
    }
    if (path.includes("/")) {
      toMove.push({ from: path, to: basename(path) });
    }
  }

  // Collisions are computed over the files that actually survive: a deleted
  // binary can't collide with anything, and a file already at the top level
  // can collide with one being moved up to join it.
  const claimedBy = new Map<string, string[]>();
  for (const path of Object.keys(files)) {
    if (toDelete.includes(path)) {
      continue;
    }
    const name = basename(path);
    claimedBy.set(name, [...(claimedBy.get(name) ?? []), path]);
  }
  const conflicts: FlatNameConflict[] = [];
  for (const [name, paths] of claimedBy) {
    if (paths.length > 1) {
      conflicts.push({ name, paths: [...paths].sort() });
    }
  }

  const directoriesToRemove = [...directories];

  return {
    toMove,
    toDelete,
    directoriesToRemove,
    conflicts: conflicts.sort((a, b) => a.name.localeCompare(b.name)),
    isCompatible:
      toMove.length === 0 &&
      toDelete.length === 0 &&
      directoriesToRemove.length === 0,
  };
}

/**
 * Carries out an adaptation previously confirmed by the user. Deliberately not
 * called anywhere without that confirmation - it deletes files irreversibly.
 */
export async function applyWorkspaceAdaptation(
  adaptation: WorkspaceAdaptation,
): Promise<void> {
  for (const path of adaptation.toDelete) {
    await removeFileFS(path);
  }
  for (const move of adaptation.toMove) {
    await moveFileFS(move.from, move.to);
  }
  // Deepest first, so a parent is already empty by the time it is removed.
  const deepestFirst = [...adaptation.directoriesToRemove].sort(
    (a, b) => b.split("/").length - a.split("/").length,
  );
  for (const dir of deepestFirst) {
    await removeDirectoryFS(dir.replace(/\/$/, ""), true);
  }
}
