import * as T from 'three';
import {block,metal} from '../../src/models.js';
import {clawProfile as profile,fingerProfile,bladeCurve,BLADE_SEGMENTS} from './three-finger-profile.js';

const black = new T.MeshStandardMaterial({color:0x16191c,metalness:.47,roughness:.32});
const chrome = new T.MeshStandardMaterial({color:0xc9d0d2,metalness:1,roughness:.16});
const zinc = new T.MeshStandardMaterial({color:0xb69242,metalness:.83,roughness:.24});
const cobalt = new T.MeshStandardMaterial({color:0x19537d,metalness:.79,roughness:.31});
const sleeve = new T.MeshStandardMaterial({color:0x666b6b,metalness:.43,roughness:.57});
const rubber = new T.MeshStandardMaterial({color:0x171717,roughness:.8});
const up = new T.Vector3(0,1,0);
const along = new T.Vector3();

function tube(parent, radius, length, position, material, sides=20) {
  const mesh = new T.Mesh(new T.CylinderGeometry(radius,radius,length,sides),material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function segment(mesh,a,b) {
  along.copy(b).sub(a);
  mesh.position.copy(a).lerp(b,.5);
  mesh.scale.y = along.length();
  mesh.quaternion.setFromUnitVectors(up,along.normalize());
}

function coil(parent) {
  const points = [];
  for (let i=0;i<=240;i++) {
    const t=i/240;
    const a=t*Math.PI*20;
    points.push(new T.Vector3(-.118-.20*Math.sin(t*Math.PI)+.028*Math.cos(a),.13-.31*Math.sin(t*Math.PI)+.055*t,.083+.028*Math.sin(a)));
  }
  const coil = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),150,.008,5,false),sleeve);
  parent.add(coil);
  return coil;
}

export function makeClaw(scene) {
  const rail = new T.Group();
  const carriage = new T.Group();
  const spindle = new T.Group();
  const lines = Array.from({length:12},()=>tube(scene,.009,1,[0,0,0],rubber,9));
  const railCable = Array.from({length:16},()=>tube(scene,.017,1,[0,0,0],rubber,9));
  for (const z of [-.125,.125]) tube(rail,.027,3.73,[0,.035,z],chrome).rotation.z=Math.PI/2;
  for (const x of [-1.83,1.83]) {
    block(rail,[.13,.145,.39],[x,.018,0],metal,.018);
    for (const z of [-.125,.125]) tube(rail,.051,.045,[x,.035,z],black).rotation.z=Math.PI/2;
  }

  block(carriage,[.37,.15,.30],[0,.057,-.032],black,.016);
  block(carriage,[.395,.022,.37],[0,.142,0],metal,.007);
  block(carriage,[.024,.12,.355],[-.187,.063,0],metal,.009);
  block(carriage,[.024,.12,.355],[.187,.063,0],metal,.009);
  for (const x of [-.12,.12]) {
    for (const z of [-.153,.153]) tube(carriage,.018,.015,[x,.157,z],chrome,12);
  }
  tube(carriage,.052,.031,[0,-.02,0],rubber);
  const bracket = new T.Group(), drum = new T.Group();
  bracket.position.set(0,.047,.132);
  bracket.rotation.z = Math.PI/2;
  carriage.add(bracket);
  bracket.add(drum);
  tube(drum,.045,.158,[0,0,0],rubber,18);
  for (const y of [-.082,.082]) tube(drum,.060,.013,[0,y,0],chrome);
  block(drum,[.028,.151,.014],[.046,0,0],zinc,.005);

  tube(spindle,.089,.265,[0,.055,0],chrome);
  tube(spindle,.106,.066,[0,.11,0],zinc);
  tube(spindle,.111,.042,[0,-.037,0],cobalt);
  tube(spindle,.095,.067,[0,-.091,0],zinc);
  const slider = new T.Group();
  spindle.add(slider);
  tube(slider,.037,.181,[0,-.174,0],chrome);
  tube(slider,.088,.042,[0,-.241,0],chrome);
  tube(spindle,.027,.047,[0,.171,0],black);
  const springSleeve = coil(spindle);
  const links = profile.angles.map(()=>block(scene,[.035,1,.046],[0,0,0],cobalt,.008));

  const fingers = profile.angles.map(angle => {
    const root = new T.Group();
    const {points,axis} = fingerProfile(angle);
    const curve = bladeCurve(points);
    const finger = new T.Mesh(new T.TubeGeometry(curve,BLADE_SEGMENTS,profile.bladeRadius,10,false),chrome);
    root.add(finger);
    const bolt = tube(root,.045,.085,[0,0,0],zinc,16);
    bolt.quaternion.setFromUnitVectors(up,new T.Vector3().copy(axis));
    const end = points.at(-1), before = points.at(-2);
    const cap = new T.Mesh(new T.SphereGeometry(profile.padRadius,12,8),rubber);
    cap.position.copy(end);
    cap.quaternion.setFromUnitVectors(up,new T.Vector3().copy(end).sub(before).normalize());
    root.add(cap);
    scene.add(root);
    return root;
  });

  const a = new T.Vector3(), b = new T.Vector3();
  const localRotation = new T.Quaternion(), relative = new T.Quaternion(), axis = new T.Vector3();
  function updateCable(anchor,attachment,length) {
    const span = anchor.distanceTo(attachment);
    const excess = Math.max(0,length-span);
    const droop = Math.min(.32,Math.sqrt(excess*Math.max(.1,span)*.48));
    drum.rotation.y = length/.046;
    springSleeve.scale.y = 1+Math.min(.28,excess*.90);
    springSleeve.scale.x = 1+Math.min(.21,droop*.70);
    const sample = (out,t) => {
      out.copy(anchor).lerp(attachment,t);
      out.x -= droop*Math.sin(Math.PI*t);
    };
    a.copy(anchor);
    lines.forEach((line,i)=>{
      sample(b,(i+1)/lines.length);
      segment(line,a,b);
      a.copy(b);
    });
    const fixedX = -rail.scale.x*1.80;
    a.set(fixedX,anchor.y+.035,anchor.z-.23);
    railCable.forEach((line,i)=>{
      const t=(i+1)/railCable.length;
      const arc=Math.sin(Math.PI*t);
      b.set(T.MathUtils.lerp(fixedX,anchor.x,t),anchor.y+.035-arc*(.09+.045*(anchor.x-fixedX)),anchor.z-.23+.06*t-.19*arc);
      segment(line,a,b);
      a.copy(b);
    });
  }
  function updateLinkage() {
    localRotation.copy(spindle.quaternion).invert();
    let angle = 0;
    fingers.forEach((finger,i)=>{
      relative.multiplyQuaternions(localRotation,finger.quaternion);
      axis.copy(fingerProfile(profile.angles[i]).axis);
      angle += 2*Math.atan2(axis.x*relative.x+axis.z*relative.z,relative.w)/fingers.length;
    });
    slider.position.y = -T.MathUtils.clamp((profile.open-angle)/(profile.open-profile.closed),0,1)*.089;
    fingers.forEach((finger,i)=>{
      const {points} = fingerProfile(profile.angles[i]);
      a.set(Math.cos(profile.angles[i])*.084,-.242+slider.position.y,Math.sin(profile.angles[i])*.084)
        .applyQuaternion(spindle.quaternion).add(spindle.position);
      b.copy(points[1]).multiplyScalar(.91).applyQuaternion(finger.quaternion).add(finger.position);
      segment(links[i],a,b);
    });
  }
  scene.add(rail,carriage,spindle);
  return {rail,carriage,spindle,fingers,updateCable,updateLinkage};
}

