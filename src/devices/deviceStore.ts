import { codeStore } from "@/ui/Editor/codeStore";
import { defineStore } from "pinia";

import { tabStore } from "@/ui/CanvasTabs/tabStore";
import { userInputStore } from "@/ui/UserInput/userInputStore";
import { Ref, onMounted, ref } from "vue";
import { calliope } from "./calliope/calliope";
import { calliope3 } from "./calliope3/calliope3";
import { DeviceInterface, createLoggedDevice } from "./deviceInterface";
import { microbit } from "./microbit/microbit";
import { oxocard } from "./oxocard/oxocard";
import { rootRobot } from "./rootRobot/rootRobot";

const devices = [
  "-",
  "micro:bit",
  "Calliope mini 1/2",
  "Calliope mini 3",
  "Oxocard (Beta)",
  "RootRobot (Beta)",
];

const library_names_dict = {
  "micro:bit": [...Object.keys(microbit.libraries), "microbit"],
  "Calliope mini 1/2": ["calliope_mini"],
  "Calliope mini 3": [...Object.keys(calliope3.libraries), "calliopemini"],
  "Oxocard (Beta)": ["oxocard"],
};

/**
 * Store containing the current device and functionality to update it
 */
export const deviceStore = defineStore("deviceStore", () => {
  const currentDevice: Ref<DeviceInterface | null> = ref(null);

  const sessionDevice = sessionStorage.getItem("device");
  const currentDeviceName = ref(sessionDevice ? sessionDevice : "-");
  const isConnected = ref(false);
  const isReady = ref(false);

  /**
   *
   * @param deviceName element from devices list
   */
  function updateDevice(deviceName: string): void {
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
      case "Oxocard (Beta)":
        currentDevice.value = createLoggedDevice(new oxocard());
        addImport("oxocard");
        break;
      case "RootRobot (Beta)":
        currentDevice.value = createLoggedDevice(new rootRobot());
        addImport("rootRobot");
        break;
      default:
        currentDevice.value = null;
    }
    console.log("Changed Device to " + deviceName);
  }

  onMounted(() => {
    if (sessionDevice) {
      updateDevice(sessionDevice);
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
    function getDeviceName(code: string) {
      for (const key in library_names_dict) {
        for (const lib of library_names_dict[
          key as keyof typeof library_names_dict
        ]) {
          if (code.includes(lib)) {
            return key;
          }
        }
      }
    }
    let device = getDeviceName(code);

    // if one of the calliope is already selected, do not switch to another calliope
    if (device?.includes("Calliope")) {
      if (currentDeviceName.value.includes("Calliope")) {
        return;
      }
      device = await userInputStore().textInput(
        "UI-dialog.which-calliope",
        "",
        "calliopeVersion",
      );
    }
    if (device && device !== currentDeviceName.value) {
      updateDevice(device);
    }
  }

  return {
    updateDevice,
    currentDevice,
    currentDeviceName,
    devices,
    library_names: library_names_dict,
    isConnected,
    isReady,
    checkSwitchDevice,
  };
});
