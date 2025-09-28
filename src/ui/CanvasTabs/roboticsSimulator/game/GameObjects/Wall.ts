import { RoboticsSceneInterface } from "../scenes/RoboticsSceneInterface";
import { BodyType } from "matter";
import { getAngleOfNumber } from "../scenes/SceneFunctions";
/**
 * creates physical Wall object in the scene with hitbox
 */
export class Wall extends Phaser.Physics.Matter.Sprite {
  refScene: RoboticsSceneInterface;
  refX: number;
  refY: number;
  l: number;
  a: number;
  /**
   * add physical wall object to scene with hitbox
   * object gets added to allPhysicsObjectsBody of scene to be detecable by ultrasonic sensor
   * @param scene to add to
   * @param x coordiante middle point of wall in scene
   * @param y coordiante middle point of wall in scene
   * @param l length of wall
   * @param angle angle from 0 to 7 where angle = angle*PI/4
   * @param isPreview if true, wall is not visible and has no hitbox
   * @param mask mask to be applied to the wall
   */
  constructor(
    scene: RoboticsSceneInterface,
    x: number,
    y: number,
    l: number,
    angle: number,
    isPreview?: boolean,
    mask: Phaser.Display.Masks.GeometryMask | undefined = undefined,
  ) {
    super(scene.matter.world, x, y, "wall", undefined, {
      isStatic: true,
      isSensor: isPreview,
    });
    this.refX = x;
    this.refY = y;
    this.l = l;
    this.a = angle % 8;
    this.setDisplaySize(l, 50);
    this.setRotation(getAngleOfNumber(this.a));
    this.refScene = scene;
    this.depth = 1;
    this.refScene.add.existing(this);
    this.refScene.allPhysicsObjectsBody.push(this.body as BodyType);
    this.disableInteractive();
    if (mask != undefined) {
      this.setMask(mask);
    }
  }
}
