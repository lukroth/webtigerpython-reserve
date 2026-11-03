import { app, BrowserWindow, ipcMain, protocol, session } from "electron";
import started from "electron-squirrel-startup";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getTypeFromExtension } from "../src/file_system/fileTypeUtils";
import {
  handleCopyItem,
  handleCreateItem,
  handleDeleteItem,
  handleMoveItem,
  handleOpenFolder,
  handleReadDirectory,
  handleReadFile,
  handleWatchFolder,
  handleWriteFile,
} from "./file-helpers";
import { ElectronAPI } from "./types";

const DIRNAME = path.dirname(fileURLToPath(import.meta.url));
const SCHEME = "wtp";

protocol.registerSchemesAsPrivileged([
  {
    scheme: SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      allowServiceWorkers: true,
      corsEnabled: true,
    },
  },
]);

if (started) {
  app.quit();
}

// Needed alongside enableBlinkFeatures: "Serial" on the BrowserWindow for
// navigator.serial to work correctly in Electron - without it, opening a
// real device can fail even though the API appears present and the
// select-serial-port picker already works.
app.commandLine.appendSwitch("enable-features", "ElectronSerialChooser");

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Shows a small popup window with `labels` as a clickable list and resolves
 * to the clicked index, or null if closed without picking one. There's no
 * native list-box dialog in Electron (showMessageBox is buttons-only, which
 * stops being usable past a handful of devices) - this is a minimal
 * hand-rolled one instead: a sandboxed popup loading only inline-authored
 * HTML/JS of our own, with the click handled entirely inside
 * executeJavaScript's own returned promise, so no IPC/preload is needed just
 * for this.
 */
async function pickDeviceIndex(
  title: string,
  labels: string[],
): Promise<number | null> {
  const parent = BrowserWindow.getFocusedWindow() ?? undefined;
  const picker = new BrowserWindow({
    width: 360,
    height: Math.min(120 + labels.length * 36, 480),
    title,
    parent,
    modal: !!parent,
    resizable: false,
    minimizable: false,
    maximizable: false,
    autoHideMenuBar: true,
    webPreferences: { sandbox: true },
  });

  const items = labels
    .map(
      (label, i) =>
        `<li data-index="${i}" style="padding:8px 10px;cursor:pointer;border-bottom:1px solid #eee;">${escapeHtml(label)}</li>`,
    )
    .join("");
  const html = `<!doctype html><html><body style="font-family:sans-serif;margin:0;">
    <p style="margin:0;padding:10px 10px 4px;color:#333;">${escapeHtml(title)}</p>
    <ul id="list" style="list-style:none;margin:0;padding:0;">${items}</ul>
    <script>
      document.querySelectorAll('#list li').forEach((li) => {
        li.addEventListener('mouseenter', () => (li.style.background = '#eef'));
        li.addEventListener('mouseleave', () => (li.style.background = ''));
      });
    </script>
  </body></html>`;

  try {
    await picker.loadURL("data:text/html," + encodeURIComponent(html));
    const index: number | null = await picker.webContents.executeJavaScript(`
      new Promise((resolve) => {
        document.querySelectorAll('#list li').forEach((li) => {
          li.addEventListener('click', () => resolve(Number(li.dataset.index)));
        });
      })
    `);
    return index;
  } catch {
    // window closed (cancelled) before anything was clicked
    return null;
  } finally {
    if (!picker.isDestroyed()) {
      picker.close();
    }
  }
}

/**
 * Electron has no built-in device-chooser UI for WebUSB/WebSerial the way a
 * regular browser does: without these handlers, navigator.usb.requestDevice()
 * / navigator.serial.requestPort() just hang forever, with no error, the
 * first time anything calls them (micro:bit via WebUSB, ESP32 via WebSerial).
 * Auto-picks only when there's exactly one candidate (the common case of a
 * single board plugged in); with more than one, shows pickDeviceIndex's
 * native dialog instead of guessing, since picking the wrong one of several
 * unrelated serial/USB devices on the host fails to connect with no
 * indication of why.
 */
function registerDevicePermissions(partitionSession: Electron.Session) {
  partitionSession.on("select-usb-device", (event, details, callback) => {
    event.preventDefault();
    const devices = details.deviceList;
    if (devices.length <= 1) {
      callback(devices[0]?.deviceId);
      return;
    }
    pickDeviceIndex(
      "Select a USB device",
      devices.map((d) => d.productName || d.deviceId),
    ).then((index) =>
      callback(index === null ? undefined : devices[index].deviceId),
    );
  });
  partitionSession.on(
    "select-serial-port",
    (event, portList, _wc, callback) => {
      event.preventDefault();
      if (portList.length <= 1) {
        callback(portList[0]?.portId ?? "");
        return;
      }
      pickDeviceIndex(
        "Select a serial port",
        portList.map((p) => p.displayName || p.portName || p.portId),
      ).then((index) => callback(index === null ? "" : portList[index].portId));
    },
  );
  partitionSession.setPermissionCheckHandler(
    (_wc, permission) => permission === "usb" || permission === "serial",
  );
  // Must return true (not just "is this a usb/serial device"): Chromium
  // re-checks this handler at the actual port.open()/device.open() call,
  // not just when select-serial-port/select-usb-device resolves - a blanket
  // false here makes every open fail outright with a generic
  // "NetworkError: Failed to open serial port", even for a device the user
  // just explicitly picked. (Was false here to stop a double-open race
  // between auto-reconnect and an explicit Connect click; that race is now
  // guarded in microPythonSerial's connectDevice() itself instead.)
  partitionSession.setDevicePermissionHandler(() => true);
}

function registerRendererProtocol(partition: string) {
  const partitionSession = session.fromPartition(partition);
  registerDevicePermissions(partitionSession);
  const rendererRoot = path.join(
    DIRNAME,
    `../renderer/${MAIN_WINDOW_VITE_NAME}`,
  );

  partitionSession.protocol.handle(SCHEME, (request) => {
    const url = new URL(request.url);
    const pathname = decodeURIComponent(url.pathname);

    const relativePath =
      pathname === "/" || pathname === ""
        ? "index.html"
        : pathname.replace(/^\/+/, "");

    const filePath = path.join(rendererRoot, relativePath);

    if (!fs.existsSync(filePath)) {
      return new Response("Not Found", { status: 404 });
    }

    const mimeType = getTypeFromExtension(filePath);
    const headers = {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Type": mimeType,
    };

    return new Response(fs.readFileSync(filePath), {
      headers,
    });
  });
}

const createWindow = () => {
  const partition = `session-${crypto.randomUUID()}`;

  registerRendererProtocol(partition);

  const browserWindow = new BrowserWindow({
    width: 1200,
    height: 900,
    title: "WebTigerPython",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      devTools: true,
      preload: path.join(DIRNAME, "preload.js"),
      partition,
      enableBlinkFeatures: "Serial",
    },
    icon: path.join(DIRNAME, "icons/icon.png"),
  });

  if (
    typeof MAIN_WINDOW_VITE_DEV_SERVER_URL !== "undefined" &&
    MAIN_WINDOW_VITE_DEV_SERVER_URL
  ) {
    browserWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    browserWindow.loadURL(`${SCHEME}://index.html`);
  }
};

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

ipcMain.handle(
  "dialog:openFolder",
  handleOpenFolder satisfies (
    event: Electron.IpcMainInvokeEvent,
    ...args: Parameters<ElectronAPI["openFolder"]>
  ) => ReturnType<ElectronAPI["openFolder"]>,
);

ipcMain.handle(
  "fs:readDirectory",
  handleReadDirectory satisfies (
    event: Electron.IpcMainInvokeEvent,
    ...args: Parameters<ElectronAPI["readDirectory"]>
  ) => ReturnType<ElectronAPI["readDirectory"]>,
);

ipcMain.handle(
  "fs:watchFolder",
  handleWatchFolder satisfies (
    event: Electron.IpcMainInvokeEvent,
    ...args: Parameters<ElectronAPI["watchFolder"]>
  ) => ReturnType<ElectronAPI["watchFolder"]>,
);

ipcMain.handle(
  "fs:readFile",
  handleReadFile satisfies (
    event: Electron.IpcMainInvokeEvent,
    ...args: Parameters<ElectronAPI["readFile"]>
  ) => ReturnType<ElectronAPI["readFile"]>,
);

ipcMain.handle(
  "fs:writeFile",
  handleWriteFile satisfies (
    event: Electron.IpcMainInvokeEvent,
    ...args: Parameters<ElectronAPI["writeFile"]>
  ) => ReturnType<ElectronAPI["writeFile"]>,
);

ipcMain.handle(
  "fs:createItem",
  handleCreateItem satisfies (
    event: Electron.IpcMainInvokeEvent,
    ...args: Parameters<ElectronAPI["createItem"]>
  ) => ReturnType<ElectronAPI["createItem"]>,
);

ipcMain.handle(
  "fs:moveItem",
  handleMoveItem satisfies (
    event: Electron.IpcMainInvokeEvent,
    ...args: Parameters<ElectronAPI["moveItem"]>
  ) => ReturnType<ElectronAPI["moveItem"]>,
);

ipcMain.handle(
  "fs:copyItem",
  handleCopyItem satisfies (
    event: Electron.IpcMainInvokeEvent,
    ...args: Parameters<ElectronAPI["copyItem"]>
  ) => ReturnType<ElectronAPI["copyItem"]>,
);

ipcMain.handle(
  "fs:deleteItem",
  handleDeleteItem satisfies (
    event: Electron.IpcMainInvokeEvent,
    ...args: Parameters<ElectronAPI["deleteItem"]>
  ) => ReturnType<ElectronAPI["deleteItem"]>,
);
