import { tabStore } from "@/ui/CanvasTabs/tabStore";
import * as Comlink from "comlink";
import { Endpoint } from "../endpoint";

/**
 * Events forwarded verbatim (as serialized MouseEvent/KeyboardEvent props)
 * for consumption via the fake DOM shim on the worker. Emscripten/SDL,
 * gpanel_core.py, and anything else that calls `canvas.addEventListener` /
 * `window.addEventListener` sees these.
 */
const DOM_EVENTS: ReadonlyArray<{
  target: "canvas" | "window";
  events: readonly string[];
}> = [
  {
    target: "canvas",
    events: [
      "mousemove",
      "mousedown",
      "mouseup",
      "mouseenter",
      "mouseleave",
      "click",
      "dblclick",
      "contextmenu",
      "pointerdown",
      "pointerup",
      "pointermove",
      "pointerenter",
      "pointerleave",
      "touchstart",
      "touchend",
      "touchmove",
      "touchcancel",
    ],
  },
  {
    target: "window",
    events: [
      "keydown",
      "keyup",
      "keypress",
      "mousedown",
      "mouseup",
      "mousemove",
    ],
  },
];

type Cleanup = () => void;

/**
 * Host side of the DOM bridge. Passive: waits for the worker to send
 * `provision`, then creates the canvas tab, attaches real DOM listeners,
 * and forwards their output back over the channel.
 */
export class DomHostEndpoint extends Endpoint {
  private canvas: HTMLCanvasElement | null = null;
  private cleanups: Cleanup[] = [];

  receive(data: { module: string }): any {
    return this.handleProvision(data);
  }

  mount(): void {}

  private async handleProvision(data: { module: string }): Promise<any> {
    const module = data.module;
    const onClose =
      module === "pygame"
        ? () => this.channel.send({ kind: "pygame_quit" }).catch(() => {})
        : undefined;
    const tab = await tabStore().addTab(module, "canvas", module, onClose);
    tab.title = module;
    const canvas = tab.canvas!;
    this.canvas = canvas;
    // Match bitmap resolution to actual displayed size. Without this the
    // OffscreenCanvas inherits the HTMLCanvasElement default (300×150) and
    // gpanel_core.py's `__init__` locks the drawing surface at that size,
    // which CSS then stretches to fit the container — hence blurry pixels.
    if (canvas.clientWidth > 0 && canvas.clientHeight > 0) {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
    }
    const offscreen = canvas.transferControlToOffscreen();
    this.attachDomEventListeners();
    this.attachRectObserver();
    return Comlink.transfer({ canvas: offscreen }, [offscreen]);
  }

  dispose(): void {
    for (const c of this.cleanups) c();
    this.cleanups = [];
    this.canvas = null;
  }

  private attachDomEventListeners(): void {
    for (const { target, events } of DOM_EVENTS) {
      const targetObj = target === "canvas" ? this.canvas! : self;
      for (const type of events) {
        this.addForwardingListener(targetObj, type, (ev) => {
          this.channel
            .send({
              kind: "dom_event",
              target,
              eventType: type,
              eventData: serializeEvent(ev),
            })
            .catch(() => {});
        });
      }
    }
  }

  private addForwardingListener(
    target: EventTarget,
    type: string,
    handler: (ev: Event) => void,
  ): void {
    target.addEventListener(type, handler);
    this.cleanups.push(() => target.removeEventListener(type, handler));
  }

  private attachRectObserver(): void {
    const send = () => {
      const rect = this.canvas!.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      this.channel
        .send({
          kind: "canvas_rect",
          boundingClientRect: rectToPlain(rect),
        })
        .catch(() => {});
    };
    const ro = new ResizeObserver(send);
    ro.observe(this.canvas!);
    const onScroll = () => send();
    window.addEventListener("scroll", onScroll, true);
    send();
    this.cleanups.push(() => ro.disconnect());
    this.cleanups.push(() =>
      window.removeEventListener("scroll", onScroll, true),
    );
  }
}

function serializeEvent(ev: Event): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const anyEv = ev as unknown as Record<string, unknown>;
  for (const k in anyEv) {
    const v = anyEv[k];
    if (typeof v === "function") continue;
    if (typeof v === "object") continue;
    out[k] = v;
  }
  return out;
}

function rectToPlain(rect: DOMRect) {
  return {
    x: rect.x,
    y: rect.y,
    top: rect.top,
    left: rect.left,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
  };
}
