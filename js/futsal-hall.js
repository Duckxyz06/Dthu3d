// Nhà thi đấu ĐH Đồng Tháp. Tất cả kích thước theo mét, +z hướng ra sảnh.
import {lineWidth} from './badminton.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, TAU = 2*PI, X = 16.585, Z = 15.405, FLOOR = .15, DECK = 1.30;
const white = 0xf4f0e7, metal = 0x83969c, ink = 0x263445, black = 0x192330;
const sides = [-1, 1], font = '"Be Vietnam Pro","Segoe UI",Arial,sans-serif';
const clamp = THREE.MathUtils.clamp;
function random(seed) {
  return () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296);
}
function rect(c,x,y,w,h,color) {
  c.fillStyle = color;
  c.fillRect(x,y,w,h);
}
function line(c,color,width,...points) {
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.strokeStyle=color;
  c.lineWidth=width;
  c.stroke();
}
function disc(c,x,y,r,color) {
  c.beginPath(); c.arc(x,y,r,0,TAU); c.fillStyle=color; c.fill();
}
function gradient(c,x0,y0,x1,y1,...colors) {
  const g=c.createLinearGradient(x0,y0,x1,y1);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function pool(c,x,y,rx,ry,center,edge) {
  c.save(); c.translate(x,y); c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,center); g.addColorStop(1,edge);
  rect(c,-1,-1,2,2,g); c.restore();
}
// Canh theo cả dấu trên và dấu dưới của chữ Việt.
function text(c,s,x,y,size,width,color,weight=800) {
  c.save();
  c.font=weight+' '+size+'px '+font;
  c.textAlign='center'; c.textBaseline='alphabetic';
  const m=c.measureText(s);
  c.fillStyle=color;
  c.fillText(s,x,y+((m.actualBoundingBoxAscent ?? .78*size)-(m.actualBoundingBoxDescent ?? .1*size))/2,width);
  c.restore();
}
function badge(c,logo,x,y,r) {
  disc(c,x,y,r,'#fffdf2');
  if(logo?.image) c.drawImage(logo.image,x-r,y-r,r*2,r*2);
  else {
    disc(c,x,y,r*.96,'#135890'); disc(c,x,y,r*.78,'white');
    text(c,'ĐHĐT',x,y,.44*r,1.42*r,'#11478a');
  }
}

// Gộp theo vật liệu, giữ chỉ số đỉnh. Màu đỉnh lưu cả bóng chân và mép.
function workshop(root,mobile,maxAnisotropy) {
  const batches=new Map(), textures=[], materials=[], windows=[], sunlit=[];
  const limit=mobile?1024:2048;
  function map(w,h,paint,repeat=false) {
    const canvas=document.createElement('canvas'), s=Math.min(1,limit/Math.max(w,h));
    canvas.width=Math.round(w*s); canvas.height=Math.round(h*s);
    const c=canvas.getContext('2d');
    c.scale(canvas.width/w,canvas.height/h);
    paint(c,w,h);
    const t=new THREE.CanvasTexture(canvas);
    t.colorSpace=THREE.SRGBColorSpace;
    t.anisotropy=clamp(maxAnisotropy||1,1,mobile?4:8);
    if(repeat) t.wrapS=t.wrapT=THREE.RepeatWrapping;
    textures.push(t);
    return t;
  }
  // Ánh sáng hắt qua bản đồ sáng dùng chung, giữ được màu gốc khi trời tối.
  const bounce=map(2,2,c=>rect(c,0,0,2,2,'#fff5e9'));
  function mat(name,options={}) {
    const m=new THREE.MeshStandardMaterial({
      name,roughness:.78,vertexColors:true,lightMap:bounce,...options
    });
    materials.push(m);
    return m;
  }
  const plaster=mat('Vôi và gỗ'), steel=mat('Khung sơn tĩnh điện',{metalness:.23,roughness:.43});
  const lamps=mat('Đèn trần',{emissive:0xfff9f3,roughness:.32});
  function glass(name,texture,day,night) {
    const m=mat(name,{map:texture,emissiveMap:texture,emissive:0xfff9eb,roughness:.38});
    windows.push({m,day,night});
    return m;
  }
  // Sàn trong nhà không nhận bóng của vỏ, giảm phần ánh nắng trực tiếp.
  function interior(m,day,night) {
    sunlit.push({m,day,night});
    return m;
  }
  function put(geo,m,color=0xffffff,shade=1) {
    const p=geo.attributes.position, a=new Float32Array(p.count*3), tint=new THREE.Color(color);
    let low=Infinity,high=-Infinity;
    if(shade!==1) for(let i=0;i<p.count;i++) {
      low=Math.min(low,p.getY(i)); high=Math.max(high,p.getY(i));
    }
    for(let i=0;i<p.count;i++) {
      const f=shade===1?1:shade+(1-shade)*(p.getY(i)-low)/(high-low||1);
      tint.toArray(a,3*i);
      if(f!==1) {a[i*3]*=f; a[i*3+1]*=f; a[i*3+2]*=f;}
    }
    geo.setAttribute('color',new THREE.BufferAttribute(a,3));
    if(!batches.has(m)) batches.set(m,[]);
    batches.get(m).push(geo);
  }
  function box(x,y,z,w,h,d,color,m=plaster,rx=0,rz=0) {
    const geo=new THREE.BoxGeometry(w,h,d);
    if(rx) geo.rotateX(rx);
    if(rz) geo.rotateZ(rz);
    put(geo.translate(x,y,z),m,color,h>.4 ? .76 : .91);
  }
  const up=new THREE.Vector3(0,1,0);
  function rod(a,b,r,color,m=steel,n=8) {
    const from=new THREE.Vector3(...a),delta=new THREE.Vector3(...b).sub(from);
    const geo=new THREE.CylinderGeometry(r,r,delta.length(),n);
    const mid=from.addScaledVector(delta,.5);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,delta.normalize()));
    put(geo.translate(mid.x,mid.y,mid.z),m,color,.87);
  }
  function panel(x,y,z,w,h,yaw,m,u=1,v=1,tilt=0,color=0xffffff) {
    const geo=new THREE.PlaneGeometry(w,h);
    const uv=geo.attributes.uv;
    for(let i=0;i<4;i++) uv.setXY(i,u*uv.getX(i),v*uv.getY(i));
    geo.rotateX(tilt).rotateY(yaw).translate(x,y,z);
    put(geo,m,color,tilt?1:.91);
  }
  function mesh(geo,m) {
    const obj=new THREE.Mesh(geo,m);
    obj.name=m.name; root.add(obj);
    return obj;
  }
  function flush() {
    for(const [m,parts] of batches) {
      const geo=parts.length===1?parts[0]:mergeGeometries(parts,false);
      mesh(geo,m);
      if(parts.length>1) for(const g of parts) g.dispose();
    }
    batches.clear();
  }
  function setNight(k) {
    k=clamp(k,0,1);
    for(const m of materials) m.lightMapIntensity=1.28+.72*k;
    for(const {m,day,night} of sunlit) m.color.setScalar(day+(night-day)*k);
    lamps.emissiveIntensity=1.65+1.5*k;
    for(const {m,day,night} of windows) {
      m.emissiveIntensity=day+(night-day)*k;
      m.color.setRGB(1-.82*k,1-.78*k,1-.68*k);
    }
  }
  function dispose() {
    root.removeFromParent();
    for(const obj of root.children) {
      if(obj.isInstancedMesh) obj.dispose();
      obj.geometry.dispose();
    }
    root.clear();
    for(const m of materials) m.dispose();
    for(const t of textures) t.dispose();
  }
  return {root,map,mat,plaster,steel,lamps,glass,put,box,rod,panel,interior,flush,setNight,dispose};
}

// Vạch sân tính theo mét. Trò chơi quản lý riêng lưới tại x = −7,3 và z = 4,3.
const nets=[[-7.3,-4.3],[7.3,-4.3],[7.3,4.3]];
const chairs=[[-7.3,-7.74],[7.3,-7.74],[7.3,7.74]];
const flights=[[-1,0],[1,-3.65],[1,3.65]];
function court(k,logo,mobile) {
  const {map,mat,panel,put}=k, D=10.2;
  const surface=map(2048,1280,(c,w,h)=>{
    const rnd=random(806), yellow='#ffcb55';
    c.translate(w/2,h/2); c.scale(w/(2*X),h/(2*D));
    rect(c,-X,-D,2*X,2*D,'#ae5445');
    rect(c,-14.2,-8.2,28.4,16.4,'#405a7e');
    for(let j=-8;j<=8;j++) {
      const x=j*1.9;
      rect(c,x,-D,.015,2*D,'#14274562');
      rect(c,x+.016,-D,.014,2*D,'#ffffff24');
      if(j%2) rect(c,x,-D,1.9,2*D,'#ffffff04');
    }
    for(let i=0;i<360;i++) {
      pool(c,rnd()*33-16.5,rnd()*20-10,.2+2*rnd(),.22+.8*rnd(),
        i%2?'#eefcff0b':'#1924430d','#365c8600');
    }
    // Vết xước và vệt sáng kéo dài từ cửa sổ.
    for(let i=0;i<2900;i++) {
      const x=rnd()*33-16.5, z=rnd()*20-10;
      line(c,i%3?'#c3def51a':'#11335222',.009+rnd()*.014,x,z,x+.18*rnd(),z+.13*rnd()-.07);
    }
    for(const s of sides) {
      for(let i=-4;i<=4;i++) {
        pool(c,i*3.85,8.65*s,.9,3.9,'#e1faff1c','#caefff00');
        for(let l=-1;l<=1;l++) pool(c,i*3.85+l*.31,8.9*s,.17,2,'#fffffa16','#fffffe00');
      }
      for(const x of [-10,10]) for(let j=0;j<15;j++)
        rect(c,x-3.6+j*.49,s*9.22,.24,.048,'#eabe63');
      rect(c,-X,s*9.7,2*X,s*.5,'#381f262e');
    }
    const lw=lineWidth(mobile);
    for(const sx of sides) for(const sz of sides) {
      c.save(); c.translate(7.3*sx,4.3*sz);
      const gold='#f6cb80';
      c.strokeStyle=gold; c.lineWidth=lw; c.strokeRect(-5.7,-2.6,11.4,5.2);
      for(const s of sides) {
        line(c,gold,lw,-5.7,s*2.2,5.7,s*2.2);
        for(const p of [1.685,5.05]) line(c,gold,lw,s*p,-2.6,s*p,2.6);
        line(c,gold,lw,s*1.685,0,s*5.7,0);
      }
      line(c,'#192f53a6',.05,0,-2.6,0,2.6);
      c.restore();
    }
    c.strokeStyle=yellow; c.lineWidth=.073;
    c.strokeRect(-14.2,-8.2,28.4,16.4);
    c.beginPath(); c.arc(0,0,2.35,0,TAU); c.stroke();
    line(c,yellow,.073,0,-8.2,0,8.2);
    for(const s of sides) {
      c.save(); c.scale(s,1);
      c.lineWidth=.067; c.strokeStyle=yellow;
      c.beginPath(); c.arc(-14.2,-1.5,4.24,-PI/2,0);
      c.lineTo(-9.96,1.5); c.arc(-14.2,1.5,4.24,0,PI/2); c.stroke();
      for(const z of [-1,1]) {
        c.save(); c.scale(1,z);
        c.beginPath(); c.arc(-14.2,-8.2,.28,0,PI/2); c.stroke();
        c.restore();
      }
      for(const x of [-9.96,-7.1]) disc(c,x,0,.071,yellow);
      c.restore();
    }
    // Bóng tiếp xúc theo từng chân đế.
    for(const s of sides) {
      rect(c,s*X,-D,-s*.94,2*D,gradient(c,s*X,0,s*(X-.94),0,'#21192494','#21192400'));
      rect(c,-X,D*s,2*X,-1.05*s,gradient(c,0,D*s,0,(D-1.05)*s,'#200f2394','#210f2300'));
      pool(c,s*14.78,0,1.42,2.4,'#14203499','#11162c00');
    }
    for(const [x,z] of nets) for(const s of sides) pool(c,x,z+2.71*s,.47,.32,'#09132888','#10203800');
    for(const [x,z] of chairs) pool(c,x,z,.87,.67,'#101b3299','#14152300');
    for(const [s,x] of flights) pool(c,x,9.35*s,1.62,1.47,'#21162988','#26193200');
    for(const x of [-10,10]) pool(c,x,9.75,4.8,.81,'#1c1526af','#19102100');
  });
  const vinyl=mat('Thảm sân và vạch thi đấu',{map:surface,roughness:.62,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  k.interior(vinyl,.565,.906);
  panel(0,FLOOR,0,2*X,2*D,0,vinyl,1,1,-PI/2);
  const seal=map(512,512,(c)=>{
    c.translate(256,256);
    for(const [r,color] of [[256,'#e8963c'],[245,'#21466c'],[242,'#fff6e3'],[234,'#21466c'],[191,'#fff6e3'],[182,'#21466c'],[178,'#fff6e3']])
      disc(c,0,0,r,color);
    c.save(); c.beginPath(); c.arc(0,0,176,0,TAU); c.clip();
    badge(c,logo,0,0,220);
    rect(c,-192,-192,384,384,'#ffe0a323'); c.restore();
    // ĐẠI HỌC ĐỒNG THÁP · DONG THAP UNIVERSITY
    for(const [str,sign] of [['ĐẠI HỌC ĐỒNG THÁP',1],['DONG THAP UNIVERSITY',-1]]) {
      const letters=Array.from(str);
      letters.forEach((ch,i)=>{
        // Đưa khoảng trắng giữa các từ vào đúng chỗ vạch giữa sân.
        const center=sign>0?7.5:9.5;
        c.save(); c.rotate(sign*(i-center)*2.7/(letters.length-1));
        text(c,ch,0,-sign*212,30,32,'#fff6e3'); c.restore();
      });
    }
    for(const s of sides) disc(c,212*s,0,4,'#fff6e3');
    rect(c,-4,-256,8,512,'#ffcb55');
  });
  const badgeMat=mat('Huy hiệu giữa sân',{map:seal,roughness:.358,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
  put(new THREE.CircleGeometry(2.39,96).rotateX(-PI/2).translate(0,.154,0),k.interior(badgeMat,.612,.91));
}

// Trần ghép nan, 5 dãy đèn trên ba mặt dốc nhẹ, hai nẹp chân mái.
function ceiling(k) {
  const {map,mat,panel,box,rod,steel,lamps}=k;
  const tile=map(512,512,c=>{
    rect(c,0,0,512,512,'#d7d8d5');
    const widths=[1,3,5,7,9,9,7,5,3,1];
    widths.forEach((w,i)=>rect(c,256-10*w,156+i*20,w*20,20,'#733736'));
    for(let i=0;i<32;i++) {
      const v=i*16;
      rect(c,0,v,512,1.65,'#2c1c1d59'); rect(c,0,v+1.65,512,2,'#fffff332');
    }
    rect(c,0,0,2,512,'#4024193a');
    rect(c,0,0,512,2,'#4024193a');
    pool(c,256,256,228,228,'#ffdfb84d','#ffd99700');
    disc(c,256,256,26,'#411e1e72');
  },true);
  const roof=mat('Trần nan trắng · ô quả trám',{map:tile,roughness:.56});
  const pitch=.088, half=2.32, ridge=9.61, edge=ridge-4*half*pitch;
  panel(0,ridge,0,2*X,2*half,0,roof,7,1,PI/2);
  for(const s of sides) {
    const a=s*Math.atan(pitch);
    panel(0,(edge+ridge)/2,s*3*half,2*X,half*4/Math.cos(a),0,roof,7,2,PI/2+a);
    box(0,ridge-.043,s*half,2*X,.11,.118,white);
    box(0,edge-.065,s*11.6,2*X,.18,.2,white);
    box(0,edge-.024,s*13.5,2*X,.105,3.8,0xe6e3dc);
    for(let x=-14;x<=14;x+=4) box(x,edge-.17,s*13.54,.17,.22,3.71,white);
  }
  for(let i=-3;i<=3;i++) for(let j=-2;j<=2;j++) {
    const x=i*2*X/7,z=j*2*half,y=ridge-Math.max(0,Math.abs(z)-half)*pitch;
    const n=Math.sign(j)*pitch;
    const p=d=>[x,y-d,z-n*d];
    rod(p(0),p(.071),.199,0xb0a396,steel,18);
    rod(p(.07),p(.087),.155,white,lamps,24);
  }
}

// Nếp gấp dọc và gấu rèm theo từng nhịp cột.
function drape(k,m,x,top,z,w,h,yaw,pleats,variant,teal=false) {
  const geo=new THREE.PlaneGeometry(w,h,pleats*2,4);
  const p=geo.attributes.position, uv=geo.attributes.uv;
  for(let i=0;i<p.count;i++) {
    const u=uv.getX(i),v=uv.getY(i);
    const hem=(.5+.5*Math.cos(TAU*u))*(teal ? .035 : .14+.09*Math.sin(variant));
    const fold=(i%(pleats*2+1))%2;
    p.setXYZ(i,p.getX(i)+.032*Math.sin(11*u+variant)*(1-v),
      p.getY(i)+(1-v)*(hem+.027*Math.sin(29*u+variant)),
      (fold ? .043 : -.039)+.044*Math.cos(18*u+variant)*(1-v));
  }
  geo.computeVertexNormals();
  geo.rotateY(yaw).translate(x,top-h/2,z);
  k.put(geo,m);
}
function finishes(k) {
  const {map,mat,glass}=k;
  const brick=mat('Ốp gạch đất nung',{map:map(512,256,(c,w,h)=>{
    const rnd=random(416);
    rect(c,0,0,w,h,'#95503a');
    for(let j=0;j<8;j++) for(let i=-1;i<6;i++) {
      const x=(i+.5*(j%2))*w/5;
      rect(c,x,j*32,w/5-1,31,['#b96846','#bc704d','#b46043','#b86749'][Math.floor(4*rnd())]);
      rect(c,x,j*32,w/5-2,.8,'#ffdda22a');
    }
    for(let i=0;i<230;i++) pool(c,rnd()*w,rnd()*h,15,12,'#71351c14','#75351900');
  },true)});
  const folds=(teal)=>map(512,256,(c,w,h)=>{
    const n=teal?82:27, rnd=random(27);
    rect(c,0,0,w,h,gradient(c,0,0,0,h,...(teal?
      ['#124e72','#2690a7','#32a5b7','#13668a','#0c5d80']:
      ['#56402d','#87633c','#dcaa66','#ffdc98','#fff7c9','#8e5c2f','#9e713d','#77502b'])));
    for(let j=0;j<n;j++) {
      const x=j*w/n;
      rect(c,x,0,w/n+.5,h,gradient(c,x,0,x+w/n,0,
        '#130e1688','#22334715','#fffcea32','#10101c65'));
      if(j%4===0) rect(c,x,0,2,h,'#120f184d');
      if(rnd()>.56) rect(c,x+1,0,w/n*.73,h,'#26192433');
    }
    for(const y of [52,145]) rect(c,0,y,w,4,'#16202858');
    if(!teal) for(const x of [62,226,423]) pool(c,x,105,14,124,'#fff7ce7f','#fff4d400');
    rect(c,0,248,w,2,'#2415104d');
  });
  const gauze=k.interior(mat('Màn lụa màu mật ong',{map:folds(false),side:THREE.DoubleSide}),1,.48);
  const teal=mat('Phông nhung xanh',{map:folds(true),side:THREE.DoubleSide});
  const panes=glass('Cửa lấy sáng',map(256,256,(c,w,h)=>{
    rect(c,0,0,w,h,gradient(c,0,0,0,h,'#bfdcec','#fcfdf5','#bcdbce'));
    for(let i=0;i<6;i++) rect(c,i*w/6,0,3,h,'#708f90');
    for(const y of [60,157,230]) rect(c,0,y,w,2.6,'#91acaa');
  }),1.17,.018);
  const leaves=glass('Chớp kính xanh',map(512,128,(c,w,h)=>{
    const rnd=random(57);
    rect(c,0,0,w,h,gradient(c,0,0,0,h,'#acced0','#f3fbdc','#a6cc99'));
    for(let i=0;i<210;i++) disc(c,w*rnd(),h*(1-rnd()**2),2+16*rnd(),i%2?'#43846852':'#7fba6573');
    for(let i=0;i<4;i++) rect(c,i*w/4,0,5,h,'#668277');
  }),.58,.016);
  const tile=mat('Gạch men khán đài',{roughness:.31,map:map(2048,320,(c,w,h)=>{
    c.scale(w/(2*X),h/(Z-10.2)); c.translate(X,0);
    rect(c,-X,0,2*X,5.21,'#baab96');
    for(let i=-28;i<28;i++) for(let j=0;j<9;j++)
      rect(c,i*.6,j*.6,.59,.59,(i+j)%3?'#efe1cb':'#ebdac3');
    for(let i=-14;i<=14;i+=4) {
      pool(c,i,.12,1.84,1.7,'#432c195f','#432c1900');
      pool(c,i,1.64,1.02,1.08,'#472d197b','#44281700');
      pool(c,i,1.64,.55,.49,'#271d16cb','#291e1300');
      pool(c,i+2,2.67,1.12,2.65,'#fffffa81','#fff6dc00');
    }
    rect(c,-X,0,2*X,.68,gradient(c,0,0,0,.68,'#2b201646','#2b201600'));
    rect(c,-X,4.5,2*X,.71,gradient(c,0,4.5,0,5.21,'#36291700','#3629176c'));
  })});
  const lime=mat('Tường chân khán đài',{map:map(128,256,(c,w,h)=>{
    rect(c,0,0,w,h,gradient(c,0,0,0,h,'#ccc9bd','#f5f2e8','#e8e6de','#dfddd2','#b6aea1'));
    rect(c,0,h-16,w,16,'#75777559');
  })});
  k.interior(tile,.54,.89);
  const tiles=mat('Gạch bông lối vào',{roughness:.43,map:map(256,256,(c,w,h)=>{
    rect(c,0,0,w,h,'#986845');
    for(let i=0;i<8;i++) for(let j=0;j<8;j++) {
      rect(c,i*32+1,j*32+1,31,31,'#cd9159');
      rect(c,i*32+11,j*32+11,10,10,'#ede1be');
    }
  },true),polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  k.interior(tiles,.58,.9);
  return {brick,gauze,teal,panes,leaves,tile,tiles,lime};
}

function banners(k,logo) {
  const {mat,map}=k;
  function strip(name,s,colors,fg,h=114) {
    return mat(name,{map:map(2048,h,(c,w)=>{
      rect(c,0,0,w,h,gradient(c,0,0,w,0,...colors));
      c.lineWidth=3; c.strokeStyle=fg; c.strokeRect(10,7,w-20,h-14);
      for(const sign of sides) {
        const x=w/2+sign*(w/2-28);
        for(const y of [18,h-18]) disc(c,x,y,4,fg);
      }
      text(c,s,w/2,h/2,h*.565,w-95,fg);
    })});
  }
  const red=['#a7111b','#d83829','#aa1519'];
  const long=[
    strip('Băng rôn phía −z','SỐNG, CHIẾN ĐẤU, LAO ĐỘNG VÀ HỌC TẬP THEO GƯƠNG BÁC HỒ VĨ ĐẠI !',red,'#ffe695'),
    strip('Băng rôn phía +z','CHỦ TỊCH HỒ CHÍ MINH VĨ ĐẠI SỐNG MÃI TRONG SỰ NGHIỆP CỦA CHÚNG TA',red,'#ffe695')
  ];
  const blue=strip('Băng khán đài xanh lam','KHỎE ĐỂ XÂY DỰNG VÀ BẢO VỆ TỔ QUỐC',['#1763a2','#284782','#407db1'],'#fffbed',152);
  const green=strip('Băng khán đài xanh lá','THỂ THAO ĐOÀN KẾT, TRUNG THỰC, CAO THƯỢNG',['#268653','#078569','#247990'],'#fffbed',152);
  const motto=mat('Triết lý giáo dục',{map:map(1024,128,(c,w,h)=>{
    rect(c,0,0,w,h,'#154481'); rect(c,6,6,w-12,h-12,'#fdfbf5');
    badge(c,logo,65,64,46);
    text(c,'TRIẾT LÝ GIÁO DỤC CỦA TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',556,33,23,865,'#234679');
    text(c,'KIẾN TẠO - CHUYÊN NGHIỆP - HỘI NHẬP',556,83,44,850,'#a91b20');
  })});
  const posters=['THỂ DỤC','TUYỂN SINH','CẦU LÔNG'].map((title,i)=>mat('Áp phích · '+title,{map:map(192,672,(c,w,h)=>{
    rect(c,0,0,w,h,'#0b5495'); rect(c,4,4,w-8,h-8,'#f0f8fc');
    badge(c,logo,96,47,32);
    text(c,'TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',96,96,10,169,'#244576');
    rect(c,10,111,172,2,'#178ac5');
    text(c,title,96,148,24,165,'#c32730');
    text(c,['THỂ THAO','ĐẠI HỌC','ĐÔI NAM NỮ'][i],96,181,16,160,'#b92a25');
    for(let j=0;j<23;j++) {
      rect(c,19,217+j*15,120+(j*13)%36,3,j%7?'#92a4b7':'#32679c');
    }
    rect(c,4,583,184,85,gradient(c,0,0,190,0,'#12a7c7','#075199'));
    text(c,'ĐỒNG THÁP',96,626,17,168,'#ffffff');
  })}));
  return {long,blue,green,motto,posters};
}

function staircase(k,s,x) {
  const {box,rod,walk,block,steel}=k;
  const start=8.38,end=10.2,run=end-start,rise=DECK-FLOOR;
  const tread=run/7,width=1.82,hand=width/2-.052;
  // Bảy bậc, một mặt đi liên tục.
  for(let i=0;i<7;i++) {
    const h=rise*(i+1)/7, z=start+(i+.5)*tread;
    box(x,FLOOR+h/2,s*z,width,h,tread,s>0?black:0xd5c5af);
    box(x,FLOOR+h-.021,s*(z-tread*.5-.005),width,.038,.021,s>0?0x45525b:0xf7f0e2);
  }
  walk(x,s*(start+end)/2,width/2,run/2,s>0?FLOOR:DECK,s>0?DECK:FLOOR,'z');
  for(const side of sides) {
    const u=x+side*hand;
    for(const t of [0,.5,1]) {
      const z=s*(start+t*run), y=FLOOR+t*rise;
      rod([u,y,z],[u,y+.94,z],.026,metal);
    }
    for(const h of [.43,.68,.94])
      rod([u,FLOOR+h,start*s],[u,DECK+h,end*s],h>.9 ? .032 : .016,metal,steel);
    block(u,s*(start+end)/2,.033,run/2);
  }
}
function stands(k,finish,signs) {
  const {panel,box,rod,block,walk,steel}=k;
  // Hai tường thấp kẹp lối đi rộng 3,50 m.
  const sections=[[-1,-X,X],[1,-X,-1.75],[1,1.75,X]];
  for(const [s,a,b] of sections) {
    const mid=(a+b)/2,w=b-a,d=Z-10.2,z=s*(Z+10.2)/2;
    walk(mid,z,w/2,d/2,DECK);
    const inset=s>0 ? .13 : 0;
    box(mid+Math.sign(mid)*inset/2,.724,z+s*.072,w-inset,1.148,d-.144,0xb3a896);
    const deck=new THREE.PlaneGeometry(w,d).rotateX(-PI/2).translate(mid,DECK,z);
    const p=deck.attributes.position;
    for(let j=0;j<4;j++) deck.attributes.uv.setXY(j,(p.getX(j)+X)/(2*X),(Math.abs(p.getZ(j))-10.2)/d);
    k.put(deck,finish.tile);
    panel(mid,2.628,s*15.376,w,2.656,s>0?PI:0,finish.lime);
    // Khe thông gió thụt sau các lá chớp.
    box(mid,.688,s*10.311,w,.762,.064,0x453c38);
    for(const [y,h] of [[.228,.156],[1.142,.306]])
      box(mid,y,10.273*s,w,h,.146,white);
    for(let j=0;j<4;j++) box(mid,.411+j*.157,10.244*s,w,.078,.084,white);
    const bays=Math.ceil(w/1.2);
    for(let j=0;j<=bays;j++)
      box(a+.062+(w-.124)*j/bays,.65,10.256*s,.124,.688,.112,white);

    const stair=flights.find(([side,x])=>s===side&&x>a&&x<b)[1];
    staircase(k,s,stair);
    for(const [u,v] of [[a,stair-.86],[stair+.86,b]]) {
      const span=v-u,n=Math.ceil(span/.22);
      block((u+v)/2,10.237*s,span/2,.048);
      for(const y of [1.405,2.012,2.24])
        box((u+v)/2,y,10.242*s,span,.047,.043,metal,steel);
      for(let i=0;i<=n;i++) {
        const wide=i%7===0||i===n;
        box(u+.024+(span-.048)*i/n,wide?1.76:1.708,s*10.242,wide ? .044 : .019,
          wide ? .93 : .58,wide ? .041 : .02,metal,steel);
      }
    }
    if(s===1) {
      const side=Math.sign(mid);
      box(side*1.837,1.26,z+.001,.128,2.22,d-.002,white);
      panel(side*1.768,1.26,z,d,2.22,-side*PI/2,finish.lime);
      panel(side*1.756,1.633,z-.452,.434,1.02,-side*PI/2,signs.posters[side<0?1:0]);
      box(side*1.825,2.392,z,.15,.055,d,0xd3cac0);
      block(side*1.825,z,.075,d/2);
      panel(side*9.1,1.798,10.196,8.97,.7,PI,side<0?signs.green:signs.blue);
    }
  }
  panel(0,FLOOR,(Z+10.2)/2,3.5,Z-10.2,0,finish.tiles,2.65,4,-PI/2);
}

// Nếp vải thu dần về nút buộc rồi loe nhẹ ở chân.
function tiedDrape(k,x,s,yaw,material) {
  const cloth=new THREE.PlaneGeometry(1,1,14,6);
  const widths=[.67,.56,.41,.25,.129,.215,.33], y=[5.94,5.32,4.43,3.47,2.66,2.19,1.68];
  const p=cloth.attributes.position;
  for(let i=0;i<p.count;i++) {
    const row=Math.floor(i/15), j=i%15;
    p.setXYZ(i,(j/14-.5)*widths[row]+.078*Math.sin(row),
      y[row]+(row===6 ? .021*Math.sin(j*2) : 0),(j%2 ? .029 : -.032)+.017*Math.sin(j));
  }
  cloth.computeVertexNormals();
  k.put(cloth.rotateY(yaw).translate(x,0,14.822*s),material,0x936036,.79);
  k.box(x-.059*Math.cos(yaw),2.66,14.823*s,.175,.052,.106,0xc5a55c);
}

function galleries(k,f,banners) {
  const {box,panel,block,steel}=k;
  const velvet=k.mat('Rèm buộc',{side:THREE.DoubleSide});
  for(const s of sides) {
    const yaw=s<0?0:PI;
    // Dầm dọc và cột trắng của hành lang.
    box(0,6.16,11.79*s,2*X,.36,.51,white);
    box(0,8.6,11.79*s,2*X,.25,.52,white);
    box(0,8.508,11.492*s,2*X,.121,.194,0xede5cd);
    box(0,5.942,15.283*s,2*X,.2,.196,white);
    panel(0,7.395,15.368*s,2*X,2.83,yaw,f.brick,10,1.72);
    for(let j=0;j<8;j++) {
      const x=-14+4*j+(s>0 && Math.abs(j-3.5)===.5 ? Math.sign(j-3.5)*.21 : 0);
      box(x,3.673,11.8*s,.55,4.746,.49,white);
      box(x,1.366,11.8*s,.577,.132,.525,0xd5c9b8);
      block(x,11.8*s,.293,.27,1.18,6);
      panel(x,2.59,11.535*s,.575,2.035,yaw,banners.posters[(j+(s>0?1:0))%3]);
      box(x,5.904,13.593*s,.26,.268,3.405,white);
      box(x,3.65,15.23*s,.29,4.7,.25,white);
      tiedDrape(k,x,s,yaw,velvet);
    }
    for(let i=-4;i<=4;i++) {
      const x=i*4,inner=Math.abs(i)<4;
      const width=inner?4:2.56,cx=inner?x:Math.sign(i)*15.28;
      panel(cx,5.565,15.345*s,width,.83,yaw,f.brick,width/3,.54);
      // Chừa ô giữa phía cửa chính.
      if(!(s>0&&i===0)) {
        panel(cx,4.55,15.345*s,width-.25,1.2,yaw,f.leaves);
        for(let j=0;j<=3;j++) box(cx,3.946+.4*j,s*15.23,width-.16,.05,.218,0xe2e2d1);
        for(let j=0;j<3;j++) {
          box(cx,4.138+j*.4,s*15.167,width-.22,.308,.025,0xbdd9bc,steel,-.61*s);
          box(cx,4.006+j*.4,s*15.077,width-.22,.021,.032,0x709287,steel);
        }
        for(let j=0;j<=3;j++)
          box(cx+(j/3-.5)*(width-.26),4.537,s*15.123,.048,1.22,.13,0xe1e6d4);
      }
      // Kính cao và rèm theo nhịp cột.
      panel(cx,7.399,11.946*s,width,2.196,yaw,f.panes);
      box(cx,7.407,11.89*s,.066,2.25,.063,white);
      box(cx,7.401,11.862*s,width,.061,.08,white);
      box(cx+width*.5-.034,7.421,11.87*s,.068,2.21,.09,white);
      drape(k,f.gauze,cx,8.49,11.44*s,width*.97,2.43+.11*Math.sin(i+s),yaw,24,i+s);
    }
    box(0,4.642,11.49*s,15.06,.866,.096,0x961d19);
    panel(0,4.642,11.426*s,15,.814,yaw,banners.long[s>0?1:0]);
    if(s<0) {
      box(0,3.875,11.495*s,5.42,.668,.083,white);
      panel(0,3.875,11.434*s,5.4,.66,yaw,banners.motto);
    }
  }
}

// Biểu tượng tự vẽ trong ô vuông 100 đơn vị.
function pictogram(c,x,y,w,index) {
  c.save(); c.translate(x,y); c.scale(w/100,w/100);
  rect(c,0,0,100,100,'#143e85');
  const poses=[
    [50,24,50,60,29,28,24,13,71,28,76,13,33,69,28,88,66,69,72,88],
    [53,23,42,58,31,41,18,34,69,30,79,12,26,71,14,84,63,67,68,88],
    [54,25,46,53,29,45,18,36,66,19,75,12,30,60,27,87,71,52,89,35],
    [36,22,44,59,20,48,32,44,58,45,74,42,28,71,14,87,59,72,67,86],
    [56,26,43,59,31,33,20,19,66,42,81,31,40,74,28,88,66,66,79,87],
    [33,25,44,55,28,53,43,42,54,40,70,28,30,74,14,82,61,65,57,85],
    [51,27,39,54,57,44,77,44,64,41,70,50,58,59,51,76,27,67,40,76],
    [50,28,53,57,37,26,32,12,65,23,71,10,33,72,24,85,70,69,86,76],
    [49,23,50,61,31,30,17,18,68,30,83,18,40,72,31,88,65,72,70,88],
    [36,23,45,57,28,44,14,53,59,40,78,41,36,71,24,86,65,62,84,51],
    [56,28,36,58,31,40,18,56,71,55,83,37,26,75,10,80,62,59,72,84],
    [43,26,51,55,24,48,18,61,62,34,80,19,29,69,21,88,68,74,85,81],
    [40,26,51,58,25,56,37,51,64,38,74,26,35,69,17,54,55,73,73,86],
    [48,22,47,52,30,32,18,49,65,34,79,20,24,65,14,84,62,71,57,88]
  ];
  const p=poses[index], [hx,hy,px,py]=p, color='#fcf9e7';
  const sx=hx+(px-hx)*.27,sy=hy+11;
  c.lineCap=c.lineJoin='round';
  disc(c,hx,hy,7.7,color);
  line(c,color,13,sx,sy+2,px,py);
  for(let i=4;i<20;i+=4) line(c,color,i<12?6.2:8.5,i<12?sx:px,i<12?sy:py,...p.slice(i,i+4));
  if(index===0) {
    line(c,color,3,12,13,88,13);
    for(const a of [13,82]) rect(c,a,5,6,16,color);
  }
  if(index===6) for(const a of [23,77]) {
    c.beginPath(); c.arc(a,73,17,0,TAU); c.lineWidth=3; c.stroke();
  }
  if(index===1||index===13) {
    c.beginPath(); c.ellipse(84,13,5,8,.56,0,TAU); c.lineWidth=2.8; c.stroke();
  }
  const ballY={3:39,5:19,7:11,9:72,11:11,12:24}[index];
  if(ballY) disc(c,85,ballY,7,color);
  c.restore();
}
function backdrop(k,logo,f) {
  const {map,mat,panel,box}=k;
  const board=mat('Phông trường và 14 môn thể thao',{map:map(2048,688,(c,w,h)=>{
    rect(c,0,0,w,h,'#123978'); rect(c,22,15,w-44,h-36,'#f8faf4');
    for(const s of sides) {
      c.save(); c.translate(s>0?0:w,0); c.scale(s,1);
      for(let i=0;i<10;i++) {
        c.strokeStyle='#c4dfed'; c.lineWidth=10;
        c.beginPath(); c.moveTo(27,195+i*24);
        c.quadraticCurveTo(202-i*16,262+i*17,222-i*19,542); c.stroke();
      }
      c.restore();
    }
    rect(c,32,28,w-64,131,gradient(c,0,0,w,0,'#a70c1c','#ce2928','#aa1921'));
    text(c,'THỂ THAO MANG LẠI SỨC KHOẺ, SỨC KHOẺ KHƠI NGUỒN SÁNG TẠO',w/2,93,73,w-120,'#fff6e6');
    badge(c,logo,447,329,137);
    text(c,'TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',1197,284,83,1116,'#102f65');
    text(c,'DONG THAP UNIVERSITY',1197,375,60,902,'#ac1c27');
    for(let i=0;i<14;i++) pictogram(c,56+i*140,528,116,i);
  })});
  box(-16.454,2.815,0,.138,5.164,15.32,0x102e65);
  panel(-16.37,2.815,0,15.3,5.14,PI/2,board);
  drape(k,f.teal,-16.275,7.66,0,16.6,2.41,PI/2,99,2,true);
  box(-16.398,7.709,0,.34,.169,16.82,white);
  const panels=[
    ['“ĐỔI MỚI MẠNH MẼ','PHƯƠNG PHÁP','GIÁO DỤC - ĐÀO TẠO,','KHẮC PHỤC','LỐI TRUYỀN THỤ MỘT CHIỀU,',
      'RÈN LUYỆN THÀNH NẾP','TƯ DUY SÁNG TẠO','CỦA NGƯỜI HỌC,','TỪNG BƯỚC ÁP DỤNG','CÁC PHƯƠNG PHÁP TIÊN TIẾN',
      'VÀ PHƯƠNG TIỆN HIỆN ĐẠI','VÀO QUÁ TRÌNH DẠY - HỌC”'],
    ['“GIỮ GÌN DÂN CHỦ,','XÂY DỰNG NƯỚC NHÀ,','GÂY ĐỜI SỐNG MỚI,','VIỆC GÌ CŨNG CẦN CÓ',
      'SỨC KHỎE MỚI LÀM','THÀNH CÔNG.','MỖI MỘT NGƯỜI DÂN','YẾU ỚT, TỨC LÀ CẢ NƯỚC','YẾU ỚT, MỖI MỘT NGƯỜI DÂN',
      'MẠNH KHỎE TỨC LÀ','CẢ NƯỚC MẠNH KHỎE.”','HỒ CHÍ MINH']
  ].map((lines,i)=>mat('Bảng xanh '+(i+1),{map:map(384,768,(c,w,h)=>{
    rect(c,0,0,w,h,'#0b2859');
    c.strokeStyle='#e3cf99'; c.lineWidth=3; c.strokeRect(14,14,w-28,h-28);
    c.lineWidth=1; c.strokeRect(21,21,w-42,h-42);
    lines.forEach((s,j)=>text(c,s,w/2,72+55*j,23,321,'#f3edda',700));
    for(const x of [174,192,210]) disc(c,x,722,4,'#ffe7a5');
  })}));
  for(const s of sides) {
    panel(-16.491,3.971,9.32*s,1.87,3.72,PI/2,panels[s>0?1:0]);
    panel(16.446,4.71,6.28*s,1.8,3.64,-PI/2,panels[s>0?0:1]);
    panel(X*s,4.897,0,23.22,9.494,-s*PI/2,f.brick,7,5.8);
    box(16.436*s,7.838,0,.297,.315,23.27,white);
    for(const t of sides) {
      box(s*16.299,4.405,t*11.263,.57,8.51,.58,white);
      k.block(s*16.299,t*11.263,.285,.29);
    }
  }
}

// Ô lưới lặp theo UV, vẽ cả hai mặt trong một lượt.
function meshNet(k,name,color,thickness) {
  const map=k.map(64,64,c=>{
    rect(c,0,0,64,thickness,color); rect(c,0,0,thickness,64,color);
  },true);
  return k.mat(name,{map,side:THREE.DoubleSide,transparent:true,depthWrite:false,
    forceSinglePass:true,roughness:.9});
}
function exits(k,f) {
  const {panel,box,rod,block,mat,map,lamps}=k;
  const exit=mat('Bảng lối thoát',{map:map(384,144,(c,w,h)=>{
    rect(c,0,0,w,h,'#f7f6eb'); rect(c,0,h/2,w,h/2,'#136696');
    text(c,'EXIT',192,37,61,262,'#185a8d');
    text(c,'LỐI THOÁT',192,106,46,343,'#ffffff');
  })});
  // Hai ô hành lang mở, phía dưới có hốc cửa đi vào được.
  for(const s of sides) {
    const z=8.83*s;
    panel(16.508,2.728,z,2.72,5.15,-PI/2,f.panes);
    for(const t of sides) {
      box(15.418,3.4,z+t*1.387,2.27,6.5,.143,white);
      block(15.418,z+t*1.387,1.135,.072);
      box(14.309,1.29,z+t*1.117,.214,2.28,.425,white);
      block(14.309,z+t*1.117,.107,.213);
      box(16.41,1.324,z+t*.48,.105,2.346,.937,0x456364);
      box(16.342,1.726,z+t*.48,.039,1.38,.824,0x253c46);
      for(let l=0;l<7;l++) box(16.311,1.122+.198*l,z+t*.48,.032,.022,.827,metal);
      rod([16.263,1.16,z+t*.094],[16.263,1.464,z+t*.094],.022,white);
      for(const h of [1.164,1.46]) rod([16.26,h,z+t*.094],[16.36,h,z+t*.094],.016,metal);
    }
    block(16.41,z,.14,1.288);
    box(14.31,2.84,z,.21,.83,2.68,white);
    panel(14.184,2.775,z,.91,.342,-PI/2,exit);
    box(15.406,3.231,z,2.25,.163,2.705,white);
    box(15.406,6.531,z,2.25,.232,2.705,white);
    box(15.46,6.394,z,.114,.052,1.131,white,lamps);
    for(let i=0;i<7;i++) {
      const h=(i+1)*.168;
      box(15.721,3.31+h/2,z+s*(i-3)*.306,1.482,h,.306,0xe6dcc3);
      if(i%2===0) rod([14.981,3.31+h,z+s*(i-3)*.306],[14.981,4.103+h,z+s*(i-3)*.306],.019,metal);
    }
    for(const y of [3.76,4.034,4.271])
      rod([14.981,y,z-.918*s],[14.981,y+1.008,z+.918*s],.022,metal);
  }
  box(16.529,3.629,0,.095,6.958,14.68,0xf1e8dd);
  box(16.391,4.627,0,.22,1.763,3.081,ink);
  for(let i=-3;i<=3;i++) box(16.259,4.627,i*.412,.06,1.764,.057,metal);
  const banner=mat('Bảng đầu hồi',{map:map(1536,128,(c,w,h)=>{
    rect(c,0,0,w,h,'#b0212e'); rect(c,0,118,w,10,'#448661');
    text(c,'KHỎE ĐỂ XÂY DỰNG VÀ BẢO VỆ TỔ QUỐC',w/2,59,63,w-117,'#fdd886');
  })});
  panel(16.453,6.36,0,10.27,.856,-PI/2,banner);
  const safety=meshNet(k,'Lưới chắn bóng','#283741',4);
  const net=new THREE.PlaneGeometry(14.38,5.99,54,10);
  const p=net.attributes.position,uv=net.attributes.uv;
  for(let i=0;i<p.count;i++) {
    const u=uv.getX(i),v=uv.getY(i);
    const sway=Math.sin(PI*5*u)**2;
    p.setXYZ(i,p.getX(i),p.getY(i)+.96*(1-v)*(1-sway),.155*sway*(1-v));
    uv.setXY(i,151*u,63*v);
  }
  net.computeVertexNormals();
  k.put(net.rotateY(-PI/2).translate(16.13,3.965,0),safety);
  for(const v of [-7.19,-4.314,-1.438,1.438,4.314,7.19])
    rod([16.125,6.96,v],[16.52,6.96,v],.016,metal);
  rod([16.13,6.96,-7.19],[16.13,6.96,7.19],.019,ink);
}

function equipment(k) {
  const {panel,put,box,rod,block,steel}=k;
  const goal=meshNet(k,'Lưới gôn','#f7f5dd',4.9), cords=meshNet(k,'Lưới cầu lông','#122139',4.6);
  const red=0xbf2930;
  for(const s of sides) {
    const x=s*14.247, back=x+s*.958;
    for(const sign of sides) {
      const z=sign*1.543;
      for(let j=0;j<8;j++) box(x,.2775+.255*j,z,.086,.255,.086,j%2?white:red,steel);
      rod([x,.18,z],[back,.18,z],.029,white);
      rod([x,2.153,z],[back,2.153,z],.023,white);
      rod([back,.175,z],[back,2.165,z],.022,white);
      rod([back,1.58,z],[x+s*.434,2.143,z],.016,metal);
      panel((x+back)/2,1.166,z,.958,1.972,0,goal,9,19);
    }
    for(let j=0;j<12;j++)
      box(x,2.147,(j-5.5)*.25,.086,.086,.25,j%2?red:white,steel);
    for(const y of [.18,2.153]) rod([back,y,-1.543],[back,y,1.543],.025,white);
    panel(back,1.166,0,3.086,1.972,PI/2,goal,30,19);
    panel((x+back)/2,2.152,0,.958,3.086,0,goal,9,30,PI/2);
    block((x+back)/2,0,.527,1.59,0,2.19);
  }
  for(const [x,z] of nets) {
    for(const sign of sides) {
      const p=z+2.7*sign;
      box(x,.19,p,.446,.08,.205,0xd7d5bd,steel);
      rod([x,.23,p],[x,1.506,p],.023,0xb3bbc2);
      for(const j of sides) rod([x+j*.189,.224,p],[x,.51,p],.012,metal);
    }
    const net=new THREE.PlaneGeometry(5.4,.644,16,1),uv=net.attributes.uv,p=net.attributes.position;
    for(let i=0;i<p.count;i++) {
      const u=uv.getX(i);
      p.setY(i,p.getY(i)-.02*(1-(2*u-1)**2));
      uv.setXY(i,149*u,18*uv.getY(i));
    }
    net.computeVertexNormals();
    put(net.rotateY(PI/2).translate(x,1.168,z),cords);
    for(let i=0;i<8;i++) {
      const t=i/4-1;
      const end=(v,y)=>[x,y+.02*v*v,z+v*2.7];
      rod(end(t,1.467),end(t+.25,1.467),.0165,white,steel,6);
      rod(end(t,.827),end(t+.25,.827),.009,ink,steel,5);
    }
    block(x,z,.074,2.699,0,1.52);
    for(const sign of sides) block(x,z+sign*2.7,.224,.103,0,.42);
  }
  // Lưới sân chơi do badminton.js dựng, ở đây chỉ thêm va chạm khi đi bộ.
  block(-7.3,4.3,.074,2.699,0,1.52);
  for(const sign of sides) block(-7.3,4.3+sign*2.7,.224,.103,0,.42);
  const blue=0x1a4481;
  for(const [x,z] of chairs) {
    const s=Math.sign(z);
    for(const side of sides) {
      const cx=x+side*.312;
      for(const a of sides)
        rod([cx,.153,z+a*.413],[cx,1.793,z+a*.209],.023,blue);
      rod([cx,.553,z-.362],[cx,.553,z+.362],.018,blue);
      rod([cx,1.793,z-.209],[cx,1.793,z+.209],.022,blue);
      rod([cx,1.78,z+.185*s],[cx,2.16,z+.286*s],.02,blue);
    }
    for(let j=0;j<5;j++) {
      const y=.386+.269*j, v=z-s*(.413-(y-.15)*.124);
      rod([x-.312,y,v],[x+.312,y,v],.0178,metal);
    }
    box(x,1.492,z,.622,.064,.454,0xf2e5c8);
    for(const side of sides) box(x+side*.308,1.451,z,.042,.045,.534,blue,steel);
    box(x,1.991,z+s*.239,.622,.31,.046,0xe48a32,steel,.263*s);
    box(x,1.35,z-s*.282,.6,.042,.224,white);
    block(x,z,.34,.432,0,2.19);
  }
}

function furniture(k) {
  const {box,rod,block,steel,put}=k;
  for(const side of sides) {
    const x=side*9.3;
    for(let i=0;i<10;i++) {
      const u=x+(i-4.5)*.552;
      box(u,.611,9.72,.51,.057,.434,0xb7b9ad,steel);
      box(u,.858,9.961,.507,.468,.048,0xa2a99f,steel,.187);
      for(let j=0;j<3;j++) box(u,.821+.064*j,9.926+.012*j,.335,.013,.012,0x697879,steel);
    }
    box(x,.546,9.737,5.494,.096,.101,metal,steel);
    for(const a of [-2.44,0,2.44]) {
      for(const t of sides) rod([x+a,.556,9.741],[x+a,.179,9.74+t*.247],.029,metal);
      box(x+a,.169,9.742,.079,.038,.53,0x595d5a,steel);
    }
    block(x,9.765,2.754,.285,0,1.12);
    const sx=side*5.17;
    box(sx,1.822,10.74,.461,1.044,.395,black);
    for(const [y,r] of [[1.639,.173],[2.119,.104]]) {
      rod([sx,y,10.531],[sx,y,10.561],r,0x414854,steel,18);
      rod([sx,y,10.523],[sx,y,10.535],r*.71,0x19212d,steel,18);
    }
    block(sx,10.74,.232,.204,1.18,2.36);
  }
  // Bàn trọng tài ở mép sân.
  box(12.927,.9,9.002,1.387,.068,.569,0xc48a52);
  for(const a of sides) for(const b of sides)
    box(12.927+.616*a,.512,9.002+.22*b,.062,.724,.062,0x845439);
  block(12.927,9.002,.694,.285,0,.96);

  // Lồng quạt cố định, cánh quạt dùng chung hình học.
  const centers=[];
  for(const s of sides) for(let x=-12;x<=12;x+=4) {
    if(x===0&&s>0) continue;
    const y=3.498, z=s*14.823;
    centers.push([x,y,z]);
    box(x,y+.106,s*15.34,.114,.269,.126,ink);
    rod([x,y+.14,s*15.31],[x,y,s*14.879],.026,ink);
    rod([x,y,s*14.96],[x,y,s*14.751],.066,0x495358,steel,12);
    for(const r of [.108,.19,.246])
      put(new THREE.TorusGeometry(r,.006,4,22).translate(x,y,z-s*.041),steel,metal);
    for(let j=0;j<10;j++) {
      const t=j*PI/5;
      rod([x,y,z-s*.06],[x+.246*Math.cos(t),y+.246*Math.sin(t),z-s*.041],.004,metal,steel,4);
    }
  }
  const blades=[];
  for(let j=0;j<3;j++) {
    const g=new THREE.CircleGeometry(1,10);
    blades.push(g.scale(.056,.109,1).rotateZ(-.3).translate(0,.116,0).rotateZ(j*TAU/3));
  }
  const m=k.mat('Cánh quạt treo tường',{vertexColors:false,side:THREE.DoubleSide,color:0x3e515b});
  const fan=new THREE.InstancedMesh(mergeGeometries(blades),m,centers.length);
  fan.name=m.name;
  for(const b of blades) b.dispose();
  k.root.add(fan);
  const matrix=new THREE.Matrix4();
  fan.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  function update(t=0) {
    for(let i=0;i<centers.length;i++) {
      const p=centers[i];
      matrix.makeRotationZ(t*(3.1+i*.077)+i).setPosition(p[0],p[1],p[2]);
      fan.setMatrixAt(i,matrix);
    }
    fan.instanceMatrix.needsUpdate=true;
  }
  update();
  return update;
}

export function buildFutsalHall({parent,g,addCol,addWalk,logo,mobile=false,maxAnisotropy=4}) {
  const root=new THREE.Group();
  root.name='Nội thất Sân Futsal';
  root.userData.noGround=1; // Mặt đi được khai báo riêng, không dò tia qua đồ đạc.
  const k=workshop(root,mobile,maxAnisotropy);
  k.block=(x,z,hw,hd,lo=0,hi=2.55)=>addCol(g,x,z,hw,hd,{lo,hi});
  k.walk=(...args)=>addWalk(g,...args);
  const finish=finishes(k), signs=banners(k,logo);
  court(k,logo,mobile);
  ceiling(k);
  stands(k,finish,signs);
  galleries(k,finish,signs);
  backdrop(k,logo,finish);
  exits(k,finish);
  equipment(k);
  const rotate=furniture(k);
  k.flush();
  k.setNight(0);
  parent.add(root);
  let disposed=false;
  return {
    update(t) { if(!disposed && parent.visible) rotate(t); },
    setNight(kNight) { if(!disposed) k.setNight(kNight); },
    dispose() {
      if(disposed) return;
      disposed=true;
      k.dispose();
    }
  };
}
