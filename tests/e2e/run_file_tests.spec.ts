import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

/**
 * The run file is optional. With none set - the default - the run button runs
 * whatever file is open, which is what a beginner expects and needs no concept
 * to learn. Pinning one is opt-in, and is shown by a ring around the button so
 * it is visible that it no longer follows the editor.
 */
test.describe("run file", () => {
  let WTPpage: WTPPage;

  test.setTimeout(120000);

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 1400, height: 900 });
    testInfo.snapshotSuffix = "";
    await WTPpage.awaitPyodideReady();
  });

  function runButton(page: any) {
    return page.getByTestId("runButton");
  }

  async function rightClickFile(page: any, name: string) {
    await page
      .locator(".file-list")
      .getByText(name, { exact: true })
      .click({ button: "right" });
  }

  async function pinRunFile(page: any, name: string) {
    await WTPpage.clickContextMenuItem(name, page.getByText("Set as Run File"));
    await expect(runButton(page)).toHaveAttribute("data-run-file", name);
  }

  async function unpinRunFile(page: any, name: string) {
    await WTPpage.clickContextMenuItem(name, page.getByTestId("unsetRunFile"));
    await expect(runButton(page)).toHaveAttribute("data-run-file", "");
  }

  /** Picks a device from the settings drawer's dropdown, then closes the drawer. */
  async function selectDevice(page: any, deviceName: string) {
    await page.getByTestId("settingsButton").click();
    const select = page.getByTestId("deviceSelect");
    await select.waitFor({ state: "visible", timeout: 10000 });
    await select.click();
    await page
      .locator(".v-overlay .v-list-item")
      .filter({ hasText: deviceName })
      .first()
      .click();
    await page.getByTestId("settingsButton").click();
    await select.waitFor({ state: "hidden", timeout: 10000 });
  }

  test("with no run file the open file is what runs", async ({ page }) => {
    await expect(runButton(page)).toHaveAttribute("data-run-file", "");
    await expect(runButton(page)).not.toHaveClass(/run-file-pinned/);

    await WTPpage.updateEditorContent("print('ran main')\n");
    await WTPpage.runCode();
    await WTPpage.waitForOutput("ran main");
  });

  test("a pinned run file runs instead of the open file, and is ringed", async ({
    page,
  }) => {
    await WTPpage.createFile("other.py");
    await WTPpage.updateEditorContent("print('ran other')\n");
    await page.waitForTimeout(1000);
    await pinRunFile(page, "other.py");

    // The ring is the only signal that the button no longer follows the editor.
    await expect(runButton(page)).toHaveClass(/run-file-pinned/);

    await WTPpage.openFile("main.py");
    await WTPpage.updateEditorContent("print('ran main')\n");
    await WTPpage.runCode();
    await WTPpage.waitForOutput("ran other");
  });

  test("the run file can be unset again from its context menu", async ({
    page,
  }) => {
    await WTPpage.createFile("other.py");
    await WTPpage.updateEditorContent("print('ran other')\n");
    await page.waitForTimeout(1000);
    await pinRunFile(page, "other.py");

    await unpinRunFile(page, "other.py");
    await expect(runButton(page)).not.toHaveClass(/run-file-pinned/);

    // Back to following the editor.
    await WTPpage.openFile("main.py");
    await WTPpage.updateEditorContent("print('ran main')\n");
    await WTPpage.runCode();
    await WTPpage.waitForOutput("ran main");
  });

  test("unsetting is only offered on the pinned file", async ({ page }) => {
    await WTPpage.createFile("other.py");
    await page.waitForTimeout(1000);

    await rightClickFile(page, "other.py");
    await expect(page.getByTestId("unsetRunFile")).toHaveCount(0);
    await page.keyboard.press("Escape");

    await pinRunFile(page, "other.py");

    await rightClickFile(page, "other.py");
    await expect(page.getByTestId("unsetRunFile")).toBeVisible();
    // The two are mutually exclusive - offering "set" on the file that is
    // already the run file is just noise.
    await expect(page.getByText("Set as Run File")).toHaveCount(0);
    await page.keyboard.press("Escape");

    await rightClickFile(page, "main.py");
    await expect(page.getByTestId("unsetRunFile")).toHaveCount(0);
  });

  test("both a pinned run file and having none survive a reload", async ({
    page,
  }) => {
    // The state most at risk: "none" used to be treated as "not chosen yet"
    // and repaired on the next workspace change, so a deselect would not stick.
    //
    // Uses main.py rather than a new file on purpose - the run file lives in
    // sessionStorage and survives a reload immediately, while a new file needs
    // the file worker's IndexedDB debounce first. Mixing the two would be
    // testing workspace persistence (already covered in file_system_tests).
    await WTPpage.openFileSidebar();
    await pinRunFile(page, "main.py");

    await page.reload();
    await WTPpage.openFileSidebar();
    await expect(runButton(page)).toHaveAttribute("data-run-file", "main.py");
    await expect(runButton(page)).toHaveClass(/run-file-pinned/);

    await unpinRunFile(page, "main.py");

    await page.reload();
    await WTPpage.openFileSidebar();
    // Still none - nothing has quietly picked one back up.
    await expect(runButton(page)).toHaveAttribute("data-run-file", "");
    await expect(runButton(page)).not.toHaveClass(/run-file-pinned/);
  });

  test("on the micro:bit main.py is shown as the run target, without being pinned", async ({
    page,
  }) => {
    // MicroPython always boots main.py, so the tree highlights it as what will
    // run (flatFilesystem.ts) - but this is a derived display/execution value
    // (codeStore's pinnedRunFile), not a real pin: it must not write to the
    // actual run-file state, so there is nothing to undo on switching away.
    await WTPpage.goto("?device=micro%3Abit");
    await WTPpage.openFileSidebar();

    await expect(page.locator(".file-list .run-file-name")).toContainText(
      "main.py",
    );
    expect(await page.evaluate(() => sessionStorage.getItem("runFile"))).toBe(
      null,
    );

    // Neither pinning nor unpinning is offered - it is not a choice here.
    await rightClickFile(page, "main.py");
    await expect(page.getByTestId("unsetRunFile")).toHaveCount(0);
    await expect(page.getByText("Set as Run File")).toHaveCount(0);
  });

  test("switching away from the micro:bit leaves no run-file pin behind", async ({
    page,
  }) => {
    // The main.py highlight while on a micro:bit/Calliope is a derived
    // display value, never a real pin - so switching back to no device must
    // not leave anything that looks like a pin the user set.
    await expect(runButton(page)).toHaveAttribute("data-run-file", "");

    await selectDevice(page, "micro:bit");
    await WTPpage.openFileSidebar();
    await expect(page.locator(".file-list .run-file-name")).toContainText(
      "main.py",
    );
    expect(await page.evaluate(() => sessionStorage.getItem("runFile"))).toBe(
      null,
    );

    await selectDevice(page, "-");
    await expect(runButton(page)).toHaveAttribute("data-run-file", "");
    await expect(runButton(page)).not.toHaveClass(/run-file-pinned/);
    await expect(page.locator(".file-list .run-file-name")).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem("runFile"))).toBe(
      null,
    );
  });

  test("deleting the pinned file falls back to the open file", async ({
    page,
  }) => {
    // The run file must not be silently reassigned to some other file - it
    // clears, so the button goes back to following the editor.
    await WTPpage.createFile("other.py");
    await WTPpage.updateEditorContent("print('ran other')\n");
    await page.waitForTimeout(1000);
    await pinRunFile(page, "other.py");

    await WTPpage.deleteFile("other.py");
    await expect(runButton(page)).toHaveAttribute("data-run-file", "", {
      timeout: 10000,
    });

    await WTPpage.openFile("main.py");
    await WTPpage.updateEditorContent("print('ran main')\n");
    await WTPpage.runCode();
    await WTPpage.waitForOutput("ran main");
  });
});
