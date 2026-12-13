import * as T from 'three';

// Without graphics acceleration the CPU shades every pixel, and the physically based
// shading of MeshStandardMaterial nearly halved the frame rate there. Rough, non-metal
// surfaces (cloth, walls, rubber, the tray) look almost the same with Lambert shading,
// so only those switch. Metal, glass and glossy paint keep their highlights.
const matte = new WeakMap();

function lambertFor(material) {
  let copy = matte.get(material);
  if (copy) return copy;
  copy = new T.MeshLambertMaterial({
    color:material.color,map:material.map,bumpMap:material.bumpMap,bumpScale:material.bumpScale,
    emissive:material.emissive,emissiveIntensity:material.emissiveIntensity,emissiveMap:material.emissiveMap,
    vertexColors:material.vertexColors,transparent:material.transparent,opacity:material.opacity,
    side:material.side,depthWrite:material.depthWrite,alphaTest:material.alphaTest,flatShading:material.flatShading,
  });
  // Batched plush parts move their vertices in a shader patch; the patch fits Lambert too.
  copy.onBeforeCompile = material.onBeforeCompile;
  copy.customProgramCacheKey = material.customProgramCacheKey;
  material.addEventListener('dispose',()=>copy.dispose());
  matte.set(material,copy);
  return copy;
}

export function useMatteShading(root) {
  root.traverse(object=>{
    const material = object.material;
    if (!object.isMesh || Array.isArray(material) || !material.isMeshStandardMaterial) return;
    if (material.roughness<.5 || material.metalness>.2) return;
    object.material = lambertFor(material);
  });
}
