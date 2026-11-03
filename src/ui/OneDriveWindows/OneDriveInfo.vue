<template>
  <v-dialog v-model="dialog" max-width="500">
    <v-card>
      <v-card-title class="d-flex align-center">
        <v-icon class="mr-2" color="--v-theme-on-primary"
          >mdi-microsoft-onedrive</v-icon
        >
        {{ $t("onedrive.info-title") }}
      </v-card-title>

      <v-divider></v-divider>

      <v-card-text class="pa-4">
        <!-- Not Logged In State -->
        <div v-if="!isAuthenticated" class="text-center py-4">
          <v-icon size="64" color="--v-theme-surface-variant" class="mb-4">
            mdi-account-off-outline
          </v-icon>
          <p class="text-h6 mb-2">{{ $t("onedrive.not-logged-in") }}</p>
          <p class="text-body-2 text-medium-emphasis mb-4">
            {{ $t("onedrive.sign-in-hint") }}
          </p>
          <v-btn
            color="keyword"
            variant="elevated"
            prepend-icon="mdi-login"
            @click="handleLogin"
            :loading="loggingIn"
          >
            {{ $t("onedrive.login") }}
          </v-btn>
        </div>

        <!-- Logged In State -->
        <div v-else class="py-2">
          <v-icon size="64" color="keyword" class="mb-4 d-block mx-auto">
            mdi-account-check-outline
          </v-icon>

          <div class="text-center mb-4">
            <p class="text-h6 mb-1">{{ $t("onedrive.logged-in-as") }}</p>
            <p class="text-body-1 font-weight-medium">{{ userName }}</p>
            <span
              v-if="userEmail"
              class="email-display text-body-2 text-medium-emphasis"
              @click="showFullEmail = !showFullEmail"
              :title="showFullEmail ? 'Hide email' : 'Show email'"
            >
              {{ displayedEmail }}
            </span>
          </div>

          <!-- Connected Folder Info -->
          <template v-if="oneDriveFolderInfo">
            <v-divider class="my-3"></v-divider>
            <div class="text-center">
              <p class="text-caption text-medium-emphasis mb-1">
                {{ $t("onedrive.connected-folder") }}
              </p>
              <a
                class="folder-link text-body-2"
                :href="oneDriveFolderUrl"
                target="_blank"
                rel="noopener noreferrer"
                :title="`Open on OneDrive: ${oneDriveFolderInfo.oneDrivePath || oneDriveFolderInfo.name}`"
              >
                <v-icon size="small" class="mr-1"
                  >mdi-folder-open-outline</v-icon
                >
                {{ oneDriveFolderInfo.oneDrivePath || oneDriveFolderInfo.name }}
              </a>
            </div>
          </template>

          <v-divider class="my-4"></v-divider>

          <div class="text-center">
            <v-btn
              color="error"
              variant="outlined"
              prepend-icon="mdi-logout"
              @click="handleLogout"
              :loading="loggingOut"
            >
              {{ $t("onedrive.logout") }}
            </v-btn>
          </div>
        </div>
      </v-card-text>

      <v-divider></v-divider>

      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn variant="text" @click="close">{{ $t("onedrive.close") }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
/**
 * OneDriveInfo Component
 *
 * Displays OneDrive account status and connected folder information.
 * Opened by ProviderMenu in two cases:
 * - User is not authenticated (to allow sign-in)
 * - User clicks the ⓘ info button in OneDrive mode
 *
 * Features:
 * - Login / logout with Microsoft OAuth
 * - Masked email display (click to reveal)
 * - Connected folder path with a link to onedrive.live.com
 * - Logout cleans up the local copy of the OneDrive-backed folder
 */

// ============================================================================
// Imports
// ============================================================================

import { addFileFS, removeDirectoryFS } from "@/file_system/fs_main";
import {
  clearOneDriveStorage,
  oneDriveStorage,
} from "@/file_system/sessionStorageManager";
import { setRunFile } from "@/ui/FileSystem/composables/useFileSystemState";
import { computed, ref } from "vue";
import { useOAuthStore } from "../../auth/oauthStore";
import { alertStore } from "../Alerts/alertStore";
import { userInputStore } from "../UserInput/userInputStore";

// ============================================================================
// State
// ============================================================================

const dialog = ref(false);
const loggingIn = ref(false);
const loggingOut = ref(false);
const showFullEmail = ref(false);
/** Snapshot of the connected folder metadata, refreshed each time the dialog opens. */
const folderInfo = ref(oneDriveStorage.getFolder());

const oauthStore = useOAuthStore();
const alerts = alertStore();

// ============================================================================
// Computed
// ============================================================================

/** Whether the user is authenticated with Microsoft. */
const isAuthenticated = computed(
  () => oauthStore.isAuthenticated && oauthStore.provider === "microsoft",
);

const userName = computed(
  () => oauthStore.user?.profile?.name || "Unknown User",
);

const userEmail = computed(() => oauthStore.user?.profile?.email || "");

/**
 * Email with the local-part truncated unless the user has toggled full display.
 * Shows e.g. `joh...@example.com` for `john@example.com`.
 */
const displayedEmail = computed(() => {
  const email = userEmail.value;
  if (!email || showFullEmail.value) return email;

  const atIndex = email.indexOf("@");
  if (atIndex <= 3) return email;

  return `${email.substring(0, 3)}...${email.substring(atIndex)}`;
});

/**
 * Folder info to display — only shown when authenticated.
 * Populated from sessionStorage when the dialog opens.
 */
const oneDriveFolderInfo = computed(() =>
  isAuthenticated.value ? folderInfo.value : null,
);

/**
 * Direct web URL from the Graph API for opening the folder on onedrive.live.com.
 * Falls back to the drive root if the URL was not stored.
 */
const oneDriveFolderUrl = computed(
  () => oneDriveFolderInfo.value?.webUrl ?? "https://onedrive.live.com/",
);

// ============================================================================
// Dialog Control
// ============================================================================

/** Open the dialog. Re-reads folder metadata from sessionStorage so the display is always current. */
function open() {
  folderInfo.value = oneDriveStorage.getFolder();
  dialog.value = true;
}

/** Close the dialog and reset transient UI state. */
function close() {
  dialog.value = false;
  showFullEmail.value = false;
}

// ============================================================================
// Auth Operations
// ============================================================================

/** Initiate Microsoft OAuth sign-in. */
async function handleLogin() {
  loggingIn.value = true;
  try {
    alerts.showAlert("info", "Redirecting to Microsoft sign-in...", 2000);
    await oauthStore.login();
    alerts.showAlert("success", "Successfully logged in to OneDrive!", 3000);
  } catch (e: any) {
    alerts.showAlert(
      "error",
      `Microsoft sign-in failed: ${e?.message || e}`,
      5000,
    );
  } finally {
    loggingIn.value = false;
  }
}

/**
 * Log out of OneDrive.
 *
 * If a folder is currently connected, the user is asked to confirm before
 * the local copy is removed and the workspace is reset to an empty main.py.
 * Uses `removeUser()` instead of `logout()` to clear the session locally
 * without redirecting to Microsoft's logout page.
 */
async function handleLogout() {
  loggingOut.value = true;
  try {
    const folder = oneDriveStorage.getFolder();

    if (folder) {
      const inputStore = userInputStore();
      const result = await inputStore.textInput(
        "Are you sure you want to log out? This will remove the OneDrive folder from the file system and reset all files.",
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

      if (!confirmed) {
        loggingOut.value = false;
        return;
      }

      // Remove the tracked folder from the local file system
      const folderPath = folder.name.endsWith("/")
        ? folder.name
        : folder.name + "/";
      await removeDirectoryFS(folderPath, true);

      // Reset workspace to a clean main.py
      await addFileFS("main.py", "");
      await setRunFile("main.py");
      window.dispatchEvent(
        new CustomEvent("open-file-from-fs", {
          detail: { fileName: "main.py" },
        }),
      );

      // Delete the status-matrix snapshot from the virtual FS
      const { deleteOneDriveSnapshotFS } = await import(
        "../../file_system/onedrive/oneDriveStatusMatrix"
      );
      deleteOneDriveSnapshotFS(folder.name);

      // Clear all OneDrive session storage (folder metadata + snapshot key)
      clearOneDriveStorage();
    }

    await oauthStore.removeUser();
    alerts.showAlert("success", "Successfully logged out from OneDrive!", 3000);
    close();
  } catch (e: any) {
    alerts.showAlert("error", `Logout failed: ${e?.message || e}`, 5000);
  } finally {
    loggingOut.value = false;
  }
}

// ============================================================================
// Expose
// ============================================================================

defineExpose({ open, close });
</script>

<style scoped>
.v-card-title {
  background: rgba(var(--v-theme-primary));
}

.email-display {
  cursor: pointer;
  display: inline-block;
  user-select: none;
}

.email-display:hover {
  opacity: 0.8;
}

.folder-link {
  display: inline-flex;
  align-items: center;
  color: rgb(var(--v-theme-keyword));
  text-decoration: none;
  word-break: break-all;
}

.folder-link:hover {
  text-decoration: underline;
  opacity: 0.85;
}
</style>
