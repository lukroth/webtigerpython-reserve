<!--
  VideoViewer.vue
  Displays video files with native HTML5 video player.
  Shows video metadata including dimensions, duration, and file size.
-->

<template>
  <div class="video-viewer">
    <div class="video-container" v-if="videoUrl || loading">
      <video
        v-if="videoUrl"
        :src="videoUrl"
        controls
        class="video-display"
        @loadedmetadata="onVideoLoad"
        @error="onVideoError"
      />
      <div class="video-info" v-if="videoUrl && !loading">
        <h3 class="video-title">{{ fileName }}</h3>
        <div class="video-metadata" v-if="metadata">
          <span class="metadata-item">{{ formatFileSize(metadata.size) }}</span>
          <span class="metadata-item"
            >{{ videoWidth }} × {{ videoHeight }}</span
          >
          <span class="metadata-item">{{ formatDuration(videoDuration) }}</span>
        </div>
      </div>

      <div v-show="loading" class="loading-overlay">
        <v-progress-circular indeterminate color="primary" size="48" />
        <p>{{ $t("file-viewer.video-loading") }}</p>
      </div>
    </div>

    <div class="error-state" v-else-if="error">
      <v-icon size="48" color="error">mdi-video-off</v-icon>
      <p>Failed to load video: {{ error }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getMetadataFS } from "@/file_system/fs_main";
import { onBeforeUnmount, ref, watch } from "vue";

const FILE_SIZE_UNITS = ["Bytes", "KB", "MB", "GB"];

const props = defineProps<{
  filePath: string;
  blob: Blob;
  fileName: string;
}>();

const videoUrl = ref<string>("");
const loading = ref(true);
const error = ref<string>("");
const videoWidth = ref<number>(0);
const videoHeight = ref<number>(0);
const videoDuration = ref<number>(0);
const metadata = ref<any>(null);

watch(() => [props.blob, props.filePath], loadVideo, { immediate: true });

async function loadVideo() {
  if (!props.blob) {
    error.value = "No video data provided";
    loading.value = false;
    return;
  }

  try {
    loading.value = true;
    error.value = "";
    if (videoUrl.value) {
      URL.revokeObjectURL(videoUrl.value);
    }
    videoUrl.value = URL.createObjectURL(props.blob);
    try {
      metadata.value = await getMetadataFS(props.filePath);
    } catch (err) {
      metadata.value = {
        size: props.blob.size,
        type: props.blob.type || "video/*",
      };
    }
  } catch (err) {
    error.value = `Failed to create video URL: ${err}`;
    loading.value = false;
  }
}

function onVideoLoad(event: Event) {
  const video = event.target as HTMLVideoElement;
  videoWidth.value = video.videoWidth;
  videoHeight.value = video.videoHeight;
  videoDuration.value = video.duration;
  loading.value = false;
}

function onVideoError(event: Event) {
  console.error("Failed to load video:", props.filePath, event);
  error.value = "Failed to load video";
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

function formatDuration(seconds: number): string {
  if (!seconds || isNaN(seconds)) return "--:--";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

onBeforeUnmount(() => {
  if (videoUrl.value) {
    URL.revokeObjectURL(videoUrl.value);
  }
});
</script>

<style scoped>
.video-viewer {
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

.video-container {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 100%;
  max-height: 100%;
}

.video-display {
  max-width: 100%;
  max-height: calc(100vh - 200px);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  background: white;
}

.video-info {
  margin-top: 1.5rem;
  text-align: center;
  max-width: 100%;
}

.video-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  margin-bottom: 0.5rem;
  word-break: break-word;
}

.video-metadata {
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

.loading-overlay p {
  font-size: 1rem;
  text-align: center;
  margin: 0;
  color: rgb(var(--v-theme-on-surface));
}

.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  color: rgb(var(--v-theme-on-surface-variant));
}

.error-state p {
  font-size: 1rem;
  text-align: center;
  margin: 0;
}

@media (max-width: 768px) {
  .video-viewer {
    padding: 1rem;
  }
  .video-display {
    max-height: calc(100vh - 150px);
  }
  .video-metadata {
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
  }
}
</style>
