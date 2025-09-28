import { parseMiniForSim } from "./simulatorParser";

// collection of functions to communicate with iframe of the microcomputer simulators

/**
 * parses code for microsimulator and then flashes the code to the microcomputer simulator
 * @param code code form user input
 * @param lib libaries used in code
 */
export async function parseAndFlashMicrocomputerSimulator(
  code: string,
  lib: { fileName: string; fileCode: string }[],
) {
  var res: { [key: string]: Uint8Array } = {};
  lib.forEach(function (value) {
    res[value.fileName] = new TextEncoder().encode(
      parseMiniForSim(value.fileName, value.fileCode),
    );
  });
  res["main.py"] = new TextEncoder().encode(code);
  const iframe = document.getElementById("iframe") as HTMLIFrameElement | null;
  if (iframe && iframe.contentWindow) {
    iframe.click();
    iframe.contentWindow.postMessage(
      {
        kind: "flash",
        filesystem: res,
      },
      "*",
    );
  }
}

/**
 * mutes microcomputer simulator
 */
export function mute() {
  const iframe = document.getElementById("iframe") as HTMLIFrameElement | null;
  if (iframe && iframe.contentWindow) {
    iframe.contentWindow.postMessage(
      {
        kind: "mute",
      },
      "*",
    );
  }
}
/**
 * unmutes microcomputer simulator
 * */
export function unmute() {
  const iframe = document.getElementById("iframe") as HTMLIFrameElement | null;
  if (iframe && iframe.contentWindow) {
    iframe.contentWindow.postMessage(
      {
        kind: "unmute",
      },
      "*",
    );
  }
}

/**
 * stops microcomputer simulator by sending a stop postMessage()
 * @returns promise that execution of the simulator stopped
 */
export async function stopMicrocomputerSimulator(): Promise<void> {
  const iframe = document.getElementById("iframe") as HTMLIFrameElement | null;
  if (!(iframe && iframe.contentWindow)) return;
  return new Promise((resolve) => {
    //set up event listener and promise waiting for state_change Message to be send wich is allways send at the end when the simulator is stopped.
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.kind === "state_change") {
        window.removeEventListener("message", handleMessage);
        resolve();
      }
    };
    window.addEventListener("message", handleMessage);
    // Send stop message
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage({ kind: "stop" }, "*");
    }
  });
}
/**
 * send input to microcomputer simulator
 * @param input to send as string "\r\n"is automatically added at the end of input
 */
export function giveInputToMicrocomputerSimulator(input: string) {
  const iframe = document.getElementById("iframe") as HTMLIFrameElement | null;
  if (iframe && iframe.contentWindow) {
    iframe.contentWindow.postMessage(
      {
        kind: "serial_input",
        data: "" + input + "\r\n",
      },
      "*",
    );
  }
}
