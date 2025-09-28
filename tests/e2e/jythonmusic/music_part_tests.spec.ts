import { test, expect } from "@playwright/test";
import { WTPPage } from "../fixtures";

test.describe("part class", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    testInfo.snapshotSuffix = "";
  });

  test("addPhrase and getPhraseList / getSize", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
phr.addNote("C4", 1.0)
p = Part()
p.addPhrase(phr)
plist = list(p.getPhraseList())
print("size:", p.getSize())
print("first phrase notes count:", len(plist[0].getNoteList()))
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("size: 1");
    expect(out).toContain("first phrase notes count: 1");
  });

  test("instrument/channel getters & setters", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import Part

p = Part()
p.setInstrument(10)
p.setChannel(5)
print("instr:", p.getInstrument(), "chan:", p.getChannel())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("instr: 10");
    expect(out).toContain("chan: 5");
  });

  test("pan propagates to all phrases", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
phr.addNote("C4",1)
p = Part()
p.addPhrase(phr)
p.setPan(0.8)
n = list(p.getPhraseList())[0].getNoteList()[0]
print("note pan:", n.getPan())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("note pan: 0.8");
  });

  test("to_dict output structure", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *
import json

phr = Phrase()
phr.addNote("C4",1)
p = Part()
p.setTitle("MyPart")
p.addPhrase(phr)
d = p.to_dict()
print("keys:", sorted(d.keys()))
print("json:", json.dumps(d))
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("keys: ['instrument', 'name', 'phrases']");
    expect(out).toContain('"name": "MyPart"');
  });
});
