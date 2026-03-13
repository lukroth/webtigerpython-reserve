<template>
  <v-card
    data-testid="canvas"
    id="canvas"
    class="pa-0 h-100"
    @contextmenu.prevent
  >
    <!-- Tabs -->
    <v-tabs v-model="activeTab" align-tabs="start" v-if="showTabs">
      <v-tab
        v-for="(tab, index) in tabList"
        :key="tab.title"
        :value="index"
        class="d-flex align-center"
      >
        <span>{{ tab.title }}</span>
        <!-- Close Button -->
        <v-btn
          icon
          variant="text"
          size="small"
          data-testid="pygameQuitButton"
          @click.stop="
            () => {
              tab.onClose ? tab.onClose() : null;
            }
          "
          v-if="tab.onClose"
        >
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </v-tab>
    </v-tabs>
    <!-- TAB CONTENTS -->
    <!-- Tab contents using v-tabs-window -->
    <v-card-text
      :style="{ height: showTabs ? 'calc(100% - 48px)' : '100%' }"
      class="pa-0"
    >
      <v-tabs-window v-model="activeTab" class="h-100">
        <v-tabs-window-item
          v-for="(tab, index) in tabList"
          :key="tab.type"
          :value="index"
          class="h-100"
        >
          <CanvasTabsOffscreen v-if="tab.type == 'canvas'" :index="index" />
          <CanvasTabsDatabase v-if="tab.type == 'database'" :index="index" />
          <MicrobitAndRoboticsSimulator v-if="tab.type == 'simulator'" />
          <CanvasTabsTurtle v-if="tab.type == 'turtle'" :index="index" />
          <CanvasTabsImage v-if="tab.type == 'image'" :index="index" />
        </v-tabs-window-item>
      </v-tabs-window>
    </v-card-text>
  </v-card>
</template>

<script lang="ts">
import { storeToRefs } from "pinia";
import { defineComponent } from "vue";
import CanvasTabsDatabase from "./CanvasTabsDatabase.vue";
import CanvasTabsImage from "./CanvasTabsImage.vue";
import CanvasTabsOffscreen from "./CanvasTabsOffscreen.vue";
import CanvasTabsTurtle from "./CanvasTabsTurtle.vue";
import MicrobitAndRoboticsSimulator from "./roboticsSimulator/MicrobitAndRoboticsSimulator.vue";
import { tabStore } from "./tabStore";

export default defineComponent({
  name: "CanvasTabs",
  setup() {
    const { tabList, activeTab, showTabs } = storeToRefs(tabStore());
    const { addTab, removeTab } = tabStore();

    return {
      tabList,
      activeTab,
      addTab,
      removeTab,
      showTabs,
    };
  },
  components: {
    CanvasTabsOffscreen,
    CanvasTabsDatabase,
    MicrobitAndRoboticsSimulator,
    CanvasTabsTurtle,
    CanvasTabsImage,
  },
});
</script>

<style></style>
