<template>
  <v-dialog v-model="isOpen" max-width="800px" persistent @keydown.esc="close">
    <v-card
      class="d-flex flex-column"
      :class="
        viewMode === 'myOneDrive'
          ? 'onedrive-dialog-card'
          : 'onedrive-dialog-card-initial'
      "
    >
      <v-card-title
        class="d-flex align-center justify-space-between flex-shrink-0"
      >
        <span>{{ $t("onedrive.import-title") }}</span>
        <v-btn icon size="small" @click="close">
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </v-card-title>

      <!-- Breadcrumbs for navigation (fixed in header) -->
      <div
        v-if="
          isAuthenticated && breadcrumbs.length > 0 && viewMode === 'myOneDrive'
        "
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

        <!-- Share Link Import Section -->
        <v-card
          v-if="isAuthenticated && !loading && viewMode === 'initial'"
          variant="outlined"
          class="mb-4 pa-4"
        >
          <div class="text-subtitle-2 mb-2 font-weight-medium">
            {{ $t("onedrive.import-from-link") }}
          </div>
          <div class="text-caption mb-3 text-medium-emphasis">
            {{ $t("onedrive.import-from-link-hint") }}
          </div>
          <div class="d-flex align-center gap-2">
            <v-text-field
              v-model="shareLink"
              placeholder="https://1drv.ms/f/s!..."
              density="compact"
              variant="outlined"
              hide-details
              clearable
              class="flex-grow-1"
              @keydown.enter="shareLink.trim() && importFromShareLink()"
            />
            <v-btn color="primary" variant="flat" @click="importFromShareLink">
              <v-icon start>mdi-link-variant</v-icon>
              Import
            </v-btn>
          </div>
        </v-card>

        <!-- Import from My OneDrive Button -->
        <v-card
          v-if="isAuthenticated && !loading && viewMode === 'initial'"
          variant="outlined"
          class="mb-4 pa-4"
        >
          <div class="text-subtitle-2 mb-2 font-weight-medium">
            {{ $t("onedrive.import-from-my-button") }}
          </div>
          <div class="text-caption mb-3 text-medium-emphasis">
            {{ $t("onedrive.import-from-my-hint") }}
          </div>
          <v-btn
            color="primary"
            variant="flat"
            block
            @click="switchToMyOneDrive"
          >
            <v-icon start>mdi-folder-open</v-icon>
            {{ $t("onedrive.import-from-my-button") }}
          </v-btn>
        </v-card>

        <!-- Loading State -->
        <div v-if="loading" class="text-center py-8">
          <v-progress-circular indeterminate color="primary" size="48" />
          <p class="text-caption mt-4">{{ loadingMessage }}</p>
        </div>

        <!-- OneDrive Items List (folders are clickable/importable, files are shown but not selectable) -->
        <v-list
          v-if="
            isAuthenticated &&
            !loading &&
            items.length > 0 &&
            viewMode === 'myOneDrive'
          "
          class="onedrive-items-list"
        >
          <v-list-item
            v-for="item in items"
            :key="item.id"
            @click="item.folder ? handleItemClick(item) : undefined"
            :class="{ clickable: item.folder, 'non-clickable': item.file }"
          >
            <template v-slot:prepend>
              <v-icon>{{
                item.folder ? "mdi-folder" : "mdi-file-outline"
              }}</v-icon>
            </template>

            <v-list-item-title>
              {{ item.name }}
            </v-list-item-title>

            <v-list-item-subtitle v-if="item.file && item.size">
              {{ formatFileSize(item.size) }}
            </v-list-item-subtitle>

            <template v-slot:append>
              <v-btn
                v-if="item.folder"
                icon
                size="small"
                variant="text"
                @click.stop="importFolder(item)"
                :title="$t('onedrive.import-entire-folder')"
              >
                <v-icon>mdi-folder-download</v-icon>
              </v-btn>
              <v-icon v-if="item.folder">mdi-chevron-right</v-icon>
            </template>
          </v-list-item>
        </v-list>

        <!-- Empty State -->
        <div
          v-if="
            isAuthenticated &&
            !loading &&
            items.length === 0 &&
            viewMode === 'myOneDrive'
          "
          class="text-center py-8"
        >
          <v-icon size="64" color="grey">mdi-folder-open</v-icon>
          <p class="text-body-1 mt-4">{{ $t("onedrive.folder-empty") }}</p>
        </div>
      </v-card-text>

      <v-card-actions class="flex-shrink-0" v-if="viewMode === 'myOneDrive'">
        <v-spacer />
        <v-btn
          v-if="isNotRootFolder && viewMode === 'myOneDrive'"
          color="primary"
          variant="flat"
          @click="importCurrentFolder"
        >
          <v-icon start>mdi-folder-download</v-icon>
          {{ $t("onedrive.import-folder") }}
          <strong>{{
            navigationStack[navigationStack.length - 1]?.name
          }}</strong>
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
/**
 * Dialog for importing OneDrive folders into the local workspace.
 *
 * Supports two import modes:
 * - Browsing the authenticated user's own OneDrive
 * - Pasting a public share link
 *
 * The workspace is always cleared before an import starts. If the workspace
 * contains non-trivial content the user is warned and must confirm first.
 */
import { computed, onMounted, ref, watch } from "vue";
import { useOAuthStore } from "../../auth/oauthStore";
import { clearAllFS, isWorkspaceEmpty } from "../../file_system/fs_main";
import type { OneDriveItem } from "../../file_system/onedrive/oneDriveClient";
import { listOneDriveFolder } from "../../file_system/onedrive/oneDriveClient";
import {
  importFolderFromShareLinkHandler,
  importFolderHandler,
} from "../../file_system/onedrive/oneDriveImporter";
import { alertStore } from "../Alerts/alertStore";
import { setRunFile } from "../FileSystem/composables/useFileSystemState";

// ============================================================================
// State
// ============================================================================

const emit = defineEmits<{
  close: [];
  imported: [];
  "operation-start": [];
  "operation-end": [];
}>();

const oauthStore = useOAuthStore();
const alerts = alertStore();

const isOpen = ref(false);
const loading = ref(false);
const loadingMessage = ref("Loading...");
const error = ref<string | null>(null);
const items = ref<OneDriveItem[]>([]);
const currentFolderId = ref<string | undefined>(undefined);
const navigationStack = ref<Array<{ id?: string; name: string }>>([]);
const shareLink = ref("");
const viewMode = ref<"initial" | "myOneDrive">("initial");

const folderCache = ref<Map<string, OneDriveItem[]>>(new Map());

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
    crumbs.push({
      title: folder.name,
      folderId: folder.id,
      disabled: false,
    });
  }

  // Disable the last item (current folder)
  if (crumbs.length > 0) {
    crumbs[crumbs.length - 1].disabled = true;
  }

  return crumbs;
});

const isNotRootFolder = computed(() => {
  return navigationStack.value.length > 0;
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

/** Open the dialog and kick off a silent background preload of the root folder. */
function open() {
  isOpen.value = true;
  error.value = null;
  navigationStack.value = [];
  currentFolderId.value = undefined;
  viewMode.value = "initial";
  folderCache.value.clear();

  // Eagerly warm the root folder cache while the user is still on the initial view
  if (isAuthenticated.value) {
    loadFolder(undefined, true).catch((e) =>
      console.warn("Failed to preload root folder:", e),
    );
  }
}

/** Close the dialog and emit the close event. */
function close() {
  isOpen.value = false;
  emit("close");
}

/** Switch to the folder browser view and load the root folder. */
function switchToMyOneDrive() {
  viewMode.value = "myOneDrive";
  error.value = null;

  if (isAuthenticated.value) {
    loadFolder();
  }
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
 * Load a folder's items and cache the result.
 * Pass `silent = true` for background preloads — no loading state or errors
 * are surfaced to the UI; only the cache is populated.
 *
 * @param folderId - OneDrive folder ID, or undefined for the drive root
 * @param silent - When true, all reactive UI state mutations are suppressed
 */
async function loadFolder(folderId?: string, silent = false) {
  const cacheKey = getCacheKey(folderId);

  if (folderCache.value.has(cacheKey)) {
    if (!silent) {
      items.value = folderCache.value.get(cacheKey)!;
      currentFolderId.value = folderId;
    }
    preloadChildFolders(folderCache.value.get(cacheKey)!).catch((e) =>
      console.warn("Failed to preload child folders:", e),
    );
    return;
  }

  if (!silent) {
    loading.value = true;
    loadingMessage.value = "Loading folder...";
    error.value = null;
    items.value = [];
  }

  try {
    const folderItems = await listOneDriveFolder(folderId);

    const sortedItems = folderItems.sort((a: OneDriveItem, b: OneDriveItem) => {
      if (a.folder && !b.folder) return -1;
      if (!a.folder && b.folder) return 1;
      return a.name.localeCompare(b.name);
    });

    folderCache.value.set(cacheKey, sortedItems);

    if (!silent) {
      items.value = sortedItems;
      currentFolderId.value = folderId;
    }

    preloadChildFolders(sortedItems).catch((e) =>
      console.warn("Failed to preload child folders:", e),
    );
  } catch (e: any) {
    if (!silent) {
      error.value = `Failed to load folder: ${e.message || e}`;
    }
    console.error("Failed to load OneDrive folder:", e);
  } finally {
    if (!silent) {
      loading.value = false;
    }
  }
}

/**
 * Eagerly cache all direct child folders one level deep so that navigating
 * into them feels instant.
 */
async function preloadChildFolders(parentItems: OneDriveItem[]) {
  const childFolders = parentItems.filter((item) => item.folder);

  if (childFolders.length === 0) return;

  await Promise.all(
    childFolders.map(async (folder) => {
      const cacheKey = getCacheKey(folder.id);

      if (folderCache.value.has(cacheKey)) return;

      try {
        const folderItems = await listOneDriveFolder(folder.id);
        const sortedItems = folderItems.sort(
          (a: OneDriveItem, b: OneDriveItem) => {
            if (a.folder && !b.folder) return -1;
            if (!a.folder && b.folder) return 1;
            return a.name.localeCompare(b.name);
          },
        );
        folderCache.value.set(cacheKey, sortedItems);
      } catch (e) {
        console.warn(`Failed to preload folder ${folder.name}:`, e);
      }
    }),
  );
}

// ============================================================================
// Navigation
// ============================================================================

/** Navigate into a folder on click, or ignore the event for files. */
function handleItemClick(item: OneDriveItem) {
  if (item.folder) {
    navigateIntoFolder(item);
  }
  // Files are display-only; only folders can be imported
}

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
// Import
// ============================================================================

/**
 * Warn the user when the workspace has content, then clear it.
 * @returns true if the import should proceed, false if the user cancelled
 */
async function confirmAndClearWorkspace(): Promise<boolean> {
  const workspaceEmpty = await isWorkspaceEmpty();

  if (!workspaceEmpty) {
    const { userInputStore } = await import("@/ui/UserInput/userInputStore");
    const inputStore = userInputStore();

    try {
      const result = await inputStore.textInput(
        `WARNING: Importing from OneDrive deletes all files currently in the workspace. This action cannot be undone. Do you want to continue?`,
        "yes/no",
        "bool",
      );

      const confirmed =
        typeof result === "boolean"
          ? result
          : ["yes", "y", "true", "1"].includes(
              String(result).toLowerCase().trim(),
            );

      if (!confirmed) return false;
    } catch {
      return false;
    }
  }

  // Always clear before import — also removes the default empty main.py
  await clearAllFS();
  sessionStorage.removeItem("webtiger:onedrive:folder");
  sessionStorage.removeItem("webtiger:onedrive:snapshot");

  return true;
}

/** Import the folder that is currently open in the browser (shown in the bottom action bar). */
async function importCurrentFolder() {
  if (navigationStack.value.length === 0) return;

  const currentFolder = navigationStack.value[navigationStack.value.length - 1];
  const folder: OneDriveItem = {
    id: currentFolder.id!,
    name: currentFolder.name,
    folder: { childCount: items.value.length },
  };

  await importFolder(folder);
}

/** Import a specific OneDrive folder item into the local workspace. */
async function importFolder(folder: OneDriveItem) {
  if (!folder.folder) return;

  const proceed = await confirmAndClearWorkspace();
  if (!proceed) {
    close();
    alerts.showAlert("info", "Import cancelled");
    return;
  }

  emit("operation-start");
  error.value = null;

  const [closeAlert, percentageRef] = alerts.showLoadAlert(
    "info",
    `Importing folder "${folder.name}" from OneDrive...`,
    2000,
  );

  // Close dialog immediately — progress is shown via the alert
  close();

  const result = await importFolderHandler(folder, navigationStack.value, {
    onProgress: (progress) => {
      if (progress.totalFiles > 0) {
        percentageRef.value = Math.round(
          (progress.filesProcessed / progress.totalFiles) * 100,
        );
      }
    },
  });

  closeAlert();

  if (result.success) {
    alerts.showAlert(
      "success",
      `Folder "${folder.name}" imported successfully!`,
      3000,
    );
    emit("imported");
  } else {
    await restoreDefaultFileSystem();
    error.value = result.error || "Import failed";
    alerts.showAlert("error", result.error || "Import failed", 5000);
    console.error("Import failed:", result.error);
    emit("operation-end");
  }
}

/** Validate and import a folder from the share link entered by the user. */
async function importFromShareLink() {
  const link = shareLink.value.trim();
  if (!link) return;

  if (
    !link.startsWith("https://") ||
    (!link.includes("1drv.ms") &&
      !link.includes("onedrive.live.com") &&
      !link.includes("sharepoint.com"))
  ) {
    error.value =
      "Invalid share link. Please enter a valid OneDrive share link.";
    return;
  }

  const proceed = await confirmAndClearWorkspace();
  if (!proceed) {
    alerts.showAlert("info", "Import cancelled");
    return;
  }

  emit("operation-start");
  error.value = null;

  const [closeAlert, percentageRef] = alerts.showLoadAlert(
    "info",
    `Importing folder from share link...`,
    2000,
  );

  // Close dialog immediately — progress is shown via the alert
  close();

  try {
    const result = await importFolderFromShareLinkHandler(link, {
      onProgress: (progress) => {
        if (progress.totalFiles > 0) {
          percentageRef.value = Math.round(
            (progress.filesProcessed / progress.totalFiles) * 100,
          );
        }
      },
    });

    closeAlert();

    if (result.success) {
      alerts.showAlert(
        "success",
        `Folder imported successfully from share link!`,
        3000,
      );
      emit("imported");
      shareLink.value = "";
    } else {
      await restoreDefaultFileSystem();
      error.value = result.error || "Import failed";
      alerts.showAlert("error", result.error || "Import failed", 8000);
      emit("operation-end");
    }
  } catch (e: any) {
    closeAlert();
    await restoreDefaultFileSystem();
    error.value = `Import failed: ${e.message || e}`;
    alerts.showAlert("error", `Import failed: ${e.message || e}`, 5000);
    console.error("Import from share link failed:", e);
    emit("operation-end");
  }
}

// ============================================================================
// Utilities
// ============================================================================

/** Return the cache key for a given folder ID (undefined maps to `'root'`). */
function getCacheKey(folderId?: string): string {
  return folderId ?? "root";
}

/**
 * Restores the file system to default state with an empty main.py.
 * Called on import failure so the user is never left with an empty workspace.
 */
async function restoreDefaultFileSystem(): Promise<void> {
  try {
    const { clearAllFS, addFileFS } = await import("@/file_system/fs_main");
    const { codeStore } = await import("@/ui/Editor/codeStore");

    await clearAllFS();
    sessionStorage.removeItem("code");
    await addFileFS("main.py", "");
    await setRunFile("main.py");

    window.dispatchEvent(
      new CustomEvent("open-file-from-fs", {
        detail: { fileName: "main.py" },
      }),
    );
  } catch (error) {
    console.error("Failed to restore default file system:", error);
  }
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

.onedrive-dialog-card-initial {
  height: auto !important;
  min-height: auto !important;
  max-height: 85vh !important;
}

.v-breadcrumbs :deep(.v-breadcrumbs-item:not(.v-breadcrumbs-item--disabled)) {
  cursor: pointer;
}

.clickable {
  cursor: pointer;
}

.clickable:hover {
  background-color: rgba(0, 0, 0, 0.04);
}

.non-clickable {
  cursor: default;
}

.non-clickable:hover {
  background-color: transparent;
}

.gap-2 {
  gap: 8px;
}
</style>
