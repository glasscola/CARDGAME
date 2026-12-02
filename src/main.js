import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import './style.css';
import {machine as m} from '../content/machines/bridge-box.js';
import {makeBoxDesign} from '../content/prizes/figure-box/star-observer.js';
import {makeClaw,jawReach,jawClosed} from '../content/claws/twin-flat.js';
import {makeCabinet} from './models.js';
import {connectInput} from './input.js';
import {createPhysics,STEP} from './physics.js';
import {createSuspension} from './suspension.js';

const status = document.querySelector('#status');
const dropButton = document.querySelector('#drop');
const resetButton = document.querySelector('#reset');
const score = document.querySelector('#score');

const HOME = 2.28;
const LOW = .86;
const GRIP_HEIGHT = 1.34;
const timing = {lower:.84,close:.50,lift:.80,carry:.92,release:.32,settle:.65};
const next = {lower:'close',close:'lift',lift:'carry',carry:'release',release:'settle',settle:'aim'};
const messages = {aim:'조준 중',lower:'집게가 내려갑니다',close:'집게가 닫힙니다',lift:'집게가 올라갑니다',carry:'배출구로 이동 중',release:'집게 열기',settle:'박스가 멈출 때까지 기다리는 중'};
const clamp = T.MathUtils.clamp;
const ease = u => u*u*(3-2*u);
const mix = T.MathUtils.lerp;

async function start() {
  const viewport = document.querySelector('#viewport');
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  viewport.append(renderer.domElement);
  const scene = new T.Scene();
  const environment = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment,.04).texture;
  environment.dispose();
  pmrem.dispose();
  const camera = new T.PerspectiveCamera(38,1,.05,45);
  const target = new T.Vector3(0,1.62,0);
  const viewOffsets = m.views.map(view => new T.Vector3(...view));
  const cameraOffset = viewOffsets[0].clone();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  new ResizeObserver(() => {
    const {clientWidth:w,clientHeight:h} = viewport;
    if (!w || !h) return;
    camera.aspect = w/h;
    camera.fov = camera.aspect < 1 ? 50 : 38;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
  }).observe(viewport);
  makeCabinet(scene);
  const claw = makeClaw(scene);
  const makeBox = makeBoxDesign();
  const physics = await createPhysics();
  const visuals = physics.boxes.map(() => {
    const mesh = makeBox();
    scene.add(mesh);
    return {mesh,position:new T.Vector3(),rotation:new T.Quaternion()};
  });
  const oldJaws = claw.jaws.map(()=>new T.Vector3());
  const oldOrigin = new T.Vector3();
  const origin = new T.Vector3(0,HOME,0);
  const suspension = createSuspension();
  const oldOffset = new T.Vector3();
  const renderedOffset = new T.Vector3();
  const suspended = new T.Vector3();
  const anchor = new T.Vector3();
  const tilt = new T.Quaternion();
  const oldTilt = new T.Quaternion();
  const jawPosition = new T.Vector3();
  const boxRotation = new T.Quaternion();
  const downAxis = new T.Vector3(0,-1,0);
  const velocity = new T.Vector3();
  const desired = new T.Vector3();
  const preview = new T.Vector3();
  const tip = new T.Vector3();
  const from = new T.Vector3();
  const gripOffset = new T.Vector3();
  const force = new T.Vector3();
  const layoutStart = new T.Vector3();
  let stage = 'aim', elapsed = 0, view = 0, inputView = null;
  let span = jawReach, liftSpan = jawClosed, lowerTo = GRIP_HEIGHT;
  let grabbed, won = 0, total = 0;

  function setStage(name) {
    stage = name;
    elapsed = 0;
    from.copy(origin);
    status.textContent = messages[name];
    dropButton.disabled = name !== 'aim' || physics.boxes.every(box=>!box.active);
    controls.setEnabled(!dropButton.disabled);
    if (name === 'settle') grabbed = undefined;
  }

  function begin() {
    if (dropButton.disabled) return;
    velocity.set(0,0,0);
    layoutStart.copy(origin);
    // Sample the box heights under the two open tips. An empty lane permits a deeper descent.
    lowerTo = LOW;
    for (const item of physics.boxes) {
      if (!item.active) continue;
      const p = item.body.translation();
      if (Math.abs(suspended.z-p.z)<.53 && Math.abs(suspended.x-p.x)<1.06) {
        lowerTo = Math.max(lowerTo,clamp(p.y+.025,LOW,1.67));
      }
    }
    setStage('lower');
  }

  function reset() {
    physics.reset();
    total = won = 0;
    score.textContent = '0';
    grabbed = undefined;
    origin.set(0,HOME,0);
    oldOrigin.copy(origin);
    suspension.reset();
    suspended.copy(origin);
    oldOffset.set(0,0,0);
    tilt.identity();
    oldTilt.identity();
    inputView = null;
    velocity.set(0,0,0);
    span = jawReach;
    for (let i=0;i<2;i++) {
      const position = {x:(i ? 1 : -1)*span,y:HOME,z:0};
      physics.jaws[i].body.setTranslation(position,true);
      physics.jaws[i].body.setRotation(tilt,true);
      oldJaws[i].copy(position);
      visuals[i].mesh.visible = true;
    }
    setStage('aim');
  }

  const controls = connectInput({drop:begin,reset,changeView(index) {
    view = index;
    for (const button of document.querySelectorAll('[data-view]')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.view) === index));
    }
  }});

  function aim() {
    const [right,down] = controls.direction;
    if (!right && !down) inputView = null;
    else inputView ??= view;
    const [cameraX,,cameraZ] = m.views[inputView ?? view];
    const angle = Math.atan2(cameraX,cameraZ);
    desired.x = (right*Math.cos(angle)+down*Math.sin(angle)) * 1.46;
    desired.z = (-right*Math.sin(angle)+down*Math.cos(angle)) * 1.46;
    velocity.lerp(desired,1-Math.exp(-(right || down ? 14 : 22)*STEP));
    origin.addScaledVector(velocity,STEP);
    origin.x = clamp(origin.x,-m.bounds.x,m.bounds.x);
    origin.z = clamp(origin.z,-m.bounds.z,m.bounds.z);
  }

  function updateAttempt() {
    elapsed += STEP;
    const u = ease(clamp(elapsed/timing[stage],0,1));
    switch (stage) {
      case 'lower': origin.y = mix(HOME,lowerTo,u); break;
      case 'close': if (!grabbed) span = mix(jawReach,jawClosed,u); break;
      case 'lift': origin.y = mix(from.y,HOME,u); break;
      case 'carry':
        origin.x = mix(layoutStart.x,m.chute.x,u);
        origin.z = mix(layoutStart.z,m.chute.z,u);
        break;
      case 'release': span = mix(liftSpan,jawReach,u); break;
    }
  }

  function step() {
    oldOrigin.copy(origin);
    oldOffset.copy(suspension.offset);
    oldTilt.copy(tilt);
    for (let i=0;i<2;i++) {
      oldJaws[i].copy(physics.jaws[i].body.translation());
      const item = physics.boxes[i];
      if (item.active) {
        visuals[i].position.copy(item.body.translation());
        visuals[i].rotation.copy(item.body.rotation());
      }
    }
    if (stage === 'aim') aim();
    else updateAttempt();
    const cableLength = m.railHeight-origin.y-.32;
    suspension.step(origin,oldOrigin,cableLength,STEP);
    suspended.copy(origin).add(suspension.offset);
    tip.copy(suspension.offset).setY(-cableLength).normalize();
    tilt.setFromUnitVectors(downAxis,tip);
    for (let i=0;i<2;i++) {
      jawPosition.set((i ? 1 : -1)*span,0,0).applyQuaternion(tilt).add(suspended);
      physics.jaws[i].body.setNextKinematicTranslation(jawPosition);
      physics.jaws[i].body.setNextKinematicRotation(tilt);
    }
    if (grabbed && (stage === 'close' || stage === 'lift' || stage === 'carry')) {
      const body = grabbed.body;
      force.copy(suspended).add(gripOffset).sub(body.translation());
      if (force.length() > .29) grabbed = undefined;
      else body.applyImpulse(force.multiplyScalar(115).addScaledVector(body.linvel(), -8.1).add({x:0,y:3.55,z:0}).clampLength(0,13).multiplyScalar(STEP),true);
    }
    physics.world.step();
    if (stage === 'close' && !grabbed && span < .53) {
      grabbed = physics.grabCandidate();
      if (grabbed) gripOffset.copy(grabbed.body.translation()).sub(suspended);
    }
    for (let i=0;i<physics.boxes.length;i++) {
      const item = physics.boxes[i];
      if (!item.active) continue;
      const p = item.body.translation();
      if (p.y < m.trayHeight+m.chute.captureHeight && Math.abs(p.x-m.chute.x)<m.chute.halfX && Math.abs(p.z-m.chute.z)<m.chute.halfZ) {
        if (grabbed === item) grabbed = undefined;
        item.active = visuals[i].mesh.visible = false;
        physics.world.removeRigidBody(item.body);
        score.textContent = String(++total);
      }
    }
    if (stage !== 'aim' && elapsed+1e-7 >= timing[stage]) {
      if (stage === 'close') liftSpan = span;
      if (stage === 'carry') grabbed = undefined;
      if (stage === 'settle') {
        setStage('aim');
        status.textContent = total > won ? '별 관측사 획득!' : '바뀐 배치에서 다시 조준하세요';
        won = total;
        if (dropButton.disabled) status.textContent = '모두 획득! 배치를 초기화해 다시 플레이하세요';
      } else setStage(next[stage]);
    }
  }

  const up = new T.Vector3(0,1,0);
  function draw(alpha,dt) {
    preview.copy(oldOrigin).lerp(origin,alpha);
    claw.mount.position.set(0,m.railHeight,preview.z);
    claw.carriage.position.set(preview.x,m.railHeight-.045,preview.z);
    renderedOffset.copy(oldOffset).lerp(suspension.offset,alpha);
    claw.head.quaternion.copy(oldTilt).slerp(tilt,alpha);
    claw.head.position.set(preview.x,preview.y+.32,preview.z).add(renderedOffset);
    anchor.copy(claw.carriage.position);
    tip.copy(anchor).sub(claw.head.position);
    claw.cable.scale.y = tip.length();
    claw.cable.position.copy(anchor).lerp(claw.head.position,.5);
    claw.cable.quaternion.setFromUnitVectors(up,tip.normalize());
    for (let i=0;i<2;i++) {
      const jaw = claw.jaws[i];
      jaw.position.copy(oldJaws[i]).lerp(physics.jaws[i].body.translation(),alpha);
      jaw.quaternion.copy(claw.head.quaternion);
      const arm = claw.arms[i];
      tip.copy(jaw.position).add({x:0,y:.19,z:0});
      arm.position.copy(claw.head.position).lerp(tip,.5);
      tip.sub(claw.head.position);
      arm.scale.y = tip.length();
      arm.quaternion.setFromUnitVectors(up,tip.normalize());
      const item = physics.boxes[i];
      if (item.active) {
        const {mesh,position,rotation} = visuals[i];
        mesh.position.copy(position).lerp(item.body.translation(),alpha);
        boxRotation.copy(item.body.rotation());
        mesh.quaternion.copy(rotation).slerp(boxRotation,alpha);
      }
    }
    claw.cursor.visible = stage === 'aim';
    claw.cursor.position.set(preview.x+renderedOffset.x,1.52,preview.z+renderedOffset.z);
    cameraOffset.lerp(viewOffsets[view],reduceMotion.matches ? 1 : 1-Math.exp(-14*dt));
    camera.position.copy(cameraOffset).multiplyScalar(Math.max(1,.98/camera.aspect)).add(target);
    camera.lookAt(target);
    renderer.render(scene,camera);
  }

  reset();
  step();
  resetButton.disabled = false;
  let last = performance.now(), accumulator = 0;
  renderer.setAnimationLoop(now => {
    const dt = clamp((now-last)/1000,0,.096);
    last = now;
    accumulator += dt;
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    draw(accumulator/STEP,dt);
  });
}

start().catch(error => {
  status.textContent = '3D 기계를 열지 못했어요. WebGL을 지원하는 브라우저에서 새로고침해 주세요.';
  console.error(error);
});
