import { RoboticsSceneInterface } from "../../scenes/RoboticsSceneInterface";
import { RobotInterface } from "../RobotInterface";

/**
 * Ultrasonic senser realised with raycaster plugin
 */
export class UltrasonicSensor {
  /**
   * max length of a beam ray in px. large enough to always reach the
   * playground walls, so the beam cone stretches out as far as possible
   */
  private static readonly BEAM_RANGE = 3000;

  scene: RoboticsSceneInterface;
  robot: RobotInterface;
  raycaster: any;
  raycasterCone: any;

  /**
   * graphics object for the beam area visualization
   */
  beamGraphics!: Phaser.GameObjects.Graphics;
  vizRay: any;
  beamAreaColor: number | null = null;
  proximityCircleColor: number | null = null;
  meshTriangleColor: number | null = null;
  beamHalfAngle = Math.PI / 12;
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

    //visualization ray
    this.vizRay = this.raycaster
      .createRay({
        origin: { x: robot.x, y: robot.y },
      })
      .setRayRange(UltrasonicSensor.BEAM_RANGE)
      .setAngle(robot.rotation - Math.PI / 2);
    this.vizRay.enablePhysics("matter");

    this.beamGraphics = scene.add.graphics();
    this.beamGraphics.depth = 3;

    //ensures no old objects are present after realoading scene
    this.raycaster.removeMappedObjects(this.scene.allPhysicsObjectsBody);
  }
  setBeamAreaColor(color: number) {
    this.beamAreaColor = color;
  }
  setProximityCircleColor(color: number) {
    this.proximityCircleColor = color;
  }
  setMeshTriangleColor(color: number) {
    this.meshTriangleColor = color;
  }
  eraseBeamArea() {
    this.beamAreaColor = null;
    this.proximityCircleColor = null;
    this.meshTriangleColor = null;
    this.beamGraphics.clear();
  }
  drawBeamArea() {
    this.beamGraphics.clear();
    if (
      this.beamAreaColor === null &&
      this.proximityCircleColor === null &&
      this.meshTriangleColor === null
    ) {
      return;
    }
    this.raycaster.mapGameObjects(this.scene.allPhysicsObjectsBody);
    const ox = this.robot.x;
    const oy = this.robot.y;
    const range = UltrasonicSensor.BEAM_RANGE;
    const base = this.robot.rotation - Math.PI / 2;
    const half = this.beamHalfAngle;
    const N = 21;
    const pts: { x: number; y: number }[] = [];
    //nearest hit distance (Infinity = nothing in range); includes the
    //playground walls so getDistance toward a wall also shows the circle
    let minHitDist = Infinity;
    for (let i = 0; i < N; i++) {
      const a = base - half + (2 * half * i) / (N - 1);
      this.vizRay.setOrigin(ox, oy).setAngle(a);
      const hit = this.vizRay.cast();
      if (hit && typeof hit !== "boolean") {
        pts.push({ x: hit.x, y: hit.y });
        //proximity: distance to the nearest hit (obstacle or wall)
        const d = Math.hypot(hit.x - ox, hit.y - oy);
        if (d < minHitDist) minHitDist = d;
      } else {
        pts.push({ x: ox + Math.cos(a) * range, y: oy + Math.sin(a) * range });
      }
    }
    this.raycaster.removeMappedObjects(this.scene.allPhysicsObjectsBody);

    //mesh triangles
    if (this.meshTriangleColor !== null) {
      this.beamGraphics.fillStyle(this.meshTriangleColor, 0.3);
      for (let i = 0; i < pts.length - 1; i++) {
        this.beamGraphics.fillTriangle(
          ox,
          oy,
          pts[i].x,
          pts[i].y,
          pts[i + 1].x,
          pts[i + 1].y,
        );
      }
    }
    //beam area boundary
    if (this.beamAreaColor !== null) {
      this.beamGraphics.lineStyle(2, this.beamAreaColor, 1);
      this.beamGraphics.strokePoints([{ x: ox, y: oy }, ...pts], true);
    }
    //proximity / search circle
    if (this.proximityCircleColor !== null && minHitDist !== Infinity) {
      this.beamGraphics.lineStyle(2, this.proximityCircleColor, 1);
      this.beamGraphics.strokeCircle(ox, oy, minHitDist);
    }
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
