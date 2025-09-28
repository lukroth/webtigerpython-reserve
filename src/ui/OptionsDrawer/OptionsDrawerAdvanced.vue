<template>
  <v-expansion-panel
    :title="$t('options-bar.advanced-settings')"
    value="adv_panel"
  >
    <v-expansion-panel-text>
      <v-list class="pl-0">
        <v-list-item
          prepend-icon="mdi-account-voice"
          style="position: relative"
          @click.stop="
            () => {
              voiceMode = !voiceMode;
            }
          "
        >
          {{ $t("options-bar.voice-assistant") }}
          <template #append>
            <v-switch
              v-model="voiceMode"
              density="comfortable"
              style="position: absolute; top: 0%; bottom: 0%; right: 8%"
              :color="'rgb(var(--v-theme-success)'"
            />
          </template>
        </v-list-item>
        <div v-if="voiceMode" style="padding: 0px 20px">
          <div class="text-caption">
            {{ $t("options-bar.voice-velocity") }}
          </div>
          <v-slider v-model="voiceRate"></v-slider>
        </div>
        <v-list-item
          @click.stop="
            exportCodeConfigLink(false, WebEduPyLink()).then((link) => {
              window.location.replace(link);
            })
          "
          prepend-icon="mdi-snake"
          v-if="!vanillaPython"
        >
          <v-tooltip activator="parent" location="start" width="300">
            <vue-markdown :source="$t('options-bar.wtp-tooltip') || ''" />
          </v-tooltip>
          WebEduPy
        </v-list-item>
        <v-list-item
          @click.stop="
            exportCodeConfigLink(false, webTigerPythonLink()).then((link) => {
              window.location.replace(link);
            })
          "
          v-else
        >
          <v-tooltip activator="parent" location="start" width="300">
            <vue-markdown :source="$t('options-bar.wtp-tooltip') || ''" />
          </v-tooltip>
          WebTigerPython
          <template #prepend>
            <v-icon icon="customicons icon-tigerjython"> </v-icon>
          </template>
        </v-list-item>
        <v-list-item @click.stop="addFile" prepend-icon="mdi-file-plus">
          {{ $t("options-bar.add-file") }}
        </v-list-item>
        <v-list-item @click.stop="clearFiles" prepend-icon="mdi-file-minus">
          {{ $t("options-bar.clear-files") }}
        </v-list-item>
      </v-list>
    </v-expansion-panel-text>
  </v-expansion-panel>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import {
  exportCodeConfigLink,
  WebEduPyLink,
  webTigerPythonLink,
} from "@/utils";
import { storeToRefs } from "pinia";
import { defineComponent } from "vue";
import VueMarkdown from "vue-markdown-render";
import { codeStore } from "../Editor/codeStore";

export default defineComponent({
  setup() {
    const { vanillaPython, voiceMode, voiceRate } =
      storeToRefs(appStateStore());
    return {
      addFile: codeStore().addFile,
      clearFiles: codeStore().clearFiles,
      vanillaPython,
      voiceMode,
      voiceRate,
      window,
      exportCodeConfigLink,
      WebEduPyLink,
      webTigerPythonLink,
    };
  },
  components: { VueMarkdown },
});
</script>
