// KhatVong.blend uses +Z up, with the front at Y=0. In the game the same
// facade is at local Z=12.50. Keep all mesh positions and slopes to scale.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const h3Plan={
  F:12.50,D:25.60,RE:4.12,GF:5.40,FH:4.18,N:8,H:38.84,TH:42.08,
  xL:-18.05,xR:18.12,GX:-11.13,TX1:-8.55,BX1:-6.66,LX1:8.42,
  TF:21.90,BF:20.14,LB0:-6.66,LB1:8.99,LZ0:2.55,DC:2.57,PZ:9.81,
  planting:[-3.62,6.64],plantInset:1.525,landing:[2.25,10.58],
  stairs:[[-6.715,3.23],[1.51,7.30],[10.475,4.71]]
};
const required=['H3_LOD0','H3_Wing','H3_Sign','H3_Entry','H3_LOD1','H3_LOD2'];
export const hasH3=nodes=>required.every(n=>nodes?.[n]?.isObject3D);
let animate;
export function stepH3(player,dt){if(animate)animate(player,dt)}
function cuboid(x,y,z,w,h,d){return new T.BoxGeometry(w,h,d).translate(x,y,z)}
function batch(g,geo,m,cast=true){
  const o=new T.Mesh(mergeGeometries(geo),m);o.receiveShadow=true;o.castShadow=cast;g.add(o);
  for(const piece of geo)piece.dispose();return o;
}
function lobby(h){
  const {LB0:l,LB1:r,LZ0:back,DC:door,GF,F}=h3Plan;
  const ivory=new T.MeshStandardMaterial({color:0xebe9e0,roughness:.78});
  const steel=new T.MeshStandardMaterial({color:0x42505b,metalness:.41,roughness:.29});
  const glass=new T.MeshStandardMaterial({color:0x223c4c,transparent:true,opacity:.64,roughness:.21,depthWrite:false});
  const z=F-.8;
  // Geometry replacing only the concealed solid infill and the centre glass.
  batch(h,[cuboid((l+r)/2,2.78,back-.108,r-l,4.88,.216),
    cuboid(l-.086,2.78,(F+back)/2,.17,4.88,F-back),
    cuboid(r+.086,2.78,(F+back)/2,.17,4.88,F-back),
    cuboid((l+r)/2,GF-.17,(F+back)/2,r-l,.34,F-back),
  ],ivory);
  batch(h,[cuboid(door,4.348,z,3.16,1.376,.1)],glass,false);
  batch(h,[cuboid(door,4.337,z+.075,.06,1.37,.07),
    cuboid(.99,2.81,z+.075,.052,4.39,.067),
    cuboid(door,3.64,z+.057,3.16,.089,.11)],steel);
  const panels=[];
  for(const side of [-1,1]){
    const panel=new T.Group();panel.name='H3_Slider_'+(side<0?'L':'R');
    panel.position.set(door+side*.79,2.098,z+.202);h.add(panel);panels.push(panel);
    batch(panel,[cuboid(0,0,0,1.538,2.894,.04)],glass,false);
    batch(panel,[cuboid(-.766,0,0,.046,2.97,.073),cuboid(.766,0,0,.046,2.97,.073),
      cuboid(0,1.46,0,1.57,.054,.083),cuboid(0,-1.46,0,1.57,.054,.083),
      cuboid(-side*.651,-.05,.1,.037,1.06,.038),
      ...[-.53,.43].map(yy=>cuboid(-side*.651,yy,.06,.039,.038,.106))],steel);
    batch(panel,[cuboid(0,-.27,.033,1.48,.049,.012)],ivory,false);
  }
  h.updateWorldMatrix(true,false);
  const origin=h.localToWorld(new T.Vector3(door,1,z));
  let open=0;
  animate=(p,dt)=>{
    const d=p?origin.distanceTo(p):Infinity,requested=d<5.5?1:0;
    if(requested===open)return;
    open=d<2?1:T.MathUtils.clamp(open+(requested?3.2:-1.45)*dt,0,1);
    const offset=.79+1.59*T.MathUtils.smoothstep(open,0,1);
    panels[0].position.x=door-offset;panels[1].position.x=door+offset;
  };
}
export function mountH3(h,nodes,winMats){
  const lod=new T.LOD(),full=new T.Group(),seen=new Set();
  lod.name='H3_KhatVong';lod.userData.noGround=true;
  full.name='H3_Playable';
  full.add(nodes.H3_LOD0,nodes.H3_Wing,nodes.H3_Sign,nodes.H3_Entry);
  if(nodes.detail){
    const lips=new T.LOD();
    lips.name='H3 · Gờ hắt nước';
    lips.addLevel(nodes.detail,0).addLevel(new T.Group(),72,.09);
    full.add(lips);
  }
  for(const [root,at] of [[full,0],[nodes.H3_LOD1,119],[nodes.H3_LOD2,185]]){
    root.traverse(m=>{
      if(!m.isMesh)return;
      if(at)m.raycast=()=>{}; // ray tests use the detailed open doorway, even in an overview
      const mat=m.material;
      m.castShadow=!mat.transparent;m.receiveShadow=true;
      if(seen.has(mat))return;
      seen.add(mat);
      if(mat.map)mat.map.anisotropy=4;
      if(mat.name==='H3_Windows'){
        mat.emissiveMap=mat.map;mat.emissive.setHex(0xffd7a8);mat.emissiveIntensity=0;
        winMats.push(mat);
      }
      if(mat.name==='H3_Graphics'){
        mat.emissiveMap=mat.map;mat.emissive.setHex(0xf6fbff);mat.emissiveIntensity=.21;
      }
    });
    root.visible=!at;lod.addLevel(root,at,.065);
  }
  lod.raycast=()=>{};
  h.add(lod);lobby(h);
  // Trunks under the two existing, game-generated crowns. No duplicate foliage.
  const trunks=[];
  for(const x of h3Plan.planting){
    const z=h3Plan.F+h3Plan.PZ-h3Plan.plantInset;
    trunks.push(new T.CylinderGeometry(.074,.147,2.35,10).translate(x,2.164,z));
    for(const side of [-1,1])trunks.push(new T.CylinderGeometry(.039,.074,1.24,7)
      .rotateZ(-side*.53).translate(x+side*.31,2.632,z));
  }
  batch(h,trunks,new T.MeshStandardMaterial({color:0x705442,roughness:1}));
}
export function h3Navigation(hp,addCol,addWalk){
  const {xL,xR,F,D,RE,TF,BF,GX,TX1,BX1,LB0,LB1,DC,LZ0,PZ,H,GF,FH,N,stairs,planting,plantInset}=h3Plan;
  const rear=F-D,front=F+PZ;
  const ground={lo:-5,hi:GF-.55},upper={lo:GF,hi:H-.7},top={lo:H-.7,hi:999};
  const rect=(l,r,b,f)=>[(l+r)/2,(b+f)/2,(r-l)/2,(f-b)/2];
  const wall=(l,r,b,f,o)=>addCol(hp,...rect(l,r,b,f),o);
  const slab=(l,r,b,f,y)=>addWalk(hp,...rect(l,r,b,f),y);
  slab(-8.33,12.83,F,front,.61);
  slab(LB0,LB1,LZ0,F,.61);
  wall(-8.33,12.83,F,front,{top:.61});
  for(const [x,w] of stairs)for(let i=0;i<4;i++)
    addWalk(hp,x,front+(i+.5)*.369,w/2,.185,.61-i*.1525);
  // The two rectangles meet the narrow projecting end, leaving the V open.
  wall(xL,GX,rear,BF,{lo:-5,hi:H-.7});wall(xL,TX1,BF,TF);
  wall(GX,LB0,rear,F,ground);wall(LB1,xR,rear,F,ground);
  wall(LB0,LB1,rear,LZ0,ground);
  wall(LB0,DC-1.58,F-.91,F-.66,ground);
  wall(DC+1.58,LB1,F-.91,F-.66,ground);
  for(const x of [-6.444,-2.93,.847,8.67])wall(x-.19,x+.19,F-.485,F+.055,ground);
  for(const x of planting)addCol(hp,x,front-plantInset,1.48,plantInset,ground);
  addCol(hp,LB1-2.6,LZ0+4.6,1.8,.5,ground);
  wall(GX,xR,rear,F-RE,upper);
  wall(BX1,xR,F-RE,F,upper);
  for(let i=0;i<N;i++)slab(GX,BX1,F-RE,BF,GF+i*FH+.25);
  const dx=TX1-BX1,dz=BF-F;
  addCol(hp,(BX1+TX1)/2-.112,(F+BF)/2,.07,Math.hypot(dx,dz)/2,
    {...upper,r:hp.rotation.y+Math.atan2(dx,dz)});
  // Terrace with side guards, rear parapet, two lift headhouses and sign trusses.
  slab(xL,xR,rear,F-RE-.3,H);slab(GX,BX1,F-RE-.3,F,H+.25);
  slab(BX1,8.42,F-RE-.3,F,H+.023);
  wall(xL,xR,rear,rear+.36,top);wall(xL,xL+.32,rear,F-RE,top);
  wall(xR-.34,xR,rear,F-RE,top);
  wall(xL,GX,F-RE-.31,F,top);wall(GX,BX1,F-.25,F,top);
  wall(BX1,8.42,F-2.93,F,top);wall(8.42,xR,F-RE-.33,F,top);
  wall(-15.4,9.11,rear+1,rear+3.65,top);
  for(const x of [-15.376,-.30])wall(x-1.86,x+1.86,F-19.84,F-14.17,top);
  const stops=[['Tầng 1 · Sảnh',DC,LZ0+2.2,.61,0,false]];
  for(let i=0;i<N;i++)stops.push(['Tầng '+(i+2)+' · Ban công',(GX+BX1)/2,F+1.45,GF+i*FH+.25,0,true]);
  stops.push(['Sân thượng',6,-3,H,0,false]);
  return {name:'Nhà Khát Vọng',hp,stops,near:(u,v,y)=>(y<2&&u>LB0&&u<LB1&&v>LZ0&&v<LZ0+3.2)||
    (y>=GF&&Math.abs(u)<19&&v>rear-1&&v<BF+.5)};
}
