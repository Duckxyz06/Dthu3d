// Keep the real basin, marble plaque, paths and water in both views.
// A single mesh replaces tiny dragon scales, pebbles and spray at a distance.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function pondDetail(root,basin,jets,dragons,monument) {
  const shapes=[],fine=[jets,...dragons.map(d=>d.root)];
  basin.traverse(m=>{if(m.isInstancedMesh)fine.push(m)});
  monument.traverse(m=>{if(m.isInstancedMesh)fine.push(m)});
  function add(geo,color,x,y,z,a,w,h,d) {
    geo.scale(w,h,d).rotateY(a).translate(x,y,z);
    const c=new T.Color(color),col=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<col.length;i+=3)c.toArray(col,i);
    geo.setAttribute('color',new T.BufferAttribute(col,3));
    shapes.push(geo);
  }
  const turtle=monument.getObjectByName('Rùa đá · cận cảnh');
  if(turtle){
    fine.push(turtle);
    const shell=(x,y,z,w,h,d,col=0x515e49)=>add(new T.SphereGeometry(1,14,9),col,x,y+monument.position.y,z,0,w,h,d);
    shell(0,.71,0,2.23,.99,2.86);
    shell(0,.73,0,2.27,.16,2.89,0x818b72);
    shell(0,1.59,2.57,.38,1,.51);
    shell(0,2.45,3.03,.44,.4,.56);
    for(const i of [-1,1])for(const j of [-1,1])shell(i*1.87,.42,j*1.9,.6,.4,.79);
  }
  for(const {root:dragon,angle:a} of dragons){
    const {x,y,z}=dragon.position;
    const spot=(u,v,h,w,r,d,c)=>add(new T.SphereGeometry(1,7,5),c,
      x+u*Math.cos(a)-v*Math.sin(a),y+h,z-u*Math.sin(a)-v*Math.cos(a),a,w,r,d);
    spot(0,-.32,.22,.74,.28,.84,0x637789);
    spot(-.15,.05,.84,.34,.76,.38,0x728598);
    spot(0,.44,1.54,.37,.38,.5,0xeeeee5);
    spot(0,.72,1.42,.29,.18,.3,0x96cbd1);
    for(const s of [-1,1])spot(.22*s,.16,1.83,.095,.29,.12,0xe7efe8);
  }
  const coarse=new T.Mesh(mergeGeometries(shapes),new T.MeshStandardMaterial({vertexColors:true}));
  shapes.forEach(g=>g.dispose());
  coarse.castShadow=coarse.receiveShadow=true;
  root.add(coarse);
  let close;
  return (camera,low)=>{
    const limit=(low?32:56)+(close?4:0);
    const next=camera.position.distanceToSquared(root.position)<limit*limit;
    if(close!==next){
      close=next;
      for(const o of fine)o.visible=close;
      coarse.visible=!close;
    }
    return close;
  };
}

// Spatial queries use conservative bounds. Exact step limits still apply per surface.
export function surfaceIndex(size=12){
  const cells=new Map(),empty=[];
  const key=(a,b)=>a*65537+b;
  return {
    clear(){cells.clear()},
    add(obj,x0,z0,x1,z1){
      for(let i=Math.floor(x0/size);i<=Math.floor(x1/size);i++){
        for(let j=Math.floor(z0/size);j<=Math.floor(z1/size);j++){
          const id=key(i,j);
          if(!cells.has(id))cells.set(id,[]);
          cells.get(id).push(obj);
        }
      }
    },
    at(x,z){return cells.get(key(Math.floor(x/size),Math.floor(z/size)))||empty}
  }
}
