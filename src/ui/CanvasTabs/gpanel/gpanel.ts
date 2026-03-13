import { codeToKeyCodeMapping } from "@/keyBoardState";
import * as PIXI from "pixi.js";
import { PyodideInterface } from "pyodide";

/**
 * To be called inside the main worker thread to set up the required
 * key and mouse events.
 * @param canvas The canvas on which GPanel will draw on. Required
 * to calculate the mouse coordinates on the canvas.
 * @param worker The worker on which the GPanel code is executed.
 */
export function injectStore(canvas: HTMLCanvasElement, worker: Worker) {
  const events: (keyof WindowEventMap)[] = [
    "keydown",
    "keyup",
    "pointerdown",
    "pointerup",
    "click",
    "contextmenu",
    "dblclick",
    "pointermove",
    "pointerleave",
    "pointerenter",
    "mousedown",
  ];
  const forwarded_canvas_events: (keyof HTMLElementEventMap)[] = [
    "mousemove",
    "mousedown",
    "mouseup",
    "mouseenter",
    "mouseleave",
    "touchstart",
    "touchend",
    "touchmove",
    "touchcancel",
  ];
  const forwarded_window_events: (keyof WindowEventMap)[] = [
    //"resize", //this can be forwarded, but should be be carefully handled to not be confused with the canvas resize
    //"focus", //ideally these would also be forwarded, but requires the "target" property to be cloned, which is a DOM element
    //"blur",
    "keydown",
    "keyup",
    "keypress",
  ];
  if (worker) {
    events.forEach((v) => {
      switch (v) {
        case "pointerdown":
        case "pointerup":
        case "click":
        case "contextmenu":
        case "dblclick":
        case "pointermove":
        case "pointerleave":
        case "pointerenter":
          canvas.addEventListener(v, (ev) => {
            const rect = canvas.getBoundingClientRect();
            const x = (ev as MouseEvent).x - rect.left;
            const y = (ev as MouseEvent).y - rect.top;
            const button = (ev as MouseEvent).button;
            if (x < 0 || y < 0) return; // ignore out of bounds
            worker.postMessage({ type: v, x, y, button });
          });
          break;
        case "keypress":
        case "keydown":
        case "keyup":
          canvas.addEventListener(v, (ev) =>
            worker.postMessage({
              type: v,
              key: (ev as KeyboardEvent).key,
              keyCode: codeToKeyCodeMapping[(ev as KeyboardEvent).code],
            }),
          );
          break;
      }
    });
    forwarded_canvas_events.forEach((v) => {
      canvas.addEventListener(v, (ev: any) => {
        let transferable_event: any = {};
        for (let key in ev) {
          if (typeof ev[key] === "function") continue;
          if (typeof ev[key] === "object") continue;
          transferable_event[key] = ev[key];
        }
        worker.postMessage({
          type: "forwarded_canvas_event",
          event_type: v,
          event_data: transferable_event,
        });
      });
    });
    forwarded_window_events.forEach((v) => {
      self.addEventListener(v, (ev: any) => {
        let transferable_event: any = {};
        for (let key in ev) {
          if (typeof ev[key] === "function") continue;
          if (typeof ev[key] === "object") continue;
          transferable_event[key] = ev[key];
        }
        worker.postMessage({
          type: "forwarded_window_event",
          event_type: v,
          event_data: transferable_event,
        });
      });
    });

    //forward the canvas BoundingClientRect to the worker
    function forwardCanvasBoundingClientRect() {
      worker.postMessage({
        type: "forwarded_canvas_bounding_client_rect",
        bounding_client_rect: canvas.getBoundingClientRect(),
      });
    }
    //every 100ms, forward the canvas bounding client rect to the worker for mouse coordinate calculation
    //doing this only at (1) initialization (2) when the canvas moves (3) when a resize happens would be slightly cleaner,
    //but it's unclear if it's worth the coding effort
    setInterval(forwardCanvasBoundingClientRect, 100);
  }
}

export function resizeOffscreenCanvas(
  width: number,
  height: number,
  worker: Worker,
) {
  worker.postMessage({
    type: "forwarded_canvas_resize",
    width: width,
    height: height,
  });
  //console.log("sent message", {
  //  type: "forwarded_canvas_resize",
  //  width: width,
  //  height: height,
  //});
}

let active_forwarded_canvas_event_listener: any = null;
/**
 * To be called inside the worker thread to register the required modules in pyodide.
 * Should be called at a point when the canvas has been loaded into the worker (i.e.
 * when the pyodide code is to be executed).
 * @param pyodideRef The pyodide interface. Used for registering the required gpanel modules.
 */
export function injectWorker(
  pyodideRef: PyodideInterface,
  canvas: OffscreenCanvas,
  timestamp: string,
) {
  if (canvas) {
    //add width, height, and getBoundingClientRect to the canvas
    //to make it compatible with the Emscripten code
    //which expects an HTMLCanvasElement instead of an OffscreenCanvas
    let casted_canvas = canvas as any;
    casted_canvas.id = "canvas";
    casted_canvas.style = {};

    //only initialize the width and height if they are not already set
    //this is necessary because the canvas is resized later
    if (!casted_canvas.width) casted_canvas.width = 640;
    if (!casted_canvas.height) casted_canvas.height = 360;

    casted_canvas.draggable = false;
    casted_canvas._bounding_client_rect = {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      width: canvas.width,
      height: canvas.height,
      right: canvas.width,
      bottom: canvas.height,
    };
    casted_canvas.getBoundingClientRect = () => {
      //console.log("getBoundingClientRect called at", new Date().getTime(), casted_canvas._bounding_client_rect);
      return casted_canvas._bounding_client_rect;
    };
    casted_canvas.registered_event_listeners = {};
    casted_canvas.addEventListener = (
      type: string,
      listener: any,
      ...objs: any
    ) => {
      //console.log("canvas.addEventListener:", type, listener);
      casted_canvas.registered_event_listeners[type] = listener;
      return undefined;
    };
    casted_canvas.removeEventListener = (
      type: string,
      listener: any,
      ...objs: any
    ) => {
      //console.log("canvas.removeEventListener:", type, listener);
      return undefined;
    };

    if (active_forwarded_canvas_event_listener) {
      self.removeEventListener(
        "message",
        active_forwarded_canvas_event_listener,
      );
    }

    let canvas_event_handler = (ev: MessageEvent) => {
      if (
        ev.data.type !== "forwarded_canvas_event" &&
        ev.data.type !== "forwarded_window_event"
      )
        return;
      let event = ev.data;
      //console.log("forwarded_canvas_event", event.event_type, event.event_data);
      let listener = casted_canvas.registered_event_listeners[event.event_type];
      if (listener) {
        let fake_event_obj = {
          ...ev.data.event_data,
          preventDefault: () => {},
        };
        listener(fake_event_obj);
        //if(event.event_type !== "mousemove")
        //console.log("called listener for", ev.data.event_type, "with", fake_event_obj);
      } //else console.log("No listener for", ev.data.event_type);
      else if (event.event_type === "quit") {
        pyodideRef.runPython(
          "import pygame\npygame.event.post(pygame.event.Event(pygame.QUIT))",
        );
      }
    };

    let canvas_message_handler = (ev: MessageEvent) => {
      //console.log("canvas_message_handler", ev.data.type);
      if (ev.data.type === "forwarded_canvas_event") {
        canvas_event_handler(ev);
      } else if (ev.data.type === "forwarded_window_event") {
        canvas_event_handler(ev);
      } else if (ev.data.type === "forwarded_canvas_bounding_client_rect") {
        casted_canvas._bounding_client_rect = ev.data.bounding_client_rect;
      } else if (ev.data.type === "forwarded_canvas_resize") {
        //console.log(
        //  "received forwarded_canvas_resize",
        //  ev.data.width,
        //  ev.data.height,
        //);
        casted_canvas.width = ev.data.width;
        casted_canvas.height = ev.data.height;
        fake_screen.availWidth = ev.data.width;
        fake_screen.availHeight = ev.data.height;
        fake_screen.width = ev.data.width;
        fake_screen.height = ev.data.height;
      }
    };
    active_forwarded_canvas_event_listener = canvas_message_handler;
    self.addEventListener("message", canvas_message_handler);

    //inject a fake mouse enter event after 5 seconds
    //to trigger the Emscripten code
    //setTimeout(() => {
    //  const listener = casted_canvas.registered_event_listeners["mouseenter"];
    //  if (listener) listener(
    //    {
    //      type: "mouseenter",
    //      preventDefault: () => {},
    //    });
    //}, 1000);
    //setTimeout(() => {
    //  const listener = casted_canvas.registered_event_listeners["mousedown"];
    //  if (listener) listener(
    //    {
    //      type: "mousedown",
    //      preventDefault: () => {},
    //    });
    //}, 1100);
    casted_canvas.timestamp = timestamp;
    pyodideRef.canvas.setCanvas2D(casted_canvas as HTMLCanvasElement);

    //introduce a fake screen object for Emscripten
    //most of the properties are probably not used, maybe we should remove them
    let fake_screen: any = {
      availWidth: canvas.width,
      availHeight: canvas.height,
      width: canvas.width,
      height: canvas.height,
      colorDepth: 24,
      pixelDepth: 24,
      orientation: {
        angle: 0,
        type: "landscape-primary",
        onchange: null,
        unlock: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: (event: Event) => {
          return true;
        },
      },
    };
    fake_screen.addEventListener = (...objs: any) => {
      //console.log("fake_screen.addEventListener:", ...objs);
      return undefined;
    };
    fake_screen.removeEventListener = (...objs: any) => {
      //console.log("fake_screen.removeEventListener:", ...objs);
      return undefined;
    };
    globalThis.screen = fake_screen as Screen;

    let fake_window: any = {};
    fake_window.addEventListener = (
      type: string,
      listener: any,
      ...objs: any
    ) => {
      //console.log("fake_window.addEventListener:", type, listener);
      casted_canvas.registered_event_listeners[type] = listener;
      return undefined;
    };
    fake_window.removeEventListener = (...objs: any) => {
      //console.log("fake_window.removeEventListener:", ...objs);
      return undefined;
    };
    globalThis.window = fake_window;

    //introduce a fake document object for Emscripten
    let fake_document: any = {};
    // This monkeypatch is required for pixi webworker adapter.
    // somehow in production it fails without it.
    fake_document.createElement = (input: any) => {
      return { style: {}, remove: console.log };
    };
    fake_document.id = "document";
    //Emscripten and SDL Query for elements to register their event listeners
    //(1) "#canvas" is queried by emscripten to register the majority of the mouse and touch events
    //(2) "1" is queried by SDL, which receives this value from pyodide via SDL_SETHINT as the Keyboard element
    //but if the element (the document) is not ready in some way yet, it seems to be ignored, then SDL falls back on the Window
    //Not that this is is technically an invalid css selector, I (Joel) have no idea how this can usually work, but here I handcraftet the querySelector to work
    //https://github.com/pyodide/pyodide/blob/main/packages/pygame-ce/patches/0001-wasm_unify_pygame_web_pyodide_static_Freetype_init.patch
    //thus we return the document in this case
    //(3) Emscripten queries for the integer value 1, which also refers to the document, probably for the same reason as above
    //(see https://github.com/emscripten-core/emscripten/blob/04a03f4a0dcb28305deb6633569943f8b084aeb2/system/include/emscripten/html5.h#L74
    //#define EMSCRIPTEN_EVENT_TARGET_DOCUMENT       ((const char*)1))
    //(4) Emscripten queries for the integer value 2, which refers to the window object
    fake_document.querySelector = (selector: any) => {
      if (typeof selector === "string" && selector.includes("canvas"))
        return casted_canvas;

      if (selector.toString().includes("0")) return casted_canvas;
      if (selector.toString().includes("1")) return fake_document;
      if (selector.toString().includes("2")) return fake_window;
      console.log(
        "fake_document.querySelector: unknown selector",
        selector,
        typeof selector,
      );
      return null;
    };
    fake_document.getElementById = (id: any) => {
      //canvas is queried by autoResumeAudioContext in SDL. Since the Context cannot actually be resumed from here, we just pretend there is no canvas to hook into
      //if (id === "canvas") return casted_canvas;
      if (id === "canvas") return null;
      console.log("fake_document.getElementById: unknown id", id);
      return null;
    };

    fake_document.fullscreenEnabled = false;
    fake_document.fullscreen = false;
    fake_document.fullscreenElement = null;
    fake_document.pointerLockElement = null;
    fake_document.body = {};
    fake_document.activeElement = casted_canvas;

    //this is complete nonsense
    //but it's probably not necessary to replace by a real implementation since it's only used to avoid an error in the mouseup event inside emscipten
    fake_document.getBoundingClientRect = () => {
      return casted_canvas.getBoundingClientRect();
    };

    fake_document.addEventListener = (
      type: string,
      listener: any,
      ...objs: any
    ) => {
      //console.log("fake_document.addEventListener:", type, listener);
      casted_canvas.registered_event_listeners[type] = listener;
      return undefined;
    };
    fake_document.removeEventListener = (
      type: string,
      listener: any,
      ...objs: any
    ) => {
      //console.log("fake_document.removeEventListener:", type, listener);
      return undefined;
    };
    globalThis.document = fake_document as Document;

    //const tostring = (obj:any) => {return JSON.stringify(obj);};
    //console.log(tostring(self));
    //console.log(casted_canvas.keys);
  }
}

/**
 * Flood fill optimized using PixiJS.
 * Goes along the edge to draw lines and uses PixiJS
 * to fill the center.
 * @param app Active PixiJS application
 * @param x The x coordinate to start filling from
 * @param y The y coordinate to start filling from
 * @param color The color to fill in
 * @param alpha The alpha value to fill in
 * @param colorToReplace If defined, only fills in if it matches the color at (x,y)
 */
export function borderFill(
  app: PIXI.Application,
  x: number,
  y: number,
  color: number,
  alpha: number,
  colorToReplace?: number,
) {
  const graphics = new PIXI.Graphics();
  const width = app.canvas.width;
  const height = app.canvas.height;
  app.render(); // important for the correct pixels to be extracted
  const pixels = app.renderer.extract.pixels(graphics);

  const getPixel = (x: number, y: number) => {
    const i = 4 * (x + y * width);
    return (
      (pixels.pixels[i] << 16) +
      (pixels.pixels[i + 1] << 8) +
      pixels.pixels[i + 2]
    );
  };

  let initialValue = colorToReplace;
  const pixelColor = getPixel(x, y);
  if (initialValue === undefined) {
    initialValue = pixelColor;
  } else if (pixelColor !== colorToReplace) {
    // abort if pixel on (x,y) doesn't match colorToReplace
    return;
  }

  // Move to the bottom until we hit an edge
  while (true) {
    if (y >= height - 1 || getPixel(x, y + 1) !== initialValue) break;
    y++;
  }

  const startX = x;
  const startY = y;

  const isValid = (x: number, y: number) =>
    x >= 0 &&
    x < width &&
    y >= 0 &&
    y < height &&
    getPixel(x, y) === initialValue;

  app.stage.addChild(graphics);
  graphics.moveTo(x, y);

  // go in counter-clockwise direction
  const directions = [
    [1, 0],
    [0, -1],
    [-1, 0],
    [0, 1],
  ];
  let dir = 0;
  do {
    let [xp, yp] = [x, y];
    for (let i = 0; i < 4; i++) {
      const newDir = (dir + 3 + i) % 4;
      [xp, yp] = [x + directions[newDir][0], y + directions[newDir][1]];
      if (isValid(xp, yp)) {
        dir = newDir;
        break;
      } else if (i == 3) {
        // There won't be a valid direction if fill is used on a single pixel
        graphics.rect(x, y, 1, 1);
        return;
      }
    }
    [x, y] = [xp, yp];
    graphics.lineTo(x, y);
    graphics.rect(x, y, 1, 1);
  } while (x != startX || y != startY);
  graphics.fill({ color, alpha });
}

/**
 *
 * @param app The PixiJS application to take a screenshot of
 * @returns a PixiJS texture of the screenshot
 * @description This function takes a screenshot of the current PixiJS application
 * and returns a PixiJS texture of the screenshot. It is used in gpanel python code
 * and has to be defined here since a python keyword cannot be used in the
 * gpanel_core.py file.
 */
export function takeScreenshot(app: PIXI.Application) {
  //@ts-ignore
  const dataUrl = app.renderer.extract.canvas(app.stage);
  return PIXI.Texture.from(dataUrl);
}
