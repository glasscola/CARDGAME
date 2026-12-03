import {Quaternion, Vector3} from 'three';

const zAxis = new Vector3(0,0,1);
const worldGravity = new Vector3(0,-1,0);

export function makeFlexiblePart(index,kind,piece,size,collider,radius) {
  if (index===1) return null;
  const ear = index===4 || index===7;
  const limb = index>=2;
  const softness = kind==='teddy' ? 1 : kind==='bunny' ? .83 : .70;
  const center = new Vector3(...piece.at).multiplyScalar(size);
  const half = new Vector3(...piece.size).multiplyScalar(size);
  const rest = new Quaternion().setFromAxisAngle(zAxis,piece.roll ?? 0);
  const arm = new Vector3(0,half.y*(ear ? .66 : -.56),0);
  const root = center.clone().sub(arm.clone().applyQuaternion(rest));
  const offset = new Vector3(), extents = new Vector3(), bend = new Quaternion(), axis = new Vector3(), gravity = new Vector3();
  const inverse = new Quaternion();
  const part = {
    index,collider,center:center.clone(),rotation:rest.clone(),scale:new Vector3(1,1,1),
    previousCenter:center.clone(),previousRotation:rest.clone(),previousScale:new Vector3(1,1,1),
    force:0, target:new Vector3(), value:new Vector3(),
    sample(impulse,point,normal,dt) {
      if (!point) return;
      const force = Math.max(0,impulse)/dt;
      if (force<=part.force) return;
      part.force = force;
      if (limb) {
        const reach = Math.max(.12,Math.min(1,(point.y*Math.sign(arm.y)+Math.abs(arm.y))/(half.y+Math.abs(arm.y))));
        axis.copy(arm).normalize().cross(normal).negate();
        part.target.copy(axis).multiplyScalar(Math.min(ear && kind==='bunny' ? 1.16 : .49,force*(ear ? .48 : .23))*reach);
      } else {
        part.target.copy(normal).multiplyScalar(Math.min(.24,force*.07)*softness);
      }
    },
    advance(dt,bodyRotation,airborne=false) {
      part.previousCenter.copy(part.center);
      part.previousRotation.copy(part.rotation);
      part.previousScale.copy(part.scale);
      if (limb && airborne && bodyRotation) {
        inverse.copy(bodyRotation).multiply(rest).invert();
        gravity.copy(worldGravity).applyQuaternion(inverse);
        axis.copy(arm).normalize().cross(gravity);
        part.target.addScaledVector(axis,ear ? .13 : .24);
      }
      const wasDeformed = part.value.lengthSq()>=1e-8;
      const blend = 1-Math.exp(-(limb ? (part.force ? 17 : 6) : (part.force ? 23 : 10))*dt);
      part.value.lerp(part.target,blend);
      part.force = 0;
      part.target.set(0,0,0);
      if (part.value.lengthSq()<1e-8) {
        part.value.set(0,0,0);
        if (!wasDeformed) return;
      }
      if (limb) {
        const angle = part.value.length();
        offset.copy(part.value).normalize();
        bend.identity();
        if (angle>0) bend.setFromAxisAngle(offset,angle);
        part.rotation.copy(rest).multiply(bend);
        part.center.copy(arm).applyQuaternion(part.rotation).add(root);
        collider.setRotationWrtParent(part.rotation);
      } else {
        const {x,y,z} = part.value;
        part.scale.set(1-Math.abs(x),1-Math.abs(y),1-Math.abs(z));
        offset.set(-x*half.x,-y*half.y,-z*half.z).multiplyScalar(.78);
        part.center.copy(center).add(offset);
        extents.copy(half).multiply(part.scale).multiplyScalar(.96).addScalar(-radius);
        extents.max({x:.008,y:.008,z:.008});
        collider.setHalfExtents(extents);
      }
      collider.setTranslationWrtParent(part.center);
    }
  };
  return part;
}
