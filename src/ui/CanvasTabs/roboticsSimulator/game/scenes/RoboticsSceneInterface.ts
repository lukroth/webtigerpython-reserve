import { RobotInterface } from "../robots/RobotInterface";
import PhaserRaycaster from "phaser-raycaster";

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
}
