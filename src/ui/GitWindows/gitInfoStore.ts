/**
 * Pinia store for the Git information panel.
 * Holds data shown in the GitInfo dialog (repo URL, token status, change counts)
 * and manages the commit-confirmation dialog used before git push.
 */

import { defineStore } from "pinia";
import { ref } from "vue";

export interface GitInfoData {
  repoDir: string;
  repoUrl: string;
  token: string;
  fullToken?: string; // Full token value, kept for editing/display masking
  lastCloneTime: string;
  lastCommitTime?: string;
  lastCommitMessage?: string;
  newFiles: number;
  modifiedFiles: number;
  deletedFiles: number;
  totalChanges: number;
  changesError?: string;
}

export interface GitChangesData {
  newFiles: string[];
  modifiedFiles: string[];
  deletedFiles: string[];
  totalChanges: number;
  prompt?: string; // Optional custom prompt message
}

export interface GitChangesResult {
  confirmed: boolean;
  commitMessage?: string;
}

/**
 * Store for displaying git repository information and confirming changes
 */
export const gitInfoStore = defineStore("gitInfoStore", () => {
  const gitInfoDialogOpen = ref(false);
  const gitInfoData = ref<GitInfoData | null>(null);

  const gitChangesDialogOpen = ref(false);
  const gitChangesData = ref<GitChangesData | null>(null);
  const commitMessage = ref("");

  let changesConfirmCallback: ((result: GitChangesResult) => void) | undefined;

  /**
   * Open the git info dialog with the provided data
   */
  function showGitInfo(data: GitInfoData) {
    gitInfoData.value = data;
    gitInfoDialogOpen.value = true;
  }

  /**
   * Close the git info dialog
   */
  function closeDialog() {
    gitInfoDialogOpen.value = false;
    gitInfoData.value = null;
  }

  /**
   * Show changes confirmation dialog and return a promise that resolves with user's choice
   */
  function showChangesConfirm(data: GitChangesData): Promise<GitChangesResult> {
    gitChangesData.value = data;
    gitChangesDialogOpen.value = true;
    commitMessage.value = ""; // Reset commit message

    return new Promise((resolve) => {
      changesConfirmCallback = resolve;
    });
  }

  /**
   * User confirmed the changes
   */
  function confirmChanges() {
    gitChangesDialogOpen.value = false;
    const message = commitMessage.value;
    gitChangesData.value = null;
    commitMessage.value = "";
    if (changesConfirmCallback) {
      changesConfirmCallback({ confirmed: true, commitMessage: message });
      changesConfirmCallback = undefined;
    }
  }

  /**
   * User cancelled the changes
   */
  function cancelChanges() {
    gitChangesDialogOpen.value = false;
    gitChangesData.value = null;
    commitMessage.value = "";
    if (changesConfirmCallback) {
      changesConfirmCallback({ confirmed: false });
      changesConfirmCallback = undefined;
    }
  }

  return {
    gitInfoDialogOpen,
    gitInfoData,
    showGitInfo,
    closeDialog,
    gitChangesDialogOpen,
    gitChangesData,
    commitMessage,
    showChangesConfirm,
    confirmChanges,
    cancelChanges,
  };
});
