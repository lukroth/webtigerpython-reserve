import { appStateStore } from "@/appStateStore";
import { pyodideStore } from "@/pyodide/pyodideStore";
import mqtt, { MqttClient } from "mqtt";
import { DeviceInterface } from "../deviceInterface";

import { i18n } from "@/localisation";
import { alertStore } from "@/ui/Alerts/alertStore";
import { userInputStore } from "@/ui/UserInput/userInputStore";
import axios from "axios";
import { deviceStore } from "../deviceStore";
import requestHandlerCode from "./RequestHandler.npy?raw";

const pairURL = `https://${import.meta.env.VITE_OXOCARD_API_URL}/v1/pairing`;
const cableURL = `wss://${import.meta.env.VITE_OXOCARD_API_URL}/cable`;
const MQTTBroker = `wss://${import.meta.env.VITE_MQTT_BROKER_URL}`;

export class oxocard implements DeviceInterface {
  private editorID: string | null = null;
  private oxocard_id: string | null = null;
  private client: MqttClient;
  private receiveClient: MqttClient;
  private topic: string;
  private tryConnection: boolean = false;
  public ready?: boolean | undefined = false;
  public abortConnect?: (x: unknown) => void;
  public connectIcon = "wifi";
  public reportsReadiness = true;
  public async sendRequestHandler() {
    let nanoPyCode =
      'deviceID = "' +
      this.editorID +
      '"\n' +
      'uri = "' +
      MQTTBroker +
      '"\n' +
      requestHandlerCode;
    const nanoPyPayload = {
      command: "message",
      identifier: JSON.stringify({
        channel: "UserChannel",
        id: Number(this.oxocard_id),
      }),
      data: JSON.stringify({
        action: "send_data",
        payload: {
          type: "script",
          mode: "run",
          content: nanoPyCode,
        },
      }),
    };
    let ws = new WebSocket(cableURL);
    let [clearAlert, percentage] = alertStore().showLoadAlert(
      "info",
      i18n.global.t("device.connecting"),
    );
    try {
      let wsReady: (x: unknown) => void;
      let wsReadyPromise = new Promise((resolve, reject) => {
        wsReady = resolve; // Store the resolve function
      });
      ws.addEventListener("open", () => {
        9;
        const payload = {
          command: "subscribe",
          identifier: JSON.stringify({
            channel: "UserChannel",
            id: Number(this.oxocard_id),
          }),
        };
        ws.send(JSON.stringify(payload));
      });
      ws.addEventListener("message", (message) => {
        let { data } = message;
        if (JSON.parse(data).type == "welcome") {
          wsReady("ready");
        }
      });
      await wsReadyPromise;
      let continueExec: (x: unknown) => void;
      let continuePromise = new Promise((resolve, reject) => {
        continueExec = resolve; // Store the resolve function
        this.abortConnect = reject;
      });
      ws.send(JSON.stringify(nanoPyPayload));
      this.client.subscribe(this.topic);

      const onMessage = (message: Buffer) => {
        let msg = message.toString().replace(/\x00/g, "").trim();
        if (msg === "connected") {
          deviceStore().isReady = true;
          continueExec("connection established");
          alertStore().showAlert("success", i18n.global.t("device.success"));
          this.client.unsubscribe(this.topic);
          return true;
        } else {
          this.client.once("message", (_, message) => {
            onMessage(message);
          });
        }
      };
      this.client.once("message", (_, message) => {
        onMessage(message);
      });
      this.client.subscribe(this.topic + "/device");
      await Promise.race([
        continuePromise,
        new Promise((resolve) =>
          setTimeout(() => {
            resolve("");
          }, 20000),
        ),
      ]);
      continuePromise;
    } catch {
      alertStore().showAlert("success", i18n.global.t("device.failed"));
    } finally {
      clearAlert();
      ws.close();
    }
  }

  async checkConnection() {
    // Wait until the script was received
    let greetOxo = await Promise.race([
      this.handleCallback({
        type: "exchange",
        message: "0[Exec]3~000~",
        batchExec: false,
      }),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
    return greetOxo == "Hello from the Oxocard!";
  }

  public async runCode(code: string) {
    if (!(await this.checkConnection())) {
      deviceStore().isReady = false;
      await this.sendRequestHandler();
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    if (deviceStore().isConnected) {
      pyodideStore().runPyodide(code);
    } else {
      alertStore().showAlert("warning", i18n.global.t("device.not-connected"));
    }
  }
  public async stopCode() {
    pyodideStore().abortPyodide();
  }

  public constructor() {
    if (localStorage.getItem("oxocard")) {
      this.oxocard_id = localStorage.getItem("oxocard");
      deviceStore().isConnected = true;
    }
    const appStore = appStateStore();
    this.editorID = appStore.editorID;
    this.client = mqtt.connect(MQTTBroker);
    this.topic = "oxocard/" + this.editorID;
    this.receiveClient = mqtt.connect(MQTTBroker);
    this.receiveClient.subscribe(this.topic + "/device");
    if (deviceStore().isConnected) {
      this.sendRequestHandler();
    }
  }

  public async registerDevice() {
    let dialog = userInputStore();
    let pairingCode: string;
    try {
      pairingCode = await dialog.textInput(
        //@ts-ignore
        i18n.global.t("device.enter-number"),
      );
    } catch {
      return;
    }
    pairingCode = pairingCode.toUpperCase();
    let session = await axios.post(pairURL, {
      pairing_code: pairingCode,
    });
    let oxocard_id = session.data.user_id;
    localStorage.setItem("oxocard", oxocard_id);
    this.oxocard_id = oxocard_id;
    deviceStore().isConnected = true;
    // Time to show connection animation
    await new Promise((resolve) => setTimeout(resolve, 2500));
    this.sendRequestHandler();
  }

  public async disconnectDevice() {
    localStorage.removeItem("oxocard");
    this.tryConnection = false;
    deviceStore().isConnected = false;
    deviceStore().isReady = false;
    if (this.abortConnect) {
      this.abortConnect("abort");
    }
    this.handleCallback({
      type: "exchange",
      message: "0[Exec]3~650~",
      batchExec: false,
    });
  }
  private i = 0;
  public async handleCallback(data: any): Promise<any> {
    let msg_id = data.message.substring(0, 1);
    if (data.type == "exchange" && data.message) {
      this.client.publish(this.topic + "/editor", data.message);
      return new Promise((resolve) => {
        const waitForValidMessage = () => {
          this.receiveClient.once(
            "message",
            async (_: any, message: Buffer) => {
              let response_id = message
                .toString()
                .replace(/\x00/g, "")
                .trim()
                .substring(0, 1);
              const msg = message
                .toString()
                .replace(/\x00/g, "")
                .trim()
                .substring(1);
              if (response_id != msg_id) {
                waitForValidMessage();
              } else if (msg == "[Send_Next]") {
                if (data.batchExec) {
                  resolve(msg);
                } else {
                  waitForValidMessage();
                }
              } else if (msg == "[Send_Prev]") {
                this.client.publish(this.topic + "/editor", data.message);
                waitForValidMessage();
              } else if (msg.startsWith("[Success]")) {
                resolve(msg.substring(9));
              } else {
                resolve(msg);
              }
            },
          );
        };

        waitForValidMessage();
      });
    }
  }

  public async cleanUp(): Promise<void> {
    this.tryConnection = false;
    deviceStore().isReady = false;
    return;
  }
}
