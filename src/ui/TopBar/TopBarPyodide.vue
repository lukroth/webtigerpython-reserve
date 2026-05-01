<template>
  <v-btn
    @click.stop="() => handleRun(false)"
    color="success"
    :loading="['running', 'init', 'reload'].includes(execState)"
    icon
    data-testid="runButton"
  >
    <v-icon size="x-large">mdi-play</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{ $t("top-bar.start-button-hover") }}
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
import { userInputStore } from "../UserInput/userInputStore";

export default defineComponent({
  setup() {
    // References (Ref) have to be passed with the storetorefs function to be reactive
    const { execState, debugMode } = storeToRefs(appStateStore());
    const { databaseNotEmpty } = storeToRefs(codeStore());

    const abortPyodide = pyodideStore().abortPyodide;

    async function handleRun(debug = false) {
      if (execState.value == "idle") {
        pyodideStore().runPyodide(codeStore().code, debug);
      } else if (execState.value == "deferred") {
        pyodideStore().pyodideInitQueue(true, () =>
          pyodideStore().runPyodide(codeStore().code),
        );
      } else if (execState.value == "debug") {
        debuggerStore().debugStep("off");
      }
    }

    return {
      debugMode,
      abortPyodide,
      codeStore,
      execState,
      handleRun,
      debugStep: debuggerStore().debugStep,
      clearDatabase: codeStore().clearDatabase,
      databaseNotEmpty,
      textInput: userInputStore().textInput,
    };
  },
});
</script>
