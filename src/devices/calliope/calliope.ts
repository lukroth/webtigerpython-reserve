import { addIntelHexAppendedScript } from "@microbit/microbit-fs";
import { DeviceInterface } from "../deviceInterface";

import { userInputStore } from "@/ui/UserInput/userInputStore";
import { saveAs } from "file-saver";

import { alertStore } from "@/ui/Alerts/alertStore";
import { deviceStore } from "../deviceStore";

// Calliope custom Libraries
import { consoleStore } from "@/ui/Console/consoleStore";

import { libraryMap } from "../roboticsLibraries";
import { clearMicroPythonOutput } from "../microbit/mbutils";
import {
  ENTRY_POINT,
  flashFilesystemToSimulator,
  getWorkspaceFiles,
} from "../simulatorFilesystem";

type Port = {
  [x: string]: any;
  open: (arg0: { baudRate: number }) => Promise<any>;
  readable: {
    pipeTo: (arg0: WritableStream<BufferSource>) => any;
  };
};

export class calliope implements DeviceInterface {
  private microPythonFsString: string = "";
  private reader: ReadableStreamDefaultReader<string> | null = null;
  private injectDict: Array<[number, number]> = [];
  private port: Port | null = null;
  private connectFunc;
  public connectIcon: string = "serial-port";

  static libraries: { [key: string]: string } = libraryMap("calliope");

  public constructor() {
    console.log(calliope.libraries);
    this.loadingHex();
    if ("serial" in navigator) {
      //Events that handle events for the serial connection
      this.connectFunc = (event: Event) =>
        this.connectDevice((event as any).target);
      (navigator as any).serial.addEventListener("connect", this.connectFunc);
    }
    this.connectDevice();
  }

  private async loadingHex() {
    const [microPythonCalliope] = await Promise.all([
      import("./hex/calliope-micropython.hex?raw"),
    ]);

    this.microPythonFsString = microPythonCalliope.default;
  }

  /**
   * downloads a hex file containing the code from the ide
   * @param code code to be exported to calliope
   * @returns
   */
  public async exportCode(code: string): Promise<void> {
    if (!this.microPythonFsString) {
      alertStore().showAlert("error", "microbit.not-loaded");
      return;
    }

    const modules = await this.inlinableModules();
    const unsupported = calliope.findUnsupportedImports(code, modules);
    if (unsupported.length > 0) {
      // Refused here rather than producing a hex that fails on the board with
      // an ImportError the student has no way to connect back to this.
      alertStore().showAlert("error", "device.calliope-single-file", 10000, {
        imports: unsupported.join(", "),
      });
      return;
    }

    let codeWithLibs = this.addLibraries(code, modules);
    let hexfile = addIntelHexAppendedScript(
      this.microPythonFsString,
      codeWithLibs,
    );

    try {
      const response: string = await userInputStore().textInput(
        "UI-dialog.enter-file-name",
        "micro_bit.hex",
      );
      const blob = new Blob([hexfile], {
        type: "application/octet-stream",
      });
      if (response.endsWith(".hex")) {
        saveAs(blob, response);
      } else {
        saveAs(blob, response + ".hex");
      }
    } catch (error) {
      // in case of abortion of save file
    }
    return;
  }

  /**
   * Runs the code in the Calliope simulator - the same simulator the mini 3
   * uses, which the iframe already points at for this device.
   * @param code code from user
   */
  public async runCode(code: string): Promise<void> {
    clearMicroPythonOutput();
    flashFilesystemToSimulator(await this.buildFilesystem(code));
  }

  /**
   * Everything that belongs on the simulated board, as file name -> contents:
   * the user's workspace plus whichever bundled libraries any of it imports.
   * @param entryCode the editor's current content for the run file, which may
   *   not be saved to the workspace yet and so takes precedence over it
   */
  protected async buildFilesystem(
    entryCode: string,
  ): Promise<Record<string, string>> {
    // Programs for the mini 1/2 import calliope_mini, while the simulator
    // provides calliopemini - this shim bridges the two. Declared first so a
    // workspace file of the same name still wins.
    const files: Record<string, string> = {
      "calliope_mini.py": "from calliopemini import *",
    };
    Object.assign(files, await getWorkspaceFiles());
    files[ENTRY_POINT] = entryCode;

    // Bundled libraries aren't part of the workspace and wouldn't all fit
    // beside it, so only the referenced ones are included - searched across
    // every file, since a helper is often the only place importing one.
    const sources = Object.values(files).join("\n");
    for (let key in calliope.libraries) {
      if (sources.includes(key)) {
        files[key + ".py"] = calliope.libraries[key];
      }
    }
    return files;
  }

  /**
   * The modules that would have to be inlined to run on this board: the
   * bundled libraries plus the user's own files. Anything else a program
   * imports (microbit, calliope_mini, ...) is built into the firmware and
   * needs nothing done to it.
   */
  private async inlinableModules(): Promise<Record<string, string>> {
    const modules: Record<string, string> = { ...calliope.libraries };
    for (const [fileName, source] of Object.entries(
      await getWorkspaceFiles(),
    )) {
      if (fileName !== ENTRY_POINT && fileName.endsWith(".py")) {
        modules[fileName.replace(/\.py$/, "")] = source;
      }
    }
    return modules;
  }

  /** `from x import *` - the only form inlining can reproduce. */
  private static readonly STAR_IMPORT =
    /^\s*from\s+([A-Za-z_]\w*)\s+import\s+\*\s*$/;
  /** `from x import a, b` / `import x` / `import x as y` - forms it cannot. */
  private static readonly OTHER_IMPORT =
    /^\s*(?:from\s+([A-Za-z_]\w*)\s+import\s+(?!\*)|import\s+([A-Za-z_][\w.]*))/;

  /**
   * Imports this board can't support. Inlining pastes a module's body in place
   * of its import, so the names land in the global scope - which reproduces
   * `from x import *` and nothing else. `import x` would need a real module
   * object to hang `x.foo()` off, and there is no filesystem to put one in.
   * @returns human-readable "line N: <statement>" entries, empty when fine
   */
  private static findUnsupportedImports(
    code: string,
    modules: Record<string, string>,
  ): string[] {
    const problems: string[] = [];
    code.split("\n").forEach((line, index) => {
      if (calliope.STAR_IMPORT.test(line)) {
        return;
      }
      const match = line.match(calliope.OTHER_IMPORT);
      if (!match) {
        return;
      }
      // Only modules that would need inlining are a problem; firmware builtins
      // are imported however the user likes.
      const moduleName = (match[1] ?? match[2] ?? "").split(".")[0];
      if (moduleName in modules) {
        problems.push(`line ${index + 1}: ${line.trim()}`);
      }
    });
    return problems;
  }

  /**
   * Inlines every imported module into the code, since the board takes a
   * single appended script and has no filesystem to import from. Also records
   * how many lines each insertion added, so runtime error line numbers can be
   * mapped back to what the user actually wrote (see parseOutput).
   * @param code code to be exported for calliope
   * @param modules module name -> source, from inlinableModules()
   */
  public addLibraries(code: string, modules: Record<string, string>): string {
    code = code.replace("calliopemini", "calliope_mini");
    let codeLines = ["from calliope_mini import uart\nuart.init()"].concat(
      code.split("\n"),
    );
    this.injectDict.push([0, 2]);
    for (let i = 1; i < codeLines.length; i++) {
      const match = codeLines[i].match(calliope.STAR_IMPORT);
      const source = match ? modules[match[1]] : undefined;
      if (source !== undefined) {
        codeLines[i] = source;
        this.injectDict.push([i, (source.match(/\n/g) || "").length]);
      }
    }
    return codeLines.join("\n");
  }

  /**
   * request access to calliope. Start serial connection
   */
  public async registerDevice(): Promise<void> {
    if ("serial" in navigator) {
      let port = await (navigator as any).serial.requestPort({
        filters: [
          { usbVendorId: 0x1366 }, // Calliope 2
          { usbVendorId: 0x0d28, productId: 0x0204 }, // Calliope 1
        ],
      });
      this.connectDevice(port);
    } else {
      alertStore().showAlert("error", "device.no-serial-support");
    }
  }

  /**
   * Connects via serial to registered device. Updates output accordingly. Can be interrupted with disconnectDevice.
   * @param devicePort Serial port of the device
   */
  public async connectDevice(devicePort: Port | null = null): Promise<void> {
    if (!("serial" in navigator)) {
      return;
    }
    try {
      let port: Port;

      if (devicePort) {
        port = devicePort;
      } else {
        let ports = await (navigator as any).serial.getPorts();
        port = ports[0];
      }

      await port.open({ baudRate: 9600 });
      this.port = port;
      deviceStore().isConnected = true;

      const textDecoder = new TextDecoderStream();
      const readableStreamClosed = port.readable.pipeTo(textDecoder.writable);

      let outputStr = "";

      while (deviceStore().isConnected && port.readable) {
        const reader = textDecoder.readable.getReader();
        this.reader = reader;
        try {
          while (true) {
            const { value, done } = await reader.read();

            if (done) {
              reader.releaseLock();
              outputStr = "";
              break;
            }

            if (value) {
              outputStr += value;
            }
            this.parseOutput(outputStr);
          }
        } finally {
          reader.releaseLock();
        }
      }
      const textEncoder = new TextEncoderStream();
      const writableStreamClosed = textEncoder.readable.pipeTo(port.writable);
      const writer = textEncoder.writable.getWriter();
      await readableStreamClosed.catch(() => {
        /* */
      });
      writer.close();
      await writableStreamClosed.catch(() => {
        /* */
      });
      await port.close();
    } finally {
      deviceStore().isConnected = false;
    }
  }

  /**
   * Unregisters device, interrupts serial connection if active
   */
  public async disconnectDevice(): Promise<void> {
    if (this.reader) {
      try {
        this.reader.cancel();
      } finally {
      }
    }
    deviceStore().isConnected = false;
  }

  public parseOutput(output: string): void {
    let outputStr: string = output;

    let i = 0;
    while (i < outputStr.length) {
      if (outputStr.charCodeAt(i) > 256) {
        outputStr = outputStr.slice(i + 1);
      } else {
        i++;
      }
    }

    // To cut off MicroPython console initialisation output
    if (output.includes("MicroPython v")) {
      outputStr = outputStr.split("MicroPython v")[0];
    }

    // Update numbers of Error Messages
    if (outputStr.includes("Error")) {
      const match = outputStr.match(/\d+/);
      if (match) {
        const number = match[0];
        const index = match.index || 0;

        let newNumber = parseInt(number);
        let checkNumber = 0;

        for (let i = 0; i < this.injectDict.length; i++) {
          if (
            checkNumber + this.injectDict[i][0] + this.injectDict[i][1] <
            parseInt(number)
          ) {
            newNumber -= this.injectDict[i][1];
            checkNumber += this.injectDict[i][1];
          }
        }
        outputStr =
          outputStr.slice(0, index) +
          newNumber +
          outputStr.slice(index + number.length);
      }
    }

    consoleStore().clearOutput();
    consoleStore().appendOutput(outputStr);
  }

  public cleanUp(): void {
    // cleanup Serial event functions on device connect.
    this.disconnectDevice();
    if ("serial" in navigator) {
      (navigator as any).serial.removeEventListener(
        "connect",
        this.connectFunc,
      );
    }
    return;
  }
}
