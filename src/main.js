import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import './style.css';
import {machine as m,cabinetScale as scale,railHeight,chute} from '../content/machines/bridge-box.js';
import {makePlush} from '../content/prizes/plush/model.js';
import {makeClaw} from '../content/claws/three-finger.js';
import {clawProfile} from '../content/claws/three-finger-profile.js';
import {makeCabinet} from './models.js';
import {connectInput} from './input.js';
import {createPhysics,STEP,HOME_LENGTH} from './physics.js';

const status = document.querySelector('#status');
const dropButton = document.querySelector('#drop');
const resetButton = document.querySelector('#reset');
const score = document.querySelector('#score');
const messages = {aim:'조준 중',lower:'집게가 내려갑니다',close:'집게가 닫힙니다',lift:'집게를 올리는 중',carry:'배출구로 이동 중',release:'집게를 여는 중',settle:'상품이 멈출 때까지 기다리는 중'};
const {clamp,lerp} = T.MathUtils;
const ease = value => value*value*(3-2*value);
const MAX_LENGTH = 1.78+(m.railHeight-m.trayHeight)*(scale-1);

async function start() {
  const viewport = document.querySelector('#viewport');
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.45));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  viewport.append(renderer.domElement);
  const scene = new T.Scene();
  const environment = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment,.035).texture;
  environment.dispose();
  pmrem.dispose();
  const camera = new T.PerspectiveCamera(38,1,.05,45);
  const target = new T.Vector3(0,1.67*scale,0);
  const viewOffsets = m.views.map(view => new T.Vector3(...view).multiplyScalar(scale));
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
  claw.rail.scale.x = scale;

  const physics = await createPhysics();
  const prizeMeshes = m.prizes.map(({kind,variant,size}) => {
    const mesh = makePlush(kind,variant,size);
    scene.add(mesh);
    return mesh;
  });
  const snapshot = mesh => ({mesh,position:new T.Vector3(),rotation:new T.Quaternion()});
  const rigMeshes = [claw.spindle,...claw.fingers].map(snapshot);
  const prizeSnapshots = prizeMeshes.map(snapshot);
  const currentRotation = new T.Quaternion();
  const anchor = new T.Vector3(0,railHeight,0);
  const previousAnchor = anchor.clone();
  const displayAnchor = anchor.clone();
  const displayAttachment = new T.Vector3();
  const from = new T.Vector3();
  const velocity = new T.Vector3();
  const desired = new T.Vector3();
  let stage = 'aim', elapsed = 0, view = 0, inputView = null;
  let length = HOME_LENGTH, startingLength = length, blockedFor = 0, unhooking = false;
  let total = 0, previousScore = 0;

  const controls = connectInput({drop:begin,reset,changeView(index) {
    view = index;
    for (const button of document.querySelectorAll('[data-view]')) {
      button.setAttribute('aria-pressed',String(Number(button.dataset.view)===index));
    }
  }});

  function setStage(name) {
    stage = name;
    elapsed = 0;
    from.copy(anchor);
    startingLength = length;
    if (name==='lift') unhooking = false;
    status.textContent = messages[name];
    dropButton.disabled = name !== 'aim' || physics.prizes.every(prize=>!prize.active);
    controls.setEnabled(!dropButton.disabled);
  }

  function begin() {
    if (dropButton.disabled) return;
    velocity.set(0,0,0);
    blockedFor = 0;
    setStage('lower');
  }

  function cacheTransform(sample,body) {
    sample.position.copy(body.translation());
    sample.rotation.copy(body.rotation());
  }

  function cache() {
    previousAnchor.copy(anchor);
    cacheTransform(rigMeshes[0],physics.head);
    physics.fingers.forEach(({body},index)=>cacheTransform(rigMeshes[index+1],body));
    physics.prizes.forEach((item,index)=>{
      if (item.active) cacheTransform(prizeSnapshots[index],item.body);
    });
  }

  function reset() {
    physics.reset();
    total = previousScore = 0;
    score.textContent = '0';
    anchor.set(0,railHeight,0);
    velocity.set(0,0,0);
    inputView = null;
    length = HOME_LENGTH;
    for (let i=0;i<84;i++) physics.step(anchor,length,clawProfile.open,false,false);
    for (const mesh of prizeMeshes) mesh.visible = true;
    cache();
    setStage('aim');
  }

  function aim() {
    const [right,down] = controls.direction;
    if (!right && !down) inputView = null;
    else inputView ??= view;
    const [x,,z] = m.views[inputView ?? view];
    const angle = Math.atan2(x,z);
    desired.set(right*Math.cos(angle)+down*Math.sin(angle),0,-right*Math.sin(angle)+down*Math.cos(angle)).multiplyScalar(1.36);
    velocity.lerp(desired,1-Math.exp(-(right || down ? 12 : 19)*STEP));
    anchor.addScaledVector(velocity,STEP);
    anchor.x = clamp(anchor.x,-m.bounds.x*scale,m.bounds.x*scale);
    anchor.z = clamp(anchor.z,-m.bounds.z*scale,m.bounds.z*scale);
  }

  function updateWinch() {
    elapsed += STEP;
    if (stage === 'aim') aim();
    if (stage === 'lower') {
      const obstructed = physics.state.touching && physics.state.slack > .045;
      blockedFor = obstructed ? blockedFor+STEP : Math.max(0,blockedFor-STEP);
      const pressure = clamp(physics.state.slack/.17,0,1);
      length = Math.min(MAX_LENGTH,length+STEP*lerp(1.04,.23,pressure));
      if (obstructed && status.textContent!== '집게가 걸려 기울고 있어요') status.textContent = '집게가 걸려 기울고 있어요';
      if (blockedFor>.25 || length>=MAX_LENGTH || elapsed>MAX_LENGTH/1.04+1.25) setStage('close');
    } else if (stage === 'close' && elapsed>.64) {
      setStage('lift');
    } else if (stage === 'lift') {
      const travelTime = (startingLength-HOME_LENGTH)/1.48;
      const speed = lerp(.36,1.48,ease(clamp(elapsed/.24,0,1)));
      const shortest = Math.min(length,Math.max(HOME_LENGTH,physics.state.distance-.145));
      length = Math.max(shortest,length-speed*STEP);
      const tugging = physics.state.tension>36 && physics.head.linvel().y<.45;
      if (elapsed>travelTime+.85 && length>HOME_LENGTH+.04) unhooking = true;
      const message = unhooking ? '걸린 집게를 풀고 있어요' : tugging ? '걸린 집게를 당기는 중' : messages.lift;
      if (status.textContent!==message) status.textContent = message;
      if (length<=HOME_LENGTH && physics.state.distance<HOME_LENGTH+.14) setStage('carry');
      else if (elapsed>travelTime+2.8) {
        setStage('aim');
        status.textContent = '집게가 걸렸어요. 스틱으로 움직이거나 배치를 초기화하세요';
      }
    } else if (stage === 'carry') {
      const u = clamp(elapsed/1.37,0,1);
      anchor.x = lerp(from.x,chute.x,ease(u));
      anchor.z = lerp(from.z,chute.z,ease(u));
      if (u===1) setStage('release');
    } else if (stage === 'release' && elapsed>.48) {
      setStage('settle');
    } else if (stage === 'settle' && elapsed>1.04) {
      setStage('aim');
      status.textContent = total>previousScore ? '인형 획득!' : '바뀐 배치에서 다시 조준하세요';
      previousScore = total;
      if (dropButton.disabled) status.textContent = '모두 획득! 배치를 초기화해 다시 플레이하세요';
    }
  }

  function step() {
    cache();
    updateWinch();
    const holding = stage==='close' || (stage==='lift' && !unhooking) || stage==='carry';
    const angle = stage==='close' ? lerp(clawProfile.open,clawProfile.closed,ease(clamp(elapsed/.47,0,1))) : holding ? clawProfile.closed : clawProfile.open;
    physics.step(anchor,length,angle,holding,stage==='lower',stage==='lift');
    physics.prizes.forEach((item,index) => {
      if (!item.active) return;
      const p = item.body.translation();
      if (p.y < chute.captureY && Math.abs(p.x-chute.x)<chute.halfX && Math.abs(p.z-chute.z)<chute.halfZ) {
        item.active = prizeMeshes[index].visible = false;
        physics.world.removeRigidBody(item.body);
        score.textContent = String(++total);
      }
    });
  }

  function interpolate(sample,body,alpha) {
    currentRotation.copy(body.rotation());
    sample.mesh.position.copy(sample.position).lerp(body.translation(),alpha);
    sample.mesh.quaternion.copy(sample.rotation).slerp(currentRotation,alpha);
  }

  function draw(alpha,dt) {
    displayAnchor.copy(previousAnchor).lerp(anchor,alpha);
    claw.rail.position.set(0,railHeight,displayAnchor.z);
    claw.carriage.position.copy(displayAnchor);
    interpolate(rigMeshes[0],physics.head,alpha);
    physics.fingers.forEach(({body},index)=>interpolate(rigMeshes[index+1],body,alpha));
    physics.prizes.forEach((item,index)=>{
      if (item.active) interpolate(prizeSnapshots[index],item.body,alpha);
    });
    displayAttachment.set(0,.185,0).applyQuaternion(claw.spindle.quaternion).add(claw.spindle.position);
    claw.updateCable(displayAnchor,displayAttachment,length);
    cameraOffset.lerp(viewOffsets[view],reduceMotion.matches ? 1 : 1-Math.exp(-14*dt));
    camera.position.copy(cameraOffset).multiplyScalar(Math.max(1,.90/camera.aspect)).add(target);
    camera.lookAt(target);
    renderer.render(scene,camera);
  }

  reset();
  resetButton.disabled = false;
  let last = performance.now(), accumulator = 0;
  renderer.setAnimationLoop(now => {
    const dt = clamp((now-last)/1000,0,.075);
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


