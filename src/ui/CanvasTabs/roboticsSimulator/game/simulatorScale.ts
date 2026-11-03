/**
 * World scale. Fixed by the sprites, which are drawn to true size: 79x80 px for
 * an 81x85 mm micro:Maqueen. Makes 1 px = 1 mm and the playground 1 m.
 */
export const PIXELS_PER_METER = 1000;

/**
 * Raycast hit distance -> ultrasonic echo pulse in microseconds.
 *
 * simulatorParser.ts substitutes getDistance() in for machine.time_pulse_us(),
 * so the libraries expect a pulse and convert it themselves (about p/57.7).
 * Returning cm makes every reading ~58x too small.
 */
const US_PER_MM = 5.83; // 2 mm of travel / 0.3432 mm per us

export function pxToEchoUs(px: number): number {
  return (px * 1000 * US_PER_MM) / PIXELS_PER_METER;
}

/**
 * Maqueen Lite: linearised motor power (2.55 x speed-%) -> wheel velocity.
 * Measured: setSpeed(50) covers ~20 cm in the first second, which assuming a
 * 0.2 s ramp is 0.22 m/s. The Plus models carry their own value.
 */
export const SPEED_BOOST = 2.32;

/**
 * Fraction of the ideal rotation the wheels deliver. Turning on the spot drags
 * them sideways, and that scrub loads the motors.
 *
 * Measured at setSpeed(50): Lite 0.665, Plus V2 0.677, Plus V3 0.724. Three
 * chassis within 9% is why this is shared rather than per-robot.
 */
const TURN_TRACTION = 0.68;

/**
 * Differential-drive rotation, in radians per physics step.
 *
 * Both speed and turn rate follow from the two wheel velocities, so there is
 * nothing to tune: in-place turns, arcs and straight lines share one model.
 * Negative because Phaser measures clockwise - a faster right wheel swings the
 * nose left.
 *
 * @param vLeft  left wheel velocity in px/step, signed
 * @param vRight right wheel velocity in px/step, signed
 * @param wheelbase distance between the wheels in px
 */
export function differentialOmega(
  vLeft: number,
  vRight: number,
  wheelbase: number,
): number {
  return (TURN_TRACTION * (vLeft - vRight)) / wheelbase;
}
