import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

/**
 * Smoke tests using real example programs pulled verbatim from
 * python-online.ch (the main external teaching site linking into WTP via
 * ?prog=). These exercise TigerPython-dialect syntax (`repeat N:`, bare
 * `repeat:` with break) and the gturtle/gpanel modules, not just vanilla
 * Python - the thing most likely to regress silently from parser/runtime
 * changes.
 */
test.describe("teaching example programs", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    testInfo.snapshotSuffix = "";
    await WTPpage.awaitPyodideReady();
  });

  async function runAndExpectNoError(code: string) {
    await WTPpage.updateEditorContent(code);
    await WTPpage.runCode();
    await WTPpage.execDone();
    const output = (await WTPpage.getConsoleOutput()) ?? "";
    expect(output).not.toContain("Traceback");
    expect(output).not.toContain("Error");
  }

  // python-online.ch/progs/tu/TuEx3.py
  test("turtle: while loop spiral", async () => {
    test.setTimeout(240000);
    await runAndExpectNoError(`
from gturtle import *

speed(10)
a = 5
while a < 250:
    forward(a)
    right(70)
    a = a + 1
`);
    await WTPpage.awaitCanvasStable();
  });

  // python-online.ch/progs/tu/TuEx4.py - recursive flower, bare "repeat:" with break
  test("turtle: recursive figure with repeat/break", async () => {
    await runAndExpectNoError(`
from gturtle import *

def figur(size, angle, turn):
    if size < 10:
        return
    repeat:
        flower(size, angle)
        turn = turn + angle
        if turn % 360 == 0:
            break
def flower(size, angle):
    forward(size)
    dot(15)
    figur(size/2, -angle, 0)
    right(angle)

setPenColor("cyan")
setPos(-80, -20)
speed(-1)
figur(64, 60, 0)
hideTurtle()
`);
    await WTPpage.awaitCanvasStable();
  });

  // python-online.ch/progs/tu/TuEx5.py - "repeat 9:" + fill path
  test("turtle: repeat N with fillPath", async () => {
    await runAndExpectNoError(`
from gturtle import *

setPenColor("lime")
setFillColor("lime")
startPath()
repeat 9:
    forward(180)
    left(160)
fillPath()
hideTurtle()
`);
    await WTPpage.awaitCanvasStable();
  });

  // python-online.ch/progs/gp/GpEx1.py
  test("gpanel: nested loops with delay", async () => {
    await runAndExpectNoError(`
from gpanel import *

makeGPanel(0, 10, 0, 10)

for i in range(0, 11):
    for k in range(0, 11):
        line(i, 0, k, 10)

for i in range(0, 11):
    for k in range(0, 11):
        line(0, i, 10, k)
`);
    await WTPpage.awaitCanvasStable();
  });

  // python-online.ch/progs/gp/GpEx3.py - random, complex numbers, tight loop
  test("gpanel: fractal fern with random + complex", async () => {
    await runAndExpectNoError(`
from gpanel import *
import random

def farn():
    z = 0
    n = 0
    while n < nbPoints:
        r = random.random()
        c = "black"
        if r < 0.01:
            c = "yellow"
            z = f(z, 0, 0, 0, 0.16, 0, 0)
        elif r < 0.86:
            c = "lime"
            z = f(z, 0.85, 0.04, -0.04, 0.85, 0, 1.60)
        elif r > 0.86 and r < 0.93:
            c = "red"
            z = f(z, 0.20, -0.26, 0.23, 0.22, 0, 1.60)
        elif r > 0.93:
            c = "blue"
            z = f(z, -0.15, 0.28, 0.26, 0.24, 0, 1.44)
        setColor(c)
        point(z)
        n += 1

def f(z, a, b, c, d, e, f):
    re = a * z.real + b * z.imag + e
    im = c * z.real + d * z.imag + f
    return complex(re, im)

makeGPanel(-3.5, 3.5, 0, 10)
bgColor("black")
nbPoints = 4000
farn()
`);
    await WTPpage.awaitCanvasStable();
  });

  // python-online.ch/progs/gp/GpEx2.py - registers a mouse callback and then
  // waits for clicks, so it never finishes on its own (same as a GUI event
  // loop). Not clicked here - this just confirms it parses/starts up clean,
  // then aborts it instead of waiting for execDone().
  test("gpanel: mouse callback registers without error", async () => {
    await WTPpage.updateEditorContent(`
from gpanel import *

def onMousePressed(x, y):
    global n
    p = (x, y)
    pos(p)
    fillCircle(0.01)
    for q in corners:
        line(p, q)
        n += 1
    corners.append(p)
    print(n)

corners = []
n = 0
makeGPanel(mousePressed = onMousePressed)
setColor("blue")
print("Wähle mit Mausklick beliebige Punkte!")
`);
    await WTPpage.runCode();
    await expect(WTPpage.page.getByTestId("console")).toContainText(
      "Wähle mit Mausklick",
      { timeout: 15000 },
    );
    const output = (await WTPpage.getConsoleOutput()) ?? "";
    expect(output).not.toContain("Traceback");
    await WTPpage.abortCode();
  });
});
