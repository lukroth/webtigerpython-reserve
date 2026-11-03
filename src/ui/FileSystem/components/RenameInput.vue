<!-- Inline rename input component -->
<template>
  <span class="file-rename-wrapper" @click.stop @mousedown="handleMouseDown">
    <input
      ref="renameInputRef"
      v-model="inputValue"
      class="file-rename-input"
      @keydown.enter="handleConfirm"
      @keydown.esc="handleCancel"
      @blur="handleBlur"
      @click.stop
      :maxlength="maxLength"
      :style="{
        width: Math.max(80, inputValue.length * 9) + 'px',
      }"
    />
    <span class="file-rename-ext">{{ extension }}</span>
  </span>
</template>

<script setup lang="ts">
/**
 * RenameInput Component
 *
 * Inline text input for renaming files and directories
 *
 * Features:
 * - Auto-focus and text selection on mount
 * - Dynamic input width based on content length
 * - Duplicate name detection
 * - Click-outside cancellation behavior
 *
 * Validation:
 * - Prevents empty names
 * - Validates filename characters and patterns
 * - Checks for duplicates in the target directory
 * - Respects max length limits (255 chars total)
 *
 * User Interactions:
 * - Enter: Confirm rename (if valid)
 * - Escape: Cancel rename
 * - Click outside: Cancel rename
 * - Click inside: Maintain focus
 *
 * File Extension Handling:
 * - Files: Extension displayed separately (read-only), only base name editable
 * - Directories: Full name editable, no extension display
 *
 * @component
 */
//#region Imports, Props & Emits
import { alertStore } from "@/ui/Alerts/alertStore";
import { nextTick, ref, watch } from "vue";
import {
  getBaseName,
  getFileExtension,
  getItemNameFromPath,
  validateFileName,
} from "../utils/fileSystemUtils";

interface Props {
  filePath: string;
  itemType: "file" | "directory";
  fileNames: string[];
  directories: string[];
}
const props = defineProps<Props>();

interface Emits {
  confirm: [oldFilePath: string, newFileName: string];
  cancel: [];
}
const emit = defineEmits<Emits>();

//#endregion
//#region State & Methods

// Component state
const renameInputRef = ref<HTMLInputElement | null>(null);
const inputValue = ref<string>("");
const extension = ref<string>("");
const maxLength = ref<number>(255);
const isInteractingInside = ref<boolean>(false);

/**
 * Initialize the rename input with the current file name
 */
function initializeRename() {
  if (!props.filePath) return;

  // Extract just the filename from the full path
  const fileName = getItemNameFromPath(props.filePath);

  // Split into base and extension for files
  if (props.itemType === "directory") {
    inputValue.value = fileName;
    extension.value = "";
    maxLength.value = 255;
  } else {
    const base = getBaseName(fileName);
    const ext = getFileExtension(fileName);
    inputValue.value = base;
    extension.value = ext;
    maxLength.value = 255 - ext.length;
  }

  // Auto-focus the input field after DOM updates
  nextTick(() => {
    if (renameInputRef.value) {
      renameInputRef.value.focus();
      renameInputRef.value.select();
    }
  });
}

/**
 * Handle confirm rename action
 */
function handleConfirm() {
  const base = inputValue.value.trim();
  const ext = extension.value;

  if (!base) {
    // Prevent empty base name - keep input open for retry
    alertStore().showAlert(
      "error",
      props.itemType === "directory"
        ? "UI-error.folder-name-empty"
        : "UI-error.file-name-empty",
    );
    nextTick(() => {
      if (renameInputRef.value) {
        renameInputRef.value.select();
      }
    });
    return;
  }

  const newFileName = base + ext;

  // Validate the new filename
  const validation = validateFileName(
    newFileName,
    props.itemType === "directory" ? "folder" : "file",
  );
  if (!validation.isValid) {
    alertStore().showAlert("error", validation.error!);
    // Keep the rename input open - select the text for easy retry
    nextTick(() => {
      if (renameInputRef.value) {
        renameInputRef.value.select();
      }
    });
    return;
  }

  // Extract old filename for comparison
  const oldFileName = getItemNameFromPath(props.filePath);

  // If the filename hasn't changed, cancel rename
  if (newFileName === oldFileName) {
    emit("cancel");
    return;
  }

  // Check for duplicate names in the same directory
  const lastSlashIndex = props.filePath.lastIndexOf("/");
  const directoryPath =
    lastSlashIndex !== -1 ? props.filePath.substring(0, lastSlashIndex) : "";

  const duplicateCheck =
    props.itemType === "directory"
      ? props.directories.some((dir) => {
          // Directories end with "/", so remove it for comparison
          const dirWithoutSlash = dir.replace(/\/$/, "");
          const dirName = dirWithoutSlash.includes("/")
            ? dirWithoutSlash.split("/").pop()
            : dirWithoutSlash;
          const dirParentPath = dirWithoutSlash.includes("/")
            ? dirWithoutSlash.substring(0, dirWithoutSlash.lastIndexOf("/"))
            : "";
          return dirName === newFileName && dirParentPath === directoryPath;
        })
      : props.fileNames.some((file) => {
          const fileName = file.includes("/") ? file.split("/").pop() : file;
          const fileDir = file.includes("/")
            ? file.substring(0, file.lastIndexOf("/"))
            : "";
          return fileName === newFileName && fileDir === directoryPath;
        });

  if (duplicateCheck) {
    alertStore().showAlert(
      "error",
      `A ${props.itemType} with that name already exists in this directory. Try again.`,
    );
    // Keep the rename input open - select the text for easy retry
    nextTick(() => {
      if (renameInputRef.value) {
        renameInputRef.value.select();
      }
    });
    return;
  }

  // Emit confirm event with the old path and new filename
  emit("confirm", props.filePath, newFileName);
}

/**mousedown within the rename component
 */
function handleMouseDown() {
  isInteractingInside.value = true;
  // Reset the flag after a short delay to allow blur event to process
  setTimeout(() => {
    isInteractingInside.value = false;
  }, 100);
}

/**
 * Handle blur event - only cancel if not clicking inside
 */
function handleBlur() {
  // Don't cancel if user is clicking within the rename component
  if (!isInteractingInside.value) {
    handleCancel();
  }
}

/**
 * Handle cancel rename action
 */
function handleCancel() {
  emit("cancel");
}

//#endregion
//#region Watchers & Expose

// Watch for filePath changes to reinitialize rename input (also mounts the first time)
watch(
  () => props.filePath,
  () => {
    if (props.filePath) {
      initializeRename();
    }
  },
  { immediate: true },
);

// Expose methods for parent component
defineExpose({
  focus: () => {
    nextTick(() => {
      if (renameInputRef.value) {
        renameInputRef.value.focus();
        renameInputRef.value.select();
      }
    });
  },
});

//#endregion
</script>

<style scoped>
.file-rename-wrapper {
  display: flex;
  align-items: center;
  flex: 1;
  margin-left: 5px;
}

.file-rename-input {
  font-size: 0.95em;
  font-weight: 500;
  border: 2px solid #4285f4;
  border-radius: 6px;
  padding: 4px 8px;
  outline: none;
  background: #ffffff;
  color: #3c4043;
  box-shadow: 0 2px 8px rgba(66, 133, 244, 0.2);
  transition: all 0.2s ease;
}

.file-rename-input:focus {
  border-color: #1a73e8;
  box-shadow: 0 3px 12px rgba(26, 115, 232, 0.3);
}

.file-rename-ext {
  font-size: 0.95em;
  font-weight: 500;
  margin-left: 4px;
  user-select: none;
}
</style>
