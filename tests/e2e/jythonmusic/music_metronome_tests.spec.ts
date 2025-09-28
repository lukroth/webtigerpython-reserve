import { test, expect } from "@playwright/test";
import { WTPPage } from "../fixtures";

test.describe("Application", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    testInfo.snapshotSuffix = "";
  });

  test("metronome tick count", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *
  `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.updateEditorContent(`
from music import *

# turn on console tick messages
metr = Metronome()
metr.show()
# start the metronome (60 -> 1 s per QN tick)
metr.start()

import time
# 2.5 secs corresponds to 3 ticks
time.sleep(2.5)

metr.stop()
  `);
    await WTPpage.runCode();
    await WTPpage.execDone();

    const output = await WTPpage.getConsoleOutput();

    const ticks = (output!.match(/Metronome tick:/g) || []).length;

    expect(ticks).toBe(3);
  });
});
