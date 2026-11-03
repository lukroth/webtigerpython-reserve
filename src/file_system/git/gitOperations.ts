/**
 * Git Operations Module
 *
 * Provides git workflow support for the in-browser IDE using isomorphic-git.
 *
 * Key Features:
 * - Repository cloning with authentication, progress tracking, and conflict detection
 * - File import from git repos without git tracking (used for link sharing)
 * - Commit operations with automatic file staging and change detection
 * - Push operations with token-based authentication (PAT or OAuth)
 * - Repository deletion with workspace reset
 * - Session storage tracking for repository and commit metadata
 * - CORS proxy selection based on repository host
 */

import { findAndSetRunFile } from "../../ui/FileSystem/composables/useFileSystemState";
import {
  clearGitStorage,
  editorStorage,
  gitStorage,
} from "../sessionStorageManager";

//#region Cloning

export interface CloneRepoOptions {
  url: string;
  dir?: string;
  fs?: any;
  auth?: { token?: string; username?: string; password?: string };
  onProgress?: (message: string) => void;
  singleBranch?: boolean;
  depth?: number;
  branch?: string;
  onConfirm?: (message: string) => Promise<boolean>;
}

/**
 * Clone a git repository with full setup including directory creation,
 * HEAD snapshot, and session storage tracking.
 *
 * @param options - Clone options including URL, directory, auth, and progress callback
 * @returns Object containing the final directory and URL
 */
export async function cloneRepo(
  options: CloneRepoOptions,
): Promise<{ dir: string; url: string }> {
  // Normalize URL
  let url = options.url.trim();
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = "https://" + url;
  }

  // Determine directory name from URL if not provided
  const dir = options.dir || repoNameFromUrl(url) || "repo";

  if (options.onProgress) options.onProgress("Starting clone...");

  // Import dependencies
  // Check if user has cloned before
  const repoInfo = gitStorage.getRepoInfo();
  const existingRepoDir = repoInfo?.dir;
  const existingRepoUrl = repoInfo?.url;

  if (existingRepoDir && existingRepoUrl) {
    // User has cloned before - check if it's the same repo
    const isSameRepo = existingRepoUrl === url || existingRepoDir === dir;

    if (isSameRepo) {
      // Cloning the same repo - check for uncommitted changes
      try {
        const { statusMatrix: getStatusMatrix } = await import(
          "./gitStatusMatrix"
        );
        const matrix = await getStatusMatrix({ dir: existingRepoDir });
        const hasChanges = matrix.some(
          ([_, headStatus, workdirStatus]) => headStatus !== workdirStatus,
        );

        if (hasChanges) {
          const message =
            "You have uncommitted changes in this repository. Cloning again will discard all your local changes and reset the repository to the remote state. Do you want to continue?";
          if (options.onConfirm) {
            const confirmed = await options.onConfirm(message);
            if (!confirmed) {
              throw new Error("Clone cancelled by user");
            }
          }
        } else {
          // No changes - skip cloning as repo is already up to date
          if (options.onProgress) {
            options.onProgress(
              "Repository is already up to date. Skipping clone.",
            );
          }
          console.log("Clone skipped: repository is already up to date");
          return { dir: existingRepoDir, url: existingRepoUrl };
        }
      } catch (e: any) {
        // If user cancelled, re-throw the error
        if (e?.message === "Clone cancelled by user") {
          throw e;
        }
        // If we can't check status (repo might be corrupted), proceed with warning
        const message =
          "This will reset your repository to the latest remote state. Any uncommitted changes will be lost. Do you want to continue?";
        if (options.onConfirm) {
          const confirmed = await options.onConfirm(message);
          if (!confirmed) {
            throw new Error("Clone cancelled by user");
          }
        }
      }
    } else {
      // Cloning a different repo - warn about deleting all files
      const message =
        "Cloning a new repository will delete ALL current files in your workspace, including the existing repository and any uncommitted changes. Do you want to continue?";
      if (options.onConfirm) {
        const confirmed = await options.onConfirm(message);
        if (!confirmed) {
          throw new Error("Clone cancelled by user");
        }
      }
    }
  } else {
    // First time cloning - check if workspace is empty or trivial
    const { isWorkspaceEmpty } = await import("../fs_main");
    const isEmpty = await isWorkspaceEmpty();

    if (!isEmpty) {
      // Warn about deleting existing files
      const message =
        "Cloning a repository will delete ALL current files in your workspace. This action cannot be undone. Do you want to continue?";
      if (options.onConfirm) {
        const confirmed = await options.onConfirm(message);
        if (!confirmed) {
          throw new Error("Clone cancelled by user");
        }
      }
    }
  }

  const git = await import("isomorphic-git");
  const http = await import("isomorphic-git/http/web");
  const fsToUse = options.fs || (await import("../fs_isogit_wrapper")).default;

  // Build authentication handler
  let onAuth: any = undefined;
  if (options.auth) {
    if (options.auth.token) {
      onAuth = () => ({ username: options.auth!.token });
    } else if (options.auth.username) {
      onAuth = () => ({
        username: options.auth!.username || "",
        password: options.auth!.password || "",
      });
    }
  }

  // Build progress handler
  const onProgress = options.onProgress
    ? (p: any) => {
        const message = `${p.phase || "progress"} ${p.loaded || ""}/${p.total || ""} ${p.message || ""}`;
        options.onProgress!(message);
      }
    : undefined;

  // Clear workspace now — postponed until here so files remain available if the user cancels before.
  if (options.onProgress) options.onProgress("Clearing workspace...");
  try {
    const { clearAllFS } = await import("../fs_main");
    await clearAllFS();
  } catch (e) {
    console.warn("Failed to clear workspace:", e);
  }

  // Execute the clone
  try {
    await git.clone({
      fs: fsToUse,
      http,
      dir,
      url,
      singleBranch: !!options.singleBranch,
      depth: options.depth,
      onProgress,
      onAuth,
      ref: options.branch,
      corsProxy: chooseCorsProxy(url),
    });
  } catch (err: any) {
    throw new Error(
      `git clone failed: ${err && err.message ? err.message : err}`,
    );
  }

  // Post-clone setup: ensure directories exist in filesystem database
  // Mark the cloned directory as a git repository
  await ensureDirs(dir, true);

  // Verify HEAD exists and is readable after clone
  if (options.onProgress)
    options.onProgress("Verifying repository structure...");
  try {
    const git = await import("isomorphic-git");
    const headRef = await git.resolveRef({ fs: fsToUse, dir, ref: "HEAD" });
    console.log(`Repository HEAD verified: ${headRef}`);
  } catch (headError: any) {
    console.error("HEAD verification failed after clone:", headError);
    // Try to check if .git/HEAD file exists
    try {
      const headPath = `${dir}/.git/HEAD`;
      await fsToUse.promises.readFile(headPath, "utf8");
      console.log(
        "HEAD file exists but can't be resolved - possible corruption",
      );
    } catch (fileError) {
      console.error(".git/HEAD file is missing:", fileError);
    }
    throw new Error(
      `Repository clone completed but HEAD verification failed: ${headError.message}. The repository may be corrupted.`,
    );
  }

  // Snapshot HEAD state for change tracking
  if (options.onProgress)
    options.onProgress("Snapshotting repository state...");
  try {
    const { snapshotHeadFS } = await import("./gitHeadTracker");
    await snapshotHeadFS(dir);
  } catch (e) {
    console.warn("Failed to snapshot HEAD state:", e);
  }

  // Save repository info to sessionStorage
  saveRepoInfo(dir, url);

  // Open a file from the cloned repository and set run file
  try {
    const { findAndOpenFile } = await import(
      "../../ui/FileSystem/utils/fileSystemUtils"
    );

    // Find and set the best run file from imported files
    await findAndSetRunFile();

    if (options.onProgress) {
      options.onProgress("Opening file...");
    }

    // Open the best file (auto-selected by findAndOpenFile)
    await findAndOpenFile();
  } catch (e) {
    console.warn("Failed to open a file from the cloned repository:", e);
  }

  return { dir, url };
}

/**
 * Import files from a git repository without setting up git tracking.
 * This is useful for link sharing where we just want to download files from a repo
 * without connecting it as a git repository in the application.
 *
 * @param options - Clone options (same as cloneRepo but without onConfirm)
 * @returns Object containing the final directory and URL
 */
export async function importFilesFromGitRepo(
  options: Omit<CloneRepoOptions, "onConfirm">,
): Promise<{ dir: string; url: string }> {
  // Normalize URL
  let url = options.url.trim();
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = "https://" + url;
  }

  // Use a temporary directory name for cloning
  const tempDir = "__temp_git_clone__";
  const finalDir = options.dir || ""; // Import files to root by default, not under repo folder

  if (options.onProgress) options.onProgress("Starting import...");

  // Import dependencies
  const git = await import("isomorphic-git");
  const http = await import("isomorphic-git/http/web");
  const fsToUse = options.fs || (await import("../fs_isogit_wrapper")).default;

  // Clear entire filesystem first (no confirmation needed for link imports)
  if (options.onProgress) options.onProgress("Clearing workspace...");
  try {
    const { clearAllFS } = await import("../fs_main");
    await clearAllFS();
  } catch (e) {
    console.warn("Failed to clear filesystem:", e);
  }

  // Build authentication handler
  let onAuth: any = undefined;
  if (options.auth) {
    if (options.auth.token) {
      onAuth = () => ({ username: options.auth!.token });
    } else if (options.auth.username) {
      onAuth = () => ({
        username: options.auth!.username,
        password: options.auth!.password,
      });
    }
  }

  // Build progress handler
  const onProgress = options.onProgress
    ? (p: any) => {
        const message = `${p.phase || "progress"} ${p.loaded || ""}/${p.total || ""} ${p.message || ""}`;
        options.onProgress!(message);
      }
    : undefined;

  // Clone to temporary directory
  try {
    await git.clone({
      fs: fsToUse,
      http,
      dir: tempDir,
      url,
      singleBranch: !!options.singleBranch,
      depth: options.depth || 1, // Shallow clone by default for imports
      onProgress,
      onAuth,
      ref: options.branch,
      corsProxy: chooseCorsProxy(url),
    });
  } catch (err: any) {
    throw new Error(
      `git import failed: ${err && err.message ? err.message : err}`,
    );
  }

  if (options.onProgress) options.onProgress("Extracting files...");

  // Copy files from temp directory to final location (excluding .git)
  const { getAllFilePathsFS, readFileFS, addFileFS } = await import(
    "../fs_main"
  );
  const { files: allFiles } = await getAllFilePathsFS();

  // Filter to only get files from the temp directory
  const tempDirPrefix = `${tempDir}/`;
  const files = allFiles.filter((file) => file.startsWith(tempDirPrefix));

  for (const file of files) {
    // Get the relative path within the temp directory
    const relativePath = file.substring(tempDirPrefix.length);

    // Skip .git directory and its contents
    if (relativePath.startsWith(".git/") || relativePath === ".git") {
      continue;
    }

    try {
      const fileData = await readFileFS(file, "bytes");
      const targetPath = finalDir
        ? `${finalDir}/${relativePath}`
        : relativePath;

      // Ensure parent directories exist using the helper function
      const directoryPath = targetPath.includes("/")
        ? targetPath.substring(0, targetPath.lastIndexOf("/"))
        : "";

      if (directoryPath) {
        await ensureDirs(directoryPath, false);
      }

      await addFileFS(targetPath, fileData.blob!, false);
    } catch (e) {
      console.warn(`Failed to copy file ${file}:`, e);
    }
  }

  // Delete the temporary clone directory
  if (options.onProgress) options.onProgress("Cleaning up...");
  try {
    const { removeDirectoryFS } = await import("../fs_main");
    await removeDirectoryFS(tempDir, true);
  } catch (e) {
    console.warn("Failed to delete temporary clone directory:", e);
  }

  // Trigger file system update once after all files are copied
  const { triggerFileSystemUpdate } = await import("../fs_main");
  triggerFileSystemUpdate();

  // DO NOT save repository info to sessionStorage - this is not a git repo anymore!
  // DO NOT snapshot HEAD - we don't want git tracking!

  if (options.onProgress) options.onProgress("Import completed!");

  return { dir: finalDir, url };
}

//#endregion
//#region Commit and Pushing

export interface CommitChangesOptions {
  fs?: any;
  author?: { name: string; email: string };
  onShowChanges?: (changes: {
    newFiles: string[];
    modifiedFiles: string[];
    deletedFiles: string[];
    totalChanges: number;
  }) => Promise<{ confirmed: boolean; commitMessage?: string }>;
  onProgress?: (stage: string, percentage: number) => void;
}

export interface PushChangesOptions {
  fs?: any;
  onGetToken?: () => Promise<string | null>;
  onProgress?: (stage: string, percentage: number) => void;
}

/**
 * Commit all changes in the repository with staging
 */
export async function commitChanges(
  options: CommitChangesOptions = {},
): Promise<{ sha: string; message: string }> {
  const lastRepoDir = gitStorage.getRepoDir();

  if (!lastRepoDir) {
    throw new Error(
      "No repository available. Please clone a repository first.",
    );
  }

  const git = await import("isomorphic-git");
  const fsToUse = options.fs || (await import("../fs_isogit_wrapper")).default;

  // Autosave currently open editor file
  try {
    const { codeStore } = await import("../../ui/Editor/codeStore");
    const store = codeStore();

    if (store.code && store.currentOpenFile) {
      await fsToUse.promises.writeFile(store.currentOpenFile, store.code);
    }
  } catch (error) {
    console.warn("Failed to autosave open file before commit:", error);
  }

  // Discover and categorize changed files
  const {
    statusMatrix: getStatusMatrix,
    getNewFiles,
    getModifiedFiles,
    getDeletedFiles,
  } = await import("./gitStatusMatrix");
  const matrix = await getStatusMatrix({ dir: lastRepoDir });
  const changedFiles = matrix.filter(
    ([_, headStatus, workdirStatus]) => headStatus !== workdirStatus,
  );

  if (changedFiles.length === 0) {
    throw new Error("No changes to commit.");
  }

  const newFiles = getNewFiles(matrix);
  const modifiedFiles = getModifiedFiles(matrix);
  const deletedFiles = getDeletedFiles(matrix);

  // Show confirmation dialog if handler provided
  let commitMsg = "Commit from WTP user without any message";
  if (options.onShowChanges) {
    const result = await options.onShowChanges({
      newFiles,
      modifiedFiles,
      deletedFiles,
      totalChanges: changedFiles.length,
    });

    if (!result.confirmed) {
      throw new Error("Commit cancelled.");
    }

    commitMsg = result.commitMessage?.trim() || commitMsg;
  }

  // Start showing progress only after user confirms
  options.onProgress?.("Staging files...", 50);

  // Stage and remove files
  for (const filepath of newFiles.concat(modifiedFiles)) {
    try {
      await git.add({ fs: fsToUse, dir: lastRepoDir, filepath });
    } catch (e: any) {
      console.warn(`Failed to stage file ${filepath}:`, e);
    }
  }

  for (const filepath of deletedFiles) {
    try {
      await git.remove({ fs: fsToUse, dir: lastRepoDir, filepath });
    } catch (e: any) {
      console.warn(`Failed to remove file ${filepath}:`, e);
    }
  }

  options.onProgress?.("Creating commit...", 70);

  // Verify HEAD exists before attempting commit
  try {
    await git.resolveRef({ fs: fsToUse, dir: lastRepoDir, ref: "HEAD" });
  } catch (headError: any) {
    console.error("HEAD resolution failed:", headError);

    // Try to get current branch and check if it exists
    try {
      const currentBranch = await git.currentBranch({
        fs: fsToUse,
        dir: lastRepoDir,
        fullname: false,
      });

      if (!currentBranch) {
        throw new Error(
          "Repository HEAD is not properly initialized. The repository may be corrupted. Try re-cloning the repository.",
        );
      }

      // Try to resolve the branch ref
      await git.resolveRef({
        fs: fsToUse,
        dir: lastRepoDir,
        ref: currentBranch,
      });
    } catch (branchError: any) {
      console.error("Branch resolution failed:", branchError);
      throw new Error(
        `Repository HEAD is corrupted (${headError.message}). The repository needs to be re-cloned to fix this issue.`,
      );
    }
  }

  // Commit changes
  const author = options.author || {
    name: "WTP Website",
    email: "noreply@webtiger.local",
  };

  const sha = await git.commit({
    fs: fsToUse,
    dir: lastRepoDir,
    author,
    message: commitMsg,
  });

  saveCommitInfo(new Date().toLocaleString(), commitMsg);

  options.onProgress?.("Commit created successfully", 80);

  return { sha, message: commitMsg };
}

/**
 * Push committed changes to remote repository
 */
export async function pushChanges(
  options: PushChangesOptions = {},
): Promise<{ branch: string }> {
  const lastRepoDir = gitStorage.getRepoDir();

  if (!lastRepoDir) {
    throw new Error(
      "No repository available. Please clone a repository first.",
    );
  }

  options.onProgress?.("Preparing to push...", 85);

  const git = await import("isomorphic-git");
  const http = await import("isomorphic-git/http/web");
  const fsToUse = options.fs || (await import("../fs_isogit_wrapper")).default;

  // Get token (OAuth or PAT)
  const { getGitHubToken, saveGitHubToken } = await import("./gitAuth");
  let token = getGitHubToken();

  if (!token && options.onGetToken) {
    const newToken = await options.onGetToken();
    if (!newToken?.trim()) {
      throw new Error("Push cancelled: No token provided");
    }
    token = newToken.trim();
    saveGitHubToken(token);
  }

  if (!token) {
    throw new Error("No authentication token available for push");
  }

  // Determine current branch
  let branch = "main";
  try {
    const current = await git.currentBranch({
      fs: fsToUse,
      dir: lastRepoDir,
      fullname: false,
    });
    if (current) branch = current as string;
  } catch (e) {
    // Fallback to main
  }

  options.onProgress?.("Pushing to remote...", 90);

  // Build onAuth handler
  const onAuth = () => ({ username: token });

  // Push to remote (Do NOT use corsProxy - it causes HTTP 500 errors)
  await git.push({
    fs: fsToUse,
    http,
    dir: lastRepoDir,
    remote: "origin",
    ref: branch,
    onAuth,
  });

  options.onProgress?.("Updating repository state...", 95);

  // Update HEAD snapshot
  try {
    const { snapshotHeadFS } = await import("./gitHeadTracker");
    await snapshotHeadFS(lastRepoDir);
  } catch (e) {
    console.warn("Failed to snapshot HEAD state:", e);
  }

  options.onProgress?.("Push completed successfully", 100);

  return { branch };
}

/**
 * Execute a complete git commit and push operation
 */
export async function executeCommitAndPush(
  options: CommitChangesOptions & PushChangesOptions = {},
): Promise<void> {
  const { sha, message } = await commitChanges(options);
  const { branch } = await pushChanges(options);
  console.log(`Successfully pushed commit ${sha.substring(0, 7)} to ${branch}`);
}

//#endregion
//#region Session Storage for Repo Info

/**
 * Save commit info to sessionStorage
 */
export function saveCommitInfo(
  commitTime: string,
  commitMessage: string,
): void {
  gitStorage.setCommitInfo({ commitTime, commitMessage });
}

/**
 * Save repository info to sessionStorage
 */
export function saveRepoInfo(dir: string, url: string): void {
  const now = new Date().toISOString();
  gitStorage.setRepoInfo({ dir, url, cloneTime: now });
}

/**
 * Check if a Git repository is available in sessionStorage
 */
export function checkGitRepo(): boolean {
  return gitStorage.hasRepo();
}

//#endregion
//#region Repo Deletion

/**
 * Delete a git repository.
 *
 * Clears the entire workspace (the repo IS the workspace in this app) and
 * resets the editor to an empty main.py.
 *
 * @param repoPath - Path of the repository folder (used for logging only;
 *   actual deletion is done by clearAllFS which wipes the whole workspace).
 */
export async function deleteRepository(repoPath: string): Promise<void> {
  const { alertStore } = await import("../../ui/Alerts/alertStore");
  const { userInputStore } = await import("../../ui/UserInput/userInputStore");

  const alerts = alertStore();
  const inputStore = userInputStore();

  try {
    let confirmation: string;
    try {
      confirmation = await inputStore.textInput(
        "Are you sure you want to remove this Git repository? This will remove ALL files in the workspace. This action cannot be undone.",
        "yes/no",
        "bool",
      );
    } catch {
      // User cancelled the dialog — treat as "not confirmed"
      return;
    }

    const confirmed = ["yes", "y", "true", "1"].includes(
      confirmation.toLowerCase().trim(),
    );

    if (!confirmed) {
      return;
    }

    try {
      const { clearAllFS, addFileFS } = await import("../fs_main");

      try {
        const { deleteHeadSnapshotFS } = await import("./gitHeadTracker");
        await deleteHeadSnapshotFS(repoPath);
      } catch (e) {
        console.warn("Failed to delete HEAD snapshot:", e);
      }

      await clearAllFS();
      editorStorage.clearCode();

      await addFileFS("main.py", "");
      await findAndSetRunFile();

      window.dispatchEvent(
        new CustomEvent("open-file-from-fs", {
          detail: { fileName: "main.py" },
        }),
      );

      // Clear git session storage only after files are successfully reset
      clearGitStorage();

      console.log(`Repository ${repoPath} deleted and workspace reset.`);
      alerts.showAlert("success", "Repository deleted successfully.");
    } catch (e: any) {
      console.warn("Failed to clear files during repository deletion:", e);
      alerts.showAlert(
        "error",
        `Failed to delete repository: ${e?.message || e}`,
        5000,
      );
    }
  } catch (error: any) {
    console.error("Failed to delete repository:", error);
    alerts.showAlert(
      "error",
      `Failed to delete repository: ${error?.message || error}`,
      5000,
    );
  }
}

//#endregion
//#region CORS Proxy

/**
 * Choose appropriate CORS proxy based on URL
 * (since for now we only support GitHub, this is not really doing much - but it sets us up for easily adding more proxies in the future if needed).
 */
export function chooseCorsProxy(url: string): string | undefined {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (host.includes("github.com")) return "https://cors.isomorphic-git.org";
    if (host.includes("gitlab.com")) return "https://cors.isomorphic-git.org";
    return undefined;
  } catch (e) {
    const lower = url.toLowerCase();
    if (lower.includes("github.com")) return "https://cors.isomorphic-git.org";
    return undefined;
  }
}

//#endregion
//#region Helper functions

/**
 * Extract repository name from URL
 */
export function repoNameFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    let name = parts[parts.length - 1] || parts[parts.length - 2] || "repo";
    name = name.replace(/\.git$/i, "");
    return name;
  } catch (e) {
    const parts = url.split("/").filter(Boolean);
    let last = parts[parts.length - 1] || "repo";
    last = last.replace(/\.git$/i, "");
    if (last.includes(":")) last = last.split(":").pop() || last;
    return last;
  }
}

/**
 * Ensure all parent directories exist in the filesystem
 * @param path - Directory path to create
 * @param isRepoRoot - Whether this is the root directory of a git repository
 */
async function ensureDirs(path: string, isRepoRoot: boolean = false) {
  if (!path) return;

  const { createDirectoryFS } = await import("../fs_main");

  const parts = path
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .filter(Boolean);
  let current = "";

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    current = current ? `${current}/${p}` : p;
    // Mark the final directory as a git repo if this is the repo root
    const isGitRepo = isRepoRoot && i === parts.length - 1;
    await createDirectoryFS(current, false, isGitRepo);
  }
}

//#endregion
