import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {cabinetScale} from '../content/machines/bridge-box.js';
import {mergeStatic} from './merge-static.js';

// A quiet 인형뽑기방 after dark: tiled floor, a dim back wall and a row of other
// machines glowing softly behind the one being played.
const glows = [];

function tiles() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1d1a1d';
  ctx.fillRect(0,0,256,256);
  for (const [x,y,tone] of [[0,0,'#353036'],[128,0,'#302b31'],[0,128,'#2f2a30'],[128,128,'#363137']]) {
    ctx.fillStyle = tone;
    ctx.fillRect(x+3,y+3,122,122);
  }
  for (let i=0;i<2600;i++) {
    ctx.fillStyle = i%3 ? '#ffffff08' : '#00000014';
    ctx.fillRect((i*199)%256,(i*i*13+i*37)%256,1+(i%2),1);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(16,16);
  map.anisotropy = 8;
  return map;
}

function box(parent,size,position,material,radius=.03) {
  const mesh = new T.Mesh(new RoundedBoxGeometry(...size,2,radius),material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function neighbour(scene,x,z,body,light) {
  const group = new T.Group();
  group.position.set(x,0,z);
  group.scale.setScalar(cabinetScale);
  scene.add(group);
  const shell = new T.MeshStandardMaterial({color:body,roughness:.55,metalness:.05});
  const frame = new T.MeshStandardMaterial({color:0x6e6a6c,roughness:.4,metalness:.7});
  const inside = new T.MeshBasicMaterial({color:new T.Color(light).multiplyScalar(.2)});
  const strip = new T.MeshBasicMaterial({color:new T.Color(light).multiplyScalar(.6)});
  box(group,[4.04,.56,2.8],[0,.28,0],shell,.05);
  box(group,[3.8,2.5,2.5],[0,1.83,0],inside,.02);
  for (const px of [-1.94,1.94]) box(group,[.1,2.6,.1],[px,1.83,1.27],frame,.02);
  box(group,[4.04,.3,2.7],[0,3.23,0],shell,.05);
  box(group,[2.6,.5,.2],[0,3.64,1.1],strip,.08);
  box(group,[3.76,.035,.06],[0,.58,1.33],strip,.01);
  mergeStatic(group);
  glows.push({material:strip,base:strip.color.clone(),phase:x*.37});
}

export function makeRoom(scene) {
  scene.fog = new T.Fog(0x161316,24,52);
  const ground = new T.Mesh(new T.PlaneGeometry(70,70),
    new T.MeshStandardMaterial({map:tiles(),roughness:.38,metalness:.1,envMapIntensity:.6}));
  ground.rotation.x = -Math.PI/2;
  ground.receiveShadow = true;
  scene.add(ground);
  const wall = new T.Mesh(new T.PlaneGeometry(70,18),new T.MeshStandardMaterial({color:0x221d22,roughness:.9}));
  wall.position.set(0,9,-26);
  scene.add(wall);
  // A thin warm cove light along the wall, the only decoration the room needs.
  const cove = new T.Mesh(new T.BoxGeometry(70,.06,.06),new T.MeshBasicMaterial({color:0x7d5f5c}));
  cove.position.set(0,8.6,-25.9);
  scene.add(cove);
  neighbour(scene,-13,-17,0x8f9a96,0x9fd6c4);
  neighbour(scene,13,-17,0x99929f,0xbcaee6);
  neighbour(scene,-26,-19,0x9d948c,0xe9c39b);
  neighbour(scene,26,-19,0x8e959e,0xa9c5e8);
}

// Neighbouring machines breathe their marquee lights slowly, out of step.
export function animateRoom(time) {
  for (const {material,base,phase} of glows) {
    material.color.copy(base).multiplyScalar(.78+.22*Math.sin(time*.9+phase));
  }
}
