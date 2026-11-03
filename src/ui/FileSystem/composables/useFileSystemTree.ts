/**
 * File System Tree Structure Composable
 *
 * Builds and manages the hierarchical tree structure for the file system UI.
 *
 * Responsibilities:
 * - Build nested tree from flat file/directory arrays
 * - Persist directory expansion states across rebuilds
 * - Flatten tree for efficient rendering with depth calculation
 * - Handle tree interactions (expand/collapse, navigation)
 * - Sort items (directories first, then by extension and name)
 */

//#region Imports & TreeItem
import { ref } from "vue";
import { isDescendantPath } from "../utils/fileSystemUtils";

// Tree item interface - shared type
export interface TreeItem {
  name: string;
  type: "file" | "directory";
  path: string;
  depth: number;
  // Optional marker for the programmatic root node
  isRoot?: boolean;
  // Optional marker for git repository folders
  isGitRepoFolder?: boolean;
  // Optional marker for OneDrive folders
  isOneDriveFolder?: boolean;
  // Optional marker for local synced folders
  isLocalFolder?: boolean;
  children?: TreeItem[];
  isExpanded?: boolean;
}
//#endregion

export function useFileSystemTree() {
  //#region State Management
  // Store the actual tree structure
  const fileSystemTree = ref<TreeItem[]>([]);
  // Combined list for easier template rendering
  const fileSystemItems = ref<TreeItem[]>([]);
  //#endregion

  //#region Tree Construction
  /**
   * Builds a hierarchical tree structure from files and directories
   * @param files - Array of file paths
   * @param directories - Array of directory paths
   * @param directoryMetadata - Optional metadata for directories (e.g., isGitRepoFolder, isOneDriveFolder)
   * @returns Tree structure with proper nesting
   */
  function buildFileSystemTree(
    files: string[],
    directories: string[],
    directoryMetadata?: Record<
      string,
      {
        isGitRepoFolder?: boolean;
        isOneDriveFolder?: boolean;
        isLocalFolder?: boolean;
      }
    >,
  ): TreeItem[] {
    const tree: TreeItem[] = [];
    // Store current expansion states before rebuilding (to preserve Folder expansion states)
    const expansionStates = getExpansionStates(fileSystemTree.value);

    for (const dir of directories) {
      insertIntoTree(
        tree,
        dir,
        "directory",
        "",
        expansionStates,
        directoryMetadata,
      );
    }
    for (const file of files) {
      insertIntoTree(
        tree,
        file,
        "file",
        "",
        expansionStates,
        directoryMetadata,
      );
    }

    // Sort children before wrapping: directories first, then files grouped by extension, then by name.
    sortTreeChildren(tree);

    // Check if there's a git repository folder or OneDrive folder at the root level
    // If there's a git repo folder or OneDrive folder, don't wrap with root item
    // The special folder serves as the root
    const hasSpecialRootFolder = tree.some(
      (item) =>
        item.type === "directory" &&
        (item.isGitRepoFolder || item.isOneDriveFolder || item.isLocalFolder),
    );
    if (hasSpecialRootFolder) {
      return tree;
    }

    // Otherwise, wrap the built tree under a single root directory entry so the UI
    // always shows a top-level folder ("🏠").
    const rootItem: TreeItem = {
      name: "",
      type: "directory",
      path: "/",
      // mark as root so UI can treat it specially
      isRoot: true,
      depth: 0,
      children: tree,
      isExpanded: true,
    };

    return [rootItem];
  }

  /**
   * Recursively inserts an item into the tree structure
   */
  function insertIntoTree(
    tree: TreeItem[],
    fullPath: string,
    type: "file" | "directory",
    pathSoFar: string = "",
    expansionStates?: Map<string, boolean>,
    directoryMetadata?: Record<
      string,
      {
        isGitRepoFolder?: boolean;
        isOneDriveFolder?: boolean;
        isLocalFolder?: boolean;
      }
    >,
  ) {
    const pathParts = fullPath.split("/").filter((part) => part.length > 0);

    if (pathParts.length === 0) return;

    const currentName = pathParts[0];
    const isLeaf = pathParts.length === 1;
    const currentPath = pathSoFar ? `${pathSoFar}/${currentName}` : currentName;

    // Find existing item - MUST match both path AND type to handle cases like "abc.py" (file) and "abc.py/" (directory)
    let currentItem = tree.find((item) => {
      if (item.path !== currentPath) return false;
      // If this is a leaf node, it must match the exact type we're inserting
      if (isLeaf) {
        return item.type === type;
      }
      // If not a leaf (we're traversing to deeper levels), we need a directory
      return item.type === "directory";
    });

    if (!currentItem) {
      // CREATE IT
      // Determine expansion state: use stored state if available, otherwise default to true for new directories
      const shouldExpand = expansionStates?.has(currentPath)
        ? expansionStates.get(currentPath)!
        : true;

      currentItem = {
        name: currentName,
        type: isLeaf ? type : "directory",
        path: currentPath,
        depth: 0, // Will be set during flattening
        children: [],
        isExpanded: shouldExpand,
      };

      tree.push(currentItem);
    } else {
      // UPDATE IT - only update expansion state for existing directories
      if (
        currentItem.type === "directory" &&
        expansionStates?.has(currentPath)
      ) {
        currentItem.isExpanded = expansionStates.get(currentPath)!;
      }
    }

    // Apply directory metadata (for both new and existing items)
    if (currentItem.type === "directory" && directoryMetadata) {
      // Normalize path with trailing slash to match metadata keys
      const normalizedPath = currentPath.endsWith("/")
        ? currentPath
        : `${currentPath}/`;
      const metadata = directoryMetadata[normalizedPath];
      if (metadata?.isGitRepoFolder) {
        currentItem.isGitRepoFolder = true;
      }
      if (metadata?.isOneDriveFolder) {
        currentItem.isOneDriveFolder = true;
      }
      if (metadata?.isLocalFolder) {
        currentItem.isLocalFolder = true;
      }
    }

    // If there are more path parts, recursively insert into children
    if (!isLeaf && currentItem.children) {
      const remainingPath = pathParts.slice(1).join("/");
      insertIntoTree(
        currentItem.children,
        remainingPath,
        type,
        currentPath,
        expansionStates,
        directoryMetadata,
      );
    }
  }

  /**
   * Sort children of the tree recursively.
   * Order rules:
   * - Directories come before files
   * - Directories sorted alphabetically by name
   * - Files grouped by extension category (Python, text, images, audio, video, etc.), then by name
   */
  function sortTreeChildren(items: TreeItem[]) {
    const extOf = (name: string) => {
      const idx = name.lastIndexOf(".");
      return idx >= 0 ? name.slice(idx + 1).toLowerCase() : "";
    };

    // Define extension priority groups
    const extensionPriority: Record<string, number> = {
      // Python files - highest priority
      py: 0,

      // Text files
      txt: 100,
      md: 101,
      rst: 102,
      log: 103,
      csv: 104,
      json: 105,
      xml: 106,
      yaml: 107,
      yml: 108,
      toml: 109,
      ini: 110,
      cfg: 111,
      conf: 112,

      // Image files
      png: 200,
      jpg: 201,
      jpeg: 202,
      gif: 203,
      svg: 204,
      bmp: 205,
      webp: 206,
      ico: 207,
      tiff: 208,
      tif: 209,

      // Audio files
      mp3: 300,
      wav: 301,
      ogg: 302,
      flac: 303,
      aac: 304,
      m4a: 305,
      wma: 306,

      // Video files
      mp4: 400,
      avi: 401,
      mkv: 402,
      mov: 403,
      wmv: 404,
      flv: 405,
      webm: 406,
      m4v: 407,

      // Font files
      ttf: 500,
      otf: 501,
      woff: 502,
      woff2: 503,
      eot: 504,

      // Document files
      pdf: 600,
      doc: 601,
      docx: 602,
      xls: 603,
      xlsx: 604,
      ppt: 605,
      pptx: 606,
    };

    const getExtensionPriority = (ext: string): number => {
      return extensionPriority[ext] ?? 9999; // Unknown extensions go to the end
    };

    items.sort((a, b) => {
      // Directories first
      if (a.type !== b.type) {
        return a.type === "directory" ? -1 : 1;
      }

      // Both directories -> alphabetical by name
      if (a.type === "directory" && b.type === "directory") {
        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      }

      // Both files -> sort by extension priority category, then by name
      const extA = extOf(a.name || "");
      const extB = extOf(b.name || "");
      const priorityA = getExtensionPriority(extA);
      const priorityB = getExtensionPriority(extB);

      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }

      // Same priority (or same extension) -> sort by name
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });

    // Recurse into children
    for (const it of items) {
      if (it.children && it.children.length > 0) {
        sortTreeChildren(it.children);
      }
    }
  }

  /**
   * Helper that stores the current expansion states of all directories (used when rebuilding the tree)
   */
  function getExpansionStates(tree: TreeItem[]): Map<string, boolean> {
    const states = new Map<string, boolean>();

    const collectStates = (items: TreeItem[]) => {
      for (const item of items) {
        if (item.type === "directory") {
          states.set(item.path, item.isExpanded || false);
          if (item.children) {
            collectStates(item.children);
          }
        }
      }
    };

    collectStates(tree);
    return states;
  }
  //#endregion
  //#region Tree Rendering & Flattening
  /**
   * Flattens the tree structure for template rendering while preserving hierarchy
   */
  function flattenTreeForRendering(
    tree: TreeItem[],
    parentDepth: number = 0,
  ): TreeItem[] {
    const flattened: TreeItem[] = [];

    for (const item of tree) {
      const itemWithDepth = { ...item, depth: parentDepth };
      flattened.push(itemWithDepth);

      // If it's a directory and expanded, add its children
      if (item.type === "directory" && item.isExpanded && item.children) {
        flattened.push(
          ...flattenTreeForRendering(item.children, parentDepth + 1),
        );
      }
    }

    return flattened;
  }
  //#endregion

  //#region Tree Interaction & Navigation
  /**
   * Toggles the expansion state of a directory
   */
  function toggleDirectoryExpansion(dirPath: string) {
    // Find and toggle the directory in the tree
    const toggleInTree = (items: TreeItem[]): boolean => {
      for (const item of items) {
        if (item.path === dirPath && item.type === "directory") {
          item.isExpanded = !item.isExpanded;
          return true;
        }
        if (item.children && toggleInTree(item.children)) {
          return true;
        }
      }
      return false;
    };

    // Toggle in the stored tree and rebuild flattened view
    if (toggleInTree(fileSystemTree.value)) {
      const flattened = flattenTreeForRendering(fileSystemTree.value);
      fileSystemItems.value = flattened;
    }
  }

  /**
   * Expands a directory and all its parent directories (used to auto-expand newly created files/directories)
   * @param dirPath - Path of directory to expand (along with all parents)
   */
  function expandDirectoryAndParents(dirPath: string) {
    const expandInTree = (items: TreeItem[]): boolean => {
      let foundAny = false;
      for (const item of items) {
        // Check if this directory is in the path hierarchy using utility function
        if (
          item.type === "directory" &&
          (dirPath === item.path || isDescendantPath(dirPath, item.path))
        ) {
          item.isExpanded = true;
          foundAny = true;
        }

        // Recursively check children
        if (item.children && expandInTree(item.children)) {
          foundAny = true;
        }
      }
      return foundAny;
    };

    // Expand directories in the stored tree and rebuild flattened view
    if (expandInTree(fileSystemTree.value)) {
      const flattened = flattenTreeForRendering(fileSystemTree.value);
      fileSystemItems.value = flattened;
    }
  }
  //#endregion

  //#region Tree Rebuilding
  /**
   * Rebuilds the file system tree from files and directories arrays
   * @param files - Array of file paths
   * @param directories - Array of directory paths
   * @param directoryMetadata - Optional metadata for directories
   */
  function rebuildTree(
    files: string[],
    directories: string[],
    directoryMetadata?: Record<
      string,
      {
        isGitRepoFolder?: boolean;
        isOneDriveFolder?: boolean;
        isLocalFolder?: boolean;
      }
    >,
  ) {
    fileSystemTree.value = buildFileSystemTree(
      files,
      directories,
      directoryMetadata,
    );
    const flattened = flattenTreeForRendering(fileSystemTree.value);
    fileSystemItems.value = flattened;
  }
  //#endregion

  //#region Return Values
  return {
    // Reactive state
    fileSystemTree,
    fileSystemItems,

    // Tree building functions
    buildFileSystemTree,
    insertIntoTree,
    getExpansionStates,
    flattenTreeForRendering,

    // Tree interaction functions
    toggleDirectoryExpansion,
    expandDirectoryAndParents,

    // Helper functions
    rebuildTree,
  };
  //#endregion
}
