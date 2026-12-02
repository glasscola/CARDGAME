import R from '@dimforge/rapier3d-compat';
import {Vector3, Quaternion} from 'three';
import {machine as m,cabinetScale as scale,railHeight,trayPanels,chuteGuards} from '../content/machines/bridge-box.js';
import {boxSize} from '../content/prizes/figure-box/star-observer.js';
import {clawProfile as profile,fingerProfile} from '../content/claws/three-finger-profile.js';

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
  const boxes = [];
  const fingers = [];
  let head;
  let anchorPrevious = new Vector3();
  const ropePoint = new Vector3();
  const ropeDirection = new Vector3();
  const anchorVelocity = new Vector3();
  const bodyRotation = new Quaternion();
  const delta = new Vector3();
  const segmentRotation = new Quaternion();
  const state = {slack:0,tension:0,distance:HOME_LENGTH,touching:false,ropePoint};

  function createRig() {
    const height = railHeight-HOME_LENGTH-ATTACH_Y;
    head = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,height,0)
      .setCcdEnabled(true).setSoftCcdPrediction(.018).setLinearDamping(.36).setAngularDamping(1.4).setCanSleep(false)
      .setAdditionalSolverIterations(6));
    const housing = world.createCollider(R.ColliderDesc.capsule(.12,.103).setMass(.45).setFriction(.37),head);
    for (const angle of profile.angles) {
      const {hinge,axis,points} = fingerProfile(angle);
      const initial = new Quaternion().setFromAxisAngle(axis,profile.open);
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(hinge.x,height+hinge.y,hinge.z)
        .setRotation(initial).setCcdEnabled(true).setSoftCcdPrediction(.018).setCanSleep(false).setAdditionalSolverIterations(5));
      const colliders = [];
      for (let i=1;i<points.length;i++) {
        const a=points[i-1], b=points[i];
        delta.copy(b).sub(a);
        const halfLength=delta.length()/2;
        segmentRotation.setFromUnitVectors(up,delta.normalize());
        const shape = R.ColliderDesc.capsule(halfLength,profile.bladeRadius)
          .setRotation(segmentRotation).setTranslation((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
          .setMass(.021).setFriction(.38);
        colliders.push(world.createCollider(shape,body));
      }
      const tip = points.at(-1);
      colliders.push(world.createCollider(R.ColliderDesc.ball(profile.padRadius).setTranslation(tip.x,tip.y,tip.z)
        .setMass(.026).setFriction(1.45).setFrictionCombineRule(R.CoefficientCombineRule.Max),body));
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
    for (const item of boxes) if (item.active) world.removeRigidBody(item.body);
    boxes.length = 0;
    createRig();
    for (const {position:[x,z],angle} of m.boxes) {
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x*scale,m.trayHeight*scale+boxSize[1]/2+.009,z*scale)
        .setRotation({x:0,y:Math.sin(angle/2),z:0,w:Math.cos(angle/2)})
        .setCcdEnabled(true).setSoftCcdPrediction(.012).setLinearDamping(.24).setAngularDamping(.27));
      const [halfX,halfY,halfZ] = boxSize.map(size=>size/2-.012);
      const shape = R.ColliderDesc.roundCuboid(halfX,halfY,halfZ,.012).setMass(.32).setFriction(.62);
      boxes.push({body,collider:world.createCollider(shape,body),active:true});
    }
    anchorPrevious.set(0,railHeight,0);
    state.slack = 0;
    state.tension = 0;
    state.distance = HOME_LENGTH;
    state.touching = false;
  }

  function resolveRopePoint() {
    bodyRotation.copy(head.rotation());
    return ropePoint.set(0,ATTACH_Y,0).applyQuaternion(bodyRotation).add(head.translation());
  }

  function step(anchor,length,angle,holding,measureContact=true,lifting=false) {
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
      finger.joint.configureMotorPosition(angle,holding ? 4.6 : 2.4,holding ? .22 : .17);
    }
    world.step();
    state.distance = anchor.distanceTo(resolveRopePoint());
    state.slack = length - state.distance;
    state.touching = false;
    if (!measureContact) return;
    const realContact = collider => {
      world.contactPairsWith(collider, other => {
        const body = other.parent();
        if (body && (body.handle === head.handle || fingers.some(f=>f.body.handle===body.handle))) return;
        world.contactPair(collider,other,manifold => {
          for (let i=0;i<manifold.numContacts();i++) {
            if (manifold.contactDist(i) < .007) state.touching = true;
          }
        });
      });
    };
    realContact(state.collider);
    for (const finger of fingers) for (const collider of finger.colliders) realContact(collider);
  }
  reset();
  resolveRopePoint();
  return {world,boxes,fingers,get head(){return head;},state,reset,step};
}
