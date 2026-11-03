<!-- Context menu component for right-click actions -->
<template>
  <!-- Context Menu Activator (invisible positioning element) -->
  <div
    ref="menuActivator"
    :style="{
      position: 'fixed',
      left: contextMenu.x + MENU_OFFSET_X + 'px',
      top: contextMenu.y - MENU_OFFSET_Y + 'px',
      width: '1px',
      height: '1px',
      zIndex: 9999,
      pointerEvents: 'none',
    }"
    v-show="contextMenu.visible"
  ></div>

  <!-- Context Menu Content -->
  <v-menu
    v-model="contextMenu.visible"
    :activator="menuActivator"
    absolute
    offset-y
  >
    <v-list>
      <!-- If the context menu is opened for the root path ('/'), only show Delete -->
      <template v-if="contextMenu.file === '/'">
        <v-list-item class="delete-item" @click="handleDelete">
          <v-icon left>mdi-delete</v-icon>
          {{ $t("file-tree.delete-all-files") }}
        </v-list-item>
      </template>
      <!-- If the context menu is opened for a git repo folder, only show Delete Repository -->
      <template v-else-if="contextMenu.isGitRepoFolder">
        <v-list-item class="delete-item" @click="handleDelete">
          <v-icon left>mdi-source-branch-remove</v-icon>
          {{ $t("file-tree.remove-repository") }}
        </v-list-item>
      </template>
      <!-- If the context menu is opened for an OneDrive folder, show Export and Delete -->
      <template v-else-if="contextMenu.isOneDriveFolder">
        <v-list-item class="delete-item" @click="handleDelete">
          <v-icon left>mdi-delete</v-icon> {{ $t("file-tree.delete-folder") }}
        </v-list-item>
      </template>
      <template v-else>
        <v-list-item
          v-if="
            !contextMenu.isDirectory &&
            contextMenu.file.endsWith('.py') &&
            contextMenu.file !== runFile &&
            !runFileIsLocked
          "
          class="run-file-item"
          @click="handleSetRunFile"
        >
          <v-icon left>mdi-play-circle</v-icon>
          {{ $t("file-tree.set-run-file") }}
        </v-list-item>
        <v-list-item
          v-if="
            !contextMenu.isDirectory &&
            contextMenu.file === runFile &&
            !runFileIsLocked
          "
          class="unset-run-file-item"
          @click="handleUnsetRunFile"
          data-testid="unsetRunFile"
        >
          <v-icon left>mdi-play-circle-outline</v-icon>
          {{ $t("file-tree.unset-run-file") }}
        </v-list-item>
        <v-list-item class="rename-item" @click="handleRename">
          <v-icon left>mdi-rename-box</v-icon> {{ $t("file-tree.rename") }}
        </v-list-item>
        <v-list-item class="copy-item" @click="handleDuplicate">
          <v-icon left>mdi-content-copy</v-icon> {{ $t("file-tree.duplicate") }}
        </v-list-item>
        <v-list-item class="delete-item" @click="handleDelete">
          <v-icon left>mdi-delete</v-icon> {{ $t("file-tree.delete") }}
        </v-list-item>
      </template>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
/**
 * ContextMenu Component
 *
 * Provides a right-click context menu for file system operations with context-aware
 * actions based on file/folder type.
 *
 * Features:
 * - Dynamic menu positioning based on click location
 * - Context-aware menu items (different options for files, folders, repos)
 * - Dark mode support
 *
 * Menu Actions:
 * - Set as Run File: Mark a Python file as the main executable
 * - Rename: Rename files and folders
 * - Duplicate: Create a copy of the selected item
 * - Delete: Remove files, folders, or repositories
 *
 * Special Behaviors:
 * - Root path ('/') shows only "Delete all Files"
 * - Git repository folders show "Delete Repository"
 * - OneDrive folders show "Delete Folder"
 * - Regular files/folders show full menu options
 * - Python files (.py) show "Set as Run File" option
 *
 * @component
 */
import {
  clearRunFile,
  setRunFile,
} from "@/ui/FileSystem/composables/useFileSystemState";
import { deviceStore } from "@/devices/deviceStore";
import { isFlatFilesystemDevice } from "@/devices/flatFilesystem";
import { storeToRefs } from "pinia";
import { computed, nextTick, reactive, ref } from "vue";
import { codeStore } from "@/ui/Editor/codeStore";

// ============================================================================
// CONSTANTS
// ============================================================================

/** Horizontal offset for menu positioning (in pixels) */
const MENU_OFFSET_X = 20;

/** Vertical offset for menu positioning (in pixels) */
const MENU_OFFSET_Y = 25;

// ============================================================================
// PROPS & EMITS
// ============================================================================

/**
 * Events emitted by the ContextMenu component
 */
interface Emits {
  duplicate: [filePath: string];
  rename: [filePath: string];
  delete: [filePath: string];
  operationStart: [];
  operationEnd: [];
}

const emit = defineEmits<Emits>();

// The micro:bit/Calliope always boot main.py, so offering to pick a different
// run file there would be offering something the device can't honour.
const runFileIsLocked = computed(() =>
  isFlatFilesystemDevice(deviceStore().currentDeviceName),
);

const { runFile } = storeToRefs(codeStore());

/**
 * Unpins the run file, so the run button goes back to running whatever file is
 * open - the default state.
 */
async function handleUnsetRunFile() {
  hideContextMenu();
  await clearRunFile();
}

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

/** Reference to the invisible DOM element used for menu positioning */
const menuActivator = ref<HTMLElement>(null!);

/**
 * Context menu state object containing position, visibility, and file information
 */
const contextMenu = reactive({
  visible: false,
  x: 0,
  y: 0,
  file: "",
  isGitRepoFolder: false,
  isOneDriveFolder: false,
  isDirectory: false,
});

// ============================================================================
// MENU DISPLAY FUNCTIONS
// ============================================================================

/**
 * Shows the context menu at the clicked position for the specified file
 *
 * Prevents reopening if already open for the same file. Uses nextTick to ensure
 * proper DOM updates and positioning before displaying the menu.
 *
 * @param event - Mouse click event containing coordinates
 * @param filePath - Path of the file/folder to show context menu for
 * @param isGitRepoFolder - Whether this is a git repository folder (default: false)
 * @param isOneDriveFolder - Whether this is an OneDrive folder (default: false)
 * @param isDirectory - Whether this is a directory (default: false)
 */
function showContextMenu(
  event: MouseEvent,
  filePath: string,
  isGitRepoFolder: boolean = false,
  isOneDriveFolder: boolean = false,
  isDirectory: boolean = false,
) {
  // Prevent reopening if already open for the same file and position
  if (contextMenu.visible && contextMenu.file === filePath) {
    return;
  }
  contextMenu.x = event.clientX;
  contextMenu.y = event.clientY;
  contextMenu.file = filePath;
  contextMenu.isGitRepoFolder = isGitRepoFolder;
  contextMenu.isOneDriveFolder = isOneDriveFolder;
  contextMenu.isDirectory = isDirectory;

  // Use nextTick to ensure DOM updates before showing menu
  nextTick(() => {
    contextMenu.visible = false;
    // Small timeout to force reflow and proper positioning
    setTimeout(() => {
      contextMenu.visible = true;
    }, 0);
  });
}

/**
 * Hides the context menu and resets its visibility state
 *
 * Called when an action is selected or when clicking outside the menu.
 */
function hideContextMenu() {
  contextMenu.visible = false;
}

// ============================================================================
// ACTION HANDLERS - FILE OPERATIONS
// ============================================================================

/**
 * Handles the duplicate action
 *
 * Emits a 'duplicate' event with the file path and closes the menu.
 * The parent component is responsible for the actual duplication logic.
 */
function handleDuplicate() {
  emit("duplicate", contextMenu.file);
  hideContextMenu();
}

/**
 * Handles the rename action
 *
 * Emits a 'rename' event with the file path and closes the menu.
 * The parent component is responsible for showing the rename dialog.
 */
function handleRename() {
  emit("rename", contextMenu.file);
  hideContextMenu();
}

/**
 * Handles the delete action
 *
 * Emits a 'delete' event with the file path and closes the menu.
 * The parent component is responsible for confirmation and actual deletion.
 */
function handleDelete() {
  emit("delete", contextMenu.file);
  hideContextMenu();
}

/**
 * Handles the "Set as Run File" action for Python files
 *
 * Sets the selected Python file as the main executable file for running.
 *
 * @async
 */
async function handleSetRunFile() {
  const filePath = contextMenu.file;
  hideContextMenu();

  await setRunFile(filePath);
}

// ============================================================================
// EXPOSE
// ============================================================================

/**
 * Expose methods and state for parent component access
 *
 * Allows parent components to programmatically show/hide the menu
 * and access the current menu state.
 */
defineExpose({
  showContextMenu,
  hideContextMenu,
  contextMenu,
});
</script>

<style scoped>
.rename-item .v-icon {
  position: relative;
  top: -3px;
  margin-right: 4px;
}

.copy-item .v-icon {
  position: relative;
  top: -3px;
  margin-right: 4px;
}

/* ============================================
   LIGHT MODE - Action colors
   ============================================ */

/* Run file action - green */
.run-file-item {
  color: #2e7d32;
}

.run-file-item .v-icon {
  color: inherit;
  position: relative;
  top: -3px;
  margin-right: 4px;
}

/* Rename action - blue */
.rename-item {
  color: #4a6fa5;
}

/* Duplicate action - gray */
.copy-item {
  color: #616161;
}

/* Delete action - red */
.delete-item {
  color: #b33a3a;
}

.delete-item .v-icon {
  color: inherit;
  position: relative;
  top: -3px;
  margin-right: 4px;
}

/* ============================================
   DARK MODE - Action colors
   ============================================ */

/* Run file action - lighter green for better contrast */
.dark-mode .run-file-item {
  color: #66bb6a;
}

/* Rename action - lighter blue for better contrast */
.dark-mode .rename-item {
  color: #7ea8d6;
}

/* Duplicate action - lighter gray for better contrast */
.dark-mode .copy-item {
  color: #b0b0b0;
}

/* Delete action - lighter red for better contrast */
.dark-mode .delete-item {
  color: #e57373;
}
</style>
