<template>
  <v-card class="mx-auto" density="compact" :id="title">
    <v-card-text>
      <vue-markdown :source="description!" />
    </v-card-text>
    <v-expand-transition>
      <div v-if="show">
        <v-card-text>
          <TutorialCodeSnippet v-if="code" :code="code" />
          <vue-markdown v-if="details" :source="details" />
        </v-card-text>
      </div>
    </v-expand-transition>
    <template v-slot:append>
      <v-btn
        v-if="(code && code != 'nan') || details"
        :icon="show ? 'mdi-chevron-up' : 'mdi-chevron-down'"
        @click="show = !show"
        variant="text"
      ></v-btn>
    </template>
    <template v-slot:title>
      <v-card-title style="font-family: monospace; white-space: normal">
        {{ title }}
      </v-card-title>
    </template>
  </v-card>
</template>

<script lang="ts">
import { defineComponent, ref } from "vue";
import VueMarkdown from "vue-markdown-render";
import TutorialCodeSnippet from "./TutorialCodeSnippet.vue";

export default defineComponent({
  components: { VueMarkdown, TutorialCodeSnippet },
  props: { details: String, title: String, description: String, code: String },
  setup() {
    const show = ref(false);
    return {
      show,
    };
  },
});
</script>
