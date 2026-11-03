import { deviceStore } from "@/devices/deviceStore";
import {
  FLAT_DEVICE_RUN_FILE,
  isFlatFilesystemDevice,
} from "@/devices/flatFilesystem";
/**
 * File System State Management Composable
 *
 * Manages reactive state for the file system interface and synchronizes with
 * the underlying IndexedDB file system.
 *
 * Responsibilities:
 * - Maintain reactive lists of files and directories
 * - Sync state with file system changes via event listeners
 * - Filter system/temporary files from UI
 * - Manage run file selection and persistence
 * - Emit file opening events and handle lifecycle
 */

//#region Imports & Dependencies
import {
  addFileFS,
  getAllFilePathsFS,
  getDirectoryMetadataFS,
} from "@/file_system/fs_main";
import { alertStore } from "@/ui/Alerts/alertStore";
import { codeStore } from "@/ui/Editor/codeStore";
import { ref } from "vue";
//#endregion

//#region Helper: Excluded names for FileTree UI (exported for reuse)
/**
 * Returns a list of file/folder base names that should be hidden from the UI.
 * Add any additional internal or system filenames here.
 * Exported for reuse in git operations and other modules.
 * Note: System files like __wtp_*.py are already filtered by getAllFilePathsFS()
 */
export function getExcludedNames(): string[] {
  return [
    // Python runner / temporary files
    // Internal git metadata directory
    ".git",
  ];
}

/**
 * Determine whether a given path (file or directory) should be excluded from
 * the FileTree UI. Checks the final path segment (basename) against exclusion rules.
 * Exported for reuse in git operations and other modules.
 * Note: System files like __wtp_*.py are already filtered by getAllFilePathsFS()
 * @param path - full or relative path (e.g. "src/main.py" or "loop.py")
 */
export function isExcludedFromTree(path: string): boolean {
  if (!path) return false;

  // Normalize separators and trim leading/trailing slashes
  const normalized = path.replace(/\\+/g, "/").replace(/^\/+|\/+$/g, "");

  // Split into segments and check each segment against exclusion rules
  const segments = normalized.split("/").filter(Boolean);
  const excluded = new Set(getExcludedNames());
  for (const seg of segments) {
    if (excluded.has(seg)) return true;
  }

  return false;
}

//#endregion

//#region Run File Management
/**
 * Find the most suitable run file from a list of files.
 * Priority: main.py in root > main.py closest to root > any .py file > null
 * @param files - Array of file paths
 * @returns The selected run file path or null if no Python file found
 */
function findRunFile(files: string[]): string | null {
  if (files.length === 0) return null;

  // Get all Python files, excluding system files
  const pyFiles = files.filter(
    (file) => file.endsWith(".py") && !isExcludedFromTree(file),
  );
  if (pyFiles.length === 0) return null;

  // 1st preference: main.py in root
  if (pyFiles.includes("main.py")) {
    return "main.py";
  }

  // 2nd preference: main.py closest to root (fewest slashes)
  const mainPyFiles = pyFiles.filter(
    (file) => file.endsWith("/main.py") || file === "main.py",
  );
  if (mainPyFiles.length > 0) {
    // Sort by depth (number of slashes) and take the shallowest
    mainPyFiles.sort((a, b) => {
      const depthA = (a.match(/\//g) || []).length;
      const depthB = (b.match(/\//g) || []).length;
      return depthA - depthB;
    });
    return mainPyFiles[0];
  }

  // 3rd preference: any .py file (prefer ones in root, then shallowest)
  pyFiles.sort((a, b) => {
    const depthA = (a.match(/\//g) || []).length;
    const depthB = (b.match(/\//g) || []).length;
    return depthA - depthB;
  });
  return pyFiles[0];
}

/**
 * Get the current run file from codeStore.
 * This is the centralized function for reading the run file.
 * @returns The current run file path
 */
export function getRunFile(): string {
  const store = codeStore();
  return store.runFile;
}

/**
 * Set the run file in codeStore and persist to sessionStorage.
 * This is the centralized function for setting the run file.
 * @param fileName - The name/path of the file to set as run file
 */
export async function setRunFile(fileName: string): Promise<void> {
  try {
    const { codeStore } = await import("@/ui/Editor/codeStore");
    const store = codeStore();
    // MicroPython on the micro:bit/Calliope always boots main.py, so the run
    // file isn't selectable there. Guarded centrally rather than at each call
    // site so the automatic pickers (checkAndUpdateRunFile/findAndSetRunFile)
    // can't quietly point it somewhere the device would never execute.
    if (isFlatFilesystemDevice(deviceStore().currentDeviceName)) {
      fileName = FLAT_DEVICE_RUN_FILE;
    }
    store.runFile = fileName;
    sessionStorage.setItem("runFile", fileName);
    console.log("Set Run File to:", fileName);
  } catch (error) {
    console.warn("Failed to set run file:", error);
  }
}

/**
 * Clears the run file, so the currently open file is what runs.
 *
 * Not available on the micro:bit/Calliope, where MicroPython always boots
 * main.py - see setRunFile().
 */
export async function clearRunFile(): Promise<void> {
  if (isFlatFilesystemDevice(deviceStore().currentDeviceName)) {
    return;
  }
  const { codeStore } = await import("@/ui/Editor/codeStore");
  codeStore().runFile = "";
  sessionStorage.removeItem("runFile");
}

/**
 * Checks if the current run file still exists in the file system.
 * Should be called after file deletions or major file system changes.
 */
export async function checkAndUpdateRunFile(): Promise<void> {
  try {
    const { files: fileNames } = await getAllFilePathsFS();
    const currentRunFile = getRunFile();

    // Check if current run file still exists (and is not excluded)
    const currentRunFileExists =
      fileNames.includes(currentRunFile) && !isExcludedFromTree(currentRunFile);

    // An empty run file is a legitimate state, not something to repair: it
    // means "run whatever file is open". So a run file that has disappeared is
    // cleared rather than silently replaced with some other file - which would
    // also undo a deliberate deselect on the next workspace change.
    if (currentRunFile !== "" && !currentRunFileExists) {
      await clearRunFile();
    }
  } catch (error) {
    console.warn("Failed to check and update run file:", error);
  }
}

/**
 * Refresh the run file by finding the best Python file in the file system.
 * Unlike checkAndUpdateRunFile, this ALWAYS finds a new run file regardless
 * of whether the current one exists. Used after imports/uploads/clones to select
 * an appropriate run file from the newly imported files.
 */
export async function findAndSetRunFile(): Promise<void> {
  try {
    const { files } = await getAllFilePathsFS();
    const newRunFile = findRunFile(files);

    if (newRunFile) {
      await setRunFile(newRunFile);
    } else {
      // No Python files found - clear run file
      const { codeStore } = await import("@/ui/Editor/codeStore");
      const store = codeStore();
      store.runFile = "";
      sessionStorage.removeItem("runFile");
      console.log("No Python files found - run file cleared");
    }
  } catch (error) {
    console.warn("Failed to refresh run file:", error);
  }
}
//#endregion

export function useFileSystemState() {
  //#region State Management
  // Core reactive state for file and directory list
  const fileNames = ref<string[]>([]);
  const directories = ref<string[]>([]);

  // UI interaction state
  const hoveredItem = ref<string>("");

  // Root path for the file system - defaults to "/" but becomes git repo folder when in git mode
  const rootPath = ref<string>("");

  // Dependencies that will be injected from other composables
  let rebuildTree: (
    files: string[],
    directories: string[],
    directoryMetadata?: Record<
      string,
      { isGitRepoFolder?: boolean; isOneDriveFolder?: boolean }
    >,
  ) => void = () => {};
  //#endregion

  //#region Initialization & Dependencies
  /**
   * Initializes the file system state composable with dependencies from other composables.
   * Must be called before using state management functions.
   * @param deps - Object containing required dependencies
   * @param deps.rebuildTree - Function to rebuild the tree structure with files and directories
   */
  function initFileSystemState(deps: { rebuildTree: typeof rebuildTree }) {
    rebuildTree = deps.rebuildTree;
  }
  //#endregion

  //#region File System Data Management

  /**
   * Updates the file tree structure by rebuilding from current file system state.
   * Fetches files and directories from IndexedDB, detects workspace root (OneDrive/Git),
   * filters excluded files, updates reactive state, and triggers tree rebuild.
   */
  async function updateFileTree() {
    try {
      // Get current files and directories (paths only, no content)
      const { files, directories: allDirectories } = await getAllFilePathsFS();

      // Get directory metadata (including git repo flags)
      const directoryMetadata = await getDirectoryMetadataFS();

      // Update rootPath based on workspace root (git repo, OneDrive, or standard)
      // Check for OneDrive folder (higher priority)
      let detectedRootPath = "";
      try {
        const oneDriveFolderJson = sessionStorage.getItem(
          "webtiger:onedrive:folder",
        );
        if (oneDriveFolderJson) {
          const oneDriveFolder: { name: string; oneDrivePath?: string } =
            JSON.parse(oneDriveFolderJson);
          detectedRootPath = oneDriveFolder.name;
        }
      } catch (error) {
        console.warn("Failed to parse OneDrive folder metadata:", error);
      }

      // Check for git repo folder if no OneDrive folder
      if (!detectedRootPath) {
        const gitRepoDir = sessionStorage.getItem("webtiger:git:lastRepoDir");
        if (gitRepoDir) {
          detectedRootPath = gitRepoDir.replace(/\/$/, ""); // Remove trailing slash
        }
      }

      rootPath.value = detectedRootPath;

      // Filter out excluded names (loop.py, .git) from any directory
      // Note: System files like __wtp_*.py are already filtered by getAllFilePathsFS()
      const filteredFiles = files.filter((name) => {
        return !isExcludedFromTree(name);
      });
      const filteredDirectories = allDirectories.filter((dir) => {
        return !isExcludedFromTree(dir);
      });

      // Update reactive state
      fileNames.value = filteredFiles;
      directories.value = filteredDirectories;

      // Rebuild tree structure using composable, passing directory metadata
      rebuildTree(filteredFiles, filteredDirectories, directoryMetadata);
    } catch (error) {
      alertStore().showAlert("error", `Failed to update file tree: ${error}`);
      // Reset to empty state on error
      fileNames.value = [];
      directories.value = [];
      rootPath.value = "";
      rebuildTree([], []);
    }
  }
  //#endregion

  //#region Event Handling & Communication
  /**
   * Emits a custom event to notify other components that a file should be opened
   * @param fileName - Name of the file to open
   */
  function emitOpenFile(fileName: string) {
    // Update the currently open file state in codeStore and persist to sessionStorage
    const store = codeStore();
    store.currentOpenFile = fileName;
    sessionStorage.setItem("currentOpenFile", fileName);
    window.dispatchEvent(
      new CustomEvent("open-file-from-fs", { detail: { fileName } }),
    );
  }

  /**
   * Global click handler to hide context menu when clicking elsewhere
   * Note: This will be used by file operations composable for context menu management
   * @param event - Click event
   * @param contextMenu - Context menu reactive object
   */
  function handleGlobalClick(event: Event, contextMenu: { visible: boolean }) {
    // Only hide if click is outside the context menu
    if (contextMenu.visible) {
      const target = event.target as Element;
      if (!target.closest(".v-menu")) {
        contextMenu.visible = false;
      }
    }
  }

  /**
   * Event handler for when files are changed externally
   * Refreshes the file list to stay in sync
   */
  async function onFilesChanged() {
    await updateFileTree();
    // Only ever clears a run file that has disappeared - it never picks one,
    // so having none stays a deliberate state rather than something the next
    // workspace change quietly undoes.
    await checkAndUpdateRunFile();
  }
  //#endregion

  //#region Lifecycle Management
  /**
   * Initialize file system on mount - loads initial state and sets up event listeners.
   * Automatically creates main.py if the file system is empty.
   * @param contextMenu - Context menu reactive object for click handler registration
   */
  async function initializeFileSystem(contextMenu: { visible: boolean }) {
    await updateFileTree();
    // If the file system is empty, create main.py automatically - seeded
    // with whatever's already in codeStore (restored from sessionStorage by
    // single-file mode, see codeStore.ts's autoSave()) rather than blank, so
    // enabling multi-file mode doesn't discard code the user already wrote.
    if (fileNames.value.length === 0) {
      await addFileFS("main.py", codeStore().getFileContent("main.py"), false); // Don't trigger event yet
      // Update the file tree again to include the newly created main.py (fixes main.py not showing up issue)
      await updateFileTree();
    }
    // Listen for external file system changes
    window.addEventListener("files-fs-changed", onFilesChanged);
    // Hide context menu on clicks outside
    window.addEventListener("click", (event) =>
      handleGlobalClick(event, contextMenu),
    );
  }

  /**
   * Cleanup function for unmount - removes event listeners to prevent memory leaks
   */
  function cleanupFileSystem() {
    window.removeEventListener("files-fs-changed", onFilesChanged);
    // Note: Global click handler cleanup will be managed in the component
    // since the handler is created with specific context
  }
  //#endregion

  //#region Return Values
  return {
    // State
    fileNames,
    directories,
    hoveredItem,
    rootPath,

    // Functions
    initFileSystemState,
    updateFileTree,
    emitOpenFile,
    handleGlobalClick,
    onFilesChanged,
    initializeFileSystem,
    cleanupFileSystem,
  };
  //#endregion
}
