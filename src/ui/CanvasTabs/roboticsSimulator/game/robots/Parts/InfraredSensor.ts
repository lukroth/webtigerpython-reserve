import { BodyType } from "matter";
import { RoboticsSceneInterface } from "../../scenes/RoboticsSceneInterface";
import { RobotInterface } from "../RobotInterface";
import { rotateXYOffsetToCenter } from "../../scenes/SceneFunctions";
/**
 * creates invisable box that checks if it overlaps with sensor objects
 * output is set to 1 if it does not overlap with sensor object and 0 otherwise
 */
export class InfraredSensor extends Phaser.Physics.Matter.Sprite {
  light: Phaser.Physics.Matter.Sprite | undefined = undefined;
  robot: RobotInterface;
  refscene: RoboticsSceneInterface;
  output: number;
  offset: { x: number; y: number };
  lightoffset: { x: number; y: number } | undefined = undefined;
  /**
   * creates invisable box that checks if it overlaps with a sensor object of allSensorObjectsBody of the scene.
   * output is set to 1 if it does not overlap with sensor object and 0 otherwise.
   * @param scene scene wher the robot is
   * @param robot robot attached to
   * @param offset coordinate offset to center of related robot
   * @param light blue LED in realtion to with sensor that glows for output = 1 and is hidden for output = 0. Should be undefined if there is no related LED
   * @param lightoffset coordinate offset of blue LED to center of related robot. Should be undefined if there is no related LED
   */
  constructor(
    scene: RoboticsSceneInterface,
    robot: RobotInterface,
    offset: { x: number; y: number },
    light: Phaser.Physics.Matter.Sprite | undefined,
    lightoffset: { x: number; y: number } | undefined,
  ) {
    super(
      scene.matter.world,
      robot.x + offset.x,
      robot.y + offset.y,
      "infraredSensor",
      undefined,
      {
        isSensor: true,
      },
    );
    this.output = 0;
    this.robot = robot;
    this.offset = offset;
    this.lightoffset = lightoffset;
    scene.add.existing(this);
    this.refscene = scene;
    this.visible = false;
    if (light != undefined) {
      this.light = light;
      this.light.depth = 20;
    }
  }
  /**
   * upadates positon of IR Sensor in realtion to robot, as well as output and the blue LED if not undefined
   */
  update() {
    //positon and rotation
    const rot = this.robot.rotation;
    this.rotation = rot;
    const newIR = rotateXYOffsetToCenter(this.offset, this.rotation);
    this.setPosition(this.robot.x + newIR.x, this.robot.y + newIR.y);
    if (this.light != undefined && this.lightoffset != undefined) {
      this.light.rotation = rot;
      const newLight = rotateXYOffsetToCenter(this.lightoffset, this.rotation);
      this.light.setPosition(
        this.robot.x + newLight.x,
        this.robot.y + newLight.y,
      );
    }

    //checks for overlap in scene and updates LEDs and output
    if (
      this.scene.matter.overlap(
        this.body as BodyType,
        this.refscene.allDrawnObjectsBody,
      )
    ) {
      if (this.light != undefined) {
        this.light.visible = false;
      }
      this.output = 0;
    } else {
      if (this.light != undefined) {
        this.light.visible = true;
      }
      this.output = 1;
    }
  }
}
