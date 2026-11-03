<!-- File List Item component management -->
<template>
  <li
    :class="[
      'file-list-item',
      `size-${sizeMode}`,
      {
        focused: item.type === 'file' && item.path === focusedFileId,
      },
      item.type === 'directory' ? 'directory' : '',
      { 'root-item': (item as any).isRoot },
      { 'git-repo-folder': (item as any).isGitRepoFolder },
      { 'onedrive-folder': (item as any).isOneDriveFolder },
      item.type === 'directory' && !item.isExpanded ? 'collapsed' : '',
      item.type === 'file' ? getFileTypeKey(item.name) : '',
      { 'drag-over': dragOverItem === item.path },
      { 'moving-out': animatingItems.has(item.path) },
      { 'moving-in': isMovingIn },
      {
        'parent-animating':
          item.type === 'directory' && animatingParentDirs.has(item.path),
      },
    ]"
    :draggable="
      renamingFile !== item.path &&
      !(item as any).isRoot &&
      !(item as any).isGitRepoFolder &&
      !(item as any).isOneDriveFolder
    "
    :data-path="item.path"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
    @touchstart="handleTouchStart"
    @touchmove="handleTouchMove"
    @touchend="handleTouchEnd"
    @contextmenu.prevent="handleContextMenu"
    @click.prevent="handleItemClick"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
    :style="{
      marginLeft: item.depth * 12 + 'px',
      width: `calc(100% - ${item.depth * 12}px)`,
    }"
  >
    <!-- Expand/Collapse indicator for directories -->
    <span v-if="item.type === 'directory'" class="tree-indicator">
      <v-icon :size="ICON_SIZES.CHEVRON" class="expand-icon">
        {{ item.isExpanded ? "mdi-chevron-down" : "mdi-chevron-right" }}
      </v-icon>
    </span>
    <span v-else class="tree-spacer"></span>

    <!-- File/Directory icon -->
    <span class="file-list-icon">
      <template v-if="(item as any).isRoot">
        <v-icon :size="ICON_SIZES.MAIN">
          {{ "mdi-home" }}
        </v-icon>
      </template>
      <template v-else-if="(item as any).isGitRepoFolder">
        <v-icon :size="ICON_SIZES.MAIN">
          {{ item.isExpanded ? "mdi-git" : "mdi-git" }}
        </v-icon>
      </template>
      <template v-else-if="(item as any).isOneDriveFolder">
        <v-icon :size="ICON_SIZES.MAIN">
          {{ "mdi-microsoft-onedrive" }}
        </v-icon>
      </template>
      <template v-else>
        <v-icon :size="ICON_SIZES.MAIN">
          {{
            item.type === "directory"
              ? item.isExpanded
                ? "mdi-folder-open"
                : "mdi-folder"
              : getFileTypeConfig(item.name).icon
          }}
        </v-icon>
      </template>
    </span>

    <!-- File/Directory name or rename input -->
    <RenameInput
      v-if="renamingFile === item.path"
      :file-path="item.path"
      :item-type="item.type as 'file' | 'directory'"
      :file-names="fileNames"
      :directories="directories"
      @confirm="handleRenameConfirm"
      @cancel="$emit('renameCancel')"
    />
    <span
      class="file-list-name"
      v-else-if="item.isRoot && codeStore().isLocalFolder"
    >
      {{ codeStore().localFolderPath.split(/[/\\]/).pop() }}
    </span>
    <span
      v-else
      class="file-list-name"
      :class="{
        'run-file-name': item.type === 'file' && item.path === runFile,
      }"
    >
      {{ item.name }}
    </span>

    <!-- Python file run action (always visible) -->
    <div
      v-if="item.type === 'file' && item.name.endsWith('.py') && !renamingFile"
      class="file-actions"
      :class="{ 'run-file-action': item.path === runFile }"
    >
      <v-btn
        icon
        size="x-small"
        @click.stop="handleRunPythonFile"
        :title="$t('file-tree.run-this-file')"
        data-testid="runThisFileBtn"
        variant="text"
        :loading="isRunning"
        :disabled="isPythonExecuting && !isRunning"
      >
        <v-icon :size="ICON_SIZES.RUN_BUTTON">mdi-play</v-icon>
      </v-btn>
    </div>

    <!-- Directory actions (shown on hover) -->
    <div
      v-if="
        item.type === 'directory' &&
        ((item as any).isRoot ||
          (item as any).isGitRepoFolder ||
          (item as any).isOneDriveFolder ||
          hoveredItem === item.path ||
          actionsExpanded) &&
        !renamingFile
      "
      class="directory-actions"
      ref="directoryActionsRef"
    >
      <!-- Collapsed state: just the "+" button -->
      <transition name="fade">
        <v-btn
          v-if="!actionsExpanded"
          icon
          size="x-small"
          color="surface"
          @click.stop="toggleActions"
          :title="$t('file-tree.add-file-or-directory')"
          data-testid="addFileOrDirectoryBtn"
          class="plus-button"
        >
          <v-icon :size="ICON_SIZES.PLUS_BUTTON">mdi-plus</v-icon>
        </v-btn>
      </transition>

      <!-- Expanded state: directory and file buttons -->
      <transition name="slide-expand">
        <div v-if="actionsExpanded" class="expanded-actions">
          <v-btn
            icon
            size="x-small"
            color="secondary"
            @click.stop="handleCreateDirectory"
            :title="$t('file-tree.add-folder')"
            data-testid="addFolderBtn"
          >
            <v-icon :size="ICON_SIZES.ACTION_BUTTON">mdi-folder-plus</v-icon>
          </v-btn>
          <v-btn
            icon
            size="x-small"
            color="primary"
            @click.stop="handleCreateFile"
            :title="$t('file-tree.add-file')"
            data-testid="addFileBtn"
          >
            <v-icon :size="ICON_SIZES.ACTION_BUTTON">mdi-file-plus</v-icon>
          </v-btn>
          <v-btn
            icon
            size="x-small"
            color="white"
            @click.stop="handleUpload"
            :title="$t('file-tree.upload-files')"
            data-testid="uploadFilesBtn"
          >
            <v-icon :size="ICON_SIZES.ACTION_BUTTON">mdi-upload</v-icon>
          </v-btn>
        </div>
      </transition>
    </div>
  </li>
</template>

<script setup lang="ts">
/**
 * FileListItem Component
 *
 * Renders an individual file or directory item in the file system tree.
 * Handles all interactions including:
 * - File/directory selection and navigation
 * - Drag and drop for moving files/directories (internal and external)
 * - Context menu for file operations
 * - Inline renaming with validation
 * - Directory actions (create file/directory, upload)
 * - Python file execution with run button
 * - Touch support with long-press context menu
 * - Visual feedback for animations, hover states, and focus
 *
 * This component supports three size modes (small/medium/large) and adapts
 * its layout and interactions accordingly. It manages complex state including
 * drag operations, animations, and action button expansion.
 *
 * NOTE: This file is large and handles many responsibilities.
 * Future refactoring could split into: FileActions.vue, DirectoryActions.vue,
 * and useFileItemInteractions.ts composable.
 */

// ============================================================================
// Imports & Types
// ============================================================================

import { codeStore } from "@/ui/Editor/codeStore";
import {
  getFileTypeConfig,
  getFileTypeKey,
} from "@/ui/FileSystem/utils/fileTypes";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import type { FileListSizeMode } from "../composables/useFileListSize";
import { useFileOperations } from "../composables/useFileOperations";
import type { TreeItem } from "../composables/useFileSystemTree";
import { useFileTypeStyles } from "../composables/useFileTypeStyles";
import RenameInput from "./RenameInput.vue";

// ============================================================================
// Props & Emits
// ============================================================================

// NOTE: This component has 16 props - consider refactoring or grouping related props
interface Props {
  item: TreeItem;
  level: number;
  renamingFile: string | null;
  hoveredItem: string | null;
  dragOverItem: string | null;
  isBeingDragged?: boolean;
  animatingItems: Set<string>;
  pendingMoves: Map<string, { newPath: string; targetDir: string }>;
  animatingParentDirs: Set<string>;
  focusedFileId: string | null;
  runFile: string | null;
  currentlyExecutingFile: string;
  fileNames: string[];
  directories: string[];
  sizeMode: FileListSizeMode;
  execState: string;
  expandedActionsPath: string | null;
}

// NOTE: This component emits 18 events - indicates many responsibility
// Consider extracting to separate components or composables
interface Emits {
  contextMenu: [
    event: MouseEvent,
    itemPath: string,
    itemType: "file" | "directory",
  ];
  fileClick: [itemPath: string];
  directoryClick: [itemPath: string];
  toggleDirectory: [itemPath: string];
  dragStart: [event: DragEvent, item: TreeItem];
  dragEnd: [event: DragEvent];
  dragOverInternal: [event: DragEvent, item: TreeItem];
  dragLeaveInternal: [event: DragEvent, item: TreeItem];
  dropInternal: [event: DragEvent, item: TreeItem];
  dragOverExternal: [event: DragEvent, targetPath: string | null];
  dragLeaveExternal: [event: DragEvent, targetPath: string | null];
  dropExternal: [event: DragEvent, targetPath: string | null];
  touchStart: [event: TouchEvent, item: TreeItem];
  touchMove: [event: TouchEvent, item: TreeItem];
  touchEnd: [event: TouchEvent, item: TreeItem];
  longPressStart: [];
  renameConfirm: [oldFilePath: string, newFileName: string];
  renameCancel: [];
  createFile: [item: TreeItem];
  createDirectory: [item: TreeItem];
  uploadFiles: [item: TreeItem];
  toggleActions: [itemPath: string];
  mouseEnter: [itemPath: string];
  mouseLeave: [];
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

// ============================================================================
// Composables
// ============================================================================

const { runPythonFile } = useFileOperations();

// ============================================================================
// Constants
// ============================================================================

/**
 * Icon sizes used throughout the component.
 * These sizes are consistent across all size modes.
 */
const ICON_SIZES = {
  CHEVRON: 12, // Expand/collapse indicator
  MAIN: 18, // File/directory icons
  RUN_BUTTON: 24, // Python file run button
  PLUS_BUTTON: 16, // Directory add button (collapsed)
  ACTION_BUTTON: 14, // Directory action buttons (expanded)
} as const;

/**
 * Long press delay for touch context menu (in milliseconds).
 */
const LONG_PRESS_DELAY_MS = 500;

// ============================================================================
// State & Refs
// ============================================================================

// Inject dynamic styles from file type configuration
useFileTypeStyles();

// State for directory actions expansion
const directoryActionsRef = ref<HTMLElement | null>(null);

// Long press detection for context menu
let longPressTimer: NodeJS.Timeout | null = null;

// ============================================================================
// Computed Properties
// ============================================================================

/**
 * Whether directory actions are currently expanded for this item.
 */
const actionsExpanded = computed(
  () => props.expandedActionsPath === props.item.path,
);

// Check if button should show loading animation
const isRunning = computed(() => {
  return (
    props.item.path === props.currentlyExecutingFile &&
    ["running", "init"].includes(props.execState)
  );
});

/**
 * Whether any Python code is currently executing (disables run buttons).
 */
const isPythonExecuting = computed(() => {
  return ["running", "init"].includes(props.execState);
});

/**
 * Whether this item is moving in (appearing in new location after move operation).
 */
const isMovingIn = computed(() => {
  // Convert Map to array to ensure proper reactivity tracking
  const moves = Array.from(props.pendingMoves.values());
  return moves.some((moveData) => moveData.newPath === props.item.path);
});

// ============================================================================
// Event Handlers - User Interaction
// ============================================================================

/**
 * Handles right-click context menu.
 */
const handleContextMenu = (event: MouseEvent) => {
  emit("contextMenu", event, props.item.path, props.item.type);
};

/**
 * Handles item click - opens file or toggles directory expansion.
 */
const handleItemClick = () => {
  if (props.item.type === "directory") {
    emit("directoryClick", props.item.path);
  } else {
    emit("fileClick", props.item.path);
  }
};

/**
 * Handles mouse enter for hover effects.
 */
const handleMouseEnter = () => {
  emit("mouseEnter", props.item.path);
};

/**
 * Handles mouse leave to clear hover state.
 */
const handleMouseLeave = () => {
  emit("mouseLeave");
};

/**
 * Handles clicks outside expanded actions to collapse them.
 */
const handleClickOutside = (event: MouseEvent) => {
  if (
    actionsExpanded.value &&
    directoryActionsRef.value &&
    !directoryActionsRef.value.contains(event.target as Node)
  ) {
    emit("toggleActions", "");
  }
};

// ============================================================================
// Event Handlers - Drag & Drop
// ============================================================================

/**
 * Helper: Calculates the target path for external file operations (drag/drop).
 * Returns the directory path where external files should be placed.
 * For directories: returns the directory path itself (empty string for root).
 * For files: returns the parent directory path.
 */
const getTargetPath = (): string | null => {
  if (props.item.type === "directory") {
    return props.item.path === "/" ? "" : props.item.path;
  } else {
    // File - use parent directory
    const lastSlashIndex = props.item.path.lastIndexOf("/");
    return lastSlashIndex === -1
      ? ""
      : props.item.path.substring(0, lastSlashIndex);
  }
};

/**
 * Handles drag start event for moving files/directories.
 */
const handleDragStart = (event: DragEvent) => {
  emit("dragStart", event, props.item);
};

/**
 * Handles drag end event to clean up drag state.
 */
const handleDragEnd = (event: DragEvent) => {
  emit("dragEnd", event);
};

/**
 * Handles drag over event - distinguishes between internal moves and external file uploads.
 */
const handleDragOver = (event: DragEvent) => {
  const hasExternalFiles = event.dataTransfer?.types.includes("Files");

  if (hasExternalFiles) {
    emit("dragOverExternal", event, getTargetPath());
  } else {
    emit("dragOverInternal", event, props.item);
  }
};

/**
 * Handles drag leave event to clear drag-over visual state.
 */
const handleDragLeave = (event: DragEvent) => {
  const hasExternalFiles = event.dataTransfer?.types.includes("Files");

  if (hasExternalFiles) {
    emit("dragLeaveExternal", event, getTargetPath());
  } else {
    emit("dragLeaveInternal", event, props.item);
  }
};

/**
 * Handles drop event - routes to appropriate handler based on whether
 * it's an internal move or external file upload.
 */
const handleDrop = (event: DragEvent) => {
  const hasExternalFiles =
    event.dataTransfer?.files && event.dataTransfer.files.length > 0;

  if (hasExternalFiles) {
    emit("dropExternal", event, getTargetPath());
  } else {
    emit("dropInternal", event, props.item);
  }
};

/**
 * Handles touch start - initiates long press timer for context menu.
 */
const handleTouchStart = (event: TouchEvent) => {
  // Don't handle touch if this item is being renamed or is not draggable
  if (
    props.renamingFile === props.item.path ||
    (props.item as any).isRoot ||
    (props.item as any).isGitRepoFolder ||
    (props.item as any).isOneDriveFolder
  ) {
    return;
  }

  // Start long press timer for context menu
  longPressTimer = setTimeout(() => {
    // Trigger long press
    emit("longPressStart");

    // Show context menu
    const touch = event.touches[0];
    const mockMouseEvent = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: touch.clientX,
      clientY: touch.clientY,
    });
    handleContextMenu(mockMouseEvent);
  }, LONG_PRESS_DELAY_MS);

  emit("touchStart", event, props.item);
};

/**
 * Handles touch move - cancels long press and delegates to drag handler.
 */
const handleTouchMove = (event: TouchEvent) => {
  // Clear long press timer when moving
  if (longPressTimer) {
    clearTimeout(longPressTimer);
    longPressTimer = null;
  }

  emit("touchMove", event, props.item);
};

/**
 * Handles touch end - cancels long press and completes touch interaction.
 */
const handleTouchEnd = (event: TouchEvent) => {
  // Clear long press timer
  if (longPressTimer) {
    clearTimeout(longPressTimer);
    longPressTimer = null;
  }

  emit("touchEnd", event, props.item);
};

// ============================================================================
// Event Handlers - Actions
// ============================================================================

/**
 * Handles rename confirmation from inline input.
 */
const handleRenameConfirm = (oldFilePath: string, newFileName: string) => {
  emit("renameConfirm", oldFilePath, newFileName);
};

/**
 * Handles create file action in directory.
 */
const handleCreateFile = () => {
  emit("createFile", props.item);
};

/**
 * Handles create directory action in directory.
 */
const handleCreateDirectory = () => {
  emit("createDirectory", props.item);
};

/**
 * Handles file upload action in directory.
 */
const handleUpload = () => {
  emit("uploadFiles", props.item);
};

/**
 * Toggles directory actions expansion/collapse.
 */
const toggleActions = () => {
  emit("toggleActions", props.item.path);
};

/**
 * Handles running a Python file directly from the file list item.
 */
const handleRunPythonFile = async () => {
  await runPythonFile(props.item.path);
};

// ============================================================================
// Lifecycle
// ============================================================================

onMounted(() => {
  // NOTE: Global click listener added but could be more targeted with event delegation
  document.addEventListener("click", handleClickOutside);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", handleClickOutside);

  // Clean up long press timer if component unmounts during press
  if (longPressTimer) {
    clearTimeout(longPressTimer);
    longPressTimer = null;
  }
});
</script>

<style scoped>
/* ============================================
   CSS CUSTOM PROPERTIES
   ============================================ */
/*
 * IMPORTANT: If you change heights, you must also update:
 *  - TreeLines.vue: itemHeight in sizeConfig computed property
 */

.file-list-item {
  /* Large mode */
  --file-item-height-large: 2.8em;
  --file-item-padding-large: 0.4em 0.7em;
  --file-item-font-size-large: 0.95em;
  --file-item-icon-size-large: 24px;
  --file-item-spacing-large: 9px;
  --file-item-margin-large: 3px;

  /* Medium mode */
  --file-item-height-medium: 2.3em;
  --file-item-padding-medium: 0.3em 0.6em;
  --file-item-font-size-medium: 0.9em;
  --file-item-icon-size-medium: 20px;
  --file-item-spacing-medium: 7px;
  --file-item-margin-medium: 2px;

  /* Small mode */
  --file-item-height-small: 1.7em;
  --file-item-padding-small: 0.2em 0.45em;
  --file-item-font-size-small: 0.82em;
  --file-item-icon-size-small: 17px;
  --file-item-spacing-small: 5px;
  --file-item-margin-small: 1px;

  /* Button dimensions */
  --file-item-button-medium: 26px;
  --file-item-button-medium-width: 28px;
  --file-item-button-small: 20px;
  --file-item-button-small-width: 22px;
}

/* ============================================
   SIZE MODE STYLES
   ============================================ */

/* LARGE MODE - Default size with full borders and spacing */
.file-list-item.size-large {
  min-height: var(--file-item-height-large);
  height: var(--file-item-height-large);
  padding: var(--file-item-padding-large);
  font-size: var(--file-item-font-size-large);
  border: 1px solid transparent;
  border-radius: 8px;
  margin-bottom: var(--file-item-margin-large);
}

.file-list-item.size-large .file-list-icon {
  width: var(--file-item-icon-size-large);
  height: var(--file-item-icon-size-large);
}

.file-list-item.size-large .tree-indicator {
  margin-right: 4px;
}

.file-list-item.size-large .file-list-name {
  margin-left: var(--file-item-spacing-large);
}

/* MEDIUM MODE - Compact size, borders only on directories */
.file-list-item.size-medium {
  min-height: var(--file-item-height-medium);
  height: var(--file-item-height-medium);
  padding: var(--file-item-padding-medium);
  font-size: var(--file-item-font-size-medium);
  border: 1px solid transparent;
  border-radius: 7px;
  margin-bottom: var(--file-item-margin-medium);
}

.file-list-item.size-medium:not(.directory) {
  border: 1px solid transparent !important;
}

.file-list-item.size-medium:not(.directory):has(.run-file-name) {
  border: 1px solid #1565c0 !important;
}

.file-list-item.size-medium .file-list-icon {
  width: var(--file-item-icon-size-medium);
  height: var(--file-item-icon-size-medium);
}

.file-list-item.size-medium .tree-indicator {
  margin-right: 3px;
}

.file-list-item.size-medium .file-list-name {
  margin-left: var(--file-item-spacing-medium);
}

.file-list-item.size-medium .directory-actions :deep(.v-btn) {
  height: var(--file-item-button-medium) !important;
  width: var(--file-item-button-medium-width) !important;
  min-width: var(--file-item-button-medium-width) !important;
}

.file-list-item.size-medium .file-actions :deep(.v-btn) {
  height: var(--file-item-button-medium) !important;
  width: var(--file-item-button-medium-width) !important;
  min-width: var(--file-item-button-medium-width) !important;
}

.file-list-item.size-medium .file-actions.run-file-action :deep(.v-icon) {
  transform: translateY(-1px);
}

/* SMALL MODE - Very compact, no borders */
.file-list-item.size-small {
  min-height: var(--file-item-height-small);
  height: var(--file-item-height-small);
  padding: var(--file-item-padding-small);
  font-size: var(--file-item-font-size-small);
  border: 1px solid transparent !important;
  border-radius: 5px;
  margin-bottom: var(--file-item-margin-small);
}

.file-list-item.size-small .file-list-icon {
  width: var(--file-item-icon-size-small);
  height: var(--file-item-icon-size-small);
}

.file-list-item.size-small .tree-indicator {
  margin-right: 2px;
}

.file-list-item.size-small .file-list-name {
  margin-left: var(--file-item-spacing-small);
}

.file-list-item.size-small .directory-actions :deep(.v-btn) {
  height: var(--file-item-button-small) !important;
  width: var(--file-item-button-small-width) !important;
  min-width: var(--file-item-button-small-width) !important;
}

.file-list-item.size-small .file-actions :deep(.v-btn) {
  height: var(--file-item-button-small) !important;
  width: var(--file-item-button-small-width) !important;
  min-width: var(--file-item-button-small-width) !important;
}

.file-list-item.size-small .file-actions.run-file-action :deep(.v-icon) {
  transform: translateY(-4px);
}
.file-list-item.size-small .file-actions :deep(.v-icon) {
  transform: translateY(-2px);
}

/* ============================================
   BASE FILE LIST ITEM STYLES
   ============================================ */

.file-list-item {
  background: #ffffff;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  color: #3c4043;
  display: flex;
  align-items: center;
  font-weight: 500;
  user-select: none;
  position: relative;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  /* Touch support */
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  touch-action: pan-y; /* Allow vertical scrolling but prevent horizontal */
}

.file-list-item:hover {
  background: #f8f9fa;
  border-color: #dadce0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

/* Dark mode - Base file list item */
.dark-mode .file-list-item {
  background: #333333;
  color: #bdbdbd;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

.dark-mode .file-list-item:hover {
  background: #3d3d3d;
  border-color: #6a6a6a;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
}

/* ============================================
   ANIMATION STATES
   ============================================ */

.file-list-item.moving-out {
  opacity: 0;
  transform: translateX(20px) scale(0.95);
  background: transparent !important;
  border-color: #ff9800 !important;
  box-shadow: 0 4px 16px rgba(255, 152, 0, 0.2) !important;
  transition:
    opacity 0.3s ease-out,
    transform 0.3s ease-out;
}

.file-list-item.moving-in {
  animation: moveIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
  box-shadow: 0 4px 16px rgba(76, 175, 80, 0.2) !important;
}

.file-list-item.directory.parent-animating {
  transition: none !important;
  border: 1px solid #575757 !important;
  font-weight: 800;
}

@keyframes moveIn {
  0% {
    opacity: 0;
    transform: translateX(-30px) scale(0.8);
  }
  60% {
    opacity: 0.9;
    transform: translateX(8px) scale(1.08);
  }
  100% {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
}

/* ============================================
   TREE STRUCTURE ELEMENTS
   ============================================ */

.tree-indicator {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tree-spacer {
  width: 4px;
  flex-shrink: 0;
}

.expand-icon {
  color: #5f6368;
  transition: all 2s ease;
}

/* ============================================
   DIRECTORY STYLES
   ============================================ */

.file-list-item.directory {
  background: #f0f0f0;
  border: 1px solid #9e9e9e;
  font-weight: 600;
  color: #5a5a5a;
}

.file-list-item.directory:hover {
  background: #e8e8e8;
  border-color: #757575;
  box-shadow: 0 4px 12px rgba(158, 158, 158, 0.15);
}

.file-list-item.directory.collapsed {
  background: #e0e0e0;
  border: 1px solid #bdbdbd;
  font-weight: 500;
  color: #6a6a6a;
  opacity: 0.9;
  transform: scaleY(0.9);
}

.file-list-item.directory.collapsed:hover {
  background: #f0f0f0;
  border: 1px solid #9e9e9e;
  font-weight: 600;
  color: #5a5a5a;
}

.file-list-item.root-item {
  background: #c2c2c2 !important;
  border-color: #8f8f8f !important;
  color: #3b3b3b !important;
  font-weight: 700;
}

/* Dark mode - Directories */
.dark-mode .file-list-item.directory {
  background: #3a3a3a;
  border: 1px solid #5a5a5a;
  color: #bdbdbd;
}

.dark-mode .file-list-item.directory:hover {
  background: #454545;
  border-color: #757575;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.dark-mode .file-list-item.directory.collapsed {
  background: #2e2e2e;
  border: 1px solid #4a4a4a;
  color: #9e9e9e;
}

.dark-mode .file-list-item.directory.collapsed:hover {
  background: #3a3a3a;
  border: 1px solid #5a5a5a;
  color: #bdbdbd;
}

.dark-mode .file-list-item.root-item {
  background: #4a4a4a !important;
  border-color: #6a6a6a !important;
  color: #e0e0e0 !important;
}

/* ============================================
   DIRECTORY ACTIONS
   ============================================ */

.directory-actions {
  display: flex;
  gap: 4px;
  margin-left: auto;
  align-items: center;
  height: 100%;
  opacity: 0.8;
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
  position: relative;
}

.directory-actions:hover {
  opacity: 1;
}

.plus-button {
  transition: all 0.2s ease;
}

.expanded-actions {
  display: flex;
  gap: 4px;
  align-items: center;
  position: absolute;
  right: 0;
}

/* Transitions */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.slide-expand-enter-active {
  animation: slideExpand 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.slide-expand-leave-active {
  animation: slideCollapse 0.2s ease-out;
}

@keyframes slideExpand {
  0% {
    opacity: 0;
    transform: translateX(20px) scale(0.5);
  }
  100% {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
}

@keyframes slideCollapse {
  0% {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
  100% {
    opacity: 0;
    transform: translateX(20px) scale(0.5);
  }
}

/* ============================================
   FILE ACTIONS (RUN PYTHON FILE)
   ============================================ */

.file-actions {
  display: flex;
  margin-right: -4px;
  align-items: center;
  justify-content: center;
  height: 100%;
  opacity: 1;
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.file-actions :deep(.v-btn) {
  color: #4caf50;
}

.file-actions.run-file-action :deep(.v-btn) {
  border: 2px solid #4caf50;
  color: #4caf50;
}

.dark-mode .file-actions :deep(.v-btn) {
  color: #81c784;
}

.dark-mode .file-actions.run-file-action :deep(.v-btn) {
  border: 2px solid #81c784;
  color: #81c784;
}

/* ============================================
   FOCUS STATE
   ============================================ */

/* Base focus styles for undefined file types */
/* File type specific styles are in useFileTypeStyles.ts */
.file-list-item.focused {
  background: #424242 !important;
  color: #fff !important;
  border-color: #212121 !important;
  box-shadow: 0 3px 12px rgba(66, 66, 66, 0.3) !important;
}

.file-list-item.focused:hover {
  background: #212121 !important;
}

/* Dark mode - Focus state */
.dark-mode .file-list-item.focused {
  background: #757575 !important;
  color: #fff !important;
  border-color: #9e9e9e !important;
  box-shadow: 0 3px 12px rgba(117, 117, 117, 0.4) !important;
}

.dark-mode .file-list-item.focused:hover {
  background: #9e9e9e !important;
}

/* ============================================
   DRAG AND DROP STATES
   ============================================ */

.file-list-item[draggable="true"] {
  cursor: pointer;
}

.file-list-item[draggable="true"]:active {
  cursor: grabbing;
}

.file-list-item.drag-over {
  border: 1px dashed #2196f3 !important;
  transform: scale(1);
}

.file-list-item.directory.drag-over {
  border: 2px solid rgba(76, 175, 80, 1) !important;
  box-shadow: inset 0 0 20px rgba(76, 175, 80, 0.1) !important;
}

/* ============================================
   CONTENT ELEMENTS
   ============================================ */

.file-list-name {
  color: inherit;
  text-decoration: none;
  flex: 1;
  font-weight: inherit;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

.file-list-icon {
  margin-right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.04);
  flex-shrink: 0;
  transition: all 0.2s ease;
}

.file-list-item:hover .file-list-icon {
  background: rgba(0, 0, 0, 0.08);
  transform: scale(1.1);
}

.file-list-item.directory .file-list-icon {
  background: rgba(158, 158, 158, 0.15);
}

.file-list-item.directory.collapsed .file-list-icon {
  background: rgba(189, 189, 189, 0.2);
  transform: scale(0.9);
}

.file-list-item.directory.collapsed:hover .file-list-icon {
  background: rgba(158, 158, 158, 0.25);
  transform: scale(1);
}

/* Dark mode - Directory icons */
.dark-mode .file-list-item.directory .file-list-icon {
  background: rgba(117, 117, 117, 0.25);
}

.dark-mode .file-list-item.directory.collapsed .file-list-icon {
  background: rgba(97, 97, 97, 0.3);
}

.dark-mode .file-list-item.directory.collapsed:hover .file-list-icon {
  background: rgba(117, 117, 117, 0.35);
}

/* ============================================
   GIT REPOSITORY FOLDER STYLES
   ============================================ */

.file-list-item.git-repo-folder {
  background: #fbe9e7 !important;
  border-color: #c4452f !important;
  font-weight: 600;
}

.file-list-item.git-repo-folder:hover {
  background: #ffccbc !important;
  border-color: #a03827 !important;
}

.file-list-item.git-repo-folder .file-list-icon {
  background: rgba(196, 69, 47, 0.2);
  color: #c4452f;
}

.file-list-item.git-repo-folder:hover .file-list-icon {
  background: rgba(196, 69, 47, 0.3);
}

.file-list-item.git-repo-folder.collapsed {
  background: #ffebee !important;
  border-color: #d4645a !important;
}

.file-list-item.git-repo-folder.collapsed:hover {
  background: #ffccbc !important;
  border-color: #c4452f !important;
}

/* ============================================
   ONEDRIVE FOLDER STYLES
   ============================================ */

.file-list-item.onedrive-folder {
  background: #bbdefb !important;
  border-color: rgb(var(--v-theme-keyword)) !important;
  color: rgb(var(--v-theme-keyword)) !important;
}

.file-list-item.onedrive-folder:hover {
  background: #90caf9 !important;
  border-color: rgb(var(--v-theme-keyword)) !important;
}

.file-list-item.onedrive-folder .file-list-icon {
  filter: brightness(0.9) saturate(1.3);
  color: rgb(var(--v-theme-keyword));
}

.file-list-item.onedrive-folder:hover .file-list-icon {
  filter: brightness(0.8) saturate(1.5);
}

.file-list-item.onedrive-folder.collapsed {
  opacity: 0.85;
}

.file-list-item.onedrive-folder.collapsed:hover {
  opacity: 1;
}

/* Dark mode - Git repo folder */
.dark-mode .file-list-item.git-repo-folder {
  background: #4a2e2a !important;
  border-color: rgb(var(--v-theme-number)) !important;
}

.dark-mode .file-list-item.git-repo-folder:hover {
  background: #5a3530 !important;
  border-color: #e57373 !important;
}

.dark-mode .file-list-item.git-repo-folder .file-list-icon {
  background: rgba(229, 115, 115, 0.2);
  color: rgb(var(--v-theme-number)) !important;
}

.dark-mode .file-list-item.git-repo-folder:hover .file-list-icon {
  background: rgba(229, 115, 115, 0.3);
}

.dark-mode .file-list-item.git-repo-folder.collapsed {
  background: #3a2420 !important;
  border-color: #c4645a !important;
}

.dark-mode .file-list-item.git-repo-folder.collapsed:hover {
  background: #5a3530 !important;
  border-color: #d4645a !important;
}

/* Dark mode - OneDrive folder */
.dark-mode .file-list-item.onedrive-folder {
  background: #2a3f5f !important;
  border-color: rgb(var(--v-theme-keyword));
  color: rgb(var(--v-theme-keyword));
}

.dark-mode .file-list-item.onedrive-folder:hover {
  background: #314870 !important;
  border-color: #90caf9 !important;
}

.dark-mode .file-list-item.onedrive-folder .file-list-icon {
  color: #90caf9;
}

/* ============================================
   RUN FILE STYLING
   ============================================ */

.file-list-name.run-file-name {
  font-weight: 700;
}

.file-list-item.focused.run-file-name {
  border-color: #1565c0 !important;
}

/* Dark-blue border */
.file-list-item:has(.run-file-name) {
  border: 2px solid transparent;
  border-color: #1565c0 !important;
}
</style>
