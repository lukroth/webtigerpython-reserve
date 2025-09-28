<template>
  <v-autocomplete
    :items="getItems"
    v-model:search="searchInput"
    item-title="item.title"
    item-value="item.path"
    v-on:update:model-value="goToSearch"
    hide-no-data
  >
    <template v-slot:item="{ props, item }">
      <v-list-item
        v-bind="props"
        :title="
          item.title + ' - ' + (item.raw.item as Record<string, string>).library
        "
        :subtitle="(item.raw.item as Record<string, string>).description"
      ></v-list-item>
    </template>
  </v-autocomplete>
</template>

<script lang="ts">
import { defineComponent } from "vue";

import { useRouter } from "vue-router";
import { getItemsManualSearch, searchInput } from "./searchUtils";
import TutorialBreadcrumbs from "./TutorialBreadcrumbs.vue";
export default defineComponent({
  components: { TutorialBreadcrumbs },
  setup() {
    const router = useRouter();
    function goToSearch(url: string) {
      router.push(url);
    }
    return {
      searchInput,
      getItems: getItemsManualSearch,
      goToSearch,
    };
  },
});
</script>
