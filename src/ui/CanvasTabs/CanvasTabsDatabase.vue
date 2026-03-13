<template>
  <v-hover v-slot="{ isHovering, props }">
    <v-card class="h-100" v-bind="props">
      <v-overlay
        :model-value="!!isHovering"
        :scrim="false"
        contained
        persistent
        no-click-animation
        class="align-start justify-end ma-3"
      >
        <v-btn class="mr-2" icon @click="zoomIn" color="primary">
          <v-icon size="large">mdi-magnify-plus-outline</v-icon>
        </v-btn>

        <v-btn class="mr-2" icon @click="zoomOut" color="primary">
          <v-icon size="large">mdi-magnify-minus-outline</v-icon>
        </v-btn>

        <v-btn icon @click="recenter" color="primary">
          <v-icon size="large">mdi-target-variant</v-icon>
        </v-btn>
      </v-overlay>

      <canvas
        :id="'database-canvas'"
        ref="dbCanvas"
        style="width: 100%; height: 100%"
      />
    </v-card>
  </v-hover>
</template>

<script lang="ts">
import { defineComponent, onMounted, Ref, ref } from "vue";
import { DatabaseD3Handler } from "./database/DatabaseD3Handler";
import { tabStore } from "./tabStore";

export default defineComponent({
  name: "CanvasTabsDatabase",
  props: {
    index: {
      type: Number,
      required: true,
    },
  },
  setup(props) {
    // /**
    const dbCanvas: Ref<null | HTMLCanvasElement> = ref(null);
    let d3Handler: DatabaseD3Handler | null = null;
    //  * Called for each DB’s <canvas> on render. We tie
    //  * the DB name to the actual canvas DOM element.
    //  */
    // function initDbCanvas(
    //   dbName: string,
    //   el: Element | ComponentPublicInstance | null,
    // ) {

    //   // If the ref came from a component, grab its root element.
    //   const canvas =
    //     el instanceof HTMLCanvasElement
    //       ? el
    //       : ((el as ComponentPublicInstance).$el as HTMLCanvasElement);

    //   databaseStore.initDatabaseTabCanvas(dbName, canvas);
    // }

    // /**
    //  * Called when user clicks the close "X" on a tab
    //  */
    // function onCloseTab(index: number) {
    //   databaseStore.closeDatabaseTab(index);
    //   if (activeDbTab.value >= databaseStore.dbTabs.length) {
    //     activeDbTab.value = databaseStore.dbTabs.length - 1;
    //   }
    // }
    onMounted(() => {
      d3Handler = new DatabaseD3Handler(dbCanvas.value!);
      tabStore().tabList[props.index].handler = d3Handler;
      tabStore().tabList[props.index].ready = true;
    });
    function zoomIn() {
      d3Handler?.zoom(1.1);
    }

    function zoomOut() {
      d3Handler?.zoom(0.9);
    }

    function recenter() {
      d3Handler?.recenter();
    }

    return {
      dbCanvas,
      zoomIn,
      zoomOut,
      recenter,
    };
  },
});
</script>
