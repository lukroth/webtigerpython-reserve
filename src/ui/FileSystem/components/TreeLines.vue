<template>
  <div class="tree-lines-overlay">
    <svg
      v-if="
        openFilePathItems.length > 0 ||
        hoveredPathItems.length > 0 ||
        showFullTree
      "
      class="tree-lines-svg"
      :style="{
        width: '100%',
        height: totalHeight + 'px',
      }"
    >
      <!-- Draw full tree lines when Ctrl is pressed -->
      <g
        v-if="showFullTree"
        v-for="(segment, index) in fullTreeSegments"
        :key="'full-' + index"
      >
        <line
          v-if="segment.vertical"
          :x1="segment.vertical.x1"
          :y1="segment.vertical.y1"
          :x2="segment.vertical.x2"
          :y2="segment.vertical.y2"
          :stroke-width="strokeWidth"
          class="tree-line-vertical tree-line-full"
        />
        <line
          v-if="segment.horizontal"
          :x1="segment.horizontal.x1"
          :y1="segment.horizontal.y1"
          :x2="segment.horizontal.x2"
          :y2="segment.horizontal.y2"
          :stroke-width="strokeWidth"
          class="tree-line-horizontal tree-line-full"
        />
      </g>

      <!-- Draw lines for hovered item (lighter grey, behind) -->
      <g
        v-if="!showFullTree"
        v-for="(segment, index) in hoveredLineSegments"
        :key="'hovered-' + index"
      >
        <line
          v-if="segment.vertical"
          :x1="segment.vertical.x1"
          :y1="segment.vertical.y1"
          :x2="segment.vertical.x2"
          :y2="segment.vertical.y2"
          :stroke-width="strokeWidth"
          class="tree-line-vertical tree-line-hovered"
        />
        <line
          v-if="segment.horizontal"
          :x1="segment.horizontal.x1"
          :y1="segment.horizontal.y1"
          :x2="segment.horizontal.x2"
          :y2="segment.horizontal.y2"
          :stroke-width="strokeWidth"
          class="tree-line-horizontal tree-line-hovered"
        />
      </g>

      <!-- Draw lines for open file (dark grey, on top) -->
      <g
        v-if="!showFullTree"
        v-for="(segment, index) in openFileLineSegments"
        :key="'open-' + index"
      >
        <line
          v-if="segment.vertical"
          :x1="segment.vertical.x1"
          :y1="segment.vertical.y1"
          :x2="segment.vertical.x2"
          :y2="segment.vertical.y2"
          :stroke-width="strokeWidth"
          class="tree-line-vertical tree-line-open"
        />
        <line
          v-if="segment.horizontal"
          :x1="segment.horizontal.x1"
          :y1="segment.horizontal.y1"
          :x2="segment.horizontal.x2"
          :y2="segment.horizontal.y2"
          :stroke-width="strokeWidth"
          class="tree-line-horizontal tree-line-open"
        />
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
/**
 * TreeLines Component
 *
 * Renders SVG overlay lines that visualize the hierarchical structure of the file system tree.
 * Displays connection lines from parent directories to their children, with three display modes:
 * - Open file path: Black lines showing the path from root to the currently open file
 * - Hovered path: Grey lines showing the path to the item under cursor (with flicker prevention)
 * - Full tree: All connection lines when showFullTree is active (e.g., Ctrl key pressed)
 *
 * The component adapts line positioning to different size modes (small/medium/large) and
 * calculates line segments dynamically based on the flattened tree structure.
 */

import { computed, ref, watch } from "vue";
import type { FileListSizeMode } from "../composables/useFileListSize";
import type { TreeItem } from "../composables/useFileSystemTree";

// ============================================================================
// Props & Configuration
// ============================================================================

interface Props {
  currentOpenFile: string | null;
  hoveredItem: string | null;
  fileSystemItems: TreeItem[];
  sizeMode: FileListSizeMode;
  showFullTree: boolean;
}

const props = defineProps<Props>();

// ============================================================================
// State
// ============================================================================

// Track hovered item with a delay to avoid flickering
const persistentHoveredItem = ref<string | null>(null);
let hoverTimeout: ReturnType<typeof setTimeout> | null = null;

// ============================================================================
// Hover Management
// ============================================================================

// Watch for hover changes and apply delay logic
watch(
  () => props.hoveredItem,
  (newHovered, oldHovered) => {
    // Clear any existing timeout
    if (hoverTimeout) {
      clearTimeout(hoverTimeout);
      hoverTimeout = null;
    }

    if (newHovered) {
      // Immediately update to new hovered item
      persistentHoveredItem.value = newHovered;
    } else if (oldHovered) {
      // Delay clearing the hover for 50ms to avoid flickering
      hoverTimeout = setTimeout(() => {
        persistentHoveredItem.value = null;
        hoverTimeout = null;
      }, 50);
    }
  },
  { immediate: true },
);

// ============================================================================
// Size & Layout Configuration
// ============================================================================

/**
 * Size-dependent configuration for tree line positioning.
 * Adjusts item height, indentation size, and line start offset based on the current size mode.
 * These values must match the actual rendered heights of FileListItems.
 */
const sizeConfig = computed(() => {
  switch (props.sizeMode) {
    case "large":
      return {
        itemHeight: 45.565,
        indentSize: 12,
        lineStartOffset: 6,
      };
    case "medium":
      return {
        itemHeight: 35.115,
        indentSize: 12,
        lineStartOffset: 6,
      };
    case "small":
      return {
        itemHeight: 23.3,
        indentSize: 12,
        lineStartOffset: 6,
      };
    default:
      return {
        itemHeight: 44.8,
        indentSize: 12,
        lineStartOffset: 6,
      };
  }
});

/**
 * Calculates the total height needed for the SVG overlay.
 * Ensures the SVG covers all visible file system items.
 */
const totalHeight = computed(() => {
  return props.fileSystemItems.length * sizeConfig.value.itemHeight;
});

// ============================================================================
// Path Calculation
// ============================================================================

/**
 * Stroke width for tree lines based on size mode.
 * Large: 2px, Medium: 1px, Small: 1px
 */
const strokeWidth = computed(() => {
  return props.sizeMode === "large" ? 2 : 1;
});

/**
 * Computes the path from root to the currently open file.
 * Collects all items (root, folders, file) that form the hierarchy to the open file.
 */
const openFilePathItems = computed(() => {
  if (!props.currentOpenFile) return [];

  const path: TreeItem[] = [];
  const filePath = props.currentOpenFile;

  for (const item of props.fileSystemItems) {
    if (isInPath(item.path, filePath)) {
      path.push(item);
    }
  }

  return path;
});

/**
 * Computes the path from root to the currently hovered item.
 * Uses persistentHoveredItem which includes a 50ms delay to prevent flickering.
 */
const hoveredPathItems = computed(() => {
  if (!persistentHoveredItem.value) return [];

  const path: TreeItem[] = [];
  const itemPath = persistentHoveredItem.value;

  for (const item of props.fileSystemItems) {
    if (isInPath(item.path, itemPath)) {
      path.push(item);
    }
  }

  return path;
});

/**
 * Determines if an item is part of the path hierarchy leading to a target file/directory.
 *
 * @param itemPath - The path of the item to check
 * @param targetPath - The path of the target file/directory
 * @returns true if itemPath is the target itself or an ancestor directory of the target
 *
 * Examples:
 * - isInPath("/", "folder/file.py") → true (root is ancestor)
 * - isInPath("folder", "folder/file.py") → true (folder is ancestor)
 * - isInPath("folder/file.py", "folder/file.py") → true (exact match)
 * - isInPath("other", "folder/file.py") → false (not in path)
 */
function isInPath(itemPath: string, targetPath: string): boolean {
  // the target itself
  if (itemPath === targetPath) return true;

  // ancestor directory (target path starts with item path + "/")
  const normalizedItemPath = itemPath === "/" ? "" : itemPath;
  return (
    targetPath.startsWith(normalizedItemPath + "/") ||
    (normalizedItemPath === "" && !targetPath.startsWith("/"))
  );
}

/**
 * Line segments for the currently open file path (dark grey).
 */
const openFileLineSegments = computed(() => {
  return calculateLineSegments(openFilePathItems.value);
});

/**
 * Line segments for the hovered item path (light grey).
 */
const hoveredLineSegments = computed(() => {
  return calculateLineSegments(hoveredPathItems.value);
});

// ============================================================================
// Line Segment Calculation
// ============================================================================

/**
 * Calculates line segments for the complete tree structure.
 * Iterates through all visible items and draws connecting lines from each parent to its direct children.
 *
 * @returns Array of line segments with vertical (parent to child) and horizontal (indentation) lines
 */
const fullTreeSegments = computed(() => {
  if (!props.showFullTree || props.fileSystemItems.length === 0) return [];

  const segments: Array<{
    vertical?: { x1: number; y1: number; x2: number; y2: number };
    horizontal?: { x1: number; y1: number; x2: number; y2: number };
  }> = [];

  const config = sizeConfig.value;

  // For each item, draw lines to connect to its direct children
  for (let i = 0; i < props.fileSystemItems.length; i++) {
    const item = props.fileSystemItems[i];
    const depth = item.depth || 0;

    // Find the next item at a deeper level (potential child)
    for (let j = i + 1; j < props.fileSystemItems.length; j++) {
      const nextItem = props.fileSystemItems[j];
      const nextDepth = nextItem.depth || 0;

      // If next item is exactly one level deeper, check if it's a direct child
      if (nextDepth === depth + 1) {
        const itemPath = item.path === "/" ? "" : item.path;
        const isDirectChild =
          nextItem.path.startsWith(itemPath + "/") ||
          (itemPath === "" && !nextItem.path.includes("/", 1));

        if (isDirectChild) {
          // Calculate line positions
          const xPos = depth * config.indentSize + config.lineStartOffset;
          const y1 = i * config.itemHeight + config.itemHeight / 2;
          const y2 = j * config.itemHeight + config.itemHeight / 2;

          // Add vertical line from parent to child
          segments.push({
            vertical: {
              x1: xPos,
              y1: y1,
              x2: xPos,
              y2: y2,
            },
          });

          // Add horizontal line at child's position for indentation
          segments.push({
            horizontal: {
              x1: xPos,
              y1: y2,
              x2: nextDepth * config.indentSize + config.lineStartOffset,
              y2: y2,
            },
          });
        }
      } else if (nextDepth <= depth) {
        // Stop looking when we reach a sibling or ancestor level
        break;
      }
    }
  }

  return segments;
});

/**
 * Calculates line segments connecting items in a given path.
 * For each step in the path, draws:
 * - A vertical line from the current item to the next item
 * - A horizontal line at the next item's depth for indentation visualization
 *
 * @param pathItems - Array of TreeItems representing a path from root to target
 * @returns Array of line segments with coordinates for rendering
 */
function calculateLineSegments(pathItems: TreeItem[]) {
  if (pathItems.length === 0) return [];

  const segments: Array<{
    vertical?: { x1: number; y1: number; x2: number; y2: number };
    horizontal?: { x1: number; y1: number; x2: number; y2: number };
  }> = [];

  const config = sizeConfig.value;

  // Group path items by their visual index in the flattened list
  const itemIndices = new Map<string, number>();
  props.fileSystemItems.forEach((item, index) => {
    itemIndices.set(item.path, index);
  });

  // For each item in the path (except the last one), draw connecting lines
  for (let i = 0; i < pathItems.length - 1; i++) {
    const currentItem = pathItems[i];
    const nextItem = pathItems[i + 1];

    const currentIndex = itemIndices.get(currentItem.path);
    const nextIndex = itemIndices.get(nextItem.path);

    if (currentIndex === undefined || nextIndex === undefined) continue;

    // Calculate positions
    const currentDepth = currentItem.depth || 0;
    const nextDepth = nextItem.depth || 0;

    const xPos = currentDepth * config.indentSize + config.lineStartOffset;
    const y1 = currentIndex * config.itemHeight + config.itemHeight / 2;
    const y2 = nextIndex * config.itemHeight + config.itemHeight / 2;

    // Add vertical line from current to next item
    segments.push({
      vertical: {
        x1: xPos,
        y1: y1,
        x2: xPos,
        y2: y2,
      },
    });

    // Add horizontal line at the next item's position (indentation line)
    const horizontalY = nextIndex * config.itemHeight + config.itemHeight / 2;
    segments.push({
      horizontal: {
        x1: xPos,
        y1: horizontalY,
        x2: nextDepth * config.indentSize + config.lineStartOffset,
        y2: horizontalY,
      },
    });
  }

  return segments;
}
</script>

<style scoped>
.tree-lines-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
}

.tree-lines-svg {
  position: absolute;
  top: 0;
  left: 0;
}

/* Dark grey for currently open file */
.tree-line-open {
  stroke: rgb(var(--v-theme-title));
  fill: none;
  opacity: 1;
}

/* Light grey for hovered item */
.tree-line-hovered {
  stroke: rgb(var(--v-theme-lineno));
  fill: none;
  opacity: 1;
}

/* Dark grey for full tree (when Ctrl is pressed) */
.tree-line-full {
  stroke: rgb(var(--v-theme-title));
  fill: none;
  opacity: 1;
}
</style>
