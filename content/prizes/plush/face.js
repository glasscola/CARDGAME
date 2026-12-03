import * as T from 'three';

// Shared face trims: glossy button eyes with two catch-lights, and felt blush cheeks.
// These are visual only; the physics profile in catalog.js stays the same.
export const eyeMaterial = new T.MeshPhysicalMaterial({color:0x1c1520,roughness:.2,clearcoat:1,clearcoatRoughness:.06});
export const sparkleMaterial = new T.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.55,roughness:.4});
export const blushMaterial = new T.MeshStandardMaterial({color:0xf89cb2,roughness:1});

// add(material,position,size,roll) places one oval; facing is +1/-1 for the side of the head the eye sits on (z axis).
export function cuteEye(add,[x,y,z],[w,h,d],facing=1,roll=0) {
  add(eyeMaterial,[x,y,z],[w,h,d],roll);
  add(sparkleMaterial,[x-w*.30,y+h*.34,z+facing*d*.75],[w*.36,h*.32,d*.35],roll);
  add(sparkleMaterial,[x+w*.30,y-h*.36,z+facing*d*.70],[w*.16,h*.15,d*.30],roll);
}

export function blush(add,[x,y,z],[w,h,d],roll=0) {
  add(blushMaterial,[x,y,z],[w,h,d],roll);
}

// Point on an axis-aligned ellipsoid surface, given offsets from its centre.
export function surface(center,size,dx,dy,side=1,lift=0) {
  const k=Math.max(.05,1-(dx/size[0])**2-(dy/size[1])**2);
  return center[2]+side*(size[2]*Math.sqrt(k)+lift);
}
