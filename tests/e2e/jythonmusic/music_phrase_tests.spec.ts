import { test, expect } from "@playwright/test";
import { WTPPage } from "../fixtures";

test.describe("phrase class", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    testInfo.snapshotSuffix = "";
  });

  test("addNote and getNoteList / getSize", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
phr.addNote("C4", 1.0)
phr.addNote("D4", 2.0)
notes = phr.getNoteList()
print("size:", phr.getSize())
print("first pitch:", notes[0].getPitch(), "second pitch:", notes[1].getPitch())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("size: 2");
    expect(out).toContain("first pitch: 60");
    expect(out).toContain("second pitch: 62");
  });

  test("start/end time tracking", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
print("initial end:", phr.getEndTime())
phr.addNote("C4", 1.0)
phr.addNote("E4", 0.5)
print("updated end:", phr.getEndTime())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("initial end: 0.0");
    expect(out).toContain("updated end: 1.5");
  });

  test("addChord adds multiple notes at same time", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
phr.addChord(("C4","E4","G4"), 2.0)
notes = phr.getNoteList()
starts = [n.start_time for n in notes]
print("starts:", starts)
print("size:", phr.getSize())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("starts: [0.0, 0.0, 0.0]");
    expect(out).toContain("size: 3");
  });

  test("to_dict output shape", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *
import json

phr = Phrase()
phr.addNote("C4", 1.0)
d = phr.to_dict()
print("keys:", sorted(d.keys()))
print("json:", json.dumps(d))
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("keys: ['notes']");
    expect(out).toMatch(/"midi": 60/);
    expect(out).toMatch(/"duration": 1\.0/);
  });
});
