import * as T from 'three';

// A compact plush is about a dozen parts, each with fabric, stitch lines and pile
// lines: some sixteen draw calls per plush, and a full machine draws over seventy.
// Here each kind of piece is merged into one object per plush. Every vertex keeps the
// index of its part, and the vertex shader moves it by that part's matrix, so the
// parts still flex, squash and dent on their own while the plush costs three draws.
//
// Each plush owns its material copies, holding its own part matrices. All copies share
// one shader program, so no extra compiling is needed.

const SLOTS = 16;

function withParts(material,uniform) {
  material.onBeforeCompile = shader => {
    shader.uniforms.plushParts = uniform;
    shader.vertexShader = 'attribute float plushPart;\nuniform mat4 plushParts[ '+SLOTS+' ];\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n\tobjectNormal = mat3( plushParts[ int( plushPart ) ] ) * objectNormal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n\ttransformed = ( plushParts[ int( plushPart ) ] * vec4( transformed, 1.0 ) ).xyz;');
  };
  material.customProgramCacheKey = () => 'plush-parts-'+SLOTS;
  return material;
}

function merge(entries,indexed) {
  let vertices = 0, indices = 0;
  for (const entry of entries) {
    entry.start = vertices;
    entry.count = entry.node.geometry.attributes.position.count;
    vertices += entry.count;
    if (indexed) indices += entry.node.geometry.index.count;
  }
  const names = indexed ? ['position','normal','uv','color'] : ['position','color'];
  const geometry = new T.BufferGeometry();
  for (const name of names) {
    const size = entries[0].node.geometry.attributes[name].itemSize;
    const array = new Float32Array(vertices*size);
    for (const entry of entries) array.set(entry.node.geometry.attributes[name].array,entry.start*size);
    const attribute = new T.BufferAttribute(array,size);
    if (name==='position' || name==='normal') attribute.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name,attribute);
  }
  const part = new Float32Array(vertices);
  for (const entry of entries) part.fill(entry.slot,entry.start,entry.start+entry.count);
  geometry.setAttribute('plushPart',new T.BufferAttribute(part,1));
  if (indexed) {
    const index = vertices>65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    let offset = 0;
    for (const entry of entries) {
      const source = entry.node.geometry.index.array;
      for (let i=0;i<source.length;i++) index[offset+i] = source[i]+entry.start;
      offset += source.length;
    }
    geometry.setIndex(new T.BufferAttribute(index,1));
  }
  return geometry;
}

// Bounds of the assembled plush, with room for the parts to flex.
function bound(geometry,parts) {
  const position = geometry.attributes.position, slot = geometry.attributes.plushPart;
  const box = new T.Box3(), point = new T.Vector3();
  for (let i=0;i<position.count;i++) box.expandByPoint(point.fromBufferAttribute(position,i).applyMatrix4(parts[slot.getX(i)].matrix));
  // Box3.setFromObject reads this box, so the stuffing squash still finds the plush's feet.
  geometry.boundingBox = box;
  geometry.boundingSphere = box.getBoundingSphere(new T.Sphere());
  geometry.boundingSphere.radius *= 1.15;
}

export function batchParts(group,parts) {
  if (parts.length>SLOTS) return null;
  const matrices = new Float32Array(SLOTS*16);
  const uniform = {value:matrices};
  const groups = {fabric:[],stitch:[],pile:[]};
  parts.forEach((part,slot)=>{
    part.updateMatrix();
    matrices.set(part.matrix.elements,slot*16);
    for (const node of [...part.children]) {
      const kind = node.isMesh ? 'fabric' : node.name==='plush-pile' ? 'pile' : 'stitch';
      groups[kind].push({slot,node});
      part.remove(node);
    }
  });
  const detached = [], materials = [], bySlot = parts.map(()=>[]);
  for (const [kind,entries] of Object.entries(groups)) {
    if (!entries.length) continue;
    const geometry = merge(entries,kind==='fabric');
    bound(geometry,parts);
    const material = withParts(entries[0].node.material.clone(),uniform);
    materials.push(material);
    const object = kind==='fabric' ? new T.Mesh(geometry,material) : new T.LineSegments(geometry,material);
    object.userData.ownedGeometry = true;
    if (kind==='fabric') {
      object.castShadow = object.receiveShadow = true;
      object.customDepthMaterial = withParts(new T.MeshDepthMaterial(),uniform);
      materials.push(object.customDepthMaterial);
    }
    if (kind==='pile') object.name = 'plush-pile';
    group.add(object);
    for (const entry of entries) {
      entry.geometry = geometry;
      bySlot[entry.slot].push(entry);
      detached.push(entry.node);
    }
  }
  group.userData.detached = detached;
  group.userData.ownedMaterials = materials;
  return {
    // A part moved: refresh its matrix.
    place(slot) {
      const part = parts[slot];
      part.updateMatrix();
      matrices.set(part.matrix.elements,slot*16);
    },
    // A part's surface was reshaped on its own geometry: copy it into the merged one.
    sync(slot) {
      for (const {node,geometry,start,count} of bySlot[slot]) {
        for (const name of node.isMesh ? ['position','normal'] : ['position']) {
          const target = geometry.attributes[name];
          target.array.set(node.geometry.attributes[name].array,start*3);
          target.addUpdateRange(start*3,count*3);
          target.needsUpdate = true;
        }
      }
    }
  };
}
