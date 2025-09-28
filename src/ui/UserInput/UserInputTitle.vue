<template>
  <v-card-title class="vss-movable bg-primary d-flex">
    {{ text }}
    <v-spacer></v-spacer>
    <v-icon
      @click.stop="userInputStore().onInputCanceled()"
      icon="mdi-window-close"
    ></v-icon>
  </v-card-title>
</template>

<script lang="ts">
import { text } from "stream/consumers";
import { defineComponent } from "vue";
import { userInputStore } from "./userInputStore";

export default defineComponent({
  setup(props) {
    return {
      text: props.text,
      userInputStore,
    };
  },
  props: {
    text: {
      type: String,
      default: "",
    },
  },
});
</script>
