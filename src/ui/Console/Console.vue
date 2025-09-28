<template>
  <!-- @vue-ignore -->
  <v-card class="h-100 rounded-0">
    <v-tabs
      v-if="debugMode && execState != 'init'"
      v-model="tab"
      align-tabs="start"
    >
      <v-tab :value="1" @click="onTabClick(1)">Output</v-tab>
      <v-tab :value="2" @click="onTabClick(2)" data-testid="debuggerTab"
        >Debugger</v-tab
      >
    </v-tabs>
    <!-- @vue-ignore -->
    <div :style="{ height: debugMode ? 'calc(100% - 48px)' : '100%' }">
      <v-window disabled v-model="tab" class="h-100">
        <div
          v-if="execState == 'init'"
          class="d-flex flex-column justify-center align-center"
          style="height: 100%"
        >
          <h4 class="text-center pt-4">{{ $t("console.logo-support") }}</h4>
          <div
            style="
              display: grid;
              grid-template-columns: repeat(2, 1fr);
              grid-template-rows: auto auto; /* 2 rows */
              justify-items: center; /* Center logos horizontally */
              align-items: center; /* Center logos vertically */
              height: 70%;
              padding-bottom: 10%;
              gap: 5%;
            "
          >
            <div class="logo-wrapper">
              <img
                :src="
                  darkMode
                    ? '/assets/img/ethz_logo_white.svg'
                    : '/assets/img/ethz_logo_black.svg'
                "
              />
            </div>
            <div class="logo-wrapper">
              <img
                v-if="$i18n.locale != 'de'"
                :src="
                  darkMode
                    ? '/assets/img/algodi-logo-darkmode-en.png'
                    : '/assets/img/algodi-logo-en.png'
                "
              />
              <img
                v-else
                :src="
                  darkMode
                    ? '/assets/img/algodi-logo-darkmode-de.png'
                    : '/assets/img/algodi-logo-de.png'
                "
              />
            </div>
            <div class="logo-wrapper">
              <img src="/assets/img/abz-web-logo.png" />
            </div>
            <div class="logo-wrapper">
              <img style="height: 80%" src="/assets/img/klett-logo.svg" />
            </div>
          </div>
        </div>
        <v-window-item v-else class="h-100" :key="1" :value="1">
          <ConsoleOutput />
        </v-window-item>
        <v-window-item class="h-100" :key="2" :value="2" id="output-window">
          <ConsoleDebugger ref="consoleDebugger" />
        </v-window-item>
      </v-window>
    </div>
  </v-card>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { pyodideStore } from "@/pyodide/pyodideStore";
import { storeToRefs } from "pinia";
import { defineComponent, nextTick, ref, watch } from "vue";
import ConsoleOutput from "./ConsoleOutput.vue";
import ConsoleDebugger from "./Debugger/ConsoleDebugger.vue";

export default defineComponent({
  components: { ConsoleDebugger, ConsoleOutput },
  setup() {
    const tab = ref(1);
    const { darkMode, debugMode, execState } = storeToRefs(appStateStore());

    // Function to update the z-index of all leader lines
    const updateLeaderLineZIndex = (zIndex: number) => {
      nextTick(() => {
        const leaderLines = document.querySelectorAll(".leader-line");
        leaderLines.forEach((line) => {
          (line as HTMLElement).style.zIndex = zIndex.toString();
        });
      });
    };

    // Function to trigger a scroll event on the scroll container with a delay
    const triggerScrollEvent = () => {
      setTimeout(() => {
        nextTick(() => {
          const debuggerComponent = document.querySelector(".scroll-container");
          if (debuggerComponent) {
            debuggerComponent.dispatchEvent(new Event("scroll"));
          }
        });
      }, 250); // Introduce a 250ms delay before triggering the scroll event (after sliding left)
    };

    // Function to handle tab clicks
    const onTabClick = (tabValue: number) => {
      tab.value = tabValue;

      // Ensure the lines are updated after switching tabs
      setTimeout(() => {
        updateLeaderLineZIndex(tabValue === 1 ? -1 : 900);
        if (tabValue === 2) {
          triggerScrollEvent(); // Trigger scroll event when clicking on "Debugger"
        }
      }, 100); // 100ms delay to ensure all elements are fully rendered (after sliding left)
    };

    watch(debugMode, async (newMode, oldMode) => {
      if (newMode == false) {
        pyodideStore().abortPyodide();
        tab.value = 1;
      }
    });

    return {
      tab,
      onTabClick,
      debugMode,
      execState,
      darkMode,
    };
  },
});
</script>
<style>
.logo-wrapper {
  width: 100%;
  height: 100%;
  max-width: 80%;
  max-height: 80%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.logo-wrapper img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
