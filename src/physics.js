import R from '@dimforge/rapier3d-compat';
import {Vector3, Quaternion} from 'three';
import {machine as m,cabinetScale as scale,railHeight,trayPanels,chuteGuards} from '../content/machines/bridge-box.js';
import {plush,plushProfile} from '../content/prizes/plush/catalog.js';
import {makeFlexiblePart} from '../content/prizes/plush/compliance.js';
import {clawProfile as profile,fingerProfile,bladeCurve,BLADE_SEGMENTS} from '../content/claws/three-finger-profile.js';

export const STEP = 1/120;
export const HOME_LENGTH = .20;
const ATTACH_Y = .185;
const up = new Vector3(0,1,0);

export async function createPhysics() {
  await R.init();
  const world = new R.World({x:0,y:-9.81,z:0});
  world.timestep = STEP;
  world.numSolverIterations = 18;
  world.maxCcdSubsteps = 6;
  const fixed = (shape,x,y,z) => world.createCollider(shape.setTranslation(x*scale,y*scale,z*scale).setFriction(.55));
  const cuboid = (x,y,z) => R.ColliderDesc.cuboid(x*scale,y*scale,z*scale);
  for (const {minX,maxX,minZ,maxZ} of trayPanels) {
    fixed(cuboid((maxX-minX)/2,.038,(maxZ-minZ)/2),(maxX+minX)/2,m.trayHeight-.038,(maxZ+minZ)/2);
  }
  fixed(cuboid(.56,.04,.61),m.chute.x,.04,m.chute.z);
  for (const {size,position} of chuteGuards) {
    fixed(cuboid(...size.map(value=>value/2)),...position);
  }
  for (const side of [-1,1]) {
    fixed(cuboid(.03,1.15,1.25),side*1.88,1.73,0);
    fixed(cuboid(1.86,1.15,.03),0,1.73,side*1.28);
  }
  const prizes = [];
  const fingers = [];
  const flexibleColliders = new Map();
  let head;
  let anchorPrevious = new Vector3();
  const ropePoint = new Vector3();
  const ropeDirection = new Vector3();
  const anchorVelocity = new Vector3();
  const bodyRotation = new Quaternion();
  const delta = new Vector3();
  const segmentRotation = new Quaternion();
  const state = {slack:0,tension:0,distance:HOME_LENGTH,touching:false,hardContact:false,contactCount:0,support:0,resistance:0,ropePoint};

  function createRig() {
    const height = railHeight-HOME_LENGTH-ATTACH_Y;
    head = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,height,0)
      .setCcdEnabled(true).setSoftCcdPrediction(.009).setLinearDamping(.36).setAngularDamping(1.4).setCanSleep(false)
      .setAdditionalSolverIterations(6));
    const housing = world.createCollider(R.ColliderDesc.capsule(.12,.103).setMass(.45).setFriction(.37),head);
    for (const angle of profile.angles) {
      const {hinge,axis,points} = fingerProfile(angle);
      const initial = new Quaternion().setFromAxisAngle(axis,profile.open);
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(hinge.x,height+hinge.y,hinge.z)
        .setRotation(initial).setCcdEnabled(true).setSoftCcdPrediction(.009).setCanSleep(false).setAdditionalSolverIterations(5));
      const colliders = [];
      const curve = bladeCurve(points);
      const samples = curve.getSpacedPoints(BLADE_SEGMENTS);
      const bladeLength = curve.getLength();
      for (let i=1;i<samples.length;i++) {
        const a=samples[i-1], b=samples[i];
        delta.copy(b).sub(a);
        const span=delta.length();
        const halfLength=span/2;
        segmentRotation.setFromUnitVectors(up,delta.normalize());
        const shape = R.ColliderDesc.capsule(halfLength,profile.bladeRadius)
          .setRotation(segmentRotation).setTranslation((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
          .setMass(.126*span/bladeLength).setFriction(.38);
        colliders.push(world.createCollider(shape,body));
      }
      const tip = points.at(-1);
      colliders.push(world.createCollider(R.ColliderDesc.ball(profile.padRadius).setTranslation(tip.x,tip.y,tip.z)
        .setMass(.026).setFriction(1.16),body));
      const joint = world.createImpulseJoint(R.JointData.revolute(hinge,{x:0,y:0,z:0},axis),head,body,true);
      joint.setContactsEnabled(false);
      joint.configureMotorModel(R.MotorModel.ForceBased);
      joint.setLimits(-.78,.40);
      fingers.push({body,joint,colliders});
    }
    state.collider = housing;
  }

  function reset() {
    if (head) {
      for (const {body} of fingers) world.removeRigidBody(body);
      world.removeRigidBody(head);
    }
    fingers.length = 0;
    for (const item of prizes) if (item.active) world.removeRigidBody(item.body);
    prizes.length = 0;
    flexibleColliders.clear();
    createRig();
    const recline = new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-Math.PI/2);
    for (const {position:[x,z],yaw,kind,size,tilt=0,layer=0} of m.prizes) {
      const rotation = new Quaternion().setFromAxisAngle(up,yaw).multiply(recline)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),tilt));
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic()
        .setTranslation(x*scale,m.trayHeight*scale+.22*size+layer,z*scale).setRotation(rotation)
        .setCcdEnabled(true).setSoftCcdPrediction(.012).setLinearDamping(.45).setAngularDamping(.60));
      const flex = [];
      for (const [index,piece] of plushProfile(kind).entries()) {
        const [halfX,halfY,halfZ] = piece.size.map(value=>value*size*.96);
        const radius = Math.min(halfX,halfY,halfZ)*(kind==='teddy' && index===0 ? .68 : .88);
        const shape = R.ColliderDesc.roundCuboid(halfX-radius,halfY-radius,halfZ-radius,radius)
          .setTranslation(...piece.at.map(value=>value*size))
          .setRotation({x:0,y:0,z:Math.sin((piece.roll ?? 0)/2),w:Math.cos((piece.roll ?? 0)/2)})
          .setMass((index===0 ? plush[kind].bodyMass : index===1 ? plush[kind].headMass : .014)*size**3)
          .setFriction(plush[kind].friction * (index===4 || index===7 ? .88 : 1));
        const collider = world.createCollider(shape,body);
        const part = makeFlexiblePart(index,kind,piece,size,collider,radius);
        if (part) {
          flex.push(part);
          flexibleColliders.set(collider.handle,part);
        }
      }
      prizes.push({body,size,flex,active:true,extent:plushProfile(kind).map(piece=>({
        center:new Vector3(...piece.at).multiplyScalar(size),
        size:new Vector3(...piece.size).multiplyScalar(size), roll:piece.roll ?? 0
      }))});
    }
    anchorPrevious.set(0,railHeight,0);
    state.slack = 0;
    state.tension = 0;
    state.distance = HOME_LENGTH;
    state.touching = false;
    state.hardContact = false;
    state.contactCount = state.support = state.resistance = 0;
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
      const damping = lifting ? 7.5 : 29;
      state.tension = Math.max(0,Math.min(lifting ? 62 : 48,extension*stiffness+separation*damping));
      head.applyImpulseAtPoint(ropeDirection.multiplyScalar(state.tension*STEP),ropePoint,true);
    }
    for (const finger of fingers) {
      finger.joint.configureMotorPosition(angle,holding ? gripStrength : 2.4,holding ? .22 : .17);
    }
    world.step();
    state.distance = anchor.distanceTo(resolveRopePoint());
    state.slack = length - state.distance;
    state.touching = false;
    state.hardContact = false;
    state.contactCount = state.support = state.resistance = 0;
    if (measureContact) measureRigContacts();
    for (const item of prizes) {
      if (item.active) for (const part of item.flex) part.advance(STEP);
    }
  }

  function measureRigContacts() {
    const realContact = collider => {
      let touching = false;
      world.contactPairsWith(collider, other => {
        const body = other.parent();
        if (body && (body.handle === head.handle || fingers.some(f=>f.body.handle===body.handle))) return;
        const part = flexibleColliders.get(other.handle);
        world.contactPair(collider,other,(manifold,flipped) => {
          const upwardNormal = manifold.normal().y*(flipped ? 1 : -1);
          for (let i=0;i<manifold.numContacts();i++) {
            if (manifold.contactDist(i) < .007) {
              touching = true;
              if (!body) state.hardContact = true;
              const impulse = manifold.contactImpulse(i);
              state.support += impulse*Math.max(0,upwardNormal);
              state.resistance += impulse*Math.max(0,-upwardNormal);
              if (part) part.sample(impulse,flipped ? manifold.localContactPoint1(i) : manifold.localContactPoint2(i),
                flipped ? manifold.localNormal1() : manifold.localNormal2(),STEP);
            }
          }
        });
      });
      return touching;
    };
    const housingContact = realContact(state.collider);
    for (const finger of fingers) {
      let touching = false;
      for (const collider of finger.colliders) touching = realContact(collider) || touching;
      if (touching) state.contactCount++;
    }
    state.touching = housingContact || state.contactCount>0;
  }
  reset();
  resolveRopePoint();
  return {world,prizes,fingers,get head(){return head;},state,reset,step};
}
