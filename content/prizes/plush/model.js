import * as T from 'three';
import {plush,plushProfile} from './catalog.js';
import {detailFabric,detailPointedEar,embroiderPad} from './fabric-details.js';
import {createDeformableSurface} from './deformable-surface.js';

const sphere = new T.SphereGeometry(1,20,14);
const fabric = new Map();
const thread = new T.MeshStandardMaterial({color:0x36243a,roughness:1});
let texture;

function cloth(color) {
  if (fabric.has(color)) return fabric.get(color);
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
    texture = new T.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(2,2);
    texture.anisotropy = 4;
  }
  const material = new T.MeshPhysicalMaterial({color,roughness:.93,bumpMap:texture,bumpScale:.020,sheen:.36,sheenColor:0x8b637e,sheenRoughness:.84});
  fabric.set(color,material);
  return material;
}

function oval(group,material,position,size,roll=0) {
  const mesh = new T.Mesh(sphere,material);
  mesh.position.set(...position);
  mesh.scale.set(...size);
  mesh.rotation.z = roll;
  group.add(mesh);
  return mesh;
}

const loops = [.039,.061].map(radius=>new T.TorusGeometry(radius,.004,5,16));

export function makePlush(kind,variant,size) {
  const group = new T.Group();
  const design = plush[kind];
  const colors = design.colors[variant];
  const fur = cloth(colors.fur), inside = cloth(colors.inner), bib = cloth(colors.bib), bow = cloth(colors.ribbon);
  const pieces = plushProfile(kind);
  const flexible = new Map();
  const surfaceUpdates = new Map();
  const zAxis = new T.Vector3(0,0,1);
  function makePart(index,meshes) {
    const part = new T.Group();
    part.position.set(...pieces[index].at);
    part.quaternion.setFromAxisAngle(zAxis,pieces[index].roll ?? 0);
    group.add(part);
    for (const mesh of meshes) part.attach(mesh);
    flexible.set(index,part);
    surfaceUpdates.set(index,createDeformableSurface(part));
  }
  const attachments = pieces.map(()=>[]);
  for (const [index,piece] of pieces.entries()) {
    const {at,size:pieceSize,roll} = piece;
    if (design.ears==='pointed' && index%3===1 && index>=4) {
      const ear = new T.Mesh(new T.ConeGeometry(.105,.222,28),fur);
      ear.position.set(...at);
      ear.scale.z = .73;
      ear.rotation.z = roll;
      group.add(ear);
      ear.castShadow = ear.receiveShadow = true;
      detailPointedEar(ear,colors.fur);
      attachments[index].push(ear);
      attachments[index].push(oval(group,inside,[at[0],at[1]-.02,at[2]+.058],[.054,.071,.016],roll));
    } else {
      const shell = oval(group,fur,at,pieceSize,roll);
      shell.castShadow = shell.receiveShadow = true;
      attachments[index].push(shell);
      if (index===0 || index===1 || index===4 || index===7) detailFabric(shell,colors.fur,kind,index);
      if (index===4 || index===7) {
        const lining = oval(group,inside,[at[0],at[1]+.009,at[2]+pieceSize[2]*.78],[pieceSize[0]*.63,pieceSize[1]*.69,pieceSize[2]*.28],roll);
        attachments[index].push(lining);
      }
    }
    if (index===4 || index===7) {
      const side = index===4 ? -1 : 1;
      const fold = oval(group,cloth(new T.Color(colors.fur).multiplyScalar(.78).getHex()),
        [at[0]-side*.022,at[1]-pieceSize[1]*.60,at[2]+pieceSize[2]*.53],[pieceSize[0]*.75,.023,.021],roll);
      attachments[index].push(fold);
    }
  }
  attachments[0].push(oval(group,bib,[0,-.14,.153],[.175,.19,.043]));
  for (const side of [-1,1]) {
    oval(group,thread,[side*.093,.264,.175],[.023,.032,.011],-side*.13);
    const pad = oval(group,bib,[side*.151,-.365,.176],[.081,.091,.024],side*.16);
    embroiderPad(pad,colors.ribbon,kind);
    attachments[side<0 ? 3 : 6].push(pad);
    oval(group,bow,[side*.065,.015,.151],[.083,.034,.025],side*.35);
    if (kind==='kitten') {
      for (const mark of [-1,1]) oval(group,thread,[side*.151,.188+mark*.015,.152],[.042,.0035,.005],side*mark*.13);
    }
  }
  oval(group,bow,[0,.013,.176],[.029,.031,.023]);
  if (design.muzzle) oval(group,bib,[0,.181,.161],[.111,.072,.061]);
  oval(group,thread,[0,.213,design.muzzle ? .220 : .198],[.035,.021,.013]);
  for (const side of [-1,1]) {
    oval(group,thread,[side*.024,.175,design.muzzle ? .215 : .185],[.027,.004,.006],side*.45);
  }
  for (let i=0;i<2;i++) {
    const seam=new T.Mesh(loops[i],bib);
    seam.scale.set(.65,1,.6);
    seam.position.set(.08+i*.008,-.213+i*.015,.181);
    group.add(seam);
    attachments[0].push(seam);
  }
  attachments.forEach((meshes,index)=>{ if (index!==1) makePart(index,meshes); });
  group.userData.updateFlex = (part,alpha) => {
    const mesh = flexible.get(part.index);
    mesh.position.copy(part.previousCenter).lerp(part.center,alpha).divideScalar(size);
    mesh.quaternion.slerpQuaternions(part.previousRotation,part.rotation,alpha);
    surfaceUpdates.get(part.index)(part);
  };
  group.scale.setScalar(size);
  return group;
}
