import { test, expect } from "@playwright/test";
import { WTPPage } from "../fixtures";

test.describe("score class", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    testInfo.snapshotSuffix = "";
  });

  test("addPart, getPartList, getSize", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
phr.addNote("C4", 1)
p = Part()
p.addPhrase(phr)
s = Score()
s.addPart(p)
plist = s.getPartList()
print("size:", s.getSize())
print("parts count:", len(plist))
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("size: 1");
    expect(out).toContain("parts count: 1");
  });

  test("tempo, title getters/setters", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import Score

s = Score()
s.setTitle("Symphony")
s.setTempo(90)
print("title:", s.getTitle(), "tempo:", s.getTempo())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("title: Symphony");
    expect(out).toContain("tempo: 90");
  });

  test("time signature adjustment via setTimeSignature", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

s = Score()
s.setTimeSignature(3, 8)
print("numerator:", s.getNumerator(), "denominator:", s.getDenominator())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("numerator: 3");
    expect(out).toContain("denominator: 8");
  });

  test("to_dict includes parts and title", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *
import json

phr = Phrase()
phr.addNote("C4",1)
p = Part()
p.addPhrase(phr)
s = Score("MyScore", 100)
s.addPart(p)
d = s.to_dict()
print("keys:", sorted(d.keys()))
print("json:", json.dumps(d))
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("keys: ['parts', 'title']");
    expect(out).toContain('"title": "MyScore"');
  });
});
