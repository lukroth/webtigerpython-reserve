import { appStateStore } from "@/appStateStore";
import { codeToKeyCodeMapping } from "@/keyBoardState";
import { dispatchResize } from "@/utils";
import { ColorOverlayFilter } from "@pixi/filter-color-overlay";
import { OutlineFilter } from "@pixi/filter-outline";
import * as UI from "@pixi/ui";
import { saveAs } from "file-saver";
import * as Hammer from "hammerjs";
import * as PIXI from "pixi.js";
import { TessGraphics } from "./pixiUtils";
import magnifyMinus from "/assets/sprites/magnify-minus-outline.svg";
import magnifyPlus from "/assets/sprites/magnify-plus-outline.svg";
import recenter from "/assets/sprites/target-variant.svg";

let ACCURACY = 10e6;

// Turtle
export class TurtleState {
  /** sprite ID  */
  id: number;
  stamps: Array<number>;
  fillHistory: Array<{ name: string; params: number[] }>;
  elements: Map<number, PIXI.DisplayObject> = new Map();
  savedElements: Map<number, PIXI.DisplayObject> = new Map();
  fill: boolean;
  /** current speed of turtleSprite */
  speed: number;
  shapeName: string;
  shapelist: { [key: string]: number[] };
  svgList: { [key: string]: string };
  /** 1 if lines are being drawn 0 if they are not, not a boolean due to ease of use later */
  penDown: boolean;
  /** current pen color */
  pencolor: any;
  fillcolor: any;
  /** current pen width */
  penWidth: number;
  shape: PIXI.Sprite | PIXI.Graphics;
  repaintShape: (PIXI.Sprite | PIXI.Graphics) | null = null;

  get x() {
    return this.shape.x;
  }
  set x(value: number) {
    this.shape.x = Math.round(value * ACCURACY) / ACCURACY;
  }

  get y() {
    return this.shape.y;
  }
  set y(value: number) {
    this.shape.y = Math.round(value * ACCURACY) / ACCURACY;
  }
  get rotation() {
    return this.shape.rotation;
  }
  set rotation(value: number) {
    this.shape.rotation = value;
  }

  constructor(rotation: number, shape: PIXI.Graphics, turtleID: number) {
    this.id = turtleID;
    this.shape = shape;
    this.stamps = [];
    this.fillHistory = [];
    this.fill = false;
    this.speed = 10;
    this.shapeName = "turtle";
    this.shapelist = {
      turtle: [
        16, 0, 14, -2, 10, -1, 7, -4, 9, -7, 8, -9, 5, -6, 1, -7, -3, -5, -6,
        -8, -8, -6, -5, -4, -7, 0, -5, 4, -8, 6, -6, 8, -3, 5, 1, 7, 5, 6, 8, 9,
        9, 7, 7, 4, 10, 1, 14, 2,
      ],
      arrow: [0, -10, 10, 0, 0, 10],
      triangle: [-5.77, 10, 11.55, 0, -5.77, -10],
      square: [-10, -10, 10, -10, 10, 10, -10, 10],
      classic: [-9, -5, -7, 0, -9, 5, 0, 0],
    };
    this.svgList = {
      bug: "/assets/img/turtle-icons/marienkaefer.svg",
      bee: "/assets/img/turtle-icons/biene.svg",
      dragon: "/assets/img/turtle-icons/drache2.svg",
      lizard: "/assets/img/turtle-icons/eidechse.svg",
      bumblebee: "/assets/img/turtle-icons/hummel.svg",
      butterfly: "/assets/img/turtle-icons/schmetterling.svg",
      turtle2: "/assets/img/turtle-icons/schildkroete.svg",
      turtle3: "/assets/img/turtle-icons/turtle0.svg",
      turtle4: "/assets/img/turtle-icons/turtle3.svg",
      dennis: "/assets/img/turtle-icons/dennis.png",
      rootRobot: "/assets/img/turtle-icons/rootrobot.svg",
    };
    this.penDown = true;
    this.pencolor = "#000000";
    this.fillcolor = "#000000";
    this.penWidth = 1;

    // size
    this.rotation = rotation;

    //position
    this.x = 0;
    this.y = 0;
  }
}

/** initialize turtle */
export class TurtlePixiHandler {
  private canvas: HTMLCanvasElement;
  private pixiApp: PIXI.Application;
  private turtles: Map<number, TurtleState> = new Map();
  private baseContainer: PIXI.Container;
  private turtleContainer: PIXI.Container;
  private repaintContainer: PIXI.Container;
  private fixedContainer: PIXI.Container;
  private uiContainer: PIXI.Container;
  private autoRepaint: boolean;
  private statusBG: PIXI.Sprite | null = null;
  private statusText: PIXI.Text | null = null;
  private isDragging: boolean = false;
  private dragStart: { x: number; y: number } = { x: 0, y: 0 };
  private panOffsetX: number = 0;
  private panOffsetY: number = 0;
  private zoomLevel: number = 1.0;
  private zoomIn: UI.FancyButton;
  private zoomOut: UI.FancyButton;
  private recenterButton: UI.FancyButton;
  private hammer;
  private turtleMode: string = "standard";
  private events: {
    name: string;
    key?: string;
    pos?: number[];
    keyCode?: number;
  }[] = [];
  private eventMode = false;
  private resolveEventPromise: ((value: unknown) => void) | null = null;
  private rejectEventPromise: ((value: unknown) => void) | null = null;

  private pinchStart: number = 1;

  private lineCap: { [id: string]: PIXI.LINE_CAP } = {
    standard: PIXI.LINE_CAP.ROUND,
    logo: PIXI.LINE_CAP.SQUARE,
  };

  /**
   * reset panning and zooming of the canvas
   */
  resetCanvas() {
    this.zoomLevel = 1.0;
    this.panOffsetX = this.pixiApp.screen.width / 2;
    this.panOffsetY = this.pixiApp.screen.height / 2;

    // Reset the base container scale and position
    this.baseContainer.scale.set(1, 1);
    this.baseContainer.position.set(
      this.pixiApp.screen.width / 2,
      this.pixiApp.screen.height / 2,
    );
    this.turtleContainer.scale.set(1, 1);
    this.turtleContainer.position.set(
      this.pixiApp.screen.width / 2,
      this.pixiApp.screen.height / 2,
    );
    this.repaintContainer.scale.set(1, 1);
    this.repaintContainer.position.set(
      this.pixiApp.screen.width / 2,
      this.pixiApp.screen.height / 2,
    );

    // Render the scene
    this.pixiApp.renderer.render(this.baseContainer);
    this.pixiApp.renderer.render(this.turtleContainer);

    this.eventMode = false;
  }

  private handlePinch(scale: number) {
    if (this.eventMode) {
      return;
    }
    let zoomFactor = scale / this.baseContainer.scale.x;
    this.baseContainer.scale.set(scale, scale);
    this.turtleContainer.scale.set(scale, scale);

    const centerX = this.pixiApp.screen.width / 2;
    const centerY = this.pixiApp.screen.height / 2;
    // Save the current pan offsets
    const currentPanOffsetX = this.panOffsetX;
    const currentPanOffsetY = this.panOffsetY;

    // Calculate the new pan offsets to keep the center fixed
    const newPanOffsetX = centerX - (centerX - currentPanOffsetX) * zoomFactor;
    const newPanOffsetY = centerY - (centerY - currentPanOffsetY) * zoomFactor;

    // Apply the new pan offsets
    this.panOffsetX = newPanOffsetX;
    this.panOffsetY = newPanOffsetY;
    this.baseContainer.position.set(newPanOffsetX, newPanOffsetY);
    this.repaintContainer.position.set(newPanOffsetX, newPanOffsetY);
    this.turtleContainer.position.set(newPanOffsetX, newPanOffsetY);
  }

  /** Zooms into the center when a wheelevent is triggered */
  private handleWheel(event: WheelEvent) {
    event.preventDefault();
    if (this.eventMode) {
      return;
    }
    const delta = event.deltaY;
    const zoomFactor = delta > 0 ? 0.9 : 1.1;
    this.zoom(zoomFactor);
  }

  /** Zoom via buttons */
  private zoom(zoomFactor: number) {
    const centerX = this.pixiApp.screen.width / 2;
    const centerY = this.pixiApp.screen.height / 2;
    const currentPanOffsetX = this.panOffsetX;
    const currentPanOffsetY = this.panOffsetY;

    const newScaleX = this.baseContainer.scale.x * zoomFactor;
    const newScaleY = this.baseContainer.scale.y * zoomFactor;
    this.baseContainer.scale.set(newScaleX, newScaleY);
    this.turtleContainer.scale.set(newScaleX, newScaleY);
    this.repaintContainer.scale.set(newScaleX, newScaleY);

    const newPanOffsetX = centerX - (centerX - currentPanOffsetX) * zoomFactor;
    const newPanOffsetY = centerY - (centerY - currentPanOffsetY) * zoomFactor;

    this.panOffsetX = newPanOffsetX;
    this.panOffsetY = newPanOffsetY;
    this.baseContainer.position.set(newPanOffsetX, newPanOffsetY);
    this.turtleContainer.position.set(newPanOffsetX, newPanOffsetY);
    this.repaintContainer.position.set(newPanOffsetX, newPanOffsetY);

    this.zoomLevel *= zoomFactor;

    this.pixiApp.renderer.render(this.baseContainer);
    this.pixiApp.renderer.render(this.turtleContainer);
    this.pixiApp.renderer.render(this.repaintContainer);
  }

  private updateButtonPositions() {
    // Calculate and update the button positions based on the resized UI container
    const totalWidth =
      this.recenterButton.width +
      10 +
      this.zoomIn.width +
      10 +
      this.zoomOut.width +
      10;
    this.zoomIn.x = this.pixiApp.renderer.width - totalWidth;
    this.zoomOut.x = this.zoomIn.x + this.zoomIn.width + 10;
    this.recenterButton.x = this.zoomOut.x + this.zoomOut.width + 10;
    this.zoomIn.y = 10;
    this.zoomOut.y = 10;
    this.recenterButton.y = 10;
  }

  setCanvasSize(width: number, height: number) {
    // Set the canvas size
    this.pixiApp.renderer.resize(width, height);
    // update buttons
    this.updateButtons();
    this.pixiApp.renderer.render(this.baseContainer);
    this.pixiApp.renderer.render(this.uiContainer);
  }

  /** initialize Canvas */
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.pixiApp = new PIXI.Application({
      view: canvas,
      resolution: 1,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    (this.pixiApp.renderer as any).background.color = 0xffffff;
    this.baseContainer = new PIXI.Container();
    this.turtleContainer = new PIXI.Container();
    this.fixedContainer = new PIXI.Container();
    this.uiContainer = new PIXI.Container();
    this.repaintContainer = new PIXI.Container();
    this.autoRepaint = true;

    this.pixiApp.stage.addChild(this.repaintContainer as PIXI.DisplayObject);
    this.pixiApp.stage.addChild(this.baseContainer as PIXI.DisplayObject);
    this.pixiApp.stage.addChild(this.turtleContainer as PIXI.DisplayObject);
    this.pixiApp.stage.addChild(this.uiContainer as PIXI.DisplayObject);
    this.pixiApp.stage.addChild(this.fixedContainer as PIXI.DisplayObject);

    canvas.addEventListener("pointerdown", this.handlePointerDown.bind(this));
    canvas.addEventListener("pointermove", this.handlePointerMove.bind(this));
    canvas.addEventListener("pointerup", this.handlePointerUp.bind(this));
    canvas.addEventListener("wheel", this.handleWheel.bind(this));
    canvas.addEventListener("pointerenter", this.handlePointerEnter.bind(this));
    canvas.addEventListener("pointerleave", this.handlePointerLeave.bind(this));

    window.addEventListener("keydown", this.handleKeyDown.bind(this));
    window.addEventListener("keyup", this.handleKeyUp.bind(this));

    document.addEventListener(
      "pointerdown",
      this.handlePointerOutside.bind(this),
    );

    this.hammer = new Hammer.Manager(canvas);
    const pinch = new Hammer.Pinch();
    this.hammer.add([pinch]);
    this.hammer.on("pinchstart", () => {
      this.pinchStart = this.baseContainer.scale.x;
    });
    this.hammer.on("pinchmove", (event) => {
      event.preventDefault();
      this.handlePinch(this.pinchStart * event.scale);
    });

    this.zoomIn = this.createButton(magnifyPlus);
    this.zoomOut = this.createButton(magnifyMinus);
    this.recenterButton = this.createButton(recenter);
  }

  private createIcon(pic: string, color: PIXI.Color) {
    const target = PIXI.Sprite.from(pic);

    target.texture.baseTexture.on("loaded", () => {
      const maxWidth = 35;
      const maxHeight = 35;
      const scale = Math.min(
        maxWidth / target.width,
        maxHeight / target.height,
      );
      icon.scale.set(scale);
      icon.x = 50 / 2 - icon.width / 2;
      icon.y = 50 / 2 - icon.height / 2;
    });
    const maxWidth = 35;
    const maxHeight = 35;
    const scale = Math.min(maxWidth / target.width, maxHeight / target.height);

    target.filters = [new ColorOverlayFilter(new PIXI.Color(color).toNumber())];
    const icon = new UI.MaskedFrame({
      target,
      mask: new PIXI.Graphics().beginFill(color).drawCircle(100, 100, 150),
    });
    icon.scale.set(scale);
    return icon;
  }

  private createButton(iconString: string): UI.FancyButton {
    let theme = appStateStore().theme;
    let textColor = new PIXI.Color(theme.current.colors["on-primary"]);
    let bgColor = new PIXI.Color(theme.current.colors.primary);
    let icon = this.createIcon(iconString, textColor);

    let textColorArray = textColor.toArray();
    let bgColorArray = bgColor.toArray();

    let hoverColor = [];
    let pressedColor = [];

    for (var i = 0; i < textColorArray.length; i++) {
      hoverColor.push(textColorArray[i] * 0.03 + bgColorArray[i] * 0.97);
      pressedColor.push(textColorArray[i] * 0.2 + bgColorArray[i] * 0.8);
    }

    return new UI.FancyButton({
      defaultView: new PIXI.Graphics()
        .beginFill(bgColor)
        .drawCircle(25, 25, 25),
      hoverView: new PIXI.Graphics()
        .beginFill(hoverColor)
        .drawCircle(25, 25, 25),
      pressedView: new PIXI.Graphics()
        .beginFill(pressedColor)
        .drawCircle(25, 25, 25),
      icon,
    });
  }

  private updateButtons() {
    this.zoomIn.destroy();
    this.zoomIn = this.createButton(magnifyPlus);
    this.zoomOut.destroy();
    this.zoomOut = this.createButton(magnifyMinus);
    this.recenterButton.destroy();
    this.recenterButton = this.createButton(recenter);

    this.recenterButton.onPress.connect(() => this.resetCanvas());

    this.zoomIn.onDown.connect(() => this.zoom(1.1));
    this.zoomOut.onDown.connect(() => this.zoom(0.9));
    this.updateButtonPositions();
    this.uiContainer.addChild(this.recenterButton as PIXI.DisplayObject);
    this.uiContainer.addChild(this.zoomIn as PIXI.DisplayObject);
    this.uiContainer.addChild(this.zoomOut as PIXI.DisplayObject);
    this.uiContainer.visible = false;
  }

  focus() {
    var canvasElm = document.getElementById("turtleCanvas");
    if (canvasElm) {
      canvasElm.focus();
    }
  }

  private handleKeyDown(e: KeyboardEvent) {
    this.addEvent({
      name: "keypress",
      key: e.key,
      keyCode: codeToKeyCodeMapping[e.code],
    });
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.addEvent({
      name: "keyup",
      key: e.key,
      keyCode: codeToKeyCodeMapping[e.code],
    });
  }

  setEventMode(state: boolean) {
    this.eventMode = state;
  }

  private handlePointerEnter() {
    // Show the buttons when the Pointer enters the canvas
    if (!this.eventMode) {
      this.uiContainer.visible = true;
    }
  }

  private handlePointerLeave(event: PointerEvent) {
    // Hide the buttons when the Pointer leaves the canvas. however touch events have to be handled seperately in handlepointeroutside
    if (event.pointerType == "touch") {
    } else {
      this.uiContainer.visible = false;
    }
  }

  private pointerToTurtleCoords(x: number, y: number) {
    return [x - this.panOffsetX, -y + this.panOffsetY];
  }
  private handlePointerDown(event: PointerEvent) {
    this.focus();
    let pos = this.pointerToTurtleCoords(event.offsetX, event.offsetY);
    this.addEvent({ name: "click", key: event.buttons.toString(), pos });
    // Handle Pointer down event for panning
    if (event.isPrimary) {
      this.isDragging = true;
      this.dragStart = { x: event.clientX, y: event.clientY };
    }
  }

  private handlePointerMove(event: PointerEvent) {
    // Handle Pointer move event for dragging
    if (this.isDragging && event.isPrimary && !this.eventMode) {
      const deltaX = event.clientX - this.dragStart.x;
      const deltaY = event.clientY - this.dragStart.y;

      this.panOffsetX += deltaX;
      this.panOffsetY += deltaY;

      this.dragStart = { x: event.clientX, y: event.clientY };

      // Apply the pan offsets directly to the baseContainer position
      this.baseContainer.position.set(this.panOffsetX, this.panOffsetY);
      this.turtleContainer.position.set(this.panOffsetX, this.panOffsetY);
      this.repaintContainer.position.set(this.panOffsetX, this.panOffsetY);

      // Render the canvas
      this.pixiApp.renderer.render(this.baseContainer);
      this.pixiApp.renderer.render(this.turtleContainer);
    }
    let name = "move";
    let pos = this.pointerToTurtleCoords(event.offsetX, event.offsetY);
    this.addEvent({ name, key: "", pos });
    if (this.isDragging) {
      this.addEvent({ name: "drag", key: event.buttons.toString(), pos });
    }
  }

  private handlePointerUp(event: PointerEvent) {
    // Handle Pointer up event for dragging
    let pos = this.pointerToTurtleCoords(event.offsetX, event.offsetY);
    this.addEvent({ name: "release", key: event.buttons.toString(), pos });
    if (event.isPrimary) {
      this.isDragging = false;
    }
  }

  private handlePointerOutside(event: PointerEvent) {
    // if touch event outside of canvas happens, canvas ui elements should be disabled
    if (
      event.pointerType == "touch" &&
      (event.target as HTMLElement).id != "canvas"
    ) {
      this.uiContainer.visible = false;
    }
  }
  // -- General Pixi Functions --

  addObject(obj: PIXI.DisplayObject, objID: number, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    turtle.elements.set(objID, obj);
    this.baseContainer.addChild(obj);
  }

  findObjID(turtle: TurtleState) {
    let objID = 0;
    while (turtle.elements.has(objID)) {
      objID = objID + 1;
    }
    return objID;
  }

  addTurtle(obj: PIXI.DisplayObject, TurtleID: number) {
    if (this.autoRepaint) {
      this.turtleContainer.addChild(obj);
    }
    let turtle = this.turtles.get(TurtleID)!;
  }

  removeObject(objID: number, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    const objectToRemove = turtle.elements.get(objID);
    if (objectToRemove) {
      this.baseContainer.removeChild(objectToRemove);
      this.repaintContainer.removeChild(objectToRemove);
      turtle.elements.delete(objID);
    }
  }

  removeAllObjects(turtleID: number) {
    this.fixedContainer.removeChildren();
    let turtle = this.turtles.get(turtleID)!;
    for (const [_, displayObject] of turtle.elements) {
      this.baseContainer.removeChild(displayObject);
    }
    turtle.elements.clear();
    for (const [_, displayObject] of turtle.savedElements) {
      this.baseContainer.removeChild(displayObject);
    }
    turtle.savedElements.clear();
  }

  removeObjects(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    for (const [_, displayObject] of turtle.elements) {
      this.baseContainer.removeChild(displayObject);
      this.repaintContainer.removeChild(displayObject);
    }
    turtle.elements.clear();
  }

  render() {
    this.pixiApp.renderer.render(this.pixiApp.stage);
  }

  async animate() {
    if (this.pixiApp) {
      requestAnimationFrame(this.animate.bind(this));
      this.pixiApp.render();
      this.render();
    }
  }

  setPixiSize(width: number, height: number) {
    this.pixiApp.view.width = width;
    this.pixiApp.view.height = height;
  }

  setBaseContainerVisible(visibility: boolean) {
    this.baseContainer.visible = visibility;
  }

  getWindowDims() {
    return [this.pixiApp.view.width, this.pixiApp.view.height];
  }

  // -- Turtle Specific Functions --

  /** draws a colored screen, used for testing only */
  async screenColor(color: number) {
    (this.pixiApp.renderer as any).background.color = color;
  }
  /** removes all Objects */
  clearScreen() {
    this.baseContainer.removeChildren();
    this.turtleContainer.removeChildren();
    this.fixedContainer.removeChildren();
    this.repaintContainer.removeChildren();
    this.turtles.clear();
  }

  clear(turtleID: number) {
    this.removeObjects(turtleID);
  }

  clean(turtleID: number) {
    this.removeAllObjects(turtleID);
  }

  async savePlayground(fileType: Array<String>, turtleID: number) {
    if (fileType[0] && fileType[1]) {
      const filename = fileType[0] + "." + fileType[1];
      const blob = await this.screenshot(fileType[1]);
      saveAs(blob, filename);
    } else {
      let turtle = this.turtles.get(turtleID)!;
      for (const [key, value] of turtle.elements.entries()) {
        turtle.savedElements.set(key, value);
      }
      turtle.elements.clear();
    }
  }

  async screenshot(fileType: String): Promise<Blob> {
    // Extract the image from PixiJS stage
    this.uiContainer.visible = false;
    let image = await this.pixiApp.renderer.extract.image(
      this.pixiApp.stage,
      "image/" + fileType,
    );
    const border = 20;
    const backgroundColor = new PIXI.Color(
      this.pixiApp.renderer.background.color,
    ).toHex();
    //draw a background for jpeg (jpeg draws transparent areas as black)
    if (fileType == "jpeg") {
      const graphics = new PIXI.Graphics();
      graphics.lineStyle(0, backgroundColor);
      graphics.beginFill(backgroundColor);
      graphics.drawRect(
        -border / 2 - image.width,
        -border / 2 - image.height,
        (border / 2 + image.width) * 2,
        (border / 2 + image.height) * 2,
      );
      this.baseContainer.addChildAt(graphics, 0);
      image = await this.pixiApp.renderer.extract.image(
        this.pixiApp.stage,
        "image/" + fileType,
      );
      this.baseContainer.removeChild(graphics);
    }
    this.uiContainer.visible = true;
    // Ensure the image is fully loaded
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Failed to load image"));
    });

    // Create a canvas element
    const canvas = document.createElement("canvas");
    image.width = image.width + border;
    image.height = image.height + border;
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d");

    //Set canvas color
    ctx!.fillStyle = backgroundColor;
    ctx!.fillRect(0, 0, canvas.width, canvas.height);

    // Recenter image
    const offsetX = border / 2;
    const offsetY = border / 2;

    // Draw image
    ctx!.drawImage(image, offsetX, offsetY);
    this.updateButtons();
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Failed to create Blob from canvas"));
        }
      }, "image/" + fileType);
    });
  }

  async initCanvas() {
    //clear screen so that we start with a fresh canvas
    this.events = [];
    this.clearScreen();
    this.tracer([1, 0]);
    this.pixiApp.ticker.maxFPS = 60;
    this.screenColor(0xffffff);
    dispatchResize();
    this.resetCanvas();
    this.resetEvents();
  }

  addStatusBar(height: number) {
    const textSprite = new PIXI.Text(``, {
      fill: "#000000",
      fontSize: 14,
      fontFamily: "monospace",
    });
    const textBG = new PIXI.Sprite(PIXI.Texture.WHITE);
    textBG.width = this.pixiApp.renderer.width;
    textBG.height = height;
    textSprite.x = 10;
    textSprite.y = this.pixiApp.renderer.height - height / 2;
    textSprite.anchor.set(0, 0.5);
    textSprite.resolution = 2;
    textBG.x = 0;
    textBG.y = this.pixiApp.renderer.height;
    textBG.anchor.set(0, 1);
    textBG.filters = [new OutlineFilter(1, new PIXI.Color("black").toNumber())];
    this.fixedContainer.addChild(textBG as PIXI.DisplayObject);
    this.fixedContainer.addChild(textSprite as PIXI.DisplayObject);
    this.statusText = textSprite;
    this.statusBG = textBG;
  }

  setStatusText(text: string) {
    if (this.statusText) {
      this.statusText.text = text;
    }
  }

  setTickerSpeed(speed: number) {
    if (this.autoRepaint) {
      this.pixiApp.ticker.speed = speed;
    } else {
      this.pixiApp.ticker.speed = 100;
    }
    return this.pixiApp.ticker.speed;
  }

  async update() {
    if (!this.autoRepaint) {
      this.turtles.forEach((turtle) => {
        if (turtle.repaintShape) {
          this.turtleContainer.removeChild(turtle.repaintShape);
        }
        if (
          turtle.shapeName in turtle.shapelist &&
          turtle.shape instanceof PIXI.Graphics
        ) {
          turtle.repaintShape = turtle.shape.clone();
        } else {
          turtle.repaintShape = turtle.shape;
        }
        turtle.repaintShape.visible = turtle.shape.visible;
        turtle.repaintShape.x = turtle.x;
        turtle.repaintShape.y = turtle.y;
        turtle.repaintShape.rotation = turtle.rotation;
        this.turtleContainer.addChild(turtle.repaintShape);
      });
      while (this.baseContainer.children.length > 0) {
        this.repaintContainer.addChild(this.baseContainer.children[0]);
      }
    }
  }

  tracer([n, delay]: [number, number]) {
    this.autoRepaint = n > 0;
    if (delay > 0) {
      this.pixiApp.ticker.minFPS = 1000 / delay;
      this.pixiApp.ticker.maxFPS = 1000 / delay;
    } else {
      this.pixiApp.ticker.maxFPS = 60;
      this.pixiApp.ticker.maxFPS = 25;
    }
    if (this.autoRepaint) {
      this.baseContainer.visible = true;
      this.turtleContainer.removeChildren();
      this.turtles.forEach((turtle) => {
        this.turtleContainer.addChild(turtle.shape);
      });
      while (this.repaintContainer.children.length > 0) {
        this.baseContainer.addChild(this.repaintContainer.children[0]);
      }
    } else {
      this.turtleContainer.removeChildren();
      this.baseContainer.visible = false;
      this.update();
    }
  }
  /** spawns turtle sprite on the canvas */
  makeTurtle(turtleID: number) {
    // create new Sprite
    const graphics = new PIXI.Graphics();
    graphics.beginFill(0x000000);
    let points = [-9, -5, -7, 0, -9, 5, 0, 0];
    graphics.lineStyle(1, 0xff0000);
    graphics.drawPolygon(points);
    graphics.endFill();

    let rotation = 0;
    if (this.turtleMode === "logo") {
      rotation = -Math.PI / 2;
    } else if (this.turtleMode === "standard") {
      rotation = 0;
    }

    this.turtles.set(
      turtleID,
      new TurtleState(rotation, graphics as PIXI.Graphics, turtleID),
    );

    this.addTurtle(graphics as PIXI.DisplayObject, turtleID);
  }

  async setMode(mode: string) {
    this.turtleMode = mode;
  }

  async getMode() {
    return this.turtleMode;
  }
  async setx(x: number, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    await this.setposition([x, turtle.y], turtleID);
  }
  xcor(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    return turtle.x;
  }
  async sety(y: number, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    await this.setposition([turtle.x, y], turtleID);
  }
  ycor(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    return turtle.y;
  }
  async setposition(position: Array<number>, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    let destX = position[0];
    let destY = position[1];
    if (this.filling(turtleID)) {
      turtle.fillHistory.push({
        name: "setPosition",
        params: [destX, destY],
      });
    }

    return new Promise((resolve, reject) => {
      let turtle = this.turtles.get(turtleID)!;
      if (turtle.shape === undefined) {
        reject(undefined);
      } else {
        const graphics = new PIXI.Graphics();
        const objID = this.findObjID(turtle);
        var startX = turtle.x;
        var startY = turtle.y;
        let direction = Math.atan2(destY - turtle.y, destX - turtle.x);

        let dx = Math.cos(direction);
        let dy = Math.sin(direction);

        let speed = this.setTickerSpeed(turtle.speed);

        const moveCallback = (delta: number) => {
          graphics.clear();
          graphics.lineStyle({
            width: turtle.penWidth,
            color: turtle.pencolor,
            cap: this.lineCap[this.turtleMode],
          });
          graphics.moveTo(startX, startY);
          if (
            Math.abs(turtle.y - destY) > delta ||
            Math.abs(turtle.x - destX) > delta
          ) {
            turtle.x += dx * delta;
            turtle.y += dy * delta;
            if (turtle.penDown) {
              graphics.lineTo(turtle.x, turtle.y);
            }
          } else {
            turtle.x = destX;
            turtle.y = destY;
            if (turtle.penDown) {
              graphics.lineTo(turtle.x, turtle.y);
            }
            this.pixiApp.ticker.remove(moveCallback);
            resolve(undefined);
          }
        };
        graphics.lineStyle({
          width: turtle.penWidth,
          color: turtle.pencolor,
          cap: this.lineCap[this.turtleMode],
        });
        graphics.moveTo(startX, startY);
        if (speed == 100) {
          turtle.x = destX;
          turtle.y = destY;
          if (turtle.penDown) {
            graphics.lineTo(destX, destY);
            this.addObject(graphics as PIXI.DisplayObject, objID, turtleID);
          }
          resolve(undefined);
        } else {
          this.addObject(graphics as PIXI.DisplayObject, objID, turtleID);
          this.pixiApp.ticker.add(moveCallback);
        }
      }
    });
  }
  async teleport(position: [number, number, boolean], turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    const destX = position[0];
    const destY = position[1];
    const fill_gap = position[2];
    if (this.filling(turtleID)) {
      if (fill_gap) {
        turtle.fillHistory.push({
          name: "setPosition",
          params: [destX, destY],
        });
        turtle.x = destX;
        turtle.y = destY;
      } else {
        this.end_fill(turtleID);
        turtle.x = destX;
        turtle.y = destY;
        this.begin_fill(turtleID);
      }
    } else {
      turtle.x = destX;
      turtle.y = destY;
    }
  }
  position(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    return [turtle.x, turtle.y];
  }

  towards(position: Array<number>, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    let startX = turtle.x;
    let startY = turtle.y;
    let angle = -Math.atan2(position[1] - startY, position[0] - startX);

    if (this.turtleMode == "logo") {
      angle = -angle + Math.PI / 2;
    }
    if (angle < 0) {
      angle += Math.PI * 2;
    } else if (angle > Math.PI * 2) {
      angle -= Math.PI * 2;
    }
    return angle;
  }

  distance(position: Array<number>, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    let startX = turtle.x;
    let startY = turtle.y;
    return Math.sqrt(
      Math.pow(position[0] - startX, 2) + Math.pow(position[1] - startY, 2),
    );
  }
  /** move turtle sprite 'steps' number of pixels forwards (or backwards if steps is negative) */
  async moveTurtle(steps: number, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;

    if (turtle.shape === undefined) {
      return;
    } else {
      let dx = Math.cos(turtle.rotation);
      let dy = Math.sin(turtle.rotation);

      // if steps are negative, dx and dy point into the other direction
      if (steps < 0) {
        dx = -dx;
        dy = -dy;
        steps = -steps;
      }

      let destX = turtle.x + dx * steps;
      let destY = turtle.y + dy * steps;
      await this.setposition([destX, destY], turtleID);
    }
  }

  /**
   *
   * @param radius number of a the radius
   * @param angleRad number of the angle
   * @param left boolean if leftArc is called
   * @returns
   * Draws an arc with the given radius and angle relative to the turtle
   */
  async circle(radiusAngle: Array<number>, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    let radius = -radiusAngle[0];
    let angleRad = radiusAngle[1];
    let steps = (radiusAngle[2] * Math.PI * 2) / angleRad;
    if (angleRad === 0 || steps <= 0) {
      return;
    }
    if (steps) {
      let segmentRad = (Math.PI * (steps - 2)) / steps;
      await this.rotateTurtle(-(Math.PI - segmentRad) / 2, turtleID);
      for (let i = 1; i < radiusAngle[2]; i++) {
        await this.moveTurtle(Math.cos(segmentRad / 2) * 2 * -radius, turtleID);
        await this.rotateTurtle(-Math.PI + segmentRad, turtleID);
      }
      await this.moveTurtle(Math.cos(segmentRad / 2) * 2 * -radius, turtleID);
      await this.rotateTurtle((-Math.PI + segmentRad) / 2, turtleID);
    } else {
      return new Promise((resolve, reject) => {
        const graphics = new PIXI.Graphics();
        if (turtle.shape === undefined) {
          reject(undefined);
        } else {
          if (!angleRad) {
            angleRad = 2 * Math.PI;
          }
          // flips the direction from left to right if necessary.
          let flipIfLeft = 1;
          if (radius < 0) {
            flipIfLeft = -1;
          }
          radius = Math.abs(radius);
          // flips the direction from forward to backward if angle is negative.
          let flipIfBackwards = 1;
          if (angleRad < 0) {
            flipIfBackwards = -1;
          }
          const objID = this.findObjID(turtle);
          let startRotation = turtle.rotation;
          let endRotation = startRotation + angleRad * flipIfLeft;
          let startX = turtle.x;
          let startY = turtle.y;
          let centerX = startX - radius * Math.sin(startRotation) * flipIfLeft;
          let centerY = startY + radius * Math.cos(startRotation) * flipIfLeft;
          let DestX = centerX + Math.sin(endRotation) * radius * flipIfLeft;
          let DestY = centerY - Math.cos(endRotation) * radius * flipIfLeft;

          //fillHistory
          if (this.filling(turtleID)) {
            turtle.fillHistory.push({
              name: "arc",
              params: [
                centerX,
                centerY,
                radius,
                startRotation - (Math.PI / 2) * flipIfLeft,
                endRotation - (Math.PI / 2) * flipIfLeft,
                flipIfLeft * flipIfBackwards,
              ],
            });
          }

          let speed = this.setTickerSpeed(turtle.speed);
          let deltaSum = 0;

          //Animation of the turtle if speed is below 100
          const moveCallback = (delta: number) => {
            graphics.clear();
            graphics.lineStyle({
              width: turtle.penWidth,
              color: turtle.pencolor,
              cap: this.lineCap[this.turtleMode],
            });
            graphics.moveTo(startX, startY); // graphics.moveTo(startX,startY)
            deltaSum += delta * flipIfBackwards;
            let currentRotation =
              startRotation + (deltaSum / radius) * flipIfLeft;
            if (Math.abs(currentRotation - endRotation) * radius > delta) {
              const currentX =
                centerX + radius * Math.sin(currentRotation) * flipIfLeft;
              const currentY =
                centerY - radius * Math.cos(currentRotation) * flipIfLeft;
              turtle.x = currentX;
              turtle.y = currentY;
              if (turtle.penDown) {
                graphics.arc(
                  centerX,
                  centerY,
                  radius,
                  startRotation - (Math.PI / 2) * flipIfLeft,
                  currentRotation - (Math.PI / 2) * flipIfLeft,
                  flipIfLeft * flipIfBackwards < 0,
                );
              }
              // Update turtle position
              turtle.rotation = currentRotation;

              // Schedule the next step
            } else {
              // Stop the animation when the arc is fully drawn and sets the last step to the target coordinates
              turtle.x = centerX + radius * Math.sin(endRotation) * flipIfLeft;
              turtle.y = centerY - radius * Math.cos(endRotation) * flipIfLeft;
              turtle.rotation = endRotation;
              if (turtle.penDown) {
                graphics.arc(
                  centerX,
                  centerY,
                  radius,
                  startRotation - (Math.PI / 2) * flipIfLeft,
                  endRotation - (Math.PI / 2) * flipIfLeft,
                  flipIfLeft * flipIfBackwards < 0,
                );
              }
              this.pixiApp.ticker.remove(moveCallback);
              resolve(undefined);
            }
          };
          graphics.lineStyle({
            width: turtle.penWidth,
            color: turtle.pencolor,
            cap: this.lineCap[this.turtleMode],
          });
          if (speed == 100) {
            turtle.x = DestX;
            turtle.y = DestY;
            turtle.rotation = endRotation;
            if (turtle.penDown) {
              graphics.clear();
              graphics.lineStyle({
                width: turtle.penWidth,
                color: turtle.pencolor,
                cap: this.lineCap[this.turtleMode],
              });
              graphics.arc(
                centerX,
                centerY,
                radius,
                startRotation - (Math.PI / 2) * flipIfLeft,
                endRotation - (Math.PI / 2) * flipIfLeft,
                flipIfLeft * flipIfBackwards < 0,
              );
              this.addObject(graphics as PIXI.DisplayObject, objID, turtleID);
            }
            resolve(undefined);
          } else {
            this.addObject(graphics as PIXI.DisplayObject, objID, turtleID);
            this.pixiApp.ticker.add(moveCallback);
          }
        }
      });
    }
  }

  async dot(diameter: number, turtleID: number) {
    return new Promise((resolve, reject) => {
      let turtle = this.turtles.get(turtleID)!;
      if (diameter == -1) {
        let a = turtle.penWidth + 4;
        let b = turtle.penWidth * 2;
        diameter = Math.max(a, b);
      }
      const graphics = new PIXI.Graphics();
      const objID = this.findObjID(turtle);

      if (turtle.shape === undefined) {
        reject(undefined);
      } else {
        graphics.beginFill(turtle.pencolor);
        graphics.drawCircle(turtle.x, turtle.y, diameter / 2);
        graphics.endFill();
        this.addObject(graphics as PIXI.DisplayObject, objID, turtleID);
        resolve(undefined);
      }
    });
  }

  async setheading(rad: number, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    let startAngle = turtle.rotation;
    let endAngle = -rad;
    if (this.turtleMode == "logo") {
      startAngle = startAngle + Math.PI / 2;
      endAngle = rad;
    }
    startAngle = startAngle % (Math.PI * 2);
    endAngle = endAngle % (Math.PI * 2);
    if (endAngle < 0) {
      endAngle = Math.PI * 2 + endAngle;
    }
    if (startAngle < 0) {
      startAngle = Math.PI * 2 + startAngle;
    }
    if (Math.abs(endAngle - startAngle) < Math.PI) {
      await this.rotateTurtle(endAngle - startAngle, turtleID);
    } else {
      if (endAngle > startAngle) {
        await this.rotateTurtle(
          -(Math.PI * 2) + endAngle - startAngle,
          turtleID,
        );
      } else {
        await this.rotateTurtle(Math.PI * 2 + endAngle - startAngle, turtleID);
      }
    }
  }

  heading(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    let heading = turtle.rotation % (Math.PI * 2);
    if (this.turtleMode == "logo") {
      return Math.PI - (heading - Math.PI / 2);
    } else {
      return heading;
    }
  }

  /** rotates the turtle sprite 'deg' degrees to the right (or to the left if 'deg' is negative) */
  async rotateTurtle(rad: number, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    return new Promise((resolve, reject) => {
      var left = false;
      if (rad < 0) {
        left = true;
      }
      if (turtle.shape === undefined) {
        reject(undefined);
      } else {
        //move Sprite
        let speed = this.setTickerSpeed(turtle.speed);
        let rotationDest = turtle.rotation + rad;
        rad = Math.abs(rad);

        const turnCallback = (delta: number) => {
          let radDelta = (delta / 180) * Math.PI;
          if (Math.abs(rad) <= radDelta || speed == 100) {
            turtle.rotation = rotationDest;
            this.pixiApp.ticker.remove(turnCallback);
            resolve(undefined);
          } else if (left) {
            turtle.rotation -= radDelta;
            rad -= radDelta;
          } else {
            turtle.rotation += radDelta;
            rad -= radDelta;
          }
        };
        if (speed == 100) {
          turtle.rotation = rotationDest;
          resolve(undefined);
        } else {
          this.pixiApp.ticker.add(turnCallback);
        }
      }
    });
  }
  /** transforms number t in interval [a,b] to [c,d] */
  transform(a: number, b: number, c: number, d: number, t: number) {
    return (t - a) / ((b - a) / (d - c)) + c;
  }

  /** changes speed at which turtle moves, is broken */
  speed(speed: number, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    if (speed <= 0) {
      turtle.speed = 100;
    } else {
      // transforming interval [1,100] to [1,15] where [1,50] is projected to [1,5] and [51,100] to [6,15]
      // turtle.speed = this.transform(1, 1000, 1, 15, speed);
      if (speed < 1 || speed > 100) {
      } else if (speed <= 50) {
        turtle.speed = this.transform(1, 50, 1, 5, speed);
      } else {
        turtle.speed = this.transform(51, 100, 6, 15, speed);
      }
      turtle.speed = speed;
    }
  }

  /** pull the pen up if 0 or down if 1 - no drawing when moving if pen is up */
  pen(down: boolean, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    turtle.penDown = down;
  }
  isdown(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    return turtle.penDown;
  }

  getcolor(color: string, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    if (color === "pen") {
      return turtle.pencolor;
    } else if (color === "fill") {
      return turtle.fillcolor;
    }
  }

  /** change the color of the lines drawn */
  pencolor(color: Array<Number>, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    try {
      turtle.pencolor = color;
      this.shape(turtle.shapeName, turtleID);
    } catch {}
  }

  fillcolor(color: Array<Number>, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    try {
      turtle.fillcolor = color;
      this.shape(turtle.shapeName, turtleID);
    } catch {}
  }
  pensize(width: number, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    turtle.penWidth = width;
  }

  /** makes the turtle invisible and sets speed to -1 */
  hideTurtle(invisible: boolean, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    turtle!.shape.visible = !invisible;
  }
  isvisible(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    return turtle.shape.visible;
  }

  shape(shape: string, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    let newShape;
    turtle.shapeName = shape;
    if (shape in turtle.svgList) {
      const texture = PIXI.Texture.from(turtle.svgList[shape]);
      const sprite = new PIXI.Sprite(texture);
      sprite.anchor.set(0.5);
      sprite.transform.scale.set(0.2);
      newShape = sprite;
    } else {
      const graphics = new PIXI.Graphics();
      graphics.beginFill(turtle.fillcolor);
      graphics.lineStyle(1, turtle.pencolor);
      let points: Array<number> = [];

      if (shape === "circle") {
        graphics.drawCircle(0, 0, 10);
      } else {
        points = turtle.shapelist[turtle.shapeName];
        graphics.drawPolygon(points);
      }
      graphics.endFill();
      newShape = graphics;
    }

    let parentContainer = turtle.shape.parent;
    let x = turtle.x;
    let y = turtle.y;
    let rotation = turtle.rotation;
    let isVisible = turtle.shape.visible;
    if (this.autoRepaint) {
      const index = parentContainer.getChildIndex(turtle.shape);
      parentContainer.removeChildAt(index);
      turtle.shape = newShape;
      parentContainer.addChildAt(turtle.shape, index);
    } else {
      turtle.shape = newShape;
    }
    turtle.rotation = rotation;
    turtle.x = x;
    turtle.y = y;
    turtle.shape.visible = isVisible;
  }

  getshape(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    return turtle.shapeName;
  }

  isshape(shape: string, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    if (turtle.shapelist.hasOwnProperty(shape)) {
      return true;
    }
    if (turtle.svgList.hasOwnProperty(shape)) {
      return true;
    }
    return false;
  }

  get_shapepoly(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    return turtle.shapelist[turtle.shapeName];
  }

  /**
   * prints a stamp on the canvas and returns a stamp id
   * @returns A number that represents the stamp id
   */
  stamp(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    return new Promise((resolve, reject) => {
      const graphics = new PIXI.Graphics();
      graphics.beginFill(turtle.fillcolor);
      graphics.lineStyle(1, turtle.pencolor);
      let points: Array<number> = [];
      if (turtle.shapeName === "circle") {
        graphics.drawCircle(0, 0, 10);
      } else {
        points = turtle.shapelist[turtle.shapeName];
        graphics.drawPolygon(points);
      }
      graphics.endFill();
      const stamp = graphics;
      let nextNumber = 5;
      while (turtle.stamps.includes(nextNumber)) {
        nextNumber++;
      }
      let objID = nextNumber;
      turtle.stamps.push(nextNumber);

      // size
      stamp.rotation = turtle.rotation;

      //position
      stamp.x = turtle.x;
      stamp.y = turtle.y;
      this.addObject(stamp as PIXI.DisplayObject, objID, turtleID);
      resolve(objID);
    });
  }
  /**clear a stamp by giving the stamp objID*/
  clearstamp(objID: number, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    this.removeObject(objID, turtleID);
    const index = turtle.stamps.indexOf(objID);
    turtle.stamps.splice(index, 1);
  }

  /**
   * depending on the parameter
   * with no parameter it deletes all the stamps
   * with a positive parameter it deletes the first stamps
   * with a negative paramter it deletes the last stamps
   * @param id is a number
   */
  clearstamps(objID: number, turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    if (!objID) {
      for (let i = 0; i < turtle.stamps.length; i++) {
        this.removeObject(turtle.stamps[i], turtleID);
      }
      turtle.stamps.length = 0;
    } else if (objID > 0) {
      const firstEl = turtle.stamps.slice(0, objID);
      firstEl.forEach((el) => {
        this.removeObject(el, turtleID);
      });
      turtle.stamps.splice(0, objID);
    } else {
      const lastEl = turtle.stamps.slice(objID);
      lastEl.forEach((el) => {
        this.removeObject(el, turtleID);
      });
      turtle.stamps.splice(objID);
    }
  }
  filling(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    return turtle.fill;
  }
  begin_fill(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    if (turtle.fill) {
      turtle.fillHistory = [];
    }
    turtle.fill = true;
    turtle.fillHistory.push({
      name: "moveTo",
      params: [turtle.x, turtle.y],
    });
  }
  end_fill(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    const tess = new TessGraphics();
    this.pixiApp.renderer.render(tess);
    const objID = this.findObjID(turtle);
    if (this.filling(turtleID)) {
      tess.lineStyle(1, turtle.fillcolor);
      tess.beginFill(turtle.fillcolor);
      tess.moveTo(
        Math.round(turtle.fillHistory[0].params[0] * 100) / 100,
        Math.round(turtle.fillHistory[0].params[1] * 100) / 100,
      );
      turtle.fillHistory.forEach((e) => {
        if (e.name === "setPosition" || e.name === "moveTurtle") {
          tess.lineTo(
            Math.round(e.params[0] * 100) / 100,
            Math.round(e.params[1] * 100) / 100,
          );
        }
        if (e.name === "arc") {
          let clockWise = false;
          if (e.params[5] < 0) {
            clockWise = true;
          }
          tess.arc(
            e.params[0],
            e.params[1],
            e.params[2],
            e.params[3],
            e.params[4],
            clockWise,
          );
        }
      });
      tess.endFill();

      this.addObject(tess as PIXI.DisplayObject, objID, turtleID);
      turtle.fill = false;
      turtle.fillHistory = [];
    }
  }
  /**Writes text on the canvas at the current turtle position*/
  async write(
    text: [string, boolean, string, [string, number, string]],
    turtleID: number,
  ) {
    let turtle = this.turtles.get(turtleID)!;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    context!.font = text[3][2] + " " + text[3][1] + "px " + text[3][0];
    const metrics = context!.measureText(text[0]);
    let textWidth = turtle.x;
    let textHeight = -metrics.fontBoundingBoxAscent + turtle.y;
    if ("left" === text[2]) {
      textWidth = turtle.x;
    } else if ("center" === text[2]) {
      textWidth = turtle.x - metrics.width / 2;
    } else if ("right" === text[2]) {
      textWidth = turtle.x - metrics.width;
    }
    await this.writeHelper(text, [textWidth, textHeight], turtle);
    if (text[1]) {
      await this.setx(textWidth + metrics.width, turtleID);
    }
  }
  writeHelper(
    text: [string, boolean, string, [string, number, string]],
    endText: [number, number],
    turtle: TurtleState,
  ) {
    return new Promise((resolve, reject) => {
      const objID = this.findObjID(turtle);
      const newText = new PIXI.Text(text[0], {
        fontFamily: text[3][0],
        fontSize: text[3][1],
        fontWeight: text[3][2] as PIXI.TextStyleFontWeight,
        fill: new PIXI.Color(turtle.pencolor) as any,
      });
      if (turtle.shape === undefined) {
        reject(undefined);
      } else {
        newText.x = endText[0];
        newText.y = endText[1];
      }
      this.addObject(newText as PIXI.DisplayObject, objID, turtle.id);
      resolve(undefined);
    });
  }

  getPixelColor(turtleID: number) {
    let turtle = this.turtles.get(turtleID)!;
    this.pixiApp.ticker.update();
    let container = this.autoRepaint
      ? (this.baseContainer as PIXI.DisplayObject)
      : (this.repaintContainer as PIXI.DisplayObject);
    const pixelColor = new PIXI.Color(
      this.pixiApp.renderer.extract.pixels(
        container,
        new PIXI.Rectangle(
          turtle.x + this.panOffsetX - 1,
          turtle.y + this.panOffsetY - 1,
          1,
          1,
        ),
      ),
    ).toArray();
    if (pixelColor[3] < 255) {
      let bgcolor = new PIXI.Color(
        this.pixiApp.renderer.background.color,
      ).toArray();
      const result = pixelColor.map((value: number, index: number) => {
        return value * pixelColor[3] + bgcolor[index] * (1 - pixelColor[3]);
      });
      result[3] = 255;
      return new PIXI.Color(result).toArray();
    } else {
      return new PIXI.Color(pixelColor).toArray();
    }
  }

  addEvent(event: {
    name: string;
    key?: string;
    pos?: number[];
    keyCode?: number;
  }) {
    this.events.push(event);
    if (this.resolveEventPromise) {
      this.resolveEventPromise("resolve");
      this.resolveEventPromise = null;
      this.rejectEventPromise = null;
    }
  }

  resetEvents() {
    this.events = [];
    if (this.rejectEventPromise) {
      this.rejectEventPromise("reject");
      this.resolveEventPromise = null;
      this.rejectEventPromise = null;
    }
  }

  async getEventLog(blocking: boolean) {
    if (blocking) {
      const myPromise = new Promise((resolve, reject) => {
        this.resolveEventPromise = resolve;
        this.rejectEventPromise = reject;
      });
      this.events = [];
      await myPromise;
    }
    let tmp = this.events;
    this.events = [];
    return tmp;
  }

  /**
   * Temporary Function to render Matplotlib Graphs on canvas. Should be moved in the future
   * @param text base64 encoded image
   */
  renderImage(text: string) {
    this.initCanvas();
    const img = new Image();
    img.src = "data:image/png;base64," + text;
    const base = new PIXI.BaseTexture(img);
    const texture = new PIXI.Texture(base);
    const sprite = PIXI.Sprite.from(texture);

    //position
    sprite.anchor.set(0.5);
    this.baseContainer.addChild(sprite as PIXI.DisplayObject);
  }

  cleanUp() {
    window.removeEventListener("keydown", this.handleKeyDown.bind(this));
    window.removeEventListener("keyup", this.handleKeyUp.bind(this));
    this.pixiApp.destroy(true, {
      children: true,
      texture: true,
      baseTexture: true,
    });
    this.pixiApp = null!;
  }
}
