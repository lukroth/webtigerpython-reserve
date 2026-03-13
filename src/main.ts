import { createApp } from "vue";
import App from "./App.vue";
import { i18n } from "./localisation/index";

import "@mdi/font/css/materialdesignicons.css";
import { Buffer } from "buffer";
import { createPinia, storeToRefs } from "pinia";
import { registerSW } from "virtual:pwa-register";
import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import * as directives from "vuetify/directives";
import { aliases, mdi } from "vuetify/iconsets/mdi";
import "vuetify/styles";
import { DarkTheme, LightTheme } from "./themes";
import router from "./ui/Tutorials/TutorialRouter";
import "/node_modules/flag-icons/css/flag-icons.min.css";
window.Buffer = window.Buffer || Buffer;

// UI library
const vuetify = createVuetify({
  components,
  directives,
  theme: {
    defaultTheme: "LightTheme",
    themes: {
      LightTheme,
      DarkTheme,
    },
  },
  icons: {
    defaultSet: "mdi",
    aliases,
    sets: {
      mdi,
    },
  },
  defaults: {}, // magic to make the drop-down menu not transparent
});

// Store Library
const pinia = createPinia();

// add this to prompt for a refresh
const updateSW = registerSW({
  onNeedRefresh() {
    updateSW(true);
  },
});

// Define SessionID for using IndexedDB
let WTPsessionID = sessionStorage.getItem("WTPsessionID");
if (!WTPsessionID) {
  WTPsessionID = new Date().getTime().toString();
  sessionStorage.setItem("WTPsessionID", WTPsessionID.toString());
}
console.log("WTPsessionID is", WTPsessionID);

createApp(App).use(vuetify).use(pinia).use(router).use(i18n).mount("#app");

// Init Application
import { appStateStore } from "./appStateStore";
import { deleteOldDatabases } from "./file_system/fs_main";
import { pyodideStore } from "./pyodide/pyodideStore";
import { codeStore } from "./ui/Editor/codeStore";
import {
  addHotkeys,
  iFrameListener,
  logSiteVisit,
  parseQueryString,
  parseUrlConfig,
} from "./utils";

addHotkeys();
deleteOldDatabases();
logSiteVisit();

const { execState } = storeToRefs(appStateStore());

async function setupWTP() {
  let config = await parseUrlConfig({
    // this is that legacy links still works
    ...(router.currentRoute.value.query as Record<string, any>),
    // query strings stored in the hash, so they are not sent to server
    ...parseQueryString(router.currentRoute.value.hash),
  });
  if ("code" in config) {
    codeStore().setFiles(config.code);
    delete config.code;
  }
  appStateStore().setConfig(config);
  iFrameListener();
  if (execState.value != "deferred" && execState.value != "idle") {
    pyodideStore().pyodideInitQueue(false);
  }
  window.history.replaceState(
    {},
    document.title,
    window.location.origin + window.location.pathname,
  );

  // If a File is opened via the file handler API, set it in the code editor
  // This is only available in Chrome and Edge
  // https://developer.mozilla.org/en-US/docs/Web/API/Launch_Queue_API

  // Define the type for launchParams
  interface LaunchParams {
    files?: FileSystemFileHandle[];
  }

  if ("launchQueue" in window) {
    (window.launchQueue as any).setConsumer(
      async (launchParams: LaunchParams) => {
        if (launchParams.files && launchParams.files.length) {
          let files: Record<string, { name: string; data: string }> = {};
          for (let i = 0; i < launchParams.files.length; i++) {
            files[launchParams.files[i].name] = {
              name: launchParams.files[i].name,
              data: await (await launchParams.files[i].getFile()).text(),
            };
          }
          await codeStore().setFiles(files);
        }
      },
    );
  }
}

/**
 * Checks for query arguments in the link and configures WTP accordingly
 */
router.isReady().then(setupWTP);

window.addEventListener("hashchange", function () {
  setupWTP();
});
