import { RoboticsSceneInterface } from "./RoboticsSceneInterface";
/**
 * clears all objects from scene
 * @param scene to clear all objcets
 */
export function clearScene(scene: RoboticsSceneInterface) {
  scene.allDrawnObjectsBody = new Array<MatterJS.BodyType>();
  scene.allPhysicsObjectsBody = new Array<MatterJS.BodyType>();
  scene.levelStore.clearAll();
  scene.reload();
}
/**
 * changes toolState in scene
 * @param scene to cahnge state
 * @param state can be hand/move/rotate/pen/eraser/addBlock/addStaticBlock/wall
 */
export function changeToolStateInScene(
  scene: RoboticsSceneInterface,
  state: string,
) {
  if (state === "move" || state === "rotate") {
    scene.startBox.setVisible(true);
  } else {
    scene.startBox.setVisible(false);
  }
  scene.toolState = state;
}

/**
 * used to change size and type of robot
 * @param scene of the robot
 * @param robot can be mb/mbplus/calli
 */
export function changeRobot(scene: RoboticsSceneInterface, robot: string) {
  if (scene.RobotType != robot) {
    scene.RobotType = robot;
    scene.reload();
  }
}

export function zoom(scene: RoboticsSceneInterface, zoomIn: boolean) {
  if (scene.handleZoom) {
    scene.handleZoom(zoomIn, 10);
  }
}

export function resetZoom(scene: RoboticsSceneInterface) {
  if (scene.resetZoom) {
    scene.resetZoom();
  }
}

/**
 * returns angle of int whrer angle = (angleAsInt%8)*PI/4
 * @param angleAsInt musst be an int
 * @returns (angleAsInt%8)*PI/4
 */
export function getAngleOfNumber(angleAsInt: number): number {
  return possibleAngles[angleAsInt % 8];
}

/**
 * runds angle to nearest mutliple of PI/4 and returns it as a number n between 0 to 7
 * where n = n*PI/4
 * @param angle in radian
 * @returns n where n represents n*PI/4 closest to angle provided
 */
export function roundToClosedAngle(angle: number): number {
  let minDiff = Infinity;
  let closestIndex = 0;

  for (let i = 0; i < 8; i++) {
    const diff = Math.abs(Phaser.Math.Angle.Wrap(angle - possibleAngles[i]));
    if (diff < minDiff) {
      minDiff = diff;
      closestIndex = i;
    }
  }

  return closestIndex;
}
/**
 * calculates cordinates of object in relation to rotation
 * @param cord coordination offset of center with no rotation (0)
 * @param rotation current rotation
 * @returns coordination offset to center in relation to rotation
 */
export function rotateXYOffsetToCenter(
  cord: { x: number; y: number },
  rotation: number,
) {
  const cosA = Math.cos(rotation);
  const sinA = Math.sin(rotation);
  return { x: cord.x * cosA - cord.y * sinA, y: cord.x * sinA + cord.y * cosA };
}

/**
 * array with 8 angles where value at index i = i*PI/4
 */
const possibleAngles = [
  0, // 0: Right
  Math.PI / 4, // 1: Bottom-Right
  Math.PI / 2, // 2: Down
  (3 * Math.PI) / 4, // 3: Bottom-Left
  Math.PI, // 4: Left
  -(3 * Math.PI) / 4, // 5: Top-Left
  -Math.PI / 2, // 6: Up
  -Math.PI / 4, // 7: Top-Right
];
