import { codeStore } from "@/ui/Editor/codeStore";
import { flashMicrocomputerSimulator } from "@/ui/CanvasTabs/roboticsSimulator/iframeMessages";
import { parseMiniForSim } from "@/ui/CanvasTabs/roboticsSimulator/simulatorParser";
import { hiddenPythonMinify } from "./microbit/mbutils";

/**
 * MicroPython on the micro:bit and Calliope always executes main.py on boot -
 * there is no way to point it at a different entry point (see
 * flatFilesystem.ts, which keeps the run file pinned to it).
 */
export const ENTRY_POINT = "main.py";

/**
 * The text files that make up the user's workspace, as name -> contents.
 * The workspace is guaranteed flat and text-only while one of these devices is
 * selected (see flatFilesystem.ts), so every entry can go on the board as-is.
 */
export async function getWorkspaceFiles(): Promise<Record<string, string>> {
  const files = await codeStore().getFiles();
  const result: Record<string, string> = {};
  for (const fileName in files) {
    const data = files[fileName].data;
    if (typeof data === "string") {
      result[fileName] = data;
    }
  }
  return result;
}

/**
 * Prepares a complete filesystem and hands it to the simulator iframe. The
 * entry point and the other files need different treatment - minifying versus
 * the pin-access rewriting the simulator's protocol relies on - and that is
 * the only asymmetry left between them.
 */
export function flashFilesystemToSimulator(files: Record<string, string>) {
  const prepared: Record<string, string> = {};
  for (const [fileName, fileCode] of Object.entries(files)) {
    prepared[fileName] =
      fileName === ENTRY_POINT
        ? hiddenPythonMinify(fileCode)
        : // A no-op for names it doesn't recognise, so the user's own files
          // pass through untouched.
          parseMiniForSim(fileName, fileCode);
  }
  flashMicrocomputerSimulator(prepared);
}
