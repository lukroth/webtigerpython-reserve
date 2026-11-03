import { defineStore } from "pinia";
import { nextTick } from "process";
import { computed, ComputedRef, ref, Ref, watch } from "vue";
import { useTheme } from "vuetify";
import { deviceStore } from "./devices/deviceStore";
import { createFileWorker } from "./file_system/fileWorkerClient";
import { i18n } from "./localisation/index";
import { pyodideStore } from "./pyodide/pyodideStore";
import { simulatorLevelStore } from "./ui/CanvasTabs/roboticsSimulator/game/scenes/simulatorLevelStore";
import { debuggerStore } from "./ui/Console/Debugger/debuggerStore";
import { loadDocs } from "./ui/Tutorials/TutorialRouter";
import {
  checkValidityConfigEntry,
  checkValidityConfigLayout,
  dispatchResize,
  exportCodeConfigLink,
  isSafeExamBrowser,
  postToParent,
  WebEduPyLink,
} from "./utils";

export type executionState =
  | "deferred"
  | "init"
  | "idle"
  | "reload"
  | "running"
  | "debug";
export type analyticsConsent = "accepted" | "denied" | "unknown";
const errorOutputList = ["TigerPython", "FriendlyTraceback"];

export const appStateStore = defineStore("appStateStore", () => {
  /**
   *  The execState keeps track of which state of the execution pyodide is in. There is init (when pyodide is being loaded),
   *  running (when code is being executed) and idle, when pyodide is not running.
   */
  const execState: Ref<executionState> = ref("init");
  const cascadeInput = ref(false);

  const infoPageOpen: Ref<boolean> = ref(false);
  const canvasInLayout = ref(true);

  const fsReady = ref(false);

  /**
   * Prepares the shared file system: the file worker plus its Pyodide-side
   * mount. Safe to call unconditionally and any number of times -
   * createFileWorker()/pyodideInitFS() are both idempotent, and
   * pyodideInitFS() is safe before Pyodide has even started loading (it
   * retries every 50ms until execState is "idle").
   *
   * This used to be enableMultiFile(), guarding a "multi-file mode" the user
   * could leave again. That mode no longer exists - the workspace is always a
   * file system, of one file or many - so all that is left is the setup.
   */
  function initFileSystem(): void {
    createFileWorker();
    pyodideStore().pyodideInitFS();
  }

  /**
   * The analyticsConsent keeps track of the consent of the user to use analytics. It is set to unknown by default, and can be set to accepted or denied.
   */
  const analyticsConsentRef: Ref<analyticsConsent> = ref("unknown");

  const analyticsConsent = computed({
    get: () => analyticsConsentRef.value,
    set: (val) => {
      analyticsConsentRef.value = val;
      localStorage.setItem("analyticsConsent", val);
    },
  });
  if (localStorage.getItem("analyticsConsent")) {
    analyticsConsentRef.value = localStorage.getItem(
      "analyticsConsent",
    ) as analyticsConsent;
  }

  /**
   * Used for identifying the editor with a 24 symbol ID. ID isn't guaranteed to be unique.
   */
  const editorID = (() => {
    if (localStorage.getItem("editorID")) {
      return localStorage.getItem("editorID");
    }
    const symbols =
      "abcdefghijklmopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890";
    const len = 24;
    let randomID = "";
    let k = 0;
    for (let i = 0; i < len; i++) {
      const symbol = symbols[Math.floor(Math.random() * symbols.length)];
      randomID += symbol;
      if (k == 3 && i != len - 1) {
        randomID += "-";
        k = 0;
        continue;
      }
      k++;
    }

    localStorage.setItem("editorID", randomID);
    return randomID;
  })();

  /**
   * Error output defines the level of feedback the user gets from errors. Python reports the standard python errors, Location will just report the location of the error,
   * while friendly traceback tries to enhance the standard python error with further explanation.
   */
  const errorOutputRef = ref(["TigerPython"]);
  const errorOutput = computed({
    get: () => errorOutputRef.value,
    set: (val) => {
      errorOutputRef.value = val;
      localStorage.setItem("errorOutput", JSON.stringify(errorOutputRef.value));
    },
  });
  if (localStorage.getItem("errorOutput")) {
    errorOutputRef.value = JSON.parse(
      localStorage.getItem("errorOutput") || "",
    ) as string[];
  }
  function updateErrorOutput(newOutput: string[]) {
    errorOutput.value = newOutput;
  }

  const vanillaPython = ref(import.meta.env.VITE_VANILLA_PYTHON == "true");

  // handle dark and light theme
  const darkModeRef = ref(false);
  const theme = useTheme();
  const darkMode = computed({
    get: () => darkModeRef.value,
    set: (val) => {
      darkModeRef.value = val;
      theme.global.name.value = darkModeRef.value ? "DarkTheme" : "LightTheme";

      localStorage.setItem("darkMode", String(darkModeRef.value));

      // Dispatch custom event for same-tab dark mode changes
      window.dispatchEvent(new Event("darkModeChanged"));

      dispatchResize();
    },
  });
  if (localStorage.getItem("darkMode")) {
    darkMode.value = localStorage.getItem("darkMode") == "true";
  }

  // internal ref for layout
  const layoutRef = ref<Array<string | Record<string, any> | any[]>>([]);

  // computed with getter/setter like darkMode
  const layout = computed({
    get: () => layoutRef.value,
    set: (val: Array<string | Record<string, any> | any[]>) => {
      console.log(val);
      nextTick(() => Object.assign(layoutRef.value, val));
      sessionStorage.setItem("layout", JSON.stringify(val));
    },
  });

  // initialize from sessionStorage if exists
  const storedLayout = sessionStorage.getItem("layout");
  if (storedLayout) {
    try {
      layout.value = JSON.parse(storedLayout);
    } catch {
      layout.value = ["Editor", ["Canvas", "Console"]];
    }
  } else {
    layout.value = ["Editor", ["Canvas", "Console"]];
  }
  const hideTopBar = ref(false);

  // handle Size of Tutorial Pane
  const tutorialSizeRef = ref(0);
  if (sessionStorage.getItem("tutorialSize")) {
    tutorialSizeRef.value = Number(sessionStorage.getItem("tutorialSize"));
  }
  const tutorialSize = computed({
    get: () => tutorialSizeRef.value,
    set: (val: number) => {
      tutorialSizeRef.value = val;
      sessionStorage.setItem("tutorialSize", JSON.stringify(val));
    },
  });

  // Handle Size of File System Pane
  const filesystemSizeRef = ref(0);
  if (sessionStorage.getItem("filesystemSize")) {
    filesystemSizeRef.value = Number(sessionStorage.getItem("filesystemSize"));
    console.log(filesystemSizeRef.value);
  }
  const filesystemSize = computed({
    get: () => filesystemSizeRef.value,
    set: (val: number) => {
      filesystemSizeRef.value = val;
      sessionStorage.setItem("filesystemSize", JSON.stringify(val));
    },
  });

  const voiceMode = ref(false);
  const voiceRate = ref(50);

  const debugModeRef = ref(false);
  const debugMode = computed({
    get: () => debugModeRef.value,
    set: (val) => {
      debugModeRef.value = val;
      sessionStorage.setItem("debugMode", String(val));
    },
  });

  if (sessionStorage.getItem("debugMode")) {
    debugModeRef.value = sessionStorage.getItem("debugMode") == "true";
  }

  const userTagRef: Ref<string | null> = ref(null);
  if (localStorage.getItem("userTag")) {
    userTagRef.value = localStorage.getItem("userTag");
  }

  const userTag = computed({
    get: () => userTagRef.value,
    set: (val: string) => {
      userTagRef.value = val;
      localStorage.setItem("userTag", val);
    },
  });

  /**
   * With this variable, you can turn of/on the TigerPythonParser implemented by Tobias Kohn. The TigerPythonParser gives valuable feedback to syntactically incorrect code,
   * however it also prevents the user from using some python functionality (e.g. f strings)
   * https://github.com/Tobias-Kohn/TigerPython-Parser
   */
  const tigerPythonParserToggle: ComputedRef<boolean> = computed(() => {
    return errorOutput.value.includes("TigerPython");
  });

  /**
   * Variable that stores the visibility of the optionsDrawer
   */
  const optionsDrawer = ref(false);

  const advancedSettingsOpen = ref(false);
  const devToolsOpen = ref(false);

  /**
   * Show the untruncated Python traceback instead of the friendly, shortened
   * one. A debugging aid, deliberately separate from experimental features.
   */
  const showFullTraceback = ref(false);

  /**
   * True when the page is running inside Safe Exam Browser. Read once: SEB
   * identifies itself from the first load and cannot be entered or left
   * without a new page.
   */
  const safeExamBrowser = ref(isSafeExamBrowser());

  /**
   * Reveal features that are not ready for general use yet. There is no switch
   * for this in the UI - turn it on from the browser console with
   * experimental(). Backed by sessionStorage, so it survives a reload but
   * stays confined to the tab it was enabled in.
   */
  const showExperimentalFeaturesRef = ref(
    sessionStorage.getItem("showExperimentalFeatures") == "true",
  );
  const showExperimentalFeatures = computed({
    get: () => showExperimentalFeaturesRef.value,
    set: (val: boolean) => {
      showExperimentalFeaturesRef.value = val;
      sessionStorage.setItem("showExperimentalFeatures", String(val));
    },
  });

  /**
   *
   * @param config a object containing a settings of WTP
   */
  function setConfig(config: Object) {
    Object.entries(config).forEach(([key, value]) => {
      switch (key) {
        case "lang":
          checkValidityConfigEntry(value, i18n.global.availableLocales, key);
          i18n.global.locale.value = value;
          break;
        case "layout":
          checkValidityConfigLayout(value);
          layout.value.length = 0;
          layout.value = value;
          break;
        case "hide_topbar":
        case "full_screen":
          checkValidityConfigEntry(value, ["true", "false", true, false], key);
          hideTopBar.value = value == "true" || value === true;
          break;
        case "device":
          checkValidityConfigEntry(value, deviceStore().availableDevices, key);
          deviceStore().updateDevice(value);
          break;
        case "playground":
          simulatorLevelStore().URLToPlayground(value);
          break;
        case "error_messages":
          if (!Array.isArray(value)) {
            console.error(
              "Config entry error messages has to be of type Array<string>",
            );
          }
          value.forEach((element: any) => {
            checkValidityConfigEntry(element, errorOutputList, key);
          });
          errorOutput.value = value;
          break;
        case "dark_mode":
          checkValidityConfigEntry(value, ["true", "false", true, false], key);
          darkMode.value = value == "true" || value === true;
          break;
        case "cascade_input":
          checkValidityConfigEntry(value, ["true", "false", true, false], key);
          cascadeInput.value = value == "true" || value === true;
          break;
        case "tutorial_size":
          tutorialSize.value = value;
          break;
        case "file_system_size":
          filesystemSize.value = value;
          break;
        case "vanilla_python":
          checkValidityConfigEntry(value, ["true", "false", true, false], key);
          vanillaPython.value = value == "true" || value === true;
          // this is for legacy urls that set vanilla python, that they are redirected to webeedupython
          if (
            vanillaPython.value &&
            window.location.href.includes("webtigerpython")
          ) {
            exportCodeConfigLink(false, WebEduPyLink()).then((link) => {
              window.location.replace(link);
            });
          }
          darkMode.value = darkMode.value;
          break;
        case "debug_mode":
          checkValidityConfigEntry(value, ["true", "false", true, false], key);
          debugMode.value = value == "true" || value === true;
          break;
        case "breakpoints":
          // for legacy links
          debuggerStore().breakpoints = value as Record<string, number[]>;
          break;
        case "tag":
          userTag.value = value;
          break;
        default:
          console.warn(key + " is not a valid config key");
      }
    });
    if (config.hasOwnProperty("tutorial_size")) {
      loadDocs();
    }
  }

  /**
   *
   * @returns a javascript object with the current WTP settings
   */
  function exportSettingsConfig() {
    const config: Record<string, any> = {};
    config.lang = i18n.global.locale.value;
    config.error_messages = JSON.parse(JSON.stringify(errorOutputRef.value));
    config.dark_mode = darkMode.value;
    config.layout = JSON.parse(JSON.stringify(layout.value));
    config.device = deviceStore().currentDevice?.constructor.name || null;
    config.full_screen = hideTopBar.value;
    config.cascade_input = cascadeInput.value;
    config.tutorial_size = tutorialSize.value;
    config.debug_mode = debugMode.value;
    config.vanilla_python = vanillaPython.value;
    config.breakpoints = JSON.stringify(debuggerStore().breakpoints.value);
    config.playground = simulatorLevelStore().playgroundToURL();
    return config;
  }
  let settings = exportSettingsConfig();

  function getChangedKeys(
    oldSettings: Record<string, any>,
    newSettings: Record<string, any>,
  ) {
    const changedKeys: Record<string, any> = {};

    for (const key in newSettings) {
      if (
        JSON.stringify(oldSettings[key]) !== JSON.stringify(newSettings[key])
      ) {
        changedKeys[key] = newSettings[key];
      }
    }

    return changedKeys;
  }

  watch(exportSettingsConfig, (newSettings) => {
    const changedKeys = getChangedKeys(settings, newSettings);

    if (Object.keys(changedKeys).length > 0) {
      postToParent("settings_update", changedKeys);
      settings = { ...newSettings };
    }
  });

  return {
    analyticsConsent,
    optionsDrawer,
    execState,
    initFileSystem,
    errorOutput,
    errorOutputList,
    updateErrorOutput,
    tigerPythonParserToggle,
    darkMode,
    tutorialSize,
    filesystemSize,
    fsReady,
    showFullTraceback,
    showExperimentalFeatures,
    safeExamBrowser,
    theme,
    infoPageOpen,
    setConfig,
    editorID,
    layout,
    hideTopBar,
    cascadeInput,
    exportSettingsConfig,
    canvasInLayout,
    vanillaPython,
    debugMode,
    advancedSettingsOpen,
    devToolsOpen,
    voiceMode,
    voiceRate,
    userTag,
  };
});
