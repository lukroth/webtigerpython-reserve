<template>
  <splitpanes :horizontal="horizontal" @resize="dispatchResize">
    <pane v-for="item in layout" :size="item.size || 100 / layout!.length">
      <Console v-if="item == 'Console' || item.type == 'Console'"></Console>
      <Editor v-if="item == 'Editor' || item.type == 'Editor'"> </Editor>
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
import { dispatchResize } from "@/utils";
import { Pane, Splitpanes } from "splitpanes";
import "splitpanes/dist/splitpanes.css";
import { defineComponent } from "vue";
import CanvasTabs from "./CanvasTabs/CanvasTabs.vue";
import Console from "./Console/Console.vue";
import Editor from "./Editor/Editor.vue";

export default defineComponent({
  props: {
    layout: Array<any>,
    horizontal: Boolean,
  },
  name: "MainWindowsPart",
  setup(props) {
    return {
      layout: props.layout,
      horizontal: props.horizontal,
      dispatchResize,
    };
  },
  components: { Console, Editor, CanvasTabs, Splitpanes, Pane },
});
</script>
