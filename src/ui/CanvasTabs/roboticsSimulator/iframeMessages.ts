// collection of functions to communicate with iframe of the microcomputer simulators

/**
 * Flashes a complete filesystem to the microcomputer simulator.
 *
 * The caller supplies the final contents of every file, main.py included -
 * the entry point and the robot libraries need different preparation
 * (minifying versus the pin-access rewriting in simulatorParser), and keeping
 * that decision with the device that understands it leaves nothing to do here
 * but encode and post.
 *
 * @param filesystem file name -> file contents, exactly as the board should see it
 */
export async function flashMicrocomputerSimulator(
  filesystem: Record<string, string>,
) {
  const encoded: { [key: string]: Uint8Array } = {};
  for (const [fileName, fileCode] of Object.entries(filesystem)) {
    encoded[fileName] = new TextEncoder().encode(fileCode);
  }
  const iframe = document.getElementById("iframe") as HTMLIFrameElement | null;
  if (iframe && iframe.contentWindow) {
    iframe.click();
    iframe.contentWindow.postMessage(
      {
        kind: "flash",
        filesystem: encoded,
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
