import {signGeometry} from './khat-vong.js';
import {courtyardGlass} from './environment/finishes.js';
import * as T from 'three';
import {batches,attach,map,face,disc,letter,spot,star,plank,gradient,badge,slab,pi} from './court-craft.js';
import {gardenSign} from './h1-letters.js';
const white=0xf8f7ef,steel=0x879298,blue=0x1467b6,ink='#114274',red='#cb2435';

function vertical(logo){
 return map(640,1536,(c,w,h)=>{
  plank(c,0,0,w,h,0,gradient(c,0,h,'#1762b6','#05c6f2'));
  for(let k=0;k<42;k++)for(const x of [10,610]){
   c.strokeStyle='#b7e8ff';c.lineWidth=3;c.strokeRect(x,k*38,19,28);c.strokeRect(x+7,k*38+7,12,12);
  }
  for(let i=0;i<5;i++){
   c.fillStyle=i%2?'#bbf6ff59':'#0d8ced77';c.beginPath();c.moveTo(w,880+i*83);c.quadraticCurveTo(450,1020+i*81,290,1520);c.lineTo(w,1520);c.fill();
  }
  badge(c,logo,320,168,106);
  letter(c,'TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',320,325,44,557,ink,'white');
  letter(c,'DONG THAP UNIVERSITY',320,379,37,524,red,'white');
  for(const [i,s] of ['KIẾN TẠO','CHUYÊN NGHIỆP','HỘI NHẬP'].entries()){
   letter(c,s,320,549+i*205,96,557,red,'white',800,.084);
  }
  for(let j=0;j<20;j++)spot(c,33*j,1504-(j%3)*44,78,'#469641',157,j*.73);
  for(const [x,y,r] of [[79,1312,68],[584,1358,68],[374,1471,71],[220,1413,92],[93,1108,44]]){
   c.fillStyle='#538734';c.fillRect(x-6,y,12,369);
   for(let i=-3;i<=3;i++){
    c.save();c.translate(x,y);c.rotate(i*.432);
    spot(c,0,-r*.67,.386*r,gradient(c,-1.5*r,0,i%2?'#ff578d':'#f94e84','#fff5ea'),.84*r);c.restore();
   }spot(c,x,y-15,r*.34,'#ffd649',r*.18);
  }
 });
}
function ocean(second){
 return map(512,768,(c,w,h)=>{
  plank(c,0,0,w,h,0,gradient(c,0,h,'#e9f2f8','#fdf7e9'));
  if(!second){
   plank(c,52,108,12,309,1,ink);plank(c,52,78,142,86,1,red);star(c,126,121,27,5,'#ffda75');
   for(const [i,s] of ['CHUNG SỨC','BẢO VỆ','CHỦ QUYỀN','BIỂN ĐẢO','VIỆT NAM'].entries())letter(c,s,350,56+i*76,53,290,'#b82637');
   plank(c,30,392,237,264,3,'#f9f6eb');plank(c,27,373,253,22,0,ink);plank(c,39,474,196,137,0,ink);
   c.fillStyle=red;c.beginPath();c.moveTo(0,346);c.lineTo(108,239);c.lineTo(214,310);c.lineTo(189,340);c.lineTo(108,298);c.lineTo(4,370);c.fill();
   for(let j=0;j<3;j++){
    const x=62+j*106,y=524+j*59;
    spot(c,x,y+121,85,ink,97);spot(c,x,y,54,ink,68);spot(c,x,y,43,'#eeeede',54);
    plank(c,x-63,y-60,126,36,9,ink);star(c,x,y-44,14,5,'#fbd989');
    for(const i of [-1,1])spot(c,x+i*17,y-4,10,ink,5);
    spot(c,x,y+29,14,ink,3);plank(c,x-16,y+81,32,64,9,'#d3f0fc');
   }
  }else{
   letter(c,'TRƯỜNG SA, HOÀNG SA',256,98,44,488,ink);
   plank(c,36,165,436,306,9,red);star(c,259,301,98,5,'#ffdb78');
   letter(c,'CHỦ QUYỀN BIỂN ĐẢO',256,553,46,469,ink);letter(c,'LÀ THIÊNG LIÊNG',256,619,45,435,ink);
  }
  for(let i=0;i<6;i++){
   const x=516-i*66,y=644+i*28;
   spot(c,x,y,80,i%2?ink:'#247eba',153,.62);spot(c,x-35,y-61,55,'white',39,.48);
  }
 });
}
function mural(){
 return map(1024,1200,(c,w,h)=>{
  plank(c,0,0,w,h,0,'#a8c1c5');
  const jade='#38796d',light='#e1f0df',mint='#79b780';
  for(let i=0;i<13;i++){
   const x=(i+.5)*77;const y=60+91*Math.sin(i*.92)**2;
   spot(c,x,y,49,i%3?mint:'#f3e8a3',22,-.3);spot(c,x+32,y-14,23,i%3?mint:'#f3e8a3');
   plank(c,x-30,445-(i%4)*39,61,183,0,i%2?'#d8eac6':jade);
   for(let j=0;j<3;j++)plank(c,x-23,453-(i%4)*39+j*26,12,12,0,light);
  }
  for(const [x,y] of [[176,311],[775,249],[883,382]]){
   plank(c,x-6,y,12,304,0,light);for(let j=0;j<3;j++)spot(c,x+Math.sin(2.094*j)*55,y+Math.cos(2.094*j)*55,9,light,66,-2.094*j);
  }
  for(const [r,col] of [[345,light],[333,jade],[318,mint],[285,light]])spot(c,480,552,r,col);
  plank(c,0,575,1024,631,0,'#a8c1c5');
  letter(c,'GO GREEN',480,430,79,472,'#8ba347','white');
  letter(c,'SAVE EARTH',480,520,81,554,jade,'white');
  c.lineWidth=9;c.strokeStyle=jade;c.beginPath();c.moveTo(186,639);c.bezierCurveTo(0,1120,962,672,906,1021);c.bezierCurveTo(878,1279,375,926,384,1130);c.stroke();
  c.save();c.translate(186,639);c.rotate(.46);plank(c,-48,-22,96,64,13,jade);for(const i of [-1,1])plank(c,i*23-6,-62,12,52,4,jade);c.restore();
  spot(c,600,803,164,jade,186);plank(c,514,924,171,124,31,jade);
  for(let i=0;i<4;i++)plank(c,517,987+i*21,168,9,4,light);
  for(let i=0;i<6;i++)spot(c,554+i*24,711-i%3*21,13,mint,46,i-2.5);
  for(const [i,s] of ['THINK','GREEN'].entries())letter(c,s,600,806+i*74,67,260,light);
 });
}
function panel(g,logo,x,y,z,w,text){
 const tex=map(1024,178,(c,a,h)=>{
  plank(c,0,0,a,h,0,'#cb3025');c.lineWidth=6;c.strokeStyle='#ffd779';c.strokeRect(9,9,a-18,h-18);
  text.forEach((s,i)=>letter(c,s,a/2,56+i*70,48,937,'#ffe284'));
 });
 face(g,x,y,z,w,1.16,tex);
}
export function a1Gallery(g,L,F,z,depth,bays,logo,youth){
 g.name=g.name||'A1 · Hành lang';
 const {box,beam,ball,batch,finish}=batches(g),s=z+depth;
 const windowPane=batch(new T.BoxGeometry(),courtyardGlass(),false);
 // Ceramic facing. Scale the UVs in metres to keep the joints square.
 const panelMap=map(256,256,(c,n)=>{
  plank(c,0,0,n,n,0,'#c6c4bc');
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)plank(c,i*64+1,j*64+1,62.7,62.7,0,(i+j)%3?'#f8f7ef':'#f5f4ea');
 });
 panelMap.wrapS=panelMap.wrapT=T.RepeatWrapping;
 const tileMat=new T.MeshStandardMaterial({map:panelMap,roughness:.54});
 function tiles(x,y,h,w,dz,rz=0){
  const geo=new T.PlaneGeometry(w,h),uv=geo.attributes.uv;
  for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*w/1.36,uv.getY(j)*h/1.36);
  attach(g,geo,tileMat,x,y,dz,rz,false);
 }
 const step=L/bays;
 for(let i=0;i<3;i++){
  const y=F*i;
  for(let j=0;j<bays;j++){
   const x=-L/2+step*(j+.5);
   if(Math.abs(x)<2)continue;
   const wall=i?0xe8d9bf:0xe5f0ee,trim=i?0xbcc5bc:0x9abfc6;
   box(x,y+2,z+.057,step-.01,3.97,.09,0,wall);
   for(const [u,w,lo] of [[x-1.26,1.21,.12],[x+.78,2.05,.9]]){
    const top=2.61,ym=(lo+top)/2;
    box(u,y+ym,z+.17,w,top-lo,.15,0,trim);
    windowPane(u,y+1.924,z+.269,w-.13,1.195,.043,0,i?0x546d73:0x327488);
    box(u,y+1.29,z+.299,w+.018,.047,.179,0,0xc0c6c3,.097);
    box(u,y+2.54,z+.297,w-.09,.048,.056,0,0x445a5b);
    for(let t=1;t<4;t++)box(u+w*(t/4-.5),y+1.928,z+.305,.039,1.21,.061,0,0xd3dfdc);
    if(lo<.15)box(u,y+.71,z+.27,.052,1.24,.065,0,0xc4dcda);
    box(u,y+3.17,z+.136,w,.8,.054,0,0x635f58);
    for(let j=0;j<=5;j++)box(u,y+2.78+.155*j,z+.208,w,.046,.129,0,wall);
   }
   box(x-1.26,y+2.688,z+.22,.45,.145,.099,0,0x244571);
   box(x,y+3.83,z+.99,1.19,.087,.21,0,0xf6f7e8);
   box(x,y+3.724,s-.29,step,.27,.26,0,0xf6ecdd);
  }
  const h=i<2?1.415:1.08,cy=y+F-.34+h/2;
  box(0,cy,s+.14,L+.32,h,.2,0,white);
  tiles(0,cy,h,L+.32,s+.249);
  box(0,cy+h/2,s+.14,L+.35,.075,.261,0,0xb6bfbd);
  // Curved landings on the transition to the stair tower.
  for(let j=0;j<15;j++){
   const a=(j+.5)*pi/30,xx=L/2-3.36+Math.sin(a)*2.9,zz=s-2.58+Math.cos(a)*3.5;
   box(xx,cy,zz,.385,h,.26,a,white);
   box(xx,cy+h*.5,zz,.39,.067,.29,a,0xc4c7c3);
  }
  box(L/2-3.95,cy,s+.91,1.36,h,.23,0,white);
  box(L/2-4.65,cy,s+.54,.16,h,.81,0,white);
  box(L/2-2.54,y+F-.139,s+.35,4.06,.37,1,0,white);
 }
 tiles(-L/2,8.397,9.11,.57,s+.255);
 box(-L/2,8.389,s+.085,.55,9.09,.31,0,white);
 face(g,-L/2-.027,6.38,.01,z*2,12.61,mural(),-pi/2);
 // Louvered utility bay at the corner.
 box(-L/2-.063,1.83,4.94,.23,3.58,3.16,0,white);
 box(-L/2-.188,1.58,4.02,.03,2.75,1.03,0,0x3e4c52);
 for(let i=0;i<22;i++)box(-L/2-.194,.31+i*.119,5.31,.12,.083,1.21,0,0xd7dcd3);
 face(g,-L/2-.23,3.09,4.03,.64,.239,map(240,96,c=>letter(c,'WC',120,48,65,225,ink)),-pi/2,true);
 // At the centre, mullions sit in front of the balcony edge.
 const front=s+.50;
 box(0,7.85,front,4.56,10.28,.38,0,0x253b4b);
 for(let i=0;i<6;i++){
  for(let j=0;j<4;j++)box((i-2.5)*.731,4.22+j*2.38,front+.209,.689,2.32,.085,0,[0x435867,0x344654,0x304556][(i+j)%3]);
  box((i-2.5)*.731+.362,7.88,front+.27,.06,10.04,.088,0,steel);
 }
 box(0,2.95,front+.33,5.46,.214,1.24,0,white);
 face(g,0,3.55,front+.286,1.43,.65,map(384,176,(c,w,h)=>{plank(c,0,0,w,h,0,ink);letter(c,'A1',192,94,135,307,'white')}));
 for(const side of [-1,1]){
  const x=side*2.91;
  box(x,7.985,front+.05,1.36,10.15,.415,0,white);
  const banner=map(208,1536,(c,w,h)=>{
   plank(c,0,0,w,h,0,gradient(c,0,h,'#126cb8','#31b7df'));badge(c,logo,w/2,88,59);
   const words=('VÌ LỢI ÍCH '+(side<0?'MƯỜI NĂM THÌ PHẢI TRỒNG CÂY':'TRĂM NĂM THÌ PHẢI TRỒNG NGƯỜI')).split(' ');
   words.forEach((s,i)=>letter(c,s,w/2,224+142*i,68,184,'#b1363c','white'));
  });face(g,x,7.99,front+.27,1.29,10.02,banner);
 }
 const bx=-L/2+step*2;
 box(bx,8.587,s+.369,4.12,9.27,.15,0,0xbfc8cd);
 face(g,bx,8.59,s+.45,4.078,9.201,vertical(logo));
 panel(g,logo,-8.74,F*2+.36,s+.265,7.14,['ĐẨY MẠNH HỌC TẬP VÀ LÀM THEO TƯ TƯỞNG,','ĐẠO ĐỨC, PHONG CÁCH HỒ CHÍ MINH']);
 panel(g,logo,12.02,F+.355,s+.265,8.05,['THI ĐUA DẠY TỐT, HỌC TỐT','VÌ SỰ NGHIỆP GIÁO DỤC VÀ ĐÀO TẠO']);
 if(youth)youth.colorSpace=T.SRGBColorSpace;
 const roof=signGeometry('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',21.58,1.71,.125,47);
 attach(g,roof,new T.MeshStandardMaterial({vertexColors:true,roughness:.68}),12.81,14.34,s+.1);
 for(let i=0;i<11;i++){
  const x=1.63+i*2.12;
  box(x,13.96,s-.078,.06,1.72,.07,0,steel);
  for(let j=0;j<8;j++){
   const pt=t=>[x,14.55+.994*Math.sin(t),s+.968-1.14*Math.cos(t)];
   beam(pt(j*pi/16),pt((j+1)*pi/16),.023,steel);
  }
  ball(x,15.53,s+.99,.081,.063,.18,.03,0x4e5863);
 }
 box(12.49,13.53,s-.065,21.61,.084,.064,0,steel);
 for(const [x,tx] of [[-2.85,youth],[.23,logo]]){
  disc(g,x,14.32,s+.28,1.066,tx||logo);box(x,13.79,s-.07,.086,2.08,.12,0,steel);
 }
 for(const [i,x] of [-26.105,-24.32].entries()){
  const yaw=i?-.54:.39;
  box(x,1.91,s+1.12,1.905,2.986,.084,yaw,white);
  face(g,x+.052*Math.sin(yaw),1.91,s+1.12+.052*Math.cos(yaw),1.9,2.98,ocean(i),yaw);
  for(const t of [-1,1])box(x+t*.716,.37,s+1.12-t*.716*Math.sin(yaw),.049,.66,.051,0,steel);
 }
 finish();
}

// Temporary intake arch across the passage, not across the traffic lane.
export function welcome(root,logo,colliders){
 const g=new T.Group();g.rotation.y=-pi/2;g.position.set(14.55,.196,.44);root.add(g);
 g.name='Chào tân sinh viên 2026';
 const {box,beam,ball,finish}=batches(g);
 const r=3.45,edge=4.09;
 function arc(a,b,d,z,col){
  const s=new T.Shape();s.moveTo(b,0);s.absarc(0,0,b,0,pi,false);s.lineTo(-a,0);s.absarc(0,0,a,pi,0,true);s.closePath();
  return slab(g,s,0,0,z,d,col);
 }
 arc(r,edge,.39,0,white);arc(r+.042,edge-.043,.035,.201,0x2bb8de);
 arc(r+.306,edge-.046,.041,.222,0x197cca);arc(r+.267,r+.313,.03,.237,white);
 for(let i=0;i<11;i++){
  const a=(i+.47)*pi/11;
  ball(3.737*Math.cos(a),3.737*Math.sin(a),.262,.147,.147,.017,0,white);
  ball(3.737*Math.cos(a),3.737*Math.sin(a),.281,.122,.122,.01,0,i%2?0x15aec9:0xffab35);
 }
 const title=map(1184,440,(c,w,h)=>{
  for(const [a,col] of [[0,'#e8f2fc'],[14,'#1258a8'],[24,'#f4f7fb']])plank(c,a,40+a,w-a*2,h-42-2*a,69,col);
  spot(c,213,185,182,'#fff');badge(c,logo,209,183,172);
  plank(c,395,105,7,237,2,ink);plank(c,427,355,637,8,3,'#107ac1');
  for(let i=0;i<3;i++)spot(c,1115-i*42,108,20-i*4,['#ff8433','#1599eb',ink][i]);
  letter(c,'Chào mừng',778,123,49,457,ink,'','italic 700');
  letter(c,'TÂN SINH VIÊN',784,219,84,679,red,'white');
  letter(c,'Khóa tuyển sinh năm 2026',784,306,46,655,ink);
  letter(c,'KIẾN TẠO - CHUYÊN NGHIỆP - HỘI NHẬP',218,368,26,345,ink);
 });
 face(g,0,4.026,.327,4.227,1.569,title,0,true).material.side=T.FrontSide;
 face(g,0,4.026,-.213,4.227,1.569,title,pi,true).material.side=T.FrontSide;
 box(0,3.983,.143,3.89,1.159,.295,0,white);
 for(const side of [-1,1]){
  const wing=new T.Shape();wing.moveTo(0,0);wing.quadraticCurveTo(.02,1.84,2.32,3.03);wing.lineTo(2.32,0);wing.closePath();
  const wingMesh=slab(g,wing,side*4.02,0,-.018,.36,white);wingMesh.scale.x=side;
  const tex=map(412,536,(c,w,h)=>{
   c.beginPath();c.moveTo(5,h);c.quadraticCurveTo(10,219,410,8);c.lineTo(w,h);c.clip();
   plank(c,0,0,w,h,0,'#f5fcff');for(let j=0;j<10;j++)for(let i=0;i<6;i++)spot(c,199+i*37,52+47*j,17-j*.84,'#40afea',20-j*.8);
   c.fillStyle=gradient(c,170,519,'#1266cb','#00bfd3');c.beginPath();c.moveTo(0,62);c.quadraticCurveTo(274,226,187,h);c.lineTo(0,h);c.fill();
   for(let j=0;j<4;j++){c.strokeStyle='#2c9dda';c.lineWidth=22;c.beginPath();c.moveTo(193+j*38,h);c.lineTo(w,h-162+j*38);c.stroke()}
  });
  const wingArt=face(g,side*5.18,1.508,.187,2.315,3.012,tex,0,true);wingArt.scale.x=side;
  colliders.push({x:14.55,z:.44+side*4.9,hw:.22,hd:1.448,r:0});
  const pt=t=>[side*(1.79+4.88*t),3.714*(1-t)+.31*t-.374*Math.sin(pi*t),.369+(side<0?4.985:2.47)*t];
  beam(pt(0),pt(.45),.01,steel);beam(pt(.45),pt(1),.01,steel);
  for(let k=1;k<23;k++){
   const t=k/23,[x,y,z]=pt(t);
   box(x,y-.061,z,.136,.177,.012,-.32*side,k%2?white:0x7ed2f0,0,-.55*side);
   ball(x,y-.065,z+.02,.039,.039,.014,0,k%2?blue:white);
  }
 }
 finish();
 gardenSign(root,logo,colliders);
}

// Green mesh shelter and the truss visible at the near end of A1.
export function shadeWalk(root,cols){
 const g=new T.Group();g.name='Mái lưới A1';root.add(g);
 const {box,beam,finish}=batches(g),metal=0x385249;
 const mesh=map(128,128,c=>{
  plank(c,0,0,128,128,0,'#197c67');
  for(let i=0;i<32;i++){plank(c,4*i,0,1,128,0,'#39897e');plank(c,0,4*i,128,1,0,'#155949')}
 });mesh.wrapT=mesh.wrapS=T.RepeatWrapping;mesh.repeat.set(15,5);
 const cover=new T.MeshStandardMaterial({map:mesh,side:T.DoubleSide,roughness:.96});
 for(const s of [-1,1]){
  const roof=attach(g,new T.BoxGeometry(12.6,.036,2.458),cover,6.54,3.179,14.94+s*1.159);
  roof.rotation.x=.31*s;
  for(let k=0;k<5;k++){
   const x=.34+k*3.1;
   const a=[x,2.759,14.94+s*2.36],b=[x,3.469,14.94];
   beam(a,b,.047,metal);beam(a,[x,2.759,14.94],.034,metal);
   for(let j=0;j<4;j++){
    const z=14.94+s*.578*j;
    beam([x,2.759,z],[x,3.468-.182*j,z+s*.56],.022,metal);
   }
   beam(a,[x,.014,a[2]],.044,metal);
   cols.push({x,z:a[2],hw:.062,hd:.062,r:0});
  }
  for(let k=0;k<5;k++)box(6.55,3.453-.177*k,14.94+s*k*.589,12.6,.055,.053,0,metal);
 }
 box(18.1,.32,8.64,.78,.37,9.92,0,0xb26147);
 for(let j=0;j<42;j++){
  const z=3.84+j*.231;
  for(let i=0;i<6;i++){
   const p=u=>[17.68,.494+.185*Math.sin(u),z+.111*Math.cos(u)];
   beam(p(pi*i/6),p(pi*(i+1)/6),.009,0xbebc9f);
  }
 }
 finish();
}
