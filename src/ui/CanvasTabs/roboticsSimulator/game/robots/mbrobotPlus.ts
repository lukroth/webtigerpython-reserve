import { Wheel } from "./Parts/Wheel";
import { RobotInterface } from "./RobotInterface";
import { UtrlasonicSensor } from "./Parts/Ultrasonic";
import { InfraredSensor } from "./Parts/InfraredSensor";
import { RoboticsSceneInterface } from "../scenes/RoboticsSceneInterface";
import { Led } from "./Parts/Led";
import { UnderGlowLED } from "./Parts/UnderGlowLED";

//offsets off different components
const LEDofSet = { x: -20, y: -48 };
const OutIRfOfSet = { x: -47, y: -1 };
const InIRfOfSet = { x: -8, y: -30 };
const MidIROfSet = { x: 0, y: -30 };
const WheelXoffset = 13;
const WheelYoffset = 27;
const UnderGlowOffsetfront = { x: -35, y: -23 };
const UnderGlowOffsetback = { x: -30, y: 27 };

/**
 * Maqueen Plus V2 robot
 * */
export class MbrobotPlus
  extends Phaser.Physics.Matter.Sprite
  implements RobotInterface
{
  wheelLeft: Wheel;
  wheelRight: Wheel;
  wheelLeftVelocity: Phaser.Types.Math.Vector2Like = { x: 0, y: 0 };
  wheelRightVelocity: Phaser.Types.Math.Vector2Like = { x: 0, y: 0 };
  ultrasonicSensor: UtrlasonicSensor;
  infraredSensorLeft: InfraredSensor;
  infraredSensorRight: InfraredSensor;
  infraredSensorLeft2: InfraredSensor;
  infraredSensorRight2: InfraredSensor;
  infraredSensorMidlle: InfraredSensor;
  glowlightLeft: Led;
  glowlightRight: Led;
  underGlowLED0: UnderGlowLED;
  underGlowLED1: UnderGlowLED;
  underGlowLED2: UnderGlowLED;
  underGlowLED3: UnderGlowLED;
  /**
   * creates Maqueen Plus V2 robot and all its components
   * @param scene to add the robot
   * @param x coordinate of scene
   * @param y coordinate of scene
   * @param rotation rotation of robot
   */
  constructor(scene: RoboticsSceneInterface, x = 0, y = 0, rotation: number) {
    /**
     * Body representatio of Maqueen lite as polygone as a string
     *
     * "15,15,...." = { x: 15, y: 15 },{...}, ...
     */

    const polydata =
      "15,15,27,0,73,0,100,35,100,55,88,55,88,103,12,103,12,55,0,55,0,35";
    var mbrobotPlusPhysicsConfig: Phaser.Types.Physics.Matter.MatterBodyConfig =
      {
        label: "mbrobotPlusPhysicsConfig",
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
      "mbrobotPlusBody",
      undefined,
      mbrobotPlusPhysicsConfig,
    );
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
    this.ultrasonicSensor = new UtrlasonicSensor(
      scene as RoboticsSceneInterface,
      this,
    );

    //add LED's
    this.glowlightLeft = new Led(
      this.scene as RoboticsSceneInterface,
      this,
      LEDofSet,
    );

    this.glowlightRight = new Led(this.scene as RoboticsSceneInterface, this, {
      x: -LEDofSet.x,
      y: LEDofSet.y,
    });

    //add IR sensors
    this.infraredSensorLeft = new InfraredSensor(
      scene,
      this,
      InIRfOfSet,
      undefined,
      undefined,
    );

    this.infraredSensorRight = new InfraredSensor(
      scene,
      this,
      { x: -InIRfOfSet.x, y: InIRfOfSet.y },
      undefined,
      undefined,
    );

    this.infraredSensorLeft2 = new InfraredSensor(
      scene,
      this,
      OutIRfOfSet,
      undefined,
      undefined,
    );

    this.infraredSensorRight2 = new InfraredSensor(
      scene,
      this,
      { x: -OutIRfOfSet.x, y: OutIRfOfSet.y },
      undefined,
      undefined,
    );

    this.infraredSensorMidlle = new InfraredSensor(
      scene,
      this,
      MidIROfSet,
      undefined,
      undefined,
    );
    this.underGlowLED1 = new UnderGlowLED(scene, this, UnderGlowOffsetback);
    this.underGlowLED2 = new UnderGlowLED(scene, this, {
      x: -UnderGlowOffsetback.x,
      y: UnderGlowOffsetback.y,
    });
    this.underGlowLED0 = new UnderGlowLED(scene, this, UnderGlowOffsetfront);
    this.underGlowLED3 = new UnderGlowLED(scene, this, {
      x: -UnderGlowOffsetfront.x,
      y: UnderGlowOffsetfront.y,
    });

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
    this.infraredSensorLeft2.update();
    this.infraredSensorRight2.update();
    this.infraredSensorMidlle.update();
    this.glowlightLeft.update();
    this.glowlightRight.update();
    this.underGlowLED0.update();
    this.underGlowLED1.update();
    this.underGlowLED2.update();
    this.underGlowLED3.update();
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
   * translates output given by micro:bit simulator to forces to apply to the wheels
   * @param state given by setMotor() of mbrobot library
   */
  setMotor(state: any): void {
    {
      this.wheelLeft.setWheelocity(1 - 2 * state.dirL, state.powerL);
      this.wheelRight.setWheelocity(1 - 2 * state.dirR, state.powerR);
    }
  }
  /**
   * gets distance form ultrasonic sensor and adjustes it
   * @returns adjusted distance returned by ultrasonic sensor
   */
  getDistance(): number {
    const res = this.ultrasonicSensor.getDistance() * 5;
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
