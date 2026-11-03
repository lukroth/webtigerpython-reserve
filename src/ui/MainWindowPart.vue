<template>
  <splitpanes :horizontal="horizontal" @resize="dispatchResize">
    <pane v-for="item in layout" :size="item.size || 100 / layout!.length">
      <Console v-if="item == 'Console' || item.type == 'Console'"></Console>
      <template v-if="item == 'Editor' || item.type == 'Editor'">
        <FileNameBar
          v-if="shouldShowFileNameBar"
          :fileName="codeStore().currentOpenFile"
        />
        <Editor :has-file-name-bar="shouldShowFileNameBar" v-if="fsReady" />
      </template>
      <CanvasTabs v-if="item == 'Canvas' || item.type == 'Canvas'"></CanvasTabs>
      <MainWindowsPart
        v-if="Array.isArray(item)"
        :layout="item"
        :horizontal="!horizontal"
      ></MainWindowsPart>
      <MainWindowsPart
        v-if="item instanceof Object"
        :layout="item.type"
        :horizontal="!horizontal"
      ></MainWindowsPart>
    </pane>
  </splitpanes>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { getAllFilePathsFS } from "@/file_system/fs_main";
import { dispatchResize } from "@/utils";
import { storeToRefs } from "pinia";
import { Pane, Splitpanes } from "splitpanes";
import "splitpanes/dist/splitpanes.css";
import { computed, defineComponent, onMounted, ref, watch } from "vue";
import CanvasTabs from "./CanvasTabs/CanvasTabs.vue";
import Console from "./Console/Console.vue";
import Editor from "./Editor/Editor.vue";
import { codeStore } from "./Editor/codeStore";
import FileNameBar from "./FileSystem/FileNameBar.vue";

export default defineComponent({
  props: {
    layout: Array<any>,
    horizontal: Boolean,
  },
  name: "MainWindowsPart",
  setup(props) {
    const { filesystemSize, fsReady } = storeToRefs(appStateStore());
    const fileCount = ref<number>(0);

    // Compute whether to show FileNameBar:
    // Hide it if file system is collapsed AND there is only a single main.py file
    const shouldShowFileNameBar = computed(() => {
      return (
        filesystemSize.value > 0 ||
        fileCount.value > 1 ||
        codeStore().currentOpenFile !== "main.py"
      );
    });

    // Update file count
    async function updateFileCount() {
      try {
        const { files } = await getAllFilePathsFS();
        fileCount.value = files.length;
      } catch (error) {
        console.error("Error getting file count:", error);
        fileCount.value = 0;
      }
    }

    // Listen for file system changes
    const handleFileSystemChange = () => {
      updateFileCount();
    };

    onMounted(() => {
      window.addEventListener("files-fs-changed", handleFileSystemChange);
    });

    // The file worker is created asynchronously by initFileSystem() during app
    // setup, so counting files straight from onMounted() raced it and logged
    // "getFileWorkerRemote() called before the file worker was created" on
    // every load. fsReady is the store's signal that the workspace can be
    // queried; immediate:true still covers the case where it is already set by
    // the time this component mounts.
    watch(
      fsReady,
      (ready) => {
        if (ready) updateFileCount();
      },
      { immediate: true },
    );

    return {
      layout: props.layout,
      horizontal: props.horizontal,
      dispatchResize,
      filesystemSize,
      shouldShowFileNameBar,
      codeStore,
      fsReady,
    };
  },
  components: { Console, Editor, CanvasTabs, Splitpanes, Pane, FileNameBar },
});
</script>
