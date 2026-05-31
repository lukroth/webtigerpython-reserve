import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

let microbitLibraries = ["mbrobot", "mbrobot_plusV2", "mbrobot_plusV3"];
let calliopelibraries = ["callibot", "callimk2"];

test.describe("Application", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto("?lang=en");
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
    await expect(WTPpage.canvas).toHaveScreenshot("playground2.png");
  });

  test("load libraries", async ({ page }) => {
    await WTPpage.goto("?device=micro:bit");
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();

    for (const lib of microbitLibraries) {
      await WTPpage.updateEditorContent(
        "from " + lib + " import *\nprint('Load test')",
      );
      await WTPpage.startSimulator();
      await page.waitForTimeout(500);
      expect(WTPpage.canvas).toHaveScreenshot(lib + "Load.png");
      WTPpage.checkOutput("Load test");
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

      expect(WTPpage.canvas).toHaveScreenshot(lib + "Move.png");
    }
  });

  test("mbrobot getDistance test", async ({ page }) => {
    let distances = {
      mbrobot: "89",
      mbrobot_plusV2: "89",
      mbrobot_plusV3: "100",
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
        "from " +
          lib +
          ` import *
from microbit import * 

r = irRight.read_digital()
print("right: ",r)
l = irLeft.read_digital()
print("left: ", l)`,
      );
      await WTPpage.startSimulator();
      await page.waitForTimeout(2000);
      await WTPpage.checkOutput(`right:  1
left:  0
  `);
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
      expect(WTPpage.canvas).toHaveScreenshot(lib + "LED.png");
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
    for (const lib of microbitLibraries) {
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
      expect(WTPpage.canvas).toHaveScreenshot(lib + "underglow.png");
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
      expect(WTPpage.canvas).toHaveScreenshot(lib + "speed.png");
    }
  });
  test("mbrobots RGB/LED consistency test", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await WTPpage.goto(
      "?device=micro:bit&playground=N4IgygLghgThBCB7AHiAXAbQIwE4DsAdABwCseOALAGwDMeeNATAAw40A0jFOBOf-dZkSxZGRdswC67EAAcANlACeAcxiIArgDsAJmACWALwCm6DCWbN2FqQF8gA",
    );
    await WTPpage.activateSimulator();
    await WTPpage.awaitPyodideReady();
    for (const lib of microbitLibraries) {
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
      expect(WTPpage.canvas).toHaveScreenshot(lib + "rgb-led.png");
    }
  });
});
