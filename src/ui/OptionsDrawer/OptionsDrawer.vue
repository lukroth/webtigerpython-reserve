<template>
  <v-navigation-drawer
    v-model="optionsDrawer"
    location="right"
    :width="devToolsOpen || advancedSettingsOpen ? 350 : 300"
    temporary
  >
    <v-container v-if="optionsDrawer" fluid>
      <v-list>
        <v-list-item @click.stop="uploadFile" prepend-icon="mdi-open-in-app">
          {{ $t("options-bar.program-load") }}
        </v-list-item>
        <v-list-item
          @click.stop="saveFile"
          prepend-icon="mdi-content-save"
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
          Debugger (beta)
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
            :model-value="currentDeviceName"
            :items="devices"
            @update:model-value="updateDevice"
          />
        </v-list-item>
        <v-list-item>
          <v-select
            :label="$t('options-bar.language')"
            :model-value="locale"
            :items="languageList"
            @update:model-value="updateLanguage"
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
            :disabled="execState != 'idle'"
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
import { defineComponent, ref } from "vue";
import { useI18n } from "vue-i18n";
import VueMarkdown from "vue-markdown-render";

import { appStateStore } from "@/appStateStore";
import { deviceStore } from "@/devices/deviceStore";
import { pyodideStore } from "@/pyodide/pyodideStore";
import { Midi } from "@tonejs/midi";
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
    const { currentDeviceName } = storeToRefs(deviceStore());

    function updateLanguage(lang: string) {
      locale.value = lang;
      loadDocs();
      localStorage.setItem("lang", lang);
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

    const currentLayout = ref(layoutList[0]);
    function updateLayout(layout: any) {
      appStateStore().setConfig({ layout: JSON.parse(layout) });
      pyodideStore().pyodideInitQueue();
    }

    async function saveFile() {
      try {
        const response: string = await userInputStore().textInput(
          "UI-dialog.enter-file-name",
          codeStore().lastFileName,
          "string",
          codeStore().lastFileName != "main.py",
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
        codeStore().lastFileName = filename;
        saveAs(blob, filename);
        optionsDrawer.value = false;
      } catch (error) {
        // in case of abortion of save file
      }
      optionsDrawer.value = false;
      return;
    }

    async function sendMidiToBackend(midi_data: any) {
      // lazily load musicstores
      const music = (await import("../../sound/musicStore")).musicStore();

      try {
        //const response = await music.handleSound([".processMidi", midi_data]);
        const response = await music.handleSound([
          "__main__.processMidi",
          midi_data,
        ]);
        console.log("midi processed via musicstore", response);

        //const resp_json = JSON.stringify(response, null, 2);
        const resp_json = response;
        const blob = new Blob([resp_json], { type: "application/json" });
        saveAs(blob, "midi_converted_to_score.json");
      } catch (e) {
        console.log("couldn't send midi to backend via musicstore", e);
      }
    }

    /**
     *
     * @param val is the country-code which is en for english changed to gb for the flag.
     */
    function enToGb(val: String): String {
      if (val === "en") {
        return "gb";
      } else {
        return val;
      }
    }
    /**
     * Uploads a file to the editor.
     * If the file is a python file, it will be loaded into the editor.
     * If the file is a midi file, it will be converted to a score and added to the file system.
     * If the file is an audio file, it will be loaded as an audio sample.
     * If the file is not supported, an error message will be shown.
     */
    function uploadFile() {
      let input: HTMLInputElement = document.createElement("input");
      input.type = "file";
      // accepts both .py as well as .mid
      input.accept = ".py,.mid,.wav,.aif,.aiff";
      input.onchange = (_this) => {
        if (input.files && input.files.length > 0) {
          let file = Array.from(input.files)[0];

          // python files
          if (file.name.endsWith(".py")) {
            var fileReader = new FileReader();
            fileReader.readAsText(file, "UTF-8");
            fileReader.onload = function () {
              codeStore().code = fileReader.result as string;
              codeStore().lastFileName = file.name;
              deviceStore().checkSwitchDevice(fileReader.result as string);
              optionsDrawer.value = false;
            };
          } else if (file.name.endsWith(".mid")) {
            var fileReader = new FileReader();
            fileReader.readAsArrayBuffer(file);
            fileReader.onload = function () {
              if (fileReader.result instanceof ArrayBuffer) {
                const midi = new Midi(fileReader.result);
                const midi_data = midi.tracks.map((track: any) => ({
                  instrument: track.instrument.number,
                  title: track.name || "untitled",
                  notes: track.notes.map((note: any) => ({
                    pitch_name: note.name,
                    midi_pitch: note.midi,
                    time: note.time,
                    duration: note.duration,
                    velocity: note.velocity,
                  })),
                }));
                console.log("frontend midi data:", midi_data);
                sendMidiToBackend(midi_data);
              }
            };
            // TODO: remove, is redundant; entire functionality in codeStore.ts
            // for audioSample
          } else if (
            file.name.endsWith(".wav") ||
            file.name.endsWith(".aif") ||
            file.name.endsWith(".aiff")
          ) {
            const audioUrl = URL.createObjectURL(file);
            console.log("audioSample audio file URL:", audioUrl);
            // expose url on global window object
            (window as any).uploadedAudioSampleUrl = audioUrl;
            alertStore().showAlert(
              "info",
              "uploaded audio sample loaded: " + audioUrl,
            );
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

    return {
      optionsDrawer,
      currentDeviceName,
      saveFile,
      uploadFile,
      updateDevice: deviceStore().updateDevice,
      devices: deviceStore().devices,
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
      currentLayout,
      updateLayout,
      locale,
      execState,
    };
  },
});
</script>
