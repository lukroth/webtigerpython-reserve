import { appStateStore } from "@/appStateStore";
import { codeStore } from "@/ui/Editor/codeStore";
import axios from "axios";
import { escape, unescape } from "base64-url";
import LZString from "lz-string";
import { storeToRefs } from "pinia";
import { deviceStore } from "./devices/deviceStore";
import { i18n } from "./localisation";
import { pyodideStore } from "./pyodide/pyodideStore";
import { alertStore } from "./ui/Alerts/alertStore";
import { simulatorLevelStore } from "./ui/CanvasTabs/roboticsSimulator/game/scenes/simulatorLevelStore";
import { consoleStore } from "./ui/Console/consoleStore";
import { getSessionId } from "./utils-safe";
import { debuggerStore } from "./ui/Console/Debugger/debuggerStore";

const WTP_API = `${import.meta.env.VITE_WTP_API_BASE_URL}`;

/**
 *
 * @param codeObject
 * @returns base64 compressed string containing files in the editor
 */
export function codeObjectToUrlArg(
  codeObject: Record<string, { name: string; data: string }>,
): string {
  let codeList = [];
  for (const filename in codeObject) {
    codeList.push(codeObject[filename]);
  }
  return escape(LZString.compressToBase64(JSON.stringify(codeList)));
}

/**
 *
 * @param compressedCode base64 encoded object
 * @returns
 */
function codeUrlArgtoObject(
  compressedCode: string,
  vanilla: boolean,
): Record<string, { name: string; data: string }> {
  // The router hands over the hash already decoded, so a link's "%2B" is a
  // literal "+" by the time parseQueryString() turns every "+" into a space.
  // Base64 never contains spaces, so they can only be its "+".
  let codeJson = LZString.decompressFromBase64(
    unescape(compressedCode.replace(/ /g, "+")),
  );
  if (vanilla) {
    codeJson = codeJson.replace(
      /(?<="data":[\s\S]*)repeat:\\n/gi,
      "while True:\\n",
    );
    codeJson = codeJson.replace(
      /(?<="data":[\s\S]*)repeat\s(\d+):\\n/gi,
      "for _ in range(int($1)):\\n",
    );
  }
  let codeList: any[];
  try {
    codeList = JSON.parse(codeJson) as { name: string; data: string }[];
  } catch (error) {
    alertStore().showAlert("error", "Invalid code object in configuration url");
    codeList = [];
  }
  const codeObject: Record<string, { name: string; data: string }> = {};
  codeList.forEach((element) => {
    codeObject[element.name] = element;
  });
  return codeObject;
}

/**
 *
 * @param url link to python file
 * @returns JS Object containing linked file
 */
async function loadProgFromUrl(url: string): Promise<Array<object>> {
  let response: Response;
  try {
    // fetch the data from the external site
    response = await fetch(url);

    if (response.ok) {
      const fileData = await response.text();
      const fileName = "main.py";
      const files = [
        {
          name: fileName,
          data: fileData,
        },
      ];
      return files as [object];
    } else {
      console.error(`Failed to fetch data. Status code: ${response.status}`);
      alertStore().showAlert("error", "UI-error.prog-load-failed", 3000, {
        status: String(response.status),
      });
      return [{ name: "main.py", data: "" }];
    }
  } catch (error) {
    console.error(`Error fetching data: ${error}`);
    alertStore().showAlert("error", "UI-error.prog-load-failed-network");
    return [{ name: "main.py", data: "" }];
  }
}

/**
 * This function parses some URL arguments to a valid config.
 * @param urlconfig
 * @returns config
 */
export async function parseUrlConfig(
  config: Record<string, any>,
): Promise<Record<string, any>> {
  console.log("config: ", config);
  // Legacy code handling
  if ("code" in config && config.code) {
    config.code = codeUrlArgtoObject(config.code as string, false);
  }
  if ("breakpoints" in config) {
    try {
      config.breakpoints = JSON.parse(config.breakpoints);
    } catch (error) {
      // this is for parsing legacy breakpoints which are for a single file. single numbers separated by comma
      config.breakpoints = {
        "main.py": config.breakpoints.split(",").map(Number),
      };
    }
  }
  if ("prog" in config) {
    config.code = await loadProgFromUrl(config.prog as string);
  }
  if ("error_messages" in config) {
    config.error_messages = config.error_messages
      ? (config.error_messages as string).split(",")
      : [];
  }
  if ("playground" in config) {
    config.playground = JSON.parse(
      LZString.decompressFromEncodedURIComponent(config.playground),
    );
  }
  if ("layout" in config) {
    config.layout = JSON.parse(decodeURI(config.layout));
    if (!config.layout.includes("Canvas")) {
      const { canvasInLayout } = storeToRefs(appStateStore());
      canvasInLayout.value = false;
    }
  }
  return config;
}

export function parseQueryString(
  queryString: string,
): Record<string, string | null> {
  // Track if this is a hash parameter (link sharing) vs regular query param (OAuth)
  const isHashParam = queryString.startsWith("#?");

  // Remove the leading '#?' if present
  if (isHashParam) {
    queryString = queryString.slice(2);
  }

  // Split the string into key-value pairs
  const pairs = queryString.split("&");
  const parsedArgs: Record<string, string | null> = {};

  // OAuth callback parameters to ignore (these are handled by OAuthCallback component)
  // Only filter these for regular query params (OAuth callbacks), not hash params (link sharing)
  const oauthParams = new Set([
    "code",
    "state",
    "session_state",
    "iss",
    "error",
    "error_description",
  ]);

  for (const pair of pairs) {
    // "".split("&") yields [""], and a trailing "&" leaves an empty pair, both
    // of which used to add an empty-string key to the config - which setConfig
    // then reported as ' is not a valid config key' on a plain page load.
    if (!pair) continue;
    // Split each pair into key and value
    const [key, value] = pair.split("=");
    // "+" represents a space in application/x-www-form-urlencoded query
    // strings (how browsers encode spaces here); decodeURIComponent alone
    // does not convert it, so e.g. "Calliope+mini+1%2F2" would decode to
    // "Calliope+mini+1/2" instead of "Calliope mini 1/2".
    const decodedKey = decodeURIComponent(key.replace(/\+/g, " "));

    // Skip OAuth callback parameters ONLY if this is NOT a hash parameter
    // Hash parameters (starting with #?) are used for link sharing and should not be filtered
    // OAuth callbacks use regular query params (starting with ?) without the hash
    if (!isHashParam && oauthParams.has(decodedKey)) {
      continue;
    }

    parsedArgs[decodedKey] = value
      ? decodeURIComponent(value.replace(/\+/g, " "))
      : null;
  }

  return parsedArgs;
}

/**
 * Whether the page is running inside Safe Exam Browser.
 *
 * Two signals, both client-side: SEB injects a `SafeExamBrowser` object when
 * its JavaScript API is enabled in the exam config, and it appends a token to
 * the user agent ("SEB/3.x" on desktop, "SEB_iOS" on iPad).
 *
 * This is a feature gate, not a security boundary - a normal browser can
 * present either signal. Proving a request really came from SEB needs the
 * X-SafeExamBrowser-RequestHash / -ConfigKeyHash headers checked server-side
 * against the Browser Exam Key, which a statically served SPA cannot do.
 * Faking the signal only removes features, so the weak check is on the safe
 * side of the trade.
 */
export function isSafeExamBrowser(): boolean {
  if (typeof (window as any).SafeExamBrowser !== "undefined") {
    return true;
  }
  return /\bSEB[/_ ]/i.test(navigator.userAgent);
}

export function dispatchResize() {
  window.dispatchEvent(new Event("resize"));
}

export function checkValidityConfigEntry(
  value: any,
  valid_values: ReadonlyArray<any>,
  category: string,
) {
  if (!valid_values.includes(value)) {
    throw new Error(
      value +
        `is not a valid value for ${category}. \nValid values: ${valid_values}`,
    );
  }
}

function checkValidityConfigEntryHelper(layout: unknown) {
  if (["Editor", "Console", "Canvas"].includes(layout as string)) {
  } else if (layout instanceof Object && "type" in layout) {
    checkValidityConfigEntryHelper(layout.type);
  } else if (Array.isArray(layout)) {
    layout.forEach((element: any) => {
      checkValidityConfigEntryHelper(element);
    });
  } else {
    throw new Error("This is not a valid configuration");
  }
}

export function checkValidityConfigLayout(layout: unknown) {
  checkValidityConfigEntryHelper(layout);
  var regExp = new RegExp("Canvas", "gi");
  let occurencesCanvas = (JSON.stringify(layout).match(regExp) || []).length;
  occurencesCanvas;
  if (occurencesCanvas > 1) {
    throw new Error(
      "This is not a valid configuration, Number of Canvas cannot exceed 1",
    );
  }
}

export function checkValidityFiles(
  code: Record<string, { name: string; data: string }>,
) {
  for (const key in code) {
    const element = code[key];
    if (
      "name" in element &&
      "data" in element &&
      typeof element.name == "string" &&
      typeof element.data == "string"
    ) {
    } else {
      throw new Error(
        "Files specification not valid. Has to be Array of Objects with fields 'name', 'data'",
      );
    }
  }
}

/**
 *
 * @param code a file containing the current files of WTP
 * @returns an object containing an array all files of WTP & the current device
 */
async function exportCodeConfig() {
  const codeConfig: Record<string, any> = {};
  codeConfig.code = await codeStore().getFiles();
  if (deviceStore().currentDeviceName != "-") {
    codeConfig.device = deviceStore().currentDeviceName;
    codeConfig.playground = simulatorLevelStore().playgroundToURL();
  }
  if (appStateStore().tutorialSize > 0) {
    codeConfig.tutorial_size = Math.floor(appStateStore().tutorialSize);
  }
  const { layout, debugMode } = storeToRefs(appStateStore());
  const { breakpoints } = storeToRefs(debuggerStore());
  if (debugMode.value) codeConfig.debug_mode = debugMode.value;
  const anyHasBreakpoint = Object.values(breakpoints.value || {}).some(
    (arr) => Array.isArray(arr) && arr.length > 0,
  );
  if (anyHasBreakpoint) {
    codeConfig.breakpoints = JSON.stringify(breakpoints.value);
  }
  const layoutValueString = JSON.stringify(layout.value);
  if (
    layoutValueString != '["Editor",["Canvas","Console"]]' &&
    layoutValueString != "[]"
  ) {
    codeConfig.layout = JSON.stringify(layout.value);
  }
  return codeConfig;
}

/**
 *
 * @returns a link to WTP with the current files and selected device
 */
export async function exportCodeConfigLink(
  allSettings?: boolean,
  urlString: string = window.location.href.split("?")[0],
  codeConfig: null | Record<string, any> = null,
) {
  let url = new URL(urlString);
  if (codeConfig == null) {
    codeConfig = await exportCodeConfig();
  }
  codeConfig.code = codeObjectToUrlArg(codeConfig.code);

  let hashArgs: string[] = [];

  if (allSettings) {
    const config = appStateStore().exportSettingsConfig();
    url.searchParams.append("code", codeConfig.code as string);

    Object.entries(config).forEach(([key, value]) => {
      switch (key) {
        case "layout":
          value = JSON.stringify(value);
          break;
        case "device":
          if (!value) {
            return;
          } else {
            value = deviceStore().currentDeviceName;
          }
          break;
        default:
          break;
      }

      hashArgs.push(`${key}=${encodeURIComponent(value as string)}`);
    });
  } else {
    Object.entries(codeConfig).forEach(([key, value]) => {
      hashArgs.push(`${key}=${encodeURIComponent(value as string)}`);
    });
  }
  url.hash = "?" + hashArgs.join("&");
  return url.toString();
}

// IFRAME FUNCTIONALITY

/**
 * listener for the postmessage api to change the configuration accordingly
 */
export function iFrameListener() {
  window.addEventListener("message", function (event) {
    const type = event.data.type;
    const data = event.data.data;
    try {
      switch (type) {
        case "settings":
          appStateStore().setConfig(data);
          break;
        case "files":
          codeStore().setFiles(data);
          break;
        case "run_code":
          setTimeout(() => pyodideStore().runDefaultFile(), 50);
          break;
        case "stop_execution":
          pyodideStore().abortPyodide();
          break;
        case "debug_code":
          appStateStore().debugMode = true;
          setTimeout(
            () => pyodideStore().runPyodide(codeStore().code, true),
            50,
          );
          break;
        case "debug_step":
          if (appStateStore().execState == "debug")
            debuggerStore().debugStep("line_by_line");
          break;
        case "debug_breakpoint":
          if (appStateStore().execState == "debug")
            debuggerStore().debugStep("breakpoint");
          break;
        case "debug_continue":
          if (appStateStore().execState == "debug")
            debuggerStore().debugStep("off");
          break;
        case "set_breakpoints":
          if (data?.filename != "main.py" || !Array.isArray(data?.lines)) {
            throw new Error(
              'set_breakpoints expects { filename: "main.py", lines: number[] }',
            );
          }
          debuggerStore().breakpoints = {
            ...debuggerStore().breakpoints,
            [data.filename]: data.lines.map(Number),
          };
          break;
        case "get_breakpoints":
          postToParent("breakpoints", {
            filename: "main.py",
            lines: Array.from(debuggerStore().breakpoints["main.py"] || []),
          });
          break;
        case "input":
          pyodideStore().resolveCascadeInput(String(data));
          break;
        case "set_run_file": {
          const filename = data?.filename;
          if (typeof filename !== "string" || !filename.endsWith(".py")) {
            throw new Error('set_run_file expects { filename: "<path>.py" }');
          }
          codeStore().runFile = filename;
          break;
        }
        case "get_files":
          codeStore()
            .getFiles()
            .then((files) => {
              postToParent("files", files);
            });
          break;
        case "get_settings":
          let settings = appStateStore().exportSettingsConfig();
          postToParent("settings", settings);
        default:
          break;
      }
    } catch (error: unknown) {
      postToParent("postMessage_error", (error as Error).toString());
      throw error;
    } finally {
      postToParent("ready", event.data.type);
    }
  });
}

/**
 * If WTP is run in an iframe, this sends a message to the parent window
 * @param type type of message
 * @param data data
 */
export function postToParent(type: string, data: unknown = null) {
  // parent, not top: an embedder may itself be nested. Identical for a direct child.
  if (window !== window.parent) {
    if (data) {
      window.parent.postMessage({ type: type, data: data }, "*");
    } else {
      window.parent.postMessage({ type: type }, "*");
    }
  }
}

export let ctrlPressed = false;

function updateCtrl(e: KeyboardEvent) {
  ctrlPressed = e.ctrlKey;
}

// Hotkeys
async function ctrlEnterRun(e: KeyboardEvent) {
  if (e.key !== "Enter" || !e.ctrlKey) return;
  e.preventDefault();
  e.stopPropagation();
  const { execState } = storeToRefs(appStateStore());
  const { currentDevice } = storeToRefs(deviceStore());
  if (execState.value === "idle" && currentDevice.value == null) {
    await pyodideStore().runDefaultFile();
  }
}

function ctrlDotSettings(e: KeyboardEvent) {
  if (e.key == "." && e.ctrlKey) {
    e.preventDefault();
    e.stopPropagation();
    const { optionsDrawer } = storeToRefs(appStateStore());
    optionsDrawer.value = !optionsDrawer.value;
  }
}

export function addHotkeys() {
  window.addEventListener("keydown", ctrlEnterRun, true);
  window.addEventListener("keydown", ctrlDotSettings, true);
  window.addEventListener("keydown", updateCtrl, true);
  window.addEventListener("keyup", updateCtrl, true);
}

export async function uploadFile(): Promise<{
  name: string;
  data: ArrayBuffer | string;
}> {
  return new Promise((resolve, reject) => {
    const input: HTMLInputElement = document.createElement("input");
    input.type = "file";
    input.accept =
      ".py,.mid,.wav,.aif,.aiff,.txt,.csv,.md,.json,.yaml,.yml,text/*,.jpg,.jpeg,.png,.gif,.webp";

    const binaryExtensions = [
      ".mid",
      ".wav",
      ".aif",
      ".aiff",
      ".jpg",
      ".jpeg",
      ".png",
      ".gif",
      ".webp",
    ];

    input.onchange = () => {
      if (!input.files || input.files.length === 0) {
        reject(new Error("no file selected"));
        return;
      }
      const file = input.files[0];
      const name = file.name;

      const isBinary = binaryExtensions.some((ext) =>
        name.toLowerCase().endsWith(ext),
      );

      // expanded for music library compatibility
      if (
        name.endsWith(".mid") ||
        name.endsWith(".wav") ||
        name.endsWith(".aif") ||
        name.endsWith(".aiff")
      ) {
        const reader = new FileReader();
        reader.onload = () => {
          // reader.result is ArrayBuffer
          resolve({ name, data: reader.result as ArrayBuffer });
        };
        reader.onerror = (error) => reject(error);
        reader.readAsArrayBuffer(file);
      } else if (isBinary) {
        const reader = new FileReader();
        reader.onload = () => {
          resolve({ name, data: reader.result as ArrayBuffer });
        };
        reader.onerror = (error) => reject(error);
        reader.readAsArrayBuffer(file);
      } else {
        // else: think of as str
        const reader = new FileReader();
        reader.onload = () => {
          resolve({ name, data: reader.result as string });
        };
        reader.onerror = (error) => reject(error);
        reader.readAsText(file, "UTF-8");
      }
    };
    input.click();
  });
}

// Execution Flags
export function getExecFlags() {
  const flags: Record<string, any> = {};
  flags.lang = i18n.global.locale.value;
  // The file actually being executed - with no run file pinned that is the
  // open file, not "" (see effectiveRunFile). An empty filename here reaches
  // serialize_traceback as an empty match pattern and stops it trimming the
  // runtime's own frames out of the traceback.
  const { effectiveRunFile } = storeToRefs(codeStore());
  flags.filename = effectiveRunFile.value;
  const { vanillaPython, errorOutput } = storeToRefs(appStateStore());
  flags.vanillaPython = vanillaPython.value;
  flags.errorOutput = [...errorOutput.value];
  return flags;
}

export async function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).then(() => {
    alertStore().showAlert("success", "console.copy-success");
  });
}

/**
 * Copies a link to the clipboard in a Safari-compatible way.
 *
 * Safari requires the clipboard API to be called synchronously within a user
 * gesture. When link generation involves async work (IndexedDB reads, etc.),
 * the browser loses the gesture context by the time the write happens.
 *
 * Safari 13.1+ and Chrome 98+ support `ClipboardItem` with a `Promise<Blob>`
 * value: the write call is made synchronously while the content resolves later,
 * keeping the gesture flag alive.
 *
 * Falls back to `navigator.clipboard.writeText()` and then
 * `document.execCommand('copy')` for older environments.
 *
 * @param linkPromise A promise that resolves to the URL string to copy
 */
export async function copyLinkToClipboard(
  linkPromise: Promise<string>,
): Promise<void> {
  // Safari 13.1+ / Chrome 98+: ClipboardItem accepts Promise<Blob> values,
  // so the clipboard write is initiated synchronously within the user gesture.
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": linkPromise.then(
            (link) => new Blob([link], { type: "text/plain" }),
          ),
        }),
      ]);
      return;
    } catch {
      // fall through to next method
    }
  }

  // Standard Clipboard API (works in Chrome/Firefox but loses gesture in Safari)
  const link = await linkPromise;
  await navigator.clipboard.writeText(link);
}

// from https://stackoverflow.com/questions/5525071/how-to-wait-until-an-element-exists
export function waitForElement(selector: string): any {
  return new Promise((resolve) => {
    if (document.querySelector(selector)) {
      return resolve(document.querySelector(selector));
    }

    const observer = new MutationObserver((mutations) => {
      if (document.querySelector(selector)) {
        observer.disconnect();
        resolve(document.querySelector(selector));
      }
    });

    // If you get "parameter 1 is not of type 'Node'" error, see https://stackoverflow.com/a/77855838/492336
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  });
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 *
 * @param data Python script as a string
 * This function anonymizes a Python script by replacing all strings with "anonymized"
 * and all comments with "anonymized comment".
 * @returns Anonymized Python script as a string
 */
function anonymifyPythonScript(data: string) {
  // replace all strings with "anonymized"
  data = data.replace(/(['"]{3})(?:(?=(\\?))\2.)*?\1/g, '"anonymized"');
  data = data.replace(/(['"])(?:(?=(\\?))\2.)*?\1/g, '"anonymized"');
  // replace all comments with "anonymized comment" in the script
  data = data.replace(/#.*$/gm, "# anonymized comment");
  return data;
}

/**
 *
 * @param errorName The name of the error to be sent to the database
 * @param tpParserError Indicates if the error is generated by the Tiger Python parser
 */
export async function sendCodeEventToDatabase(
  toErrorApi: boolean = true,
  errorName: string = "",
  tpParserError: boolean = false,
) {
  let filesRaw = await codeStore().getFiles();
  Object.keys(filesRaw).forEach((key) => {
    if (typeof filesRaw[key].data == "string") {
      filesRaw[key].data = anonymifyPythonScript(filesRaw[key].data);
    } else {
      delete filesRaw[key]; // remove non-string files (e.g. music files)
    }
  });
  let files = JSON.stringify(filesRaw);
  let execFlags = JSON.stringify(getExecFlags());
  let output = consoleStore().output;

  let params = {
    files: files,
    output: output,
    error: errorName,
    execFlags: execFlags,
    tpParserError,
    device: deviceStore().currentDeviceName,
    userId: appStateStore().editorID,
    sessionId: getSessionId(),
  };

  let headers = {
    accept: "application/json",
    "Content-Type": "application/json",
  };

  if (appStateStore().analyticsConsent == "accepted" && toErrorApi) {
    axios.post(`${WTP_API}/posterror`, null, {
      params,
      headers,
    });
  }
  if (appStateStore().userTag) {
    let params_tag = { ...params, tag: appStateStore().userTag };
    axios.post(`${WTP_API}/postcodeevent`, null, {
      params: params_tag,
      headers,
    });
  }
}

/**
 * Logs a site visit to the data collector.
 * This function sends a POST request to the data collector with the user ID.
 */
export async function logSiteVisit() {
  // Do not log visits when running on localhost
  // This is to prevent logging visits when developing locally
  // and while running tests
  if (window.location.href.includes("localhost")) {
    return;
  }
  let params = {
    userId: appStateStore().editorID,
  };

  let headers = {
    accept: "application/json",
    "Content-Type": "application/json",
  };

  axios.post(`${WTP_API}/loguser`, null, {
    params,
    headers,
  });
}

/**
 *
 * @returns The right link to switch to WebEduPy, depending on the current state
 */
export function WebEduPyLink() {
  if (window.location.href.includes("localhost")) {
    return window.location.origin + "?vanilla_python=true";
  } else if (window.location.href.includes("test")) {
    return "https://test.webedupy.ethz.ch";
  } else {
    return "https://webedupy.ethz.ch";
  }
}

/**
 *
 * @returns The right link to switch to webtigerpython, depending on the current state
 */
export function webTigerPythonLink() {
  if (window.location.href.includes("localhost")) {
    return "http://localhost:8000/?vanilla_python=false";
  } else if (window.location.href.includes("test")) {
    return "https://test.webtigerpython.ethz.ch";
  } else {
    return "https://webtigerpython.ethz.ch";
  }
}
