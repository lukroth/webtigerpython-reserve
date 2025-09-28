<template>
  <canvas ref="turtleCanvas" id="turtleCanvas" />
</template>

<script lang="ts">
import { defineComponent, onMounted, onUnmounted, ref } from "vue";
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
    const turtleCanvas = ref<HTMLCanvasElement | null>(null);
    let handler: TurtlePixiHandler | null = null;
    function resizeCanvas() {
      const [x, y] = tabStore().size();
      handler!.setCanvasSize(x, y);
    }
    // On mount, init the turtle canvas
    onMounted(() => {
      addEventListener("resize", resizeCanvas);
      handler = new TurtlePixiHandler(turtleCanvas.value as HTMLCanvasElement);
      handler.animate();
      tabStore().tabList[props.index].handler = handler;
      tabStore().tabList[props.index].ready = true;
    });

    onUnmounted(() => {
      removeEventListener("resize", resizeCanvas);
      handler?.cleanUp();
    });

    return {
      turtleCanvas,
    };
  },
});
</script>
