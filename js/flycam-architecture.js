import {signText} from './vietnamese.js';
import {a1Gallery} from './a1.js';
import * as T from 'three';
import {canvasMap,randomSource} from './garden-utils.js';

const R=Math.PI/180;
const chalk=0xf1f1ec,edge=0xd7dcd8,stone=0xa7b2b4;
const frame=0xe5eeef,glass=0x3c5662,ink=0x223841;
const make=(c,more={})=>new T.MeshStandardMaterial({color:c,roughness:.81,...more});
const sheetMaterial=new Map();
function sheet(tint){
  if(sheetMaterial.has(tint))return sheetMaterial.get(tint);
  const rnd=randomSource(119);
  const map=canvasMap(T,256,(c,n)=>{
    for(let i=0;i<16;i++){
      const x=i*16;
      c.fillStyle=i%2?'#d9d8d6':'#e8e6df';
      c.fillRect(x,0,16,n);
      c.fillStyle='#aaaaa6';c.fillRect(x,0,2,n);
      c.fillStyle='#fcfaf6';c.fillRect(x+2,0,2,n);
      c.fillStyle='#848484';c.fillRect(x+3,43,1.6,1.6);c.fillRect(x+3,198,1.6,1.6);
    }
    for(let i=0;i<2600;i++){
      c.fillStyle='rgba(63,52,36,.097)';c.fillRect(rnd()*n,rnd()*n,rnd()*2,rnd()*5);
    }
    c.fillStyle='#b4b4b4';c.fillRect(0,0,n,2);
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;
  const mat=make(tint,{map,bumpMap:map,bumpScale:.027,roughness:.62,metalness:.05,side:T.DoubleSide});
  sheetMaterial.set(tint,mat);
  return mat;
}
function badge(parent,map,x,y,z,r,rot){
  const disc=new T.Mesh(new T.CylinderGeometry(r,r,.18,48),make(chalk));
  disc.position.set(x,y,z);disc.rotation.order='YXZ';disc.rotation.x=Math.PI*.5;disc.rotation.y=rot;
  parent.add(disc);
  const face=new T.Mesh(new T.CircleGeometry(r*.95,48),make(0xffffff,{map}));
  face.rotation.y=rot;
  face.position.set(x+.102*Math.sin(rot),y,z+.102*Math.cos(rot));parent.add(face);
}
function board(g,text,x,y,z,w,h,ry,color,back=false){
  const c=document.createElement('canvas');c.width=2048;c.height=320;
  const q=c.getContext('2d');
  signText(q,text,1024,160,219,1980,color,back?'#888681':'#fffaf0');
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
  const m=make(0xffffff,{map:t,alphaTest:.45,emissiveMap:t,emissive:back?0x000000:0x898582,emissiveIntensity:.46});
  const p=new T.Mesh(new T.PlaneGeometry(w,h),m);p.position.set(x,y,z);p.rotation.y=ry;
  if(back)p.scale.x=-1;
  g.add(p);
}

// Three corrugated vaults with separate fascia and louvered gables.
// Local x runs across H1. The existing entrance and interior stay in the same frame.
function vault(g,xc,width,length,base,rise){
  const p=[],uv=[],indices=[],faces=[],fi=[];
  const n=36;
  for(let j=0;j<=n;j++){
    const u=j/n,x=xc+width*(u-.5),y=base+rise*(1-(u*2-1)**2);
    for(const s of [-1,1]){
      p.push(x,y,s*length*.5);uv.push(u*width/4.25,s*length/10);
      faces.push(x,y,s*length*.5,x,base-.15,s*length*.5);
    }
    if(j===n)break;
    const a=2*j;indices.push(a,a+1,a+2,a+2,a+1,a+3);
    for(const k of [j*4,j*4+2])fi.push(k,k+1,k+4,k+1,k+5,k+4);
  }
  function create(points,idx,mat,tex=null){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    if(tex)geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;g.add(m);
  }
  create(p,indices,sheet(0xe4e7e6),uv);
  create(faces,fi,make(0x90a7b1,{side:T.DoubleSide}));
}

export function h1Exterior(g,batch,logo,lit){
  const b=batch(g),H=23.25,blue=0x79b1dd,pale=0xa3cde9;
  const panes=make(0x578798,{roughness:.34,metalness:.13,emissive:0xffdab3,emissiveIntensity:0});
  lit.push(panes);
  // A dark ground-floor band and vertical glazed bays below the blue panels.
  for(const s of [-1,1]) {
    b(.78,.58,25.6,s*21.12,4.24,0,0x243747);
    for(const [v,len] of [[-10.4,4.2],[4.83,15.22]]){
      b(.28,.42,len,s*21.1,.45,v,0x384452);
      b(.24,2.98,len,s*21.12,2.29,v,0x355768);
      const n=Math.ceil(len/1.55);
      for(let j=0;j<=n;j++)b(.125,3.02,.091,s*21.265,2.27,v+len*(j/n-.5),frame);
      b(.12,.087,len,s*21.266,3.18,v,frame);
    }
    for(const v of [-12.25,-8.1,-2.9,2.28,7.33,12.25])
      b(.53,4.06,.38,s*21.14,2.27,v,0x243342);
  }
  b(42.1,.49,.45,0,4.22,-12.76,0x273b4a);
  // Eastern wall, viewed from A1. The side wings are recessed in colour.
  b(41.92,18.9,.19,0,13.89,-12.74,pale);
  b(22.4,19.68,.39,0,14.18,-12.94,0xc1e0f4);
  for(const s of [-1,1]){
    b(1.13,19.18,.76,s*19.8,13.86,-12.74,blue);
    b(.76,19.7,.54,s*11.46,14,-13.02,0x95c2e0);
    b(.32,19.6,.66,s*11.02,14,-13.1,0xd6e8f7);
    b(.5,19.2,25.7,s*21.18,13.93,0,blue);
    for(let j=0;j<6;j++)b(.39,19.38,.46,s*21.51,13.94,-11.8+j*4.72,0x588ab3);
    for(let j=0;j<5;j++)b(.57,1.0,4.15,s*21.49,17.62,-9.44+j*4.72,0xc3ddeb);
  }
  for(let f=0;f<5;f++){
    const y=6.55+f*3.75;
    for(const u of [-16.5,-8.45,-4.85,4.85,8.45,16.5]){
      const z=Math.abs(u)>12?-12.88:-13.2;
      const wide=Math.abs(u)>12?2.65:1.68;
      b(wide+.26,1.78,.09,u,y,z,frame);b(wide,1.61,.11,u,y,z-.07,f===4?0x617581:ink);
      for(let k=-1;k<=1;k++)b(.076,1.61,.065,u+k*wide*.25,y,z-.153,stone);
      b(wide,.072,.05,u,y+.29,z-.15,stone);
      b(wide+.29,.125,.42,u,y-.91,z-.11,0xb6c6ce);
      if(f===4)for(let k=-3;k<=3;k++)b(wide,.057,.069,u,y+k*.19,z-.17,edge);
    }
    b(1.67,1.88,.125,0,y,-13.23,f%2?chalk:0xc9deea);
    for(const s of [-1,1])for(let k=0;k<5;k++){
      const v=-9.44+4.72*k;
      b(.13,1.76,2.34,s*21.49,y,v,frame);
      b(.135,1.56,2.21,s*21.59,y,v,f===4?0x5e767a:panes);
      for(const a of [-.54,0,.54])b(.095,1.57,.055,s*21.69,y,v+a,edge);
      b(.12,.065,2.21,s*21.68,y+.29,v,frame);
      if(f===4)for(let i=-3;i<=3;i++)b(.12,.063,2.24,s*21.68,y+.2*i,v,0xa2b0ad);
    }
  }
  // Longitudinal ribs follow H1's local X. In world space the projecting
  // gables, their louvres and the enamel seal look south toward A1.
  const canopy=new T.Group();
  canopy.name='H1 · Ba mái vòm dọc và lam đầu hồi';
  canopy.rotation.y=-Math.PI/2;
  g.add(canopy);
  b(42.48,.28,26.96,0,H+.07,0,0x82909a);
  const arcs=[[-9.28,9.72,44.25,.34,1.43],[9.28,9.72,44.25,.34,1.43],[0,12.28,45.14,1.23,1.68]];
  for(const [center,w,len,riseY,arch] of arcs){
    const base=H+riseY;
    vault(canopy,center,w,len,base,arch);
    for(const sign of [-1,1]){
      const end=sign*len/2;
      b(.12,riseY+.16,w,end-sign*.088,H+(riseY-.16)/2,center,0x7e929c);
      for(let i=0;i<11;i++){
        const t=(i+.45)/11;
        b(.193,.055,w*Math.sqrt(1-t),end+sign*.074,base+arch*t,center,0xd5dedd);
      }
      for(let k=1;k<riseY/.139;k++)b(.156,.059,w,end+sign*.04,base-.135*k,center,0xb5c2c3);
      const rim=new T.Group();g.add(rim);
      const path=new T.CatmullRomCurve3(Array.from({length:25},(_,i)=>{
        const s=(i-12)/12;
        return new T.Vector3(end,base+arch*(1-s*s),center+w*s*.5);
      }));
      const band=new T.Mesh(new T.TubeGeometry(path,28,.135,7,false),make(0xc1d0d7));
      band.castShadow=true;rim.add(band);
    }
    b(len,.23,.13,0,base-.037,center-w/2,0x899ea7);
    b(len,.23,.13,0,base-.037,center+w/2,0xcad2d1);
  }
  // This vented spine carries the raised middle roof, without a gap below.
  for(const s of [-1,1]){
    b(42.82,1.09,.14,0,H+.73,s*5.9,0x8b9fab);
    if(s===1)for(const z of [-10.04,9.9]){
      b(.45,18.84,.11,21.88,13.79,z,0xb5d9f1);
      b(.14,19.01,.064,22.09,13.86,z+.085,0x759fc1);
    }
    for(let f=0;f<5;f++){
      const y=6.55+f*3.75;
      b(.152,.123,21.43,21.67*s,y-1.024,0,0x89adc7);
      for(let k=0;k<5;k++){
        const z=-9.44+k*4.72;
        b(.104,.18,2.4,21.746*s,y+.876,z,0xb7d5e7);
        if(f<2)b(.08,.43,2.21,21.687*s,y-.507,z,0x659c9f);
      }
    }
  }
  b(.64,18.93,1.86,21.793,13.77,0,0x598ab9);
  b(.18,2.1,2.44,22.163,H-.3,0,0x668caa);
  badge(g,logo,22.94,H+.559,0,1.704,Math.PI/2);
  // The roof sign faces the sports field, as in the oblique aerial view.
  const top=H+1.45;
  for(let x=-17.6;x<=17.6;x+=3.2){
    b(.122,4.19,.095,x,top+.74,-13.81,0x4c5e6a);
    b(.134,.119,2.42,x,top+.22,-12.67,0x687985);
  }
  b(38,.12,.11,0,top+.19,-13.93,0x4e6272);
  b(38,.12,.11,0,top+2.47,-13.97,0x86939d);
  board(g,'ĐẠI HỌC ĐỒNG THÁP',0,top+2.46,-14.19,37.91,5.22,Math.PI,'#cb1031');
  board(g,'ĐẠI HỌC ĐỒNG THÁP',0,top+2.46,-14.15,37.91,5.22,0,'#5f6267',true);
  b.flush();
}

// The diagonal return wing is white with a band of terracotta diagonal tiles, a glazed entrance,
// inset corridor doors and blue pennants. Aligned with the walkable doors.
let checker;
function adminGallery(g,b,L,F,z,depth,bays) {
  const s=z+depth,step=L/bays,ivory=0xfaf8ed,sill=0xbac5c2;
  if(!checker){
    const tex=canvasMap(T,256,(c,n)=>{
      c.fillStyle='#faf2db';c.fillRect(0,0,n,n);
      for(let i=-1;i<5;i++)for(let j=-1;j<=1;j++){
        c.fillStyle=(i+j)%2?'#bf553d':'#e0aa7e';
        const x=64*i+32*j,y=132+256*j;
        c.beginPath();c.moveTo(x,y-127);c.lineTo(x+32,y);c.lineTo(x,y+127);c.lineTo(x-32,y);c.closePath();c.fill();
      }
    });
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    checker=make(0xffffff,{map:tex});
  }
  for(let f=0;f<3;f++){
    const y=F*f;
    if(f){
      const band=new T.PlaneGeometry(L,.32);
      const uv=band.attributes.uv;
      for(let n=0;n<4;n++)uv.setX(n,uv.getX(n)*L/2.66);
      const m=new T.Mesh(band,checker);m.position.set(0,y+.89,s+.102);m.receiveShadow=true;g.add(m);
      b(L,.084,.18,0,y+1.08,s+.04,ivory);
      b(L,.045,.096,0,y+.68,s+.102,0xa55337);
    }
    for(let j=0;j<bays;j++){
      if(j===Math.floor(bays/2))continue;
      const x=-L*.5+step*(j+.5),u=x-step*.29;
      b(step-.015,F-.29,.054,x,y+F*.5,z+.057,0xe1ddd3);
      b(.986,2.59,.119,u,y+1.336,z+.128,0xe7e6db);
      b(.846,2.46,.09,u,y+1.293,z+.197,j%3?0x906555:0x764b3c);
      b(.63,1.04,.048,u,y+1.796,z+.261,0x435058);
      b(.051,1.03,.052,u,y+1.8,z+.288,sill);
      b(.206,.042,.059,u+.25,y+1.02,z+.283,0xd9bf91);
      b(.83,.172,.095,u,y+2.81,z+.182,0x316b96);
      const xw=x+step*.161;
      b(step*.479,1.88,.164,xw,y+1.951,z+.144,ivory);
      b(step*.44,1.68,.065,xw,y+1.95,z+.261,(j+f)%3?0x516067:0x344858);
      for(const t of [-1,0,1])b(.048,1.67,.071,xw+t*step*.11,y+1.95,z+.312,0x939f9f);
      b(step*.447,.052,.073,xw,y+2.28,z+.312,0xa3adab);
      b(step*.51,.087,.335,xw,y+1.039,z+.191,sill);
      b(step-.38,.086,.15,x,y+F-.37,z+.144,0xaca79f);
      b(.51,.076,.22,x,y+F-.3,z+depth*.48,0xd5d6c6);
    }
  }

}

// Long classroom wings in the two drone views have open verandas.
// The masonry, walkable lobby and stairwells are generated in main.js.
export function academicWing(g,batch,o,L,D,H,addCol,logo){
  const b=batch(g),z=D*.5,n=o.f||4,F=H/n;
  const admin=o.n==='A1'||o.x===1345;
  const low=o.n==='A2'||o.n==='A3';
  const band=o.veranda==='band';
  const colour=admin?0xf8f6ef:low?0xefe9de:band?0xf7f4ee:0xe2e5e4;
  const depth=admin?1.86:low?1.25:.84;
  const bays=Math.max(4,Math.round(L/(admin?4.6:4.12)));
  const step=L/bays;
  if(o.n==='A1')a1Gallery(g,L,F,z,depth,bays,logo,o.youth);
  else if(admin)adminGallery(g,b,L,F,z,depth,bays);
  for(const s of (admin||low?[1,-1]:[1])){
    const d=s===1?depth:Math.min(depth,1.05);
    for(let j=0;j<=bays;j++){
      const x=-L/2+j*step;
      const lift=Math.abs(x)<1.95?F:0;
      b(.32,H-lift,.32,x,(H+lift)/2,s*(z+d-.21),low?0xaf654c:colour);
      if(!lift&&s===1&&d>1)addCol(g,x,s*(z+d-.21),.16,.16);
    }
    for(let j=1;j<=n;j++){
      const y=j*F;
      b(L+.5,.31,d+.25,0,y-.08,s*(z+d*.5),colour);
      b(L+.52,.09,.075,0,y-.275,s*(z+d+.12),0x989896);
      if(j<n&&!(o.n==='A1'&&s===1)){
        b(L,.89,.165,0,y+.45,s*(z+d-.03),colour);
        b(L,.086,.21,0,y+.92,s*(z+d-.03),admin?0xb06650:0x97a9ae);
        b(L,.086,.15,0,y+.115,s*(z+d+.074),0xe7ded0);
      }
    }
    if(admin&&s===-1){
      for(let j=0;j<bays;j++){
        const x=-L/2+step*(j+.5);
        if(Math.abs(x)<3)continue;
        for(let k=0;k<n;k++){
          b(.94,2.47,.082,x-1,k*F+1.36,s*(z+.07),0x8d6450);
          b(1.02,.18,.18,x-1,k*F+2.76,s*(z+.08),0x37678b);
        }
      }
    }
  }
  if(admin||low){
    const half=z+depth+.29,peak=admin?.72:.94;
    for(const s of [-1,1]){
      const len=Math.hypot(half,peak),geo=new T.PlaneGeometry(L+.24,len);
      const uv=geo.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*L/3.9,uv.getY(i)*len/5);
      const roof=new T.Mesh(geo,sheet(admin?0x797978:o.n==='A2'?0xb6cab7:0xc1c0b6));
      roof.rotation.x=-Math.PI/2+s*Math.atan(peak/half);
      roof.position.set(0,H+.245+peak/2,s*half/2);
      roof.castShadow=roof.receiveShadow=true;g.add(roof);
      b(L+.44,.48,.27,0,H+.265,s*half,admin?0x70716e:0xd4d7c9);
      b(.22,.92,half*2,s*L/2,H+.51,0,admin?0x8c8580:0xd8d7d0);
    }
    b(L,.15,.32,0,H+peak+.24,0,admin?0x646564:0x849b92);
    b(L,.3,2*z,0,H,0,colour);
    if(low){
      b(.25,3.3,D-.7,-L/2-.09,H-1.99,0,0xc9dddf);
      b(.26,.3,D-.44,-L/2-.14,H-3.66,0,0x5e8dad);
    }
  }
  if(band){
    for(const side of [-1,1]){
      for(const y of [H-.24,.43])b(L+.56,.47,.24,0,y,side*(z+.91),0xb35340);
      b(.37,H+.55,2*z+.9,side*(L*.5+.06),H*.5+.1,0,0xb4563e);
      for(let j=0;j<=bays;j+=2)b(.4,H,.24,-L*.5+j*step,H*.5,side*(z+.76),0xb65c4d);
    }
  }
  b.flush();
}
