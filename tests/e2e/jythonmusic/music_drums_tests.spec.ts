import { test, expect } from "@playwright/test";
import { WTPPage } from "../fixtures";

test.describe("GM percussion (drums)", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    testInfo.snapshotSuffix = "";
  });

  test("GM drum names resolve to correct MIDI note numbers", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

print("snare:", SNARE)
print("bass drum:", BASS_DRUM)
print("closed hi-hat:", CLOSED_HI_HAT)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("snare: 38");
    expect(out).toContain("bass drum: 36");
    expect(out).toContain("closed hi-hat: 42");
  });

  test("Play.noteOn on channel 9 fetches and plays the matching drum sample", async ({
    page,
  }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

Play.noteOn(SNARE, 120, 9)
print("done")
`);
    const samplePromise = page.waitForResponse(
      (res) =>
        res.url().includes("midi-js-soundfont-drums") &&
        res.url().includes("acoustic_snare.wav"),
    );
    await WTPpage.runCode();
    const response = await samplePromise;
    expect(response.ok()).toBeTruthy();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("done");
  });

  test("Play.midi() plays a drum pattern, fetching each distinct drum sound", async ({
    page,
  }) => {
    await WTPpage.awaitPyodideReady();

    const drumSampleUrls: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("midi-js-soundfont-drums")) {
        drumSampleUrls.push(req.url());
      }
    });

    await WTPpage.updateEditorContent(`
from music import *

pattern = Part()
pattern.setChannel(9)
phr = Phrase()
phr.addNote(BASS_DRUM, QN)
phr.addNote(CLOSED_HI_HAT, QN)
phr.addNote(SNARE, QN)
phr.addNote(CLOSED_HI_HAT, QN)
pattern.addPhrase(phr)
Play.midi(pattern)
print("pattern done")
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("pattern done");

    expect(drumSampleUrls.some((u) => u.includes("bass_drum_1.wav"))).toBe(
      true,
    );
    expect(drumSampleUrls.some((u) => u.includes("closed_hi_hat.wav"))).toBe(
      true,
    );
    expect(drumSampleUrls.some((u) => u.includes("acoustic_snare.wav"))).toBe(
      true,
    );
  });

  test("Play.setInstrument rejects GM drum names (must use channel 9 + pitch instead)", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

try:
    Play.setInstrument("SNARE")
except NotImplementedError:
    print("correctly rejected")
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("correctly rejected");
  });

  test("stopping playback silences drum sounds without erroring", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from music import *

Play.noteOn(CRASH_CYMBAL_1, 120, 9)
print("done")
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.abortCode();
    const out = await WTPpage.getConsoleOutput();
    expect(out).toContain("done");
  });
});
