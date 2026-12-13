import * as T from 'three';

const tau = 2*Math.PI;
const templates = new Map();
const fabrics = new Map();
const geometry = points => new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3));

function directionalPile(kind,index,fuzz) {
  const key = kind+'-'+index;
  if (templates.has(key)) return templates.get(key);
  const ear = index===4 || index===7;
  const count = ear ? 124 : index===1 ? 268 : index===0 ? 208 : 72;
  const length = fuzz;
  const fibers = [], root=new T.Vector3(), tangent=new T.Vector3(), tip=new T.Vector3();
  const lay = new T.Vector3(kind==='kitten' ? .20 : .08,ear ? .9 : -.8,.22).normalize();
  for (let i=0;i<count;i++) {
    const y=1-2*(i+.5)/count, r=Math.sqrt(1-y*y);
    const yaw=i*2.39996323+Math.sin(i*12.17)*.06;
    root.set(Math.cos(yaw)*r,y,Math.sin(yaw)*r);
    tangent.copy(lay).addScaledVector(root,-lay.dot(root)).normalize();
    const strand = length*(.68+(i%11)*.065)*(ear ? .70+.25*Math.abs(y) : 1+.16*root.z);
    tip.copy(root).multiplyScalar(1+strand*.45).addScaledVector(tangent,strand);
    fibers.push(root.x,root.y,root.z,tip.x,tip.y,tip.z);
  }
  const result=geometry(fibers);
  templates.set(key,result);
  return result;
}

function seamGeometry(segments) {
  const points=[], stitches=[];
  for(let i=0;i<=64;i++){
    const t=tau*i/64;
    points.push(new T.Vector3(Math.cos(t)*.997,Math.sin(t)*.997,.058*Math.sin(2*t)));
  }
  for(let i=0;i<62;i++){
    const angle=tau*i/62;
    for(const shift of [0,.060]){
      const t=angle+shift;
      stitches.push(Math.cos(t)*1.007,Math.sin(t)*1.007,.058*Math.sin(2*t)+.009);
    }
  }
  return {
    edge:new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,.012,4,false),
    thread:geometry(stitches)
  };
}
const seam=seamGeometry(52);
// Plush in the machine are small on screen: half the seam segments (see model.js).
const machineSeam={edge:seamGeometry(26).edge,thread:seam.thread};
let inMachine=false;
export function useMachineDetail(value) { inMachine=value; }
const earFibers=[];
for (let i=0;i<115;i++) {
  const height=.022+.166*((i*31)%115)/114;
  const angle=i*2.39996323;
  const radius=.105*(1-height/.222);
  const x=radius*Math.cos(angle), z=radius*Math.sin(angle);
  earFibers.push(x/.105,(height-.111)/.111,z/.105,x*1.08/.105,(height-.099)/.111,z*1.08/.105);
}
const pointedPile=geometry(earFibers);

function materials(color) {
  if (!fabrics.has(color)) {
    const base=new T.Color(color);
    fabrics.set(color,{
      pile:new T.LineBasicMaterial({color:base.clone().lerp(new T.Color(0xf5e5d4),.29),transparent:true,opacity:.52,depthWrite:false}),
      edge:new T.MeshStandardMaterial({color:base.clone().multiplyScalar(.64),roughness:1}),
      stitch:new T.LineBasicMaterial({color:base.clone().lerp(new T.Color(0xfbe1bf),.50)})
    });
  }
  return fabrics.get(color);
}

export function detailFabric(shell,color,kind,index,fuzz) {
  const {pile,edge,stitch}=materials(color);
  const tufts=new T.LineSegments(directionalPile(kind,index,fuzz),pile);
  tufts.name='plush-pile';
  shell.add(tufts);
  if(index!==0 && index!==1 && index!==4 && index!==7) return;
  const joined=new T.Group();
  joined.rotation.y=index===1 ? .78 : index===0 ? 1.05 : .16;
  if(index>=4) joined.scale.set(.97,.99,1);
  const seams=inMachine ? machineSeam : seam;
  joined.add(new T.Mesh(seams.edge,edge),new T.LineSegments(seams.thread,stitch));
  shell.add(joined);
}

const welt = new T.TorusGeometry(.84,.022,5,32);

export function embroiderPad(pad,color,kind) {
  const binding = new T.Mesh(welt,materials(color).edge);
  binding.position.z=.549;
  pad.add(binding);
  const positions=[];
  const circles = kind==='bunny' ? [[0,.10,.26],[-.32,.36,.10],[.32,.36,.10]] :
    [[0,-.12,.27],[-.34,.37,.11],[0,.49,.11],[.34,.37,.11]];
  for (const [x,y,r] of circles) {
    for(let i=0;i<16;i++){
      for(const offset of [0,.245]){
        const t=tau*i/16+offset;
        const px=x+r*Math.cos(t), py=y+r*Math.sin(t);
        positions.push(px,py,Math.sqrt(1-px*px-py*py)+.018);
      }
    }
  }
  const embroidery = new T.LineSegments(geometry(positions),materials(color).stitch);
  embroidery.userData.ownedGeometry=true;
  pad.add(embroidery);
}

export function detailPointedEar(ear,color) {
  const strands=new T.LineSegments(pointedPile,materials(color).pile);
  strands.name='plush-pile';
  ear.add(strands);
}
