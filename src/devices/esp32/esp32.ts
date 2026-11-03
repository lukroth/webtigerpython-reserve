import { microPythonSerial } from "../microPythonSerial/microPythonSerial";

/**
 * ESP32 running MicroPython, connected over WebSerial. All behaviour is
 * generic MicroPython-over-serial; see microPythonSerial for the raw-REPL
 * protocol implementation (connect, flash the workspace, run, stop).
 */
export class esp32 extends microPythonSerial {}
