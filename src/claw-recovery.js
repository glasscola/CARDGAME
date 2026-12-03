import {MathUtils, Vector3} from 'three';

const {clamp,lerp} = MathUtils;
const settleTime = .23;
const pullTime = .83;
const turn = Math.PI/2;

export function createRecovery(bounds, homeLength, maxLength, scale=1) {
  const from = new Vector3(), goal = new Vector3(), direction = new Vector3();
  let storedLength = homeLength, attempt = 0, roofContact = false;

  function begin(anchor,length,contact,roofLoad=0) {
    from.copy(anchor);
    storedLength = length;
    roofContact = roofLoad>0;
    const nearWall = Math.abs(anchor.x)>bounds.x-.34*scale || Math.abs(anchor.z)>bounds.z-.34*scale;
    if (nearWall) direction.set(-anchor.x,0,-anchor.z).normalize();
    else if (contact.lengthSq()>.000009) direction.copy(contact).normalize();
    else direction.set(1,0,0);
    const angle = Math.atan2(direction.z,direction.x)+(nearWall ? 0 : (attempt%4)*turn);
    const reach = scale*Math.min(.62,.27+attempt*.09);
    goal.set(clamp(from.x+Math.cos(angle)*reach,-bounds.x+.13,bounds.x-.13),anchor.y,
      clamp(from.z+Math.sin(angle)*reach,-bounds.z+.13,bounds.z-.13));
    attempt++;
  }

  function step(anchor,length,elapsed,distance,dt) {
    if (elapsed<pullTime) {
      // Let the housing drop clear of the roof before translating the trolley.
      const wait = roofContact ? .42 : settleTime;
      const t=clamp((elapsed-wait)/(pullTime-wait),0,1);
      anchor.copy(from).lerp(goal,t*t*(3-2*t));
      const clearance = roofContact ? .21 : .053;
      const loosened = Math.min(maxLength+.12*scale,storedLength+(roofContact ? .28 : .16)*scale,Math.max(length,distance+clearance*scale));
      return lerp(length,loosened,1-Math.exp(-18*dt));
    }
    const speed = scale*lerp(.48,1.57,clamp((elapsed-pullTime)/.26,0,1));
    const tensionLimit = Math.min(length,Math.max(homeLength,distance-.102*scale));
    return Math.max(tensionLimit,length-speed*dt);
  }

  return {begin,step,get attempts(){return attempt;},reset(){attempt=0;}};
}
