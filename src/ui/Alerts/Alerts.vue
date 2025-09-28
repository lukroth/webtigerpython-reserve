<template>
  <ul
    data-testid="alertContainer"
    :style="{
      position: 'absolute',
      right: optionsDrawer
        ? advancedSettingsOpen || devToolsOpen
          ? '350px'
          : '300px'
        : '0px',
      zIndex: '950',
      width: 'calc(min(20em, 30%))',
    }"
  >
    <div v-for="item in alertList">
      <v-alert
        :type="item.type"
        variant="elevated"
        density="compact"
        border="start"
        position="relative"
        style="margin-top: 10px"
      >
        <vue-markdown :source="$t(item.text, item.extras)" />
        <!-- @vue-ignore -->
        <v-progress-linear
          v-if="'percentage' in item"
          :indeterminate="item.percentage < 0"
          v-model="item.percentage"
          color="cyan"
        ></v-progress-linear>
      </v-alert>
    </div>
  </ul>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { storeToRefs } from "pinia";
import { defineComponent } from "vue";
import VueMarkdown from "vue-markdown-render";
import { alertStore } from "./alertStore";

export default defineComponent({
  components: { VueMarkdown },
  setup() {
    const { optionsDrawer, advancedSettingsOpen, devToolsOpen } =
      storeToRefs(appStateStore());

    const { alertList } = storeToRefs(alertStore());

    return {
      alertStore,
      optionsDrawer,
      advancedSettingsOpen,
      devToolsOpen,
      alertList,
    };
  },
});
</script>

<style></style>
