<template>
  <v-card
    ref="fileSystemRef"
    class="file-system-sidebar d-flex flex-column h-100"
    :class="{ focused: isFileSystemFocused, disabled: isOperationInProgress }"
    min-height="250"
    min-width="200"
    tabindex="0"
    @focus="isFileSystemFocused = true"
    @blur="isFileSystemFocused = false"
    @mousedown="focusFileSystem"
  >
    <!-- Hierarchical File and Directory Tree -->
    <div class="file-list-container">
      <!-- Loading Overlay -->
      <div v-if="isOperationInProgress" class="loading-overlay">
        <div class="loading-content">
          <v-progress-circular
            indeterminate
            color="primary"
            size="48"
            width="4"
          />
          <p class="loading-text mt-3">{{ $t("file-tree.processing") }}</p>
        </div>
      </div>

      <ul
        class="file-list"
        :class="{
          'drag-over-root': dragOverRoot,
          'drag-over-files': dragOverFiles,
        }"
        @dragover.prevent="handleRootDragOver"
        @dragleave="handleRootDragLeave"
        @drop.prevent="handleRootDrop"
      >
        <!-- Tree lines overlay -->
        <TreeLines
          :current-open-file="codeStore().currentOpenFile"
          :hovered-item="hoveredItem"
          :file-system-items="fileSystemItems"
          :size-mode="sizeMode"
          :show-full-tree="isCtrlPressed"
        />
        <FileListItem
          v-for="(item, idx) in fileSystemItems"
          :key="`${item.path}-${item.type}-${idx}`"
          :item="item"
          :level="item.depth || 0"
          :renaming-file="renamingFile"
          :hovered-item="hoveredItem"
          :drag-over-item="dragOverItem"
          :animating-items="animatingItems"
          :pending-moves="pendingMoves"
          :animating-parent-dirs="animatingParentDirs"
          :focused-file-id="codeStore().currentOpenFile"
          :run-file="codeStore().pinnedRunFile"
          :currently-executing-file="codeStore().currentlyExecutingFile"
          :exec-state="execState"
          :is-being-dragged="
            draggedItem ? draggedItem.path === item.path : false
          "
          :file-names="fileNames"
          :directories="directories"
          :size-mode="sizeMode"
          :expanded-actions-path="expandedActionsPath"
          @context-menu="
            (event, path, type) =>
              showContextMenu(
                event,
                path,
                item.isGitRepoFolder,
                item.isOneDriveFolder,
                type === 'directory',
              )
          "
          @file-click="openFile"
          @directory-click="toggleDirectoryExpansion"
          @toggle-directory="toggleDirectoryExpansion"
          @drag-start="handleDragStart"
          @drag-end="handleDragEnd"
          @drag-over-internal="handleDragOver"
          @drag-leave-internal="handleDragLeave"
          @drop-internal="handleDrop"
          @touch-start="handleTouchStart"
          @touch-move="handleTouchMove"
          @touch-end="handleTouchEnd"
          @long-press-start="handleLongPressStart"
          @drag-over-external="handleFileDragOver"
          @drag-leave-external="handleFileDragLeave"
          @drop-external="uploadFilesDrop"
          @rename-confirm="confirmRename"
          @rename-cancel="cancelRename"
          @create-file="(item) => addFileToDirectory(item.path)"
          @create-directory="(item) => addDirectoryToDirectory(item.path)"
          @upload-files="
            (item) => uploadFilesFilePicker(item.path === '/' ? '' : item.path)
          "
          @toggle-actions="
            (path) =>
              (expandedActionsPath = expandedActionsPath === path ? null : path)
          "
          @mouse-enter="hoveredItem = $event"
          @mouse-leave="hoveredItem = ''"
        />
      </ul>
    </div>

    <!-- Provider Menu (New Design) -->
    <div class="provider-menu-container mt-2">
      <ProviderMenu
        ref="providerMenuRef"
        @imported="updateFileTree"
        @exported="updateFileTree"
        @upload-files="handleUploadFiles"
        @download-files="downloadAllFilesZip"
        @operation-start="onOperationStart"
        @operation-end="onOperationEnd"
        @open-folder="openFolder"
        @close-folder="() => deleteAllFiles(false)"
      />
    </div>

    <!-- Context Menu Component -->
    <ContextMenu
      ref="contextMenuRef"
      @duplicate="duplicateFileOrDirectory"
      @rename="startRename"
      @delete="handleContextDelete"
      @operation-start="onOperationStart"
      @operation-end="onOperationEnd"
    />
  </v-card>
</template>

<script setup lang="ts">
/**
 * FileSystemSidebar.vue
 *
 * @description
 * Central orchestrator component for the file system sidebar interface.
 * Coordinates multiple composables and child components to provide a complete
 * file management experience including:
 * - File tree visualization with expand/collapse
 * - Drag & drop for internal file reorganization and external file uploads
 * - Context menu operations (rename, delete, duplicate)
 * - File operations (create, open, move, delete)
 * - Provider integrations (Git, OneDrive, local file system)
 * - Animations for file operations
 * - Keyboard shortcuts for zoom and tree navigation
 *
 * This component serves as the integration point between:
 * - Child components: FileListItem, TreeLines, ContextMenu, ProviderMenu
 * - Composables: useFileOperations, useDragAndDrop, useFileUpAndDownload, etc.
 * - Stores: codeStore, appStateStore
 *
 * @architecture
 * - Delegates specific concerns to composables (separation of concerns)
 * - Maintains minimal local state (primarily component refs and UI flags)
 * - Forwards events between child components and composables
 * - Handles lifecycle coordination of all dependent systems
 */

//#region Imports & Types
import { appStateStore } from "@/appStateStore";
import { storeToRefs } from "pinia";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { codeStore } from "../Editor/codeStore";
import ContextMenu from "./components/ContextMenu.vue";
import FileListItem from "./components/FileListItem.vue";
import ProviderMenu from "./components/ProviderMenu.vue";
import TreeLines from "./components/TreeLines.vue";
import { useDragAndDrop } from "./composables/useDragAndDrop";
import { useFileListSize } from "./composables/useFileListSize";
import { useFileOperations } from "./composables/useFileOperations";
import { useFileSystemAnimations } from "./composables/useFileSystemAnimations";
import { useFileSystemState } from "./composables/useFileSystemState";
import { useFileSystemTree } from "./composables/useFileSystemTree";
import { useFileUpAndDownload } from "./composables/useFileUpAndDownload";
import { useLocalFolder } from "./composables/useOpenLocalFolder";
//#endregion

//#region Component Setup & Stores
// Get execState from appStateStore
const { execState } = storeToRefs(appStateStore());

// Watch execState to clear currentlyExecutingFile when execution finishes
watch(execState, (newState, oldState) => {
  if (oldState === "running" && newState === "idle") {
    codeStore().currentlyExecutingFile = "";
  }
});
//#endregion

//#region Composables Initialization
// Initialize all composables that handle specific file system concerns

// File list display size management (zoom in/out)
const { sizeMode, increaseSizeMode, decreaseSizeMode } = useFileListSize();

// Animation system for file operations (move, delete, create)
const {
  animatingItems,
  pendingMoves,
  animatingParentDirs,
  startMoveOutAnimation,
  waitForMoveOutAnimation,
  startMoveInAnimation,
  waitForMoveInAnimation,
  cleanupAnimationState,
  cleanupAnimationStateOnError,
} = useFileSystemAnimations();

// Drag and drop for reorganizing files (internal moves)
const {
  draggedItem,
  dragOverItem,
  dragOverRoot,
  initDragAndDrop,
  handleDragStart,
  handleDragEnd,
  handleDragOver,
  handleDragLeave,
  handleDrop,
  handleTouchStart,
  handleTouchMove,
  handleTouchEnd,
  handleLongPressStart,
} = useDragAndDrop();

// File upload and download operations (external files)
const {
  dragOverFiles,
  initFileUpAndDownload,
  handleFileDragOver,
  handleFileDragLeave,
  uploadFilesDrop,
  uploadFilesFilePicker,
  downloadAllFilesZip,
} = useFileUpAndDownload();

// Core file system state (file list, directories, root path)
const {
  fileNames,
  directories,
  hoveredItem,
  rootPath,
  initFileSystemState,
  updateFileTree,
  emitOpenFile,
  initializeFileSystem,
  cleanupFileSystem,
} = useFileSystemState();

const { openFolder } = useLocalFolder({ emitOpenFile });

// File system tree structure (expand/collapse, hierarchy)
const {
  fileSystemItems,
  toggleDirectoryExpansion,
  expandDirectoryAndParents,
  rebuildTree,
} = useFileSystemTree();

// File operations (create, delete, rename, duplicate, move, open)
const {
  renamingFile,
  initFileOperations,
  openFile,
  duplicateFileOrDirectory,
  startRename,
  confirmRename,
  cancelRename,
  addFileToDirectory,
  addDirectoryToDirectory,
  deleteFileOrDirectory,
  deleteAllFiles,
  moveFileOrDirectory,
} = useFileOperations();
//#endregion

//#region State Management
// Component refs for child components
const fileSystemRef = ref<any>();
const contextMenuRef = ref<InstanceType<typeof ContextMenu>>();
const providerMenuRef = ref<InstanceType<typeof ProviderMenu>>();

// UI state
const isFileSystemFocused = ref(false);
const isCtrlPressed = ref(false);
const isOperationInProgress = ref(false);
const expandedActionsPath = ref<string | null>(null);

// Context menu state - tracks the type of item for conditional operations
const contextMenuIsGitRepo = ref(false);
const contextMenuIsOneDriveFolder = ref(false);
//#endregion

//#region Utility Functions
/**
 * Focus the file system sidebar for keyboard interaction
 */
const focusFileSystem = () => {
  // Access the actual DOM element from the Vuetify component
  fileSystemRef.value?.$el?.focus();
};
//#endregion

//#region Event Handlers - Context Menu
/**
 * Show context menu at the clicked position
 *
 * @param event - Mouse event for positioning
 * @param filePath - Path of the file/directory
 * @param isGitRepoFolder - Whether this is a Git repository folder
 * @param isOneDriveFolder - Whether this is a OneDrive synced folder
 * @param isDirectory - Whether this is a directory
 */
function showContextMenu(
  event: MouseEvent,
  filePath: string,
  isGitRepoFolder: boolean = false,
  isOneDriveFolder: boolean = false,
  isDirectory: boolean = false,
) {
  contextMenuIsGitRepo.value = isGitRepoFolder;
  contextMenuIsOneDriveFolder.value = isOneDriveFolder;
  contextMenuRef.value?.showContextMenu(
    event,
    filePath,
    isGitRepoFolder,
    isOneDriveFolder,
    isDirectory,
  );
}

/**
 * Handle delete operation from context menu with special cases for:
 * - Root path: Delete all files
 * - Git repository: Delete repository and open main.py
 * - OneDrive folder: Delete folder and clear storage
 * - Regular file/directory: Standard delete
 */
async function handleContextDelete(filePath: string) {
  if (filePath === "/") {
    // call the delete-all-files action
    deleteAllFiles();
  } else if (contextMenuIsGitRepo.value) {
    // call the delete repository action
    const { deleteRepository } = await import(
      "@/file_system/git/gitOperations"
    );
    await deleteRepository(filePath);
  } else if (contextMenuIsOneDriveFolder.value) {
    // Delete OneDrive folder and remove from sessionStorage
    deleteFileOrDirectory(filePath);

    // Delete the status matrix snapshot
    const folderName = filePath.endsWith("/")
      ? filePath.slice(0, -1)
      : filePath;

    const { deleteOneDriveSnapshotFS } = await import(
      "@/file_system/onedrive/oneDriveStatusMatrix"
    );
    deleteOneDriveSnapshotFS(folderName);

    // Remove folder metadata using centralized storage manager
    const { oneDriveStorage } = await import(
      "@/file_system/sessionStorageManager"
    );
    const folder = oneDriveStorage.getFolder();
    if (folder && folder.name === folderName) {
      const { clearOneDriveStorage } = await import(
        "@/file_system/sessionStorageManager"
      );
      clearOneDriveStorage();
    }
  } else {
    // call the normal delete
    deleteFileOrDirectory(filePath);
  }
}
//#endregion

//#region Event Handlers - Drag & Drop
/**
 * Handle drag over the root area - routes to appropriate composable
 * based on whether it's an external file drag or internal reorganization
 */
function handleRootDragOver(event: DragEvent) {
  // Check if this is an external file drag
  const hasExternalFiles = event.dataTransfer?.types.includes("Files");

  if (hasExternalFiles) {
    handleFileDragOver(event, null);
  } else {
    // Internal drag - pass null for root
    handleDragOver(event, null);
  }
}

/**
 * Handle drag leave the root area
 */
function handleRootDragLeave(event: DragEvent) {
  // Check if this was an external file drag
  const hasExternalFiles = event.dataTransfer?.types.includes("Files");

  if (hasExternalFiles) {
    handleFileDragLeave(event, null);
  } else {
    handleDragLeave(event, null);
  }
}

/**
 * Handle drop on the root area - routes to upload or move operation
 */
async function handleRootDrop(event: DragEvent) {
  // Ignore if operation is in progress
  if (isOperationInProgress.value) return;

  // Check if this is an external file drop
  const hasExternalFiles =
    event.dataTransfer?.files && event.dataTransfer.files.length > 0;

  if (hasExternalFiles) {
    await uploadFilesDrop(event, null);
  } else {
    await handleDrop(event, null);
  }
}
//#endregion

//#region Event Handlers - Operations
/**
 * Mark operation as in progress (shows loading overlay)
 */
function onOperationStart() {
  isOperationInProgress.value = true;
}

/**
 * Mark operation as complete (hides loading overlay)
 */
function onOperationEnd() {
  isOperationInProgress.value = false;
}

/**
 * Handle upload files from ProviderMenu - performs workspace replacement
 * by clearing existing files and uploading new ones
 */
async function handleUploadFiles() {
  await uploadFilesFilePicker("", true); // true = workspace replacement
  // Notify ProviderMenu that import is complete so it can update its state
  if (providerMenuRef.value) {
    // Call the provider menu's imported handler to clear session storage properly
    (providerMenuRef.value as any).handleFilesystemImported();
  }
}
//#endregion

//#region Composables Configuration
/**
 * Initialize file operations composable with all dependencies
 */
initFileOperations({
  fileNames,
  directories,
  rootPath,
  expandDirectoryAndParents,
  updateFileTree,
  emitOpenFile,
  // Animation functions
  startMoveOutAnimation,
  waitForMoveOutAnimation,
  startMoveInAnimation,
  waitForMoveInAnimation,
  cleanupAnimationState,
  cleanupAnimationStateOnError,
});
//#endregion

//#region Keyboard Handlers
/**
 * Handle keydown events for:
 * - Ctrl key tracking (for showing full tree)
 * - Zoom in (+/=)
 * - Zoom out (-/_)
 */
const handleKeyDown = (event: KeyboardEvent) => {
  // Track Ctrl key state when file system is focused
  if (isFileSystemFocused.value && event.key === "Control") {
    isCtrlPressed.value = true;
  }

  // Only handle if file system is focused and target is not an input field
  if (
    !isFileSystemFocused.value ||
    event.target instanceof HTMLInputElement ||
    event.target instanceof HTMLTextAreaElement
  ) {
    return;
  }

  if (event.key === "+" || event.key === "=") {
    event.preventDefault();
    increaseSizeMode();
  } else if (event.key === "-" || event.key === "_") {
    event.preventDefault();
    decreaseSizeMode();
  }
};

/**
 * Handle keyup events - releases Ctrl key state
 */
const handleKeyUp = (event: KeyboardEvent) => {
  // Release Ctrl key state
  if (event.key === "Control") {
    isCtrlPressed.value = false;
  }
};
//#endregion

//#region Lifecycle Hooks
/**
 * Initialize all file system components and event listeners
 */
onMounted(async () => {
  // Initialize file system state composable
  initFileSystemState({ rebuildTree });

  const store = codeStore();
  if (store.isLocalFolder && store.localFolderPath) {
    try {
      await openFolder(store.localFolderPath);
    } catch (error) {
      console.warn("Failed to restore local folder connection:", error);
    }
  }

  // Create a proxy object for context menu visibility handling
  const contextMenuProxy = {
    visible: false,
  };
  Object.defineProperty(contextMenuProxy, "visible", {
    get() {
      return false;
    },
    set(value: boolean) {
      if (!value && contextMenuRef.value) {
        contextMenuRef.value.hideContextMenu();
      }
    },
  });

  await initializeFileSystem(contextMenuProxy);

  // Initialize drag and drop composable
  initDragAndDrop({
    rootPath,
    moveFileOrDirectory,
    expandDirectory: toggleDirectoryExpansion,
  });

  // Initialize file upload and download composable
  initFileUpAndDownload({
    updateFileTree,
    expandDirectoryAndParents,
  });

  // Add keyboard event listeners for size mode switching and Ctrl key detection
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
});

/**
 * Clean up event listeners and file system resources
 */
onBeforeUnmount(() => {
  // Remove keyboard event listeners
  window.removeEventListener("keydown", handleKeyDown);
  window.removeEventListener("keyup", handleKeyUp);

  // Clean up file system state listeners
  cleanupFileSystem();
});
//#endregion
</script>

<style scoped>
.file-system-sidebar {
  padding: 0.75em 0.5em;
  width: 100%;
  background: rgb(var(--v-theme-background));
  height: 100%;
  outline: none;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.file-system-sidebar.focused {
  box-shadow:
    inset 0 4px 0 0 #2196f3,
    inset 0 -4px 0 0 #2196f3;
}

.file-system-sidebar.disabled {
  pointer-events: none;
  cursor: not-allowed;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(var(--v-theme-surface), 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  border-radius: inherit;
}

.loading-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.loading-text {
  color: rgb(var(--v-theme-on-primary));
  font-size: 14px;
  font-weight: 500;
  margin: 0;
}

.provider-menu-container {
  width: 100%;
  flex-shrink: 0;
}

.import-export-bar {
  width: 100%;
  flex-shrink: 0;
}

.file-list-container {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  min-height: 0;
  position: relative;
  /* Touch optimization */
  -webkit-overflow-scrolling: touch;
}

.file-list {
  list-style: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  border: 2px solid transparent;
  border-radius: 8px;
  min-height: 100%;
  position: relative;
  /* Touch support */
  touch-action: pan-y;
}

.file-list :deep(.file-list-item) {
  position: relative;
  z-index: 1;
}

/* Drag over files styling - for external file drops */
.file-list.drag-over-files {
  background: rgba(76, 175, 80, 0.05);
  border: 2px dashed #4caf50;
  border-radius: 8px;
  position: relative;
}

.file-list.drag-over-files::before {
  content: "Drop files to upload";
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(76, 175, 80, 0.9);
  color: white;
  padding: 12px 20px;
  border-radius: 8px;
  font-weight: 500;
  font-size: 14px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 1000;
  pointer-events: none;
}

/* File list item styles moved to FileListItem.vue component */
</style>
