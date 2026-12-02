import * as T from 'three';
import {block, metal} from '../../src/models.js';

export const jawSize = [.103,.46,.13];
export const jawReach = .63;
export const jawClosed = .054;

export function makeClaw(scene) {
  const mount = new T.Group();
  const carriage = new T.Group();
  const head = new T.Group();
  const rubber = new T.MeshStandardMaterial({color:0x252927,roughness:.84});
  const shell = new T.MeshStandardMaterial({color:0x485451,metalness:.57,roughness:.33});
  const cable = new T.Mesh(new T.CylinderGeometry(.012,.012,1,12),rubber);
  const jaws = [-1,1].map(side => {
    const group = new T.Group();
    block(group,jawSize,[0,0,0],metal,.018);
    block(group,[.135,.11,.15],[-side*.021,-.176,0],rubber,.014);
    scene.add(group);
    return group;
  });
  for (const z of [-.105,.105]) block(mount,[3.7,.049,.043],[0,0,z],metal,.006);
  block(carriage,[.37,.13,.32],[0,.012,0],shell,.022);
  block(head,[.33,.16,.25],[0,0,0],shell,.027);
  block(head,[.26,.07,.21],[0,-.09,0],metal,.012);
  const arms = [-1,1].map(() => block(scene,[.08,1,.105],[0,0,0],metal));
  const cursor = new T.Mesh(new T.RingGeometry(.125,.138,32),new T.MeshBasicMaterial({color:0xffdc9a,side:T.DoubleSide,transparent:true,opacity:.65}));
  cursor.rotation.x = -Math.PI/2;
  scene.add(mount,carriage,head,cable,cursor);
  return {mount,carriage,head,cable,jaws,arms,cursor};
}
