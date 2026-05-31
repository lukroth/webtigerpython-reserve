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

  test("no moving dots test", async ({ page }) => {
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
});
