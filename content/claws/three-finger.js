import * as T from 'three';
import {block,metal} from '../../src/models.js';
import {railLength} from '../machines/bridge-box.js';
import {flexibleTube} from './flexible-tube.js';
import {clawProfile as profile,fingerProfile,bladeCurve,BLADE_SEGMENTS,jawAngle,closedFraction} from './three-finger-profile.js';

const black = new T.MeshStandardMaterial({color:0x16191c,metalness:.47,roughness:.32});
const chrome = new T.MeshStandardMaterial({color:0xc9d0d2,metalness:1,roughness:.16});
const bladeSteel = new T.MeshStandardMaterial({color:0x77868e,metalness:.94,roughness:.21});
const zinc = new T.MeshStandardMaterial({color:0xb69242,metalness:.83,roughness:.24});
const cobalt = new T.MeshStandardMaterial({color:0x19537d,metalness:.79,roughness:.31});
const springSteel = new T.MeshStandardMaterial({color:0x889399,metalness:.87,roughness:.27,envMapIntensity:1.35});
const insulation = new T.MeshStandardMaterial({color:0x24282d,roughness:.57,metalness:.06});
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

export function makeClaw(scene,scale=1) {
  const rail = new T.Group();
  const carriage = new T.Group();
  const spindle = new T.Group();
  const hoist = flexibleTube(scene,metal,.009*scale,20,8);
  const powerCable = flexibleTube(scene,insulation,.0105*scale,144,8);
  const railCable = Array.from({length:16},()=>tube(scene,.017*scale,1,[0,0,0],rubber,9));
  for (const z of [-.125,.125]) tube(rail,.027,railLength,[0,.035,z],chrome).rotation.z=Math.PI/2;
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
  tube(carriage,.025,.055,[.15,-.014,.042],insulation);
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
  tube(spindle,.023,.076,[.15,.106,.065],insulation).rotation.z = -.32;
  tube(spindle,.028,.022,[.155,.137,.065],zinc);
  const spring = flexibleTube(spindle,springSteel,.009,96,8);
  block(spindle,[.083,.028,.038],[-.110,.042,.040],zinc,.006);
  block(slider,[.085,.026,.038],[-.109,-.223,.040],zinc,.006);
  const definitions = profile.angles.map(fingerProfile);
  const links = profile.angles.map(()=>block(scene,[.035*scale,1,.046*scale],[0,0,0],cobalt,.008));

  const fingers = definitions.map(({points,axis}) => {
    const root = new T.Group();
    const curve = bladeCurve(points);
    const finger = new T.Mesh(new T.TubeGeometry(curve,BLADE_SEGMENTS,profile.bladeRadius,10,false),bladeSteel);
    finger.castShadow=true;
    root.add(finger);
    const bolt = tube(root,.045,.085,[0,0,0],zinc,16);
    bolt.quaternion.setFromUnitVectors(up,new T.Vector3().copy(axis));
    const end = points.at(-1), before = points.at(-2);
    const cap = new T.Mesh(new T.SphereGeometry(profile.padRadius,12,8),rubber);
    cap.position.copy(end);
    cap.quaternion.setFromUnitVectors(up,new T.Vector3().copy(end).sub(before).normalize());
    root.add(cap);
    root.scale.setScalar(scale);
    scene.add(root);
    return root;
  });

  const a = new T.Vector3(), b = new T.Vector3();
  const localRotation = new T.Quaternion(), relative = new T.Quaternion();
  const powerStart = new T.Vector3(), powerEnd = new T.Vector3();
  const bow = new T.Vector3(), slackSide = new T.Vector3(-1,0,0);
  function updateCable(anchor,attachment,length) {
    const span = anchor.distanceTo(attachment);
    const excess = Math.max(0,length-span);
    const droop = Math.min(.32,Math.sqrt(excess*Math.max(.1,span)*.48));
    drum.rotation.y = length/(.046*scale);
    // Slack line bows away from the side the claw leans toward; a plumb claw keeps the last direction.
    bow.set(anchor.x-attachment.x,0,anchor.z-attachment.z);
    if (bow.lengthSq()>(.004*scale)**2) slackSide.copy(bow.normalize());
    hoist((t,out)=>{
      out.copy(anchor).lerp(attachment,t).addScaledVector(slackSide,droop*Math.sin(Math.PI*t));
    });
    powerStart.set(.15,-.042,.042).multiplyScalar(scale).add(anchor);
    powerEnd.set(.15,.149,.065).multiplyScalar(scale).applyQuaternion(spindle.quaternion).add(spindle.position);
    const extension = T.MathUtils.clamp((span/scale-.17)/2.9,0,1);
    const loop = (.055+.155*(1-extension))*scale+.43*droop;
    const coilRadius = (.032-.014*extension)*scale;
    powerCable((t,out)=>{
      const wave = Math.sin(Math.PI*t);
      const endFade = Math.min(1,t*10,(1-t)*10);
      const turn = t*22*Math.PI;
      out.copy(powerStart).lerp(powerEnd,t);
      out.x += loop*wave+coilRadius*Math.cos(turn)*endFade;
      out.z += coilRadius*Math.sin(turn)*endFade;
      out.y -= .036*wave*(1-extension);
    });
    const fixedX = -rail.scale.x*1.80;
    a.set(fixedX,anchor.y+.035*scale,anchor.z-.23*scale);
    railCable.forEach((line,i)=>{
      const t=(i+1)/railCable.length;
      const arc=Math.sin(Math.PI*t);
      b.set(T.MathUtils.lerp(fixedX,anchor.x,t),anchor.y+.035*scale-arc*(.09*scale+.045*(anchor.x-fixedX)),anchor.z+(-.23+.06*t-.19*arc)*scale);
      segment(line,a,b);
      a.copy(b);
    });
  }
  function updateLinkage() {
    localRotation.copy(spindle.quaternion).invert();
    let angle = 0;
    fingers.forEach((finger,i)=>{
      relative.multiplyQuaternions(localRotation,finger.quaternion);
      angle += jawAngle(relative,definitions[i].axis)/fingers.length;
    });
    slider.position.y = -closedFraction(angle)*.089;
    const springEnd = -.223+slider.position.y;
    spring((t,out)=>{
      const turn = T.MathUtils.clamp((t-.075)/.85,0,1)*14*Math.PI;
      const coil = .031*Math.min(1,t*14,(1-t)*14);
      out.set(-.145+coil*Math.cos(turn),T.MathUtils.lerp(.042,springEnd,t),.040+coil*Math.sin(turn));
    });
    fingers.forEach((finger,i)=>{
      const {points} = definitions[i];
      a.set(Math.cos(profile.angles[i])*.084,-.242+slider.position.y,Math.sin(profile.angles[i])*.084)
        .multiplyScalar(scale).applyQuaternion(spindle.quaternion).add(spindle.position);
      b.copy(points[1]).multiplyScalar(.91*scale).applyQuaternion(finger.quaternion).add(finger.position);
      segment(links[i],a,b);
    });
  }
  rail.scale.setScalar(scale);
  carriage.scale.setScalar(scale);
  spindle.scale.setScalar(scale);
  scene.add(rail,carriage,spindle);
  return {rail,carriage,spindle,fingers,updateCable,updateLinkage};
}

