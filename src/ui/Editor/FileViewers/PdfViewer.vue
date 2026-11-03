<!--
  PdfViewer.vue
  Displays PDF documents using browser's native PDF viewer.
  Optimized for large files using blob URLs instead of base64 encoding.
-->

<template>
  <div class="pdf-viewer">
    <div class="pdf-container" v-if="pdfUrl">
      <div class="pdf-iframe-wrapper">
        <iframe
          v-if="!useEmbed"
          :src="pdfUrl"
          class="pdf-iframe"
          frameborder="0"
          @load="onPdfLoad"
          @error="onPdfError"
          :title="$t('file-viewer.pdf-viewer')"
          allow="fullscreen"
        >
        </iframe>
        <embed
          v-else
          :src="pdfUrl"
          type="application/pdf"
          class="pdf-iframe"
          @error="onEmbedError"
        />
      </div>
      <div class="pdf-info">
        <h3 class="pdf-title">{{ fileName }}</h3>
        <div class="pdf-metadata" v-if="metadata">
          <span class="metadata-item">{{ formatFileSize(metadata.size) }}</span>
          <span class="metadata-item">{{
            $t("file-viewer.pdf-document")
          }}</span>
          <span class="metadata-item" v-if="pageCount > 0">{{
            $t("file-viewer.pdf-pages", { n: pageCount })
          }}</span>
        </div>
        <div class="pdf-actions">
          <v-btn
            variant="outlined"
            size="small"
            :href="pdfUrl"
            target="_blank"
            prepend-icon="mdi-open-in-new"
          >
            {{ $t("file-viewer.pdf-open-new-tab") }}
          </v-btn>
        </div>
      </div>
    </div>

    <div class="loading-state" v-else-if="loading">
      <v-progress-circular
        indeterminate
        color="primary"
        size="48"
      ></v-progress-circular>
      <p>{{ $t("file-viewer.pdf-loading") }}</p>
    </div>

    <div class="error-state" v-else-if="error">
      <v-icon size="48" color="error">mdi-file-pdf-box</v-icon>
      <p>{{ $t("file-viewer.pdf-failed") }} {{ error }}</p>
      <div class="error-actions" v-if="pdfUrl">
        <v-btn
          variant="outlined"
          color="primary"
          :href="pdfUrl"
          target="_blank"
          prepend-icon="mdi-open-in-new"
        >
          {{ $t("file-viewer.pdf-try-new-tab") }}
        </v-btn>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getMetadataFS } from "@/file_system/fs_main";
import { onBeforeUnmount, ref, watch } from "vue";

const FILE_SIZE_UNITS = ["Bytes", "KB", "MB", "GB"];
const PDF_HEADER = "%PDF";

const props = defineProps<{
  filePath: string;
  blob: Blob;
  fileName: string;
}>();

const pdfUrl = ref<string>("");
const loading = ref(true);
const error = ref<string>("");
const pageCount = ref<number>(0);
const metadata = ref<any>(null);
const isFirefox = navigator.userAgent.toLowerCase().includes("firefox");
const useEmbed = ref(isFirefox);

watch(() => [props.blob, props.filePath], loadPdf, { immediate: true });

async function loadPdf() {
  if (!props.blob) {
    error.value = "No PDF data provided";
    loading.value = false;
    return;
  }

  try {
    loading.value = true;
    error.value = "";
    useEmbed.value = isFirefox;

    if (pdfUrl.value && pdfUrl.value.startsWith("blob:")) {
      URL.revokeObjectURL(pdfUrl.value);
    }
    pdfUrl.value = "";

    const arrayBuffer = await props.blob.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const pdfHeader = new TextDecoder().decode(bytes.slice(0, 4));

    if (!pdfHeader.startsWith(PDF_HEADER)) {
      if (pdfUrl.value && pdfUrl.value.startsWith("blob:")) {
        URL.revokeObjectURL(pdfUrl.value);
      }
      pdfUrl.value = "";
      error.value = `Invalid PDF file format. Expected PDF header but found: ${pdfHeader}`;
      loading.value = false;
      return;
    }

    const pdfBlob = new Blob([arrayBuffer], { type: "application/pdf" });
    pdfUrl.value = URL.createObjectURL(pdfBlob);

    try {
      metadata.value = await getMetadataFS(props.filePath);
    } catch (err) {
      console.warn("Could not load file metadata:", err);
      metadata.value = {
        size: props.blob.size,
        type: props.blob.type || "application/pdf",
      };
    }

    extractPdfInfo();
    loading.value = false;
  } catch (err) {
    console.error("Error in loadPdf:", err);
    error.value = `Failed to create PDF URL: ${err}`;
    loading.value = false;
  }
}

function extractPdfInfo() {
  pageCount.value = 0;
}

function onPdfLoad() {
  loading.value = false;
  error.value = "";
}

function onPdfError(event: Event) {
  console.error("PDF iframe error, switching to embed fallback:", event);
  useEmbed.value = true;
}

function onEmbedError(event: Event) {
  console.error("PDF embed error:", event);
  error.value = "Failed to load PDF in viewer";
  loading.value = false;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return (
    parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + FILE_SIZE_UNITS[i]
  );
}

onBeforeUnmount(() => {
  if (pdfUrl.value && pdfUrl.value.startsWith("blob:")) {
    URL.revokeObjectURL(pdfUrl.value);
  }
});
</script>

<style scoped>
.pdf-viewer {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  height: 100%;
  width: 100%;
  background: rgb(var(--v-theme-surface));
  padding: 1rem;
  overflow: hidden;
}

.pdf-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  height: 100%;
  max-width: 1200px;
}

.pdf-iframe-wrapper {
  width: 100%;
  height: calc(100% - 120px);
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  background: white;
}

.pdf-iframe {
  width: 100%;
  height: 100%;
  border: none;
}

.pdf-info {
  margin-top: 1rem;
  text-align: center;
  max-width: 100%;
  width: 100%;
}

.pdf-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  margin-bottom: 0.5rem;
  word-break: break-word;
}

.pdf-metadata {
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

.pdf-actions {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  flex-wrap: wrap;
}

.loading-state,
.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  color: rgb(var(--v-theme-on-surface));
}

.loading-state p,
.error-state p {
  font-size: 1rem;
  text-align: center;
  margin: 0;
}

.error-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 1rem;
}

/* Responsive design */
@media (max-width: 768px) {
  .pdf-viewer {
    padding: 0.5rem;
  }

  .pdf-iframe-wrapper {
    height: calc(100% - 140px);
  }

  .pdf-metadata {
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
  }

  .pdf-actions,
  .error-actions {
    flex-direction: column;
    align-items: center;
  }
}

/* Dark mode adjustments */
@media (prefers-color-scheme: dark) {
  .pdf-iframe-wrapper {
    background: rgb(var(--v-theme-surface-variant));
  }
}
</style>
