import * as T from 'three';
import {softwareRendering} from './device.js';

function cylinder(parent,material,top,bottom,height,y,sides=40) {
  const mesh = new T.Mesh(new T.CylinderGeometry(top,bottom,height,sides),material);
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

function metalGrain() {
  const canvas=document.createElement('canvas');
  canvas.width=128;
  canvas.height=96;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#a6acb0';
  ctx.fillRect(0,0,128,96);
  for (let row=0;row<96;row++) {
    ctx.fillStyle=row%3===0 ? '#eff7fc29' : '#4b59661c';
    ctx.fillRect((row*43)%22,row,128,1);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function makeJoystick(button) {
  const mount = button.querySelector('.stick-hardware');
  // A second WebGL canvas is too costly when the CPU draws it; the CSS stick stays.
  if (softwareRendering) return ()=>{};
  let renderer;
  try {
    renderer = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  } catch {
    return ()=>{};
  }
  renderer.setPixelRatio(Math.min(1.85,devicePixelRatio));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.setClearColor(0,0);
  const scene=new T.Scene();
  const halfHeight=1.17;
  const camera=new T.OrthographicCamera(-1.42,1.42,halfHeight,-halfHeight,.1,20);
  camera.position.set(0,2.65,4.65);
  camera.lookAt(0,.60,0);

  const reflector=new T.Scene();
  reflector.background=new T.Color(.42,.47,.52);
  const panelGeometry=new T.PlaneGeometry(4,2);
  for (const [x,y,z,color] of [[-3,4,3,new T.Color(3.1,3,2.8)],[2,3,-3,new T.Color(1.65,2,2.5)]]) {
    const card=new T.Mesh(panelGeometry,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    card.position.set(x,y,z);
    card.lookAt(0,.5,0);
    reflector.add(card);
  }
  const pmrem=new T.PMREMGenerator(renderer);
  const reflection=pmrem.fromScene(reflector,.06);
  scene.environment=reflection.texture;
  pmrem.dispose();
  panelGeometry.dispose();
  reflector.traverse(object=>object.material?.dispose());

  const base=new T.Group(), pivot=new T.Group();
  scene.add(base,pivot);
  const plate=new T.MeshStandardMaterial({map:metalGrain(),metalness:.70,roughness:.4});
  const polished=new T.MeshStandardMaterial({color:0xbcc5cf,metalness:.86,roughness:.19});
  const boot=new T.MeshStandardMaterial({color:0x1c2227,roughness:.90,metalness:.01});
  const shell=new T.MeshPhysicalMaterial({color:0x8e151e,roughness:.21,clearcoat:.78,clearcoatRoughness:.16});
  const slot=new T.MeshStandardMaterial({color:0x10151a,roughness:.7});
  cylinder(base,boot,.89,.91,.115,.064,48);
  cylinder(base,plate,.86,.89,.086,.15,48);
  for (const x of [-.54,.54]) for (const z of [-.33,.33]) {
    const screw=cylinder(base,polished,.059,.062,.029,.208,12);
    screw.position.set(x,.208,z);
    const cut=new T.Mesh(new T.BoxGeometry(.087,.006,.011),slot);
    cut.position.set(x,.224,z);
    cut.rotation.y=(x>0 ? 1 : -1)*.48;
    base.add(cut);
  }
  cylinder(base,boot,.32,.40,.105,.229);
  cylinder(base,boot,.255,.32,.096,.315);
  cylinder(base,boot,.19,.25,.083,.385);
  pivot.position.y=.369;
  cylinder(pivot,polished,.089,.111,.66,.31,24);
  cylinder(pivot,polished,.155,.155,.058,.096,28);
  cylinder(pivot,polished,.133,.104,.067,.60,24);
  const knob=new T.Mesh(new T.SphereGeometry(.35,36,24),shell);
  knob.position.y=.93;
  pivot.add(knob);
  scene.add(new T.HemisphereLight(0xe5f1fc,0x62717d,1));
  const light=new T.DirectionalLight(0xfff2e5,2.8);
  light.position.set(-2,4,3);
  scene.add(light);

  const screen=renderer.domElement;
  screen.setAttribute('aria-hidden','true');
  mount.append(screen);
  button.classList.add('has-hardware');
  let targetX=0,targetZ=0,queued=0;
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  function render() {
    queued=0;
    const blend=reduceMotion.matches || button.classList.contains('held') ? 1 : .32;
    pivot.rotation.x+= (targetX-pivot.rotation.x)*blend;
    pivot.rotation.z+= (targetZ-pivot.rotation.z)*blend;
    renderer.render(scene,camera);
    if (Math.abs(targetX-pivot.rotation.x)+Math.abs(targetZ-pivot.rotation.z)>.003) queue();
  }
  function queue() {
    if (!queued) queued=requestAnimationFrame(render);
  }
  new ResizeObserver(()=>{
    const width=mount.clientWidth, height=mount.clientHeight;
    if (!width || !height) return;
    camera.left=-halfHeight*width/height;
    camera.right=-camera.left;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    queue();
  }).observe(mount);
  return (x,z)=>{
    targetX=z*.49;
    targetZ=-x*.53;
    queue();
  };
}
