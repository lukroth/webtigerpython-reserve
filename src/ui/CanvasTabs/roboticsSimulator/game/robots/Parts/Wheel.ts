import { RobotInterface } from "../RobotInterface";
/**
 *  wheels for robots with animtion if moving
 *  sprite is flipped if right wheel as it is the case for the Maqueen robots
 */
export class Wheel extends Phaser.Physics.Matter.Sprite {
  wheelocity: number = 0;
  robot: RobotInterface;
  isLeft: boolean;
  curDir: number;
  /**
   *
   * wheels for robots with animtion if moving
   *
   * sprite is flipped if right wheel as it is the case for the Maqueen robots
   *
   * use setWheelocity(dir: number, power: number) to apply force,
   * once set the force is reaplied every update cicle in realtion to the angle
   *
   * wheels need to be attache with constraints in the robot class
   *
   * @param scene scene of robot
   * @param xoffset inital offset of wheel to robot
   * @param yoffset inital offset of wheel to robot
   * @param robot the wheel belongs to
   * @param isLeft flips texture and animation if false
   */
  constructor(
    scene: Phaser.Scene,
    xoffset: number,
    yoffset: number,
    robot: RobotInterface,
    isLeft: boolean,
  ) {
    // frictionAir must stay 0. Matter multiplies velocity by (1 - frictionAir)
    // before adding it to position, so any value here silently scales the
    // robot's real speed down - 0.6 made it travel at 40% of the commanded
    // velocity, which put every calibration constant out by 2.5x. The wheels
    // are re-driven every frame from setWheelocity(), so they need no damping
    // of their own.
    var wheelFrictionConfig: Phaser.Types.Physics.Matter.MatterBodyConfig = {
      label: "wheelPhysics",
      friction: 0,
      frictionAir: 0,
      frictionStatic: 0,
      mass: 0,
    };

    super(
      scene.matter.world,
      robot.x + xoffset,
      robot.y + yoffset,
      isLeft ? "wheel0" : "wheelflipped0",
      undefined,
      wheelFrictionConfig,
    );
    this.curDir = 0;
    this.robot = robot;
    this.isLeft = isLeft;
    this.depth = 9;
    scene.add.existing(this);
  }

  /**
   * updates the force of the wheel with the current angle of robot
   */
  update() {
    this.updateVelocityWithAngle();
    this.rotation = this.robot.rotation;
  }
  /**
   * updates the force of the wheel with the current angle of robot
   */
  updateVelocityWithAngle() {
    const angle = this.rotation - Math.PI / 2;
    this.setVelocity(
      this.wheelocity * Math.cos(angle),
      this.wheelocity * Math.sin(angle),
    );
  }
  /**
   * set poweer and direction of wheel motor
   *
   * also plays animation based on direction
   *
   * once set the force is reaplied every update cicle in realtion to the angle until a new force is set.
   *
   * @param dir 1 forward, 0 backwards
   * @param power power in the applied in the direction
   */
  setWheelocity(dir: number, power: number) {
    this.wheelocity = (dir * power) / 80;
    if (power == 0) {
      this.stop();
      this.curDir = 0;
    } else if (dir > 0 && this.curDir != 1) {
      this.curDir = 1;
      if (this.isLeft) this.play("driveforwards");
      else this.play("driveforwardsflipped");
    } else if (dir < 0 && this.curDir != -1) {
      this.curDir = -1;
      if (this.isLeft) this.play("drivebackwards");
      else this.play("drivebackwardsflipped");
    }
  }
}
