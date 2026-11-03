<template>
  <Alerts />
  <splitpanes class="default-theme" @resize="handleResize">
    <!-- Tutorial Sidebar Pane (leftmost) -->
    <pane
      :size="tutorialSize"
      :min-size="tutorialSize > 0 ? 10 : 0"
      style="position: relative"
      ><div ref="tutorialPane"></div>
      <!-- This is for smooth animation of the tutorial -->
      <div
        :style="{ width: tutorialSizeBefore.toString() + 'vw', height: '100%' }"
      >
        <Tutorials class="overflow-y-auto" />
      </div>
      <v-btn
        v-if="tutorialSize"
        color="primary"
        position="absolute"
        :style="{
          bottom: '96px',
          right: '0',
          transform: 'translateX(10%)',
        }"
        @click.stop="handleTutorial"
        style="z-index: 100"
        size="small"
        icon="mdi-help-circle-outline"
        rounded="0"
        height="32"
        width="32"
      >
        <v-icon>mdi-help-circle-outline</v-icon>
        <v-tooltip activator="parent" location="right">{{
          $t("top-bar.docs-hover")
        }}</v-tooltip>
      </v-btn>
    </pane>
    <!-- FileSystem Sidebar Pane -->
    <pane
      :size="filesystemSize"
      :min-size="filesystemSize > 0 ? 10 : 0"
      style="position: relative"
    >
      <div ref="fileSystemPane"></div>
      <FileSystemSidebar class="overflow-y-auto" v-if="fsReady" />
      <!-- Tutorial button on left border of FileSystem when Tutorial is closed -->
      <v-btn
        v-if="tutorialSize == 0 && !hideTopBar"
        color="primary"
        position="absolute"
        :style="{ bottom: '96px', left: '0', transform: 'translateX(-10%)' }"
        @click.stop="handleTutorial"
        style="z-index: 100"
        size="small"
        icon="mdi-help-circle-outline"
        rounded="0"
        height="32"
        width="32"
      >
        <v-icon>mdi-help-circle-outline</v-icon>
        <v-tooltip activator="parent" location="right">{{
          $t("top-bar.docs-hover")
        }}</v-tooltip>
      </v-btn>
      <!-- FileSystem close button on right border -->
      <v-btn
        v-if="filesystemSize"
        color="primary"
        position="absolute"
        :style="{ bottom: '144px', right: '0', transform: 'translateX(10%)' }"
        @click.stop="handleFileSystem"
        style="z-index: 100"
        size="small"
        icon="mdi-folder-outline"
        rounded="0"
        height="32"
        width="32"
      >
        <v-icon>mdi-folder-outline</v-icon>
        <v-tooltip activator="parent" location="right">{{
          $t("top-bar.file-system-hover")
        }}</v-tooltip>
      </v-btn>
    </pane>
    <pane :size="mainWindowSize">
      <!-- Tutorial button when both sidebars are closed -->
      <v-btn
        v-if="tutorialSize == 0 && filesystemSize == 0 && !hideTopBar"
        color="primary"
        position="absolute"
        :style="{ bottom: '96px', transform: 'translateX(-10%)' }"
        @click.stop="handleTutorial"
        style="z-index: 100"
        size="small"
        icon="mdi-help-circle-outline"
        rounded="0"
        height="32"
        width="32"
      >
        <v-icon>mdi-help-circle-outline</v-icon>
        <v-tooltip activator="parent" location="right">{{
          $t("top-bar.docs-hover")
        }}</v-tooltip>
      </v-btn>
      <!-- FileSystem button when both sidebars are closed -->
      <v-btn
        v-if="filesystemSize == 0 && tutorialSize == 0 && !hideTopBar"
        color="primary"
        position="absolute"
        :style="{ bottom: '144px', transform: 'translateX(-10%)' }"
        @click.stop="handleFileSystem"
        style="z-index: 100"
        size="small"
        icon="mdi-folder-outline"
        rounded="0"
        height="32"
        width="32"
      >
        <v-icon>mdi-folder-outline</v-icon>
        <v-tooltip activator="parent" location="right">{{
          $t("top-bar.file-system-hover")
        }}</v-tooltip>
      </v-btn>
      <!-- FileSystem button when only Tutorial is open -->
      <v-btn
        v-if="filesystemSize == 0 && tutorialSize > 0 && !hideTopBar"
        color="primary"
        position="absolute"
        :style="{ bottom: '144px', transform: 'translateX(-10%)' }"
        @click.stop="handleFileSystem"
        style="z-index: 100"
        size="small"
        icon="mdi-folder-outline"
        rounded="0"
        height="32"
        width="32"
      >
        <v-icon>mdi-folder-outline</v-icon>
        <v-tooltip activator="parent" location="right">{{
          $t("top-bar.file-system-hover")
        }}</v-tooltip>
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
import {
  computed,
  defineComponent,
  onMounted,
  ref,
  watch,
  type Ref,
} from "vue";
import Alerts from "./Alerts/Alerts.vue";
import FileSystemSidebar from "./FileSystem/FileSystemSidebar.vue";
import MainWindowPart from "./MainWindowPart.vue";
import { loadDocs } from "./Tutorials/TutorialRouter";
import Tutorials from "./Tutorials/Tutorials.vue";

export default defineComponent({
  setup() {
    const {
      tutorialSize,
      filesystemSize,
      layout,
      hideTopBar,
      fsReady,
      execState,
    } = storeToRefs(appStateStore());
    const tutorialSizeBefore = ref(
      tutorialSize.value > 0 ? tutorialSize.value : 20,
    );
    const filesystemSizeBefore = ref(
      filesystemSize.value > 0 ? filesystemSize.value : 20,
    );
    let mainWindowSize = computed(
      () => 100 - tutorialSize.value - filesystemSize.value,
    );

    // Restore FileSystemSidebar state (filesystemSize value) from sessionStorage on mount
    onMounted(() => {
      const fsSlider = getSlider(fileSystemPane.value);
      if (fsSlider)
        fsSlider.style.display = filesystemSize.value > 0 ? "" : "none";

      const tutSlider = getSlider(tutorialPane.value);
      if (tutSlider)
        tutSlider.style.display = tutorialSize.value > 0 ? "" : "none";
    });

    function handleFileSystem() {
      filesystemSize.value =
        filesystemSize.value > 0 ? 0 : filesystemSizeBefore.value;
    }

    function handleTutorial() {
      loadDocs();
      tutorialSize.value =
        tutorialSize.value > 0 ? 0 : tutorialSizeBefore.value;
    }

    function getSlider(el: HTMLElement | null) {
      return el?.parentElement?.nextElementSibling as HTMLElement | null;
    }

    // This is to make splitpanes / handles disapper without resizing issues
    let tutorialPane: Ref<HTMLElement | null> = ref(null);
    let fileSystemPane: Ref<HTMLElement | null> = ref(null);

    watch(filesystemSize, (newVal: number) => {
      const slider = getSlider(fileSystemPane.value)!;
      slider.style.display = newVal > 0 ? "" : "none";
      filesystemSizeBefore.value =
        newVal > 0 ? newVal : filesystemSizeBefore.value;
    });

    watch(tutorialSize, (newVal: number) => {
      const slider = getSlider(tutorialPane.value)!;
      slider.style.display = newVal > 0 ? "" : "none";
      tutorialSizeBefore.value = newVal > 0 ? newVal : tutorialSizeBefore.value;
    });

    watch(filesystemSizeBefore, (newVal) => {
      console.log(newVal);
    });

    /**
     * Synchronizes resizes with tutorialsize / Filesystemsize
     * @param ev resize event
     */
    function handleResize(ev: any) {
      if (tutorialSize.value > 0) {
        tutorialSize.value = ev.panes[0].size;
      }
      if (filesystemSize.value > 0) {
        filesystemSize.value = ev.panes[1].size;
      }
      dispatchResize();
    }

    return {
      tutorialSize,
      tutorialSizeBefore,
      filesystemSize,
      filesystemSizeBefore,
      mainWindowSize,
      handleTutorial,
      layout,
      hideTopBar,
      handleFileSystem,
      handleResize,
      tutorialPane,
      fileSystemPane,
      fsReady,
      execState,
    };
  },
  components: {
    Splitpanes,
    Pane,
    Alerts,
    Tutorials,
    MainWindowPart,
    FileSystemSidebar,
  },
});
</script>

<style>
/* make them appear in front of buttons */
.splitpanes__splitter {
  z-index: 150;
}

.splitpanes--vertical > .splitpanes__splitter {
  min-width: 6px;
  background: linear-gradient(
    rgb(var(--v-theme-primary)),
    rgb(var(--v-theme-primary))
  );
}

.splitpanes--horizontal > .splitpanes__splitter {
  min-height: 6px;
  background: linear-gradient(
    rgb(var(--v-theme-primary)),
    rgb(var(--v-theme-primary))
  );
}
</style>
<style lang="scss"></style>
