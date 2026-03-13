import { RoboticsSceneInterface } from "../scenes/RoboticsSceneInterface";
import { InfraredSensor } from "./Parts/InfraredSensor";
import { LedRed } from "./Parts/Led";
import { TouchSensor } from "./Parts/TouchSensor";
import { UltrasonicSensor } from "./Parts/Ultrasonic";
import { Wheel } from "./Parts/Wheel";
import { RobotInterface } from "./RobotInterface";

//offsets off different components
const LEDofSet = { x: -17, y: -34 };
const blueLEDofSet = { x: -10, y: -35 };
const IRofSet = { x: -6, y: -15 };
const WheelXoffset = 13;
const WheelYoffset = 17;

/**
 * Calli:bot robot
 * */
export class CalliopeBot
  extends Phaser.Physics.Matter.Sprite
  implements RobotInterface
{
  wheelLeft: Wheel;
  wheelRight: Wheel;
  wheelLeftVelocity: Phaser.Types.Math.Vector2Like = { x: 0, y: 0 };
  wheelRightVelocity: Phaser.Types.Math.Vector2Like = { x: 0, y: 0 };
  ultrasonicSensor: UltrasonicSensor;
  infraredSensorLeft: InfraredSensor;
  infraredSensorRight: InfraredSensor;
  glowlightLeft: LedRed;
  glowlightRight: LedRed;
  blueInfraredLedLeft: Phaser.Physics.Matter.Sprite;
  blueInfraredLedRight: Phaser.Physics.Matter.Sprite;
  tsLeft: TouchSensor;
  tsRight: TouchSensor;

  /**
   * creates Calli:bot robot and all its components
   * @param scene to add the robot
   * @param x coordinate of scene
   * @param y coordinate of scene
   * @param rotation rotation of robot
   */
  constructor(scene: RoboticsSceneInterface, x = 0, y = 0, rotation: number) {
    /**
     * Body representatio of Maqueen lite as polygone as a string
     *
     *"12, 80, ..." = {x: 12, y: 80}, {...}
     */
    const polydata = "12,80,67,80,67,32,79,32,79,15,59,0,20,0,0,15,0,32,12,32";
    var callibotPhysicsConfig: Phaser.Types.Physics.Matter.MatterBodyConfig = {
      label: "callibotPhysicsConfig",
      friction: 0,
      frictionAir: 0,
      frictionStatic: 0,
      mass: 0,
      shape: {
        type: "fromVerts",
        verts: polydata,
      },
    };
    super(
      scene.matter.world,
      x,
      y,
      "calliBotBody",
      undefined,
      callibotPhysicsConfig,
    );
    this.depth = 10;
    scene.add.existing(this);

    //add wheels
    this.wheelLeft = new Wheel(
      scene,
      -this.width / 2 + (WheelXoffset - 6),
      WheelYoffset,
      this,
      true,
    );
    this.wheelRight = new Wheel(
      scene,
      this.width / 2 - (WheelXoffset - 6),
      WheelYoffset,
      this,
      false,
    );

    //attach wheels withc constraints
    scene.matter.add.constraint(
      this.body as MatterJS.BodyType,
      this.wheelLeft.body as MatterJS.BodyType,
      0.1,
      0.7,
      {
        pointA: {
          x: -this.width / 2 + WheelXoffset,
          y: WheelYoffset,
        },
        pointB: { x: this.wheelLeft.width / 2 + 1, y: 0 },
        angularStiffness: 0.5,
      },
    );
    scene.matter.add.constraint(
      this.body as MatterJS.BodyType,
      this.wheelRight.body as MatterJS.BodyType,
      0.1,
      0.7,
      {
        pointA: {
          x: this.width / 2 - WheelXoffset,
          y: WheelYoffset,
        },
        pointB: { x: -this.wheelRight.width / 2 - 1, y: 0 },
        angularStiffness: 0.5,
      },
    );

    //add ultrasonic senor
    this.ultrasonicSensor = new UltrasonicSensor(
      scene as RoboticsSceneInterface,
      this,
    );
    //add LED's
    this.glowlightLeft = new LedRed(
      this.scene as RoboticsSceneInterface,
      this,
      LEDofSet,
    );

    this.glowlightRight = new LedRed(
      this.scene as RoboticsSceneInterface,
      this,
      {
        x: -LEDofSet.x,
        y: LEDofSet.y,
      },
    );

    //add IR sensors and the 2 blue LED's
    this.blueInfraredLedLeft = this.scene.matter.add.sprite(
      this.x,
      this.y,
      "blueled",
      undefined,
      { isSensor: true },
    );

    this.infraredSensorLeft = new InfraredSensor(
      scene,
      this,
      IRofSet,
      this.blueInfraredLedLeft,
      blueLEDofSet,
    );

    this.blueInfraredLedRight = this.scene.matter.add.sprite(
      this.x,
      this.y,
      "blueled",
      undefined,
      { isSensor: true },
    );

    this.infraredSensorRight = new InfraredSensor(
      scene,
      this,
      { x: -IRofSet.x, y: IRofSet.y },
      this.blueInfraredLedRight,
      { x: -blueLEDofSet.x, y: blueLEDofSet.y },
    );

    //touch sensors
    this.tsLeft = new TouchSensor(scene, this, { x: -6, y: -30 }, true);
    this.tsRight = new TouchSensor(scene, this, { x: 6, y: -30 }, false);
    this.rotationWithWheels(rotation);
  }

  /**
   * upadtes robot and all its components
   */
  update() {
    this.wheelLeft.update();
    this.wheelRight.update();
    this.infraredSensorLeft.update();
    this.infraredSensorRight.update();
    this.glowlightLeft.update();
    this.glowlightRight.update();
    this.tsLeft.update();
    this.tsRight.update();
  }

  /**
   * rotates robots and wheels
   *
   * use this to rote robot, else wheel constraints will bugg out
   *
   * @param rotation
   */
  rotationWithWheels(rotation: number) {
    this.rotation = rotation;

    const cosA = Math.cos(rotation);
    const sinA = Math.sin(rotation);

    // Original offsets relative to the car center
    const localXRight = this.width / 2 - (WheelXoffset - 6);
    const localYRight = WheelYoffset;

    const localXLeft = -this.width / 2 + (WheelXoffset - 6);
    const localYLeft = WheelYoffset;

    // Rotate the wheel positions
    const rotatedXRight = localXRight * cosA - localYRight * sinA;
    const rotatedYRight = localXRight * sinA + localYRight * cosA;

    const rotatedXLeft = localXLeft * cosA - localYLeft * sinA;
    const rotatedYLeft = localXLeft * sinA + localYLeft * cosA;

    // Update wheel positions
    this.wheelRight.setPosition(this.x + rotatedXRight, this.y + rotatedYRight);
    this.wheelRight.rotation = rotation;
    this.wheelLeft.setPosition(this.x + rotatedXLeft, this.y + rotatedYLeft);
    this.wheelLeft.rotation = rotation;
  }

  /**
   * translates output given by calliope minni 3 simulator to forces to apply to the wheels
   * @param state given by w() of mbrobot library
   */
  setMotor(state: any): void {
    {
      this.wheelLeft.setWheelocity(1 - 2 * state.dirL, state.powerL);
      this.wheelRight.setWheelocity(1 - 2 * state.dirR, state.powerR);
    }
  }

  /**
   * gets distance form ultrasonic sensor and
   * @returns adjusted distance returned by ultrasonic sensor
   */
  getDistance(): number {
    const res = this.ultrasonicSensor.getDistance();
    return res;
  }

  /**
   * set state of LED
   * @param led 0 for Left, 1 for Right
   * @param onoff 1 for on, o for off
   */
  setLed(led: number, onoff: number) {
    if (led == 0) {
      this.glowlightLeft.setLed(onoff);
    } else if (led == 1) {
      this.glowlightRight.setLed(onoff);
    }
  }
}
