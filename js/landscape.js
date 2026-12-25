import {pottery} from './b-details.js';
import {crownLayout} from './garden-spacing.js';
import {plan as legacyPlan} from './khat-vong.js';
import {palms} from './avenue-life.js';
import {randomSource,instances,canvasMap} from './garden-utils.js';
import {growTrees,livingLeaves,courtyardPlanting} from './foliage.js';

export function plantCampus({THREE:T,scene,rowPlan,kvPlan=legacyPlan,S,X,Z,insideCampus,campusOutline,
  inField,blocked,colliders,paving,MOBILE,createTreeShadows}) {
  const root=new T.Group(),rnd=randomSource(216472);
  root.name='Cảnh quan Đại học Đồng Tháp';root.userData.noGround=true;scene.add(root);
  const batches=[],smallDetails=paving.closeDetail,fronds=[],trees=[],lamps=[],beds=[],benches=[],furniture=[],occupied=[];
  const wind={value:0},cast={cast:true};
  function batch(geometry,mat,opts={}) {
    if(opts.detail)opts.onCreate=m=>smallDetails.push(m);
    if(opts.leaves)opts.onCreate=m=>fronds.push([m,m.count]);
    const place=instances(T,root,geometry,mat,opts);
    batches.push(place);return place;
  }
  const toPx=x=>1024+x*S,toPy=z=>600+z*S;
  const {paved,onRoad,segs,junction}=paving;
  // Leave the running track, courts, gardens and pavilions unobstructed.
  const reserved=[[998,467,1129,668],[1092,663,1300,676],[552,768,963,923],[700,675,818,846],[801,339,966,922],[1089,473,1401,612],[568,760,702,849],[1540,552,1660,663],[0,735,198,930],[250,838,550,891],[390,570,540,642],
    [565,563,712,640],[610,420,700,544],[486,666,548,780],[856,720,909,761],
    [978,701,1118,842],[1118,710,1226,810],[1775,522,1910,739],[1718,750,1936,850],
    [1426,463,1480,547],[1661,420,1762,519],[737,698,803,760],[1034,315,1090,378]];
  function possible(x,z,r=.8) {
    const a=toPx(x),b=toPy(z);
    return insideCampus(a,b)&&b<917&&!paved(a,b)&&!inField(x,z)&&
      !reserved.some(([l,t,u,v])=>a>l&&a<u&&b>t&&b<v)&&
      !blocked(x,z,r)&&occupied.every(([u,v,rad])=>(x-u)**2+(z-v)**2>(r+rad)**2);
  }
  const anchor=(x,z,hw,hd,r=0)=>furniture.push({x,z,hw,hd,r,garden:true});
  const stone=new T.MeshStandardMaterial({roughness:.88});
  const steel=new T.MeshStandardMaterial({color:0x364447,metalness:.32,roughness:.54});
  const cube=new T.BoxGeometry();
  const solid=batch(cube,stone,{...cast,name:'Ghế và bồn cây'});
  const metal=batch(cube,steel,{...cast,name:'Khung thép'});
  const rod=batch(new T.CylinderGeometry(.78,1,1,8),steel,{...cast,name:'Đèn đường'});
  const lampMat=new T.MeshStandardMaterial({color:0xffeed6,emissive:0xffcb7e,emissiveIntensity:.2});
  const bulb=batch(new T.SphereGeometry(1,12,6),lampMat,{name:'Bóng đèn'});
  const V=new T.Vector3(0,1,0);
  function pole(a,b,r){
    const delta=b.clone().sub(a),q=new T.Quaternion().setFromUnitVectors(V,delta.clone().normalize());
    const center=a.clone().lerp(b,.5);
    rod(center.x,center.y,center.z,r,delta.length()+.016,r,q);
  }
  function tree(x,z,size,kind='green'){
    const r=kind==='cypress'?1.1:Math.min(3.15,size*2.6);
    if(!possible(x,z,r))return;
    const a=toPx(x),b=toPy(z);
    // Room for a crown on every side and a clear entrance to each gate.
    if(b>866&&[[635,43],[975,42],[1262,99],[1655,36]].some(([mid,d])=>Math.abs(a-mid)<d))return;
    if(trees.some(([u,v,s,k])=>Math.hypot(u-a,v-b)<S*(k==='cypress'||kind==='cypress'?3.65:3.86*(size+s))))return;
    if(paved(a+2,b)||paved(a-2,b)||paved(a,b+2)||paved(a,b-2))return;
    trees.push([a,b,size,kind]);occupied.push([x,z,r*.78]);
    anchor(x,z,size*.23,size*.23);
  }
  function light(s,d,side){
    const [x,z]=s.point(d,side*(s.W/2+(s.w>=28?2.92:2.36)));
    if(!possible(x,z,.52)||junction(s,x,z,2.4)||lamps.some(([a,b])=>Math.hypot(X(a)-x,Z(b)-z)<15))return;
    const nx=s.uz*side,nz=-s.ux*side;
    const P=(t,y)=>new T.Vector3(x+t*nx,y,z+t*nz);
    solid(x,.135,z,.48,.27,.48,s.angle,0x95998f);
    pole(P(0,.23),P(0,1.07),.154);pole(P(0,.87),P(0,5.03),.089);
    pole(P(0,4.98),P(.24,5.38),.068);pole(P(.24,5.38),P(.67,5.58),.065);
    pole(P(.67,5.58),P(1.83,5.68),.055);
    pole(P(0,4.68),P(1,5.62),.027);
    const end=P(1.85,5.55);
    metal(end.x,5.685,end.z,.39,.14,.9,s.angle);
    bulb(end.x,5.589,end.z,.173,.086,.385,s.angle);
    solid(x,1.03,z,.254,.066,.254,s.angle,0xd6a563);
    lamps.push([toPx(end.x),toPy(end.z)]);
    occupied.push([x,z,.43]);anchor(x,z,.13,.13);
  }
  for(const s of segs)if(s.W>=5){
    const major=s.w===30;
    let i=0;
    for(let d=major?13:9;d<s.L-4;d+=major?23:27,i++){
      light(s,d,i%2?1:-1);
      if(major)light(s,d,i%2?-1:1);
    }
  }
  // Keep fixed entrance planting separate from the random street planting.
  const palmPoints=[];
  function areca(a,b,h){
    const x=X(a),z=Z(b);
    if(!insideCampus(a,b)||blocked(x,z,.38)||paved(a,b))return;
    palmPoints.push([x,z,h]);occupied.push([x,z,.78]);
  }
  for(const side of [-1,1]){
    areca(635+side*34,828,8.48);
    areca(635+side*52,830,7.89);
  }
  for(const [x,z,h] of [[-96.8,72.9,9.25],[-90.5,73.46,8.77],[-84.68,73.32,8.06],[-77.82,72.91,9.25],
    [-95.1,65.4,7.78],[-83.5,63.67,9.4],[-109.63,73.4,9.25]])areca(toPx(x),toPy(z),h);
  const pits=paving.islands;
  for(const [idx,[a,b,r]] of pits.entries()){
    const x=X(a),z=Z(b);
    if(paved(a,b)||blocked(x,z,.68))continue;
    if(idx>=2&&idx<10)areca(a,b,5.93+(idx%3)*.46);
    else{
      if(idx===1){occupied.push([x,z,r/S]);anchor(x,z,.83,.83);continue}
      const size=idx===0?1.65:idx===12?.95:1.13;
      trees.push([a,b,size,idx===0?'shade':'green']);occupied.push([x,z,r/S]);anchor(x,z,.26*size,.26*size);
    }
  }
  // Flamboyant trees frame the walk from Gate A. Retain gaps at the crossings.
  const avenue=segs.find(s=>s.w===30);
  // A legible sign faces pedestrians approaching from each gate.
  const signs=[];
  function directionBoard(s,d,side,names) {
    const [x,z]=s.point(d,side*(s.W/2+(s===avenue?4.76:3.76)));
    if(!possible(x,z,1.35))return;
    const yaw=Math.atan2(-s.ux,-s.uz);
    const map=canvasMap(T,512,(c,n)=>{
      c.fillStyle='#0f4564';c.fillRect(0,0,n,n);
      c.fillStyle='#063856';c.fillRect(0,0,n,105);
      c.fillStyle='#ffc256';c.fillRect(0,102,n,6);
      c.fillStyle='#fff4cf';c.font='800 42px "Be Vietnam Pro", sans-serif';c.textAlign='center';
      c.save();c.scale(1,1.48);c.fillText('ĐẠI HỌC ĐỒNG THÁP',256,46,438);c.restore();
      names.forEach(([a,text],i)=>{
        c.save();c.translate(53,174+i*133);c.scale(1,1.65);c.rotate(a*Math.PI*.5);
        c.lineWidth=7;c.strokeStyle='#ffcc62';c.lineJoin=c.lineCap='round';
        c.beginPath();c.moveTo(0,19);c.lineTo(0,-18);c.moveTo(-14,-4);c.lineTo(0,-18);c.lineTo(14,-4);c.stroke();
        c.restore();
        c.fillStyle='#faf5da';c.textAlign='left';c.font='700 39px "Be Vietnam Pro", sans-serif';
        c.save();c.scale(1,1.65);c.fillText(text,105,(194+i*133)/1.65,383);c.restore();
        c.fillStyle='#7f989c';c.fillRect(20,239+i*133,n-40,2);
      });
    });
    map.anisotropy=4;
    const board=new T.Mesh(new T.PlaneGeometry(2.68,1.55),new T.MeshStandardMaterial({map,roughness:.64,emissiveMap:map,emissive:0xffe0ab,emissiveIntensity:.33}));
    board.position.set(x-s.ux*.066,1.969,z-s.uz*.066);board.rotation.y=yaw;
    board.receiveShadow=true;root.add(board);
    solid(x,1.97,z,2.766,1.632,.121,yaw,0xede6d1);
    for(const sign of [-1,1]){
      const a=x-sign*s.uz*.98,b=z+sign*s.ux*.98;
      rod(a,.656,b,.059,1.32,.059);
      solid(a,.094,b,.32,.188,.32,yaw,0x8d9088);
    }
    occupied.push([x,z,1.36]);anchor(x,z,1.36,.09,yaw);signs.push([x,z]);
  }
  directionBoard(avenue,12.26,1,[[0,'Nhà Khát Vọng'],[-1,'Dãy A1'],[1,'Dãy A2 · A3']]);
  directionBoard(segs.find(s=>s.x1===975&&s.y1===380),99,1,[[0,'Cổng B'],[-1,'Cổng A'],[1,'Cổng C']]);
  // Biển Côn Đảo nằm bên lối lát gạch, sát sân nhà xe 3.
  for(const side of [-1,1])for(const [i,d] of [7.8,19.2,30.7,42.4,54.5,65].entries()){
    const [x,z]=avenue.point(d,side*(avenue.W/2+3.94));
    tree(x,z,1.03+rnd()*.22,(i+(side>0?1:0))%3===1?'flame':'green');
  }
  for(const [a,b] of [[1140,887],[1366,884],[1570,885],[376,905],[826,892],[1080,885],[1520,883],[1855,889]]) {
    tree(X(a),Z(b),1+rnd()*.18,a===1366||a===1080?'flame':'green');
  }
  for(const s of segs)if(s.w>=10&&s!==avenue){
    for(const side of [-1,1]){
      for(let d=6+rnd()*5;d<s.L-3;d+=10+rnd()*3){
        const [x,z]=s.point(d,side*(s.W/2+(s.w>=28?4.9:3.91)+rnd()*.6));
        if(!junction(s,x,z,3.6))tree(x,z,.81+rnd()*.36,rnd()<.2?'flame':'green');
      }
    }
  }
  for(const [a,b] of [[292,677],[292,724],[303,765],[1023,521],[1070,520],[1214,721],
     [1048,280],[1088,261],[1540,291],[659,826],[695,826],[882,826],[573,840],[1770,622],
     [1784,705],[760,428],[772,500],[742,630],[802,660],[512,898],[1835,576],
     [1610,704],[1845,431],[1061,661],[1231,585],[1713,546],[1900,891]]) {
    tree(X(a),Z(b),.87+rnd()*.36,rnd()<.2?'flame':'green');
  }
  for(const [start,end] of [[663,947],[1370,1618],[1700,1924]]){
    // Leave a clear view through the fence below each crown and a gap at the gates.
    for(let a=start;a<end;a+=20){
      const size=.86+rnd()*.20;
      if((a-start)%40===0)tree(X(a),Z(911),size,'green');
    }
  }
  // Trees follow the inner side of the surveyed boundary.
  for(let i=1;i<campusOutline.length;i++){
    const [a,b]=campusOutline[i-1],[u,v]=campusOutline[i],l=Math.hypot(u-a,v-b);
    for(let d=20;d<l-6;d+=38+rnd()*17){
      const x=a+((u-a)*d-(v-b)*12)/l,y=b+((v-b)*d+(u-a)*12)/l;
      if(y<872)tree(X(x),Z(y),.76+rnd()*.31,rnd()<.11?'flame':'green');
    }
  }
  // Keep palms in the entrance strips. Size their crowns with the shade trees below.
  for(const [a,b] of [[1125,763],[1125,779],[1126,794],[1125,810],[1125,826],
    [1226,784],[1227,762],[1226,744],
    [1726,688],[1688,744],[1201,816],[1183,816],[1167,816]]){
    const x=X(a),z=Z(b);
    if(insideCampus(a,b)&&!blocked(x,z,.83)&&!paved(a,b)&&
      occupied.every(([u,v,r])=>Math.hypot(x-u,z-v)>r+1.2)){
      palmPoints.push([x,z]);occupied.push([x,z,.7]);
    }
  }
  // Tall royal palms along the entrance avenue and around the central garden.
  for(const [x,z,h] of [[-3.11,-26.58,8.46],[-4.12,-12.06,8.73],[.77,-10.79,9.15],[6.17,-10.78,8.66],[8.03,-28.63,8.96],
    [13.07,-27.91,9.58],[2.74,5.77,9.478],[15.51,10.66,8.463],[25.68,29.38,9.651],[39.31,29.56,10.122],[45.91,29.39,8.679],[62.23,29.56,9.37]]){
    palmPoints.push([x,z,h]);occupied.push([x,z,.75]);
  }

  const grove=randomSource(8933);
  function mature(a,b,scale){
    const x=X(a),z=Z(b);
    if(!possible(x,z,1.42)||!insideCampus(a,b)||![-3,3].every(k=>!paved(a+k,b)&&!paved(a,b+k)))return;
    if(trees.some(([xx,yy])=>Math.hypot(a-xx,b-yy)<22))return;
    trees.push([a,b,scale,'rain']);occupied.push([x,z,1.4]);anchor(x,z,.25*scale,.25*scale);
  }
  for(const [a,b] of [[1134,708],[1164,711],[1194,710],[1224,710],[1251,712],[1288,711],
    [1268,468],
    [1410,752],[1438,765],[1461,815],[1537,741],[1594,676],[1619,715],[1650,708],
    [1652,660],[1551,712],[1497,762],[1420,420],[1118,457],[1054,623],[1095,645],
    [1060,581],[1037,539],[963,476],[1070,689],[1003,777],[1375,817],[1229,742]]){
    mature(a,b,1.34+grove()*.5);
  }
  for(const [a,b] of [[1125,709],[1157,710],[1223,712],[1258,713],[1323,595],
    [1328,569],[1364,525],[1404,568],[1452,620],[1448,640],[1475,735],
    [1545,640],[1584,631],[1589,589],[1606,626],[1512,749],[1529,775],
    [1674,582],[1644,602],[1664,637],[1696,610],[1321,742],[1315,776],
    [1232,773],[1240,796],[1228,822],[1211,831],[1263,455],[1303,470],[1350,459]]){
    mature(a,b,1.55+grove()*.45);
  }
  // Keep the view along the avenue and across the two low classroom wings open.
  for(const entry of trees) {
    const [a,b,v]=entry;
    if(a>1570&&a<1650&&b>600&&b<681){entry[2]=Math.min(1.13,v);continue}
    if(a>1040&&a<1300&&b>680&&b<756){
      entry[2]=a>1260? .75+grove()*.18 : 1.32+grove()*.32;
    }else if(a>1420&&a<1755&&b>550&&b<777){
      entry[2]=a<1580? .89+grove()*.22 : Math.max(v,1.73+grove()*.55);
    }else if(a>1100&&a<1340&&b>510&&b<613){
      entry[2]=Math.max(v,1.61+grove()*.49);
    }
  }
  for(let j=0;j<500;j++){
    const a=724+grove()*1170,b=302+grove()*545;
    if(a>1220&&a<1420&&b>620||a<814&&b<420||a>1640&&b>742||b>808)continue;
    if(a>1280&&b>325&&b<565||a>990&&a<1120&&b>711)continue;
    mature(a,b,1.03+grove()*.66);
    if(trees.length>=265)break;
  }
  // Keep high branches off the A1 roof and the H1 side exit. The taller
  // trees are inside the open part of the court, away from the red gallery.
  for(const [a,b,size,kind] of [
    [1274,582,1.02,'green'],[1301,567,1.06,'green'],[1326,552,.95,'shade'],
    [1271,526,.87,'shade']
  ]){
    const x=X(a),z=Z(b);
    if(paved(a,b)||blocked(x,z,.86)||trees.some(t=>Math.hypot(a-t[0],b-t[1])<15))continue;
    trees.push([a,b,size,kind]);anchor(x,z,.28,.28);occupied.push([x,z,1.09]);
  }
  // Trees around the open forecourt in front of A7 leave the medallion visible.
  for(const [a,b] of [[1770,578],[1813,556],[1886,593],[1880,633],[1859,692],[1792,720],[1765,687],[1859,709],[1878,754],[1750,751]]){
    const x=X(a),z=Z(b);
    if(!insideCampus(a,b)||blocked(x,z,2.1)||paved(a,b)||trees.some(t=>Math.hypot(a-t[0],b-t[1])<26))continue;
    trees.push([a,b,1.04,'green']);anchor(x,z,.3,.3);occupied.push([x,z,1.12]);
  }
  // Keep the sightline from the road to each gable clear. Trees in paved
  // areas share the exact centres of the round beds in row-b.js.
  for(const [x,z,size,kind] of [
    ...rowPlan.planting,
    [-46.36,83.28,1.13,'shade'],[-54.8,83.19,1.31,'green'],[-64.3,83.1,1.23,'shade'],
    [-75.4,83.24,1.14,'rain'],[-86,83.16,1.21,'shade'],[-94.7,83.15,1.14,'green'],
    [-76.27,64.41,1.17,'shade'],[-61.98,56.6,1.22,'rain'],[-62.11,62.56,1.36,'green'],
    [-111.68,78.35,1.37,'rain'],[-112.1,66.2,1.18,'shade' ]]){
    trees.push([toPx(x),toPy(z),size,kind]);anchor(x,z,.28*size,.28*size);
    occupied.push([x,z,1.16]);
  }
  // Trees frame the end gables along the left of the incoming carriageway.
  // Place each trunk after the stalls, court and motorcycle bays are known.
  for(const [x,z,size,kind] of [
    
    [-24.57,47.78,1.23,'shade'],[-27.78,35.83,1.33,'shade'],
    [-26.86,8.31,1.36,'shade'],
    [-32.95,-14.08,1.086,'green'],
    [-24.36,-21.87,1.2,'shade'],[-29.68,-39.721,1.19,'cypress'],
    [-26.57,-42.35,1.24,'shade'],[-21.54,-41.28,1.38,'green'],
    [-25.73,-71.47,1.23,'rain'],
    [-6.52,59.2,1.4,'rain'],[-6.7,41.31,1.33,'green'],[-5.99,14.1,1.3,'rain'],
    [-6.33,-2.18,1.5,'shade'],[-6.64,-19.28,1.28,'rain'],[-5.776,-39.24,1.13,'green']
  ]){
    if(blocked(x,z,.51)||occupied.some(([a,b])=>Math.hypot(x-a,z-b)<1.54))continue;
    anchor(x,z,.31*size,.31*size);trees.push([toPx(x),toPy(z),size,kind]);
    const base=paved(toPx(x),toPy(z))?.196:0;
    solid(x,base+.034,z,1.38,.068,1.38,0,0x78854d);
    occupied.push([x,z,1.01]);
  }
  for(const [x,z,v,kind] of [[6.25,-24.71,1.14,'shade'],[-1.278,-15.897,.934,'green'],[14.014,-5.416,1.071,'shade'],[3.16,-5.86,1.34,'rain'],
   [9.57,-6.52,1.29,'green'],[20.57, -1.07,1.04,'shade'],[8.779,8.51,1.31,'green'],[14.69,17.143,1.04,'shade'],
   [28.13,17.99,.524,'green'],[34.09,17.97,.575,'shade'],[45.27,17.98,.521,'green'],[52.12,17.97,.56,'green'],[58.54,17.98,.53,'shade'],
   [21.82,30.19,1.105,'green'],[32.62,30.02,1.33,'green'],[52.08,30.28,1.29,'rain'],
   [68.15,31.11,1.275,'green']]){
   trees.push([toPx(x),toPy(z),v,kind]);anchor(x,z,.229*v,.229*v);occupied.push([x,z,v]);
  }
  const potB=pottery(T,batch);
  for(const pot of rowPlan.potsB)potB(...pot);
  const clearance=crownLayout(trees,palmPoints,X,Z,colliders);
  courtyardPlanting(T,batch,wind,rowPlan.planting,rowPlan,clearance);
  palms(scene,palmPoints,colliders,clearance.slice(trees.length));
  growTrees({T,batch,trees,X,Z,rnd,wind,MOBILE,layout:clearance});
  root.add(createTreeShadows(trees,X,Z));

  // Timber benches, planter borders and a planted understory.
  function bench(s,d,side){
    const [x,z]=s.point(d,side*(s.W/2+(s.w>=28?3.45:2.77)));
    if(!possible(x,z,1.23)||junction(s,x,z,2)||z>Z(884))return;
    const pt=(a,b)=>[x+s.ux*a-s.uz*side*b,z+s.uz*a+s.ux*side*b];
    const put=(fn,a,b,y,w,h,len,col=0xffffff,rx=0)=>{
      const [u,v]=pt(a,b);
      fn(u,y,v,w,h,len,s.angle,col,rx*side);
    };
    put(solid,0,0,.078,2.54,.155,1.25,0xa59f91);
    for(const sign of [-1,1]){
      for(const b of [-.165,.165])put(metal,.78*sign,b,.365,.07,.43,.068);
      put(metal,.78*sign,0,.554,.09,.072,.51);
      put(metal,.78*sign,.211,.767,.068,.574,.06,0xffffff,.14);
    }
    for(let k=-2;k<=2;k++)put(solid,0,k*.098,.617,2.08,.064,.089,k%2?0xa45d31:0x94512c);
    for(let k=0;k<3;k++)put(solid,0,.19+k*.018,.728+k*.124,2.08,.103,.065,k%2?0xad6636:0x8c4928,.14);
    anchor(x,z,1.04,.32,s.angle);occupied.push([x,z,1.24]);benches.push([x,z]);
  }
  for(const s of segs)if(s.W>=5)for(let d=13;d<s.L-3;d+=24){
    for(const side of [-1,1])bench(s,d,side);
  }
  const shrubMat=livingLeaves(T,'bush',wind),bloomMat=livingLeaves(T,'flowers',wind);
  const shrub=batch(new T.PlaneGeometry(),shrubMat,{name:'Lá bụi',cell:140});
  const bloom=batch(new T.PlaneGeometry(),bloomMat,{name:'Hoa ven đường',cell:140});
  const soil=batch(cube,stone,{name:'Đất trồng'});
  // Terracotta pots and planted rims. Low shrubs flank each set of steps.
  const pot=batch(new T.CylinderGeometry(.55,.371,.51,14),stone,{...cast,name:'Chậu đất nung'});
  const lip=batch(new T.CylinderGeometry(.589,.562,.094,16),stone,{...cast,name:'Viền chậu'});
  const fountainBush=(x,z,y,r,height,flowers=false)=>{
    for(let k=0;k<9;k++){
      const a=k*2.4;
      (flowers&&k%4===0?bloom:shrub)(x+Math.sin(a)*r*.28,y+height*(.47+(k%3)*.08),
        z+Math.cos(a)*r*.28,r*1.79,height*1.18,1,a,k%2?0xd3da87:0x99b974,k%4===2?-1.05:-.31,k*.1-.49);
    }
  };
  function planter(a,b,s=.82,flowers=false){
    const x=X(a),z=Z(b),base=paved(a,b)?.196:0;
    if(blocked(x,z,.45)||onRoad(a,b)||occupied.some(([u,v,r])=>Math.hypot(u-x,v-z)<.83*s+r))return;
    pot(x,base+.256*s,z,s,s,s,0,0xb75437);
    lip(x,base+.496*s,z,s,s,s,0,0xd6724c);
    lip(x,base+.509*s,z,s*.92,s*.85,s*.92,0,0x523d2d);
    fountainBush(x,z,base+.46*s,s*.69,s*1.13,flowers);
    anchor(x,z,s*.44,s*.44);occupied.push([x,z,s*.58]);
  }
  for(const s of [-1,1]){
    for(const d of [19,29,46])planter(635+s*d,d===19?835:840,d===19?1.12:.81);
    for(const d of [13,18])planter(1632+.81915*d*s-.57358*7,586+.57358*d*s+.81915*7,d===13?1:.72,true);
    for(let j=0;j<8;j++)fountainBush(X(635+s*(27+j*3.85)),Z(823),.012,.52,.65,j%3===2);
  }
  // The two planted squares are on the raised terrace of Khát Vọng.
  const alpha=Math.PI*40/180;
  for(const u of kvPlan.planting){
    const front=kvPlan.F+kvPlan.PZ,bed=front-(kvPlan.plantInset??1.694);
    const x=X(1542)+u*Math.cos(alpha)-bed*Math.sin(alpha);
    const z=Z(380)+u*Math.sin(alpha)+bed*Math.cos(alpha);
    for(let j=0;j<13;j++){
      const a=j*2.4;
      fountainBush(x+Math.cos(a)*.87,z+Math.sin(a)*.87,1.161,.42,.386,j%5===0);
    }
    for(let i=0;i<6;i++)fountainBush(x+.48*Math.cos(i*2.4),z+.49*Math.sin(i*2.4),3.16+i*.191,1.39-.058*i,1.12);
  }
  // Two beds alongside the H2 stairs, away from the main doorway.
  for(const side of [-1,1])for(let j=0;j<9;j++){
    const u=side*(20.9+2.17*(j%3)),v=1.88+2.32*Math.floor(j/3);
    const x=X(1632+.819152*u-.573576*v),z=Z(586+.573576*u+.819152*v);
    fountainBush(x,z,.194,.594,.74+(j%3)*.148,j%4===0);
  }
  for(const [i,[a,b,r]] of pits.entries()){
    const x=X(a),z=Z(b);
    if(i===1)fountainBush(x,z,.05,1.08,1.55,true);
    for(let k=0;k<9;k++){
      const angle=Math.PI*2*k/9,dist=r/S*.69;
      fountainBush(x+Math.sin(angle)*dist,z+Math.cos(angle)*dist,.02,Math.min(.52,dist*.42),.44,i%2===0&&k%3===1);
    }
  }
  // Low planting in the courtyard preserves views into the gallery.
  for(const [a,b,count,stepU,stepV] of [[1265,573,6,0,3.12],[1277,590,7,3.1,0],
     [1304,583,8,2.42,-1.93],[1310,562,5,2.6,-1.78],[1301,509,6,2.55,-1.65],
     [1264,514,6,0,3.3],[1360,583,6,2,-1.8]]){
    for(let i=0;i<count;i++){
      const u=a+stepU*i,v=b+stepV*i;
      if(!paved(u,v)&&!blocked(X(u),Z(v),.5))fountainBush(X(u),Z(v),.03,.53,.59,i%4===2);
    }
  }
  function bed(s,d,side,width) {
    const margin=s.w>=28?3.34:2.6;
    const [x,z]=s.point(d,side*(s.W/2+margin));
    const along=a=>[x+a*s.ux,z+a*s.uz];
    if(!possible(x,z,.51)||junction(s,x,z,2.7)||z>Z(899))return;
    if(![-width*.5,width*.5].every(a=>possible(...along(a),.49)))return;
    if(benches.some(([u,v])=>Math.hypot(x-u,z-v)<width*.5+1.45))return;
    const flowers=rnd()<.72,color=flowers?0xcad29a:0x9cb487;
    soil(x,.11,z,width,.22,.84,s.angle,0x564435);
    for(const dir of [-1,1]){
      solid(x-s.uz*.45*dir,.155,z+s.ux*.45*dir,width,.31,.094,s.angle,0xb3a391);
      const [a,b]=along(dir*width*.5);
      solid(a,.155,b,.088,.31,.99,s.angle,0xb3a391);
    }
    for(let a=-width/2+.18;a<width*.5;a+=.51){
      const [px,pz]=along(a),height=.8+rnd()*.28;
      for(let i=0;i<3;i++){
        (flowers&&i!==1?bloom:shrub)(px,.52,pz,1.35,height,1,s.angle+1.06*i,
          i===1?color:0xfffbea,i===2?-1.2:-.36+rnd()*.45,rnd()*.55-.27);
      }
    }
    beds.push([x,z]);occupied.push([x,z,.45]);
  }
  for(const s of segs)if(s.W>=5){
    for(let d=4;d<s.L;d+=5.4){
      for(const side of [-1,1])if(s===avenue||rnd()<.61)bed(s,d,side,4.1);
    }
  }
  // Ground cover and fallen leaves cost only a handful of nearby instance batches.
  const grass=canvasMap(T,128,(c,n)=>{
    for(let j=0;j<56;j++){
      const x=n*(.22+rnd()*.56),w=2+rnd()*7,h=16+rnd()*86,dx=rnd()*54-27;
      c.fillStyle=['#9dae43','#638437','#65894b','#a3b858','#54712c'][j%5];
      c.beginPath();c.moveTo(x,n);c.quadraticCurveTo(x,n-h*.6,x+dx,n-h);
      c.quadraticCurveTo(x+w,n-h*.56,x+w*.86,n);c.fill();
    }
  });
  const clump=batch(new T.PlaneGeometry(),new T.MeshLambertMaterial({map:grass,alphaTest:.45,side:T.DoubleSide}),
    {detail:true,name:'Cỏ chân cây',cell:95});
  const mulch=batch(new T.CircleGeometry(1,12).rotateX(-Math.PI/2),stone,{name:'Bồn gốc',cell:145});
  const fallenLeaf=new T.CircleGeometry(1,6).rotateX(-Math.PI/2);
  const petals=batch(fallenLeaf,new T.MeshLambertMaterial(),{detail:true,name:'Cánh phượng và lá rụng',cell:85});
  const leafColors=[0xbc792e,0xd29f36,0x8d7533,0x995c33,0x818a38];
  for(const [a,b,size,kind] of trees) {
    const x=X(a),z=Z(b);
    const street=x>20&&x<65&&z>17.9&&z<18.1;
    if(street){
      // A recess set into the paving, between the separate conical shrubs.
      const y=.196;
      solid(x,y+.015,z,1.206,.03,.914,0,0x685744);
      for(const side of [-1,1]){
        solid(x,y+.049,z+side*.476,1.324,.092,.07,0,0xc7beb0);
        solid(x+side*.626,y+.049,z,.078,.092,.89,0,0xc7beb0);
      }
    }
    mulch(x,street?.231:.012,z,size*.67,1,size*.61,rnd()*6.28,0x53412d);
    for(let j=0;j<9;j++){
      const angle=j*.698+rnd()*.38,l=size*(.58+rnd()*.21),h=.16+rnd()*.29;
      clump(x+Math.cos(angle)*l,(street?.224:0)+h*.47,z+Math.sin(angle)*l,.52,h,1,-angle+rnd(),0xebefb1);
    }
    if(kind==='cypress')continue;
    for(let j=0;j<(MOBILE?16:35);j++){
      const angle=rnd()*Math.PI*2,l=1.03+rnd()*4.9;
      const u=x+Math.cos(angle)*l,v=z+Math.sin(angle)*l,px=toPx(u),py=toPy(v);
      if(!insideCampus(px,py))continue;
      const asphalt=onRoad(px,py),h=asphalt?.13:paved(px,py)?.204:.018;
      const red=kind==='flame'&&rnd()<.67;
      petals(u,h,v,.032+rnd()*.058,1,.021+rnd()*.021,rnd()*6.28,
        red?(rnd()<.5?0xdc4521:0xfa6224):leafColors[j%5]);
    }
  }
  // Patches of ornamental grass soften the long walls without obstructing paths.
  for(let i=1;i<campusOutline.length;i++){
    const [a,b]=campusOutline[i-1],[u,v]=campusOutline[i],l=Math.hypot(u-a,v-b);
    for(let j=1;j<l;j+=1+rnd()*3){
      const d=1.9+rnd()*1.1,px=a+((u-a)*j-(v-b)*d)/l,py=b+((v-b)*j+(u-a)*d)/l;
      if(paved(px,py))continue;
      const h=.19+rnd()*.42;
      clump(X(px),h*.49,Z(py),.65,h,1,rnd()*6.28);
    }
  }
  // A narrow flowering border lines the front fence, with breaks at guard booths.
  for(const [x1,x2] of [[348,565],[653,917],[1010,1138],[1364,1628],[1684,1918]]){
    for(let a=x1;a<x2;a+=2.15){
      const y=920;
      if(!insideCampus(a,y)||paved(a,y)||blocked(X(a),Z(y),.53))continue;
      const h=.88+rnd()*.34;
      for(let i=0;i<2;i++){
        const flower=i===0&&rnd()<.63;
        (flower?bloom:shrub)(X(a),h*.39,Z(y),1.34,h,1,rnd()*.5-.25,
          i?0xa4bd77:0xfff4c3,i?-.98:-.1,rnd()*.23);
      }
    }
  }
  colliders.push(...furniture);
  batches.forEach(place=>place.finish());
  return {
    trees,lamps,lampMat,clearance,
    report:{palms:palmPoints.length,signs:signs.length,trees:trees.length,lamps:lamps.length,beds:beds.length,benches:benches.length},
    update(camera,time){
      wind.value=time;
      const low=window.__gfx?.low||MOBILE;
      for(const [m,n] of fronds){
        const sphere=m.boundingSphere;
        const dist=camera.position.distanceTo(sphere.center)-Math.min(36,sphere.radius);
        m.count=dist>(low?66:99)?Math.ceil(n*.50):dist>(low?29:52)?Math.ceil(n*.75):n;
      }
      for(const m of smallDetails){
        const sphere=m.boundingSphere;
        m.visible=camera.position.distanceToSquared(sphere.center)<(sphere.radius+(low?35:65))**2;
      }
    }
  };
}
