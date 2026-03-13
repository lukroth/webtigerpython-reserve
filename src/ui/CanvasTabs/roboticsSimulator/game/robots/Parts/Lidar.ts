import { RoboticsSceneInterface } from "../../scenes/RoboticsSceneInterface";
import { RobotInterface } from "../RobotInterface";
import { UltrasonicSensor } from "./Ultrasonic";

export class Lidar extends UltrasonicSensor {
  mode = 8;
  constructor(scene: RoboticsSceneInterface, robot: RobotInterface) {
    super(scene, robot);
    this.raycasterCone.setCone(0);
  }

  setMode(mode: number) {
    this.mode = mode;
  }

  getLidarDistance(args = null): any {
    if (!args) {
      let retArray = [...Array(this.mode)].map((e) => Array(this.mode));
      for (let i = 0; i < this.mode; i++) {
        for (let j = 0; j < this.mode; j++) {
          let xyAngle = -Math.PI / 6 + (j * Math.PI) / 3 / (this.mode - 1);
          let xzAngle = Math.PI / 6 - (i * Math.PI) / 3 / (this.mode - 1);
          let dirDist = this.getDistance(xyAngle);
          let actualDist = dirDist / Math.cos(xzAngle);
          if (xzAngle < 0) {
            let distToGround = 148 / Math.tan(-xzAngle);
            actualDist = Math.min(distToGround, actualDist);
          }
          retArray[i][j] = Math.round(actualDist);
        }
      }
      return retArray;
    }
  }
}
