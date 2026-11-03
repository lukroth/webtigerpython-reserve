import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

export class WTPPage {
  private readonly editor: Locator;
  private readonly console: Locator;
  private readonly runButton: Locator;

  private readonly debugButton: Locator;
  private readonly stepButton: Locator;
  private readonly breakpointButton: Locator;

  private readonly settingsButton: Locator;
  private readonly shareButton: Locator;
  public readonly canvas: Locator;
  public readonly abortButton: Locator;

  constructor(public page: Page) {
    this.editor = page.getByTestId("editor").getByRole("textbox");
    this.console = page.getByTestId("console");
    this.runButton = page.getByTestId("runButton");
    this.debugButton = page.getByTestId("debugButton");
    this.stepButton = page.getByTestId("stepButton");
    this.breakpointButton = page.getByTestId("goToBreakpointButton");
    this.settingsButton = page.getByTestId("settingsButton");
    this.shareButton = page.getByTestId("shareButton");
    this.canvas = page.getByTestId("canvas");
    this.abortButton = page.getByTestId("abortButton");
  }

  async settings() {
    this.settingsButton.click();
  }

  /**
   * Opens the file tree sidebar if it isn't showing yet. The drawer keeps its
   * layout box while collapsed - the editor simply sits on top of it - so
   * isVisible() reports true either way; what actually distinguishes the two
   * is whether the root item is the element at its own centre point.
   */
  async openFileSidebar() {
    const treeIsReachable = () =>
      this.page.evaluate(() => {
        const el = document.querySelector(
          ".file-list .file-list-item.root-item",
        ) as HTMLElement | null;
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        const topMost = document.elementFromPoint(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
        );
        return !!topMost && el.contains(topMost);
      });

    // Something may still be animating over it (the settings drawer closing, a
    // toast), so give that a moment to settle first - concluding too early
    // that the sidebar is shut would toggle an open one closed.
    for (let attempt = 0; attempt < 10; attempt++) {
      if (await treeIsReachable()) {
        return;
      }
      await this.page.waitForTimeout(200);
    }
    await this.page
      .locator("button")
      .filter({ has: this.page.locator(".mdi-folder-outline") })
      .first()
      .click();
    await expect.poll(treeIsReachable, { timeout: 10000 }).toBe(true);
  }

  /**
   * Creates a file at the top level of the workspace and leaves it open in the
   * editor, so updateEditorContent() writes into it.
   */
  async createFile(name: string) {
    await this.openFileSidebar();
    const rootItem = this.page
      .locator(".file-list .file-list-item.root-item")
      .first();
    // The action buttons are revealed on hover and collapse again afterwards.
    await rootItem.hover();
    const actions = rootItem.locator(".directory-actions");
    await actions.waitFor({ state: "visible", timeout: 10000 });
    const expanded = actions.locator(".expanded-actions");
    if (!(await expanded.isVisible().catch(() => false))) {
      await actions.getByTestId("addFileOrDirectoryBtn").first().click();
      await expanded.waitFor({ state: "visible", timeout: 5000 });
    }
    await this.page.waitForTimeout(300);
    await actions.getByTestId("addFileBtn").click();

    const input = this.page.locator('input[type="text"][placeholder="new.py"]');
    await input.waitFor({ state: "visible", timeout: 5000 });
    await input.click().catch(() => input.focus());
    await this.page.keyboard.type(name);
    await this.page.keyboard.press("Enter");
    await input.waitFor({ state: "hidden", timeout: 5000 });
    // The tree renders each path segment as its own node, so a nested path
    // like "lib/helper.py" never appears verbatim - match the file name.
    await expect(this.page.locator(".file-list")).toContainText(
      name.split("/").pop()!,
    );
    await this.page.waitForTimeout(300);
  }

  /**
   * Creates a file inside an existing folder, through that folder's own row in
   * the tree. The create dialogs take one plain name, so a nested item is made
   * where it belongs rather than by typing "lib/helper.py".
   */
  async createFileIn(folderName: string, fileName: string) {
    const actions = await this.expandItemActions(folderName);
    await actions.getByTestId("addFileBtn").click();
    const input = this.page.locator('input[type="text"][placeholder="new.py"]');
    await input.waitFor({ state: "visible", timeout: 5000 });
    await input.click().catch(() => input.focus());
    await this.page.keyboard.type(fileName);
    await this.page.keyboard.press("Enter");
    await input.waitFor({ state: "hidden", timeout: 5000 });
    await expect(this.page.locator(".file-list")).toContainText(fileName);
    await this.page.waitForTimeout(300);
  }

  /** Same as createFileIn(), for a folder inside a folder. */
  async createDirectoryIn(folderName: string, dirName: string) {
    const actions = await this.expandItemActions(folderName);
    await actions.getByTestId("addFolderBtn").click();
    const input = this.page.locator('input[type="text"][placeholder="newdir"]');
    await input.waitFor({ state: "visible", timeout: 5000 });
    await input.click().catch(() => input.focus());
    await this.page.keyboard.type(dirName);
    await this.page.keyboard.press("Enter");
    await input.waitFor({ state: "hidden", timeout: 5000 });
    await expect(this.page.locator(".file-list")).toContainText(dirName);
    await this.page.waitForTimeout(300);
  }

  /** Hover-reveals and expands the action buttons on a named tree row. */
  private async expandItemActions(itemName: string) {
    await this.openFileSidebar();
    const row = this.page
      .locator(".file-list .file-list-item")
      .filter({ hasText: itemName })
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
    await this.page.waitForTimeout(300);
    return actions;
  }

  /**
   * Creates a folder at the top level of the workspace.
   *
   * Driven through the tree rather than fs_main: CI serves the built app,
   * where the /src/... module paths only a dev server exposes do not exist.
   */
  async createDirectory(name: string) {
    const actions = await this.expandRootActions();
    await actions.getByTestId("addFolderBtn").click();
    const input = this.page.locator('input[type="text"][placeholder="newdir"]');
    await input.waitFor({ state: "visible", timeout: 5000 });
    await input.click().catch(() => input.focus());
    await this.page.keyboard.type(name);
    await this.page.keyboard.press("Enter");
    await input.waitFor({ state: "hidden", timeout: 5000 });
    await expect(this.page.locator(".file-list")).toContainText(
      name.split("/").pop()!,
    );
    await this.page.waitForTimeout(300);
  }

  /**
   * Uploads a file into the workspace through the real file picker. The only
   * prod-safe way to get binary content in, since the tree's "add file" only
   * creates empty text files.
   */
  async uploadFile(name: string, content: Buffer, mimeType = "text/plain") {
    const chooserPromise = this.page.waitForEvent("filechooser", {
      timeout: 10000,
    });
    const actions = await this.expandRootActions();
    await actions.getByTestId("uploadFilesBtn").click();
    const chooser = await chooserPromise;
    await chooser.setFiles({ name, mimeType, buffer: content });
    await expect(this.page.locator(".file-list")).toContainText(name, {
      timeout: 10000,
    });
    await this.page.waitForTimeout(500);
  }

  /** Deletes a workspace file through its context menu. */
  async deleteFile(name: string) {
    await this.openFileSidebar();
    await this.clickContextMenuItem(
      name,
      this.page.getByText("Delete", { exact: true }).first(),
    );
    await expect(this.page.locator(".file-list")).not.toContainText(name, {
      timeout: 10000,
    });
  }

  /**
   * Right-clicks a file in the tree and clicks an entry in its context menu.
   *
   * The whole sequence is retried rather than just the click: the tree
   * re-renders on workspace changes and takes the open menu with it, so a
   * located entry can detach mid-click. Playwright would then retry against
   * the stale element until the test timeout - two minutes of nothing.
   */
  async clickContextMenuItem(fileName: string, item: Locator) {
    await expect(async () => {
      await this.page
        .locator(".file-list")
        .getByText(fileName, { exact: true })
        .click({ button: "right", timeout: 5000 });
      await item.click({ timeout: 5000 });
    }).toPass({ timeout: 30000 });
  }

  /** Shared setup for the tree's hover-revealed root action buttons. */
  private async expandRootActions() {
    await this.openFileSidebar();
    const rootItem = this.page
      .locator(".file-list .file-list-item.root-item")
      .first();
    await rootItem.hover();
    const actions = rootItem.locator(".directory-actions");
    await actions.waitFor({ state: "visible", timeout: 10000 });
    const expanded = actions.locator(".expanded-actions");
    if (!(await expanded.isVisible().catch(() => false))) {
      await actions.getByTestId("addFileOrDirectoryBtn").first().click();
      await expanded.waitFor({ state: "visible", timeout: 5000 });
    }
    await this.page.waitForTimeout(300);
    return actions;
  }

  /** Opens an existing workspace file in the editor. */
  async openFile(name: string) {
    await this.openFileSidebar();
    await this.page
      .locator(".file-list")
      .getByText(name, { exact: true })
      .click();
    await this.page.waitForTimeout(300);
  }

  async shareCode() {
    await this.shareButton.click();
  }

  async saveFile() {
    await this.page.getByTestId("saveFile").click();
  }

  async writeTextInput(text: string) {
    await this.page
      .getByTestId("textInputField")
      .getByRole("textbox")
      .fill(text);
    await this.page.keyboard.press("Enter");
  }

  alertContainer(): Locator {
    return this.page.getByTestId("alertContainer");
  }

  async goto(url: string = "") {
    await this.page.goto(url);
    await this.declineCookieBanner();
  }

  /**
   * Turns on experimental features the same way a developer does: by calling
   * experimental() from the console. The flag is reactive, so anything gated
   * on it appears without a reload. Call after goto().
   */
  async enableExperimentalFeatures() {
    await this.page.waitForFunction(
      () => typeof (window as any).experimental === "function",
      null,
      { timeout: 15000 },
    );
    await this.page.evaluate(() => (window as any).experimental());
  }

  /**
   * This changes the position of the canvas so toast messages are not blocking the view
   */
  async canvasBelow() {
    await this.page.goto(
      "?layout=%5B%22Editor%22%2C%5B%22Console%22%2C%22Canvas%22%5D%5D",
    );
  }

  async updateEditorContent(code: string) {
    await this.editor.clear({ force: true });
    await this.editor.fill(code, { force: true });
  }

  async runCode() {
    // A Vuetify overlay scrim - the Pyodide loading alert fading out, a
    // tooltip dismissing - can still be covering the button and swallows the
    // click. Non-fatal: if no scrim is present this resolves immediately, and
    // if one never clears the click below fails with its own clearer error.
    await this.page
      .locator(".v-overlay__scrim")
      .first()
      .waitFor({ state: "detached", timeout: 5000 })
      .catch(() => {});
    await this.runButton.click({ timeout: 3000 });
  }

  async abortCode() {
    await this.abortButton.click({ timeout: 3000 });
  }

  async waitUntilIdle() {
    await expect(this.runButton).not.toHaveClass(/v-btn--loading/, {
      timeout: 180000,
    });
  }

  async startDebugger() {
    await this.debugButton.click({ timeout: 3000 });
    await this.execDone();
  }

  async debuggerSteps(counter: number) {
    for (let i = 0; i < counter; i++) {
      await this.stepButton.click({ timeout: 3000 });
      await this.execDone();
    }
  }

  async nextBreakpoint() {
    await this.breakpointButton.click({ timeout: 3000 });
  }

  async execDone() {
    await this.page.waitForTimeout(100);
    await expect(this.page.getByTestId("codeRunning")).toHaveCount(0, {
      timeout: 180000,
    });
  }

  /**
   * Waits until the canvas stops changing.
   *
   * execDone() only tells us the Python program finished. Anything it kicked
   * off asynchronously - notably image(), which starts a fetch and decode the
   * interpreter does not wait for - can still be in flight, so a screenshot
   * taken right after execDone() may catch a canvas the image has not landed
   * on yet.
   */
  async awaitCanvasStable(timeout = 30000) {
    const start = Date.now();
    let previous: Buffer | null = null;
    let stableCount = 0;

    while (Date.now() - start < timeout) {
      const shot = await this.canvas.screenshot();
      if (previous && shot.equals(previous)) {
        // two identical samples in a row means nothing is still being painted
        if (++stableCount >= 2) return;
      } else {
        stableCount = 0;
      }
      previous = shot;
      await this.page.waitForTimeout(250);
    }
    throw new Error(`canvas still changing after ${timeout}ms`);
  }

  /**
   * Other open files stay mounted (hidden) once more than one has been
   * opened, so getByTestId("editor") alone can match several - scope to the
   * visible one.
   */
  async toggleBreakpoint(number: number) {
    await this.page
      .locator('[data-testid="editor"]:visible')
      .locator("div")
      .filter({ hasText: "⬤" })
      .nth(3)
      .click({ position: { x: 5, y: 22 * number } });
  }

  async awaitPyodideReady() {
    await expect
      .poll(() => this.alertContainer().evaluate((el) => el.children.length), {
        timeout: 120000,
      })
      .toBe(0);
    await this.waitUntilIdle();
  }

  async checkOutput(outputText: string) {
    await expect(this.console).toHaveText(outputText);
  }

  async waitForOutput(outputText: string) {
    await expect(this.console).toContainText(outputText, { timeout: 180000 });
  }

  async checkOutputContains(outputText: string, options = {}) {
    await expect(this.console).toContainText(outputText, options);
  }

  async getConsoleOutput() {
    return this.console.textContent();
  }

  async declineCookieBanner() {
    let decline = this.page.getByTestId("consentDeny");
    if (await decline.isVisible()) {
      await decline.click();
    }
  }

  async activateSimulator() {
    const outputText = await this.console.textContent();
    this.updateEditorContent(" ");

    await this.page
      .locator('iframe[title="WTP"]')
      .contentFrame()
      .getByRole("button", { name: "Start simulator" })
      .click();
    await this.page.waitForTimeout(500);
    this.updateEditorContent(outputText);
  }

  async startSimulator() {
    await this.page.getByTestId("startSimulatorBtn").click();
  }
}
