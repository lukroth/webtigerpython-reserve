<template>
  <v-dialog v-model="isOpen" max-width="800px" persistent @keydown.esc="close">
    <v-card class="d-flex flex-column onedrive-dialog-card">
      <v-card-title
        class="d-flex align-center justify-space-between flex-shrink-0"
      >
        <span>{{ $t("onedrive.export-title") }}</span>
        <v-btn icon size="small" @click="close">
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </v-card-title>

      <!-- Breadcrumbs for navigation (fixed in header) -->
      <div
        v-if="isAuthenticated && breadcrumbs.length > 0"
        class="d-flex align-center px-4 py-2 flex-shrink-0"
      >
        <v-btn
          icon
          size="small"
          variant="text"
          @click="navigateUp"
          :disabled="navigationStack.length === 0"
          :title="$t('onedrive.parent-folder')"
          class="mr-2"
        >
          <v-icon>mdi-arrow-left</v-icon>
        </v-btn>

        <v-breadcrumbs :items="breadcrumbs" class="pa-0 flex-grow-1">
          <template v-slot:item="{ item }">
            <v-breadcrumbs-item
              :disabled="(item as any).disabled"
              @click="navigateToFolder((item as any).folderId)"
            >
              {{ (item as any).title }}
            </v-breadcrumbs-item>
          </template>
        </v-breadcrumbs>
      </div>

      <v-card-text class="flex-grow-1 overflow-y-auto pa-4">
        <!-- Authentication Status -->
        <v-alert
          v-if="!isAuthenticated"
          type="warning"
          variant="tonal"
          class="mb-4"
        >
          <div class="d-flex align-center justify-space-between">
            <span>{{ $t("onedrive.sign-in-prompt") }}</span>
            <v-btn
              color="primary"
              variant="flat"
              size="small"
              @click="handleSignIn"
            >
              {{ $t("onedrive.sign-in") }}
            </v-btn>
          </div>
        </v-alert>

        <!-- Loading State -->
        <div v-if="loading" class="text-center py-8">
          <v-progress-circular indeterminate color="primary" size="48" />
          <p class="text-caption mt-4">{{ loadingMessage }}</p>
        </div>

        <!-- Error State -->
        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
          class="mb-4"
          closable
          @click:close="error = null"
        >
          {{ error }}
          <div v-if="isAuthError" class="mt-2">
            <v-btn
              size="small"
              variant="flat"
              color="primary"
              @click="handleSignIn"
            >
              <v-icon start>mdi-login</v-icon>
              {{ $t("onedrive.sign-in-again") }}
            </v-btn>
          </div>
        </v-alert>

        <!-- OneDrive Items List (Folders and Files) -->
        <v-list
          v-if="
            isAuthenticated &&
            !loading &&
            (folders.length > 0 || files.length > 0)
          "
          class="onedrive-items-list"
        >
          <!-- Folders (clickable) -->
          <v-list-item
            v-for="folder in folders"
            :key="folder.id"
            @click="navigateIntoFolder(folder)"
            class="folder-item"
          >
            <template v-slot:prepend>
              <v-icon>mdi-folder</v-icon>
            </template>

            <v-list-item-title>
              {{ folder.name }}
            </v-list-item-title>

            <template v-slot:append>
              <v-icon>mdi-chevron-right</v-icon>
            </template>
          </v-list-item>

          <!-- Files (non-clickable, greyed out) -->
          <v-list-item
            v-for="file in files"
            :key="file.id"
            disabled
            class="file-item"
          >
            <template v-slot:prepend>
              <v-icon>mdi-file</v-icon>
            </template>

            <v-list-item-title>
              {{ file.name }}
            </v-list-item-title>

            <v-list-item-subtitle v-if="file.size">
              {{ formatFileSize(file.size) }}
            </v-list-item-subtitle>
          </v-list-item>
        </v-list>

        <!-- Empty State -->
        <div
          v-if="
            isAuthenticated &&
            !loading &&
            folders.length === 0 &&
            files.length === 0
          "
          class="text-center py-8"
        >
          <v-icon size="64" color="grey">mdi-folder-open</v-icon>
          <p class="text-body-1 mt-4">{{ $t("onedrive.folder-empty") }}</p>
        </div>
      </v-card-text>

      <v-card-actions class="flex-shrink-0">
        <v-spacer />
        <v-btn
          color="primary"
          variant="flat"
          @click="exportToOneDrive"
          :disabled="!isAuthenticated"
        >
          {{ $t("onedrive.export-here") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
/**
 * Dialog for exporting the local workspace to a OneDrive folder.
 *
 * Supports two export modes:
 * - Syncing an already-connected workspace back to its tracked OneDrive folder
 *   (incremental; only changed files are transferred via the status matrix)
 * - Exporting a plain workspace to a user-chosen OneDrive folder and converting
 *   it to an OneDrive-backed workspace
 */
import { computed, onMounted, ref, watch } from "vue";
import { useOAuthStore } from "../../auth/oauthStore";
import type { OneDriveItem } from "../../file_system/onedrive/oneDriveClient";
import {
  deleteOneDriveItem,
  listOneDriveFolder,
} from "../../file_system/onedrive/oneDriveClient";
import { exportAndConvertToOneDrive } from "../../file_system/onedrive/oneDriveExporter";
import { alertStore } from "../Alerts/alertStore";
import { userInputStore } from "../UserInput/userInputStore";

// ============================================================================
// State
// ============================================================================

const emit = defineEmits<{
  close: [];
  exported: [];
  "operation-start": [];
  "operation-end": [];
}>();

const oauthStore = useOAuthStore();
const alerts = alertStore();

const isOpen = ref(false);
const loading = ref(false);
const loadingMessage = ref("Loading...");
const error = ref<string | null>(null);
const folders = ref<OneDriveItem[]>([]);
const files = ref<OneDriveItem[]>([]);
const currentFolderId = ref<string | undefined>(undefined);
const navigationStack = ref<Array<{ id?: string; name: string }>>([]);
const folderCache = ref<
  Map<string, { folders: OneDriveItem[]; files: OneDriveItem[] }>
>(new Map());

// ============================================================================
// Computed
// ============================================================================

const isAuthenticated = computed(
  () => oauthStore.isAuthenticated && oauthStore.provider === "microsoft",
);

const isAuthError = computed(() => {
  if (!error.value) return false;
  const errorLower = error.value.toLowerCase();
  return (
    errorLower.includes("401") ||
    errorLower.includes("unauthorized") ||
    errorLower.includes("authentication") ||
    errorLower.includes("token") ||
    errorLower.includes("expired") ||
    errorLower.includes("sign in") ||
    errorLower.includes("login")
  );
});

const breadcrumbs = computed(() => {
  const crumbs: Array<{ title: string; folderId?: string; disabled: boolean }> =
    [{ title: "OneDrive", folderId: undefined, disabled: false }];

  for (const folder of navigationStack.value) {
    crumbs.push({ title: folder.name, folderId: folder.id, disabled: false });
  }

  if (crumbs.length > 0) {
    crumbs[crumbs.length - 1].disabled = true;
  }

  return crumbs;
});

// ============================================================================
// Lifecycle
// ============================================================================

onMounted(() => {
  if (isAuthenticated.value && isOpen.value) {
    loadFolder();
  }
});

// Handles sign-in while the dialog is already open
watch(isAuthenticated, (newValue) => {
  if (newValue && isOpen.value) {
    loadFolder();
  }
});

// ============================================================================
// Dialog Control
// ============================================================================

/** Open the dialog and load the OneDrive root folder. */
function open() {
  isOpen.value = true;
  error.value = null;
  navigationStack.value = [];
  currentFolderId.value = undefined;
  folderCache.value.clear();

  if (isAuthenticated.value) {
    loadFolder();
  }
}

/** Close the dialog and emit the close event. */
function close() {
  isOpen.value = false;
  emit("close");
}

/** Trigger the Microsoft OAuth login flow. */
async function handleSignIn() {
  try {
    await oauthStore.login();
  } catch (e: any) {
    error.value = `Sign-in failed: ${e.message || e}`;
  }
}

// ============================================================================
// Folder Loading
// ============================================================================

/**
 * Load a folder's contents and cache the result.
 *
 * @param folderId - OneDrive folder ID, or undefined for the drive root
 */
async function loadFolder(folderId?: string) {
  const cacheKey = getCacheKey(folderId);

  if (folderCache.value.has(cacheKey)) {
    const cached = folderCache.value.get(cacheKey)!;
    folders.value = cached.folders;
    files.value = cached.files;
    currentFolderId.value = folderId;
    preloadChildFolders(cached.folders).catch((e) =>
      console.warn("Failed to preload child folders:", e),
    );
    return;
  }

  loading.value = true;
  loadingMessage.value = "Loading folder...";
  error.value = null;
  folders.value = [];
  files.value = [];

  try {
    const items = await listOneDriveFolder(folderId);

    const sortedFolders = items
      .filter((item: OneDriveItem) => item.folder)
      .sort((a: OneDriveItem, b: OneDriveItem) => a.name.localeCompare(b.name));

    const sortedFiles = items
      .filter((item: OneDriveItem) => item.file)
      .sort((a: OneDriveItem, b: OneDriveItem) => a.name.localeCompare(b.name));

    folders.value = sortedFolders;
    files.value = sortedFiles;
    currentFolderId.value = folderId;
    folderCache.value.set(cacheKey, {
      folders: sortedFolders,
      files: sortedFiles,
    });

    preloadChildFolders(sortedFolders).catch((e) =>
      console.warn("Failed to preload child folders:", e),
    );
  } catch (e: any) {
    error.value = `Failed to load folder: ${e.message || e}`;
    console.error("Failed to load OneDrive folder:", e);
  } finally {
    loading.value = false;
  }
}

/**
 * Eagerly cache all direct child folders one level deep so that navigating
 * into them feels instant.
 */
async function preloadChildFolders(childFolders: OneDriveItem[]) {
  if (childFolders.length === 0) return;

  await Promise.all(
    childFolders.map(async (folder) => {
      const cacheKey = getCacheKey(folder.id);
      if (folderCache.value.has(cacheKey)) return;

      try {
        const items = await listOneDriveFolder(folder.id);
        folderCache.value.set(cacheKey, {
          folders: items
            .filter((item: OneDriveItem) => item.folder)
            .sort((a: OneDriveItem, b: OneDriveItem) =>
              a.name.localeCompare(b.name),
            ),
          files: items
            .filter((item: OneDriveItem) => item.file)
            .sort((a: OneDriveItem, b: OneDriveItem) =>
              a.name.localeCompare(b.name),
            ),
        });
      } catch (e) {
        console.warn(`Failed to preload folder ${folder.name}:`, e);
      }
    }),
  );
}

// ============================================================================
// Navigation
// ============================================================================

/** Push a folder onto the navigation stack and load its contents. */
function navigateIntoFolder(folder: OneDriveItem) {
  navigationStack.value.push({ id: folder.id, name: folder.name });
  loadFolder(folder.id);
}

/** Jump to an arbitrary position in the breadcrumb trail. */
function navigateToFolder(folderId?: string) {
  if (folderId === undefined) {
    navigationStack.value = [];
    loadFolder(undefined);
  } else {
    const index = navigationStack.value.findIndex((f) => f.id === folderId);
    if (index !== -1) {
      navigationStack.value = navigationStack.value.slice(0, index + 1);
      loadFolder(folderId);
    }
  }
}

/** Navigate to the parent of the currently displayed folder. */
function navigateUp() {
  if (navigationStack.value.length === 0) return;
  navigationStack.value.pop();
  const parentFolder = navigationStack.value[navigationStack.value.length - 1];
  loadFolder(parentFolder?.id);
}

// ============================================================================
// Export
// ============================================================================

/**
 * Run an export operation behind a progress alert, closing the dialog first.
 * Emits `operation-end` on failure so the parent can re-enable the trigger.
 *
 * @param alertMessage - Text shown in the loading alert while the export runs
 * @param successMessage - Text shown on completion
 * @param fn - The actual export work; receives a callback to push percentage updates
 */
async function runExport(
  alertMessage: string,
  successMessage: string,
  fn: (updateProgress: (pct: number) => void) => Promise<unknown>,
): Promise<void> {
  emit("operation-start");
  const [closeAlert, percentageRef] = alerts.showLoadAlert(
    "info",
    alertMessage,
    2000,
  );
  close();

  try {
    await fn((pct) => {
      percentageRef.value = pct;
    });
    closeAlert();
    alerts.showAlert("success", successMessage, 3000);
    emit("exported");
  } catch (e: any) {
    closeAlert();
    error.value = `Export failed: ${e.message || e}`;
    alerts.showAlert("error", `Export failed: ${e.message || e}`, 5000);
    emit("operation-end");
  }
}

/**
 * Export the workspace to the currently browsed OneDrive folder.
 *
 * This dialog is only opened when the workspace is not yet connected to
 * OneDrive. Prompts for a folder name, validates it, optionally clears an
 * existing folder of the same name, then uploads everything and converts
 * the workspace to an OneDrive-backed workspace.
 *
 * For already-connected workspaces the export is handled directly in
 * ProviderMenu without opening this dialog at all.
 */
async function exportToOneDrive() {
  error.value = null;

  const folderName = await userInputStore().textInput(
    "Enter a name for your OneDrive folder:",
    "MyProject",
  );

  if (!folderName?.trim()) return;

  if (/[<>:"/\\|?*]/.test(folderName)) {
    alerts.showAlert("error", "Folder name contains invalid characters", 3000);
    return;
  }

  const existingFolder = folders.value.find(
    (f) => f.name.toLowerCase() === folderName.toLowerCase(),
  );

  if (existingFolder) {
    const answer = await userInputStore().textInput(
      `A folder named "${folderName}" already exists here. Overwrite it?`,
      "yes/no",
      "bool",
    );

    const confirmed =
      typeof answer === "boolean"
        ? answer
        : ["yes", "y", "true", "1"].includes(
            String(answer).toLowerCase().trim(),
          );

    if (!confirmed) return;

    try {
      const existingItems = await listOneDriveFolder(existingFolder.id);
      for (const item of existingItems) {
        await deleteOneDriveItem(item.id);
      }
    } catch (e: any) {
      alerts.showAlert(
        "error",
        `Failed to clear existing folder: ${e.message || e}`,
        5000,
      );
      return;
    }
  }

  const oneDrivePath = [
    ...navigationStack.value.map((f) => f.name),
    folderName,
  ].join("/");

  await runExport(
    "Exporting workspace to OneDrive...",
    "Workspace exported and converted to OneDrive-backed!",
    (updateProgress) =>
      exportAndConvertToOneDrive(
        folderName,
        currentFolderId.value,
        oneDrivePath,
        {
          onProgress: (p) => {
            if (p.totalFiles > 0)
              updateProgress(
                Math.round((p.filesProcessed / p.totalFiles) * 100),
              );
          },
        },
      ),
  );
}

// ============================================================================
// Utilities
// ============================================================================

/** Return the cache key for a given folder ID (undefined maps to `'root'`). */
function getCacheKey(folderId?: string): string {
  return folderId ?? "root";
}

/** Format a byte count as a human-readable string (KB / MB / GB). */
function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

// ============================================================================
// Expose
// ============================================================================

defineExpose({ open, close });
</script>

<style scoped>
.onedrive-dialog-card {
  height: 85vh !important;
  min-height: 85vh !important;
  max-height: 85vh !important;
}

.v-breadcrumbs :deep(.v-breadcrumbs-item:not(.v-breadcrumbs-item--disabled)) {
  cursor: pointer;
}

.folder-item {
  cursor: pointer;
}

.folder-item:hover {
  background-color: rgba(0, 0, 0, 0.04);
}

.file-item {
  opacity: 0.6;
  cursor: default !important;
}

.file-item :deep(.v-list-item__prepend) {
  opacity: 0.7;
}

.file-item :deep(.v-list-item-title) {
  color: rgba(0, 0, 0, 0.6);
}

.file-item :deep(.v-list-item-subtitle) {
  color: rgba(0, 0, 0, 0.5);
}
</style>
