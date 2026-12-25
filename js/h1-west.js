import {courtyardGlass} from './environment/finishes.js';
import * as T from 'three';
import {batches,attach,map,face,disc,letter,spot,star,plank,badge,slab,pi} from './court-craft.js';
const porcelain=0xeaf2f4,slate=0x192a31,alum=0xbdcdd0,azure=0x759cc1,sky=0xa8c7e0;
const navy='#1b4374',red='#bf2438';

// H1: west elevation in the axes of the original lobby. The doors are kept
// open at u=0 and u=10.5. The fifth strip under the soffit is ventilation.
export function studentOffice(root,logo){
 const g=new T.Group();g.name='H1 · Sảnh phía vườn sen';root.add(g);
 const {box,ball,rod,batch,finish}=batches(g);
 const windowPane=batch(new T.BoxGeometry(),courtyardGlass(),false);
 // Full-height panes either side of the centre doors, and a narrow lintel.
 box(0,4.181,12.904,13.687,.51,.19,0,0x1a3038);
 for(const side of [-1,1]){
  box(4.82*side,2.18,12.721,.173,3.649,.21,0,alum);
  box(3.26*side,3.776,12.806,3.1,.116,.13,0,alum);
  box(1.744*side,2.08,12.813,.092,3.467,.131,0,alum);
  box(3.238*side,2.07,12.732,2.891,3.237,.079,0,0x344649);
  box(3.315*side,2.196,12.793,.069,3.104,.09,0,alum);
  box(3.29*side,3.139,12.787,3.118,.07,.09,0,alum);
 }
 face(g,0,4.171,13.036,8.34,.431,map(960,76,(k,w,h)=>{
   plank(k,0,0,w,h,0,'#18466b');letter(k,'TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',w/2,40,56,w-58,'#eceee8');
 }));
 box(0,13.89,12.656,41.99,18.77,.08,0,sky);
 for(let j=-3;j<=3;j++){
  const x=j*6.92;
  box(x,13.82,12.96,1.14,18.78,.55,0,azure);
  box(x,21.97,13.28,.49,2.73,.43,0,0xcbdde6);
  box(x,23.12,13.46,.61,.26,1.33,0,0x92aabf);
  if(Math.abs(j)<3&&j!==0)box(x,2.11,12.53,.64,4.17,.51,0,slate);
 }
 for(let j=0;j<6;j++){
  const x=(j-2.5)*6.92;
  box(x,13.32,12.88,.51,17.9,.33,0,0xa0c8e5);
  box(x,22.57,12.75,5.74,1.06,.125,0,0x435664);
  for(let t=0;t<6;t++)box(x,22.21+t*.169,12.92,5.79,.071,.36,0,alum,-.23);
  for(const side of [-1,1]){
   const u=x+side*1.565;
   for(let f=0;f<4;f++){
    const y=[6.59,10.38,14.14,18.66][f],h=f===3?2.29:1.67;
    const k=(f*6+j*7+(side<0?1:3))%9;
    const shade=[0x9ad1cb,0x80b5b8,0x8eaaa9,0xdfdcd5,0x88c5c6,0x688d93,0xb0bbba,0x7dbab3,0xc7cfcc][k];
    box(u,y,12.734,2.56,h+.14,.12,0,porcelain);
    windowPane(u,y,12.812,2.431,h,.066,0,0x365162);
    // Recessed shadow line, folded metal sill and rubber gasket.
    box(u,y+h*.5-.021,12.899,2.44,.042,.022,0,0x55616b);
    box(u,y-h*.5+.032,12.948,2.486,.033,.216,0,0xd9e4e8,.08);
    box(u,y-h*.5-.078,13.039,2.54,.036,.029,0,0x63747b);
    const n=k%4===0?1:k%4===1?0:k%3===0?2:4;
    for(const s of [-1,1])if(n){
     const w=n*.287;
     windowPane(u+s*(1.2-w/2),y,12.857,w,h-.05,.019,0,shade);
     for(let i=0;i<n;i++)box(u+s*(1.116-i*.28),y,12.876,.043,h-.072,.026,0,0x6b999e);
    }
    for(let t=-2;t<=2;t++)box(u+t*.609,y,12.917,.041,h+.01,.055,0,0xdae3e5);
    box(u,y+.269*h,12.913,2.49,.051,.061,0,porcelain);
    box(u,y+h*.5+.06,12.955,2.65,.105,.55,0,porcelain);
    box(u,y-h*.5-.03,12.892,2.54,.07,.32,0,0x8faab4);
   }
   box(u,16.48,12.775,2.648,2.047,.119,0,0x859cad);
   for(let k=0;k<15;k++)box(u,15.54+.134*k,12.953,2.65,.076,.337,0,0xe5eced,-.245);
  }
 }
 for(const x of [-15.8,-5.5,4.42,12.02]){
  box(x,17.816,13.13,1.11,.57,.43,0,0xece8d9);ball(x-.189,17.81,13.36,.306,.202,.03,0,0x4f5a60);
  for(let i=1;i<=6;i++)box(x-.158,17.58+i*.066,13.39,.66,.014,.02,0,alum);
 }
 box(0,23.315,13.417,43.64,.29,1.269,0,0xcddae1);
 box(0,4.54,12.85,42.22,.14,.48,0,0x8c4341);
 for(const s of [-1,1]){
  const tex=map(1408,170,(c,w,h)=>{
   plank(c,0,0,w,h,0,'#edf4f4');badge(c,logo,89,84,72);
   if(s===-1){
    plank(c,518,15,507,51,24,navy);letter(c,'TRIẾT LÝ GIÁO DỤC',771,40,37,465,'white');
    letter(c,'KIẾN TẠO - CHUYÊN NGHIỆP - HỘI NHẬP',779,116,62,1212,red);
   }else{
    letter(c,'VĂN PHÒNG THƯỜNG TRỰC BAN TƯ VẤN SINH VIÊN',777,57,62,1223,red);
    letter(c,'Điện thoại   0277 3 995 599       ◇       Email   bantuvansv@dthu.edu.vn',779,127,34,1183,navy);
   }
   plank(c,0,164,w,6,0,'#307f9c');
  });
  face(g,13.98*s,3.997,13.081,13.779,.943,tex);
  
  
  box(s*7.04,2.994,16.11,.94,.098,.78,0,0xd1dedc);
  box(s*7.04,4.44,14.53,.34,.35,3.92,0,0x4e9f95);
 }
 const glass=new T.MeshStandardMaterial({color:0x62bbae,opacity:.62,transparent:true,roughness:.3,depthWrite:false});
 attach(g,new T.BoxGeometry(15.42,.116,4.17),glass,0,4.651,14.69);
 for(let i=0;i<=7;i++)box((i-3.5)*2.18,4.6,14.69,.121,.21,4.241,0,0x87bdb6);
 for(let i=0;i<=4;i++)box(0,4.61,12.75+i*.993,15.49,.167,.11,0,0x86aaa5);
 {
  const t=map(320,212,(c,w,h)=>{
   plank(c,0,0,w,h,0,'#135881');letter(c,'TƯ VẤN',160,62,54,302,'white');letter(c,'SINH VIÊN',160,143,56,302,'white');
  });
  face(g,-5.5,2.29,12.92,1.29,.66,t);

 }
 finish();
}

function drum(){
 return map(512,512,(c,w,h)=>{
  const a='#3792cf',b='#82c2eb';
  spot(c,256,256,256,a);
  for(let i=0;i<7;i++){
   const r=247-i*28;
   spot(c,256,256,r,b);spot(c,256,256,r-4,a);
   const n=84-i*10;
   for(let j=0;j<n;j++){
    const v=j*2*pi/n;c.save();c.translate(256,256);c.rotate(v);
    c.fillStyle=b;c.beginPath();c.moveTo(-7,r-8);c.lineTo(6,r-8);c.lineTo(2,r-23);c.fill();c.restore();
   }
  }
  star(c,256,256,80,16,b);spot(c,256,256,29,a);spot(c,256,256,23,b);
 });
}
export function learningCentre(g,L,D,H,logo,addCol,addWalk){
 const {box,rod,finish}=batches(g),z=D/2,a=L/2+.77,b=D/2+1.69;
 const c=0xaac7e1,shade=0x8daecb;
 // Four pitched planes meet a short ridge, above deep eaves.
 const tile=map(256,256,(k,w,h)=>{
  plank(k,0,0,w,h,0,'#af3344');for(let j=0;j<32;j++){
   plank(k,j*8,0,1.5,h,0,'#77232e');plank(k,j*8+2,0,1,h,0,'#db6970');
  }
 });tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.repeat.set(9,1);
 const red=new T.MeshStandardMaterial({map:tile,side:T.DoubleSide});
 const base=[[-a,H+.28,b],[a,H+.28,b],[a,H+.28,-b],[-a,H+.28,-b]];
 const cap=[[-2.68,H+3.32,4.64],[2.68,H+3.32,4.64]];
 for(let i=0;i<4;i++){
  const v=[base[i],base[(i+1)%4],cap[i===0||i===1?1:0],cap[i===1||i===2?1:0]];
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v.flat(),3));
  const f=i%2?.5:.619;
  geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,f,1,1-f,1],2));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();
  attach(g,geo,red,0,0,0);
 }
 box(0,H+3.353,4.64,5.42,.124,.19,0,0xd95c58);
 box(0,H+.11,0,a*2,.328,b*2,0,0xe0e7eb);
 box(0,8.068,z+.963,21.976,.221,1.795,0,porcelain);
 for(const side of [-1,1]){
  box(6.79*side,6.183,z+.20,6.49,3.69,.087,0,0x6c869a);
  box(3.5*side,6.06,z+.673,.17,3.621,1.099,0,sky);
  box(7.373*side,4.526,z+.531,6.03,.26,.772,0,0x91b4cd);
  box(10.46*side,6.086,z+.748,.145,3.859,1.11,0,sky);
  box(1.412*side,1.81,z+.233,.15,3.267,.21,0,0x254155);
  box(2.336*side,2.04,z+1.24,.116,3.156,1.885,0,0x62829b);
 }
 box(0,3.572,z+1.032,6.604,.148,1.904,0,0x7d9caf);
 box(0,H/2+1.38,z+.073,L,H-2.76,.152,0,c);
 for(const d of [-1,1])box(d*(L/4+.65),1.38,z+.073,L/2-1.3,2.76,.152,0,c);
 // Remove the centre below the lintel instead of obstructing the playable doorway.
 for(const s of [-1,1]){
  box(s*7.807,2.04,z+.995,5.48,4.03,.91,0,sky);
  box(s*7.807,4.163,z+1,5.55,.186,1.05,0,porcelain);
  box(s*7.807,.311,z+1.47,5.5,.35,.125,0,0xbc6848);
  box(s*7.807,1.17,z+1.46,5.5,1.39,.09,0,0x93b5d6);
  disc(g,s*7.807,2.32,z+1.55,1.094,drum());
  for(const x of [3.3,9.82]){
   rod(s*x,6.26,z+1.021,.207,3.973,.207,0,sky);
   box(s*x,4.436,z+1.021,.72,.185,.74,0,porcelain);
  }
  for(const x of [2.35,4.16,8.19]){
   box(s*x,6.402,z+.216,1.23,2.213,.127,0,0x314b61);
   for(let i=-2;i<=2;i++)box(s*x+i*.315,6.416,z+.302,.053,2.31,.085,0,0xcadfea);
   for(let i=-2;i<=2;i++)box(s*x,6.47+i*.456,z+.302,1.29,.077,.086,0,0xcadfea);
  }
  box(s*3.29,2.385,z+1.573,.683,4.566,.825,0,shade);
  box(s*3.29,4.713,z+1.58,.765,.126,.891,0,porcelain);
  box(s*1.081,1.65,z+.212,.439,2.495,.062,0,0x2e4655);
  addCol(g,s*1.081,z+.21,.219,.052);
  box(s*2.066,1.75,z+.235,1.553,2.822,.14,0,0x233948);
  box(s*2.806,1.88,z+.389,.33,2.325,.1,0,0xba2121);
  addCol(g,s*3.29,z+1.573,.35,.398);
  addCol(g,s*7.807,z+.83,2.719,.67);
 }
 const sh=new T.Shape();sh.moveTo(-3.36,3.54);sh.lineTo(-3.36,4.311);sh.quadraticCurveTo(0,6.01,3.36,4.311);sh.lineTo(3.36,3.54);sh.closePath();
 slab(g,sh,0,0,z+1.59,.86,0xa6c4df);disc(g,0,4.273,z+2.029,.383,logo);
 box(0,3.041,z+.28,4.659,.59,.174,0,0x1b4a74);
 face(g,0,3.042,z+.382,4.584,.529,map(828,101,(k,w,h)=>{plank(k,0,0,w,h,0,navy);letter(k,'TRUNG TÂM HỌC LIỆU',414,50,55,787,'#fff0ba')}));
 for(let i=0;i<3;i++){
  box(0,.224-i*.023,z+1.726+i*.274,5.953,.262-i*.046,.288,0,0x424955);
  addWalk(g,0,z+1.726+i*.274,2.98,.141,.355-i*.046);
 }
 box(0,.169,z+.755,6,.33,1.63,0,0x64717a);addWalk(g,0,z+.755,3,.815,.334);
 box(0,6.422,z+.258,1.641,1.648,.236,0,0x85a9c9);
 for(const i of [-1,1])box(i*.205,6.472,z+.449,.429,.501,.131,-i*.376,0xfff5d7);
 finish();
}
