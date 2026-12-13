import {MathUtils, Quaternion, Vector3} from 'three';
import {createRecovery} from './claw-recovery.js';
import {machine as m,cabinetScale as scale,clawScale,railHeight,chute,returnRamp,loadScale,impactScale} from '../content/machines/bridge-box.js';
import {plush} from '../content/prizes/plush/catalog.js';
import {POSE_SIZE} from '../content/prizes/plush/stuffing.js';
import {clawProfile} from '../content/claws/three-finger-profile.js';
import {createPhysics,HOME_LENGTH,MAX_LENGTH} from './physics.js';
import {STEP,RIG_AT,BODY_SIZE,PRIZES_AT,PRIZE_SIZE} from './sim-shared.js';

// The game itself: the claw's stages, the grip and delivery checks, and the physics.
// It touches no page or WebGL state, so it runs in a worker (sim-worker.js) or, as a
// fallback, on the main thread. The drawing side gets everything through snapshots.

export const messages = {aim:'조준 중',lower:'집게가 내려갑니다',close:'집게가 닫힙니다',lift:'집게를 올리는 중',recover:'집게의 걸림을 푸는 중',carry:'배출구로 이동 중',release:'집게를 여는 중',settle:'상품이 멈출 때까지 기다리는 중'};
const slipMessage = '인형이 집게에서 미끄러지고 있어요';
const roundTime = 30;
const axes = ['x','z'];
const {clamp,lerp} = MathUtils;
const ease = value => value*value*(3-2*value);
// At 120 Hz a 30 Hz screen needs four steps a frame. Past that, drop the backlog:
// the game runs a moment slower instead of spending the next frame catching up.
const maxStepsPerTick = 4;


export async function createSimulation() {
  const physics = await createPhysics();
  const recovery = createRecovery({x:m.bounds.x*scale,z:m.bounds.z*scale},HOME_LENGTH,MAX_LENGTH,clawScale);
  const input = {direction:[0,0],view:0};
  const rig = Array.from({length:4},()=>({position:new Vector3(),rotation:new Quaternion()}));
  const anchor = new Vector3(0,railHeight,0);
  const previousAnchor = anchor.clone();
  const from = new Vector3();
  const carryTarget = new Vector3(chute.x,railHeight,chute.z);
  const extentUp = new Vector3(), pieceRotation = new Quaternion();
  const vertical = new Vector3(0,1,0);
  const velocity = new Vector3();
  const desired = new Vector3();
  const trolleySpeed = 1.36*clawScale, trolleyBrake = 30*clawScale, motorResponse = 30;
  let events = [];
  let message = '', dropDisabled = true;
  let clock = 0, slipUntil = 0, accumulator = 0;
  let grippedPrize = null, strongestGrip = 0;
  let stage = 'aim', elapsed = 0, inputView = null;
  let length = HOME_LENGTH, previousLength = length, startingLength = length, blockedFor = 0, unhooking = false;
  let total = 0, previousScore = 0;
  let started = false;
  let snagTime = 0, stalledFor = 0, releaseStarted = 0, reboundUntil = 0, wasSnagged = false;
  let tensionLimitedAim = false;
  let timeLeft = roundTime, timerRunning = false;

  const emit = (...event) => events.push(event);
  function say(text) {
    if (message===text) return;
    message = text;
    emit('status',text);
  }
  function showTime() {
    emit('timer',Math.ceil(timeLeft),timerRunning && timeLeft<=10);
  }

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
    emit('stage',name);
    say(messages[name]);
    dropDisabled = name !== 'aim' || physics.prizes.every(prize=>!prize.active || prize.delivery);
    emit('drop',dropDisabled);
  }

  function begin(fromTimer) {
    if (dropDisabled) return;
    tensionLimitedAim = false;
    started = true;
    if (fromTimer) emit('begin');
    slipUntil = 0;
    grippedPrize = null;
    strongestGrip = 0;
    blockedFor = 0;
    recovery.reset();
    velocity.set(0,0,0);
    setStage('lower');
  }

  function cache() {
    previousAnchor.copy(anchor);
    rig[0].position.copy(physics.head.translation());
    rig[0].rotation.copy(physics.head.rotation());
    physics.fingers.forEach(({body},index)=>{
      rig[index+1].position.copy(body.translation());
      rig[index+1].rotation.copy(body.rotation());
    });
    for (const item of physics.prizes) {
      if (!item.active) continue;
      item.previousPosition.copy(item.position);
      item.previousRotation.copy(item.rotation);
    }
  }

  function reset(layout) {
    const {floor,top} = layout;
    physics.reset(floor.filter(prize=>prize.batch===0));
    total = previousScore = 0;
    started = false;
    clock = accumulator = 0;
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
      prize.previousPosition = new Vector3();
      prize.previousRotation = new Quaternion();
      prize.flexSent = true;
    }
    cache();
    events = [];
    message = '';
    setStage('aim');
    return physics.prizes.map(({kind,variant,size,layer,flex})=>({kind,variant,size,layer,parts:flex.length}));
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
    const right = input.direction[0], down = input.direction[1];
    if (!right && !down) inputView = null;
    else inputView ??= input.view;
    const facing = m.views[inputView ?? input.view], x = facing[0], z = facing[2];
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
      if (!timerRunning && !dropDisabled && (input.direction[0] || input.direction[1])) timerRunning = true;
      if (timerRunning) {
        const shown = Math.ceil(timeLeft);
        timeLeft = Math.max(0,timeLeft-STEP);
        if (Math.ceil(timeLeft)!==shown) showTime();
        if (timeLeft===0) { begin(true); return; }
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
      if (obstructed) say('집게가 걸려 기울고 있어요');
      else if (physics.state.contactCount===1 && support>2/clawScale) say('집게발 하나가 먼저 닿았어요');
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
      say(rebounding ? '걸림이 풀려 집게가 흔들려요' : unhooking ? '걸린 집게를 풀고 있어요' :
        tugging ? '걸린 집게를 당기는 중' : clock<slipUntil ? slipMessage : messages.lift);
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
          say('줄을 느슨하게 풀었어요. 스틱으로 옆으로 이동하세요');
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
      say(total>previousScore ? '인형 획득!' : '바뀐 배치에서 다시 조준하세요');
      previousScore = total;
      if (dropDisabled) say('모두 획득! 배치를 초기화해 다시 플레이하세요');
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
    if (physics.state.material) emit('impact',physics.state.material,physics.state.impact/impactScale);
    if ((stage==='lift' || stage==='carry') && !unhooking) trackGrip();
    if (stage==='carry') say(clock<slipUntil ? slipMessage : messages.carry);
    physics.prizes.forEach((item,index) => {
      if (!item.active) return;
      // Stuffing squash is drawing only: pass the landing on.
      if (item.impactSpeed) {
        emit('land',index,item.impactSpeed);
        item.impactSpeed = 0;
      }
      if (!item.delivery && clearedOpening(item)) {
        if (!started) {
          physics.discardPrize(item);
          return;
        }
        item.delivery = {started:clock,received:0};
        total++;
        emit('won',item.kind,item.variant);
      }
      if (!item.delivery) return;
      const age = clock-item.delivery.started;
      if (!item.delivery.received && item.position.z>(returnRamp.opening.front-.24)*scale) {
        item.delivery.received = clock;
        emit('received');
      }
      if ((item.delivery.received && clock-item.delivery.received>.75) || age>3.8) {
        if (!item.delivery.received) emit('prize');
        physics.discardPrize(item);
      }
    });
  }

  function writeBody(out,at,before,body) {
    before.position.toArray(out,at);
    before.rotation.toArray(out,at+3);
    const p = body.translation(), q = body.rotation();
    out[at+7] = p.x; out[at+8] = p.y; out[at+9] = p.z;
    out[at+10] = q.x; out[at+11] = q.y; out[at+12] = q.z; out[at+13] = q.w;
  }

  // Each snapshot is new memory, handed to the other thread without a copy.
  function snapshot(steps,capped,ms) {
    const prizes = physics.prizes;
    const pose = new Float32Array(PRIZES_AT+prizes.length*PRIZE_SIZE);
    previousAnchor.toArray(pose,0);
    anchor.toArray(pose,3);
    pose[6] = previousLength; pose[7] = length;
    pose[8] = physics.state.tension;
    pose[9] = accumulator/STEP;
    writeBody(pose,RIG_AT,rig[0],physics.head);
    physics.fingers.forEach(({body},index)=>writeBody(pose,RIG_AT+(index+1)*BODY_SIZE,rig[index+1],body));
    // Soft parts go only for prizes whose cloth still moves, plus once after it stops.
    let flexCount = 0;
    for (const item of prizes) {
      if (item.active && (item.clothTime>0 || item.flexSent)) flexCount += 1+item.flex.length*POSE_SIZE;
    }
    const flex = new Float32Array(flexCount);
    let at = 0;
    prizes.forEach((item,index)=>{
      const o = PRIZES_AT+index*PRIZE_SIZE;
      if (!item.active) return;
      item.previousPosition.toArray(pose,o);
      item.previousRotation.toArray(pose,o+3);
      item.position.toArray(pose,o+7);
      item.rotation.toArray(pose,o+10);
      pose[o+14] = 1;
      pose[o+15] = item.awake ? 1 : 0;
      pose[o+16] = item.delivery ? (item.delivery.received ? 1 : 2) : 0;
      if (!(item.clothTime>0 || item.flexSent)) return;
      item.flexSent = item.clothTime>0;
      flex[at++] = index;
      for (const part of item.flex) { part.writePose(flex,at); at += POSE_SIZE; }
    });
    const state = {stage,elapsed,tensionLimitedAim,trolleyMoving:velocity.lengthSq()>.0001,total,steps,capped,ms,events};
    events = [];
    return {pose,flex,state};
  }

  return {
    input,
    physics,
    reset(layout) {
      const prizes = reset(layout);
      return {prizes,snapshot:snapshot(0,false,0)};
    },
    drop() { begin(false); },
    tick(dt) {
      const start = performance.now();
      accumulator += dt;
      let steps = 0;
      while (accumulator >= STEP && steps<maxStepsPerTick) {
        step();
        accumulator -= STEP;
        steps++;
      }
      const capped = accumulator>=STEP;
      if (capped) accumulator %= STEP;
      return snapshot(steps,capped,performance.now()-start);
    }
  };
}
