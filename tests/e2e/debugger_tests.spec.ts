import { test, expect } from "@playwright/test";
import { WTPPage } from "./fixtures";

test.describe("Application", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto("?debug_mode=true");
    await page.setViewportSize({ width: 1000, height: 600 });
    // this is needed to omit the platform suffix so our testing pipelines work
    testInfo.snapshotSuffix = "";
    await WTPpage.awaitPyodideReady();
  });

  test("recursion", async ({ page }) => {
    await WTPpage.updateEditorContent(`
def recursive_sum(arr):
    if len(arr) == 0:
        return 0
    return arr[0] + recursive_sum(arr[1:]) 
myarray = [3, 2, 4, 1]
result = recursive_sum(myarray)
print(result)     
`);
    await WTPpage.startDebugger();
    await WTPpage.debuggerSteps(11);
    await page.getByTestId("debuggerTab").click({ timeout: 3000 });
    await page.waitForTimeout(3000);
    const parentNodes = page.locator('[data-testid$="-parentNode"]');
    const count = await parentNodes.count();
    expect(count).toBe(12);
  });

  test("classes", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 1000 });
    await WTPpage.updateEditorContent(`
class Person:
    def __init__(self, name, age):
        self.name = name
        self.age = age

    def greet(self):
        print(f"Hallo")

    def has_birthday(self):
        self.age += 1
        print(f"Happy Birthday")

person = Person("Maria", 25)
`);

    await WTPpage.startDebugger();
    await WTPpage.debuggerSteps(9);
    await page.getByTestId("debuggerTab").click({ timeout: 3000 });
    await expect(page.getByText("Instance: Person")).toBeVisible();
  });

  test("lists", async ({ page }) => {
    await WTPpage.updateEditorContent(`
list = []
list.append(list)
list2 = [1,list]
list3 = [list, [list2,2,3]]
`);

    await WTPpage.startDebugger();
    await WTPpage.debuggerSteps(4);
    await page.getByTestId("debuggerTab").click({ timeout: 3000 });
    await page.waitForTimeout(3000);
    const parentNodes = page.locator('[data-testid$="-parentNode"]');
    const count = await parentNodes.count();
    expect(count).toBe(5);
  });

  test("turtleWithBreakpoint", async ({ page }) => {
    await WTPpage.updateEditorContent(`
from gturtle import *

makeTurtle()
setPenWidth(5)
i = 1
if i % 2 == 0:
    setPenColor("red")
else:
    setPenColor("green")
forward(40)
right(90)
forward(40)
left(90)
forward(40)
`);
    await WTPpage.toggleBreakpoint(14);
    await WTPpage.startDebugger();
    await WTPpage.execDone();
    await WTPpage.nextBreakpoint();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("turtleWithBreakpoint.png");
  });
  test("repeat loop", async ({ page }) => {
    await WTPpage.updateEditorContent(`
count = 0
repeat 3:
    count += 1
print(count)
`);
    await WTPpage.startDebugger();
    await WTPpage.nextBreakpoint();
    await WTPpage.execDone();
    await WTPpage.waitForOutput("3");
    await expect(page.getByText("SyntaxError")).toHaveCount(0);
  });

  test("finish the program", async ({ page }) => {
    await WTPpage.updateEditorContent(`
myarray = [3, 2, 4, 1]
print(myarray)
`);
    await WTPpage.startDebugger();
    await WTPpage.debuggerSteps(3);
    await WTPpage.checkOutput(`
[3, 2, 4, 1]
      `);
  });

  // A breakpoint inside an imported file (not main.py) - the debugger has to
  // pause there and then correctly resume execution back across the file
  // boundary, which the multifile feature could plausibly have disturbed.
  test("breakpoint inside an imported module", async ({ page }) => {
    await WTPpage.createFile("lib.py");
    await WTPpage.updateEditorContent(`
def add(a, b):
    result = a + b
    return result
`);
    await WTPpage.toggleBreakpoint(2);
    await WTPpage.openFile("main.py");
    await WTPpage.updateEditorContent(`
from lib import add
x = add(2, 3)
print(x)
`);
    await WTPpage.startDebugger();
    await WTPpage.nextBreakpoint();
    await WTPpage.execDone();
    // Resumes past the only breakpoint and runs to completion.
    await WTPpage.nextBreakpoint();
    await WTPpage.execDone();
    await WTPpage.checkOutputContains("5");
  });
});
