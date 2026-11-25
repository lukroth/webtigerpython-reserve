import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

/**
 * Imports every package Pyodide ships, through the same path a student's
 * program takes: the runner scans the code for imports, loads the matching
 * Pyodide packages, then runs it. Catches import names that don't match
 * their package name (sklearn -> scikit-learn, yaml -> pyyaml, ...), which
 * once silently failed to load.
 *
 * The list comes from the served pyodide-lock.json, so a Pyodide upgrade is
 * covered automatically. Packages are imported in batches, each on a fresh
 * page: all of them in one interpreter would exceed the wasm memory limit.
 * At the end the test fails with the list of every import that didn't work.
 */

const BATCH_SIZE = 25;

// Imports that can't work in the browser, each with the reason.
const EXPECTED_FAILURES: Record<string, string> = {
  yt: "not shipped: BLACKLIST in scripts/sync-pyodide-packages.mjs",
  flint: "not shipped: BLACKLIST in scripts/sync-pyodide-packages.mjs",
  soupsieve:
    "imports bs4 without declaring it as a dependency, as on desktop Python - import bs4 instead",
};

const RESULT_MARKER = "WTP_IMPORT_FAILURES:";

function importProgram(names: string[]): string {
  const tries = names
    .map(
      (name) => `try:
    import ${name}
except BaseException as e:
    _failed.append("${name}: " + type(e).__name__ + ": " + str(e)[:200])`,
    )
    .join("\n");
  return `import json
_failed = []
${tries}
print("${RESULT_MARKER}" + json.dumps(_failed))
`;
}

test.describe("Library imports", () => {
  test("every Pyodide package can be imported @slow", async ({
    page,
    request,
  }) => {
    test.setTimeout(45 * 60 * 1000);

    const lock = await (await request.get("pyodide/pyodide-lock.json")).json();
    const importNames = new Set<string>();
    for (const pkg of Object.values<any>(lock.packages)) {
      for (const name of pkg.imports ?? []) {
        // A few entries aren't importable names (matplotlib-inline, ...)
        if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) importNames.add(name);
      }
    }
    const names = [...importNames]
      .filter((name) => !(name in EXPECTED_FAILURES))
      .sort();
    expect(names.length).toBeGreaterThan(100);

    const wtp = new WTPPage(page);
    // Runs the imports on a fresh page. Returns the failures, or null if the
    // program died before reporting (e.g. an import crashed the interpreter).
    const runImports = async (batch: string[]) => {
      await wtp.goto();
      await wtp.awaitPyodideReady();
      await wtp.updateEditorContent(importProgram(batch));
      await wtp.runCode();
      await wtp.execDone();
      const output = await page.getByTestId("console").innerText();
      const line = output.split("\n").find((l) => l.startsWith(RESULT_MARKER));
      return {
        failed: line
          ? (JSON.parse(line.slice(RESULT_MARKER.length)) as string[])
          : null,
        output,
      };
    };

    const failures: string[] = [];
    for (let i = 0; i < names.length; i += BATCH_SIZE) {
      const batch = names.slice(i, i + BATCH_SIZE);
      const { failed } = await runImports(batch);
      // Retry failures one at a time, as packages of one batch can clash.
      // If the batch didn't finish, retry all of it to find the culprit.
      const retry = failed
        ? batch.filter((name) => failed.some((f) => f.startsWith(name + ":")))
        : batch;
      for (const name of retry) {
        const single = await runImports([name]);
        if (single.failed) failures.push(...single.failed);
        else
          failures.push(
            `${name}: did not finish: ${single.output.slice(-500).trim()}`,
          );
      }
    }

    expect(
      failures,
      `${failures.length} of ${names.length} imports failed:\n` +
        failures.join("\n"),
    ).toEqual([]);
  });
});
