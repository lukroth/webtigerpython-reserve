<template>
  <div class="provider-menu">
    <!-- Provider Selector (hidden when there's nothing to switch between) -->
    <div v-if="availableProviders.length > 1" class="provider-selector mb-2">
      <div
        ref="providerSelectorRef"
        class="provider-selector-container"
        :class="{ expanded: showProviderOptions }"
      >
        <!-- Expandable Options -->
        <transition name="slide-expand">
          <div v-if="showProviderOptions" class="provider-options">
            <div
              v-if="availableProviders.includes('local')"
              class="provider-option provider-item-local"
              @click="selectProvider('local')"
            >
              <v-icon size="small">mdi-folder-sync</v-icon>
              <span class="ml-2">{{
                $t("file-tree.provider-sync-folder")
              }}</span>
            </div>
            <div
              class="provider-option provider-item-filesystem"
              @click="selectProvider('filesystem')"
            >
              <v-icon size="small">mdi-folder-upload</v-icon>
              <span class="ml-2">{{
                $t("file-tree.provider-upload-files")
              }}</span>
            </div>
            <div
              v-if="availableProviders.includes('git')"
              class="provider-option provider-item-git"
              @click="selectProvider('git')"
            >
              <v-icon size="small">mdi-git</v-icon>
              <span class="ml-2">Git</span>
            </div>
            <div
              v-if="availableProviders.includes('onedrive')"
              class="provider-option provider-item-onedrive"
              @click="selectProvider('onedrive')"
            >
              <v-icon size="small">mdi-microsoft-onedrive</v-icon>
              <span class="ml-2">OneDrive</span>
            </div>
          </div>
        </transition>

        <!-- Main Button -->
        <v-btn
          block
          variant="outlined"
          density="compact"
          class="provider-btn"
          :color="currentProviderColor"
          @click="toggleProviderOptions"
          :disabled="codeStore().isLocalFolder"
        >
          <v-icon size="medium">{{ currentProviderIcon }}</v-icon>
          <span class="ml-1">{{ currentProviderLabel }}</span>
          <v-icon
            size="small"
            class="ml-auto chevron-icon"
            :class="{ rotated: showProviderOptions }"
          >
            mdi-chevron-up
          </v-icon>
        </v-btn>
      </div>
    </div>

    <!-- Action Buttons -->
    <div class="action-buttons d-flex">
      <!-- Import Button -->
      <div
        ref="importButtonRef"
        class="flex-grow-0"
        :style="{
          flexBasis:
            selectedProvider === 'local'
              ? '58%'
              : selectedProvider === 'git'
                ? hasGitRepo
                  ? '38%'
                  : '80%'
                : selectedProvider === 'onedrive'
                  ? '38%'
                  : '48%',
        }"
      >
        <v-btn
          block
          :color="importConfig.color"
          :variant="'elevated'"
          class="action-btn"
          @click="handleImport"
          :disabled="importConfig.disabled"
          :title="importConfig.title"
        >
          <v-icon left size="medium">{{ importConfig.icon }}</v-icon>
          {{ importConfig.label }}
        </v-btn>
      </div>

      <!-- Export Button (hidden in git mode when no repo) -->
      <div
        v-if="selectedProvider !== 'git' || hasGitRepo"
        class="flex-grow-0"
        :style="{
          flexBasis: ['git', 'onedrive', 'local'].includes(selectedProvider)
            ? '38%'
            : '48%',
        }"
      >
        <v-btn
          block
          :color="exportConfig.color"
          :variant="'elevated'"
          class="action-btn"
          @click="handleExport"
          :disabled="exportConfig.disabled"
          :title="exportConfig.title"
        >
          <v-icon left size="medium">{{ exportConfig.icon }}</v-icon>
          {{ exportConfig.label }}
        </v-btn>
      </div>

      <!-- Info Button -->
      <div v-if="showInfoButton" class="flex-grow-0" style="flex-basis: 16%">
        <v-btn
          block
          :color="infoButtonConfig?.color"
          variant="outlined"
          class="action-btn info-btn"
          @click="infoButtonConfig?.handler"
          :title="infoButtonConfig?.title"
        >
          <v-icon size="medium">mdi-information-outline</v-icon>
        </v-btn>
      </div>
    </div>

    <!-- Git Clone Panel -->
    <div v-if="showGitClone" ref="gitClonePanelRef" class="git-panel pa-2 mt-2">
      <v-text-field
        ref="cloneUrlInput"
        v-model="cloneUrl"
        placeholder="https://github.com/user/repo.git"
        density="compact"
        hide-details
        @keydown.enter="executeGitClone"
      >
        <template v-slot:append-inner>
          <v-btn
            icon="mdi-check"
            size="small"
            @click="executeGitClone"
            :loading="cloning"
            :title="$t('file-tree.provider-confirm-clone')"
          ></v-btn>
        </template>
      </v-text-field>
      <v-btn
        class="panel-close-btn"
        icon="mdi-close"
        size="x-small"
        @click="showGitClone = false"
        :title="$t('file-tree.provider-cancel')"
      ></v-btn>
      <div v-if="cloning" class="text-caption mt-1">
        {{ progressMessage }}
      </div>
    </div>

    <!-- OneDrive Import/Export/Info Dialogs -->
    <OneDriveImport
      ref="oneDriveImportRef"
      @imported="handleImported"
      @operation-start="startOperation"
      @operation-end="endOperation"
    />
    <OneDriveExport
      ref="oneDriveExportRef"
      @exported="handleExported"
      @operation-start="startOperation"
      @operation-end="endOperation"
    />
    <OneDriveInfo ref="oneDriveInfoRef" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
/**
 * ProviderMenu Component
 *
 * Manages file system provider integration with three modes: filesystem, Git, and OneDrive.
 * Provides unified interface for importing/exporting files across different storage backends.
 *
 * Provider Modes:
 * - Filesystem: Direct file upload/download from local device
 * - Git: Repository cloning, committing, and pushing with authentication
 * - OneDrive: Cloud storage import/export with OAuth integration
 *
 * Key Features:
 * - Provider switching with state persistence (localStorage)
 * - Provider-specific action buttons (Import/Export with dynamic labels)
 * - Session storage management for Git and OneDrive metadata
 * - Progress tracking for long-running operations (clone, push, export)
 * - OAuth authentication flow for OneDrive
 * - Git token management and private repository support
 * - Automatic cleanup of provider-specific session data on mode switch
 *
 * Architecture:
 * - Uses composables for Git operations (gitOperations.ts)
 * - Integrates with OneDrive components (OneDriveImport/Export/Info)
 * - Manages authentication through oauthStore
 * - Emits events to parent (FileSystemSidebar) for file tree updates
 *
 * NOTE: This component handles many responsibilities and uses several magic values.
 * Future refactoring could split into provider-specific components:
 * - GitProvider.vue (clone panel, push logic, authentication)
 * - OneDriveProvider.vue (import/export dialogs, OAuth flow)
 * - FileSystemProvider.vue (upload/download handlers)
 *
 * Code Quality Issues:
 * - Magic timeout values: 500-8000ms scattered throughout
 * - Session storage keys not centralized (defined here but used elsewhere)
 * - Git URL validation regex defined inline (should be utility)
 * - Progress tracking duplicated across Git/OneDrive operations
 */

// ============================================================================
// Imports & Setup
// ============================================================================

import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";

import { storeToRefs } from "pinia";

import { appStateStore } from "@/appStateStore";
import { alertStore } from "../../Alerts/alertStore";

// OAuth & OneDrive imports
import { useOAuthStore } from "../../../auth/oauthStore";
import OneDriveExport from "../../OneDriveWindows/OneDriveExport.vue";
import OneDriveImport from "../../OneDriveWindows/OneDriveImport.vue";
import OneDriveInfo from "../../OneDriveWindows/OneDriveInfo.vue";

// Git imports
import fsIsogit from "../../../file_system/fs_isogit_wrapper";
import {
  getGitHubToken,
  saveGitHubToken,
} from "../../../file_system/git/gitAuth";
import {
  cloneRepo,
  executeCommitAndPush,
} from "../../../file_system/git/gitOperations";
import {
  getDeletedFiles,
  getModifiedFiles,
  getNewFiles,
  statusMatrix,
} from "../../../file_system/git/gitStatusMatrix";
import { gitInfoStore } from "../../GitWindows/gitInfoStore";
import { userInputStore } from "../../UserInput/userInputStore";

// ============================================================================
// Emits
// ============================================================================

const emit = defineEmits<{
  (e: "imported"): void;
  (e: "exported"): void;
  (e: "open-folder"): void;
  (e: "close-folder"): void;
  (e: "upload-files"): void;
  (e: "download-files"): void;
  (e: "operation-start"): void;
  (e: "operation-end"): void;
}>();

// ============================================================================
// STORES & SERVICES
// ============================================================================

const oauthStore = useOAuthStore();
const { showExperimentalFeatures, safeExamBrowser } =
  storeToRefs(appStateStore());
const alerts = alertStore();
const inputStore = userInputStore();
const gitInfo = gitInfoStore();

// ============================================================================
// SESSION STORAGE MANAGEMENT
// ============================================================================

// Import centralized sessionStorage management
import {
  clearGitStorage,
  clearInactiveProviderStorage,
  clearOneDriveStorage,
  editorStorage,
  gitStorage,
  oneDriveStorage,
  STORAGE_KEYS,
} from "@/file_system/sessionStorageManager";
import { codeStore } from "@/ui/Editor/codeStore";
import { isElectron } from "@/utils-safe";

const { t } = useI18n();

// ============================================================================
// STATE - PROVIDER
// ============================================================================

// Provider type and persistence
type Provider = "local" | "filesystem" | "git" | "onedrive";
// Derived, so the selector itself disappears once nothing is left to switch
// to, and the options below can be driven from the same list instead of
// repeating the conditions.
//
// "local" is an Electron-only mode (a real folder on disk); in the browser
// there is no such thing to select. Under Safe Exam Browser everything that
// reaches off the machine is a route out of the exam, so only the upload
// workspace stays.
const availableProviders = computed<Provider[]>(() => {
  if (safeExamBrowser.value) return ["filesystem"];
  const local: Provider[] = isElectron() ? ["local"] : [];
  return showExperimentalFeatures.value
    ? [...local, "filesystem", "git", "onedrive"]
    : [...local, "filesystem", "git"];
});
const STORAGE_KEY = "webtiger:provider:selected";
const savedProvider = localStorage.getItem(STORAGE_KEY) as Provider | null;
// A saved selection is only restored if that provider is still enabled - a
// stale "onedrive", or a "local" carried over from an Electron session, would
// otherwise put the menu into a mode with no way out.
const selectedProvider = ref<Provider>(
  savedProvider && availableProviders.value.includes(savedProvider)
    ? savedProvider
    : isElectron()
      ? "local"
      : "filesystem",
);

// A provider can disappear underneath a saved selection (Safe Exam Browser, or
// experimental features being switched off), which would strand the menu in a
// mode it cannot show.
watch(availableProviders, (providers) => {
  if (!providers.includes(selectedProvider.value)) {
    selectedProvider.value = "filesystem";
  }
});

// Save selected provider to localStorage whenever it changes
watch(selectedProvider, (newProvider) => {
  localStorage.setItem(STORAGE_KEY, newProvider);
});

// ============================================================================
// STATE - GIT
// ============================================================================

const showGitClone = ref(false);
const cloneUrl = ref("");
const cloning = ref(false);
const progressMessage = ref("");
const cloneUrlInput = ref<any>(null);
const pushing = ref(false);
const hasGitRepoState = ref(gitStorage.hasRepo());

// Listen for storage changes to update hasGitRepo
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEYS.GIT_REPO_DIR) {
      hasGitRepoState.value = gitStorage.hasRepo();
    }
  });
}

// ============================================================================
// STATE - UI & COMPONENT REFS
// ============================================================================

// Operation state - tracks if import/export is in progress
const isOperationInProgress = ref(false);

// Provider selector state
const showProviderOptions = ref(false);
const providerSelectorRef = ref<HTMLElement | null>(null);

// Git clone panel ref
const gitClonePanelRef = ref<HTMLElement | null>(null);

// Import button ref
const importButtonRef = ref<HTMLElement | null>(null);

// OneDrive component refs
const oneDriveImportRef = ref<InstanceType<typeof OneDriveImport>>();
const oneDriveExportRef = ref<InstanceType<typeof OneDriveExport>>();
const oneDriveInfoRef = ref<InstanceType<typeof OneDriveInfo>>();

// ============================================================================
// COMPUTED - AUTHENTICATION & REPOSITORIES
// ============================================================================

// Check Microsoft OAuth authentication
const isMicrosoftAuthenticated = computed(
  () => oauthStore.isAuthenticated && oauthStore.provider === "microsoft",
);

// Check if Git repository exists
const hasGitRepo = computed(() => hasGitRepoState.value);

// ============================================================================
// COMPUTED - PROVIDER DISPLAY
// ============================================================================

const currentProviderIcon = computed(() => {
  switch (selectedProvider.value) {
    case "local":
      return "mdi-folder-sync";
    case "filesystem":
      return "mdi-folder-upload";
    case "git":
      return "mdi-git";
    case "onedrive":
      return "mdi-microsoft-onedrive";
    default:
      return "mdi-folder";
  }
});

const currentProviderLabel = computed(() => {
  switch (selectedProvider.value) {
    case "local":
      return t("file-tree.provider-sync-folder");
    case "filesystem":
      return t("file-tree.provider-upload-files");
    // Git and OneDrive are product names, so they stay as they are.
    case "git":
      return "Git";
    case "onedrive":
      return "OneDrive";
    default:
      return t("file-tree.provider-upload-files");
  }
});

const currentProviderColor = computed(() => {
  switch (selectedProvider.value) {
    case "filesystem":
      return "lineno";
    case "git":
      return "number";
    case "onedrive":
      return "keyword";
    default:
      return "title";
  }
});

// ============================================================================
// COMPUTED - INFO BUTTON
// ============================================================================

const showInfoButton = computed(() => {
  return (
    selectedProvider.value === "git" || selectedProvider.value === "onedrive"
  );
});

const infoButtonConfig = computed(() => {
  if (selectedProvider.value === "git") {
    return {
      color: "number",
      title: "Git Repository Information",
      handler: showGitInfo,
    };
  } else if (selectedProvider.value === "onedrive") {
    return {
      color: "keyword",
      title: "OneDrive Information",
      handler: showOneDriveInfo,
    };
  }
  return null;
});

// ============================================================================
// COMPUTED - ACTION BUTTON CONFIGURATION
// ============================================================================

const importConfig = computed(() => {
  switch (selectedProvider.value) {
    case "local":
      return {
        label: "Open",
        icon: "mdi-folder",
        color: currentProviderColor.value,
        disabled: false,
        title: "Open a local folder",
      };
    case "filesystem":
      return {
        label: "Upload",
        icon: "mdi-upload",
        color: currentProviderColor.value,
        disabled: false,
        title: "Upload files from your device",
      };
    case "git":
      return {
        label: "Clone",
        icon: "mdi-download-network",
        color: currentProviderColor.value,
        disabled: false,
        title: "Clone a Git repository",
      };
    case "onedrive":
      return {
        label: "Import",
        icon: "mdi-cloud-download",
        color: currentProviderColor.value,
        disabled: false,
        title: "Import files from OneDrive",
      };
    default:
      return {
        label: "Import",
        icon: "mdi-import",
        color: "title",
        disabled: true,
        title: "Import files",
      };
  }
});

const exportConfig = computed(() => {
  switch (selectedProvider.value) {
    case "local":
      return {
        label: "Stop",
        icon: "mdi-stop-circle",
        color: "red",
        disabled: !codeStore().isLocalFolder,
        title: "Stop syncing with local folder",
      };
    case "filesystem":
      return {
        label: "Download",
        icon: "mdi-download",
        color: currentProviderColor.value,
        disabled: false,
        title: "Download files to your device",
      };
    case "git":
      return {
        label: "Push",
        icon: "mdi-upload-network",
        color: currentProviderColor.value,
        disabled: false,
        title: "Commit and Push changes to Git repository",
      };
    case "onedrive":
      return {
        label: "Export",
        icon: "mdi-cloud-upload",
        color: currentProviderColor.value,
        disabled: false,
        title: "Export files to OneDrive",
      };
    default:
      return {
        label: "Export",
        icon: "mdi-export",
        color: "title",
        disabled: true,
        title: "Export files",
      };
  }
});

// ============================================================================
// HELPERS - OPERATION STATE MANAGEMENT
// ============================================================================

/**
 * Marks the start of a long-running operation (import/export/clone/push).
 * Prevents concurrent operations and notifies parent component.
 */
function startOperation() {
  isOperationInProgress.value = true;
  emit("operation-start");
}

/**
 * Marks the end of a long-running operation.
 * Re-enables action buttons and notifies parent component.
 */
function endOperation() {
  isOperationInProgress.value = false;
  emit("operation-end");
}

// ============================================================================
// HELPERS - PROVIDER SELECTION
// ============================================================================

/**
 * Toggle provider options display
 */
function toggleProviderOptions() {
  showProviderOptions.value = !showProviderOptions.value;
}

/**
 * Selects a provider and closes the options dropdown.
 * Automatically cleans up Git clone panel state when switching away from Git mode.
 * Provider selection is persisted to localStorage via watcher.
 *
 * @param provider - The provider to switch to (filesystem/git/onedrive)
 */
function selectProvider(provider: Provider) {
  selectedProvider.value = provider;
  showProviderOptions.value = false;

  // Close git clone panel if switching away from git
  if (provider !== "git" && showGitClone.value) {
    showGitClone.value = false;
    cloneUrl.value = "";
    cloning.value = false;
    progressMessage.value = "";
  }
}

/**
 * Handles clicks outside the provider menu to close open UI elements.
 * Closes both the provider options dropdown and the Git clone panel.
 * Uses ref containment checks to determine if click was outside.
 *
 * @param event - The mouse click event
 */
function handleClickOutside(event: MouseEvent) {
  const target = event.target as Node;

  // Check if click is on a dialog or overlay (e.g., confirmation dialogs)
  // These should not trigger the outside click behavior
  const clickedOnDialog =
    target instanceof Element &&
    (target.closest(".v-dialog") ||
      target.closest(".v-overlay") ||
      target.closest("#textInputContainer"));

  // Check if click is outside provider selector
  if (showProviderOptions.value) {
    if (
      providerSelectorRef.value &&
      !providerSelectorRef.value.contains(target)
    ) {
      showProviderOptions.value = false;
    }
  }

  // Check if click is outside git clone panel
  if (showGitClone.value && !clickedOnDialog) {
    // Don't close if clicking the import button, within the git clone panel, or on the provider selector
    const clickedImportButton = importButtonRef.value?.contains(target);
    const clickedClonePanel = gitClonePanelRef.value?.contains(target);
    const clickedProviderSelector = providerSelectorRef.value?.contains(target);

    if (
      !clickedImportButton &&
      !clickedClonePanel &&
      !clickedProviderSelector
    ) {
      showGitClone.value = false;
      cloneUrl.value = "";
      cloning.value = false;
      progressMessage.value = "";
    }
  }
}

// ============================================================================
// ACTIONS - IMPORT & EXPORT HANDLERS
// ============================================================================

/**
 * Routes import action to appropriate provider handler.
 * - Filesystem: Opens file upload dialog with confirmation
 * - Git: Toggles clone panel or executes clone if already open
 * - OneDrive: Opens OneDrive import dialog (with OAuth check)
 */
async function handleImport() {
  switch (selectedProvider.value) {
    case "local":
      await handleOpenFolder();
      break;
    case "filesystem":
      await handleUpload();
      break;
    case "git":
      // If git clone panel is already open, execute the clone
      if (showGitClone.value) {
        await executeGitClone();
      } else {
        await toggleGitClone();
      }
      break;
    case "onedrive":
      await importFromOneDrive();
      break;
  }
}

/**
 * Handles opening a folder with user confirmation.
 * Warns user that upload will replace ALL current workspace files.
 * Emits 'open-folder' event to parent on confirmation.
 */
async function handleOpenFolder() {
  try {
    // Show confirmation dialog
    const confirmed = await inputStore.textInput(
      "Uploading files like this will replace all current files in your workspace. Do you want to continue?",
      "yes/no",
      "bool",
    );

    // Check if user confirmed
    if (typeof confirmed === "boolean" && !confirmed) {
      return; // User cancelled
    }

    if (typeof confirmed === "string") {
      const lower = confirmed.toLowerCase().trim();
      const isConfirmed =
        lower === "yes" || lower === "y" || lower === "true" || lower === "1";

      if (!isConfirmed) {
        return; // User cancelled
      }
    }

    // User confirmed, proceed with upload
    emit("open-folder");
  } catch {
    // User cancelled
  }
}

/**
 * Handles filesystem file upload with user confirmation.
 * Warns user that upload will replace ALL current workspace files.
 * Emits 'upload-files' event to parent on confirmation.
 */
async function handleUpload() {
  try {
    // Show confirmation dialog
    const confirmed = await inputStore.textInput(
      "Uploading files like this will replace all current files in your workspace. Do you want to continue?",
      "yes/no",
      "bool",
    );

    // Check if user confirmed
    if (typeof confirmed === "boolean" && !confirmed) {
      return; // User cancelled
    }

    if (typeof confirmed === "string") {
      const lower = confirmed.toLowerCase().trim();
      const isConfirmed =
        lower === "yes" || lower === "y" || lower === "true" || lower === "1";

      if (!isConfirmed) {
        return; // User cancelled
      }
    }

    // User confirmed, proceed with upload
    emit("upload-files");
  } catch {
    // User cancelled
  }
}

/**
 * Routes export action to appropriate provider handler.
 * - Filesystem: Emits 'download-files' event for zip download
 * - Git: Executes commit and push to remote repository
 * - OneDrive: Exports to OneDrive (prevents if Git repo exists)
 */
async function handleExport() {
  switch (selectedProvider.value) {
    case "local":
      codeStore().setIsLocalFolder(false);
      codeStore().setLocalFolderPath("");
      emit("close-folder");
      break;
    case "filesystem":
      emit("download-files");
      break;
    case "git":
      await gitPush();
      break;
    case "onedrive":
      // Check if a Git repository exists
      if (hasGitRepo.value) {
        alerts.showAlert(
          "warning",
          "Export to OneDrive is not possible while a Git repository exists.",
          5000,
        );
        return;
      }
      await exportToOneDrive();
      break;
  }
}

/**
 * Handles successful import completion.
 * Clears session storage for inactive providers to prevent conflicts.
 * Only one provider mode can be active at a time.
 * Emits 'imported' event to trigger file tree rebuild.
 */
function handleImported() {
  // Clear other providers' session storage based on active provider
  clearInactiveProviderStorage(selectedProvider.value);

  // Update Git repo state if needed
  if (selectedProvider.value !== "git") {
    hasGitRepoState.value = false;
  }

  emit("imported");
  endOperation();
}

/* Handles successful import completion.
 * Emits 'exported' event to trigger file tree rebuild or other updates.
 */

function handleExported() {
  emit("exported");
  endOperation();
}

/**
 * Handles filesystem import completion - called by FileSystemSidebar after upload.
 * Clears session storage for both Git and OneDrive providers since filesystem mode
 * is now active. Resets Git repository state.
 *
 * NOTE: This is called externally via defineExpose, not internally
 */
function handleFilesystemImported() {
  // Clear both Git and OneDrive session storage
  clearGitStorage();
  clearOneDriveStorage();
  hasGitRepoState.value = false;

  emit("imported");
}

// Expose methods that can be called by parent components
defineExpose({
  handleFilesystemImported,
});

// ============================================================================
// ACTIONS - GIT OPERATIONS
// ============================================================================

/**
 * Validates if a URL is in a valid Git repository format.
 * Supports formats like: github.com/user/repo.git, github.com/user/repo/, https://github.com/user/repo.git, etc.
 * Also supports nested paths like gitlab.com/group/subgroup/repo.
 *
 * NOTE: Regex is defined inline - should be moved to utility file
 *
 * @param url - The repository URL to validate
 * @returns True if URL matches Git repository pattern
 */
function isValidGitUrl(url: string): boolean {
  // Remove leading/trailing whitespace
  url = url.trim();

  if (!url) return false;

  // Git URL pattern with optional https:// prefix, supports nested paths and trailing slashes
  const httpsPattern = /^(https:\/\/)?[\w.-]+(\/[\w.-]+)+(\.git)?\/?$/i;

  return httpsPattern.test(url);
}

/**
 * Restores the file system to default state with an empty main.py.
 * Used when git clone fails to ensure the user doesn't have an empty workspace.
 * Clears all files, creates main.py, and resets Git session storage.
 * Dispatches events to notify other components of the reset.
 */
async function restoreDefaultFileSystem() {
  try {
    const { clearAllFS, addFileFS } = await import(
      "../../../file_system/fs_main"
    );
    await clearAllFS();
    editorStorage.clearCode();

    // Add main.py after clearing
    await addFileFS("main.py", "");

    // Set as current open file in sessionStorage for Editor to pick up
    editorStorage.setCurrentOpenFile("main.py");
    const { codeStore } = await import("@/ui/Editor/codeStore");
    const store = codeStore();
    store.currentOpenFile = "main.py";
    store.code = ""; // Update editor content

    // Dispatch event to open the file
    window.dispatchEvent(
      new CustomEvent("open-file-from-fs", {
        detail: { fileName: "main.py" },
      }),
    );

    clearGitStorage();
  } catch (error) {
    console.error("Failed to restore default file system:", error);
  }
}

/**
 * Toggles the visibility of the Git clone panel.
 * Focuses the URL input field when opening.
 * Clears state (URL, cloning flag, progress) when closing.
 */
async function toggleGitClone() {
  showGitClone.value = !showGitClone.value;
  if (!showGitClone.value) {
    cloneUrl.value = "";
    cloning.value = false;
    progressMessage.value = "";
  } else {
    await nextTick();
    cloneUrlInput.value?.focus();
  }
}

/**
 * Executes Git repository clone operation.
 *
 * Flow:
 * 1. Validates URL format
 * 2. Attempts clone with existing token (if any)
 * 3. On 401 error, prompts for Personal Access Token
 * 4. Retries with provided token
 * 5. On failure, restores default filesystem (main.py)
 * 6. Clears OneDrive session data on success
 *
 * Handles:
 * - Public and private repositories
 * - GitHub Personal Access Token authentication
 * - User cancellation
 * - Progress updates via callback
 * - Confirmation dialogs for destructive operations
 *
 * NOTE: Contains complex authentication retry logic that could be extracted
 */
async function executeGitClone() {
  if (!cloneUrl.value) return;

  // Shared confirmation handler — parses the textInput result as a boolean
  async function handleConfirm(message: string): Promise<boolean> {
    try {
      const result = await inputStore.textInput(message, "yes/no", "bool");
      if (typeof result === "boolean") return result;
      if (typeof result === "string") {
        const lower = result.toLowerCase().trim();
        return (
          lower === "yes" || lower === "y" || lower === "true" || lower === "1"
        );
      }
      return false;
    } catch {
      return false;
    }
  }

  //
  // 1. Validates URL format
  //
  if (!isValidGitUrl(cloneUrl.value)) {
    alerts.showAlert(
      "error",
      "Invalid Git repository URL format. Expected format: https://github.com/user/repo",
      6000,
    );
    return;
  }

  //
  // 2. Attempts clone with existing token (if any)
  //
  startOperation();
  cloning.value = true;
  let token = getGitHubToken();

  try {
    // Use gitOperations cloneRepo function
    await cloneRepo({
      url: cloneUrl.value,
      fs: fsIsogit,
      auth: token ? { token } : undefined,
      onProgress(message) {
        progressMessage.value = message;
      },
      onConfirm: handleConfirm,
    });

    // -> Clone successful, clear OneDrive session data since file system was replaced
    clearOneDriveStorage();

    alerts.showAlert("success", "Repository cloned successfully!");
    // Update hasGitRepo state
    hasGitRepoState.value = true;
    emit("imported");
  } catch (e: any) {
    // -> Clone failed, retry logic for authentication if 401 error, otherwise show error
    const errorMsg = e?.message || String(e);

    if (errorMsg.includes("cancelled by user")) {
      alerts.showAlert("info", "Clone cancelled.", 2000);
      return;
    }

    const is401Error =
      errorMsg.includes("401") ||
      errorMsg.includes("authentication") ||
      errorMsg.includes("Unauthorized");

    //
    // 3. On 401 error, prompts for Personal Access Token
    //
    if (is401Error && !token) {
      try {
        // Prompt for token; loop to allow retry on invalid format
        let enteredToken = "";
        while (true) {
          let enter: string | boolean | null = null;
          try {
            enter = await inputStore.textInput(
              "This appears to be a private repository. Enter your GitHub Personal Access Token (ghp_...):",
              "",
              "string",
            );
          } catch {
            enter = null;
          }

          if (!enter || typeof enter !== "string" || !enter.trim()) {
            await restoreDefaultFileSystem();
            alerts.showAlert(
              "error",
              "Clone cancelled: authentication required for private repository.",
              5000,
            );
            return;
          }

          const trimmed = enter.trim();
          if (!trimmed.match(/^ghp_[A-Za-z0-9_]{36}$/)) {
            alerts.showAlert(
              "error",
              "Invalid token format. Token must start with 'ghp_' followed by 36 characters.",
              5000,
            );
            continue; // re-prompt
          }

          enteredToken = trimmed;
          break;
        }

        token = enteredToken;
        saveGitHubToken(token);
        progressMessage.value = "Retrying clone with authentication...";

        //
        // 4. Retries cloning with provided token
        //
        await cloneRepo({
          url: cloneUrl.value,
          fs: fsIsogit,
          auth: { token },
          onProgress(message) {
            progressMessage.value = message;
          },
          // User already confirmed in the first attempt — skip confirmation dialogs
          onConfirm: () => Promise.resolve(true),
        });

        // -> Clone successful, clear OneDrive session data since file system was replaced
        clearOneDriveStorage();

        alerts.showAlert("success", "Private repository cloned successfully!");
        // Update hasGitRepo state
        hasGitRepoState.value = true;
        emit("imported");
      } catch (retryError: any) {
        //
        // 5. Clone failed again, restore default filesystem and show error
        //
        console.error("Retry clone failed:", retryError);
        await restoreDefaultFileSystem();

        const retryMsg = retryError?.message || String(retryError);
        const retryIs401 =
          retryMsg.includes("401") ||
          retryMsg.includes("authentication") ||
          retryMsg.includes("Unauthorized");

        if (retryIs401) {
          alerts.showAlert(
            "error",
            `Clone failed (401 Unauthorized). The token you entered may be invalid or missing the required 'repo' scope.`,
            8000,
          );
        } else {
          alerts.showAlert(
            "error",
            `Clone failed even with token: ${retryMsg}`,
            5000,
          );
        }
      }
    } else {
      // -> First clone failed. If it was a 401 and a token was already set, the token is likely invalid.
      await restoreDefaultFileSystem();

      if (is401Error && token) {
        alerts.showAlert(
          "error",
          `Clone failed (401 Unauthorized). Your saved token may be invalid or expired. You can update it via the Git info button ⓘ.`,
          8000,
        );
      } else {
        alerts.showAlert("error", `Clone failed: ${errorMsg}`, 5000);
      }
    }
  } finally {
    // Reset cloning state and progress message
    cloning.value = false;
    progressMessage.value = "";
    showGitClone.value = false;
    cloneUrl.value = "";
    endOperation();
  }
}

/**
 * Executes Git commit and push operation.
 *
 * Flow:
 * 1. Shows progress loading alert
 * 2. Executes commit and push via executeCommitAndPush
 * 3. Prompts for token if needed
 * 4. Shows changes confirmation dialog
 * 5. Updates progress percentage during push
 * 6. Shows success/error alert
 *
 */
async function gitPush() {
  startOperation();
  pushing.value = true;

  let hideProgress = null as (() => void) | null;
  let progressRef = null as any;
  let progressAlertItem = null as any;
  let tokenWasPrompted = false;

  try {
    await executeCommitAndPush({
      fs: fsIsogit,
      author: { name: "WTP Website", email: "noreply@webtiger.local" },
      onGetToken: async () => {
        tokenWasPrompted = true;
        while (true) {
          let enter: string | boolean | null = null;
          try {
            enter = await inputStore.textInput(
              "Enter your GitHub Personal Access Token (ghp_...):",
              "",
              "string",
            );
          } catch {
            enter = null;
          }

          if (!enter || typeof enter !== "string" || !enter.trim()) {
            return null; // User cancelled
          }

          const trimmed = enter.trim();
          if (!trimmed.match(/^ghp_[A-Za-z0-9_]{36}$/)) {
            alerts.showAlert(
              "error",
              "Invalid token format. Token must start with 'ghp_' followed by 36 characters.",
              5000,
            );
            continue; // re-prompt
          }

          return trimmed;
        }
      },
      onShowChanges: async (changes) => {
        return await gitInfo.showChangesConfirm(changes);
      },
      onProgress: (stage: string, percentage: number) => {
        if (!hideProgress) {
          const [hide, progress] = alerts.showLoadAlert("info", stage);
          hideProgress = hide;
          progressRef = progress;
          progressAlertItem =
            alerts.alertList.find(
              (alert) =>
                "percentage" in alert && alert.percentage === progressRef,
            ) ?? null;
        }

        if (progressRef) {
          progressRef.value = percentage;
        }

        if (progressAlertItem) {
          progressAlertItem.text = stage;
        }
      },
    });

    emit("exported");
    hideProgress?.();
    await new Promise<void>((resolve) => setTimeout(resolve));
    alerts.showAlert(
      "success",
      "Commit and push completed successfully!",
      5000,
    );
  } catch (e: any) {
    console.error("Commit+Push failed:", e);
    hideProgress?.();
    const errorMsg = e?.message || String(e);

    if (errorMsg.includes("cancelled")) {
      alerts.showAlert("info", errorMsg);
    } else if (errorMsg.includes("No changes")) {
      alerts.showAlert("info", errorMsg);
    } else if (errorMsg.includes("401") || errorMsg.includes("Unauthorized")) {
      if (tokenWasPrompted) {
        alerts.showAlert(
          "error",
          `Commit+Push failed (401 Unauthorized). The token you entered may be invalid or missing the required 'repo' scope.`,
          5000,
        );
      } else {
        alerts.showAlert(
          "error",
          `Commit+Push failed (401 Unauthorized). Your saved token may be invalid or expired. You can update it via the Git info button ⓘ.`,
          8000,
        );
      }
    } else {
      alerts.showAlert("error", `Commit+Push failed: ${errorMsg}`, 8000);
    }
  } finally {
    pushing.value = false;
    endOperation();
  }
}

// ============================================================================
// ACTIONS - GIT INFO BUTTON
// ============================================================================

/**
 * Shows Git repository information dialog.
 *
 * Handles:
 * - No repository case (shows minimal info)
 * - Commit info from sessionStorage or git log fallback
 * - Change statistics via statusMatrix
 */
async function showGitInfo() {
  const repoInfo = gitStorage.getRepoInfo();
  const lastRepoDir = repoInfo?.dir;

  // Get token status (masked) - always available
  const token = getGitHubToken();
  const tokenStatus = token
    ? `${token.substring(0, 8)}...${token.substring(token.length - 4)}`
    : "Not configured";
  const fullToken = token || undefined;

  if (!lastRepoDir) {
    // No repository cloned yet - show minimal info with just token configuration
    gitInfo.showGitInfo({
      repoDir: "No repository cloned yet",
      repoUrl: "N/A",
      token: tokenStatus,
      fullToken,
      lastCloneTime: "N/A",
      lastCommitTime: undefined,
      lastCommitMessage: undefined,
      newFiles: 0,
      modifiedFiles: 0,
      deletedFiles: 0,
      totalChanges: 0,
      changesError: undefined,
    });
    return;
  }

  try {
    const git = await import("isomorphic-git");

    // Get current changes using the statusMatrix
    let newFiles = 0;
    let modifiedFiles = 0;
    let deletedFiles = 0;
    let totalChanges = 0;
    let changesError: string | undefined;

    try {
      const matrix = await statusMatrix({ dir: lastRepoDir });
      newFiles = getNewFiles(matrix).length;
      modifiedFiles = getModifiedFiles(matrix).length;
      deletedFiles = getDeletedFiles(matrix).length;
      totalChanges = matrix.filter(
        ([_, headStatus, workdirStatus]) => headStatus !== workdirStatus,
      ).length;
    } catch (e) {
      changesError = `Unable to determine changes: ${e instanceof Error ? e.message : e}`;
    }

    // Format clone time
    const cloneTimeStr = repoInfo?.cloneTime
      ? new Date(repoInfo.cloneTime).toLocaleString()
      : "Unknown";

    // Get last commit info - try sessionStorage first, then fall back to git log
    let lastCommitTime: string | undefined;
    let lastCommitMessage: string | undefined;

    try {
      // Try to get from sessionStorage first (faster)
      const commitInfo = gitStorage.getCommitInfo();

      if (commitInfo) {
        lastCommitTime = commitInfo.commitTime;
        lastCommitMessage = commitInfo.commitMessage;
      } else {
        // Fall back to reading from git if not in sessionStorage
        const commits = await git.log({
          fs: fsIsogit,
          dir: lastRepoDir,
          depth: 1,
        });

        if (commits && commits.length > 0) {
          const lastCommit = commits[0];
          // Format commit time
          const commitDate = new Date(
            lastCommit.commit.committer.timestamp * 1000,
          );
          lastCommitTime = commitDate.toLocaleString();
          lastCommitMessage = lastCommit.commit.message;

          // Save to sessionStorage for next time
          gitStorage.setCommitInfo({
            commitTime: lastCommitTime,
            commitMessage: lastCommitMessage,
          });
        }
      }
    } catch (e) {
      console.debug("Could not retrieve last commit info:", e);
    }

    // Get repo URL
    const lastRepoUrl = repoInfo?.url || "Unknown";

    // Show git info dialog
    gitInfo.showGitInfo({
      repoDir: lastRepoDir,
      repoUrl: lastRepoUrl,
      token: tokenStatus,
      fullToken,
      lastCloneTime: cloneTimeStr,
      lastCommitTime,
      lastCommitMessage,
      newFiles,
      modifiedFiles,
      deletedFiles,
      totalChanges,
      changesError,
    });
  } catch (e: any) {
    console.error("Failed to retrieve git info:", e);
    alerts.showAlert(
      "error",
      `Failed to retrieve git info: ${e.message}`,
      5000,
    );
  }
}

// ============================================================================
// ACTIONS - ONEDRIVE OPERATIONS
// ============================================================================
/**
 * Imports files from OneDrive.
 * Opens OneDrive info dialog if not authenticated (to allow sign-in).
 * Opens OneDrive import dialog if authenticated.
 */
async function importFromOneDrive() {
  if (!isMicrosoftAuthenticated.value) {
    oneDriveInfoRef.value?.open();
  } else {
    oneDriveImportRef.value?.open();
  }
}

/**
 * Exports files to OneDrive.
 *
 * Behavior:
 * - If not authenticated: Opens info dialog to allow sign-in
 * - If no OneDrive folder tracked: Opens export dialog to select destination
 * - If OneDrive folder exists: Exports directly to original OneDrive location
 *
 * For tracked folders:
 * - Reads folder metadata from sessionStorage
 * - Navigates OneDrive path to find target folder ID
 * - Exports with progress tracking (file counter)
 * - Shows loading alert with percentage
 *
 */
async function exportToOneDrive() {
  if (!isMicrosoftAuthenticated.value) {
    // Case 1: Not authenticated - Open info dialog to allow sign-in
    oneDriveInfoRef.value?.open();
    return;
  }

  const oneDriveFolder = oneDriveStorage.getFolder();
  if (!oneDriveFolder) {
    // Case 2: No OneDrive folder tracked - Open export dialog to select destination
    oneDriveExportRef.value?.open();
    return;
  }

  // Case 3: OneDrive folder exists - Export to tracked folder
  startOperation();

  try {
    const { exportOneDriveFolder } = await import(
      "@/file_system/onedrive/oneDriveExporter"
    );

    const [closeAlert, percentageRef] = alerts.showLoadAlert(
      "info",
      `Uploading folder ${oneDriveFolder.name}`,
    );

    try {
      await exportOneDriveFolder({
        onProgress: (progress) => {
          if (progress.totalFiles > 0) {
            percentageRef.value = Math.round(
              (progress.filesProcessed / progress.totalFiles) * 100,
            );
          }

          const alertItem = alerts.alertList.find(
            (alert) =>
              "percentage" in alert && alert.percentage === percentageRef,
          );
          if (alertItem) {
            alertItem.text = `Uploading folder ${oneDriveFolder.name} - ${progress.filesProcessed}/${progress.totalFiles} files`;
          }
        },
      });

      closeAlert();
      alerts.showAlert(
        "success",
        `Successfully exported folder "${oneDriveFolder.name}" to OneDrive`,
        5000,
      );
      emit("exported");
    } catch (error) {
      closeAlert();
      alerts.showAlert(
        "error",
        `Failed to export folder: ${error instanceof Error ? error.message : "Unknown error"}`,
        5000,
      );
    }
  } catch (error) {
    alerts.showAlert(
      "error",
      `Failed to export to OneDrive: ${error instanceof Error ? error.message : "Unknown error"}`,
      5000,
    );
  } finally {
    endOperation();
  }
}

// ============================================================================
// ACTIONS - ONEDRIVE INFO BUTTON
// ============================================================================
/**
 * Shows OneDrive information window. (login status)
 */
function showOneDriveInfo() {
  oneDriveInfoRef.value?.open();
}

// ============================================================================
// HELPERS - GIT OPERATION EVENT LISTENERS
// ============================================================================
/**
 * Handles git operation start event from URL loading.
 * Called when git clone is triggered via URL parameter.
 */
function handleGitOperationStart() {
  startOperation();
}

/**
 * Handles git operation end event from URL loading.
 * Called when git clone from URL parameter completes.
 */
function handleGitOperationEnd() {
  endOperation();
}

/**
 * Handles git repo cloned event from URL loading.
 * Updates local hasGitRepo state when clone via URL succeeds.
 */
function handleGitRepoCloned() {
  hasGitRepoState.value = true;
}

// ============================================================================
// LIFECYCLE HOOKS
// ============================================================================
onMounted(() => {
  document.addEventListener("click", handleClickOutside);
  // Listen for git operation events from URL loading
  window.addEventListener("git-operation-start", handleGitOperationStart);
  window.addEventListener("git-operation-end", handleGitOperationEnd);
  window.addEventListener("git-repo-cloned", handleGitRepoCloned);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", handleClickOutside);
  // Clean up git operation event listeners
  window.removeEventListener("git-operation-start", handleGitOperationStart);
  window.removeEventListener("git-operation-end", handleGitOperationEnd);
  window.removeEventListener("git-repo-cloned", handleGitRepoCloned);
});
</script>

<style scoped>
.provider-menu {
  width: 100%;
}

.provider-selector {
  display: flex;
  justify-content: center;
}

.provider-selector-container {
  position: relative;
  width: 100%;
  border-radius: 4px;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.provider-btn {
  text-transform: none;
  font-weight: 500;
}

.provider-btn .v-icon {
  margin-right: 2px;
}

.chevron-icon {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.chevron-icon.rotated {
  transform: rotate(180deg);
}

.provider-options {
  display: flex;
  flex-direction: column;
  background: rgba(var(--v-theme-surface), 1);
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  border-bottom: none;
  border-radius: 4px 4px 0 0;
  box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.15);
  /* Inset so the list stays clear of the buttons MainWindow floats on the pane
     borders (the folder collapse toggle on the right, the tutorial one on the
     left). Each is 32px wide and hangs 10% past its edge, so it reaches ~29px
     inwards; with the sidebar's own 8px padding, 24px a side leaves both clear.
     The list cannot simply be raised over them - it is inside the v-card, which
     is a stacking context of its own. Only the list is narrowed; the button it
     drops out of keeps the full sidebar width. */
  margin: 0 24px;
  /* Clips the max-height slide below. Was on the container, which now has to
     stay visible so it does not cut off this element's shadow. */
  overflow: hidden;
}

.provider-option {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  cursor: pointer;
  transition: all 0.2s ease;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.06);
}

.provider-option:last-child {
  border-bottom: none;
}

.provider-option:hover {
  background: rgba(var(--v-theme-primary), 0.08);
}

/* Slide expand animation */
.slide-expand-enter-active,
.slide-expand-leave-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  transform-origin: top;
}

.slide-expand-enter-from {
  opacity: 0;
  max-height: 0;
}

.slide-expand-enter-to {
  opacity: 1;
  max-height: 200px;
}

.slide-expand-leave-from {
  opacity: 1;
  max-height: 200px;
}

.slide-expand-leave-to {
  opacity: 0;
  max-height: 0;
}

.action-buttons {
  gap: 0;
  justify-content: space-between;
  width: 100%;
}

.action-buttons > div {
  min-width: 0;
  overflow: hidden;
}

.action-btn {
  text-transform: none;
  font-weight: 500;
  padding-left: 8px !important;
  padding-right: 8px !important;
  overflow: hidden;
}

.action-btn .v-btn__content {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  width: 100%;
  display: block;
}

.action-btn .v-icon {
  margin-right: 2px !important;
}

.git-panel {
  background: rgba(var(--v-theme-surface), 0.5);
  border-radius: 4px;
  border: 1px solid rgba(var(--v-theme-primary), 0.3);
  position: relative;
}

.panel-close-btn {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 14px !important;
  width: 18px !important;
  height: 18px !important;
  padding: 4px !important;
  z-index: 30;
}

/* Icon styling */
.v-btn .v-icon {
  margin-right: 4px;
}

/* Provider menu item colors */
.provider-item-filesystem {
  align-items: center;
  color: title;
}

.provider-item-git {
  color: rgb(var(--v-theme-number));
}

.provider-item-onedrive {
  color: rgb(var(--v-theme-keyword));
}

/* Center list items vertically and horizontally */
.v-list-item {
  display: flex;
  align-items: center;
  justify-content: center;
}

.v-list-item .v-icon {
  margin-right: 8px;
}

/* Inverted button styling for elevated git/onedrive buttons */
.action-btn.v-btn--variant-elevated {
  color: rgba(var(--v-theme-background)) !important;
  box-shadow: none !important;
}

.action-btn.v-btn--variant-elevated .v-icon {
  color: rgba(var(--v-theme-background)) !important;
}

/* Info button with outlined variant and colored border */
.info-btn.v-btn--variant-outlined {
  background-color: transparent !important;
}
</style>
