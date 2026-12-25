// Finishes and planting in the court. X points from the road towards H1.
// The UVs are tied to world metres, including the radiused inside corners.
import * as T from 'three';
import {batches,attach,map,face,letter,spot,plank,gradient,badge,pi} from './court-craft.js';
import {randomSource} from './garden-utils.js';
const sin=Math.sin,cos=Math.cos;
function surfacePaint(tile){
 const rng=randomSource(tile?6891:6245);
 const tx=map(1024,1024,(c,w,h)=>{
  plank(c,0,0,w,h,0,tile?'#c7a697':'#aea89f');
  for(let i=0;i<600;i++){
    const u=rng()*w,v=rng()*h,a=8+rng()*119;
    const haze=c.createRadialGradient(u,v,0,u,v,a);
    haze.addColorStop(0,i%2?'#fff4de1f':'#564a3b16');haze.addColorStop(1,'#86746300');
    plank(c,u-a,v-a,2*a,2*a,0,haze);
  }
  if(tile){
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
     c.save();c.translate(64+i*128,64+j*128);
     c.fillStyle=i%2?'#d0ac8818':'#edd29b16';c.fillRect(-64,-64,128,128);
     c.strokeStyle='#705b52';c.lineWidth=1.06;c.strokeRect(-64,-64,128,128);
     for(let k=0;k<4;k++){
       c.rotate(pi/2);c.beginPath();c.moveTo(-64,0);
       c.bezierCurveTo(-40,0,-48,-19,-21,-19);
       c.bezierCurveTo(-18,-53,18,-53,21,-19);
       c.bezierCurveTo(48,-19,40,0,64,0);
       c.strokeStyle='#775846a6';c.lineWidth=1.26;c.stroke();
     }
     c.restore();
    }
  }else{
   c.lineWidth=1.94;c.strokeStyle='#5951477a';
   for(let j=0;j<2;j++){
    c.strokeRect(0,j*512,1024,512);
    c.strokeRect(j?372:730,j*512,1024,512);
   }
   for(let j=0;j<27;j++){
    let x=rng()*w,y=512*Math.round(rng()*2);
    c.beginPath();c.moveTo(x,y);
    for(let k=0;k<16;k++){x+=rng()*13-5;y+=rng()*14-4;c.lineTo(x,y)}
    c.strokeStyle='#5249384f';c.lineWidth=rng()*1.32;c.stroke();
   }
  }
  const pixels=c.getImageData(0,0,w,h),arr=pixels.data;
  for(let i=0;i<arr.length;i+=4){
    const k=(rng()-.495)*(tile?24:44)*(rng()<.096?2.33:1);
    arr[i]+=k;arr[i+1]+=k;arr[i+2]+=k;
  }
  c.putImageData(pixels,0,0);
 });
 tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.setScalar(tile?1/3.2:1/6.88);
 return new T.MeshStandardMaterial({map:tx,bumpMap:tx,bumpScale:tile?.017:.022,roughness:.92});
}
function abutments(g,b,logo,rowPlan,addCol){
 const {box,beam,rod}=b;
 // Across the street, on the opening between B3 and B4.
 const x=rowPlan.east+.764,z=(rowPlan.centers[2]+rowPlan.centers[3])*.5;
 const cover=new T.CylinderGeometry(4.389,4.389,5.8,24,1,true,0,pi).rotateZ(pi/2);
 // Cross-section is an elliptical arch along the X axis.
 const p=cover.attributes.position;
 for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i),Math.abs(p.getY(i))*.352,p.getZ(i));
 cover.computeVertexNormals();
 attach(g,cover,new T.MeshStandardMaterial({color:0x507d7d,side:T.DoubleSide}),x-2.944,3.007,z);
 for(const s of [-1,1])for(let i=0;i<3;i++){
   const a=x-i*2.845,t=z+s*4.349;
   rod(a,1.627,t,.067,2.961,.067,0,0x829ea8);addCol(g,a,t,.071,.071);
 }
 const board=map(1024,306,(c,w,h)=>{
  c.beginPath();c.moveTo(0,h);c.bezierCurveTo(0,-97,w,-97,w,h);c.closePath();c.fillStyle=gradient(c,0,h,'#0b4484','#1078ac');c.fill();
  badge(c,logo,512,68,49);
  letter(c,'TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',512,139,24,632,'white');
  letter(c,'HỆ THỐNG GIỮ XE TỰ ĐỘNG',512,210,59,836,'white');
  letter(c,'DThU - APARKING',512,271,49,693,'white');
 });
 face(g,x+.018,3.507,z,8.799,2.393,board,pi/2,true);
 for(const [u,v] of [[-4.61,-15.62],[-4.69,-18.31],[-4.848,-21.015],[-4.966,-23.72]]){
   rod(u,1.784,v,.016,3.537,.016,0,0x856340);
   const cloth=new T.PlaneGeometry(.716,1.509,10,8),pos=cloth.attributes.position;
   for(let i=0;i<pos.count;i++){
     const a=pos.getX(i)+.36,h=pos.getY(i);
     pos.setXYZ(i,a+.089*h,h-.158*a,.114*sin(11*a+2*h)*a+.156*a);
   }
   cloth.computeVertexNormals();
   attach(g,cloth,new T.MeshStandardMaterial({color:0xe72d1c,side:T.DoubleSide}),u,2.776,v,1.326+v*.089);
 }
 // The red brick ring and short stepping path beside the rockery.
 const cx=-1.278,cz=-15.897;
 for(const [y,r,h,w,col] of [[.147,1.525,.303,.122,0x97543e],[.314,1.519,.084,.225,0xb7aa96]]){
   for(let j=0;j<40;j++){
    const a=j*pi/20;
    box(cx+sin(a)*r,y,cz+cos(a)*r,.237,h,w,a,col);
   }
 }
 rod(cx,.167,cz,1.436,.184,1.434,0,0x657437);
 for(let j=0;j<7;j++)box(-5.536+j*.519,.014,-14.615+.135*sin(j),.268,.039,.526,.08,0xb4aa8c);
 // Shaded seating by the north corner of the Learning Centre.
 for(const v of [-37.47,-40.543,-43.615]){
  for(let k=0;k<4;k++)box(-2.805+.106*k,.508,v,.093,.058,2.206,0,0x995435);
  for(let k=0;k<3;k++)box(-2.401+k*.029,.714+k*.125,v,.061,.109,2.206,0,0x8a482a);
  for(const t of [-1,1]){
    box(-2.64,.292,v+t*.831,.361,.408,.073,0,0x534e46);
    box(-2.41,.695,v+t*.831,.052,.656,.075,0,0x534e46,0,-.154);
  }
  addCol(g,-2.639,v,.261,1.097);
 }
 box(-2.264,3.42,-40.594,2.999,.114,9.761,0,0x749d7e,0,.139);
 for(let j=0;j<4;j++){
   const v=-35.786-j*3.191;
   rod(-3.678,1.68,v,.039,3.173,.039,0,0x5a665a);
   beam([-3.678,2.68,v],[-2.824,3.28,v],.032,0x66746c);addCol(g,-3.678,v,.06,.06);
 }
 for(const dx of [11.317,12.327,13.337]){
   box(dx,.492,-9.8,.491,.487,.083,.08,0x787772);
   box(dx,.496,-9.745,.422,.426,.019,.08,0x99968c);
   for(const t of [-1,1])beam([dx+t*.207,.015,-9.8],[dx+t*.207,.419,-9.8],.021,0x504f43);
 }
}
export function finishCourt(scene,logo,rowPlan,addCol){
 const g=new T.Group();g.name='Sân trước H1 · Nền bê tông và gạch hoa';scene.add(g);
 const levels=[];
 const b=batches(g),{box}=b,concrete=surfacePaint(false),rose=surfacePaint(true);
 function patch(s,m,h){
  const geo=new T.ShapeGeometry(s,32);
  attach(g,geo.rotateX(-pi/2),m,0,h,0,0,false);
 }
 function rect(x1,z1,x2,z2,m=rose,h=.208){
  levels.push({x1,z1,x2,z2,h});
  const s=new T.Shape();s.moveTo(x1,-z1);s.lineTo(x1,-z2);s.lineTo(x2,-z2);s.lineTo(x2,-z1);s.closePath();
  patch(s,m,h);
 }
 const walk=new T.Shape();
 walk.moveTo(-6.3,33.636);walk.lineTo(20.257,33.636);walk.lineTo(20.257,-2.667);
 walk.lineTo(.224,-2.667);walk.lineTo(.224,2.751);walk.lineTo(12.47,2.751);
 walk.quadraticCurveTo(14.823,2.751,14.823,5.096);walk.lineTo(14.823,24.942);
 walk.quadraticCurveTo(14.823,27.623,11.87,27.623);walk.lineTo(-5.004,27.623);
 walk.quadraticCurveTo(-6.9,27.623,-7.66,26.092);
 walk.lineTo(-7.66,35.04);walk.quadraticCurveTo(-7.265,33.636,-6.3,33.636);
 walk.closePath();patch(walk,concrete,.206);
 rect(20.257,-32.34,27.845,-2.272);
 rect(.028,-4.04,14.85,-2.751,rose,.207);
 rect(7.014,-20.508,14.825,-16.863);
 rect(9.089,-27.62,11.026,-11.714,rose,.205);
 rect(10.96,-13.465,14.823,-12.214);
 rect(11.01,-23.372,14.823,-21.844);
 rect(-4.848,-12.394,14.823,-10.99);
 rect(-5.711,-10.99,14.823,-6.195,concrete,.205);
 for(const t of [-1,1]){
   box(17.388+t*1.053,.211,-9.613,.039,.005,2.234,0,0xe1dbcb);
   box(17.388,.211,-9.613+1.094*t,2.132,.005,.039,0,0xe1dbcb);
 }
 for(let j=0;j<32;j++){
   const a=j*pi/31-pi/2;box(20.18-1.362*cos(a),.211,-26.301+1.362*sin(a),.031,.006,.139,a,0xe1ddca);
 }
 const rnd=randomSource(6584);
 for(let i=0;i<342;i++){
   const x=14.823+5.429*(i%2?rnd()**2:1-rnd()**2),z=-28+30*rnd();
   box(x,.214,z,.035+rnd()*.076,.004,.017+rnd()*.03,rnd()*pi,[0xb69859,0xc59f65,0x87643e,0x847b46][i%4]);
 }
 abutments(g,b,logo,rowPlan,addCol);b.finish();
 return (x,z)=>levels.reduce((h,r)=>x>=r.x1&&x<=r.x2&&z>=r.z1&&z<=r.z2?Math.max(h,r.h):h,
   x>=14.823&&x<=20.257&&z>=-33.636&&z<=2.667?.206:0);
}
