// H3. The tower's local +Z faces Hồ Con Rùa, -X faces the football pitch.
// Measured proportions are estimates from the facade and side views. All dimensions are in metres.
import * as T from 'three';
import {instances} from './garden-utils.js';
import {glyphs} from './kv-letters.js';
export const plan={
  GF:5,FH:4.25,N:8,H:39,TH:42.54,D:25,F:12.5,RE:4.15,
  // TF is the projecting stair tower, BF the end of its perpendicular galleries.
  TF:21.08,BF:18.82,xL:-18.06,xR:18.35,GX:-11.09,TX1:-8.52,BX1:-6.71,LX0:1.26,LX1:8.38,
  LB0:-6.71,LB1:10.59,LZ0:2.55,DC:2.21,PZ:9.13,
  planting:[-3.59,6.62],landing:[2.125,10.525],stairs:[[-6.82,3.16],[1.515,6.86],[10.42,4.34]]
};
const porcelain=0xf8fbff,edge=0xfdfdfc,rail=0x293643,alum=0xb0bcc3,stone=0xcccfd4,bronze=0x925450;
const PI=Math.PI;
function attach(g,geo,mat,x,y,z,shadow=false){
  const m=new T.Mesh(geo,mat); m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;
  m.userData.noGround=true;g.add(m);return m;
}
// Font outlines, including Vietnamese diacritics, allow the roof lettering to
// keep real side faces and a coloured front even at grazing view angles.
export function signGeometry(text,width,height,depth,tracking) {
  let pen=0; const shapes=[];
  for(const ch of text.normalize('NFC')){
    const [advance,segments]=glyphs[ch];
    const outline=new T.ShapePath();
    for(const [command,...pts] of segments){
      for(let i=0;i<pts.length;i+=2)pts[i]+=pen;
      outline[command](...pts);
    }
    if(segments.length)shapes.push(...outline.toShapes(false));
    pen+=advance+tracking+(ch===' '?86:0);
  }
  const geo=new T.ExtrudeGeometry(shapes,{depth,bevelEnabled:false,curveSegments:5});
  geo.computeBoundingBox();
  const size=geo.boundingBox.getSize(new T.Vector3());
  geo.center().scale(width/size.x,height/size.y,1);
  // Separate the white backs of the channel letters into one draw call.
  const colors=[],pos=geo.attributes.position,norm=geo.attributes.normal;
  const red=new T.Color(0xcd1125),side=new T.Color(0xf2ebe1),back=new T.Color(0x938c89);
  for(let i=0;i<pos.count;i++){
    const c=norm.getZ(i)>.7?red:norm.getZ(i)<-.7?back:side;
    colors.push(c.r,c.g,c.b);
  }
  geo.clearGroups();geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));return geo;
}
function print(g,w,h,x,y,z,draw,n=512){
  const c=document.createElement('canvas');c.width=n;c.height=Math.round(n*h/w);
  const ctx=c.getContext('2d');ctx.scale(n/1000,c.height/1000);draw(ctx);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return attach(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}),x,y,z);
}
function levelBadge(c,n){
  const g=c.createLinearGradient(0,0,1000,800);g.addColorStop(0,'#5bc9ef');g.addColorStop(1,'#14a6dc');
  c.fillStyle=g;c.fillRect(0,0,1000,1000);
  c.beginPath();c.ellipse(500,482,198,346,0,0,PI*2);c.fillStyle='#256eba';c.fill();c.strokeStyle='#fff';c.lineWidth=17;c.stroke();
  c.fillStyle='#fff';c.textAlign='center';c.font='800 527px "Be Vietnam Pro",sans-serif';c.fillText(n,500,664,250);
}
function display(c){
  // A distinct cyan display under the fifth open bay in the aerial view.
  const sky=c.createLinearGradient(0,0,810,1000);
  sky.addColorStop(0,'#0090ed');sky.addColorStop(.54,'#22dcfa');sky.addColorStop(1,'#0078d7');
  c.fillStyle=sky;c.fillRect(0,0,1000,1000);
  for(let i=0;i<6;i++){
    c.strokeStyle='#a0f8ff60';c.lineWidth=8;
    c.beginPath();c.ellipse(220,940+i*32,1120,394,.35,0,Math.PI*2);c.stroke();
  }
  c.textAlign='center';c.fillStyle='#0877c5';c.font='bold 115px "Be Vietnam Pro",sans-serif';c.fillText('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',500,315,795);
  c.font='bold 139px "Be Vietnam Pro",sans-serif';c.fillStyle='#dcf8ff';c.fillText('NHÀ KHÁT VỌNG',500,587,777);
  for(let i=1;i<112;i++){c.fillStyle='#043e9352';c.fillRect(0,9*i,1000,2)}
}
function signage(h,logo,b,beam){
  const {H,TH,F,TF}=plan;
  const face=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const wing=signGeometry('NHÀ KHÁT VỌNG',6.15,1.012,.088,23);
  attach(h,wing,face,-14.44,TH-.93,TF+.096,true).name='NHÀ KHÁT VỌNG';
  const title=signGeometry('ĐẠI HỌC ĐỒNG THÁP',24.94,3.56,.21,18);
  const enamel=new T.MeshBasicMaterial({color:0xfffcf3});
  const cap=[],pos=title.attributes.position,normal=title.attributes.normal;
  for(let i=0;i<pos.count;i++)if(normal.getZ(i)>.7)cap.push(pos.getX(i),pos.getY(i),pos.getZ(i));
  const facePlate=new T.BufferGeometry();
  facePlate.setAttribute('position',new T.Float32BufferAttribute(cap,3));
  for(const s of [1,-1]){
    const offset=s<0?-8.86:0;
    const sign=attach(h,title,face,5.99+offset,TH+2.28,s*(F-.33),true);
    sign.name='ĐẠI HỌC ĐỒNG THÁP · Khát Vọng';if(s<0)sign.rotation.y=PI;
    // White rim, as on the close-up of the sign against the sky.
    const outline=new T.InstancedMesh(facePlate,enamel,8);
    for(let k=0;k<8;k++){
      const a=PI*k*.25;
      outline.setMatrixAt(k,new T.Matrix4().makeTranslation(.118*Math.cos(a),.118*Math.sin(a),-.055));
    }
    sign.add(outline);
    const z=s*(F-.79);
    for(const y of [TH+1.38,TH+2.89])b(6.02+offset,y,z,24.21,.042,.049,0x969897);
    for(let j=0;j<16;j++){
      const x=-5.64+offset+j*1.558;
      b(x,(H+TH+2.9)/2,z,.051,TH+2.9-H,.05,0xa0acaf);
      beam(x,H+.12,z-s*1.86,x,TH+2.4,z,.039,0x96a4a4);
    }
  }
  const u=-14.26,y=TH+2.64,z=TF-.29;
  const support=new T.Group();h.add(support);support.position.set(u,y,z);support.rotation.y=.035;
  const rim=attach(support,new T.CylinderGeometry(2.768,2.768,.227,80),new T.MeshStandardMaterial({color:0xedf1f5}),0,0,0,true);
  rim.rotation.x=PI/2;
  const coat=new T.MeshBasicMaterial({map:logo,toneMapped:false});
  for(const s of [1,-1]){
    const badge=attach(support,new T.CircleGeometry(2.719,80),coat,0,0,s*.127);
    badge.name='Huy hiệu ĐThU · Khát Vọng';badge.rotation.y=s>0?0:PI;
    beam(u+s*1.12,TH+3.2,z-.16,u+s*2.33,H+.07,z-3.75,.09,alum);
    beam(u+s*.95,TH+2,z-.16,u+s*2.21,TH,z-.21,.073,alum);
    b(u+s*.77,TH+.6,z-.22,.078,1.21,.088,alum);
  }
}
export function makeTower(h,logo,winMats){
  const {GF,FH,N,H,TH,F,RE,xL,xR,TX1,GX,BX1,LX0,LX1,LB0,LB1,DC,LZ0,PZ,planting,TF,BF,landing}=plan;
  const box=new T.BoxGeometry(),plaster=new T.MeshStandardMaterial({roughness:.83,color:new T.Color(1.09,1.12,1.16)});
  const bgroup=(m,name,cast=true)=>instances(T,h,box,m,{name,cast});
  const shell=bgroup(plaster,'H3 · kết cấu');
  const details=bgroup(new T.MeshStandardMaterial({roughness:.73}),'H3 · kiến trúc',false);
  // The top of each pane sits in the shade of its brow. A common texture
  // softens the change from sky to reflected treetops without new draw calls.
  const pane=document.createElement('canvas');pane.width=pane.height=128;
  const p=pane.getContext('2d'),reflection=p.createLinearGradient(0,0,0,128);
  for(const [t,c] of [[0,'#677385'],[.19,'#adbdd2'],[.28,'#e5f3fe'],[.62,'#fdffff'],[.75,'#b3cec5'],[1,'#879d96']])reflection.addColorStop(t,c);
  p.fillStyle=reflection;p.fillRect(0,0,128,128);
  for(let i=0;i<13;i++){p.fillStyle='#1b465d42';p.beginPath();p.ellipse(i*11,135,14,24+11*Math.cos(i*5.9),0,0,PI*2);p.fill()}
  p.fillStyle='#ffffff37';p.fillRect(6,0,13,128);p.fillRect(22,0,3,128);
  const tint=new T.CanvasTexture(pane);tint.colorSpace=T.SRGBColorSpace;
  const glass=new T.MeshStandardMaterial({map:tint,roughness:.26,metalness:.085,emissive:0xffcf90,emissiveIntensity:0});
  winMats.push(glass);
  const glazing=bgroup(glass,'H3 · cửa sổ',false);
  const glaze=bgroup(new T.MeshStandardMaterial({transparent:true,depthWrite:false,opacity:.55,roughness:.24,metalness:.12}),'H3 · kính sảnh',false);
  const b=(x,y,z,w,t,d,c=porcelain)=>shell(x,y,z,w,t,d,0,c);
  const trim=(x,y,z,w,t,d,c=edge)=>details(x,y,z,w,t,d,0,c);
  function beam(x,y,z,X,Y,Z,r,c){
    const dir=new T.Vector3(X-x,Y-y,Z-z),len=dir.length();
    details((x+X)/2,(y+Y)/2,(z+Z)/2,r,len,r,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()),c);
  }
  function wall(a,bx,bottom,top,back,front,c){
    b((a+bx)/2,(bottom+top)/2,(back+front)/2,bx-a,top-bottom,front-back,c);
  }
  function rails(x,width,y,z,spacing=.17,ht=.92,col=rail){
    const n=Math.ceil(width/spacing);
    trim(x,y+ht,z,width,.067,.063,col);trim(x,y+.07,z,width,.046,.052,col);
    for(let i=0;i<=n;i++)trim(x-width/2+i*width/n,y+ht/2,z,i%6?.03:.051,ht,.044,col);
  }
  const mug=0x87939a,blue=[0x557491,0x678eab,0x385675,0x566c8c,0x839db7,0x3b516b];
  function windowZ(x,y,z,w,d,facing=1,seed=1){
    const panes=w>1.91?3:2;
    trim(x,y,z+.03*facing,w+.18,d+.19,.082,0xdce4eb);
    trim(x,y,z+.08*facing,w+.045,d+.045,.061,0x293645);
    for(let i=0;i<panes;i++){
      const px=x-w/2+(i+.5)*w/panes;
      glazing(px,y,z+.126*facing,w/panes-.039,d-.052,.038,0,blue[(i+seed)%blue.length]);
      if(i)trim(px-w/panes/2,y,z+.16*facing,.042,d,.045,mug);
    }
    trim(x,y+d*.247,z+.16*facing,w,.042,.043,mug);
    trim(x,y-d/2-.04,z+.13*facing,w+.18,.086,.236,edge);
    trim(x,y+d/2+.047,z+.158*facing,w+.25,.095,.325,edge);
  }
  // A continuous structural core plus an independent layer of solid piers.
  // The narrow stair apertures and the two larger bays are voids in this layer.
  const back=F-RE,cs=(GX+BX1)/2,lw=LX1-LX0,lc=(LX0+LX1)/2;
  // Each stair opening has a reveal, jambs and rails set behind the wall face.
  // The two floor stacks share the same levels but not the same facade plane.
  const wells=[[-11.06,-9.64,TF],[9.04,10.59,F]];
  // The end wall wraps across the end of the gallery. Its stairwell is
  // separated from the classrooms by a roof terrace, not a solid penthouse.
  wall(xL,GX,0,H,-F,BF);
  wall(xL,wells[0][0],0,TH,BF,TF);
  wall(wells[0][1],TX1,0,TH,BF,TF);
  wall(GX,xR,GF,H,-F,back);
  wall(GX,LB0,0,GF,-F,back);
  wall(xL,xL+.33,H,TH,F-.22,BF);
  wall(xL+.33,GX,H,H+.13,F-.23,BF);
  wall(GX-.24,GX,H,TH,F-.23,BF);
  sideRail(xL+.22,F-1.82,BF,H+.11,.167,rail);
  rails((xL+GX)*.5,GX-xL,H+.12,F-.21,.161,1.19,rail);
  wall(LB1,xR,0,GF,-F,F);
  wall(LB0,LB1,0,GF,-F,LZ0);
  wall(BX1,LX0,GF,TH,back,F);
  wall(LX1,wells[1][0],GF,TH,back,F);
  wall(wells[1][1],xR,GF,TH,back,F);
  // The rooftop has an open slot through the parapet over the large galleries.
  wall(LX0,LX1,GF+7*FH-.12,H+1.14,back,F);
  wall(LX0,LX1,TH-.38,TH,F-.42,F);
  b(lc,H+2.18,F-.13,.16,2.15,.22);
  rails(lc,lw,H+1.13,F-.31,1.85,1.045,0x8697a6);
  wall(wells[0][0],wells[0][1],0,GF,BF,TF);
  for(const [a,r,z] of wells){
    const x=(a+r)/2,w=r-a;
    wall(a,r,GF,TH,z===TF?BF:back,z-1.29,0x696a6e);
    for(let i=0;i<=8;i++){
      const y=GF+i*FH,top=i===8,bottom=y+(top?1.13:.491);
      const end=top?TH-.46:y+FH-.34;
      wall(a,r,y-.34,bottom,z-1.29,z);
      trim(x,y+1.72,z-1.222,w-.05,3.1,.074,0x6c6d70);
      if(!top){
        trim(x+.142,y+1.57,z-1.143,w*.54,2.25,.08,0x555a5c);
        trim(x+.141,y+1.54,z-1.067,w*.491,2.17,.05,0x929088);
        trim(x+.174,y+2.05,z-1.019,.22,.69,.04,0x333844);
        beam(a+.07,bottom+.15,z-.61,r-.08,bottom+1.64,z-.91,.056,0xb3b8b8);
      }
      if(!top&&i%2===0)print(h,w+.025,.94,x,y+.38,z+.032,c=>levelBadge(c,i+2),128);
      rails(x,w-.04,bottom,z-.38,.236,1.019,0x878982);
      trim(x,end-.054,z-.632,w-.026,.107,1.19,0xb9b6ae);
    }
    wall(a,r,TH-.46,TH,z-1.29,z);
  }
  // Dark side rails return along the inset corridor between the two volumes.
  function sideRail(x,z1,z2,y,spacing,col){
    const steps=Math.ceil((z2-z1)/spacing);
    for(const level of [.07,1.02])trim(x,y+level,(z1+z2)/2,.06,.059,z2-z1,col);
    for(let a=0;a<=steps;a++)trim(x,y+.52,z1+(z2-z1)*a/steps,.049,1,.047,col);
  }
  // Each slab joins the wider hall to the narrower tip in one continuous
  // edge. Reuse a trapezoidal prism for all eight levels and the roof.
  const depth=BF-F,delta=TX1-BX1,side=Math.hypot(depth,delta);
  const deckGeo=new T.BoxGeometry(),v=deckGeo.attributes.position;
  for(let i=0;i<v.count;i++){
    const end=v.getZ(i)>0;
    v.setX(i,v.getX(i)<0?GX:end?TX1:BX1);
    v.setZ(i,end?BF:F);
  }
  deckGeo.computeVertexNormals();
  const deck=instances(T,h,deckGeo,plaster,{cast:true,name:'H3 · hành lang cánh trái'});
  for(let j=0;j<=N;j++){
    const y=GF+j*FH,yc=y+2.10,w=BX1-GX,ry=y+.157;
    b(cs,y-.246,(back+F)/2,w,.806,F-back,edge);
    deck(0,y-.246,0,1,.806,1,0,edge);
    // Shaded floor and soffit stay dark even with mobile shadows disabled.
    deck(0,y+.163,0,1,.012,1,0,j===N?0xb2afb5:0x5c6070);
    deck(0,y-.655,0,1,.014,1,0,0x777988);
    trim(cs,y+.165,(back+F)/2,w,.017,F-back,0x5b5d6d);
    // Only the inward face has a railing. The short end terminates
    // inside the white stair tower, behind the narrow vertical openings.
    const line=(t,inset=.088)=>[BX1+delta*t-inset,F+t*depth];
    for(const h of [.061,.967,1.032]){
      const [a,z]=line(0),[r,q]=line(1);
      beam(a,ry+h,z,r,ry+h,q,.057,0x212434);
    }
    for(let k=0;k<=61;k++){
      const [x,z]=line(k/61);
      trim(x,ry+.525,z,.048,1.023,.047,0x212434);
    }
    if(j===N){
      trim(cs,H+1.9,F-.081,w,3.39,.139,0x636a77);
      deck(0,TH-.154,0,1,.308,1,0,edge);
      b(cs,TH-.15,(back+F)/2,w,.301,F-back);
      const [a,z]=line(0,.069),[r,q]=line(1,.069);
      shell((a+r)/2,TH-.49,(q+z)/2,.15,.795,side,Math.atan2(delta,depth),porcelain);
      trim((a+r)/2,TH-1.82,(q+z)/2,.145,2.73,.156);
      break;
    }
    trim(GX+.02,y+1.877,(back+BF)/2,.042,3.45,BF-back,0x555962);
    trim(cs,y+1.84,back+.048,w,3.45,.093,0x585c64);
    trim(cs+.37,y+1.49,back+.123,1.15,2.66,.069,0x272936);
    trim((GX+TX1)/2,y+1.875,BF-.028,TX1-GX,3.43,.063,0x565966);
    trim(GX+.058,y+1.54,13.46,.084,2.737,1.51,0x292934);
    trim(GX+.059,y+1.65,17.53,.098,2.86,1.305,0x393640);
    trim(GX+.164,y+1.094,15.53,.239,.866,.487,0xaa2721);
    trim(GX+.288,y+1.138,15.53,.03,.426,.298,0x76272a);
    for(const z of [F+.56,BF-.71])trim(GX+1.19,y+3.49,z,2.35,.087,.09,0x942d24);
    trim(GX+.46,y+3.48,(BF+back)/2,.098,.108,BF-back-.02,0x922e27);
    for(const z of [F+.98,BF-1.54])trim(GX+1.28,y+3.553,z,.221,.075,.82,0xd9d1ba);
    // Paired openings share a head and sill with a wide white mullion.
    b(-2.05,yc+.92,F+.124,4.48,.136,.373,edge);
    b(-2.05,yc-.929,F+.15,4.48,.124,.41,edge);
    trim(-2.05,yc+.79,F+.052,4.33,.164,.11,0x44484f);
    windowZ(-3.39,yc,F,1.31,1.61,1,j+3);
    windowZ(-.934,yc,F,1.91,1.61,1,j+1);
    if(j===7){
      windowZ(2.99,yc,F,1.409,1.634,1,2);windowZ(6.62,yc,F,1.422,1.634,1,1);
      continue;
    }
    if(j===1){
      wall(LX0,LX1,y-.34,y+FH+.33,back,F);
      trim(lc,y+2.09,F+.038,6.07,2.79,.09,0x344451);
      print(h,5.91,2.61,lc,y+2.09,F+.115,display,1024).name='Màn hình LED · tầng 3';
      continue;
    }
    // Open loggias above the entrance. The wall at the back has
    // doors and lights. The front remains open all the way to the railing.
    b(lc,y-.01,F-RE/2,lw,.796,RE,edge);
    trim(lc,y+.402,F-RE/2,lw-.044,.04,RE-.09,0x8c8785);
    trim(lc,y+.445,back+.24,lw,.149,.267,0x9d4037);
    trim(lc,y+2.096,back+.05,lw,FH-.37,.101,j>=5?0x60616a:0x797780);
    trim(lc,y+3.82,F-RE/2,lw-.045,.072,RE-.12,0x858692);
    trim(LX0+.023,y+2.09,F-RE/2,.052,3.59,RE-.04,0x9696a2);
    trim(LX1-.023,y+2.09,F-RE/2,.052,3.59,RE-.04,0xb8b7b7);
    trim(LX0+.06,y+1.75,back+1.74,.12,2.77,2.37,0x262937);
    trim(LX1-.076,y+1.71,back+1.796,.15,2.685,1.261,0x4c4950);
    trim(LX0+.09,y+1.75,back+1.74,.11,2.77,.08,0xbbbfc0);
    if(j>=5||j<2){
      for(const x of j===6?[LX0+.74,lc]:[LX0+1.19,LX1-1.59]){
        trim(x,y+1.71,back+.152,1.04,2.57,.104,0x363540);
        trim(x,y+1.73,back+.23,.83,2.434,.062,0x504d51);
        trim(x+.146,y+2.14,back+.289,.221,.816,.063,0xa4a19b);
      }
    }
    const z0=F-.738;
    rails(lc,lw-.11,y+.43,z0,1.98,1.033,0x30313c);
    sideRail(LX0+.076,back+.109,z0,y+.43,.166,0x242837);
    sideRail(LX1-.078,back+.109,z0,y+.43,.166,0x282937);
    trim(lc,y+3.702,back+.37,lw-.03,.113,.125,0x9f4634);
    trim(lc,y+.71,back+.156,lw,.649,.142,0xc5bab2);
    for(let i=0;i<4;i++)for(let k=0;k<2;k++){
      trim(LX0+1.03+i*1.66,y+3.769,F-.915-k*2.26,.162,.058,.163,0x525451);
    }
  }
  // The pitch facade has a narrow bay at either end of three wide ones.
  // Deep white brows sit above the blue-grey spandrel panels.
  for(const s of [-1,1]){
    const X=s<0?xL:xR;
    for(let i=0;i<9;i++){
      const yc=i?GF+(i-1)*FH+2.29:2.96;
      for(const [k,z] of (s<0?[-10.39,-5.68,-1.08,3.56,8.14]:[-10.74,-7.13,-3.14,.86,4.33]).entries()){
        const w=(k===0||k===4)?1.21:2.24,ht=1.58;
        const panel=i===0?2.11:2.58;
        trim(X+s*.048,yc-.81-panel/2,z,.072,panel,w+.02,0xc6d9f3);
        trim(X+s*.073,yc,z,.074,ht+.155,w+.136,0x62717d);
        trim(X+s*.115,yc,z,.058,ht+.03,w,0x263847);
        const n=w<1.4?2:3;
        for(let j=0;j<n;j++){
          const u=z+w*((j+.5)/n-.5);
          glazing(X+s*.146,yc,u,.031,ht-.09,w/n-.049,0,blue[(i*3+k+j)%6]);
          if(j)trim(X+s*.172,yc,u-w/n/2,.044,ht,.045,0x93a0a4);
        }
        trim(X+s*.169,yc+.468,z,.052,.04,w,0x8c969f);
        b(X+s*.32,yc+.891,z,.664,.108,w+.4,edge);
        b(X+s*.176,yc-.84,z,.376,.097,w+.34,edge);
        trim(X+s*.117,yc+.744,z,.204,.128,w+.116,0x65717d);
        if(i&&k%2===1)trim(X+s*.093,yc-3.016,z,.012,.013,w,0x99a8ba);
      }
      for(const z of (s<0?[11.7,14.01,19.25]:[6.59,8.425,11.26])){
        const w=z>(s<0?17:10)?.69:1.08;
        trim(X+s*.048,yc,z,.051,.52,w,0x35414a);
        for(let j=0;j<4;j++)trim(X+s*.093,yc-.169+.113*j,z,.06,.037,w-.093,0x86969a);
      }
      // Large-format facade panel joints are deliberately shallow.
      trim(X+s*.018,yc-1.4,0,.02,.012,F*2-.16,0xc8d0d4);
    }
    for(let k=0;k<16;k++)trim(X+s*.016,19.51,-11.52+k*1.546,.027,38.98,.01,0xcad0d4);
    for(let k=0;k<=8;k++){
      const z=-F+.11+k*(2*F-.22)/8;
      b(X-s*.12,H+.792,z,.25,1.585,.21,edge);
    }
    for(let i=0;i<3;i++)trim(X-s*.11,H+.5*(i+1),.03,.057,.053,24.78,rail);
    for(let j=0;j<146;j++)trim(X-s*.12,H+.735,-12.31+j*.17,.026,1.455,.029,rail);
  }
  // Rear elevation retained as an estimate, with service units on this side.
  for(let i=1;i<=8;i++){
    const y=GF+(i-1)*FH+2.36;
    for(let n=0;n<10;n++)windowZ(-16.43+n*3.67,y,-F,1.59,1.52,-1,n+1);
    for(const x of [-14.7,0,14.7]){
      b(x,y-.51,-F-.305,1.04,.642,.57,0xd8dbdf);
      for(let k=-2;k<=2;k++)trim(x,y-.51+.086*k,-F-.609,.82,.032,.069,0xa4acb0);
    }
  }
  b(0,H+.024,-1.64,35.81,.05,21.62,0xd58d8b);
  for(let i=-8;i<=8;i++) trim(i*2,H+.055,-1.64,.016,.013,21.58,0xb57370);
  for(let i=0;i<10;i++) trim(0,H+.055,-11.42+2.1*i,35.81,.013,.018,0xb57370);
  // Thin returns extending from the parapet along the roof opening.
  for(let i=0;i<2;i++){
    const x=LX0+i*(LX1-LX0);
    b(x,H+.84,F-2.09,.141,1.69,4.18);
    sideRail(x,F-4.18,F,H+1.68,.19,alum);
  }
  b(0,H+.39,-F+.124,36.23,.78,.25);
  rails(0,36.14,H+.78,-F+.104,.164,.771);


  for(const x of [-15.97,-1.61]){
    b(x,H+.831,-7.4,3.3,1.67,5.64,0xe4e3dd);
    trim(x,H+1.716,-7.4,3.575,.128,5.96,0xc0c7c6);
    for(let k=0;k<9;k++)trim(x,H+.587+k*.106,-4.511,1.975,.072,.128,0x88999b);
  }
  signage(h,logo,b,beam);
  // Recessed glazed lobby and a floating, cable-stayed canopy.
  b((LB1+LB0)/2,4.837,F-.23,LB1-LB0,.327,.46,0xededec);
  for(const x of [LB0+.2,LB0+3.84,DC-1.765,DC+1.765,LB1-.26]){
    b(x,2.57,F-.19,.34,4.35,.53,edge);
    trim(x,.94,F+.081,.36,.666,.06,stone);
  }
  for(const [a,r] of [[LB0,DC-1.6],[DC+1.6,LB1]]){
    glaze((a+r)/2,2.63,F-.153,r-a,4.04,.059,0x243845);
    const n=Math.ceil((r-a)/1.45);
    for(let k=0;k<=n;k++)trim(a+k*(r-a)/n,2.64,F-.114,.058,4.07,.091,0x364f5e);
    for(const y of [.68,1.74,3.73,4.57])trim((a+r)/2,y,F-.107,r-a,.042,.081,0x486275);
  }
  trim(DC,4.092,F-.15,3.19,.79,.105,0x364e5c);
  for(let j=0;j<5;j++)trim(DC+(j-2)*.739,4.5,F-.045,.255,.064,.085,alum);
  // A solid return encloses the lift lobby below the first crossover.
  wall(GX,LB0+.01,0,GF-.53,back,F-.11,0x959497);
  trim((GX+LB0)/2,2.37,F-.076,2.3,3.54,.091,0x313947);
  trim((GX+LB0)/2,2.37,F-.023,.075,3.54,.083,0x92969b);
  // Open steel grid suspended from two pairs of tie rods.
  const w=19.1,center=2.46,start=center-w/2,roofY=4.12,length=3.65;
  for(let k=0;k<=6;k++){
    const x=start+k*w/6;
    b(x,roofY,F+length/2,.161,.19,length,0x4b5059);
    if(k===1||k===3){
      for(const d of [-1.24,1.24])beam(x,roofY+2.42,F+.075,x+d,roofY+.1,F+length,.042,0x474855);
      trim(x,roofY+2.42,F+.066,.27,.34,.192,0x434552);
    }
  }
  for(let i=0;i<5;i++)b(center,roofY,F+.08+(length-.08)*i/4,w+.11,.18,.12,0x484952);
  trim(center,roofY-.124,F+length,w,.087,.155,0x343744);
  for(let n=0;n<6;n++)for(const d of [0,1]){
    const z=F+.08+(length-.08)*(.25+.5*d);
    glaze(start+(n+.5)*w/6,roofY+.111,z,w/6-.14,.035,(length-.08)*.5-.1,0x607d86);
  }
  const front=F+PZ;
  b(landing[0],.3,F+PZ*.5,landing[1]*2,.6,PZ,0xcdd0d1);
  for(let i=1;i<22;i++)trim(landing[0]-landing[1]+i*.975,.603,F+PZ*.5,.011,.008,PZ,0xb1b5be);
  for(let i=1;i<10;i++)trim(landing[0],.604,F+i*.97,landing[1]*2,.009,.012,0xb1b5be);
  for(let i=0;i<3;i++){
    const y=.6-i*.16,z=front+i*.405+.203;
    for(const [x,width] of plan.stairs){
      b(x,y-.081,z,width,.162,.407,x===1.515?stone:0x40404b);
      trim(x,y-.01,z+.186,width,.023,.044,0x93969b);
    }
  }
  for(const x of planting){
    const z=front-1.694;
    b(x,.81,z,2.96,.441,3.066,edge);
    b(x,1.038,z,3.024,.081,3.09,0xbbbec3);
    b(x,1.082,z,2.65,.054,2.81,0x765a42);
    b(x,2.28,z,.16,2.49,.175,0x836b4c);
    for(const side of [-1,1])beam(x,2.01,z,x+.665*side,3.37,z+.104,.083,0x7c684e);
  }
  for(const [x,z] of [[xL+.53,TF],[xR-1.5,F]]){
    trim(x,9.07,z+.094,.323,.293,.206,0x30333b);
    trim(x,9.06,z+.206,.213,.13,.034,0xc6c8c1);
  }
  softShading(h);
  for(const group of [shell,details,glazing,glaze,deck])group.finish();
}

// One transparent batch for contact shadows across the landing, the recessed
// corridor ceilings and the paving. It also works in the low graphics preset.
function softShading(h){
  const {F,PZ,planting,GF,FH}=plan;
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'rgba(14,24,40,.42)');r.addColorStop(.6,'rgba(21,32,43,.23)');r.addColorStop(1,'rgba(31,48,52,0)');
  g.fillStyle=r;g.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const soft=instances(T,h,new T.PlaneGeometry(),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),{name:'H3 · bóng tiếp xúc'});
  const spot=(x,y,z,w,d)=>soft(x,y,z,w,d,1,0,0xffffff,-PI/2);
  for(const x of planting)spot(x,.621,F+PZ-1.68,5.17,4.15);
  for(const x of [-4.1,2.5,8])spot(x,.613,F-.28,13.73,10.32);
  for(let i=0;i<8;i++){
    const y=GF+i*FH;
    soft(-8.74,y+3.41,F-3.91,3.39,3.67,1);
    if(i!==7&&i!==1)soft(4.83,y+3.59,F-3.839,10.7,3.31,1);
  }
  soft.finish();
}
