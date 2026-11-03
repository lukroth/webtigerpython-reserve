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

// Only register the PWA service worker on http/https origins.
// The packaged Electron app uses a custom `wtp:` protocol, and Workbox cache APIs
// cannot store those requests.
const shouldRegisterServiceWorker =
  window.location.protocol === "http:" || window.location.protocol === "https:";

if (shouldRegisterServiceWorker) {
  const updateSW = registerSW({
    onNeedRefresh() {
      updateSW(true);
    },
  });
}

// Define SessionID for using IndexedDB
let sessionId = getSessionId();
console.log("WTPsessionID is", sessionId);

const app = createApp(App).use(vuetify).use(pinia).use(router).use(i18n);

// Before mount, not in setupWTP(): that runs behind router.isReady() and an
// awaited OAuth init, so components were mounting first. Any of them touching
// the workspace on the way up - deviceStore restoring a flat-filesystem board,
// for one - hit "getFileWorkerRemote() called before the file worker was
// created" and died part-way through, which is what left the micro:bit top bar
// without its buttons on reload. This sets the worker's promise synchronously,
// closing that window for every caller.
//
// Called directly rather than via appStateStore.initFileSystem(), whose other
// half needs a store that cannot be constructed before the app is mounted.
createFileWorker();

app.mount("#app");

// Init Application
import { appStateStore } from "./appStateStore";
import { getOAuthConfig } from "./auth/oauthEnvConfig";
import { useOAuthStore } from "./auth/oauthStore";
import { getStoredProvider } from "./auth/oauthUtils";
import { createFileWorker } from "./file_system/fileWorkerClient";
import { loadFileSystemFromShareLink } from "./fileSystemLinkSharing";
import { pyodideStore } from "./pyodide/pyodideStore";
import { codeStore } from "./ui/Editor/codeStore";
import {
  addHotkeys,
  iFrameListener,
  logSiteVisit,
  parseQueryString,
  parseUrlConfig,
} from "./utils";
import { getSessionId } from "./utils-safe.js";

addHotkeys();
logSiteVisit();

const { execState } = storeToRefs(appStateStore());

// Initialize OAuth if configured
async function initializeOAuth() {
  const oauthStore = useOAuthStore();
  const config = getOAuthConfig();

  // Check if there's a stored provider (user was logged in before)
  const storedProvider = getStoredProvider();

  // Initialize Microsoft if configured or if user was previously logged in
  if (config.microsoft?.enabled || storedProvider === "microsoft") {
    try {
      const clientId = config.microsoft?.clientId;
      const tenant = config.microsoft?.tenant;

      if (!clientId) {
        console.warn(
          "Microsoft OAuth is not configured, but a previous session exists. Please configure OAuth.",
        );
        return;
      }

      await oauthStore.initialize(clientId, tenant);
    } catch (e) {
      console.warn("Microsoft OAuth initialization failed:", e);
    }
  }
}

console.log("WTP Version: 12-03-2026-1");

async function setupWTP() {
  // Idempotent - the worker itself is created before mount (see above). This
  // keeps the guarantee when setupWTP() re-runs on hashchange, and sets up the
  // Pyodide side, which needs stores that only exist once mounted.
  appStateStore().initFileSystem();

  let config = await parseUrlConfig({
    // this is that legacy links still works
    ...(router.currentRoute.value.query as Record<string, any>),
    // query strings stored in the hash, so they are not sent to server
    ...parseQueryString(router.currentRoute.value.hash),
  });
  // Handle new file system format first (takes precedence over old format)
  if ("fs" in config || "gitRepo" in config) {
    config = await loadFileSystemFromShareLink(config);
  } else if ("code" in config) {
    await codeStore().setFiles(config.code);
    delete config.code;
  }
  // Now UI components related to FS are ready to load
  appStateStore().fsReady = true;
  // Set the rest of the configuration
  appStateStore().setConfig(config);
  iFrameListener();
  if ("load_python" in config && config.load_python == "false") {
    appStateStore().execState = "deferred";
  } else {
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
router.isReady().then(async () => {
  await initializeOAuth();
  // Skip setupWTP on the OAuth callback route — OAuthCallback.vue handles it,
  // and setupWTP would wipe window.location.hash before oidc-client-ts can read it.
  if (router.currentRoute.value.path !== "/oauth/callback") {
    await setupWTP();
  }
});

window.addEventListener("hashchange", function () {
  if (window.location.pathname !== "/oauth/callback") {
    setupWTP();
  }
});

/**
 * Reveals features that are not ready for general use, for this tab only.
 * Console-only on purpose - there is no switch in the UI:
 *
 *   experimental()       // on
 *   experimental(false)  // off
 */
(window as any).experimental = (on: boolean = true): boolean => {
  appStateStore().showExperimentalFeatures = on;
  return on;
};
