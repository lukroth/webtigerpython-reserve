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
            createFileSystemShareLink(WebEduPyLink()).then((link) => {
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
            createFileSystemShareLink(webTigerPythonLink()).then((link) => {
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
        <v-list-item
          @click.stop="openFilesDrawer"
          prepend-icon="mdi-file-plus"
          data-testid="addFile"
        >
          {{ $t("options-bar.add-file") }}
        </v-list-item>
      </v-list>
    </v-expansion-panel-text>
  </v-expansion-panel>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { createFileSystemShareLink } from "@/fileSystemLinkSharing";
import { WebEduPyLink, webTigerPythonLink } from "@/utils";
import { storeToRefs } from "pinia";
import { defineComponent } from "vue";
import VueMarkdown from "vue-markdown-render";
import { codeStore } from "../Editor/codeStore";

export default defineComponent({
  setup() {
    const {
      vanillaPython,
      voiceMode,
      voiceRate,
      filesystemSize,
      optionsDrawer,
    } = storeToRefs(appStateStore());

    /**
     * Opens the file system drawer instead of directly launching a native
     * file picker - actually adding a file happens from there.
     */
    function openFilesDrawer() {
      filesystemSize.value =
        filesystemSize.value > 0 ? filesystemSize.value : 20;
      optionsDrawer.value = false;
    }

    return {
      openFilesDrawer,
      vanillaPython,
      voiceMode,
      voiceRate,
      window,
      createFileSystemShareLink,
      WebEduPyLink,
      webTigerPythonLink,
    };
  },
  components: { VueMarkdown },
});
</script>
