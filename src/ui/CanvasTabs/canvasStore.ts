import { defineStore } from "pinia";
import { ref, Ref } from "vue";
import { PixiHandlerNotInstantiatedError } from "./gturtle/PixiErrors";
import { TurtlePixiHandler } from "./gturtle/TurtlePixiHandler";

export const canvasStore = defineStore("canvasStore", () => {
  let turtlePixiHandler: TurtlePixiHandler;
  let pixiCanvas: HTMLCanvasElement;
  const gpanelCanvas: Ref<HTMLCanvasElement | null> = ref(null);
  const canvasMode = ref("");
  const canvasWidth = ref(500);
  const canvasHeight = ref(500);

  function initTurtlePixiHandler() {
    turtlePixiHandler = new TurtlePixiHandler(pixiCanvas);
    turtlePixiHandler.animate();
  }

  function getTurtlePixiHandler() {
    if (!turtlePixiHandler) {
      throw new PixiHandlerNotInstantiatedError("pixiHandler not instantiated");
    } else {
      return turtlePixiHandler;
    }
  }

  function initPixiCanvas(
    canvas: HTMLCanvasElement,
    gPanelCanvas: HTMLCanvasElement,
  ) {
    pixiCanvas = canvas;
    initTurtlePixiHandler();
    gpanelCanvas.value = gPanelCanvas;
  }

  function resize(width: number, height: number) {
    turtlePixiHandler?.setCanvasSize(width, height);
    canvasWidth.value = width;
    canvasHeight.value = height;
  }

  function renderImage(outputText: string) {
    turtlePixiHandler.renderImage(outputText);
  }

  function getPixiHandler() {
    return turtlePixiHandler;
  }
  return {
    getTurtlePixiHandler,
    renderImage,
    initPixiCanvas,
    resize,
    gpanelCanvas,
    canvasMode,
    canvasHeight,
    canvasWidth,
    getPixiHandler,
  };
});
