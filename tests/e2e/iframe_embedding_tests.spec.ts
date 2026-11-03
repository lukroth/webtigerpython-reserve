import * as http from "node:http";
import type { AddressInfo } from "node:net";
import type { Frame, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

// Simulates WTP embedded cross-origin by a host that sends no COOP/COEP
// headers (the realistic default for a third-party embed). That's what
// makes self.crossOriginIsolated false, forcing the shared-filesystem
// bridge onto its sync-message/Service-Worker fallback instead of
// Synclink's Atomics path (see FILESYSTEM.md, fileWorkerSyncMessageProxy.ts).
//
// Host page is a real http.Server, not page.route(): a route-fulfilled
// response has no real socket, so Chrome's Private Network Access check
// treats it as "public" and blocks it from reaching localhost.
//
// The fallback needs WTP's service worker, which VitePWA only registers in
// a real build (`npm run buildpreview`, what CI uses) - not `vite dev`. The
// shared setup below skips this file with a clear reason if no SW is found.

function hostPageHtml(iframeSrc: string): string {
  return `<!doctype html>
<html>
  <body>
    <iframe id="wtp" src="${iframeSrc}" style="width:900px;height:700px"></iframe>
    <script>
      window.__log = [];
      window.addEventListener("message", (e) => {
        window.__log.push(e.data);
      });
      window.__post = function (msg) {
        document.querySelector("#wtp").contentWindow.postMessage(msg, "*");
      };
      window.__sendCode = function (code, files) {
        window.__post({
          type: "files",
          data: files || { "main.py": { name: "main.py", data: code } },
        });
        window.__post({ type: "run_code" });
      };
    </script>
  </body>
</html>`;
}

let hostServer: http.Server;
let hostURL: string;

test.beforeAll(async ({}, testInfo) => {
  const baseURL = testInfo.project.use.baseURL as string;
  hostServer = http.createServer((_req, res) => {
    // Deliberately no COOP/COEP headers - that's the whole point.
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(hostPageHtml(baseURL));
  });
  await new Promise<void>((resolve) =>
    hostServer.listen(0, "127.0.0.1", resolve),
  );
  const { port } = hostServer.address() as AddressInfo;
  hostURL = `http://127.0.0.1:${port}/host.html`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => hostServer.close(() => resolve()));
});

async function embedWTP(page: Page, baseURL: string): Promise<Frame> {
  await page.goto(hostURL);

  let frame: Frame | undefined;
  for (let attempt = 0; attempt < 50 && !frame; attempt++) {
    frame = page.frames().find((f) => f.url().startsWith(baseURL));
    if (!frame) await page.waitForTimeout(100);
  }
  if (!frame) throw new Error("WTP iframe never appeared");
  await frame.waitForLoadState("domcontentloaded");
  return frame;
}

/** Sends a program through the embedding postMessage protocol and waits for
 * it to finish, returning every message the host page observed. */
async function runInIframe(
  page: Page,
  code: string,
  opts: {
    files?: Record<string, { name: string; data: string }>;
    timeoutMs?: number;
  } = {},
): Promise<Array<{ type: string; data?: unknown }>> {
  const { files, timeoutMs = 30000 } = opts;
  await page.evaluate(({ c, f }) => (window as any).__sendCode(c, f), {
    c: code,
    f: files,
  });
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          (window as any).__log.some((m: any) => m.type === "program_finished"),
        ),
      { timeout: timeoutMs },
    )
    .toBe(true);
  return page.evaluate(() => (window as any).__log);
}

/** Queries the workspace via the main thread's own async channel to the
 * file worker (what "get_files" and the real file tree UI use), independent
 * of whichever channel a Python program used to write there. */
async function getFilesViaMainThread(
  page: Page,
): Promise<Record<string, { name: string; data: string }>> {
  const before = await page.evaluate(() => (window as any).__log.length);
  await page.evaluate(() => (window as any).__post({ type: "get_files" }));
  await expect
    .poll(
      () =>
        page.evaluate(
          (from) =>
            (window as any).__log
              .slice(from)
              .some((m: any) => m.type === "files"),
          before,
        ),
      { timeout: 10000 },
    )
    .toBe(true);
  const log = await page.evaluate(() => (window as any).__log);
  return log.findLast((m: any) => m.type === "files").data;
}

test.describe("iframe embedding without cross-origin isolation", () => {
  test.beforeEach(async ({ page, baseURL }) => {
    const frame = await embedWTP(page, baseURL!);

    // Sanity check: a regression that made this page cross-origin isolated
    // would silently exercise the ordinary Synclink path instead.
    const isolated = await frame.evaluate(() => self.crossOriginIsolated);
    expect(isolated).toBe(false);

    const swRegistered = await expect
      .poll(
        () =>
          frame.evaluate(async () => {
            const regs = await navigator.serviceWorker.getRegistrations();
            return regs.some((r) => !!r.active);
          }),
        { timeout: 10000 },
      )
      .toBe(true)
      .then(
        () => true,
        () => false,
      );
    test.skip(
      !swRegistered,
      "requires WTP's service worker, only registered in a real build - " +
        "run against `npm run buildpreview`, not `npm run dev`",
    );

    await expect
      .poll(
        () =>
          page.evaluate(() =>
            (window as any).__log.some((m: any) => m.type === "pythonReady"),
          ),
        {
          timeout: 20000,
        },
      )
      .toBe(true);
  });

  test("turtle graphics execute correctly through the embed", async ({
    page,
  }) => {
    const log = await runInIframe(
      page,
      `
import turtle
t = turtle.Turtle()
for _ in range(4):
    t.forward(100)
    t.left(90)
print(round(t.xcor()), round(t.ycor()))
print(t.heading())
`,
    );

    const errorMsg = log.find((m) => m.type === "error");
    expect(
      errorMsg,
      `unexpected error: ${JSON.stringify(errorMsg)}`,
    ).toBeUndefined();

    const output = log.find((m) => m.type === "full_output")?.data;
    // A closed square returns to start position/heading - avoids depending
    // on canvas pixels, which are flaky under headless software WebGL.
    // heading() returns a float even at zero, round(xcor()/ycor()) don't.
    expect(output).toBe("0 0\n0.0\n");
  });

  test("files are written and read back through the non-isolated filesystem bridge", async ({
    page,
  }) => {
    const log = await runInIframe(
      page,
      `
with open('data.txt', 'w') as f:
    f.write('hello from python fs bridge')

with open('data.txt') as f:
    print(f.read())

import os
print(sorted(os.listdir('.')))
`,
    );

    const errorMsg = log.find((m) => m.type === "error");
    expect(
      errorMsg,
      `unexpected error: ${JSON.stringify(errorMsg)}`,
    ).toBeUndefined();

    const output = log.find((m) => m.type === "full_output")?.data;
    expect(output).toBe(
      "hello from python fs bridge\n['data.txt', 'main.py']\n",
    );

    // Confirms the write landed in the one shared MEMFS store, not
    // somewhere only the Python-side fallback proxy can see.
    const files = await getFilesViaMainThread(page);
    expect(files["data.txt"]?.data).toBe("hello from python fs bridge");
  });

  test('multiple files sent through the initial "files" message are all usable', async ({
    page,
  }) => {
    const mainPy = `
import helper
print(helper.GREETING)
import os
print(sorted(os.listdir('.')))
`;

    // First arg (code) only builds a synthetic single-file payload when
    // `files` isn't given, so it's unused here and left empty.
    const log = await runInIframe(page, "", {
      files: {
        "main.py": { name: "main.py", data: mainPy },
        "helper.py": {
          name: "helper.py",
          data: "GREETING = 'hello from helper'",
        },
      },
    });

    const errorMsg = log.find((m) => m.type === "error");
    expect(
      errorMsg,
      `unexpected error: ${JSON.stringify(errorMsg)}`,
    ).toBeUndefined();

    const output = log.find((m) => m.type === "full_output")?.data;
    expect(output).toBe("hello from helper\n['helper.py', 'main.py']\n");
  });

  test("the program's imports reach the runner and gpanel runs", async ({
    page,
  }) => {
    const log = await runInIframe(
      page,
      `
from gpanel import *
import runner
makeGPanel(0, 3, 0, 3)
circle(1)
print("gpanel" in runner.defaultrunner.imports)
`,
    );

    const errorMsg = log.find((m) => m.type === "error");
    expect(
      errorMsg,
      `unexpected error: ${JSON.stringify(errorMsg)}`,
    ).toBeUndefined();

    const output = log.find((m) => m.type === "full_output")?.data;
    expect(output).toBe("True\n");
  });

  test("the debugger steps through a program", async ({ page }) => {
    await page.evaluate(() => {
      (window as any).__post({
        type: "files",
        data: {
          "main.py": {
            name: "main.py",
            data: "x = 1\ny = x + 1\nprint(y)\n",
          },
        },
      });
      (window as any).__post({ type: "debug_code" });
    });

    await expect
      .poll(
        async () => {
          await page.evaluate(() =>
            (window as any).__post({ type: "debug_step" }),
          );
          return page.evaluate(() =>
            (window as any).__log.some(
              (m: any) => m.type === "program_finished",
            ),
          );
        },
        { timeout: 30000, intervals: [500] },
      )
      .toBe(true);

    const log = await page.evaluate(() => (window as any).__log);
    const errorMsg = log.find((m: any) => m.type === "error");
    expect(
      errorMsg,
      `unexpected error: ${JSON.stringify(errorMsg)}`,
    ).toBeUndefined();
    expect(log.find((m: any) => m.type === "full_output")?.data).toBe("2\n");
  });
});
