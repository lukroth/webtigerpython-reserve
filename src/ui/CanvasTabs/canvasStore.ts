import { defineStore } from "pinia";
import { ref } from "vue";

export const canvasStore = defineStore("canvasStore", () => {
  const eventMode = ref(false);
  const fixedSizeCanvas = ref(false);
  return {
    eventMode,
    fixedSizeCanvas,
  };
});
