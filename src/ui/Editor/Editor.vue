<template>
  <div class="editor-container">
    <codemirror
      :class="
        vanillaPython ? 'vanillapython' : '' + 'codemirror overflow-y-auto'
      "
      v-model="code"
      placeholder="Code goes here..."
      :autofocus="true"
      :indent-with-tab="true"
      :tab-size="4"
      :extensions="extensions"
      tabindex="0"
      @ready="handleReady"
      @change="handleChange"
      data-testid="editor"
      style="height: 100%"
    />
    <div class="code-controls">
      <v-btn
        class="mr-2"
        v-if="voiceMode"
        @click.stop="speakEditorCode"
        icon
        color="primary"
      >
        <v-icon>mdi-volume-high</v-icon>
        <v-tooltip activator="parent" location="bottom"
          >{{ $t("console.read-output") }}
        </v-tooltip>
      </v-btn>
      <v-btn v-if="voiceMode" @click.stop="abortSpeech" icon color="primary">
        <v-icon>mdi-stop</v-icon>
        <v-tooltip activator="parent" location="bottom"
          >{{ $t("console.stop-read") }}
        </v-tooltip>
      </v-btn>
    </div>
  </div>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { abortSpeech, speakCode } from "@/sound/textToSpeech";
import { postToParent } from "@/utils";
import { pythonLanguage } from "@codemirror/lang-python";
import { Compartment, Prec } from "@codemirror/state";
import { storeToRefs } from "pinia";
import { defineComponent, watchEffect } from "vue";
import { Codemirror } from "vue-codemirror";
import { tigerPythonLanguage } from "../../../lib/lang-tigerpython/dist/index";
import { syntaxHighlightExtension } from "../Editor/extensions/syntaxHighlight";
import { codeStore } from "./codeStore";
import { copyPasteSupport } from "./dnd/copypaste";
import { dndSupport } from "./dnd/dnd";
import { toolTipStore } from "./extensions/codeErrorTooltipStore";
import { dropCursor } from "./extensions/dropcursor";
import { breakpointGutter, lineHighlightField } from "./extensions/gutters";
import {
  referenceSearchExtension,
  wordHoverToolTip,
} from "./extensions/searchExtension";

export default defineComponent({
  components: {
    Codemirror,
  },
  setup() {
    let debugExt = new Compartment();
    const { voiceMode, voiceRate, vanillaPython } =
      storeToRefs(appStateStore());
    let extensions = [
      vanillaPython.value ? pythonLanguage : tigerPythonLanguage,
      toolTipStore().errorExtension(),
      syntaxHighlightExtension,
      dropCursor(),
      dndSupport(),
      copyPasteSupport(),
      Prec.high(debugExt.of([])),
      referenceSearchExtension,
      wordHoverToolTip(),
    ];

    const { view } = storeToRefs(codeStore());
    // This is that the extensions used for debugging are only activated when debugging is activated
    watchEffect(() => {
      view.value?.dispatch({
        effects: debugExt.reconfigure(
          appStateStore().debugMode
            ? [breakpointGutter, lineHighlightField]
            : [],
        ),
      });
    });

    const codeStr = codeStore();
    const { code } = storeToRefs(codeStr);

    const handleReady = codeStore().handleReady;
    const getCurrentLineNumber = codeStore().getCurrentLineNumber;

    function handleChange() {
      postToParent("files_changed", ["main.py"]);
    }

    function speakEditorCode() {
      const lines = code.value.split("\n");
      const text = lines.slice(getCurrentLineNumber() - 1).join("\n");
      speakCode(text);
    }
    return {
      extensions,
      handleReady,
      code,
      handleChange,
      voiceMode,
      voiceRate,
      abortSpeech,
      speakEditorCode,
      vanillaPython,
    };
  },
});
</script>

<style>
.cm-editor.cm-focused {
  outline: 2px solid "#FFFFAA";
}
.cm-editor {
  background-color: rgb(var(--v-theme-background));
}
.vanillapython .cm-gutter {
  background-color: rgb(var(--v-theme-secondary-vanilla));
}

.cm-gutterElement {
  color: rgb(var(--v-theme-lineno));
}

.cm-activeLineGutter {
  background-color: rgb(var(--v-theme-linefocusbg)) !important;
}

.cm-gutter:not(.vanillapython *) {
  background-color: rgb(var(--v-theme-secondary));
}

.post .CodeMirror :last-child {
  margin-bottom: 0.5em;
}

.editor-container {
  position: relative;
  height: 100%;
}

.codeMirror {
  height: 100%;
}

.code-controls {
  position: absolute;
  top: 10px;
  right: 10px;
}
</style>
