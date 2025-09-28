import { test } from "@playwright/test";
import { WTPPage } from "./fixtures";

let program_list = [
  {
    name: "repeat_test",
    program: `repeat 4:
    print('test')

x = 10

repeat:
    print('test2')
    x = x - 1
    if(x < 0):
        break`,
    output: `test test test test test2 test2 test2 test2 test2 test2 test2 test2 test2 test2 test2`,
  },
  {
    name: "numpy_test",
    program: `import numpy as np
print(np.ones(3))`,
    output: `[1. 1. 1.]`,
  },
  {
    name: "error_test1",
    program: `i = 1
i[1]`,
    output: `ERROR!
  File "main.py", line 2, in <module>
    i[1]
TypeError: 'int' object is not subscriptable`,
  },
  {
    name: "error_test2",
    program: `print23)`,
    output: `ERROR!
  line 1
    print23)
There is a missing left bracket or parenthesis: '('.`,
  },
  {
    name: "list_accessors",
    program: `x = [1,2,3]
x.first = 10
x.last = 10
print(x)`,
    output: `[10, 2, 10]`,
  },
];

test.describe("Application", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto("?lang=en");
  });

  test("program_execution", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    for (let i = 0; i < program_list.length; i++) {
      console.log("running python program: " + program_list[i].name);
      await WTPpage.updateEditorContent(program_list[i].program);
      await WTPpage.runCode();
      await WTPpage.execDone();
      await WTPpage.checkOutput(program_list[i].output);
    }
  });
  test("program_execution_tj", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
print()
x = input("enter an int")
y = input("enter a float")
z = input("enter a string")
print(x,y,z)
print(type(x), type(y), type(z))
`);
    await WTPpage.runCode();
    await page.waitForTimeout(500);
    await WTPpage.writeTextInput("4");
    await page.waitForTimeout(500);
    await WTPpage.writeTextInput("4.5");
    await page.waitForTimeout(500);
    await WTPpage.writeTextInput("test");
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
4 4.5 test
<class 'int'> <class 'float'> <class 'str'>
`);
  });

  test("program_execution_vanilla", async ({ page }) => {
    await WTPpage.goto("/?vanilla_python=true");
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
print()
x = input("enter an int")
y = input("enter a float")
z = input("enter a string")
print(x,y,z)
print(type(x), type(y), type(z))
`);
    await WTPpage.runCode();
    await page.waitForTimeout(500);
    await WTPpage.writeTextInput("4");
    await page.waitForTimeout(500);
    await WTPpage.writeTextInput("4.5");
    await page.waitForTimeout(500);
    await WTPpage.writeTextInput("test");
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
4 4.5 test
<class 'str'> <class 'str'> <class 'str'>
`);
  });
});
