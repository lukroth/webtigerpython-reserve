<script setup lang="ts">
import { Handle, Position, useVueFlow, type NodeProps } from "@vue-flow/core";
import { Ref, ref } from "vue";
import {
  colorAndAlign,
  getKeyStyle,
  customStringify,
  isMultipleData,
  NodeContstants,
} from "../debuggerUtils";

const nodeProps = defineProps<NodeProps>();

const val = () => {
  return customStringify(nodeProps.data.stackElement.value);
};

const valTooltip = () => {
  return val() + ": " + nodeProps.data.stackElement.type;
};
</script>
<template>
  <tr
    v-if="nodeProps.data && nodeProps.data.stackElement"
    ref="pos"
    :height="NodeContstants.ItemHeight"
  >
    <v-tooltip location="start" :text="nodeProps.data.stackElement.key">
      <template v-slot:activator="{ props }">
        <td
          v-bind="props"
          :style="getKeyStyle(nodeProps.data.stackElement.key)"
          class="truncate-text"
        >
          {{ nodeProps.data.stackElement.key }}
        </td>
      </template>
    </v-tooltip>
    <v-tooltip
      v-if="
        !isMultipleData(nodeProps.data?.stackElement.type) &&
        nodeProps.data.stackElement.type != 'reference'
      "
      location="end"
      :text="valTooltip()"
    >
      <template v-slot:activator="{ props }">
        <td
          :class="
            'truncate-text ' + colorAndAlign(nodeProps.data.stackElement.type)
          "
          v-bind="props"
        >
          {{ val() }}
        </td>
      </template>
    </v-tooltip>

    <td v-else class="text-center">
      <v-icon> mdi-vector-line </v-icon>
    </td>
  </tr>
</template>
<style>
.vue-flow__node-element {
  color: #000;
}
</style>
