import { PyodideInterface } from "pyodide";
import { Endpoint } from "../endpoint";

/**
 * Worker side of the DOM bridge. Handshakes with host to obtain the
 * transferred OffscreenCanvas, installs fake `window`/`document`/`screen`
 * globals plus the canvas shim, and subscribes to event streams from the host.
 *
 * `FakeWindow` and `FakeDocument` extend real `EventTarget`, so
 * addEventListener/removeEventListener/dispatchEvent all use native
 * machinery. Incoming forwarded events are re-constructed as the matching
 * Event subclass (KeyboardEvent, MouseEvent, PointerEvent, ...) so that
 * `instanceof` checks and readonly getters (`.key`, `.clientX`, `.timeStamp`)
 * behave correctly in downstream consumers.
 *
 * Window events dispatch to both fakeWindow and fakeDocument to mimic real
 * DOM bubble.
 */

const KEYBOARD_TYPES = new Set(["keydown", "keyup", "keypress"]);
const MOUSE_TYPES = new Set([
  "click",
  "dblclick",
  "contextmenu",
  "mousedown",
  "mouseup",
  "mousemove",
  "mouseenter",
  "mouseleave",
  "mouseover",
  "mouseout",
]);
const POINTER_TYPES = new Set([
  "pointerdown",
  "pointerup",
  "pointermove",
  "pointerenter",
  "pointerleave",
  "pointerover",
  "pointerout",
  "pointercancel",
]);
const WHEEL_TYPES = new Set(["wheel"]);

/**
 * Base-Event properties are readonly getters on Event.prototype; assigning
 * them via own-property `[[Set]]` throws in strict mode. Skip when spreading
 * forwarded data onto a fallback plain Event.
 */
const EVENT_RESERVED_KEYS = new Set([
  "type",
  "target",
  "currentTarget",
  "srcElement",
  "eventPhase",
  "bubbles",
  "cancelable",
  "composed",
  "defaultPrevented",
  "timeStamp",
  "isTrusted",
  "returnValue",
]);

function makeRealEvent(type: string, data: unknown): Event {
  const T = globalThis as any;
  const init = data as EventInit;
  try {
    if (KEYBOARD_TYPES.has(type) && T.KeyboardEvent)
      return new T.KeyboardEvent(type, init);
    if (POINTER_TYPES.has(type) && T.PointerEvent)
      return new T.PointerEvent(type, init);
    if (MOUSE_TYPES.has(type) && T.MouseEvent)
      return new T.MouseEvent(type, init);
    if (WHEEL_TYPES.has(type) && T.WheelEvent)
      return new T.WheelEvent(type, init);
  } catch {
    // Constructor exists but rejected the init dict — fall through to the
    // plain-Event path.
  }
  // Fallback: plain Event with forwarded data laid on as own properties.
  // This is what runs in Firefox workers, where KeyboardEvent/MouseEvent
  // etc. aren't exposed globally.
  const ev = new Event(type);
  if (data && typeof data === "object") {
    for (const [k, v] of Object.entries(data)) {
      if (EVENT_RESERVED_KEYS.has(k)) continue;
      try {
        (ev as any)[k] = v;
      } catch {
        // ignore any remaining readonly-shadow conflicts
      }
    }
  }
  return ev;
}

class FakeScreen {
  colorDepth = 24;
  pixelDepth = 24;
  orientation = {
    angle: 0,
    type: "landscape-primary",
    onchange: null,
    unlock: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  };
  addEventListener() {}
  removeEventListener() {}

  constructor(
    public width: number,
    public height: number,
    public availWidth: number,
    public availHeight: number,
  ) {}
}

class FakeWindow extends EventTarget {}

// Emscripten/SDL query `#canvas`, integer `1` (document target) and
// integer `2` (window target); PIXI needs `createElement` to return a stub.
// See SDL_SETHINT patch in the pyodide pygame-ce package.
class FakeDocument extends EventTarget {
  id = "document";
  fullscreenEnabled = false;
  fullscreen = false;
  fullscreenElement = null;
  pointerLockElement = null;
  body = {};
  activeElement: FakeCanvas;
  getBoundingClientRect: () => DomRectLike;
  querySelector: (selector: unknown) => unknown;
  createElement = () => ({ style: {}, remove: () => {} });
  getElementById = () => null;

  constructor(canvas: FakeCanvas, fakeWindow: FakeWindow) {
    super();
    this.activeElement = canvas;
    this.getBoundingClientRect = () => canvas.boundingClientRect;
    this.querySelector = (selector: unknown) => {
      if (typeof selector === "string" && selector.includes("canvas"))
        return canvas;
      const s = String(selector);
      if (s.includes("0")) return canvas;
      if (s.includes("1")) return this;
      if (s.includes("2")) return fakeWindow;
      return null;
    };
  }
}

type DomRectLike = {
  x: number;
  y: number;
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
};

/**
 * FakeCanvas is the transferred OffscreenCanvas augmented in place with the
 * DOM-element properties Emscripten/SDL/PIXI expect. It has to be the real
 * OffscreenCanvas because that's the actual drawing surface, and it's
 * already an EventTarget natively — so unlike FakeWindow/FakeDocument we
 * don't wrap in a class, we extend in place.
 */
type FakeCanvas = OffscreenCanvas & {
  id: string;
  style: Record<string, unknown>;
  draggable: boolean;
  boundingClientRect: DomRectLike;
  getBoundingClientRect: () => DomRectLike;
};

function makeFakeCanvas(offscreen: OffscreenCanvas): FakeCanvas {
  const canvas = offscreen as FakeCanvas;
  canvas.id = "canvas";
  canvas.style = {};
  canvas.draggable = false;
  canvas.boundingClientRect = {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    width: canvas.width,
    height: canvas.height,
    right: canvas.width,
    bottom: canvas.height,
  };
  canvas.getBoundingClientRect = () => canvas.boundingClientRect;
  return canvas;
}

export class DomWorkerEndpoint extends Endpoint {
  private savedGlobals: Record<string, unknown> = {};
  private fakeCanvas: FakeCanvas | null = null;
  private fakeWindow: FakeWindow | null = null;
  private fakeDocument: FakeDocument | null = null;

  constructor(
    private pyodide: PyodideInterface,
    private module: string | null,
  ) {
    super();
  }

  async mount(): Promise<void> {
    const { canvas } = await this.channel.send({ module: this.module });
    this.installShims(canvas);
  }

  receive(msg: any): void {
    switch (msg.kind) {
      case "dom_event":
        this.dispatchToShim(
          msg.target === "canvas"
            ? [this.fakeCanvas]
            : [this.fakeWindow, this.fakeDocument],
          msg.eventType,
          msg.eventData,
        );
        return;
      case "canvas_rect":
        if (this.fakeCanvas)
          this.fakeCanvas.boundingClientRect = msg.boundingClientRect;
        return;
      case "pygame_quit":
        this.postPygameQuit();
        return;
    }
  }

  dispose(): void {
    for (const k of Object.keys(this.savedGlobals)) {
      const prev = this.savedGlobals[k];
      if (prev === undefined) delete (globalThis as any)[k];
      else (globalThis as any)[k] = prev;
    }
    this.savedGlobals = {};
    this.fakeCanvas = null;
    this.fakeWindow = null;
    this.fakeDocument = null;
  }

  private dispatchToShim(
    targets: (EventTarget | null)[],
    type: string,
    data: unknown,
  ): void {
    for (const t of targets) {
      if (!t) continue;
      t.dispatchEvent(makeRealEvent(type, data));
    }
  }

  private postPygameQuit(): void {
    this.pyodide.runPython(
      "import pygame\npygame.event.post(pygame.event.Event(pygame.QUIT))",
    );
  }

  private installShims(offscreen: OffscreenCanvas): void {
    const canvas = makeFakeCanvas(offscreen);
    this.fakeCanvas = canvas;
    this.pyodide.canvas.setCanvas2D(canvas as unknown as HTMLCanvasElement);

    const fakeScreen = new FakeScreen(
      canvas.width,
      canvas.height,
      canvas.width,
      canvas.height,
    );
    const fakeWindow = new FakeWindow();
    const fakeDocument = new FakeDocument(canvas, fakeWindow);
    this.fakeWindow = fakeWindow;
    this.fakeDocument = fakeDocument;

    this.savedGlobals = {
      canvas: (globalThis as any).canvas,
      screen: (globalThis as any).screen,
      window: (globalThis as any).window,
      document: (globalThis as any).document,
    };
    (globalThis as any).canvas = canvas;
    (globalThis as any).screen = fakeScreen;
    (globalThis as any).window = fakeWindow;
    (globalThis as any).document = fakeDocument;
  }
}
