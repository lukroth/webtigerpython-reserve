import { ref } from "vue";
import { defineStore } from "pinia";

export const consoleStore = defineStore("consoleStore", () => {
  // Console
  const output = ref("");

  function clearOutput() {
    output.value = "";
  }
  function appendOutput(appendString: string) {
    output.value += appendString;
  }
  return { output, clearOutput, appendOutput };
});
