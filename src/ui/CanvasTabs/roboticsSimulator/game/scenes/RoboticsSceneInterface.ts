import PhaserRaycaster from "phaser-raycaster";
import { RobotInterface } from "../robots/RobotInterface";

/**
 * Interface for scenens for robotic simulator
 *
 * Contains all needed fileds and functions to create a functunal simulator scene
 *
 * Currentl only implement by Editor Scene, but could be used to add more scene
 * maybe with some prebuild challenges
 */
export interface RoboticsSceneInterface extends Phaser.Scene {
  /**
   * robot of the scene
   */
  robot: RobotInterface;
  /**
   * contains all hitboxes of physical opjects in scene for the ultrasonic sensor
   */
  allPhysicsObjectsBody: Array<MatterJS.BodyType>;
  /**
   * contains all hitboxes of packground objects in scene for the IR sensors
   */
  allDrawnObjectsBody: Array<MatterJS.BodyType>;

  /**
   * plugin needed for IR sensor
   */
  raycasterPlugin: PhaserRaycaster;
  /**
   * state used to know which tool is selcted
   *
   * can be mb/mbplus/calli
   */
  toolState: string;

  /**
   * state used to know which robot type is in the scene
   *
   * can be hand/move/rotate/pen/eraser/addBlock/addStaticBlock/wall
   */
  RobotType: string;
  /**
   * store where environement is stored
   */
  levelStore: any;
  /**
   * box representing start position of robot
   */
  startBox: Phaser.Physics.Matter.Sprite;
  /**
   * size of pen
   */
  penSize: number;
  /**
   * reloads scene
   */
  reload(): void;
  /**
   * clear all objects from scene
   */
  clear(): void;
  /**
   * change toolState
   *
   * @param state to change to can be hand/move/rotate/pen/eraser/addBlock/addStaticBlock/wall
   */
  changeToolState(state: string): void;

  /**
   * saves environement to file
   * @param filename name of file
   */
  saveLevel(filename: string): void;
  /**
   * loads environement from file
   */
  loadLevel(): void;

  handleZoom?(zoomIn: boolean, multiply: number): void;

  resetZoom?(): void;

  /**
   * enables/disables the trace drawn behind the robot as it moves
   */
  enableTrace?(value: boolean): void;

  /**
   * enables/disables the marker
   */
  enableRotCenter?(value: boolean): void;

  /**
   * sets a background image for the playground
   * @param sprite sprite name/path from the pygame_assets/sprites folder
   */
  useBackground?(sprite: string): void;

  /**
   * returns true if the background image is dark at the given world position
   * (used by the IR sensors for line following on a background image)
   */
  isBackgroundDark?(x: number, y: number): boolean;

  getBackgroundBrightness?(x: number, y: number): number;

  /**
   * places a sprite from the pygame_assets/sprites folder as a solid obstacle
   * @param sprite sprite name/path
   * @param x x coordinate in the 501x501 grid
   * @param y y coordinate in the 501x501 grid
   */
  useObstacle?(sprite: string, x: number, y: number): void;

  /**
   * shows a sprite stretched over the whole playground and turns its dark areas
   * into solid obstacles
   * @param sprite sprite name/path
   */
  useObstacleField?(sprite: string): void;

  /**
   * places a target sprite whose shape is the given mesh polygon
   * the robot drives over it
   * @param sprite sprite name/path
   * @param mesh polygon corner points [[x,y],...] relative to center
   * @param x x coordinate in the 501x501 grid
   * @param y y coordinate in the 501x501 grid
   */
  useTarget?(sprite: string, mesh: number[][], x: number, y: number): void;

  lastTracePos?: { x: number; y: number } | null;
}
