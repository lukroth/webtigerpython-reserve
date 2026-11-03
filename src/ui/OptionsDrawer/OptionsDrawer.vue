<template>
  <v-navigation-drawer
    v-model="optionsDrawer"
    location="right"
    :width="devToolsOpen || advancedSettingsOpen ? 350 : 300"
    temporary
  >
    <v-container v-if="optionsDrawer" fluid>
      <v-list>
        <v-list-item
          @click.stop="uploadFile"
          prepend-icon="mdi-open-in-app"
          :disabled="!isCurrentFilePython"
          data-testid="loadFile"
        >
          {{ $t("options-bar.program-load") }}
        </v-list-item>
        <v-list-item
          @click.stop="saveFile"
          prepend-icon="mdi-content-save"
          :disabled="!isCurrentFilePython"
          data-testid="saveFile"
        >
          {{ $t("options-bar.program-save") }}
        </v-list-item>
        <v-list-item
          prepend-icon="mdi-bug"
          style="position: relative"
          @click.stop="
            () => {
              debugMode = !debugMode;
            }
          "
        >
          {{ $t("options-bar.debugger-beta") }}
          <template #append>
            <v-switch
              v-model="debugMode"
              density="comfortable"
              style="position: absolute; top: 0%; bottom: 0%; right: 8%"
              :color="'rgb(var(--v-theme-success)'"
            />
          </template>
        </v-list-item>
        <v-list-item>
          <v-select
            :label="$t('options-bar.device')"
            :key="deviceSelectKey"
            data-testid="deviceSelect"
            :model-value="currentDeviceName"
            :items="devices"
            @update:model-value="onDeviceSelected"
          />
        </v-list-item>
        <v-list-item>
          <v-select
            :label="$t('options-bar.language')"
            :model-value="locale"
            :items="languageList"
            @update:model-value="updateLanguage"
            no-auto-scroll
          >
            <template v-slot:selection="data">
              <v-avatar tile size="24">
                <div :className="'fi fi-' + enToGb(data.item.value) + ' fis'">
                  &nbsp;
                </div>
              </v-avatar>
              <span v-text="data.item.title"></span>
            </template>
            <template #item="{ item, props }">
              <v-list-item v-bind="props">
                <template #title>
                  <v-avatar tile size="24">
                    <div :className="'fi fi-' + enToGb(item.value) + ' fis'">
                      &nbsp;
                    </div>
                  </v-avatar>
                  <span v-text="item.title"></span>
                </template>
              </v-list-item>
            </template>
          </v-select>
        </v-list-item>
        <v-list-item>
          <div>
            <v-tooltip activator="parent" location="start" width="300">
              <vue-markdown
                :source="$t('options-bar.error-messages-tooltip') || ''"
              />
            </v-tooltip>
            <v-select
              :label="$t('options-bar.error-messages')"
              :model-value="errorOutput"
              :items="errorOutputList"
              @update:model-value="updateErrorOutput"
              chips
              multiple
            >
            </v-select>
          </div>
        </v-list-item>
        <v-list-item>
          <v-select
            :label="$t('options-bar.layout.name')"
            :items="layoutList"
            @update:model-value="updateLayout"
            :disabled="execState == 'running'"
          >
            <template v-slot:selection="data">
              <span v-t="data.item.title"></span>
            </template>
            <template #item="{ item, props }">
              <v-list-item v-bind="props">
                <template #title>
                  <span v-t="item.title"></span>
                </template>
              </v-list-item>
            </template>
          </v-select>
        </v-list-item>
        <v-list-item
          prepend-icon="mdi-theme-light-dark"
          style="position: relative"
          @click.stop="
            () => {
              darkMode = !darkMode;
            }
          "
        >
          {{ $t("options-bar.dark-mode") }}
          <template #append>
            <v-switch
              v-model="darkMode"
              density="comfortable"
              style="position: absolute; top: 0%; bottom: 0%; right: 8%"
              :color="'rgb(var(--v-theme-success)'"
            />
          </template>
        </v-list-item>
        <v-list-item
          prepend-icon="mdi-send"
          style="position: relative"
          @click.stop="
            () => {
              analyticsConsent =
                analyticsConsent === 'accepted' ? 'denied' : 'accepted';
            }
          "
        >
          {{ $t("options-bar.consent") }}
          <template #append>
            <v-switch
              v-model="analyticsConsent"
              true-value="accepted"
              false-value="denied"
              density="comfortable"
              style="position: absolute; top: 0%; bottom: 0%; right: 8%"
              :color="'rgb(var(--v-theme-success)'"
            />
          </template>
          <v-tooltip activator="parent" location="start" width="300">
            <vue-markdown :source="$t('options-bar.consent-tooltip') || ''" />
          </v-tooltip>
        </v-list-item>
        <v-list-item
          @click.stop="infoPageOpen = true"
          prepend-icon="mdi-information-outline"
        >
          {{ $t("options-bar.info-page") }}
        </v-list-item>
      </v-list>
      <v-expansion-panels variant="accordion" v-model="advancedSettingsOpen">
        <OptionsDrawerAdvanced />
      </v-expansion-panels>
      <v-expansion-panels variant="accordion" v-model="devToolsOpen">
        <OptionsDrawerDeveloper />
      </v-expansion-panels>
    </v-container>
  </v-navigation-drawer>
</template>

<script lang="ts">
import { saveAs } from "file-saver";
import { storeToRefs } from "pinia";
import { computed, defineComponent, ref } from "vue";
import { useI18n } from "vue-i18n";
import VueMarkdown from "vue-markdown-render";

import { appStateStore } from "@/appStateStore";
import { deviceStore } from "@/devices/deviceStore";
import { alertStore } from "../Alerts/alertStore";
import { codeStore } from "../Editor/codeStore";
import { loadDocs } from "../Tutorials/TutorialRouter";
import { userInputStore } from "../UserInput/userInputStore";
import OptionsDrawerAdvanced from "./OptionsDrawerAdvanced.vue";
import OptionsDrawerDeveloper from "./OptionsDrawerDeveloper.vue";

export default defineComponent({
  components: { VueMarkdown, OptionsDrawerDeveloper, OptionsDrawerAdvanced },
  setup() {
    const {
      optionsDrawer,
      errorOutput,
      tigerPythonParserToggle,
      darkMode,
      infoPageOpen,
      showFullTraceback,
      execState,
    } = storeToRefs(appStateStore());
    const { debugMode, advancedSettingsOpen, devToolsOpen, analyticsConsent } =
      storeToRefs(appStateStore());
    const { locale } = useI18n();
    const { currentDeviceName, availableDevices } = storeToRefs(deviceStore());

    const isCurrentFilePython = computed(() =>
      codeStore().currentOpenFile.endsWith(".py"),
    );

    function updateLanguage(lang: string) {
      locale.value = lang;
      loadDocs();
      localStorage.setItem("lang", lang);
      document.documentElement.lang = lang;
    }
    const languageList = [
      {
        title: "Deutsch",
        value: "de",
      },
      {
        title: "English",
        value: "en",
      },
      {
        title: "Français",
        value: "fr",
      },
      {
        title: "Español",
        value: "es",
      },
      {
        title: "हिन्दी",
        value: "hi",
      },
      {
        title: "Italiano",
        value: "it",
      },
      {
        title: "Русский",
        value: "ru",
      },
      {
        title: "Slovenský",
        value: "sk",
      },
    ];

    const layoutList = [
      {
        title: "options-bar.layout.standard",
        value: '["Editor", ["Canvas", "Console"]]',
      },
      {
        title: "options-bar.layout.alt",
        value: '[["Editor", "Console"], "Canvas"]',
      },
      {
        title: "options-bar.layout.no-canvas",
        value: '["Editor", "Console"]',
      },
      {
        title: "options-bar.layout.mobile",
        value: '[["Editor", "Canvas", "Console"]]',
      },
      {
        title: "options-bar.layout.mobile-no-canvas",
        value: '[["Editor", "Console"]]',
      },
    ];

    function updateLayout(layout: any) {
      appStateStore().setConfig({ layout: JSON.parse(layout) });
    }

    async function saveFile() {
      try {
        const response: string = await userInputStore().textInput(
          "UI-dialog.enter-file-name",
          codeStore().currentOpenFile,
          "string",
          codeStore().currentOpenFile != "main.py",
        );
        const blob = new Blob([codeStore().code], {
          type: "text/plain;charset=utf-8",
        });
        let filename;
        if (response.endsWith(".py")) {
          filename = response;
        } else {
          filename = response + ".py";
        }
        // Only a download - the name chosen here is the file on disk, and
        // must not rename the file open in the editor.
        saveAs(blob, filename);
        optionsDrawer.value = false;
      } catch (error) {
        // in case of abortion of save file
      }
      optionsDrawer.value = false;
      return;
    }

    /**
     *
     * @param val is the country-code which is en for english changed to gb for the flag.
     */
    function enToGb(val: String): String {
      if (val === "en") {
        return "gb";
      } else if (val === "hi") {
        return "in";
      } else {
        return val;
      }
    }
    /**
     * Loads a Python file from disk into the currently open file, replacing
     * its content. The file picked on disk is a source of content only - it
     * does not become a new file in the workspace, and does not rename the
     * one being edited. Non-Python files (midi/audio samples etc.) are
     * handled by "Add additional file" in the advanced options instead.
     */
    function uploadFile() {
      if (!isCurrentFilePython.value) {
        return;
      }
      let input: HTMLInputElement = document.createElement("input");
      input.type = "file";
      input.accept = ".py";
      input.onchange = (_this) => {
        if (input.files && input.files.length > 0) {
          let file = Array.from(input.files)[0];

          if (file.name.endsWith(".py")) {
            var fileReader = new FileReader();
            fileReader.readAsText(file, "UTF-8");
            fileReader.onload = function () {
              codeStore().code = fileReader.result as string;
              deviceStore().checkSwitchDevice(fileReader.result as string);
              optionsDrawer.value = false;
            };
          } else {
            alertStore().showAlert("error", "file type not supported");
          }
        } else {
          alertStore().showAlert("error", "upload failed");
        }
      };
      input.click();
      input.remove();
    }

    const useBetaForDevices = deviceStore().useBetaForDevices;
    const devices = computed(() =>
      availableDevices.value.map((device) => ({
        title: useBetaForDevices.includes(device) ? device + " (Beta)" : device,
        value: device,
      })),
    );

    // updateDevice can refuse the switch (see ensureWorkspaceFitsDevice); the
    // select is only one-way bound, so remount it afterwards to make sure what
    // it displays matches the device the store actually settled on.
    const deviceSelectKey = ref(0);
    async function onDeviceSelected(deviceName: any) {
      await deviceStore().updateDevice(deviceName);
      deviceSelectKey.value++;
    }

    return {
      optionsDrawer,
      currentDeviceName,
      isCurrentFilePython,
      saveFile,
      uploadFile,
      onDeviceSelected,
      deviceSelectKey,
      devices,
      updateLanguage,
      languageList,
      enToGb,
      darkMode,
      analyticsConsent,
      debugMode,
      errorOutputList: appStateStore().errorOutputList,
      errorOutput,
      updateErrorOutput: appStateStore().updateErrorOutput,
      tigerPythonParserToggle,
      infoPageOpen,
      devToolsOpen,
      advancedSettingsOpen,
      showFullTraceback,
      layoutList,
      updateLayout,
      locale,
      execState,
    };
  },
});
</script>
