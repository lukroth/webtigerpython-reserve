import { appStateStore } from "@/appStateStore";
import { i18n } from "@/localisation";
import { pyodideStore } from "@/pyodide/pyodideStore";
import { alertStore } from "@/ui/Alerts/alertStore";
import { handleTurtle } from "@/ui/CanvasTabs/gturtle/handleTurtle";
import { DeviceInterface } from "../deviceInterface";
import { deviceStore } from "../deviceStore";

const UUID_ROOT_IDENTIFIER_SERVICE = "48c5d828-ac2a-442d-97a3-0c9822b04979";
const ROOT_UART_SERVICE = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
const ROOT_TX_CHARACTERISTIC = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";
const ROOT_RX_CHARACTERISTIC = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";

export class rootRobot implements DeviceInterface {
  private device: any = null;
  private server: any = null;
  private service: any = null;
  private TXChar: any = null;
  private RXChar: any = null;
  private messagePromiseResolver: ((value: Uint8Array) => void) | null = null;
  private currentExpectedResponse: Uint8Array | null = null;
  public connectIcon = "bluetooth";
  public reportsReadiness = true;
  public battery: any = null;
  // @ts-ignore
  public constructor() {}

  public registerDevice(): void {
    const mobileNavigatorObject: any = window.navigator;
    const options = {
      filters: [{ services: [UUID_ROOT_IDENTIFIER_SERVICE] }],
      optionalServices: [ROOT_UART_SERVICE],
    };

    if (mobileNavigatorObject && mobileNavigatorObject.bluetooth) {
      mobileNavigatorObject.bluetooth
        .requestDevice(options)
        .then((device: any) => {
          this.device = device;
          return device.gatt?.connect().then((server: any) => {
            deviceStore().isConnected = server.connected;
            this.server = server;
          });
        })
        .then(() => {
          return this.server.getPrimaryService(ROOT_UART_SERVICE);
        })
        .then((service: any) => {
          this.service = service;
          return service.getCharacteristic(ROOT_TX_CHARACTERISTIC);
        })
        .then((characteristic: any) => {
          this.TXChar = characteristic;
        })
        .then(() => {
          return this.service.getCharacteristic(ROOT_RX_CHARACTERISTIC);
        })
        .then((characteristic: any) => {
          this.RXChar = characteristic;
          this.RXChar.startNotifications().then(async () => {
            deviceStore().isReady = true;
            this.RXChar.addEventListener(
              "characteristicvaluechanged",
              this.handleResponse.bind(this),
            );
            const versionPacket = new Uint8Array(20);
            versionPacket.set([0, 0, 255, 0xa5], 0);
            versionPacket[19] = this.checksum(versionPacket);
            const versionResult = await this.sendPacket(
              versionPacket,
              versionPacket,
            );
            if (versionResult[4] < 2 || versionResult[5] < 7) {
              //@ts-ignore
              alertStore().showAlert(
                "warning",
                i18n.global.t("root-roboter.outdated"),
              );
            }
            this.startBatteryPolling();
          });
        });
    } else {
      alertStore().showAlert(
        "warning",
        //@ts-ignore
        i18n.global.t("root-roboter.bluetooth-required"),
      );
    }
  }

  public disconnectDevice(): void {
    if (this.device && this.device.gatt && this.device.gatt.connected) {
      this.device.gatt.disconnect();
    }
    deviceStore().isConnected = false;
  }

  public cleanUp(): void {
    this.disconnectDevice();
  }

  public runCode(code: string) {
    pyodideStore().runPyodide(code);
  }

  public stopCode() {
    pyodideStore().abortPyodide();
  }

  public async handleCallback(data: any) {
    this.currentExpectedResponse = data.expectedResponse;
    const receivedPromise = new Promise<Uint8Array>((resolve) => {
      this.messagePromiseResolver = resolve;
    });
    await this.sendMessage(data.message);
    if (data.turtle) {
      const turtleData = {
        data: data.turtle,
      };
      await handleTurtle(turtleData);
    }
    const response = await receivedPromise;

    const responseArray = Array.from(response);

    return responseArray;
  }

  private async sendMessage(message: Uint8Array): Promise<void> {
    if (!this.service) {
      console.warn("Service not available");
      return;
    }

    try {
      await this.TXChar.writeValue(message);
    } catch (error) {
      console.error("Error sending message:", error);
    }
  }

  private async sendPacket(
    packet: Uint8Array,
    expectedResponse: Uint8Array,
  ): Promise<Uint8Array> {
    this.currentExpectedResponse = expectedResponse;
    const receivedPromise = new Promise<Uint8Array>((resolve) => {
      this.messagePromiseResolver = resolve;
    });
    await this.sendMessage(packet);
    const response = await receivedPromise;
    return response;
  }

  private checksum(msg: Uint8Array) {
    const crc8poly = 0x07;
    let crc = 0x00;

    for (let d = 0; d < 19; d++) {
      let c = msg[d];
      for (let i = 0x80; i > 0; i >>= 1) {
        let bit = crc & 0x80;
        if (c & i) {
          bit = bit === 0 ? 0x80 : 0x00;
        }
        crc <<= 1;
        if (bit) {
          crc ^= crc8poly;
        }
      }
      crc &= 0xff;
    }

    return crc;
  }

  private handleResponse(event: Event): void {
    const value = (event.target as any).value;
    if (!value) return;

    const bytes = new Uint8Array(value.buffer);
    if (
      this.messagePromiseResolver &&
      this.currentExpectedResponse &&
      this.arrayEquals(
        bytes.slice(0, 2),
        this.currentExpectedResponse.slice(0, 2),
      )
    ) {
      this.messagePromiseResolver(bytes);
      this.messagePromiseResolver = null;
    }
  }

  private arrayEquals(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  private startBatteryPolling(): void {
    const sendBatteryPacket = async () => {
      const batteryPacket = new Uint8Array(20);
      batteryPacket.set([14, 1, 254], 0);
      batteryPacket[19] = this.checksum(batteryPacket);
      try {
        const batteryResult = await this.sendPacket(
          batteryPacket,
          batteryPacket,
        );
        this.battery = batteryResult[9];
      } catch (e) {
        console.warn("Battery polling failed:", e);
      }
    };

    sendBatteryPacket();

    const intervalId = setInterval(() => {
      if (!deviceStore().isConnected) {
        this.battery = null;
        clearInterval(intervalId);
        return;
      }
      if (appStateStore().execState != "idle") {
        return;
      }
      sendBatteryPacket();
    }, 60000);
  }
}
