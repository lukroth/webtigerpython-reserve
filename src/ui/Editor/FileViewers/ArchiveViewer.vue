<!--
  ArchiveViewer: Display and extract compressed archive files
  
  Shows archive metadata (type, size, file count) with actions to extract or download.
  Supports ZIP file extraction to the file system, auto-opens first text file,
  and automatically deletes the archive after successful extraction.
-->
<template>
  <div class="archive-viewer">
    <div class="archive-container">
      <div class="archive-icon">
        <v-icon size="120" color="primary">mdi-folder-zip</v-icon>
      </div>

      <div class="archive-info">
        <h3 class="archive-title">{{ fileName }}</h3>

        <div class="archive-metadata">
          <span class="metadata-item">{{ archiveType }}</span>
          <span class="metadata-item">{{ formatFileSize(blob.size) }}</span>
          <span v-if="fileCount !== null" class="metadata-item">{{
            $t("file-viewer.archive-files", { n: fileCount })
          }}</span>
        </div>

        <div class="archive-alerts">
          <v-alert v-if="!isZipFile" type="info" density="compact" class="mt-4">
            {{ $t("file-viewer.archive-zip-only") }}
          </v-alert>

          <v-alert
            v-if="extractionError"
            type="error"
            density="compact"
            class="mt-4"
          >
            {{ extractionError }}
          </v-alert>

          <v-alert
            v-if="extractionSuccess"
            type="success"
            density="compact"
            class="mt-4"
          >
            {{ $t("file-viewer.archive-extracted", { n: extractionSuccess }) }}
          </v-alert>
        </div>

        <div class="archive-actions">
          <v-btn
            v-if="isZipFile"
            variant="outlined"
            size="small"
            class="mr-2"
            @click="extractArchive"
            :loading="extracting"
            :disabled="extracting"
          >
            <v-icon start>mdi-archive-arrow-up</v-icon>
            {{ $t("file-viewer.archive-extract") }}
          </v-btn>
          <v-btn
            variant="outlined"
            size="small"
            @click="downloadArchive"
            :disabled="extracting"
          >
            <v-icon start>mdi-download</v-icon>
            Download
          </v-btn>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { removeFileFS, triggerFileSystemUpdate } from "@/file_system/fs_main";
import { alertStore } from "@/ui/Alerts/alertStore";
import { computed, defineComponent, onMounted, PropType, ref } from "vue";
import { useFileUpAndDownload } from "../../FileSystem/composables/useFileUpAndDownload";

// Archive type mappings by file extension
const ARCHIVE_TYPES: Record<string, string> = {
  zip: "ZIP Archive",
  tar: "TAR Archive",
  gz: "GZIP Archive",
  tgz: "TAR.GZ Archive",
  bz2: "BZIP2 Archive",
  "7z": "7-Zip Archive",
  rar: "RAR Archive",
};

// Text file extensions that should be auto-opened after extraction
const TEXT_FILE_PATTERN =
  /\.(txt|py|js|ts|html|css|json|xml|md|csv|yaml|yml|ini|cfg|conf|log|sql|sh|bat|ps1|dockerfile|gitignore|gitattributes|editorconfig|env)$/i;

export default defineComponent({
  name: "ArchiveViewer",
  props: {
    fileName: {
      type: String,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    blob: {
      type: Object as PropType<Blob>,
      required: true,
    },
  },
  setup(props) {
    const { extractZipToFileSystem } = useFileUpAndDownload();
    const extracting = ref(false);
    const extractionError = ref<string | null>(null);
    const extractionSuccess = ref<number | null>(null);
    const fileCount = ref<number | null>(null);

    // Determine archive type from file extension
    const archiveType = computed(() => {
      const ext = props.fileName.toLowerCase().split(".").pop();
      return ARCHIVE_TYPES[ext || ""] || "Archive File";
    });

    // Check if this is a ZIP file (only format we can extract)
    const isZipFile = computed(() => {
      return props.fileName.toLowerCase().endsWith(".zip");
    });

    // Format file size for display
    function formatFileSize(bytes: number): string {
      if (bytes === 0) return "0 Bytes";
      const k = 1024;
      const sizes = ["Bytes", "KB", "MB", "GB"];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
    }

    // Load archive info (file count for ZIP files)
    async function loadArchiveInfo() {
      if (isZipFile.value) {
        try {
          const JSZip = (await import("jszip")).default;
          const zip = await JSZip.loadAsync(props.blob);
          const files = Object.values(zip.files).filter((f) => !f.dir);
          fileCount.value = files.length;
        } catch (error) {
          console.error("Failed to read ZIP file:", error);
        }
      }
    }

    // Get parent directory path
    function getParentPath(filePath: string): string {
      const pathParts = filePath.split("/");
      pathParts.pop();
      return pathParts.join("/");
    }

    // Extract the archive
    async function extractArchive() {
      extracting.value = true;
      extractionError.value = null;
      extractionSuccess.value = null;

      try {
        const file = new File([props.blob], props.fileName, {
          type: props.blob.type,
        });
        const targetPath = getParentPath(props.filePath);

        // Extract with progress tracking
        const results = await extractZipToFileSystem(
          file,
          targetPath,
          (current, total, fileName) => {
            console.log(`Extracting: ${fileName} (${current}/${total})`);
          },
        );

        const successCount = results.filter((r) => r.success).length;
        const failCount = results.filter((r) => !r.success).length;

        if (successCount === 0) {
          throw new Error("No files were extracted successfully");
        }

        extractionSuccess.value = successCount;
        const message =
          failCount > 0
            ? `Extracted ${successCount} file(s) successfully (${failCount} failed)`
            : `Extracted ${successCount} file(s) successfully`;
        alertStore().showAlert("success", message);

        // Open the first text file in the editor
        const firstTextFile = results.find(
          (r) => r.success && TEXT_FILE_PATTERN.test(r.path),
        );

        if (firstTextFile) {
          window.dispatchEvent(
            new CustomEvent("open-file-from-fs", {
              detail: { fileName: firstTextFile.path },
            }),
          );
        }

        // Delete the archive file after successful extraction
        try {
          await removeFileFS(props.filePath);
        } catch (deleteError) {
          console.warn("Failed to delete archive file:", deleteError);
        }

        // Trigger file system update and refresh file tree
        triggerFileSystemUpdate();
        window.dispatchEvent(
          new CustomEvent("refresh-file-tree", {
            detail: { expandPath: targetPath },
          }),
        );
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        console.error("Failed to extract archive:", error);
        extractionError.value = `Failed to extract archive: ${errorMessage}`;
        alertStore().showAlert("error", `Failed to extract: ${errorMessage}`);
      } finally {
        extracting.value = false;
      }
    }

    // Download the archive file
    function downloadArchive() {
      const url = URL.createObjectURL(props.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = props.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }

    onMounted(() => {
      loadArchiveInfo();
    });

    return {
      extracting,
      extractionError,
      extractionSuccess,
      fileCount,
      archiveType,
      isZipFile,
      formatFileSize,
      extractArchive,
      downloadArchive,
    };
  },
});
</script>

<style scoped>
.archive-viewer {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  height: 100%;
  width: 100%;
  background: rgb(var(--v-theme-surface));
  padding: 2rem;
  overflow: auto;
}

.archive-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 100%;
  max-height: 100%;
}

.archive-icon {
  margin-bottom: 1.5rem;
  opacity: 0.9;
}

.archive-info {
  text-align: center;
  max-width: 600px;
  width: 100%;
}

.archive-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  margin-bottom: 0.5rem;
  word-break: break-word;
}

.archive-metadata {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  justify-content: center;
  font-size: 0.875rem;
  color: rgb(var(--v-theme-on-surface-variant));
  margin-bottom: 1rem;
}

.metadata-item {
  background: rgb(var(--v-theme-surface-variant));
  padding: 0.25rem 0.75rem;
  border-radius: 16px;
  white-space: nowrap;
}

.archive-alerts {
  margin-bottom: 1rem;
}

.archive-actions {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  flex-wrap: wrap;
}

/* Responsive design */
@media (max-width: 768px) {
  .archive-viewer {
    padding: 1rem;
  }

  .archive-metadata {
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
  }
}
</style>
