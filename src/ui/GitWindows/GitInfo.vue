<template>
  <v-dialog
    v-model="gitInfoStore.gitInfoDialogOpen"
    max-width="600px"
    @click:outside="handleDialogClose"
  >
    <v-card>
      <v-card-title class="text-h5 d-flex align-center">
        <v-icon class="mr-2">mdi-source-branch</v-icon>
        {{ $t("git-window.info-title") }}
      </v-card-title>

      <v-card-text v-if="gitInfoStore.gitInfoData" class="pt-4">
        <v-list density="compact">
          <!-- Repository Directory -->
          <v-list-item v-if="hasRepository">
            <template v-slot:prepend>
              <v-icon size="small">mdi-folder</v-icon>
            </template>
            <v-list-item-subtitle class="text-caption"
              >Repository</v-list-item-subtitle
            >
            <v-list-item-title class="font-weight-medium">
              {{ gitInfoStore.gitInfoData.repoDir }}
            </v-list-item-title>
          </v-list-item>

          <!-- No Repository Message -->
          <v-list-item v-else>
            <template v-slot:prepend>
              <v-icon size="small" color="info">mdi-information</v-icon>
            </template>
            <v-list-item-title class="font-weight-medium text-info">
              {{ gitInfoStore.gitInfoData.repoDir }}
            </v-list-item-title>
            <v-list-item-subtitle class="text-caption mt-1">
              {{ $t("git-window.no-repo-hint") }}
            </v-list-item-subtitle>
          </v-list-item>

          <v-divider class="my-2"></v-divider>

          <!-- Remote URL -->
          <v-list-item
            v-if="hasRepository"
            @click="openRemoteUrl"
            class="clickable-item"
            :disabled="!gitInfoStore.gitInfoData.repoUrl"
          >
            <template v-slot:prepend>
              <v-icon size="small">mdi-link</v-icon>
            </template>
            <v-list-item-subtitle class="text-caption">{{
              $t("git-window.remote-url")
            }}</v-list-item-subtitle>
            <v-list-item-title class="font-weight-medium text-break">
              {{ gitInfoStore.gitInfoData.repoUrl || "Unknown" }}
            </v-list-item-title>
          </v-list-item>

          <v-divider v-if="hasRepository" class="my-2"></v-divider>

          <!-- Token Status -->
          <v-list-item>
            <template v-slot:prepend>
              <v-icon size="small">mdi-key</v-icon>
            </template>
            <v-list-item-subtitle class="text-caption">{{
              $t("git-window.token")
            }}</v-list-item-subtitle>

            <div
              v-if="!isEditingToken"
              class="d-flex align-center justify-space-between w-100"
              :class="{
                'token-clickable': !gitInfoStore.gitInfoData.fullToken,
              }"
              @click="
                !gitInfoStore.gitInfoData.fullToken
                  ? startEditingToken()
                  : undefined
              "
            >
              <v-list-item-title class="font-weight-medium token-display">
                <span
                  :class="
                    gitInfoStore.gitInfoData.token === 'Not configured'
                      ? 'text-warning'
                      : ''
                  "
                >
                  {{ gitInfoStore.gitInfoData.token }}
                </span>
              </v-list-item-title>

              <div class="d-flex gap-1">
                <v-btn
                  size="small"
                  variant="text"
                  icon
                  @click="startEditingToken"
                  :title="$t('git-window.edit-token')"
                >
                  <v-icon size="medium">mdi-pencil</v-icon>
                </v-btn>
                <v-btn
                  v-if="gitInfoStore.gitInfoData.fullToken"
                  size="small"
                  variant="text"
                  icon
                  @click="deleteToken"
                  :title="$t('git-window.delete-token')"
                  color="error"
                >
                  <v-icon size="medium">mdi-delete</v-icon>
                </v-btn>
              </div>
            </div>

            <div v-else class="w-100 token-edit-wrapper">
              <v-text-field
                ref="tokenInputRef"
                v-model="editTokenValue"
                density="compact"
                placeholder="ghp_..."
                hide-details
                class="mt-2"
                @keydown.enter="saveToken"
                @keydown.esc.stop="cancelEditingToken"
              >
                <template v-slot:append>
                  <v-btn
                    icon="mdi-check"
                    size="small"
                    class="token-save-btn"
                    @click="saveToken"
                    :title="$t('git-window.save')"
                  ></v-btn>
                </template>
              </v-text-field>
              <v-btn
                icon="mdi-close"
                size="x-small"
                class="token-close-btn"
                @click="cancelEditingToken"
                :title="$t('git-window.cancel')"
              ></v-btn>
            </div>
          </v-list-item>

          <v-divider class="my-2"></v-divider>

          <!-- Last Sync Time (Clone or Commit+Push) -->
          <v-list-item v-if="hasRepository">
            <template v-slot:prepend>
              <v-icon size="small">mdi-sync</v-icon>
            </template>
            <v-list-item-subtitle class="text-caption">{{
              $t("git-window.last-synced")
            }}</v-list-item-subtitle>
            <v-list-item-title class="font-weight-medium">
              {{ lastSyncTime }}
            </v-list-item-title>
          </v-list-item>

          <v-divider v-if="hasRepository" class="my-2"></v-divider>

          <!-- Last Commit Message -->
          <v-list-item
            v-if="hasRepository && gitInfoStore.gitInfoData.lastCommitMessage"
          >
            <template v-slot:prepend>
              <v-icon size="small">mdi-message-text</v-icon>
            </template>
            <v-list-item-subtitle class="text-caption">{{
              $t("git-window.last-commit-message")
            }}</v-list-item-subtitle>
            <v-list-item-title class="font-weight-medium text-break">
              {{ gitInfoStore.gitInfoData.lastCommitMessage }}
            </v-list-item-title>
          </v-list-item>

          <v-divider
            v-if="hasRepository && gitInfoStore.gitInfoData.lastCommitMessage"
            class="my-2"
          ></v-divider>

          <!-- Changes Since Last Commit -->
          <v-list-item v-if="hasRepository">
            <v-list-item-subtitle class="text-caption mb-2">{{
              $t("git-window.changes-since-commit")
            }}</v-list-item-subtitle>

            <div
              v-if="gitInfoStore.gitInfoData.changesError"
              class="text-error"
            >
              <v-icon size="small" class="mr-2">mdi-alert</v-icon>
              {{ gitInfoStore.gitInfoData.changesError }}
            </div>

            <div v-else class="mt-2">
              <div class="d-flex justify-space-between mb-1">
                <span>
                  <v-icon size="small" class="mr-2 text-success"
                    >mdi-file-plus</v-icon
                  >
                  {{ $t("git-window.new-files") }}
                </span>
                <span class="font-weight-bold">{{
                  gitInfoStore.gitInfoData.newFiles
                }}</span>
              </div>

              <div class="d-flex justify-space-between mb-1">
                <span>
                  <v-icon size="small" class="mr-2 text-warning"
                    >mdi-file-edit</v-icon
                  >
                  {{ $t("git-window.modified-files") }}
                </span>
                <span class="font-weight-bold">{{
                  gitInfoStore.gitInfoData.modifiedFiles
                }}</span>
              </div>

              <div class="d-flex justify-space-between mb-1">
                <span>
                  <v-icon size="small" class="mr-2 text-error"
                    >mdi-file-remove</v-icon
                  >
                  {{ $t("git-window.deleted-files") }}
                </span>
                <span class="font-weight-bold">{{
                  gitInfoStore.gitInfoData.deletedFiles
                }}</span>
              </div>

              <v-divider class="my-2"></v-divider>

              <div class="d-flex justify-space-between">
                <span class="font-weight-bold">
                  <v-icon size="small" class="mr-2">mdi-file-multiple</v-icon>
                  {{ $t("git-window.total-changes") }}
                </span>
                <span class="font-weight-bold">{{
                  gitInfoStore.gitInfoData.totalChanges
                }}</span>
              </div>
            </div>
          </v-list-item>
        </v-list>
      </v-card-text>

      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn @click="handleDialogClose"> Close </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
/**
 * GitInfo.vue — Dialog that shows Git repository info (URL, token, last sync,
 * commit message, change counts). Also handles inline PAT editing and deletion.
 */
import { computed, nextTick, ref } from "vue";
import {
  clearGitHubToken,
  saveGitHubToken,
} from "../../file_system/git/gitAuth";
import { alertStore } from "../Alerts/alertStore";
import { userInputStore } from "../UserInput/userInputStore";
import { gitInfoStore as useGitInfoStore } from "./gitInfoStore";

const gitInfoStore = useGitInfoStore();
const alerts = alertStore();
const inputStore = userInputStore();

// Token editing state
const isEditingToken = ref(false);
const editTokenValue = ref("");
const tokenInputRef = ref<any>(null);

// Check if a repository is cloned
const hasRepository = computed(() => {
  const repoDir = gitInfoStore.gitInfoData?.repoDir;
  return repoDir && repoDir !== "No repository cloned yet" && repoDir !== "N/A";
});

// Compute the most recent sync time
const lastSyncTime = computed(() => {
  const commitTime = gitInfoStore.gitInfoData?.lastCommitTime;
  const cloneTime = gitInfoStore.gitInfoData?.lastCloneTime;

  if (!commitTime) return cloneTime;
  if (!cloneTime) return commitTime;

  // Parse dates and return the newer one
  const commitDate = new Date(commitTime);
  const cloneDate = new Date(cloneTime);

  return commitDate > cloneDate ? commitTime : cloneTime;
});

// Open remote URL in new tab
function openRemoteUrl() {
  const url = gitInfoStore.gitInfoData?.repoUrl;
  if (!url || url === "Unknown") return;

  window.open(url, "_blank");
}

// Start editing token
async function startEditingToken() {
  editTokenValue.value = gitInfoStore.gitInfoData?.fullToken || "";
  isEditingToken.value = true;
  await nextTick();
  tokenInputRef.value?.focus();
}

// Cancel editing token
function cancelEditingToken() {
  isEditingToken.value = false;
  editTokenValue.value = "";
}

// Close the dialog; cancels any in-progress token edit first
function handleDialogClose() {
  cancelEditingToken();
  gitInfoStore.closeDialog();
}

// Delete token
async function deleteToken() {
  try {
    const result = await inputStore.textInput(
      "Delete the GitHub token? This cannot be undone.",
      "",
      "bool",
    );
    let confirmed = false;
    if (typeof result === "boolean") {
      confirmed = result;
    } else if (typeof result === "string") {
      const lower = result.toLowerCase().trim();
      confirmed =
        lower === "yes" || lower === "y" || lower === "true" || lower === "1";
    }
    if (!confirmed) return;
  } catch {
    // User cancelled the dialog
    return;
  }

  // Clear the token
  clearGitHubToken();

  // Update the display
  if (gitInfoStore.gitInfoData) {
    gitInfoStore.gitInfoData.token = "Not configured";
    gitInfoStore.gitInfoData.fullToken = undefined;
  }

  alerts.showAlert("info", "GitHub token deleted.", 3000);

  // Trigger a storage event to update other components
  window.dispatchEvent(
    new StorageEvent("storage", {
      key: "webtiger:git:creds:github.com",
      newValue: null,
      storageArea: localStorage,
    }),
  );
}

// Save token
function saveToken() {
  const newToken = editTokenValue.value.trim();

  // Validate token format
  if (newToken && !newToken.match(/^ghp_[A-Za-z0-9_]{36}$/)) {
    alerts.showAlert(
      "error",
      "Invalid token format. Token must start with 'ghp_' followed by 36 characters.",
      5000,
    );
    return;
  }

  // Save the token
  saveGitHubToken(newToken);

  // Update the display
  if (gitInfoStore.gitInfoData) {
    if (newToken) {
      gitInfoStore.gitInfoData.token = `${newToken.substring(0, 8)}...${newToken.substring(newToken.length - 4)}`;
      gitInfoStore.gitInfoData.fullToken = newToken;
      alerts.showAlert("success", "GitHub token saved successfully!", 3000);
    } else {
      gitInfoStore.gitInfoData.token = "Not configured";
      gitInfoStore.gitInfoData.fullToken = undefined;
      alerts.showAlert("info", "GitHub token cleared.", 3000);
    }
  }

  // Reset editing state
  isEditingToken.value = false;
  editTokenValue.value = "";

  // Trigger a storage event to update other components
  window.dispatchEvent(
    new StorageEvent("storage", {
      key: "webtiger:git:creds:github.com",
      newValue: newToken ? JSON.stringify({ token: newToken }) : null,
      storageArea: localStorage,
    }),
  );
}
</script>

<style scoped>
.text-break {
  word-break: break-all;
}

.clickable-item {
  cursor: pointer;
  transition: background-color 0.2s;
}

.clickable-item:hover {
  background-color: rgba(var(--v-theme-primary), 0.08);
}

.gap-1 {
  gap: 4px;
}

.w-100 {
  width: 100%;
}

.token-display {
  word-break: break-all;
  max-width: 400px;
}

.token-edit-wrapper {
  position: relative;
}

.token-close-btn {
  position: absolute;
  top: -8px;
  right: 8px;
  min-width: 14px !important;
  width: 18px !important;
  height: 18px !important;
  padding: 4px !important;
  z-index: 30;
}
.token-save-btn {
  /* position overrides go here */
  position: absolute;
  top: -2px;
  right: 32px;
}

.token-clickable {
  cursor: pointer;
}

.token-clickable:hover .token-display {
  opacity: 0.7;
}
</style>
