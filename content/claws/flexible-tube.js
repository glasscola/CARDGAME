import {BufferAttribute, BufferGeometry, Mesh, Vector3} from 'three';

export function flexibleTube(parent,material,radius,segments,sides=8) {
  const geometry = new BufferGeometry();
  const vertices = new Float32Array((segments+1)*sides*3);
  const normalData = new Float32Array(vertices.length);
  const triangles = [];
  for (let i=0;i<segments;i++) for (let j=0;j<sides;j++) {
    const a=i*sides+j, b=i*sides+(j+1)%sides;
    triangles.push(a,b,a+sides,b,b+sides,a+sides);
  }
  geometry.setAttribute('position',new BufferAttribute(vertices,3));
  geometry.setAttribute('normal',new BufferAttribute(normalData,3));
  geometry.setIndex(triangles);
  const mesh = new Mesh(geometry,material);
  mesh.frustumCulled = false;
  parent.add(mesh);

  const before=new Vector3(), after=new Vector3(), point=new Vector3();
  const tangent=new Vector3(), normal=new Vector3(), lateral=new Vector3();
  const guide=new Vector3(1,0,0), alternate=new Vector3(0,0,1);
  // Plain number arrays: destructuring [cos,sin] pairs here made an iterator object
  // per vertex, about 2,000 a frame across the claw's tubes.
  const ringCos = Float64Array.from({length:sides},(_,j)=>Math.cos(j*2*Math.PI/sides));
  const ringSin = Float64Array.from({length:sides},(_,j)=>Math.sin(j*2*Math.PI/sides));
  return sample=>{
    for (let i=0;i<=segments;i++) {
      sample(i/segments,point);
      sample(Math.max(0,i-1)/segments,before);
      sample(Math.min(segments,i+1)/segments,after);
      tangent.copy(after).sub(before).normalize();
      normal.crossVectors(tangent,Math.abs(tangent.x)>.92 ? alternate : guide).normalize();
      lateral.crossVectors(tangent,normal);
      for (let j=0;j<sides;j++) {
        const cos=ringCos[j], sin=ringSin[j], k=(i*sides+j)*3;
        const x=normal.x*cos+lateral.x*sin, y=normal.y*cos+lateral.y*sin, z=normal.z*cos+lateral.z*sin;
        normalData[k]=x; normalData[k+1]=y; normalData[k+2]=z;
        vertices[k]=point.x+radius*x; vertices[k+1]=point.y+radius*y; vertices[k+2]=point.z+radius*z;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
  };
}
