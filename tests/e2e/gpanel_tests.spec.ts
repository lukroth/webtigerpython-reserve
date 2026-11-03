import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

test.describe("Application", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    // this is needed to omit the platform suffix so our testing pipelines work
    testInfo.snapshotSuffix = "";
  });

  test("coloredSquares", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

makeGPanel(-30, 30, -30, 30)
g = 255
size = 50

repeat 25:
    setColor(g, 0, g)
    fillRectangle(size,size)
    g = g - 10
    size = size - 2
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("coloredSquares.png");
  });

  test("fillPoly", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

makeGPanel(0, 10, 0, 10)
corners = [(4, 2), (1, 4), (3, 7), (6, 8), (7, 5), (5, 3)]
setColor("blue")

for pt in corners:
    fillPolygon(corners)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("fillPoly.png");
  });

  test("graph", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

makeGPanel(-6, 6, -30, 30)
drawGrid(-5, 5, -25, 25, "gray")

setColor("blue")
lineWidth(2)
x  = -5
while x < 5:
    y = x ** 3 - 9 * x
    pos(x, y) if x == -5 else draw(x, y)
    x = x + 0.01 
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("graph.png");
  });

  test("mousePressed", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

def onMousePressed(x, y):
    p = (x, y)
    pos(p)
    fillCircle(0.2)
    for q in corners:
        line(p, q)
    corners.append(p)
    
corners = []
makeGPanel(0, 20, 0, 20, mousePressed = onMousePressed)
`);
    await WTPpage.runCode();
    await page.waitForTimeout(1000);
    await WTPpage.canvas.click({
      position: { x: 20, y: 150 },
    });
    await page.waitForTimeout(1000);
    await WTPpage.canvas.click({
      position: { x: 150, y: 150 },
    });
    await page.waitForTimeout(1000);
    await expect(WTPpage.canvas).toHaveScreenshot("mousePressed.png");
  });

  test("keyEvents", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

makeGPanel(-10, 10, -10, 10)

text(-9, -9, "Press the key r, b or g.")

while True:
    key = getKeyWait()
    print(key)
    if key == 'r':
        setColor("red")
    fillCircle(3)
`);
    await WTPpage.runCode();
    await page.waitForTimeout(2000);
    await page.keyboard.press("r");
    await page.waitForTimeout(1000);
    await expect(WTPpage.canvas).toHaveScreenshot("keyEvents.png");
  });

  test("no border with fill", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

makeGPanel(-10, 10, -10, 10)
circle(10)
setColor("yellow")
fillRectangle(14,14)
`);
    await WTPpage.runCode();
    await page.waitForTimeout(1000);
    await expect(WTPpage.canvas).toHaveScreenshot("fillRectangle.png");
  });

  test("isMouseButton", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

def onMousePressed(x, y):
    move(x, y)
    if isLeftMouseButton():
        setColor("red")
    if isRightMouseButton():
        setColor("blue")
    fillCircle(0.02)

makeGPanel(mousePressed = onMousePressed)
`);
    await WTPpage.runCode();
    await page.waitForTimeout(1000);
    await page.mouse.click(450, 200, { button: "left" });
    await page.mouse.click(460, 200, { button: "right" });
    await page.mouse.click(450, 200, { button: "left" });
    await page.waitForTimeout(1000);
    await expect(WTPpage.canvas).toHaveScreenshot("leftAndRightClick.png");
  });
  test("gpanel error", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`# Gp5a.py
from gpanel import *

makeGPanel(-20, 20, -20, 20)

setColor("blue")
w = 36
y = 0
repeat 9:
    pos(0, y)
    fillRrectangle(w, 2)
    w = w - 4
    y = y + 2
        `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains(`ERROR!
  File "main.py", line 11, in <module>
    fillRrectangle(w, 2)
NameError: name 'fillRrectangle' is not defined. Did you mean: 'fillRectangle'?
`);
  });

  test("gpanel error2", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`from gpanel import *

def whatever():
    makeGPanel(-20, 20, -20, 20)
    
    setColor("blue")
    w = 36
    y = 0
    repeat 9:
        pos(0, y)
        fillRrectangle(w, 2)
        w = w - 4
        y = y + 2

whatever()
        `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains(`ERROR!
  File "main.py", line 15, in <module>
    whatever()
  File "main.py", line 11, in whatever
    fillRrectangle(w, 2)
NameError: name 'fillRrectangle' is not defined. Did you mean: 'fillRectangle'?
`);
  });

  test("gpanel error3", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`from gpanel import *

def whatever():
    makeGPanel(-20, 20, -20, 20)
    
    setColor("blue")
    w = 36
    y = 0
    repeat 9:
        pos(0, y)
        fillRrectangle(w, 2)
        w = w - 4
        y = y + 2

whatever()
        `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains(`ERROR!
  File "main.py", line 15, in <module>
    whatever()
  File "main.py", line 11, in whatever
    fillRrectangle(w, 2)
NameError: name 'fillRrectangle' is not defined. Did you mean: 'fillRectangle'?
`);
  });

  test("gpanel error4", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`from gpanel import *

def whatever(a):
    makeGPanel(-20, 20, -20, 20)
    
    setColor("blue")
    w = 36
    y = 0
    repeat 9:
        pos(0, y)
        fillRrectangle(w, 2)
        w = w - 4
        y = y + 2

whatever("error", "aadg")
        `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains(`ERROR!
  File "main.py", line 15, in <module>
    whatever("error", "aadg")

TypeError: whatever() takes 1 positional argument but 2 were given`);
  });

  test("drawgrid with 2 args", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

makeGPanel(-10, 110, -100, 1100)
drawGrid(0, 100, "blue")
        `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("drawGrid2.png");
  });

  test("X11Color test", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

# K5 glass
B = 1.5220
C = 4590  # nanometer^2
# Cauchy equation for refracting index
def n(wavelength):
    return B + C / (wavelength * wavelength)

makeGPanel(-1, 1, -1, 1)
title("Refracting at the K5 glass")
bgColor("black")
setColor("white")
line(-1, 0, 1, 0)


lineWidth(4)
line(-1, 1, 0, 0)
lineWidth(1)

sineAlpha = 0.707

for i in range(51):
     wavelength = 380 + 8 * i
     setColor(X11Color.wavelengthToColor(wavelength))
     sineBeta = sineAlpha / n(wavelength)
     x = (sineBeta - 0.45) * 100 - 0.5  # magnification
     line(0, 0, x, -1)
        `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("X11Color.png");
  });

  test("drawPanelGrid test", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

p1 = GPanel(-10, 110, -0.1, 1.1)
drawPanelGrid(p1, 0, 50, 0, 1.0, "pink")
        `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("drawpanelgrid.png");
  });

  const images = [
    {
      type: "url",
      value:
        "https://cdn.pixabay.com/photo/2025/01/18/15/49/balloons-9342582_1280.png",
    },
    { type: "sprite", value: "sprites/pony_1.gif" },
  ];

  /**
   * image() starts a fetch and decode that the interpreter does not wait for,
   * so execDone() can return with the picture not yet on the canvas. Taking
   * the screenshot at that point compares an empty panel against a snapshot
   * that has the image in it - which is exactly the amount the diffs came out
   * at on CI (23% for the photo, 3% for the sprite, matching what each
   * contributes to the canvas). Waiting for the response covers the fetch and
   * waiting for the canvas to settle covers the decode and paint.
   */
  test("image test", async ({ page }) => {
    for (const image of images) {
      await WTPpage.awaitPyodideReady();
      // Subscribe before running so a fast response cannot be missed.
      const fileName = image.value.split("/").pop()!;
      const loaded = page
        .waitForResponse((r) => r.url().includes(fileName), { timeout: 20000 })
        .catch(() => null);
      await WTPpage.updateEditorContent(`
from gpanel import *
makeGPanel()
image("${image.value}", 0, 0)
    `);
      await WTPpage.runCode();
      await WTPpage.execDone();
      await loaded;
      await WTPpage.awaitCanvasStable();
      await expect(WTPpage.canvas).toHaveScreenshot(`image${image.type}.png`);
    }
  });
  // Draws a 201x201 grid - 40k fillCircle calls - so it legitimately needs
  // longer than the default budget, and the fixture helpers it waits on
  // (execDone) allow up to 180s themselves; without a matching test timeout
  // the test is killed before its own wait can ever succeed.
  test("no moving dots test @slow", async ({ page }) => {
    test.setTimeout(240000);
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

def randomDot(x, y):
    if x * x + y * y < 10000:
        setColor("red")
    else:
        setColor("green")
    pos(x, y)            
    fillCircle(0.5)
    
makeGPanel(-100, 100, -100, 100)

x = -100
while x <= 100:
    y = -100
    while y <= 100:
        randomDot(x, y)
        y = y + 1
    x = x + 1
        `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("noMovingDots.png");
  });
  // Runs, aborts and reruns a gpanel program, then drags the mouse. This used
  // to hang: stop could not interrupt a gpanel program idling in mainloop()
  // (see stop_requested() in async_parser.py). Deliberately left on the
  // default timeout so a regression there fails fast rather than sitting for
  // minutes - it completes in well under 10s when abort works.
  test("no zero division error on rerun", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *

def onMouseDragged(x, y):
    move(x, y)
    fillCircle(10)

def onMousePressed(x, y):
    setColor("red")

makeGPanel(0, 600, 0, 600, mousePressed = onMousePressed, mouseDragged = onMouseDragged)
bgColor("white")
print("gpanel ready")
        `);

    await WTPpage.runCode();
    await WTPpage.waitForOutput("gpanel ready");
    await WTPpage.abortCode();
    await WTPpage.waitUntilIdle();
    await WTPpage.runCode();
    await WTPpage.waitForOutput("gpanel ready");

    const box = (await WTPpage.canvas.boundingBox())!;
    await page.mouse.move(box.x + 50, box.y + 50);
    await page.mouse.down();
    await page.mouse.move(box.x + 150, box.y + 150);
    await page.mouse.up();

    await page.waitForTimeout(1000);
    await expect(WTPpage.canvas).toHaveScreenshot("noZeroDivisionError.png");
  }); // <-- this closing bracket was missing

  test("image scales with panel size", async ({ page }) => {
    const viewports = [
      { width: 800, height: 600 },
      { width: 1400, height: 900 },
    ];

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);

      await WTPpage.awaitPyodideReady();
      await WTPpage.updateEditorContent(`
from gpanel import *
makeGPanel()
image("sprites/pony_1.gif", 0, 0)
    `);

      await WTPpage.runCode();
      await WTPpage.execDone();
      await expect(WTPpage.canvas).toHaveScreenshot(
        `imageScaled${viewport.width}.png`,
      );
    }
  });

  test("pixel and user coordinate conversion", async () => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *
makeGPanel(-1, 1, -1, 1)
w = toUserWidth(2)
ok = (w == 600 and abs(toWindowWidth(31) - 31 / 300) < 1e-9
      and toUserX(-1) == 0 and toUserX(1) == w
      and toUserY(1) == 0 and toUserY(-1) == toUserHeight(2) == w
      and abs(toWindowX(w) - 1) < 1e-6 and abs(toWindowY(0) - 1) < 1e-6
      and abs(toWindowWidth(w) - 2) < 1e-6 and abs(toWindowHeight(w) - 2) < 1e-6)
print("conversions ok" if ok else "conversions wrong")
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput("conversions ok");
  });

  test("sprite with pixel sized offset in an animation loop", async ({
    page,
  }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gpanel import *
from time import sleep

makeGPanel(-1, 1, -1, 1)
enableRepaint(False)
img = getImage("sprites/marble.png")
s = toWindowWidth(31)
y = 0.8
for i in range(100):
    clear()
    line(0, 1, 0, y)
    image(img, -s, y - s)
    repaint()
    y -= 0.005
    sleep(0.01)
print("done")
`);
    await WTPpage.runCode();
    await WTPpage.waitForOutput("done");
    await WTPpage.checkOutput("done");
  });
});
