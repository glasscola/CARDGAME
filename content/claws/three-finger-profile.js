import {CatmullRomCurve3,Vector3} from 'three';

export const BLADE_SEGMENTS = 12;

export function bladeCurve(points) {
  return new CatmullRomCurve3(points.map(point=>new Vector3().copy(point)));
}

export const clawProfile = {
  angles: [Math.PI/2, Math.PI/2 + Math.PI*2/3, Math.PI/2 + Math.PI*4/3],
  hingeRadius: .155,
  hingeY: -.255,
  bladeRadius: .028,
  padRadius: .044,
  open: .29,
  closed: -.66,
  points: [[0,0],[.125,-.10],[.30,-.25],[.43,-.43],[.46,-.58],[.424,-.72],[.34,-.83]]
};

export function fingerProfile(angle) {
  const x = Math.cos(angle);
  const z = Math.sin(angle);
  return {
    hinge: {x:x*clawProfile.hingeRadius,y:clawProfile.hingeY,z:z*clawProfile.hingeRadius},
    axis: {x:-z,y:0,z:x},
    points: clawProfile.points.map(([r,y])=>({x:r*x,y,z:r*z}))
  };
}
