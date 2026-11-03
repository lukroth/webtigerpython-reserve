<template>
  <v-app-bar color="primary" prominent v-if="!hideTopBar">
    <v-app-bar-nav-icon
      @click.stop="window.location.href = 'https\:\/\/' + window.location.host"
    >
      <img v-if="!vanillaPython" src="/assets/img/tigerjython-icon.svg" />
      <v-icon v-else> mdi-snake </v-icon>
    </v-app-bar-nav-icon>
    <v-app-bar-title style="flex: 0 1 auto; margin-right: 5%">
      <div className="noselect">
        <div v-if="!vanillaPython" className="text-h5">WebTigerPython</div>
        <div v-else className="text-h5">WebEduPy</div>
        <div
          v-if="window.location.href.includes('test.')"
          className="text-subtitle-2 text-red"
        >
          {{ $t("top-bar.beta-warning") }}
        </div>
        <div
          v-else-if="window.location.href.includes('exp.')"
          className="text-subtitle-2 text-red"
        >
          {{ $t("top-bar.experimental-warning") }}
        </div>
        <div v-else-if="!vanillaPython" className="text-subtitle-2">
          {{ $t("top-bar.tagline") }}
        </div>
      </div>
    </v-app-bar-title>
    <TopBarPyodide v-if="currentDeviceName == '-'" />
    <TopBarDevice v-if="currentDeviceName != '-'" />
    <v-spacer></v-spacer>
    <v-btn @click.stop="reportBug" icon>
      <v-icon> mdi-message-alert-outline </v-icon>
      <v-tooltip activator="parent" location="bottom"
        >{{ $t("top-bar.report-bug") }}
      </v-tooltip>
    </v-btn>
    <v-btn @click.stop="copyUrlToClipboard" icon data-testid="shareButton">
      <v-icon> mdi-share-variant </v-icon>
      <v-tooltip activator="parent" location="bottom"
        >{{ $t("top-bar.share-code") }}
      </v-tooltip>
    </v-btn>
    <v-btn @click.stop="handleSettings" icon data-testid="settingsButton">
      <v-icon>{{ !optionsDrawer ? "mdi-dots-vertical" : "mdi-close" }}</v-icon>
    </v-btn>
    <template v-slot:append> </template>
  </v-app-bar>
</template>

<script lang="ts">
import { storeToRefs } from "pinia";
import { defineComponent } from "vue";

import { appStateStore } from "@/appStateStore";
import { deviceStore } from "@/devices/deviceStore";
import { createFileSystemShareLink } from "@/fileSystemLinkSharing";
import { copyLinkToClipboard } from "@/utils";
import { alertStore } from "../Alerts/alertStore";
import { codeStore } from "../Editor/codeStore";
import { userInputStore } from "../UserInput/userInputStore";
import TopBarDevice from "./TopBarDevice.vue";
import TopBarPyodide from "./TopBarPyodide.vue";

export default defineComponent({
  components: { TopBarPyodide, TopBarDevice },
  setup() {
    // References (Ref) have to be passed with the storetorefs function to be reactive
    const { optionsDrawer, execState, hideTopBar, vanillaPython } =
      storeToRefs(appStateStore());
    const { currentDeviceName } = storeToRefs(deviceStore());

    async function copyUrlToClipboard() {
      const linkPromise = createFileSystemShareLink();
      await copyLinkToClipboard(linkPromise);
      const link = await linkPromise;
      alertStore().showAlert("success", "top-bar.share-code-success");
      if (link.length > 8192) {
        alertStore().showAlert("warning", "top-bar.share-code-warning");
      }
    }
    async function reportBug() {
      try {
        const response: string = await userInputStore().textInput(
          "",
          "",
          "bugreport",
        );
      } catch (error) {
        // in case of abortion of bug report
      }
      return;
    }

    async function handleSettings() {
      optionsDrawer.value = !optionsDrawer.value;
    }

    return {
      codeStore,
      optionsDrawer,
      currentDeviceName,
      execState,
      copyUrlToClipboard,
      window,
      reportBug,
      hideTopBar,
      handleSettings,
      vanillaPython,
    };
  },
});
</script>
