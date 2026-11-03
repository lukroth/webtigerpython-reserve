<template>
  <v-btn
    @click.stop="() => handleRun(false)"
    color="success"
    :loading="['running', 'init', 'reload'].includes(execState)"
    :class="{
      'button-disabled-style': !canRun,
      'run-file-pinned': !!pinnedRunFile,
    }"
    icon
    data-testid="runButton"
    :data-run-file="pinnedRunFile || ''"
  >
    <v-icon size="x-large">mdi-play</v-icon>
    <v-tooltip activator="parent" location="bottom">
      {{
        !canRun
          ? $t("top-bar.no-python-file")
          : pinnedRunFile
            ? $t("top-bar.start-button-hover-runfile", { file: pinnedRunFile })
            : $t("top-bar.start-button-hover")
      }}
    </v-tooltip>
  </v-btn>
  <v-btn
    v-if="execState != 'debug' && execState != 'running' && debugMode == true"
    :disabled="execState != 'idle'"
    @click.stop="() => handleRun(true)"
    color="warning"
    :loading="['init', 'reload'].includes(execState)"
    icon
    data-testid="debugButton"
  >
    <v-icon size="x-large">mdi-bug-play</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{ $t("top-bar.debug") }}
    </v-tooltip>
  </v-btn>
  <v-btn
    v-if="execState == 'debug' || (execState == 'running' && debugMode == true)"
    @click.stop="debugStep('line_by_line')"
    :disabled="execState == 'running'"
    color="warning"
    icon
    data-testid="stepButton"
  >
    <v-icon size="x-large">mdi-step-forward</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{ $t("top-bar.debug-step") }}
    </v-tooltip>
  </v-btn>
  <v-btn
    v-if="execState == 'debug' || (execState == 'running' && debugMode == true)"
    @click.stop="debugStep('breakpoint')"
    :disabled="execState == 'running'"
    color="warning"
    icon
    data-testid="goToBreakpointButton"
  >
    <v-icon size="x-large" class="mdi-rotate-270">mdi-debug-step-into</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{ $t("top-bar.debug-breakpoint") }}
    </v-tooltip>
  </v-btn>
  <v-btn
    @click.stop="abortPyodide"
    color="error"
    icon
    :disabled="['init', 'reload'].includes(execState)"
    data-testid="abortButton"
  >
    <v-icon size="x-large">mdi-stop</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{ $t("top-bar.stop-button-hover") }}
    </v-tooltip>
  </v-btn>

  <v-btn v-if="databaseNotEmpty" @click.stop="clearDatabase">
    <v-icon>mdi-database-remove</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{ $t("top-bar.database-remove-hover") }}
    </v-tooltip>
  </v-btn>
</template>

<script lang="ts">
import { storeToRefs } from "pinia";
import { defineComponent } from "vue";

import { appStateStore } from "@/appStateStore";
import { pyodideStore } from "@/pyodide/pyodideStore";
import { debuggerStore } from "../Console/Debugger/debuggerStore";
import { codeStore } from "../Editor/codeStore";

export default defineComponent({
  setup() {
    const { execState, debugMode } = storeToRefs(appStateStore());
    const { databaseNotEmpty, pinnedRunFile, effectiveRunFile, canRun } =
      storeToRefs(codeStore());

    const abortPyodide = pyodideStore().abortPyodide;

    async function handleRun(debug = false) {
      await pyodideStore().runDefaultFile(debug);
    }

    return {
      debugMode,
      abortPyodide,
      execState,
      pinnedRunFile,
      effectiveRunFile,
      canRun,
      handleRun,
      debugStep: debuggerStore().debugStep,
      clearDatabase: codeStore().clearDatabase,
      databaseNotEmpty,
    };
  },
});
</script>

<style scoped>
/* A pinned run file means the button no longer runs whatever is open, so it
   is ringed to show it is tied to a specific file (named in the tooltip). */
.run-file-pinned {
  outline: 2px solid currentColor;
  outline-offset: -2px;
  border-radius: 50%;
}

.button-disabled-style {
  opacity: 0.4 !important;
  cursor: not-allowed !important;
  pointer-events: auto !important;
}

.button-disabled-style:hover,
.button-disabled-style:focus,
.button-disabled-style:active,
.button-disabled-style::before,
.button-disabled-style::after {
  opacity: 0.4 !important;
  border: none;
}

/* Target Vuetify's internal overlay elements (fixes flickering of opacity when hovering/unhovering disabled run button) */
.button-disabled-style :deep(.v-btn__overlay) {
  opacity: 0 !important;
}
</style>
