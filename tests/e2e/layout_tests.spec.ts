import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

test.describe("Application", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await page.setViewportSize({ width: 800, height: 600 });
    testInfo.snapshotSuffix = "";
  });

  test("standard_layout", async ({ page }) => {
    await WTPpage.goto("?load_python=false&");
    await expect(WTPpage.page).toHaveScreenshot("standard_layout.png");
  });

  test("single_comp_layout", async ({ page }) => {
    await WTPpage.goto('?load_python=false&layout=["Editor"]');
    await expect(WTPpage.page).toHaveScreenshot("single_comp_layout.png");
  });

  test("nested_array_layout", async ({ page }) => {
    await WTPpage.goto(
      '?Wload_python=false&layout=[["Console","Canvas",["Editor","Editor"]],"Editor"]',
    );
    await expect(WTPpage.page).toHaveScreenshot("nested_array_layout.png");
  });

  test("nested_object_layout", async ({ page }) => {
    await WTPpage.goto(
      '?load_python=false&layout=[{"type":[{"size":20, "type":"Editor"},"Console",{"size":20, "type":"Editor"}],"size":20},"Canvas"]',
    );
    await expect(WTPpage.page).toHaveScreenshot("nested_object_layout.png");
  });
});
