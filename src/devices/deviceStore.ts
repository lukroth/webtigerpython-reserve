import { appStateStore } from "@/appStateStore";
import { codeStore } from "@/ui/Editor/codeStore";
import { defineStore } from "pinia";

import { getAllFilesAndDirectoriesFS } from "@/file_system/fs_main";
import { i18n } from "@/localisation";
import { alertStore } from "@/ui/Alerts/alertStore";
import {
  analyzeWorkspace,
  applyWorkspaceAdaptation,
  isFlatFilesystemDevice,
} from "./flatFilesystem";

import { tabStore } from "@/ui/CanvasTabs/tabStore";
import { userInputStore } from "@/ui/UserInput/userInputStore";
import { computed, Ref, ref, watch } from "vue";
import { calliope } from "./calliope/calliope";
import { calliope3 } from "./calliope3/calliope3";
import { DeviceInterface, createLoggedDevice } from "./deviceInterface";
import { esp32 } from "./esp32/esp32";
import { microbit } from "./microbit/microbit";
import { oxocard } from "./oxocard/oxocard";
import { rootRobot } from "./rootRobot/rootRobot";

const devices = [
  "-",
  "micro:bit",
  "Calliope mini 1/2",
  "Calliope mini 3",
  "Oxocard",
  "RootRobot",
  "xBot",
  "ESP32",
] as const;

const useBetaForDevices: Array<Device> = [
  "Oxocard",
  "RootRobot",
  "xBot",
  "ESP32",
];

type Device = (typeof devices)[number];

// Only offered after experimental() has been called
const experimentalDevices: ReadonlyArray<Device> = ["ESP32"];

function isDevice(device: any): device is Device {
  return devices.includes(device);
}

const library_names_dict: Partial<Record<Device, string[]>> = {
  "micro:bit": [...Object.keys(microbit.libraries), "microbit"],
  "Calliope mini 1/2": ["calliope_mini"],
  "Calliope mini 3": [...Object.keys(calliope3.libraries), "calliopemini"],
  Oxocard: ["oxocard"],
};

/**
 * Store containing the current device and functionality to update it
 */
export const deviceStore = defineStore("deviceStore", () => {
  const currentDevice: Ref<DeviceInterface | null> = ref(null);

  // Read lazily: appStateStore is still being set up when this store is created
  const availableDevices = computed<Device[]>(() =>
    devices.filter(
      (device) =>
        !experimentalDevices.includes(device) ||
        appStateStore().showExperimentalFeatures,
    ),
  );

  const sessionDeviceItem = sessionStorage.getItem("device");
  // From sessionStorage, for the same reason
  const experimentalOnAtStart =
    sessionStorage.getItem("showExperimentalFeatures") === "true";
  const sessionDevice =
    isDevice(sessionDeviceItem) &&
    (experimentalOnAtStart || !experimentalDevices.includes(sessionDeviceItem))
      ? sessionDeviceItem
      : "-";
  const currentDeviceName = ref(sessionDevice ? sessionDevice : "-");
  const isConnected = ref(false);
  const isReady = ref(false);

  /**
   * Makes sure the workspace can actually be represented on a flat filesystem
   * device before switching to it, asking the user to confirm the (partly
   * destructive) changes first.
   *
   * @returns true if the switch may go ahead
   */
  async function ensureWorkspaceFitsDevice(
    deviceName: Device,
  ): Promise<boolean> {
    if (!isFlatFilesystemDevice(deviceName)) {
      return true;
    }
    const { files, directories } = await getAllFilesAndDirectoriesFS();
    const adaptation = analyzeWorkspace(files, directories);
    if (adaptation.isCompatible) {
      return true;
    }
    if (adaptation.conflicts.length > 0) {
      // Flattening can't fix these: the imports referring to them would stay
      // broken whatever the files get renamed to, so the user has to decide.
      alertStore().showAlert("error", "device.flat-fs-conflict", 8000, {
        conflicts: adaptation.conflicts
          .map((c) => `${c.name} (${c.paths.join(", ")})`)
          .join("; "),
      });
      return false;
    }

    const details: string[] = [];
    if (adaptation.toMove.length > 0) {
      details.push(i18n.global.t("device.flat-fs-will-move"));
      for (const move of adaptation.toMove) {
        details.push(`   ${move.from} → ${move.to}`);
      }
    }
    if (adaptation.toDelete.length > 0) {
      details.push(i18n.global.t("device.flat-fs-will-delete"));
      for (const path of adaptation.toDelete) {
        details.push(`   ${path}`);
      }
    }

    const answer = await userInputStore()
      .textInput("device.flat-fs-prompt", "", "bool", false, details)
      .catch(() => "False");
    if (answer !== "True") {
      return false;
    }
    await applyWorkspaceAdaptation(adaptation);
    return true;
  }

  /**
   *
   * @param deviceName element from devices list
   */
  async function updateDevice(deviceName: Device): Promise<void> {
    if (!(await ensureWorkspaceFitsDevice(deviceName))) {
      // Refused or cancelled - stay on whatever device is currently selected.
      return;
    }
    applyDevice(deviceName);
  }

  /**
   * Selects the device: simulator tab, top bar, device object, default import.
   *
   * Deliberately free of any file-system access, so restoring a device on load
   * cannot be blocked by - or ordered against - the file worker. Switching goes
   * through updateDevice(), which checks the workspace first; restoring calls
   * this directly, because the workspace was already made to fit when the
   * device was originally chosen.
   *
   * @param deviceName element from devices list
   */
  function applyDevice(deviceName: Device): void {
    tabStore().clearTabs();
    if (currentDevice.value) {
      currentDevice.value.cleanUp();
    }
    isConnected.value = false;
    currentDeviceName.value = deviceName;
    sessionStorage.setItem("device", deviceName);
    switch (deviceName) {
      case "micro:bit":
        tabStore().addTab("simulator", "simulator");
        currentDevice.value = createLoggedDevice(new microbit());
        addImport("microbit");
        break;
      case "Calliope mini 1/2":
        tabStore().addTab("simulator", "simulator");
        currentDevice.value = createLoggedDevice(new calliope());
        addImport("calliope_mini");
        break;
      case "Calliope mini 3":
        tabStore().addTab("simulator", "simulator");
        currentDevice.value = createLoggedDevice(new calliope3());
        addImport("calliopemini");
        break;
      case "Oxocard":
        currentDevice.value = createLoggedDevice(new oxocard());
        addImport("oxocard");
        break;
      case "RootRobot":
        currentDevice.value = createLoggedDevice(new rootRobot());
        addImport("rootRobot");
        break;
      case "xBot":
        currentDevice.value = createLoggedDevice(new rootRobot()); // same interface as rootRobot
        addImport("xBot");
        break;
      case "ESP32":
        currentDevice.value = createLoggedDevice(new esp32());
        break;
      default:
        currentDevice.value = null;
    }
    console.log("Changed Device to " + deviceName);
  }

  if (sessionDevice !== "-") {
    applyDevice(sessionDevice);
  }

  // Switch away when the selected device is no longer available
  watch(availableDevices, (available) => {
    if (!available.includes(currentDeviceName.value as Device)) {
      updateDevice("-");
    }
  });

  /**
   *
   * @param library Add import statement to editor if the editor is empty or just one library robotics library is imported
   */
  async function addImport(library: string) {
    let potentialImports = Object.values(library_names_dict)
      .flat()
      .map((d: string) => "from " + d + " import * \n");
    if (
      codeStore().code.trim() == "" ||
      potentialImports.includes(codeStore().code)
    ) {
      codeStore().code = "from " + library + " import * \n";
    }
  }

  async function checkSwitchDevice(code: string) {
    function getDeviceName(code: string): Device | undefined {
      for (const [key, libs] of Object.entries(library_names_dict)) {
        for (const lib of libs) {
          if (code.includes(lib)) {
            return key as Device;
          }
        }
      }
      return undefined;
    }
    let device = getDeviceName(code);

    // if one of the calliope is already selected, do not switch to another calliope
    if (device?.includes("Calliope")) {
      if (currentDeviceName.value.includes("Calliope")) {
        return;
      }
      const deviceInput = await userInputStore().textInput(
        "UI-dialog.which-calliope",
        "",
        "calliopeVersion",
      );
      device = isDevice(deviceInput) ? deviceInput : undefined;
    }
    if (device && device !== currentDeviceName.value) {
      await updateDevice(device);
    }
  }

  return {
    updateDevice,
    currentDevice,
    currentDeviceName,
    availableDevices,
    useBetaForDevices,
    library_names: library_names_dict,
    isConnected,
    isReady,
    checkSwitchDevice,
  };
});
