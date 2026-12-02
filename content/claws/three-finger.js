import * as T from 'three';
import {block,metal} from '../../src/models.js';
import {clawProfile as profile,fingerProfile} from './three-finger-profile.js';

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
  parent.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),150,.008,5,false),sleeve));
}

export function makeClaw(scene) {
  const rail = new T.Group();
  const carriage = new T.Group();
  const spindle = new T.Group();
  const lines = [tube(scene,.009,1,[0,0,0],rubber,9),tube(scene,.009,1,[0,0,0],rubber,9)];
  for (const z of [-.125,.125]) tube(rail,.027,3.73,[0,.035,z],chrome).rotation.z=Math.PI/2;
  for (const x of [-1.83,1.83]) {
    block(rail,[.13,.145,.39],[x,.018,0],metal,.018);
    for (const z of [-.125,.125]) tube(rail,.051,.045,[x,.035,z],black).rotation.z=Math.PI/2;
  }

  block(carriage,[.37,.15,.36],[0,.057,0],black,.016);
  block(carriage,[.395,.022,.37],[0,.142,0],metal,.007);
  block(carriage,[.024,.12,.355],[-.187,.063,0],metal,.009);
  block(carriage,[.024,.12,.355],[.187,.063,0],metal,.009);
  for (const x of [-.12,.12]) {
    for (const z of [-.153,.153]) tube(carriage,.018,.015,[x,.157,z],chrome,12);
  }
  tube(carriage,.052,.031,[0,-.02,0],rubber);

  tube(spindle,.089,.265,[0,.055,0],chrome);
  tube(spindle,.106,.066,[0,.11,0],zinc);
  tube(spindle,.111,.042,[0,-.037,0],cobalt);
  tube(spindle,.095,.067,[0,-.091,0],zinc);
  tube(spindle,.037,.181,[0,-.174,0],chrome);
  tube(spindle,.088,.042,[0,-.241,0],chrome);
  tube(spindle,.027,.047,[0,.171,0],black);
  coil(spindle);
  for (const a of profile.angles) {
    const x=Math.cos(a), z=Math.sin(a);
    const link=block(spindle,[.035,.178,.046],[x*.109,-.167,z*.109],cobalt,.008);
    along.set(x*.067,-.134,z*.067).normalize();
    link.quaternion.setFromUnitVectors(up,along);
  }

  const fingers = profile.angles.map(angle => {
    const root = new T.Group();
    const {points,axis} = fingerProfile(angle);
    const curve = new T.CatmullRomCurve3(points.map(p=>new T.Vector3().copy(p)));
    const finger = new T.Mesh(new T.TubeGeometry(curve,28,profile.bladeRadius*.84,10,false),chrome);
    root.add(finger);
    const bolt = tube(root,.045,.085,[0,0,0],zinc,16);
    bolt.quaternion.setFromUnitVectors(up,new T.Vector3().copy(axis));
    const end = points.at(-1), before = points.at(-2);
    const cap = new T.Mesh(new T.CapsuleGeometry(profile.padRadius*.91,.045,4,10),rubber);
    cap.position.copy(end);
    cap.quaternion.setFromUnitVectors(up,new T.Vector3().copy(end).sub(before).normalize());
    root.add(cap);
    scene.add(root);
    return root;
  });

  const sag = new T.Vector3();
  function updateCable(anchor,attachment,length) {
    const span = anchor.distanceTo(attachment);
    const excess = Math.max(0,length-span);
    sag.copy(anchor).lerp(attachment,.5);
    sag.x -= Math.min(.27,Math.sqrt(excess*Math.max(.1,span)*.45));
    segment(lines[0],anchor,sag);
    segment(lines[1],sag,attachment);
  }
  scene.add(rail,carriage,spindle);
  return {rail,carriage,spindle,fingers,updateCable};
}

