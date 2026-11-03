import { DeviceInterface } from "../deviceInterface";

import { alertStore } from "@/ui/Alerts/alertStore";
import { consoleStore } from "@/ui/Console/consoleStore";
import { deviceStore } from "../deviceStore";
import { ENTRY_POINT, getWorkspaceFiles } from "../simulatorFilesystem";

export type Port = {
  [x: string]: any;
  open: (arg0: { baudRate: number }) => Promise<any>;
  readable: {
    pipeTo: (arg0: WritableStream<BufferSource>) => any;
  };
  writable: WritableStream<BufferSource>;
};

// MicroPython raw REPL control characters, see
// https://docs.micropython.org/en/latest/reference/repl.html#raw-mode
const CTRL_A = "\x01"; // enter raw REPL
const CTRL_B = "\x02"; // exit raw REPL, back to friendly REPL
const CTRL_C = "\x03"; // interrupt running code (KeyboardInterrupt)
const CTRL_D = "\x04"; // in raw REPL: run submitted code / end of output block

// Appended to the flash payload: silently confirms main.py actually landed
// in the filesystem with real content. Prints nothing on success - any
// problem (file missing, empty) raises instead, so it surfaces through the
// normal raw-REPL stderr channel as a real execution failure rather than
// mixing a status message into the program's own console output. os.size
// is the micro:bit/Calliope-family API, os.stat the standard MicroPython one.
const VERIFY_MAIN_PY = `import os
try:
    _n = os.size('main.py')
except AttributeError:
    _n = os.stat('main.py')[6]
if _n <= 0:
    raise Exception('main.py is empty')
del _n
`;

type PendingWait = {
  marker: string;
  onChunk?: (chunk: string) => void;
  resolve: (before: string) => void;
  reject: (err: any) => void;
};

/**
 * Base class for boards that run MicroPython and are reachable over
 * WebSerial (e.g. Unihiker, Calliope mini). Talks to the already-running
 * MicroPython REPL using the raw REPL protocol instead of flashing
 * firmware, so it works identically regardless of the microcontroller
 * underneath (ESP32, nRF51/52, RP2040, ...). Board-specific bits (port
 * filters, baud rate, output post-processing) are overridable hooks.
 */
export class microPythonSerial implements DeviceInterface {
  protected port: Port | null = null;
  protected reader: ReadableStreamDefaultReader<string> | null = null;
  protected writer: WritableStreamDefaultWriter<string> | null = null;
  protected baudRate: number = 115200;
  private outputBuffer: string = "";
  private pendingWait: PendingWait | null = null;
  private busy: boolean = false;
  private connecting: boolean = false;
  private connectFunc;
  private disconnectFunc;
  public connectIcon: string = "serial-port";

  public constructor() {
    if ("serial" in navigator) {
      this.connectFunc = (event: Event) =>
        this.connectDevice((event as any).target);
      (navigator as any).serial.addEventListener("connect", this.connectFunc);
      this.disconnectFunc = () => this.disconnectDevice();
      (navigator as any).serial.addEventListener(
        "disconnect",
        this.disconnectFunc,
      );
    }
    this.connectDevice();
  }

  /**
   * Requests a serial port from the user. Override to scope the picker to
   * a board's known USB vendor/product id(s); defaults to showing every
   * available serial port.
   */
  protected async requestSerialPort(): Promise<Port> {
    return (navigator as any).serial.requestPort();
  }

  /**
   * Called once a connection has been established. Override to reset any
   * board-specific state that should not survive a reconnect.
   */
  protected onConnected(): void {
    /* no-op by default */
  }

  /**
   * Handles a chunk of data that arrived while no raw-REPL exchange was in
   * progress (i.e. passive REPL echo). Override to post-process output
   * (e.g. filtering, error line-number correction) before displaying it.
   */
  protected onOutputChunk(chunk: string): void {
    consoleStore().appendOutput(chunk);
  }

  /**
   * Clears the console ahead of a fresh run/flash. Override alongside
   * onOutputChunk if a subclass buffers output itself.
   */
  protected clearConsole(): void {
    consoleStore().clearOutput();
  }

  /**
   * Request access to a serial device.
   */
  public async registerDevice(): Promise<void> {
    if (!("serial" in navigator)) {
      alertStore().showAlert("error", "device.no-serial-support");
      return;
    }
    try {
      const port = await this.requestSerialPort();
      await this.connectDevice(port);
    } catch {
      // user closed the port picker without selecting a device
    }
  }

  /**
   * Opens the serial connection and streams incoming bytes to the console,
   * unless a raw-REPL exchange is currently awaiting a response.
   */
  public async connectDevice(devicePort: Port | null = null): Promise<void> {
    if (!("serial" in navigator)) {
      return;
    }
    // Guards against racing opens on the same port: the constructor's
    // auto-reconnect (getPorts()), the "connect" hotplug event, and an
    // explicit user-initiated registerDevice() can all reach here while one
    // is still in flight. A second concurrent open() on the same SerialPort
    // object fails outright (InvalidStateError: the port is already open),
    // so this is checked/set before anything async happens below.
    if (this.connecting || deviceStore().isConnected) {
      return;
    }
    let port: Port;
    if (devicePort) {
      port = devicePort;
    } else {
      const ports = await (navigator as any).serial.getPorts();
      if (!ports[0]) {
        // Nothing to auto-reconnect to; return before the try/finally below
        // so this no-op attempt can't clobber a concurrent real connection
        // (e.g. the user manually connecting while this was still pending).
        return;
      }
      port = ports[0];
    }
    this.connecting = true;
    try {
      await port.open({ baudRate: this.baudRate });
      this.port = port;

      const textEncoder = new TextEncoderStream();
      textEncoder.readable.pipeTo(port.writable).catch(() => {});
      this.writer = textEncoder.writable.getWriter();

      deviceStore().isConnected = true;
      deviceStore().isReady = true;
      this.onConnected();

      const textDecoder = new TextDecoderStream();
      const readableStreamClosed = port.readable.pipeTo(textDecoder.writable);
      const reader = textDecoder.readable.getReader();
      this.reader = reader;

      try {
        while (deviceStore().isConnected) {
          const { value, done } = await reader.read();
          if (done) {
            break;
          }
          if (value) {
            this.handleIncoming(value);
          }
        }
      } finally {
        reader.releaseLock();
        await readableStreamClosed.catch(() => {});
      }
    } catch (e) {
      console.error("[microPythonSerial] connectDevice failed:", e);
      alertStore().showAlert("error", "device.connection-failed");
    } finally {
      this.connecting = false;
      deviceStore().isConnected = false;
      deviceStore().isReady = false;
      if (this.pendingWait) {
        this.pendingWait.reject(new Error("Device disconnected"));
        this.pendingWait = null;
      }
      this.busy = false;
      this.outputBuffer = "";
      if (this.writer) {
        try {
          await this.writer.close();
        } catch {
          /* */
        }
        this.writer = null;
      }
      try {
        await this.port?.close();
      } catch {
        /* */
      }
    }
  }

  /**
   * Routes incoming bytes: while a raw-REPL exchange is pending, feeds it
   * (streaming out everything that can't be part of the awaited marker),
   * otherwise hands it to onOutputChunk.
   */
  private handleIncoming(value: string): void {
    if (!this.pendingWait) {
      this.onOutputChunk(value);
      return;
    }

    this.outputBuffer += value;
    const { marker, onChunk } = this.pendingWait;
    const idx = this.outputBuffer.indexOf(marker);

    if (idx === -1) {
      const safeLength = Math.max(
        0,
        this.outputBuffer.length - marker.length + 1,
      );
      if (onChunk && safeLength > 0) {
        onChunk(this.outputBuffer.slice(0, safeLength));
        this.outputBuffer = this.outputBuffer.slice(safeLength);
      }
      return;
    }

    const before = this.outputBuffer.slice(0, idx);
    if (before && onChunk) {
      onChunk(before);
    }
    this.outputBuffer = this.outputBuffer.slice(idx + marker.length);
    const { resolve } = this.pendingWait;
    this.pendingWait = null;
    resolve(before);
  }

  /**
   * Resolves once `marker` has been seen on the wire (already-buffered data
   * included), optionally streaming intermediate data via onChunk.
   */
  private waitFor(
    marker: string,
    options: { timeoutMs?: number; onChunk?: (chunk: string) => void } = {},
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      let timeout: ReturnType<typeof setTimeout> | null = null;
      if (options.timeoutMs) {
        timeout = setTimeout(() => {
          this.pendingWait = null;
          console.log(
            `[microPythonSerial] timeout waiting for ${JSON.stringify(
              marker,
            )}; received so far: ${JSON.stringify(this.outputBuffer)}`,
          );
          reject(new Error("Timeout waiting for device response"));
        }, options.timeoutMs);
      }
      this.pendingWait = {
        marker,
        onChunk: options.onChunk,
        resolve: (before) => {
          if (timeout) {
            clearTimeout(timeout);
          }
          resolve(before);
        },
        reject: (err) => {
          if (timeout) {
            clearTimeout(timeout);
          }
          reject(err);
        },
      };
      // in case the marker is already fully contained in leftover buffer data
      this.handleIncoming("");
    });
  }

  private async write(data: string): Promise<void> {
    if (!this.writer) {
      throw new Error("Not connected");
    }
    await this.writer.write(data);
  }

  /**
   * Interrupts whatever is currently running, enters the raw REPL and
   * submits `code` for execution. stdout is streamed live via onOutputChunk
   * as it arrives (scripts are expected to run indefinitely until
   * stopCode() interrupts them). Deliberately stays in raw REPL afterwards
   * instead of exiting back to the friendly REPL: exiting (Ctrl-B) makes
   * MicroPython reprint its whole banner, which would otherwise leak into
   * the console after every single run. Raw REPL is meant to be used this
   * way - entered once, then any number of code submissions.
   */
  private async execRaw(code: string): Promise<void> {
    if (this.busy) {
      alertStore().showAlert("error", "device.already-running");
      throw new Error("busy");
    }
    this.busy = true;
    this.outputBuffer = "";
    try {
      // The wait is registered before ANY of this is written, including the
      // interrupt: if the board was sitting idle at the friendly REPL (the
      // normal starting state), Ctrl-C echoes a fresh prompt back, and with
      // no pendingWait yet in place that echo would leak straight into the
      // console via the idle-output path. Registering the wait first means
      // all of that noise is silently absorbed as "stuff before the marker"
      // instead. Matched in two pieces ("raw REPL", then the prompt) rather
      // than the full banner line, since older builds vary in line ending.
      const bannerWait = this.waitFor("raw REPL", { timeoutMs: 8000 });
      await this.write(CTRL_C + CTRL_C);
      await new Promise((resolve) => setTimeout(resolve, 100));
      await this.write(CTRL_A);
      await bannerWait;
      await this.waitFor(">", { timeoutMs: 8000 });

      const okWait = this.waitFor("OK", { timeoutMs: 15000 });
      await this.write(code + CTRL_D);
      await okWait;

      await this.waitFor(CTRL_D, {
        onChunk: (chunk) => this.onOutputChunk(chunk),
      });
      const stderr = await this.waitFor(CTRL_D, { timeoutMs: 8000 });
      await this.waitFor(">", { timeoutMs: 8000 });

      if (stderr.trim()) {
        this.onOutputChunk(stderr);
        alertStore().showAlert("error", "device.execution-failed");
        // Without this, callers (flashHelper in particular) have no way to
        // learn the code itself failed - they'd see execRaw resolve
        // normally and report success right after this failure alert.
        throw new Error("execution-failed");
      }
    } finally {
      this.busy = false;
    }
  }

  /**
   * Pushes code to the board and runs it immediately. Not persisted: a
   * reboot/power-cycle loses it again. Declared as an overridable property
   * rather than a method so subclasses can opt out by assigning undefined -
   * the UI greys out the run button for devices without runCode.
   */
  public runCode?: (code: string) => Promise<void> = async (code: string) => {
    if (!this.port) {
      alertStore().showAlert("warning", "device.not-connected");
      return;
    }
    this.clearConsole();
    try {
      await this.execRaw(code);
    } catch (e: any) {
      // the busy and execution-failed cases already alerted above;
      // everything else (timeouts, write failures) must not fail silently
      if (e?.message !== "busy" && e?.message !== "execution-failed") {
        console.log("[microPythonSerial] runCode failed:", e);
        alertStore().showAlert("error", "device.execution-failed");
      }
    }
  };

  /**
   * Interrupts the script currently running on the board.
   */
  public async stopCode(): Promise<void> {
    if (!this.port) {
      return;
    }
    await this.write(CTRL_C).catch(() => {});
  }

  /**
   * Writes the whole workspace onto the board's filesystem - not just
   * main.py - so an import of another file in the project actually finds it
   * there, the same thing buildFilesystem()/updateFS() do for the micro:bit.
   * Persists across boots, in addition to being available to run immediately
   * via runCode.
   */
  public flash(code: string): void {
    this.flashHelper(code);
  }

  private async flashHelper(code: string): Promise<void> {
    if (!this.port) {
      alertStore().showAlert("warning", "device.not-connected");
      return;
    }
    const [removeLoadAlert] = alertStore().showLoadAlert(
      "info",
      "device.flashing",
    );
    let success = false;
    this.clearConsole();
    try {
      // The editor's current content for the entry point may not be saved
      // to the workspace yet, so it takes precedence over whatever is there.
      const files = await getWorkspaceFiles();
      files[ENTRY_POINT] = code;

      let src = this.buildMkdirsCode(Object.keys(files));
      for (const [fileName, fileCode] of Object.entries(files)) {
        src += this.buildWriteFileCode(fileName, fileCode);
      }
      src += VERIFY_MAIN_PY;

      await this.execRaw(src);
      success = true;
    } catch {
      // already alerted in execRaw/write
    } finally {
      removeLoadAlert();
      alertStore().showAlert(
        success ? "success" : "error",
        success ? "device.flash-success" : "device.flash-failure",
      );
    }
    if (success) {
      // execRaw leaves the board in raw REPL; exit to the friendly REPL
      // first, since a soft reset (a lone Ctrl-D) only triggers there.
      // Waiting for (and discarding) the resulting banner - rather than
      // firing Ctrl-B and moving on - keeps it from leaking into the
      // console as a stray prompt ahead of the soft reset's own output.
      // The wait is registered before the write for the same reason as in
      // execRaw: the response can otherwise arrive before this function's
      // own continuation gets back around to calling waitFor.
      const exitBannerWait = this.waitFor(">>> ", { timeoutMs: 5000 }).catch(
        () => {},
      );
      await this.write(CTRL_B).catch(() => {});
      await exitBannerWait;
      await new Promise((resolve) => setTimeout(resolve, 300));
      await this.write(CTRL_D).catch(() => {});
    }
  }

  /**
   * Builds MicroPython source that creates every directory any of
   * `fileNames` lives in (e.g. "lib/helper.py" needs "lib"), parents before
   * children. open() doesn't create intermediate directories itself, same
   * as CPython, and unlike the micro:bit/Calliope this board's MicroPython
   * filesystem genuinely supports them, so nested projects aren't flattened
   * away - each mkdir is wrapped to ignore "already exists".
   */
  private buildMkdirsCode(fileNames: string[]): string {
    const dirs = new Set<string>();
    for (const fileName of fileNames) {
      const parts = fileName.split("/").slice(0, -1);
      let prefix = "";
      for (const part of parts) {
        prefix = prefix ? `${prefix}/${part}` : part;
        dirs.add(prefix);
      }
    }
    if (dirs.size === 0) {
      return "";
    }
    // Sets preserve insertion order, and shorter paths were always added
    // before the longer ones built on top of them, so this is already
    // parent-before-child.
    let src = "import os\n";
    for (const dir of dirs) {
      src += `try:\n    os.mkdir(${JSON.stringify(dir)})\nexcept OSError:\n    pass\n`;
    }
    return src;
  }

  /**
   * Builds MicroPython source that (re-)writes `fileName` with `content`.
   * Content is embedded as escaped string literals (rather than e.g.
   * base64-decoded) so this doesn't depend on any optional module being
   * available on the board - some MicroPython builds (e.g. Calliope's,
   * likely trimmed down to fit its flash size) don't include `ubinascii`.
   */
  private buildWriteFileCode(fileName: string, content: string): string {
    const chunkSize = 200;
    let src = `_f = open(${JSON.stringify(fileName)}, 'w')\n`;
    for (let i = 0; i < content.length; i += chunkSize) {
      src += `_f.write(${toPythonStringLiteral(content.slice(i, i + chunkSize))})\n`;
    }
    src += "_f.close()\ndel _f\n";
    return src;
  }

  public async disconnectDevice(): Promise<void> {
    deviceStore().isConnected = false;
    if (this.reader) {
      try {
        await this.reader.cancel();
      } catch {
        /* */
      }
    }
  }

  public cleanUp(): void {
    this.disconnectDevice();
    if ("serial" in navigator) {
      if (this.connectFunc) {
        (navigator as any).serial.removeEventListener(
          "connect",
          this.connectFunc,
        );
      }
      if (this.disconnectFunc) {
        (navigator as any).serial.removeEventListener(
          "disconnect",
          this.disconnectFunc,
        );
      }
    }
  }
}

/**
 * Escapes `content` into a single-quoted Python/MicroPython string literal,
 * so it can be embedded directly in generated source without relying on any
 * decoding step (or module) on the board side.
 */
function toPythonStringLiteral(content: string): string {
  let out = "'";
  for (const ch of content) {
    const code = ch.codePointAt(0)!;
    if (ch === "\\") {
      out += "\\\\";
    } else if (ch === "'") {
      out += "\\'";
    } else if (ch === "\n") {
      out += "\\n";
    } else if (ch === "\r") {
      out += "\\r";
    } else if (ch === "\t") {
      out += "\\t";
    } else if (code >= 0x20 && code <= 0x7e) {
      out += ch;
    } else if (code <= 0xff) {
      out += "\\x" + code.toString(16).padStart(2, "0");
    } else if (code <= 0xffff) {
      out += "\\u" + code.toString(16).padStart(4, "0");
    } else {
      out += "\\U" + code.toString(16).padStart(8, "0");
    }
  }
  out += "'";
  return out;
}
