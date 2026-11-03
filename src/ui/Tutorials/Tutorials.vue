<template>
  <v-card class="d-flex flex-column h-100" min-height="250" min-width="200">
    <router-view v-slot="{ Component, route }">
      <div>
        <TutorialBreadcrumbs
          :crumbs="Component ? Component.props?.crumbs : undefined"
        ></TutorialBreadcrumbs>
        <TutorialSearch></TutorialSearch>
        <v-divider />
      </div>
      <transition mode="out-in" :name="route.meta.transition as string">
        <component :is="Component" :key="route.path" />
      </transition>
    </router-view>
  </v-card>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import { useRouter } from "vue-router";
import TutorialBreadcrumbs from "./TutorialBreadcrumbs.vue";
import TutorialSearch from "./TutorialSearch.vue";
export default defineComponent({
  components: { TutorialBreadcrumbs, TutorialSearch },
  setup() {
    const router = useRouter();
    return {
      router,
    };
  },
});
</script>

<style>
.slide-right-enter-active {
  transition: all 0.1s ease-out;
}

.slide-right-leave-active {
  transition: all 0.1s ease-in;
}

.slide-right-enter-from {
  transform: translateX(-20px);
  opacity: 0;
}

.slide-right-leave-to {
  transform: translateX(20px);
  opacity: 0;
}

.slide-left-enter-active {
  transition: all 0.1s ease-out;
}

.slide-left-leave-active {
  transition: all 0.1s ease-in;
}

.slide-left-enter-from {
  transform: translateX(20px);
  opacity: 0;
}

.slide-left-leave-to {
  transform: translateX(-20px);
  opacity: 0;
}
</style>
