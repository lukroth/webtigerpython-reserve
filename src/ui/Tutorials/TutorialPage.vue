<template>
  <div ref="thisWindow" style="overflow: auto" data-testid="tutorialPage">
    <v-list>
      <v-virtual-scroll
        :items="tutorialContent"
        item-height="100"
        ref="scroller"
      >
        <template v-slot:default="{ item, index }">
          <TutorialPageElement
            v-if="item.description_detailed || item.code_snippet"
            :details="item.description_detailed"
            :code="item.code_snippet"
            :title="item.title"
            :description="item.description"
          />
        </template>
      </v-virtual-scroll>
    </v-list>
  </div>
</template>

<script lang="ts">
import { defineComponent, onMounted, ref } from "vue";
import VueMarkdown from "vue-markdown-render";
import { useRoute, useRouter } from "vue-router";
import { useGoTo } from "vuetify";
import TutorialBreadcrumbs from "./TutorialBreadcrumbs.vue";
import TutorialCodeSnippet from "./TutorialCodeSnippet.vue";
import TutorialPageElement from "./TutorialPageElement.vue";

export default defineComponent({
  components: {
    TutorialCodeSnippet,
    TutorialPageElement,
    VueMarkdown,
    TutorialBreadcrumbs,
  },
  props: { tutorialContent: Array<Record<string, string>> },
  setup() {
    const goTo = useGoTo();
    const scroller = ref(null);
    const route = useRoute();
    const router = useRouter();
    const thisWindow = ref();
    const currElement = route.hash.slice(1);
    onMounted(() => {
      async function scrollToPos() {
        let scrolled = false;
        while (!scrolled && route.hash.slice(1)) {
          let el = document.getElementById(route.hash.slice(1));
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
            scrolled = true;
          }
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
      }
      scrollToPos();
    });
    return {
      router,
      route,
      thisWindow,
      scroller,
      currElement,
      goTo,
      document,
    };
  },
});
</script>
