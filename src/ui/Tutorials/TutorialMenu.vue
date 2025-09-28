<template>
  <div>
    <v-card v-if="route.path != '' && route.path != '/'"> </v-card>
    <v-card v-for="item in items">
      <v-card-item
        append-icon="mdi-chevron-right"
        @click.stop="router.push({ path: item.path, query: { skip: 'true' } })"
        style="cursor: pointer"
      >
        {{ item.name }}
      </v-card-item>
      <v-divider />
    </v-card>
    <v-skeleton-loader v-if="items.length == 0" type="article">
    </v-skeleton-loader>
  </div>
</template>
<script lang="ts">
import { computed, defineComponent } from "vue";
import { RouteRecordNormalized, useRoute, useRouter } from "vue-router";
import TutorialBreadcrumbs from "./TutorialBreadcrumbs.vue";

export default defineComponent({
  props: { tutorialContent: Object, crumbs: Array<any> },
  components: { TutorialBreadcrumbs },
  setup() {
    const router = useRouter();
    const route = useRoute();
    let items = computed<RouteRecordNormalized[]>(() => {
      let tmp_items = router
        .getRoutes()
        .filter(
          (el) =>
            el.path.startsWith(route.path) &&
            el.path.split(/\/./).length == route.path.split(/\/./).length + 1 &&
            el.name != "404",
        );
      return tmp_items;
    });
    return {
      router,
      route,
      console,
      items,
    };
  },
});
</script>
