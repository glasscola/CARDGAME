import {Quaternion, Vector3} from 'three';

const zAxis = new Vector3(0,0,1);

export function makeFlexiblePart(index,kind,piece,size,collider,radius) {
  const ear = kind==='bunny' && (index===4 || index===7);
  if (!ear && !(kind==='teddy' && index===0)) return null;
  const center = new Vector3(...piece.at).multiplyScalar(size);
  const half = new Vector3(...piece.size).multiplyScalar(size);
  const rest = new Quaternion().setFromAxisAngle(zAxis,piece.roll ?? 0);
  const arm = new Vector3(0,half.y*.66,0);
  const root = center.clone().sub(arm.clone().applyQuaternion(rest));
  const offset = new Vector3(), extents = new Vector3(), bend = new Quaternion();
  const part = {
    index,center:center.clone(),rotation:rest.clone(),scale:new Vector3(1,1,1),
    previousCenter:center.clone(),previousRotation:rest.clone(),previousScale:new Vector3(1,1,1),
    force:0, target:new Vector3(), value:new Vector3(),
    sample(impulse,point,normal,dt) {
      if (!point) return;
      const force = Math.max(0,impulse)/dt;
      if (force<=part.force) return;
      part.force = force;
      if (ear) {
        const tipWeight = Math.max(.12,Math.min(1,(point.y+arm.y)/(half.y+arm.y)));
        part.target.set(-normal.z,0,normal.x).multiplyScalar(Math.min(1.18,force*.52)*tipWeight);
      } else {
        part.target.copy(normal).multiplyScalar(Math.min(.24,force*.07));
      }
    },
    advance(dt) {
      part.previousCenter.copy(part.center);
      part.previousRotation.copy(part.rotation);
      part.previousScale.copy(part.scale);
      const wasDeformed = part.value.lengthSq()>=1e-8;
      const blend = 1-Math.exp(-(ear ? (part.force ? 17 : 8) : (part.force ? 23 : 10))*dt);
      part.value.lerp(part.target,blend);
      part.force = 0;
      part.target.set(0,0,0);
      if (part.value.lengthSq()<1e-8) {
        part.value.set(0,0,0);
        if (!wasDeformed) return;
      }
      if (ear) {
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
