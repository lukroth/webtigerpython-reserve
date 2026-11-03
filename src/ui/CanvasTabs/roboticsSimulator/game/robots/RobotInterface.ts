import { InfraredSensor } from "./Parts/InfraredSensor";
import { UltrasonicSensor } from "./Parts/Ultrasonic";

/**
 * interface implemented by all robots with all common requiered functions and fields
 */
export interface RobotInterface extends Phaser.Physics.Matter.Sprite {
  //wheels
  wheelLeft: Phaser.Physics.Matter.Sprite;
  wheelRight: Phaser.Physics.Matter.Sprite;
  //IR sensors
  infraredSensorLeft: InfraredSensor;
  infraredSensorRight: InfraredSensor;
  //ultrasonic sensor
  ultrasonicSensor: UltrasonicSensor;

  /**
   * to set state of motor to apply forces to wheels
   * @param motorState state of motor
   */
  setMotor(motorState: any): void;

  /**
   * returns distance calculated by ultrasonic sensor
   */
  getDistance(): integer;

  /**
   * control the front lED
   * @param led number of LED
   * @param onoff 1 to turn on 0 to turn off
   */
  setLed(led: number, onoff: number): void;
  /**
   * rotates robots and wheels
   *
   * use this to rote robot, else wheel constraints will bugg out
   *
   * @param rotation
   */
  rotationWithWheels(rotation: number): void;
}
