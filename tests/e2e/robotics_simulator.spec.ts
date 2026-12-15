import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

let microbitLibraries = [
  "mbrobot",
  "mbrobot_plus",
  "mbrobot_plusV2",
  "mbrobot_plusV3",
];
let calliopelibraries = ["callibot", "callimk2"];

test.describe("Application", { tag: "@slow" }, () => {
  let WTPpage: WTPPage;

  // Most tests here loop over several robot libraries, each doing a full
  // flash-and-run cycle against the real simulator - legitimately slower
  // than the global default now that the simulator actually works instead
  // of failing fast on a broken iframe.
  test.describe.configure({ timeout: 180000 });

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto("?lang=en&device=micro:bit");
    await page.setViewportSize({ width: 800, height: 600 });
    // this is needed to omit the platform suffix so our testing piplines work
    testInfo.snapshotSuffix = "";
  });

  // Check that playgrounds encoded in the URL load correctly
  test("load playground from url", async ({ page }) => {
    await WTPpage.goto(
      "?code=NobwRAdghgtgpmAXGGUCWEB0AHAnmAGjABMoAXKJMAMwCcB7GAAgGMoAbdte7OAfRgY0TNDGz1aZJgComAHQhgAvgF0gA&device=Calliope+mini+1%2F2&playground=N4IgygLghgThBCB7AHiAXAbQLQEYA0ueADALp4jwA2iAxgNaIBGAVgKY0QDO6GGOArABYAHADpBAdgkBmAJwA2CcIkAmIvgnyco2cJyDZK%2BUSL9FKvBBgBXVsTJ9%2B-aaPn8cEnDmH8Z-YXj60oKugiqC7qpEstK%2BljZ2pHgYwsJEOrJEEvwqMvK6hoFCYpIywtJGgtLCKgFWtvbJ8vIuzbLushKZgkQ%2BgXIu4V3SXvwKNfLxDUkYQrKi5RGp4flakzhEgvKiZsv6Y94iU4kOY9s9wSrVStKeAanbOG6mYcJVuRLHjXxEaq6dKjOIxUOAUeCiO2E%2BSiAxwci%2BpDIIAA6lBKNQWOwuDwMJ0iP0Nng3LI8IIHEoAjFPqoLCoHF4enhlJN8tJSSQkQAHShQACeAHMYIhrAA7AAmYAAlgAvVg8NQmPAK0gAXyAA",
    );

    while (true) {
      const childrenCount = await WTPpage.alertContainer().evaluate(
        (el) => el.children.length,
      );
      if (childrenCount === 0) {
        break;
      }
      await page.waitForTimeout(100);
    }
    await WTPpage.awaitCanvasStable();
    await expect(WTPpage.canvas).toHaveScreenshot("playground1.png");
  });

  // Check that playgrounds encoded in the URL load correctly
  test("load playground from url2", async ({ page }) => {
    await WTPpage.goto(
      "?device=Calliope+mini+3&playground=N4IgygLghgThBCB7AHiAXAbQKwBYCMAdDgOwCcAzAAwBse1W5AHNeQDQ6MBMB5vFxeUo0rFaxVpQC6rEABEYUAO4A7RACMAVgFMAxhADO6DBmHdOlHNWoWseLI3KdW5POSINSefCNJYKWaRNKUgIrekpyYjJyLE4cZ3MCTyxiFJwY4k5GRkDGVx5SYhxOXHTOSKdebjxKRli4zmImLNz88kLi0scK53SeSjwsosEI6l9Wt3aikpwynpicIlIcSljvMbwJgumu8sznUQJGMntyilILui2pztnu-fbCYUcxi19I0muOmbn9-GIkoJMjRSNQmiIvjs7nsnLNKP1YlgaMIItkAqwTIk6qRONRjgJKDRxJZuK9iMIrLwSLk4gQ-ANSBZyBxPGxbIsceQ8e0Uk1GjS2Czco4CKtzLxRLjrOIsLKkiwuJxcRZqMUaYxWAx0SYYgRyZxfLhcbgGJqiqE8Ix0qsyNkosKsHquIbivQcKb7CEjXg8JkFsaHU6DbLXSa2NZ4U0OIrGrUaIH9S7je7wz6ko1VZlLVHqAnnSHk6bqOUCIMLINODUmMw88GjW6i-g9alKOZYkJBpsMQ5HYmCw3w1hqKEhMQRJatcFhdwxRFIsWrCJWHjuHlbPYHDMudPRbE55LF%2BIxgCmtl3dHaiV1TxKz7zKPUqRWGPGEkXLQLGQmvQaYt6SN0hZVxn0SQZ0lSEhXEZbU8kmb5dh6JpCBcAQVksKhZlzbtVjfWUuB9XAwQ1aY6WCaDzzGbJAjIRZpjyARylg4icBCQpfQ4fVLByDEohCPJWRVLgiifURFkYXx0lwJhCTGajLAIOJagWCgXCyZ8HDpJEmVSIoqHIaiWGfIpqN1CxhDHJE6A3dSASyYI3UrFwWOoks6gYVZbEJGxn08UUfTtWpbAubiMDxYdCNqO0CPJVhTAUlU91EOomGo1YfOIQJFyIA0WEyM56FitoOl9ZEkXJTL3VIvwkSHK1cTwQq4OGMc8TKkKWHhU5cUeLJjiwQqAUGBwmD5do4kCPwAUJdo8X4HFYli2l-y4GgBloT4MVoeJ8ImrhRVMRUuCYAquFfRwfQiTI0LBCaxyOPrfQNERukWs7b0uxTLAyjFZRCMYSHqC4RC4V6bwuipru%2B7AOFIwRjioaZilB86qyulUodsQhBEaFrWqiNhTrB1HPpun6qFewIWO4Bg8mLZlkiYZH3oh9HKaae6YlwVtCiofrCZRj7Icpkg9TBGpGJKecmfBtGvsprk6V0yJ2kimJqGl4mhYxToeDXP0LiVZYNcF1ntZqdxyTqXTXjBY2WbljEeTpZlBEZbI7EERa-0ZS1zGsOhBECLlCENRl8FcS1CgG0ssl4eGznGx2yEWrsMGZKbHErIoUnoBrhD%2BqwWK5klHCDkUamSuNbyVHzaOKYRjhY2pZiD-IUxxOIuDxfEjL4wQK2CBZZUCWPQhoXBPAEWhgNSNwx1xMdMJiFoMQNETSYwXFXxXZgSjoERJefJhm3EhwyFqLwR9oBTKwZS0HAiBqkJ4X0vBVDDLBHpFRSyGZBELxk4hgQx3ArgAQKttRKgBKqRoDRXDMmCMuRkCkoiEkrNYFw%2BlV7tGfKsEeOESgCGWOUaasDlyqlLNYWUqwI7mFTug5c9oMRAj1O8JEjIlQsHiPQYclExwCGSuwwIdhhypFiIMPw7xfQynEnSYoPo-T1m1NI5c5RhHHGXCsYRttrBYQwF4J4LhETLHaBQCImo5SgmaJwlUapmEsTNFg-RzIeBjBXLQYs5R1YMABFQHEUFvArBCq4eECpRDBFiHwTUSpdaylgW5VsqcDFHCMSUExFw9KagiHqPxkdDzMD0V4EIBpeBjEaL6Yslh2B1FFKIFwNBLD0FsMIliCkVJlIEJKKp7pXy%2BCEJ6C4JdhEMB-sURk-hMw0HYCLUQY5liEnJBfKGIi9RxIkRcBgKj0jhV0k9AOuBL7MOsEQZgrhXQuwKt4C2%2BIuTiVoNuZhAhQiWwNtQiylRsi1PKCQJgQ4GCcGEakIgwQVqeHEnEtgytSwcEPFQH0swcDqN4a2ewfgajWBxOrGIr4lQsSKCId0OlhGFFYZODh3V4i8EdA4ZYcJPAL0gbUJI7s7DiUeEUSlvpSxWh7FES0cI9HoKICxPpSo6DMA0VQMw08WI%2Bg6gwEeJZPCWhRSxd0tANQGlohkm0aIYgbU3sfHsLJzAipYmwRofFUjrVcGvVCI95IGiaI4f5okuSsFgUQVwUR7BikaA4K%2B29TrFlsNKQ%2BhCliEnEkU2a9DDheBIKsK0TB8B1A9d-VsXAemVk8KCbUvMkg4h8HYWVFB4iMRSbgBuUqeEAtXp4D1LdHaJGSKIewNRs0epcDwb8kQkRxFBHWtOuAlgrGlHUYoFgPV0GFRs5uYw0j5sZrioO9BQgSsIagjlFrBh6hGAaS0CNGhOPnEcE4gC8SZCtOrcwvT3YiCCvfVsQdPkH05uE5oN6mVCDyA%2B-u2Rn2OwuApXO5hUjikLh67997Uj-tMJTc2hK0TW0ZLbW9zLf2wbBfB7WIpk34BSLiYKVpp3cCIdzQ9B8mjCxPGLVszQfE3pnbMOd17fDZzZvCOw3UvH2EJTexooRigCHsMdeFIVMalhxKgqwVsmhdtfMa6trZa2UwbeUJxcSFKODdmxKg2QPXXzFQMC%2BGRIgTUcOmqQP0SXTVBGysgJQnCevwJEVIwh6jkk06kQzUNrCLEsO2zhQ5lg3rIGeoc-cdNsURZtQQutlhCH8Rp8t4W%2Bo2ui-azaLjMEThzlESsHqNK6K5mQbulo9GqkdDVXwqw8SugaqPErKwyvuxrJtY5YzcpKhmv1A9opuRWjArnJxYtQi4tbJWSLT5%2BvIhTcN2wo3mByOsNkY40VNVCGdpN7ODR4w8QITJNi0FYLOBwgbEQwMGTTRMshV%2B0Y3NFDOyEPKBsEUEtSNREZ88iL4UvJCtuHgDE%2BD8DEAy29upulEMWRBKFuUcAyAIgV1E0tRcEo0BxcP%2BW8qR2OhDrEihWFmcEW87A-DAqvVW1w2QnH4AJ404n-iGokG4I4ARJDYhWihnTpIhOwRghJz6apbhDS1FpWCTwsWMA846ETgXTP2C%2BDpM6PN2QDS03x7zhn8vSc1UBNGtCwwFWO0%2BaCDY7Y1ZCHYEtcoQ4Vi1TxHgpOrFDYPXq989gdgiBla5HZN%2BejIi0WoUMY4scNRjqIBkQKERXOHLTniNpSJniz05pSkl7LzJSitqutwgwGJ0EJagylxxdz2BYAy1qARpAgHgAAG0QDoAA1uobQehDCYAwEQn%2BSoesxGBvERppZRjiR9i4KOEAYAAFctASEprEblKEmdWKcKqYp9JqpgY9qwCf0-Z%2BbQGKs0TKpghlcYaE40eQ8%2BdP6jvmf1nQprrqDSzncMxjLi9%2BOVsarfA%2BjYLfvfacSqiyRcYwywBmoaToFgJQso4IU6-%2B9%2BsYciTE1qkiuA7ALieQHA005qjgGi8BQcI6Skggx0Ycvg1uf0yQUCzAro6s%2BBq8covogexck2vAjCpIVgywLU4GakAAZlALXvoHfl-PCAyEnugvjGgdEKwtxvZOSOIHwQIUIdloQOkFQBGEhMwOICPu4HHLwA0gIKwAoYIQAWQIQJWLMENLxNNM%2BPPjAXTJYKOKCIYfwcYVINXgAA615QAACeAA5jAIgJPsoAACZgAACWAAXloEYDUISKwLEVIAAL5AA",
    );

    await WTPpage.updateEditorContent("from calliopemini import *");

    while (true) {
      const childrenCount = await WTPpage.alertContainer().evaluate(
        (el) => el.children.length,
      );
      if (childrenCount === 0) {
        break;
      }
      await page.waitForTimeout(100);
    }
    await WTPpage.awaitCanvasStable();
    await expect(WTPpage.canvas).toHaveScreenshot("playground2.png");
  });

  test("load libraries", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto("?device=micro:bit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " + lib + " import *\nprint('" + lib + " Load test')",
      );
      await WTPpage.startSimulator();
      await page.waitForTimeout(2000);
      await WTPpage.waitForOutput(lib + " Load test");
      await WTPpage.awaitCanvasStable();
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "Load.png");
    }
  });

  test("mbrobot move functions", async ({ page }) => {
    await WTPpage.goto("?device=micro%3Abit");

    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();

    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *
from microbit import * 

setSpeed(100)
forward()
delay(1000)
stop()
backward()
delay(1000)
stop()
left()
delay(1000)
stop()
right()
delay(1000)
stop()
leftArc(0.1)
delay(3000)
rightArc(0.1)
delay(3000)
stop()
print("move test done")
  `,
      );

      await WTPpage.startSimulator();
      await WTPpage.waitForOutput("move test done");

      await WTPpage.awaitCanvasStable();
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "Move.png");
    }
  });

  // mbrobotmot switches the two motors one by one (one i2c message per motor,
  // speed as raw PWM byte). Its name contains "mbrobot", which used to send it
  // through the Maqueen Lite parser and broke the import in the simulator.
  test("mbrobotmot motors and LEDs", async ({ page }) => {
    await WTPpage.goto("?device=micro%3Abit");
    await page.evaluate(() => {
      const w = window as unknown as { __robotMessages: string[] };
      w.__robotMessages = [];
      window.addEventListener("message", (event) => {
        if (
          event.data?.kind?.includes("serial_output") &&
          typeof event.data?.data === "string"
        ) {
          w.__robotMessages.push(event.data.data);
        }
      });
    });

    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();

    await WTPpage.updateEditorContent(`from mbrobotmot import *

setLED(1)
motL.rotate(50)
motR.rotate(-30)
delay(500)
motL.rotate(0)
motR.rotate(0)
setLED(False)
ledRight.write_digital(1)
print("mbrobotmot test done")
`);

    await WTPpage.startSimulator();
    await WTPpage.waitForOutput("mbrobotmot test done");

    const messages = await page.evaluate(
      () =>
        (window as unknown as { __robotMessages: string[] }).__robotMessages,
    );
    // in this order, other messages may come in between
    let next = 0;
    for (const expected of [
      "setLedLeft:1",
      "setLedRight:1",
      // [0, dirL, powerL, dirR, powerR], like mbrobot
      "setMotor:0 0 50 0 0",
      "setMotor:0 0 50 1 30",
      "setMotor:0 0 0 1 30",
      "setMotor:0 0 0 0 0",
      "setLedLeft:0",
      "setLedRight:0",
      "setLedRight:1",
    ]) {
      const found = messages.findIndex(
        (message, i) => i >= next && message.includes(expected),
      );
      expect(found, expected).toBeGreaterThanOrEqual(0);
      next = found + 1;
    }
  });

  // mbrobot and mbrobotmot share the LED rewrite: values go out as int, so
  // setLED(False) switches the LED off instead of sending "False" (shown as on).
  test("mbrobot setLED(False) switches the LEDs off", async ({ page }) => {
    await WTPpage.goto("?device=micro%3Abit");
    await page.evaluate(() => {
      const w = window as unknown as { __robotMessages: string[] };
      w.__robotMessages = [];
      window.addEventListener("message", (event) => {
        if (
          event.data?.kind?.includes("serial_output") &&
          typeof event.data?.data === "string"
        ) {
          w.__robotMessages.push(event.data.data);
        }
      });
    });

    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`from mbrobot import *

setLED(True)
setLED(False)
print("mbrobot LED done")
`);
    await WTPpage.startSimulator();
    await WTPpage.waitForOutput("mbrobot LED done");

    const leds = (
      await page.evaluate(
        () =>
          (window as unknown as { __robotMessages: string[] }).__robotMessages,
      )
    ).filter((message) => message.includes("setLed"));
    expect(leds.map((message) => message.split("setLed")[1].trim())).toEqual([
      "Left:1",
      "Right:1",
      "Left:0",
      "Right:0",
    ]);
  });

  test("mbrobotmot sensors", async () => {
    // same scenes as "mbrobot getDistance test" and "mbrobot IR test"
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`from mbrobotmot import *

print("distance:", getDistance())
`);
    await WTPpage.startSimulator();
    await WTPpage.waitForOutput("distance:");
    // the scene distance is 49.6 cm, the sensor rounds like the robot
    // (mbrobot reads 50 to 51); 255 would be the timeout of an empty scene
    const distance = Number(
      /distance: (\d+)/.exec(await WTPpage.getConsoleOutput())?.[1],
    );
    expect(distance).toBeGreaterThanOrEqual(48);
    expect(distance).toBeLessThanOrEqual(54);

    await WTPpage.goto(
      "?device=micro:bit&playground=N4IgygLghgThBCB7AHiAXAbQLQEYA0ueADALp4gBGAlgOYAiMUA7gHaIUBWApgMYQDO6DBgAcATjEA6ACxERAZhwAmAOyylI5XjEiRknADYArAdkGxRlWOk4SZEAAcANlACeNGIgCuLACZgqAC8uISUicLww8JIAXyA",
    );
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`from mbrobotmot import *

print("right: ", irRight.read_digital())
print("left: ", irLeft.read_digital())
print("mbrobotmot IR done")
`);
    await WTPpage.startSimulator();
    await WTPpage.waitForOutput("mbrobotmot IR done");
    await WTPpage.checkOutputContains(`right:  1
left:  0`);
  });

  // Multi-file projects have to reach the simulator in full: code execution
  // for these devices happens inside the simulator iframe, so a module left
  // behind is an ImportError on the board rather than a local failure.
  test("mbrobot program split across two files", async ({ page }) => {
    // The file tree needs more room than the describe-wide 800x600 default.
    await page.setViewportSize({ width: 1200, height: 800 });
    await WTPpage.goto("?device=micro%3Abit");
    // Before the files are written: activateSimulator() clears the editor to
    // wake the iframe, so it would wipe whatever we typed.
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();

    await WTPpage.createFile("drive.py");
    await WTPpage.updateEditorContent(`from mbrobot import *

def square():
    for _ in range(4):
        forward()
        delay(500)
        left()
        delay(500)
    stop()
    print("drive done")
`);

    await WTPpage.openFile("main.py");
    await WTPpage.updateEditorContent(`from mbrobot import *
import drive

drive.square()
print("main done")
`);

    await WTPpage.startSimulator();

    // Both halves ran, so drive.py made it onto the simulated board.
    await WTPpage.waitForOutput("drive done");
    await WTPpage.waitForOutput("main done");
  });

  // Which bundled robot library to include also can't be inferred from the
  // entry point alone: here only the helper imports mbrobot, and scanning just
  // main.py left it off the board as "ImportError: no module named 'mbrobot'".
  test("mbrobot library imported only by a helper file still gets flashed", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();

    await WTPpage.createFile("drive.py");
    await WTPpage.updateEditorContent(`from mbrobot import *

def go():
    forward()
    delay(300)
    stop()
    print("drive ok")
`);

    await WTPpage.openFile("main.py");
    // deliberately never names mbrobot
    await WTPpage.updateEditorContent(`import drive

drive.go()
`);

    await WTPpage.startSimulator();
    await WTPpage.waitForOutput("drive ok");
  });

  // The set of files to flash can't be inferred from the entry point's source
  // text: this one resolves the module name at runtime, so "helper" never
  // appears literally in main.py and a substring scan would skip it.
  test("mbrobot flashes files the entry point never names", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();

    await WTPpage.createFile("helper.py");
    await WTPpage.updateEditorContent(`VALUE = 42\n`);

    await WTPpage.openFile("main.py");
    await WTPpage.updateEditorContent(`from mbrobot import *

name = "hel" + "per"
module = __import__(name)
print("value", module.VALUE)
`);

    await WTPpage.startSimulator();

    await WTPpage.waitForOutput("value 42");
  });

  // The mini 1/2 shares the mini 3's simulator - the iframe already pointed at
  // it, but the device had no runCode, so pressing start did nothing.
  test("calliope mini 1/2 runs a two-file program in the simulator", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await WTPpage.goto("?device=Calliope+mini+1%2F2");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();

    await WTPpage.createFile("greet.py");
    await WTPpage.updateEditorContent(`def hello():
    print("greet ok")
`);

    await WTPpage.openFile("main.py");
    await WTPpage.updateEditorContent(`from calliope_mini import *
import greet

greet.hello()
print("main ok")
`);

    await WTPpage.startSimulator();
    await WTPpage.waitForOutput("greet ok");
    await WTPpage.waitForOutput("main ok");
  });

  test("mbrobot getDistance test", async ({ page }) => {
    // getDistance() hands the libraries an echo pulse in microseconds, which
    // they convert to cm themselves - see pxToEchoUs in simulatorScale.ts. The
    // scene distance is 49.6 cm, so these are the sensor's own rounding.
    let distances = {
      mbrobot: "51",
      mbrobot_plus: "51",
      mbrobot_plusV2: "51",
      mbrobot_plusV3: "50",
    };
    await WTPpage.goto("?device=micro%3Abit");

    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *
from microbit import * 

print(getDistance())
` +
          "print('" +
          lib +
          "')",
      );

      await page.waitForTimeout(2000);
      await WTPpage.startSimulator();
      await WTPpage.checkOutputContains(distances[lib]);
      await WTPpage.checkOutputContains(lib);
    }
  });

  test("mbrobot IR test", async ({ page }) => {
    await WTPpage.goto(
      "?device=micro:bit&playground=N4IgygLghgThBCB7AHiAXAbQLQEYA0ueADALp4gBGAlgOYAiMUA7gHaIUBWApgMYQDO6DBgAcATjEA6ACxERAZhwAmAOyylI5XjEiRknADYArAdkGxRlWOk4SZEAAcANlACeNGIgCuLACZgqAC8uISUicLww8JIAXyA",
    );
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        `from microbit import *
from ` +
          lib +
          ` import *

r = irRight.read_digital()
print("right: ", r)
l = irLeft.read_digital()
print("left: ", l)
print("` +
          lib +
          ` IR done")`,
      );
      await WTPpage.startSimulator();
      await WTPpage.waitForOutput(lib + " IR done");
      await WTPpage.checkOutputContains(`right:  1
left:  0`);
    }
  });

  test("mbrobot LED test", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto(
      "?device=micro%3Abit&playground=N4IgygLghgThBCB7AHiAXAbQIwE4DsAdABwCseOALAGwDMeeNATAAw40A0jFOBOf-dZkSxZGRdswC67EAAcANlACeAcxiIArgDsAJmACWALwCm6DCWbN2FqQF8gA",
    );
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *
from microbit import * 

setLED(3)
print("LED test done")`,
      );

      await WTPpage.startSimulator();
      await WTPpage.waitForOutput("LED test done");
      await WTPpage.awaitCanvasStable();
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "LED.png");
      await page.waitForTimeout(2000);
    }
  });

  test("mbrobot underglow test", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto(
      "?device=micro:bit&playground=N4IgygLghgThBCB7AHiAXAbQIwE4DsAdABwCseOALAGwDMeeNATAAw40A0jFOBOf-dZkSxZGRdswC67EAAcANlACeAcxiIArgDsAJmACWALwCm6DCWbN2FqQF8gA",
    );
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    //mbrobot_plus has no underglow, its library defines no RGB functions
    for (const lib of microbitLibraries.filter((l) => l !== "mbrobot_plus")) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *
from microbit import *

fillRGB(255, 0, 255)
print("underglow test done")`,
      );
      await WTPpage.startSimulator();
      await WTPpage.waitForOutput("underglow test done");
      await WTPpage.awaitCanvasStable();
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "underglow.png");
      await page.waitForTimeout(2000);
    }
  });

  test("mbrobots setSpeed", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *
          
setSpeed(100)
forward()
delay(5000)
stop()
print("speed test done")`,
      );

      await page.waitForTimeout(2000);
      await WTPpage.startSimulator();
      await WTPpage.waitForOutput("speed test done");
      await WTPpage.awaitCanvasStable();
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "speed.png");
    }
  });
  test("mbrobots start position and direction", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *

RobotContext.setStartPosition(50, 50)
RobotContext.setStartDirection(0)
print("set start dir/pos test done")
`,
      );

      await page.waitForTimeout(2000);
      await WTPpage.startSimulator();
      await WTPpage.waitForOutput("set start dir/pos test done");
      await WTPpage.awaitCanvasStable();
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "-dir-pos.png");
    }
  });
  test("mbrobots RGB/LED consistency test", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto(
      "?device=micro:bit&playground=N4IgygLghgThBCB7AHiAXAbQIwE4DsAdABwCseOALAGwDMeeNATAAw40A0jFOBOf-dZkSxZGRdswC67EAAcANlACeAcxiIArgDsAJmACWALwCm6DCWbN2FqQF8gA",
    );
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    //mbrobot_plus has no underglow, its library defines no RGB functions
    for (const lib of microbitLibraries.filter((l) => l !== "mbrobot_plus")) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *

setLED(0, 1)
setRGB(0, 255, 0)
posRGB(3, 255, 255, 0)
print("` +
          lib +
          ` test done")`,
      );
      await page.waitForTimeout(2000);
      await WTPpage.startSimulator();
      await WTPpage.waitForOutput(lib + " test  done");
      await WTPpage.awaitCanvasStable();
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "rgb-led.png");
    }
  });
  test("mbrobots enableTrace", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *

RobotContext.enableTrace(True)
setSpeed(100)
rightArc(0.2)
delay(8000)   # bewusst MEHR als eine volle Runde
stop()
delay(1000)

print("` +
          lib +
          ` enableTrace test finished")
`,
      );

      await page.waitForTimeout(3000);
      await WTPpage.startSimulator();
      await WTPpage.waitForOutput(lib + " enableTrace test finished");
      await WTPpage.awaitCanvasStable();
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "enableTrace.png");
    }
  });

  test("mbrobots beam area, proximity circle and mesh triangle test", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto(
      "?device=micro%3Abit&playground=N4IgygLghgThBCB7AHiAXAbQLQEYA0ueADALp4gDqUANtYgEYBWApgMYQDO6GGORRAVjwA2HAGYRADnykyIAA7UoATwDmMRAFcAdgBMwASwBezbgCZ%2BRPBf4kAvkA",
    );
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *

setBeamAreaColor("green")
setProximityCircleColor("gray")
setMeshTriangleColor("red")
forward()
while True:
    d = getDistance()
    print("Distance =", d)
    if d < 30:
        stop()
        break
print("` +
          lib +
          ` test finished")
`,
      );

      await page.waitForTimeout(3000);
      await WTPpage.startSimulator();
      await WTPpage.waitForOutput(lib + " test finished");
      await WTPpage.awaitCanvasStable();
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "beamCircleMesh.png");
    }
  });
  test("mbrobots useBackground useObstacle test", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *

RobotContext.useBackground("sprites/alps.png")
RobotContext.useObstacle("sprites/bg.gif")
setSpeed(100)      
forward()
delay(2000)
stop()
print("` +
          lib +
          ` test finished")
`,
      );

      await WTPpage.startSimulator();
      await WTPpage.waitForOutput(lib + " test finished");
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "UseBackground.png");
    }
  });
  test("mbrobots useTarget", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *

target = [[200, 10], [-200, 10], [-200, -10], [200, -10]]
RobotContext.useTarget("sprites/bar0.gif", target, 250, 100)

setSpeed(100)
forward()
repeat:
    d = getDistance()
    if d < 30:
        stop()
        break
    else: 
        forward()    
    delay(1)

print("` +
          lib +
          ` test finished")
`,
      );

      await WTPpage.startSimulator();
      await WTPpage.waitForOutput(lib + " test finished");
      await WTPpage.awaitCanvasStable();
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "useTarget.png");
      await page.waitForTimeout(5000);
    }
  });
  test("mbrobots proximity circle on wall", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " +
          lib +
          ` import *

RobotContext.setStartPosition(100, 250)
RobotContext.setStartDirection(0)
setBeamAreaColor("green")
setProximityCircleColor("blue")
setSpeed(50)
forward()
delay(1000)
stop()
print("` +
          lib +
          ` proximity wall test finished")
`,
      );

      await WTPpage.startSimulator();
      // The print arrives over a different path than the motor stop, so the
      // robot can still be settling when the output appears. At the calibrated
      // speed one frame of lag moves it ~4 px, which is enough to fail on the
      // robot outline and the beam edges.
      await WTPpage.waitForOutput(lib + " proximity wall test finished");
      await WTPpage.awaitCanvasStable();
      // The robot drives for a fixed time, so at the calibrated speed its
      // stopping point varies by a few px between runs - about 1500 of
      // ~207k pixels, on the robot outline and the beam edges. Timing the
      // stop on getDistance() instead was worse: polling jitter moved it
      // further than the clock did.
      await expect(WTPpage.canvas).toHaveScreenshot(lib + "proximityWall.png", {
        maxDiffPixelRatio: 0.02,
      });
    }
  });
  test("robotic simulator hidden by default, toggled by robot code", async ({
    page,
  }) => {
    const simulator = page.locator("#game-container");
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    await expect(simulator).toBeHidden();
    await WTPpage.updateEditorContent(
      `from mbrobot import *
from microbit import *

setSpeed(50)
forward()
delay(500)
stop()
print("robot run done")`,
    );
    await WTPpage.startSimulator();
    await WTPpage.waitForOutput("robot run done");
    await expect(simulator).toBeVisible();

    await WTPpage.updateEditorContent(
      `from microbit import *

print("non-robot run done")`,
    );
    await WTPpage.startSimulator();
    await WTPpage.waitForOutput("non-robot run done");
    await expect(simulator).toBeHidden();
  });

  test("mbrobot readAnalog test", async ({ page }) => {
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    //only the Plus V2 and V3 libraries support read_analog
    for (const lib of ["mbrobot_plusV2", "mbrobot_plusV3"]) {
      const positions: [string, string, string, string][] = [
        ["sprites/trail.gif", "145, 52", "black", "black: 0 0"],
        ["sprites/trail.gif", "350, 167", "white", "white: 255 1"],
        ["sprites/colortrack.png", "57, 247", "red", "red: 76 0"],
      ];
      for (const [background, pos, label, expected] of positions) {
        await WTPpage.updateEditorContent(
          "from " +
            lib +
            ` import *
from microbit import *

RobotContext.useBackground("` +
            background +
            `")
RobotContext.setStartPosition(` +
            pos +
            `)
delay(2000)
print("` +
            label +
            `:", irM.read_analog(), irM.read_digital())
print("` +
            lib +
            " " +
            label +
            ` done")`,
        );
        await WTPpage.startSimulator();
        await WTPpage.waitForOutput(lib + " " + label + " done");
        await WTPpage.checkOutputContains(expected);
      }
    }
  });
});
