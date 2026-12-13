import * as T from 'three';
import {plush,plushProfile,headGrowth} from './catalog.js';
import {detailFabric,detailPointedEar,embroiderPad,useMachineDetail} from './fabric-details.js';
import {createDeformableSurface} from './deformable-surface.js';
import {detailsFor} from './trims.js';
import {compactFabric} from './compact-fabric.js';
import {batchParts} from './part-batch.js';
import {addAnimalDetails} from './animal-details.js';
import {cuteEye,blush,surface} from './face.js';

const sphere = new T.SphereGeometry(1,20,14);
// In the machine a plush is a few dozen pixels tall, yet an eye or a stitch used the
// body's 520-triangle sphere: some 900,000 triangles for the pile, more than a Galaxy
// Note 9 can draw at 30 fps. There the sphere follows the part's size; the prize card
// keeps the full one.
const machineSpheres = [[.10,new T.SphereGeometry(1,16,11)],[.045,new T.SphereGeometry(1,12,9)],[0,new T.SphereGeometry(1,8,6)]];
let inMachine = false;
const pointed = new T.ConeGeometry(1,2,24);
const fabric = new Map();
const thread = new T.MeshStandardMaterial({color:0x36243a,roughness:1});
let texture;
const pileMaterials = new Map();

// lite: the same color and weave without the sheen lobe, the costliest part of the fur
// shader. Phones use it in the machine; the prize card always renders the full fabric.
function cloth(color,pile=.052,lite=false) {
  const key = color+':'+pile+(lite ? ':lite' : '');
  if (fabric.has(key)) return fabric.get(key);
  if (!texture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 192;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#939393';
    ctx.fillRect(0,0,192,192);
    for (let i=0;i<12000;i++) {
      const x=(i*157+i*i*13)%192,y=(i*i*27+i*23)%192;
      ctx.fillStyle = i%4 ? '#ffffff22' : '#22222250';
      ctx.fillRect(x,y,1+(i%2),1);
    }
    ctx.strokeStyle = '#e5e5e548';
    ctx.lineWidth=.6;
    for(let x=0;x<192;x+=4){
      ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x+10,192); ctx.stroke();
    }
    texture = new T.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(2,2);
    texture.anisotropy = 4;
  }
  const material = lite ?
    new T.MeshStandardMaterial({color,roughness:.93,bumpMap:texture,bumpScale:.010+pile*.19}) :
    new T.MeshPhysicalMaterial({color,roughness:.93,bumpMap:texture,bumpScale:.010+pile*.19,sheen:.24+pile*2.2,sheenColor:0xa499a9,sheenRoughness:.81});
  fabric.set(key,material);
  return material;
}

function oval(group,material,position,size,roll=0) {
  const extent = Math.max(...size);
  const mesh = new T.Mesh(inMachine ? machineSpheres.find(([from])=>extent>=from)[1] : sphere,material);
  mesh.position.set(...position);
  mesh.scale.set(...size);
  mesh.rotation.z = roll;
  group.add(mesh);
  return mesh;
}

const loops = [.039,.061].map(radius=>new T.TorusGeometry(radius,.004,5,16));

export function makePlush(kind,variant,size,{compact=false,showPile=true,lite=false}={}) {
  inMachine = compact;
  useMachineDetail(compact);
  try { return buildPlush(kind,variant,size,compact,showPile,lite); }
  finally { inMachine = false; useMachineDetail(false); }
}

function buildPlush(kind,variant,size,compact,showPile,lite) {
  const group = new T.Group();
  const design = plush[kind];
  const colors = design.colors[variant];
  const pile = design.fuzz ?? .052;
  const fur = cloth(colors.fur,pile,lite), inside = cloth(colors.inner,pile*.71,lite), bib = cloth(colors.bib,pile*.61,lite), bow = cloth(colors.ribbon,.027,lite);
  if (compact && !pileMaterials.has(lite)) {
    const material = cloth(0xffffff,.054,lite).clone();
    material.vertexColors = true;
    pileMaterials.set(lite,material);
  }
  const pileMaterial = pileMaterials.get(lite);
  // Trims are placed against the drawn proportions; head parts are then enlarged as a unit.
  const pieces = plushProfile(kind,{base:true});
  const grownPieces = plushProfile(kind);
  const growth = headGrowth(kind);
  const wearsBow = !design.decoration || ['panda','lamb','hamster','puppy','moon','aurora'].includes(design.decoration);
  const flexible = new Map();
  const surfaceUpdates = new Map();
  const zAxis = new T.Vector3(0,0,1);
  function makePart(index,meshes) {
    const part = new T.Group();
    part.position.set(...pieces[index].at);
    part.quaternion.setFromAxisAngle(zAxis,pieces[index].roll ?? 0);
    group.add(part);
    for (const mesh of meshes) part.attach(mesh);
    if (growth.indices.has(index) && growth.scale!==1) {
      part.position.set(...grownPieces[index].at);
      part.scale.setScalar(growth.scale);
    }
    if (compact) compactFabric(part,pileMaterial,showPile);
    flexible.set(index,part);
    surfaceUpdates.set(index,createDeformableSurface(part));
  }
  const attachments = pieces.map(()=>[]);
  // In the machine, parts are drawn through one merged object per kind (see part-batch.js);
  // a moved or reshaped part then updates its slot there.
  let batch = null;
  const slots = new Map();
  group.userData.updateFlex = (part,alpha) => {
    const mesh = flexible.get(part.index);
    mesh.position.copy(part.previousCenter).lerp(part.center,alpha).divideScalar(size);
    mesh.quaternion.slerpQuaternions(part.previousRotation,part.rotation,alpha);
    if (batch) batch.place(slots.get(part.index));
  };
  group.userData.updateSurface = part => {
    const changed = surfaceUpdates.get(part.index)(part);
    if (changed && batch) batch.sync(slots.get(part.index));
    return changed;
  };
  function finish() {
    group.scale.setScalar(size);
    if (!compact) return group;
    for (const index of flexible.keys()) slots.set(index,slots.size);
    batch = batchParts(group,[...flexible.values()]);
    // Without batching (more parts than slots), the head and body cast the shadow.
    if (!batch) for (const [index,part] of flexible) if (index<=1 && part.children[0]) part.children[0].castShadow = true;
    return group;
  }
  if (design.shape) {
    const tones={fur,inner:inside,bib,accent:bow};
    const shells=pieces.map(({at,size:dimensions,roll,point,tone},index)=>{
      const mesh=oval(group,tones[tone ?? 'fur'],at,dimensions,roll);
      if(point) mesh.geometry=pointed;
      mesh.castShadow=index<=1;
      mesh.receiveShadow=true;
      const color=colors[tone==='accent' ? 'ribbon' : tone ?? 'fur'];
      if(index<2 || pieces[index].role==='shell' || pieces[index].role==='ear') {
        if(point) detailPointedEar(mesh,color);
        else detailFabric(mesh,color,kind,index,pile);
      }
      attachments[index].push(mesh);
      return mesh;
    });
    addAnimalDetails(design,colors,shells,attachments,(index,color,at,dimensions,roll)=>{
      attachments[index].push(oval(group,color?.isMaterial ? color : cloth(color,.024,lite),at,dimensions,roll));
    });
    attachments.forEach((meshes,index)=>makePart(index,meshes));
    return finish();
  }
  for (const [index,piece] of pieces.entries()) {
    if (piece.visible===false) continue;
    const {at,size:pieceSize,roll} = piece;
    if (design.ears==='pointed' && index%3===1 && index>=4) {
      const ear = new T.Mesh(pointed,fur);
      ear.position.set(...at);
      ear.scale.set(...pieceSize);
      ear.rotation.z = roll;
      group.add(ear);
      ear.receiveShadow = true;
      detailPointedEar(ear,colors.fur);
      attachments[index].push(ear);
      attachments[index].push(oval(group,inside,[at[0],at[1]-.02,at[2]+pieceSize[2]*.58],
        [pieceSize[0]*.52,pieceSize[1]*.60,pieceSize[2]*.19],roll));
    } else {
      const shell = oval(group,fur,at,pieceSize,roll);
      shell.castShadow = index<=1;
      shell.receiveShadow = true;
      attachments[index].push(shell);
      if (index===0 || index===1 || index===4 || index===7) detailFabric(shell,colors.fur,kind,index,pile);
      if (index===4 || index===7) {
        const lining = oval(group,inside,[at[0],at[1]+.009,at[2]+pieceSize[2]*.78],[pieceSize[0]*.63,pieceSize[1]*.69,pieceSize[2]*.28],roll);
        attachments[index].push(lining);
      }
    }
    if (index===4 || index===7) {
      const side = index===4 ? -1 : 1;
      const fold = oval(group,cloth(new T.Color(colors.fur).multiplyScalar(.78).getHex(),undefined,lite),
        [at[0]-side*.022,at[1]-pieceSize[1]*.60,at[2]+pieceSize[2]*.53],[pieceSize[0]*.75,.023,.021],roll);
      attachments[index].push(fold);
    }
  }
  attachments[0].push(oval(group,bib,[0,-.14,design.body[2]*.83],[design.body[0]*.65,.19,.045]));
  const palette={fur,inner:inside,bib,ribbon:bow};
  detailsFor(kind,design,palette,(index,material,position,dimensions,roll)=>{
    const detail=material?.isObject3D ? material : oval(group,material?.isMaterial ? material : cloth(material,.035,lite),position,dimensions,roll);
    if(material?.isObject3D) group.add(detail);
    attachments[index].push(detail);
    return detail;
  });
  const face=(material,at,dimensions,roll)=>oval(group,material,at,dimensions,roll);
  const headAt=pieces[1].at, headSize=pieces[1].size;
  const flatFace=['owl','penguin','captain'].includes(design.decoration);
  for (const side of [-1,1]) {
    if (design.decoration!=='frog') {
      const x=side*.098, y=.254;
      const depth=flatFace ? .207 : surface(headAt,headSize,x,y-headAt[1],1,.004);
      cuteEye(face,[x,y,depth],[.032,.039,.012],1,-side*.10);
    }
    const cheekX=side*.150, cheekY=.192;
    blush(face,[cheekX,cheekY,surface(headAt,headSize,cheekX,cheekY-headAt[1],1,.001)],[.040,.024,.010],side*.08);
    const bird=['penguin','captain','duck'].includes(design.decoration);
    const pad = oval(group,bird ? cloth(0xf2c17a,.024,lite) : bib,[pieces[side<0 ? 3 : 6].at[0],-.365,bird ? .201 : .176],[.081,bird ? .062 : .091,.024],side*.16);
    embroiderPad(pad,colors.ribbon,kind);
    attachments[side<0 ? 3 : 6].push(pad);
    // The collar bow sits on the body so it stays put when the head is enlarged.
    if (wearsBow) attachments[0].push(oval(group,bow,[side*.065,.015,.151],[.083,.034,.025],side*.35));
    if (kind==='kitten') {
      for (const mark of [-1,1]) oval(group,thread,[side*.151,.188+mark*.015,.152],[.042,.0035,.005],side*mark*.13);
    }
  }
  if (wearsBow) attachments[0].push(oval(group,bow,[0,.013,.176],[.029,.031,.023]));
  if (design.muzzle) oval(group,bib,[0,.181,.161],[.111,.072,.061]);
  const beaked=['penguin','captain','duck','owl'].includes(design.decoration);
  if (!beaked && design.decoration!=='koala') oval(group,thread,[0,.213,design.muzzle ? .220 : .198],[.035,.021,.013]);
  for (const side of [-1,1]) {
    if (!beaked) oval(group,thread,[side*.024,.175,design.muzzle ? .215 : .185],[.027,.004,.006],side*.45);
  }
  for (let i=0;i<2;i++) {
    const seam=new T.Mesh(loops[i],bib);
    seam.scale.set(.65,1,.6);
    seam.position.set(.08+i*.008,-.213+i*.015,.181);
    group.add(seam);
    attachments[0].push(seam);
  }
  attachments.forEach((meshes,index)=>{ if (index!==1 && pieces[index].visible!==false && meshes.length) makePart(index,meshes); });
  makePart(1,group.children.filter(mesh=>!mesh.isGroup).concat(attachments[1].filter(mesh=>mesh.isGroup)));
  return finish();
}

export function disposePlush(group) {
  group.traverse(mesh=>{
    if (mesh.userData.ownedGeometry) mesh.geometry.dispose();
  });
  // Pieces merged by part-batch.js left the scene graph but still own their geometry.
  for (const node of group.userData.detached ?? []) if (node.userData.ownedGeometry) node.geometry.dispose();
  for (const material of group.userData.ownedMaterials ?? []) material.dispose();
}
