import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import './style.css';
import {createAlbum} from './album.js';
import {connectOrientation} from './orientation.js';
import {connectPanel} from './panel.js';
import {createPortraitRenderer,createPrizeReveal} from './prize-reveal.js';
import {makeContactShadows} from './contact-shadows.js';
import {lite,softwareRendering as software} from './device.js';
import {useMatteShading} from './matte.js';
import {createMachineAudio} from './audio.js';
import {machine as m,cabinetScale as scale,clawScale,railHeight,loadScale,metersPerUnit} from '../content/machines/bridge-box.js';
import {disposePlush,makePlush} from '../content/prizes/plush/model.js';
import {createPrizeLayout,maximumPrizeCount} from '../content/prizes/plush/layout.js';
import {createSoftPart,POSE_SIZE} from '../content/prizes/plush/stuffing.js';
import {createPlushBatch} from '../content/prizes/plush/part-batch.js';
import {makeClaw} from '../content/claws/three-finger.js';
import {plush,plushProfile,zooKinds} from '../content/prizes/plush/catalog.js';
import {makeCabinet,animateCabinet} from './models.js';
import {animateRoom} from './room.js';
import {connectInput} from './input.js';
import {createDebugPanel} from './debug-panel.js';
import {connectSimulation} from './sim-client.js';
import {STEP,ATTACH_Y,RIG_AT,BODY_SIZE,PRIZES_AT,PRIZE_SIZE} from './sim-shared.js';

const status = document.querySelector('#status');
const dropButton = document.querySelector('#drop');
const resetButton = document.querySelector('#reset');
const score = document.querySelector('#score');
const audio = createMachineAudio(document.querySelector('#sound'));
const album = createAlbum();
const {clamp} = T.MathUtils;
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
  if (debug) Object.defineProperty(debug.totals,'renderer',{value:renderer});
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

  const prizeMeshes = [];
  const deformableParts = [];
  let surfaceCursor = 0;
  const updateShadows = makeContactShadows(scene,maximumPrizeCount);
  const plushBatch = createPlushBatch(scene);
  const rigMeshes = [claw.spindle,...claw.fingers];
  // The drawing side's copy of the prizes, filled from the simulation's snapshots.
  // The same shape as the physics prizes where the bench and the debug hooks read them.
  const prizes = [];
  const anchor = new T.Vector3(0,railHeight,0);
  const previousAnchor = anchor.clone();
  const displayAnchor = anchor.clone();
  const displayAttachment = new T.Vector3();
  const carryDelta = new T.Vector3();
  const vertical = new T.Vector3(0,1,0);
  const blendPosition = new T.Vector3(), blendRotation = new T.Quaternion();
  let flapVelocity = 0;
  const stuffingFrequency = 34, stuffingBounds = new T.Box3(), squashMatrix = new T.Matrix4();
  let view = 0;
  let length = 0, previousLength = 0, tension = 0, alpha = 0;
  let pose = null;
  let sim = {stage:'aim',elapsed:0,tensionLimitedAim:false,trolleyMoving:false,total:0,steps:0,capped:false,ms:0};
  let waiting = false, resetting = true, pendingDt = 0, dropRequested = false;
  let freshSteps = 0, freshCapped = false, freshMs = 0;
  const timer = document.querySelector('#timer');
  const physicsView = {prizes};
  if (debug) Object.defineProperty(debug.totals,'physics',{value:physicsView});

  function showView(index) {
    view = index;
    for (const button of document.querySelectorAll('[data-view]')) {
      button.setAttribute('aria-pressed',String(Number(button.dataset.view)===index));
    }
  }
  const controls = connectInput({drop:begin,reset,changeView:showView});

  function pressDrop() {
    audio.click();
    dropButton.animate([{transform:'translateY(3px)'},{transform:'translateY(0)'}],{duration:160});
  }

  function begin() {
    if (dropButton.disabled || resetting) return;
    audio.unlock();
    pressDrop();
    dropRequested = true;
    dropButton.disabled = true;
    controls.setEnabled(false);
  }

  const simulation = await connectSimulation(receive,{inline:params.has('inline')});
  if (debug) debug.totals.worker = simulation.worker;

  // Events come in the order the simulation raised them, a frame's worth at a time.
  function handle(event) {
    const [type,a,b] = event;
    if (type==='status') status.textContent = a;
    else if (type==='stage') { if (a==='aim') renderer.shadowMap.needsUpdate = true; }
    else if (type==='timer') { timer.textContent = String(a); timer.classList.toggle('urgent',b); }
    else if (type==='drop') { dropButton.disabled = a; controls.setEnabled(!a); }
    else if (type==='begin') pressDrop();
    else if (type==='impact') audio.impact(a,b);
    else if (type==='land') landStuffing(prizes[a],b);
    else if (type==='won') {
      album.record(a,b);
      prizeReveal.add(a,b);
    } else if (type==='received') {
      flapVelocity = -3.3;
      audio.delivery();
    } else if (type==='prize') audio.prize();
  }

  function applySnapshot(snapshot) {
    pose = snapshot.pose;
    previousAnchor.fromArray(pose,0);
    anchor.fromArray(pose,3);
    previousLength = pose[6];
    length = pose[7];
    tension = pose[8];
    alpha = pose[9];
    sim = snapshot.state;
    const flex = snapshot.flex;
    for (let at=0;at<flex.length;) {
      const prize = prizes[flex[at++]];
      for (const part of prize.flex) { part.readPose(flex,at); at += POSE_SIZE; }
    }
    prizes.forEach((prize,index)=>{
      const o = PRIZES_AT+index*PRIZE_SIZE;
      const active = pose[o+14]===1;
      if (prize.active && !active) prize.sample.mesh.visible = false;
      prize.active = active;
      if (!active) return;
      prize.position.fromArray(pose,o+7);
      prize.awake = pose[o+15]===1;
      prize.delivery = pose[o+16]!==0;
      prize.falling = pose[o+16]===2;
    });
    for (const event of sim.events) handle(event);
    score.textContent = String(sim.total);
    // Stuffing springs back on the simulation's clock.
    for (let i=0;i<sim.steps;i++) for (const prize of prizes) if (prize.active) settleStuffing(prize.sample);
    freshSteps += sim.steps;
    freshCapped ||= sim.capped;
    freshMs += sim.ms;
  }

  function receive(snapshot) {
    waiting = false;
    if (!resetting) applySnapshot(snapshot);
  }

  async function reset() {
    if (resetting && prizes.length) return;
    resetting = true;
    dropButton.disabled = true;
    controls.setEnabled(false);
    const {prizes:list,snapshot} = await simulation.reset(createPrizeLayout());
    plushBatch.clear();
    for (const mesh of prizeMeshes) {scene.remove(mesh); disposePlush(mesh);}
    prizeMeshes.length=0;
    deformableParts.length=0;
    surfaceCursor=0;
    prizes.length=0;
    prizeReveal.reset();
    score.textContent = '0';
    deliveryFlap.rotation.x = flapVelocity = 0;
    renderer.shadowMap.needsUpdate = true;
    for (const {kind,variant,size,layer} of list) {
      const mesh=makePlush(kind,variant,size,{compact:true,showPile:layer===1 || resolution>1.01,lite});
      if (software) useMatteShading(mesh);
      scene.add(mesh);
      prizeMeshes.push(mesh);
      const flex = [];
      plushProfile(kind).forEach((piece,index)=>{
        if (piece.visible!==false) flex.push(createSoftPart(index,kind,piece,size,()=>null));
      });
      const prize = {kind,variant,size,layer,flex,active:true,awake:false,delivery:false,falling:false,position:new T.Vector3(),
        sample:{mesh,squash:0,squashRate:0,footing:0}};
      prizes.push(prize);
      for (const part of flex) deformableParts.push({prize,part,update:mesh.userData.updateSurface});
    }
    plushBatch.build(prizeMeshes);
    applySnapshot(snapshot);
    showPileDetail();
    pendingDt = 0;
    resetting = false;
  }

  // The fuzzy pile layer is the first detail to go at the lowest resolution.
  function showPileDetail() {
    const visible = resolution>.74;
    plushBatch.setPileVisible(visible);
    for (const mesh of prizeMeshes) mesh.traverse(child=>{
      if (child.name==='plush-pile') child.visible = visible;
    });
  }

  // Stuffing flattens on landing and springs back with a small overshoot.
  // Compression grows with impact speed: about 12% for a fall out of a raised claw.
  function landStuffing(prize,impactSpeed) {
    const sample = prize.sample, speed = impactSpeed*metersPerUnit;
    if (Math.abs(sample.squash)<.02) {
      const box = sample.mesh.userData.plushBox;
      sample.mesh.updateMatrixWorld();
      if (box) stuffingBounds.copy(box).applyMatrix4(sample.mesh.matrixWorld);
      else stuffingBounds.setFromObject(sample.mesh);
      sample.footing = sample.mesh.position.y-stuffingBounds.min.y;
    }
    sample.squashRate -= Math.min(.2,.075*speed)*stuffingFrequency;
  }

  function settleStuffing(sample) {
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

  // Each pose in a snapshot is stored before and after the latest step.
  function place(object,at) {
    object.position.fromArray(pose,at).lerp(blendPosition.fromArray(pose,at+7),alpha);
    object.quaternion.fromArray(pose,at+3).slerp(blendRotation.fromArray(pose,at+10),alpha);
  }

  function draw(dt) {
    displayAnchor.copy(previousAnchor).lerp(anchor,alpha);
    claw.rail.position.set(0,railHeight,displayAnchor.z);
    claw.carriage.position.copy(displayAnchor);
    rigMeshes.forEach((mesh,index)=>place(mesh,RIG_AT+index*BODY_SIZE));
    let prizesMoving = false;
    frameStats.awake = 0;
    prizes.forEach((item,index)=>{
      if (!item.active) return;
      if (item.awake) frameStats.awake++;
      if (item.awake || item.delivery) prizesMoving = true;
      place(item.sample.mesh,PRIZES_AT+index*PRIZE_SIZE);
      applyStuffing(item.sample);
      for (const part of item.flex) item.sample.mesh.userData.updateFlex(part,alpha);
    });
    // Redraw the shadow map only while something that casts a shadow moves: the claw
    // (any stage but a quiet aim or the pause after release) or a prize that is awake.
    const clawMoving = (sim.stage!=='aim' && !(sim.stage==='settle' && sim.elapsed>.5)) || sim.tensionLimitedAim || sim.trolleyMoving;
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
    if (sim.stage==='aim' && !album.open && !prizes.some(item=>item.active && item.falling)) prizeReveal.showNext();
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
    audio.update(horizontalSpeed/clawScale,(length-previousLength)/(STEP*clawScale),tension/(clawScale*loadScale));
    flapVelocity += (-deliveryFlap.rotation.x*32-flapVelocity*8)*dt;
    deliveryFlap.rotation.x = clamp(deliveryFlap.rotation.x+flapVelocity*dt,-.58,.055);
    const seconds = performance.now()/1000;
    animateCabinet(seconds,reduceMotion.matches);
    animateRoom(reduceMotion.matches ? 0 : seconds);
    updateShadows(prizeMeshes);
    plushBatch.update();
    // A prize card borrows this renderer; doing it here keeps it before the frame is drawn.
    prizeReveal.renderPending();
    frameStats.shadow = renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate;
    renderer.render(scene,camera);
    frameStats.calls = renderer.info.render.calls;
  }

  if (software) useMatteShading(scene);
  await reset();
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

  // The simulation steps on its own thread while this one draws. A new tick goes out
  // once the last snapshot is back, so a slow step delays the next one instead of queueing.
  let last = performance.now();
  renderer.setAnimationLoop(now => {
    const frameMs = now-last;
    const dt = clamp(frameMs/1000,0,.075);
    last = now;
    tuneResolution(frameMs,dt);
    if (!resetting) pendingDt = Math.min(pendingDt+dt,.075);
    const physicsStart = performance.now();
    if (!waiting && !resetting) {
      waiting = true;
      const message = {dt:pendingDt,direction:controls.direction,view,drop:dropRequested};
      pendingDt = 0;
      dropRequested = false;
      simulation.tick(message);
    }
    const drawStart = performance.now();
    draw(dt);
    // With the worker, physics time is the worker's own: it overlaps the drawing.
    debug?.record(frameMs,simulation.worker ? freshMs : drawStart-physicsStart,performance.now()-drawStart,freshSteps,freshCapped,resolution,frameStats);
    freshSteps = freshMs = 0;
    freshCapped = false;
  });
}

start().catch(error => {
  status.textContent = '3D 기계를 열지 못했어요. WebGL을 지원하는 브라우저에서 새로고침해 주세요.';
  console.error(error);
});


