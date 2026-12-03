import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

function makeColors(geometry,color) {
  const colors=new Float32Array(geometry.attributes.position.count*3);
  for(let offset=0;offset<colors.length;offset+=3) color.toArray(colors,offset);
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
}

export function compactFabric(part,material,showPile) {
  const surfaces=[], strokes=[], fibers=[];
  const inverse = new T.Matrix4();
  const matrix = new T.Matrix4();
  const point = new T.Vector3();
  const temporary=[];
  const color=new T.Color();
  part.updateWorldMatrix(true,true);
  inverse.copy(part.matrixWorld).invert();
  part.traverse(node=>{
    if (!node.geometry?.attributes.position) return;
    const source=node.geometry;
    matrix.multiplyMatrices(inverse,node.matrixWorld);
    color.copy(node.material.color);
    if (node.isMesh) {
      const copy=source.clone().applyMatrix4(matrix);
      for (const key of Object.keys(copy.attributes)) {
        if (key!=='position' && key!=='normal' && key!=='uv') copy.deleteAttribute(key);
      }
      if (!copy.index) copy.setIndex(Array.from({length:copy.attributes.position.count},(_,i)=>i));
      if (!copy.attributes.uv) copy.setAttribute('uv',new T.BufferAttribute(new Float32Array(copy.attributes.position.count*2),2));
      makeColors(copy,color);
      surfaces.push(copy);
      temporary.push(copy);
    } else if (node.isLine && (showPile || node.name!=='plush-pile')) {
      const data=source.attributes.position;
      const target=node.name==='plush-pile' ? fibers : strokes;
      const segment=(a,b)=>{
        for(const i of [a,b]){
          point.fromBufferAttribute(data,i).applyMatrix4(matrix);
          target.push(point.x,point.y,point.z,color.r,color.g,color.b);
        }
      };
      if (node.isLineSegments) {
        for(let i=1;i<data.count;i+=2)segment(i-1,i);
      } else {
        for(let i=1;i<data.count;i++)segment(i-1,i);
        if (node.isLineLoop)segment(data.count-1,0);
      }
    }
  });
  part.traverse(node=>{if(node.userData.ownedGeometry)node.geometry?.dispose();});
  part.clear();
  if(surfaces.length){
    const combined=mergeGeometries(surfaces);
    const mesh=new T.Mesh(combined,material);
    mesh.userData.ownedGeometry=true;
    mesh.receiveShadow=true;
    part.add(mesh);
  }
  temporary.forEach(geometry=>geometry.dispose());
  function addLines(data,pile) {
    if(!data.length) return;
    const geometry=new T.BufferGeometry();
    const positions=[],colors=[];
    for(let i=0;i<data.length;i+=6){
      positions.push(data[i],data[i+1],data[i+2]);
      colors.push(data[i+3],data[i+4],data[i+5]);
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const lines=new T.LineSegments(geometry,pile ? pileLine : stitchLine);
    if(pile)lines.name='plush-pile';
    lines.userData.ownedGeometry=true;
    part.add(lines);
  }
  addLines(strokes,false);
  addLines(fibers,true);
}
const pileLine=new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.56,depthWrite:false});
const stitchLine=new T.LineBasicMaterial({vertexColors:true});
