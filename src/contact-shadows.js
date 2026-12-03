import * as T from 'three';
import {machine,cabinetScale} from '../content/machines/bridge-box.js';

export function makeContactShadows(scene,count) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32,32,4,32,32,31);
  gradient.addColorStop(0,'rgba(26,44,58,.78)');
  gradient.addColorStop(.5,'rgba(26,44,58,.36)');
  gradient.addColorStop(1,'rgba(26,44,58,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,64,64);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const geometry = new T.PlaneGeometry(1,1);
  const floorY = machine.trayHeight*cabinetScale;
  const shadows = Array.from({length:count},()=>{
    const mesh = new T.Mesh(geometry,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    scene.add(mesh);
    return mesh;
  });
  const normal = new T.Vector3(0,0,1), floorUp = new T.Vector3(0,1,0);
  const axis = new T.Vector3(), direction = new T.Vector3();
  const orient = new T.Quaternion().setFromUnitVectors(normal,floorUp);
  return (prizes)=>{
    shadows.forEach((mesh,index)=>{
      const prize=prizes[index];
      if (!prize) {mesh.visible=false;return;}
      const {x,y,z} = prize.position;
      const overChute = x<machine.chute.edgeX*cabinetScale && z>machine.chute.edgeZ*cabinetScale;
      const height = Math.max(0,y-floorY-.18);
      mesh.visible = prize.visible && !overChute && height<.62;
      if (!mesh.visible) return;
      mesh.position.set(x,floorY+.003+index*.00005,z);
      direction.set(0,1,0).applyQuaternion(prize.quaternion);
      mesh.quaternion.setFromAxisAngle(axis.copy(floorUp),Math.atan2(direction.x,direction.z)).multiply(orient);
      mesh.scale.set(.79*prize.scale.x+height*.22,1.17*prize.scale.x+height*.22,1);
      mesh.material.opacity = .68*(1-height/.62);
    });
  };
}
