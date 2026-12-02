import * as T from 'three';
import {machine as m} from '../content/machines/bridge-box.js';

export const metal = new T.MeshStandardMaterial({color: 0xaaa5cb, metalness: .55, roughness: .33});
const shell = new T.MeshStandardMaterial({color: 0x493681, roughness: .5, metalness: .22});
const dark = new T.MeshStandardMaterial({color: 0x181431, roughness: .85});
const mint = new T.MeshBasicMaterial({color: 0x9af9e0});
const gold = new T.MeshBasicMaterial({color: 0xffdb9d});

export function block(parent, size, position, material) {
  const mesh = new T.Mesh(new T.BoxGeometry(...size), material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function sign(parent, text, size, position) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#211832';
  ctx.fillRect(0, 0, 768, 128);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#bcffe8';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(text, 384, 87);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const panel = new T.Mesh(new T.PlaneGeometry(...size), new T.MeshBasicMaterial({map}));
  panel.position.set(...position);
  parent.add(panel);
}

export function makeCabinet(scene) {
  const cabinet = new T.Group();
  scene.add(cabinet);
  block(cabinet, [4.04,.42,2.85], [0,.26,0], shell);
  block(cabinet, [3.93,.12,2.73], [0,.49,0], metal);
  block(cabinet, [3.91,.31,.17], [0,3.21,1.26], shell);
  block(cabinet, [3.91,.31,.17], [0,3.21,-1.26], shell);
  block(cabinet, [3.65,.035,.055], [0,3.08,1.36], mint);
  sign(cabinet, '✦  STARLIGHT  ✦', [2.74,.23], [0,3.22,1.35]);
  sign(cabinet, 'PRIZE DROP', [1.05,.17], [-1.3,.24,1.433]);
  for (const x of [-1.91,1.91]) {
    for (const z of [-1.26,1.26]) {
      block(cabinet,[.09,2.63,.09],[x,1.81,z],metal);
      block(cabinet,[.038,2.35,.04],[x,1.77,z+.044],mint);
    }
    block(cabinet,[.08,.05,2.57],[x,3.03,0],metal);
  }
  const glass = new T.MeshBasicMaterial({color:0xb5aaff, transparent:true, opacity:.085, depthWrite:false, side:T.DoubleSide});
  for (const x of [-1.91,1.91]) block(cabinet,[.02,2.51,2.48],[x,1.8,0],glass);
  block(cabinet,[3.79,2.51,.02],[0,1.8,-1.27],glass);
  for (const z of m.rods) {
    const rod = new T.Mesh(new T.CylinderGeometry(.054,.054,m.rodLength,18),metal);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(m.rodCenterX,m.rodHeight,z);
    cabinet.add(rod);
  }
  block(cabinet,[3.67,.035,2.5],[0,m.trayHeight-.04,0],dark);
  block(cabinet,[.93,.018,.92],[m.chute.x,m.trayHeight-.015,m.chute.z],gold);
  block(cabinet,[.82,.02,.81],[m.chute.x,m.trayHeight-.005,m.chute.z],dark);
  const grid = new T.GridHelper(18,36,0x534470,0x342946);
  scene.add(grid);
  const ambient = new T.HemisphereLight(0xe0d5ff,0x534762,2.15);
  scene.add(ambient);
  const key = new T.DirectionalLight(0xffe7f4,2.4);
  key.position.set(3,8,5);
  scene.add(key);
  const rim = new T.DirectionalLight(0xa1ffe3,1.6);
  rim.position.set(-5,4,-3);
  scene.add(rim);
}
