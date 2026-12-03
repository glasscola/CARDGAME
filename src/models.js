import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {machine as m,cabinetScale,clawScale,trayPanels,chuteGuards,returnRamp,enclosure} from '../content/machines/bridge-box.js';

export const metal = new T.MeshStandardMaterial({color:0xadb6b6,metalness:.88,roughness:.29});
const enamel = new T.MeshStandardMaterial({color:0xf5fbff,metalness:.08,roughness:.34});
const graphite = new T.MeshStandardMaterial({color:0x38516b,metalness:.31,roughness:.44});
const rubber = new T.MeshStandardMaterial({color:0x141716,roughness:.85});
const trim = new T.MeshStandardMaterial({color:0x82bacb,metalness:.42,roughness:.32});
const tray = new T.MeshStandardMaterial({color:0xcddfea,roughness:.77});
const lamp = new T.MeshBasicMaterial({color:0xe1faff});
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
  gradient.addColorStop(0,light?'#f4feff':'#354e68');
  gradient.addColorStop(1,light?'#d5eff6':'#203b56');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,1024,144);
  ctx.strokeStyle = light?'#81aab9':'#9abdcf';
  ctx.lineWidth = 3;
  ctx.strokeRect(11,11,1002,122);
  ctx.textAlign = 'center';
  ctx.fillStyle = light?'#193e58':'#effdff';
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
  ctx.fillStyle = '#a3b9c9';
  ctx.fillRect(0,0,256,256);
  for (let i=0;i<4300;i++) {
    ctx.fillStyle = i%3 ? '#f7fcff23' : '#4460801b';
    ctx.fillRect((i*199)%256,(i*i*13+i*37)%256,1+(i%3),1+(i%2));
  }
  ctx.strokeStyle = '#819caf';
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
  shadow.addColorStop(0,'#23445a77');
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
  scene.fog = new T.Fog(0xb8d5e8,25,60);
  const cabinet = new T.Group();
  cabinet.scale.setScalar(cabinetScale);
  scene.add(cabinet);
  block(cabinet,[4.04,.44,.13],[0,.29,-1.37],enamel,.04);
  const opening = returnRamp.opening;
  const leftEdge = opening.center-opening.width/2, rightEdge = opening.center+opening.width/2;
  for (const [left,right] of [[-2.02,leftEdge],[rightEdge,2.02]]) {
    block(cabinet,[right-left,.44,.13],[(left+right)/2,.29,1.37],enamel,.021);
  }
  for (const x of [-1.94,1.94]) block(cabinet,[.16,.44,2.62],[x,.29,0],enamel,.04);
  block(cabinet,[.052,.37,1.20],[m.chute.edgeX,.29,.65],rubber,.007);
  block(cabinet,[1.10,.37,.052],[-1.31,.29,m.chute.edgeZ],rubber,.007);
  block(cabinet,[4.06,.12,2.86],[0,.10,0],graphite,.038);
  block(cabinet,[3.99,.09,.16],[0,.53,1.30],metal,.025);
  block(cabinet,[3.56,.027,.022],[0,.425,1.445],trim,.006);
  block(cabinet,[3.99,.09,.16],[0,.53,-1.30],metal,.025);
  for (const x of [-1.94,1.94]) block(cabinet,[.13,.09,2.54],[x,.53,0],metal,.023);
  for (const z of [-1.29,1.29]) block(cabinet,[4.04,.28,.18],[0,3.23,z],enamel,.05);
  for (const x of [-1.93,1.93]) block(cabinet,[.18,.28,2.5],[x,3.23,0],enamel,.05);
  block(cabinet,[3.89,.203,.06],[0,3.235,1.385],enamel,.018);
  sign(cabinet,'CRANE STATION',[2.76,.17],[0,3.235,1.418],true);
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
  const back = new T.Mesh(new T.PlaneGeometry(2*enclosure.sideX,paneHeight),new T.MeshStandardMaterial({color:0xd7e8f0,roughness:.62,metalness:.06,side:T.DoubleSide}));
  back.position.set(0,paneY,enclosure.backZ);
  cabinet.add(back);
  const ceiling = new T.Mesh(new T.PlaneGeometry(2*enclosure.sideX,enclosure.frontZ-enclosure.backZ),
    new T.MeshStandardMaterial({color:0xdce6ec,roughness:.7,side:T.BackSide}));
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
  scene.add(new T.HemisphereLight(0xf4fbff,0x869cb2,.73));
  const key = new T.DirectionalLight(0xf8fcff,1.18);
  key.position.set(3,7,5).multiplyScalar(clawScale);
  scene.add(key);
  const interior = new T.PointLight(0xecfaff,3.9*cabinetScale**2,5*cabinetScale,2);
  interior.position.set(0,2.98,.45).multiplyScalar(cabinetScale);
  scene.add(interior);
  const cabinetLight = new T.DirectionalLight(0xe8f8ff,1.38);
  cabinetLight.position.set(-1.05,3.08,.64).multiplyScalar(cabinetScale);
  cabinetLight.target.position.set(0,.63,0).multiplyScalar(cabinetScale);
  cabinetLight.castShadow = true;
  cabinetLight.shadow.mapSize.set(768,768);
  Object.assign(cabinetLight.shadow.camera,{left:-3.35*clawScale,right:3.35*clawScale,top:2.35*clawScale,bottom:-2.35*clawScale,near:.25,far:6.8*clawScale});
  cabinetLight.shadow.normalBias = .011;
  cabinetLight.shadow.bias = -.0003;
  scene.add(cabinetLight,cabinetLight.target);
  return flap;
}

