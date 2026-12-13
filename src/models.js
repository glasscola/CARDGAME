import * as T from 'three';
import {makeRoom} from './room.js';
import {mergeStatic} from './merge-static.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {machine as m,cabinetScale,clawScale,trayPanels,chuteGuards,returnRamp,enclosure} from '../content/machines/bridge-box.js';

export const metal = new T.MeshStandardMaterial({color:0xadb6b6,metalness:.88,roughness:.29});
// Muted 인형뽑기방 palette: cream body, dusty-rose base, warm charcoal and warm white light.
const enamel = new T.MeshStandardMaterial({color:0xf3ece6,metalness:.06,roughness:.36});
const rose = new T.MeshStandardMaterial({color:0xcf9ea6,metalness:.08,roughness:.42});
const graphite = new T.MeshStandardMaterial({color:0x403639,metalness:.3,roughness:.46});
const rubber = new T.MeshStandardMaterial({color:0x141716,roughness:.85});
const trim = new T.MeshStandardMaterial({color:0xc9a39a,metalness:.55,roughness:.3});
const tray = new T.MeshStandardMaterial({color:0xe6dcd8,roughness:.77});
const lamp = new T.MeshBasicMaterial({color:0xfff0de});
const ledStrip = new T.MeshBasicMaterial({color:0xf2c4c8});
let bulbs = null;
const bulbColor = new T.Color();
const acrylic = new T.MeshPhysicalMaterial({color:0xaedff4,transparent:true,opacity:.29,depthWrite:false,roughness:.11,clearcoat:.85,metalness:.05});

export function block(parent,size,position,material,radius=0) {
  const geometry = radius ? new RoundedBoxGeometry(...size,2,radius) : new T.BoxGeometry(...size);
  const mesh = new T.Mesh(geometry,material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, radius, height, position, material, segments=24) {
  const mesh = new T.Mesh(new T.CylinderGeometry(radius,radius,height,segments),material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function sign(parent, text, size, position, light=false) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0,0,0,144);
  gradient.addColorStop(0,light?'#f4feff':'#4a3d42');
  gradient.addColorStop(1,light?'#d5eff6':'#33292d');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,1024,144);
  ctx.strokeStyle = light?'#81aab9':'#c9a39a';
  ctx.lineWidth = 3;
  ctx.strokeRect(11,11,1002,122);
  ctx.textAlign = 'center';
  ctx.fillStyle = light?'#193e58':'#fbeee8';
  ctx.font = 'bold 66px sans-serif';
  ctx.fillText(text,512,95);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const panel = new T.Mesh(new T.PlaneGeometry(...size),new T.MeshBasicMaterial({map}));
  panel.position.set(...position);
  parent.add(panel);
}

// Backlit acrylic sign: the light is in the texture, so it reads as lit in any room light.
function marquee(parent,text,size,position) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round(1024*size[1]/size[0]);
  const ctx = canvas.getContext('2d');
  const h = canvas.height;
  const back = ctx.createLinearGradient(0,0,0,h);
  back.addColorStop(0,'#fbefe9');
  back.addColorStop(1,'#efd6d3');
  ctx.fillStyle = back;
  ctx.fillRect(0,0,1024,h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(h*.6)}px "Trebuchet MS","Segoe UI",sans-serif`;
  ctx.shadowColor = '#e7959f';
  ctx.shadowBlur = h*.12;
  ctx.fillStyle = '#b4566a';
  ctx.fillText(text,512,h*.53);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#9c4458';
  ctx.fillText(text,512,h*.53);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const panel = new T.Mesh(new T.PlaneGeometry(...size),new T.MeshBasicMaterial({map,toneMapped:false,color:0xe6e6e6}));
  panel.position.set(...position);
  parent.add(panel);
  return panel;
}

function fastener(parent,x,y,z) {
  const head = cylinder(parent,.027,.012,[x,y,z],metal,16);
  head.rotation.x = Math.PI/2;
  block(parent,[.034,.005,.003],[x,y,z+.006],graphite).rotation.z = Math.PI/4;
}

function floor(scene) {
  const canvasShadow = document.createElement('canvas');
  canvasShadow.width = canvasShadow.height = 96;
  const shadowCtx = canvasShadow.getContext('2d');
  const shadow = shadowCtx.createRadialGradient(48,48,12,48,48,47);
  shadow.addColorStop(0,'#000000a0');
  shadow.addColorStop(1,'#0000');
  shadowCtx.fillStyle = shadow;
  shadowCtx.fillRect(0,0,96,96);
  const contact = new T.Mesh(new T.PlaneGeometry(6.5,4.6),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvasShadow),transparent:true,depthWrite:false}));
  contact.rotation.x = -Math.PI/2;
  contact.position.y = .008;
  contact.scale.setScalar(cabinetScale);
  scene.add(contact);
}

export function makeCabinet(scene,{shadowSize=768}={}) {
  makeRoom(scene);
  floor(scene);
  const cabinet = new T.Group();
  cabinet.scale.setScalar(cabinetScale);
  scene.add(cabinet);
  block(cabinet,[4.04,.44,.13],[0,.29,-1.37],rose,.04);
  const opening = returnRamp.opening;
  const leftEdge = opening.center-opening.width/2, rightEdge = opening.center+opening.width/2;
  for (const [left,right] of [[-2.02,leftEdge],[rightEdge,2.02]]) {
    block(cabinet,[right-left,.44,.13],[(left+right)/2,.29,1.37],rose,.021);
  }
  for (const x of [-1.94,1.94]) block(cabinet,[.16,.44,2.62],[x,.29,0],rose,.04);
  block(cabinet,[.052,.37,1.20],[m.chute.edgeX,.29,.65],rubber,.007);
  block(cabinet,[1.10,.37,.052],[-1.31,.29,m.chute.edgeZ],rubber,.007);
  block(cabinet,[4.06,.12,2.86],[0,.10,0],graphite,.038);
  block(cabinet,[3.99,.09,.16],[0,.53,1.30],metal,.025);
  block(cabinet,[3.56,.027,.022],[0,.425,1.445],ledStrip,.006);
  block(cabinet,[3.99,.09,.16],[0,.53,-1.30],metal,.025);
  for (const x of [-1.94,1.94]) block(cabinet,[.13,.09,2.54],[x,.53,0],metal,.023);
  for (const z of [-1.29,1.29]) block(cabinet,[4.04,.28,.18],[0,3.23,z],enamel,.05);
  for (const x of [-1.93,1.93]) block(cabinet,[.18,.28,2.5],[x,3.23,0],enamel,.05);
  block(cabinet,[3.89,.203,.06],[0,3.235,1.385],enamel,.018);
  marquee(cabinet,'인형뽑기',[1.5,.15],[0,3.235,1.418]);
  // Topper sign with a ring of warm bulbs, as on a real machine.
  block(cabinet,[2.86,.64,.22],[0,3.69,1.16],rose,.07);
  block(cabinet,[2.7,.5,.03],[0,3.69,1.265],graphite,.02);
  marquee(cabinet,'glasscola',[2.5,.38],[0,3.69,1.284]);
  // One instanced mesh draws all 24 bulbs; each keeps its own brightness.
  bulbs = new T.InstancedMesh(new T.SphereGeometry(.024,10,8),new T.MeshBasicMaterial({toneMapped:false}),24);
  const place = new T.Matrix4();
  for (let i=0;i<24;i++) {
    const t = i/24, along = t<.5 ? t*2 : (t-.5)*2;
    const x = -1.32+2.64*along, y = t<.5 ? 3.955 : 3.425;
    bulbs.setMatrixAt(i,place.makeTranslation(x,y,1.285));
    bulbs.setColorAt(i,bulbColor.set(0xffe6c8));
  }
  cabinet.add(bulbs);
  for (const x of [-1.35,1.35]) block(cabinet,[.07,.14,.12],[x,3.38,1.1],metal,.02);
  block(cabinet,[3.76,.035,.06],[0,3.063,1.25],lamp,.008);
  block(cabinet,[3.76,.035,.06],[0,3.063,-1.25],lamp,.008);
  const flap = new T.Group();
  flap.position.set(opening.center,opening.top,opening.front);
  cabinet.add(flap);
  const flapGlass = new T.MeshPhysicalMaterial({color:0x7f9bb0,transparent:true,opacity:.48,roughness:.25,clearcoat:.75,depthWrite:false});
  block(flap,[opening.width-.044,opening.top-opening.bottom-.019,.027],[0,-.225,0],flapGlass,.011);
  block(flap,[opening.width-.08,.045,.035],[0,-.419,.002],graphite,.009);
  sign(flap,'PRIZE OUT',[.54,.086],[0,-.11,.018]);
  for (const x of [-.48,.48]) cylinder(flap,.026,.084,[x,0,0],metal,12).rotation.z=Math.PI/2;
  block(cabinet,[opening.width+.016,.049,.077],[opening.center,opening.bottom,opening.front],metal,.009);
  block(cabinet,[.28,.22,.043],[1.62,.28,1.438],metal,.017);
  block(cabinet,[.12,.026,.022],[1.62,.32,1.47],rubber,.006);
  block(cabinet,[.73,.22,.046],[.64,.26,1.438],metal,.014);
  for (let row=0;row<3;row++) {
    for (let col=0;col<7;col++) block(cabinet,[.065,.014,.009],[.385+col*.085,.21+row*.045,1.465],rubber,.003);
  }
  for (const x of [.33,.95]) fastener(cabinet,x,.26,1.466);
  const lock = cylinder(cabinet,.038,.023,[1.62,.224,1.467],graphite,24);
  lock.rotation.x = Math.PI/2;
  for (const x of [-1.92,1.92]) {
    for (const z of [-1.27,1.27]) {
      block(cabinet,[.092,2.54,.102],[x,1.825,z],metal,.014);
      block(cabinet,[.021,2.43,.022],[x*.976,1.82,z*.97],rubber,.005);
    }
    block(cabinet,[.076,.07,2.64],[x,3.018,0],metal,.012);
    block(cabinet,[.021,2.3,.019],[x*.979,1.8,-1.238],lamp,.004);
    block(cabinet,[.024,2.36,.012],[x,1.82,1.324],ledStrip,.005);
    fastener(cabinet,x,3.23,1.421);
    fastener(cabinet,x,.46,1.432);
  }
  const glass = new T.MeshPhysicalMaterial({color:0xd0edeb,metalness:.10,roughness:.080,transparent:true,opacity:.085,depthWrite:false,side:T.FrontSide,envMapIntensity:1.35});
  const paneHeight = enclosure.glassTop-enclosure.glassBottom;
  const paneY = enclosure.glassBottom+paneHeight/2;
  for (const x of [-1.92,1.92]) {
    const pane = new T.Mesh(new T.PlaneGeometry(enclosure.frontZ-enclosure.backZ,paneHeight),glass);
    pane.position.set(Math.sign(x)*enclosure.sideX,paneY,0);
    pane.rotation.y = Math.sign(x)*Math.PI/2;
    cabinet.add(pane);
  }
  const front = new T.Mesh(new T.PlaneGeometry(2*enclosure.sideX,paneHeight),glass);
  front.position.set(0,paneY,enclosure.frontZ);
  cabinet.add(front);
  const back = new T.Mesh(new T.PlaneGeometry(2*enclosure.sideX,paneHeight),new T.MeshStandardMaterial({color:0xeee0de,roughness:.62,metalness:.06,side:T.DoubleSide}));
  back.position.set(0,paneY,enclosure.backZ);
  cabinet.add(back);
  const ceiling = new T.Mesh(new T.PlaneGeometry(2*enclosure.sideX,enclosure.frontZ-enclosure.backZ),
    new T.MeshStandardMaterial({color:0xf1e6e2,roughness:.7,side:T.BackSide}));
  ceiling.rotation.x = -Math.PI/2;
  ceiling.position.set(0,enclosure.roofBottom,(enclosure.frontZ+enclosure.backZ)/2);
  cabinet.add(ceiling);
  for (const {minX,maxX,minZ,maxZ} of trayPanels) {
    block(cabinet,[maxX-minX,.076,maxZ-minZ],[(maxX+minX)/2,m.trayHeight-.038,(maxZ+minZ)/2],tray).receiveShadow = true;
  }
  for (const {size,position} of chuteGuards) {
    block(cabinet,size,position,acrylic,.007);
    block(cabinet,[size[0],.012,size[2]],[position[0],position[1]+size[1]/2-.006,position[2]],trim,.004).castShadow = true;
  }
  block(cabinet,returnRamp.size,returnRamp.center,graphite,.007).rotation.x=returnRamp.slope;
  for (const x of [opening.center-.57,opening.center+.57]) block(cabinet,[.052,.40,1.44],[x,.26,.77],graphite,.01);
  mergeStatic(cabinet);
  scene.add(new T.HemisphereLight(0xfff3ea,0x3a3035,.5));
  const key = new T.DirectionalLight(0xfff4ec,.8);
  key.position.set(3,7,5).multiplyScalar(clawScale);
  scene.add(key);
  const interior = new T.PointLight(0xfff6ec,3.9*cabinetScale**2,5*cabinetScale,2);
  interior.position.set(0,2.98,.45).multiplyScalar(cabinetScale);
  scene.add(interior);
  const cabinetLight = new T.DirectionalLight(0xfff4ea,1.38);
  cabinetLight.position.set(-1.05,3.08,.64).multiplyScalar(cabinetScale);
  cabinetLight.target.position.set(0,.63,0).multiplyScalar(cabinetScale);
  cabinetLight.castShadow = true;
  cabinetLight.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(cabinetLight.shadow.camera,{left:-3.35*clawScale,right:3.35*clawScale,top:2.35*clawScale,bottom:-2.35*clawScale,near:.25,far:6.8*clawScale});
  cabinetLight.shadow.normalBias = .011;
  cabinetLight.shadow.bias = -.0003;
  scene.add(cabinetLight,cabinetLight.target);
  return flap;
}


// The topper bulbs chase slowly; with reduced motion they stay steadily lit.
export function animateCabinet(time,still=false) {
  for (let index=0;index<24;index++) {
    const on = still ? 1 : .55+.45*Math.max(0,Math.cos(time*2.2-index*.52));
    bulbs.setColorAt(index,bulbColor.setRGB(1,.9,.78).multiplyScalar(.55+.6*on));
  }
  bulbs.instanceColor.needsUpdate = true;
}
