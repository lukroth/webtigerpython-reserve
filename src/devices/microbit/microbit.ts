import { alertStore } from "@/ui/Alerts/alertStore";
import { DeviceInterface } from "../deviceInterface";

import { userInputStore } from "@/ui/UserInput/userInputStore";
import { microbitBoardId, MicropythonFsHex } from "@microbit/microbit-fs";
import { saveAs } from "file-saver";

import { libraryMap } from "../roboticsLibraries";
import robotContextLib from "./robotContext.py?raw";

import { consoleStore } from "@/ui/Console/consoleStore";
import { codeStore } from "@/ui/Editor/codeStore";
import { storeToRefs } from "pinia";
import { deviceStore } from "../deviceStore";
import {
  clearMicroPythonOutput,
  hiddenPythonMinify,
  parseMicroPythonOutput,
} from "./mbutils";

import {
  ENTRY_POINT,
  flashFilesystemToSimulator,
  getWorkspaceFiles,
} from "../simulatorFilesystem";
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

  static libraries: { [key: string]: string } = libraryMap("microbit");
  static ROBOT_CONTEXT_LIBS = new Set([
    "mbrobot",
    "mbrobot_plus",
    "mbrobot_plusV2",
    "mbrobot_plusV3",
  ]);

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
    flashFilesystemToSimulator(await this.buildFilesystem(code));
  }

  /**
   * Everything that belongs on the board, as file name -> contents: the user's
   * workspace plus whichever bundled robot libraries any of it imports.
   *
   * The entry point is just another entry in here rather than a value carried
   * alongside - it is part of the workspace, and keeping it separate meant the
   * library scan had to be handed both and could still miss an import that
   * lived only in a helper file.
   *
   * @param entryCode the editor's current content for the run file, which may
   *   not be saved to the workspace yet and so takes precedence over it
   */
  protected async buildFilesystem(
    entryCode: string,
  ): Promise<Record<string, string>> {
    const files = await getWorkspaceFiles();
    files[ENTRY_POINT] = entryCode;

    // Bundled robot libraries are not part of the workspace and would not all
    // fit alongside it, so only the referenced ones are included - searched
    // across every file, since a helper is often the only place importing one.
    // Read through this.constructor so subclasses (calliope3) contribute their
    // own static libraries rather than the micro:bit's.
    const libraries: { [key: string]: string } = {
      ...(this.constructor as typeof microbit).libraries,
    };
    const sources = Object.values(files).join("\n");
    for (let key in libraries) {
      if (sources.includes(key)) {
        let fileCode = libraries[key];
        if (microbit.ROBOT_CONTEXT_LIBS.has(key)) {
          fileCode = fileCode + "\n\n" + robotContextLib;
        }
        files[key + ".py"] = fileCode;
      }
    }

    return files;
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
      // updateFS above already wrote the minified entry point.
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
    // Everything in the workspace is flashed, not just what the entry point
    // mentions by name - an indirectly imported module is needed just as much,
    // and inferring that from the source text silently left it off the board.
    const filesystem = await this.buildFilesystem(code);
    for (const [fileName, fileCode] of Object.entries(filesystem)) {
      this.microPythonFs.write(
        fileName,
        new TextEncoder().encode(
          fileName === ENTRY_POINT ? hiddenPythonMinify(fileCode) : fileCode,
        ),
      );
    }

    // The filesystem persists between flashes, so anything left over from a
    // previous run (a renamed or deleted file, a library no longer imported)
    // has to go, or it would keep shadowing the current workspace.
    for (const existing of this.microPythonFs.ls()) {
      if (!(existing in filesystem)) {
        this.microPythonFs.remove(existing);
      }
    }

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
