import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {machine as m,cabinetScale,trayPanels} from '../content/machines/bridge-box.js';

export const metal = new T.MeshStandardMaterial({color:0xadb6b6,metalness:.88,roughness:.29});
const enamel = new T.MeshStandardMaterial({color:0xded9c7,metalness:.17,roughness:.39});
const graphite = new T.MeshStandardMaterial({color:0x2b3334,metalness:.44,roughness:.48});
const rubber = new T.MeshStandardMaterial({color:0x141716,roughness:.85});
const amber = new T.MeshStandardMaterial({color:0xbb8a3a,metalness:.44,roughness:.42});
const lamp = new T.MeshBasicMaterial({color:0xfff0d4});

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
  gradient.addColorStop(0,light?'#f9efdc':'#343b39');
  gradient.addColorStop(1,light?'#dfcba8':'#141918');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,1024,144);
  ctx.strokeStyle = light?'#836845':'#777c6e';
  ctx.lineWidth = 3;
  ctx.strokeRect(11,11,1002,122);
  ctx.textAlign = 'center';
  ctx.fillStyle = light?'#262b29':'#f5e6c7';
  ctx.font = 'bold 66px sans-serif';
  ctx.fillText(text,512,95);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const panel = new T.Mesh(new T.PlaneGeometry(...size),new T.MeshBasicMaterial({map}));
  panel.position.set(...position);
  parent.add(panel);
}

function fastener(parent,x,y,z) {
  const head = cylinder(parent,.027,.012,[x,y,z],metal,16);
  head.rotation.x = Math.PI/2;
  block(parent,[.034,.005,.003],[x,y,z+.006],graphite).rotation.z = Math.PI/4;
}

function floor(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4c5453';
  ctx.fillRect(0,0,256,256);
  for (let i=0;i<4300;i++) {
    ctx.fillStyle = i%3 ? '#64696822' : '#14181926';
    ctx.fillRect((i*199)%256,(i*i*13+i*37)%256,1+(i%3),1+(i%2));
  }
  ctx.strokeStyle = '#242b2a';
  ctx.lineWidth = 3;
  ctx.strokeRect(0,0,256,256);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(18,18);
  map.anisotropy = 8;
  const ground = new T.Mesh(new T.PlaneGeometry(27,27),new T.MeshStandardMaterial({map,roughness:.77}));
  ground.rotation.x = -Math.PI/2;
  scene.add(ground);
  const canvasShadow = document.createElement('canvas');
  canvasShadow.width = canvasShadow.height = 96;
  const shadowCtx = canvasShadow.getContext('2d');
  const shadow = shadowCtx.createRadialGradient(48,48,12,48,48,47);
  shadow.addColorStop(0,'#000c');
  shadow.addColorStop(1,'#0000');
  shadowCtx.fillStyle = shadow;
  shadowCtx.fillRect(0,0,96,96);
  const contact = new T.Mesh(new T.PlaneGeometry(6.5,4.6),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvasShadow),transparent:true,depthWrite:false}));
  contact.rotation.x = -Math.PI/2;
  contact.position.y = .008;
  contact.scale.setScalar(cabinetScale);
  scene.add(contact);
}

export function makeCabinet(scene) {
  floor(scene);
  scene.fog = new T.FogExp2(0x272e2e,.072);
  const cabinet = new T.Group();
  cabinet.scale.setScalar(cabinetScale);
  scene.add(cabinet);
  for (const z of [-1.37,1.37]) block(cabinet,[4.04,.44,.13],[0,.29,z],enamel,.04);
  for (const x of [-1.94,1.94]) block(cabinet,[.16,.44,2.62],[x,.29,0],enamel,.04);
  block(cabinet,[.052,.37,1.20],[m.chute.edgeX,.29,.65],rubber,.007);
  block(cabinet,[1.10,.37,.052],[-1.31,.29,m.chute.edgeZ],rubber,.007);
  block(cabinet,[4.06,.12,2.86],[0,.10,0],graphite,.038);
  block(cabinet,[3.99,.09,.16],[0,.53,1.30],metal,.025);
  block(cabinet,[3.99,.09,.16],[0,.53,-1.30],metal,.025);
  for (const x of [-1.94,1.94]) block(cabinet,[.13,.09,2.54],[x,.53,0],metal,.023);
  for (const z of [-1.29,1.29]) block(cabinet,[4.04,.28,.18],[0,3.23,z],graphite,.05);
  for (const x of [-1.93,1.93]) block(cabinet,[.18,.28,2.5],[x,3.23,0],graphite,.05);
  block(cabinet,[3.89,.203,.06],[0,3.235,1.385],enamel,.018);
  sign(cabinet,'CRANE STATION',[2.76,.17],[0,3.235,1.418],true);
  block(cabinet,[3.76,.035,.06],[0,3.063,1.25],lamp,.008);
  block(cabinet,[3.76,.035,.06],[0,3.063,-1.25],lamp,.008);
  block(cabinet,[1.15,.27,.085],[-1.3,.29,1.433],rubber,.035);
  block(cabinet,[.98,.168,.045],[-1.3,.30,1.481],graphite,.016);
  sign(cabinet,'PRIZE OUT',[.78,.103],[-1.3,.30,1.507]);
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
    fastener(cabinet,x,3.23,1.421);
    fastener(cabinet,x,.46,1.432);
  }
  const glass = new T.MeshPhysicalMaterial({color:0xd0edeb,metalness:.1,roughness:.095,transparent:true,opacity:.14,depthWrite:false,side:T.FrontSide,envMapIntensity:1.18});
  for (const x of [-1.92,1.92]) {
    const pane = new T.Mesh(new T.PlaneGeometry(2.52,2.48),glass);
    pane.position.set(x,1.81,0);
    pane.rotation.y = Math.sign(x)*Math.PI/2;
    cabinet.add(pane);
  }
  const front = new T.Mesh(new T.PlaneGeometry(3.84,2.49),glass);
  front.position.set(0,1.81,1.273);
  cabinet.add(front);
  const back = new T.Mesh(new T.PlaneGeometry(3.8,2.46),new T.MeshStandardMaterial({color:0x62706e,roughness:.47,metalness:.38,side:T.DoubleSide}));
  back.position.set(0,1.81,-1.266);
  cabinet.add(back);
  for (const z of m.rods) {
    const rod = cylinder(cabinet,.054,m.rodLength,[m.rodCenterX,m.rodHeight,z/cabinetScale],metal);
    rod.rotation.z = Math.PI/2;
    const collar = cylinder(cabinet,.072,.055,[m.rodCenterX-m.rodLength/2+.03,m.rodHeight,z/cabinetScale],graphite);
    collar.rotation.z = Math.PI/2;
  }
  block(cabinet,[.10,.53,.76],[1.82,.86,0],metal,.013);
  for (const {minX,maxX,minZ,maxZ} of trayPanels) {
    block(cabinet,[maxX-minX,.076,maxZ-minZ],[(maxX+minX)/2,m.trayHeight-.038,(maxZ+minZ)/2],graphite);
  }
  block(cabinet,[.026,.016,1.19],[m.chute.edgeX+.017,m.trayHeight+.005,.655],amber,.006);
  block(cabinet,[1.10,.016,.026],[-1.31,m.trayHeight+.005,m.chute.edgeZ-.017],amber,.006);
  block(cabinet,[1.10,.025,1.19],[-1.31,.085,.655],rubber);
  scene.add(new T.HemisphereLight(0xe8f2ef,0x756a59,1.65));
  const key = new T.DirectionalLight(0xffeddb,1.8);
  key.position.set(3,7,5);
  scene.add(key);
  const interior = new T.PointLight(0xfff0d6,5.4*cabinetScale**2,5*cabinetScale,2);
  interior.position.set(0,2.98,.45).multiplyScalar(cabinetScale);
  scene.add(interior);
}

