<template>
  <v-btn
    @click.stop="handleExportButton('run')"
    color="success"
    :disabled="!currentDevice?.runCode || !isConnected || !isReady"
    icon
    data-testid="runButton"
  >
    <v-icon size="x-large">mdi-play</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{ $t("top-bar.start-button-hover") }}
    </v-tooltip>
  </v-btn>
  <v-btn
    @click.stop="currentDevice?.stopCode && currentDevice.stopCode()"
    color="error"
    icon
    :disabled="currentDevice != null && currentDevice?.stopCode == undefined"
  >
    <v-icon size="x-large">mdi-stop</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{ $t("top-bar.stop-button-hover") }}
    </v-tooltip>
  </v-btn>
  <v-btn
    @click.stop="handleExportButton('export')"
    v-if="currentDevice && currentDevice.exportCode"
    icon
  >
    <v-icon>mdi-export</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{ $t("top-bar.export-button-hover") }}
    </v-tooltip>
  </v-btn>
  <v-btn
    @click.stop="currentDevice && currentDevice.registerDevice()"
    v-if="currentDevice?.registerDevice && !isConnected"
    icon
  >
    <v-icon>{{ "mdi-" + currentDevice.connectIcon }}</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{
        $t("top-bar.connect-button-" + currentDevice.connectIcon + "-hover")
      }}
    </v-tooltip>
  </v-btn>
  <v-btn
    @click.stop="handleExportButton('flash')"
    v-if="currentDevice && currentDevice.flash && isConnected"
    color="warning"
    icon
  >
    <v-icon>mdi-flash</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{ $t("top-bar.flash-button-hover") }}
    </v-tooltip>
  </v-btn>
  <v-btn
    @click.stop="currentDevice?.disconnectDevice()"
    v-if="currentDevice?.disconnectDevice && isConnected"
    icon
  >
    <v-icon>mdi-connection</v-icon>
    <v-tooltip activator="parent" location="bottom"
      >{{ $t("top-bar.disconnect-button-hover") }}
    </v-tooltip>
  </v-btn>
  <v-progress-circular
    v-if="
      isConnected &&
      currentDevice?.runCode &&
      currentDevice?.reportsReadiness &&
      !isReady
    "
    indeterminate
    :size="20"
    :width="2"
  >
  </v-progress-circular>
  <!-- Battery icon not responsive, therefore we don't display it for now -->
  <!-- <v-icon v-if="currentDevice?.battery"
    >mdi-battery-{{ currentDevice.battery }}-bluetooth</v-icon
  > -->
</template>

<script lang="ts">
import { storeToRefs } from "pinia";
import { defineComponent } from "vue";

import { appStateStore } from "@/appStateStore";
import { deviceStore } from "@/devices/deviceStore";
import { getExecFlags } from "@/utils";
import { codeStore } from "../Editor/codeStore";
import { beforeExec } from "../Editor/editorUtils";
import { flushWorkspace } from "@/file_system/fileWorkerClient";

export default defineComponent({
  setup() {
    // References (Ref) have to be passed with the storetorefs function to be reactive
    const { execState } = storeToRefs(appStateStore());
    const { currentDevice, isConnected, currentDeviceName, isReady } =
      storeToRefs(deviceStore());

    async function handleExportButton(button: string) {
      await codeStore().autoSave();
      await flushWorkspace();
      const execFlags = getExecFlags();
      let code = codeStore().code;
      const codeTmp = beforeExec(execFlags, code);
      if (codeTmp == undefined) {
        return;
      } else {
        code = codeTmp;
      }
      switch (button) {
        case "run":
          currentDevice.value!.runCode!(code);
          break;
        case "export":
          currentDevice.value!.exportCode!(code);
          break;
        case "flash":
          currentDevice.value!.flash!(code);
          break;
        default:
          break;
      }
    }

    return {
      currentDevice,
      isConnected,
      isReady,
      execState,
      currentDeviceName,
      codeStore,
      handleExportButton,
    };
  },
});
</script>
