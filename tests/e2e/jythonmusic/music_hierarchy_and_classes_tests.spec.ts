import { test, expect } from "@playwright/test";
import { WTPPage } from "../fixtures";

test.describe("Note class functionality", () => {
  let WTPpage: WTPPage;
  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    testInfo.snapshotSuffix = "";
    await WTPpage.awaitPyodideReady();
  });

  test("setPan and getPan", async () => {
    await WTPpage.updateEditorContent(`
from music import Note

# construct with an initial pan of 0.0
note = Note(60, 1.0, 64, 0.0)
print("initial pan is:", note.getPan())
# update pan
note.setPan(1.0)
print("updated pan is:", note.getPan())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const output = await WTPpage.getConsoleOutput();
    expect(output).toContain("initial pan is: 0.0");
    expect(output).toContain("updated pan is: 1.0");
  });

  test("pitch getters and setters", async () => {
    await WTPpage.updateEditorContent(`
from music import Note

# initial pitch
note = Note(60, 1.0)
print("initial pitch is:", note.getPitch())
# change pitch
note.setPitch(62)
print("new pitch is:", note.getPitch())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const output = await WTPpage.getConsoleOutput();
    expect(output).toContain("initial pitch is: 60");
    expect(output).toContain("new pitch is: 62");
  });

  test("duration getters and setters", async () => {
    await WTPpage.updateEditorContent(`
from music import Note

note = Note(60, 2.5)
print("initial duration is:", note.getDuration())
# change duration
note.setDuration(4.0)
print("updated duration is:", note.getDuration())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const output = await WTPpage.getConsoleOutput();
    expect(output).toContain("initial duration is: 2.5");
    expect(output).toContain("updated duration is: 4.0");
  });

  test("dynamic getters and setters", async () => {
    await WTPpage.updateEditorContent(`
from music import Note

note = Note(60, 1.0, 80)
print("initial dynamic is:", note.getDynamic())
# change dynamic
note.setDynamic(100)
print("updated dynamic is:", note.getDynamic())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const output = await WTPpage.getConsoleOutput();
    expect(output).toContain("initial dynamic is: 80");
    expect(output).toContain("updated dynamic is: 100");
  });

  test("length defaults and setters", async () => {
    await WTPpage.updateEditorContent(`
from music import Note

# default length = 0.9 * duration
note = Note(pitch=60, duration=5.0)
print("default length is:", note.getLength())
# change length explicitly
note.setLength(3.0)
print("updated length is:", note.getLength())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const output = await WTPpage.getConsoleOutput();
    expect(output).toContain("default length is: 4.5");
    expect(output).toContain("updated length is: 3.0");
  });

  test("isRest identifies rests correctly", async () => {
    await WTPpage.updateEditorContent(`
from music import Note

# non-rest note
note1 = Note(pitch=60, duration=1.0)
print("note1 is rest?", note1.isRest())
# rest note (pitch -1)
note2 = Note(pitch=-1, duration=0)
print("note2 is rest?", note2.isRest())
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const output = await WTPpage.getConsoleOutput();
    expect(output).toContain("note1 is rest? False");
    expect(output).toContain("note2 is rest? True");
  });

  test("to_dict output contains correct keys", async () => {
    await WTPpage.updateEditorContent(`
from music import Note
import json

note = Note(pitch=61, duration=2.0, dynamic=70, pan=1, start_time=0.5)
d = note.to_dict()
print("dict keys:", sorted(d.keys()))
print("dict values:", d)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const output = await WTPpage.getConsoleOutput();
    expect(output).toMatch(
      /dict keys: \['duration', 'midi', 'name', 'start_time', 'velocity'\]/,
    );
    expect(output).toContain("midi': 61");
    expect(output).toContain("duration': 2.0");
    expect(output).toContain("start_time': 0.5");
    expect(output).toContain("velocity': 70");
  });

  test("invalid pitch raises ValueError", async () => {
    await WTPpage.updateEditorContent(`
from music import Note

try:
    Note(pitch='INVALID', duration=1.0)
except ValueError as e:
    print("caught error:", e)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const output = await WTPpage.getConsoleOutput();
    expect(output).toContain("caught error:");
  });
});
