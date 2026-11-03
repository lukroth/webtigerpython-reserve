import { i18n } from "@/localisation";
import { postToParent, sendCodeEventToDatabase } from "@/utils";
import { consoleStore } from "../Console/consoleStore";
import { toolTipStore } from "./extensions/codeErrorTooltipStore";
//@ts-ignore
import { TPyParser } from "@tigerpython/tpparser";
import { codeStore } from "./codeStore";

export function showTPyErr(code: string, TPyErr: any) {
  // show error as tooltip
  const err = {
    line: parseInt(TPyErr.line) + 1,
    offset: TPyErr.offset,
    msg: TPyErr.msg,
    filename: codeStore().currentOpenFile,
  };
  toolTipStore().showError(err);
  consoleStore().clearOutput();
  const errorMessage =
    // @ts-ignore
    i18n.global.t("python-error.error") +
    "\n  line " +
    err.line +
    "\n    " +
    code.split("\n")[err.line - 1] +
    "\n" +
    err.msg;

  consoleStore().appendOutput(errorMessage);
  postToParent("error", errorMessage);
}

/** Checks code for errors. Returns true if code contains errors, false otherwise
 * Errors are displayed in Editor
 * @param code
 * @param execflags
 * @returns if code contains errors
 */
export function TPcheckErrors(
  code: string,
  execflags: Record<string, any>,
): boolean {
  const currLanguageCode = i18n.global.locale.value;
  (TPyParser as any).repeatStatement = !execflags.vanillaPython.value;
  (TPyParser as any).pythonVersion = 3;
  (TPyParser as any).setLanguage(currLanguageCode);
  const TPyErr = (TPyParser as any).checkSyntax(code);

  if (TPyErr) {
    showTPyErr(code, TPyErr);
    sendCodeEventToDatabase(true, TPyErr.code, true);
    return true;
  } else {
    return false;
  }
}

/**
 * Runs pre-execution checks before sending code to the worker.
 * Persists code to sessionStorage, notifies any parent iframe, and runs
 * the TigerPython syntax checker if configured.
 * Note: TigerPython syntax transformation (e.g. repeat loops) is handled in runner.py.
 * @param execFlags - Execution flags from getExecFlags
 * @param code - Python source code to validate
 * @returns The code string, or undefined if a syntax error was found
 */
export function beforeExec(
  execFlags: Record<string, any>,
  code: string,
): undefined | string {
  // "runCode" tracks the last-executed code (distinct from the editor's "code" key)
  sessionStorage.setItem("runCode", code);
  postToParent("code", code);
  // check for errors with TigerPythonParser
  if (execFlags.errorOutput.includes("TigerPython")) {
    var error = TPcheckErrors(code, execFlags);
    if (error) {
      return;
    }
  }
  // Return code as-is; TigerPython syntax transformation is handled in Python (runner.py)
  return code;
}
