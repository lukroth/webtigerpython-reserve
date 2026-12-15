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
          <!-- Reserve von tech-exam.ch: keine Logos der ETH und ihrer Partner
               (MPL 2.0 gewaehrt keine Markenrechte), dafuer die Herkunft. -->
          <div class="text-center pt-4 px-4">
            <p>{{ $t("console.reserve-notice") }}</p>
            <p>
              <a
                href="https://github.com/lukroth/webtigerpython-reserve"
                target="_blank"
                rel="noopener noreferrer"
                >{{ $t("console.reserve-source") }}</a
              >
            </p>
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

      // Ensure update after switching tabs
      setTimeout(() => {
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
