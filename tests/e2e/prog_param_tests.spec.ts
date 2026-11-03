import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

/**
 * `?prog=<url>` is how external teaching sites (python-online.ch,
 * programmierkonzepte.ch, ...) link directly into WTP: it fetches a single
 * remote .py file and loads it as main.py. Every example link on those sites
 * depends on this still working.
 */
test.describe("prog= remote program link", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }) => {
    WTPpage = new WTPPage(page);
  });

  test("loads and runs a single remote .py file", async ({ page }) => {
    await page.route("https://example.test/TuEx.py", (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/plain",
        body: 'print("loaded from prog")\n',
      }),
    );

    await WTPpage.goto("?prog=https://example.test/TuEx.py");
    await WTPpage.awaitPyodideReady();
    await WTPpage.runCode();
    await WTPpage.waitForOutput("loaded from prog");
  });

  test("a failed fetch does not break app startup", async ({ page }) => {
    await page.route("https://example.test/missing.py", (route) =>
      route.fulfill({ status: 404, body: "not found" }),
    );

    await WTPpage.goto("?prog=https://example.test/missing.py");
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent('print("still alive")');
    await WTPpage.runCode();
    await WTPpage.waitForOutput("still alive");
  });
});
