<template>
  <div class="file-name-bar" :class="fileTypeKey" @click="copyPathToClipboard">
    <v-icon size="small" class="mr-2">
      {{ fileTypeConfig.icon }}
    </v-icon>

    <!-- Breadcrumb navigation for nested files -->
    <div class="breadcrumb-container" ref="breadcrumbContainer">
      <template v-for="(part, index) in displayedPathParts" :key="index">
        <!-- Directory parts -->
        <template v-if="index < displayedPathParts.length - 1">
          <!-- Show ellipsis for truncated directories -->
          <template v-if="part === '...'">
            <span class="breadcrumb-ellipsis">...</span>
            <v-icon size="14" class="breadcrumb-separator"
              >mdi-chevron-right</v-icon
            >
          </template>
          <!-- Regular directory -->
          <template v-else>
            <span
              class="breadcrumb-directory"
              :class="{
                'has-truncation': part.length > DIRECTORY_NAME_TRUNCATE_LENGTH,
              }"
            >
              <v-icon size="14" class="mr-1">mdi-folder</v-icon>
              <span class="directory-name">
                <span class="truncated-name">{{
                  truncateDirectoryName(part)
                }}</span>
                <span
                  v-if="part.length > DIRECTORY_NAME_TRUNCATE_LENGTH"
                  class="full-name"
                  >{{ part }}</span
                >
              </span>
            </span>
            <v-icon size="14" class="breadcrumb-separator"
              >mdi-chevron-right</v-icon
            >
          </template>
        </template>
        <!-- File part (last element) -->
        <span v-else class="breadcrumb-file">{{ part }}</span>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * FileNameBar Component
 *
 * Displays the currently open file with a breadcrumb style for the path
 * that adapts to file path depth and visual space constraints.
 *
 * Features:
 * - Breadcrumb style for showing the full file path hierarchy
 * - Smart path truncation for deeply nested files
 * - Hover-to-expand for truncated directory names
 * - File type indicators with color-coded icons
 * - Click-to-copy file path functionality with spam prevention
 * - Dark mode support for optimal visibility
 * - Responsive layout that adapts to container width
 *
 * Breadcrumb Behavior:
 * - Shows full path for shallow hierarchies (≤5 levels)
 * - Truncates deep paths to show: first 3 folders ... last folder ... filename
 * - Individual folder names truncate at 8 characters with hover expansion
 * - Visual separators (chevrons) between path segments
 * - Distinct styling for directories vs. the active file
 *
 */

// ============================================================================
// IMPORTS & TYPES
// ============================================================================

import { alertStore } from "@/ui/Alerts/alertStore";
import {
  getFileTypeConfig,
  getFileTypeKey,
} from "@/ui/FileSystem/utils/fileTypes";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useFileTypeStyles } from "./composables/useFileTypeStyles";

// ============================================================================
// CONSTANTS
// ============================================================================

/** Minimum time between copy operations in milliseconds (prevents spam) */
const COPY_THROTTLE_MS = 1000;

/** Character length at which directory names are truncated */
const DIRECTORY_NAME_TRUNCATE_LENGTH = 8;

/** Character count shown before ellipsis in truncated directory names */
const DIRECTORY_NAME_TRUNCATE_PREFIX = 6;

/** Maximum number of path parts to display before using ellipsis */
const MAX_PATH_PARTS_BEFORE_TRUNCATION = 5;

// ============================================================================
// PROPS & STATE
// ============================================================================

/**
 * Component props
 * @property fileName - Full path of the file to display
 */
const props = defineProps<{ fileName: string }>();

const fileName = ref(props.fileName);
const lastCopyTime = ref<number>(0);

// Inject dynamic styles from file type configuration
useFileTypeStyles();

// ============================================================================
// COMPUTED PROPERTIES
// ============================================================================

/**
 * Splits the file path into individual directory/file segments
 *
 * @returns Array of path parts, empty strings filtered out
 */
const pathParts = computed(() => {
  if (!fileName.value) return [];
  return fileName.value.split("/").filter((part) => part.length > 0);
});

/**
 * Determines which path parts to display with intelligent truncation
 *
 * For paths with more than MAX_PATH_PARTS_BEFORE_TRUNCATION segments,
 * shows first 3 parts, ellipsis, then last 2 parts.
 *
 * @returns Array of path parts including potential ellipsis marker
 * @example ["folder1", "folder2", "folder3", "...", "parent", "file.py"]
 */
const displayedPathParts = computed(() => {
  const parts = pathParts.value;
  if (parts.length <= MAX_PATH_PARTS_BEFORE_TRUNCATION) return parts;

  // For longer paths, show first 3 directories, ellipsis, last directory, and filename
  if (parts.length > MAX_PATH_PARTS_BEFORE_TRUNCATION) {
    return [
      parts[0],
      parts[1],
      parts[2],
      "...",
      parts[parts.length - 2],
      parts[parts.length - 1],
    ];
  }

  return parts;
});

/**
 * Gets the file type configuration (icon, colors) for the current file
 *
 * @returns Configuration object with icon and styling information
 */
const fileTypeConfig = computed(() => getFileTypeConfig(fileName.value));

/**
 * Gets the CSS class key for the current file type
 *
 * @returns String key used for applying file-type-specific styles
 */
const fileTypeKey = computed(() => getFileTypeKey(fileName.value));

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Truncates directory names that exceed the character limit
 *
 * Keeps the first DIRECTORY_NAME_TRUNCATE_PREFIX characters and adds ellipsis.
 * Full name is shown on hover via CSS.
 *
 * @param dirName - Directory name to potentially truncate
 * @returns Original name if short enough, otherwise truncated with ".."
 * @example "verylongdirectoryname" → "verylo.."
 */
const truncateDirectoryName = (dirName: string): string => {
  if (dirName.length <= DIRECTORY_NAME_TRUNCATE_LENGTH) return dirName;
  return dirName.substring(0, DIRECTORY_NAME_TRUNCATE_PREFIX) + "..";
};

// ============================================================================
// EVENT HANDLERS
// ============================================================================

/**
 * Copies the current file path to the clipboard with throttling
 *
 * Prevents spam by enforcing a minimum delay between copy operations.
 * Shows success/error alerts to the user.
 *
 * @async
 * @returns Promise that resolves when copy is complete or throttled
 */
const copyPathToClipboard = async () => {
  const now = Date.now();
  if (now - lastCopyTime.value < COPY_THROTTLE_MS) {
    return; // Ignore clicks within throttle window
  }

  try {
    await navigator.clipboard.writeText(fileName.value);
    alertStore().showAlert("success", "Path copied to clipboard");
    lastCopyTime.value = now;
  } catch (error) {
    alertStore().showAlert("error", "Failed to copy path to clipboard");
  }
};

/**
 * Handles file open events from the FileSystemSidebar
 *
 * Updates the displayed file name when a new file is opened.
 *
 * @param event - CustomEvent containing the new file name
 */
const handleFileOpenEvent = (event: Event) => {
  const detail = (event as CustomEvent).detail;
  if (detail && typeof detail.fileName === "string") {
    fileName.value = detail.fileName;
  }
};

// ============================================================================
// LIFECYCLE HOOKS
// ============================================================================

onMounted(() => {
  if (typeof window !== "undefined") {
    // Listen for file open events from FileSystemSidebar
    window.addEventListener("open-file-from-fs", handleFileOpenEvent);
  }
});

onBeforeUnmount(() => {
  if (typeof window !== "undefined") {
    window.removeEventListener("open-file-from-fs", handleFileOpenEvent);
  }
});
</script>

<style scoped>
.file-name-bar {
  border-bottom: 1px solid #e0e0e0;
  padding: 0.5em 1em;
  font-size: 0.875rem;
  display: flex;
  align-items: center;
  min-height: 40px;
  flex-shrink: 0;
  background: #424242;
  color: #fff;
  transition: background-color 0.2s ease;
}

/* File type specific styles - Generated dynamically from fileTypes.ts configuration */

.breadcrumb-container {
  display: flex;
  align-items: center;
  flex: 1;
  overflow: hidden;
  cursor: default;
}

.breadcrumb-directory {
  display: flex;
  align-items: center;
  color: rgba(255, 255, 255, 0.7);
  font-size: 0.8rem;
  white-space: nowrap;
  transition: all 0.3s ease;
  padding: 2px 4px;
  border-radius: 4px;
  cursor: pointer;
  max-width: 120px;
  overflow: hidden;
  position: relative;
  z-index: 1;
}

.breadcrumb-directory:hover {
  max-width: none;
  z-index: 10;
}

.directory-name {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-width: 0;
}

.truncated-name {
  display: inline-block;
}

.full-name {
  position: absolute;
  top: 0;
  left: 0;
  opacity: 0;
  white-space: nowrap;
  pointer-events: none;
  visibility: hidden;
  display: flex;
  align-items: center;
  height: 100%;
}

.breadcrumb-directory.has-truncation:hover .directory-name {
  width: max-content;
  transition: width 0.3s ease;
}

.breadcrumb-directory.has-truncation:hover .truncated-name {
  opacity: 0;
  width: 0;
  overflow: hidden;
}

.breadcrumb-directory.has-truncation:hover .full-name {
  opacity: 1;
  pointer-events: auto;
  visibility: visible;
  position: static;
  display: inline-flex;
  align-items: center;
}

.breadcrumb-directory.has-truncation:hover .full-name {
  opacity: 1;
  pointer-events: auto;
  visibility: visible;
  position: static;
  display: inline-flex;
  align-items: center;
}

.breadcrumb-ellipsis {
  color: rgba(255, 255, 255, 0.5);
  font-size: 0.8rem;
  padding: 2px 4px;
  cursor: pointer;
  font-weight: 600;
}

.breadcrumb-separator {
  margin: 0 6px;
  color: rgba(255, 255, 255, 0.7);
  flex-shrink: 0;
}

.breadcrumb-file {
  font-weight: 600;
  color: #fff;
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.15);
  padding: 3px 8px;
  border-radius: 6px;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.file-name-text {
  font-weight: 500;
  color: #fff;
  cursor: default;
}

/* Responsive breadcrumb handling */
@media (max-width: 100px) {
  .breadcrumb-directory {
    font-size: 0.75rem;
  }

  .breadcrumb-container {
    flex-wrap: nowrap;
    overflow: hidden;
  }
}
</style>
