/**
 * File System Animations Composable
 *
 * Handles animation state and timing for file system operations.
 *
 * Core Concept:
 * Items only have two animation types based on what's happening visually:
 * - MOVE-OUT (disappearing): Used for delete operations and move sources
 * - MOVE-IN (appearing): Used for create operations and move destinations
 *
 * Animation Flow:
 * 1. Move-out animation: Item fades out from current location (delete/move source)
 * 2. File system operation + tree rebuild: Actual operation and tree update
 * 3. Move-in animation: Item fades in at new location (create/move destination)
 *
 * Manages:
 * - Animation state tracking (which items are animating out)
 * - Pending move information (source → destination mapping for move-in targeting)
 * - Parent directory animation for newly appearing items
 * - Timing coordination for smooth transitions
 */

import { ref } from "vue";

/**
 * Composable for managing file system move animations
 */
export function useFileSystemAnimations() {
  //#region State Management

  // Items currently animating (moving out)
  const animatingItems = ref<Set<string>>(new Set());

  // Pending moves: maps source path to destination info
  const pendingMoves = ref<Map<string, { newPath: string; targetDir: string }>>(
    new Map(),
  );

  // Parent directories that need animation (for move-in)
  const animatingParentDirs = ref<Set<string>>(new Set());

  //#endregion

  //#region Utility Functions

  /**
   * Get all parent directory paths for a given file/directory path
   * @param path - The file or directory path
   * @returns Array of parent directory paths
   */
  function getParentDirectories(path: string): string[] {
    const parentPaths: string[] = [];
    const parts = path.split("/").filter((part) => part.length > 0);

    // Build parent paths by progressively adding path segments
    for (let i = 0; i < parts.length - 1; i++) {
      const parentPath = parts.slice(0, i + 1).join("/");
      if (parentPath) {
        parentPaths.push(parentPath);
      }
    }

    return parentPaths;
  }

  //#endregion

  //#region Animation Functions

  /**
   * Start the move-out animation for one or more items.
   * Used for: delete operations, move operations (source items)
   *
   * Sets up the animation state before the actual file system operation.
   * Items will get the 'moving-out' CSS class and fade out.
   *
   * @param sourcePath - Path(s) of item(s) being removed/moved (single path or array)
   * @param newPath - Complete new path after move (optional - omit for delete operations)
   * @param targetPath - Target directory path (optional - omit for delete operations)
   */
  function startMoveOutAnimation(
    sourcePath: string | string[],
    newPath?: string,
    targetPath?: string,
  ) {
    const paths = Array.isArray(sourcePath) ? sourcePath : [sourcePath];

    // Batch updates by creating new Set/Map to avoid multiple reactivity triggers
    const newAnimatingItems = new Set(animatingItems.value);
    const newPendingMoves = new Map(pendingMoves.value);

    paths.forEach((path) => {
      // Mark item as animating (triggers 'moving-out' CSS class)
      newAnimatingItems.add(path);

      // Store pending move info only if this is a move operation (not a delete)
      if (newPath && targetPath) {
        newPendingMoves.set(path, { newPath, targetDir: targetPath });
      }
    });

    // Update refs once with new instances
    animatingItems.value = newAnimatingItems;
    pendingMoves.value = newPendingMoves;
  }

  /**
   * Wait for move-out animation to complete.
   * Used after starting move-out animation for both delete and move operations.
   * @returns Promise that resolves after animation duration (300ms)
   */
  async function waitForMoveOutAnimation(): Promise<void> {
    // Wait for CSS animation to complete (300ms)
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  /**
   * Start the move-in animation for an item.
   * Used for: create operations, move operations (destination items)
   *
   * Sets up parent directory animation state after tree rebuild.
   * Items will get the 'moving-in' CSS class and fade in.
   *
   * @param newPath - The new path where item will appear
   * @param targetDir - The parent directory (used for tracking and animating the item itself)
   * @param isNewItem - Whether this is a newly created item (not a move). Defaults to false.
   */
  function startMoveInAnimation(
    newPath: string,
    targetDir?: string,
    isNewItem: boolean = false,
  ) {
    // Batch updates to avoid multiple reactivity triggers
    const newAnimatingParentDirs = new Set(animatingParentDirs.value);
    const newPendingMoves = new Map(pendingMoves.value);

    // Get and animate all parent directories
    const parentDirs = getParentDirectories(newPath);
    parentDirs.forEach((dir) => newAnimatingParentDirs.add(dir));

    // For new items (creates), add to pendingMoves so the item itself gets 'moving-in' class
    // For moves, this was already set during startMoveOutAnimation
    if (isNewItem && targetDir !== undefined) {
      // Use a special key prefix to distinguish new items from moved items
      newPendingMoves.set("__new__" + newPath, {
        newPath,
        targetDir,
      });
    }

    // Update refs once with new instances
    animatingParentDirs.value = newAnimatingParentDirs;
    pendingMoves.value = newPendingMoves;
  }

  /**
   * Wait for move-in animation to complete.
   * Used after starting move-in animation for both create and move operations.
   * @returns Promise that resolves after animation duration (400ms)
   */
  async function waitForMoveInAnimation(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  /**
   * Clean up animation state after operations complete.
   * Handles both move operations and create/delete operations.
   *
   * @param sourcePath - Original path(s) of item (single path or array). For creates, use newPath.
   * @param newPath - New path of item after move (optional - omit for delete/create operations)
   * @param isNewItem - Whether this was a new item creation (uses special key prefix)
   */
  function cleanupAnimationState(
    sourcePath: string | string[],
    newPath?: string,
    isNewItem: boolean = false,
  ) {
    const paths = Array.isArray(sourcePath) ? sourcePath : [sourcePath];

    // Batch updates to avoid multiple reactivity triggers
    const newAnimatingItems = new Set(animatingItems.value);
    const newPendingMoves = new Map(pendingMoves.value);
    const newAnimatingParentDirs = new Set(animatingParentDirs.value);

    paths.forEach((path) => {
      // Remove from animating items
      newAnimatingItems.delete(path);

      // Remove from pending moves (handles both regular moves and new items)
      if (isNewItem) {
        newPendingMoves.delete("__new__" + path);
      } else {
        newPendingMoves.delete(path);
      }
    });

    // Remove parent directories from animation (only if we have a destination path)
    const targetPath = newPath || (paths.length === 1 ? paths[0] : null);
    if (targetPath) {
      const parentDirs = getParentDirectories(targetPath);
      parentDirs.forEach((dir) => newAnimatingParentDirs.delete(dir));
    }

    // Update refs once with new instances
    animatingItems.value = newAnimatingItems;
    pendingMoves.value = newPendingMoves;
    animatingParentDirs.value = newAnimatingParentDirs;
  }

  /**
   * Clean up animation state on error (before tree rebuild).
   * Only cleans up the move-out animation state.
   *
   * @param sourcePath - Original path(s) of item that failed to move/operate
   */
  function cleanupAnimationStateOnError(sourcePath: string | string[]) {
    const paths = Array.isArray(sourcePath) ? sourcePath : [sourcePath];

    // Batch updates to avoid multiple reactivity triggers
    const newAnimatingItems = new Set(animatingItems.value);
    const newPendingMoves = new Map(pendingMoves.value);

    paths.forEach((path) => {
      newAnimatingItems.delete(path);
      newPendingMoves.delete(path);
    });

    // Update refs once with new instances
    animatingItems.value = newAnimatingItems;
    pendingMoves.value = newPendingMoves;
    // Don't clean up parent dirs since tree wasn't rebuilt yet
  }

  //#endregion

  //#region Return Values
  return {
    // State
    animatingItems,
    pendingMoves,
    animatingParentDirs,

    // Core Functions
    startMoveOutAnimation,
    waitForMoveOutAnimation,
    startMoveInAnimation,
    waitForMoveInAnimation,
    cleanupAnimationState,
    cleanupAnimationStateOnError,
  };
  //#endregion
}
