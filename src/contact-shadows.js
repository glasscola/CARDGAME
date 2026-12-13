import * as T from 'three';
import {machine,cabinetScale} from '../content/machines/bridge-box.js';

// One soft dark disc under each prize. They are drawn as one instanced mesh: a separate
// mesh per prize cost a draw call each. The instance colour carries each disc's opacity.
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
  const material = new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  material.onBeforeCompile = shader => {
    // Use the instance colour as opacity instead of tint.
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>','diffuseColor.a *= vColor.r;');
  };
  material.customProgramCacheKey = () => 'contact-shadow-opacity';
  const discs = new T.InstancedMesh(new T.PlaneGeometry(1,1),material,count);
  discs.instanceMatrix.setUsage(T.DynamicDrawUsage);
  discs.frustumCulled = false;
  const fade = new T.Color();
  for (let i=0;i<count;i++) discs.setColorAt(i,fade.setScalar(0));
  discs.instanceColor.setUsage(T.DynamicDrawUsage);
  scene.add(discs);
  const floorY = machine.trayHeight*cabinetScale;
  const normal = new T.Vector3(0,0,1), floorUp = new T.Vector3(0,1,0);
  const direction = new T.Vector3(), position = new T.Vector3(), size = new T.Vector3();
  const turn = new T.Quaternion(), orient = new T.Quaternion().setFromUnitVectors(normal,floorUp);
  const place = new T.Matrix4();
  return (prizes)=>{
    let shown = 0;
    for (let index=0;index<prizes.length && index<count;index++) {
      const prize = prizes[index];
      const {x,y,z} = prize.position;
      const overChute = x<machine.chute.edgeX*cabinetScale && z>machine.chute.edgeZ*cabinetScale;
      const height = Math.max(0,y-floorY-.18);
      if (!prize.visible || overChute || height>=.62) continue;
      position.set(x,floorY+.003+index*.00005,z);
      direction.set(0,1,0).applyQuaternion(prize.quaternion);
      turn.setFromAxisAngle(floorUp,Math.atan2(direction.x,direction.z)).multiply(orient);
      size.set(.79*prize.scale.x+height*.22,1.17*prize.scale.x+height*.22,1);
      discs.setMatrixAt(shown,place.compose(position,turn,size));
      discs.setColorAt(shown,fade.setScalar(.68*(1-height/.62)));
      shown++;
    }
    discs.count = shown;
    discs.visible = shown>0;
    discs.instanceMatrix.needsUpdate = true;
    discs.instanceColor.needsUpdate = true;
  };
}
