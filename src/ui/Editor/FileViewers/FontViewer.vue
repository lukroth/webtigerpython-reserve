<!--
  FontViewer: Display and preview font files
  
  Supports TTF, OTF, and WOFF font formats with customizable preview text.
  Dynamically loads fonts via @font-face and displays file size information.
-->
<template>
  <div class="font-viewer">
    <div v-if="fontLoaded" class="font-preview">
      <h3 class="font-title">{{ fileName }}</h3>
      <v-text-field
        v-model="userText"
        :label="$t('file-viewer.font-preview-text')"
        variant="outlined"
        hide-details
        density="compact"
        class="font-input"
      />
      <div class="font-sample" :style="sampleStyle">
        {{ userText }}
      </div>
      <div class="font-details">
        <span class="metadata-item">{{ formatFileSize(fontSize) }}</span>
      </div>
    </div>
    <div v-else class="loading-state">
      <v-progress-circular indeterminate color="primary" size="48" />
      <p>{{ $t("file-viewer.font-loading") }}</p>
    </div>
    <div v-if="error" class="error-state">
      <v-icon size="48" color="error">mdi-alert</v-icon>
      <p>{{ error }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CSSProperties } from "vue";
import { computed, ref, watch } from "vue";

const props = defineProps<{
  fileName: string;
  blob: Blob;
}>();

const fontLoaded = ref(false);
const error = ref("");
const fontUrl = ref("");
const fontSize = ref(0);
const fontType = ref("");
const fontFamily = ref("");
const userText = ref("The quick brown fox jumps over the lazy dog 0123456789");

watch(() => props.blob, loadFont, { immediate: true });

async function loadFont() {
  fontLoaded.value = false;
  error.value = "";
  fontUrl.value = "";
  fontFamily.value = "";
  fontSize.value = 0;
  fontType.value = "";

  if (!props.blob) {
    error.value = "No font data provided";
    return;
  }

  try {
    fontUrl.value = URL.createObjectURL(props.blob);
    fontSize.value = props.blob.size;
    fontType.value = props.blob.type || "font";
    fontFamily.value = `font_${Math.random().toString(36).substring(2, 10)}`;

    const style = document.createElement("style");
    style.innerHTML = `@font-face { font-family: '${fontFamily.value}'; src: url('${fontUrl.value}'); }`;
    document.head.appendChild(style);

    fontLoaded.value = true;
  } catch (e) {
    error.value = "Failed to load font.";
  }
}

const sampleStyle = computed<CSSProperties>(() => ({
  fontFamily: fontFamily.value,
  fontSize: "2rem",
}));

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}
</script>

<style scoped>
.font-viewer {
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

.font-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  margin-bottom: 1rem;
  word-break: break-word;
}

.font-sample {
  min-height: 3rem;
  font-size: 2rem;
  background: rgb(var(--v-theme-surface));
  border-radius: 12px;
  color: rgb(var(--v-theme-on-surface));
  text-align: center;
  margin: 1rem 0;
  padding: 1.5rem;
  word-wrap: break-word;
  overflow-wrap: break-word;
  white-space: pre-wrap;
  line-height: 1.4;
  max-width: 100%;
}

.font-details {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  justify-content: center;
  font-size: 0.875rem;
  color: rgb(var(--v-theme-on-surface-variant));
}

.metadata-item {
  background: rgb(var(--v-theme-surface-variant));
  padding: 0.25rem 0.75rem;
  border-radius: 16px;
  white-space: nowrap;
}

.loading-state,
.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  color: rgb(var(--v-theme-on-surface-variant));
}

.loading-state p,
.error-state p {
  font-size: 1rem;
  text-align: center;
  margin: 0;
}

.font-input {
  margin-bottom: 1rem;
}
</style>
