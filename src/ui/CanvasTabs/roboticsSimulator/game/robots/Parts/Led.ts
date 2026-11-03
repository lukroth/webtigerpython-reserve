import { RoboticsSceneInterface } from "../../scenes/RoboticsSceneInterface";
import { rotateXYOffsetToCenter } from "../../scenes/SceneFunctions";
import { RobotInterface } from "../RobotInterface";

/**
 * LED if set visable it glows else int is not visable.
 *
 * there is a dark LED on the default sprite, that gets overlaped by this one if turned on
 */
export class LedRed extends Phaser.Physics.Matter.Sprite {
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
   * @param x 0 for off, any other value for on
   * (like write_digital on real hardware, where nonzero means HIGH)
   */
  setLed(x: number) {
    this.visible = x != 0;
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

export class LedRGB extends Phaser.Physics.Matter.Sprite {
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
      "ledRed",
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

  LED_Dict: Record<number, string> = {
    1: "ledRed",
    2: "ledGreen",
    3: "ledYellow",
    4: "ledBlue",
    5: "ledPurple",
    6: "ledCyan",
    7: "ledWhite",
  };

  /**
   * Turn LED on off
   * @param x 1 - 7 for different colors 0 for off
   */
  setLed(x: number) {
    if (x == 0) {
      this.visible = false;
    } else if (x) {
      this.setTexture(this.LED_Dict[x]);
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
