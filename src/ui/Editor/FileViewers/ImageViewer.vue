<!--
  ImageViewer.vue
  Displays images with zoom & fullscreen options (interpolated and pixelated zoom)
  Supports metadata display (file size, dimensions) and responsive scaling.
-->

<template>
  <div class="image-viewer">
    <div class="image-container" v-if="imageUrl">
      <div ref="fullscreenWrapper" class="fullscreen-wrapper">
        <img
          ref="imageRef"
          :src="imageUrl"
          :alt="fileName"
          class="image-display"
          @load="onImageLoad"
          @error="onImageError"
          :style="imageStyle"
        />
        <div v-if="isFullscreen" class="fullscreen-exit-btn">
          <v-btn
            color="error"
            variant="elevated"
            size="large"
            @click="exitFullscreen"
          >
            <v-icon start>mdi-fullscreen-exit</v-icon>
            {{ $t("file-viewer.exit-fullscreen") }}
          </v-btn>
        </div>
        <div v-if="isFullscreen" class="fullscreen-toggle-btn">
          <v-btn
            color="surface-variant"
            variant="elevated"
            size="large"
            @click="pixelated = !pixelated"
          >
            <v-icon start>{{ pixelated ? "mdi-blur" : "mdi-grid" }}</v-icon>
            {{ pixelated ? "Interpolate" : "Pixelate" }}
          </v-btn>
        </div>
      </div>

      <div class="image-info">
        <h3 class="image-title">{{ fileName }}</h3>
        <div class="image-metadata" v-if="metadata">
          <span class="metadata-item">{{ formatFileSize(metadata.size) }}</span>
          <span class="metadata-item"
            >{{ imageWidth }} × {{ imageHeight }}</span
          >
        </div>

        <v-btn
          color="rgb(var(--v-theme-on-surface))"
          variant="outlined"
          size="small"
          class="mt-3 mr-2"
          @click="toggleZoom"
        >
          <v-icon start>{{
            zoomed ? "mdi-magnify-minus" : "mdi-magnify-plus"
          }}</v-icon>
          {{ zoomed ? "Fit to Image" : "Zoom to Width" }}
        </v-btn>

        <v-btn
          color="rgb(var(--v-theme-on-surface))"
          variant="outlined"
          size="small"
          class="mt-3 mr-2"
          @click="viewFullscreen"
        >
          <v-icon start>mdi-fullscreen</v-icon>
          Fullscreen
        </v-btn>

        <v-btn
          color="rgb(var(--v-theme-on-surface))"
          variant="outlined"
          size="small"
          class="mt-3"
          @click="pixelated = !pixelated"
        >
          <v-icon start>{{ pixelated ? "mdi-blur" : "mdi-grid" }}</v-icon>
          {{ pixelated ? "Interpolate" : "Pixelate" }}
        </v-btn>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getMetadataFS } from "@/file_system/fs_main";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

const FILE_SIZE_UNITS = ["Bytes", "KB", "MB", "GB"];

const props = defineProps<{
  filePath: string;
  blob: Blob;
  fileName: string;
}>();

const imageUrl = ref<string>("");
const imageWidth = ref<number>(0);
const imageHeight = ref<number>(0);
const metadata = ref<any>(null);
const zoomed = ref(false);
const isFullscreen = ref(false);
const pixelated = ref(true);
const fullscreenWrapper = ref<HTMLElement | null>(null);

watch(() => [props.blob, props.filePath], loadImage, { immediate: true });

async function loadImage() {
  if (!props.blob) return;

  if (imageUrl.value) {
    URL.revokeObjectURL(imageUrl.value);
  }

  imageUrl.value = URL.createObjectURL(props.blob);

  try {
    metadata.value = await getMetadataFS(props.filePath);
  } catch (err) {
    console.warn("Could not load file metadata:", err);
    metadata.value = {
      size: props.blob.size,
      type: props.blob.type || "image/*",
    };
  }
}

function onImageLoad(event: Event) {
  const img = event.target as HTMLImageElement;
  imageWidth.value = img.naturalWidth;
  imageHeight.value = img.naturalHeight;
}

function onImageError() {
  console.error("Failed to load image:", props.filePath);
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return (
    parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + FILE_SIZE_UNITS[i]
  );
}

const imageStyle = computed(() => {
  const style: Record<string, string> = {
    imageRendering: pixelated.value ? "pixelated" : "auto",
  };

  if (isFullscreen.value) {
    style.width = "100vw";
    style.height = "100vh";
  } else if (zoomed.value) {
    style.width = "100vw";
    style.height = "auto";
  }

  return style;
});

function toggleZoom() {
  zoomed.value = !zoomed.value;
}

function viewFullscreen() {
  const wrapper = fullscreenWrapper.value;
  if (!wrapper) return;

  if (wrapper.requestFullscreen) {
    wrapper.requestFullscreen();
  } else if ((wrapper as any).webkitRequestFullscreen) {
    (wrapper as any).webkitRequestFullscreen();
  } else if ((wrapper as any).msRequestFullscreen) {
    (wrapper as any).msRequestFullscreen();
  }
}

function exitFullscreen() {
  if (document.exitFullscreen) {
    document.exitFullscreen();
  } else if ((document as any).webkitExitFullscreen) {
    (document as any).webkitExitFullscreen();
  } else if ((document as any).msExitFullscreen) {
    (document as any).msExitFullscreen();
  }
}

function handleFullscreenChange() {
  const fsElem = document.fullscreenElement;
  isFullscreen.value = fsElem === fullscreenWrapper.value;
}

onMounted(() => {
  document.addEventListener("fullscreenchange", handleFullscreenChange);
});
onBeforeUnmount(() => {
  document.removeEventListener("fullscreenchange", handleFullscreenChange);
  if (imageUrl.value) {
    URL.revokeObjectURL(imageUrl.value);
  }
});
</script>

<style scoped>
.image-viewer {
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

.image-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 100%;
  max-height: 100%;
}

.image-display {
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: calc(100vh - 200px);
  object-fit: contain;
  display: block;
  margin: 0 auto;
  transition: transform 0.3s ease;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  background: white;
}

.image-info {
  margin-top: 1.5rem;
  text-align: center;
  max-width: 100%;
}

.image-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  margin-bottom: 0.5rem;
  word-break: break-word;
}

.image-metadata {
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

.fullscreen-exit-btn {
  position: fixed;
  top: 32px;
  right: 32px;
  z-index: 10000;
}

.fullscreen-toggle-btn {
  position: fixed;
  bottom: 32px;
  right: 32px;
  z-index: 10000;
}

.fullscreen-wrapper:fullscreen {
  display: flex;
  align-items: center;
  justify-content: center;
  background: black;
}

.fullscreen-wrapper:fullscreen img {
  max-width: 100vw;
  max-height: 100vh;
  object-fit: contain;
  background: black;
}

.fullscreen-wrapper:fullscreen .fullscreen-exit-btn {
  position: fixed;
  top: 32px;
  right: 32px;
  z-index: 10000;
}

.fullscreen-wrapper:fullscreen .fullscreen-toggle-btn {
  position: fixed;
  bottom: 32px;
  right: 32px;
  z-index: 10000;
}

/* Responsive design */
@media (max-width: 768px) {
  .image-viewer {
    padding: 1rem;
  }

  .image-display {
    max-height: calc(100vh - 150px);
  }

  .image-metadata {
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
  }
}
</style>
