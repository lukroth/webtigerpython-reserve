/**
 * File List Size Management Composable
 *
 * Manages the display size of file list items in the file system sidebar.
 *
 * Features:
 * - Three size modes: large, medium, and small
 * - Bidirectional size adjustment (increase/decrease)
 * - Global state shared across all instances
 *
 */

import { computed, ref } from "vue";

/**
 * Available size modes for file list items
 */
export type FileListSizeMode = "large" | "medium" | "small";

/**
 * Global size mode state shared across all file list instances
 * @default "large"
 */
const sizeMode = ref<FileListSizeMode>("large");

/**
 * Composable for managing file list item display size
 *
 * @returns Object containing size mode and adjustment methods
 */
export function useFileListSize() {
  /**
   * Increase the file list item size by one step
   */
  const increaseSizeMode = () => {
    if (sizeMode.value === "small") {
      sizeMode.value = "medium";
    } else if (sizeMode.value === "medium") {
      sizeMode.value = "large";
    }
  };

  /**
   * Decrease the file list item size by one step
   */
  const decreaseSizeMode = () => {
    if (sizeMode.value === "large") {
      sizeMode.value = "medium";
    } else if (sizeMode.value === "medium") {
      sizeMode.value = "small";
    }
  };

  /**
   * Computed property providing read-only access to the current size mode
   */
  const currentSizeMode = computed(() => sizeMode.value);

  return {
    sizeMode: currentSizeMode,
    increaseSizeMode,
    decreaseSizeMode,
  };
}
