import * as T from 'three';
// Preserve the custom surface, normals, UVs and colour seams on the original
// parametric grid. Change only the triangle index at long range.
function coarser(g,step){
  const p=g.parameters;
  if(!g.index||!p)return g;
  let w,h;
  if(g.type==='SphereGeometry'||g.type==='PlaneGeometry'){w=p.widthSegments;h=p.heightSegments}
  else if(g.type==='TorusGeometry'){w=p.tubularSegments;h=p.radialSegments}
  else if(g.type==='CylinderGeometry'){w=p.radialSegments;h=p.heightSegments}
  else if(g.type==='LatheGeometry'){w=p.points.length-1;h=p.segments}
  else return g;
  if(w*h<16)return g;
  const nx=Math.min(w,Math.max(5,Math.ceil(w/step))),ny=Math.min(h,Math.max(4,Math.ceil(h/step)));
  if(nx===w&&ny===h)return g;
  const grid=(x,y)=>Math.round(y*h/ny)*(w+1)+Math.round(x*w/nx);
  const ids=[];
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const a=grid(x,y),b=grid(x,y+1),c=grid(x+1,y+1),d=grid(x+1,y);
    if(g.type==='LatheGeometry')ids.push(a,b,d,b,c,d);
    else if(g.type==='TorusGeometry')ids.push(a,d,b,d,c,b);
    else ids.push(a,b,d,b,c,d);
  }
  // Cylinder end caps are independent vertices. Keep the original cap UVs.
  if(g.type==='CylinderGeometry')for(let i=w*h*6;i<g.index.count;i++)ids.push(g.index.getX(i));
  const result=new T.BufferGeometry();
  for(const [key,attr] of Object.entries(g.attributes))result.setAttribute(key,attr);
  result.setIndex(ids);result.computeBoundingSphere();return result;
}
const rangeGroups=/^(?:H1 · |Vườn sen và non bộ|Giảng đường B|B[1-5] · |A1 · |DThU_RearA|Căn tin Chị Cương|Nhà xe 1|Sân trước H1|Mái lưới A1|Cau cảnh|DThU_Gate_B|Chào tân sinh viên)/;
// Filter *static* repeated objects in a stable order. No transforms are
// changed. Obstructions and walk surfaces live in independent world lists.
function sortDetails(m){
  const n=m.count,g=m.geometry;
  if(n<20||!m.instanceColor||m.morphTexture)return [n,n,n];
  if(!g.boundingBox)g.computeBoundingBox();
  const records=[],v=new T.Vector3(),bounds=new T.Box3();
  for(let i=0;i<n;i++){
    const mat=new T.Matrix4(),col=new T.Color();
    m.getMatrixAt(i,mat);m.getColorAt(i,col);
    bounds.copy(g.boundingBox).applyMatrix4(mat).getSize(v);
    const [a,b,c]=[v.x,v.y,v.z].sort((x,y)=>y-x);
    records.push({mat,col,size:Math.max(b,.091*a,.51*(b+c))});
  }
  records.sort((a,b)=>b.size-a.size);
  records.forEach(({mat,col},i)=>{m.setMatrixAt(i,mat);m.setColorAt(i,col)});
  m.instanceColor.needsUpdate=m.instanceMatrix.needsUpdate=true;
  return [n,...[.069,.214].map(r=>records.filter(v=>v.size>=r).length)];
}
export function ranges(scene,mobile){
  const tracked=[],cache=new Map();
  scene.updateMatrixWorld(true);
  scene.traverse(m=>{
    if(!m.isInstancedMesh||!m.visible)return;
    let root=m.parent;
    while(root&&root!==scene&&!rangeGroups.test(root.name))root=root.parent;
    if(!root||root===scene)return;
    const g=m.geometry;
    if(!cache.has(g))cache.set(g,[g,coarser(g,2),coarser(g,4)]);
    const variants=cache.get(g);
    if(!m.boundingSphere)m.computeBoundingSphere();
    const sphere=m.boundingSphere.clone().applyMatrix4(m.matrixWorld);
    const counts=root.name==='DThU_RearA'&&m.count>2000?[m.count,m.count,m.count]:sortDetails(m);
    if(root.name==='DThU_RearA'&&m.count>2000){
      // Every tree in this batch contributes the same number of leaves.
      // Interleaving includes all four crowns when a prefix is drawn.
      const matrices=m.instanceMatrix.array,colors=m.instanceColor.array;
      for(const [array,k] of [[matrices,16],[colors,3]]){
        const src=array.slice();let j=0;
        for(let l=0;l<4;l++)for(let i=l;i<m.count;i+=4)array.set(src.subarray(i*k,i*k+k),k*j++);
      }
      counts[1]=Math.ceil(m.count*.75);counts[2]=Math.ceil(m.count*.5);
    }
    tracked.push({m,sphere,counts,variants,level:0});
    m.userData.rangeCounts=counts;
  });
  const hall=scene.getObjectByName('H1 · Nội thất');
  const center=hall?.getWorldPosition(new T.Vector3());
  return camera=>{
    if(hall)hall.visible=camera.position.distanceToSquared(center)<68*68;
    const scale=mobile?.82:1;
    for(const entry of tracked){
      const {m,sphere,counts,variants,level}=entry;
      const d=camera.position.distanceTo(sphere.center)-Math.min(sphere.radius,25);
      const next=d>(level===2?76:83)*scale?2:d>(level?32:37)*scale?1:0;
      if(next===level)continue;
      entry.level=next;m.count=counts[next];m.visible=m.count>0;
      m.geometry=variants[next];
    }
  };
}
