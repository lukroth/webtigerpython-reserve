import { expect, test } from "@playwright/test";
import LZString from "lz-string";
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

  test("multifile from a legacy code= link", async ({ page }) => {
    await WTPpage.goto(
      "/?code=NobwRAdghgtgpmAXGGUCWEB0AHAnmAGjABMoAXKJMNGbAewCcyACOgZwB0JmvsGMyACnaYANmjZliaBoIDkmOQEolYAL4Fw0eFRi5xAIxz4ipClS5dicAGbM9NgK4QAxoIBuUUY7hLEXZkDmDBdmAF5mAEYAoL4BQQ4UXGYnVzI0Om4KAGs4NmYoZk9vOGYAdwALNBcK4M5CIq8fJRjAuIghRLQWNgq6R1FiZgY4MkcGLIrS4p9g1xGoNjghg2TEgjmXFu4gkbGJxpLmAGpN9QBdIA",
    );
    await WTPpage.awaitPyodideReady();
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutputContains(`main.py`);
    await WTPpage.checkOutputContains(`mylib.py`);
  });

  test("legacy #?code= link whose base64 contains +", async ({ page }) => {
    // Built the way the old share button did. The router decodes the hash
    // before parseQueryString() turns "+" into spaces, which used to garble
    // the program whenever its base64 contained a "+".
    const lines = [];
    for (let i = 0; i < 30; i++) {
      lines.push(`value_${i} = ${i} * 3`);
    }
    const sum = lines.map((_, i) => `value_${i}`).join(" + ");
    lines.push(`print("total", ${sum})`);
    const code = lines.join("\n") + "\n";
    const arg = encodeURIComponent(
      escape(
        LZString.compressToBase64(
          JSON.stringify([{ name: "main.py", data: code }]),
        ),
      ),
    );
    expect(arg, "the test needs a + in the base64").toContain("%2B");

    // In a new tab, like a clicked link: on the already open page this would
    // only be a hash change, which doesn't load a new program.
    const linkPage = await page.context().newPage();
    await linkPage.goto(`/#?code=${arg}&lang=en`);
    // exactly the program from the link, character for character
    await expect
      .poll(
        () =>
          linkPage
            .getByTestId("editor")
            .locator(".cm-line")
            .allTextContents()
            .then((editorLines) => editorLines.join("\n")),
        { timeout: 15000 },
      )
      .toBe(code);
  });
});
