import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Each mesh is a draw call, and a phone pays about 0.04 ms of CPU for every one.
// Fold the meshes that never move and share a material into one mesh per material.
// Only direct, opaque children are merged; groups (moving parts) and see-through
// panels stay as they are, so the drawing order and animation do not change.
export function mergeStatic(group) {
  const sets = new Map();
  for (const mesh of group.children) {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.material.transparent || mesh.children.length) continue;
    const key = mesh.material.uuid+(mesh.castShadow ? 'c' : '')+(mesh.receiveShadow ? 'r' : '');
    if (!sets.has(key)) sets.set(key,[]);
    sets.get(key).push(mesh);
  }
  for (const meshes of sets.values()) {
    if (meshes.length<2) continue;
    const indexed = meshes.every(mesh=>mesh.geometry.index);
    const geometries = meshes.map(mesh=>{
      mesh.updateMatrix();
      let geometry = mesh.geometry.clone().applyMatrix4(mesh.matrix);
      if (!indexed && geometry.index) geometry = geometry.toNonIndexed();
      for (const name of Object.keys(geometry.attributes)) if (!['position','normal','uv'].includes(name)) geometry.deleteAttribute(name);
      geometry.morphAttributes = {};
      geometry.clearGroups();
      return geometry;
    });
    const merged = mergeGeometries(geometries);
    for (const geometry of geometries) geometry.dispose();
    if (!merged) continue;
    const mesh = new T.Mesh(merged,meshes[0].material);
    mesh.castShadow = meshes[0].castShadow;
    mesh.receiveShadow = meshes[0].receiveShadow;
    for (const old of meshes) {
      group.remove(old);
      old.geometry.dispose();
    }
    group.add(mesh);
  }
}
