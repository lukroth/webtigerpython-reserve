<template>
  <v-hover v-slot="{ isHovering, props }">
    <v-card class="h-100" v-bind="props">
      <v-overlay
        v-if="isHovering && !eventMode && !fixedSizeCanvas"
        :model-value="isHovering"
        :scrim="false"
        contained
        persistent
        no-click-animation
        class="align-start justify-end ma-3"
      >
        <v-btn class="mr-2" icon @click.stop="zoomIn" color="primary">
          <v-icon size="large">mdi-magnify-plus-outline</v-icon>
        </v-btn>
        <v-btn class="mr-2" icon @click.stop="zoomOut" color="primary">
          <v-icon size="large">mdi-magnify-minus-outline</v-icon>
        </v-btn>
        <v-btn icon @click.stop="recenter" color="primary">
          <v-icon size="large"> mdi-target-variant </v-icon>
        </v-btn>
      </v-overlay>
      <canvas ref="turtleCanvas" id="turtleCanvas" />
    </v-card>
  </v-hover>
</template>

<script lang="ts">
import { storeToRefs } from "pinia";
import { defineComponent, onMounted, onUnmounted, shallowRef } from "vue";
import { canvasStore } from "./canvasStore";
import { TurtlePixiHandler } from "./gturtle/TurtlePixiHandler";
import { tabStore } from "./tabStore";

export default defineComponent({
  name: "CanvasTabTurtle",
  props: {
    index: {
      type: Number,
      required: true,
    },
  },
  setup(props) {
    const { eventMode, fixedSizeCanvas } = storeToRefs(canvasStore());

    const turtleCanvas = shallowRef<HTMLCanvasElement | null>(null);
    let handler: TurtlePixiHandler | null = null;
    function resizeCanvas() {
      const [x, y] = tabStore().size();
      console.log(fixedSizeCanvas.value);
      if (!fixedSizeCanvas.value) {
        handler!.setCanvasSize(x, y);
      }
    }
    // On mount, init the turtle canvas
    onMounted(async () => {
      addEventListener("resize", resizeCanvas);
      handler = new TurtlePixiHandler(turtleCanvas.value as HTMLCanvasElement);
      await handler.init();
      handler.animate();
      tabStore().tabList[props.index].handler = handler;
      tabStore().tabList[props.index].ready = true;
    });

    onUnmounted(() => {
      removeEventListener("resize", resizeCanvas);
      handler?.cleanUp();
    });

    function zoomIn() {
      handler?.zoom(1.1);
    }

    function zoomOut() {
      handler?.zoom(0.9);
    }

    function recenter() {
      handler?.resetCanvas();
    }

    return {
      turtleCanvas,
      eventMode,
      fixedSizeCanvas,
      zoomIn,
      zoomOut,
      recenter,
    };
  },
});
</script>
