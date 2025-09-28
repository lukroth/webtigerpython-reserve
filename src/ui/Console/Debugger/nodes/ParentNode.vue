<script setup lang="ts">
import { Handle, Position, useVueFlow, type NodeProps } from "@vue-flow/core";

import { computed, Ref, ref, watchEffect } from "vue";
import StackElement from "./StackElement.vue";
import Element from "./Element.vue";
import { NodeContstants } from "../debuggerUtils";
const props = defineProps<NodeProps>();

const leftSide = () => {
  let value = "Name";
  switch (props.data.multipleType) {
    case "tuple":
    case "list":
      value = "Index";
      break;
    case "dict":
      value = "Key";
      break;
    case "frozenset":
    case "set":
      value = "";
      break;
    case "function":
      value = "Arguments";
      break;
    default:
      break;
  }

  return value;
};

const title = () => {
  if (props.data.label == "<module>") {
    return "Global";
  } else {
    return props.data.label;
  }
};

let vueFlowInstance = useVueFlow("wtp");

const childnodes = computed(() => {
  let retval = props.data.children.map((id: string) =>
    vueFlowInstance.findNode(id),
  );
  return retval;
});

const scrollTop = ref(0);

function handleScroll(e: any) {
  scrollTop.value = e.target!.scrollTop;
}

const scrollbarWidth = computed(() => {
  let parentHeight =
    childnodes.value.length * NodeContstants.ItemHeight +
    NodeContstants.TitleHeight +
    NodeContstants.TitleItemHeight;
  let maxParentHeight =
    props.data.type == "stack"
      ? NodeContstants.StackHeight
      : NodeContstants.MultipleHeight;
  let scrollable = maxParentHeight < parentHeight;
  return scrollable ? 25 : 0;
});

watchEffect(() => {
  let Top =
    NodeContstants.TitleHeight +
    NodeContstants.TitleItemHeight -
    NodeContstants.ItemHeight / 2;
  let Bottom =
    (props.data.type == "stack"
      ? NodeContstants.StackHeight
      : NodeContstants.MultipleHeight) -
    NodeContstants.ItemHeight / 2;
  for (let index = 0; index < childnodes.value.length; index++) {
    let x = NodeContstants.ItemWidth / 2;
    let value =
      Top + NodeContstants.ItemHeight * (index + 0.5) - scrollTop.value;
    let y = Math.min(Math.max(value, Top), Bottom);
    vueFlowInstance.updateNode(childnodes.value[index].id, {
      position: { x, y },
      width: 0,
      height: 0,
    });
  }
});
</script>
<template>
  <v-card
    :max-height="
      props.data.type == 'stack'
        ? NodeContstants.StackHeight
        : NodeContstants.MultipleHeight
    "
    :width="NodeContstants.ItemWidth + scrollbarWidth"
    class="overflow-y-auto"
    v-scroll.self="handleScroll"
    :data-testid="`${props.id}-parentNode`"
  >
    <div
      style="
        position: sticky;
        top: 0;
        z-index: 10;
        background-color: rgb(var(--v-theme-surface));
      "
    >
      <div :style="{ height: NodeContstants.TitleHeight.toString() + 'px' }">
        <v-card-title>{{ title() }}</v-card-title>
      </div>
      <v-table>
        <thead>
          <Handle
            v-if="props.data.type == 'multiple'"
            type="source"
            :position="Position.Left"
          />
          <tr>
            <th>{{ leftSide() }}</th>
            <th>{{ props.data.rightSide ? props.data.rightSide : "Value" }}</th>
          </tr>
        </thead>
      </v-table>
    </div>
    <v-table>
      <tbody v-if="props.data.type == 'multiple'">
        <Element v-for="child in childnodes" v-bind="child"></Element>
      </tbody>
      <tbody v-else-if="props.data.type == 'stack'">
        <StackElement v-for="child in childnodes" v-bind="child"></StackElement>
      </tbody>
    </v-table>
  </v-card>
</template>
<style>
th,
td {
  width: 100px; /* Fixed width */
}
.vue-flow__node-parent {
  color: #000;
}
</style>
