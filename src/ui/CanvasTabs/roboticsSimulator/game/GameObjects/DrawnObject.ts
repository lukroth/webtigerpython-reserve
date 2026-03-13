import { BodyType } from "matter";
import { RoboticsSceneInterface } from "../scenes/RoboticsSceneInterface";
/**
 * creates sensor object in the background
 * currently only used for pen circles
 */
export class DrawnObject extends Phaser.Physics.Matter.Sprite {
  refScene: RoboticsSceneInterface;
  /**
   * create one cricle object in the background
   * object gets added to allSensorObjectsBody of scene to be detecable be IR sensors
   * @param scene to add to
   * @param x coordiante of scene
   * @param y coordiante of scene
   * @param mask mask to be applied to the object
   * @param size size of the circle
   * @param mask mask to be applied to the object
   */
  constructor(
    scene: RoboticsSceneInterface,
    x: number,
    y: number,
    size: number,
    mask: Phaser.Display.Masks.GeometryMask | undefined = undefined,
  ) {
    super(scene.matter.world, x, y, "pen", undefined, {
      isSensor: true,
      isStatic: true,
      shape: {
        type: "circle",
        radius: 50,
      },
    });
    this.refScene = scene;
    this.depth = -1;
    this.refScene.allDrawnObjectsBody.push(this.body as BodyType);
    this.refScene.add.existing(this);
    this.setScale(size);
    if (mask != undefined) {
      this.setMask(mask);
    }
  }
}
