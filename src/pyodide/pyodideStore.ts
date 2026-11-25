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
import { HostBridgehead } from "@/pyodide/host_bridge/host";
import { alertStore } from "@/ui/Alerts/alertStore";
import { handleTurtle } from "@/ui/CanvasTabs/gturtle/handleTurtle";
import { tabStore } from "@/ui/CanvasTabs/tabStore";
import { consoleStore } from "@/ui/Console/consoleStore";
import { debuggerStore } from "@/ui/Console/Debugger/debuggerStore";
import { codeStore } from "@/ui/Editor/codeStore";
import { beforeExec } from "@/ui/Editor/editorUtils";
import { findAndOpenFile } from "@/ui/FileSystem/utils/fileSystemUtils";
import {
  userInputStore,
  type InputDialogRetType,
} from "@/ui/UserInput/userInputStore";
import { getExecFlags, postToParent, sendCodeEventToDatabase } from "@/utils";
import { getSessionId } from "@/utils-safe";
import { SyncClient } from "comsync";
import { handleKeyboardQuery, logKeys } from "keytrack";
import { i18n } from "../localisation/index";

/**
 * Store containing a channel to the pyodide instance in the webworker
 */
export const pyodideStore = defineStore("pyodideStore", () => {
  // Text output that is loaded and displayed in the UI

  let pyodideWorker: Worker;
  let sharedFsMounted = false;
  let taskClient: SyncClient;
  let taskClientRef = ref();
  let comlinkWrapper: Comlink.Remote<any>;
  let channel = makeChannel();
  let aborted = false;
  let musicStore: any = null;
  let hostBridgehead: HostBridgehead | null = null;

  const sessionId = getSessionId();

  async function initWorker() {
    // Create webworker to run pyodide
    pyodideWorker = new Worker(new URL("./pyodideworker.ts", import.meta.url), {
      type: "module",
    });
    sharedFsMounted = false;

    taskClient = new PyodideClient(() => pyodideWorker, channel);
    taskClientRef.value = taskClient;
    comlinkWrapper = Comlink.wrap(pyodideWorker);
    hostBridgehead = new HostBridgehead();
    hostBridgehead.connect(comlinkWrapper.workerBridgehead);
  }

  async function pyodideInitQueueHelper() {
    await initWorker();
    await comlinkWrapper.initPyodideRunner(
      sessionId,
      Comlink.proxy(hostBridgehead!),
    );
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
      .then(() => mountSharedFS())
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
        // Re-prepare the file system after a (re)load - idempotent.
        appStateStore().initFileSystem();
      });
  }

  function pyodideInitFS() {
    const { execState } = storeToRefs(appStateStore());
    if (sharedFsMounted) return;
    if (execState.value != "idle") {
      // if state not currently "idle" because initialisation is still taking place or
      // code is running, try again after 50 ms
      new Promise((resolve) => setTimeout(resolve, 50)).then(() =>
        pyodideInitFS(),
      );
      return;
    }
    execState.value = "init";

    mountSharedFS().finally(() => {
      execState.value = "idle";
    });
  }

  async function mountSharedFS() {
    await connectSharedFileWorker();
    await comlinkWrapper.initFSWorker();
    sharedFsMounted = true;
  }

  /**
   * Creates the file worker (if not already running) and hands one end of a
   * fresh MessageChannel to the Pyodide worker and the other to the file
   * worker, so Pyodide's shared FS mount can talk to it directly - normally
   * over Synclink (Atomics/SharedArrayBuffer), which needs crossOriginIsolated.
   * Without it (e.g. embedded cross-origin without a cooperating parent -
   * see FILESYSTEM.md), fall back to a sync-message service-worker channel
   * instead - same blocking contract, no shared memory required. See
   * fileWorkerSyncMessageProxy.ts / syncMessageWorkerBridge.ts.
   */
  async function connectSharedFileWorker() {
    const { getFileWorkerRemote, sendSharedFsPort, sendSharedFsRequestPort } =
      await import("@/file_system/fileWorkerClient");
    await getFileWorkerRemote();

    if (self.crossOriginIsolated) {
      const { port1, port2 } = new MessageChannel();
      pyodideWorker.postMessage({ __sharedFsPort: true, port: port1 }, [port1]);
      sendSharedFsPort(port2);
    } else {
      const { makeServiceWorkerChannel } = await import("sync-message");
      const channel = makeServiceWorkerChannel({ timeout: 15000 });
      const { port1, port2 } = new MessageChannel();
      pyodideWorker.postMessage(
        { __sharedFsRequestPort: true, port: port1, channel },
        [port1],
      );
      sendSharedFsRequestPort(port2, channel);
    }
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
            filename: jsonerr.filename,
          };
          findAndOpenFile(jsonerr.filename);
          toolTipStore().showError(err);
          sendCodeEventToDatabase(true, jsonerr.name, false);
        } else {
          console.log(outputObj);
        }
      });
    } catch (error) {}
  }

  let pendingCascadeInput: ((value: string | undefined) => void) | null = null;

  /** Answers the input() call handleInput() is parked on, if any. */
  function resolveCascadeInput(value: string | undefined) {
    const resolve = pendingCascadeInput;
    pendingCascadeInput = null;
    resolve?.(value);
  }

  /**
   * callback function to handle input functionality from pyodide
   * @param prompt Prompt to describe the type of input to the user
   */
  async function handleInput(prompt: string, type: string = "string") {
    const { cascadeInput } = storeToRefs(appStateStore());
    if (cascadeInput.value) {
      // The runner awaits our return value, so park until the embedder answers.
      postToParent("input", { prompt, type });
      return await new Promise<string | undefined>((resolve) => {
        pendingCascadeInput = resolve;
      });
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
      case "xBot":
        result = await currentDevice.value?.handleCallback?.(data);
        break;
      case "isKeyPressed":
        result = handleKeyboardQuery(data as { key: unknown; type: string });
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
   * Saves the currently open file, then runs the designated run file.
   * Handles all execution states: idle runs immediately, deferred queues until
   * Pyodide is ready, and debug resumes the debugger.
   * This is the entry point for the run button, hotkeys, and iframe "run_code" messages.
   * @param debug - Whether to run in debug mode
   */
  async function runDefaultFile(debug = false) {
    const store = codeStore();
    // Falls back to the open file when no run file is pinned.
    if (!store.canRun) return;

    await store.autoSave();

    const { execState } = storeToRefs(appStateStore());
    if (execState.value === "idle") {
      store.currentlyExecutingFile = store.effectiveRunFile;
      const code = await store.getRunFileContent();
      runPyodide(code, debug);
    } else if (execState.value === "deferred") {
      pyodideInitQueue(false, async () => {
        store.currentlyExecutingFile = store.effectiveRunFile;
        const code = await store.getRunFileContent();
        runPyodide(code);
      });
    } else if (execState.value === "debug") {
      debuggerStore().debugStep("off");
    }
  }

  /**
   * Passes code to the Pyodide web worker for execution.
   * Returns immediately after handing off to the worker; state cleanup runs in a `.finally()` handler.
   * For running the default run file, prefer `runDefaultFile` instead.
   * @param code - Python program to execute
   * @param debug - Whether to run in debug mode
   * @param customFilename - Optional filename to use in place of the run file path (for running arbitrary files)
   */
  async function runPyodide(
    code: string,
    debug: boolean = false,
    customFilename?: string,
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
    if (customFilename) {
      execFlags.filename = customFilename;
    }
    execState.value = "running";
    postToParent("code_run", code);
    execFlags.debug = debug;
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
      {
        // Flush immediately after a run so its writes don't sit waiting out
        // the file worker's own debounce window (see notifyChanged() in
        // fileWorker.ts, which also persists on every other workspace
        // change, debounced).
        import("@/file_system/fileWorkerClient")
          .then(({ getFileWorkerRemote }) => getFileWorkerRemote())
          .then((remote) => remote.persistWorkspace())
          .catch((error) =>
            console.error("Failed to persist workspace after run", error),
          );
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

    if (execState.value == "debug") {
      execState.value = "running";
      taskClientRef.value!.writeMessage("abort");
    }

    if (musicStore) {
      musicStore().stopTone();
    }
    resolveCascadeInput(undefined);
    await taskClient.interrupt();
    aborted = true;
  }

  return {
    runDefaultFile,
    runPyodide,
    abortPyodide,
    resolveCascadeInput,
    taskClientRef,
    pyodideInitQueue,
    pyodideInitFS,
  };
});
