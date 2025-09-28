import { test, expect } from "@playwright/test";
import { WTPPage } from "../fixtures";

test.describe("mod functionality", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    testInfo.snapshotSuffix = "";
  });

  test("accent: only chosen beats are boosted", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
phr.addNote("C4", 1.0)
phr.addNote("D4", 1.0)
phr.addNote("E4", 1.0)

# boost beat_in_measure=2 by +20
Mod.accent(phr, meter=4, beats=[2], amount=20)

dynamics = [n.getDynamic() for n in phr.getNoteList()]
print("dynamics:", dynamics)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    await expect(out).toContain("dynamics: [63, 63, 83]");
  });

  test("compress: dynamics are scaled toward the mean", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
phr.addNote("C4", 1.0)
phr.addNote("D4", 1.0)
phr.addNote("E4", 1.0)

notes = phr.getNoteList()

notes[0].setDynamic(10)
notes[1].setDynamic(90)
notes[2].setDynamic(50)

Mod.compress(phr, ratio=2)

result = [n.getDynamic() for n in notes]
print("compressed:", result)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    // avg=(10+90)/2=50, new = 50+(old−50)/2 -> [30,70,50]
    await expect(out).toContain("compressed: [30, 70, 50]");
  });

  test("normalize: scales max dynamic to 127", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *


notes = [
    Note("C4",1.0,10,0.5),
    Note("D4",1.0,50,0.5),
    Note("E4",1.0,90,0.5)
]

Mod.normalize(notes)
values = [n.getDynamic() for n in notes]
print("normalized:", values)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    // [10*127/90≈ 14, 50*127/90≈70, 90 * 127/90=127]
    await expect(out).toContain("normalized: [14, 70, 127]");
  });

  test("append: concatenate 2 phrases", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

p1 = Phrase()
p1.addNote("C4", 1.0)
p1.addNote("D4", 2.0)

p2 = Phrase()
p2.addNote("E4", 1.5)
p2.addNote("F4", 0.5)

Mod.append(p1, p2)
# new end time 1+2 + (1.5+0.5) = 5.0 
print("end_time:", p1.getEndTime())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    await expect(out).toContain("end_time: 5.0");
  });

  test("elongate: stretches start times & durations", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
phr.addNote("C4", 1.0)
phr.addNote("D4", 2.0)

Mod.elongate(phr, factor=2)

notes = phr.getNoteList()
sts = [n.start_time for n in notes]
durs = [n.getDuration() for n in notes]
print("starts:", sts)
print("durations:", durs)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    // new starts [0*2,1*2] = [0,2], durations [1*2,2*2] = [2,4]
    await expect(out).toContain("starts: [0.0, 2.0]");
    await expect(out).toContain("durations: [2.0, 4.0]");
  });

  test("changeLength: remaps phrase to new total length", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
phr.addNote("C4", 1.0)
phr.addNote("D4", 2.0)
# original length 3.0
Mod.changeLength(phr, beats=6.0)

print("new end_time:", phr.end_time)
durations = [n.getDuration() for n in phr.getNoteList()]
print("new durations:", durations)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    // scale factor=6/3=2 -> new end_time=6, durations [2,4]
    await expect(out).toContain("new end_time: 6.0");
    await expect(out).toContain("new durations: [2.0, 4.0]");
  });

  test("palindrome: mirrors notes around end", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *
phr = Phrase()
phr.addNote("C4", 1.0)
phr.addNote("D4", 1.0)
# total=2.0 -> palindrome extends to 4.0
Mod.palindrome(phr)

print("end_time:", phr.end_time)
print("count:", phr.getSize())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    await expect(out).toContain("end_time: 4.0");
    await expect(out).toContain("count: 4");
  });

  test("invert & transpose update pitches correctly", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
phr.addNote("C4", 1.0)
phr.addNote("E4", 1.0)
# invert around E4 (=midi 64), new pitches = [68,64]
Mod.invert(phr, "E4")
inv = [n.getPitch() for n in phr.getNoteList()]

Mod.transpose(phr, 2)
trans = [n.getPitch() for n in phr.getNoteList()]

print("inverted:", inv)
print("transposed:", trans)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    await expect(out).toContain("inverted: [68, 64]");
    await expect(out).toContain("transposed: [70, 66]");
  });

  test("quantize", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

phr = Phrase()
phr.addNote("C4", 1.0)
phr.addNote("D4", 1.0)

Mod.quantize(phr, quantum=0.5)

notes = phr.getNoteList()
starts = [n.start_time for n in notes]
durs = [n.getDuration() for n in notes]
lengths = [n.length for n in notes]
print("starts:", starts)
print("durs:", durs)
print("lengths:", lengths)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    // starts [0,1], durs [1,1], lengths [1,1] (0.9 -> 1)
    await expect(out).toContain("starts: [0.0, 1.0]");
    await expect(out).toContain("durs: [1.0, 1.0]");
    await expect(out).toContain("lengths: [1.0, 1.0]");
  });
});
