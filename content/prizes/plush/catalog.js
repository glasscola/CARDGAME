import {teddy} from './teddy.js';
import {bunny} from './bunny.js';
import {kitten} from './kitten.js';
import {collection} from './collection.js';

export const plush = {
  teddy:{...teddy,names:['밤색 곰돌이','꿀빛 곰돌이','로즈 곰돌이'],bodyMass:.078,headMass:.073,friction:.94,body:[.285,.260,.195],fuzz:.067},
  bunny:{...bunny,names:['라벤더 토끼','딸기 토끼','민트 토끼'],bodyMass:.068,headMass:.045,friction:.79,body:[.248,.294,.177],fuzz:.049},
  kitten:{...kitten,names:['살구 고양이','라일락 고양이','크림 고양이'],bodyMass:.085,headMass:.053,friction:.84,body:[.237,.278,.192],fuzz:.037},
  ...collection
};

export function plushProfile(kind) {
  const design = plush[kind];
  const pieces = [
    {at:[0,-.13,0], size:design.body},
    {at:[0,.237,0], size:design.head ?? [.256,.220,.191]}
  ];
  const wide = design.body[0]/.266;
  const fin = ['penguin','captain','duck','shark','owl'].includes(design.decoration);
  for (const side of [-1,1]) {
    pieces.push(
      {at:[side*.289*wide,-.117,.002],size:fin ? [.083,.176,.085] : [.121,.165,.116],roll:side*(fin ? .52 : .60)},
      {at:[side*.151*wide,-.337,.060],size:fin ? [.132,.112,.123] : [.132,.163,.129],roll:side*.12}
    );
    const ear = design.earSize ?? (design.ears==='long' ? [.086,.215,.071] : [.104,.108,.078]);
    const roll = design.ears==='floppy' ? side*.25 : design.ears==='frill' ? -side*.78 : -side*.32;
    pieces.push({at:[side*(design.earAt ?? .166),design.earHeight,-.036],size:ear,roll,visible:design.ears!=='hidden'});
  }
  return pieces;
}
