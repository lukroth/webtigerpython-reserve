<template>
  <v-hover v-slot="{ isHovering, props }">
    <v-card class="h-100" v-bind="props">
      <v-card-text
        class="overflow-y-auto"
        style="
          white-space: pre-line;
          font-family: monospace;
          max-height: 100%;
          display: flex;
          flex-direction: column-reverse;
        "
        data-testid="console"
      >
        <v-progress-circular
          v-if="execState == 'running'"
          indeterminate
          color="primary"
          class="d-flex align-center"
          style="flex-shrink: 0"
          data-testid="codeRunning"
        ></v-progress-circular>
        <pre>{{ output }}</pre>
      </v-card-text>
      <v-overlay
        v-if="isHovering"
        :model-value="isHovering"
        :scrim="false"
        scroll-strategy="reposition"
        contained
        class="align-start justify-end ma-3"
        persistent
        no-click-animation
      >
        <v-btn
          class="mr-2"
          v-if="voiceMode"
          @click.stop="() => speakCode(output)"
          icon
          color="primary"
        >
          <v-icon>mdi-volume-high</v-icon>
          <v-tooltip activator="parent" location="bottom"
            >{{ $t("console.read-output") }}
          </v-tooltip>
        </v-btn>
        <v-btn
          class="mr-2"
          v-if="voiceMode"
          @click.stop="abortSpeech"
          icon
          color="primary"
        >
          <v-icon>mdi-stop</v-icon>
          <v-tooltip activator="parent" location="bottom"
            >{{ $t("console.stop-read") }}
          </v-tooltip>
        </v-btn>
        <v-btn @click.stop="copyToClipboard(output)" icon color="primary">
          <v-icon> mdi-content-copy </v-icon>
          <v-tooltip activator="parent" location="bottom"
            >{{ $t("console.copy-button-hover") }}
          </v-tooltip>
        </v-btn>
      </v-overlay>
    </v-card>
  </v-hover>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { abortSpeech, speakCode } from "@/sound/textToSpeech";
import { storeToRefs } from "pinia";
import { defineComponent } from "vue";
import { alertStore } from "../Alerts/alertStore";
import { consoleStore } from "./consoleStore";

export default defineComponent({
  name: "App",
  setup() {
    const { execState, voiceMode } = storeToRefs(appStateStore());

    async function copyToClipboard(text: string) {
      navigator.clipboard.writeText(text).then(() => {
        alertStore().showAlert("success", "console.copy-success");
      });
    }
    // reference to pyodide in / output / execution
    const { output } = storeToRefs(consoleStore());

    return {
      output,
      execState,
      copyToClipboard,
      voiceMode,
      abortSpeech,
      speakCode,
    };
  },
});
</script>

<style>
pre {
  white-space: pre-wrap; /* Allows for wrapping while preserving whitespace */
}
</style>
