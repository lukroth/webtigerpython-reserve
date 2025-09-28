<template>
  <canvas
    :id="'database-canvas'"
    ref="dbCanvas"
    style="width: 100%; height: 100%"
  />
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
      const d3Handler = new DatabaseD3Handler(dbCanvas.value!);
      tabStore().tabList[props.index].handler = d3Handler;
      tabStore().tabList[props.index].ready = true;
    });
    return {
      dbCanvas,
    };
  },
});
</script>
