<template>
  <v-card
    :draggable="true"
    @dragstart="startDrag($event, code ? code : '')"
    @dragend="endDrag($event)"
    style="cursor: pointer"
    density="compact"
    variant="tonal"
  >
    <v-card-item prepend-icon="mdi-drag-vertical" density="compact">
      <Codemirror
        class="TutorialDragObject"
        v-model="code"
        :disabled="true"
        :extensions="extensions"
        style="margin-right: 20px"
      >
      </Codemirror>
    </v-card-item>
    <v-overlay
      :model-value="true"
      :scrim="false"
      contained
      class="align-start justify-end"
      style="margin: 5px"
      persistent
    >
      <v-btn
        icon
        variant="flat"
        color="transparent"
        size="x-small"
        @click.stop="copyToClipboard(code!)"
      >
        <v-icon> mdi-content-copy </v-icon>
        <v-tooltip activator="parent" location="top"
          >{{ $t("console.copy-button-hover") }}
        </v-tooltip>
      </v-btn>
    </v-overlay>
  </v-card>
</template>

<script lang="ts">
import { copyToClipboard } from "@/utils";
import { EditorView } from "@codemirror/view";
import { defineComponent } from "vue";
import { Codemirror } from "vue-codemirror";
import { tigerPythonLanguage } from "../../../lib/lang-tigerpython/dist/index";
import { DragContext, setDragContext } from "../Editor/dnd/dnd";
import { syntaxHighlightExtension } from "../Editor/extensions/syntaxHighlight";

export default defineComponent({
  components: { Codemirror },
  props: { code: String },
  setup() {
    function startDrag(event: DragEvent, code: string) {
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "copy";
        event.dataTransfer.effectAllowed = "copy";
        event.dataTransfer.setData("application/x.python-snippet", code);
      }
      console.log("dragstart");
      const context: DragContext = { code, type: "example" };
      setDragContext(context);
    }
    function endDrag(event: DragEvent) {
      setDragContext(undefined);
    }
    return {
      startDrag,
      endDrag,
      console,
      extensions: [
        syntaxHighlightExtension,
        tigerPythonLanguage,
        EditorView.lineWrapping,
      ],
      copyToClipboard,
    };
  },
});
</script>

<style>
/* remove the gutters in the code snippets */
.TutorialDragObject div div .cm-gutters {
  display: none !important;
}
/* disable selection of code snippets */
.TutorialDragObject {
  pointer-events: none;
}
</style>
<style scoped>
.v-card-text {
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}
</style>
