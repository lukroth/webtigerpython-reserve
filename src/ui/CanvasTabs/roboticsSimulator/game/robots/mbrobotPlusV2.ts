import { RoboticsSceneInterface } from "../scenes/RoboticsSceneInterface";
import { InfraredSensor } from "./Parts/InfraredSensor";
import { LedRed } from "./Parts/Led";
import { UltrasonicSensor } from "./Parts/Ultrasonic";
import { UnderGlowLED } from "./Parts/UnderGlowLED";
import { Wheel } from "./Parts/Wheel";
import { RobotInterface } from "./RobotInterface";
import { differentialOmega, pxToEchoUs } from "../simulatorScale";

export type robotOffsets = {
  LEDofSet: Phaser.Types.Math.Vector2Like;
  OutIRfOfSet: Phaser.Types.Math.Vector2Like;
  InIRfOfSet: Phaser.Types.Math.Vector2Like;
  MidIROfSet: Phaser.Types.Math.Vector2Like;
  WheelXoffset: number;
  WheelYoffset: number;
  UnderGlowOffsetfront: Phaser.Types.Math.Vector2Like;
  UnderGlowOffsetback: Phaser.Types.Math.Vector2Like;
};

let mbrobotPlusV2Offsets = {
  //offsets of different components
  LEDofSet: { x: -20, y: -48 },
  OutIRfOfSet: { x: -47, y: -1 },
  InIRfOfSet: { x: -8, y: -30 },
  MidIROfSet: { x: 0, y: -30 },
  WheelXoffset: 13,
  WheelYoffset: 27,
  UnderGlowOffsetfront: { x: -35, y: -23 },
  UnderGlowOffsetback: { x: -30, y: 27 },
};

/**
 * Maqueen Plus V2 robot
 * */
export class MbrobotPlusV2
  extends Phaser.Physics.Matter.Sprite
  implements RobotInterface
{
  offsets: robotOffsets;
  /** Differential-drive rotation, re-imposed every step. */
  targetOmega = 0;

  wheelLeft: Wheel;
  wheelRight: Wheel;
  wheelLeftVelocity: Phaser.Types.Math.Vector2Like = { x: 0, y: 0 };
  wheelRightVelocity: Phaser.Types.Math.Vector2Like = { x: 0, y: 0 };
  ultrasonicSensor: UltrasonicSensor;
  infraredSensorLeft: InfraredSensor;
  infraredSensorRight: InfraredSensor;
  infraredSensorLeft2: InfraredSensor;
  infraredSensorRight2: InfraredSensor;
  infraredSensorMidlle: InfraredSensor;
  glowlightLeft: LedRed;
  glowlightRight: LedRed;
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
  constructor(
    scene: RoboticsSceneInterface,
    x = 0,
    y = 0,
    rotation: number,
    sprite = "mbrobotPlusV2Body",
    robotOffsets: robotOffsets = mbrobotPlusV2Offsets,
  ) {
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
      sprite,
      undefined,
      mbrobotPlusPhysicsConfig,
    );
    this.offsets = robotOffsets;

    scene.add.existing(this);

    //add wheels
    this.wheelLeft = new Wheel(
      scene,
      -this.width / 2 + (this.offsets.WheelXoffset - 6),
      this.offsets.WheelYoffset,
      this,
      true,
    );
    this.wheelRight = new Wheel(
      scene,
      this.width / 2 - (this.offsets.WheelXoffset - 6),
      this.offsets.WheelYoffset,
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
          x: -this.width / 2 + this.offsets.WheelXoffset,
          y: this.offsets.WheelYoffset,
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
          x: this.width / 2 - this.offsets.WheelXoffset,
          y: this.offsets.WheelYoffset,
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
      this.offsets.LEDofSet,
    );

    this.glowlightRight = new LedRed(
      this.scene as RoboticsSceneInterface,
      this,
      {
        x: -this.offsets.LEDofSet.x,
        y: this.offsets.LEDofSet.y,
      },
    );

    //add IR sensors
    this.infraredSensorLeft = new InfraredSensor(
      scene,
      this,
      this.offsets.InIRfOfSet,
      undefined,
      undefined,
    );

    this.infraredSensorRight = new InfraredSensor(
      scene,
      this,
      { x: -this.offsets.InIRfOfSet.x, y: this.offsets.InIRfOfSet.y },
      undefined,
      undefined,
    );

    this.infraredSensorLeft2 = new InfraredSensor(
      scene,
      this,
      this.offsets.OutIRfOfSet,
      undefined,
      undefined,
    );

    this.infraredSensorRight2 = new InfraredSensor(
      scene,
      this,
      { x: -this.offsets.OutIRfOfSet.x, y: this.offsets.OutIRfOfSet.y },
      undefined,
      undefined,
    );

    this.infraredSensorMidlle = new InfraredSensor(
      scene,
      this,
      this.offsets.MidIROfSet,
      undefined,
      undefined,
    );
    this.underGlowLED1 = new UnderGlowLED(
      scene,
      this,
      this.offsets.UnderGlowOffsetback,
    );
    this.underGlowLED2 = new UnderGlowLED(scene, this, {
      x: -this.offsets.UnderGlowOffsetback.x,
      y: this.offsets.UnderGlowOffsetback.y,
    });
    this.underGlowLED0 = new UnderGlowLED(
      scene,
      this,
      this.offsets.UnderGlowOffsetfront,
    );
    this.underGlowLED3 = new UnderGlowLED(scene, this, {
      x: -this.offsets.UnderGlowOffsetfront.x,
      y: this.offsets.UnderGlowOffsetfront.y,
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
    const localXRight = this.width / 2 - (this.offsets.WheelXoffset - 6);
    const localYRight = this.offsets.WheelYoffset;

    const localXLeft = -this.width / 2 + (this.offsets.WheelXoffset - 6);
    const localYLeft = this.offsets.WheelYoffset;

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
   * Measured against the Lite on the same floor: setSpeed(50) covers about
   * 27 cm in the first second where the Lite covers 20, so V2 runs at 1.35 of
   * it. Taken as a ratio because both runs started from rest, which makes the
   * acceleration ramp cancel. Inherited by mbrobotPlus, which is untested.
   */
  protected speedBoost = 3.13;

  protected linearizePower(power: number): number {
    const curve = [
      [0, 0],
      [15, 1],
      [33, 30],
      [50, 50],
      [77, 70],
      [109, 80],
      [255, 100],
    ];
    if (power >= 255) {
      return 255;
    }
    let i = 1;
    while (curve[i][0] < power) {
      i++;
    }
    const [pwm0, speed0] = curve[i - 1];
    const [pwm1, speed1] = curve[i];
    return (
      2.55 * (speed0 + ((power - pwm0) / (pwm1 - pwm0)) * (speed1 - speed0))
    );
  }
  /**
   * translates output given by micro:bit simulator to forces to apply to the wheels
   * @param state given by setMotor() of mbrobot library
   */
  setMotor(state: any): void {
    this.wheelLeft.setWheelocity(
      1 - 2 * state.dirL,
      this.linearizePower(Number(state.powerL)) * this.speedBoost,
    );
    this.wheelRight.setWheelocity(
      1 - 2 * state.dirR,
      this.linearizePower(Number(state.powerR)) * this.speedBoost,
    );
    this.targetOmega = differentialOmega(
      this.wheelLeft.wheelocity,
      this.wheelRight.wheelocity,
      this.width - 2 * (this.offsets.WheelXoffset - 6),
    );
  }
  /**
   * gets distance form ultrasonic sensor and adjustes it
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
