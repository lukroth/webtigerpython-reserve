<script setup lang="ts">
import { type NodeProps } from "@vue-flow/core";
import {
  colorAndAlign,
  customStringify,
  isMultipleData,
  NodeContstants,
} from "../debuggerUtils";

const nodeProps = defineProps<NodeProps>();
const key = () => {
  let retval;
  if (nodeProps.data.multipleElement.key) {
    retval = nodeProps.data.multipleElement.key;
  } else {
    retval = nodeProps.data.index;
  }
  return customStringify(retval);
};

const keyTooltip = () => {
  if (nodeProps.data.multipleElement.key) {
    if (nodeProps.data.multipleElement.key_type) {
      return key() + ": " + nodeProps.data.multipleElement.key_type;
    }
  }
  return key();
};

const val = () => {
  return customStringify(
    typeof nodeProps.data.multipleElement.value === "object" &&
      nodeProps.data.multipleElement.value !== null
      ? nodeProps.data.multipleElement.value.value
      : nodeProps.data.multipleElement.value,
  );
};

const valTooltip = () => {
  return val() + ": " + nodeProps.data.multipleElement.type;
};
</script>
<template>
  <tr
    v-if="nodeProps.data.multipleElement.type == 'subtitle'"
    :height="NodeContstants.ItemHeight"
  >
    <td>{{ $t("console.parameters") }}</td>
    <td></td>
  </tr>
  <tr
    v-else-if="nodeProps.data && nodeProps.data.multipleElement"
    :height="NodeContstants.ItemHeight"
  >
    <v-tooltip
      v-if="nodeProps.data.multipleElement.key"
      location="start"
      :text="keyTooltip()"
    >
      <template v-slot:activator="{ props }">
        <td class="truncate-text" v-bind="props">{{ key() }}</td>
      </template>
    </v-tooltip>
    <td
      v-else-if="
        nodeProps.data.multipleType != 'set' &&
        nodeProps.data.multipleType != 'frozenset'
      "
      class="truncate-text"
    >
      {{ key() }}
    </td>
    <v-tooltip
      v-if="
        !isMultipleData(nodeProps.data.multipleElement.type) &&
        nodeProps.data.multipleElement.type != 'reference' &&
        nodeProps.data.multipleElement.type != 'parameter'
      "
      location="end"
      :text="valTooltip()"
    >
      <template v-slot:activator="{ props }">
        <td
          :class="
            'truncate-text ' +
            colorAndAlign(nodeProps.data.multipleElement.type)
          "
          v-bind="props"
        >
          {{ val() }}
        </td>
      </template>
    </v-tooltip>

    <td
      v-else-if="nodeProps.data.multipleElement.type != 'parameter'"
      class="text-center"
    >
      <v-icon> mdi-vector-line </v-icon>
    </td>
    <td v-else></td>
  </tr>
</template>
<style>
.vue-flow__node-element {
  color: #000;
}
.truncate-text {
  max-width: 100px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  position: relative;
  cursor: pointer;
  -webkit-box-sizing: border-box; /* Safari/Chrome, other WebKit */
  -moz-box-sizing: border-box; /* Firefox, other Gecko */
  box-sizing: border-box; /* Opera/IE 8+ */
}
</style>
