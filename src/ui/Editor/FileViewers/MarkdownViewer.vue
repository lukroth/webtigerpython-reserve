<!--
  MarkdownViewer.vue
  Renders markdown content with syntax highlighting and styling. (VueMarkdown)
  Includes loading state for large files and debounced rendering.
-->

<template>
  <div class="markdown-viewer-container">
    <div v-if="mdContent && mdContent.trim() !== ''" class="markdown-viewer">
      <VueMarkdown :source="mdContent" />
    </div>

    <div v-else class="empty-state">
      <v-icon size="48" color="primary">mdi-file-document-outline</v-icon>
      <h3>{{ $t("file-viewer.md-no-content") }}</h3>
      <p>{{ $t("file-viewer.md-empty") }}</p>
    </div>

    <div v-show="loading" class="loading-overlay">
      <v-progress-circular indeterminate color="primary" size="48" />
      <p>{{ $t("file-viewer.md-rendering") }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import VueMarkdown from "vue-markdown-render";

const LARGE_FILE_THRESHOLD = 10000;
const VERY_LARGE_FILE_THRESHOLD = 50000;
const RENDER_DELAY = 50;
const LARGE_FILE_DELAY = 100;
const DEBOUNCE_DELAY = 100;

interface Props {
  mdContent: string;
  fileName?: string;
}

const props = defineProps<Props>();

const loading = ref(false);
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

async function renderDelay() {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }

  const contentLength = props.mdContent?.length || 0;
  if (contentLength > LARGE_FILE_THRESHOLD) {
    loading.value = true;
    const delay =
      contentLength > VERY_LARGE_FILE_THRESHOLD
        ? RENDER_DELAY + LARGE_FILE_DELAY
        : RENDER_DELAY;
    await new Promise((resolve) => setTimeout(resolve, delay));
    loading.value = false;
  }
}

watch(
  () => props.mdContent,
  () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      renderDelay();
      debounceTimer = null;
    }, DEBOUNCE_DELAY);
  },
  { immediate: true },
);
</script>

<style scoped>
.markdown-viewer-container {
  position: relative;
  height: 100%;
  width: 100%;
}

.markdown-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  background: rgb(var(--v-theme-surface));
  padding: 2rem;
  overflow: auto;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 1rem;
  color: rgb(var(--v-theme-on-surface));
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(var(--v-theme-surface), 0.8);
  backdrop-filter: blur(2px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  z-index: 10;
}
</style>
