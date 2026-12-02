import * as T from 'three';
import {block, metal} from '../../src/models.js';

export const jawSize = [.103,.46,.13];
export const jawReach = .63;
export const jawClosed = .054;

export function makeClaw(scene) {
  const mount = new T.Group();
  const head = new T.Group();
  const cable = new T.Mesh(new T.CylinderGeometry(.022,.022,1,10),metal);
  const rubber = new T.MeshStandardMaterial({color:0x33304d,roughness:.84});
  const shell = new T.MeshStandardMaterial({color:0x8f68db,metalness:.25,roughness:.36});
  const jaws = [-1,1].map(side => {
    const group = new T.Group();
    block(group,jawSize,[0,0,0],metal);
    block(group,[.135,.11,.15],[-side*.021,-.176,0],rubber);
    scene.add(group);
    return group;
  });
  block(mount,[3.7,.065,.08],[0,0,0],metal);
  block(head,[.32,.19,.27],[0,0,0],shell);
  const arms = [-1,1].map(() => block(scene,[.08,1,.105],[0,0,0],metal));
  const cursor = new T.Mesh(new T.RingGeometry(.148,.178,32),new T.MeshBasicMaterial({color:0xa5ffe1,side:T.DoubleSide,transparent:true,opacity:.87}));
  cursor.rotation.x = -Math.PI/2;
  scene.add(mount,head,cable,cursor);
  return {mount,head,cable,jaws,arms,cursor};
}
