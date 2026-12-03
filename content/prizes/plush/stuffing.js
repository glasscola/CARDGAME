import {Quaternion, Vector3} from 'three';

const zAxis = new Vector3(0,0,1);
const limit = (value,min,max)=>Math.min(max,Math.max(min,value));
const axisNames = ['x','y','z'];

function createPressureSites() {
  return Array.from({length:4},()=>({
    point:new Vector3(), normal:new Vector3(), depth:0, target:0
  }));
}

export function createSoftPart(index,kind,piece,size,attachShape) {
  const ear = index===4 || index===7;
  const belly = index===0;
  const head = index===1;
  const softness = kind==='teddy' ? 1 : kind==='bunny' ? .9 : .79;
  const base = new Vector3(...piece.at).multiplyScalar(size);
  const half = new Vector3(...piece.size).multiplyScalar(size);
  const rest = new Quaternion().setFromAxisAngle(zAxis,piece.roll ?? 0);
  const restInverse = rest.clone().invert();
  const direction = ear || head ? 1 : -1;
  const arm = new Vector3(0,half.y*(head ? .76 : .49)*direction,0);
  const root = base.clone().sub(arm.clone().applyQuaternion(rest));
  const hinge = new Vector3(0,half.y*.18*direction,0);
  const position = new Vector3(), pointInPart = new Vector3(), normalInPart = new Vector3();
  const offset = new Vector3(), gravity = new Vector3(), axis = new Vector3();
  const evaluated=new Vector3(), normalized=new Vector3(), normalScratch=new Vector3();
  const orientation = new Quaternion(), inverse = new Quaternion(), poseInverse = new Quaternion();
  const target = new Vector3(), tipTarget = new Vector3(), value = new Vector3(), tipValue = new Vector3();
  const velocity = new Vector3(), tipVelocity = new Vector3(), contactKick = new Vector3();
  const tipRotation = new Quaternion(), previousTip = new Quaternion();
  const sites = createPressureSites();
  const shapes = [];
  let force = 0, tipForce = 0, renderTick = 0;
  let deforming = false, publishedPose = false;

  function addShape(factors,local,massFraction,distal=false,outer=null) {
    const extent = half.clone().multiply(new Vector3(...factors));
    const original = new Vector3(...local).multiply(half);
    const center = original.clone().applyQuaternion(rest).add(base);
    const {collider,radius} = attachShape(extent,center,rest,massFraction);
    shapes.push({collider,radius,center,rotation:rest.clone(),original,extent,distal,outer});
  }

  if (belly) {
    addShape([.79,.81,.73],[0,0,0],.43);
    axisNames.forEach((coordinate,i)=>{
      for (const sign of [-1,1]) {
        const factors=[.72,.72,.67], local=[0,0,0], surface=new Vector3();
        factors[i]=.52;
        local[i]=sign*.435;
        surface[coordinate]=sign*.935;
        addShape(factors,local,.095,false,surface);
      }
    });
  } else if (head) {
    addShape([.96,.96,.96],[0,0,0],1);
  } else {
    addShape([.98,.61,.98],[0,-direction*.33,0],.58);
    addShape([.86,.54,.86],[0,direction*.39,0],.42,true);
  }

  const part = {
    index,base,center:base.clone(),rotation:rest.clone(),
    previousCenter:base.clone(),previousRotation:rest.clone(),
    shapes,version:0,
    sample(shape,impulse,contact,normal,dt) {
      if (!contact || impulse<=0) return;
      const load = impulse/dt;
      if (load<.42) return;
      poseInverse.copy(part.rotation).invert();
      pointInPart.copy(contact).applyQuaternion(shape.rotation).add(shape.center).sub(part.center).applyQuaternion(poseInverse);
      normalInPart.copy(normal).applyQuaternion(shape.rotation).applyQuaternion(poseInverse).normalize();
      if (belly) {
        normalized.copy(pointInPart).divide(half).clampLength(0,1.27);
        let closest = sites[0], free = sites[0], distance = Infinity;
        for (const site of sites) {
          const gap = site.point.distanceToSquared(normalized);
          if (site.depth+site.target<free.depth+free.target) free=site;
          if (site.depth+site.target>.007 && gap<distance) { closest=site; distance=gap; }
        }
        const site = distance<.27 ? closest : free;
        const depth = Math.min(.35,(load-.35)*.081)*softness;
        if (distance>=.27 && site.target>depth) return;
        if (distance>=.27 && site.depth>.022) site.depth=0;
        if (depth>site.target) {
          site.point.copy(normalized);
          site.normal.copy(normalInPart);
          site.target=depth;
          if (load>5) site.depth=Math.max(site.depth,depth*.64);
        }
        return;
      }
      const reach = limit(pointInPart.y*direction/half.y,-1,1);
      contactKick.copy(pointInPart).add(arm).divideScalar(half.y).clampLength(0,1.5);
      axis.crossVectors(contactKick,normalInPart).negate();
      if (load>force) {
        force=load;
        target.copy(axis).multiplyScalar(Math.min(head ? .19 : ear ? .67 : .39,load*.19)*limit(.57+reach*.29,.24,1));
      }
      if (shape.distal && load>tipForce) {
        tipForce=load;
        tipTarget.copy(axis).multiplyScalar(Math.min(ear && kind==='bunny' ? 1.03 : .67,load*.29)*limit(.33+.72*reach,.19,1));
      }
    },
    advance(dt,rotation,apparentGravity,neck) {
      part.previousCenter.copy(part.center);
      part.previousRotation.copy(part.rotation);
      if (belly) {
        for (const site of sites) {
          site.depth += (site.target-site.depth)*(1-Math.exp(-(site.target ? 20 : 11)*dt));
          site.target=0;
          if (site.depth<.004) site.depth=0;
        }
      } else {
        if (rotation && apparentGravity) {
          inverse.copy(rotation).multiply(rest).invert();
          gravity.copy(apparentGravity).applyQuaternion(inverse);
          axis.set(0,direction,0).cross(gravity);
          target.addScaledVector(axis,head ? .095 : ear ? .19 : .17);
          tipTarget.addScaledVector(axis,head ? 0 : ear ? .29 : .15);
        }
        const stiffness = head ? 220 : ear ? 112 : 175;
        velocity.addScaledVector(axis.copy(target).sub(value),stiffness*dt).multiplyScalar(Math.exp(-(head ? 23 : 16)*dt));
        tipVelocity.addScaledVector(axis.copy(tipTarget).sub(tipValue),87*dt).multiplyScalar(Math.exp(-11*dt));
        value.addScaledVector(velocity,dt).clampLength(0,head ? .20 : ear ? .57 : .37);
        tipValue.addScaledVector(tipVelocity,dt).clampLength(0,ear ? .80 : .43);
        target.set(0,0,0); tipTarget.set(0,0,0); force=tipForce=0;
        const tilt = value.length();
        orientation.identity();
        if (tilt>.003) orientation.setFromAxisAngle(axis.copy(value).divideScalar(tilt),tilt);
        part.rotation.copy(rest).multiply(orientation);
        part.center.copy(arm).applyQuaternion(part.rotation).add(root);
        if (ear && neck) {
          part.center.sub(neck.base).applyQuaternion(neck.rotation).add(neck.center);
          part.rotation.premultiply(neck.rotation);
        }
        const curl = tipValue.length();
        tipRotation.identity();
        if (curl>.004) tipRotation.setFromAxisAngle(axis.copy(tipValue).divideScalar(curl),curl);
      }

      const active = belly ? sites.some(site=>site.depth>.009) :
        value.lengthSq()>.00007 || tipValue.lengthSq()>.00008 || part.center.distanceToSquared(base)>.000001;
      if (++renderTick%3!==0 || (!active && !deforming)) return;
      deforming = active;
      if (!active) {
        for (const site of sites) site.depth=0;
        tipRotation.identity();
      }
      for (const shape of shapes) {
        if (belly && shape.outer) {
          sculptBelly(shape.outer,evaluated);
          offset.copy(evaluated).sub(shape.outer).multiply(half);
          shape.center.copy(base).add(shape.original).addScaledVector(offset,.79);
          evaluated.copy(shape.extent).addScalar(-shape.radius);
          // Each surface sector recedes with its own pressure site.
          for (const name of axisNames) if (shape.outer[name]) evaluated[name] += Math.sign(shape.outer[name])*offset[name]*.15;
          evaluated.max({x:.007,y:.007,z:.007});
          shape.collider.setHalfExtents(evaluated);
        } else if (!belly) {
          position.copy(shape.original);
          if (shape.distal) bendPoint(position,position,1);
          shape.center.copy(position).applyQuaternion(part.rotation).add(part.center);
          shape.rotation.copy(part.rotation);
          if (shape.distal) shape.rotation.multiply(tipRotation);
          shape.collider.setRotationWrtParent(shape.rotation);
        }
        shape.collider.setTranslationWrtParent(shape.center);
      }
      const meshChanged=belly || previousTip.angleTo(tipRotation)>.009 || active!==publishedPose;
      if (meshChanged) {
        previousTip.copy(tipRotation);
        part.version++;
      }
      publishedPose=active;
    },
    shapeVertex(input,out,pileTip=false) {
      if (belly) {
        normalized.copy(input).multiplyScalar(size).divide(half);
        sculptBelly(normalized,out);
        if (pileTip) {
          const pressure=sites.reduce((max,site)=>Math.max(max,site.depth*Math.exp(-site.point.distanceToSquared(normalized)*5)),0);
          out.multiplyScalar(1-Math.min(.041,pressure*.18));
        }
        return out.multiply(half).divideScalar(size);
      }
      evaluated.copy(input).multiplyScalar(size);
      const bend = limit((evaluated.y*direction/half.y+.17)/.82,0,1);
      return bendPoint(evaluated,out,bend*bend*(3-2*bend)).divideScalar(size);
    }
  };
  return part;

  function sculptBelly(input,out) {
    out.copy(input);
    for (const site of sites) {
      if (site.depth<=.003) continue;
      const distance = site.point.distanceToSquared(input);
      const inward = Math.exp(-distance*5.5)*site.depth;
      const displaced = (Math.exp(-distance*1.05)-Math.exp(-distance*5.5))*site.depth*.43;
      normalScratch.copy(input).normalize();
      out.addScaledVector(site.normal,-inward).addScaledVector(normalScratch,displaced);
    }
    return out;
  }

  function bendPoint(input,out,amount) {
    offset.copy(input).sub(hinge).applyQuaternion(tipRotation).add(hinge);
    return out.copy(input).lerp(offset,amount);
  }
}
