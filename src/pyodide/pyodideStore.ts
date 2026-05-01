/* eslint-disable no-useless-escape */
import { defineStore, storeToRefs } from "pinia";
import { ref } from "vue";

import * as Comlink from "comlink";
// @ts-ignore
import { toolTipStore } from "@/ui/Editor/extensions/codeErrorTooltipStore";
import { PyodideClient } from "pyodide-worker-runner";
import { makeChannel } from "sync-message";

import { appStateStore } from "@/appStateStore";
import { handleSQL, handleSQLLoad } from "@/database/handleDatabase";
import { deviceStore } from "@/devices/deviceStore";
import { handleKeyboardQuery, logKeys } from "@/keyBoardState";
import { injectWorker as injectAudioWorker } from "@/sound/fakeAudioContext";
import { alertStore } from "@/ui/Alerts/alertStore";
import { injectStore as injectCanvasStore } from "@/ui/CanvasTabs/gpanel/gpanel";
import { handleTurtle } from "@/ui/CanvasTabs/gturtle/handleTurtle";
import { tabStore } from "@/ui/CanvasTabs/tabStore";
import { consoleStore } from "@/ui/Console/consoleStore";
import { debuggerStore } from "@/ui/Console/Debugger/debuggerStore";
import { codeStore } from "@/ui/Editor/codeStore";
import { beforeExec } from "@/ui/Editor/editorUtils";
import { highlightLine } from "@/ui/Editor/extensions/gutters";
import {
  userInputStore,
  type InputDialogRetType,
} from "@/ui/UserInput/userInputStore";
import { getExecFlags, postToParent, sendCodeEventToDatabase } from "@/utils";
import { SyncClient } from "comsync";
import { i18n } from "../localisation/index";

/**
 * Store containing a channel to the pyodide instance in the webworker
 */
export const pyodideStore = defineStore("pyodideStore", () => {
  // Text output that is loaded and displayed in the UI

  let pyodideWorker: Worker;
  let taskClient: SyncClient;
  let taskClientRef = ref();
  let comlinkWrapper: Comlink.Remote<any>;
  let channel = makeChannel();
  let aborted = false;
  let musicStore: any = null;

  let WTPsessionID: string = sessionStorage.getItem("WTPsessionID")!;

  async function initWorker() {
    // Create webworker to run pyodide
    pyodideWorker = new Worker(new URL("./pyodideworker.ts", import.meta.url), {
      type: "module",
    });
    taskClient = new PyodideClient(() => pyodideWorker, channel);
    taskClientRef.value = taskClient;
    comlinkWrapper = Comlink.wrap(pyodideWorker);
  }

  async function pyodideInitQueueHelper() {
    await initWorker();
    await comlinkWrapper.initPyodideRunner(WTPsessionID);
  }

  /**
   *
   * @param reload
   * @param callback a callback that is executed on successfull execution of the pyodide init queue. mostly used to execute python
   */
  function pyodideInitQueue(
    reload: boolean = true,
    callback: (() => void) | null = null,
  ) {
    let [clearAlert, percentage] = alertStore().showLoadAlert(
      "info",
      "pyodide.loading",
    );
    const { execState } = storeToRefs(appStateStore());
    if (reload) {
      execState.value = "reload";
    } else {
      execState.value = "init";
    }
    pyodideInitQueueHelper()
      .then(() => {
        postToParent("pythonReady");
        execState.value = "idle";
        if (callback) {
          callback();
        }
      })
      .catch((error) => {
        console.error(error);
        alertStore().showAlert("error", "pyodide.loaded-failed");
        execState.value = "deferred";
      })
      .finally(() => {
        clearAlert();
      });
  }

  /**
   * Callback function which is called from pyodide when code produces output (stdout/errors etc.)
   * @param outputArr An array containing objects further specified in their type
   */
  function updateOutput(outputArr: Array<Object>) {
    try {
      outputArr.forEach((outputObj) => {
        // if output is text, write it to the output
        if (
          "type" in outputObj &&
          (outputObj.type == "stdout" || outputObj.type == "stderr") &&
          "text" in outputObj
        ) {
          consoleStore().appendOutput(String(outputObj.text));
          // send output to the parent if WTP is contained in an iframe
          postToParent("output", String(outputObj.text));
        }
        // it output is error, parse the object and print important output
        else if (
          "type" in outputObj &&
          (outputObj.type == "traceback" || outputObj.type == "syntax_error") &&
          "text" in outputObj
        ) {
          let jsonerr = JSON.parse(String(outputObj.text));
          let outputmsg =
            // @ts-ignore
            (i18n.global.t("python-error.error") as string) + "\n";
          let alertmsg = "";

          if (appStateStore().errorOutput.includes("FriendlyTraceback")) {
            outputmsg +=
              jsonerr.where + "\n" + jsonerr.what + "\n\n" + jsonerr.why;
            alertmsg += jsonerr.what + "\n";
          } else {
            outputmsg += jsonerr.where + "\n" + jsonerr.what;
            alertmsg += jsonerr.what;
          }

          console.log(jsonerr.traceback);
          const { showFullTraceback } = storeToRefs(appStateStore());

          // send error to the parent if WTP is contained in an iframe
          postToParent("error", outputmsg);
          if (
            (outputmsg.includes("KeyboardInterrupt") ||
              outputmsg.includes("JsException")) &&
            !showFullTraceback.value
          ) {
            return;
          }
          if (!showFullTraceback.value) {
            consoleStore().appendOutput(outputmsg);
          } else {
            consoleStore().appendOutput(jsonerr.traceback);
          }

          // show error as tooltip
          const err = {
            line: parseInt(jsonerr.lineno),
            offset: 0,
            msg: alertmsg,
          };
          toolTipStore().showError(err);
          sendCodeEventToDatabase(true, jsonerr.name, false);
        } else {
          console.log(outputObj);
        }
      });
    } catch (error) {}
  }

  /**
   * callback function to handle input functionality from pyodide
   * @param prompt Prompt to describe the type of input to the user
   */
  async function handleInput(prompt: string, type: string = "string") {
    const { cascadeInput } = storeToRefs(appStateStore());
    if (cascadeInput.value) {
      postToParent("input", { prompt, type });
    } else {
      try {
        let response = await userInputStore().textInput(
          prompt,
          "",
          type as InputDialogRetType,
        );
        return response;
      } catch (error) {
        aborted = true;
        return undefined;
      }
    }
  }

  /**
   * a function can be called from within python in the webworker with defaultrunner.callback(type, data) This function is used to execute
   * callback functions in the main thread from the webworker. The webworker execuation is paused during the handling of this function
   * @param type
   * @param data
   */
  async function handleMain(type: string, data: Record<string, any>) {
    const { currentDevice } = storeToRefs(deviceStore());
    let result = null;
    switch (type) {
      case "music":
        if (musicStore) {
          result = await musicStore().handleSound(data.data);
        }
        break;
      case "turtle":
        result = await handleTurtle(data);
        break;
      case "debugger":
        result = await debuggerStore().handleDebugger(data);
        break;
      case "altInput":
        result = await handleInput(data.data.prompt, data.data.type);
        break;
      case "sql":
        result = await handleSQL(data);
        break;
      case "sql_load":
        result = await handleSQLLoad(data);
        break;
      case "oxocard":
      case "rootRobot":
        result = await currentDevice.value?.handleCallback?.(data);
        break;
      case "isKeyPressed":
        result = handleKeyboardQuery(data as { key: unknown; type: string });
        break;
      case "canvas":
        let onClose: undefined | (() => void);
        let module = data.data[0];
        let title = data.data[1];
        let timestamp = data.data[2];
        if (module == "pygame") {
          onClose = () =>
            pyodideWorker.postMessage({
              type: "forwarded_window_event",
              event_type: "quit",
              event_data: null,
            });
        }
        const newTab = await tabStore().addTab(
          data.data[0],
          "canvas",
          module,
          onClose,
        );
        newTab.title = title;
        const canvas = newTab.canvas!;

        injectCanvasStore(canvas, taskClientRef);
        let offscreenCanvas = canvas.transferControlToOffscreen();
        comlinkWrapper.initCanvas(
          Comlink.transfer(offscreenCanvas, [offscreenCanvas]),
          tabStore().size(),
          timestamp,
        );
        break;
      case "audiocontext":
        let audioContextTimestamp = data.data[0];
        injectAudioWorker(comlinkWrapper, audioContextTimestamp);
        break;
      case "title":
        let tabType = data.data[0];
        let doctitle = data.data[1];
        tabStore()
          .getTabByType(tabType)
          .then((tab) => {
            tab.title = doctitle;
          });
        break;
      case "alert":
        alertStore().showAlert(
          data.data.type,
          data.data.text,
          data.data.time,
          data.data.extras ? data.data.extras : {},
        );
        break;
      case "img":
        let img = await tabStore().getTabByModule(data.module, "image");
        img.data = data.data;
        break;
      case "closeTab":
        let index = await tabStore().getTabIndexByModule(
          data.data[0] as string,
        );
        tabStore().removeTab(index);
        break;
    }
    // returns result and continues execution
    taskClient.writeMessage(result);
  }

  /**
   * Passes the code from the main Thread to the webworker to run there. This Function has to executed synchronously for concurrency issues.
   * @param code Python program to be executed by pyodide
   * @returns
   */
  async function runPyodide(
    code: string = codeStore().code,
    debug: boolean = false,
  ) {
    tabStore().clearTabs();
    debuggerStore().resetDebugger();

    const { execState } = storeToRefs(appStateStore());
    aborted = false;
    if (execState.value != "idle") {
      if (execState.value == "init" || execState.value == "deferred") {
        alertStore().showAlert("error", "pyodide.not-loaded");
        return;
      } else if (execState.value == "running") {
        alertStore().showAlert("error", "pyodide.already-running");
        return;
      } else {
        return;
      }
    }
    const execFlags = getExecFlags();
    execState.value = "running";
    postToParent("code_run", codeStore().code);
    execFlags.debug = debug;
    // log keyboard state, so they can be queried from within pyodide
    logKeys(true);
    runPyodideHelper(code, execFlags).finally(() => {
      logKeys(false);
      const { output } = storeToRefs(consoleStore());
      postToParent("full_output", String(output.value));
      if (aborted) {
        consoleStore().appendOutput(
          "\n" + (i18n.global.t("console.program-cancelled") as string),
        );
      }
      if (execState.value == "running") {
        execState.value = "idle";
      }
      // Send error message to api if tag is specified
      if (
        appStateStore().userTag &&
        !consoleStore().output.includes(i18n.global.t("python-error.error"))
      ) {
        sendCodeEventToDatabase(false, "-", false);
      }
      postToParent("program_finished");
    });
  }
  async function runPyodideHelper(
    code: string,
    execFlags: Record<string, any>,
  ) {
    let tmpcode = beforeExec(execFlags, code);
    if (tmpcode == undefined) {
      return;
    } else {
      code = tmpcode;
    }
    try {
      if (
        code.includes("music") ||
        code.includes("JythonMusic") ||
        code.includes("playTone")
      ) {
        if (!musicStore) {
          let [clearAlert, percent] = alertStore().showLoadAlert(
            "info",
            "pyodide.music-loading",
          );
          try {
            musicStore = (await import("../sound/musicStore")).musicStore;
          } finally {
            clearAlert();
          }
        }
        musicStore().reset();
      }
      consoleStore().clearOutput();

      // pass code to webworker and run it
      await taskClient.call(
        taskClient.workerProxy.runCode,
        code,
        execFlags,
        Comlink.proxy(updateOutput),
        Comlink.proxy(handleInput),
        Comlink.proxy(handleMain),
      );
    } catch (error: any) {
      if (error.message == "Worker terminated") {
        pyodideInitQueue();
      } else {
        console.error(error);
        if (!aborted)
          alertStore().showAlert("error", "pyodide.execution-failed");
      }
    }
  }
  /**
   * Aborts running python execution
   */
  async function abortPyodide() {
    const { execState } = storeToRefs(appStateStore());
    // this lead to codemirror errors. temporary fix
    try {
      highlightLine(-1);
    } catch (error) {
      console.error(error);
    }

    if (execState.value == "debug") {
      execState.value = "running";
      taskClientRef.value!.writeMessage("abort");
    }

    if (musicStore) {
      musicStore().stopTone();
    }
    await taskClient.interrupt();
    aborted = true;
  }

  return {
    runPyodide,
    abortPyodide,
    taskClientRef,
    pyodideInitQueue,
  };
});
