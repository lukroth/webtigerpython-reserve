import { RoboticsSceneInterface } from "../../scenes/RoboticsSceneInterface";
import { RobotInterface } from "../RobotInterface";

/**
 * Ultrasonic senser realised with raycaster plugin
 */
export class UltrasonicSensor {
  scene: RoboticsSceneInterface;
  robot: RobotInterface;
  raycaster: any;
  raycasterCone: any;
  /**
   * Ultrasonic senser realised with raycaster plugin
   *
   * creates an ultrasoic sensor at the center of the robot
   *
   * sends out a cone of rays in PI / 6 range infront of the robot
   *
   * returns closest distance to object in allPhysicsObjectsBody of scene in the cone infront of robot, if getDistance() is called
   * @param scene in which the robot is
   * @param robot robot the sensor is attached to
   */
  constructor(scene: RoboticsSceneInterface, robot: RobotInterface) {
    this.scene = scene;
    this.robot = robot;
    this.raycaster = scene.raycasterPlugin.createRaycaster({
      //can be set to ture to see rays
      debug: false,
    });

    this.raycasterCone = this.raycaster
      .createRay({
        origin: {
          x: robot.x,
          y: robot.y,
        },
        autoSlice: false,
      })
      .setCone(Math.PI / 6)
      .setAngle(robot.rotation - Math.PI / 2);

    this.raycasterCone.enablePhysics("matter");
    //ensures no old objects are present after realoading scene
    this.raycaster.removeMappedObjects(this.scene.allPhysicsObjectsBody);
  }

  /**
   * sends out a cone of rays in PI / 6 range infront of the robot
   *
   * @returns closest distance to object in allPhysicsObjectsBody of scene in the cone infront of robot
   */
  getDistance(angle = 0): number {
    angle += this.robot.rotation;
    this.raycaster.mapGameObjects(this.scene.allPhysicsObjectsBody);
    this.raycasterCone
      .setOrigin(this.robot.x, this.robot.y)
      .setAngle(angle - Math.PI / 2);
    const intersections = this.raycasterCone.castCone();
    this.raycaster.removeMappedObjects(this.scene.allPhysicsObjectsBody);
    var min = Number.MAX_SAFE_INTEGER;
    for (let i = 0; i < intersections.length; i++) {
      const distance = Math.sqrt(
        (intersections[i].x - this.raycasterCone.origin.x) ** 2 +
          (intersections[i].y - this.raycasterCone.origin.y) ** 2,
      );
      if (distance < min) {
        min = distance;
      }
    }
    return min;
  }
}
