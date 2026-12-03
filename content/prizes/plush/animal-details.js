import * as T from 'three';
import {sideFacing} from './animal-shapes.js';
import {cuteEye,blush,surface} from './face.js';

const sides=[-1,1];
const tau=2*Math.PI;
const axisX=new T.Vector3(1,0,0);
const materials=new Map();
const oval=(width,height,count=20)=>Array.from({length:count},(_,i)=>[width*Math.cos(i*tau/count),height*Math.sin(i*tau/count)]);
const star=Array.from({length:10},(_,i)=>{
  const a=i*Math.PI/5+Math.PI/2,r=i%2 ? .43 : 1;
  return [Math.cos(a)*r,Math.sin(a)*r];
});
const cloud=[[-1,-.55],[-1,.1],[-.7,.54],[-.40,.54],[-.08,1],[.30,.9],[.55,.5],[.77,.45],[1,.05],[.93,-.55]];

// Stitch and appliqué coordinates are projected directly onto the oval plush panels.
function panel(shell,outline,center,width,height,color,side,face,filled=true,raised=false) {
  const project=([x,y])=>{
    const u=center[0]+x*width,v=center[1]+y*height;
    return new T.Vector3(u,v,side*Math.sqrt(Math.max(.018,1-u*u-v*v))*(raised ? 1.07 : 1.025))
      .applyAxisAngle(axisX,face);
  };
  const geometry=new T.BufferGeometry();
  const key=filled+':'+color;
  if (!materials.has(key)) materials.set(key,filled ? new T.MeshStandardMaterial({color,roughness:.97}) : new T.LineBasicMaterial({color}));
  let mesh;
  if (filled) {
    const contour=outline.map(p=>new T.Vector2(...p));
    const triangles=T.ShapeUtils.triangulateShape(contour,[]);
    const points=[];
    const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const emit=(a,b,c,depth)=>{
      if (depth>0) {
        const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
        emit(a,ab,ca,depth-1);emit(ab,b,bc,depth-1);emit(ca,bc,c,depth-1);emit(ab,bc,ca,depth-1);
      } else {
        const order=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        points.push(project(a),project(order*side>0 ? b : c),project(order*side>0 ? c : b));
      }
    };
    for (const [a,b,c] of triangles) emit(outline[a],outline[b],outline[c],width>.46 ? 3 : 1);
    geometry.setFromPoints(points);
    geometry.computeVertexNormals();
    mesh=new T.Mesh(geometry,materials.get(key));
  } else {
    geometry.setFromPoints(outline.map(project));
    mesh=new T.LineLoop(geometry,materials.get(key));
  }
  mesh.userData.ownedGeometry=true;
  shell.add(mesh);
}

export function addAnimalDetails(design,palette,shells,attachments,addOval) {
  const {shape,motif}=design;
  const {fur,inner,bib,ribbon}=palette;
  const patch=(index,outline,uv,w,h,color,face=0,fill=true,raised=false)=>{
    for(const side of sides) panel(shells[index],outline,uv,w,h,color,side,face,fill,raised);
  };
  const {position:head,scale:h}=shells[1];
  const profile=sideFacing.has(shape);
  const center=[head.x,head.y,head.z], extent=[h.x,h.y,h.z];
  const onHead=(material,at,size,roll)=>addOval(1,material,at,size,roll);
  const scale=Math.min(1.25,Math.max(.8,h.y/.14));
  for(const side of sides){
    const facing=profile ? side : 1;
    if (shape!=='frog') {
      const x=head.x+(profile ? -h.x*.36 : side*h.x*.40),y=head.y+h.y*.16;
      const z=surface(center,extent,x-head.x,y-head.y,facing,.003);
      if(shape==='panda') addOval(1,inner,[x,y,z-.008],[.052,.066,.022],side*.27);
      cuteEye(onHead,[x,y,z+facing*.004],[.026*scale,.032*scale,.010],facing);
    }
    const cx=head.x+(profile ? -h.x*.14 : side*h.x*.62),cy=head.y-h.y*(profile ? .28 : .12);
    blush(onHead,[cx,cy,surface(center,extent,cx-head.x,cy-head.y,facing,.001)],[.036*scale,.021*scale,.009]);
  }
  const belly=['shark','whale','penguin','otter','panda','crocodile','duck','fox','lion'].includes(shape);
  if (belly) {
    const shell=shells[0];
    const {x,y,z}=shell.scale;
    const aquatic=['shark','whale','crocodile'].includes(shape);
    addOval(0,bib,[0,-y*(aquatic ? .73 : .19),aquatic ? 0 : z*.78],[x*.87,y*(aquatic ? .39 : .68),z*(aquatic ? .87 : .28)]);
    if (aquatic) addOval(1,bib,[head.x,head.y-h.y*.65,head.z],[h.x*.96,h.y*.48,h.z*.83]);
  }

  const spots=[[-.50,.23],[.06,.42],[.51,.24],[-.24,-.25],[.29,-.32]];
  const spot=[[-1,-.28],[-.50,-.95],[.43,-1],[.99,-.18],[.53,.72],[-.42,1]];
  if (shape==='giraffe') {
    for (const index of [0,2]) spots.forEach((uv,i)=>patch(index,motif==='stars' ? star : spot,uv,.16+i%2*.04,.18,motif ? ribbon : inner));
  }
  if (shape==='elephant') {
    for (const i of [6,7]) {
      patch(i,oval(1,1),[.08,0],.70,.81,ribbon);
      patch(i,motif==='clouds' ? cloud : oval(1,1),[.10,-.04],.42,.34,motif ? bib : inner,0,!!motif,true);
    }
    for (let i=0;i<3;i++) patch(8,oval(1,1),[0,(i-1)*.28],.61,.022,inner);
  }
  if (shape==='turtle') {
    const hex=oval(1,1,6);
    for (const [x,z] of [[0,0],[-.48,.19],[.48,.19],[-.25,-.45],[.25,-.45],[0,.57]]) {
      patch(6,hex,[x,z],.22,.21,ribbon,-Math.PI/2,false);
    }
    if(motif==='coral') for(const [x,z] of [[-.48,.19],[.48,.19],[0,0]]) patch(6,star,[x,z],.13,.13,ribbon,-Math.PI/2);
  }
  if (shape==='zebra') {
    const stripe=[[-.8,-1],[.22,-.91],[.68,-.36],[.19,.13],[.94,1],[-.18,.88],[-.65,.45],[-.34,-.1]];
    for(const index of [0,1,2]) for (const x of [-.55,-.18,.22,.57]) patch(index,stripe,[x,0],.13,.68,inner);
  }
  if (shape==='crocodile') {
    const tooth=[[-1,-1],[1,-1],[.4,1]];
    for(const x of [-.5,-.23,.12,.48]) patch(2,tooth,[x,-.32],.08,.21,bib);
    for(const x of [-.49,-.15,.20,.55]) patch(0,star,[x,0],.14,.22,inner,-Math.PI/2);
  }
  if (shape==='shark' || shape==='whale') {
    const gill=[[-.28,-1],[.75,-.28],[.60,.55],[-.05,1],[-.38,.64],[.20,.07]];
    for (const x of [-.34,-.07,.23]) patch(1,gill,[x,.04],.07,.30,inner);
    if (motif==='waves') {
      const wave=[[-1,-.32],[-.62,-.82],[-.19,-.54],[.25,.41],[.56,.57],[1,.04],[.67,.92],[.28,1],[-.15,.25],[-.56,-.34]];
      for (const x of [-.48,.18,.55]) patch(0,wave,[x,.29],.24,.18,ribbon);
    }
  }
  if (shape==='lion') {
    const at=shells[1].position;
    for (let i=0;i<11;i++) {
      const a=i*tau/11;
      addOval(1,inner,[at.x+.125*Math.cos(a),at.y+.128*Math.sin(a),at.z-.01],[.062,.060,.149]);
    }
  }
  if (shape==='otter') {
    addOval(0,bib,[0,-.011,.190],[.073,.079,.027]);
    for(const a of [-1,0,1]) addOval(0,inner,[a*.025,-.010,.214],[.004,.047,.004],a*.28);
  }
  if (shape==='frog') for (const i of [2,3]) {
    const at=shells[i].position;
    const out=Math.sign(at.z);
    addOval(i,bib,[at.x-.024,at.y+.012,at.z+out*.034],[.038,.038,.021]);
    cuteEye((material,p,size,roll)=>addOval(i,material,p,size,roll),[at.x-.028,at.y+.010,at.z+out*.052],[.022,.026,.008],out);
  }
  if (shape==='hippo') for (const side of sides) {
    const at=shells[8].position;
    addOval(8,fur,[at.x-.117,at.y+.053,at.z+side*.096],[.024,.013,.022]);
  }
  if (shape==='octopus') for(let i=2;i<attachments.length;i++){
    patch(i,oval(1,1,12),[0,0],.57,.48,bib,0,false);
    patch(i,oval(1,1,12),[0,0],.30,.26,ribbon,0,false);
  }
}
