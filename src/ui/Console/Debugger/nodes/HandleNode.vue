<script setup lang="ts">
import { Handle, NodeProps, Position } from "@vue-flow/core";
import { isMultipleData, NodeContstants } from "../debuggerUtils";

let h = NodeContstants.ItemHeight;
let w = NodeContstants.ItemWidth / 2;

let height = h.toString() + "px";
let width = w.toString() + "px";

let paddingh = ((h * 1) / 4).toString() + "px";
let paddingw = ((w * 1) / 4).toString() + "px";

let style = {
  height,
  width,
  padding: paddingh,
  "padding-left": paddingw,
  "padding-right": paddingw,
};

const nodeProps = defineProps<NodeProps>();

let isref = false;

if (nodeProps.data!.stackElement) {
  isref = isMultipleData(nodeProps.data.stackElement.type);
} else {
  isref = isMultipleData(nodeProps.data.multipleElement.type);
}
</script>
<template>
  <div :style="style" v-if="isref">
    <Handle type="source" :position="Position.Right" />
  </div>
</template>
