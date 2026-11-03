import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

//#region Global Setup

test.describe("FileSystem Tests", () => {
  let WTPpage: WTPPage;

  // global timeout
  test.setTimeout(100000); // 100 seconds

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 1000, height: 600 });
    // this is needed to omit the platform suffix so our testing pipelines work
    testInfo.snapshotSuffix = "";

    // Open the FileSystem sidebar by clicking the folder button
    await openFileSystemSidebar(page);
  });

  //#endregion

  //#region Helper Functions

  /**
   * The CodeMirror editor showing the current file.
   *
   * One editor is mounted per open file and all but the current one are
   * hidden with v-show, so visibility - not focus - is what identifies it.
   * This used to match .cm-focused, but focus is applied in a setTimeout
   * after the content loads and is lost to anything else that takes it, so
   * the editor could be showing the right file with no match here at all.
   */
  function getActiveEditor(page: any) {
    return page.locator(".cm-editor:visible").first();
  }

  /**
   * Opens the FileSystem sidebar.
   *
   * Delegates to the fixture, which checks whether the file tree is actually
   * the topmost element at its own position rather than merely "visible": the
   * drawer keeps its layout box while collapsed and the editor pane sits on
   * top of it, so a visibility check passes while every click on a file is
   * silently intercepted by the CodeMirror pane.
   */
  async function openFileSystemSidebar(_page: any) {
    await WTPpage.openFileSidebar();
  }

  /**
   * Helper function to perform drag and drop between two elements
   */
  async function dragAndDrop(
    page: any,
    sourceElement: any,
    targetElement: any,
  ) {
    const sourceBox = await sourceElement.boundingBox();
    const targetBox = await targetElement.boundingBox();

    if (sourceBox && targetBox) {
      await page.mouse.move(
        sourceBox.x + sourceBox.width / 2,
        sourceBox.y + sourceBox.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        targetBox.x + targetBox.width / 2,
        targetBox.y + targetBox.height / 2,
        { steps: 10 },
      );
      await page.mouse.up();
    }
  }

  /**
   * Opens a collapsed directory action menu (the new "+" UI) if needed.
   */
  async function expandDirectoryActions(page: any, directoryActions: any) {
    const expandedActions = directoryActions.locator(".expanded-actions");
    if (await expandedActions.isVisible().catch(() => false)) {
      return;
    }

    const plusButton = directoryActions
      .getByTestId("addFileOrDirectoryBtn")
      .first();

    await plusButton.waitFor({ state: "visible", timeout: 10000 });
    await plusButton.click();
    await expandedActions.waitFor({ state: "visible", timeout: 5000 });
  }

  /**
   * Gets the root directory actions container from the file tree.
   */
  async function getRootDirectoryActions(page: any) {
    const rootItem = page
      .locator(".file-list .file-list-item.root-item")
      .first();
    await rootItem.waitFor({ state: "visible", timeout: 10000 });

    const directoryActions = rootItem.locator(".directory-actions");
    await directoryActions.waitFor({ state: "visible", timeout: 10000 });

    return directoryActions;
  }

  /**
   * Opens the root "create file" dialog via the new + menu.
   */
  async function openRootCreateFileDialog(page: any) {
    const rootActions = await getRootDirectoryActions(page);
    await expandDirectoryActions(page, rootActions);

    const addFileButton = rootActions.getByTestId("addFileBtn");
    await addFileButton.waitFor({ state: "visible", timeout: 5000 });
    await addFileButton.click();
  }

  /**
   * Opens the root "create directory" dialog via the new + menu.
   */
  async function openRootCreateDirectoryDialog(page: any) {
    const rootActions = await getRootDirectoryActions(page);
    await expandDirectoryActions(page, rootActions);

    const addDirButton = rootActions.getByTestId("addFolderBtn");
    await addDirButton.waitFor({ state: "visible", timeout: 5000 });
    await addDirButton.click();
  }

  /**
   * Opens the root "upload files" picker via the new + menu.
   */
  async function openRootUploadDialog(page: any) {
    const rootActions = await getRootDirectoryActions(page);
    await expandDirectoryActions(page, rootActions);

    const uploadButton = rootActions.getByTestId("uploadFilesBtn");
    await uploadButton.waitFor({ state: "visible", timeout: 5000 });
    await uploadButton.click();
  }

  /**
   * Helper function to create a directory with robust input handling
   */
  async function createDirectoryRobust(page: any, directoryName: string) {
    await openRootCreateDirectoryDialog(page);

    // Wait for and handle the text input dialog with fallbacks
    const textInput = page.locator('input[type="text"][placeholder="newdir"]');
    await textInput.waitFor({ state: "visible", timeout: 5000 });

    // Ensure the input is focused - try clicking first as fallback
    try {
      await textInput.click();
    } catch {
      // If click fails, try to focus programmatically
      await textInput.focus();
    }

    await page.keyboard.type(directoryName);
    await page.keyboard.press("Enter");

    // Wait for the dialog to close
    await textInput.waitFor({ state: "hidden", timeout: 3000 });
  }

  /**
   * Hover-reveals and expands the action buttons on a named tree row, so items
   * can be created inside it. The create dialogs take one plain name, never a
   * path, so nesting is expressed by where the item is made.
   */
  async function expandItemActions(page: any, itemName: string) {
    const row = page
      .locator(".file-list .file-list-item")
      .filter({ hasText: itemName })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.hover();
    const actions = row.locator(".directory-actions");
    await actions.waitFor({ state: "visible", timeout: 10000 });
    const expanded = actions.locator(".expanded-actions");
    if (!(await expanded.isVisible().catch(() => false))) {
      await actions.getByTestId("addFileOrDirectoryBtn").first().click();
      await expanded.waitFor({ state: "visible", timeout: 5000 });
    }
    await page.waitForTimeout(300);
    return actions;
  }

  /** Creates a directory inside an existing one. */
  async function createDirectoryIn(page: any, parent: string, name: string) {
    const actions = await expandItemActions(page, parent);
    await actions.getByTestId("addFolderBtn").click();
    const input = page.locator('input[type="text"][placeholder="newdir"]');
    await input.waitFor({ state: "visible", timeout: 5000 });
    await input.click().catch(() => input.focus());
    await page.keyboard.type(name);
    await page.keyboard.press("Enter");
    await input.waitFor({ state: "hidden", timeout: 5000 });
  }

  /** Creates a file inside an existing directory. */
  async function createFileIn(page: any, parent: string, name: string) {
    const actions = await expandItemActions(page, parent);
    await actions.getByTestId("addFileBtn").click();
    const input = page.locator('input[type="text"][placeholder="new.py"]');
    await input.waitFor({ state: "visible", timeout: 5000 });
    await input.click().catch(() => input.focus());
    await page.keyboard.type(name);
    await page.keyboard.press("Enter");
    await input.waitFor({ state: "hidden", timeout: 5000 });
  }

  /**
   * Helper function to create a file with robust input handling
   */
  async function createFileRobust(page: any, fileName: string) {
    await openRootCreateFileDialog(page);

    // Wait for and handle the text input dialog with fallbacks
    const textInput = page.locator('input[type="text"][placeholder="new.py"]');
    await textInput.waitFor({ state: "visible", timeout: 5000 });

    // Ensure the input is focused - try clicking first as fallback
    try {
      await textInput.click();
    } catch {
      // If click fails, try to focus programmatically
      await textInput.focus();
    }

    await page.keyboard.type(fileName);
    await page.keyboard.press("Enter");

    // Wait for the dialog to close
    await textInput.waitFor({ state: "hidden", timeout: 3000 });
  }

  /**
   * Helper function to create a file within a directory using hover buttons
   */
  async function createFileInDirectoryRobust(
    page: any,
    directoryElement: any,
    fileName: string,
  ) {
    // Hover over directory to show action buttons
    await directoryElement.hover();

    // Find the directory actions within the file list item containing the directory
    const directoryActions = directoryElement
      .locator("..")
      .locator(".directory-actions");
    await directoryActions.waitFor({ state: "visible", timeout: 10000 });
    await expandDirectoryActions(page, directoryActions);
    const addFileButton = directoryActions.getByTestId("addFileBtn");
    await addFileButton.click();

    // Wait for and handle the text input dialog with fallbacks
    const textInput = page.locator('input[type="text"][placeholder="new.py"]');
    await textInput.waitFor({ state: "visible", timeout: 5000 });

    // Ensure the input is focused - try clicking first as fallback
    try {
      await textInput.click();
    } catch {
      await textInput.focus();
    }

    await page.keyboard.type(fileName);
    await page.keyboard.press("Enter");

    // Wait for the dialog to close
    await textInput.waitFor({ state: "hidden", timeout: 3000 });
  }

  /**
   * Helper function to create a directory within another directory using hover buttons
   */
  async function createDirectoryInDirectoryRobust(
    page: any,
    directoryElement: any,
    directoryName: string,
  ) {
    // Hover over directory to show action buttons
    await directoryElement.hover();

    // Find the directory actions within the file list item containing the directory
    const directoryActions = directoryElement
      .locator("..")
      .locator(".directory-actions");
    await directoryActions.waitFor({ state: "visible", timeout: 10000 });
    await expandDirectoryActions(page, directoryActions);
    const addDirButton = directoryActions.getByTestId("addFolderBtn");
    await addDirButton.click();

    // Wait for and handle the text input dialog with fallbacks
    const textInput = page.locator('input[type="text"][placeholder="newdir"]');
    await textInput.waitFor({ state: "visible", timeout: 5000 });

    // Ensure the input is focused - try clicking first as fallback
    try {
      await textInput.click();
    } catch {
      await textInput.focus();
    }

    await page.keyboard.type(directoryName);
    await page.keyboard.press("Enter");

    // Wait for the dialog to close
    await textInput.waitFor({ state: "hidden", timeout: 3000 });
  }

  //#endregion

  test.describe("File Syncing", () => {
    test("Don't replace repeat in user fs", async ({ page }) => {
      await WTPpage.awaitPyodideReady();
      let code = `
repeat 4:
      print(123)
    `;
      await WTPpage.updateEditorContent(code);
      await WTPpage.runCode();
      await WTPpage.execDone();
      await expect(WTPpage.editor).toHaveText(code);
    });
    test("Don't replace repeat in user fs additional file", async ({
      page,
    }) => {
      await WTPpage.awaitPyodideReady();
      let code = `
from library import *
func()
    `;
      await WTPpage.updateEditorContent(code);
      await createFileRobust(page, "library.py");
      await page.waitForTimeout(1000);
      let librarycode = `
def func():
  repeat 4:
    print(123)
    `;
      await WTPpage.updateEditorContent(librarycode);
      await WTPpage.runCode();
      await WTPpage.execDone();
      await expect(WTPpage.editor).toHaveText(librarycode);
    });
  });

  //#region File Operations

  test.describe("File Operations", () => {
    test("handle duplicate file names", async ({ page }) => {
      // Test that duplicate file names get incremented
      // Create first file
      await createFileRobust(page, "duplicate.py");

      // Create second file with same name
      await createFileRobust(page, "duplicate.py");

      const fileList = page.locator(".file-list");
      await expect(fileList.getByText("duplicate.py")).toBeVisible();
      await expect(fileList.getByText("duplicate(1).py")).toBeVisible();
    });

    test("upload a file", async ({ page }) => {
      // Test file upload functionality
      // Create a test file content
      const fileContent = "print('Hello from uploaded file!')";
      const fileName = "uploaded_file.py";

      // Use page.setInputFiles to simulate file upload
      const fileChooserPromise = page.waitForEvent("filechooser", {
        timeout: 10000,
      });
      await openRootUploadDialog(page);
      const fileChooser = await fileChooserPromise;

      // Create a temporary file for upload simulation
      await fileChooser.setFiles({
        name: fileName,
        mimeType: "text/plain",
        buffer: Buffer.from(fileContent),
      });

      // Verify the file appears in the file list
      const fileList = page.locator(".file-list");
      await expect(fileList.getByText(fileName)).toBeVisible({
        timeout: 15000,
      });
    });
  });
  //#endregion

  //#region Directory Operations

  test.describe("Directory Operations", () => {
    test("create a new directory", async ({ page }) => {
      // Test creating a new directory
      await createDirectoryRobust(page, "test_folder");

      // Verify directory appears in the file list
      const fileList = page.locator(".file-list");
      await expect(fileList.getByText("test_folder")).toBeVisible();
    });

    test("create nested directories", async ({ page }) => {
      // Test creating nested directory structure
      await createDirectoryRobust(page, "parent");
      await createDirectoryIn(page, "parent", "child");
      await createDirectoryIn(page, "child", "nested");

      // Verify
      const fileList = page.locator(".file-list");
      await expect(fileList.getByText("parent")).toBeVisible();
      await expect(fileList.getByText("child")).toBeVisible();
      await expect(fileList.getByText("nested")).toBeVisible();
    });

    test("expand and collapse directories", async ({ page }) => {
      // Test directory expansion and collapse
      await createDirectoryRobust(page, "expandable");

      // Create a file in the directory
      await createDirectoryRobust(page, "expandable");
      await createFileIn(page, "expandable", "nested_file.py");

      // Test collapse
      const expandableDir = page.locator(".file-list").getByText("expandable");
      const fileList = page.locator(".file-list");

      await expandableDir.click();
      await expect(fileList.getByText("nested_file.py")).not.toBeVisible();

      // Test expand
      await expandableDir.click();
      await expect(fileList.getByText("nested_file.py")).toBeVisible();
    });

    test("create file in directory via context menu", async ({ page }) => {
      // Test creating a file inside a directory
      await createDirectoryRobust(page, "container");

      const fileList = page.locator(".file-list");
      const containerDir = fileList.getByText("container");

      // Create file in directory using helper
      await createFileInDirectoryRobust(page, containerDir, "inner_file.py");

      // see if child_file is visible
      await expect(fileList.getByText("inner_file.py")).toBeVisible({
        timeout: 10000,
      });
    });

    test("create directory in directory via context menu", async ({ page }) => {
      // Test creating a subdirectory inside a directory
      await createDirectoryRobust(page, "parent_dir");

      const fileList = page.locator(".file-list");
      const parentDir = fileList.getByText("parent_dir");

      await createDirectoryInDirectoryRobust(page, parentDir, "child_dir");

      // see if child_dir is present
      await expect(fileList.getByText("child_dir")).toBeVisible({
        timeout: 10000,
      });
    });
  });

  //#endregion

  //#region Drag and Drop Operations

  test.describe("Drag and Drop Operations", () => {
    test("move file to directory via drag and drop", async ({ page }) => {
      // Test dragging a file into a directory
      await createFileRobust(page, "draggable.py");

      await createDirectoryRobust(page, "target_folder");

      await page.waitForTimeout(500); // Wait for UI to update

      const fileList = page.locator(".file-list");
      const draggableFile = fileList.getByText("draggable.py");
      const targetDir = fileList.getByText("target_folder");

      // Perform drag and drop
      await dragAndDrop(page, draggableFile, targetDir);

      // Verify file is moved to directory
      await expect(fileList.getByText("draggable.py")).toBeVisible({
        timeout: 10000,
      });
      await page.waitForTimeout(100); // without this, firefox fails the test sometimes
      await targetDir.click(); // Collapse target directory
      await page.waitForTimeout(100); // without this, firefox fails the test sometimes
      await expect(fileList.getByText("draggable.py")).not.toBeVisible({
        timeout: 10000,
      });
    });

    test("move directory to another directory via drag and drop", async ({
      page,
    }) => {
      // Test dragging a directory into another directory
      // Create source directory
      await createDirectoryRobust(page, "source_dir");

      // Create target directory
      await createDirectoryRobust(page, "target_dir");

      const fileList = page.locator(".file-list");
      const sourceDir = fileList.getByText("source_dir");
      const targetDir = fileList.getByText("target_dir");

      // Perform drag and drop
      await dragAndDrop(page, sourceDir, targetDir);

      // Verify directory is moved
      await expect(fileList.getByText("source_dir")).toBeVisible({
        timeout: 10000,
      });
      await page.waitForTimeout(100); // without this, firefox fails the test sometimes
      await targetDir.click(); // Collapse target directory
      await page.waitForTimeout(100); // without this, firefox fails the test sometimes

      await expect(fileList.getByText("source_dir")).not.toBeVisible({
        timeout: 10000,
      });
    });
  });

  //#endregion

  //#region Error Handling

  test.describe("Error Handling", () => {
    test("handle empty file names", async ({ page }) => {
      // Test handling of empty file names
      await openRootCreateFileDialog(page);

      const textInput = page.locator(
        'input[type="text"][placeholder="new.py"]',
      );
      await textInput.fill("   ", { timeout: 10000 }); // Empty/whitespace only
      await page.keyboard.press("Enter");

      // The dialog validates as you type, so the name is refused before it is
      // submitted: the message appears under the field and the dialog stays.
      await expect(page.locator(".v-messages__message")).toContainText(
        /empty/i,
        {
          timeout: 10000,
        },
      );
      await expect(textInput).toBeVisible();
    });

    test("handle cancelled operations", async ({ page }) => {
      // Test handling of cancelled file operations
      await openRootCreateFileDialog(page);

      // Cancel the dialog by pressing Escape
      await page.keyboard.press("Escape");

      // Verify no new file was created
      const fileList = page.locator(".file-list");
      const fileItems = fileList.locator("li");
      const initialCount = await fileItems.count();

      // Verify count hasn't changed (only main.py exist)
      await expect(fileItems).toHaveCount(initialCount);
    });
  });

  //#endregion

  //#region bigger tests
  test.describe("Bigger tests", () => {
    test("FileSystem CRUD", async ({ page }) => {
      // Verify the sidebar is visible
      const fileSystemSidebar = page.locator(".file-system-sidebar");
      await expect(fileSystemSidebar).toBeVisible({ timeout: 10000 });

      // Verify main.py is present
      const fileList = page.locator(".file-list");
      const mainPyFile = fileList.getByText("main.py");
      await expect(mainPyFile).toBeVisible();

      // Step 2: Write "hello" to main.py

      // Find the CodeMirror editor and write "hello"
      await page.locator(".cm-editor").first().click();
      await page.keyboard.type("hello");

      // Verify the content was written
      const editorContent = await getActiveEditor(page).textContent();
      expect(editorContent).toContain("hello");

      // Step 3: Create file abc.py via the button on the root & write "abc" to it
      await createFileRobust(page, "abc.py");

      // Verify abc.py appears in the file list
      await expect(fileList.getByText("abc.py")).toBeVisible({
        timeout: 5000,
      });

      await page.waitForTimeout(300);
      await page.keyboard.type("abc");
      await page.waitForTimeout(300);

      // Step 4: Create file a/b/c/deep.py via the button on the root
      await createDirectoryRobust(page, "z1");
      await createDirectoryIn(page, "z1", "z2");
      await createDirectoryIn(page, "z2", "z3");
      await createFileIn(page, "z3", "deep.py");

      // Verify the nested directory structure was created
      // First, check if directory 'a' exists
      const dirA = fileList.getByText("z1");
      await expect(dirA).toBeVisible({ timeout: 5000 });
      // Check if directory 'b' exists
      const dirB = fileList.getByText("z2");
      await expect(dirB).toBeVisible({ timeout: 5000 });
      // Check if directory 'c' exists
      const dirC = fileList.getByText("z3");
      await expect(dirC).toBeVisible({ timeout: 5000 });

      // Verify deep.py exists in the nested structure
      const deepPyFile = fileList.getByText("deep.py");
      await expect(deepPyFile).toBeVisible({ timeout: 5000 });

      // Step 5: Write "deep" to deep.py (file should be focused automatically)
      await page.waitForTimeout(300);
      await page.keyboard.type("deep");

      // Verify the content was written
      const editorContentDeep = await getActiveEditor(page).textContent();
      expect(editorContentDeep).toContain("deep");

      // Step 6: Rename folder z3 to cool
      // Right-click on z3 folder to open context menu
      await dirC.click({ button: "right" });

      // Click on rename option in context menu
      const renameOption = page.getByText("Rename");
      await expect(renameOption).toBeVisible({ timeout: 3000 });
      await renameOption.click();

      // Wait for rename input to appear
      await page.waitForTimeout(300); // small wait for input to appear
      await page.keyboard.type("cool");
      await page.keyboard.press("Enter");

      // Verify the folder was renamed to "cool"
      const dirCool = fileList.getByText("cool");
      await expect(dirCool).toBeVisible({ timeout: 5000 });

      // Step 7: Move abc.py into folder cool (drag-and-drop)
      const abcPyFile = fileList.getByText("abc.py");
      await expect(abcPyFile).toBeVisible({ timeout: 3000 });

      // Perform drag and drop
      await abcPyFile.dragTo(dirCool);

      // Wait a moment for the drag-and-drop to complete
      await page.waitForTimeout(1000);

      // Step 8: Click on abc.py to open it and check if text content is "abc"
      // Click on abc.py inside the cool folder
      const abcPyInCool = fileList.getByText("abc.py");
      await expect(abcPyInCool).toBeVisible({ timeout: 3000 });
      await abcPyInCool.click();

      // Wait for the editor to update
      await page.waitForTimeout(300);

      // Verify the content was written
      const editorContentAbc = await getActiveEditor(page).textContent();
      expect(editorContentAbc).toContain("abc");

      // Step 9: Duplicate deep.py
      // Navigate to deep.py and right-click to duplicate
      await deepPyFile.click({ button: "right" });

      // Click on duplicate option in context menu
      const duplicateOption = page.getByText("Duplicate");
      await expect(duplicateOption).toBeVisible({ timeout: 3000 });
      await duplicateOption.click();

      // Wait for the duplicate to appear
      await page.waitForTimeout(1000);

      // Verify that a copy of deep.py was created (could be deep (1).py or similar)
      const deepPyCopy = fileList.getByText(/deep\(copy\).py/);
      await expect(deepPyCopy).toBeVisible({ timeout: 5000 });

      // Step 10: Delete folder z1
      // Right-click on z1 folder
      await dirA.click({ button: "right" });

      // Click on delete option in context menu
      const deleteOption = page.getByText("Delete");
      await expect(deleteOption).toBeVisible({ timeout: 3000 });
      await deleteOption.click();

      // Wait for deletion to complete
      await page.waitForTimeout(1000);

      // Verify z1 folder no longer exists
      await expect(dirA).not.toBeVisible({ timeout: 5000 });

      // Step 11: Check if editor contains "hello"
      await page.waitForTimeout(300);

      // Verify the editor contains "hello"
      const editorContentHello = await getActiveEditor(page).textContent();
      expect(editorContentHello).toContain("hello");

      // Step 12: Delete all files (right click on root and choose delete all files)
      // Find the root element in the file list - this might be the file-list container itself
      // Right-click on the file list header or root area
      const fileListHeader = page.locator(".file-list").first();
      await fileListHeader.click({
        button: "right",
        position: { x: 10, y: 10 },
      });

      // Click on "Delete all files" option
      const deleteAllOption = page.getByText("Delete all files");
      await expect(deleteAllOption).toBeVisible({ timeout: 3000 });
      await deleteAllOption.click();

      // Confirm deletion if there's a confirmation dialog
      const confirmDeleteAll = page.getByRole("button", {
        name: /confirm|yes|delete/i,
      });
      if (
        await confirmDeleteAll.isVisible({ timeout: 2000 }).catch(() => false)
      ) {
        await confirmDeleteAll.click();
      }

      // Wait for deletion to complete
      await page.waitForTimeout(1000);

      // Step 13: Check if main.py exists and if it is empty (editor shows "Code goes here...")
      // Verify main.py still exists
      await expect(mainPyFile).toBeVisible({ timeout: 5000 });

      // Verify the editor shows "Code goes here..." (empty state)
      const editorContentEmpty = await getActiveEditor(page).textContent();
      expect(editorContentEmpty).toContain("Code goes here...");
    });

    test("Python code creates & reads files and directories in file system", async ({
      page,
    }) => {
      // Verify the sidebar is visible
      const fileSystemSidebar = page.locator(".file-system-sidebar");
      await expect(fileSystemSidebar).toBeVisible({ timeout: 10000 });

      const fileList = page.locator(".file-list");
      const mainPyFile = fileList.getByText("main.py");
      await expect(mainPyFile).toBeVisible();

      // Step 2: Wait for Python to be ready
      // Look for Python ready indicator - could be a status message or button state
      await WTPpage.awaitPyodideReady();
      await WTPpage.updateEditorContent(
        `import os

# Define the path
path = 'a/b/c/d/test.txt'

# Create the directories
os.makedirs(os.path.dirname(path), exist_ok=True)

# Create the file
with open(path, 'w') as file:
  file.write('hello') 

print(f'File created at: {path}')`,
      );
      // Wait a moment for the editor to update
      await page.waitForTimeout(500);

      // Step 4: Run the code
      await WTPpage.runCode();

      // Wait for the code to execute (look for console output or wait for file to appear)
      await page.waitForTimeout(3000);

      // Step 5: Check if folders a, b, c, d exist
      const dirA = fileList.getByText("a", { exact: true });
      await expect(dirA).toBeVisible({ timeout: 5000 });

      const dirB = fileList.getByText("b", { exact: true });
      await expect(dirB).toBeVisible({ timeout: 5000 });

      const dirC = fileList.getByText("c", { exact: true });
      await expect(dirC).toBeVisible({ timeout: 5000 });

      const dirD = fileList.getByText("d", { exact: true });
      await expect(dirD).toBeVisible({ timeout: 5000 });

      // Step 6: Check if test.txt exists
      const testTxtFile = fileList.getByText("test.txt", { exact: true });
      await expect(testTxtFile).toBeVisible({ timeout: 5000 });

      // Step 7: Open the file and check whether it contains "hello"
      await testTxtFile.click();

      // Wait for the editor to update
      await page.waitForTimeout(500);

      // Verify the content is "hello"
      const editorContent = await getActiveEditor(page).textContent();
      expect(editorContent).toContain("hello");

      // Step 8: Go back to main.py and replace code with PIL image generation code
      await mainPyFile.click();
      await page.waitForTimeout(500);

      // Replace the content with the PIL code
      await WTPpage.updateEditorContent(
        `from PIL import Image, ImageDraw, ImageFont

# Create a new image with RGB color mode
width, height = 800, 600
image = Image.new('RGB', (width, height), color='#00aa00')

# Initialize ImageDraw object
draw = ImageDraw.Draw(image)

# Define the text and font size
text = "Minecraft"
font_size = 100

# Calculate the bounding box for the text
bbox = draw.textbbox((0, 0), text)

# Calculate position for centering the text
text_x = (width - (bbox[2] - bbox[0])) / 2
text_y = (height - (bbox[3] - bbox[1])) / 2

# Draw the text on the image
draw.text((text_x, text_y), text, fill='black')

# Save the image
image.save('sample_image.png')

# Optionally display the image
image.show()`,
      );

      await page.waitForTimeout(500);

      // Step 9: Run the code
      await WTPpage.runCode();

      // Wait for the image to be created
      await page.waitForTimeout(3000);

      // Step 10: Check if sample_image.png exists
      const sampleImageFile = fileList.getByText("sample_image.png", {
        exact: true,
      });
      await expect(sampleImageFile).toBeVisible({ timeout: 5000 });

      // Step 11: Open the image file
      await sampleImageFile.click();

      // Wait for the image to load
      await page.waitForTimeout(1000);

      // Step 12: Take a screenshot for comparison
      // Find the image viewer displaying the image
      const imageViewer = page.locator(".image-viewer");
      await expect(imageViewer).toBeVisible({ timeout: 5000 });

      // Take a screenshot of the image area for visual comparison
      await expect(page).toHaveScreenshot("sample_image_reference.png");

      // Step 13: Go back to main.py and run code to read test.txt file
      await mainPyFile.click();
      await page.waitForTimeout(500);

      // Replace the content with code to read the test.txt file
      await WTPpage.updateEditorContent(
        `# Define the path to the file
file_path = 'a/b/c/d/test.txt'

# Open and read the file
try:
  with open(file_path, 'r') as file:
      content = file.read()  # Read the entire content of the file
      print(content)  # Print the contents to the console
except FileNotFoundError:
  print(f'The file {file_path} does not exist.')
except IOError:
  print(f'An error occurred while reading the file {file_path}.')`,
      );

      await page.waitForTimeout(500);

      // Run the code
      await WTPpage.runCode();

      // Wait for the code to execute
      await page.waitForTimeout(2000);

      // Step 14: Check if console outputs "hello"
      await WTPpage.checkOutput("hello");
    });

    test("Set Run File tests", async ({ page }) => {
      // Verify the sidebar is visible
      const fileSystemSidebar = page.locator(".file-system-sidebar");
      await expect(fileSystemSidebar).toBeVisible({ timeout: 10000 });

      const fileList = page.locator(".file-list");
      const mainPyFile = fileList.getByText("main.py");
      await expect(mainPyFile).toBeVisible();

      await WTPpage.awaitPyodideReady();

      // Step 1: Write print("main") to editor
      await WTPpage.updateEditorContent('print("main")');
      await page.waitForTimeout(300);

      // Step 2: Create new.py
      await createFileRobust(page, "new.py");

      // Verify new.py appears in the file list
      const newPyFile = fileList.getByText("new.py");
      await expect(newPyFile).toBeVisible({ timeout: 5000 });

      // Step 3: Write print("new") to editor
      await page.waitForTimeout(300);
      await WTPpage.updateEditorContent('print("new")');
      await page.waitForTimeout(300);

      // Step 4: Run python from the main runner button in the top-bar
      await WTPpage.runCode();
      await page.waitForTimeout(2000);

      // No run file is pinned yet, so the run button runs whatever is open -
      // which is new.py, the file just created (see run_file_tests.spec.ts).
      await WTPpage.checkOutput("new");

      // Step 5: Right click on new.py and choose "Set as Run File"
      await newPyFile.click({ button: "right" });

      const setAsRunFileOption = page.getByText("Set as Run File");
      await expect(setAsRunFileOption).toBeVisible({ timeout: 3000 });
      await setAsRunFileOption.click();

      await page.waitForTimeout(500);

      // Step 6: Run python from the main runner button in the top-bar
      await WTPpage.runCode();
      await page.waitForTimeout(2000);

      // Console should show "new"
      await WTPpage.checkOutput("new");

      // Step 7: Run main.py from the little button on the main.py FileListItem
      // Find the run button on main.py file list item
      const mainPyListItem = mainPyFile.locator("..");
      const runButton = mainPyListItem.locator("button").filter({
        has: page.locator(".mdi-play"),
      });

      await expect(runButton).toBeVisible({ timeout: 3000 });
      await runButton.click();

      await page.waitForTimeout(2000);

      // Console should show "main" (running main.py directly)
      await WTPpage.checkOutput("main");

      // Step 8: Delete new.py (right-click -> delete)
      await newPyFile.click({ button: "right" });

      const deleteOption = page.getByText("Delete");
      await expect(deleteOption).toBeVisible({ timeout: 3000 });
      await deleteOption.click();

      await page.waitForTimeout(1000);

      // Verify new.py no longer exists
      await expect(newPyFile).not.toBeVisible({ timeout: 5000 });

      // Step 9: Run python from the main runner button in the top-bar
      await WTPpage.runCode();
      await page.waitForTimeout(2000);

      // new.py was the run file and is gone, so the pin is cleared and the
      // button goes back to running the open file, main.py.
      await WTPpage.checkOutput("main");
    });
  });

  test.describe("Symlinks and Memory Mapping", () => {
    test("os.symlink round-trips through the shared filesystem", async ({
      page,
    }) => {
      const fileSystemSidebar = page.locator(".file-system-sidebar");
      await expect(fileSystemSidebar).toBeVisible({ timeout: 10000 });
      await WTPpage.awaitPyodideReady();

      await WTPpage.updateEditorContent(
        `import os

with open("target.txt", "w") as f:
    f.write("original content")

os.symlink("target.txt", "link.txt")

print("islink:", os.path.islink("link.txt"))
print("readlink:", os.readlink("link.txt"))
print("read via link:", open("link.txt").read())

# Writing through the link should affect the real target (same inode).
with open("link.txt", "w") as f:
    f.write("changed via link")
print("target now reads:", open("target.txt").read())

# A dangling symlink should report islink True but exists False.
os.symlink("does_not_exist.txt", "dangling.txt")
print("dangling islink:", os.path.islink("dangling.txt"))
print("dangling exists:", os.path.exists("dangling.txt"))

try:
    open("dangling.txt").read()
    print("dangling open: NO ERROR RAISED - BUG")
except FileNotFoundError:
    print("dangling open: FileNotFoundError")
`,
      );

      await WTPpage.runCode();
      await WTPpage.waitUntilIdle();

      await WTPpage.checkOutputContains("islink: True");
      await WTPpage.checkOutputContains("readlink: target.txt");
      await WTPpage.checkOutputContains("read via link: original content");
      await WTPpage.checkOutputContains("target now reads: changed via link");
      await WTPpage.checkOutputContains("dangling islink: True");
      await WTPpage.checkOutputContains("dangling exists: False");
      await WTPpage.checkOutputContains("dangling open: FileNotFoundError");

      // The symlink should also show up as a real entry in the file tree.
      const fileList = page.locator(".file-list");
      await expect(fileList.getByText("link.txt", { exact: true })).toBeVisible(
        { timeout: 5000 },
      );
    });

    test("mmap read/write/flush round-trips through the shared filesystem", async ({
      page,
    }) => {
      const fileSystemSidebar = page.locator(".file-system-sidebar");
      await expect(fileSystemSidebar).toBeVisible({ timeout: 10000 });
      await WTPpage.awaitPyodideReady();

      await WTPpage.updateEditorContent(
        `import mmap, os

with open("mapped.bin", "wb") as f:
    f.write(b"0123456789")

# Modify the file through a memory mapping.
fd = os.open("mapped.bin", os.O_RDWR)
size = os.fstat(fd).st_size
mm = mmap.mmap(fd, size, prot=mmap.PROT_READ | mmap.PROT_WRITE)
print("initial via mmap:", bytes(mm[:10]))

mm[3:6] = b"XYZ"
mm.flush()
mm.close()
os.close(fd)

# Reading the plain file afterwards should see the mmap'd write.
with open("mapped.bin", "rb") as f:
    print("after mmap write:", f.read())

# A fresh mapping should also observe the change.
fd2 = os.open("mapped.bin", os.O_RDWR)
mm2 = mmap.mmap(fd2, 10, prot=mmap.PROT_READ | mmap.PROT_WRITE)
print("second mapping sees:", bytes(mm2[:10]))
mm2.close()
os.close(fd2)
`,
      );

      await WTPpage.runCode();
      await WTPpage.waitUntilIdle();

      await WTPpage.checkOutputContains("initial via mmap: b'0123456789'");
      await WTPpage.checkOutputContains("after mmap write: b'012XYZ6789'");
      await WTPpage.checkOutputContains("second mapping sees: b'012XYZ6789'");

      // The file the mapping backs should also show up in the file tree.
      const fileList = page.locator(".file-list");
      await expect(
        fileList.getByText("mapped.bin", { exact: true }),
      ).toBeVisible({ timeout: 5000 });
    });
  });

  test.describe("Persistence", () => {
    test("workspace survives a page reload via encrypted IndexedDB", async ({
      page,
    }) => {
      await createFileRobust(page, "persisted.py");
      const fileList = page.locator(".file-list");
      await expect(fileList.getByText("persisted.py")).toBeVisible({
        timeout: 5000,
      });

      // New file is auto-focused after creation - write content into it.
      await page.waitForTimeout(300);
      await page.keyboard.type("print('persisted content')");

      await createDirectoryRobust(page, "persisted_dir");
      await expect(fileList.getByText("persisted_dir")).toBeVisible({
        timeout: 5000,
      });

      // Give the file worker's debounced persist (2s) time to fire and
      // write the encrypted snapshot to IndexedDB before we reload.
      await page.waitForTimeout(3000);

      await page.reload();
      await openFileSystemSidebar(page);

      const reloadedFileList = page.locator(".file-list");
      await expect(reloadedFileList.getByText("persisted.py")).toBeVisible({
        timeout: 10000,
      });
      await expect(reloadedFileList.getByText("persisted_dir")).toBeVisible({
        timeout: 10000,
      });

      await reloadedFileList.getByText("persisted.py").click();
      await expect(getActiveEditor(page)).toContainText(
        "print('persisted content')",
      );
    });
  });

  //#endregion
});
