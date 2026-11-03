/**
 * Session Storage Manager
 *
 * Centralized management of all sessionStorage keys used across the application.
 * Provides type-safe getters/setters and cleanup functions for different provider modes.
 *
 * Key Categories:
 * - Git: Repository state and commit metadata
 * - OneDrive: Folder tracking and snapshot management
 * - Editor: File content and execution state
 * - App: Application session identification
 *
 */

//#region Storage Keys

/**
 * All sessionStorage keys used in the application.
 * Organized by category for easy reference.
 */
export const STORAGE_KEYS = {
  // Git repository state
  GIT_REPO_DIR: "webtiger:git:lastRepoDir",
  GIT_REPO_URL: "webtiger:git:lastRepoUrl",
  GIT_CLONE_TIME: "webtiger:git:lastCloneTime",
  GIT_COMMIT_TIME: "webtiger:git:lastCommitTime",
  GIT_COMMIT_MESSAGE: "webtiger:git:lastCommitMessage",
  GIT_CREDS_PREFIX: "webtiger:git:creds:", // Prefix for credential storage

  // OneDrive folder tracking
  ONEDRIVE_FOLDER: "webtiger:onedrive:folder",
  ONEDRIVE_SNAPSHOT: "webtiger:onedrive:snapshot",

  // Editor state (managed by codeStore - included here for reference)
  EDITOR_CURRENT_OPEN_FILE: "currentOpenFile",
  EDITOR_CODE: "code",
  EDITOR_RUN_CODE: "runCode",
  EDITOR_RUN_FILE: "runFile",

  // Application session
  APP_SESSION_ID: "WTPsessionID",
} as const;

//#endregion
//#region Git Storage

/**
 * Git repository information stored in sessionStorage
 */
export interface GitRepoInfo {
  dir: string;
  url: string;
  cloneTime: string;
}

/**
 * Git commit information stored in sessionStorage
 */
export interface GitCommitInfo {
  commitTime: string;
  commitMessage: string;
}

/**
 * Git-related sessionStorage operations
 */
export const gitStorage = {
  /**
   * Get repository directory
   */
  getRepoDir(): string | null {
    return sessionStorage.getItem(STORAGE_KEYS.GIT_REPO_DIR);
  },

  /**
   * Get repository URL
   */
  getRepoUrl(): string | null {
    return sessionStorage.getItem(STORAGE_KEYS.GIT_REPO_URL);
  },

  /**
   * Get clone time
   */
  getCloneTime(): string | null {
    return sessionStorage.getItem(STORAGE_KEYS.GIT_CLONE_TIME);
  },

  /**
   * Get commit time
   */
  getCommitTime(): string | null {
    return sessionStorage.getItem(STORAGE_KEYS.GIT_COMMIT_TIME);
  },

  /**
   * Get commit message
   */
  getCommitMessage(): string | null {
    return sessionStorage.getItem(STORAGE_KEYS.GIT_COMMIT_MESSAGE);
  },

  /**
   * Get all repository info
   */
  getRepoInfo(): GitRepoInfo | null {
    const dir = this.getRepoDir();
    const url = this.getRepoUrl();
    const cloneTime = this.getCloneTime();

    if (!dir) return null;

    return {
      dir,
      url: url || "Unknown",
      cloneTime: cloneTime || "Unknown",
    };
  },

  /**
   * Get all commit info
   */
  getCommitInfo(): GitCommitInfo | null {
    const commitTime = this.getCommitTime();
    const commitMessage = this.getCommitMessage();

    if (!commitTime || !commitMessage) return null;

    return { commitTime, commitMessage };
  },

  /**
   * Set repository info (directory, URL, and clone time)
   */
  setRepoInfo(info: GitRepoInfo): void {
    try {
      sessionStorage.setItem(STORAGE_KEYS.GIT_REPO_DIR, info.dir);
      sessionStorage.setItem(STORAGE_KEYS.GIT_REPO_URL, info.url);
      sessionStorage.setItem(STORAGE_KEYS.GIT_CLONE_TIME, info.cloneTime);
      console.log(
        `[SessionStorage] Saved Git repository info: ${info.dir}, ${info.url}`,
      );

      // Dispatch storage event for reactive updates
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STORAGE_KEYS.GIT_REPO_DIR,
          newValue: info.dir,
          storageArea: sessionStorage,
        }),
      );
    } catch (e) {
      console.warn("[SessionStorage] Failed to save Git repository info:", e);
    }
  },

  /**
   * Set commit info (commit time and message)
   */
  setCommitInfo(info: GitCommitInfo): void {
    try {
      sessionStorage.setItem(STORAGE_KEYS.GIT_COMMIT_TIME, info.commitTime);
      sessionStorage.setItem(
        STORAGE_KEYS.GIT_COMMIT_MESSAGE,
        info.commitMessage,
      );
      console.log(`[SessionStorage] Saved Git commit info: ${info.commitTime}`);
    } catch (e) {
      console.warn("[SessionStorage] Failed to save Git commit info:", e);
    }
  },

  /**
   * Check if a Git repository exists in sessionStorage
   */
  hasRepo(): boolean {
    return !!this.getRepoDir();
  },
};

/**
 * Clear all Git-related sessionStorage entries
 */
export function clearGitStorage(): void {
  sessionStorage.removeItem(STORAGE_KEYS.GIT_REPO_DIR);
  sessionStorage.removeItem(STORAGE_KEYS.GIT_REPO_URL);
  sessionStorage.removeItem(STORAGE_KEYS.GIT_CLONE_TIME);
  sessionStorage.removeItem(STORAGE_KEYS.GIT_COMMIT_TIME);
  sessionStorage.removeItem(STORAGE_KEYS.GIT_COMMIT_MESSAGE);

  console.log("[SessionStorage] Cleared all Git storage");

  // Dispatch storage event for reactive updates
  window.dispatchEvent(
    new StorageEvent("storage", {
      key: STORAGE_KEYS.GIT_REPO_DIR,
      newValue: null,
      storageArea: sessionStorage,
    }),
  );
}

//#endregion
//#region OneDrive Storage

/**
 * OneDrive folder metadata stored in sessionStorage
 */
export interface OneDriveFolderMetadata {
  name: string;
  oneDrivePath?: string;
  /** Direct web URL returned by the Graph API for opening the folder on onedrive.live.com */
  webUrl?: string;
}

/**
 * OneDrive-related sessionStorage operations
 */
export const oneDriveStorage = {
  /**
   * Get OneDrive folder metadata
   */
  getFolder(): OneDriveFolderMetadata | null {
    const folderJson = sessionStorage.getItem(STORAGE_KEYS.ONEDRIVE_FOLDER);
    if (!folderJson) return null;

    try {
      return JSON.parse(folderJson) as OneDriveFolderMetadata;
    } catch (e) {
      console.warn("[SessionStorage] Failed to parse OneDrive folder:", e);
      return null;
    }
  },

  /**
   * Set OneDrive folder metadata
   */
  setFolder(folder: OneDriveFolderMetadata): void {
    try {
      sessionStorage.setItem(
        STORAGE_KEYS.ONEDRIVE_FOLDER,
        JSON.stringify(folder),
      );
      console.log(
        `[SessionStorage] Saved OneDrive folder: ${folder.name} (path: ${folder.oneDrivePath || "root"})`,
      );
    } catch (e) {
      console.warn("[SessionStorage] Failed to save OneDrive folder:", e);
    }
  },

  /**
   * Get OneDrive snapshot data
   */
  getSnapshot(): string | null {
    return sessionStorage.getItem(STORAGE_KEYS.ONEDRIVE_SNAPSHOT);
  },

  /**
   * Set OneDrive snapshot data
   */
  setSnapshot(snapshot: string): void {
    try {
      sessionStorage.setItem(STORAGE_KEYS.ONEDRIVE_SNAPSHOT, snapshot);
      console.log("[SessionStorage] Saved OneDrive snapshot");
    } catch (e) {
      console.warn("[SessionStorage] Failed to save OneDrive snapshot:", e);
    }
  },

  /**
   * Check if an OneDrive folder exists in sessionStorage
   */
  hasFolder(): boolean {
    return !!this.getFolder();
  },
};

/**
 * Clear all OneDrive-related sessionStorage entries
 */
export function clearOneDriveStorage(): void {
  sessionStorage.removeItem(STORAGE_KEYS.ONEDRIVE_FOLDER);
  sessionStorage.removeItem(STORAGE_KEYS.ONEDRIVE_SNAPSHOT);

  console.log("[SessionStorage] Cleared all OneDrive storage");
}

//#endregion
//#region Provider Mode Management

/**
 * Clear storage for all providers except the specified one.
 * Used when switching between filesystem/Git/OneDrive modes.
 *
 * @param activeProvider - The provider to keep ('filesystem', 'git', or 'onedrive')
 */
export function clearInactiveProviderStorage(
  activeProvider: "local" | "filesystem" | "git" | "onedrive",
): void {
  switch (activeProvider) {
    case "git":
      // Keep Git storage, clear OneDrive
      clearOneDriveStorage();
      console.log(
        "[SessionStorage] Switched to Git mode - cleared OneDrive storage",
      );
      break;

    case "onedrive":
      // Keep OneDrive storage, clear Git
      clearGitStorage();
      console.log(
        "[SessionStorage] Switched to OneDrive mode - cleared Git storage",
      );
      break;

    case "filesystem":
      // Clear both Git and OneDrive
      clearGitStorage();
      clearOneDriveStorage();
      console.log(
        "[SessionStorage] Switched to filesystem mode - cleared all provider storage",
      );
      break;

    case "local":
      // nothing to do here
      break;
  }
}

/**
 * Clear all provider-related storage (Git and OneDrive).
 * Used when restoring default filesystem state.
 */
export function clearAllProviderStorage(): void {
  clearGitStorage();
  clearOneDriveStorage();
  console.log("[SessionStorage] Cleared all provider storage");
}

//#endregion
//#region Editor Storage (Reference Only)

/**
 * Editor-related sessionStorage operations.
 *
 * NOTE: These are primarily managed by codeStore.ts.
 * This section is provided for reference and for cases where
 * direct sessionStorage access is needed outside the store.
 */
export const editorStorage = {
  /**
   * Get current open file
   */
  getCurrentOpenFile(): string | null {
    return sessionStorage.getItem(STORAGE_KEYS.EDITOR_CURRENT_OPEN_FILE);
  },

  /**
   * Set current open file
   */
  setCurrentOpenFile(fileName: string): void {
    sessionStorage.setItem(STORAGE_KEYS.EDITOR_CURRENT_OPEN_FILE, fileName);
  },

  /**
   * Get editor code content
   */
  getCode(): string | null {
    return sessionStorage.getItem(STORAGE_KEYS.EDITOR_CODE);
  },

  /**
   * Clear editor code content
   */
  clearCode(): void {
    sessionStorage.removeItem(STORAGE_KEYS.EDITOR_CODE);
  },

  /**
   * Get run code content
   */
  getRunCode(): string | null {
    return sessionStorage.getItem(STORAGE_KEYS.EDITOR_RUN_CODE);
  },

  /**
   * Clear run code content
   */
  clearRunCode(): void {
    sessionStorage.removeItem(STORAGE_KEYS.EDITOR_RUN_CODE);
  },
};

//#endregion
