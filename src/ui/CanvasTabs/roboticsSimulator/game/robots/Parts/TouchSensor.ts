import { BodyType } from "matter";
import { RoboticsSceneInterface } from "../../scenes/RoboticsSceneInterface";
import { RobotInterface } from "../RobotInterface";
import { rotateXYOffsetToCenter } from "../../scenes/SceneFunctions";
import { codeStore } from "../../../../../Editor/codeStore";
/**
 * creates Touch sensor for callibot that checks if it overlaps with physical objects
 * output is set to false if it does not overlap with physical object and ture otherwise
 */
export class TouchSensor extends Phaser.Physics.Matter.Sprite {
  robot: RobotInterface;
  refscene: RoboticsSceneInterface;
  output: boolean;
  offset: { x: number; y: number };
  /**
   * creates one half of the Touch sensor for callibot that checks if it touches with a physical objects of allPhysicalObjectsBody of the scene.
   * output is set to false if it does not overlap and true otherwise, only updates output if set visable
   * @param scene scene where the robot is
   * @param robot robot attached to
   * @param offset coordinate offset to center of related robot
   * @param isleft ture for left half false for right half
   */
  constructor(
    scene: RoboticsSceneInterface,
    robot: RobotInterface,
    offset: { x: number; y: number },
    isleft: boolean,
  ) {
    const polydataLeft = "21,0,62,0,62,20,0,20,0,17";
    const polydataRight = "0,0,40,0,62,17,62,20,0,20";
    var TouchSensorPhysicsConfig: Phaser.Types.Physics.Matter.MatterBodyConfig =
      {
        label: "TouchSensorPhysicsConfig",
        friction: 0,
        frictionAir: 0,
        frictionStatic: 0,
        mass: 0,
        isSensor: true,
        shape: {
          type: "fromVerts",
          verts: isleft ? polydataLeft : polydataRight,
        },
      };
    super(
      scene.matter.world,
      robot.x + offset.x,
      robot.y + offset.y,
      isleft ? "tsLeft" : "tsRight",
      undefined,
      TouchSensorPhysicsConfig,
    );
    this.output = false;
    this.robot = robot;
    this.offset = offset;
    this.depth = 11;
    scene.add.existing(this);
    this.refscene = scene;

    //only make it visable if it is used
    const code = codeStore().code;
    this.visible =
      code.includes("tsValue()") ||
      code.includes("tsRightValue()") ||
      code.includes("tsLeftValue()");
  }

  /**
   * upadates positon of touch Sensor in realtion to robot
   */
  update() {
    //positon and rotation
    const rot = this.robot.rotation;
    this.rotation = rot;
    const newIR = rotateXYOffsetToCenter(this.offset, this.rotation);
    this.setPosition(this.robot.x + newIR.x, this.robot.y + newIR.y);

    //checks for overlap with physacl objects in scene and updates output
    //only checks for overlaps if TS comand was used and thus is visable
    if (this.visible) {
      if (
        this.scene.matter.overlap(
          this.body as BodyType,
          this.refscene.allPhysicsObjectsBody,
        )
      ) {
        this.output = true;
      } else {
        this.output = false;
      }
    }
  }
}
