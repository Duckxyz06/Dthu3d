import {extend} from './MaterialLibrary.js';
export function breeze(material){
  const time={value:0};
  extend(material,'campusWind',s=>{
    s.uniforms.leafTime=time;
    s.vertexShader='uniform float leafTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        float phase=dot(instanceMatrix[3].xz,vec2(.24,.13));
        transformed.x+=.028*(position.y+1.)*sin(leafTime*1.25+phase);
      #endif`);
  });
  return t=>{time.value=t};
}

// One instanced batch, rooted on existing trunks away from the main avenue.
export function palms(T,spots){
  const vertices=[],indices=[],colors=[];
  for(let j=0;j<11;j++){
    const a=j*2.4,reach=1.9+.45*Math.sin(7*j),rise=1.2+.65*Math.cos(2*j);
    for(let i=0;i<=8;i++){
      const t=i/8,r=t*reach,w=.009+.28*Math.sin(Math.PI*t);
      const y=rise*Math.sin(t*2.5)-.68*t*t;
      const base=vertices.length/3;
      for(const side of [-1,0,1]){
        vertices.push(r*Math.cos(a)-side*w*Math.sin(a),y-Math.abs(side)*w*.48,
          r*Math.sin(a)+side*w*Math.cos(a));
        colors.push(.045+t*.105,.19+t*.2,.055);
      }
      if(i)for(let b=base;b<base+2;b++)indices.push(b-3,b,b+1,b-3,b+1,b-2);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.93});
  const mesh=new T.InstancedMesh(g,m,spots.length);
  spots.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
