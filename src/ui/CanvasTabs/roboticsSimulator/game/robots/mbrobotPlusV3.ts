import { RoboticsSceneInterface } from "../scenes/RoboticsSceneInterface";
import { MbrobotPlus, robotOffsets } from "./mbrobotPlus";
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

export class MbrobotPlusV3 extends MbrobotPlus {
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

  override setMotor(state: any): void {
    const speedBoost = 2.35;
    this.wheelLeft.setWheelocity(1 - 2 * state.dirL, state.powerL * speedBoost);
    this.wheelRight.setWheelocity(
      1 - 2 * state.dirR,
      state.powerR * speedBoost,
    );
  }

  override setLed(led: number, onoff: number) {
    if (led == 0) {
      this.glowlightLeft.setLed(onoff);
    } else if (led == 1) {
      this.glowlightRight.setLed(onoff);
    }
  }
}
