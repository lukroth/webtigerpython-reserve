import { Body } from "matter";
import * as Phaser from "phaser";
import { Physics } from "phaser";
import PhaserRaycaster from "phaser-raycaster";
import { EventBus } from "../EventBus";
import { DrawnObject } from "../GameObjects/DrawnObject";
import { PhysicalObject } from "../GameObjects/PhysicalObject";
import { CalliopeBot } from "../robots/calliopeBot";
import { Mbrobot } from "../robots/mbrobot";
import { MbrobotPlus } from "../robots/mbrobotPlus";
import { MbrobotPlusV2 } from "../robots/mbrobotPlusV2";
import { RobotInterface } from "../robots/RobotInterface";
import { RoboticsSceneInterface } from "./RoboticsSceneInterface";
import {
  changeToolStateInScene,
  clearScene,
  getAngleOfNumber,
  roundToClosedAngle,
} from "./SceneFunctions";

import { Wall } from "../GameObjects/Wall";
import { MbrobotPlusV3 } from "../robots/mbrobotPlusV3";
import { simulatorLevelStore } from "./simulatorLevelStore";
/**
 * Phaser scene with Environement Editor
 */
export class EditorScene
  extends Phaser.Scene
  implements RoboticsSceneInterface
{
  camera!: Phaser.Cameras.Scene2D.Camera;
  raycasterPlugin!: PhaserRaycaster;
  /**
   * contains all sprites of all physical objects
   *
   * manly used to make deletion easier
   */
  allPhysicalObjectsSprite: Array<Phaser.Physics.Matter.Sprite> =
    new Array<Phaser.Physics.Matter.Sprite>();
  allPhysicsObjectsBody: Array<MatterJS.BodyType> =
    new Array<MatterJS.BodyType>();

  /**
   * contains all sprites of all drawn objects
   *
   * manly used to make deletion easier
   */
  allDrawnObjectsSprite: Array<Phaser.Physics.Matter.Sprite> =
    new Array<Phaser.Physics.Matter.Sprite>();
  allDrawnObjectsBody: Array<MatterJS.BodyType> =
    new Array<MatterJS.BodyType>();

  robot!: RobotInterface;
  toolState: string = "hand";
  RobotType: string = "mb";

  /**
   * whether the robot currently leaves a visible trace
   */
  traceEnabled: boolean = false;
  traceGraphics!: Phaser.GameObjects.Graphics;
  lastTracePos: { x: number; y: number } | null = null;

  /**
   * whether the rotation center marker is currently drawn
   */
  rotCenterEnabled: boolean = false;
  rotCenterGraphics!: Phaser.GameObjects.Graphics;

  /**
   * background image set via RobotContext.useBackground
   */
  backgroundImage?: Phaser.GameObjects.Image;
  private bgPixels?: Uint8ClampedArray;
  private bgTexW = 0;
  private bgTexH = 0;

  obstacleFieldImage?: Phaser.GameObjects.Image;

  /**
   * Box that marks the start position of robot
   */
  startBox!: Phaser.Physics.Matter.Sprite;

  /**
   * size of pen
   */
  penSize: number = 1;
  /**
   * eraser object used to delete objects
   */
  eraser!: Phaser.Physics.Matter.Sprite;

  zoomFactor: number = 0.01;
  minZoom: number = 0.25;
  maxZoom: number = 4;
  globalMask: Phaser.Display.Masks.GeometryMask | undefined;

  levelStore = simulatorLevelStore();

  isPreview: boolean = false;

  isDragging: boolean = false;

  constructor() {
    super("EditorScene");
  }

  //loads environement
  init() {
    //creates Walls around simulator
    const width = this.levelStore.playgroundSize.width;
    const height = this.levelStore.playgroundSize.height;

    const thickness = 10;
    const top = this.matter.add.rectangle(
      width / 2,
      -thickness / 2,
      width,
      thickness,
      { isStatic: true },
    );
    const bottom = this.matter.add.rectangle(
      width / 2,
      height + thickness / 2,
      width,
      thickness,
      { isStatic: true },
    );
    const left = this.matter.add.rectangle(
      -thickness / 2,
      height / 2,
      thickness,
      height,
      { isStatic: true },
    );
    const right = this.matter.add.rectangle(
      width + thickness / 2,
      height / 2,
      thickness,
      height,
      { isStatic: true },
    );

    const worldBounds = [top, bottom, left, right];
    this.matter.world.setBounds(0, 0, width, height);
    // Add a Background color
    const background = this.add.graphics();
    background.fillStyle(0xcfcfcf, 1);
    background.fillRect(0, 0, width, height);
    // put it all the way to the back
    background.depth = -1;
    this.globalMask = background.createGeometryMask();

    this.resetZoom();
    //build up environement
    this.allPhysicalObjectsSprite = new Array<Phaser.Physics.Matter.Sprite>();
    this.allPhysicsObjectsBody = worldBounds as MatterJS.BodyType[];
    this.allDrawnObjectsBody = new Array<MatterJS.BodyType>();
    this.allDrawnObjectsSprite = new Array<Phaser.Physics.Matter.Sprite>();
    for (var cords of this.levelStore.getDrawnObjects()) {
      this.allDrawnObjectsSprite.push(
        new DrawnObject(this, cords.x, cords.y, 1, this.globalMask),
      );
    }
    for (var cords of this.levelStore.getSmallDrawnObjects()) {
      this.allDrawnObjectsSprite.push(
        new DrawnObject(this, cords.x, cords.y, 0.5, this.globalMask),
      );
    }
    for (var cords of this.levelStore.getBigDrawnObjects()) {
      this.allDrawnObjectsSprite.push(
        new DrawnObject(this, cords.x, cords.y, 2, this.globalMask),
      );
    }
    for (var blockCords of this.levelStore.getBlockObjects()) {
      this.allPhysicalObjectsSprite.push(
        new PhysicalObject(
          this,
          blockCords.x,
          blockCords.y,
          blockCords.s,
          blockCords.r,
          this.globalMask,
        ),
      );
    }

    for (var wallCord of this.levelStore.getWallObjects()) {
      this.allPhysicalObjectsSprite.push(
        new Wall(
          this,
          wallCord.x,
          wallCord.y,
          wallCord.l,
          wallCord.a,
          false,
          this.globalMask,
        ),
      );
    }
  }

  preload() {
    var url;

    url =
      "https://raw.githubusercontent.com/rexrainbow/phaser3-rex-notes/master/dist/rexpinchplugin.min.js";
    this.load.plugin("rexpinchplugin", url, true);
  }

  //adds robot an inputs
  create() {
    const levelWidth = this.levelStore.playgroundSize.width;
    const levelHeight = this.levelStore.playgroundSize.height;
    //robot
    const startCord = this.levelStore.getStartBox();
    let width = 0;
    let height = 0;
    if (
      startCord.x <= 0 ||
      startCord.y <= 0 ||
      startCord.x >= levelWidth ||
      startCord.y >= levelHeight
    ) {
      width = levelWidth / 2;
      height = levelHeight / 2;
    } else {
      width = startCord.x;
      height = startCord.y;
    }
    this.startBox = this.matter.add.sprite(
      width,
      height,
      "startBox",
      undefined,
      {
        isStatic: true,
        isSensor: true,
      },
    ) as Physics.Matter.Sprite;
    this.startBox.setRotation(getAngleOfNumber(startCord.r));
    this.startBox.setVisible(
      this.toolState === "move" || this.toolState === "rotate" ? true : false,
    );
    this.startBox.setInteractive();
    this.input.setDraggable(this.startBox);
    this.startBox.depth = 101;

    //create robot based on type
    if (this.RobotType === "mb") {
      this.robot = new Mbrobot(
        this,
        this.startBox.x,
        this.startBox.y,
        this.startBox.rotation,
      );
    } else if (this.RobotType === "mbplus") {
      this.robot = new MbrobotPlus(
        this,
        this.startBox.x,
        this.startBox.y,
        this.startBox.rotation,
      );
    } else if (this.RobotType === "mbplusV2") {
      this.robot = new MbrobotPlusV2(
        this,
        this.startBox.x,
        this.startBox.y,
        this.startBox.rotation,
      );
    } else if (this.RobotType === "mbplusV3") {
      this.robot = new MbrobotPlusV3(
        this,
        this.startBox.x,
        this.startBox.y,
        this.startBox.rotation,
      );
    } else if (this.RobotType === "calli") {
      this.robot = new CalliopeBot(
        this,
        this.startBox.x,
        this.startBox.y,
        this.startBox.rotation,
      );
    } else {
      this.robot = new Mbrobot(
        this,
        this.startBox.x,
        this.startBox.y,
        this.startBox.rotation,
      );
    }

    //enable drgging
    this.robot.setInteractive();
    this.input.setDraggable(this.robot);
    this.robot.depth = 10;
    this.traceEnabled = false;
    this.rotCenterEnabled = false;
    //old image is destroyed by restart()
    this.backgroundImage = undefined;
    this.bgPixels = undefined;
    this.obstacleFieldImage = undefined;

    //trace overlay
    this.traceGraphics = this.add.graphics();
    this.traceGraphics.depth = 1;
    this.traceGraphics.lineStyle(3, 0x0000ff, 1);
    this.lastTracePos = { x: this.robot.x, y: this.robot.y };

    //rotation center marker
    this.rotCenterGraphics = this.add.graphics();
    this.rotCenterGraphics.depth = 11;

    //tools

    /**
     * used to calculate distance and angle between 2 drag events
     */
    var lastDragPoint = { x: 0, y: 0 };

    //used to move wheels while dragging
    var leftwhelloffset = { x: 0, y: 0 };
    var rightwhelloffset = { x: 0, y: 0 };

    /**
     * used to check if object was static before moving it
     *
     * as objects are made static while moving them and thus used to keep static objects static after moving
     */
    var wasStatic = false;

    const pinchPlugin = this.plugins.get(
      "rexpinchplugin",
    ) as Phaser.Plugins.BasePlugin & { add: (scene: Phaser.Scene) => any };
    if (pinchPlugin) {
      var dragScale = pinchPlugin.add(this);

      dragScale.on(
        "pinch",
        (pointer: any) => {
          this.handleZoom(pointer.scale < 0);
        },
        this,
      );
    }

    //drag start
    this.input.on("dragstart", (pointer: any, gameObject: any) => {
      this.isDragging = true;

      //move objects
      if (this.toolState === "hand" || this.toolState === "move") {
        lastDragPoint = { x: gameObject.x, y: gameObject.y };
        wasStatic = gameObject.isStatic();

        //change color of moving object
        if (gameObject?.setTint()) {
          gameObject.setTint(0x8080ff);
        }

        //make object static to move it though other static objects
        gameObject.setStatic(true);

        //when the object is a robot
        if (gameObject?.wheelLeft && gameObject?.wheelRight) {
          gameObject.wheelLeft.setStatic(true);
          gameObject.wheelRight.setStatic(true);
          leftwhelloffset = {
            x: gameObject.x - gameObject.wheelLeft.x,
            y: gameObject.y - gameObject.wheelLeft.y,
          };
          rightwhelloffset = {
            x: gameObject.x - gameObject.wheelRight.x,
            y: gameObject.y - gameObject.wheelRight.y,
          };
        }
      }
      //rotate
      else if (this.toolState === "rotate") {
        //robot
        if (gameObject.wheelLeft) {
          gameObject.rotationWithWheels(gameObject.rotation + Math.PI / 4);
        }
        //all other objects
        else {
          gameObject.rotation += Math.PI / 4;
          this.upadetStoreValueOfObject(gameObject, -1, -1, true);
          if (gameObject === this.startBox) {
            this.robot.setPosition(this.startBox.x, this.startBox.y);
            this.robot.rotationWithWheels(this.startBox.rotation);
          }
        }
      }
    });

    //while dragging
    this.input.on(
      "drag",
      (pointer: any, gameObject: any, dragX: any, dragY: any) => {
        //moving
        if (
          (this.toolState === "hand" && !wasStatic) ||
          this.toolState === "move"
        ) {
          //update position
          var pointerX = Math.round(pointer.x);
          var pointerY = Math.round(pointer.y);
          const worldPoint = this.cameras.main.getWorldPoint(
            pointerX,
            pointerY,
          );
          let touchX = worldPoint.x;
          let touchY = worldPoint.y;
          [touchX, touchY] = this.capPoints([touchX, touchY]);
          gameObject.setPosition(touchX, touchY);

          if (gameObject?.wheelLeft && gameObject?.wheelRight) {
            gameObject.wheelLeft.setPosition(
              gameObject.x - leftwhelloffset.x,
              gameObject.y - leftwhelloffset.y,
            );
            gameObject.wheelRight.setPosition(
              gameObject.x - rightwhelloffset.x,
              gameObject.y - rightwhelloffset.y,
            );
          }

          //for hand only rotate object in drag direction
          if (
            this.toolState === "hand" &&
            //min distance that it does not bugg
            Phaser.Math.Distance.Between(
              lastDragPoint.x,
              lastDragPoint.y,
              dragX,
              dragY,
            ) >= 50
          ) {
            const angle = Phaser.Math.Angle.Between(
              lastDragPoint.x,
              lastDragPoint.y,
              dragX,
              dragY,
            );
            if (gameObject?.wheelLeft) {
              gameObject.rotationWithWheels(angle + Math.PI / 2);
              leftwhelloffset = {
                x: gameObject.x - gameObject.wheelLeft.x,
                y: gameObject.y - gameObject.wheelLeft.y,
              };
              rightwhelloffset = {
                x: gameObject.x - gameObject.wheelRight.x,
                y: gameObject.y - gameObject.wheelRight.y,
              };
            } else {
              gameObject.setRotation(angle);
            }
            lastDragPoint = { x: dragX, y: dragY };
          }
        }
      },
    );

    // drag end
    this.input.on("dragend", (pointer: any, gameObject: any) => {
      if (gameObject.clearTint()) {
        gameObject.clearTint();
      }
      //move
      if (
        (this.toolState === "hand" && !wasStatic) ||
        this.toolState === "move"
      ) {
        var pointerX = Math.round(pointer.x);
        var pointerY = Math.round(pointer.y);
        const worldPoint = this.cameras.main.getWorldPoint(pointerX, pointerY);
        let touchX = worldPoint.x;
        let touchY = worldPoint.y;
        [touchX, touchY] = this.capPoints([touchX, touchY]);

        gameObject.setPosition(touchX, touchY);

        //romove static
        if (!wasStatic) {
          gameObject.setStatic(false);
        }
        if (gameObject?.wheelLeft && gameObject?.wheelRight) {
          gameObject.wheelLeft.setStatic(false);
          gameObject.wheelRight.setStatic(false);
        }
        //update possion in storage
        if (this.toolState === "move") {
          this.upadetStoreValueOfObject(gameObject, touchX, touchY);
          if (gameObject === this.startBox) {
            this.robot.setPosition(touchX, touchY);
            this.robot.rotationWithWheels(this.startBox.rotation);
          }
        }
      }
      this.isDragging = false;
    });

    /**
     * start position of Wall
     */
    var wallStart = { x: -1, y: -1 };

    /**
     * used for pen tool to not add too few or many circles
     */
    var lastpoint: { x: any; y: any } = { x: undefined, y: undefined };

    /**
     * gameObject used to delete others
     */
    this.eraser = this.matter.add.gameObject(
      this.add.circle(0, 0, 25, 0xffffff),
      {
        isStatic: true,
        isSensor: true,
        shape: {
          type: "circle",
          radius: 25,
        },
      },
    ) as Physics.Matter.Sprite;
    this.eraser.visible = false;

    //leftmouse pressed or touche pressed down
    this.input.on(
      "pointerdown",
      (pointer: any) => {
        var pointerX = Math.round(pointer.x);
        var pointerY = Math.round(pointer.y);
        const worldPoint = this.cameras.main.getWorldPoint(pointerX, pointerY);
        const touchX = worldPoint.x;
        const touchY = worldPoint.y;
        //add Blocks
        if (
          (this.toolState === "addBlock" ||
            this.toolState === "addStaticBlock") &&
          pointer.isDown
        ) {
          this.allPhysicalObjectsSprite.push(
            new PhysicalObject(
              this as RoboticsSceneInterface,
              touchX,
              touchY,
              this.toolState === "addBlock" ? false : true,
              0,
              this.globalMask,
            ),
          );
          this.levelStore.addBlockObject({
            x: touchX,
            y: touchY,
            s: this.toolState === "addBlock" ? false : true,
            r: 0,
          });
        } else if (this.toolState === "hand") {
          lastpoint.x = pointer.x;
          lastpoint.y = pointer.y;
        }
        //start of wall
        else if (this.toolState === "wall" && pointer.isDown) {
          wallStart = { x: touchX, y: touchY };
        }
        //make eraser visable and delet where pressed
        else if (this.toolState === "eraser") {
          this.eraser.visible = true;
          this.deleteObjects(touchX, touchY);
        }
        //set pen start
        else if (this.toolState === "pen" && pointer.isDown) {
          this.allDrawnObjectsSprite.push(
            new DrawnObject(
              this as RoboticsSceneInterface,
              touchX,
              touchY,
              this.penSize,
              this.globalMask,
            ),
          );
          this.addPenObjectToStore(touchX, touchY, this.penSize);
          lastpoint.x = touchX;
          lastpoint.y = touchY;
        }
      },
      this,
    );

    this.input.on(
      "wheel",
      (pointer: any, gameObjects: any, deltaX: any, deltaY: number) => {
        this.handleZoom(deltaY < 0);
      },
    );

    //when leftmouse or touched and moving
    this.input.on(
      "pointermove",
      (pointer: any) => {
        //draw lines
        if (this.toolState === "pen" && pointer.isDown) {
          var pointerX = Math.round(pointer.x);
          var pointerY = Math.round(pointer.y);
          const worldPoint = this.cameras.main.getWorldPoint(
            pointerX,
            pointerY,
          );
          const touchX = worldPoint.x;
          const touchY = worldPoint.y;

          //to avoid error if first press was outside window
          if (lastpoint.x === undefined || lastpoint.y === undefined) {
            this.allDrawnObjectsSprite.push(
              new DrawnObject(
                this as RoboticsSceneInterface,
                touchX,
                touchY,
                this.penSize,
                this.globalMask,
              ),
            );
            this.addPenObjectToStore(touchX, touchY, this.penSize);
            lastpoint.x = touchX;
            lastpoint.y = touchY;
          }
          //too avoid too many circles
          else if (
            Phaser.Math.Distance.Between(
              lastpoint.x,
              lastpoint.y,
              touchX,
              touchY,
            ) >=
            10 * this.penSize
          ) {
            this.allDrawnObjectsSprite.push(
              new DrawnObject(
                this as RoboticsSceneInterface,
                touchX,
                touchY,
                this.penSize,
                this.globalMask,
              ),
            );
            this.addPenObjectToStore(touchX, touchY, this.penSize);

            //too add circles if there were too few
            if (
              Phaser.Math.Distance.Between(
                lastpoint.x,
                lastpoint.y,
                touchX,
                touchY,
              ) >=
              30 * this.penSize
            ) {
              this.recDrawLine(
                lastpoint.x,
                lastpoint.y,
                touchX,
                touchY,
                this.penSize,
              );
            }
            lastpoint.x = touchX;
            lastpoint.y = touchY;
          }
        } else if (
          this.toolState === "hand" &&
          pointer.isDown &&
          !this.isDragging
        ) {
          const camera = this.cameras.main;
          const deltaX = (lastpoint.x - pointer.x) / camera.zoom;
          const deltaY = (lastpoint.y - pointer.y) / camera.zoom;

          // Move the camera
          camera.scrollX += deltaX;
          camera.scrollY += deltaY;

          // Update the drag start position
          lastpoint.x = pointer.x;
          lastpoint.y = pointer.y;
        } else if (
          this.toolState === "wall" &&
          pointer.isDown &&
          (wallStart.x != -1 || wallStart.y != -1)
        ) {
          var pointerX: number = pointer.x;
          var pointerY: number = pointer.y;
          const worldPoint = this.cameras.main.getWorldPoint(
            pointerX,
            pointerY,
          );
          const touchX = worldPoint.x;
          const touchY = worldPoint.y;
          //length of wall
          const length = Math.round(
            Phaser.Math.Distance.Between(
              wallStart.x,
              wallStart.y,
              touchX,
              touchY,
            ),
          );

          if (length >= 50) {
            const dx = touchX - wallStart.x;
            const dy = touchY - wallStart.y;
            const fullLength = Math.hypot(dx, dy);

            const angle = roundToClosedAngle(
              Phaser.Math.Angle.Between(
                wallStart.x,
                wallStart.y,
                touchX,
                touchY,
              ),
            );

            // 8-direction unit vectors
            const directions = [
              { x: 1, y: 0 },
              { x: 1, y: 1 },
              { x: 0, y: 1 },
              { x: -1, y: 1 },
              { x: -1, y: 0 },
              { x: -1, y: -1 },
              { x: 0, y: -1 },
              { x: 1, y: -1 },
            ];

            const dir = directions[angle];
            const mag = Math.hypot(dir.x, dir.y);
            const unitX = dir.x / mag;
            const unitY = dir.y / mag;

            const centerX = Math.round(wallStart.x + (unitX * fullLength) / 2);
            const centerY = Math.round(wallStart.y + (unitY * fullLength) / 2);

            if (this.allPhysicalObjectsSprite.length > 0) {
              const lastWall =
                this.allPhysicalObjectsSprite[
                  this.allPhysicalObjectsSprite.length - 1
                ];
              if (lastWall instanceof Wall && this.isPreview) {
                this.allDrawnObjectsSprite.pop();
                lastWall.destroy();
              }
            }
            //create wall
            this.allPhysicalObjectsSprite.push(
              new Wall(
                this,
                centerX,
                centerY,
                length,
                angle,
                true,
                this.globalMask,
              ),
            );
            this.isPreview = true;
          }
        }
        //move eraser and delete
        else if (this.toolState === "eraser" && pointer.isDown) {
          var pointerX: number = pointer.x;
          var pointerY: number = pointer.y;
          const worldPoint = this.cameras.main.getWorldPoint(
            pointerX,
            pointerY,
          );
          const touchX = worldPoint.x;
          const touchY = worldPoint.y;
          this.deleteObjects(touchX, touchY);
        }
      },
      this,
    );

    //leftmouse or touch release
    this.input.on(
      "pointerup",
      (pointer: any) => {
        //hide eraser
        if (this.toolState === "eraser") {
          this.eraser.visible = false;
        }
        //reset last point
        else if (this.toolState === "pen") {
          lastpoint = { x: undefined, y: undefined };
        }
        //create wall
        else if (
          this.toolState === "wall" &&
          (wallStart.x != -1 || wallStart.y != -1)
        ) {
          var pointerX: number = pointer.x;
          var pointerY: number = pointer.y;
          const worldPoint = this.cameras.main.getWorldPoint(
            pointerX,
            pointerY,
          );
          const touchX = worldPoint.x;
          const touchY = worldPoint.y;
          //length of wall
          const length = Math.round(
            Phaser.Math.Distance.Between(
              wallStart.x,
              wallStart.y,
              touchX,
              touchY,
            ),
          );
          this.isPreview = false;

          //walls need to be at least as long as wide
          if (length >= 50) {
            //get middle point
            const dx = touchX - wallStart.x;
            const dy = touchY - wallStart.y;
            const fullLength = Math.hypot(dx, dy);

            const angle = roundToClosedAngle(
              Phaser.Math.Angle.Between(
                wallStart.x,
                wallStart.y,
                touchX,
                touchY,
              ),
            );

            // 8-direction unit vectors
            const directions = [
              { x: 1, y: 0 },
              { x: 1, y: 1 },
              { x: 0, y: 1 },
              { x: -1, y: 1 },
              { x: -1, y: 0 },
              { x: -1, y: -1 },
              { x: 0, y: -1 },
              { x: 1, y: -1 },
            ];

            const dir = directions[angle];
            const mag = Math.hypot(dir.x, dir.y);
            const unitX = dir.x / mag;
            const unitY = dir.y / mag;

            const centerX = Math.round(wallStart.x + (unitX * fullLength) / 2);
            const centerY = Math.round(wallStart.y + (unitY * fullLength) / 2);
            //create wall
            this.allPhysicalObjectsSprite.push(
              new Wall(
                this,
                centerX,
                centerY,
                length,
                angle,
                false,
                this.globalMask,
              ),
            );
            this.levelStore.addWallObject({
              x: centerX,
              y: centerY,
              l: length,
              a: angle,
            });
          }
        }
      },
      this,
    );

    document.addEventListener("manualSimulatorReload", (event: Event) => {
      this.reload();
      console.log("reload");
    });

    //Emit ready to phaser
    EventBus.emit("current-scene-ready", this);
    //Emit ready to Main simulator Vue component
    this.events.emit("scene-ready", this);
  }

  /**
   * adds circles recursivly between two circles if they are too far apart
   * @param x1 of last circle
   * @param y1 of last circle
   * @param x2 of new circle
   * @param y2 of new circle
   */
  recDrawLine(x1: number, y1: number, x2: number, y2: number, penSize: number) {
    const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    if (dist >= 30 * penSize) {
      const xm = Math.round(Phaser.Math.Linear(x1, x2, 0.5));
      const ym = Math.round(Phaser.Math.Linear(y1, y2, 0.5));
      this.allDrawnObjectsSprite.push(
        new DrawnObject(
          this as RoboticsSceneInterface,
          xm,
          ym,
          penSize,
          this.globalMask,
        ),
      );
      this.addPenObjectToStore(xm, ym, penSize);

      this.recDrawLine(x1, y1, xm, ym, penSize);
      this.recDrawLine(xm, ym, x2, y2, penSize);
    }
  }
  /**
   * updates positon and rotation of objects in the store
   *
   * params can be set to -1 if they sould remain unchanged
   * @param object to change can be wall or block or start box
   * @param newX coordinate, -1 for no change
   * @param newY coordinate, -1 for no change
   * @param newR rotation as number form 0 to 7 where rotation = newR*PI/4, can be set to -1 for no change
   */
  upadetStoreValueOfObject(
    object: any,
    newX: number = -1,
    newY: number = -1,
    newR: boolean = false,
  ) {
    if (object === this.startBox) {
      const oldval = this.levelStore.getStartBox();
      this.levelStore.setStartBox(
        newX === -1 ? oldval.x : newX,
        newY === -1 ? oldval.y : newY,
        !newR ? oldval.r : (oldval.r + 1) % 8,
      );
    } else if (object instanceof Wall) {
      //find index of object in store
      const indexStore = this.levelStore
        .getWallObjects()
        .findIndex(
          (obj) =>
            obj.x === object.refX &&
            obj.y === object.refY &&
            obj.l === object.l &&
            obj.a === object.a,
        );

      //update values
      if (newX != -1) {
        object.refX = newX;
        object.refY = newY;
      }
      if (newR) {
        object.a = (object.a + 1) % 8;
      }
      if (indexStore != -1) {
        this.levelStore.upadateWall(indexStore, object.x, object.y, object.a);
      }
    } else if (object instanceof PhysicalObject) {
      //find index of object in store
      const indexStore = this.levelStore
        .getBlockObjects()
        .findIndex(
          (obj) =>
            obj.x === object.refX &&
            obj.y === object.refY &&
            obj.s === object.s &&
            obj.r === object.r,
        );
      //update values
      if (newX != -1) {
        object.refX = newX;
        object.refY = newY;
      }
      if (newR) {
        object.r = (object.r + 1) % 8;
      }
      if (indexStore != -1) {
        this.levelStore.upadateBlock(indexStore, object.x, object.y, object.r);
      }
    }
  }
  /**
   * adds drawn Object to right level store array
   * @param x coordinate
   * @param y coordinate
   * @param penSize 0.5/1/2
   */
  addPenObjectToStore(x: number, y: number, penSize: number) {
    if (penSize === 0.5) {
      this.levelStore.addSmallDrawnObject({ x: x, y: y });
    } else if (penSize === 1) {
      this.levelStore.addDrawnObject({ x: x, y: y });
    } else if (penSize === 2) {
      this.levelStore.addBigDrawnObject({ x: x, y: y });
    }
  }
  /**
   * deletes all objects in that erea
   * @param x coordinate
   * @param y coordinate
   */
  deleteObjects(x: number, y: number) {
    //move eraser
    this.eraser.setPosition(x, y);
    //Delete Sensor
    this.matter.overlap(
      this.eraser.body as MatterJS.BodyType,
      this.allDrawnObjectsBody,
      (bodyA, bodyB) => {
        const index = (this.allDrawnObjectsBody as Body[]).indexOf(bodyB);
        if (index !== -1) {
          this.allDrawnObjectsBody.splice(index, 1);

          const sprite = this.allDrawnObjectsSprite.splice(index, 1)[0];
          //get index of store object
          const indexStore = this.levelStore
            .getDrawnObjects()
            .findIndex((obj) => obj.x === sprite.x && obj.y === sprite.y);
          this.levelStore.removeDrawnObject(indexStore);

          sprite.destroy();
        }
      },
    );
    //Delete Phyical Objects
    this.matter.overlap(
      this.eraser.body as MatterJS.BodyType,
      this.allPhysicsObjectsBody,
      (bodyA, bodyB) => {
        const index = (this.allPhysicsObjectsBody as Body[]).indexOf(bodyB);
        if (index !== -1) {
          this.allPhysicsObjectsBody.splice(index, 1);
          //the -4 is because we have the world borders in the other array and here not
          const sprite = this.allPhysicalObjectsSprite.splice(index - 4, 1)[0];
          if (sprite instanceof Wall) {
            //get index of store object
            const indexStore = this.levelStore
              .getWallObjects()
              .findIndex(
                (obj) =>
                  obj.x === sprite.refX &&
                  obj.y === sprite.refY &&
                  obj.l === sprite.l &&
                  obj.a === sprite.a,
              );
            this.levelStore.removeWallObject(indexStore);
          } else if (sprite instanceof PhysicalObject) {
            //get index of store object
            const indexStore = this.levelStore
              .getBlockObjects()
              .findIndex(
                (obj) =>
                  obj.x === sprite.refX &&
                  obj.y === sprite.refY &&
                  obj.s === sprite.s &&
                  obj.r === sprite.r,
              );
            this.levelStore.removeBlockObject(indexStore);
          }
          //remov in scene
          sprite.destroy();
        }
      },
    );
  }
  update() {
    this.robot.update();
    if (this.traceEnabled && this.lastTracePos) {
      const dx = this.robot.x - this.lastTracePos.x;
      const dy = this.robot.y - this.lastTracePos.y;
      if (dx * dx + dy * dy > 1) {
        this.traceGraphics.lineBetween(
          this.lastTracePos.x,
          this.lastTracePos.y,
          this.robot.x,
          this.robot.y,
        );
        this.lastTracePos = { x: this.robot.x, y: this.robot.y };
      }
    }
    if (this.rotCenterEnabled) {
      this.rotCenterGraphics.clear();
      const body = this.robot.body as MatterJS.BodyType;
      const vx = body.velocity.x;
      const vy = body.velocity.y;
      const omega = body.angularVelocity;
      const speed = Math.hypot(vx, vy);
      const speedEps = 1e-3;
      const omegaEps = 5e-3;
      if (speed > speedEps && Math.abs(omega) > omegaEps) {
        const R = speed / omega;
        const perpX = -vy / speed;
        const perpY = vx / speed;
        const cx = this.robot.x + R * perpX;
        const cy = this.robot.y + R * perpY;
        this.rotCenterGraphics.fillStyle(0xff0000, 1);
        this.rotCenterGraphics.fillCircle(cx, cy, 5);
        this.rotCenterGraphics.lineStyle(2, 0xff0000, 1);
        this.rotCenterGraphics.lineBetween(cx - 10, cy, cx + 10, cy);
        this.rotCenterGraphics.lineBetween(cx, cy - 10, cx, cy + 10);
      }
    }
    this.robot.ultrasonicSensor?.drawBeamArea();
  }

  /**
   * toggles whether the rotation center marker is drawn during arc motion
   * @param value true to show the marker, false to hide it
   */
  enableRotCenter(value: boolean): void {
    this.rotCenterEnabled = value;
    if (!value) this.rotCenterGraphics.clear();
  }

  /**
   * sets a background image for the playground
   * @param sprite
   */
  useBackground(sprite: string): void {
    const file = sprite.trim().split("/").pop() ?? sprite.trim();
    const key = "bg_" + file;
    const url = "/assets/jython_assets/sprites/" + file;
    const place = () => {
      if (!this.textures.exists(key)) return;
      const useKey = this.makeWhiteTransparent(key, "bgwt_" + file);
      this.backgroundImage?.destroy();
      const w = this.levelStore.playgroundSize.width;
      const h = this.levelStore.playgroundSize.height;
      const img = this.add.image(w / 2, h / 2, useKey);
      img.setDisplaySize(w, h);
      img.depth = -1;
      this.backgroundImage = img;
      this.cacheBackgroundPixels(useKey);
    };
    if (this.textures.exists(key)) {
      place();
    } else {
      this.load.image(key, url);
      this.load.once(Phaser.Loader.Events.COMPLETE, place);
      this.load.start();
    }
  }

  /**
   * renders the background texture to an offscreen canvas once and caches its
   * RGBA pixels, so the IR sensors can sample it cheaply every frame.
   */
  private cacheBackgroundPixels(key: string): void {
    const p = this.readTexturePixels(key);
    if (p) {
      this.bgPixels = p.data;
      this.bgTexW = p.w;
      this.bgTexH = p.h;
    } else {
      this.bgPixels = undefined;
    }
  }

  private readTexturePixels(
    key: string,
  ): { data: Uint8ClampedArray; w: number; h: number } | null {
    try {
      const src = this.textures.get(key).getSourceImage() as
        | HTMLImageElement
        | HTMLCanvasElement;
      const canvas = document.createElement("canvas");
      canvas.width = src.width;
      canvas.height = src.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(src as CanvasImageSource, 0, 0);
      return {
        data: ctx.getImageData(0, 0, src.width, src.height).data,
        w: src.width,
        h: src.height,
      };
    } catch {
      return null;
    }
  }

  /**
   * Returns a texture key whose image has near-white pixels made transparent,
   * so sprites with a white background match those that are already transparent
   * (the gray playground shows through). Creates the processed canvas texture
   * under dstKey once, then reuses it. Falls back to srcKey on failure.
   */
  private makeWhiteTransparent(srcKey: string, dstKey: string): string {
    if (this.textures.exists(dstKey)) return dstKey;
    try {
      const src = this.textures.get(srcKey).getSourceImage() as
        | HTMLImageElement
        | HTMLCanvasElement;
      const canvas = document.createElement("canvas");
      canvas.width = src.width;
      canvas.height = src.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return srcKey;
      ctx.drawImage(src as CanvasImageSource, 0, 0);
      const imgData = ctx.getImageData(0, 0, src.width, src.height);
      const d = imgData.data;
      const t = 240; //R,G,B all >= t -> treat as white -> make transparent
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] >= t && d[i + 1] >= t && d[i + 2] >= t) d[i + 3] = 0;
      }
      ctx.putImageData(imgData, 0, 0);
      this.textures.addCanvas(dstKey, canvas);
      return dstKey;
    } catch {
      return srcKey;
    }
  }

  private pixelBrightness(
    data: Uint8ClampedArray,
    texW: number,
    texH: number,
    x: number,
    y: number,
  ): number {
    const w = this.levelStore.playgroundSize.width;
    const h = this.levelStore.playgroundSize.height;
    if (x < 0 || y < 0 || x >= w || y >= h) return 255;
    const tx = Math.min(texW - 1, Math.floor((x / w) * texW));
    const ty = Math.min(texH - 1, Math.floor((y / h) * texH));
    const idx = (ty * texW + tx) * 4;
    if (data[idx + 3] < 10) return 255; //transparent -> bright
    //standard luminance formula, so colors map to their perceived gray value
    return Math.round(
      0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2],
    );
  }

  private isPixelDark(
    data: Uint8ClampedArray,
    texW: number,
    texH: number,
    x: number,
    y: number,
  ): boolean {
    return this.pixelBrightness(data, texW, texH, x, y) < 80;
  }

  isBackgroundDark(x: number, y: number): boolean {
    return this.getBackgroundBrightness(x, y) < 80;
  }

  getBackgroundBrightness(x: number, y: number): number {
    if (!this.bgPixels) return 255;
    return this.pixelBrightness(this.bgPixels, this.bgTexW, this.bgTexH, x, y);
  }

  /**
   * places a sprite from the jython_assets/sprites folder as a solid obstacle.
   * @param sprite sprite name/path, e.g. "sprites/redtarget.gif"
   * @param x x coordinate in the 501x501 grid
   * @param y y coordinate in the 501x501 grid
   */
  useObstacle(sprite: string, x: number, y: number): void {
    const file = sprite.trim().split("/").pop() ?? sprite.trim();
    const key = "obs_" + file;
    const url = "/assets/jython_assets/sprites/" + file;
    const w = this.levelStore.playgroundSize.width;
    const h = this.levelStore.playgroundSize.height;
    const wx = (x * w) / 501;
    const wy = (y * h) / 501;
    const place = () => {
      if (!this.textures.exists(key)) return;
      const useKey = this.makeWhiteTransparent(key, "obswt_" + file);
      const obs = this.matter.add.sprite(wx, wy, useKey, undefined, {
        isStatic: true,
      }) as Phaser.Physics.Matter.Sprite;
      obs.depth = 2;
      if (this.globalMask) obs.setMask(this.globalMask);
      this.allPhysicsObjectsBody.push(obs.body as MatterJS.BodyType);
      this.allPhysicalObjectsSprite.push(obs);
    };
    if (this.textures.exists(key)) {
      place();
    } else {
      this.load.image(key, url);
      this.load.once(Phaser.Loader.Events.COMPLETE, place);
      this.load.start();
    }
  }

  useObstacleField(sprite: string): void {
    const file = sprite.trim().split("/").pop() ?? sprite.trim();
    const key = "obsfield_" + file;
    const url = "/assets/jython_assets/sprites/" + file;
    const place = () => {
      if (!this.textures.exists(key)) return;
      const useKey = this.makeWhiteTransparent(key, "obsfieldwt_" + file);
      this.obstacleFieldImage?.destroy();
      const w = this.levelStore.playgroundSize.width;
      const h = this.levelStore.playgroundSize.height;
      const img = this.add.image(w / 2, h / 2, useKey);
      img.setDisplaySize(w, h);
      img.depth = 0;
      this.obstacleFieldImage = img;
      const p = this.readTexturePixels(useKey);
      if (p) this.buildObstacleCollision(p.data, p.w, p.h);
    };
    if (this.textures.exists(key)) {
      place();
    } else {
      this.load.image(key, url);
      this.load.once(Phaser.Loader.Events.COMPLETE, place);
      this.load.start();
    }
  }

  /**
   * places a target sprite whose shape is the given mesh polygon.
   * The robot drives over it, but the ultrasonic sensor
   * detects it like any other object.
   * @param sprite sprite name/path, e.g. "sprites/redtarget.gif"
   * @param mesh polygon corner points [[x,y],...] relative to the center
   * @param x x coordinate in the 501x501 grid
   * @param y y coordinate in the 501x501 grid
   */
  useTarget(sprite: string, mesh: number[][], x: number, y: number): void {
    if (!Array.isArray(mesh) || mesh.length < 3) return; //needs a polygon
    const file = sprite.trim().split("/").pop() ?? sprite.trim();
    const key = "target_" + file;
    const url = "/assets/jython_assets/sprites/" + file;
    const w = this.levelStore.playgroundSize.width;
    const h = this.levelStore.playgroundSize.height;
    const wx = (x * w) / 501;
    const wy = (y * h) / 501;
    const verts = mesh.map((p) => ({ x: p[0], y: p[1] }));
    const place = () => {
      if (!this.textures.exists(key)) return;
      const useKey = this.makeWhiteTransparent(key, "targetwt_" + file);
      const target = this.matter.add.sprite(wx, wy, useKey, undefined, {
        shape: { type: "fromVerts", verts },
        isStatic: true,
        isSensor: true,
      }) as Phaser.Physics.Matter.Sprite;
      target.depth = 2;
      if (this.globalMask) target.setMask(this.globalMask);
      this.allPhysicsObjectsBody.push(target.body as MatterJS.BodyType);
      this.allPhysicalObjectsSprite.push(target);
    };
    if (this.textures.exists(key)) {
      place();
    } else {
      this.load.image(key, url);
      this.load.once(Phaser.Loader.Events.COMPLETE, place);
      this.load.start();
    }
  }

  private buildObstacleCollision(
    data: Uint8ClampedArray,
    texW: number,
    texH: number,
  ): void {
    const w = this.levelStore.playgroundSize.width;
    const h = this.levelStore.playgroundSize.height;
    const GRID = 40;
    const cellW = w / GRID;
    const cellH = h / GRID;
    for (let row = 0; row < GRID; row++) {
      const cy = row * cellH + cellH / 2;
      let runStart = -1;
      for (let col = 0; col <= GRID; col++) {
        const dark =
          col < GRID &&
          this.isPixelDark(data, texW, texH, col * cellW + cellW / 2, cy);
        if (dark) {
          if (runStart === -1) runStart = col;
        } else if (runStart !== -1) {
          const x0 = runStart * cellW;
          const x1 = col * cellW;
          const body = this.matter.add.rectangle(
            (x0 + x1) / 2,
            cy,
            x1 - x0,
            cellH,
            { isStatic: true },
          );
          this.allPhysicsObjectsBody.push(body as MatterJS.BodyType);
          runStart = -1;
        }
      }
    }
  }

  /**
   * toggles whether the robot leaves a visible trail behind it
   * @param value true to start tracing, false to stop
   */
  enableTrace(value: boolean): void {
    this.traceEnabled = value;
    if (value) {
      this.lastTracePos = { x: this.robot.x, y: this.robot.y };
    }
  }

  reload() {
    this.scene.restart();
  }
  clear() {
    clearScene(this);
  }
  changeToolState(state: string): void {
    changeToolStateInScene(this, state);
  }

  saveLevel(filename: string): void {
    this.levelStore.saveToJson(filename);
  }
  loadLevel(): void {
    this.levelStore.loadFromJson(this);
  }

  handleZoom(zoomIn: boolean, multiply: number = 1) {
    const camera = this.cameras.main;
    this.updateBounds();

    if (!zoomIn) {
      camera.zoom = Math.max(
        camera.zoom - this.zoomFactor * multiply,
        this.minZoom,
      );
    } else {
      camera.zoom = Math.min(
        camera.zoom + this.zoomFactor * multiply,
        this.maxZoom,
      );
    }
    this.updateBounds();
  }

  capPoints([x, y]: [number, number]): [number, number] {
    const padding = 50;
    const levelWidth = this.levelStore.playgroundSize.width;
    const levelHeight = this.levelStore.playgroundSize.height;
    if (x <= 0 || y <= 0 || x >= levelWidth || y >= levelHeight) {
      x = Math.min(Math.max(padding, x), levelWidth - padding);
      y = Math.min(Math.max(padding, y), levelHeight - padding);
    }
    return [x, y];
  }

  resetZoom(): void {
    // Focus camera on the center of the scene
    const width = this.levelStore.playgroundSize.width;
    const height = this.levelStore.playgroundSize.height;
    let camera = this.cameras.main;
    const zoomX = camera.width / width;
    const zoomY = camera.height / height;
    camera.setZoom(Math.min(zoomX, zoomY));
    camera.centerOn(width / 2, height / 2);
  }

  /**
   * Ensures the camera stays within the bounds of the playground
   */
  updateBounds() {
    const camera = this.cameras.main;
    // Ensure the camera stays within the bounds

    const { x, y, width, height } = camera.worldView;
    const playgroundWidth = this.levelStore.playgroundSize.width;
    const playgroundHeight = this.levelStore.playgroundSize.height;

    this.cameras.main.setBounds(
      -width / 2,
      -height / 2,
      width + playgroundWidth,
      height + playgroundHeight,
    );

    this.minZoom =
      Math.min(
        this.game.canvas.height / playgroundHeight,
        this.game.canvas.width / playgroundWidth,
      ) / 2;
  }
}
