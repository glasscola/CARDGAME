import R from '@dimforge/rapier3d-compat';
import {Vector3, Quaternion} from 'three';
import {machine as m,cabinetScale as scale,clawScale,railHeight,trayPanels,chuteGuards,returnRamp,enclosure} from '../content/machines/bridge-box.js';
import {plush,plushProfile} from '../content/prizes/plush/catalog.js';
import {createSoftPart} from '../content/prizes/plush/stuffing.js';
import {clawProfile as profile,fingerProfile,bladeCurve,BLADE_SEGMENTS,jawAngle,closedFraction} from '../content/claws/three-finger-profile.js';

export const STEP = 1/120;
export const HOME_LENGTH = .20*clawScale;
export const ATTACH_Y = .185*clawScale;
export const MAX_LENGTH = 2.98*clawScale;
const forceScale = clawScale*clawScale;
// Match gravity to the cabinet scale, with a small increase for the desired drop feel.
const gravity = 9.81*clawScale*1.08;
const plushAirDamping = .18;
const plushContactDamping = .46;
const up = new Vector3(0,1,0);

export async function createPhysics() {
  await R.init();
  const world = new R.World({x:0,y:-gravity,z:0});
  world.timestep = STEP;
  world.numSolverIterations = 12;
  world.maxCcdSubsteps = 10;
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
  const plushColliders = new Set();
  const prizeByBody = new Map();
  let head;
  let anchorPrevious = new Vector3();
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
      .setCcdEnabled(true).setSoftCcdPrediction(.009).setLinearDamping(.36).setAngularDamping(1.4).setCanSleep(false)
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
    plushColliders.clear();
    prizeByBody.clear();
    createRig();
    anchorPrevious.set(0,railHeight,0);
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
      plushColliders.delete(collider.handle);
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
    const recline = new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-Math.PI/2);
    for (const {position:[x,z],yaw,kind,variant,size,tilt=0,layer=0,lift=0} of layout) {
      const rotation = new Quaternion().setFromAxisAngle(up,yaw).multiply(recline)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),tilt));
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic()
        .setTranslation(x*scale,m.trayHeight*scale+.23*size+lift,z*scale).setRotation(rotation)
        .setCcdEnabled(true).setSoftCcdPrediction(.012).setLinearDamping(plushAirDamping).setAngularDamping(.60));
      const flex = [], colliders = [];
      const pieces = plushProfile(kind);
      for (const [index,piece] of pieces.entries()) {
        if (piece.visible===false) continue;
        const mass = (index===0 ? plush[kind].bodyMass : index===1 ? plush[kind].headMass : .014)*(size/clawScale)**3*clawScale;
        const ear = index===4 || index===7;
        const attach = (extent,center,rotation,fraction) => {
          const half = extent.clone();
          const radius = Math.min(half.x,half.y,half.z)*(index===0 ? .70 : .86);
          const shape = R.ColliderDesc.roundCuboid(half.x-radius,half.y-radius,half.z-radius,radius)
            .setTranslation(center.x,center.y,center.z).setRotation(rotation).setMass(mass*fraction)
            .setFriction(plush[kind].friction*(ear ? .88 : 1));
          const collider = world.createCollider(shape,body);
          colliders.push(collider);
          plushColliders.add(collider.handle);
          return {collider,radius};
        };
        const part = createSoftPart(index,kind,piece,size,attach);
        flex.push(part);
        for (const shape of part.shapes) flexibleColliders.set(shape.collider.handle,{part,shape});
      }
      const prize = {kind,variant,body,size,layer,flex,colliders,active:true,airborne:true,
        gripMask:0,gripCount:0,slipSpeed:0,support:0,bearingTime:0,velocity:new Vector3(),apparentGravity:new Vector3()};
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
    state.tension = 0;
    if (extension > 0) {
      ropeDirection.divideScalar(distance);
      const separation = anchorVelocity.sub(head.velocityAtPoint(ropePoint)).dot(ropeDirection);
      // The winch and cable yield under load. Their extension releases through
      // the suspended bodies' momentum as soon as a snag lets go.
      const stiffness = lifting ? 470 : 1900;
      const docking = lifting && length<HOME_LENGTH+.28;
      const damping = docking ? 17 : lifting ? 7.5 : 29;
      state.tension = Math.max(0,Math.min((lifting ? 62 : 48)*clawScale,extension*stiffness+separation*damping));
      head.applyImpulseAtPoint(ropeDirection.multiplyScalar(state.tension*STEP),ropePoint,true);
    }
    inverseHead.copy(bodyRotation).invert();
    for (const finger of fingers) {
      jointRotation.copy(finger.body.rotation()).premultiply(inverseHead);
      const extension = closedFraction(jawAngle(jointRotation,finger.axis));
      // The return spring stretches as the collar closes. Its opening torque acts on both sides of the hinge.
      const returnTorque = (.045+.22*extension)*forceScale;
      springImpulse.copy(finger.axis).applyQuaternion(bodyRotation).multiplyScalar(returnTorque*STEP);
      finger.body.applyTorqueImpulse(springImpulse,true);
      head.applyTorqueImpulse(springImpulse.negate(),true);
      finger.joint.configureMotorPosition(angle,(holding ? gripStrength : 2.4)*forceScale,(holding ? .22 : .17)*forceScale);
    }
    for (const item of prizes) if (item.active) item.velocity.copy(item.body.linvel());
    world.step();
    state.distance = anchor.distanceTo(resolveRopePoint());
    state.slack = length - state.distance;
    state.touching = false;
    state.hardContact = false;
    state.contactCount = state.bearingCount = state.support = state.resistance = state.sideLoad = state.roofLoad = state.impact = 0;
    state.material = null;
    state.escape.set(0,0,0);
    for (const prize of prizes) prize.gripMask = prize.gripCount = prize.slipSpeed = 0;
    if (measureContact) measureRigContacts();
    for (const item of prizes) {
      if (!item.active) continue;
      if (item.body.isSleeping()) {
        // Keep the last loaded shape while the solver holds the pile asleep.
        for (const part of item.flex) {
          part.previousCenter.copy(part.center);
          part.previousRotation.copy(part.rotation);
        }
        continue;
      }
      const speed = item.body.linvel();
      const load = item.body.mass()*gravity*STEP;
      item.support = 0;
      for (const part of item.flex) for (const shape of part.shapes) measureClothPressure(item,part,shape);
      const supported = item.support>load*.24 || item.gripCount>0;
      item.bearingTime = supported ? .025 : Math.max(0,item.bearingTime-STEP);
      const airborne = item.bearingTime===0;
      if (item.airborne!==airborne) {
        item.airborne=airborne;
        item.body.setLinearDamping(airborne ? plushAirDamping : plushContactDamping);
      }
      const rotation = item.body.rotation();
      // In the body's frame, a freely falling part has almost no apparent weight.
      // The first contact or a moving grip changes body velocity and loads the seams.
      item.apparentGravity.subVectors(item.velocity,speed).divideScalar(gravity*STEP);
      item.apparentGravity.y -= 1;
      item.apparentGravity.clampLength(0,airborne ? .65 : 3.6);
      for (const part of item.flex) {
        part.advance(STEP,rotation,item.apparentGravity,item.flex[1]);
      }
    }
  }

  function measureRigContacts() {
    const realContact = (collider,finger,footBit) => {
      let touching = false;
      world.contactPairsWith(collider, other => {
        const body = other.parent();
        if (body && (body.handle === head.handle || fingers.some(f=>f.body.handle===body.handle))) return;
        const part = flexibleColliders.get(other.handle);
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
              if (finger && prize && impulse>.0009) {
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
              if (part) part.part.sample(part.shape,impulse,flipped ? manifold.localContactPoint1(i) : manifold.localContactPoint2(i),
                flipped ? manifold.localNormal1() : manifold.localNormal2(),STEP);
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
      if (finger.support>STEP*.8) state.bearingCount++;
    });
    state.touching = housingContact || state.contactCount>0;
  }
  function noteImpact(material,impulse) {
    if (impulse>state.impact) {
      state.impact = impulse;
      state.material = material;
    }
  }

  function measureClothPressure(item,part,shape) {
    const collider = shape.collider;
    world.contactPairsWith(collider,other=>{
      const stacked = plushColliders.has(other.handle);
      if (!stacked && !materials.has(other.handle)) return;
      world.contactPair(collider,other,(manifold,flipped)=>{
        const normal = flipped ? manifold.localNormal2() : manifold.localNormal1();
        const upward = Math.max(0,manifold.normal().y*(flipped ? 1 : -1));
        for (let i=0;i<manifold.numContacts();i++) {
          if (manifold.contactDist(i)>.006) continue;
          const impulse = manifold.contactImpulse(i);
          item.support += impulse*upward;
          const contact = flipped ? manifold.localContactPoint2(i) : manifold.localContactPoint1(i);
          part.sample(shape,impulse*(stacked ? .89 : .61),contact,normal,STEP);
        }
      });
    });
  }

  reset();
  resolveRopePoint();
  return {world,prizes,fingers,get head(){return head;},state,reset,addPrizes,discardPrize,clearLoadingSpills,step};
}
