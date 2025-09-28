<template>
  <canvas
    tabindex="-1"
    ref="offscreenCanvas"
    id="offscreenCanvas"
    :class="autoHeight ? 'h-100' : ''"
  />
</template>

<script lang="ts">
import { defineComponent, onMounted, ref } from "vue";
import { tabStore } from "./tabStore";

const offscreenCanvas = ref<HTMLCanvasElement | null>(null);

export default defineComponent({
  props: {
    index: {
      type: Number,
      required: true,
    },
  },
  setup(props) {
    let autoHeight = ref(true);
    onMounted(() => {
      let tab = tabStore().tabList[props.index];
      tab.canvas = offscreenCanvas.value!;
      offscreenCanvas.value!.focus();
      offscreenCanvas.value!.onclick = () => {
        offscreenCanvas.value!.focus();
      };
      tab.ready = true;
      autoHeight.value = tab.module == "gpanel";
    });
    return {
      offscreenCanvas,
      autoHeight,
    };
  },
});
</script>
