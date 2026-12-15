<template>
  <Splitpanes @resize="onResize">
    <Pane>
      <v-card class="h-100">
        <v-container>
          <v-row class="justify-center">
            <v-btn-group>
              <v-btn
                v-show="iframeTouched"
                id="flash"
                v-on:click="reload()"
                icon
                color="primary"
                data-testid="startSimulatorBtn"
                ><v-icon color="success"> mdi-play</v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("microcomputer-simulator.start") }}</v-tooltip
                >
              </v-btn>
              <v-btn
                v-show="iframeTouched"
                v-on:click="stopMicrocomputerandPhaser()"
                icon
                color="primary"
                ><v-icon color="error"> mdi-stop </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("microcomputer-simulator.stop") }}</v-tooltip
                ></v-btn
              >
              <v-btn
                v-show="iframeTouched"
                v-on:click="muteUnmute()"
                icon
                color="primary"
                v-if="isMuted"
              >
                <v-icon> mdi-volume-variant-off </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("microcomputer-simulator.unmute") }}</v-tooltip
                >
              </v-btn>
              <v-btn
                v-show="iframeTouched"
                v-on:click="muteUnmute()"
                icon
                color="primary"
                v-if="!isMuted"
              >
                <v-icon> mdi-volume-high </v-icon
                ><v-tooltip activator="parent" location="top">
                  {{ $t("microcomputer-simulator.mute") }}</v-tooltip
                >
              </v-btn>

              <v-btn v-on:click="toggleSimulator()" icon color="primary"
                ><v-icon>
                  {{ showSimulator ? "mdi-car" : "mdi-car-off" }}
                </v-icon>
                <v-tooltip
                  v-if="showSimulator"
                  activator="parent"
                  location="top"
                >
                  {{ $t("microcomputer-simulator.hide-robotic") }}</v-tooltip
                >
                <v-tooltip v-else activator="parent" location="top">
                  {{ $t("microcomputer-simulator.show-robotic") }}</v-tooltip
                >
              </v-btn>
            </v-btn-group>
          </v-row>
        </v-container>

        <iframe
          id="iframe"
          :src="iframeSrc"
          title="WTP"
          frameborder="no"
          scrolling="no"
          class="flex-shrink-1"
        ></iframe>
      </v-card>
    </Pane>
    <Pane v-if="showSimulator">
      <v-hover v-slot="{ isHovering, props }">
        <v-card v-bind="props" class="h-100">
          <v-overlay
            class="align-start justify-end d-flex ma-1 text-right simulator-tools"
            :model-value="isHovering || undefined"
            :scrim="false"
            contained
            persistent
            no-click-animation
          >
            <v-btn-toggle
              base-color="on-primary"
              :divided="true"
              elevation="1"
              v-model="toggle"
              class="ma-1"
              density="comfortable"
            >
              <v-btn v-on:click="changeToolState('hand')" icon>
                <v-icon> mdi-hand-back-left </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("robotic-simulator.hand") }}
                </v-tooltip>
              </v-btn>

              <v-btn v-on:click="changeToolState('move')" icon>
                <v-icon> mdi-cursor-move </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("robotic-simulator.move") }}
                </v-tooltip>
              </v-btn>
              <v-btn v-on:click="changeToolState('rotate')" icon>
                <v-icon> mdi-rotate-right </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("robotic-simulator.rotate") }}
                </v-tooltip>
              </v-btn>

              <v-menu contained location="bottom center">
                <template v-slot:activator="{ props }">
                  <v-btn
                    v-on:click="changePenSize(1)"
                    icon
                    @mouseover="menuOpen = true"
                    v-bind="props"
                  >
                    <v-icon>mdi-draw</v-icon>
                    <v-tooltip activator="parent" location="top">
                      {{ $t("robotic-simulator.pen") }}
                    </v-tooltip>
                  </v-btn>
                </template>

                <v-list>
                  <v-list-item
                    :color="penSize === 2 ? 'secondary' : 'primary'"
                    @click="changePenSize(2)"
                    block
                  >
                    <v-icon> mdi-circle </v-icon>
                  </v-list-item>
                  <v-list-item
                    :color="penSize === 1 ? 'secondary' : 'primary'"
                    @click="changePenSize(1)"
                    block
                  >
                    <v-icon> mdi-circle-medium </v-icon>
                  </v-list-item>
                  <v-list-item
                    :color="penSize === 0.5 ? 'secondary' : 'primary'"
                    @click="changePenSize(0.5)"
                    block
                  >
                    <v-icon> mdi-circle-small </v-icon>
                  </v-list-item>
                </v-list>
              </v-menu>

              <v-btn v-on:click="changeToolState('addBlock')" icon>
                <v-icon> mdi-square-outline </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("robotic-simulator.moveblock") }}
                </v-tooltip>
              </v-btn>
              <v-btn v-on:click="changeToolState('addStaticBlock')" icon>
                <v-icon> mdi-square </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("robotic-simulator.immovableblock") }}
                </v-tooltip>
              </v-btn>
              <v-btn v-on:click="changeToolState('wall')" icon>
                <v-icon> mdi-wall </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("robotic-simulator.wall") }}
                </v-tooltip>
              </v-btn>
              <v-btn v-on:click="changeToolState('eraser')" icon>
                <v-icon> mdi-eraser </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("robotic-simulator.eraser") }}
                </v-tooltip>
              </v-btn>
            </v-btn-toggle>
            <v-btn-group
              base-color="on-primary"
              :divided="true"
              elevation="1"
              class="ma-1"
              density="comfortable"
            >
              <v-btn v-on:click="zoomLevel(true)" data-testid="zoomInBtn" icon>
                <v-icon> mdi-magnify-plus</v-icon>
              </v-btn>
              <v-btn
                v-on:click="zoomLevel(false)"
                data-testid="zoomOutBtn"
                icon
              >
                <v-icon> mdi-magnify-minus</v-icon>
              </v-btn>
              <v-btn
                v-on:click="zoomLevelReset()"
                data-testid="recenterBtn"
                icon
              >
                <v-icon> mdi-target-variant</v-icon>
              </v-btn>
            </v-btn-group>
            <v-btn-group
              base-color="on-primary"
              :divided="true"
              elevation="1"
              class="ma-1"
              density="comfortable"
            >
              <v-btn
                v-on:click="
                  async () =>
                    (await userInputStore().textInput(
                      $t('robotic-simulator.clear-prompt'),
                      '',
                      'bool',
                    )) == 'True'
                      ? clear()
                      : null
                "
                icon
              >
                <v-icon> mdi-delete </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("robotic-simulator.clear") }}
                </v-tooltip>
              </v-btn>
              <v-btn @click.stop="saveToJsonFile()" icon
                ><v-icon> mdi-content-save </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("robotic-simulator.save") }}
                </v-tooltip>
              </v-btn>
              <v-btn @click.stop="loadFromJsonFile()" icon
                ><v-icon> mdi-upload-box </v-icon>
                <v-tooltip activator="parent" location="top">
                  {{ $t("robotic-simulator.load") }}
                </v-tooltip>
              </v-btn>
              <v-menu contained location="bottom center">
                <template v-slot:activator="{ props }">
                  <v-btn icon @mouseover="menuOpen = true" v-bind="props">
                    <v-icon>mdi-map</v-icon>
                    <v-tooltip activator="parent" location="top">
                      {{ $t("robotic-simulator.playground-size") }}
                    </v-tooltip>
                  </v-btn>
                </template>

                <v-list>
                  <v-list-item @click="changePlaygroundSize(500, 500)"
                    >S</v-list-item
                  >
                  <v-list-item @click="changePlaygroundSize(1000, 1000)"
                    >M</v-list-item
                  >
                  <v-list-item @click="changePlaygroundSize(2000, 2000)"
                    >L</v-list-item
                  >
                </v-list>
              </v-menu>
            </v-btn-group>
          </v-overlay>
          <v-card-text class="pa-0 h-100">
            <PhaserGame ref="phaserRef" />
          </v-card-text>
        </v-card>
      </v-hover>
    </Pane>
  </Splitpanes>
</template>
<script setup lang="ts">
import { Pane, Splitpanes } from "splitpanes";
import { onUnmounted, ref, watch } from "vue";
import { codeStore } from "../../Editor/codeStore";
import {
  giveInputToMicrocomputerSimulator,
  mute,
  stopMicrocomputerSimulator,
  unmute,
} from "./iframeMessages";
import { randomParseString } from "./simulatorParser";

import { deviceStore } from "@/devices/deviceStore";
import { storeToRefs } from "pinia";

import { consoleStore } from "@/ui/Console/consoleStore";
import { toRaw } from "vue";
import { EventBus } from "./game/EventBus";
import PhaserGame from "./game/PhaserGame.vue";
import { RoboticsSceneInterface } from "./game/scenes/RoboticsSceneInterface";

import { MbrobotPlusV2 } from "./game/robots/mbrobotPlusV2";
import { changeRobot, resetZoom, zoom } from "./game/scenes/SceneFunctions";

import { parseMicroPythonOutput } from "@/devices/microbit/mbutils";
import { flushWorkspace } from "@/file_system/fileWorkerClient";
import { beforeExec } from "@/ui/Editor/editorUtils";
import { getExecFlags } from "@/utils";
import { userInputStore } from "../../UserInput/userInputStore";
import { CalliopeBot } from "./game/robots/calliopeBot";
import { Mbrobot } from "./game/robots/mbrobot";
import { MbrobotPlus } from "./game/robots/mbrobotPlus";
import { MbrobotPlusV3 } from "./game/robots/mbrobotPlusV3";
import { simulatorLevelStore } from "./game/scenes/simulatorLevelStore";

//Microcomputer Iframe
let _colorCtx: CanvasRenderingContext2D | null = null;
/**
 * converts a color name or hex string to a numeric color.
 * invalid names fall back to black.
 */
function parseCssColor(name: string): number {
  if (!_colorCtx) {
    _colorCtx = document.createElement("canvas").getContext("2d");
  }
  if (!_colorCtx) return 0xffffff;
  _colorCtx.fillStyle = "#000000";
  _colorCtx.fillStyle = name.trim();
  return parseInt(_colorCtx.fillStyle.slice(1), 16);
}

/**
 * ref to check if iFrame was touched once to flash
 *
 * if the iframe was not touched and gets flashed the simulator throws an Error
 */
const iframeTouched = ref(false);

/**
 * iframe source defaulte is micro:bit simulator
 */
var iframeSrc = ref("");

/**
 * Same-origin paths for the micro:bit/Calliope simulators, reverse-proxied
 * in nginx.conf/vite.config.ts under these exact locations so the iframes
 * never cross origins under COEP. Fixed here rather than via an env var:
 * they're an internal detail of our own proxy routes, not something that's
 * ever reconfigured externally.
 */
const MICROBIT_SIMULATOR_URL = "/microbit-sim/v/0.1/simulator.html?color=green";
const CALLIOPE_SIMULATOR_URL = "/calliope-sim/simulator.html?color=%2342C8C8";

//get Devce
const { currentDevice, currentDeviceName } = storeToRefs(deviceStore());

/**
 * Changes simulator device
 * @param deviceName
 */
function updateSimulatorDevice(deviceName: string) {
  if (deviceName === "micro:bit") {
    iframeSrc.value = MICROBIT_SIMULATOR_URL;
    updateRobot("mb");
    iframeTouched.value = false;
  } else if (
    currentDeviceName.value === "Calliope mini 1/2" ||
    currentDeviceName.value === "Calliope mini 3"
  ) {
    iframeSrc.value = CALLIOPE_SIMULATOR_URL;
    updateRobot("calli");
    iframeTouched.value = false;
  }
  reloadScene();
  forceReload();
}

/**
 * changes iframe src and robot if the device changes
 */
watch(currentDeviceName, () => {
  updateSimulatorDevice(currentDeviceName.value);
});
/**
 * function to reaload microcomputer simulator
 */
function forceReload() {
  const iframe = document.getElementById("iframe") as HTMLIFrameElement | null;
  if (iframe) {
    iframe.src = iframe.src;
    iframeTouched.value = false;
    isMuted.value = false;
    iframeRunning = false;
  }
}

let resizeTimer: number | undefined;

function onResize() {
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    const scene = toRaw(phaserRef.value?.scene);
    scene && resetZoom(scene);
  }, 120);
}

/**
 * ref to muted state of iframe
 */
var isMuted = ref(false);
function muteUnmute() {
  if (isMuted.value) {
    unmute();
  } else {
    mute();
  }
  isMuted.value = !isMuted.value;
}
/**
 * keeps track of last out put to avoid empty outputs
 */
var lastOutput = "\r\n";
/**
 * var to avoid printing input from pin simulation workaround
 */
var isInput = false;
/**
 * checks if the iframe is running
 */
var iframeRunning = false;

/**
 * communication with microcomputer simulator via postMessage
 */
function messageListener(event: MessageEvent) {
  //request flash gets send after pressing start button
  //flashes code to simulator
  if (event.data?.kind?.includes("request_flash")) {
    iframeTouched.value = true;
    startMicrocomputerSimulator();
    //if it is a output event
  } else if (event.data?.kind?.includes("serial_output")) {
    //if it includes random parse string it is a pin simulation read/write not an output
    if (event.data?.data?.startsWith(randomParseString)) {
      //Movement
      //setMotor for all robots
      if (event.data?.data?.includes("setMotor")) {
        var res = event.data.data;
        res = res.split(" ");
        if (res.length == 5) {
          const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
          if (scene) {
            scene.robot.setMotor({
              dirL: res[1],
              dirR: res[3],
              powerL: res[2],
              powerR: res[4],
            });
          }
        }
      }
      //Sensors
      //getDistance() for Maqueen robots
      else if (event.data?.data?.includes("getDistance")) {
        var dist = -1;
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene) {
          dist = scene.robot.getDistance();
          isInput = true;
          giveInputToMicrocomputerSimulator("" + Math.round(dist));
        }
      }
      //getDistance() for callibot (value adjusted to better match calli:bot)
      else if (event.data?.data?.includes("getCalliDistance")) {
        var dist = -1;
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene) {
          dist = scene.robot.getDistance();
          isInput = true;
          giveInputToMicrocomputerSimulator("" + Math.round(dist));
        }
      }
      //IR sensor reads for Maqueen Lite and Calli:bot
      else if (event.data?.data?.includes("IRread_digital()")) {
        var res: any = -1;
        if (event.data?.data?.includes("irLeft")) {
          const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
          if (scene) {
            res = scene.robot.infraredSensorLeft.output;
          }
        } else if (event.data?.data?.includes("irRight")) {
          const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
          if (scene) {
            res = scene.robot.infraredSensorRight.output;
          }
        }

        if (res != -1) {
          isInput = true;
          giveInputToMicrocomputerSimulator("" + res);
        }
      }
      //IR sensor digital reads for Maqueen Plus
      else if (event.data?.data?.includes("IRSensorDigital")) {
        const res = event.data.data.split(" ");
        var result = -1;
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene && scene.robot instanceof MbrobotPlusV2) {
          switch (res[1]) {
            case "0": {
              result = scene.robot.infraredSensorRight2.output;
              break;
            }
            case "1": {
              result = scene.robot.infraredSensorRight.output;
              break;
            }
            case "2": {
              result = scene.robot.infraredSensorMidlle.output;
              break;
            }
            case "3": {
              result = scene.robot.infraredSensorLeft.output;
              break;
            }
            case "4": {
              result = scene.robot.infraredSensorLeft2.output;
              break;
            }
          }
        }
        if (result != -1) {
          isInput = true;
          giveInputToMicrocomputerSimulator("" + result);
        }
      }
      //IR sensor analog reads for Maqueen Plus V2/V3
      else if (event.data?.data?.includes("IRSensorAnalog")) {
        const res = event.data.data.split(" ");
        var result = -1;
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene && scene.robot instanceof MbrobotPlusV2) {
          if (event.data.data.includes("IRSensorAnalog_high")) {
            isInput = true;
            giveInputToMicrocomputerSimulator("0");
            return;
          }
          switch (res[1]) {
            case "0": {
              result = scene.robot.infraredSensorRight2.analogOutput;
              break;
            }
            case "1": {
              result = scene.robot.infraredSensorRight.analogOutput;
              break;
            }
            case "2": {
              result = scene.robot.infraredSensorMidlle.analogOutput;
              break;
            }
            case "3": {
              result = scene.robot.infraredSensorLeft.analogOutput;
              break;
            }
            case "4": {
              result = scene.robot.infraredSensorLeft2.analogOutput;
              break;
            }
          }
        }
        if (result != -1) {
          isInput = true;
          giveInputToMicrocomputerSimulator("" + result);
        }
      }
      //Touch sensor calli:bot only
      else if (event.data?.data?.includes("tsValue()")) {
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene && scene.robot instanceof CalliopeBot) {
          const tsValueL = scene.robot.tsLeft.output;
          const tsValueR = scene.robot.tsRight.output;
          if (event.data?.data?.includes("front")) {
            isInput = true;
            giveInputToMicrocomputerSimulator(
              "" + (tsValueL && tsValueR ? 1 : 0),
            );
          } else if (event.data?.data?.includes("left")) {
            isInput = true;
            giveInputToMicrocomputerSimulator("" + (tsValueL ? 1 : 0));
          } else if (event.data?.data?.includes("right")) {
            isInput = true;
            giveInputToMicrocomputerSimulator("" + (tsValueR ? 1 : 0));
          }
        }
      }

      //Signaling
      //LED Left Maqueen Lite
      else if (event.data?.data?.includes("setLedLeft")) {
        const res = event.data.data.split(":");
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene) {
          scene.robot.setLed(0, res[1]);
        }
      }
      //LED Right Maqueen Lite
      else if (event.data?.data?.includes("setLedRight")) {
        const res = event.data.data.split(":");
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene) {
          scene.robot.setLed(1, res[1]);
        }
      }
      //LED Maqueen Plus V2
      else if (event.data?.data?.includes("setAllLED")) {
        const res = event.data.data.split(":");
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene) {
          scene.robot.setLed(0, res[2]);
          scene.robot.setLed(1, res[3]);
        }
      }
      //LED Calli:bot
      else if (event.data?.data?.includes("setLEDcalli")) {
        const res = event.data.data.split(" ");
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene) {
          switch (res[1]) {
            case "0": {
              scene.robot.setLed(0, 0);
              scene.robot.setLed(1, 0);
              break;
            }
            case "1": {
              scene.robot.setLed(0, 1);
              break;
            }
            case "2": {
              scene.robot.setLed(1, 1);
              break;
            }
            case "3": {
              scene.robot.setLed(0, 1);
              scene.robot.setLed(1, 1);
              break;
            }
          }
        }
      }

      //UnderGlow LED only Maquenn Lite/Plus V2
      else if (event.data?.data?.includes("setUnderGlowRGB")) {
        const res = event.data.data.split(":");
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (
          scene &&
          (scene.robot instanceof Mbrobot ||
            scene.robot instanceof MbrobotPlus ||
            scene.robot instanceof MbrobotPlusV2 ||
            scene.robot instanceof MbrobotPlusV3)
        ) {
          switch (res[1]) {
            case "0": {
              scene.robot.underGlowLED0.setRGB(
                res[2] as number,
                res[3] as number,
                res[4] as number,
              );
              break;
            }
            case "1": {
              scene.robot.underGlowLED1.setRGB(
                res[2] as number,
                res[3] as number,
                res[4] as number,
              );
              break;
            }
            case "2": {
              scene.robot.underGlowLED2.setRGB(
                res[2] as number,
                res[3] as number,
                res[4] as number,
              );
              break;
            }
            case "3": {
              scene.robot.underGlowLED3.setRGB(
                res[2] as number,
                res[3] as number,
                res[4] as number,
              );
              break;
            }
            case "-1": {
              scene.robot.setAllUnterGlowLED(
                res[2] as number,
                res[3] as number,
                res[4] as number,
              );
            }
          }
        }
      }
      //clear Underglow
      else if (event.data?.data?.includes("clearUnderGlowRGB")) {
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (
          scene &&
          (scene.robot instanceof Mbrobot ||
            scene.robot instanceof MbrobotPlus ||
            scene.robot instanceof MbrobotPlusV2 ||
            scene.robot instanceof MbrobotPlusV3)
        ) {
          scene.robot.underGlowLED0.clear();
          scene.robot.underGlowLED1.clear();
          scene.robot.underGlowLED2.clear();
          scene.robot.underGlowLED3.clear();
        }
      } else if (event.data?.data?.includes("getLidarData")) {
        const res = event.data.data.split(":");
        const vals = res[1].split(",");
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        let result: number[] | number[][] = [];
        if (scene && scene.robot instanceof MbrobotPlusV3) {
          switch (res[2]) {
            case "1":
              let mode = JSON.parse(res[1])[1][3];
              scene.robot.setLidarMode(mode);
              result = [0];
              break;
            case "2":
              result = scene.robot.getLidarData().flat();
              break;
            case "3":
              let srow = JSON.parse(res[1])[1][0];
              let scol = JSON.parse(res[1])[1][1];
              result = [scene.robot.getLidarData()[srow][scol]];
              break;
            case "5":
              let row = JSON.parse(res[1])[1][0];
              result = scene.robot.getLidarData()[row];
              break;
            case "6":
              let col = JSON.parse(res[1])[1][0];
              result = scene.robot
                .getLidarData()
                .map((row: number[]) => row[col]);
              break;
            default:
              break;
          }
        }
        isInput = true;

        //convert to byte array with 256 base. 2 bytes per number
        result as number[];
        let returnArray = new Array(result.length * 2);
        for (let i = 0; i < result.length; i++) {
          let num = result[i] as number;
          returnArray[i * 2] = num % 256;
          returnArray[i * 2 + 1] = Math.floor(num / 256);
        }
        giveInputToMicrocomputerSimulator(returnArray.toString());
      } else if (event.data?.data?.includes("setLED")) {
        const res = event.data.data.split(":");
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (
          scene &&
          (scene.robot instanceof MbrobotPlus ||
            scene.robot instanceof MbrobotPlusV3)
        ) {
          if (event.data?.data?.includes("setLEDLeft")) {
            scene.robot.setLed(0, res[1]);
          } else if (event.data?.data?.includes("setLEDRight")) {
            scene.robot.setLed(1, res[1]);
          } else if (event.data?.data?.includes("setLEDs")) {
            scene.robot.setLed(0, Number(res[1]));
            scene.robot.setLed(1, Number(res[2]));
          } else {
            scene.robot.setLed(0, Number(res[1]));
            scene.robot.setLed(1, Number(res.length > 2 ? res[2] : res[1]));
          }
        }
      } else if (event.data?.data?.includes("RobotContext.setStartPosition")) {
        const match = event.data.data.match(
          /setStartPosition\((-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\)/,
        );
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene && match) {
          const playground = scene.levelStore.playgroundSize;
          const worldX = (Number(match[1]) * playground.width) / 501;
          const worldY = (Number(match[2]) * playground.height) / 501;
          scene.startBox.setPosition(worldX, worldY);
          scene.robot.setPosition(worldX, worldY);
          scene.robot.rotationWithWheels(scene.robot.rotation);
          //avoid a long connecting trace line after teleport
          if (scene.lastTracePos) {
            scene.lastTracePos = { x: worldX, y: worldY };
          }
        }
      } else if (event.data?.data?.includes("RobotContext.setStartDirection")) {
        const match = event.data.data.match(
          /setStartDirection\((-?\d+(?:\.\d+)?)\)/,
        );
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene && match) {
          const rotation = ((90 - Number(match[1])) * Math.PI) / 180;
          scene.startBox.setRotation(rotation);
          scene.robot.rotationWithWheels(rotation);
        }
      } else if (event.data?.data?.includes("RobotContext.enableTrace")) {
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene && scene.enableTrace) {
          scene.enableTrace(event.data.data.includes("True"));
        }
      } else if (event.data?.data?.includes("RobotContext.enableRotCenter")) {
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene && scene.enableRotCenter) {
          scene.enableRotCenter(event.data.data.includes("True"));
        }
      } else if (event.data?.data?.includes("RobotContext.useBackground")) {
        const m = event.data.data.match(/useBackground\((.*)\)/);
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene && m && scene.useBackground) {
          scene.useBackground(m[1]);
        }
      } else if (event.data?.data?.includes("RobotContext.useObstacle")) {
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        const m3 = event.data.data.match(
          /useObstacle\((.+),\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\)/,
        );
        if (scene && m3 && scene.useObstacle) {
          scene.useObstacle(m3[1], Number(m3[2]), Number(m3[3]));
        } else if (scene) {
          const m1 = event.data.data.match(/useObstacle\((.*)\)/);
          if (m1 && scene.useObstacleField) {
            scene.useObstacleField(m1[1]);
          }
        }
      } else if (event.data?.data?.includes("RobotContext.useTarget")) {
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        const m = event.data.data.match(
          /useTarget\((.+?);(\[.*\]);(-?\d+(?:\.\d+)?);(-?\d+(?:\.\d+)?)\)/,
        );
        if (scene && m && scene.useTarget) {
          let mesh: number[][] = [];
          try {
            mesh = JSON.parse(m[2]);
          } catch {}
          scene.useTarget(m[1], mesh, Number(m[3]), Number(m[4]));
        }
      }
      //Ultrasonic beam area visualization
      else if (event.data?.data?.includes("setBeamAreaColor")) {
        const m = event.data.data.match(/setBeamAreaColor\((.*)\)/);
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene && m) {
          scene.robot.ultrasonicSensor?.setBeamAreaColor(parseCssColor(m[1]));
        }
      } else if (event.data?.data?.includes("setProximityCircleColor")) {
        const m = event.data.data.match(/setProximityCircleColor\((.*)\)/);
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene && m) {
          scene.robot.ultrasonicSensor?.setProximityCircleColor(
            parseCssColor(m[1]),
          );
        }
      } else if (event.data?.data?.includes("setMeshTriangleColor")) {
        const m = event.data.data.match(/setMeshTriangleColor\((.*)\)/);
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene && m) {
          scene.robot.ultrasonicSensor?.setMeshTriangleColor(
            parseCssColor(m[1]),
          );
        }
      } else if (event.data?.data?.includes("eraseBeamArea")) {
        const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
        if (scene) {
          scene.robot.ultrasonicSensor?.eraseBeamArea();
        }
      }
    }
    // console output
    /**
     * all messages send as input to simmulator are also received
     *
     * thus the is isInput is set true after sending a message, while isInput === true, no data gets printed
     *
     * this is set to false as soon as "\r\n" was send wich ends the input.
     */
    else {
      isInput = isInput ? !(event.data.data === "\r\n") : false;
      if (
        !(
          isInput ||
          //no empty prints
          event.data.data === "" ||
          //Messages send by the simulator when they receive no input
          //these were parsed out as typing help() does not work and only cause confussion
          event.data.data ===
            "MicroPython 07b1ed7-dirty on 2024-11-25; micro:bit v2.1.1 with nRF52833\r\n" ||
          event.data.data === 'Type "help()" for more information.\r\n' ||
          event.data.data === ">>> " ||
          event.data.data ===
            "MicroPython fe8dfc2 on 2023-12-19; micro:bit v2.1.1 with nRF52833\r\n" ||
          //avoids useless new line statements(some times the simulato just spams these out)
          (lastOutput === "\r\n" && event.data.data === "\r\n")
        )
      ) {
        lastOutput = event.data.data;
        //print to console
        parseMicroPythonOutput(lastOutput);
      }
    }
  }
  //Errors in simulator
  else if (event.data?.kind?.includes("internal_error")) {
    //print Error to console
    // consoleStore().appendOutput(String(event.data.error) + "\r\n");
    parseMicroPythonOutput(String(event.data.error) + "\r\n");
  }
}

window.addEventListener("message", messageListener);

onUnmounted(() => {
  window.removeEventListener("message", messageListener);
});

/**
 * clears output of console and restats isInput and lastOutput
 */
async function clearOutput() {
  isInput = false;
  lastOutput = "\r\n";
  consoleStore().clearOutput();
}

/**
 * starts microcomputer simulator
 *
 * also starts robotics simulator if visiable and changes robot according to imported library
 */
async function startMicrocomputerSimulator() {
  await clearOutput();

  //robotics simulator is hidden by default: show it when robot code runs
  const code = codeStore().code;
  const usesRobot =
    code.includes("mbrobot") ||
    code.includes("callibot") ||
    code.includes("callimk");

  if (!usesRobot) {
    //keep the simulator open if a playground was loaded from the URL
    if (!playgroundFromURL.value) {
      showSimulator.value = false;
    }
  } else {
    showSimulator.value = true;
    //wait until the phaser scene exist
    if (!phaserRef.value?.scene) {
      await new Promise<void>((resolve) => {
        EventBus.once("current-scene-ready", resolve);
        setTimeout(resolve, 30000);
      });
    }
    //change Robot in scene
    const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
    if (scene) {
      if (code.includes("mbrobot_plusV2")) {
        updateRobot("mbplusV2");
      } else if (code.includes("mbrobot_plusV3")) {
        updateRobot("mbplusV3");
      } else if (code.includes("mbrobot_plus")) {
        updateRobot("mbplus");
      } else if (code.includes("mbrobot")) {
        updateRobot("mb");
      } else if (code.includes("callibot")) {
        updateRobot("calli");
      }
      await reloadScene();
    }
  }

  if (currentDevice.value?.runCode) {
    await codeStore().autoSave();
    await flushWorkspace();
    let code = beforeExec(getExecFlags(), codeStore().code);
    if (code) {
      currentDevice.value.runCode(code);
    }
    iframeRunning = true;
  }
}

/**
 * stops microcomputer and reloads robotics simulator
 */
async function stopMicrocomputerandPhaser() {
  await stopMicrocomputerSimulator();

  iframeRunning = false;
  await reloadScene();
}

/**
 * if microcomputer simulator is running stops it
 *
 * then starts microcomputer simulator
 */
async function reload() {
  if (iframeRunning) {
    await stopMicrocomputerandPhaser();
  }
  await startMicrocomputerSimulator();
}
/**
 * ref to show/hide simulator
 */
//show the simulator when a playground was loaded from the URL, including
//when it was already loaded before this component mounted (e.g. main.ts's
//setupWTP() applies the playground config synchronously, in the same tick
//that adds the "simulator" tab, so by the time this component's setup runs
//playgroundFromURL may already be true - reading it directly here avoids
//relying on watch()'s immediate callback to observe that initial value).
const { playgroundFromURL } = storeToRefs(simulatorLevelStore());
const showSimulator = ref(playgroundFromURL.value);
watch(playgroundFromURL, (v) => {
  if (v) showSimulator.value = true;
});
/**
 * function to toggle if simulator is shown
 */
function toggleSimulator() {
  showSimulator.value = !showSimulator.value;
  toolRef.value = "hand";
}

/**
 * ref to phaser game
 */
const phaserRef = ref();

/**
 * reloads scene waits until scene emits that it is scene-ready
 */
async function reloadScene(): Promise<void> {
  const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
  if (scene) {
    scene.reload();
    const ee = scene.events;

    // Promise
    await new Promise<void>((resolve) => {
      const handler = () => {
        //removes listener
        ee.off("scene-ready", handler);
        resolve();
      };
      ee.on("scene-ready", handler);
      scene.toolState = toolRef.value;
    });
  }
}

function changePlaygroundSize(width: number, height: number) {
  simulatorLevelStore().setPlaygroundSize(width, height);
}
/**
 * clears all elemetns of scene
 */
function clear() {
  const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
  if (scene) {
    scene.clear();
    simulatorLevelStore().setStartBox(-1, -1, 0);
  }
}

const toolRef = ref("hand");
/**
 * changes toolState in scene
 * @param state can be hand/move/rotate/pen/eraser/addBlock/addStaticBlock/wall
 */
function changeToolState(state: string) {
  const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
  if (scene) {
    scene.changeToolState(state);
    toolRef.value = state;
    menuOpen.value = false;
  }
}
const menuOpen = ref(false);
const penSize = ref(1);
function changePenSize(newPenSize: number): void {
  changeToolState("pen");
  const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
  if (scene) {
    penSize.value = newPenSize;
    scene.penSize = newPenSize;
  }
  menuOpen.value = false;
}

/**
 * used to change type of robot
 * @param robot can be mb/mbplus/calli
 */
function updateRobot(robot: string) {
  const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
  if (scene) {
    changeRobot(scene, robot);
  }
}

function zoomLevel(zoomIn: boolean) {
  const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
  if (scene) {
    zoom(scene, zoomIn);
  }
}

function zoomLevelReset() {
  const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
  if (scene) {
    resetZoom(scene);
  }
}

/**
 * save environement to file
 *
 * opens dialog to enter filename
 */
async function saveToJsonFile() {
  try {
    //opens dialog
    const response: string = await userInputStore().textInput(
      "UI-dialog.enter-file-name",
      "mylevel.json",
      "string",
    );
    const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
    if (scene) {
      scene.saveLevel(response);
    }
  } catch (error) {
    // in case of abortion of save file
  }
  return;
}

/**
 * loads environement from file
 */
async function loadFromJsonFile() {
  try {
    const scene = toRaw(phaserRef.value?.scene) as RoboticsSceneInterface;
    if (scene) {
      scene.loadLevel();
    }
  } catch (error) {
    // in case of abortion of save file
  }
  return;
}

const toggle = ref("0");
updateSimulatorDevice(currentDeviceName.value);
</script>
<style scoped>
/* The toolbar overlay's content box spans the whole pane, so with scrim off it
   still swallowed clicks in the gaps between the buttons - dragging or drawing
   near the top of the playground did nothing. Only the controls themselves
   should take pointer events; everything else falls through to the canvas. */
.simulator-tools :deep(.v-overlay__content) {
  pointer-events: none;
}

.simulator-tools :deep(.v-overlay__content) > * {
  pointer-events: auto;
}

.menu-container {
  position: relative;
  display: inline-block;
}

.submenu {
  position: absolute;
  top: 110%; /* Places submenu below the main button */
  left: 50%;
  transform: translateX(-50%); /* Centers submenu */
  background: white;

  border-radius: 8px;
  box-shadow: 0px 4px 10px rgba(0, 0, 0, 0.2);

  flex-direction: column;
  gap: 2px;
  z-index: 1000; /* Ensures it's above other elements */
}
iframe {
  padding-left: 16px;
  padding-right: 16px;
  padding-bottom: 16px;
  height: auto;
  width: 100%;
  max-width: 500px;
  display: block;
  margin-left: auto;
  margin-right: auto;
  aspect-ratio: 16 / 13;
}
</style>
