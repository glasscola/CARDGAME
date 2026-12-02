import {teddy} from './teddy.js';
import {bunny} from './bunny.js';
import {kitten} from './kitten.js';

export const plush = {
  teddy:{...teddy, bodyMass:.078, headMass:.073, friction:.94, body:[.285,.260,.195]},
  bunny:{...bunny, bodyMass:.068, headMass:.045, friction:.79, body:[.248,.294,.177]},
  kitten:{...kitten, bodyMass:.085, headMass:.053, friction:.84, body:[.237,.278,.192]}
};

export function plushProfile(kind) {
  const design = plush[kind];
  const pieces = [
    {at:[0,-.13,0], size:design.body},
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
