import { RoboticsSceneInterface } from "../scenes/RoboticsSceneInterface";
import { MbrobotPlusV2, robotOffsets } from "./mbrobotPlusV2";
import { LedRGB } from "./Parts/Led";

let mbrobotPlusOffsets = {
  //offsets of different components
  LEDofSet: { x: -35, y: -22.7 },
  OutIRfOfSet: { x: -47, y: -1 },
  InIRfOfSet: { x: -8, y: -30 },
  MidIROfSet: { x: 0, y: -30 },
  WheelXoffset: 13,
  WheelYoffset: 27,
  UnderGlowOffsetfront: { x: -35, y: -23 },
  UnderGlowOffsetback: { x: -30, y: 27 },
};

/**
 * Maqueen Plus robot
 * */
export class MbrobotPlus extends MbrobotPlusV2 {
  declare glowlightLeft: LedRGB;
  declare glowlightRight: LedRGB;

  protected override linearizePower(power: number): number {
    return 2.55 * power;
  }
  /**
   * creates Maqueen Plus robot and all its components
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
    robotOffsets: robotOffsets = mbrobotPlusOffsets,
  ) {
    super(scene, x, y, rotation, "mbrobotPlusBody", robotOffsets);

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

  override setLed(led: number, onoff: number) {
    if (led == 0) {
      this.glowlightLeft.setLed(onoff);
    } else if (led == 1) {
      this.glowlightRight.setLed(onoff);
    }
  }
}
