import { addIntelHexAppendedScript } from "@microbit/microbit-fs";
import { DeviceInterface } from "../deviceInterface";

import { userInputStore } from "@/ui/UserInput/userInputStore";
import { saveAs } from "file-saver";

import { alertStore } from "@/ui/Alerts/alertStore";
import { deviceStore } from "../deviceStore";

// Calliope custom Libraries
import { consoleStore } from "@/ui/Console/consoleStore";
import { codeStore } from "@/ui/Editor/codeStore";
import { storeToRefs } from "pinia";

import libraries from "../../../lib/robotics_libraries/calliope/libraries.json?raw";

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

  static libraries: { [key: string]: string } = JSON.parse(libraries);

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

    let codeWithLibs = this.addLibraries(code);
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
   * getLibaries used in code for simulator
   * adds special libarary "calliope_mini.py" that only has one line "from calliopemini import *",
   * to import the correct library for calliope mini 3 simulator
   * @param code code from user
   * @returns libaries imported in the code and special "calliope_mini.py" library
   */
  public async getLibariesForSimulator(code: string) {
    var res: { fileName: string; fileCode: string }[] = [];
    const { multiFiles } = storeToRefs(codeStore());
    if (multiFiles.value) {
      let files = await codeStore().getFiles();
      for (let file in files) {
        let fileData = files[file].data;
        if (typeof fileData == "string") {
          calliope.libraries[file.replace(/\.py$/, "")] = fileData;
        }
      }
    }

    // Too make the code compatable with simulator
    // only added to simulator, does not affect other libaries
    res.push({
      fileName: "calliope_mini.py",
      fileCode: "from calliopemini import *",
    });
    for (let key in calliope.libraries) {
      if (code.includes(key)) {
        res.push({ fileName: key + ".py", fileCode: calliope.libraries[key] });
      }
    }
    return res;
  }
  /**
   * Checks code for calliope_mini libraries and inlines them if needed. Additionally it creates a dictionary where it is specified in which line, how many lines are inserted
   * @param code code to be exported for calliope
   * @returns
   */
  public addLibraries(code: string): string {
    code = code.replace("calliopemini", "calliope_mini");
    let codeLines = ["from calliope_mini import uart\nuart.init()"].concat(
      code.split("\n"),
    );
    this.injectDict.push([0, 2]);
    for (let i = 1; i < codeLines.length; i++) {
      for (let key in calliope.libraries) {
        if (codeLines[i].includes(" " + key + " ")) {
          codeLines[i] = calliope.libraries[key];
          this.injectDict.push([
            i,
            (calliope.libraries[key].match(/\n/g) || "").length,
          ]);
          break;
        }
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
