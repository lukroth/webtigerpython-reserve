import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

/**
 * The micro:bit and Calliope mini run MicroPython on a flat filesystem - no
 * directories, text files only - so the workspace has to be adapted before one
 * of them can be selected. These tests cover that gate: what the confirmation
 * offers, that cancelling really is a no-op, and that the restriction stays
 * enforced afterwards.
 */
test.describe("Flat filesystem devices", () => {
  let WTPpage: WTPPage;

  test.setTimeout(100000);

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 1000, height: 700 });
    testInfo.snapshotSuffix = "";
    await openFileSystemSidebar(page);
  });

  //#region helpers

  async function openFileSystemSidebar(page: any) {
    const folderButton = page
      .locator("button")
      .filter({ has: page.locator(".mdi-folder-outline") })
      .first();
    if (await folderButton.isVisible({ timeout: 10000 }).catch(() => false)) {
      await folderButton.click();
    }
    await page
      .locator(".file-list .file-list-item.root-item")
      .first()
      .waitFor({ state: "visible", timeout: 10000 });
  }

  async function expandRootActions(page: any) {
    const rootItem = page
      .locator(".file-list .file-list-item.root-item")
      .first();
    await rootItem.waitFor({ state: "visible", timeout: 10000 });
    // The action buttons are revealed on hover and collapse again once the
    // pointer leaves, so re-hover before every use.
    await rootItem.hover();
    const actions = rootItem.locator(".directory-actions");
    await actions.waitFor({ state: "visible", timeout: 10000 });

    const expanded = actions.locator(".expanded-actions");
    if (!(await expanded.isVisible().catch(() => false))) {
      await actions.getByTestId("addFileOrDirectoryBtn").first().click();
      await expanded.waitFor({ state: "visible", timeout: 5000 });
    }
    // The reveal animates, and the tree re-renders after each creation - both
    // detach the buttons mid-click if we go straight at them.
    await page.waitForTimeout(300);
    return actions;
  }

  async function typeIntoDialog(page: any, placeholder: string, text: string) {
    const input = page.locator(
      `input[type="text"][placeholder="${placeholder}"]`,
    );
    await input.waitFor({ state: "visible", timeout: 5000 });
    await input.click().catch(() => input.focus());
    await page.keyboard.type(text);
    await page.keyboard.press("Enter");
    await input.waitFor({ state: "hidden", timeout: 5000 });
  }

  async function createDirectory(page: any, name: string) {
    const actions = await expandRootActions(page);
    await actions.getByTestId("addFolderBtn").click();
    await typeIntoDialog(page, "newdir", name);
    // Wait for the tree to reflect it before touching the tree again.
    await expect(fileTree(page)).toContainText(name.split("/").pop()!);
  }

  /**
   * Creates a file inside an existing folder, through that folder's own row.
   * The create dialog takes one plain name, never a path.
   */
  async function createFileIn(page: any, folder: string, name: string) {
    const row = page
      .locator(".file-list .file-list-item")
      .filter({ hasText: folder })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.hover();
    const actions = row.locator(".directory-actions");
    await actions.waitFor({ state: "visible", timeout: 10000 });
    const expanded = actions.locator(".expanded-actions");
    if (!(await expanded.isVisible().catch(() => false))) {
      await actions.getByTestId("addFileOrDirectoryBtn").first().click();
      await expanded.waitFor({ state: "visible", timeout: 5000 });
    }
    await page.waitForTimeout(300);
    await actions.getByTestId("addFileBtn").click();
    await typeIntoDialog(page, "new.py", name);
    await expect(fileTree(page)).toContainText(name);
  }

  /** Creates a file at the top level. */
  async function createFile(page: any, name: string) {
    const actions = await expandRootActions(page);
    await actions.getByTestId("addFileBtn").click();
    await typeIntoDialog(page, "new.py", name);
    await expect(fileTree(page)).toContainText(name.split("/").pop()!);
  }

  /** Toast alerts overlay the top bar, so let them expire before clicking it. */
  async function waitForAlertsToClear(page: any) {
    await expect
      .poll(
        async () =>
          WTPpage.alertContainer().evaluate(
            (el: Element) => el.children.length,
          ),
        { timeout: 15000 },
      )
      .toBe(0);
  }

  /**
   * Picks a device from the settings drawer's dropdown. Leaves the drawer open
   * - callers that need the file tree afterwards must closeSettings() first,
   * since the drawer covers it.
   */
  async function selectDevice(page: any, deviceName: string) {
    await waitForAlertsToClear(page);
    await page.getByTestId("settingsButton").click();
    const select = page.getByTestId("deviceSelect");
    await select.waitFor({ state: "visible", timeout: 10000 });
    await select.click();
    await page
      .locator(".v-overlay .v-list-item")
      .filter({ hasText: deviceName })
      .first()
      .click();
  }

  /** Toggles the settings drawer shut via the same button that opened it. */
  async function closeSettings(page: any) {
    await page.getByTestId("settingsButton").click();
    await page
      .getByTestId("deviceSelect")
      .waitFor({ state: "hidden", timeout: 10000 });
  }

  function confirmDialog(page: any) {
    return page.locator("#text-input-accept");
  }

  function cancelDialog(page: any) {
    return page.locator("#text-input-deny");
  }

  function fileTree(page: any) {
    return page.locator(".file-list");
  }

  async function openContextMenu(page: any, fileName: string) {
    await fileTree(page)
      .getByText(fileName, { exact: true })
      .click({ button: "right" });
  }

  async function setAsRunFile(page: any, fileName: string) {
    await openContextMenu(page, fileName);
    const option = page.getByText("Set as Run File");
    await option.waitFor({ state: "visible", timeout: 5000 });
    await option.click();
    await page.waitForTimeout(300);
  }

  /** The tree marks the active run file with .run-file-name. */
  function runFileEntry(page: any, fileName: string) {
    return fileTree(page)
      .locator(".run-file-name")
      .filter({ hasText: fileName });
  }

  //#endregion

  test("switching to micro:bit offers to flatten folders", async ({ page }) => {
    await createDirectory(page, "lib");
    await createFileIn(page, "lib", "helper.py");

    await selectDevice(page, "micro:bit");

    const details = page.getByTestId("inputDialogDetails");
    await expect(details).toBeVisible({ timeout: 10000 });
    // The move is spelled out explicitly, source and destination.
    await expect(details).toContainText("lib/helper.py");
    await expect(details).toContainText("helper.py");
  });

  test("confirming flattens the workspace and switches device", async ({
    page,
  }) => {
    await createDirectory(page, "lib");
    await createFileIn(page, "lib", "helper.py");

    await selectDevice(page, "micro:bit");
    await confirmDialog(page).click();
    // Assert the device while the drawer is still open - the select only
    // exists as long as the drawer is rendered.
    await expect(page.getByTestId("deviceSelect")).toContainText("micro:bit");
    await closeSettings(page);

    // helper.py survives at the top level - the point of flattening rather
    // than deleting is that "import helper" keeps working.
    await expect(fileTree(page)).toContainText("helper.py");
    await expect(fileTree(page)).not.toContainText("lib");
  });

  test("cancelling leaves both the workspace and the device untouched", async ({
    page,
  }) => {
    await createDirectory(page, "lib");
    await createFileIn(page, "lib", "helper.py");

    await selectDevice(page, "micro:bit");
    await cancelDialog(page).click();
    await expect(page.getByTestId("deviceSelect")).not.toContainText(
      "micro:bit",
    );
    await closeSettings(page);

    // Nothing moved, nothing deleted, and we are still on the previous device.
    await expect(fileTree(page)).toContainText("lib");
  });

  test("an already flat workspace switches without a prompt", async ({
    page,
  }) => {
    await createFile(page, "helper.py");

    await selectDevice(page, "micro:bit");

    await expect(page.getByTestId("inputDialogDetails")).toHaveCount(0);
    await expect(page.getByTestId("deviceSelect")).toContainText("micro:bit");
  });

  test("colliding names block the switch instead of being renamed", async ({
    page,
  }) => {
    // Two different modules that would both become "util.py". Renaming one
    // wouldn't fix the imports pointing at them, so this is refused outright.
    await createFile(page, "util.py");
    await createDirectory(page, "lib");
    await createFileIn(page, "lib", "util.py");

    await selectDevice(page, "micro:bit");

    await expect(WTPpage.alertContainer()).toContainText("util.py", {
      timeout: 10000,
    });
    await expect(page.getByTestId("deviceSelect")).not.toContainText(
      "micro:bit",
    );
    await closeSettings(page);
    // The workspace is left exactly as it was for the user to resolve.
    await expect(fileTree(page)).toContainText("lib");
  });

  test("folders cannot be created while micro:bit is selected", async ({
    page,
  }) => {
    await selectDevice(page, "micro:bit");
    await expect(page.getByTestId("deviceSelect")).toContainText("micro:bit");
    await closeSettings(page);

    const actions = await expandRootActions(page);
    await actions.getByTestId("addFolderBtn").click();

    // No name dialog appears - the action is refused with an explanation.
    await expect(
      page.locator('input[type="text"][placeholder="newdir"]'),
    ).toHaveCount(0);
    await expect(WTPpage.alertContainer()).toContainText("Folders", {
      timeout: 10000,
    });
  });

  test("the run file is forced to main.py and cannot be changed", async ({
    page,
  }) => {
    await createFile(page, "main.py");
    await createFile(page, "other.py");

    // Pick a different run file while no device restricts it.
    await setAsRunFile(page, "other.py");
    await expect(runFileEntry(page, "other.py")).toBeVisible();

    await selectDevice(page, "micro:bit");
    await closeSettings(page);

    // Selecting the device moves it back to main.py...
    await expect(runFileEntry(page, "main.py")).toBeVisible();
    // ...and the option to change it is no longer offered at all.
    await openContextMenu(page, "other.py");
    await expect(page.locator(".run-file-item")).toHaveCount(0);
  });

  // The Calliope mini 1/2 has no filesystem - it takes a single appended
  // script - so helper files have to be inlined into the program. That
  // reproduces "from x import *" and nothing else, and the mismatch is caught
  // at export rather than as an ImportError on the board.
  test("exporting to Calliope 1/2 refuses an import it cannot inline", async ({
    page,
  }) => {
    // The simulator pane leaves no room for the file tree at the default size.
    await page.setViewportSize({ width: 1400, height: 900 });
    await selectDevice(page, "Calliope mini 1/2");
    await closeSettings(page);

    await WTPpage.createFile("greet.py");
    await WTPpage.updateEditorContent('def hello():\n    print("hi")\n');
    await WTPpage.openFile("main.py");
    await WTPpage.updateEditorContent("import greet\n\ngreet.hello()\n");

    await page.locator("button:has(.mdi-export)").first().click();

    // Names the offending line, and no filename dialog appears.
    await expect(WTPpage.alertContainer()).toContainText("import greet", {
      timeout: 10000,
    });
    await expect(
      page.locator('input[type="text"][placeholder="micro_bit.hex"]'),
    ).toHaveCount(0);
  });

  test("exporting to Calliope 1/2 accepts a star import", async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await selectDevice(page, "Calliope mini 1/2");
    await closeSettings(page);

    await WTPpage.createFile("greet.py");
    await WTPpage.updateEditorContent('def hello():\n    print("hi")\n');
    await WTPpage.openFile("main.py");
    await WTPpage.updateEditorContent("from greet import *\n\nhello()\n");

    await page.locator("button:has(.mdi-export)").first().click();

    // Got past validation - the export asks where to save.
    await expect(
      page.locator('input[type="text"][placeholder="micro_bit.hex"]'),
    ).toBeVisible({ timeout: 10000 });
  });

  test("switching back to no device allows folders again", async ({ page }) => {
    await selectDevice(page, "micro:bit");
    await expect(page.getByTestId("deviceSelect")).toContainText("micro:bit");
    await closeSettings(page);

    await selectDevice(page, "-");
    await closeSettings(page);
    await createDirectory(page, "lib");
    await expect(fileTree(page)).toContainText("lib");
  });
});
