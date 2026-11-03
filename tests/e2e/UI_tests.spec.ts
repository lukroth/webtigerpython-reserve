import { test, expect } from "@playwright/test";
import { WTPPage } from "./fixtures";

test.describe("UI_test", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
  });

  test("alert", async ({ page }) => {
    await WTPpage.shareCode();
    await page.waitForTimeout(500);
    expect(
      await WTPpage.alertContainer().evaluate((el) => el.children.length),
    ).toBeGreaterThan(0);
  });

  test("tooltip", async ({ page }) => {
    await WTPpage.updateEditorContent(
      "i[0]\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n",
    );
    await WTPpage.awaitPyodideReady();
    await WTPpage.runCode();
    await WTPpage.page.textContent(".cm-tooltip-cursor", { timeout: 10000 });
  });

  test("tooltipTPParser", async ({ page }) => {
    await WTPpage.updateEditorContent("i0]");
    await WTPpage.awaitPyodideReady();
    await WTPpage.runCode();
    await WTPpage.page.textContent(".cm-tooltip-cursor", { timeout: 10000 });
  });

  test("text_input", async ({ page }) => {
    await WTPpage.settings();
    await WTPpage.saveFile();
    await WTPpage.writeTextInput("test");
  });

  // Smallest possible share round trip - single text file, via the clipboard.
  // The format itself (folders, binary, payload shape) is covered by
  // share_link_tests.spec.ts.
  test("codeshare", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "This test is chrome-only");
    await WTPpage.updateEditorContent(`print("Hello World!")`);
    await WTPpage.shareCode();
    let clipboard = await page.evaluate("navigator.clipboard.readText()");
    await page.goto(clipboard as string);
    await expect(page.getByTestId("editor").getByRole("textbox")).toHaveText(
      `print("Hello World!")`,
    );
  });

  test("tutorial_tooltip", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

forward(100)
      `);
    let el = WTPpage.page.getByText("forward").first();
    let box = await el.boundingBox();
    await WTPpage.page.keyboard.down("Control");
    WTPpage.page.mouse.move(box!.x + 20, box!.y + box!.height / 2);
    await page.waitForTimeout(10000);
    await expect(WTPpage.page.getByTestId("hoverToolTip")).toContainText(
      "forward(",
    );
  });

  test("tutorial_open", async ({ page }) => {
    await WTPpage.updateEditorContent(`
from gturtle import *

clearScreen
      `);
    let el = WTPpage.page.getByText("clearScreen").first();
    let box = await el.boundingBox();
    await page.waitForTimeout(1000);
    await WTPpage.page.mouse.click(box!.x + 20, box!.y + box!.height / 2);
    await WTPpage.page.keyboard.down("Control");
    await WTPpage.page.mouse.click(box!.x + 20, box!.y + box!.height / 2);
    await page.waitForTimeout(1000);
    await expect(WTPpage.page.getByTestId("tutorialPage")).toContainText(
      "clearScreen(",
    );
  });
});
