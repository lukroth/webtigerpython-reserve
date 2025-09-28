import { RoboticsSceneInterface } from "../../scenes/RoboticsSceneInterface";
import { RobotInterface } from "../RobotInterface";
import { rotateXYOffsetToCenter } from "../../scenes/SceneFunctions";

/**
 * Underglow LED if set visable it is a transperant white circle.
 *
 * It changes its color with setRGB(r,g,b)
 */
export class UnderGlowLED extends Phaser.Physics.Matter.Sprite {
  robot: RobotInterface;
  offSet: { x: number; y: number };
  /**
   *
   * Underglow LED if set visable it is a transperant white circle.
   *
   * It changes its color with setRGB(r,g,b)
   *
   * if the rgb values are all low the transparancy is increased, this is done to avoid "black light"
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
      "underGlowLED",
      undefined,
      {
        isSensor: true,
      },
    );
    this.robot = robot;
    this.depth = 0;
    scene.add.existing(this);
    this.visible = false;
    this.offSet = offset;
  }

  /**
   * hides underglow LED
   */
  clear() {
    this.visible = false;
  }
  /**
   * Shows underglow LED with the color defiend in RGB values form 0 to 255
   *
   * if the rgb values are all low the transparancy is increased, this is done to avoid "black light"
   *
   * @param r red 0 to 255
   * @param g green 0 to 255
   * @param b blue 0 to 255
   */
  setRGB(r: number, g: number, b: number) {
    this.visible = true;
    //make sure value is in range 0-255
    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));

    //color white sprite
    this.setTint(0x010000 * r + 0x000100 * g + b);

    //adjust transpericy to stornges component of rgb, to avoid a black light
    this.setAlpha(Math.max(r / 255, Math.max(g / 255, b / 255)));
  }

  /**
   * updates positon of underglow LED to robot
   */
  update() {
    const newPos = rotateXYOffsetToCenter(this.offSet, this.robot.rotation);
    this.setPosition(this.robot.x + newPos.x, this.robot.y + newPos.y);
  }
}
