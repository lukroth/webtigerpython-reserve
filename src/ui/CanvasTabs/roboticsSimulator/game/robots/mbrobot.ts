import { RoboticsSceneInterface } from "../scenes/RoboticsSceneInterface";
import { SPEED_BOOST, differentialOmega, pxToEchoUs } from "../simulatorScale";
import { InfraredSensor } from "./Parts/InfraredSensor";
import { LedRed } from "./Parts/Led";
import { UltrasonicSensor } from "./Parts/Ultrasonic";
import { UnderGlowLED } from "./Parts/UnderGlowLED";
import { Wheel } from "./Parts/Wheel";
import { RobotInterface } from "./RobotInterface";

//offsets off different components
const LEDofSet = { x: -17, y: -34 };
const BlueLEDofSet = { x: -10, y: -33 };
const IRSofSet = { x: -6, y: -15 };
const WheelXoffset = 13;
const WheelYoffset = 17;
const UnderGlowOffsetfront = { x: -35, y: -23 };
const UnderGlowOffsetback = { x: -23, y: 17 };

/**
 * Maqueen Lite robot
 * */
export class Mbrobot
  extends Phaser.Physics.Matter.Sprite
  implements RobotInterface
{
  wheelLeft: Wheel;
  wheelRight: Wheel;
  /** Differential-drive rotation, re-imposed every step. */
  targetOmega = 0;
  wheelLeftVelocity: Phaser.Types.Math.Vector2Like = { x: 0, y: 0 };
  wheelRightVelocity: Phaser.Types.Math.Vector2Like = { x: 0, y: 0 };
  ultrasonicSensor: UltrasonicSensor;
  infraredSensorLeft: InfraredSensor;
  infraredSensorRight: InfraredSensor;
  glowlightLeft: LedRed;
  glowlightRight: LedRed;
  blueInfraredLedLeft: Phaser.Physics.Matter.Sprite;
  blueInfraredLedRight: Phaser.Physics.Matter.Sprite;
  underGlowLED0: UnderGlowLED;
  underGlowLED1: UnderGlowLED;
  underGlowLED2: UnderGlowLED;
  underGlowLED3: UnderGlowLED;

  /**
   * creates Maqueen Lite robot and all its components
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
    var mbrobotPhysicsConfig: Phaser.Types.Physics.Matter.MatterBodyConfig = {
      label: "mbrobotPhysicsConfig",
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
      "mbrobotBody",
      undefined,
      mbrobotPhysicsConfig,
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
      this.x + BlueLEDofSet.x,
      this.y + BlueLEDofSet.y,
      "blueled",
      undefined,
      { isSensor: true },
    );

    this.infraredSensorLeft = new InfraredSensor(
      scene,
      this,
      IRSofSet,
      this.blueInfraredLedLeft,
      BlueLEDofSet,
    );

    this.blueInfraredLedRight = this.scene.matter.add.sprite(
      this.x - BlueLEDofSet.x,
      this.y + BlueLEDofSet.y,
      "blueled",
      undefined,
      { isSensor: true },
    );

    this.infraredSensorRight = new InfraredSensor(
      scene,
      this,
      { x: -IRSofSet.x, y: IRSofSet.y },
      this.blueInfraredLedRight,
      { x: -BlueLEDofSet.x, y: BlueLEDofSet.y },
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
    // Nothing damps motion any more (see Wheel's frictionAir), so momentum the
    // body picked up through the wheel constraints would otherwise carry it on
    // drifting after the motors are told to stop. The wheels are already pinned
    // at zero by then; this pins the body to match.
    if (this.wheelLeft.wheelocity === 0 && this.wheelRight.wheelocity === 0) {
      this.setVelocity(0, 0);
    }
    this.setAngularVelocity(this.targetOmega);
    this.wheelLeft.update();
    this.wheelRight.update();
    this.infraredSensorLeft.update();
    this.infraredSensorRight.update();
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
  private pwmToSpeed(pwm: number): number {
    const curve = [
      [0, 0],
      [11, 1],
      [23, 30],
      [39, 50],
      [52, 64],
      [98, 80],
      [255, 100],
    ];
    if (pwm >= 255) {
      return 100;
    }
    let i = 1;
    while (curve[i][0] < pwm) {
      i++;
    }
    const [pwm0, speed0] = curve[i - 1];
    const [pwm1, speed1] = curve[i];
    return speed0 + ((pwm - pwm0) / (pwm1 - pwm0)) * (speed1 - speed0);
  }

  setMotor(state: any): void {
    const powerL = 2.55 * this.pwmToSpeed(Number(state.powerL)) * SPEED_BOOST;
    const powerR = 2.55 * this.pwmToSpeed(Number(state.powerR)) * SPEED_BOOST;
    this.wheelLeft.setWheelocity(1 - 2 * state.dirL, powerL);
    this.wheelRight.setWheelocity(1 - 2 * state.dirR, powerR);
    this.targetOmega = differentialOmega(
      this.wheelLeft.wheelocity,
      this.wheelRight.wheelocity,
      this.width - 2 * (WheelXoffset - 6),
    );
  }
  /**
   * gets distance form ultrasonic sensor
   * @returns adjusted distance returned by ultrasonic sensor
   */
  getDistance(): number {
    const res = pxToEchoUs(this.ultrasonicSensor.getDistance());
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

  setAllUnterGlowLED(r: number, g: number, b: number) {
    this.underGlowLED0.setRGB(r, g, b);
    this.underGlowLED1.setRGB(r, g, b);
    this.underGlowLED2.setRGB(r, g, b);
    this.underGlowLED3.setRGB(r, g, b);
  }
}
