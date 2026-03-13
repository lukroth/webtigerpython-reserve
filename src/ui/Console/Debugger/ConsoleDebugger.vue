<template>
  <v-hover v-slot="{ isHovering, props }">
    <v-card class="h-100" v-bind="props">
      <v-overlay
        :model-value="!!isHovering"
        class="align-start justify-end ma-3"
        :scrim="false"
        contained
        persistent
        no-click-animation
      >
        <v-btn class="mr-2" icon @click="zoomIn" color="white">
          <v-icon size="large">mdi-magnify-plus-outline</v-icon>
        </v-btn>

        <v-btn class="mr-2" icon @click="zoomOut" color="white">
          <v-icon size="large">mdi-magnify-minus-outline</v-icon>
        </v-btn>

        <v-btn icon @click="fitView" color="white">
          <v-icon size="large">mdi-target-variant</v-icon>
        </v-btn>
      </v-overlay>

      <VueFlow :nodes="nodes" :edges="edges" data-testid="debugger-canvas">
        <template #node-parent="props">
          <ParentNode v-bind="props" />
        </template>

        <template #node-element="props">
          <HandleNode v-bind="props" />
        </template>

        <Controls
          :show-interactive="false"
          :show-zoom="false"
          :show-fit-view="false"
        />
        <Background :size="1" bgColor="rgb(var(--v-theme-primary))" />
        <!-- <MiniMap /> -->
      </VueFlow>
    </v-card>
  </v-hover>
</template>

<script lang="ts">
import { Background } from "@vue-flow/background";
import { Controls } from "@vue-flow/controls";
import { Edge, Node, useVueFlow, VueFlow } from "@vue-flow/core";
import { MiniMap } from "@vue-flow/minimap";
import { storeToRefs } from "pinia";
import { defineComponent } from "vue";
import { debuggerStore } from "./debuggerStore";
import HandleNode from "./nodes/HandleNode.vue";
import ParentNode from "./nodes/ParentNode.vue";

// Define types for variables
interface DebuggerVariable {
  key: string;
  type: string;
  value: any;
  id: number;
}

export default defineComponent({
  components: {
    VueFlow,
    Background,
    ParentNode,
    HandleNode,
    Controls,
    MiniMap,
  },
  setup() {
    const { onNodeMouseEnter, onNodeMouseLeave, zoomOnPinch } =
      useVueFlow("wtp");

    zoomOnPinch.value = true;

    // mouse interaction
    onNodeMouseEnter(({ event, node }: { event: Event; node: Node }) => {
      let nodes = [node];
      if (node.parentNode) {
        nodes.push(useVueFlow("wtp").findNode(node.parentNode)!);
      }
      let edges = useVueFlow("wtp").getConnectedEdges(nodes);
      edges.forEach((element: Edge) => {
        element.style = { opacity: 1 };
      });
    });

    onNodeMouseLeave(({ event, node }: { event: Event; node: Node }) => {
      let nodes = [node];
      if (node.parentNode) {
        nodes.push(useVueFlow("wtp").findNode(node.parentNode)!);
      }
      let edges = useVueFlow("wtp").getConnectedEdges(nodes);
      edges.forEach((element: Edge) => {
        element.style = {};
      });
    });
    const { edges, nodes } = storeToRefs(debuggerStore());
    const { zoomIn, zoomOut, fitView } = useVueFlow();

    return {
      nodes,
      edges,
      zoomIn,
      zoomOut,
      fitView,
    };
  },
});
</script>

<style>
/* import the necessary styles for Vue Flow to work */
@import "@vue-flow/core/dist/style.css";

/* import the default theme, this is optional but generally recommended */
@import "@vue-flow/core/dist/theme-default.css";

/* import default controls styles */
@import "@vue-flow/controls/dist/style.css";

@import "@vue-flow/minimap/dist/style.css";

.vue-flow__edge-path {
  stroke: rgba(var(--v-theme-warning));
  opacity: 0.4;
  stroke-width: 3;
}

.vue-flow__edge-path::marker-end {
  color: rgba(var(--v-theme-warning));
}

.vue-flow__arrowhead polyline {
  stroke: rgba(var(--v-theme-warning)) !important;
  fill: rgba(var(--v-theme-warning)) !important;
}
</style>
