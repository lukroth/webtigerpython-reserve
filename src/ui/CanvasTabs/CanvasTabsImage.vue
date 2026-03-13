<template>
  <v-hover v-slot="{ isHovering, props }">
    <v-card class="h-100" v-bind="props">
      <v-overlay
        v-if="isHovering && !eventMode"
        :model-value="isHovering"
        :scrim="false"
        contained
        persistent
        no-click-animation
        class="align-start justify-end ma-3"
      >
        <v-btn class="mr-2" icon @click.stop="blur = !blur" color="primary">
          <v-icon size="large">{{ blur ? "mdi-blur" : "mdi-blur-off" }}</v-icon>
          <v-tooltip activator="parent" location="bottom">
            {{ $t("canvas.image.antialiasing") }}</v-tooltip
          >
        </v-btn>
        <v-btn class="mr-2" icon @click.stop="downloadImage" color="primary">
          <v-icon size="large">mdi-download</v-icon>
          <v-tooltip activator="parent" location="bottom">
            {{ $t("canvas.image.download") }}</v-tooltip
          >
        </v-btn>
      </v-overlay>
      <v-img :image-class="blur ? '' : 'pixelated'" :src="currTab?.data" />
    </v-card>
  </v-hover>
</template>

<script lang="ts">
import { blur } from "d3";
import { storeToRefs } from "pinia";
import { defineComponent, onMounted, ref, type Ref } from "vue";
import { canvasStore } from "./canvasStore";
import { tabStore, type Tab } from "./tabStore";

export default defineComponent({
  name: "CanvasTabsDatabase",
  props: {
    index: {
      type: Number,
      required: true,
    },
  },
  setup(props) {
    const blur = ref(true);
    const { eventMode } = storeToRefs(canvasStore());
    let currTab: Ref<null | Tab> = ref(null);

    onMounted(() => {
      currTab.value = tabStore().tabList[props.index];
      currTab.value.ready = true;
    });

    function downloadImage() {
      const url = currTab.value?.data;
      if (!url) return;

      Object.assign(document.createElement("a"), {
        href: url,
        download: "image",
      }).click();
    }

    return {
      currTab,
      eventMode,
      downloadImage,
      blur,
    };
  },
});
</script>

<style>
img.pixelated {
  image-rendering: pixelated;
  image-rendering: -moz-crisp-edges;
  image-rendering: crisp-edges;
}
</style>
