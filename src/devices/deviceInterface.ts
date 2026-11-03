import { postToParent } from "@/utils";

export interface DeviceInterface {
  connectIcon: string;
  battery?: number;
  // set only by devices that eventually set deviceStore().isReady
  reportsReadiness?: boolean;

  // these functions should be accessible for all devices
  registerDevice: () => void;
  disconnectDevice: () => void;
  cleanUp(): void;
  // these are not accessible for all devices
  exportCode?: (code: string) => void;
  flash?: (code: string) => void;
  runCode?: (code: string) => void;
  stopCode?: () => void;
  handleCallback?: (data: any) => Promise<any>;
}

const loggedFunctions = [
  "runCode",
  "stopCode",
  "exportCode",
  "registerDevice",
  "disconnectDevice",
  "flash",
  "runCode",
];

function camelToSnake(str: string): string {
  return str.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

export function createLoggedDevice<T extends DeviceInterface>(device: T): T {
  return new Proxy(device, {
    get(target, prop, receiver) {
      const originalFunction = target[prop as keyof T];
      if (
        typeof originalFunction === "function" &&
        loggedFunctions.includes(originalFunction.name)
      ) {
        return function (...args: any[]) {
          const snakeCaseProp = camelToSnake(String(prop));
          postToParent(snakeCaseProp, { device: device.constructor.name });
          return originalFunction.apply(receiver, args);
        };
      }
      return originalFunction;
    },
    set(target, prop, value) {
      target[prop as keyof T] = value;
      return true;
    },
  });
}
