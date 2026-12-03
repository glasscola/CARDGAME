import {Matrix4,Vector3} from 'three';

export function createDeformableSurface(part) {
  part.updateWorldMatrix(true,true);
  const inversePart = new Matrix4().copy(part.matrixWorld).invert();
  const surfaces=[];
  part.traverse(node=>{
    if (!node.geometry?.attributes.position) return;
    const matrix=new Matrix4().multiplyMatrices(inversePart,node.matrixWorld);
    surfaces.push({
      node, original:node.geometry.attributes.position, matrix,
      inverse:matrix.clone().invert(), geometry:null, pile:node.name==='plush-pile'
    });
  });
  const from = new Vector3(), to = new Vector3();
  let previousPart = null, previousVersion = -1;
  return softPart=>{
    if (previousPart===softPart && previousVersion===softPart.version) return false;
    previousPart=softPart;
    previousVersion=softPart.version;
    if (previousVersion===0 && !surfaces[0]?.geometry) return false;
    for (const surface of surfaces) {
      if (!surface.geometry) {
        surface.geometry=surface.node.geometry.clone();
        if (surface.node.userData.ownedGeometry) surface.node.geometry.dispose();
        surface.node.geometry=surface.geometry;
        surface.node.userData.ownedGeometry=true;
      }
      const position=surface.geometry.attributes.position;
      for(let i=0;i<position.count;i++){
        from.fromBufferAttribute(surface.original,i).applyMatrix4(surface.matrix);
        softPart.shapeVertex(from,to,surface.pile && i%2===1);
        to.applyMatrix4(surface.inverse);
        position.setXYZ(i,to.x,to.y,to.z);
      }
      position.needsUpdate=true;
      if (surface.node.isMesh) surface.geometry.computeVertexNormals();
      surface.geometry.computeBoundingSphere();
    }
    return true;
  };
}
