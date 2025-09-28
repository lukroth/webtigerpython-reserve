import { i18n } from "@/localisation";
import { postToParent, sendErrorToDatabase } from "@/utils";
import { consoleStore } from "../Console/consoleStore";
import { toolTipStore } from "./extensions/codeErrorTooltipStore";
//@ts-ignore
import { TPyParser } from "../../../lib/tpyparser/release/tigerpython-parser";

let infiniteLoopRegex = /repeat *:/;
let loopRegex = /repeat +(.*?) *:/;
let numRegex = /repeat (.*?):/;

let loopRegexNoBlank = /repeat\(.*?\) *:/;
let numRegexNoBlank = /repeat\((.*?)\):/;

export function processCode(code: string) {
  let processedCode = code;

  // This is for repeat without argument
  while (infiniteLoopRegex.test(processedCode)) {
    processedCode = processedCode.replace(infiniteLoopRegex, "while True:");
  }

  // This is for repeat with argument e.g. repeat 5:
  while (loopRegex.test(processedCode)) {
    let instances = processedCode.match(loopRegex);
    if (instances) {
      let instance = instances[0];
      let iterations = instance.match(numRegex);
      if (iterations?.length) {
        processedCode = processedCode.replace(
          loopRegex,
          "for _ in range(int(" + iterations[1] + ")):",
        );
      }
    }
  }
  // This is for repeat with argument if there is no space between repeat and the argument, the argument has to be in parenthesis in this case e.g. repeat(4):
  while (loopRegexNoBlank.test(processedCode)) {
    let instances = processedCode.match(loopRegexNoBlank);
    if (instances) {
      let instance = instances[0];
      let iterations = instance.match(numRegexNoBlank);
      if (iterations?.length) {
        processedCode = processedCode.replace(
          loopRegexNoBlank,
          "for _ in range(int(" + iterations[1] + ")):",
        );
      }
    }
  }
  return processedCode;
}

export function showTPyErr(code: string, TPyErr: any) {
  // show error as tooltip
  const err = {
    line: parseInt(TPyErr.line) + 1,
    offset: TPyErr.offset,
    msg: TPyErr.msg,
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
    sendErrorToDatabase(TPyErr.code, true);
    return true;
  } else {
    return false;
  }
}

/**Checks code for Errors with the WTPParser and preprocesses code if needed.
 * Returns undefined if code contains errors
 * Safes current state of the code
 * Errors are displayed as tooltips
 * @param execFlags
 * @param code
 * @returns code / undefined
 */
export function beforeExec(
  execFlags: Record<string, any>,
  code: string,
): undefined | string {
  // safe current state of the code to sessionStorage
  sessionStorage.setItem("code", code);
  postToParent("code", code);
  // check for errors with TigerPythonParser
  if (execFlags.errorOutput.includes("TigerPython")) {
    var error = TPcheckErrors(code, execFlags);
    if (error) {
      return;
    }
  }
  // Preprocess code
  if (!execFlags.vanillaPython) {
    code = processCode(code);
  }
  return code;
}
