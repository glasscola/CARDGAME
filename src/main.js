import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import './style.css';
import {createRecovery} from './claw-recovery.js';
import {createAlbum} from './album.js';
import {connectOrientation} from './orientation.js';
import {connectPanel} from './panel.js';
import {createPortraitRenderer,createPrizeReveal} from './prize-reveal.js';
import {makeContactShadows} from './contact-shadows.js';
import {lite,softwareRendering as software} from './device.js';
import {useMatteShading} from './matte.js';
import {createMachineAudio} from './audio.js';
import {machine as m,cabinetScale as scale,clawScale,railHeight,chute,returnRamp,loadScale,impactScale,metersPerUnit} from '../content/machines/bridge-box.js';
import {disposePlush,makePlush} from '../content/prizes/plush/model.js';
import {createPrizeLayout,maximumPrizeCount} from '../content/prizes/plush/layout.js';
import {makeClaw} from '../content/claws/three-finger.js';
import {plush,zooKinds} from '../content/prizes/plush/catalog.js';
import {clawProfile} from '../content/claws/three-finger-profile.js';
import {makeCabinet,animateCabinet} from './models.js';
import {animateRoom} from './room.js';
import {connectInput} from './input.js';
import {createDebugPanel} from './debug-panel.js';
import {createPhysics,STEP,HOME_LENGTH,MAX_LENGTH,ATTACH_Y} from './physics.js';

const status = document.querySelector('#status');
const dropButton = document.querySelector('#drop');
const resetButton = document.querySelector('#reset');
const score = document.querySelector('#score');
const messages = {aim:'조준 중',lower:'집게가 내려갑니다',close:'집게가 닫힙니다',lift:'집게를 올리는 중',recover:'집게의 걸림을 푸는 중',carry:'배출구로 이동 중',release:'집게를 여는 중',settle:'상품이 멈출 때까지 기다리는 중'};
const slipMessage = '인형이 집게에서 미끄러지고 있어요';
const audio = createMachineAudio(document.querySelector('#sound'));
const album = createAlbum();
const {clamp,lerp} = T.MathUtils;
const ease = value => value*value*(3-2*value);
const roundTime = 30;
const axes = ['x','z'];
const params = new URLSearchParams(location.search);
const debug = params.has('debug') ? createDebugPanel() : null;
connectOrientation(document.querySelector('#rotate'),document.querySelector('#status'));
connectPanel();

async function start() {
  const viewport = document.querySelector('#viewport');
  const peekOffset = new T.Vector3();
  let lookPointer = null, lookStart = 0, lookAngle = 0;
  viewport.addEventListener('pointerdown',event=>{
    if (view!==0 || lookPointer!==null || event.button!==0) return;
    lookPointer = event.pointerId;
    lookStart = event.clientX;
    viewport.setPointerCapture(lookPointer);
  });
  viewport.addEventListener('pointermove',event=>{
    if (event.pointerId===lookPointer) lookAngle = clamp((event.clientX-lookStart)*.0019,-.25,.25);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    viewport.addEventListener(type,event=>{
      if (event.pointerId===lookPointer) { lookPointer = null; lookAngle = 0; }
    });
  }
  document.querySelector('#joystick').addEventListener('pointerdown',audio.unlock);
  dropButton.addEventListener('pointerdown',audio.unlock);
  const renderer = new T.WebGLRenderer({alpha:true,antialias:!software,powerPreference:'high-performance'});
  // Software rendering pays for every pixel. It starts near 0.6 megapixels and the tuner
  // below aims for 30 fps instead of 60: as sharp as the CPU can keep up with.
  const maxResolution = software ? Math.min(devicePixelRatio,1) : Math.min(devicePixelRatio,1.45);
  const minResolution = software ? .35 : .72;
  const slowFrame = software ? 40 : 20.5, easyFrame = software ? 28 : 17.5, easyTime = software ? 5 : 10;
  let resolution = software ? clamp(Math.sqrt(600000/(innerWidth*innerHeight)),minResolution,maxResolution) : maxResolution;
  let shadowFrames = 0;
  const frameStats = {awake:0,shadow:false,calls:0};
  renderer.setPixelRatio(resolution);
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .91;
  viewport.append(renderer.domElement);
  const scene = new T.Scene();
  const environment = new RoomEnvironment();
  const bars = new T.BoxGeometry(4.8,.035,.12);
  const led = new T.MeshBasicMaterial({color:new T.Color(2.8,3.1,3.6)});
  for (const z of [-1.63,1.63]) {
    const reflection = new T.Mesh(bars,led);
    reflection.position.set(0,3.35,z);
    environment.add(reflection);
  }
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment,.035).texture;
  scene.environmentIntensity = .58;
  environment.dispose();
  pmrem.dispose();
  const portraitRenderer = createPortraitRenderer(renderer,scene.environment);
  const prizeReveal = createPrizeReveal(portraitRenderer);
  // Measurement hook: queue a prize card without winning one.
  if (debug) debug.totals.reveal = (kind,variant) => prizeReveal.add(kind,variant);
  // Measurement hooks, left out of the JSON summary.
  if (debug) Object.defineProperty(debug.totals,'scene',{value:scene});
  const camera = new T.PerspectiveCamera(38,1,.05,70);
  const target = new T.Vector3(0,1.8*scale,0);
  const focus = target.clone();
  let portrait = false, baseFov = 38;
  // A wide lens bolted under the claw housing, looking straight down with the machine's back at the top.
  const craneView = 4, craneFov = 74;
  const craneLens = new T.Vector3(0,-.28*clawScale,0);
  const craneTilt = new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2);
  const viewOffsets = m.views.map(view => new T.Vector3(...view).multiplyScalar(scale));
  const cameraOffset = viewOffsets[0].clone();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  new ResizeObserver(() => {
    const {clientWidth:w,clientHeight:h} = viewport;
    if (!w || !h) return;
    camera.aspect = w/h;
    portrait = camera.aspect < .91 && w <= 700;
    baseFov = portrait ? 43 : camera.aspect < 1 ? 50 : 38;
    // draw() swaps in the crane lens; view is not declared yet when this first runs.
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
  }).observe(viewport);

  const deliveryFlap = makeCabinet(scene,{shadowSize:lite ? 512 : 768});
  const claw = makeClaw(scene,clawScale);
  claw.rail.scale.x = scale;

  const physics = await createPhysics();
  if (debug) Object.defineProperty(debug.totals,'physics',{value:physics});
  const prizeMeshes = [];
  const deformableParts = [];
  let surfaceCursor = 0;
  const updateShadows = makeContactShadows(scene,maximumPrizeCount);
  const snapshot = mesh => ({mesh,position:new T.Vector3(),rotation:new T.Quaternion()});
  const rigMeshes = [claw.spindle,...claw.fingers].map(snapshot);
  const prizeSnapshots = [];
  const currentRotation = new T.Quaternion();
  const anchor = new T.Vector3(0,railHeight,0);
  const previousAnchor = anchor.clone();
  const displayAnchor = anchor.clone();
  const displayAttachment = new T.Vector3();
  const from = new T.Vector3();
  const carryTarget = new T.Vector3(chute.x,railHeight,chute.z);
  const carryDelta = new T.Vector3();
  const extentUp = new T.Vector3(), pieceRotation = new T.Quaternion();
  const vertical = new T.Vector3(0,1,0);
  let flapVelocity = 0;
  const stuffingFrequency = 34, stuffingBounds = new T.Box3(), squashMatrix = new T.Matrix4();
  let clock = 0, slipUntil = 0;
  let grippedPrize = null, strongestGrip = 0;
  const velocity = new T.Vector3();
  const desired = new T.Vector3();
  let stage = 'aim', elapsed = 0, view = 0, inputView = null;
  let length = HOME_LENGTH, previousLength = length, startingLength = length, blockedFor = 0, unhooking = false;
  let total = 0, previousScore = 0;
  let started = false;
  let snagTime = 0, stalledFor = 0, releaseStarted = 0, reboundUntil = 0, wasSnagged = false;
  let tensionLimitedAim = false;
  const trolleySpeed = 1.36*clawScale, trolleyBrake = 30*clawScale, motorResponse = 30;
  let timeLeft = roundTime, timerRunning = false;
  const timer = document.querySelector('#timer');
  const recovery = createRecovery({x:m.bounds.x*scale,z:m.bounds.z*scale},HOME_LENGTH,MAX_LENGTH,clawScale);

  function showView(index) {
    view = index;
    for (const button of document.querySelectorAll('[data-view]')) {
      button.setAttribute('aria-pressed',String(Number(button.dataset.view)===index));
    }
  }
  const controls = connectInput({drop:begin,reset,changeView:showView});

  function setStage(name) {
    stage = name;
    elapsed = 0;
    from.copy(anchor);
    startingLength = length;
    if (name==='lift') {
      unhooking = wasSnagged = false;
      snagTime = stalledFor = releaseStarted = reboundUntil = 0;
    }
    if (name==='recover') recovery.begin(anchor,length,physics.state.escape,physics.state.roofLoad);
    if (name==='carry') velocity.set(0,0,0);
    if (name!=='aim') timerRunning = false;
    if (name==='aim') { timeLeft = roundTime; showTime(); }
    if (name==='aim') renderer.shadowMap.needsUpdate = true;
    status.textContent = messages[name];
    dropButton.disabled = name !== 'aim' || physics.prizes.every(prize=>!prize.active || prize.delivery);
    controls.setEnabled(!dropButton.disabled);
  }

  function showTime() {
    timer.textContent = String(Math.ceil(timeLeft));
    timer.classList.toggle('urgent',timerRunning && timeLeft<=10);
  }

  function begin() {
    if (dropButton.disabled) return;
    tensionLimitedAim = false;
    started = true;
    audio.unlock();
    audio.click();
    dropButton.animate([{transform:'translateY(3px)'},{transform:'translateY(0)'}],{duration:160});
    slipUntil = 0;
    grippedPrize = null;
    strongestGrip = 0;
    blockedFor = 0;
    recovery.reset();
    velocity.set(0,0,0);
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
      if (!item.active) return;
      prizeSnapshots[index].position.copy(item.position);
      prizeSnapshots[index].rotation.copy(item.rotation);
    });
  }

  function reset() {
    const {floor,top} = createPrizeLayout();
    physics.reset(floor.filter(prize=>prize.batch===0));
    for (const mesh of prizeMeshes) {scene.remove(mesh); disposePlush(mesh);}
    prizeMeshes.length=0;
    deformableParts.length=0;
    surfaceCursor=0;
    prizeSnapshots.length=0;
    prizeReveal.reset();
    total = previousScore = 0;
    started = false;
    score.textContent = '0';
    deliveryFlap.rotation.x = flapVelocity = 0;
    renderer.shadowMap.needsUpdate = true;
    anchor.set(0,railHeight,0);
    velocity.set(0,0,0);
    inputView = null;
    tensionLimitedAim = false;
    length = previousLength = HOME_LENGTH;
    for (let i=0;i<66;i++) physics.step(anchor,length,clawProfile.open,false,false);
    physics.addPrizes(floor.filter(prize=>prize.batch===1));
    for (let i=0;i<89;i++) physics.step(anchor,length,clawProfile.open,false,false);
    const lateTop = prize=>prize.batch===1 || plush[prize.kind].special;
    physics.addPrizes(top.filter(prize=>!lateTop(prize)));
    for (let i=0;i<70;i++) physics.step(anchor,length,clawProfile.open,false,false);
    physics.addPrizes(top.filter(lateTop));
    for (let i=0;i<128;i++) physics.step(anchor,length,clawProfile.open,false,false);
    physics.settlePile(anchor,length,clawProfile.open);
    physics.clearLoadingSpills();
    for (const prize of physics.prizes) {
      prize.impactSpeed = 0;
      const {kind,variant,size,layer,flex} = prize;
      const mesh=makePlush(kind,variant,size,{compact:true,showPile:layer===1 || resolution>1.01,lite});
      if (software) useMatteShading(mesh);
      scene.add(mesh);
      prizeMeshes.push(mesh);
      prizeSnapshots.push(Object.assign(snapshot(mesh),{squash:0,squashRate:0,footing:0}));
      for (const part of flex) deformableParts.push({prize,part,update:mesh.userData.updateSurface});
    }
    showPileDetail();
    cache();
    setStage('aim');
  }

  // The fuzzy pile layer is the first detail to go at the lowest resolution.
  function showPileDetail() {
    const visible = resolution>.74;
    for (const mesh of prizeMeshes) mesh.traverse(child=>{
      if (child.name==='plush-pile') child.visible = visible;
    });
  }

  function moveAnchor() {
    anchor.addScaledVector(velocity,STEP);
    for (let a=0;a<2;a++) { const axis = axes[a];
      const limit = m.bounds[axis]*scale;
      if (Math.abs(anchor[axis])>=limit) {
        anchor[axis] = clamp(anchor[axis],-limit,limit);
        velocity[axis] = 0;
      }
    }
  }

  function aim() {
    const right = controls.direction[0], down = controls.direction[1];
    if (!right && !down) inputView = null;
    else inputView ??= view;
    const facing = m.views[inputView ?? view], x = facing[0], z = facing[2];
    const angle = Math.atan2(x,z);
    desired.set(right*Math.cos(angle)+down*Math.sin(angle),0,-right*Math.sin(angle)+down*Math.cos(angle));
    // Each axis has its own motor that is either off or at full speed, so diagonals run faster.
    for (let a=0;a<2;a++) { const axis = axes[a];
      desired[axis] = Math.abs(desired[axis])>.38 ? Math.sign(desired[axis])*trolleySpeed : 0;
      const remaining = m.bounds[axis]*scale - Math.sign(desired[axis])*anchor[axis];
      const limit = Math.sqrt(2*trolleyBrake*Math.max(0,remaining));
      desired[axis] = clamp(desired[axis],-limit,limit);
    }
    velocity.lerp(desired,1-Math.exp(-motorResponse*STEP));
    moveAnchor();
    if (tensionLimitedAim) {
      // Keep the fingers open and take in line only as the obstruction gives way.
      const safeLength = clamp(physics.state.distance-.010*clawScale,HOME_LENGTH,MAX_LENGTH);
      length = Math.max(safeLength,length-.75*clawScale*STEP);
      if (length <= HOME_LENGTH && physics.state.distance < HOME_LENGTH+.05*clawScale) tensionLimitedAim=false;
    }
  }

  function updateWinch() {
    elapsed += STEP;
    if (stage === 'aim') {
      if (!timerRunning && !dropButton.disabled && (controls.direction[0] || controls.direction[1])) timerRunning = true;
      if (timerRunning) {
        const shown = Math.ceil(timeLeft);
        timeLeft = Math.max(0,timeLeft-STEP);
        if (Math.ceil(timeLeft)!==shown) showTime();
        if (timeLeft===0) { begin(); return; }
      }
      aim();
    }
    if (stage === 'lower') {
      const multipleFeet = physics.state.bearingCount > 1;
      const support = physics.state.support/(STEP*clawScale*loadScale);
      const obstructed = physics.state.touching && physics.state.slack > (multipleFeet ? .036 : .065)*clawScale && (support>1.4 || physics.head.linvel().y>-.18);
      blockedFor = obstructed ? blockedFor+STEP : Math.max(0,blockedFor-STEP);
      const pressure = clamp(physics.state.slack/(.145*clawScale),0,1);
      const payOut = obstructed ? (multipleFeet ? .025 : .16) : lerp(1.04,.29,pressure);
      length = Math.min(MAX_LENGTH,length+STEP*payOut*clawScale);
      if (obstructed && status.textContent!== '집게가 걸려 기울고 있어요') status.textContent = '집게가 걸려 기울고 있어요';
      else if (!obstructed && physics.state.contactCount===1 && support>2/clawScale) status.textContent = '집게발 하나가 먼저 닿았어요';
      if (blockedFor>(multipleFeet ? .19 : .30) || length>=MAX_LENGTH || elapsed>MAX_LENGTH/(1.04*clawScale)+1.35) setStage('close');
    } else if (stage === 'close' && elapsed>.64) {
      setStage('lift');
    } else if (stage === 'lift') {
      const travelTime = (startingLength-HOME_LENGTH)/(1.48*clawScale);
      const speed = clawScale*Math.min(lerp(.36,1.48,ease(clamp(elapsed/.24,0,1))),.17+Math.sqrt(5.2*Math.max(0,(length-HOME_LENGTH)/clawScale)));
      const resistance = physics.state.resistance/(STEP*clawScale*loadScale);
      const rising = physics.head.linvel().y;
      const closeToRail = length<HOME_LENGTH+.23*clawScale;
      const roofContact = physics.state.roofLoad>STEP*2*clawScale*impactScale;
      const wallLoad = physics.state.sideLoad/(STEP*clawScale*impactScale);
      const loading = physics.state.tension>31*clawScale*loadScale && rising<.24 && physics.state.distance>=HOME_LENGTH+.13*clawScale && !roofContact;
      const tugging = loading && physics.state.touching && resistance>2.4;
      stalledFor = loading ? stalledFor+STEP : Math.max(0,stalledFor-2*STEP);
      snagTime = tugging ? snagTime+STEP : Math.max(0,snagTime-2*STEP);
      wasSnagged ||= snagTime>.075;
      const shortest = Math.min(length,Math.max(HOME_LENGTH,physics.state.distance-(closeToRail ? .077 : .112)*clawScale));
      const reelSpeed = tugging ? Math.min(speed,.56*clawScale) : wallLoad>6 ? Math.min(speed,.78*clawScale) : speed;
      length = Math.max(shortest,length-reelSpeed*STEP);
      if (!unhooking && (snagTime>.27 || stalledFor>.50)) {
        unhooking = true;
        releaseStarted = elapsed;
      }
      if (wasSnagged && !tugging && physics.head.linvel().y>1.05*impactScale) {
        reboundUntil = elapsed+.38;
        wasSnagged = false;
      }
      const rebounding = elapsed<reboundUntil;
      const message = rebounding ? '걸림이 풀려 집게가 흔들려요' : unhooking ? '걸린 집게를 풀고 있어요' :
        tugging ? '걸린 집게를 당기는 중' : clock<slipUntil ? slipMessage : messages.lift;
      if (status.textContent!==message) status.textContent = message;
      if (roofContact && closeToRail) {
        length = Math.min(HOME_LENGTH+.23*clawScale,Math.max(length,physics.state.distance+.036*clawScale));
        setStage('recover');
      } else if (length<=HOME_LENGTH+.001 && physics.state.distance<HOME_LENGTH+.14*clawScale) setStage('carry');
      else if (stalledFor>.88 || elapsed>travelTime+1.65) setStage('recover');
    } else if (stage === 'recover') {
      length = recovery.step(anchor,length,elapsed,physics.state.distance,STEP);
      if (elapsed>.83 && length<=HOME_LENGTH && physics.state.distance<HOME_LENGTH+.14*clawScale) setStage('settle');
      else if (elapsed>3.35) {
        if (recovery.attempts < 2) setStage('recover');
        else {
          length = clamp(physics.state.distance+.04*clawScale,HOME_LENGTH,MAX_LENGTH);
          tensionLimitedAim = true;
          setStage('aim');
          status.textContent = '줄을 느슨하게 풀었어요. 스틱으로 옆으로 이동하세요';
        }
      }
    } else if (stage === 'carry') {
      // Both axis motors run at full speed toward the chute and brake hard at their limit switches.
      let arrived = true;
      for (let a=0;a<2;a++) { const axis = axes[a];
        const gap = carryTarget[axis]-anchor[axis];
        const want = Math.sign(gap)*Math.min(trolleySpeed,Math.sqrt(2*trolleyBrake*Math.abs(gap)));
        velocity[axis] += (want-velocity[axis])*(1-Math.exp(-motorResponse*STEP));
        anchor[axis] += velocity[axis]*STEP;
        if (Math.abs(carryTarget[axis]-anchor[axis])>.004*scale || Math.abs(velocity[axis])>.03*scale) arrived = false;
      }
      if (arrived || elapsed>8) {
        anchor.x = carryTarget.x;
        anchor.z = carryTarget.z;
        velocity.set(0,0,0);
        setStage('release');
      }
    } else if (stage === 'release' && elapsed>.48) {
      setStage('settle');
    } else if (stage === 'settle' && elapsed>1.04) {
      setStage('aim');
      status.textContent = total>previousScore ? '인형 획득!' : '바뀐 배치에서 다시 조준하세요';
      previousScore = total;
      if (dropButton.disabled) status.textContent = '모두 획득! 배치를 초기화해 다시 플레이하세요';
    }
  }

  function clearedOpening(item) {
    const p = item.position;
    if (p.y>=chute.captureY || Math.abs(p.x-chute.x)>=chute.halfX || Math.abs(p.z-chute.z)>=chute.halfZ) return false;
    return item.colliders.every(collider=>{
      pieceRotation.copy(collider.rotation()).invert();
      extentUp.copy(vertical).applyQuaternion(pieceRotation);
      const half = collider.halfExtents();
      const top = Math.abs(extentUp.x)*half.x+Math.abs(extentUp.y)*half.y+Math.abs(extentUp.z)*half.z+collider.roundRadius();
      return collider.translation().y+top<m.trayHeight*scale-.025;
    });
  }

  function step() {
    clock += STEP;
    cache();
    previousLength = length;
    updateWinch();
    const holding = stage==='close' || (stage==='lift' && !unhooking) || stage==='carry';
    let angle = stage==='close' ? lerp(clawProfile.open,clawProfile.closed,ease(clamp(elapsed/.47,0,1))) : holding ? clawProfile.closed : clawProfile.open;
    const grip = stage==='close' ? 5.35 : stage==='lift' ? lerp(5.35,3.8,ease(clamp(((startingLength-length)/clawScale-.22)/.7,0,1))) : 3.8;
    if (stage==='lift' && unhooking) angle = lerp(clawProfile.closed,clawProfile.open,ease(clamp((elapsed-releaseStarted)/.19,0,1)));
    const activeRound = stage!=='aim';
    physics.step(anchor,length,angle,holding,activeRound,stage==='lift' || stage==='recover',grip);
    if (physics.state.material) audio.impact(physics.state.material,physics.state.impact/impactScale);
    if ((stage==='lift' || stage==='carry') && !unhooking) trackGrip();
    if (stage==='carry') {
      const message = clock<slipUntil ? slipMessage : messages.carry;
      if (status.textContent!==message) status.textContent = message;
    }
    physics.prizes.forEach((item,index) => {
      if (!item.active) return;
      settleStuffing(prizeSnapshots[index],item);
      if (!item.delivery && clearedOpening(item)) {
        if (!started) {
          prizeMeshes[index].visible=false;
          physics.discardPrize(item);
          return;
        }
        item.delivery = {started:clock,received:0};
        album.record(item.kind,item.variant);
        prizeReveal.add(item.kind,item.variant);
        score.textContent = String(++total);
      }
      if (!item.delivery) return;
      const age = clock-item.delivery.started;
      if (!item.delivery.received && item.position.z>(returnRamp.opening.front-.24)*scale) {
        item.delivery.received = clock;
        flapVelocity = -3.3;
        audio.delivery();
      }
      if ((item.delivery.received && clock-item.delivery.received>.75) || age>3.8) {
        if (!item.delivery.received) audio.prize();
        prizeMeshes[index].visible = false;
        physics.discardPrize(item);
      }
    });
  }

  // Stuffing flattens on landing and springs back with a small overshoot.
  // Compression grows with impact speed: about 12% for a fall out of a raised claw.
  function settleStuffing(sample,item) {
    if (item.impactSpeed) {
      const speed = item.impactSpeed*metersPerUnit;
      item.impactSpeed = 0;
      if (Math.abs(sample.squash)<.02) {
        stuffingBounds.setFromObject(sample.mesh);
        sample.footing = sample.mesh.position.y-stuffingBounds.min.y;
      }
      sample.squashRate -= Math.min(.2,.075*speed)*stuffingFrequency;
    }
    if (!sample.squashRate && !sample.squash) return;
    sample.squashRate -= (stuffingFrequency**2*sample.squash+2*.42*stuffingFrequency*sample.squashRate)*STEP;
    sample.squash = clamp(sample.squash+sample.squashRate*STEP,-.18,.08);
    if (Math.abs(sample.squash)<.001 && Math.abs(sample.squashRate)<.02) sample.squash = sample.squashRate = 0;
  }

  function applyStuffing(sample) {
    const mesh = sample.mesh;
    if (!sample.squash) {
      mesh.matrixAutoUpdate = true;
      return;
    }
    mesh.matrixAutoUpdate = false;
    mesh.matrix.compose(mesh.position,mesh.quaternion,mesh.scale);
    const floor = mesh.position.y-sample.footing, spread = 1-sample.squash*.5;
    squashMatrix.makeScale(spread,1+sample.squash,spread);
    squashMatrix.setPosition(mesh.position.x*(1-spread),floor*-sample.squash,mesh.position.z*(1-spread));
    mesh.matrix.premultiply(squashMatrix);
    mesh.matrixWorldNeedsUpdate = true;
  }

  function trackGrip() {
    if (grippedPrize) {
      const {active,motion,gripCount,slipSpeed} = grippedPrize;
      const falling = active && motion.y < -.25;
      if (active && gripCount<strongestGrip && (slipSpeed>.19 || falling)) {
        slipUntil = clock+.40;
        strongestGrip = gripCount;
      }
      if (!active || gripCount===0) grippedPrize = null;
    }
    if (!grippedPrize) {
      grippedPrize = physics.prizes.find(prize=>prize.active && prize.gripCount>=2 &&
        prize.position.y>m.trayHeight*scale+.33) ?? null;
      strongestGrip = grippedPrize?.gripCount ?? 0;
    }
  }

  function interpolate(sample,body,alpha) {
    currentRotation.copy(body.rotation());
    sample.mesh.position.copy(sample.position).lerp(body.translation(),alpha);
    sample.mesh.quaternion.copy(sample.rotation).slerp(currentRotation,alpha);
  }

  function interpolatePrize(sample,item,alpha) {
    sample.mesh.position.copy(sample.position).lerp(item.position,alpha);
    sample.mesh.quaternion.copy(sample.rotation).slerp(item.rotation,alpha);
  }

  function draw(alpha,dt) {
    displayAnchor.copy(previousAnchor).lerp(anchor,alpha);
    claw.rail.position.set(0,railHeight,displayAnchor.z);
    claw.carriage.position.copy(displayAnchor);
    interpolate(rigMeshes[0],physics.head,alpha);
    physics.fingers.forEach(({body},index)=>interpolate(rigMeshes[index+1],body,alpha));
    let prizesMoving = false;
    frameStats.awake = 0;
    physics.prizes.forEach((item,index)=>{
      if (!item.active) return;
      if (item.awake) frameStats.awake++;
      if (item.awake || item.delivery) prizesMoving = true;
      const sample = prizeSnapshots[index];
      interpolatePrize(sample,item,alpha);
      applyStuffing(sample);
      for (const part of item.flex) sample.mesh.userData.updateFlex(part,alpha);
    });
    // Redraw the shadow map only while something that casts a shadow moves: the claw
    // (any stage but a quiet aim or the pause after release) or a prize that is awake.
    const clawMoving = (stage!=='aim' && !(stage==='settle' && elapsed>.5)) || tensionLimitedAim || velocity.lengthSq()>.0001;
    if ((clawMoving || prizesMoving) && ++shadowFrames>=(lite || resolution<1 ? 3 : 2)) {
      renderer.shadowMap.needsUpdate = true;
      shadowFrames = 0;
    }
    // Bound the expensive vertex and normal work when an entire pile moves.
    let surfacesUpdated=0;
    for (let checked=0;checked<deformableParts.length && surfacesUpdated<6;checked++) {
      const {prize,part,update}=deformableParts[surfaceCursor];
      surfaceCursor=(surfaceCursor+1)%deformableParts.length;
      if (prize.active && update(part)) surfacesUpdated++;
    }
    if (stage==='aim' && !album.open && !physics.prizes.some(item=>item.active && item.delivery && !item.delivery.received)) prizeReveal.showNext();
    displayAttachment.set(0,ATTACH_Y,0).applyQuaternion(claw.spindle.quaternion).add(claw.spindle.position);
    claw.updateCable(displayAnchor,displayAttachment,length);
    claw.updateLinkage();
    peekOffset.copy(viewOffsets[view]).applyAxisAngle(vertical,view===0 ? lookAngle : 0);
    cameraOffset.lerp(peekOffset,reduceMotion.matches ? 1 : 1-Math.exp(-14*dt));
    // Portrait frames a playable section of the pile. Follow the quiet trolley,
    // not the swinging head, so the first contact stays readable after dropping.
    // The frame also takes in the topper sign above the machine.
    focus.set(portrait ? displayAnchor.x*.80 : 0,(portrait ? 1.9 : 1.8)*scale,portrait ? displayAnchor.z*.80 : 0);
    target.lerp(focus,reduceMotion.matches ? 1 : 1-Math.exp(-9*dt));
    const framing = portrait ? Math.max(.93,.52/camera.aspect) : Math.max(1.1,.99/camera.aspect);
    camera.position.copy(cameraOffset).multiplyScalar(framing).add(target);
    camera.lookAt(target);
    const fov = view===craneView ? craneFov : baseFov;
    if (camera.fov!==fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (view===craneView) {
      camera.position.copy(craneLens).applyQuaternion(claw.spindle.quaternion).add(claw.spindle.position);
      camera.quaternion.copy(claw.spindle.quaternion).multiply(craneTilt);
    }
    const horizontalSpeed = carryDelta.copy(anchor).sub(previousAnchor).length()/STEP;
    audio.update(horizontalSpeed/clawScale,(length-previousLength)/(STEP*clawScale),physics.state.tension/(clawScale*loadScale));
    flapVelocity += (-deliveryFlap.rotation.x*32-flapVelocity*8)*dt;
    deliveryFlap.rotation.x = clamp(deliveryFlap.rotation.x+flapVelocity*dt,-.58,.055);
    const seconds = performance.now()/1000;
    animateCabinet(seconds,reduceMotion.matches);
    animateRoom(reduceMotion.matches ? 0 : seconds);
    updateShadows(prizeMeshes);
    // A prize card borrows this renderer; doing it here keeps it before the frame is drawn.
    prizeReveal.renderPending();
    frameStats.shadow = renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate;
    renderer.render(scene,camera);
    frameStats.calls = renderer.info.render.calls;
  }

  if (software) useMatteShading(scene);
  reset();
  showView(0);
  resetButton.disabled = false;
  // Once the machine is up, get the prize card's shaders ready before the first win.
  // Every current animal shares the same fabric, face and trim materials.
  setTimeout(()=>portraitRenderer.prepare([{kind:zooKinds[0],variant:0},{kind:zooKinds.find(kind=>plush[kind].special) ?? zooKinds[1],variant:0}])
    .catch(error=>console.warn('Prize card shaders were not prepared',error)),1200);
  // Judge the resolution over 2.5 s windows. A lower resolution is kept only when
  // it made frames faster: a screen capped at 30 Hz (a phone in low power mode) or a
  // busy CPU gains nothing from it, so the drop is undone and not tried again.
  // After 10 s of comfortable frames (5 s in software mode, which aims for 30 fps)
  // the resolution climbs one notch.
  let windowTime = 0, windowFrames = 0, windowMs = 0, goodTime = 0;
  let trial = null, dropLocked = false, raiseLocked = false, raised = false;
  function setResolution(value) {
    resolution = value;
    renderer.setPixelRatio(resolution);
    showPileDetail();
  }
  function tuneResolution(frameMs,dt) {
    // Slow frames count too: they are what the drop is for. Only a stall
    // (a hidden tab, a long load) is left out.
    if (!(frameMs>0 && frameMs<1000) || document.hidden) return;
    windowTime += dt;
    windowFrames++;
    windowMs += frameMs;
    if (windowTime<2.5) return;
    const average = windowMs/windowFrames;
    windowTime = windowFrames = windowMs = 0;
    if (trial) {
      if (average>trial.before*.9) { setResolution(trial.from); dropLocked = true; }
      trial = null;
      goodTime = 0;
      return;
    }
    if (average>slowFrame) {
      goodTime = 0;
      if (raised) raiseLocked = true;
      raised = false;
      if (!dropLocked && resolution>minResolution) {
        trial = {from:resolution,before:average};
        setResolution(Math.max(minResolution,resolution*.86));
      }
      return;
    }
    goodTime = average<easyFrame ? goodTime+2.5 : 0;
    if (goodTime>=easyTime && !raiseLocked && resolution<maxResolution) {
      setResolution(Math.min(maxResolution,resolution/.86));
      raised = true;
      goodTime = 0;
    }
  }

  // At 120 Hz a 30 Hz screen needs four steps a frame. Past that, drop the backlog:
  // the game runs a moment slower instead of spending the next frame catching up.
  const maxStepsPerFrame = 4;
  let last = performance.now(), accumulator = 0;
  renderer.setAnimationLoop(now => {
    const frameMs = now-last;
    const dt = clamp(frameMs/1000,0,.075);
    last = now;
    tuneResolution(frameMs,dt);
    accumulator += dt;
    const physicsStart = performance.now();
    let steps = 0;
    while (accumulator >= STEP && steps<maxStepsPerFrame) {
      step();
      accumulator -= STEP;
      steps++;
    }
    const capped = accumulator>=STEP;
    if (capped) accumulator %= STEP;
    const drawStart = performance.now();
    draw(accumulator/STEP,dt);
    debug?.record(frameMs,drawStart-physicsStart,performance.now()-drawStart,steps,capped,resolution,frameStats);
  });
}

start().catch(error => {
  status.textContent = '3D 기계를 열지 못했어요. WebGL을 지원하는 브라우저에서 새로고침해 주세요.';
  console.error(error);
});


