// West-facing courtyard. Distances in real game metres. Local +X is the
// right of the elevation, +Z points out into the court. No scaled colliders.
import * as T from 'three';
import {batches,attach,map,face,letter,spot,plank,gradient,badge,pi} from './court-craft.js';
import {randomSource} from './garden-utils.js';
import {leafSpray} from './foliage.js';
import {stageSign} from './h1-letters.js';
const navy='#143762',wine='#b51b37',white=0xf7f4e7,ink=0x303234;
function artwork(logo,banner){
 return map(banner?1600:1440,banner?326:936,(c,w,h)=>{
  const rng=randomSource(2097);
  plank(c,0,0,w,h,0,gradient(c,0,h,'#c9e8fe','#fff9fb'));
  const light=c.createRadialGradient(w*.45,h*.39,5,w*.45,h*.39,w*.52);
  light.addColorStop(0,'#fff5f4');light.addColorStop(.51,'#fffefe92');light.addColorStop(1,'#47b7e257');
  plank(c,0,0,w,h,0,light);
  for(let j=0;j<180;j++)spot(c,w*rng(),h*rng(),rng()*10,'#ffffff39');
  if(banner){
    badge(c,logo,147,158,124);
    for(let j=0;j<6;j++){
      c.lineWidth=21;c.strokeStyle='#194180';c.beginPath();c.arc(1632,357,161+j*36,1.01*pi,1.392*pi);c.stroke();
    }
    letter(c,'CHÀO MỪNG QUÝ ĐẠI BIỂU THAM DỰ',841,59,49,990,navy);
    letter(c,'LỄ TRAO BẰNG TIẾN SĨ VÀ THẠC SĨ',842,161,76,1179,wine,'white');
    letter(c,'NĂM 2026',833,265,68,700,navy);return;
  }
  badge(c,logo,148,109,88);
  for(let j=0;j<3;j++){
   c.save();c.translate(1250+j*28,81);c.rotate((j-1)*-.19);
   plank(c,0,-51,18,93,1,wine);c.restore();
  }
  spot(c,1287,157,39,'#a85726');spot(c,1287,157,23,'#f7bf58');
  letter(c,'BỘ GIÁO DỤC VÀ ĐÀO TẠO',720,63,37,729,navy);
  letter(c,'TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',720,136,48,945,navy);
  for(const [y,col] of [[307,'#de9cb0'],[302,wine]]){
    c.save();c.translate(720,y);c.scale(.63,1);
    letter(c,'LỄ TRAO BẰNG TIẾN SĨ VÀ THẠC SĨ',0,0,113,2135,col,'#fffaf9',800,.029);c.restore();
  }
  letter(c,'NĂM 2026',720,450,82,724,navy);
  for(const i of [-1,1])plank(c,720+i*451-88,563,176,2,0,navy);
  letter(c,'Đồng Tháp, ngày 20 tháng 12 năm 2026',720,565,33,689,navy,'','italic 700');
  for(let j=0;j<7;j++){
   const y=h-93+j*16;
   c.beginPath();c.moveTo(0,y);c.bezierCurveTo(550,y-217,983,y+149,w,y-27);c.lineTo(w,h);c.lineTo(0,h);c.fillStyle=['#71b79a','#eff8cf','#87cdb7','#0e74a4','#faefdb','#163f76','#2087b0'][j];c.fill();
  }
  for(let j=0;j<46;j++){
    const x=rng()*w,t=x/w,y=h-104-49*Math.sin(t*6.27)-rng()*40;
    spot(c,x,y+12,56,'#358e73',20,rng()-.5);
    if(j%2)continue;
    for(let i=-3;i<=3;i++)spot(c,x+i*9,y-22+Math.abs(i)*4,12,i%2?'#ee6e9c':'#efb0c2',31,i*.29);
    spot(c,x,y-12,11,'#ffe5aa',6,0);
  }
 });
}
function flowerStands(b,root){
 const {rod,box,beam,ball,batch}=b,rng=randomSource(5063);
 const bud=batch(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.77}),false);
 const paper=batch(new T.CylinderGeometry(.72,1,1,13,1,true),new T.MeshStandardMaterial({side:T.DoubleSide}));
 const tag=map(512,114,(c,w,h)=>{
  spot(c,256,57,256,'#fee9d1',57);spot(c,256,57,248,'#b32449',52);
  letter(c,'CHÚC MỪNG',256,57,58,365,'#fff6d5');
 });
 for(const [x,z,pale,small] of [[-4.827,6.304,0,0],[4.744,6.55,0,0],[8.938,6.485,1,0],[-8.707,6.26,1,1]]){
   const cloth=pale?0xffebbd:0xe99bb1;
   for(const a of [0,2.094,4.189])beam([x,.29+1.24,z],[x+.318*Math.cos(a),.205,z+.302*Math.sin(a)],.022,0xb39571);
   paper(x,.534,z,.305,.644,.263,0,cloth);
   for(let k=0;k<11;k++){
     const a=k*2.4;
     ball(x+.177*Math.cos(a),.525,z+.187*Math.sin(a),.102,.331,.082,a, k%2?cloth:white,.162);
   }
   for(let layer=0;layer<2;layer++){
     const y=layer?1.739:.964,r=layer?.425:.319;
     for(let k=0;k<17;k++){
       const a=k*2.4;
       ball(x+r*.867*Math.sin(a),y+r*.844*Math.cos(a),z-.098,.093,.243,.052,0,k%3?cloth:0x608546,.234,-a);
     }
     const palette=pale?[0xfff4c8,0xffda84,0xe6a447,0xfff6e8]:x<0?[0xffae17,0xd94417,0xfbdb52,0xe7843b]:[0xd73983,0xf28275,0x971964,0xffb648,0xff627c];
     for(let k=0;k<54;k++){
       const t=k*2.3999,ring=r*Math.sqrt(k/54),u=x+ring*Math.sin(t),v=y+ring*.856*Math.cos(t),d=z+.234*Math.sqrt(1-k/54);
       const hue=palette[Math.floor(rng()*palette.length)],s=.051+.058*rng();
       bud(u,v,d,s,s*.94,s,t,hue);
       if(k%2){
        bud(u,v,d+.84*s,.024,.022,.026,0,0xffcc69);
        for(let j=0;j<5;j++){
          const q=t+j*1.25664;
          bud(u+.66*s*Math.cos(q),v+.66*s*Math.sin(q),d+.573*s,.48*s,.394*s,.42*s,0,pale?0xffefd9:palette[(k+2)%palette.length],0,q);
        }
       }
     }
   }
   rod(x,2.128,z,.012,.359,.012,0,0xa18c69);
   face(root,x,2.309,z+.01,.501,.126,tag,0,true);
 }
}
function stone(n=512){
 return map(n,n,(c,w,h)=>{
  plank(c,0,0,w,h,0,'#493c40');const rng=randomSource(488);
  for(let i=0;i<48000;i++)c.fillStyle=i%2?'#eadfbf2e':'#0e101b36',c.fillRect(rng()*n,rng()*n,rng()*2+.3,rng()*1.76+.45);
 });
}
function entrance(g,b,addWalk,addCol,logo){
 const {box,rod}=b;
 // The six nosings share exact depths and heights with the walkable surfaces.
 const run=.334,rise=.093,lip=4.634;
 const granite=stone();granite.wrapS=granite.wrapT=T.RepeatWrapping;granite.repeat.set(6,.64);
 const stairMat=new T.MeshStandardMaterial({map:granite,roughness:.51,metalness:.09,color:0xbbb5bb});
 const red=0xb80d35;
 for(let i=0;i<6;i++){
   const h=.196+(6-i)*rise,d=lip+(i+.5)*run;
   attach(g,new T.BoxGeometry(8.96,h-.155,run),stairMat,0,(h+.155)/2,d);
   box(0,h-.018,d+run*.5,8.971,.036,.033,0,0x514147);
   box(0,h+.009,d,1.188,.019,run+.015,0,red);
   box(0,h-rise*.5,d+run*.5+.022,1.188,rise+.009,.014,0,red);
   addWalk(g,0,d,4.48,run*.5,h+.008);
 }
 box(0,.204,7.387,1.189,.017,1.494,0,red);
 function incline(x,w,z1,z2,h1,h2,tint,carpet=false){
   const len=z2-z1,t=-Math.atan2(h2-h1,len),d=(z2+z1)/2;
   box(x,(h1+h2)/2-.033,d,w,.066,Math.hypot(len,h1-h2),0,tint,t);
   if(carpet)box(0,(h1+h2)/2+.01,d,1.189,.017,Math.hypot(len,h1-h2),0,red,t);
   addWalk(g,x,d,w/2,len/2,h1,h2);
 }
 incline(0,9.88,-.201,lip,.449,.754,0x968f8f,true);
 for(const side of [-1,1]){
   // Short retaining walls carry the rails of the entrance behind the two boards.
   box(side*4.644,.433,5.378,.334,.453,1.512,0,0x524544);
   box(side*7.376,.323,1.71,4.86,.247,3.838,0,0xada4a0);
   addWalk(g,side*7.376,1.71,2.43,1.919,.447);
   box(side*6.855,.217,4.913,4.363,.134,2.578,0,0x4d7932);
   addWalk(g,side*6.855,4.913,2.182,1.289,.277);
   box(side*6.898,1.935,5.776,4.4,3.297,.105,0,0x607a94);
   addCol(g,side*6.898,5.774,2.212,.141);
   for(const xx of [-1.947,1.947]){
     const x=side*6.898+xx;
     box(x,1.865,5.67,.072,3.19,.068,0,0x3a4e5e);
     b.beam([x,2.211,5.693],[x,.316,4.651],.027,0x586476);
   }
 }
 const screen=artwork(logo,false);
 for(const side of [-1,1])face(g,side*6.898,1.935,5.844,4.394,3.293,screen);
 face(g,0,3.762,4.925,5.831,1.158,artwork(logo,true));
 box(0,3.761,4.89,5.846,1.175,.057,0,0x33465a);
 for(let j=0;j<5;j++)rod(j*1.372-2.744,4.586,4.86,.011,.566,.011,0,0x42505a);
 // The two side approaches are washed pebble aggregate, rather than stairs.
 const rn=randomSource(4172);
 const pebbles=map(512,512,(c,w,h)=>{
   plank(c,0,0,w,h,0,'#9f9488');
   for(let j=0;j<106;j++)for(let i=0;i<104;i++){
    const x=i*5+rn()*1.53,y=j*4.9+rn()*1.9,r=1.97+rn()*1.362,a=rn()*pi;
    spot(c,x,y,r+.33,'#605f5a',r*.84,a);
    spot(c,x,y-.53,r,['#e1dcd2','#998e87','#efede6','#bdb9b3','#dad4c9','#7d7975'][Math.floor(rn()*6)],r*.77,a);
   }
 });
 pebbles.wrapS=pebbles.wrapT=T.RepeatWrapping;pebbles.repeat.set(1.72,3.14);
 const pebbleMat=new T.MeshStandardMaterial({map:pebbles,bumpMap:pebbles,bumpScale:.016,roughness:.89});
 const leaf=b.batch(new T.PlaneGeometry(1,1),new T.MeshLambertMaterial({map:leafSpray(T,'bush'),side:T.DoubleSide,alphaTest:.38}));
 const pot=b.batch(new T.LatheGeometry([[.001,0],[.377,0],[.35,.083],[.29,.18],[.426,.229],[.581,.44],[.61,.589],[.69,.616],[.69,.671],[.61,.671],[.57,.578],[.001,.567]].map(([x,y])=>new T.Vector2(x,y)),28));
 const stoneColors=[0x827f7b,0x99918b,0x6f7173,0x828080,0x9a9792];
 for(const s of [-1,1]){
   const u=s*10.569,x=s*13.403;
   incline(u,2.79,1.875,6.967,.449,.206,0x99989a);
   attach(g,new T.PlaneGeometry(2.794,5.1).rotateX(-pi/2),pebbleMat,u,.332,4.421).rotation.x=.047686;
   box(u,.322,.839,2.79,.252,2.067,0,0x938f89);addWalk(g,u,.839,1.394,1.035,.448);
   for(const xx of [9.185,11.956])box(s*xx,.293,4.43,.068,.137,5.115,0,0x777778,.04768);
   box(x,.277,3.73,2.797,.238,6.456,0,0x667938);
   addWalk(g,x,3.73,1.397,3.228,.397);
   for(const t of [-1,1]){
    for(let j=0;j<22;j++)box(x+1.399*t,.31,.648+j*.294,.123,.243,.29,0,stoneColors[Math.floor(rn()*5)]);
    for(let j=0;j<10;j++)box(x-1.26+j*.28,.31,3.726+t*3.212,.277,.243,.123,0,stoneColors[Math.floor(rn()*5)]);
   }
   pot(x,.394,1.84,1,1,1,0,0x853d2e);
   rod(x,.984,1.84,.55,.021,.55,0,0x412a24);addCol(g,x,1.84,.581,.58);
   for(let i=0;i<11;i++)b.beam([x,1,1.84],[x+.33*Math.sin(i*2.4),1.708,1.84+.33*Math.cos(i*2.4)],.026,0x736149);
   for(let j=0;j<76;j++){
    const a=j*2.4,v=j/39-1,r=Math.sqrt(1-v*v)*.65;
    leaf(x+r*Math.cos(a),1.895+v*.686,1.84+r*Math.sin(a),.49,.45,.5,pi/2-a,j%3?0xccdb99:0xb2cd6d,-v*.92,rn()-.5);
   }
   const t=x+.111*s,z=s<0?5.19:4.925;
   addCol(g,t,z,.223,.214);
   b.beam([t,.34,z],[t+.151*s,1.64,z+.174],.164,0x594337);
   for(let i=0;i<9;i++){
    const a=i*2.4,dx=Math.sin(a),dz=Math.cos(a),h=(i%3===0?2.42:3.456)+rn()*.724,rad=i%3===0?1.17:.78;
    const end=[t+rad*dx,h,z+dz*rad],elbow=[t+dx*.76,h*.54,z+dz*.628];
    b.beam([t+.113*s,1.331,z+.119],elbow,.065,0x574638);
    b.beam(elbow,end,.046,0x655242);
    for(let j=0;j<22;j++){
     const q=j*2.4,e=rn()*.619,cy=rn()*.88-.44;
     leaf(end[0]+Math.sin(q)*e,end[1]+cy,end[2]+Math.cos(q)*e,.855,.887,.8,q,[0xaedc68,0xc3c961,0xc8e591,0x95b673][j%4],rn()-.5,rn()*2-1);
    }
   }
 }
 // Printed lotus privacy film at the left office, blinds at the other end.
 const lotus=map(1536,256,(c,w,h)=>{
   plank(c,0,0,w,h,0,gradient(c,0,h,'#294f49','#173940'));
   for(let i=0;i<368;i++){
    const x=rn()*w,y=rn()*h,r=13+rn()*45;
    spot(c,x,y,r,['#448471','#608b63','#40765e','#295e54','#457a61'][i%5],r*.39,rn()*.59-.295);
   }
   for(let i=0;i<37;i++){
     const x=rn()*w,y=rn()*h;
     for(let k=-3;k<=3;k++)spot(c,x+k*6,y+Math.abs(k)*3,6.5,k%2?'#f0bbcc':'#fff3ec',16,k*.413);
     spot(c,x,y+10,7,'#ffd29e',3);
   }
 });
 const upper=map(1024,152,(c,w,h)=>{
  plank(c,0,0,w,h,0,gradient(c,0,h,'#153753','#407287'));badge(c,logo,125,49,39);
  letter(c,'TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',126,106,15,220,'white');
  letter(c,'DONG THAP UNIVERSITY',126,131,13,201,'white');
  for(let j=0;j<7;j++)plank(c,347+j*63,18+j*11,63,133-j*11,2,'#b5d3d34f');
  for(let i=0;i<5;i++)plank(c,404,44+i*12,193-i*16,3,0,'#d7efe794');
 });
 face(g,-9.734,1.062,.404,8.932,1.218,lotus);
 face(g,-9.734,3.255,.404,8.932,.687,upper);
 for(let i=0;i<9;i++)box(-14.198+i*1.116,2.024,.433,.047,3.153,.059,0,0xa1aeab);
 for(const y of [.466,1.676,2.907,3.605])box(-9.734,y,.433,8.943,.055,.051,0,0xb4bfbb);
 for(let i=0;i<4;i++){
   const x=10.409+i*1.061;
   box(x,3.189,.405,1.043,.771,.022,0,0x91b3bb);
   if(i!==2)box(x,2.151,.403,1.038,1.321,.025,0,0x87a9b3);
   box(x-.531,2.051,.443,.044,3.135,.049,0,0xbac9c9);
 }
 // Access through the centre remains clear. Secondary mullions sit behind the new portal.
 for(const s of [-1,1]){
   box(1.473*s,1.857,-.04,.526,2.948,.372,0,0x14698c);
   box(1.464*s,1.887,.16,.49,2.883,.021,0,0x175b8a);
   addCol(g,s*1.473,0,.259,.184);
   for(let i=0;i<3;i++)box(s*1.44,.65+i*.95,.178,.53,.023,.016,0,0x2e809b);
   for(const t of [.12,1.36]){
      box(s*(1.74+t),1.967,.079,.042,2.86,.081,0,0xa0a7a4);
   }
   box(s*1.877,1.731,.21,.028,.688,.044,0,0xd6d0b9);
   box(s*4.891,1.753,4.051,.64,2.38,.89,0,0x242730);
   rod(s*4.89,3.863,4.052,.202,1.832,.202,0,0xbac4c1);
   for(let j=0;j<3;j++)box(s*4.891,1.287+.69*j,4.509,.639,.011,.009,0,0x54525a);
   addCol(g,s*4.89,4.049,.33,.462);
 }
 const head=map(1024,112,(c,w,h)=>{
   plank(c,0,0,w,h,0,gradient(c,0,h,'#132b72','#1589bb'));badge(c,logo,246,56,54);
   plank(c,18,11,171,90,2,'white');letter(c,'SPD',101,56,69,138,wine);
   letter(c,'TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',651,33,39,633,'white');letter(c,'DONG THAP UNIVERSITY',656,83,41,640,wine,'white');
 });
 face(g,0,3.483,.183,3.522,.401,head);box(0,3.47,.071,3.547,.485,.198,0,0x174e69);
 // Shallow brackets, bolts and ribs under the sea-green glass awning.
 for(let i=-4;i<=4;i++){
   const x=i*1.305;
   box(x,4.763,2.47,.061,.109,4.981,0,0x648681);
   for(const s of [-1,1]){
     b.beam([x,4.83,4.77],[x+.083*s,5.01,4.823],.012,0x668185);
     rod(x+s*.084,5.003,4.832,.033,.057,.033,0,0xa7b8b4);
   }
 }
 for(const x of [-3.464,3.464])for(const d of [1.18,3.53]){
   box(x,4.632,d,.53,.052,.176,0,0xdbf0e3);
 }
}
export function buildCeremony(scene,logo,addCol,addWalk){
 const g=new T.Group();g.name='H1 · Lễ trao bằng năm 2026';g.position.set(27.91,0,-65/3.8);g.rotation.y=-pi/2;scene.add(g);
 const b=batches(g);
 entrance(g,b,addWalk,addCol,logo);
 stageSign(g,b);
 flowerStands(b,g);
 for(const [x,z] of [[-4.827,6.304],[4.744,6.55],[8.938,6.485],[-8.707,6.26]])addCol(g,x,z,.319,.284);
 addCol(g,6.643,8.138,2.321,.223);
 b.finish();
}
