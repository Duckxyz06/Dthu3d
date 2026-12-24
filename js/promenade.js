// The desktop and portable editions use the same, locally baked GLB.
// Pivots and units match the campus. Do not add the Blender ground or duplicate trees.
import * as T from 'three';
export function prepareRoute(nodes) {
  if(!['B1New','Sports','GateSlide','Guard','Lot3','Dolphins','Basin'].every(n=>nodes?.[n]))return null;
  for(const [name,g] of Object.entries(nodes)){
    g.userData.source='FutsalB.blend';
    g.traverse(m=>{
      if(!m.isMesh)return;
      m.castShadow=m.receiveShadow=true;
      if(m.material.map)m.material.map.anisotropy=4;
      if(name==='Dolphins'){
        m.material=m.material.clone();m.material.roughness=.25;m.material.metalness=.21;
      }
    });
  }
  return nodes;
}
export function sportsEntrance(g,route,L,D,addCol,addWalk,plaster){
  g.add(route.Sports);
  const dz=D*.5;
  sportsDoors(g,dz);
  // The playable shell replaces the solid sports hall. Continue the side
  // returns around the recessed entry and keep its central opening clear.
  for(const side of [-1,1]){
    const x=(L*.5+6.62)*.5*side,w=L*.5-6.62;
    const wing=new T.Mesh(new T.BoxGeometry(w,9.22,1.86),plaster);
    wing.position.set(x,4.7,dz+.904);wing.castShadow=wing.receiveShadow=true;g.add(wing);
    addCol(g,x,dz+.913,w*.5,.918);
    addCol(g,side*3,19.72,.295,.30);
    for(let j=0;j<3;j++)addCol(g,side*(6.8+j*.61),18.77,.207,.211);
  }
  const spandrel=new T.Mesh(new T.BoxGeometry(13.24,5.08,1.86),plaster);
  spandrel.position.set(0,6.778,dz+.904);spandrel.castShadow=spandrel.receiveShadow=true;g.add(spandrel);
  for(let i=0;i<3;i++){
    const z0=21.09-i*.33,z1=i===2?dz:20.76-i*.33;
    addWalk(g,0,(z0+z1)*.5,3.63,(z0-z1)*.5,.213+.115*i);
  }
}
export function registerB1(route,{scene,x,z,lbl,reg,addCol,addWalk}){
  const g=route.B1New;g.position.set(x,0,z);scene.add(g);
  const X=u=>(u-60)*26.8/28,Z=v=>(12.1-v)*11.8/13.2;
  function rect(a,b,c,d){return [(X(a)+X(b))/2,(Z(c)+Z(d))/2,(X(b)-X(a))/2,(Z(c)-Z(d))/2]}
  const solid=(a,b,c,d,limits)=>addCol(g,...rect(a,b,c,d),limits);
  const floor=(a,b,c,d,h,H)=>addWalk(g,...rect(a,b,c,d),h,H,'x');
  // At the stair throat the player turns sideways in a 63 cm gap.
  solid(46,74,8.025,18.70,{walkRadius:.26});
  for(let i=0;i<9;i++){
    const a=46.24+i*3.43;solid(a-.216,a+.216,5.33,5.75);
  }
  solid(74,74.76,8,16.56);
  for(const x of [48.25,55.8,65.54,71.85])solid(x-.94,x+.94,3.75,4.31,{lo:0,hi:1});
  for(const x of [51.94,58.5,68.92])solid(x-1.2,x+1.2,3.88,4.65,{lo:0,hi:1.2});
  // Keep the jump from paving to each flight below STEP_UP. The local X
  // incline reverses for the return flight and meets the open colonnade.
  solid(43.46,46.31,7.035,7.327,{walkRadius:.26});
  solid(41.993,42.15,5.43,8.89);
  solid(42.05,45.98,8.841,8.966);
  solid(42.05,45.98,5.43,5.578,{lo:1.61,hi:9});
  floor(46,74,4.69,5.055,.252);
  for(let i=0;i<3;i++){
    const h=.362+3.48*i;
    floor(45.97,74,5.042,8.046,h);
    floor(45.75,46.01,8.03,8.90,h);
    if(i){
      solid(46,74,5.265,5.402,{lo:h-.22,hi:h+1.5});
      solid(73.78,74.02,5.41,8.02,{lo:h-.2,hi:h+1.5});
    }
    if(i===2)break;
    floor(43.49,45.988,7.36,8.9,h+1.74,h);
    floor(42.03,43.49,5.418,8.91,h+1.74);
    floor(43.49,45.989,5.51,7.035,h+1.74,h+3.48);
  }
  lbl('B1',x,16.2,z,1);reg('B1',g,x,z,10.66);
}

// The sports hall uses paired sliding leaves so the real threshold remains navigable.
// Their visual opening is driven by proximity from either side of the same wall.
let entranceUpdate;
export function moveEntry(point,dt){if(entranceUpdate)entranceUpdate(point,dt)}
function sportsDoors(g,dz){
  const panes=[],metal=new T.MeshStandardMaterial({color:0x576267,metalness:.34,roughness:.28}),
    tint=new T.MeshStandardMaterial({color:0x193a48,roughness:.27,transparent:true,opacity:.86,depthWrite:false}),
    blue=new T.MeshStandardMaterial({color:0x8fb4c0,roughness:.43}),unit=new T.BoxGeometry();
  function part(parent,x,y,z,w,h,d,material){
    const m=new T.Mesh(unit,material);
    m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);m.receiveShadow=true;
  }
  // Finish the side/rear wall above the indoor court's ceiling, under the ridge.
  part(g,0,10.06,0,33.68,.34,dz*2, new T.MeshStandardMaterial({color:0xe6e5dc}));
  part(g,0,2.89,dz+.09,6.49,.18,.17,metal);
  for(const s of [-1,1]){
    for(const fixed of [true,false]){
      const p=new T.Group();g.add(p);
      p.position.set(s*(fixed?2.412:.805),1.609,dz+(fixed?.067:.172));
      part(p,0,0,0,1.56,2.32,.023,tint);
      part(p,0,0,.023,.019,2.34,.017,metal);
      part(p,0,-.051,.029,1.57,.047,.014,blue);
      for(const a of [-1,1]){
        part(p,.783*a,0,0,.041,2.38,.058,metal);
        part(p,0,1.177*a,0,1.604,.056,.066,metal);
      }
      if(!fixed){
        part(p,-s*.649,-.04,.071,.036,.5,.044,metal);
        panes.push(p);
      }
    }
  }
  let openness=0;
  const x=g.position.x,z=g.position.z+dz;
  entranceUpdate=(point,dt)=>{
    const distance=point?Math.hypot(point.x-x,point.z-z):Infinity;
    const goal=distance<5.6?1:0;
    if(goal===openness)return;
    openness=T.MathUtils.clamp(openness+(goal?3:-1.6)*dt,0,1);
    if(distance<1.95)openness=1;
    const travel=.805+1.623*T.MathUtils.smoothstep(openness,0,1);
    panes[0].position.x=-travel;panes[1].position.x=travel;
  };
}
