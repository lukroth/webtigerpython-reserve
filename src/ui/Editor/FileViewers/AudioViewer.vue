<!--
  AudioViewer: Display and play audio files
  
  Supports common audio formats (MP3, WAV, OGG, AAC, FLAC, MIDI, AIFF)
  with inline playback controls and metadata display (size, type, duration).
-->
<template>
  <div class="audio-viewer">
    <div class="audio-container" v-if="audioUrl">
      <div class="audio-player-wrapper">
        <div class="audio-icon">
          <v-icon size="64" color="primary">mdi-music-note</v-icon>
        </div>
        <audio
          ref="audioElement"
          :src="audioUrl"
          controls
          preload="metadata"
          class="audio-controls"
          @loadedmetadata="onMetadataLoaded"
          @error="onAudioError"
          @durationchange="onDurationChange"
        >
          {{ $t("file-viewer.audio-unsupported") }}
        </audio>
      </div>
      <div class="audio-info">
        <h3 class="audio-title">{{ fileName }}</h3>
        <div class="audio-metadata" v-if="metadata">
          <span class="metadata-item">{{ formatFileSize(metadata.size) }}</span>
          <span class="metadata-item">{{ audioType }}</span>
          <span class="metadata-item" v-if="duration > 0">{{
            formatDuration(duration)
          }}</span>
        </div>
      </div>
    </div>

    <div class="loading-state" v-else-if="loading">
      <v-progress-circular
        indeterminate
        color="primary"
        size="48"
      ></v-progress-circular>
      <p>{{ $t("file-viewer.audio-loading") }}</p>
    </div>

    <div class="error-state" v-else-if="error">
      <v-icon size="48" color="error">mdi-music-off</v-icon>
      <p>{{ $t("file-viewer.audio-failed") }} {{ error }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getMetadataFS } from "@/file_system/fs_main";
import { computed, onBeforeUnmount, ref, watch } from "vue";

// Audio type mappings by file extension
const AUDIO_TYPE_MAP: Record<string, string> = {
  mp3: "MP3 Audio",
  wav: "WAV Audio",
  ogg: "OGG Audio",
  aac: "AAC Audio",
  flac: "FLAC Audio",
  mid: "MIDI",
  midi: "MIDI",
  aif: "AIFF Audio",
  aiff: "AIFF Audio",
};

const props = defineProps<{
  filePath: string;
  blob: Blob;
  fileName: string;
}>();

const audioUrl = ref<string>("");
const audioElement = ref<HTMLAudioElement | null>(null);
const loading = ref(true);
const error = ref<string>("");
const duration = ref<number>(0);
const metadata = ref<any>(null);

const audioType = computed(() => {
  const extension = props.fileName.toLowerCase().split(".").pop();
  return AUDIO_TYPE_MAP[extension || ""] || "Audio";
});

watch(() => [props.blob, props.filePath], loadAudio, { immediate: true });

async function loadAudio() {
  if (!props.blob) {
    error.value = "No audio data provided";
    loading.value = false;
    return;
  }

  try {
    loading.value = true;
    error.value = "";

    // Revoke previous URL to prevent memory leaks
    if (audioUrl.value) {
      URL.revokeObjectURL(audioUrl.value);
    }

    audioUrl.value = URL.createObjectURL(props.blob);

    // Load file metadata
    try {
      metadata.value = await getMetadataFS(props.filePath);
    } catch (err) {
      console.warn("Could not load file metadata:", err);
      metadata.value = {
        size: props.blob.size,
        type: props.blob.type || "audio/*",
      };
    }

    loading.value = false;
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    error.value = `Failed to create audio URL: ${errorMessage}`;
    loading.value = false;
  }
}

function onMetadataLoaded() {
  if (audioElement.value) {
    duration.value = audioElement.value.duration;
  }
}

function onAudioError() {
  error.value = "Failed to load audio file";
  loading.value = false;
}

function onDurationChange() {
  if (audioElement.value) {
    duration.value = audioElement.value.duration;
  }
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function formatDuration(seconds: number): string {
  if (isNaN(seconds) || !isFinite(seconds)) return "0:00";

  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

// Cleanup on unmount
onBeforeUnmount(() => {
  if (audioUrl.value) {
    URL.revokeObjectURL(audioUrl.value);
  }
  if (audioElement.value) {
    audioElement.value.pause();
    audioElement.value.src = "";
  }
});
</script>

<style scoped>
.audio-viewer {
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

.audio-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 600px;
  width: 100%;
  max-height: 100%;
}

.audio-player-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 2rem;
  border-radius: 12px;
  background: rgb(var(--v-theme-surface-variant));
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  width: 100%;
}

.audio-icon {
  margin-bottom: 1.5rem;
  color: rgb(var(--v-theme-primary));
}

.audio-controls {
  width: 100%;
  border-radius: 8px;
}

.audio-info {
  margin-top: 1.5rem;
  text-align: center;
  max-width: 100%;
}

.audio-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  margin-bottom: 0.5rem;
  word-break: break-word;
}

.audio-metadata {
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

/* Responsive design */
@media (max-width: 768px) {
  .audio-viewer {
    padding: 1rem;
  }

  .audio-player-wrapper {
    padding: 1.5rem;
  }

  .audio-metadata {
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
  }
}
</style>
