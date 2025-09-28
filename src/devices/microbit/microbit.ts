import { alertStore } from "@/ui/Alerts/alertStore";
import { DeviceInterface } from "../deviceInterface";

import { userInputStore } from "@/ui/UserInput/userInputStore";
import { microbitBoardId, MicropythonFsHex } from "@microbit/microbit-fs";
import { saveAs } from "file-saver";

import libraries from "../../../lib/robotics_libraries/microbit/libraries.json?raw";

import { consoleStore } from "@/ui/Console/consoleStore";
import { codeStore } from "@/ui/Editor/codeStore";
import { storeToRefs } from "pinia";
import { deviceStore } from "../deviceStore";
import {
  clearMicroPythonOutput,
  hiddenPythonMinify,
  parseMicroPythonOutput,
} from "./mbutils";

import { parseAndFlashMicrocomputerSimulator } from "@/ui/CanvasTabs/roboticsSimulator/iframeMessages";
import {
  BoardId,
  ConnectionStatus,
  createWebUSBConnection,
  DeviceSelectionMode,
  MicrobitWebUSBConnection,
} from "@microbit/microbit-connection";

export class microbit implements DeviceInterface {
  microPythonFs: MicropythonFsHex | null = null;
  boardID: BoardId | null = null;
  private currentlyFlashing: Boolean = false;
  private commonFsSize: number = 20 * 1024;
  private connectFunc;
  private disconnectFunc;
  private usbConnection: MicrobitWebUSBConnection = createWebUSBConnection({
    deviceSelectionMode: DeviceSelectionMode.UseAnyAllowed,
  });
  public connectIcon: string = "usb";

  static libraries: { [key: string]: string } = JSON.parse(libraries);

  public constructor() {
    this.loadingHex();
    this.connectFunc = (event: Event) => this.registerDevice();
    navigator.usb?.addEventListener("connect", this.connectFunc);

    this.disconnectFunc = (event: Event) => this.disconnectDevice();
    navigator.usb?.addEventListener("disconnect", this.disconnectFunc);
    this.usbConnection.addEventListener("serialdata", (event) => {
      parseMicroPythonOutput(event.data);
    });
  }
  battery?: number | undefined;
  stopCode?: (() => void) | undefined;
  handleCallback?: ((data: any) => Promise<any>) | undefined;

  /**
   * runs code in the micro:bit simulator.
   * @param code code from user
   */
  public async runCode(code: string): Promise<void> {
    clearMicroPythonOutput();
    parseAndFlashMicrocomputerSimulator(
      hiddenPythonMinify(code),
      await this.getLibariesForSimulator(code),
    );
  }

  /**
   * get libaries used in code for simulator
   * @param code code from user
   * @returns libaries imported in the code
   */
  public async getLibariesForSimulator(code: string) {
    var res: { fileName: string; fileCode: string }[] = [];
    const { multiFiles } = storeToRefs(codeStore());
    //@ts-ignore
    const libraries = { ...this.constructor.libraries };
    if (multiFiles.value) {
      let files = await codeStore().getFiles();
      for (let file in files) {
        libraries[file.replace(/\.py$/, "")] = files[file].data;
      }
    }
    for (let key in libraries) {
      if (code.includes(key)) {
        res.push({ fileName: key + ".py", fileCode: libraries[key] });
      }
    }

    return res;
  }

  public async loadingHex() {
    const [microPythonV1Hex, microPythonV2Hex] = await Promise.all([
      import("./hex/microbit-micropython-v1.hex?raw"),
      import("./hex/microbit-micropython-v2.hex?raw"),
    ]);

    // initialize filesystem
    this.microPythonFs = new MicropythonFsHex(
      [
        { hex: microPythonV1Hex.default, boardId: microbitBoardId.V1 },
        { hex: microPythonV2Hex.default, boardId: microbitBoardId.V2 },
      ],
      { maxFsSize: this.commonFsSize },
    );
  }

  public getHex(): string {
    return this.microPythonFs!.getUniversalHex();
  }

  /**
   * Downloads code as hex file
   * @param code
   * @returns
   */
  public async exportCode(code: string): Promise<void> {
    if (!this.microPythonFs) {
      alertStore().showAlert("error", "microbit.not-loaded");
      return;
    } else if (!(await this.updateFS(code))) {
      return;
    }
    try {
      const response: string = await userInputStore().textInput(
        "UI-dialog.enter-file-name",
        "micro_bit.hex",
      );
      this.microPythonFs.write(
        "main.py",
        new TextEncoder().encode(hiddenPythonMinify(code)),
      );
      const blob = new Blob([this.getHex()], {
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
   * Register micro:bit. A device has to be registered once and auto connects when it is plugged in again
   * @returns
   */
  public async registerDevice() {
    if (!navigator.usb) {
      alertStore().showAlert("error", "device.no-webusb-support");
      this.disconnectDevice();
    } else {
      this.connectDevice();
    }
  }

  public async connectDevice(): Promise<void> {
    if (
      (await navigator.usb?.getDevices()).filter(
        (device: USBDevice) => device.vendorId == 3368,
      ).length > 1
    ) {
      alertStore().showAlert("error", "device.multiple-devices");
      this.disconnectDevice();
      return;
    }
    await this.usbConnection.connect();
    if (this.usbConnection.status === ConnectionStatus.CONNECTED) {
      deviceStore().isConnected = true;
    }
  }

  public async disconnectDevice() {
    this.usbConnection.clearDevice();
    deviceStore().isConnected = false;
  }

  public flash(code: string): void {
    if (this.currentlyFlashing) {
      alertStore().showAlert("error", "device.already-flashing-error");
      return;
    } else {
      this.currentlyFlashing = true;
      this.flashHelper(code).finally(() => (this.currentlyFlashing = false));
    }
  }

  private async flashHelper(code: string): Promise<void> {
    clearMicroPythonOutput();
    let flashSuccess = false;
    if (
      (await navigator.usb?.getDevices()).filter(
        (device: USBDevice) => device.vendorId == 3368,
      ).length > 1
    ) {
      alertStore().showAlert("error", "device.multiple-devices");
      return;
    }
    if (!this.microPythonFs) {
      alertStore().showAlert("error", "microbit.not-loaded");
      return;
    }
    if (!(await this.updateFS(code))) {
      return;
    }
    consoleStore().clearOutput();
    const [removeloadAlert, progress] = alertStore().showLoadAlert(
      "info",
      "device.flashing",
    );
    try {
      await this.usbConnection!.flash(
        async (boardVersion) => {
          const boardId = BoardId.forVersion(boardVersion).id;
          try {
            return this.microPythonFs!.getIntelHex(boardId);
          } catch (e) {
            return this.microPythonFs!.getIntelHex();
          }
        },
        {
          partial: true,
          progress: (percentage: number | undefined) => {
            (progress.value = (percentage || 0) * 100), console.log(percentage);
          },
        },
      );
      flashSuccess = true;
    } finally {
      removeloadAlert();
      if (flashSuccess) {
        alertStore().showAlert("success", "device.flash-success");
      } else {
        alertStore().showAlert("error", "device.flash-failure");
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
      this.currentlyFlashing = false;
    }
  }

  /**
   * updates microbit filesystem according to code
   * @param code python code
   * @returns if there is enough space on the microbit to flash the current project
   */
  public async updateFS(code: string) {
    if (!this.microPythonFs) {
      alertStore().showAlert("error", "microbit.not-loaded");
      return;
    }
    const { multiFiles } = storeToRefs(codeStore());
    //@ts-ignore
    const libraries = { ...this.constructor.libraries };
    if (multiFiles.value) {
      let files = await codeStore().getFiles();
      for (let file in files) {
        libraries[file.replace(/\.py$/, "")] = files[file].data;
      }
    }
    for (let key in libraries) {
      if (code.includes(key)) {
        this.microPythonFs.write(
          key + ".py",
          new TextEncoder().encode(libraries[key]),
        );
      } else if (
        !code.includes(key) &&
        this.microPythonFs.exists(key + ".py")
      ) {
        this.microPythonFs.remove(key + ".py");
      }
    }
    this.microPythonFs.write(
      "main.py",
      new TextEncoder().encode(hiddenPythonMinify(code)),
    );
    console.log(
      this.commonFsSize -
        this.microPythonFs.getStorageRemaining() +
        "/" +
        this.commonFsSize +
        " bytes used",
    );
    if (this.microPythonFs.getStorageRemaining() < 0) {
      alertStore().showAlert("error", "device.no-space");
      return false;
    } else {
      return true;
    }
  }

  cleanUp(): void {
    this.disconnectDevice();
    navigator.usb?.removeEventListener("connect", this.connectFunc);
    navigator.usb?.removeEventListener("disconnect", this.disconnectFunc);
  }
}
