/**
 * Drag and Drop Composable
 *
 * Handles drag-and-drop operations for moving files and directories within the file tree.
 * Supports both mouse drag (desktop) and touch drag (mobile/tablet).
 *
 * Core Features:
 * - Mouse drag: Native browser drag-and-drop with visual feedback
 * - Touch drag: Custom ghost element that follows finger position
 * - Visual feedback: Opacity changes, drop target highlighting
 * - Auto-expansion: Directories expand after hovering 800ms during drag (not on touch-drag yet)
 * - Smart drop targets: Directories, files (drops to parent), root
 *
 * Architecture:
 * - This composable handles UI/interaction logic only
 * - Actual move operations delegated to useFileOperations
 * - All move validation happens in moveFileOrDirectory function
 * - Errors are caught and displayed to user via AlertStore
 */

import { alertStore } from "@/ui/Alerts/alertStore";
import { ref } from "vue";
import { getWorkspaceRoot } from "../utils/fileSystemUtils";
import type { TreeItem } from "./useFileSystemTree";

/**
 * Composable for handling drag and drop functionality in the file system
 */
export function useDragAndDrop() {
  //#region Constants

  // Drag visual feedback
  const DRAG_OPACITY = "0.5";
  const GHOST_OPACITY = "0.5";
  const GHOST_Z_INDEX = "9999";

  // Touch drag configuration
  const TOUCH_DRAG_THRESHOLD_PX = 10; // Pixels to move before drag starts

  // Auto-expand timing
  const AUTO_EXPAND_DELAY_MS = 800; // Delay before expanding directory on hover

  //#endregion
  //#region State Management

  // Drag and drop state
  const draggedItem = ref<TreeItem | null>(null);
  const dragOverItem = ref<string>("");
  const dragOverRoot = ref<boolean>(false);

  // Touch drag state
  let touchStartPos = { x: 0, y: 0 };
  let touchDragActive = false;
  let touchLongPressTimer: NodeJS.Timeout | null = null;
  let touchLongPressTriggered = false;
  const touchDragElement = ref<HTMLElement | null>(null);
  const touchDragGhost = ref<HTMLElement | null>(null);

  // Timer for auto-expanding directories when hovering
  let autoExpandTimer: NodeJS.Timeout | null = null;
  let currentHoverPath: string = "";

  // Dependencies - will be injected via initialization
  let rootPath: any = ref("");
  let moveFileOrDirectory:
    | ((sourcePath: string, targetDirectoryPath: string) => Promise<void>)
    | null = null;
  let expandDirectory: ((path: string) => void) | null = null;

  //#endregion
  //#region Initialization

  /**
   * Initialize the drag and drop composable with required dependencies
   * @param deps - Object containing required functions from other composables
   */
  function initDragAndDrop(deps: {
    rootPath: typeof rootPath;
    moveFileOrDirectory: (
      sourcePath: string,
      targetDirectoryPath: string,
    ) => Promise<void>;
    expandDirectory: (path: string) => void;
  }) {
    rootPath = deps.rootPath;
    moveFileOrDirectory = deps.moveFileOrDirectory;
    expandDirectory = deps.expandDirectory;
  }
  //#endregion

  //#region Drag Operations
  /**
   * Handles drag start event for file/directory items
   * @param event - DragEvent
   * @param item - The item being dragged
   */
  function handleDragStart(event: DragEvent, item: TreeItem) {
    if (!event.dataTransfer) return;

    draggedItem.value = item;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", item.path);

    // Turn dragged element semi-transparent for visual feedback
    if (event.target instanceof HTMLElement) {
      event.target.style.opacity = DRAG_OPACITY;
    }
  }

  /**
   * Handles drag end event
   * @param event - DragEvent
   */
  function handleDragEnd(event: DragEvent) {
    // Reset variables, timers and visual feedback
    draggedItem.value = null;
    dragOverItem.value = "";
    dragOverRoot.value = false;

    if (autoExpandTimer) {
      clearTimeout(autoExpandTimer);
      autoExpandTimer = null;
    }
    currentHoverPath = "";

    if (event.target instanceof HTMLElement) {
      event.target.style.opacity = "";
    }
  }

  /**
   * Handles drag over event for drop targets
   * @param event - DragEvent
   * @param item - The item being dragged over (or null for root)
   */
  function handleDragOver(event: DragEvent, item: TreeItem | null = null) {
    // Only handle internal drag operations
    if (!draggedItem.value) return;

    // Determine the item type for switch statement
    const itemType = !item ? "root" : item.type;

    switch (itemType) {
      case "root": {
        // Case 1: Hovering over root area - highlight the root folder item
        event.preventDefault();

        // Highlight the root folder item (which may be "/", git repo, or OneDrive folder)
        const actualRootPath = rootPath.value || "/";
        if (!dragOverItem.value || dragOverItem.value !== actualRootPath) {
          dragOverItem.value = actualRootPath;
        }
        dragOverRoot.value = false;
        break;
      }

      case "directory": {
        // Case 2: Hovering over a directory
        event.preventDefault();
        event.stopPropagation();

        // Handle auto-expand timer for directories
        if (currentHoverPath !== item!.path) {
          // Moving to a different directory, clear previous timer
          if (autoExpandTimer) {
            clearTimeout(autoExpandTimer);
            autoExpandTimer = null;
          }

          // Start new auto-expand timer for this directory
          currentHoverPath = item!.path;
          if (expandDirectory && !item!.isExpanded) {
            autoExpandTimer = setTimeout(() => {
              expandDirectory!(item!.path);
              autoExpandTimer = null;
            }, AUTO_EXPAND_DELAY_MS);
          }
        }

        // Immediately highlight the folder and clear root
        dragOverItem.value = item!.path;
        dragOverRoot.value = false;
        break;
      }

      case "file": {
        // Case 3: Hovering over a file - highlight its parent directory
        event.preventDefault();
        event.stopPropagation();

        // Clear auto-expand timer when hovering over files
        if (autoExpandTimer) {
          clearTimeout(autoExpandTimer);
          autoExpandTimer = null;
        }
        currentHoverPath = "";

        // Determine the parent directory
        const lastSlashIndex = item!.path.lastIndexOf("/");
        if (lastSlashIndex === -1) {
          // File is in root directory - highlight root folder item
          const actualRootPath = rootPath.value || "/";
          dragOverItem.value = actualRootPath;
          dragOverRoot.value = false;
        } else {
          // File is in a subdirectory
          const parentPath = item!.path.substring(0, lastSlashIndex);
          dragOverItem.value = parentPath;
          dragOverRoot.value = false;
        }
        break;
      }
    }
  }

  /**
   * Handles drag leave event
   * @param event - DragEvent
   * @param item - The item being left (or null for root)
   */
  function handleDragLeave(event: DragEvent, item: TreeItem | null = null) {
    // For items (folders/files), clear their highlight when leaving
    if (item) {
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const x = event.clientX;
      const y = event.clientY;

      // Check if we're still within the bounds of the element
      if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
        if (dragOverItem.value === item.path) {
          dragOverItem.value = "";
        }
      }
    } else {
      // For root area, clear root highlight when leaving
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const x = event.clientX;
      const y = event.clientY;

      if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
        dragOverRoot.value = false;
      }
    }
  }
  //#endregion

  //#region Drop Operations
  /**
   * Handles drop event for moving files/directories
   * Validates the move operation and calls the move function from useFileOperations
   * @param event - DragEvent
   * @param targetItem - The target item to drop onto (or null for root)
   */
  async function handleDrop(
    event: DragEvent,
    targetItem: TreeItem | null = null,
  ) {
    event.stopPropagation();
    event.preventDefault();
    dragOverItem.value = "";
    dragOverRoot.value = false;

    if (!event.dataTransfer) return;

    // Handle internal drag operations only
    if (!draggedItem.value || !moveFileOrDirectory) return;

    const sourceItem = draggedItem.value;

    // Determine targetItemPath based on drop target type
    const dropTargetType = !targetItem ? "root" : targetItem.type;
    let targetItemPath = "";
    switch (dropTargetType) {
      case "root": {
        // Use workspace root (OneDrive folder, Git repo, or empty)
        targetItemPath = getWorkspaceRoot();
        break;
      }

      case "directory": {
        // Dropping onto a directory - use its path, but adjust root path
        targetItemPath = targetItem!.path === "/" ? "" : targetItem!.path;
        break;
      }

      case "file": {
        // Case 3: Dropping onto a file - target is the file's parent directory
        event.stopPropagation();
        const lastSlashIndex = targetItem!.path.lastIndexOf("/");
        targetItemPath =
          lastSlashIndex === -1
            ? "" // File is in root directory
            : targetItem!.path.substring(0, lastSlashIndex); // File is in subdirectory
        break;
      }
    }
    try {
      await moveFileOrDirectory!(sourceItem.path, targetItemPath);
    } catch (error) {
      // Don't show error for "no move needed" case
      if (String(error).includes("no move needed")) {
        console.log("Item is already in the target location, no move needed.");
        return;
      }
      // Show error message in AlertStore to inform user of invalid move
      alertStore().showAlert("error", String(error));
    }
  }
  //#endregion

  //#region Touch Operations
  /**
   * Helper function to get the item at touch coordinates.
   * Uses elementFromPoint to detect what's under the touch position.
   * The ghost element has pointer-events: none, so it's transparent to detection.
   * @param x - X coordinate in viewport
   * @param y - Y coordinate in viewport
   * @returns Object containing the element, tree item info, and whether it's root
   */
  function getItemAtPoint(
    x: number,
    y: number,
  ): {
    element: HTMLElement | null;
    item: TreeItem | null;
    isRoot: boolean;
  } {
    // Ghost element has pointer-events: none, so elementFromPoint will see through it
    const element = document.elementFromPoint(x, y) as HTMLElement;

    if (!element) {
      return { element: null, item: null, isRoot: false };
    }

    // Check if we're over a file list item
    const fileListItem = element.closest(".file-list-item");
    if (fileListItem) {
      // Get the item path from the data attribute
      const itemPath = fileListItem.getAttribute("data-path");
      if (!itemPath) {
        return { element: null, item: null, isRoot: false };
      }

      // Determine item type from CSS classes
      const isDirectory = fileListItem.classList.contains("directory");

      return {
        element: fileListItem as HTMLElement,
        item: {
          path: itemPath,
          type: isDirectory ? "directory" : "file",
          name: itemPath.split("/").pop() || itemPath,
          depth: 0,
          isExpanded: false,
        } as TreeItem,
        isRoot: false,
      };
    }

    // Check if we're over the root file list
    const fileList = element.closest(".file-list");
    if (fileList) {
      return { element: fileList as HTMLElement, item: null, isRoot: true };
    }

    return { element: null, item: null, isRoot: false };
  }

  /**
   * Handles touch start event for initiating drag.
   * Records initial touch position and prepares for potential drag operation.
   * @param event - TouchEvent from touch start
   * @param item - The tree item being touched
   */
  function handleTouchStart(event: TouchEvent, item: TreeItem) {
    const touch = event.touches[0];
    touchStartPos = { x: touch.clientX, y: touch.clientY };
    touchDragActive = false;
    touchLongPressTriggered = false;

    // Store reference to the element for visual feedback during drag
    touchDragElement.value = event.currentTarget as HTMLElement;

    // Don't start drag immediately - wait for movement beyond threshold
    // Long press will be handled separately (for context menu)
  }

  /**
   * Handles touch move event for drag operation.
   * Creates a ghost element on drag start and updates its position to follow the finger.
   * Also updates drop target highlighting based on current position.
   * @param event - TouchEvent from touch move
   * @param item - The tree item being dragged
   */
  function handleTouchMove(event: TouchEvent, item: TreeItem) {
    // If long press was triggered, don't start drag
    if (touchLongPressTriggered) {
      return;
    }

    const touch = event.touches[0];
    const deltaX = Math.abs(touch.clientX - touchStartPos.x);
    const deltaY = Math.abs(touch.clientY - touchStartPos.y);
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

    // Check if we've moved beyond the drag threshold
    if (!touchDragActive && distance > TOUCH_DRAG_THRESHOLD_PX) {
      // Start drag operation
      touchDragActive = true;
      draggedItem.value = item;

      // Clear any long press timer
      if (touchLongPressTimer) {
        clearTimeout(touchLongPressTimer);
        touchLongPressTimer = null;
      }

      // Create and position ghost element for visual feedback
      if (touchDragElement.value) {
        // Make original element semi-transparent
        touchDragElement.value.style.opacity = DRAG_OPACITY;

        // Clone the element for the ghost
        const ghost = touchDragElement.value.cloneNode(true) as HTMLElement;
        ghost.style.position = "fixed";
        ghost.style.pointerEvents = "none"; // Allow touch events to pass through
        ghost.style.zIndex = GHOST_Z_INDEX;
        ghost.style.opacity = GHOST_OPACITY;
        ghost.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.3)";
        ghost.style.transition = "none";

        // Position at touch point (centered on finger)
        const rect = touchDragElement.value.getBoundingClientRect();
        ghost.style.width = `${rect.width}px`;
        ghost.style.left = `${touch.clientX - rect.width / 2}px`;
        ghost.style.top = `${touch.clientY - rect.height / 2}px`;

        document.body.appendChild(ghost);
        touchDragGhost.value = ghost;
      }

      // Prevent scrolling during drag
      event.preventDefault();
    }

    // If drag is active, update ghost position and drop target
    if (touchDragActive) {
      event.preventDefault();

      // Update ghost element position to follow finger
      if (touchDragGhost.value && touchDragElement.value) {
        const rect = touchDragElement.value.getBoundingClientRect();
        touchDragGhost.value.style.left = `${touch.clientX - rect.width / 2}px`;
        touchDragGhost.value.style.top = `${touch.clientY - rect.height / 2}px`;
      }

      const { item: targetItem, isRoot } = getItemAtPoint(
        touch.clientX,
        touch.clientY,
      );

      if (isRoot) {
        // Hovering over root
        const actualRootPath = rootPath.value || "/";
        dragOverItem.value = actualRootPath;
        dragOverRoot.value = false;
      } else if (targetItem) {
        // Hovering over an item
        if (targetItem.path === item.path) {
          // Hovering over self - highlight parent directory
          const lastSlashIndex = item.path.lastIndexOf("/");
          if (lastSlashIndex === -1) {
            // Item is in root
            const actualRootPath = rootPath.value || "/";
            dragOverItem.value = actualRootPath;
            dragOverRoot.value = false;
          } else {
            // Item is in subdirectory
            const parentPath = item.path.substring(0, lastSlashIndex);
            dragOverItem.value = parentPath;
            dragOverRoot.value = false;
          }
          return;
        }

        // Highlight based on target type
        if (targetItem.type === "directory") {
          // Hovering over directory - highlight directory
          dragOverItem.value = targetItem.path;
          dragOverRoot.value = false;
        } else {
          // Hovering over file - highlight parent directory
          const lastSlashIndex = targetItem.path.lastIndexOf("/");
          if (lastSlashIndex === -1) {
            // File is in root
            const actualRootPath = rootPath.value || "/";
            dragOverItem.value = actualRootPath;
            dragOverRoot.value = false;
          } else {
            // File is in subdirectory
            const parentPath = targetItem.path.substring(0, lastSlashIndex);
            dragOverItem.value = parentPath;
            dragOverRoot.value = false;
          }
        }
      }
    }
  }

  /**
   * Handles touch end event to complete or cancel drag.
   * Processes the drop operation and cleans up ghost element and visual state.
   * @param event - TouchEvent from touch end
   * @param item - The tree item that was being dragged
   */
  async function handleTouchEnd(event: TouchEvent, item: TreeItem) {
    // Clear any long press timer
    if (touchLongPressTimer) {
      clearTimeout(touchLongPressTimer);
      touchLongPressTimer = null;
    }

    // Remove ghost element immediately
    if (touchDragGhost.value) {
      touchDragGhost.value.remove();
      touchDragGhost.value = null;
    }

    // If long press was triggered, skip drop processing but still cleanup
    const shouldProcessDrop =
      !touchLongPressTriggered && touchDragActive && draggedItem.value;

    if (shouldProcessDrop) {
      const touch = event.changedTouches[0];
      const { item: targetItem, isRoot } = getItemAtPoint(
        touch.clientX,
        touch.clientY,
      );

      // Create a mock drop event with dataTransfer containing the path
      const mockEvent = {
        preventDefault: () => {},
        stopPropagation: () => {},
        dataTransfer: {
          getData: (type: string) => {
            if (type === "text/plain") {
              return draggedItem.value?.path || "";
            }
            return "";
          },
          setData: () => {},
          types: ["text/plain"],
        },
      } as unknown as DragEvent;

      // Process the drop
      if (isRoot) {
        await handleDrop(mockEvent, null);
      } else if (targetItem) {
        await handleDrop(mockEvent, targetItem);
      }
    }

    // Always cleanup state (whether drop was processed or not)
    touchDragActive = false;
    draggedItem.value = null;
    dragOverItem.value = "";
    dragOverRoot.value = false;
    touchLongPressTriggered = false;

    // Restore original element opacity
    if (touchDragElement.value) {
      touchDragElement.value.style.opacity = "";
      touchDragElement.value = null;
    }
  }

  /**
   * Called when long press is detected (for context menu).
   * Prevents drag operation from starting when user performs long press gesture.
   */
  function handleLongPressStart() {
    touchLongPressTriggered = true;
    touchDragActive = false;
  }
  //#endregion

  //#region Return Values
  return {
    // State
    draggedItem,
    dragOverItem,
    dragOverRoot,

    // Functions
    initDragAndDrop,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    // Touch functions
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleLongPressStart,
  };
  //#endregion
}
