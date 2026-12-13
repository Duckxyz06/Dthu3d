import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const frames=new T.MeshStandardMaterial({color:0x151922,roughness:.34});
const blue=new T.MeshStandardMaterial({color:0x16579f,roughness:.68});
const white=new T.MeshStandardMaterial({color:0xfafafa});
const cache=new Map();
export function glasses(female){
  if(!cache.has(female)){
    const pieces=[];
    function bar(x,y,z,w,h,d){pieces.push(new T.BoxGeometry(w,h,d).translate(x,y,z))}
    for(const side of [-1,1]){
      for(const dy of [-.016,.016])bar(side*.035,dy,0,.055,.003,.004);
      for(const x of [.008,.062])bar(side*x,0,0,.003,.034,.004);
      bar(side*.064,.008,-.055,.003,.004,.11);
    }
    bar(0,.004,0,.016,.003,.004);
    cache.set(female,mergeGeometries(pieces));
    pieces.forEach(g=>g.dispose());
  }
  const m=new T.Mesh(cache.get(female),frames);
  m.name='studentGlasses';
  m.scale.setScalar(female?.91:1);
  m.position.set(0,female?1.505:1.694,female?.085:.103);
  return m;
}
export function lanyard(group,scale,z){
  if(group.children.length)return;
  const strips=[];
  for(const sign of [-1,1]){
    const points=[];
    for(let i=0;i<=8;i++){
      const x=sign*(.073-.066*i/8)*scale,y=(1.485-.32*i/8)*scale;
      points.push(new T.Vector3(x,y,z(x,y,.006)));
    }
    strips.push(new T.TubeGeometry(new T.CatmullRomCurve3(points),12,.005,4));
  }
  group.add(new T.Mesh(mergeGeometries(strips),blue));
  strips.forEach(g=>g.dispose());
  const card=new T.Mesh(new T.BoxGeometry(.084,.057,.004),white);
  const y=1.14*scale;
  card.position.set(0,y,z(0,y,.012));group.add(card);
  const stripe=new T.Mesh(new T.BoxGeometry(.084,.012,.005),blue);
  stripe.position.y=.017;card.add(stripe);
}

// Refit the source tailored trousers around the female hip and shoe pivots.
// Work on clones so that the original skirt outfit stays selectable.
export function tailored(nodes){
  if(!nodes.PM_legL||!nodes.PF_legL)return;
  const y=nodes.PF_legL.position.y/nodes.PM_legL.position.y;
  const x=nodes.PF_legL.position.x/nodes.PM_legL.position.x;
  for(const name of ['legL','legR']){
    const part=nodes['PM_'+name].clone();
    part.position.copy(nodes['PF_'+name].position);
    part.traverse(m=>{
      if(m.isMesh)m.geometry=m.geometry.clone().scale(x,y,y);
    });
    nodes['PT_'+name]=part;
  }
  const torso=nodes.PF_torso.clone();
  nodes.PM_torso.traverse(m=>{
    if(!m.isMesh||!/^P_(Vai_may_quan|That_lung|Khoa)/.test(m.material.name))return;
    const piece=m.clone();
    piece.geometry=m.geometry.clone().scale(x,y,y);
    torso.add(piece);
  });
  nodes.PT_torso=torso;
}
