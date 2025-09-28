import { RoboticsSceneInterface } from "../../scenes/RoboticsSceneInterface";
import { RobotInterface } from "../RobotInterface";
import { rotateXYOffsetToCenter } from "../../scenes/SceneFunctions";

/**
 * LED if set visable it glows else int is not visable.
 *
 * there is a dark LED on the default sprite, that gets overlaped by this one if turned on
 */
export class Led extends Phaser.Physics.Matter.Sprite {
  robot: RobotInterface;
  offSet: { x: number; y: number };
  /**
   *
   * LED if set visable it glows else int is not visable.
   *
   * there is a dark LED on the default sprite, that gets overlaped by this one if turned on.
   *
   * @param scene of robot
   * @param robot robot to attach to
   * @param offset of coordinates to center of robot
   */
  constructor(
    scene: RoboticsSceneInterface,
    robot: RobotInterface,
    offset: { x: number; y: number },
  ) {
    super(
      scene.matter.world,
      robot.x + offset.x,
      robot.y + offset.y,
      "glowlight",
      undefined,
      {
        isSensor: true,
      },
    );
    this.robot = robot;
    this.depth = 20;
    scene.add.existing(this);
    this.visible = false;
    this.offSet = offset;
  }
  /**
   * Turn LED on off
   * @param x 1 for on 0 for off
   */
  setLed(x: number) {
    if (x == 0) {
      this.visible = false;
    } else if (x == 1) {
      this.visible = true;
    }
  }

  /**
   * updates positon and rotation of LED to robot
   */
  update() {
    this.rotation = this.robot.rotation;
    const newLED = rotateXYOffsetToCenter(this.offSet, this.rotation);
    this.setPosition(this.robot.x + newLED.x, this.robot.y + newLED.y);
  }
}
