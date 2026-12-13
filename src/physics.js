import R from '@dimforge/rapier3d-compat';
import {Vector3, Quaternion} from 'three';
import {physicsRate} from './device.js';
import {machine as m,cabinetScale as scale,clawScale,railHeight,trayPanels,chuteGuards,returnRamp,enclosure,gravity,loadScale,impactScale,metersPerUnit} from '../content/machines/bridge-box.js';
import {plush,plushProfile,plushPose,plushBounds} from '../content/prizes/plush/catalog.js';
import {createSoftPart} from '../content/prizes/plush/stuffing.js';
import {clawProfile as profile,fingerProfile,bladeCurve,BLADE_SEGMENTS,jawAngle,closedFraction} from '../content/claws/three-finger-profile.js';

export const STEP = 1/physicsRate;
export const HOME_LENGTH = .20*clawScale;
export const ATTACH_Y = .185*clawScale;
export const MAX_LENGTH = 2.98*clawScale;
const forceScale = clawScale*clawScale;
const plushAirDamping = .18;
// Light stuffed toys keep tumbling in the air; contact friction, not drag, settles them.
const plushSpinDamping = .35;
const clothSettleTime = .75;
const clothMotionSpeed = .10*clawScale;
const quietBeforeSleep = .42;
const landingSpeed = .45/metersPerUnit;
const up = new Vector3(0,1,0);

export async function createPhysics() {
  await R.init();
  const world = new R.World({x:0,y:-gravity,z:0});
  const contactEvents = new R.EventQueue(true);
  world.timestep = STEP;
  world.numSolverIterations = 12;
  // Up to ten CCD substeps keep the 120 Hz claw exact. At a test rate of 60 Hz each step
  // covers twice the distance, more contacts trigger substeps, and a Galaxy Note 9 spent
  // about 16 ms per step instead of 6, so slower rates allow one.
  world.maxCcdSubsteps = physicsRate<120 ? 1 : 10;
  const materials = new Map();
  const fixed = (shape,x,y,z,material,friction=.55) => {
    const collider = world.createCollider(shape.setTranslation(x*scale,y*scale,z*scale).setFriction(friction));
    materials.set(collider.handle,material);
    return collider;
  };
  const cuboid = (x,y,z) => R.ColliderDesc.cuboid(x*scale,y*scale,z*scale);
  for (const {minX,maxX,minZ,maxZ} of trayPanels) {
    fixed(cuboid((maxX-minX)/2,.038,(maxZ-minZ)/2),(maxX+minX)/2,m.trayHeight-.038,(maxZ+minZ)/2,'tray');
  }
  const rampRotation = new Quaternion().setFromAxisAngle(new Vector3(1,0,0),returnRamp.slope);
  fixed(cuboid(...returnRamp.size.map(value=>value/2)).setRotation(rampRotation)
    .setFrictionCombineRule(R.CoefficientCombineRule.Min),...returnRamp.center,'tray',.095);
  for (const x of [m.chute.x-.57,m.chute.x+.57]) {
    fixed(cuboid(.026,.27,.76),x,.27,.78,'tray');
  }
  fixed(cuboid(.55,.13,.025),m.chute.x,.13,.067,'tray');
  fixed(cuboid(.56,.06,.04),m.chute.x,.08,1.49,'tray');
  for (const {size,position} of chuteGuards) {
    fixed(cuboid(...size.map(value=>value/2)),...position,'acrylic');
  }
  const glassHeight = (enclosure.roofBottom-enclosure.glassBottom)/2;
  const glassY = enclosure.glassBottom+glassHeight;
  const wallHalfZ = (enclosure.frontZ-enclosure.backZ)/2+.05;
  const wallMidZ = (enclosure.frontZ+enclosure.backZ)/2;
  const lowFriction = shape=>shape.setFrictionCombineRule(R.CoefficientCombineRule.Min);
  for (const side of [-1,1]) {
    fixed(lowFriction(cuboid(.024,glassHeight,wallHalfZ)),side*(enclosure.sideX+.024),glassY,wallMidZ,'glass',.19);
    const glassZ = side<0 ? enclosure.backZ : enclosure.frontZ;
    fixed(lowFriction(cuboid(enclosure.sideX+.036,glassHeight,.024)),0,glassY,glassZ+side*.024,'glass',.19);
  }
  fixed(lowFriction(cuboid(enclosure.sideX+.025,.043,wallHalfZ)),0,enclosure.roofBottom+.043,wallMidZ,'ceiling',.22);
  const prizes = [];
  const fingers = [];
  const flexibleColliders = new Map();
  const prizeByBody = new Map();
  let head;
  let anchorPrevious = new Vector3();
  let lengthPrevious = HOME_LENGTH;
  const ropePoint = new Vector3();
  const ropeDirection = new Vector3();
  const anchorVelocity = new Vector3();
  const bodyRotation = new Quaternion();
  const delta = new Vector3();
  const segmentRotation = new Quaternion();
  const inverseHead = new Quaternion(), jointRotation = new Quaternion();
  const springImpulse = new Vector3(), contactDirection = new Vector3();
  const state = {slack:0,tension:0,distance:HOME_LENGTH,touching:false,hardContact:false,contactCount:0,bearingCount:0,support:0,resistance:0,sideLoad:0,roofLoad:0,impact:0,material:null,escape:new Vector3(),ropePoint};

  function createRig() {
    const height = railHeight-HOME_LENGTH-ATTACH_Y;
    head = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,height,0)
      .setCcdEnabled(true).setSoftCcdPrediction(.009).setLinearDamping(.04).setAngularDamping(.35).setCanSleep(false)
      .setAdditionalSolverIterations(6));
    const housing = [
      world.createCollider(R.ColliderDesc.capsule(.102*clawScale,.095*clawScale).setTranslation(0,.022*clawScale,0).setMass(.405*clawScale).setFriction(.36),head),
      world.createCollider(R.ColliderDesc.cylinder(.026*clawScale,.112*clawScale).setTranslation(0,-.04*clawScale,0).setMass(.027*clawScale).setFriction(.35),head),
      world.createCollider(R.ColliderDesc.cylinder(.025*clawScale,.092*clawScale).setTranslation(0,-.228*clawScale,0).setMass(.018*clawScale).setFriction(.35),head)
    ];
    for (const angle of profile.angles) {
      const {hinge,axis,points} = fingerProfile(angle);
      const pivot = new Vector3().copy(hinge).multiplyScalar(clawScale);
      const initial = new Quaternion().setFromAxisAngle(axis,profile.open);
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pivot.x,height+pivot.y,pivot.z)
        .setRotation(initial).setCcdEnabled(true).setSoftCcdPrediction(.009).setCanSleep(false).setAdditionalSolverIterations(5));
      const colliders = [];
      const curve = bladeCurve(points);
      const samples = curve.getSpacedPoints(BLADE_SEGMENTS).map(point=>point.multiplyScalar(clawScale));
      const bladeLength = curve.getLength();
      for (let i=1;i<samples.length;i++) {
        const a=samples[i-1], b=samples[i];
        delta.copy(b).sub(a);
        const span=delta.length();
        const halfLength=span/2;
        segmentRotation.setFromUnitVectors(up,delta.normalize());
        const shape = R.ColliderDesc.capsule(halfLength,profile.bladeRadius*clawScale)
          .setRotation(segmentRotation).setTranslation((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
          .setMass(.126*span/bladeLength).setFriction(.38);
        colliders.push(world.createCollider(shape,body));
      }
      const tip = samples.at(-1);
      colliders.push(world.createCollider(R.ColliderDesc.ball(profile.padRadius*clawScale).setTranslation(tip.x,tip.y,tip.z)
        .setMass(.026*clawScale).setFriction(1.16),body));
      const joint = world.createImpulseJoint(R.JointData.revolute(pivot,{x:0,y:0,z:0},axis),head,body,true);
      joint.setContactsEnabled(false);
      joint.configureMotorModel(R.MotorModel.ForceBased);
      joint.setLimits(-.78,profile.open+.08);
      fingers.push({body,joint,colliders,axis});
    }
    state.collider = housing;
  }

  function reset(layout=[]) {
    if (head) {
      for (const {body} of fingers) world.removeRigidBody(body);
      world.removeRigidBody(head);
    }
    fingers.length = 0;
    for (const item of prizes) if (item.active) discardPrize(item);
    prizes.length = 0;
    flexibleColliders.clear();
    prizeByBody.clear();
    createRig();
    anchorPrevious.set(0,railHeight,0);
    lengthPrevious = HOME_LENGTH;
    state.slack = 0;
    state.tension = 0;
    state.distance = HOME_LENGTH;
    state.touching = false;
    state.hardContact = false;
    state.contactCount = state.bearingCount = state.support = state.resistance = state.sideLoad = state.roofLoad = state.impact = 0;
    state.material = null;
    state.escape.set(0,0,0);
    addPrizes(layout);
  }

  function discardPrize(item) {
    for (const collider of item.colliders) {
      flexibleColliders.delete(collider.handle);
    }
    prizeByBody.delete(item.body.handle);
    world.removeRigidBody(item.body);
    item.active=false;
  }

  function clearLoadingSpills() {
    for (let i=prizes.length-1;i>=0;i--) {
      const item=prizes[i];
      const {x,y,z}=item.body.translation();
      const inOpening=x<m.chute.edgeX*scale && z>m.chute.edgeZ*scale;
      if (!inOpening && y>=m.trayHeight*scale-.055) continue;
      discardPrize(item);
      prizes.splice(i,1);
    }
  }

  function addPrizes(layout) {
    for (const {position:[x,z],yaw,kind,variant,size,tilt=0,layer=0,lift=0} of layout) {
      const rotation = plushPose(kind,yaw,tilt);
      const clearance = plush[kind].shape ? -plushBounds(kind,rotation,size).min.y : .23*size;
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic()
        .setTranslation(x*scale,m.trayHeight*scale+clearance+lift,z*scale).setRotation(rotation)
        .setCcdEnabled(true).setSoftCcdPrediction(.012).setLinearDamping(plushAirDamping).setAngularDamping(plushSpinDamping));
      const flex = [], colliders = [];
      const pieces = plushProfile(kind);
      for (const [index,piece] of pieces.entries()) {
        if (piece.visible===false) continue;
        const mass = (index===0 ? plush[kind].bodyMass : index===1 ? plush[kind].headMass : piece.mass ?? .014)*(size/clawScale)**3*clawScale;
        const ear = piece.role ? piece.role==='ear' : index===4 || index===7;
        const attach = (extent,center,rotation,fraction) => {
          const half = extent.clone();
          const radius = Math.min(half.x,half.y,half.z)*(index===0 ? .70 : .86);
          const shape = R.ColliderDesc.roundCuboid(half.x-radius,half.y-radius,half.z-radius,radius)
            .setTranslation(center.x,center.y,center.z).setRotation(rotation).setMass(mass*fraction)
            .setFriction(plush[kind].friction*(ear ? .88 : 1))
            .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(.65*impactScale);
          const collider = world.createCollider(shape,body);
          colliders.push(collider);
          return collider;
        };
        const part = createSoftPart(index,kind,piece,size,attach);
        flex.push(part);
        for (const shape of part.shapes) flexibleColliders.set(shape.collider.handle,{part,shape});
      }
      // position, rotation, motion and spin hold the body's state after the latest step.
      // Reading them once per step keeps the WebAssembly getters, and their garbage, off the hot path.
      const prize = {kind,variant,body,size,layer,flex,colliders,active:true,
        gripMask:0,gripCount:0,slipSpeed:0,moving:false,clothTime:0,quietTime:0,impactSpeed:0,velocity:new Vector3(),apparentGravity:new Vector3(),
        position:new Vector3(x*scale,m.trayHeight*scale+clearance+lift,z*scale),rotation:rotation.clone(),motion:new Vector3(),spin:new Vector3(),awake:true};
      for (const part of flex) for (const shape of part.shapes) flexibleColliders.get(shape.collider.handle).prize=prize;
      prizes.push(prize);
      prizeByBody.set(body.handle,prize);
    }
  }

  function resolveRopePoint() {
    bodyRotation.copy(head.rotation());
    return ropePoint.set(0,ATTACH_Y,0).applyQuaternion(bodyRotation).add(head.translation());
  }

  function step(anchor,length,angle,holding,measureContact=true,lifting=false,gripStrength=4.6) {
    resolveRopePoint();
    ropeDirection.copy(anchor).sub(ropePoint);
    const distance = ropeDirection.length();
    const extension = distance-length;
    anchorVelocity.copy(anchor).sub(anchorPrevious).divideScalar(STEP);
    anchorPrevious.copy(anchor);
    // The winch pays line in and out on purpose; only the cable's own stretch is damped.
    const reelRate = Math.max(-3*clawScale,Math.min(3*clawScale,(length-lengthPrevious)/STEP));
    lengthPrevious = length;
    state.tension = 0;
    if (extension > 0) {
      ropeDirection.divideScalar(distance);
      const stretchRate = anchorVelocity.sub(head.velocityAtPoint(ropePoint)).dot(ropeDirection)-reelRate;
      // Steel cable barely stretches. Its damping is near critical for the claw
      // plus a prize, so the hoist climbs steadily instead of bouncing on the line.
      // The tension cap still lets a snag stall the winch and spring free.
      const stiffness = 1900*loadScale;
      const damping = (lifting ? 70 : 60)*impactScale;
      state.tension = Math.max(0,Math.min((lifting ? 62 : 48)*clawScale*loadScale,extension*stiffness+stretchRate*damping));
      head.applyImpulseAtPoint(ropeDirection.multiplyScalar(state.tension*STEP),ropePoint,true);
    }
    inverseHead.copy(bodyRotation).invert();
    for (const finger of fingers) {
      jointRotation.copy(finger.body.rotation()).premultiply(inverseHead);
      const extension = closedFraction(jawAngle(jointRotation,finger.axis));
      // The return spring stretches as the collar closes. Its opening torque acts on both sides of the hinge.
      const returnTorque = (.045+.22*extension)*forceScale*impactScale;
      springImpulse.copy(finger.axis).applyQuaternion(bodyRotation).multiplyScalar(returnTorque*STEP);
      finger.body.applyTorqueImpulse(springImpulse,true);
      head.applyTorqueImpulse(springImpulse.negate(),true);
      finger.joint.configureMotorPosition(angle,(holding ? gripStrength*loadScale : 2.4*impactScale)*forceScale,
        (holding ? .22 : .17)*forceScale*impactScale);
    }
    for (const item of prizes) {
      if (!item.active) continue;
      item.moving = false;
      if (item.body.isSleeping()) {
        item.velocity.set(0,0,0);
        continue;
      }
      // Nothing touches the bodies between steps, so the last step's velocities are still current.
      item.velocity.copy(item.motion);
      item.moving = item.velocity.lengthSq()>clothMotionSpeed**2 || item.spin.lengthSq()>.09;
      item.quietTime = item.moving ? 0 : item.quietTime+STEP;
    }
    world.step(contactEvents);
    state.distance = anchor.distanceTo(resolveRopePoint());
    state.slack = length - state.distance;
    state.touching = false;
    state.hardContact = false;
    state.contactCount = state.bearingCount = state.support = state.resistance = state.sideLoad = state.roofLoad = state.impact = 0;
    state.material = null;
    state.escape.set(0,0,0);
    for (const prize of prizes) prize.gripMask = prize.gripCount = prize.slipSpeed = 0;
    if (measureContact) measureRigContacts();
    contactEvents.drainContactForceEvents(measureClothContact);
    for (const item of prizes) {
      if (!item.active) continue;
      readState(item);
      // A fall that stops sharply is a landing: report the speed so the stuffing can squash.
      const falling = -item.velocity.y;
      if (falling>landingSpeed && item.motion.y-item.velocity.y>falling*.45) {
        item.impactSpeed = Math.max(item.impactSpeed,falling);
      }
      if (item.quietTime>=quietBeforeSleep && !item.gripCount && !item.body.isSleeping()) {
        item.quietTime=0;
        if (hasStableSupport(item)) item.body.sleep();
      }
      if (item.moving || item.gripCount) item.clothTime=clothSettleTime;
      if (item.clothTime<=0) continue;
      item.clothTime = Math.max(0,item.clothTime-STEP);
      if (item.clothTime===0) {
        for (const part of item.flex) {
          part.previousCenter.copy(part.center);
          part.previousRotation.copy(part.rotation);
        }
        continue;
      }
      // In the body's frame, a freely falling part has almost no apparent weight.
      // The first contact or a moving grip changes body velocity and loads the seams.
      item.apparentGravity.subVectors(item.velocity,item.motion).divideScalar(gravity*STEP);
      item.apparentGravity.y -= 1;
      item.apparentGravity.clampLength(0,2.4);
      for (const part of item.flex) {
        part.advance(STEP,item.rotation,item.apparentGravity,item.flex[1]);
      }
    }
  }

  // A sleeping body does not move, so its last reading stays valid. The step in which
  // it fell asleep may still have moved it, so read once more on that transition.
  function readState(item) {
    const sleeping = item.body.isSleeping();
    if (!sleeping || item.awake) {
      item.position.copy(item.body.translation());
      item.rotation.copy(item.body.rotation());
      item.motion.copy(item.body.linvel());
      item.spin.copy(item.body.angvel());
    }
    if (sleeping) {
      item.motion.set(0,0,0);
      item.spin.set(0,0,0);
    }
    item.awake = !sleeping;
  }

  function measureRigContacts() {
    const realContact = (collider,finger,footBit) => {
      let touching = false;
      world.contactPairsWith(collider, other => {
        const body = other.parent();
        if (body && (body.handle === head.handle || fingers.some(f=>f.body.handle===body.handle))) return;
        const material = materials.get(other.handle);
        const prize = body && prizeByBody.get(body.handle);
        world.contactPair(collider,other,(manifold,flipped) => {
          const normal = manifold.normal();
          const upwardNormal = normal.y*(flipped ? 1 : -1);
          for (let i=0;i<manifold.numContacts();i++) {
            if (manifold.contactDist(i) < .007) {
              touching = true;
              if (!body) state.hardContact = true;
              const impulse = manifold.contactImpulse(i);
              const support = material==='glass' ? 0 : impulse*Math.max(0,upwardNormal);
              state.support += support;
              if (finger) finger.support += support;
              const resistance = impulse*Math.max(0,-upwardNormal);
              if (material==='glass') state.sideLoad += impulse;
              else if (material==='ceiling') state.roofLoad += resistance;
              else state.resistance += resistance;
              const away = flipped ? impulse : -impulse;
              contactDirection.set(normal.x,0,normal.z).multiplyScalar(away);
              state.escape.add(contactDirection);
              if (material==='ceiling' || material==='glass' || material==='acrylic') {
                noteImpact(material==='ceiling' ? 'metal' : material,impulse);
              }
              if (finger && prize && impulse>.0009*loadScale) {
                if (!(prize.gripMask & footBit)) {
                  prize.gripMask |= footBit;
                  prize.gripCount++;
                }
                const contact = manifold.numSolverContacts() ? manifold.solverContactPoint(0) : null;
                if (contact) {
                  delta.copy(finger.body.velocityAtPoint(contact)).sub(body.velocityAtPoint(contact));
                  delta.addScaledVector(normal,-delta.dot(normal));
                  prize.slipSpeed = Math.max(prize.slipSpeed,delta.length());
                }
              }
            }
          }
        });
      });
      return touching;
    };
    let housingContact = false;
    for (const collider of state.collider) housingContact = realContact(collider) || housingContact;
    fingers.forEach((finger,index)=>{
      let touching = false;
      finger.support = 0;
      for (const collider of finger.colliders) touching = realContact(collider,finger,1<<index) || touching;
      if (touching) state.contactCount++;
      if (finger.support>STEP*.8*loadScale) state.bearingCount++;
    });
    state.touching = housingContact || state.contactCount>0;
  }
  function noteImpact(material,impulse) {
    if (impulse>state.impact) {
      state.impact = impulse;
      state.material = material;
    }
  }

  function hasStableSupport(item) {
    const required=item.body.mass()*gravity*STEP*.45;
    let support=0;
    for (const collider of item.colliders) {
      world.contactPairsWith(collider,other=>{
        if (support>=required || other.parent()?.handle===item.body.handle) return;
        const neighbor=flexibleColliders.get(other.handle)?.prize;
        if ((!neighbor && !materials.has(other.handle)) || neighbor?.moving) return;
        world.contactPair(collider,other,(manifold,flipped)=>{
          const upward=manifold.normal().y*(flipped ? 1 : -1);
          if (upward<.35) return;
          for (let i=0;i<manifold.numContacts();i++) {
            if (manifold.contactDist(i)<=.006) support+=manifold.contactImpulse(i)*upward;
          }
        });
      });
      if (support>=required) return true;
    }
    return false;
  }

  function measureClothContact(event) {
    const handleA=event.collider1(), handleB=event.collider2();
    const a=flexibleColliders.get(handleA), b=flexibleColliders.get(handleB);
    if (!a && !b) return;
    const machineContact = !a ? !materials.has(handleA) : !b && !materials.has(handleB);
    if (!a?.prize.moving && !b?.prize.moving && !machineContact) return;
    const colliderA=world.getCollider(handleA), colliderB=world.getCollider(handleB);
    world.contactPair(colliderA,colliderB,(manifold,flipped)=>{
      const first=flipped ? b : a, second=flipped ? a : b;
      const attenuation=first && second ? .89 : machineContact ? 1 : .61;
      for (let i=0;i<manifold.numContacts();i++) {
        const impulse=manifold.contactImpulse(i)*attenuation/impactScale;
        if (impulse<.65*STEP || manifold.contactDist(i)>.006) continue;
        if (first) {
          first.prize.clothTime=clothSettleTime;
          first.part.sample(first.shape,impulse,manifold.localContactPoint1(i),manifold.localNormal1(),STEP);
        }
        if (second) {
          second.prize.clothTime=clothSettleTime;
          second.part.sample(second.shape,impulse,manifold.localContactPoint2(i),manifold.localNormal2(),STEP);
        }
      }
    });
  }

  // A freshly stacked pile waits until it stops moving, then rests like a real one:
  // nothing creeps until the claw or a falling prize touches it and wakes it.
  function settlePile(anchor,length,angle,maxSteps=360) {
    let used = 0;
    for (let quiet=0;used<maxSteps && quiet<36;used++) {
      step(anchor,length,angle,false,false);
      quiet = prizes.every(item=>!item.active || item.body.isSleeping() || !item.moving) ? quiet+1 : 0;
    }
    for (const item of prizes) {
      if (!item.active) continue;
      item.body.sleep();
      item.velocity.set(0,0,0);
      item.quietTime = 0;
    }
    return used;
  }

  reset();
  resolveRopePoint();
  return {world,prizes,fingers,get head(){return head;},state,reset,addPrizes,discardPrize,clearLoadingSpills,settlePile,step,
    free(){contactEvents.free();world.free();}};
}
