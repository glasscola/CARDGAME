import {teddy} from './teddy.js';
import {bunny} from './bunny.js';
import {kitten} from './kitten.js';

export const plush = {teddy,bunny,kitten};

export function plushProfile(kind) {
  const design = plush[kind];
  const pieces = [
    {at:[0,-.13,0], size:[.266,.278,.183]},
    {at:[0,.237,0], size:[.256,.220,.191]}
  ];
  for (const side of [-1,1]) {
    pieces.push(
      {at:[side*.294,-.117,.002],size:[.126,.173,.123],roll:side*.60},
      {at:[side*.151,-.337,.060],size:[.135,.173,.137],roll:side*.12}
    );
    const ear = design.ears==='long' ? [.086,.215,.071] : [.104,.108,.078];
    pieces.push({at:[side*.166,design.earHeight,-.036],size:ear,roll:-side*.32});
  }
  return pieces;
}
