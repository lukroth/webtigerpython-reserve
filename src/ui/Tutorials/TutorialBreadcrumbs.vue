<template>
  <v-breadcrumbs :items="crumbs || []">
    <template v-slot:prepend>
      <v-btn
        to="/"
        flat
        icon="mdi-home"
        size="small"
        style="margin-left: 2px"
      />
      <v-btn
        to="/"
        flat
        icon="mdi-arrow-up"
        size="small"
        @click.stop="
          router.push({
            path: route.path.split('/').slice(0, -1).join('/') || '/',
            query: { skip: 'true' },
          })
        "
        v-if="
          route.path.split('/').filter((item) => item.trim() !== '').length > 0
        "
      />
    </template>
  </v-breadcrumbs>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import { useRoute, useRouter } from "vue-router";
export default defineComponent({
  props: { crumbs: Array<any> || undefined },
  setup() {
    const router = useRouter();
    const route = useRoute();
    return { router, route };
  },
});
</script>
