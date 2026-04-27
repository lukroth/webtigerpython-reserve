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
  let codeJson = LZString.decompressFromBase64(unescape(compressedCode));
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
      return [];
    }
  } catch (error) {
    console.error(`Error fetching data: ${error}`);
    return [];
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
  if ("load_python" in config && config.load_python == "false") {
    const { execState } = storeToRefs(appStateStore());
    execState.value = "deferred";
  }
  if ("error_messages" in config) {
    config.error_messages = config.error_messages
      ? (config.error_messages as string).split(",")
      : [];
  }
  if ("breakpoints" in config) {
    config.breakpoints = config.breakpoints
      ? (config.breakpoints as string).split(",")
      : [];
  }
  if ("code" in config && config.code) {
    if (config.vanilla_python == "true") {
      config.code = codeUrlArgtoObject(config.code as string, true);
    } else {
      config.code = codeUrlArgtoObject(config.code as string, false);
    }
  }
  if ("prog" in config) {
    config.code = await loadProgFromUrl(config.prog as string);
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
  // Remove the leading '?' if present
  if (queryString.startsWith("#?")) {
    queryString = queryString.slice(2);
  }

  // Split the string into key-value pairs
  const pairs = queryString.split("&");
  const parsedArgs: Record<string, string | null> = {};

  for (const pair of pairs) {
    // Split each pair into key and value
    const [key, value] = pair.split("=");
    parsedArgs[decodeURIComponent(key)] = value
      ? decodeURIComponent(value)
      : null;
  }

  return parsedArgs;
}

export function dispatchResize() {
  window.dispatchEvent(new Event("resize"));
}

export function checkValidityConfigEntry(
  value: any,
  valid_values: Array<any>,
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
  const { layout, debugMode, breakpoints } = storeToRefs(appStateStore());
  if (debugMode.value) codeConfig.debug_mode = debugMode.value;
  if (breakpoints.value.length != 0) codeConfig.breakpoints = breakpoints.value;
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
          setTimeout(() => pyodideStore().runPyodide(codeStore().code), 50);
          break;
        case "stop_execution":
          pyodideStore().abortPyodide();
          break;
        case "input":
          const { taskClientRef } = storeToRefs(pyodideStore());
          taskClientRef.value.writeMessage(data);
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
  if (window !== window.top) {
    if (data) {
      window.top!.postMessage({ type: type, data: data }, "*");
    } else {
      window.top!.postMessage({ type: type }, "*");
    }
  }
}

export let ctrlPressed = false;

function updateCtrl(e: KeyboardEvent) {
  ctrlPressed = e.ctrlKey;
}

//  Hotkeys
function ctrlEnterRun(e: KeyboardEvent) {
  if (e.key == "Enter" && e.ctrlKey) {
    const { execState } = storeToRefs(appStateStore());
    const { currentDevice } = storeToRefs(deviceStore());
    e.preventDefault();
    e.stopPropagation();
    if (execState.value == "idle" && currentDevice.value == null) {
      pyodideStore().runPyodide(codeStore().code);
    }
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
      ".py,.mid,.wav,.aif,.aiff,.txt,.csv,.md,.json,.yaml,.yml,text/*";
    input.onchange = () => {
      if (!input.files || input.files.length === 0) {
        reject(new Error("no file selected"));
        return;
      }
      const file = input.files[0];
      const name = file.name;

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
  const { multiFiles } = storeToRefs(codeStore());
  flags.multiFiles = multiFiles.value;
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
    sessionId: sessionStorage.getItem("WTPsessionID"),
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
