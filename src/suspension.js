import {Vector3, MathUtils} from 'three';

export function createSuspension() {
  const offset = new Vector3();
  const speed = new Vector3();
  const previousTravel = new Vector3();
  const travel = new Vector3();
  const acceleration = new Vector3();
  return {
    offset,
    reset() {
      offset.set(0,0,0);
      speed.set(0,0,0);
      previousTravel.set(0,0,0);
    },
    step(position, previousPosition, cableLength, dt) {
      travel.copy(position).sub(previousPosition).setY(0).divideScalar(dt);
      acceleration.copy(travel).sub(previousTravel).divideScalar(dt).clampLength(0,32);
      previousTravel.copy(travel);
      const stiffness = 9.81 / Math.max(.42,cableLength);
      speed.addScaledVector(offset,-stiffness*dt).addScaledVector(acceleration,-.92*dt);
      speed.multiplyScalar(Math.exp(-2.25*dt));
      offset.addScaledVector(speed,dt).clampLength(0,MathUtils.clamp(cableLength*.38,.16,.36));
    }
  };
}
