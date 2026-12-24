// Two freestanding signs seen in the approach and in front of the hall.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {lettering} from './h1-type.js';
import {attach,map,face,disc,letter,spot,plank,gradient,slab,pi} from './court-craft.js';
const cream=0xfaf9ef,deep='#0665b4';
function letterRow(g,list,height,depth,foot,small=false){
 const ink=map(16,256,(c,w,h)=>{
   plank(c,0,0,w,h,0,'#fffef5');
   for(const [y,l] of (small?[[112,12],[134,122]]:[[98,7],[118,11],[148,108]]))
     plank(c,0,y,w,l,0,small?'#073989':deep);
 });
 const pieces=[];
 for(const [ch,x,w] of list){
   const path=new T.ShapePath();
   for(const [op,...pts] of lettering[ch]){
     if(op==='closePath')path.currentPath.closePath();
     else path[op==='curveTo'?'bezierCurveTo':op](...pts);
   }
   const geo=new T.ExtrudeGeometry(path.toShapes(false),{depth:1,bevelEnabled:true,bevelThickness:.023,bevelSize:6,bevelSegments:1,curveSegments:9});
   geo.computeBoundingBox();const sz=geo.boundingBox.getSize(new T.Vector3());
   geo.center().scale(w/sz.x,height/sz.y,depth/sz.z);
   const {position:p,uv}=geo.attributes;
   for(let j=0;j<p.count;j++)uv.setXY(j,.5,.5+p.getY(j)/height);
   pieces.push(geo.translate(x,foot+height/2,0));
 }
 const m=attach(g,mergeGeometries(pieces),new T.MeshStandardMaterial({map:ink,roughness:.47,metalness:.075}),0,0,0);
 m.name=small?'Chữ nổi DThU':'Chữ nổi Đồng Tháp';
 for(const part of pieces)part.dispose();
}
function heart(g,x,y,w,h,d,decor){
 const s=new T.Shape();
 s.moveTo(0,0);s.lineTo(-.417,.508);s.bezierCurveTo(-.682,.892,-.238,1.22,0,.84);
 s.bezierCurveTo(.238,1.22,.682,.892,.417,.508);s.closePath();
 const cut=slab(g,s,x,y,0,d,decor?cream:0xc3122a);cut.scale.set(w,h,1);
 if(!decor)return;
 const texture=map(704,704,(c,n,m)=>{
   plank(c,0,0,n,m,0,'#fcf5f1');
   for(let row=-1;row<6;row++)for(let i=-1;i<=4;i++){
     c.save();c.translate(350+(i-1)*314+(row%2?0:157),142+row*136);
     c.fillStyle=row%2?'#fff9ec':'#ca233d';c.beginPath();c.moveTo(0,-138);c.lineTo(158,0);c.lineTo(0,138);c.lineTo(-158,0);c.fill();c.restore();
   }
   const labels=[[-1,0,'KHOA|NGOẠI NGỮ'],[1,0,'KHOA GIÁO DỤC|THỂ CHẤT – NGHỆ THUẬT'],[-2,1,'KHOA|KINH TẾ – LUẬT'],[0,1,'KHOA CÔNG NGHỆ|VÀ KỸ THUẬT'],[2,1,'KHOA GIÁO DỤC|TIỂU HỌC'],[-1,2,'KHOA NÔNG NGHIỆP|VÀ MÔI TRƯỜNG'],[1,2,'KHOA GIÁO DỤC|CHÍNH TRỊ'],[0,3,'KHOA SƯ PHẠM|TOÁN – TIN']];
   for(const [i,j,txt] of labels){
     const u=350+i*157,v=142+j*136;
     c.fillStyle=j%2?'#fff9ec':'#cb1934';c.beginPath();c.moveTo(u,v-134);c.lineTo(u+155,v);c.lineTo(u,v+134);c.lineTo(u-155,v);c.fill();
     txt.split('|').forEach((t,n)=>letter(c,t,u,v-15+n*29,20,207,j%2?'#be1831':'white'));
   }
 });
 const plane=new T.ShapeGeometry(s,40);
 const p=plane.attributes.position;
 for(let i=0;i<p.count;i++)plane.attributes.uv.setXY(i,p.getX(i)+.5,p.getY(i));
 const m=attach(g,plane,new T.MeshStandardMaterial({map:texture,roughness:.63}),x,y,d/2+.003);m.scale.set(w,h,1);
}
export function gardenSign(root,logo,colliders){
 const g=new T.Group();g.name='Đồng Tháp · Sen hồng';root.add(g);g.position.set(1.089,.213,-3.064);
 letterRow(g,[['I',.218,.275],['D',2.565,1.11],['N',5.342,1.17],['G',6.581,1.17],['T',8.053,1.061],['H',9.186,1.082],['A',10.35,1.106],['P',11.468,1.008]],1.244,.249,.024);
 const bar=new T.MeshStandardMaterial({color:0x8594a3,metalness:.52,roughness:.57});
 for(const y of [.149,.689])attach(g,new T.BoxGeometry(11.754,.041,.042),bar,5.972,y,-.166);
 for(const x of [.22,2.1,4.04,6.47,8.07,10.92])attach(g,new T.BoxGeometry(.057,.92,.042),bar,x,.46,-.165);
 for(const y of [.038,1.258])attach(g,new T.BoxGeometry(.419,.048,.273),new T.MeshStandardMaterial({color:y<.5?0x0759a8:cream}),.218,y,0);
 heart(g,1.205,.026,1.409,1.212,.237,true);
 // The lotus holding the round seal takes the place of the O.
 const lotus=new T.Shape();
 lotus.moveTo(0,2.589);lotus.bezierCurveTo(-.336,2.332,-.555,2.137,-.588,1.934);
 lotus.lineTo(-.764,2.258);lotus.bezierCurveTo(-.931,1.676,-.728,1.371,-.426,1.076);
 lotus.lineTo(.426,1.076);lotus.bezierCurveTo(.728,1.371,.931,1.676,.764,2.258);
 lotus.lineTo(.588,1.934);lotus.bezierCurveTo(.555,2.137,.336,2.332,0,2.589);
 const center=3.952;
 slab(g,lotus,center,0,0,.218,cream);
 const paint=map(672,640,(c,w,h)=>{
   plank(c,0,0,w,h,0,gradient(c,80,552,'#e64797','#fff5f3'));
   for(const s of [-1,1]){
     c.save();c.translate(336,0);c.scale(s,1);
     c.strokeStyle='#ab3874';c.lineWidth=5;c.beginPath();c.moveTo(202,564);c.quadraticCurveTo(315,363,221,154);c.stroke();
     spot(c,102,330,54,'white',69);spot(c,102,332,46,'#352535',61);
     spot(c,109,310,16,'white');spot(c,85,357,8,'#ecbacb');
     spot(c,159,404,39,'#ee93b4',14);c.restore();
   }
   c.fillStyle='#501d38';c.beginPath();c.moveTo(268,423);c.quadraticCurveTo(334,468,402,423);
   c.bezierCurveTo(393,548,275,548,268,423);c.fill();spot(c,335,499,38,'#f57693',13);
 });
 const flat=new T.ShapeGeometry(lotus,40),pos=flat.attributes.position;
 for(let i=0;i<pos.count;i++)flat.attributes.uv.setXY(i,.5+pos.getX(i)/1.68,(pos.getY(i)-1.076)/1.52);
 attach(g,flat,new T.MeshStandardMaterial({map:paint}),center,0,.113);
 const porcelain=new T.MeshStandardMaterial({color:cream});
 attach(g,new T.CylinderGeometry(.749,.749,.211,64).rotateX(pi/2),porcelain,center,.761,.03);
 disc(g,center,.761,.155,.739,logo);
 for(const sign of [-1,1])for(const [x,y,rx,ry] of [[.688,.754,.092,.174],[.396,.078,.263,.075]]){
   attach(g,new T.SphereGeometry(1,16,10),porcelain,center+sign*x,y,.179).scale.set(rx,ry,.088);
 }
 colliders.push({x:7.104,z:-3.064,hw:5.995,hd:.21,r:0});
}
export function stageSign(g,b){
 const s=new T.Group();s.name='I ♥ DThU · Lễ trao bằng';s.position.set(6.643,0,8.138);g.add(s);
 b.box(6.643,.341,8.138,4.654,.15,.369,0,0xebece5);
 for(let j=0;j<5;j++){b.rod(4.674+j*.98,.239,8.137,.048,.213,.048,0,0x24252c,pi/2);b.rod(4.674+j*.98,.239,8.137,.016,.218,.016,0,0xbbbbb4,pi/2)}
 letterRow(s,[['I',-1.991,.229],['D',-.496,.782],['T',.279,.699],['h',1.01,.677],['U',1.805,.724]],.977,.236,.416,true);
 heart(s,-1.417,.421,.88,.956,.238,false);
}
