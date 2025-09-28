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
        print(e)
    time.sleep(0.1)
  `);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains(
      `<Event(32774-WindowShown {'window': None})>`,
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
      `<Event(32774-WindowShown {'window': None})>`,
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
    await expect(canvas).toHaveScreenshot("pixelarray0.png", {
      timeout: 30000,
    });
    await page.keyboard.press("n");
    await expect(canvas).toHaveScreenshot("pixelarray1.png");
    await page.keyboard.press("n");
    await expect(canvas).toHaveScreenshot("pixelarray2.png");
    await page.keyboard.press("n");
    await expect(canvas).toHaveScreenshot("pixelarray3.png");
    await page.keyboard.press("n");
    await expect(canvas).toHaveScreenshot("pixelarray4.png");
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
});
