import { appStateStore } from "@/appStateStore";
import { replaceTPloops } from "@/TigerPythonUtils";
import { consoleStore } from "@/ui/Console/consoleStore";
import { codeStore } from "@/ui/Editor/codeStore";
import { toolTipStore } from "@/ui/Editor/extensions/codeErrorTooltipStore";
import { sendCodeEventToDatabase } from "@/utils";

let rawOutput = "";
let errorSent = false;

/**
 * Checks the MicroPython traceback output for an error and extracts the relevant information.
 * @param tracebackOutput The output from the MicroPython traceback.
 * @returns null if no error is found, or an object containing the error details.
 */
function findErrorInTraceback(tracebackOutput: string): {
  line: number;
  offset: number;
  msg: string;
  name: string;
  codeline: string;
} | null {
  const lines = tracebackOutput.split("\n");
  if (lines[lines.length - 1] != "") {
    // if the last line is not empty the exception is not complete
    // this can happen if the output is not complete yet
    return null;
  }

  let errorMessage = "";
  let errorType = "";
  let lineNumber = 0;
  let codeLine = "";

  for (const line of lines) {
    // Check for the error message line
    if (line.includes("Traceback")) {
      continue; // Skip the traceback header
    } else if (line.includes("File")) {
      // Extract the line number and code line
      const fileMatch = line.match(/File ".*", line (\d+)/);
      if (fileMatch) {
        lineNumber = parseInt(fileMatch[1], 10);
      }
      const codeLineMatch = line.match(/"(.*)"/);
      if (codeLineMatch) {
        codeLine = codeLineMatch[1];
      }
    } else if (line.includes(":")) {
      // This line contains the error message
      const errorParts = line.split(":");
      if (errorParts.length > 1) {
        errorType = errorParts[0].trim();
        errorMessage = line;
      }
    }
  }

  // Return null if no error was found
  if (!errorMessage || !errorType || lineNumber === 0) {
    return null;
  }

  return {
    msg: errorMessage,
    offset: 0,
    name: errorType,
    line: lineNumber,
    codeline: codeLine,
  };
}

/**
 * Parses the output from the MicroPython console and formats it for display.
 * It filters out unnecessary lines, such as library imports, and checks for errors.
 *
 * @param output The raw output string from the MicroPython console.
 */
export function parseMicroPythonOutput(output: string) {
  rawOutput = rawOutput + output;
  let filteredOutput;
  if (!appStateStore().showFullTraceback) {
    let outputStr: string;
    // To cut off MicroPython console initialisation output
    if (rawOutput.includes("MicroPython ")) {
      outputStr = rawOutput.split("MicroPython ")[0];
    } else {
      outputStr = rawOutput;
    }

    // Remove library imports and other unnecessary lines
    const importNames = codeStore().getImportNames();
    const lines = outputStr.split("\n");
    const fileredLines = lines.filter((line) => {
      if (!line.includes("File")) return true;
      return !importNames.some((importName) => line.includes(importName));
    });

    filteredOutput = fileredLines.join("\n");

    // check if there is an error in the output and show it in the tooltip
    let error = findErrorInTraceback(filteredOutput);
    if (error && !errorSent) {
      errorSent = true;
      sendCodeEventToDatabase(true, error.name, false);
      toolTipStore().showError(error);
    }
  } else {
    filteredOutput = rawOutput;
  }

  consoleStore().clearOutput();
  consoleStore().appendOutput(filteredOutput);
}

export function clearMicroPythonOutput() {
  rawOutput = "";
  errorSent = false;
}

/**
 *
 * @param code python code
 * @returns python minifications, that are not visible to the user but safe space
 */
export function hiddenPythonMinify(code: string): string {
  // Code sent to the microbit simulator/device never goes through pyodide's
  // runner.py, which is where TigerPython syntax (e.g. "repeat:") normally
  // gets rewritten to plain Python - so it has to happen here instead.
  return replaceTPloops(code).replace(/ {4}/g, "\t");
}
