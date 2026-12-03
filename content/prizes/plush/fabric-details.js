import * as T from 'three';

const fibers = [];
const stitches = [];
const tau = 2*Math.PI;
for (let i=0;i<190;i++) {
  const y = 1-2*(i+.5)/190;
  const r = Math.sqrt(1-y*y);
  const theta = i*2.39996323;
  const x = Math.cos(theta)*r, z = Math.sin(theta)*r;
  const height = 1.027+(i%7)*.007;
  fibers.push(x,y,z,x*height+z*.023,y*height+.022,z*height-x*.023);
}
for (let i=0;i<64;i++) {
  const a=i*tau/64, b=a+.048;
  for (const t of [a,b]) stitches.push(Math.cos(t)*1.009,Math.sin(t)*1.009,.034*Math.sin(4*t));
}
const makeGeometry = points => new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3));
const fiberGeometry = makeGeometry(fibers), stitchGeometry = makeGeometry(stitches);
const fabrics = new Map();

export function detailFabric(shell,color,index) {
  if (!fabrics.has(color)) {
    const base = new T.Color(color);
    fabrics.set(color,{
      pile:new T.LineBasicMaterial({color:base.clone().lerp(new T.Color(0xf5e5d4),.29),transparent:true,opacity:.43,depthWrite:false}),
      seam:new T.LineBasicMaterial({color:base.clone().multiplyScalar(.66),transparent:true,opacity:.60,depthWrite:false})
    });
  }
  const {pile,seam} = fabrics.get(color);
  const tufts = new T.LineSegments(fiberGeometry,pile);
  tufts.name = 'plush-pile';
  tufts.rotation.y = index*1.9;
  shell.add(tufts);
  if (index!==0 && index!==1 && index!==4 && index!==7) return;
  const line = new T.LineSegments(stitchGeometry,seam);
  line.rotation.y = index===1 ? .58 : .37;
  if (index>=4) line.scale.set(.94,.96,1);
  shell.add(line);
}
