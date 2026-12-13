import {clawScale} from '../content/machines/bridge-box.js';

// Shared by the simulation (worker or page) and the drawing side, without loading the physics.
export const STEP = 1/120;
export const ATTACH_Y = .185*clawScale;

// Snapshot layout, in floats. The header carries the trolley and the claw's four bodies,
// each as the pose before and after the latest step, so the drawing side can blend them.
// Then each prize: pose before, pose after, active, awake and delivery (0 none, 2 falling, 1 received).
export const RIG_AT = 10, BODY_SIZE = 14, PRIZES_AT = RIG_AT+4*BODY_SIZE, PRIZE_SIZE = 17;
