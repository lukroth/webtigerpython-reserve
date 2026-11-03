import { expect, test, type Locator } from "@playwright/test";
import { WTPPage } from "./fixtures";

// toHaveScreenshot()'s own `timeout` only bounds capturing a *stable* image -
// once it has one it compares a single time and fails, it never re-compares
// (measured: a mismatch against a stable canvas fails in ~500ms, not at the
// 30s timeout). That makes it race the example's own progress in two ways:
// "pygame ready" is printed before main() even starts, and the examples then
// lazily fetch their sprite data over the network (see the lazy loadAssets
// call in pyodideworker.ts), so on a cold cache the canvas is still blank when
// the comparison happens; likewise a keyboard press needs the Python event
// loop to pick it up and redraw before the next frame exists. Wrapping in
// toPass() retries the comparison itself until the frame is actually drawn.
async function expectCanvasFrame(
  canvas: Locator,
  name: string,
  options: { maxDiffPixelRatio?: number } = {},
) {
  await expect(async () => {
    await expect(canvas).toHaveScreenshot(name, options);
  }).toPass({ timeout: 30000 });
}

test.describe("Application", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    // this is needed to omit the platform suffix so our testing pipelines work
    testInfo.snapshotSuffix = "";
  });

  test("pygame colored squares", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
import pygame
import time

pygame.init()
screen = pygame.display.set_mode((0, 0))
screen.fill((0, 0, 0))

g = 255
original_size = min(screen.get_size())
current_size = original_size

repeat 25:
    c = (g, 0, g)
    border = (original_size-current_size)/2
    r = (border, border, current_size, current_size)
    pygame.draw.rect(screen, c, r)
    g = g - 10
    current_size = current_size - original_size/25

pygame.display.flip()
print("drawing finished")
time.sleep(10)
  `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains("drawing finished");
    await expect(WTPpage.canvas).toHaveScreenshot("coloredSquares.png", {
      timeout: 30000,
    });
  });

  test("pygame keyboard events", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
import pygame
import time

pygame.init()
screen = pygame.display.set_mode((0, 0))

while True:
    for e in pygame.event.get():
        if e.type == pygame.KEYDOWN or e.type == pygame.KEYUP or e.type == pygame.WINDOWSHOWN or e.type == pygame.TEXTINPUT:
          print(e)
    time.sleep(0.1)
  `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains(
      `<Event(32773-WindowShown {'window': None})>`,
    ); //now it is ready to receive events
    await page.keyboard.press("r");
    await page.waitForTimeout(200);
    await page.keyboard.press("g");
    await page.waitForTimeout(200);
    await page.keyboard.press(" ");
    await page.waitForTimeout(1000);
    await WTPpage.checkOutputContains(`
<Event(768-KeyDown {'unicode': 'r', 'key': 114, 'mod': 0, 'scancode': 21, 'window': None})>
<Event(771-TextInput {'text': 'r', 'window': None})>
<Event(769-KeyUp {'unicode': 'r', 'key': 114, 'mod': 0, 'scancode': 21, 'window': None})>
<Event(768-KeyDown {'unicode': 'g', 'key': 103, 'mod': 0, 'scancode': 10, 'window': None})>
<Event(771-TextInput {'text': 'g', 'window': None})>
<Event(769-KeyUp {'unicode': 'g', 'key': 103, 'mod': 0, 'scancode': 10, 'window': None})>
<Event(768-KeyDown {'unicode': ' ', 'key': 32, 'mod': 0, 'scancode': 44, 'window': None})>
<Event(771-TextInput {'text': ' ', 'window': None})>
<Event(769-KeyUp {'unicode': ' ', 'key': 32, 'mod': 0, 'scancode': 44, 'window': None})>
        `);
  });

  test("pygame mouse events", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
import pygame
import time
pygame.init()
screen = pygame.display.set_mode((0, 0))

while True:
    for e in pygame.event.get():
        print(e)
    time.sleep(0.1)
        `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains(
      `<Event(32773-WindowShown {'window': None})>`,
    ); //now it is ready to receive events
    await page.mouse.move(0, 0);
    let canvas_box = await WTPpage.canvas.boundingBox();
    let canvas_center = {
      x: canvas_box!.x + canvas_box!.width / 2,
      y: canvas_box!.y + canvas_box!.height / 2,
    };
    await page.mouse.move(canvas_center.x, canvas_center.y, { steps: 20 });
    await page.waitForTimeout(200);
    await page.mouse.click(canvas_center.x, canvas_center.y);
    await page.waitForTimeout(1000);
    await WTPpage.checkOutputContains("<Event(1024-MouseMotion");
    await WTPpage.checkOutputContains("<Event(1025-MouseButtonDown");
    await WTPpage.checkOutputContains("<Event(1026-MouseButtonUp");
  });

  test("pygame examples pixelarray", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from pygame.examples import *
print("pygame ready")
pixelarray.main()
        `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains(`pygame ready`); //now it is ready to receive events
    let canvas = WTPpage.canvas;
    await expectCanvasFrame(canvas, "pixelarray0.png");
    await page.keyboard.press("n");
    await expectCanvasFrame(canvas, "pixelarray1.png");
    await page.keyboard.press("n");
    await expectCanvasFrame(canvas, "pixelarray2.png");
    await page.keyboard.press("n");
    await expectCanvasFrame(canvas, "pixelarray3.png");
    await page.keyboard.press("n");
    await expectCanvasFrame(canvas, "pixelarray4.png");
  });

  test("pygame examples aliens", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await page.setViewportSize({ width: 1500, height: 1500 });
    await WTPpage.updateEditorContent(`
from pygame.examples import *
print("pygame ready")
aliens.main()
        `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains(`pygame ready`, { timeout: 30000 });
    let canvas = WTPpage.canvas;
    await expectCanvasFrame(canvas, "aliens.png", { maxDiffPixelRatio: 0.05 });
  });

  test("pygame test quit event", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
import pygame

# Initialize Pygame
pygame.init()

# Set up the display
screen = pygame.display.set_mode((400, 300))
pygame.display.set_caption("Quit Event Test")

# Main game loop
running = True
print("ready")
while running:
    # Event handling
    for event in pygame.event.get():
        # Check for quit event (closing window)
        if event.type == pygame.QUIT:
            running = False
    
    # Fill screen with a background color
    screen.fill((255, 255, 255))  # White background
    
    # Update the display
    pygame.display.flip()

# Quit Pygame
print("quit")
pygame.quit()
        `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains(`ready`, { timeout: 30000 });
    page.getByTestId("pygameQuitButton").click();
    await WTPpage.checkOutputContains(`quit`);
  });

  test("pygame error", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`import pygame
import sys

# Initialize Pygame
pygame.init()

# Set up display
width, height = 800, 600
screen = pygame.display.set_mode((width, height))
pygame.display.set_caption("Minimal Pygame Example")

# Main loop
running = True
while running:
    for event in pygame.even.get():
        if event.type == pygame.QUIT:
            running = False

    # Fill the screen with a color (e.g., white)
    screen.fill((255, 255, 255))

    # Update the display
    pygame.display.flip()

# Quit Pygame
pygame.quit()
sys.exit()

        `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains(`ERROR!
  File "main.py", line 15, in <module>
    for event in pygame.even.get():
AttributeError: module 'pygame' has no attribute 'even'. Did you mean: 'event'?
`);
  });
  test("pygame event registered", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
import pygame
import sys

pygame.init()
screen = pygame.display.set_mode((800, 600))
pygame.display.set_caption("Key State Tracker")
clock = pygame.time.Clock()

keys_pressed = set()

running = True
print('ready')
while running:
    clock.tick(60)
    
    for event in pygame.event.get():
        if event.type == pygame.QUIT:
            running = False
        elif event.type == pygame.KEYDOWN:
            key_name = pygame.key.name(event.key)
            keys_pressed.add(key_name)
            print(f"Key pressed: {key_name}")
            print(f"Currently held: {keys_pressed}")
        elif event.type == pygame.KEYUP:
            key_name = pygame.key.name(event.key)
            keys_pressed.discard(key_name)
            print(f"Key released: {key_name}")
            print(f"Currently held: {keys_pressed}")
    
    screen.fill((255, 255, 255))
    pygame.display.flip()

pygame.quit()
sys.exit()
  `);
    async function testKeyPress() {
      await WTPpage.runCode();
      await WTPpage.checkOutputContains("ready");
      await page.keyboard.press("x");
      await WTPpage.checkOutputContains(`
      Key pressed: x
Currently held: {'x'}
Key released: x
Currently held: set()
`);
    }
    await testKeyPress();
    await WTPpage.abortButton.click();
    await WTPpage.awaitPyodideReady();
    await testKeyPress();
    await page.getByTestId("pygameQuitButton").click();
    await testKeyPress();
  });
});
