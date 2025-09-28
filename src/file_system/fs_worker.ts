import { PyodideInterface } from "pyodide";

/**
 * Creates a working directory in the Pyodide file system and changes the current working directory to it.
 * @param pyodide
 * @param workDir the working directory name, typically the session ID
 */
export async function createWorkingDir(
  pyodide: PyodideInterface,
  workDir: string,
) {
  // @ts-ignore
  pyodide.FS.mkdir(workDir);
  let chdirstr = "import os \nos.chdir('" + workDir + "')";
  pyodide.runPython(chdirstr);
}

export async function mountFS(pyodide: PyodideInterface) {
  pyodide.FS.mount(pyodide.FS.filesystems.IDBFS, {}, ".");
}

export async function syncFS(pyodide: PyodideInterface, populate: boolean) {
  let spinwait = true;
  pyodide.FS.syncfs(populate, () => {
    spinwait = false;
  });
  while (spinwait) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}
