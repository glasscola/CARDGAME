import R from '@dimforge/rapier3d-compat';
import {machine as m} from '../content/machines/bridge-box.js';
import {boxSize} from '../content/prizes/figure-box/star-observer.js';
import {jawSize} from '../content/claws/twin-flat.js';

export const STEP = 1/60;

export async function createPhysics() {
  await R.init();
  const world = new R.World({x:0,y:-9.81,z:0});
  world.timestep = STEP;
  world.numSolverIterations = 8;
  const fixed = (shape,x,y,z) => world.createCollider(shape.setTranslation(x,y,z).setFriction(.58));
  fixed(R.ColliderDesc.cuboid(1.86,.038,1.255),0,m.trayHeight-.038,0);
  for (const z of m.rods) {
    fixed(R.ColliderDesc.cylinder(m.rodLength/2,.054).setRotation({x:0,y:0,z:Math.SQRT1_2,w:Math.SQRT1_2}),m.rodCenterX,m.rodHeight,z);
  }
  for (const side of [-1,1]) {
    fixed(R.ColliderDesc.cuboid(.03,.8,1.25),side*1.88,1.04,0);
    fixed(R.ColliderDesc.cuboid(1.86,.8,.03),0,1.04,side*1.28);
  }
  const jaws = [-1,1].map(side => {
    const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(side*.64,2.17,0).setCcdEnabled(true));
    const [x,y,z] = jawSize.map(size=>size/2);
    const collider = world.createCollider(R.ColliderDesc.cuboid(x,y,z).setFriction(1.05),body);
    return {body,collider};
  });
  const boxes = [];
  function reset() {
    for (const item of boxes) if (item.active) world.removeRigidBody(item.body);
    boxes.length = 0;
    for (const {position,angle} of m.boxes) {
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...position)
        .setRotation({x:0,y:Math.sin(angle/2),z:0,w:Math.cos(angle/2)})
        .setCcdEnabled(true).setLinearDamping(.28).setAngularDamping(.32));
      const [x,y,z] = boxSize.map(size=>size/2-.012);
      const collider = world.createCollider(R.ColliderDesc.roundCuboid(x,y,z,.012).setMass(.36).setFriction(.62),body);
      boxes.push({body,collider,active:true});
    }
  }
  function touching(first,second) {
    let contact = false;
    world.contactPair(first,second,manifold => {
      for (let i=0;i<manifold.numContacts();i++) contact ||= manifold.contactDist(i) < .018;
    });
    return contact;
  }
  function grabCandidate() {
    return boxes.find(item => item.active && jaws.every(jaw => touching(jaw.collider,item.collider)));
  }
  reset();
  return {world,jaws,boxes,reset,grabCandidate};
}
