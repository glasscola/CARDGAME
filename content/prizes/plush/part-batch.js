import * as T from 'three';

// A compact plush is about a dozen parts, each with fabric, stitch lines and pile lines.
// All plush in the machine are drawn together: one fabric mesh, one stitch and one pile
// object for the whole pile, three draws in all. On a Galaxy Note 9 each draw costs the
// browser about 0.1 ms whatever its size, and a plush apiece cost some 200 of them.
//
// Every vertex keeps the number of its part. Each part's matrix (the plush's placement
// times the part's own) sits in a float texture, and the vertex shader moves the vertex
// by it, so every part still flexes, squashes and dents on its own.

const SLOTS = 16;
const KINDS = ['fabric','stitch','pile'];

// Called per plush: take its parts' geometry out of the scene graph for the batch.
export function batchParts(group,parts) {
  if (parts.length>SLOTS) return null;
  const groups = {fabric:[],stitch:[],pile:[]};
  const detached = [];
  parts.forEach((part,slot)=>{
    part.updateMatrix();
    for (const node of [...part.children]) {
      const kind = node.isMesh ? 'fabric' : node.name==='plush-pile' ? 'pile' : 'stitch';
      groups[kind].push({slot,node});
      detached.push(node);
      part.remove(node);
    }
  });
  group.userData.detached = detached;
  // Bounds of the assembled plush, for the stuffing squash to find its feet.
  const box = new T.Box3(), piece = new T.Box3();
  for (const {slot,node} of groups.fabric) {
    node.geometry.computeBoundingBox();
    box.union(piece.copy(node.geometry.boundingBox).applyMatrix4(parts[slot].matrix));
  }
  group.userData.plushBox = box;
  const handle = {
    parts, groups, owner:null, row:0,
    // A part moved: the batch reads its matrix on the next update.
    place(slot) { parts[slot].updateMatrix(); },
    // A part's surface was reshaped on its own geometry: copy it into the batch.
    sync(slot) { handle.owner?.sync(handle,slot); }
  };
  group.userData.batch = handle;
  return handle;
}

function withMatrices(material,texture) {
  material.onBeforeCompile = shader => {
    shader.uniforms.plushMatrices = {value:texture};
    shader.vertexShader = `attribute float plushPart;
uniform highp sampler2D plushMatrices;
mat4 plushMatrix() {
  int slot = int( plushPart + 0.5 );
  int row = slot / ${SLOTS};
  int column = ( slot - row * ${SLOTS} ) * 4;
  return mat4( texelFetch( plushMatrices, ivec2( column, row ), 0 ), texelFetch( plushMatrices, ivec2( column + 1, row ), 0 ),
    texelFetch( plushMatrices, ivec2( column + 2, row ), 0 ), texelFetch( plushMatrices, ivec2( column + 3, row ), 0 ) );
}
`+shader.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n\tobjectNormal = mat3( plushMatrix() ) * objectNormal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n\ttransformed = ( plushMatrix() * vec4( transformed, 1.0 ) ).xyz;');
  };
  material.customProgramCacheKey = () => 'plush-machine-batch';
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
  for (const entry of entries) part.fill(entry.globalSlot,entry.start,entry.start+entry.count);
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

export function createPlushBatch(scene) {
  let plushes = [], objects = [], materials = [], texture = null, data = null;
  let pileVisible = true;
  const matrix = new T.Matrix4();

  function clear() {
    for (const object of objects) { scene.remove(object); object.geometry.dispose(); }
    for (const material of materials) material.dispose();
    texture?.dispose();
    for (const {batch} of plushes) batch.owner = null;
    plushes = []; objects = []; materials = []; texture = null; data = null;
  }

  // groups: the plush groups from makePlush(...,{compact:true}), in a new pile.
  function build(groups) {
    clear();
    plushes = groups.filter(group=>group.userData.batch).map(group=>({group,batch:group.userData.batch}));
    if (!plushes.length) return;
    data = new Float32Array(plushes.length*SLOTS*16);
    texture = new T.DataTexture(data,SLOTS*4,plushes.length,T.RGBAFormat,T.FloatType);
    texture.magFilter = texture.minFilter = T.NearestFilter;
    for (const [row,plush] of plushes.entries()) {
      plush.batch.owner = api;
      plush.batch.row = row;
      plush.batch.bySlot = plush.batch.parts.map(()=>[]);
    }
    for (const kind of KINDS) {
      // Entries that share a material draw together; the plush all share theirs.
      const byMaterial = new Map();
      for (const {batch} of plushes) {
        for (const entry of batch.groups[kind]) {
          entry.globalSlot = batch.row*SLOTS+entry.slot;
          const list = byMaterial.get(entry.node.material) ?? [];
          list.push(entry);
          byMaterial.set(entry.node.material,list);
          batch.bySlot[entry.slot].push(entry);
        }
      }
      for (const [source,entries] of byMaterial) {
        const geometry = merge(entries,kind==='fabric');
        for (const entry of entries) entry.geometry = geometry;
        const material = withMatrices(source.clone(),texture);
        materials.push(material);
        const object = kind==='fabric' ? new T.Mesh(geometry,material) : new T.LineSegments(geometry,material);
        object.frustumCulled = false;
        object.matrixAutoUpdate = false;
        if (kind==='fabric') {
          object.castShadow = object.receiveShadow = true;
          object.customDepthMaterial = withMatrices(new T.MeshDepthMaterial(),texture);
          materials.push(object.customDepthMaterial);
        }
        if (kind==='pile') { object.name = 'plush-pile'; object.visible = pileVisible; }
        scene.add(object);
        objects.push(object);
      }
    }
  }

  // Before each render: every part's placement in the machine. A hidden plush collapses to nothing.
  function update() {
    if (!data) return;
    for (const {group,batch} of plushes) {
      const at = batch.row*SLOTS*16;
      if (!group.visible) {
        data.fill(0,at,at+SLOTS*16);
        continue;
      }
      if (group.matrixAutoUpdate) group.updateMatrix();
      batch.parts.forEach((part,slot)=>{
        matrix.multiplyMatrices(group.matrix,part.matrix).toArray(data,at+slot*16);
      });
    }
    texture.needsUpdate = true;
  }

  function sync(batch,slot) {
    for (const {node,geometry,start,count} of batch.bySlot?.[slot] ?? []) {
      for (const name of node.isMesh ? ['position','normal'] : ['position']) {
        const target = geometry.attributes[name];
        target.array.set(node.geometry.attributes[name].array,start*3);
        target.addUpdateRange(start*3,count*3);
        target.needsUpdate = true;
      }
    }
  }

  function setPileVisible(visible) {
    pileVisible = visible;
    for (const object of objects) if (object.name==='plush-pile') object.visible = visible;
  }

  const api = {build,update,sync,clear,setPileVisible};
  return api;
}
