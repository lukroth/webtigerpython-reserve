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
    await this.runButton.click({ timeout: 3000 });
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
    await expect(this.page.getByTestId("codeRunning")).toHaveCount(0, {
      timeout: 180000,
    });
  }

  async toggleBreakpoint(number: number) {
    await this.page
      .getByTestId("editor")
      .locator("div")
      .filter({ hasText: "⬤" })
      .nth(3)
      .click({ position: { x: 5, y: 22 * number } });
  }

  async awaitPyodideReady() {
    while (true) {
      const childrenCount = await this.alertContainer().evaluate(
        (el) => el.children.length,
      );
      if (childrenCount === 0) {
        break;
      }
      await this.page.waitForTimeout(2000);
    }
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
    await this.page
      .locator('iframe[title="WTP"]')
      .contentFrame()
      .getByRole("button", { name: "Start simulator" })
      .click();
    await this.page.waitForTimeout(500);
  }

  async startSimulator() {
    await this.page.getByTestId("startSimulatorBtn").click();
  }
}
