import { test, expect } from "@playwright/test";
import { WTPPage } from "./fixtures";

test.describe("Application", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    // this is needed to omit the platform suffix so our testing pipelines work
    testInfo.snapshotSuffix = "";
  });

  test("isKeyPressed", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *
from time import sleep

sleep(1)

print(isKeyPressed('2'))
print(isKeyCodePressed(50))
`);
    await WTPpage.runCode();
    await page.waitForTimeout(500);
    await page.keyboard.down("2");
    await WTPpage.execDone();
    await WTPpage.checkOutput(`True
True
`);
  });
  test("isKeyNotPressed", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *
from time import sleep

sleep(1)

print(isKeyPressed('2'))
print(isKeyCodePressed(50))
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`False
False
`);
  });
});
