import { test, expect } from "@playwright/test";
import { WTPPage } from "./fixtures";

test.describe("Application", () => {
  let WTPpage;

  test.beforeEach(async ({ page }) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
  });

  test("site", async ({ page }) => {});

  test("pyodide", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    //write to console
    await WTPpage.updateEditorContent('print("test")');
    //run python
    await WTPpage.runCode();
    //check if output is correct
    await WTPpage.checkOutput("test");
  });
});
