// Sảnh Sân Futsal. Giữ nguyên cửa kính, bảng tên, mái đón và bậc của mô hình.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI=Math.PI, TAU=2*PI, sides=[-1,1], tileTop=.443;
const font='"Be Vietnam Pro","Segoe UI",Arial,sans-serif';
function disc(c,x,y,r) {
  c.beginPath(); c.arc(x,y,r,0,TAU); c.fill();
}
function stroke(c,x,y,u,v,w) {
  c.lineWidth=w; c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.stroke();
}
function polygon(c,points) {
  c.beginPath(); c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.closePath(); c.fill();
}
// Ép nét theo hai bán kính, giữ khuỷu tròn và cổ tay thon.
function limb(c,x,y,u,v,r,t) {
  const d=Math.hypot(v-y,u-x)||1, a=(v-y)/d, b=(x-u)/d;
  polygon(c,[x+a*r,y+b*r,u+a*t,v+b*t,u-a*t,v-b*t,x-a*r,y-b*r]);
  disc(c,x,y,r); disc(c,u,v,t);
}
// Đầu, vai, hông, hai cánh tay, hai chân và mũi giày. Mặt sân ở y = 140.
const poses={
  smash:[44,37,45,49,52,83, 24,62,12,42, 70,42,87,24, 32,102,14,134,5,137, 77,93,88,122,94,122],
  dribble:[49,21,48,34,41,71, 24,51,14,79, 72,44,85,66, 40,101,50,134,60,136, 66,88,54,110,47,112],
  rally:[54,29,51,42,34,79, 35,56,64,57, 78,41,88,26, 18,109,0,134,-6,135, 69,86,73,133,83,136],
  kick:[21,37,23,51,44,82, 7,67,16,48, 42,56,51,46, 45,110,42,135,52,136, 73,61,110,50,115,44],
  guard:[63,40,66,53,65,87, 54,72,37,56, 47,57,39,43, 44,111,32,135,22,137, 83,108,91,135,82,137],
  spike:[46,34,44,47,45,79, 21,37,33,17, 64,29,71,9, 30,107,12,91,8,83, 55,105,49,130,45,135],
  block:[43,40,45,52,60,85, 31,32,16,15, 56,32,51,11, 56,114,36,125,28,124, 80,103,90,129,99,132],
  serve:[43,31,44,45,53,83, 19,50,22,24, 65,29,77,11, 32,106,26,135,36,136, 76,104,92,135,101,137]
};
function athlete(c,kind,x,base,scale,color,flip=false) {
  const p=poses[kind], [hx,hy,sx,sy,px,py]=p;
  c.save(); c.translate(x,base-140*scale); c.scale(flip?-scale:scale,scale);
  c.lineJoin=c.lineCap='round'; c.fillStyle=c.strokeStyle=color;
  if(kind==='dribble') disc(c,88,78,11.7);
  if(kind==='rally') {
    stroke(c,85,30,93,18,3.7);
    c.beginPath(); c.ellipse(95,15,6.4,8.6,.42,0,TAU); c.fill();
    disc(c,105,5,2.1);
  }
  if(kind==='smash'||kind==='serve') {
    const [x0,y0,x1,y1]=kind==='smash'?[12,42,24,20]:[22,24,32,5];
    stroke(c,x0,y0,x1,y1,2.1);
    c.beginPath(); c.ellipse(x1+4,y1-7,7,10,.49,0,TAU);
    c.lineWidth=1.28; c.stroke();
    for(let j=-1;j<=1;j++) stroke(c,x1-2+j*3,y1+1,x1+8+j*3,y1-15,.4);
  }
  // Khớp tay và bàn tay.
  for(const i of [6,10]) {
    const [ex,ey,wx,wy]=p.slice(i,i+4);
    limb(c,sx+(i===6?-5:5),sy,ex,ey,5,3.25);
    limb(c,ex,ey,wx,wy,3.84,2.15);
    const a=Math.atan2(wy-ey,wx-ex);
    c.save(); c.translate(wx,wy); c.rotate(a);
    c.beginPath(); c.ellipse(2,0,3.7,2.65,0,0,TAU); c.fill();
    if(kind==='spike'||kind==='block'||kind==='dribble'||(kind==='smash'&&i===10)) {
      for(let j=-2;j<=2;j++) stroke(c,3,j*.91,9-.65*Math.abs(j),j*1.9,1);
    }
    c.restore();
  }
  for(const i of [14,20]) {
    const [kx,ky,ax,ay,tx,ty]=p.slice(i,i+6);
    const start=px+(i===14?-4:4);
    limb(c,start,py,kx,ky,7.4,4.42);
    limb(c,kx,ky,ax,ay,4.28,2.9);
    limb(c,kx+(ax-kx)*.3,ky+(ay-ky)*.3,ax,ay,5.02,2.6);
    limb(c,ax,ay,tx,ty,4.14,2.74);
    if(kind!=='kick'&&kind!=='guard')
      limb(c,start,py,start+(kx-start)*.45,py+(ky-py)*.45,8.3,7.6);
  }
  const lean=Math.atan2(sx-px,py-sy);
  c.save(); c.translate(sx,sy); c.rotate(lean);
  const h=Math.hypot(px-sx,py-sy);
  c.beginPath(); c.moveTo(-12,5);
  c.bezierCurveTo(-12,-6,5,-8,11,-1);
  c.quadraticCurveTo(17,5,9,h*.57); c.lineTo(12,h+3);
  c.lineTo(-13,h+3); c.quadraticCurveTo(-8,h*.55,-12,5);
  c.fill(); c.restore();
  limb(c,hx,hy+5,sx,sy,4.1,5.15);
  c.beginPath(); c.ellipse(hx,hy,7.7,9.8,lean*.35,0,TAU); c.fill();
  disc(c,hx-1,hy-3,7.96);
  const dir=kind==='guard'||kind==='block'?-1:1;
  polygon(c,[hx+dir*6,hy-3,hx+dir*9.36,hy+1.82,hx+dir*5,hy+3.3]);
  if(kind==='smash'||kind==='rally') {
    disc(c,hx-7,hy-5,4);
    c.beginPath(); c.moveTo(hx-6,hy-5); c.quadraticCurveTo(hx-16,hy-11,hx-18,hy+11);
    c.quadraticCurveTo(hx-13,hy+7,hx-6,hy-2); c.fill();
  }
  c.restore();
}
function frieze(c,side,end) {
  const w=end?180:480;
  const rnd=i=>.5+.5*Math.sin(i*19.134+side*3.634);
  c.fillStyle='#2389a9'; c.fillRect(0,225,w,25);
  for(const [y,h,color] of [[169,3,'#1287ad'],[172,6,'#f0f2e7'],[178,7,'#167698']]) {
    c.fillStyle=color; c.fillRect(0,y,w,h);
  }
  for(let i=0;i<(end?7:17);i++) {
    c.fillStyle=['#4cabc3','#b3d799','#80c3c6','#4394ae'][i%4];
    disc(c,i*31+6,81+rnd(i)*49,5+17*rnd(i+7));
  }
  const blue='#076b93', sea='#177da0',dark='#0b5079';
  if(end) {
    athlete(c,'kick',0,169,.96,blue);
    athlete(c,'guard',79,169,1,sea);
  } else if(side<0) {
    athlete(c,'serve',-1,169,.85,sea);
    // Lưới và hai vận động viên đập, chắn bóng.
    c.save(); c.translate(94,69); c.transform(1,-.179,0,1,0,0);
    c.strokeStyle='#257994';
    for(let i=0;i<21;i++) stroke(c,i*7,0,i*7,56,.72);
    for(let i=0;i<=8;i++) stroke(c,0,i*7,140,i*7,i===0||i===8?3.5:.65);
    c.restore();
    athlete(c,'spike',95,163,1.02,dark);
    athlete(c,'block',168,167,.905,blue);
    c.fillStyle=blue; disc(c,175,21.3,8.6);
    athlete(c,'dribble',375,169,.9,blue);
  } else {
    athlete(c,'serve',118,169,.91,blue,true);
    athlete(c,'rally',151,169,.97,sea);
    athlete(c,'dribble',259,169,1,blue);
    athlete(c,'smash',364,169,.995,dark);
  }
}

function rings(c) {
  const group=[[119,116,'#1489bb'],[336,116,'#193441'],[553,116,'#ba3542'],
    [227.5,215,'#e19d27'],[444.5,215,'#197350']];
  c.lineWidth=16;
  function arc(i,a,b) {
    const [x,y,color]=group[i];
    c.beginPath(); c.arc(x,y,100,a,b); c.strokeStyle=color; c.stroke();
  }
  for(let i=0;i<5;i++) arc(i,0,TAU);
  for(let i=0;i<3;i++) {
    if(i<2) arc(i,-.18,.24);
    if(i>0) arc(i,1.519,1.85);
  }
}
function notice(c,logo) {
  c.fillStyle='#ac1424'; c.fillRect(0,0,288,436);
  c.strokeStyle='#ffc58b'; c.lineWidth=2.6; c.strokeRect(9,9,270,418);
  c.fillStyle='#ffe1a2'; c.textAlign='center';
  if(logo?.image) c.drawImage(logo.image,123,19,42,42);
  c.font='800 30px '+font; c.fillText('NỘI QUY',144,96);
  c.font='700 16px '+font; c.fillText('NHÀ THI ĐẤU',144,121);
  for(let j=0;j<6;j++) {
    c.fillStyle='#fff2ca'; disc(c,29,149+j*44,3.5);
    for(let l=0;l<3;l++) c.fillRect(40,147+j*44+l*11,l===2?107+15*(j%3):218,2.9);
  }
}

// Chỉ dò một lần trên khối Sports để hiệu chỉnh độ cao theo bản Blender.
function canopy(parent,dz) {
  const model=parent.getObjectByName('Sports')||parent.children.find(o=>o.userData.source==='FutsalB.blend');
  const result={z:dz+4.79,top:5.06,soffit:(x,z)=>z<dz+1.82?4.238:3.97,ground:()=>tileTop};
  if(!model) return result;
  model.updateWorldMatrix(true,true);
  const ray=new THREE.Raycaster(),inverse=parent.matrixWorld.clone().invert();
  function hit(x,y,z,dx,dy,dz) {
    ray.ray.origin.set(x,y,z).applyMatrix4(parent.matrixWorld);
    ray.ray.direction.set(dx,dy,dz).transformDirection(parent.matrixWorld);
    const point=ray.intersectObject(model,true)[0]?.point;
    return point?.applyMatrix4(inverse);
  }
  const lip=hit(.33,4.58,dz+6.8,0,0,-1);
  if(lip && lip.z>dz+3.85 && lip.z<dz+5.54) {
    result.z=lip.z-.085;
    const cap=hit(.33,6.8,result.z,0,-1,0);
    if(cap && cap.y>4.55 && cap.y<5.9) result.top=cap.y;
  }
  const fallback=result.soffit;
  result.ground=(x,z)=>{
    const y=hit(x,.79,z,0,-1,0)?.y;
    return y>=.1 && y<.57?y:tileTop;
  };
  result.soffit=(x,z)=>{
    const y=hit(x,3,z,0,1,0)?.y;
    return y>3.35 && y<4.55?y:fallback(x,z);
  };
  return result;
}

function porchKit(parent,mobile) {
  const root=new THREE.Group(); root.name='Trang trí sảnh Futsal';
  parent.add(root);
  const groups=new Map();
  function standard(name,options={}) {
    return new THREE.MeshStandardMaterial({name,roughness:.76,vertexColors:true,...options});
  }
  const solid=standard('Ghế, bồn đá và cột cờ',{roughness:.61,metalness:.09});
  const tube=standard('Đèn tuýp',{emissive:0xfff6df,emissiveIntensity:1.52});
  const leaf=standard('Tán trúc',{side:THREE.DoubleSide});
  function paint(w,h,draw) {
    const canvas=document.createElement('canvas');
    const f=Math.min(1,(mobile?1024:2048)/Math.max(w,h));
    canvas.width=Math.round(w*f); canvas.height=Math.round(h*f);
    const c=canvas.getContext('2d'); c.scale(canvas.width/w,canvas.height/h); draw(c);
    const t=new THREE.CanvasTexture(canvas);
    t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=mobile?2:4;
    return t;
  }
  function decal(name,w,h,painted) {
    const tex=paint(w,h,painted);
    return standard(name,{map:tex,alphaTest:.36,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.22});
  }
  function tint(geo,color,base=.84) {
    const colorData=new Float32Array(geo.attributes.position.count*3);
    const tone=new THREE.Color(color);
    const p=geo.attributes.position;
    geo.computeBoundingBox();
    const y=geo.boundingBox.min.y, h=geo.boundingBox.max.y-y;
    for(let i=0;i<p.count;i++) {
      const d=h>0?base+(1-base)*(p.getY(i)-y)/h:1;
      colorData[3*i]=tone.r*d; colorData[3*i+1]=tone.g*d; colorData[3*i+2]=tone.b*d;
    }
    geo.setAttribute('color',new THREE.BufferAttribute(colorData,3));
    return geo;
  }
  function add(geo,color,m=solid,shade) {
    if(!groups.has(m)) groups.set(m,[]);
    groups.get(m).push(tint(geo,color,shade));
  }
  function wall(m,x,y,z,w,h,yaw=0) {
    add(new THREE.PlaneGeometry(w,h).rotateY(yaw).translate(x,y,z),0xffffff,m,1);
  }
  function box(x,y,z,w,h,d,color,m=solid) {
    add(new THREE.BoxGeometry(w,h,d).translate(x,y,z),color,m,h>.19 ? .67 : .92);
  }
  const up=new THREE.Vector3(0,1,0);
  function rod(x,y,z,X,Y,Z,r,color,n=6,m=solid) {
    const v=new THREE.Vector3(X-x,Y-y,Z-z);
    const g=new THREE.CylinderGeometry(r,r,v.length(),n);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,v.normalize()));
    add(g.translate((x+X)/2,(y+Y)/2,(z+Z)/2),color,m);
  }
  function mesh(m,list) {
    const geo=list.length===1?list[0]:mergeGeometries(list,false);
    if(list.length>1) for(const p of list) p.dispose();
    const obj=new THREE.Mesh(geo,m);
    obj.name=m.name; obj.receiveShadow=true;
    root.add(obj);
    return obj;
  }
  function finish() {
    for(const [m,parts] of groups) mesh(m,parts);
    groups.clear();
  }
  const shadow=standard('Bóng chân ghế và bồn trúc',{
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    map:paint(128,128,c=>{
      const fall=c.createRadialGradient(64,64,0,64,64,64);
      fall.addColorStop(0,'#1d231ddd'); fall.addColorStop(.6,'#1d231d8c');
      fall.addColorStop(1,'#1d231d00'); c.fillStyle=fall; c.fillRect(0,0,128,128);
    })
  });
  function contact(x,y,z,w,d) {
    add(new THREE.PlaneGeometry(w,d).rotateX(-PI/2).translate(x,y+.004,z),0xffffff,shadow);
  }
  return {box,rod,add,wall,tint,standard,mesh,decal,tube,leaf,finish,contact};
}

function bamboo(k,side,z,ground) {
  const {box,rod,add,leaf}=k;
  const x=side*3.946, y=ground+.514;
  k.contact(x,ground,z,1.73,1.45);
  box(x,ground+.049,z,.956,.098,.806,0x344445);
  box(x,ground+.263,z,1.048,.365,.888,0x6c7e7a);
  for(const t of sides) {
    box(x,y-.042,z+t*.423,1.114,.085,.105,0x94a19a);
    box(x+t*.501,y-.042,z,.11,.085,.742,0x889595);
  }
  box(x,y-.065,z,.902,.045,.75,0x382f20);
  // Lá trúc cong, gân nổi giữa hai mép.
  const positions=[],indices=[],uv=[];
  let seed=962+side;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const tones=[0x4a842e,0x729f36,0x2e6829,0x96b845,0x36643a];
  for(let i=0;i<31;i++) {
    const a=i*2.4, r=Math.sqrt((i+.39)/31),dx=Math.cos(a)*r,dz=Math.sin(a)*r;
    const ox=x+dx*.29,oz=z+dz*.264;
    const height=1.46-.38*r*r+.21*rand(), vx=dx*.286, vz=dz*.217;
    rod(ox,y-.063,oz,ox+vx,y+height,oz+vz,.014,0x69732e);
    for(let j=0;j<17;j++) {
      const t=.21+.78*j/16;
      const cx=ox+vx*t,cy=y-.063+(height+.063)*t,cz=oz+vz*t;
      const theta=j*2.4+rand()*.65+a;
      const u=Math.cos(theta),v=Math.sin(theta);
      const len=.22+.209*rand(), rise=.048+.245*rand(), w=.024+.027*rand();
      const off=positions.length/3;
      positions.push(cx,cy,cz);
      uv.push(0,0);
      for(const d of [-1,0,1]) {
        positions.push(cx+u*len*.42-d*v*w,cy+rise*.68+.063-Math.abs(d)*.019,cz+v*len*.42+d*u*w);
        uv.push(.42,(d+1)*.5);
      }
      positions.push(cx+u*len,cy+rise-.315*rand(),cz+v*len);
      uv.push(1,.5);
      for(let l=1;l<=2;l++) indices.push(off,off+l+1,off+l,off+l,off+l+1,off+4);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices); geo.computeVertexNormals();
    add(geo,tones[i%tones.length],leaf,.39);
    positions.length=indices.length=uv.length=0;
  }
}

// Cửa phụ hai cánh ở tường hồi: dưới bịt kín, trên có nan ngang (ảnh 23).
function sideDoor(box,rod,x,z) {
  const grey=0x748681, dark=0x3d4845, y=tileTop;
  box(x,y+1.075,z,.03,2.15,1.12,dark);
  for(const t of sides) {
    const c=z+t*.27;
    box(x-.022,y+.43,c,.03,.82,.5,grey);
    for(const e of sides) box(x-.022,y+1.08,c+e*.235,.034,2.1,.036,grey);
    for(const h of [.86,1.5,2.11]) box(x-.022,y+h,c,.034,.05,.5,grey);
    for(let i=0;i<15;i++) box(x-.02,y+.94+i*.078,c,.02,.026,.44,grey);
  }
  rod(x-.05,y+1.02,z-.03,x-.05,y+1.2,z-.03,.012,0xc9cfcc,8);
}

// Bảy lá cờ dùng chung lưới, mép trong luôn ghim vào cán.
function flags(k,roof) {
  const colors=[0x10cfea,0xff5119,0xff85b8,0x8bdb4d,0xdb163c,0xffcf0e,0x153d91];
  const nx=8,ny=12, count=(nx+1)*(ny+1), parts=[];
  const mat=k.standard('Bảy cờ trên mái đón',{side:THREE.DoubleSide,roughness:.59});
  for(let j=0;j<7;j++) {
    const x=(j-3)*1.025;
    k.rod(x,roof.top-.05,roof.z,x,roof.top+2.003,roof.z,.012,0xc1c7c9,8);
    k.box(x,roof.top+.017,roof.z,.083,.047,.082,0x758689);
    parts.push(k.tint(new THREE.PlaneGeometry(1,1,nx,ny),colors[j],.73));
  }
  const obj=k.mesh(mat,parts), geo=obj.geometry, p=geo.attributes.position;
  p.setUsage(THREE.DynamicDrawUsage); geo.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,roof.top+1,roof.z),3.91);
  function update(t=0) {
    for(let j=0;j<7;j++) {
      const x=(j-3)*1.025, phase=1.87*t-.73*j;
      for(let r=0;r<=ny;r++) {
        const v=r/ny, billow=Math.sin(phase+4.6*v);
        for(let col=0;col<=nx;col++) {
          const u=col/nx, free=u*(.29+.71*v);
          const ripple=Math.sin(phase-5.9*u+6.2*v);
          p.setXYZ(j*count+r*(nx+1)+col,
            x+free*(.335+.08*billow+.042*ripple)-.013*u,
            roof.top+1.948-1.652*v+free*(.056*ripple-.069),
            roof.z+free*(.13*billow+.118*ripple+.093));
        }
      }
    }
    p.needsUpdate=true;
    geo.computeVertexNormals();
  }
  update();
  return update;
}

export function decorateFacade({parent,dz=15.66,addCol,logo,mobile=false}) {
  const roof=canopy(parent,dz);
  const k=porchKit(parent,mobile);
  const {wall,box,rod,decal}=k;
  // Top flashing and shadow line along the two tiled returns.
  for(const side of sides){
    box(side*4.192,tileTop+2.546,dz+.114,4.829,.065,.252,0xb1b9ba);
    box(side*4.192,tileTop+2.502,dz+.184,4.824,.022,.049,0x657077);
    box(side*6.59,tileTop+2.546,dz+1.039,.14,.065,1.636,0xa6b5bb);
  }
  const end=decal('Võ thuật',576,800,c=>{c.scale(3.2,3.2); frieze(c,-1,true);});
  for(const s of sides) {
    const art=decal(s<0?'Phát cầu và bóng chuyền':'Bóng bàn, bóng rổ và cầu lông',1536,800,
      c=>{c.scale(3.2,3.2);frieze(c,s,false);});
    // Mảng tường che dải kính của khối cũ, tranh nằm trên mặt tường như ảnh thật.
    box(s*4.192,tileTop+1.26,dz+.078,4.8,2.5,.156,0xe9e8e0);
    wall(art,s*4.192,tileTop+1.26,dz+.162,4.8,2.5);
    wall(end,s*6.599,tileTop+1.26,dz+.926,1.802,2.5,-s*PI/2);
    if(s>0) sideDoor(box,rod,s*6.585,dz+.926);
    const x=s*5.024,z=dz+.43, floor=roof.ground(x,z);
    k.contact(x,floor,z,3.073,.66);
    for(let i=0;i<5;i++) box(x,floor+.422,z+(i-2)*.091,2.528,.055,.075,i%2?0x563c2e:0x664535);
    for(const d of [-1,0,1]) {
      box(x+d*1.023,floor+.198,z,.087,.396,.318,0x403a38);
      box(x+d*1.023,floor+.372,z,.094,.047,.45,0x4f473e);
      k.contact(x+d*1.023,floor,z,.36,.59);
    }
    addCol(parent,x,z,1.266,.229,{lo:0,hi:1});
    bamboo(k,s,dz+4.385,roof.ground(s*3.946,dz+4.385));
    addCol(parent,s*3.946,dz+4.385,.555,.481,{lo:0,hi:2.48});
    for(const [a,b] of [[1.26,3.652],[1.37,1.034],[4.629,1.111]]) {
      const cx=s*a,cz=dz+b,h=roof.soffit(cx,cz);
      box(cx,h-.024,cz,1.252,.057,.116,0xa3adac);
      rod(cx-.586,h-.072,cz,cx+.586,h-.072,cz,.026,0xfffeef,8,k.tube);
      for(const t of sides) box(cx+t*.589,h-.063,cz,.045,.077,.094,0xd8dbd7);
    }
  }
  wall(decal('Năm vòng màu',672,336,rings),0,3.593,dz+.023,2.212,1.106);
  box(-3.682,1.968,dz+.168,.702,1.051,.024,0x7a2721);
  wall(decal('Nội quy nhà thi đấu',288,436,c=>notice(c,logo)),-3.682,1.968,dz+.186,.682,1.028);
  const update=flags(k,roof);
  k.finish();
  return {update};
}
