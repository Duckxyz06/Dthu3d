import * as T from 'three';
import {instances,randomSource,canvasMap} from './garden-utils.js';

export function kerbside(scene,X,Z,colliders,reflection){
  const root=new T.Group();root.name='Xe đỗ trước A1';root.userData.noGround=1;scene.add(root);
  const paint=new T.MeshStandardMaterial({roughness:.35,metalness:.22,envMap:reflection,envMapIntensity:.58});
  const solid=new T.MeshStandardMaterial({roughness:.73});
  const batch=(g,m)=>instances(T,root,g,m,{cast:true});
  // Sweep curved cross-sections along each saloon, including a rounded
  // shoulder, the body sill and the base of the windscreen.
  function chassis(profile,base) {
    const vertices=[],ix=[];
    const curve=new T.CatmullRomCurve3(profile.map(v=>new T.Vector3(...v)));
    curve.getPoints(28).forEach(({x,y:h,z:w},i)=>{
      const r=Math.min((h-base)*.32,.077),wb=base>1.2?w:base>.5?.819:w*.963;
      const ring=[[-wb*.92,base],[-wb,base+.036],[-w,h-r*1.7],[-w*.982,h-r*.62],
        [-w*.909,h-.013],[-w*.79,h],[0,h+.018],[w*.79,h],[w*.909,h-.013],
        [w*.982,h-r*.62],[w,h-r*1.7],[wb,base+.036],[wb*.92,base]];
      const n=ring.length;
      for(const [z,y] of ring)vertices.push(x,y,z);
      for(let j=0;j<n;j++){
        const u=i*n+j,v=i*n+(j+1)%n;
        if(i)ix.push(u-n,v,u,v,u-n,v-n);
        if((i===0||i===28)&&j>0&&j<n-1)ix.push(i*n,...(i?[u,v]:[v,u]));
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setIndex(ix);geo.computeVertexNormals();return geo;
  }

  const body=batch(chassis([[-2.125,.693,.758],[-2.052,.812,.833],[-1.914,.906,.867],[-1.53,.958,.891],
    [-.9,.96,.88],[.4,.942,.886],[1.2,.942,.887],[1.91,.846,.84],[2.083,.767,.807],[2.13,.663,.741]],.304),paint);
  const cabin=batch(chassis([[-1.589,.956,.812],[-1.281,1.172,.758],[-.727,1.417,.669],
    [-.465,1.465,.666],[.23,1.466,.659],[.594,1.356,.686],[1.212,.934,.798]],.827),paint);
  const roof=batch(chassis([[-1.04,1.343,.56],[-.654,1.456,.659],[-.22,1.5,.676],[.273,1.494,.663],[.554,1.41,.61]],1.308),paint);
  const block=batch(new T.BoxGeometry(),paint);
  const tire=batch(new T.CylinderGeometry(.334,.334,.23,14).rotateX(Math.PI/2),solid);
  const hub=batch(new T.CylinderGeometry(.211,.211,.25,12).rotateX(Math.PI/2),paint);
  const tones=[0xfafafa,0x264459,0x92252a,0xf3f5f3,0x354856,0x161d25,0xcf3729];
  const parkedA1=new URLSearchParams(location.search).get("xe")==="1";
  for(const [i,u] of [1108,1130,1156,1176,1223,1247,1273,-53.35,-44.2].entries()){
    if(u>0&&!parkedA1)continue;
    const parkedB=u<0,x=parkedB?u:X(u),z=parkedB?72.866:Z(685)-2.91,y=parkedB?.2:.124,color=parkedB?(i===7?0x15222b:0xf8f8f6):tones[i],h=parkedB?1:i%3===1?1.035:1;
    const at=(fn,dx,dy,dz,w,d,b,c)=>parkedB?fn(x+dz,y+dy,z-dx,w,d,b,Math.PI/2,c):fn(x+dx,y+dy,z+dz,w,d,b,0,c);
    at(body,0,0,0,1,1,1,color);
    at(cabin,0,0,0,1,h,1,0x1d303a);
    at(roof,0,0,0,1,h,1,color);
    for(const s of [-1,1]){
      for(const j of [-1,1]){
        at(tire,j*1.4,.334,s*.81,1,1,1,0x181a1c);
        at(hub,j*1.4,.334,s*.816,1,1,1,0xa0a7aa);
        at(block,j*2.087,.69,s*.576,.12,.153,.35,j===1?0xfffbdf:0xec3d2b);
      }
      at(block,.76,1.04,s*.91,.219,.16,.31,color);
      at(block,-.2,1.16*h,s*.747,.096,.56,.078,0x111b23);
      at(block,s*2.119,.464,0,.043,.181,.46,0xededed);
      at(block,s*2.123,.645,0,.048,.12,.74,0x192527);
      at(block,0,.39,s*.861,2.08,.116,.07,0x47545c);
      if(parkedB){
        for(const j of [-1,1]){
          at(block,j*1.4,.334,s*.943,.167,.167,.024,0x68757a);
          at(block,j*1.4,.334,s*.944,.095,.315,.026,0xced7dc);
          at(block,j*1.4,.334,s*.944,.315,.095,.026,0xced7dc);
          at(block,j*.66,.925,s*.895,.196,.038,.037,0xbac3c6);
        }
        at(block,.18,.995,s*.837,2.45,.044,.023,0xa8b4bc);
        at(block,-1.318,1.048,s*.781,.121,.26,.062,color);
        at(block,-2.119,.561,s*.719,.088,.036,.357,0x9b1f12);
      }
    }
    colliders.push({x,z,hw:parkedB?.91:2.12,hd:parkedB?2.12:.91,r:0,parked:true});
  }
  for(const fn of [body,cabin,roof,block,hub,tire])fn.finish();
}

// Groups of areca palms between the garden path and the main road.
import {crownFit} from './garden-spacing.js';
export function palms(scene,points,colliders,layout){
  const group=new T.Group();group.name='Cau cảnh';group.userData.noGround=true;scene.add(group);
  const rnd=randomSource(265),mat=new T.MeshStandardMaterial({roughness:.91});
  const barkMap=canvasMap(T,256,(c,s)=>{
    const random=randomSource(39);
    c.fillStyle='#bcb498';c.fillRect(0,0,s,s);
    for(let k=0;k<76;k++){
      const y=k*3.4;
      c.fillStyle=k%4?'#716655':'#938771';c.fillRect(0,y,s,random()*1.47);
      c.fillStyle='#e1dbc2';c.fillRect(0,y+1.25,s,.69);
    }
  });
  const trunk=instances(T,group,new T.CylinderGeometry(.153,.223,1,12),
    new T.MeshStandardMaterial({map:barkMap,roughness:.88}),{cast:true});
  // Pinnate fronds with independent tapered leaflets. The midrib follows
  // an arch along Z, and the edges fold down on either side of it.
  const leaves=canvasMap(T,512,c=>{
    const rand=randomSource(833);
    c.lineCap='round';
    for(let i=0;i<55;i++)for(const s of [-1,1]){
      const t=(i+.3+rand()*.51)/55,y=494-t*460;
      const reach=(.21+.79*Math.pow(Math.sin(Math.PI*t),.63))*(173+rand()*66);
      const tip=y-(22+72*t)*(.69+rand()*.68);
      const thick=2.98+rand()*3.98;
      const hue=80+rand()*19,brightness=24+17*t+rand()*14;
      c.beginPath();c.moveTo(256,y);
      c.quadraticCurveTo(256+s*reach*.49,y-6-24*t,256+s*reach,tip);
      c.quadraticCurveTo(256+s*reach*.48,y+thick*1.46-24*t,256,y+thick);
      c.fillStyle='hsl('+hue+',49%,'+brightness+'%)';c.fill();
      c.beginPath();c.moveTo(256,y+1);c.lineWidth=.85;
      c.quadraticCurveTo(256+s*reach*.49,y-5-24*t,256+s*reach,tip);
      c.strokeStyle='#c9d5789c';c.stroke();
    }
    c.fillStyle='#b5b956';c.beginPath();c.moveTo(249,512);c.lineTo(256,1);c.lineTo(263,512);c.fill();
  });
  leaves.anisotropy=4;
  const leaf=new T.MeshLambertMaterial({map:leaves,side:T.DoubleSide,alphaTest:.38});
  const strip=new T.PlaneGeometry(1,1,4,11),p=strip.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getY(i)+.5,x=p.getX(i);
    p.setXYZ(i,x+.041*Math.sin(u*6.28),1.34*u-1.78*u*u-1.44*x*x,u);
  }
  strip.computeVertexNormals();
  const bunch=instances(T,group,strip,leaf,{cast:true,cell:80});
  const crown=instances(T,group,new T.CylinderGeometry(.114,.192,1,12),mat,{cast:true});
  const cut=instances(T,group,new T.CylinderGeometry(.135,.179,1,9),mat);
  for(const [idx,[x,z,height]] of points.entries()){
    const fit=crownFit(layout[idx]);
    const h=height??(6.4+2.9*rnd());
    trunk(x,(h-.66)/2,z,1,h-.66,1,0,0xe8e3d7);
    crown(x,h-.34,z,1,1.31,1,0,0x829651);
    for(let j=0;j<3;j++)cut(x,h-.82+.114*j,z,1.18,.099,1.18,0,j===2?0x8d7b4e:0x9e8f73);
    for(let k=0;k<18;k++){
      const u=k/17;
      bunch(x,h+.22-u*.29,z,.87+rnd()*.33,2.27+u*.35,2.31+u*.6+rnd()*.46,
          2.39996*k+x*.56,k<5?0xe2ea94:k<12?0xb1cc86:0x92b186,
          -1.37+1.92*Math.sqrt(u)+rnd()*.18,(rnd()-.5)*.24,fit);
    }
    fit.finish();
    colliders.push({x,z,hw:.21,hd:.21,r:0,garden:true});
  }
  trunk.finish();bunch.finish();crown.finish();cut.finish();
}
