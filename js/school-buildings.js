import {signText} from './vietnamese.js';
// Roofs, balconies and entrance details in local building coordinates.
// The parent supplies the navigable indoor shell, lights and collision grid.
import * as T from 'three';
import {canvasMap,randomSource} from './garden-utils.js';
const white=0xfbfaf5,ice=0xc6dcef,sky=0x96bce0,cobalt=0x6c98c2;
const floor=0x85888a,clay=0xad513d,frame=0xd9e3e6,black=0x253542;
const skin=(c,opts={})=>new T.MeshStandardMaterial({color:c,roughness:.75,...opts});
const ink=(map)=>new T.MeshBasicMaterial({map,alphaTest:.38});
function mesh(g,geo,mat,x,y,z,shadow=false){
  const m=new T.Mesh(geo,mat);g.add(m);m.position.set(x,y,z);
  m.castShadow=shadow;m.receiveShadow=true;return m;
}
function plate(g,w,h,x,y,z,paint,yaw=0,res=1024){
  const canvas=document.createElement('canvas');canvas.width=res;canvas.height=Math.round(res*h/w);
  const c=canvas.getContext('2d');c.scale(res/1000,canvas.height/1000);
  paint(c);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const p=mesh(g,new T.PlaneGeometry(w,h),ink(map),x,y,z);p.rotation.y=yaw;
  return p;
}
function label(c,s,color,x,y,size,w){
  signText(c,s,x,y,size,w,color);
}
function emblem(g,logo,r,x,y,z,angle=0){
  mesh(g,new T.CircleGeometry(r,40),ink(logo),x,y,z).rotation.y=angle;
}
const roofSheets=new Map();
function sheets(color) {
  if(roofSheets.has(color))return roofSheets.get(color);
  const map=canvasMap(T,256,c=>{
    const rnd=randomSource(153);
    for(let i=0;i<16;i++)for(let j=0;j<12;j++){
      const x=i*16,y=j*22;
      const ramp=c.createLinearGradient(x,y,x+16,y);
      for(const [f,v] of [[0,183],[.31,245],[.53,254],[.78,238],[1,189]]){
        const d=Math.floor(v*(.95+rnd()*.05));ramp.addColorStop(f,'rgb('+[d,d,d]+')');
      }
      c.fillStyle=ramp;c.fillRect(x,y,16,22);c.fillStyle='#68594b4f';c.fillRect(x,y+21,16,1);
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;
  const m=skin(color,{map,side:T.DoubleSide,roughness:.75});
  roofSheets.set(color,m);return m;
}
// Hipped red-tile roofs. A shortened ridge leaves the ends of the wings visible.
function roof(g,b,L,D,y,rise,color,hip=true) {
  const a=L/2,d=D/2,peak=a-(hip?Math.min(d*.72,a*.56):0);
  const p=[[-a,0,-d],[-a,0,d],[a,0,d],[a,0,-d],[-peak,rise,0],[peak,rise,0]];
  const xyz=[],uv=[];
  for(const [k,indices] of [[0,[1,2,5,1,5,4]],[0,[3,0,4,3,4,5]],[1,[0,1,4]],[1,[2,3,5]]]){
    if(!hip&&k)continue;
    for(const j of indices){
      const [x,h,z]=p[j];xyz.push(x,h,z);uv.push((k?z:x)/2.88,(k?x:z)/4.1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  mesh(g,geo,sheets(color),0,y,0,true);
  b(peak*2+.12,.16,.25,0,y+rise,0,color);
  b(L,.19,D,0,y-.085,0,color);b(L-.16,.26,D-.16,0,y-.28,0,white);
}
export function courtFloor(){
  const map=canvasMap(T,1024,(c,n)=>{
    c.fillStyle='#145676';c.fillRect(0,0,n,n);
    c.fillStyle='#2a8dba';c.fillRect(36,106,952,812);
    const circle=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()};
    c.strokeStyle='#f8fbff';c.lineWidth=5;
    c.strokeRect(36,106,952,812);c.beginPath();c.moveTo(512,106);c.lineTo(512,918);c.stroke();
    circle(512,512,97);circle(512,512,5);
    for(const side of [0,1]){
      c.save();if(side){c.translate(n,0);c.scale(-1,1)}
      c.beginPath();c.moveTo(36,270);c.bezierCurveTo(258,270,258,754,36,754);
      c.fillStyle='#f1a046';c.fill();c.stroke();circle(166,512,5);c.restore();
    }
  });
  map.anisotropy=8;return skin(0xffffff,{map,emissiveMap:map,emissive:0x6b6b6b});
}
export function goals(b,edge,g,addCol){
  for(const side of [-1,1]){
    const x=side*(edge-1.2);
    for(const post of [-1.5,1.5]){
      for(let i=0;i<8;i++)b(.088,.25,.083,x,.275+i*.25,post,i%2?white:0xd13429);
      b(.05,2,.055,x+side*.86,1.15,post,frame);
      b(.87,.05,.05,x+side*.43,2.15,post,frame);
    }
    for(let i=0;i<12;i++)b(.083,.082,.25,x,2.15,-1.375+i*.25,i%2?0xd13429:white);
    for(let i=0;i<=18;i++)b(.019,2,.019,x+side*.87,1.14,(i-9)/6,frame);
    for(let i=0;i<12;i++)b(.02,.017,3,x+side*.87,.15+i/6,0,frame);
    addCol(g,x+.43*side,0,.49,1.55);
  }
}
function stairs(g,b,addWalk,z,w,d) {
  for(let i=0;i<3;i++){
    const depth=d+i*.37,y=.50-i*.116;
    b(w+i*.22,.14,depth,0,y-.07,z+depth/2,i%2?0x717473:0x969796);
    addWalk(g,0,z+depth/2,(w+i*.22)/2,depth/2,y);
  }
  // Ramp into the interior slab at the threshold.
  addWalk(g,0,z-.45,1.32,.45,.15,.5,'z');
  const slope=mesh(g,new T.PlaneGeometry(2.65,Math.hypot(.9,.35)),skin(floor),0,.325,z-.45);
  slope.rotation.x=-Math.PI/2-Math.atan2(.35,.9);
}
function games(g,x,y,z,pose,small=false) {
  return plate(g,small?.95:1.19,small?1.28:1.19,x,y,z,c=>{
    c.fillStyle='#197fba';c.beginPath();c.moveTo(500,5);c.lineTo(995,500);c.lineTo(500,995);c.lineTo(5,500);if(!small)c.fill();
    const poses=[
      [[415,290],[432,410],[545,558],[336,483],[217,470],[519,329],[570,242],[650,671],[581,814],[417,684],[333,759]],
      [[554,273],[520,391],[459,554],[388,360],[272,264],[646,396],[743,462],[527,681],[680,766],[328,573],[232,479]],
      [[461,276],[490,392],[553,541],[368,410],[261,340],[625,339],[683,231],[404,629],[411,797],[662,617],[749,687]]
    ];
    const p=poses[pose%3],dot=(q,r)=>{c.beginPath();c.arc(...q,r,0,Math.PI*2);c.fill()};
    c.lineCap=c.lineJoin='round';c.fillStyle=c.strokeStyle=small?'#3184af':'#fff';
    dot(p[0],65);dot(pose%3===1?[173,389]:[627,161],46);
    for(const inds of [[1,2],[3,4],[5,6],[7,8],[9,10]]){
      c.beginPath();c.lineWidth=inds[0]===1?96:48;c.moveTo(...p[inds[0]<7?1:2]);
      for(const point of inds)c.lineTo(...p[point]);c.stroke();
    }
  },0,128);
}
function sports({g,L,D,H,addCol,addWalk,logo,batch},b){
  const z=D/2,half=L/2;
  const pale=0xe7ecee,shade=0xa0b5be,vent=0x394f58;
  // Long green shed roof and a high central ventilator, with a gable facing Gate C.
  const slope=Math.atan2(2.65,half+.69);
  for(const side of [-1,1]){
    const length=(half+.69)/Math.cos(slope);
    const sheet=new T.PlaneGeometry(D+1.6,length);
    const uv=sheet.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*12,uv.getY(i)*3.8);
    const m=mesh(g,sheet,sheets(0xa8d4c0),side*(half+.69)/2,H+1.38,0,true);
    m.rotation.order='YXZ';m.rotation.y=Math.PI/2;m.rotation.x=-Math.PI/2+side*slope;
    const tri=new T.Shape();tri.moveTo(-half-.59,0);tri.lineTo(half+.59,0);tri.lineTo(0,2.66);
    mesh(g,new T.ShapeGeometry(tri),skin(pale,{side:T.DoubleSide}),0,H,side*(z+.27));
    b(.34,.63,D+1.72,side*(half+.49),H-.21,0,white);
    for(let i=0;i<7;i++)b(.68,H,.53,side*(half+.05),H/2,-z+i*D/6,pale);
    b(.47,1.9,D,side*(half+.2),H-2.1,0,vent);
    for(let i=0;i<6;i++)b(.29,.115,D+.14,side*(half+.56),H-2.85+i*.29,0,white);
    // Mái đua trắng chạy sát hai cạnh của hồi tam giác.
    mesh(g,new T.BoxGeometry(length,.115,.29),skin(white),side*(half+.69)/2,H+1.34,z+.37).rotation.z=-side*slope;
  }
  for(const x of [-5.82,0,5.82]){
    b(.66,.61,.06,x,H+.65,z+.34,shade);
    for(let j=0;j<5;j++)b(.62,.052,.095,x,H+.425+j*.105,z+.39,white);
    plate(g,5.29,1.065,x,H-.028,z+1.395,c=>{
      c.fillStyle='#f3f2e9';c.fillRect(0,0,1000,1000);
      for(let i=0;i<10;i++)for(let j=0;j<2;j++){
        const u=i*100,v=j*500;
        c.fillStyle='#a9b4b6';c.fillRect(u,v,99,494);
        for(const d of [-1,1]){
          c.fillStyle=d<0?'#dae0de':'#fcfaf2';c.beginPath();c.moveTo(u+50+d*48,v+10);
          c.lineTo(u+50,v+254);c.lineTo(u+50+d*48,v+482);c.fill();
        }
        c.fillStyle='#525e61';c.beginPath();c.moveTo(u+50,v+262);
        c.lineTo(u+92,v+481);c.lineTo(u+8,v+481);c.fill();
      }
    },0,512);
  }
  const upper=new T.Group();g.add(upper);upper.rotation.y=Math.PI/2;
  const rb=batch(upper);
  rb(20,1.18,7.52,0,H+2.45,0,0x628c82);
  roof(upper,rb,20.86,8.34,H+3.08,.58,0xa4d6be);rb.flush();
  b(L+1,.66,1.4,0,H-.2,z+.65,pale);
  b(L,2.02,.46,0,H-1.47,z+.21,white);
  for(let j=-2;j<=2;j++){
    b(5.76,.93,.24,j*6.28,H-1.43,z+.56,vent);
    for(let k=0;k<4;k++)b(5.84,.077,.27,j*6.28,H-1.74+k*.202,z+.71,white);
  }
  b(L+1,.74,1.59,0,7.63,z+.59,pale);
  b(L,1.96,.45,0,6.46,z+.34,0x5e787d);
  for(let k=-25;k<=25;k++)b(.092,1.94,.22,k*.65,6.44,z+.64,frame);
  for(let j=0;j<4;j++)b(L+1,.136,1.26,0,5.5+j*.568,z+.57,white);
  b(L+.75,1.36,1.28,0,4.79,z+.54,pale);
  b(L,4.13,.23,0,2.08,-z-.06,white);
  for(const s of [-1,1]){
    const x=s*11.42;
    b(10.82,4.13,.52,x,2.06,z+.18,white);
    b(10.84,1.04,.09,x,1.34,z+.47,0xbb6042);
    for(let j=0;j<6;j++)b(10.8,.017,.12,x,.88+.18*j,z+.50,0xdfa584);
    for(let j=0;j<10;j++)b(.88,1.14,.09,s*(6.7+j*1.01),2.94,z+.49,0x5e7274);
    b(1.09,7.08,1.14,s*13.17,3.55,z+.7,pale);
    for(let j=0;j<4;j++)games(g,s*(4.96+2.32*j),4.83,z+1.21,j+(s>0?0:1));
    b(4.34,4.04,.22,s*3.83,2.05,z+.04,0xdde3e5);
    b(4.38,.17,.17,s*3.82,1.12,z+.18,0x2180ad);
    for(let k=0;k<4;k++)games(g,s*(2.28+k*.91),1.96,z+.19,k,true);
    b(.63,3.76,.62,s*3.13,2.16,z+3.4,0xad513d);
    b(.77,.43,.78,s*3.13,3.96,z+3.4,0xc16e4c);
    b(.85,.52,.86,s*3.13,.69,z+3.4,0x985339);
    addCol(g,s*3.13,z+3.4,.38,.38);
    b(.2,2.82,.25,s*1.66,1.41,z+.11,black);
  }
  b(3.53,.34,.37,0,2.94,z+.08,black);
  b(7.37,.34,4.72,0,4.14,z+2.32,white);
  b(7.4,.91,.16,0,4.61,z+4.59,0x046faf);
  plate(g,7.42,.91,0,4.61,z+4.69,c=>{
    c.fillStyle='#087fc1';c.fillRect(0,0,1000,1000);label(c,'SÂN FUTSAL','#ffffff',549,535,775,800);
  });
  emblem(g,logo,.396,-3.02,4.61,z+4.71);
  plate(g,5.54,1.06,0,3.39,z+.38,c=>{
    c.fillStyle='#f5f4e8';c.fillRect(0,0,1000,1000);
    c.fillStyle='#244887';c.beginPath();c.moveTo(0,0);c.lineTo(95,0);c.lineTo(217,1000);c.lineTo(0,1000);c.fill();
    label(c,'HỘI THAO SINH VIÊN','#ac2834',585,315,258,765);
    label(c,'NĂM HỌC 2026 – 2027','#b73532',585,680,193,718);
    c.fillStyle='#2b72a6';c.fillRect(0,907,1000,93);
  });
  emblem(g,logo,.39,-2.21,3.39,z+.4);
  [0x24b8ec,0xf8722a,0xff8fa1,0x5fc675,0xe22c23,0xffdf24,0x6743b8].forEach((color,j)=>{
    const x=(j-3)*1.06;
    b(.027,1.93,.027,x,5.96,z+4.34,frame);
    const flag=new T.PlaneGeometry(.34,1.49,4,5),attr=flag.attributes.position;
    for(let i=0;i<attr.count;i++){
      const u=attr.getX(i)+.17,v=attr.getY(i);
      attr.setX(i,u*(.81-.46*v+.17*Math.sin(5*v+j))-.17);
      attr.setZ(i,.34*u*Math.sin(7*u+v*3+j));
    }
    mesh(g,flag,skin(color,{side:T.DoubleSide}),x+.175,6.15,z+4.34);
  });
  stairs(g,b,addWalk,z,11.86,3.91);
}
function railing(b,x,y,z,w){
  b(w,.066,.087,x,y+.96,z,0x6b7880);
  b(w,.07,.075,x,y+.14,z,0x79898d);
  const n=Math.ceil(w/.245);
  for(let i=0;i<=n;i++)b(.032,.85,.04,x+w*(i/n-.5),y+.54,z,0x687a80);
}
function pane(b,x,y,z,w,h,columns=3){
  b(w+.17,h+.16,.12,x,y,z,white);
  b(w,h,.09,x,y,z+.085,0x637f8a);
  b(w,.047,.094,x,y-.24*h,z+.138,frame);
  b(w,.046,.09,x,y+.24*h,z+.138,frame);
  for(let i=1;i<columns;i++)b(.046,h,.09,x+w*(i/columns-.5),y,z+.146,frame);
}
function sideWing({g,L,D,H,addCol,addWalk,o},b){
  const z=D/2,n=o.f,F=H/n;
  roof(g,b,L+1.16,D+1.18,H+.47,2.2,0xdd5641);
  // Small rounded red tiles project over each strip of balcony.
  for(let i=1;i<=n;i++){
    const plane=new T.PlaneGeometry(L+.26,.557),uv=plane.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*L/3.29,uv.getY(j)*.218);
    const strip=mesh(g,plane,sheets(0xc64d3a),0,i*F+.17,z+1.922,true);
    strip.rotation.x=-Math.PI/2+.34;
  }
  // Gallery facing the court and ventilated end walls with tiled brows.
  for(const s of [-1,1]){
    const u=s*L/2;
    for(const v of [-1,1]){
      b(.62,H+.22,2.51,u,H/2,v*(z-1.14),sky);
      b(.08,H,.26,u+s*.35,H/2,v*(z-2.31),cobalt);
    }
    b(.37,H,6.43,u+s*.07,H/2,0,0xb1c9dd);
    for(let f=0;f<n;f++){
      const y=F*f;
      b(.25,2.39,5.94,u+s*.26,y+1.78,0,0x405c74);
      b(.49,.96,6.28,u+s*.27,y+.54,0,white);
      b(.59,.25,6.34,u+s*.31,y+F-.08,0xc4473e);
      for(let j=-10;j<=10;j++)b(.12,.6,.045,u+s*.45,y+1.29,.28*j,frame);
      b(.15,.072,5.87,u+s*.46,y+1.57,0,frame);
      b(.34,.13,6.25,u+s*.29,y+2.98,0,0xd9e4ef);
    }
  }
  for(let j=0;j<=8;j++){
    const x=(j-4)*L/8,lift=j===4?F:0;
    b(.69,H-lift,.69,x,(H+lift)/2,z+1.27,j%3===0?sky:ice);
    b(.54,H,.31,x,H/2,-z-.08,cobalt);
    if(!lift)addCol(g,x,z+1.27,.35,.35);
  }
  for(let i=0;i<n;i++){
    const y=(i+1)*F;
    b(L+.42,.31,2.06,0,y-.12,z+.75,white);
    b(L+.39,.12,.51,0,y+.07,z+1.72,0xb4443e);
    b(L+.25,.24,.57,0,y-.15,-z-.07,white);
    if(i<n-1){
      railing(b,0,y+.1,z+1.45,L-.19);
      addWalk(g,0,z+.82,L/2,.87,y+.08);
    }
    for(let k=-3;k<=3;k++){
      if(!k&&!i)continue;
      const x=k*L/8;
      b(1.46,2.59,.18,x,y-F+1.43,z+.05,white);
      b(1.28,2.45,.12,x,y-F+1.42,z+.17,0x667f87);
      b(.063,2.43,.11,x,y-F+1.42,z+.25,white);
      for(const v of [.77,2,2.35])b(1.34,.045,.146,x,y-F+v,z+.24,white);
    }
  }
}
function lobby({g,L,D,H,addCol,addWalk,logo,o},b){
  const z=D/2,F=H/o.f;
  roof(g,b,L+.74,D+.78,H+.42,1.49,0xd55943);
  // Cobalt portal with tall mullioned windows, end balconies and the school year banner.
  for(const s of [-1,1]){
    b(3.11,H,.37,s*3.02,H*.5,z+.18,sky);
    b(1.01,H,.95,s*4.42,H*.5,z+.54,ice);
    b(.53,H,.84,s*(L/2-.34),H/2,z+.43,sky);
    b(.92,6.64,1.01,s*3.97,3.48,z+3.14,0x779dc6);
    b(.19,6.64,1.28,s*4.32,3.48,z+3.16,0x6a90bc);
    addCol(g,s*3.99,z+3.14,.52,.61);
    for(let i=0;i<5;i++){
      const y=i*F;
      b(3.25,.33,1.46,s*6.41,y+F-.13,z+.69,white);
      b(3.29,.128,.35,s*6.41,y+F+.06,z+1.31,0x964237);
      if(i)railing(b,s*6.4,y+.13,z+1.15,2.84);
    }
    b(.18,2.92,.16,s*1.34,1.49,z+.3,frame);
    b(.77,.11,2.57,s*3.97,6.54,z+1.4,cobalt);
  }
  b(7.99,H-F,.55,0,(H+F)/2,z+.28,0x9bbde1);
  for(let i=1;i<5;i++){
    b(8.34,.27,.86,0,i*F+.03,z+.44,ice);
    for(const x of [-2.59,0,2.59])pane(b,x,i*F+1.72,z+.66,2.02,2.65);
  }
  b(2.83,.46,.29,0,3.03,z+.23,black);
  b(8.91,.4,3.89,0,6.64,z+1.93,white);
  b(9.1,.96,.41,0,6.94,z+3.83,0x315c8d);
  b(9.28,.13,.6,0,7.49,z+3.82,cobalt);
  plate(g,8.97,.94,0,6.94,z+4.044,c=>{
    const tint=c.createLinearGradient(0,0,0,1000);
    tint.addColorStop(0,'#6fbeec');tint.addColorStop(1,'#dfefea');
    c.fillStyle=tint;c.fillRect(0,0,1000,1000);
    c.fillStyle='#306fa9';c.fillRect(257,60,568,346);
    label(c,'CHỦ ĐỀ NĂM HỌC 2025 - 2026','#fff',540,226,252,522);
    label(c,'KỶ CƯƠNG - SÁNG TẠO - ĐỘT PHÁ - PHÁT TRIỂN','#c8192a',542,692,423,883);
  },0,2048);
  emblem(g,logo,.376,-4,6.94,z+4.064);
  b(1.02,.35,.08,1.97,2.33,z+.41,0x2e6596);
  plate(g,.96,.3,1.97,2.33,z+.46,c=>label(c,'H2','#fff',500,525,820,650),0,128);
  // Vending machine sits beside, clear of, the entrance.
  b(1.04,2.16,.87,-2.65,1.58,z+1.05,0xd95e27);
  b(.76,1.4,.081,-2.74,1.79,z+1.5,0x253441);
  for(let i=-2;i<=2;i++)for(let j=0;j<5;j++)
    b(.097,.185,.036,-2.74+.142*i,1.28+.25*j,z+1.555,[0x99deeb,0xffc462,0xf45935,0xa0b772][(i+2+j)%4]);
  b(.42,.16,.09,-2.65,.82,z+1.53,black);
  b(.17,.31,.08,-2.26,1.83,z+1.54,black);
  addCol(g,-2.65,z+1.05,.54,.45);
  // A deep steel-blue porch, two pale stone kick plates and a glazed
  // transom above the door. Keep the centre free for the indoor route.
  for(const sign of [-1,1]){
    const u=sign*3.97;
    b(1.04,.36,1.17,u,.657,z+3.17,0x797b81);
    b(.084,5.683,.095,u+sign*.348,3.684,z+3.688,0x9cbddb);
    b(.139,2.76,.285,sign*1.36,1.825,z+.464,0x54697c);
    b(1.033,.579,.124,sign*1.993,1.539,z+.327,0xe6f1f3);
    for(let v=0;v<5;v++)b(.809,.047,.075,sign*1.993,1.43+v*.063,z+.412,v===0?0xc1532a:0x7b98a3);
    b(.608,5.83,.338,sign*3.63,3.497,z+.409,0x95b8dd);
    for(let i=0;i<5;i++){
      const y=i*F;
      b(.177,F+.038,.111,sign*4.21,y+F/2,z+1.083,0xf0f4f1);
      b(2.93,.092,.125,sign*6.45,y+F-.333,z+1.453,0x91999d);
      b(2.34,.089,.18,sign*6.39,y+F-.32,z+.55,0xf4f6ed);
      if(i>0){
        b(.564,2.413,.135,sign*5.682,y+1.453,z+.258,0x7692a0);
        b(1.464,.109,.15,sign*6.296,y+2.673,z+.22,0xebede9);
      }
    }
  }
  b(2.67,.271,.195,0,3.067,z+.491,0x455260);
  for(const x of [-2.19,0,2.19])b(.214,.056,.267,x,6.4,z+2.394,0xfde2a3);
  b(8.51,.116,.079,0,6.393,z+3.716,0x688fa9);
  // Labels, drink cans, payment pad and a lit merchandising panel.
  plate(g,.79,.224,-2.71,2.5,z+1.573,c=>{
    c.fillStyle='#bb2d16';c.fillRect(0,0,1000,1000);
    label(c,'NƯỚC MÁT','#fffde6',489,551,578,958);
  },0,256);
  for(let j=0;j<5;j++)b(.786,.033,.057,-2.74,1.164+.25*j,z+1.603,frame);
  for(let j=0;j<3;j++)b(.088,.047,.037,-2.26,1.714+.071*j,z+1.602,0x9daeba);
  // Narrow parallel granite strips mark each stair nosing.
  for(let j=0;j<3;j++){
    b(9.33+j*.22,.058,.073,0,.465-.116*j,z+4.276+j*.37,0x414449);
    b(9.32+j*.22,.014,.062,0,.507-.116*j,z+4.228+j*.37,0xd1c7ba);
  }
  stairs(g,b,addWalk,z,9.32,4.28);
}
export function frontage(options){
  const b=options.batch(options.g);
  if(options.o.skin==='court')gardenWing(options,b);
  else if(options.o.skin==='sports')sports(options,b);
  else if(options.o.skin==='hall')lobby(options,b);
  else sideWing(options,b);
  b.flush();
}

// The courtyard side of A4 is open on both levels. The second-floor edge
// continues above the path, so the ground floor stays accessible from A1.
function gardenWing({g,L,D,H,addCol},b) {
  const y=H/2,z=D/2,lip=z+1.87;
  const ochre=0x9c4b36, enamel=0xf8f6ef;
  const cols=8;
  for(let i=0;i<=cols;i++){
    const x=L*(i/cols-.5);
    if(i===cols/2)continue;
    b(.32,H,.36,x,H/2,lip-.2,enamel);
    b(.39,.44,.41,x,.26,lip-.2,0xa18776);
    b(.2,H-.5,.1,x,H/2-.06,lip+.012,ochre);
    addCol(g,x,lip-.2,.2,.22);
  }
  for(const f of [0,1]) {
    const floor=f*y;
    for(let i=0;i<cols;i++){
      const x=L*((i+.5)/cols-.5);
      if(Math.abs(x)>2.25){
        b(.8,2.52,.136,x-1,floor+1.42,z+.062,0x4d433b);
        b(.86,.18,.13,x-1,floor+2.84,z+.073,0x366777);
      }
    }
    b(L+.24,.37,2.16,0,floor+y-.155,z+.86,enamel);
    b(L+.28,.095,.12,0,floor+y-.382,lip+.015,0xaf624a);
    // Sunshades and red masonry piers along the field side.
    b(L+.12,.32,.57,0,floor+y-.19,-z-.215,enamel);
    b(L+.12,.12,.14,0,floor+y-.395,-z-.45,ochre);
    for(let i=0;i<=7;i++)b(.24,y,.19,L*(i/7-.5),floor+y*.5,-z-.082,ochre);
  }
  b(L,.93,.19,0,y+.44,lip-.21,enamel);
  b(L,.1,.22,0,y+.95,lip-.21,0x735c51);
  b(L+.34,.33,D+2.12,0,H+.04,.8,white);
  b(L+.42,.54,.28,0,H+.32,lip+.03,enamel);
  b(2.16,.31,2.58,-L*.5+.79,H+.598,z+.91,enamel);
  b(L+.42,.51,.28,0,H+.32,-z-.18,enamel);
  for(const side of [-1,1])b(.28,.54,D+2.3,side*(L/2+.08),H+.32,.8,enamel);
  // A low red tiled ridge with white coping, as seen above the gallery.
  roof(g,b,L-.22,D+.22,H+.41,1.43,0xc3513d,false);
  for(const side of [-1,1]){
    const cap=new T.Shape();
    cap.moveTo(-z-.14,0);cap.lineTo(0,1.51);cap.lineTo(z+.14,0);cap.closePath();
    const end=mesh(g,new T.ExtrudeGeometry(cap,{depth:.2,bevelEnabled:false}),skin(white),side*(L/2-.08),H+.38,0,true);
    end.rotation.y=side*Math.PI/2;
  }
  // A permanent stone threshold prevents distant views through the door to the lawn.
  b(L-.12,.14,D-.12,0,.062,0,0xe3d7c5);
  // The return runs above the side exit, leaving the whole path free at grade.
  b(9.5,.24,4.3,5.28,y-.17,lip+2.02,enamel);
  b(9.5,.28,4.3,5.28,H-.13,lip+2.02,enamel);
  b(9.56,.16,4.3,5.28,H+.095,lip+2.02,0x858381);
  for(const x of [.7,9.86]){
    b(.22,.87,4.3,x,y+.41,lip+2.02,enamel);
    b(.24,.089,4.3,x,y+.91,lip+2.02,0x435659);
    b(.22,.29,4.3,x,H+.13,lip+2.02,enamel);
  }
  b(2.61,.84,.095,0,3.38,lip+.08,0x286286);
  plate(g,2.53,.82,0,3.38,lip+.139,c=>label(c,'A4','#ffffff',500,517,705,910));
}

// Compass coordinates in the same units as the site plan. Both arcades are
// open at ground level. Every pillar is an individual player obstacle.
export function cloister({scene,X,Z,S,batch,addCol,colliders,reg,pickables}) {
  const nodes=[[1244,557],[1278,557],[1324,519]];
  const plaster=0xf5f3ed,trim=0xa64a39,concrete=0xc8c4b8,rail=0x435659;
  function group(x,z,turn=0){
    const g=new T.Group();g.position.set(X(x),0,Z(z));g.rotation.y=turn;
    g.userData.reg=reg;scene.add(g);pickables.push(g);
    return g;
  }
  const bridge=(a,b)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)/S;
    const g=group((a[0]+b[0])*.5,(a[1]+b[1])*.5,-Math.atan2(dy,dx));
    return [g,batch(g),L];
  };
  {
    const [g,b,L]=bridge(nodes[1],nodes[2]);
    const count=3;
    g.name='Hành lang A4 bên sân trong';
    for(let j=0;j<count;j++){
      const x=-L/2+2.56+(L-7.42)*j/(count-1);
      for(const s of [-1,1]){
        b(.39,8.3,.39,x,4.19,s*1.57,plaster);
        b(.48,.41,.48,x,.338,s*1.57,concrete);
        b(.53,.35,.5,x,3.75,s*1.57,plaster);
        addCol(g,x,s*1.57,.23,.23);
      }
    }
    for(const h of [4.18,8.36]){
      b(L+.35,.31,3.96,0,h-.155,0,plaster);
      for(const s of [-1,1]){
        b(L+.36,.25,.28,0,h-.412,s*1.68,plaster);
        b(L+.37,.076,.11,0,h-.34,s*1.956,concrete);
      }
    }
    for(const s of [-1,1]){
      const len=L-2.16;
      b(len,.87,.18,1.08,4.61,s*1.56,plaster);
      b(len,.086,.24,1.08,5.1,s*1.56,rail);
      b(L+.38,.34,.2,0,8.51,s*1.88,plaster);
    }
    b(L+.12,.18,3.46,-.08,8.48,0,trim);
    b(L+.33,.08,.27,0,8.6,0,0x93362b);
    b.flush();
  }
  // Rounded west landing with an open portico, a white fascia and a recessed
  // curved band of glazing. The flat canopy terminates at the H1 walkway.
  {
    const [a,c]=nodes[1],g=group(a,c),b=batch(g);
    g.name='Góc tròn hành lang A4';
    function disc(r,h,y,color) {
      mesh(g,new T.CylinderGeometry(r,r,h,52),skin(color),0,y,0,true);
    }
    disc(2.7,.45,3.935,plaster);disc(2.64,.1,3.69,concrete);
    disc(2.55,.93,4.61,plaster);disc(2.59,.095,5.09,rail);
    disc(2.21,2.96,6.55,0x385362);disc(2.74,.63,8.34,plaster);
    disc(2.78,.087,8.69,0xd4d2c8);disc(2.51,.11,8.79,0xd6cdbe);
    for(let i=0;i<24;i++){
      const a=2*Math.PI*i/24;
      b(.1,2.97,.1,2.203*Math.cos(a),6.55,2.203*Math.sin(a),plaster);
    }
    for(const ang of [46,137,221,283]){
      const x=Math.cos(ang*Math.PI/180)*2.19,z=Math.sin(ang*Math.PI/180)*2.19;
      b(.43,3.84,.43,x,1.96,z,plaster);
      b(.51,.42,.52,x,.327,z,concrete);addCol(g,x,z,.25,.25);
    }
    // White outer shell faces the quad. Inset glazing faces the field.
    mesh(g,new T.CylinderGeometry(2.585,2.585,3.58,36,1,true,-1.34,2.15),skin(plaster,{side:T.DoubleSide}),0,6.19,0,true);
    // The curved outer wall is interrupted on the walkway side.
    const start=-.88,arc=1.76,r=2.38;
    mesh(g,new T.CylinderGeometry(r,r,3.64,28,1,true,start,arc),skin(plaster,{side:T.DoubleSide}),0,1.91,0,true);
    for(let j=0;j<10;j++){
      const a=start+arc*(j+.5)/10;
      colliders.push({x:X(nodes[1][0])+Math.sin(a)*r,z:Z(nodes[1][1])+Math.cos(a)*r,r:a,hw:.279,hd:.088});
    }
    b.flush();
  }
  {
    const [g,b,L]=bridge(nodes[0],nodes[1]);
    g.name='Mái che lối đi cạnh H1';
    b(L,.19,3.16,0,3.54,0,0x91aca6);
    for(const s of [-1,1]){
      b(L,.23,.105,0,3.43,s*1.57,plaster);
      const x=-L/2+1.5;
      b(.18,3.4,.18,x,1.77,s*1.43,rail);
      addCol(g,x,s*1.43,.11,.11);
    }
    for(let i=0;i<9;i++)b(.047,.06,3.1,(-.5+i/9)*L,3.655,0,0xb6cec7);
    b.flush();
  }
  return nodes;
}
