import { expect, test } from "@playwright/test";
import LZString from "lz-string";
import { WTPPage } from "./fixtures";

/**
 * Round trips for the `fs=` share link - the format that replaced the legacy
 * `code=` one (still read, see the legacy test in multifile_test.spec.ts).
 *
 * The point of `fs=` over `code=` is folders and binary files, so those are
 * what these cover: `code=` carries a flat list of text files and structurally
 * cannot express either. The payload shape is asserted directly as well, since
 * a round trip alone still passes if e.g. source silently gets base64-encoded.
 */
test.describe("fs share links", () => {
  let WTPpage: WTPPage;

  test.setTimeout(120000);

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 1400, height: 900 });
    testInfo.snapshotSuffix = "";
  });

  /** The generated link, via the same share button a user clicks. */
  async function shareLink(page: any): Promise<string> {
    await WTPpage.shareCode();
    await expect
      .poll(
        async () =>
          String(await page.evaluate("navigator.clipboard.readText()")),
        { timeout: 15000 },
      )
      .toContain("fs=");
    return String(await page.evaluate("navigator.clipboard.readText()"));
  }

  /** The decoded `fs=` payload, as an external generator would produce it. */
  function payloadOf(link: string): {
    files: Record<string, string | { b64: string }>;
    dirs: string[];
  } {
    const arg = /[#&?]fs=([^&]*)/.exec(link)?.[1];
    expect(arg, "link should carry an fs= argument").toBeTruthy();
    const json = LZString.decompressFromEncodedURIComponent(arg!);
    expect(json, "fs= should decompress").toBeTruthy();
    return JSON.parse(json!);
  }

  test("round trips a project with a folder", async ({ page }) => {
    // The case the legacy format cannot represent at all.
    await WTPpage.createDirectory("lib");
    await WTPpage.createFileIn("lib", "helper.py");
    await WTPpage.updateEditorContent("VALUE = 7\n");
    await WTPpage.openFile("main.py");
    await WTPpage.updateEditorContent(
      "from lib.helper import VALUE\nprint('got', VALUE)\n",
    );
    await page.waitForTimeout(1500);

    const link = await shareLink(page);
    const payload = payloadOf(link);
    expect(Object.keys(payload.files)).toContain("lib/helper.py");
    expect(payload.dirs).toContain("lib/");

    // Load it fresh: the tree comes back and the program still runs.
    await page.goto(link);
    await WTPpage.openFileSidebar();
    await expect(page.locator(".file-list")).toContainText("lib");
    await WTPpage.awaitPyodideReady();
    await WTPpage.runCode();
    await WTPpage.waitForOutput("got 7");
  });

  test("round trips a binary file byte for byte", async ({ page }) => {
    // Exercises the { b64 } branch, which text-only sharing never reaches.
    const bytes = Buffer.from([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 1, 2, 253, 254, 255,
    ]);
    await WTPpage.uploadFile("logo.png", bytes, "image/png");

    const link = await shareLink(page);
    const entry = payloadOf(link).files["logo.png"];
    expect(typeof entry, "binary must not be stored as a plain string").toBe(
      "object",
    );
    expect(Buffer.from((entry as { b64: string }).b64, "base64")).toEqual(
      bytes,
    );

    // Load the link, then share again: identical bytes on the second link mean
    // they survived the whole round trip. Checked this way rather than reading
    // the file system directly, which is not reachable from the built app.
    await page.goto(link);
    await WTPpage.openFileSidebar();
    await expect(page.locator(".file-list")).toContainText("logo.png");
    const reshared = payloadOf(await shareLink(page)).files["logo.png"];
    expect(Buffer.from((reshared as { b64: string }).b64, "base64")).toEqual(
      bytes,
    );
  });

  test("an empty folder survives the round trip", async ({ page }) => {
    // Why dirs is carried separately from files - an empty folder has no file
    // to infer it from.
    await WTPpage.createDirectory("empty");
    await page.waitForTimeout(1500);

    const link = await shareLink(page);
    expect(payloadOf(link).dirs).toContain("empty/");

    await page.goto(link);
    await WTPpage.openFileSidebar();
    await expect(page.locator(".file-list")).toContainText("empty");
  });

  test("source is carried as readable text, not base64", async ({ page }) => {
    // The file system hands back bytes for every file, so text has to be
    // decoded on the way out. Without that the payload is unreadable and
    // every program pays base64's 33% - a round trip alone would not notice.
    await WTPpage.updateEditorContent("print('hello share')\n");
    await page.waitForTimeout(1500);

    const payload = payloadOf(await shareLink(page));
    expect(payload.files["main.py"]).toBe("print('hello share')\n");
  });
});
