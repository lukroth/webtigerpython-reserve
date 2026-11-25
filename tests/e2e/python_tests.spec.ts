import { expect, test } from "@playwright/test";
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
    // The import name differs from the package name (scikit-learn), which
    // once made the package silently fail to load. Uses a dataset bundled
    // with sklearn - the fetch_* ones download from the internet.
    name: "sklearn_test",
    program: `from sklearn.datasets import load_iris
from sklearn.neighbors import KNeighborsClassifier
X, y = load_iris(return_X_y=True)
model = KNeighborsClassifier(n_neighbors=1).fit(X, y)
print(len(X), model.score(X, y))`,
    output: `150 1.0`,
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
  test("runtime syntax error in single-file mode doesn't wipe the editor", async ({
    page,
  }) => {
    // A syntax error TigerPython's static checker doesn't catch (unlike
    // e.g. a missing colon after "if") reaches Python's own compile() at
    // runtime, which used to route through findAndOpenFile()'s
    // open-file-from-fs event straight into a file-worker readFileFS()
    // call - but single-file mode has no file worker content for main.py,
    // so that 404'd and cleared the editor buffer to "".
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent("with test");
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutputContains("SyntaxError");

    const lines = await page.locator(".cm-line").allTextContents();
    expect(lines).toEqual(["with test"]);
  });

  test("a failing import reports only the user's own frames", async ({
    page,
  }) => {
    // An import of a module that does not exist fails with no user frame in
    // the traceback, so serialize_traceback trims by filename - and an empty
    // filename used to match every line, spilling the runtime's own
    // /tmp/python_runner/runner.py frames into the console. It also left the
    // editor pointed at that file, which does not exist in the workspace.
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(
      "from xlkjlsfd import *\n\nforward(100)\n",
    );
    await WTPpage.runCode();
    await WTPpage.checkOutputContains("ModuleNotFoundError");

    const output = (await WTPpage.getConsoleOutput()) ?? "";
    expect(output).not.toContain("python_runner");
    expect(output).toContain("main.py");

    // and the editor still holds the user's code
    expect(await page.locator(".cm-line").first().textContent()).toContain(
      "from xlkjlsfd import *",
    );
  });

  test("a traceback across files uses one path spelling", async ({ page }) => {
    // The entry point arrives already relative while other workspace files
    // came through as absolute paths with only the session directory removed,
    // so one traceback showed both "main.py" and "/dings.py".
    await WTPpage.awaitPyodideReady();
    await WTPpage.uploadFile(
      "dings.py",
      Buffer.from("def dings():\n    print(x)\n"),
    );
    await WTPpage.updateEditorContent("from dings import *\n\ndings()\n");
    await WTPpage.runCode();
    await WTPpage.checkOutputContains("NameError");

    const output = (await WTPpage.getConsoleOutput()) ?? "";
    expect(output).toContain('File "main.py"');
    expect(output).toContain('File "dings.py"');
    expect(output).not.toContain('"/dings.py"');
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

  test("run_after_error_inside_library_vanilla", async ({ page }) => {
    await WTPpage.goto("/?vanilla_python=true");
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
import PIL.Image as img
bild = img.new("RGB", (10, 10))
bild.putpixel((10, 0), (1, 2, 3))
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutputContains("IndexError: image index out of range");
    await WTPpage.updateEditorContent(`print("still works")`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput("still works");
  });

  test("run_with_load_python_false", async ({ page }) => {
    await WTPpage.goto("/?load_python=false");
    await WTPpage.updateEditorContent(`print("loaded on run")`);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains("loaded on run", { timeout: 120000 });
    await WTPpage.execDone();
    await WTPpage.updateEditorContent(`print("second run")`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput("second run");
  });
});
