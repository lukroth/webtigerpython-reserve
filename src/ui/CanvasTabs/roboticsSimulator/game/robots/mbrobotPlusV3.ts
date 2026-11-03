import { RoboticsSceneInterface } from "../scenes/RoboticsSceneInterface";
import { MbrobotPlusV2, robotOffsets } from "./mbrobotPlusV2";
import { LedRGB } from "./Parts/Led";
import { Lidar } from "./Parts/Lidar";

let mbrobotPlusV3Offsets = {
  LEDofSet: { x: -35, y: -22.7 },
  OutIRfOfSet: { x: -48.31, y: -1.02 },
  InIRfOfSet: { x: -8.22, y: -30.67 },
  MidIROfSet: { x: 0.0, y: -30.67 },
  WheelXoffset: 13.36,
  WheelYoffset: 27.6,
  UnderGlowOffsetfront: { x: -35.97, y: -23.51 },
  UnderGlowOffsetback: { x: -30.83, y: 27.6 },
};

export class MbrobotPlusV3 extends MbrobotPlusV2 {
  /**
   * Measured against the Lite on the same floor: setSpeed(50) covers about
   * 18.5 cm in the first second where the Lite covers 20, so V3 runs at 0.925
   * of it. Taken as a ratio because both runs started from rest, which makes
   * the acceleration ramp cancel.
   */
  protected override speedBoost = 2.15;
  declare offsets: robotOffsets;
  declare glowlightRight: LedRGB;
  declare glowlightLeft: LedRGB;
  lidarSensor: Lidar;
  constructor(
    scene: RoboticsSceneInterface,
    x = 0,
    y = 0,
    rotation: number,
    robotOffsets: robotOffsets = mbrobotPlusV3Offsets,
  ) {
    super(scene, x, y, rotation, "mbrobotPlusV3Body");
    this.offsets = robotOffsets;
    this.lidarSensor = new Lidar(scene, this);
    this.ultrasonicSensor.beamHalfAngle = Math.PI / 6;
    this.rotationWithWheels(rotation);

    this.glowlightLeft = new LedRGB(
      this.scene as RoboticsSceneInterface,
      this,
      {
        x: this.offsets.LEDofSet.x + 36,
        y: this.offsets.LEDofSet.y,
      },
    );

    this.glowlightRight = new LedRGB(
      this.scene as RoboticsSceneInterface,
      this,
      {
        x: -this.offsets.LEDofSet.x,
        y: this.offsets.LEDofSet.y,
      },
    );
  }

  override getDistance(): number {
    throw new Error();
  }

  setLidarMode(mode: number) {
    this.lidarSensor.setMode(mode);
  }

  getLidarData() {
    let data = this.lidarSensor.getLidarDistance();
    return data;
  }

  protected override linearizePower(power: number): number {
    return 2.55 * Math.max((power - 14) / 2.4, 0);
  }

  override setLed(led: number, onoff: number) {
    if (led == 0) {
      this.glowlightLeft.setLed(onoff);
    } else if (led == 1) {
      this.glowlightRight.setLed(onoff);
    }
  }
}
