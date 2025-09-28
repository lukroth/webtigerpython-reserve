<template>
  <Alerts />
  <splitpanes class="default-theme" @resize="dispatchResize">
    <pane
      :size="tutorialSize"
      v-if="tutorialSize > 0"
      style="position: relative"
    >
      <Tutorials class="overflow-y-auto" />
      <v-btn
        v-if="tutorialSize > 0"
        color="primary"
        position="absolute"
        :style="{ bottom: '5%', right: '0', transform: 'translateX(20%)' }"
        @click.stop="handleTutorial"
        style="z-index: 100"
        size="x-small"
        rounded="100"
        height="30"
      >
        <v-icon> mdi-arrow-expand-left </v-icon>
      </v-btn>
    </pane>
    <pane>
      <v-btn
        v-if="tutorialSize == 0 && !hideTopBar"
        color="primary"
        position="absolute"
        :style="{ bottom: '5%', transform: 'translateX(-20%)' }"
        @click.stop="handleTutorial"
        style="z-index: 100"
        size="x-small"
        height="30"
      >
        <v-icon> mdi-arrow-expand-right </v-icon>
      </v-btn>
      <MainWindowPart
        v-if="Array.isArray(layout)"
        :layout="typeof layout == 'string' ? [layout] : layout"
        :horizontal="false"
      >
      </MainWindowPart>
    </pane>
  </splitpanes>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { dispatchResize } from "@/utils";
import { storeToRefs } from "pinia";
import { Pane, Splitpanes } from "splitpanes";
import "splitpanes/dist/splitpanes.css";
import { defineComponent } from "vue";
import Alerts from "./Alerts/Alerts.vue";
import MainWindowPart from "./MainWindowPart.vue";
import { loadDocs } from "./Tutorials/TutorialRouter";
import Tutorials from "./Tutorials/Tutorials.vue";

export default defineComponent({
  setup() {
    const { tutorialSize, layout, hideTopBar } = storeToRefs(appStateStore());

    async function handleTutorial() {
      loadDocs();
      if (tutorialSize.value > 0) {
        tutorialSize.value = 0;
      } else {
        tutorialSize.value = 20;
      }
    }

    return {
      tutorialSize,
      handleTutorial,
      dispatchResize,
      layout,
      hideTopBar,
    };
  },
  components: {
    Splitpanes,
    Pane,
    Alerts,
    Tutorials,
    MainWindowPart,
  },
});
</script>

<style>
.splitpanes__pane {
  box-shadow: 0 0 5px rgba(0, 0, 0, 0.2) inset;
  justify-content: center;
  align-items: center;
}

.splitpanes--vertical > .splitpanes__splitter {
  min-width: 6px;
  background: linear-gradient(
    rgb(var(--v-theme-primary)),
    rgb(var(--v-theme-primary))
  );
}

.splitpanes--vertical > .splitpanes__splitter ::before {
  left: -30;
  right: -30;
}

.splitpanes--horizontal > .splitpanes__splitter {
  min-height: 6px;
  background: linear-gradient(
    rgb(var(--v-theme-primary)),
    rgb(var(--v-theme-primary))
  );
}

.splitpanes--horizontal > .splitpanes__splitter ::before {
  top: -30;
  bottom: -30;
}
</style>
<style lang="scss">
// get rid of splitpane animations
.splitpanes {
  &__pane {
    .splitpanes--vertical & {
      transition: none;
    }
    .splitpanes--horizontal & {
      transition: none;
    }
    .splitpanes--dragging & {
      transition: none;
    }
  }
}
</style>
