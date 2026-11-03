import { appStateStore } from "@/appStateStore";
import { getTypeFromExtension, isTextFile } from "@/file_system/fileTypeUtils";
import { alertStore } from "@/ui/Alerts/alertStore";
import { codeStore } from "@/ui/Editor/codeStore";
import LZString from "lz-string";
import { storeToRefs } from "pinia";
import { deviceStore } from "./devices/deviceStore";
import {
  clearOneDriveStorage,
  editorStorage,
  gitStorage,
} from "./file_system/sessionStorageManager";
import { simulatorLevelStore } from "./ui/CanvasTabs/roboticsSimulator/game/scenes/simulatorLevelStore";
import { setRunFile } from "./ui/FileSystem/composables/useFileSystemState";
import { isElectron } from "./utils-safe";

// =============================================================================
// FILE SYSTEM AND GIT LINK SHARING
// =============================================================================
//
// This module implements a comprehensive link sharing system that supports:
// 1. Git Repository Links - For projects cloned from git
// 2. File System Encoding - For non-git projects, encodes the entire file system via fs_main
//
// CREATING SHARE LINKS:
// Import: const link = await createFileSystemShareLink();
// - Automatically detects git repository and includes gitRepo parameter
// - Falls back to encoding the entire file system (max 500kB uncompressed limit)
// - Includes all configuration: device, playground, layout, breakpoints, debug settings, etc.
//
// LOADING FROM LINKS:
// Automatically handled by parseUrlConfig() in utils.ts
// - Restores file system from fs parameter or imports files from gitRepo parameter (without git tracking)
// - Applies all configuration parameters (backward compatible with old "code" format)
//
// SUPPORTED URL PARAMETERS:
// File System: fs, gitRepo, currentOpenFile, runFile, filesystemSize
// Configuration: device, playground, tutorial_size, debug_mode, breakpoints, layout
// Python: load_python, error_messages
//
// =============================================================================

// #region Database Operations

/**
 * The payload carried by an `fs=` share link.
 *
 * Deliberately flat, so it stays readable and can be produced outside this app
 * (course tooling, worksheet generators) without reimplementing anything:
 *
 *   { "files": { "main.py": "print('hi')",
 *                "lib/helper.py": "def go(): ...",
 *                "img/logo.png": { "b64": "iVBORw0KGgo..." } },
 *     "dirs": ["lib/", "img/"] }
 *
 * The key is the path - it used to be repeated in a `path` field alongside a
 * `name` field that nothing ever read, which cost ~35% of the payload for no
 * information. `dirs` carries directories in their own right so empty ones
 * survive a round trip.
 */
type SerializedFileData = string | { b64: string };
type SerializedFS = {
  files: Record<string, SerializedFileData>;
  dirs: string[];
};

/**
 * Gets the entire file system as a serializable snapshot using fs_main
 * @returns SerializedFS with file contents by path (binary base64-encoded)
 */
async function getFileSystemSnapshot(): Promise<SerializedFS> {
  const { getAllFilesAndDirectoriesFS } = await import("./file_system/fs_main");
  const { files, directories } = await getAllFilesAndDirectoriesFS();

  const serializedFiles: SerializedFS["files"] = {};
  for (const [path, file] of Object.entries(files)) {
    if (file.data instanceof Uint8Array) {
      // The file system hands back bytes for everything, so decode the text
      // ones rather than base64-ing them: source stays legible in the payload
      // (the point of the flat schema) and avoids base64's 33% inflation.
      if (isTextFile(getTypeFromExtension(path), path)) {
        serializedFiles[path] = new TextDecoder().decode(file.data);
        continue;
      }
      // Genuinely binary - base64, in chunks to avoid blowing the stack.
      let binaryString = "";
      const chunkSize = 8192;
      for (let i = 0; i < file.data.length; i += chunkSize) {
        const chunk = file.data.subarray(i, i + chunkSize);
        binaryString += String.fromCharCode(...chunk);
      }
      serializedFiles[path] = { b64: btoa(binaryString) };
    } else if (file.data instanceof Blob) {
      alertStore().showAlert(
        "error",
        `Link sharing failed: "${path}" cannot be included in a link.`,
        10000,
      );
      throw new Error(
        `Cannot serialize Blob content for link sharing: ${path}`,
      );
    } else {
      serializedFiles[path] = file.data as string;
    }
  }

  return { files: serializedFiles, dirs: directories };
}

/**
 * Restores the file system from a serialized snapshot using fs_main
 * @param snapshot SerializedFS object previously created by getFileSystemSnapshot
 */
async function setFileSystemSnapshot(snapshot: SerializedFS): Promise<void> {
  if (
    !snapshot ||
    (!Object.keys(snapshot.files).length && !snapshot.dirs.length)
  ) {
    throw new Error("Cannot restore empty or invalid file system");
  }

  const { clearAllFS, addFileFS, createDirectoryFS } = await import(
    "./file_system/fs_main"
  );

  await clearAllFS();

  for (const dir of snapshot.dirs) {
    await createDirectoryFS(dir, false);
  }

  // The key is the path - see SerializedFS.
  for (const [path, content] of Object.entries(snapshot.files)) {
    let data: string | ArrayBuffer;
    if (typeof content === "object") {
      const binaryString = atob(content.b64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      data = bytes.buffer;
    } else {
      data = content;
    }
    await addFileFS(path, data, false);
  }

  window.dispatchEvent(new Event("files-fs-changed"));
}

/**
 * Decodes a compressed base64 string and restores it to the file system
 * @param encodedData Compressed base64 string from URL
 */
async function decodeFileSystemFromUrl(encodedData: string): Promise<void> {
  try {
    const jsonString = LZString.decompressFromEncodedURIComponent(encodedData);
    if (!jsonString) {
      throw new Error("Failed to decompress data");
    }
    const snapshot = JSON.parse(jsonString) as SerializedFS;
    if (Object.keys(snapshot.files).length > 1 || snapshot.dirs.length > 0) {
      appStateStore().initFileSystem();
    }

    if (!snapshot?.files || !snapshot?.dirs) {
      throw new Error("Invalid or empty file system data");
    }

    await setFileSystemSnapshot(snapshot);
  } catch (error) {
    console.error("Failed to decode file system from URL:", error);
    alertStore().showAlert(
      "error",
      "Failed to load file system from URL. Your existing files remain unchanged.",
    );
    throw error;
  }
}

// #endregion

// #region Link Creation

/**
 * Creates a shareable link containing the entire file system and configuration
 * @param urlString Base URL to use (defaults to current page without query params)
 * @returns Complete shareable URL with all settings
 */
export async function createFileSystemShareLink(
  urlString: string = isElectron()
    ? "https://webtigerpython.ethz.ch"
    : window.location.href.split("?")[0].split("#")[0],
): Promise<string> {
  const url = new URL(urlString);
  const store = codeStore();
  const { currentOpenFile, runFile } = storeToRefs(store);
  const hashArgs: string[] = [];

  await saveCurrentFileToFS(store, currentOpenFile.value);

  const gitRepoUrl = getGitRepoUrlForLink();
  if (gitRepoUrl) {
    hashArgs.push(`gitRepo=${encodeURIComponent(gitRepoUrl)}`);
    await notifyGitLinkCreated();
    appendFilePathArgs(
      hashArgs,
      currentOpenFile.value,
      runFile.value,
      gitStorage.getRepoDir(),
    );
  } else {
    await appendFsData(hashArgs, currentOpenFile.value, runFile.value);
  }

  console.log(hashArgs);

  appendConfigArgs(hashArgs);

  url.hash = "?" + hashArgs.join("&");

  return url.toString();
}

/** Helper: Persists the currently open editor file to the file system before creating a link. */
async function saveCurrentFileToFS(
  store: ReturnType<typeof codeStore>,
  currentOpenFile: string | undefined,
): Promise<void> {
  if (!currentOpenFile || !store.code) return;
  try {
    const { addFileFS } = await import("./file_system/fs_main");
    const { isTextFile, getTypeFromExtension } = await import(
      "./file_system/fileTypeUtils"
    );
    if (isTextFile(getTypeFromExtension(currentOpenFile), currentOpenFile)) {
      await addFileFS(currentOpenFile, store.code, false);
    }
  } catch (error) {
    console.error("Failed to save current file before link creation:", error);
  }
}

/** Helper: Shows a success/warning alert after creating a git share link, based on uncommitted changes. */
async function notifyGitLinkCreated(): Promise<void> {
  const repoDir = gitStorage.getRepoDir();
  if (!repoDir) {
    alertStore().showAlert("success", "Git repository link created!", 5000);
    return;
  }
  try {
    const { statusMatrix, getFilesToStage } = await import(
      "./file_system/git/gitStatusMatrix"
    );
    const changedFiles = getFilesToStage(await statusMatrix({ dir: repoDir }));
    if (changedFiles.length > 0) {
      alertStore().showAlert(
        "warning",
        `Git repository link created. Note: ${changedFiles.length} uncommitted change${changedFiles.length > 1 ? "s are" : " is"} not included in the link. Only the repository itself is shared.`,
        10000,
      );
    } else {
      alertStore().showAlert(
        "success",
        "Git repository link created successfully!",
        5000,
      );
    }
  } catch {
    // Still show a success alert even if status check fails
    alertStore().showAlert("success", "Git repository link created!", 5000);
  }
}

/** Helper: Appends currentOpenFile and runFile params, stripping the repo folder prefix when applicable. */
function appendFilePathArgs(
  hashArgs: string[],
  currentOpenFile: string | undefined,
  runFile: string | undefined,
  repoDir: string | null = null,
): void {
  const strip = (p: string) => {
    if (!repoDir) return p;
    const prefix = repoDir + "/";
    return p.startsWith(prefix) ? p.substring(prefix.length) : p;
  };
  if (currentOpenFile && currentOpenFile !== "main.py") {
    hashArgs.push(
      `currentOpenFile=${encodeURIComponent(strip(currentOpenFile))}`,
    );
  }
  if (runFile) {
    hashArgs.push(`runFile=${encodeURIComponent(strip(runFile))}`);
  }
}

/** Helper: Encodes the file system snapshot into the fs param, enforcing the 500 kB size limit. */
async function appendFsData(
  hashArgs: string[],
  currentOpenFile: string | undefined,
  runFile: string | undefined,
): Promise<void> {
  const jsonString = JSON.stringify(await getFileSystemSnapshot());
  console.log(jsonString);
  const MAX_UNCOMPRESSED_SIZE = 500 * 1024; // 500 kB uncompressed limit
  if (jsonString.length > MAX_UNCOMPRESSED_SIZE) {
    alertStore().showAlert(
      "error",
      `Link sharing failed: File system is too large (${(jsonString.length / 1024).toFixed(0)}kB uncompressed). Maximum size is ${MAX_UNCOMPRESSED_SIZE / 1024}kB.`,
      10000,
    );
    throw new Error("File system too large for link sharing");
  }
  hashArgs.push(`fs=${LZString.compressToEncodedURIComponent(jsonString)}`);
  appendFilePathArgs(hashArgs, currentOpenFile, runFile);
}

/** Helper: Appends all non-filesystem config params (device, layout, breakpoints, etc.). */
function appendConfigArgs(hashArgs: string[]): void {
  const filesystemSize = sessionStorage.getItem("filesystemSize");
  if (filesystemSize)
    hashArgs.push(`filesystemSize=${encodeURIComponent(filesystemSize)}`);

  if (deviceStore().currentDeviceName != "-") {
    hashArgs.push(
      `device=${encodeURIComponent(deviceStore().currentDeviceName)}`,
    );
    const playground = simulatorLevelStore().playgroundToURL();
    if (playground)
      hashArgs.push(`playground=${encodeURIComponent(playground)}`);
  }

  const appState = appStateStore();
  if (appState.tutorialSize > 0) {
    hashArgs.push(
      `tutorial_size=${encodeURIComponent(Math.floor(appState.tutorialSize))}`,
    );
  }

  const { layout, errorOutput, execState } = storeToRefs(appState);
  const layoutStr = JSON.stringify(layout.value);
  if (layoutStr !== '["Editor",["Canvas","Console"]]' && layoutStr !== "[]") {
    hashArgs.push(`layout=${encodeURIComponent(layoutStr)}`);
  }

  if (execState.value === "deferred") hashArgs.push(`load_python=false`);
  if (errorOutput.value?.length > 0)
    hashArgs.push(
      `error_messages=${encodeURIComponent(errorOutput.value.join(","))}`,
    );
}

/** Helper: Gets the git repository URL for including in a share link */
function getGitRepoUrlForLink(): string | null {
  return gitStorage.getRepoUrl();
}

// #endregion

// #region Link Loading
/**
 * Loads file system from a share link during page initialization
 * @param config Parsed URL configuration object
 * @returns Updated config object with processed parameters removed
 */
export async function loadFileSystemFromShareLink(
  config: Record<string, any>,
): Promise<Record<string, any>> {
  if ("gitRepo" in config && config.gitRepo) {
    try {
      if ("filesystemSize" in config && config.filesystemSize) {
        const size = Number(config.filesystemSize);
        if (!isNaN(size) && size > 0) {
          sessionStorage.setItem("filesystemSize", String(size));
          appStateStore().filesystemSize = size;
        }
      } else {
        sessionStorage.setItem("filesystemSize", "20");
        appStateStore().filesystemSize = 20;
      }

      await new Promise((resolve) => setTimeout(resolve, 100));
      await loadGitRepoFromLink(config.gitRepo as string);

      delete config.gitRepo;
      delete config.fs;

      if ("currentOpenFile" in config && config.currentOpenFile) {
        sessionStorage.setItem(
          "currentOpenFile",
          config.currentOpenFile as string,
        );
        codeStore().currentOpenFile = config.currentOpenFile as string;
        delete config.currentOpenFile;
      }

      if ("runFile" in config && config.runFile) {
        await setRunFile(config.runFile as string);
        delete config.runFile;
      }

      if ("filesystemSize" in config) {
        delete config.filesystemSize;
      }

      // Other parameters handled by parseUrlConfig in utils.ts
      return config;
    } catch (error) {
      console.error("Failed to load git repository from share link:", error);
      // Continue to try fs loading if git fails
    }
  }

  if ("fs" in config && config.fs) {
    try {
      await decodeFileSystemFromUrl(config.fs as string);

      if ("currentOpenFile" in config && config.currentOpenFile) {
        // Set sessionStorage immediately so Editor.vue onMounted picks it up
        sessionStorage.setItem(
          "currentOpenFile",
          config.currentOpenFile as string,
        );
        codeStore().currentOpenFile = config.currentOpenFile as string;
      }

      if ("runFile" in config && config.runFile) {
        await setRunFile(config.runFile as string);
      }

      // Delete only the fs-specific parameters we've already processed
      // Other parameters (tutorial_size, debug_mode, breakpoints, layout,
      // load_python, error_messages, device, playground) will be handled
      // by parseUrlConfig in utils.ts
      delete config.fs;
      delete config.currentOpenFile;
      delete config.runFile;
      delete config.gitRepo;
    } catch (error) {
      console.error("Failed to load file system from share link:", error);
    }
  }

  return config;
}

// #endregion

// #region Git Import

/**
 * Loads and imports files from a git repository share link (without git tracking)
 * @param gitRepoUrl The git repository URL to import files from
 */
async function loadGitRepoFromLink(gitRepoUrl: string): Promise<void> {
  window.dispatchEvent(new CustomEvent("git-operation-start"));
  try {
    await doGitImport(gitRepoUrl);
    await onGitImportSuccess();
    alertStore().showAlert(
      "success",
      "Files imported successfully from repository!",
      8000,
    );
  } catch (error: any) {
    console.error("Failed to import git repository from link:", error);
    const errorMsg = error instanceof Error ? error.message : String(error);

    if (errorMsg.includes("cancelled by user")) {
      alertStore().showAlert("info", "Import cancelled.", 2000);
      return;
    }

    const is401Error =
      errorMsg.includes("401") ||
      errorMsg.includes("authentication") ||
      errorMsg.includes("Unauthorized");

    if (is401Error) {
      await retryGitImportWithToken(gitRepoUrl);
    } else {
      await restoreDefaultFileSystem();
      alertStore().showAlert("error", `Import failed: ${errorMsg}`, 5000);
      throw error;
    }
  } finally {
    window.dispatchEvent(new CustomEvent("git-operation-end"));
  }
}

/** Executes importFilesFromGitRepo with an optional token, falling back to the stored token. */
async function doGitImport(gitRepoUrl: string, token?: string): Promise<void> {
  const { importFilesFromGitRepo } = await import(
    "./file_system/git/gitOperations"
  );
  const { getGitHubToken } = await import("./file_system/git/gitAuth");
  const fsIsogit = (await import("./file_system/fs_isogit_wrapper")).default;
  const resolvedToken = token ?? getGitHubToken() ?? undefined;

  await importFilesFromGitRepo({
    url: gitRepoUrl,
    fs: fsIsogit,
    auth: resolvedToken ? { token: resolvedToken } : undefined,
    onProgress: (message) => console.log(`Git import: ${message}`),
    singleBranch: true,
    depth: 1,
  });
}

/** Clears OneDrive state and opens the best file after a successful import (mirrors cloneRepo). */
async function onGitImportSuccess(): Promise<void> {
  clearOneDriveStorage();
  try {
    const { findAndOpenFile } = await import(
      "./ui/FileSystem/utils/fileSystemUtils"
    );
    // No run file is picked: it means "run the open file", which is the right
    // default for a freshly imported repository.
    await findAndOpenFile();
  } catch (e) {
    console.warn("Failed to open file after import:", e);
  }
}

/** Prompts for a GitHub PAT and retries the import on 401 errors. */
async function retryGitImportWithToken(gitRepoUrl: string): Promise<void> {
  const { userInputStore } = await import("./ui/UserInput/userInputStore");
  const { saveGitHubToken } = await import("./file_system/git/gitAuth");
  const inputStore = userInputStore();
  try {
    const token = await inputStore.textInput(
      "This appears to be a private repository. Enter your GitHub Personal Access Token (ghp_...):",
      "",
      "string",
    );

    if (!token?.trim()) {
      await restoreDefaultFileSystem();
      alertStore().showAlert(
        "info",
        "Import cancelled: authentication required for private repository.",
        5000,
      );
      return;
    }

    saveGitHubToken(token.trim());
    await doGitImport(gitRepoUrl, token.trim());
    await onGitImportSuccess();
    alertStore().showAlert(
      "success",
      "Private repository files imported successfully!",
    );
  } catch (retryError: any) {
    await restoreDefaultFileSystem();
    alertStore().showAlert(
      "error",
      `Import failed even with token: ${retryError?.message || retryError}`,
      5000,
    );
    throw retryError;
  }
}

/**
 * Restores the file system to default state with an empty main.py
 * Used when git import fails to ensure the user doesn't have an empty workspace
 */
async function restoreDefaultFileSystem(): Promise<void> {
  try {
    const { clearAllFS, addFileFS } = await import("./file_system/fs_main");
    await clearAllFS();
    editorStorage.clearCode();
    await addFileFS("main.py", "");
    editorStorage.setCurrentOpenFile("main.py");
    codeStore().currentOpenFile = "main.py";
    window.dispatchEvent(
      new CustomEvent("open-file-from-fs", { detail: { fileName: "main.py" } }),
    );
  } catch (error) {
    console.error("Failed to restore default file system:", error);
  }
}

// #endregion
