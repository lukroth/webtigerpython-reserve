import { BodyType } from "matter";
import { RoboticsSceneInterface } from "../scenes/RoboticsSceneInterface";
import { getAngleOfNumber } from "../scenes/SceneFunctions";

/**
 * creates physical object in the scene with hitbox
 * currently only used for movabel and unmoveable block
 */
export class PhysicalObject extends Phaser.Physics.Matter.Sprite {
  refScene: RoboticsSceneInterface;
  refX: number;
  refY: number;
  s: boolean;
  r: number;

  /**
   * add physical object to scene with hitbox
   * object gets added to allPhysicsObjectsBody of scene to be detecable by ultrasonic sensor
   * @param scene to add to
   * @param x coordiante of scene
   * @param y coordiante of scene
   * @param isStaticBool ture for unmovable block (red), false for movable block (green)
   * @param r rotation from 0 to 7 where rotation = r*PI/4
   * @param mask mask to be applied to the object
   */
  constructor(
    scene: RoboticsSceneInterface,
    x: number,
    y: number,
    isStaticBool: boolean,
    r: number,
    mask: Phaser.Display.Masks.GeometryMask | undefined = undefined,
  ) {
    super(
      scene.matter.world,
      x,
      y,
      isStaticBool ? "toyBlock" : "greenToyBlock",
      undefined,
      {
        isStatic: isStaticBool,
      },
    );
    this.refScene = scene;
    this.refX = x;
    this.refY = y;
    this.s = isStaticBool;
    this.r = r % 8;
    this.refScene.allPhysicsObjectsBody.push(this.body as BodyType);
    this.depth = 1;
    this.setInteractive();
    this.refScene.input.setDraggable(this);
    this.setRotation(getAngleOfNumber(r));
    this.refScene.add.existing(this);
    if (mask != undefined) {
      this.setMask(mask);
    }
  }
}
