import { test } from "@playwright/test";
import { WTPPage } from "./fixtures";

test.describe("multifile", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto("?lang=en");
  });

  test("single_file_os", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
import os
 
print(os.listdir('.'))
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutputContains(`main.py`);
  });

  test("multifile", async ({ page }) => {
    await WTPpage.goto(
      "/?code=NobwRAdghgtgpmAXGGUCWEB0AHAnmAGjABMoAXKJMNGbAewCcyACOgZwB0JmvsGMyACnaYANmjZliaBoIDkmOQEolYAL4Fw0eFRi5xAIxz4ipClS5dicAGbM9NgK4QAxoIBuUUY7hLEXZkDmDBdmAF5mAEYAoL4BQQ4UXGYnVzI0Om4KAGs4NmYoZk9vOGYAdwALNBcK4M5CIq8fJRjAuIghRLQWNgq6R1FiZgY4MkcGLIrS4p9g1xGoNjghg2TEgjmXFu4gkbGJxpLmAGpN9QBdIA",
    );
    await WTPpage.awaitPyodideReady();
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutputContains(`main.py`);
    await WTPpage.checkOutputContains(`mylib.py`);
  });
});
