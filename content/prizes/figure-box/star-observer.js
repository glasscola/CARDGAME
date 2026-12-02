import * as THREE from 'three';

export const boxSize = [.76, .33, .95];

function label(face) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const background = ctx.createLinearGradient(0, 0, 512, 512);
  background.addColorStop(0, '#32255b');
  background.addColorStop(1, '#111631');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 512, 512);
  for (let i=0;i<6500;i++) {
    ctx.fillStyle = i%3 ? '#ffffff08' : '#0a090f11';
    ctx.fillRect((i*151)%512,(i*i*53+i*21)%512,2,1);
  }
  ctx.strokeStyle = '#d6bcff';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, 476, 476);
  ctx.fillStyle = '#e9dcff';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText('STARLIGHT TOYS', 35, 67);
  if (face === 'back') {
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText('별 관측사', 40, 146);
    ctx.font = '25px sans-serif';
    ['구성품 · 관측사, 망원경, 받침', '받침 홈에 망원경을 끼우고', '별지도를 왼손에 올려 주세요.', 'STAR OBSERVER  /  SO-01'].forEach((line, index) => ctx.fillText(line, 40, 207 + 57 * index));
  } else {
    for (let i = 0; i < 38; i++) {
      const x = 35 + (i * 173) % 439;
      const y = 90 + (i * 89) % 275;
      ctx.fillStyle = i % 3 ? '#9a80c2' : '#e5ffec';
      ctx.fillRect(x, y, i % 3 + 2, i % 3 + 2);
    }
    ctx.translate(256, 230);
    ctx.rotate(-.34);
    ctx.strokeStyle = '#ac8dff';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(0, 0, 162, 69, 0, 0, 2 * Math.PI); ctx.stroke();
    ctx.rotate(.34);
    ctx.fillStyle = '#caffe9';
    ctx.beginPath(); ctx.arc(0, -2, 83, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#4c2d7b';
    ctx.beginPath(); ctx.ellipse(0, 27, 59, 25, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#201a3b';
    ctx.beginPath(); ctx.ellipse(0, -10, 45, 34, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#e4fff2';
    ctx.fillRect(-22, -16, 12, 10); ctx.fillRect(10, -16, 12, 10);
    ctx.resetTransform();
    ctx.fillStyle = '#eeebff';
    ctx.font = 'bold 47px sans-serif';
    ctx.fillText('별 관측사', 39, 421);
    ctx.font = '23px sans-serif';
    ctx.fillText('STAR OBSERVER     SO-01', 41, 461);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return new THREE.MeshStandardMaterial({map: texture, roughness: .76});
}

export function makeBoxDesign() {
  const front = label('front');
  const back = label('back');
  const side = new THREE.MeshStandardMaterial({color: 0x4f4568, roughness: .82});
  const geometry = new THREE.BoxGeometry(...boxSize);
  const materials = [side, side, front, back, front, back];
  return () => new THREE.Mesh(geometry, materials);
}
