import {campusCat} from './campus-cat.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {randomSource} from './garden-utils.js';

// Locations of the letter presses and the clear approach in front of each one.
// Model units are metres. The approach is also used by the route planner.
export const stops=[
  ['gate','Cổng A','Khởi đầu',53,58.15,.48,55,61,'#24709a','anh/gate.jpg'],
  ['garden','Sân H1 – A4','Góc sân xanh',85.35,-13.25,-.73,84,-10,'#27836b','san-trong/court.jpg'],
  ['kv','Nhà Khát Vọng','Vươn cao',128.65,-31.25,-1.13,126,-33,'#b44836','anh/kv-h3.jpg'],
  ['h2','Sảnh H2','Giờ lên lớp',154.75,-2.55,-.16,155,1,'#77539f','anh/h2.jpg'],
  ['futsal','Sân Futsal','Giờ thể thao',-106.2,63.56,.86,-103,63.21,'#bc6a1b','anh/futsal.jpg']
].map(([key,title,motto,x,z,yaw,u,v,ink,photo],index)=>({
  key,title,motto,x,z,yaw,ink,photo,index,
  // Approach angles keep the press beside the avatar, clear of the A4 colonnade.
  viewYaw:[.16,-.81,-1.73,-.36,1.29][index],
  goal:{n:title,stamp:key,x:u,z:v,entry:{x:u,z:v}}
}));

// One line drawing per stop. The same stamp is printed on the kiosk, journal and keepsake.
const glyphs=[
 'M-31 16h62M-23 14V-2l-8-8L-6-6 0 6l6-12 25-4-8 8v16M-17 15V1l-6-3M17 15V1l6-3M-3 15V-10l5-9 1 34M-10-3L-27-8M10-3l17-5',
 'M-10 18V0M-20 18h45M-10 4l-7-8M-10 2l6-9M-21-3a8 8 0 0 1 2-15 10 10 0 0 1 19 1Q11-10 3-4M6 15V-2l10-7L27-2v17M4-1h24M11 5h2m6 0h2m-10 5h2m6 0h2',
 'M-25 18h50M-17 18v-34l12-6 20 6v34M-5 17v-38M-11-10v3m0 6v3m0 6v3M1-12h8M1-6h8M1 0h8M1 6h8M1 12h8',
 'M0-9Q-13-18-26-13v27Q-14 9 0 18q14-9 26-4v-27Q13-18 0-9v27M-19-6l11 3m-11 4 11 3m27-10L8-3m11 4L8 4',
 'M0-22a22 22 0 1 0 .1 0M0-9l9 6-4 10H-5L-9-3ZM0-9v-10M9-3l11-4M5 7l7 10M-5 7l-7 10M-9-3l-11-4'
];
export function emblem(s){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=320;
  const ctx=canvas.getContext('2d');ctx.scale(3.2,3.2);ctx.translate(50,50);
  ctx.strokeStyle=ctx.fillStyle=s.ink;ctx.lineJoin=ctx.lineCap='round';
  for(const radius of [46,42,32]){
    ctx.lineWidth=radius===46?2.5:1.1;ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();
  }
  ctx.font='800 8px "Be Vietnam Pro"';ctx.textAlign='center';ctx.textBaseline='middle';
  const type=(text,flip)=>{
    [...text].forEach((c,i)=>{
      ctx.save();ctx.rotate((i-(text.length-1)*.5)*.177*(flip?-1:1));ctx.fillText(c,0,flip?37.5:-36.5);ctx.restore();
    });
  };
  type('ĐỒNG THÁP',false);type(s.title.toUpperCase(),true);
  for(const x of [-37,37]){ctx.beginPath();ctx.arc(x,0,2,0,7);ctx.fill()}
  ctx.lineWidth=2.6;ctx.scale(.92,.92);ctx.stroke(new Path2D(glyphs[s.index]));
  return canvas;
}
function panel(s){
  const c=document.createElement('canvas');c.width=512;c.height=512;
  const k=c.getContext('2d');
  k.fillStyle='#fdf3d7';k.fillRect(0,0,512,512);
  for(let j=-1;j<13;j++){
    k.fillStyle=j%2?'#ba453e':'#14616d';k.beginPath();
    k.moveTo(44*j,0);k.lineTo(44*j+25,0);k.lineTo(44*j+10,20);k.lineTo(44*j-15,20);k.fill();
  }
  k.fillStyle='#174e52';k.textAlign='center';k.font='800 34px "Be Vietnam Pro"';
  k.fillText('TRẠM DẤU   /   0'+(s.index+1),256,80);
  k.drawImage(s.art,101,96,310,310);
  k.font='800 45px "Be Vietnam Pro"';k.fillText(s.title,256,463,473);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshLambertMaterial({map,emissive:0xffecb8,emissiveIntensity:.055});
}

function kiosk(s) {
  const root=new T.Group(),parts=[];
  const navy=0x115157,teal=0x217475,cream=0xffedbf,gold=0xf6b950;
  function add(geo,c,x,y,z,rx=0,ry=0,rz=0){
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const rgb=new T.Color(c),a=new Float32Array(geo.attributes.position.count*3);
    for(let j=0;j<a.length;j+=3)rgb.toArray(a,j);
    geo.setAttribute('color',new T.BufferAttribute(a,3));parts.push(geo);
  }
  const b=(c,w,h,d,...args)=>add(new T.BoxGeometry(w,h,d),c,...args);
  const cylinder=(c,r,t,h,...args)=>add(new T.CylinderGeometry(r,t,h,12),c,...args);
  const oval=(c,w,h,d,...args)=>add(new T.SphereGeometry(1,9,6).scale(w,h,d),c,...args);
  b(0x858078,.98,.1,.67,0,.05,0);b(navy,.81,.86,.48,0,.49,0);
  b(teal,.7,.58,.03,0,.52,.24);b(gold,.78,.04,.52,0,.19,0);
  b(0x0d2a36,.53,.08,.045,0,.72,.25);b(gold,.59,.025,.1,0,.77,.28);
  b(cream,.24,.14,.03,0,.44,.26);
  for(const i of [-1,1]){
    b(navy,.07,.97,.08,i*.407,1.423,-.05);b(gold,.06,.016,.014,i*.407,1.08,-.002);
    b(teal,.135,.02,.012,i*.055,.47,.283,0,0,i*.53);
    b(navy,.58,.09,.73,i*.258,1.923,0,0,0,-i*.295);
    b(gold,.58,.045,.035,i*.258,1.914,.367,0,0,-i*.295);
  }
  b(0xb47b47,1,.08,.69,0,.95,.065);
  b(0xe0ac71,1.025,.033,.7,0,1,.065);
  b(navy,.79,.79,.09,0,1.405,-.087);
  const label=new T.Mesh(new T.PlaneGeometry(.743,.743),panel(s));label.position.set(0,1.405,-.036);root.add(label);
  // Wooden handle, ink pad, loose cards and a terracotta pot.
  b(0xe5d8ac,.31,.07,.22,-.223,1.05,.226);
  b(0xfff4d9,.31,.013,.22,-.19,1.098,.23,0,-.23);
  b(0xb94431,.062,.015,.052,-.27,1.102,.18,0,-.23);
  b(navy,.268,.026,.196,.22,1.03,.23);b(0xd66245,.234,.015,.16,.22,1.051,.23);
  cylinder(0x643c26,.059,.077,.05,.22,1.08,.23);
  cylinder(gold,.022,.036,.085,.22,1.142,.23);oval(0xb94831,.063,.05,.063,.22,1.199,.23);
  cylinder(0xc35e3d,.192,.116,.306,-.575,.153,.045);cylinder(0xe28752,.208,.208,.049,-.575,.295,.045);
  cylinder(0x473625,.175,.18,.016,-.575,.32,.045);
  for(let j=0;j<13;j++){
    const a=j*2.4,h=.17+.05*Math.sin(j);
    oval(j%2?0x3f813f:0x88b946,.046,h,.031,-.575+.114*Math.sin(a),.39+h*.39,.045+.114*Math.cos(a),.85,a);
    if(j%3===0)oval(j%2?0xf9654c:0xffca49,.045,.04,.046,-.575+.1*Math.sin(a),.48+h*.45,.045+.1*Math.cos(a));
  }
  const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.77}));
  parts.forEach(g=>g.dispose());
  mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  root.name='Trạm dấu · '+s.title;root.userData.noGround=true;
  root.position.set(s.x,s.y,s.z);root.rotation.y=s.yaw;
  return root;
}

function badge(complete){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const k=canvas.getContext('2d');k.translate(64,58);
  k.fillStyle=complete?'#198e78':'#ffca5d';k.strokeStyle='#fff9e2';k.lineWidth=5;
  k.beginPath();k.arc(0,0,48,0,Math.PI*2);k.stroke();k.fill();
  k.fillStyle=k.strokeStyle=complete?'white':'#144341';k.lineWidth=6;k.lineJoin='round';
  k.stroke(new Path2D(complete?'M-23 0l16 16 32-33':'M-25-15H25V16H-25ZM-25-15L0 4l25-19'));
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return new T.SpriteMaterial({map,transparent:true,depthWrite:false,depthTest:true});
}

// Small flocks glide between slow wingbeats. One dynamic geometry for all birds.
function swallows(scene) {
  const n=14,geo=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(n*9*3),3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',xyz);let indices=[];
  for(let i=0;i<n;i++){
    const j=i*9;
    for(const k of [0,1,2,0,2,3,1,4,2,2,4,5,1,2,6,6,2,7,1,2,8])indices.push(j+k);
  }
  geo.setIndex(indices);
  const birds=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x2c3941,side:T.DoubleSide}));
  birds.name='Én trên sân trường';birds.frustumCulled=false;birds.userData.noGround=true;scene.add(birds);
  return t=>{
    for(let i=0;i<n;i++){
      const a=t*.134+Math.floor(i/7)*2.6+i*.039,r=49+Math.sin(i*19)*4;
      const c=Math.cos(a),s=Math.sin(a),cx=63+s*r,cz=12+c*r,y=29+Math.sin(a*3+i)*1.36+Math.floor(i/7)*6;
      const beat=Math.sin(t*13+i)*(.58+.38*Math.sin(t*1.5+i))*.45;
      let j=i*9;
      function v(u,h,w){xyz.setXYZ(j++,cx+c*u+s*w,y+h,cz-s*u+c*w)}
      v(.26,0,0);v(.02,0,.091);v(-.17,.01,0);v(.02,0,-.091);
      v(.09,.09,.4);v(-.24,beat+.06,.85);v(.09,.09,-.4);v(-.24,beat+.06,-.85);v(-.52,.095,.07);
    }
    xyz.needsUpdate=true;
  };
}
export function placePresses(scene,colliders,groundY,trees,X,Z){
  const pins=[badge(false),badge(true)],birds=swallows(scene);
  for(const s of stops){
    s.art=emblem(s);
    s.y=groundY(s.x,s.z);
    s.root=kiosk(s);
    s.pin=new T.Sprite(pins[0]);s.pin.position.y=2.53;s.pin.scale.setScalar(.88);
    s.root.add(s.pin);scene.add(s.root);
    colliders.push({x:s.x,z:s.z,hw:.515,hd:.35,r:s.yaw});
  }
  // A few drifting flowers below the trees, fireflies after dusk. Only nearby trees animate.
  const rnd=randomSource(761),n=64,centres=trees.map(([x,y,a,type])=>[X(x),Z(y),type]);
  const geometry=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(n*3),3);
  geometry.setAttribute('position',xyz);
  const part=new T.Points(geometry,new T.PointsMaterial({color:0xffbe68,size:.073,transparent:true,depthWrite:false}));
  part.name='Cánh hoa và đom đóm';part.frustumCulled=false;part.userData.noGround=true;scene.add(part);
  const seed=Array.from({length:n},()=>[rnd()*6.28,rnd()*2.7,rnd()*6,rnd()]);
  const cat=campusCat(stops[0].root);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let last=-10;
  return (camera,time,walk,dark,got,low)=>{
    const cp=camera.position;
    for(const s of stops){
      const d=cp.distanceToSquared(s.root.position);
      s.root.visible=d<65**2;
      s.pin.visible=walk&&d<25**2;
      s.pin.material=pins[Number(got.has(s.key))];
      if(s.pin.visible)s.pin.position.y=2.49+(reduced.matches?0:.069*Math.sin(time*3));
    }
    if(time-last<(low?.05:.032))return;
    last=time;
    birds(reduced.matches?0:time);cat(reduced.matches?0:time,cp);
    part.visible=!reduced.matches&&cp.y<15;
    if(!part.visible)return;
    part.material.color.setHex(dark?0xffef86:0xffab5a);
    part.material.opacity=dark?.89:.77;
    let i=0;
    for(const [x,z,type] of centres){
      if((x-cp.x)**2+(z-cp.z)**2>19**2)continue;
      for(let j=0;j<(type==='flame'?6:3)&&i<(low?32:n);j++,i++){
        const [a,r,phase,rate]=seed[i],f=time*(.54+rate*.3)+phase;
        xyz.setXYZ(i,x+r*Math.sin(a)+.53*Math.sin(f*2),dark?1.05+.51*Math.sin(f*1.7):.22+(6-f%6),z+Math.cos(a)*r+.44*Math.cos(f*2));
      }
    }
    geometry.setDrawRange(0,i);xyz.needsUpdate=true;
  };
}
