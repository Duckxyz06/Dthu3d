import {courtSign,streetDetails,kiosk} from './b-details.js';
// World coordinates in metres. From gate B the road runs north (-Z).
// The end walls face the road (+X). Each court has its own local origin.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {instances} from './garden-utils.js';
import {buildFutsalWalk} from './futsal-walk.js';
import {makeGraphics} from './row-b-art.js';

const PI=Math.PI,white=0xf5f3eb,stone=0xb8b5ac,steel=0x78929b,blue=0x15668f,red=0xaf3628,
  trim=0xe1e5e0,ink=0x202d39,glass=0x355165,rust=0x98452c,wood=0x9d6842;
const cube=new T.BoxGeometry(),drum=new T.CylinderGeometry(1,1,1,16),
  pebble=new T.IcosahedronGeometry(1,0),vase=new T.CylinderGeometry(1,.64,1,12);
const panel=new T.BufferGeometry();
const w=Math.sin(PI/12),d=Math.cos(PI/12);
panel.setAttribute('position',new T.Float32BufferAttribute([-w,-.5,d,w,-.5,d,0,.5,0],3));
panel.computeVertexNormals();
const fabric=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.86});
const wall=new T.MeshStandardMaterial({roughness:.82});
const depth=45/7.6,half=102/7.6;
export function buildRowB({FB,scene,REG,reg,lbl,addCol,addWalk,logo,pickables}){
  const potsB=[],art=makeGraphics(logo),materials=new Map();
  const house=n=>REG.find(r=>r.n==='B'+n);
  // Keep signs, paths, canopies, planting and contact shadows tied to the
  // building footprints, including the custom B1 mesh. All offsets are metres.
  const centers=[1,2,3,4,5].map(n=>house(n).z);
  const [b1,b2,b3,b4,b5]=centers,xRow=house(1).x,east=xRow+half;
  const shopZ=b2+8.96,tennisZ=(b1+b2)/2,parkingZ=(b2+b3)/2;
  const mid34=(b3+b4)/2,mid45=(b4+b5)/2;
  const beds=[
    [b1+10.921,[[-9.7,1.47,'rain'],[-1.5,1.37,'rain'],[8.74,1.35,'rain'],[13.12,1.23,'rain']]],
    [parkingZ,[[5.1,1.2,'green'],[-6,1.31,'rain']]],
    [mid34,[[2.7,1.19,'shade']]],
    [mid45-.95,[[4.37,1.18,'green'],[-6.9,1.17,'green']]]
  ];
  const planting=beds.flatMap(([z,group])=>group.map(([dx,size,kind])=>[xRow+dx,z,size,kind]));
  planting.push([east+.36,b1-8.3,1.02,'shade'],[xRow+7.9,parkingZ-3.31,.85,'green'],
    [east+1.6,mid34+.45,1.23,'rain'],[xRow-8.9,mid34+1.35,1.28,'green'],[east-.05,b5-10.06,1.12,'green']);
  const letters=b2-parkingZ-.49;
  function origin(name,x,z,yaw=0,record=null){
    const g=new T.Group();g.position.set(x,0,z);g.rotation.y=yaw;g.name=name;scene.add(g);
    if(record){g.userData.reg=record;pickables.push(g)}
    return g;
  }
  // One batch per shape and wing. Repeated printed surfaces share a map.
  function kit(g){
    const maps=new Map(),batch=shape=>instances(T,g,shape,wall,{cast:true,name:'Dãy B · '+g.name});
    const umbrellas=instances(T,g,panel,fabric,{cast:true}),cub=batch(cube),tube=batch(drum),leaf=batch(pebble),cup=batch(vase);
    const box=(x,y,z,w,h,d,color=white,rx=0,rz=0,ry=0)=>cub(x,y,z,w,h,d,ry,color,rx,rz);
    const cyl=(x,y,z,r,h,col,rz=0)=>tube(x,y,z,r,h,r,0,col,0,rz);
    const block=(x,z,w,d,o)=>addCol(g,x,z,w/2,d/2,o);
    const pole=(a,b,r,col)=>{
      const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A),p=A.add(B).multiplyScalar(.5);
      tube(p.x,p.y,p.z,r,v.length(),r,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()),col);
    };
    function print(id,geo,u=1,v=1){
      const uv=geo.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*u,uv.getY(i)*v);
      if(!maps.has(id))maps.set(id,[]);
      maps.get(id).push(geo);
    }
    const plane=(id,x,y,z,w,h,ry=0,rx=0,u=1,v=1)=>print(id,new T.PlaneGeometry(w,h).rotateX(rx).rotateY(ry).translate(x,y,z),u,v);
    const board=(id,x,y,z,w,h,edge=steel,r=.052)=>{
      box(x,y,z-.065,w+r*2,h+r*2,.118,edge);plane(id,x,y,z,w,h);
    };
    function pot(x,z,s=1){
      if(g.name.startsWith('B')||g.name.includes('Sân lưới')){
        potsB.push([g.position.x+x*Math.cos(g.rotation.y)+z*Math.sin(g.rotation.y),g.position.z-x*Math.sin(g.rotation.y)+z*Math.cos(g.rotation.y),s]);
        block(x,z,.74*s,.74*s);return;
      }
      cup(x,.2+.256*s,z,.449*s,.5*s,.449*s,0,rust);
      cyl(x,.2+.5*s,z,.475*s,.07*s,0xc76e48);
      for(let i=0;i<9;i++){
        const a=i*2.4;
        leaf(x+.23*s*Math.cos(a),.2+s*(.83+.075*(i%3)),z+.23*s*Math.sin(a),.19*s,.48*s,.19*s,-a,i%2?0x548328:0x759536,0,-.53);
      }
      block(x,z,.65*s,.65*s);
    }
    function end(){
      for(const b of [cub,tube,leaf,cup,umbrellas])b.finish();
      for(const [id,parts] of maps){
        if(!materials.has(id)){
          const net=id==='mesh',textured=['roof','brick','blind','vinyl','render'].includes(id);
          const map=art(id);
          materials.set(id,new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.83,
            transparent:net,depthWrite:!net,alphaTest:net?.001:['garage','bud','love'].includes(id)?.43:0,emissiveMap:map,emissive:0xffffff,
            emissiveIntensity:net||textured?0:.18}));
        }
        const m=new T.Mesh(mergeGeometries(parts),materials.get(id));m.name='Dãy B · '+id.split('|')[0];
        m.castShadow=id!=='mesh';m.receiveShadow=true;m.userData.noGround=true;g.add(m);
        parts.forEach(o=>o.dispose());
      }
    }
    const cylTilt=(x,y,z,r,h,col,axis)=>tube(x,y,z,r,h,r,axis,col);return {g,box,umbrellas,cyl,cylTilt,leaf,cup,pole,block,board,plane,print,pot,end};
  }
  function wing(n){
    const r=house(n),g=r.obj,a=kit(g),{box,plane,block}=a;
    const modern=n===6,L=modern?141/7.6:half,D=modern?41/7.6:depth,F=modern?3.52:3.56,
      floors=modern?5:3,H=F*floors,stair=n===2||n===4,bal=D+1.97,count=modern?11:7,step=L*2/count;
    const rail=modern?0x95b2cf:trim;
    g.name='Giảng đường B'+n;
    for(let i=0;i<=count;i++){
      const x=(i-count/2)*step;
      box(x,H*.5,bal,.31,H,.34,modern?0x779cbf:0xe5e4da);
      if(modern){
        for(let f=0;f<floors;f++)box(x,(f+.5)*F,bal+.18,.057,F-.22,.022,0xba5c58);
        box(x+.113,H*.5,bal+.176,.063,H,.024,0xc9ddec);
      }
      block(x,bal,.3,.34);
    }
    for(let k=0;k<floors;k++){
      const y=k*F;
      box(0,y+.038,D+1,L*2+.5,.23,2.47,rail);
      if(k){
        addWalk(g,0,D+1,L+.11,1.22,y+.15);
        if(!stair)block(0,bal,L*2,.12,{lo:y,hi:y+1.22});
        else{
          block(-L+2.415,bal,4.83,.12,{lo:y,hi:y+1.22});
          block(3.26,bal,2*L-6.52,.12,{lo:y,hi:y+1.22});
        }
        for(const s of [-1,1]){
          box(s*L,y+.62,D+1,.17,.95,2,rail);block(s*L,D+1,.16,2,{lo:y,hi:y+1.12});
        }
        if(!modern){
          const inset=stair?6.54:0;
          box(inset/2,y-.035,bal+.32,2*L+.24-inset,.11,.67,red,.33);
          plane('roof',inset/2,y+.023,bal+.34,L*2+.27-inset,.69,0,-PI/2+.33,15-inset*.52,.5);
        }
      }
      for(let i=0;i<count;i++){
        const x=(i+.5-count/2)*step;
        if(!k&&n===5&&x>3)continue;
        if(k||Math.abs(x)>1.4){
          // Recessed blue timber frames with glazed leaves and louvres above.
          box(x,y+1.41,D+.029,2.86,2.51,.08,0xadc3ca);
          box(x,y+1.81,D+.081,2.55,1.39,.032,modern?0x476488:glass);
          for(let j=-3;j<=3;j++)box(x+j*.427,y+1.79,D+.106,.051,1.48,.04,0xc0d2d5);
          box(x,y+1.93,D+.117,2.59,.043,.03,trim);
          box(x,y+2.91,D+.032,2.76,.32,.08,ink);
          for(const m of [-1,0,1])box(x,y+2.91+.112*m,D+.105,2.79,.046,.11,white);
        }
        box(x,y+F-.26,D+1,.95,.058,.21,0xfff3c7);
        if(!k)continue;
        if(stair&&i===1){
          box(x-step*.398,y+.604,bal,step*.201,1.01,.16);
          box(x+step*.39,y+.604,bal,step*.218,1.01,.16);continue;
        }
        box(x,y+.335,bal,step,.44,.18,rail);
        for(let j=0;j<3;j++)box(x,y+.59+j*.23,bal,step,.06,.08,modern?white:steel);
        if(modern){
          box(x,y+.77,bal+.01,.88,.61,.16,rail);
          for(const s of [-1,1])box(x+s*.207,y+.79,bal+.11,.272,.272,.055,trim,0,PI/4);
        }else for(let j=-3;j<=3;j++)box(x+j*.448,y+.81,bal,.04,.6,.04,steel);
        if(n===5&&i!==2){
          plane('blind',x,y+2.53,bal+.225,step-.27,1.72,0,.083,2.5,1);
          for(const side of [-1,1])box(x+side*(step*.5-.139),y+2.53,bal+.259,.023,1.73,.033,0x2c655e,.083);
          box(x,y+1.68,bal+.306,step-.25,.054,.081,0x0e5351);
        }
      }
    }
    box(0,H+.1,1,L*2+1.2,.42,2*D+3.4,white);
    if(modern){
      r.entry={x:r.x+Math.sin(g.rotation.y)*(bal+2.4),z:r.z+Math.cos(g.rotation.y)*(bal+2.4)};
      box(0,H+.44,1,L*2+1.56,.37,2*D+3.73,0x98b5cc);
      for(const side of [-1,1]){
        const x=side*step*3;
        box(x,H/2,bal+.18,step-.31,H,.38,0x795f54);
        for(let j=0;j<floors;j++)box(x,j*F+.08,bal+.385,step-.32,.131,.018,0xa2735c);
        for(let j=-2;j<=2;j++)box(x+j*.688,H/2,bal+.389,.05,H,.045,trim);
        for(let k=0;k<floors;k++){
          const y=k*F;
          for(let j=0;j<3;j++)box(x,y+.51+j,bal+.4,step-.27,.049,.05,trim);
          box(x,y+1.99,bal+.55,1.36,.97,.076,0x45596c,.28);
          for(const j of [-1,0,1])box(x+j*.68,y+1.99,bal+.612,.043,1,.054,white,.28);
        }
      }
      a.board('plaque|B6',step-.05,3.43,bal+.24,1,.88);
    }else{
      // Shallow four-sided tiled rim. Narrow the upper edge at each hip.
      const x=L+.75,z=D+1.81,h=H+.26;
      box(0,h+.47,1,2*x-1.98,.83,2*z-1.98,0xa29c90);
      for(let j=0;j<4;j++){
        const u=j%2?z:x,v=j%2?x:z;
        const p=new T.PlaneGeometry(2*u,1.35),pos=p.attributes.position;
        for(let k=0;k<4;k++){
          const top=pos.getY(k)>0?1:0;
          pos.setXYZ(k,Math.sign(pos.getX(k))*(u-1.04*top),h+.94*top,v-1.04*top);
        }
        p.computeVertexNormals();p.rotateY(j*PI/2).translate(0,0,1);
        a.print('roof',p,u,1);
      }
      box(0,h+.96,1,2*x-1.94,.13,2*z-1.94,0xccc7bc);
    }
    if(!modern){
      for(let i=0;i<=count;i++){
        const u=(i-count/2)*step;
        for(let k=1;k<floors;k++){
          box(u,k*F-.38,bal-.283,.37,.19,.72,0xdddcd4);
          box(u,k*F-.547,bal-.171,.32,.17,.52,0xe4e3db);
        }
        box(u,.327,bal,.36,.384,.388,0xb6b7ad);
      }
      // Fascia tiles are visible from the street even at a shallow angle.
      for(const s of [-1,1]){
        const width=2*D+3.541;
        for(let t=0;t<3;t++){
          plane('roof',s*(L+.766-t*.037),H+.362+t*.13,1,width-.12*t,.159,s*PI/2,-.264,7.54,.164);
          box(s*(L+.756-t*.037),H+.295+t*.13,1,.043,.028,width-.12*t,0x692f23);
        }
        for(const j of [-1,1])box(s*(L+.704),H+.003,1+j*(width/2-.04),.082,.361,.094,0xcac8bc);
      }
    }
    if(stair){
      const start=-L+1.53,run=3.38,stop=start+run,mid=(start+stop)*.5;
      const side1=bal+.94,side2=bal+2.53;
      box(mid,H*.49,bal+1.74,run+.12,H*.98,.19,rust);
      plane('brick',mid,H*.49,bal+1.84,run+.12,H*.98,0,0,1.83,5);
      plane('brick',mid,H*.49,bal+1.637,run+.12,H*.98,PI,0,1.83,5);
      block(mid,bal+1.74,run+.12,.18);
      for(let k=0;k<3;k++){
        const y=.155+k*F;
        box(stop+.8,y-.14,bal+1.72,1.72,.277,3.48,white);
        addWalk(g,stop+.8,bal+1.61,.86,1.88,y);
        box(stop+1.57,y+.48,bal+1.72,.16,1.03,3.42);
        if(!k)block(stop+1.57,bal+1.72,.15,3.42);
        if(k===2)continue;
        box(start-.81,y+F/2-.138,bal+1.72,1.65,.275,3.48);
        addWalk(g,start-.81,bal+1.72,.85,1.73,y+F/2);
        block(start-1.586,bal+1.72,.14,3.4,{lo:y+F/2-.3,hi:y+F/2+1});
        for(const [lift,height] of [[.31,.89],[.93,.13]]){
          box(start-1.58,y+F/2+lift,bal+1.72,.17,height,3.5);
          box(start-.82,y+F/2+lift,bal+3.39,1.67,height,.17);
          box(stop+.83,y+F+lift,bal+3.39,1.75,height,.17);
          box(mid,y+F*.75+lift,bal+3.39,Math.hypot(run,F/2)+.12,height,.18,white,0,Math.atan2(F*.5,run));
        }
        for(const [z,u,v] of [[side1,y+F/2,y],[side2,y+F/2,y+F]]){
          for(let j=0;j<11;j++){
            const top=u+(v-u)*(j+(u>v?0:1))/11;
            box(start+(j+.5)*run/11,top-.139,z,run/11+.006,.278,1.47,trim);
          }
          // Rounded nosing and the underside of the metal rail.
          for(let j=0;j<11;j++){
            const t=u+(v-u)*(j+(u>v?0:1))/11;
            box(start+(j+(u>v?.969:.031))*run/11,t-.012,z,.044,.033,1.458,0xa69f94);
          }
          // Continuous concrete soffit below the eleven treads.
          box(mid,(u+v)*.5-.268,z,Math.hypot(run,F/2)+.089,.202,1.528,0xd5d4cb,0,Math.atan2(v-u,run));
          for(const s of [-1,1])box(mid,(u+v)*.5-.183,z+.724*s,Math.hypot(run,F/2),.268,.077,white,0,Math.atan2(v-u,run));
          addWalk(g,mid,z,run/2,.752,u,v,'x');
        }
      }
      block(mid+.05,bal+3.4,run+3.12,.15);
    }
    a.end();
  }
  for(let i=2;i<=6;i++)wing(i);
  function umbrella(a,x,z,color,edge,r=1.42,h=2.66,striped=false){
    const {cyl,box,pole}=a;
    cyl(x,h/2+.14,z,.036,h,steel);cyl(x,.265,z,.266,.13,stone);
    for(let i=0;i<12;i++){
      const t=i*PI/6,s=r*.96,u=Math.sin(t),v=Math.cos(t),col=i%3===0?color:i%3===1?white:edge;
      box(x+s*u,h-.431,z+s*v,r*.521,.19,.054,edge,0,0,t);
      pole([x,h,z],[x+s*u,h-.38,z+s*v],.018,trim);
      if(!striped)a.umbrellas(x,h-.215,z,r,.43,r,t,col);
    }
    a.block(x,z,.18,.18);
  }
  function scooter(a,x,z,col,angle=.3){
    const c=Math.cos(angle),s=Math.sin(angle);
    const part=(u,y,v,w,h,d,shade,tilt=0)=>a.box(x+u*c+v*s,y,z-u*s+v*c,w,h,d,shade,0,tilt,angle);
    for(const u of [-.593,.593]){
      for(const [r,d,color] of [[.255,.14,0x1c2126],[.165,.152,steel],[.065,.175,ink]]){
        const axis=new T.Quaternion().setFromEuler(new T.Euler(PI/2,angle,0,'YXZ'));
        a.cylTilt(x+u*c,.463,z-u*s,r,d,color,axis);
      }
    }
    // Panels curve over the rear wheel and narrow at the footwell.
    part(-.573,.684,0,.518,.173,.39,col,-.25);
    part(.433,.877,0,.229,.381,.436,col,.39);
    part(.454,.924,0,.118,.368,.444,0x25313d,.43);
    part(.621,.643,0,.376,.077,.184,col,-.09);
    part(-.702,.471,0,.32,.102,.192,0x343a40,-.35);
    for(const s of [-1,1]){
      part(.527,.542,s*.11,.053,.331,.053,0x9b9e9d,.192);
      part(-.467,.649,s*.211,.417,.049,.019,0xc2cccc,-.193);
      part(.553,1.192,s*.146,.116,.074,.063,0xf1a050,.35);
    }
    part(-.25,.696,0,1.147,.263,.437,col,-.15);
    part(-.33,.87,0,.957,.158,.453,ink,-.11);
    part(.3,.634,0,.537,.15,.403,0x464648);
    part(.48,.906,0,.204,.656,.383,col,.258);part(.474,1.214,0,.178,.155,.344,0xf4ecca);
    part(.396,1.197,0,.077,.062,.675,ink);part(-.81,.79,0,.093,.102,.24,0xd52322);
    part(-.74,.63,0,.06,.183,.22,white,.18);
    for(const t of [-1,1]){
      part(.42,1.32,t*.267,.026,.22,.026,steel,.36);
      part(.39,1.42,t*.267,.064,.093,.17,ink);
    }
  }
  function barrier(a,x,z,length){
    const n=Math.ceil(length/.66);
    for(let i=0;i<n;i++)a.box(x-length/2+(i+.5)*length/n,.68,z,length/n,.057,.068,i%2?white:red);
    for(const i of [-1,0,1])a.box(x+length*i*.441,.445,z,.061,.49,.06,stone);
    a.block(x,z,length,.09);
  }
  function stools(a,x,z,col=blue){
    a.box(x,.607,z,.363,.065,.336,col);
    for(const t of [-1,1])a.box(x+t*.151,.407,z,.05,.39,.275,col,0,t*.13);
  }
  function shelf(a,x,z,length,rows){
    a.box(x,1.36,z-.237,length,2.33,.097,0x34444a);
    const colors=[0xc0312c,0xc9e3ee,0x179589,0xf7b531,0x3165a8,0xec6435,0x7e983a];
    for(let j=0;j<rows;j++){
      const y=.44+j*.42;
      a.box(x,y,z,length,.064,.43,trim);
      if(length<5.2){kiosk(a,x,y,z,length,j);continue}
      for(let k=0;k<Math.floor(length/.216);k++){
        a.box(x-length/2+.123+k*.216,y+.168,z,.177,.266,.212,colors[(j*5+Math.floor(k/2))%7]);
        a.box(x-length/2+.123+k*.216,y+.191,z+.11,.143,.062,.012,white);
      }
    }
    a.block(x,z,length,.43);
  }
  for(let i=1;i<=5;i++){
    const r=house(i),g=origin('B'+i+' · mặt đường',east,r.z,PI/2,r);
    r.entry={x:-18.9,z:r.z};r.entryYaw=PI/2;
    const a=kit(g),{box,plane,board,cyl,block,pot}=a;
    streetDetails(i,a);
    const plaque=(x,y,z)=>board('plaque|B'+i,x,y,z,1.056,.947,trim,.026);
    const marquee=(x,z,w,d)=>{
      box(x,3.336,z-d/2,w,.174,d,0xb4b9b5);cyl(x,3.342,z,.137,w,0xabaeb0,PI/2);
      for(const k of [-1,1])a.pole([x+w*.42*k,3.39,z],[x+w*.42*k,4.62,z-d],.018,steel);
    };
    // Rain marks on rendered gables, conduit, wall brackets and floodlamps.
    if(i===4||i===5){
      const bottom=i===5?3.58:.21;
      plane('render',0,(bottom+10.52)/2,.018,11.735,10.52-bottom);
      box(4.74,4.727,.151,.406,.335,.101,0x28383d,.22);
      box(4.74,4.735,.213,.341,.254,.031,0xc8d1c6,.22);
      a.pole([4.74,4.62,.057],[4.64,4.2,.085],.018,0x494b49);
      for(const x of [-5.51,5.48]){
        cyl(x,7.08,.089,.041,6.88,trim);
        for(let j=0;j<5;j++)box(x,4.09+j*1.328,.108,.134,.059,.108,0x78888c);
      }
    }
    if((i===1&&!FB)||i===2||i===3){
      const h=i===3?4.29:3.681;
      for(const x of [-5.28,5.34]){
        cyl(x,5.69,.111,.038,10.25,steel);
        for(let k=0;k<4;k++)box(x,4.66+k*1.735,.106,.114,.057,.136,ink);
        const pt=t=>[x*(1-t)+t*1.26,h-.225*Math.sin(PI*t),.277];
        for(let j=0;j<9;j++)a.pole(pt(j/9),pt((j+1)/9),.015,0x303335);
      }
    }
    if(i===3){
      // The right hand return of B3 has a stack of compressor units.
      for(let k=0;k<3;k++){
        const y=1.051+k*3.528;
        for(let j=0;j<4;j++){
          const z=-2.024-j*5.353;
          box(6.134,y,z,.533,.709,1.091,0xc7c9c4);
          box(6.423,y,z,.063,.611,.934,0x697475);
          for(let l=-4;l<=4;l++)box(6.467,y+l*.061,z,.03,.027,.953,trim);
          for(const s of [-1,1])box(6.137,y-.381,z+s*.38,.617,.054,.078,steel);
        }
      }
      for(let k=0;k<2;k++){
        const u=-2.99+k*3.34;
        box(u,1.66,.651,.043,2.434,.074,stone);
        box(u,2.612,.658,2.926,.063,.065,stone);
        for(let j=0;j<4;j++)box(u-.97+j*.647,2.434,.679,.066,.299,.044,steel);
      }
    }
    if(i===5){
      // Canteen utensils and serving carts just inside the portico.
      for(const x of [-4.66,4.667]){
        box(x,1.39,-2.396,1.249,.14,.714,0x928470);
        for(const s of [-1,1]){
          box(x+.547*s,1.303,-2.42,.056,2.18,.069,0xa4a39e);
          for(const z of [-2.145,-2.76])cyl(x+.52*s,.337,z,.098,.056,ink,PI/2);
        }
        box(x,.802,-2.387,1.152,.785,.759,0x807266);
        for(let j=0;j<5;j++)for(let k=0;k<2;k++){
          cyl(x-.436+.21*j,1.563+k*.143,-2.392,.069,.144,k?0xa9cdd2:0xb68149);
        }
      }
      board('menu',4.602,1.053,2.239,.631,.94,white,.024);
      for(const s of [-1,1])box(4.602+s*.239,.642,2.166,.042,.911,.05,steel,-.193);
      block(4.6,2.146,.64,.174);
      scooter(a,8.472,1.088,0x414c58,-.651);block(8.472,1.088,1.46,1.084);
      for(const x of [-3.012,2.989,5.735]){
        board('menu',x,1.849,.285,.279,.486,trim,.007);
      }
    }
    if(i===1){
      if(!FB){
      // The original detailed B1 mesh also contains an older printed banner.
      r.obj.traverse(m=>{if(['Billboard','Frame','SignB1','SignBand'].includes(m.material?.name))m.visible=false});
      board('football',1.081,7.238,.385,9.232,5.73,0x594e43,.071);plaque(-4.878,3.55,.41);
      box(1,1.72,.186,6.75,3.17,.31,0xb6a072);
      for(let k=0;k<38;k++)box(1,.24+k*.077,.353,6.37,.028,.037,0x907c50);
      for(const k of [-1,1])box(1+3.32*k,1.77,.46,.48,3.27,1.01,stone);
      board('line|THƯỜNG TRỰC BAN TƯ VẤN SINH VIÊN|#dfd9ca|#614021',1,3.04,.62,5.986,.417,stone);
      marquee(1,2.18,7.72,2.06);block(1,.36,7.22,.66);
      box(1,.221,1.226,7.56,.058,1.73,0x40682c);
      // Banner, blue striped shades and tiles along the south colonnade.
      for(let k=0;k<7;k++){
        const u=-1.94-k*3.82;
        for(let j=1;j<3;j++){
          const h=j===2?1.48+(k%3)*.339:.68+(k%2)*.308;
          plane('vinyl',-6.17,3.4*(j+1)-h*.5-.18,u,3.35,h,-PI/2,.05);
          box(-6.226,3.4*(j+1)-h-.18,u,.052,.064,3.41,steel);
        }
        box(-6.307,3.238,u,.93,.121,3.85,red,0,.32);
      }
      plane('line|TRUNG TÂM DỊCH VỤ LỮ HÀNH - TRẢI NGHIỆM GIÁO DỤC|#f7f4e9|#173c86',-6.104,2.78,-12.92,14.8,.607,-PI/2);
      }
      board('motto',-8.49,3.628,1.442,5.03,.79,blue);
      for(const t of [-1,1]){
        const x=-8.49+t*2.49;
        cyl(x,2.16,1.35,.055,4.02,blue);cyl(x,2.16,1.039,.039,3.99,blue);
        for(let j=0;j<9;j++)box(x,.467+j*.391,1.186,.042,.045,.33,blue);
        block(x,1.21,.12,.41);
      }
      board('seal',7.24,1.48,2.62,6.879,1.872,blue);
      for(const x of [4.51,7.24,9.98])box(x,.547,2.54,.048,.708,.049,steel);
      block(7.24,2.54,6.92,.131);
    }
    if(i===2){
      board('five',-.11,7.066,.238,11.26,6.475,0x756558,.059);
      plaque(6.82,4.034,.428);
      board('notice',-1.17,1.63,1.126,7.53,1.683,steel,.075);
      box(-1.17,2.682,.965,7.98,.087,1.474,0x427069,.166);
      for(let j=0;j<7;j++){
        box(-4.93+j*1.252,1.63,1.167,.029,1.738,.05,steel);
        if(j%2===0)box(-4.93+j*1.252,1.372,1.023,.071,2.41,.068,steel);
      }
      block(-1.17,1.04,7.5,.16);
      board('line|TRƯỜNG ĐẠI HỌC ĐỒNG THÁP|#13674d|#fcfcf5',4.74,2.34,.15,1.65,.29);
      board('line|BỆNH XÁ THÚ Y|#f9f7ee|#b83927',4.74,1.898,.15,1.65,.52);
      // White and blue lettering at the entrance to the motorcycle court.
      box(letters,.316,3.29,6.748,.23,1.54,0x9e9b8c);
      box(letters,.449,3.29,6.952,.144,1.58,0xf1ede2);
      box(letters,.315,2.17,7.53,.239,1.65,0x426731);
      courtSign(g,letters);
      block(letters,2.85,6.89,2.21);
      pot(letters+4.077,3.25,1.15);barrier(a,letters+5.9,1.05,2.36);
    }
    if(i===3){
      board('vstep',.61,7.339,.244,10.257,5.99,steel);
      plaque(-6.84,4.06,.431);
      marquee(-1.58,2,8.422,1.976);
      box(-1.271,1.705,.24,7.388,3.192,.329,stone);
      for(const u of [-2.99,.35]){
        box(u,1.56,.489,2.952,2.642,.145,ink);
        for(const s of [-1,1]){
          box(u+s*.71,1.64,.578,1.38,2.409,.055,0x223b48);

          box(u+s*.71,1.248,.615,1.418,.058,.018,0x9eac9d);
          box(u+s*.71,2.378,.615,1.418,.046,.018,steel);
        }
      }
      board('line|PHÒNG TRUYỀN THỐNG|#e3ded3|#715030',-1.374,3.03,.575,4.03,.435,stone,.022);
      plane('relief',4.045,1.977,.18,3.49,3.603);
      box(-1.262,.228,1.129,7.284,.065,1.707,0x2b5a31);block(-1.262,.337,7.321,.606);
      for(const u of [-4.467,5.491])box(u,4.188,.312,.477,.229,.284,ink,.35);
      pot(7.782,1.757,1.33);
      for(const side of [-1,1]){
        box(side*5.25,1.437,.183,.063,2.151,.076,stone);
      }
    }
    if(i===4){
      plaque(6.845,4.045,.429);
      board('hsk',7.94,1.624,2.47,4.471,2.828,0xdceade,.044);block(7.94,2.368,4.51,.18);
      for(const x of [5.982,9.82])box(x,1.073,2.363,.064,1.788,.084,steel);
      barrier(a,12.91,1.164,5.59);
      for(const x of [-5.72,5.73])cyl(x,5.464,.055,.043,10.48,trim);
      pot(-2.755,2.114,.933);
    }
    if(i===5){
      // The canteen stays open to the street even when distant interiors unload.
      box(0,.121,-4.91,11.31,.16,10.214,0xb4aaa0);addWalk(g,0,-4.91,5.65,5.1,.203);
      box(0,3.501,-4.91,11.31,.092,10.214,0xb1aba0);
      for(const x of [-5.56,5.56])box(x,1.851,-4.91,.187,3.33,9.702,0x818c8b);
      for(const x of [-3.472,3.472]){box(x,1.842,-8.776,4.424,3.312,.14,0x736857);block(x,-8.776,4.424,.14)}
      for(let k=0;k<9;k++)box(0,3.31,-.831-k*.898,11.17,.214,.166,0x9b9d91);
      for(let j=0;j<5;j++){
        const x=(j-2)*1.05;
        a.cyl(x,2.974,-1.71,.017,.56,ink);
        a.cup(x,2.666,-1.71,.151,.253,.151,0xbc402a);a.cyl(x,2.523,-1.71,.089,.029,0xffd693);
      }
      plaque(-6.923,4.068,.427);
      marquee(.03,1.664,14.658,1.65);
      board('canteen',1.63,4.046,1.789,6.517,1.328,trim,.042);
      for(const u of [-5.715,-3.014,2.991,5.721]){
        box(u,1.853,.061,.367,3.395,.416);block(u,.028,.36,.368);
      }
      for(const u of [-4.23,3.877])umbrella(a,u,1.404,0x238cca,0x0e6caa,1.278,2.657);
      for(const u of [-3.32,3.398])for(const z of [-1.54,-4.563,-7.194]){
        box(u,1.017,z,2.267,.112,1.01,wood);block(u,z,2.44,1.952);
        for(const s of [-1,1]){
          box(u+s*.83,.57,z,.135,.824,.764,steel);
          for(const v of [-1,1])stools(a,u+.63*v,z+.835*s,s===1?blue:red);
        }
      }
      for(const x of [-3.42,3.39])shelf(a,x,-8.391,2.713,5);
      box(-4.753,.723,.62,1.6,1.079,.76,red);box(-4.753,1.269,.62,1.618,.083,.795,white);
      board('line|KEM MÁT|#bd2016|#fff0ab',-4.753,.74,1.04,1.408,.386,red);
      block(-4.753,.612,1.63,.86);pot(-2.361,.886,.88);pot(5.25,.871,1.142);
      stools(a,2.236,1.352,red);
      for(const x of [-2.51,2.51])for(const z of [-1.62,-5.82])box(x,3.39,z,2.742,.064,.231,0xffffdb);
    }
    if(i===4||i===5){
      const b=i===4?10.42:6.53;
      box(b,.684,1.586,.593,.978,.64,0x18704a);box(b,1.202,1.59,.691,.095,.75,0x2f965e);block(b,1.59,.58,.623);
    }
    a.end();
  }
  // Utility cabinet by the entrance to the B1 motorcycle shelter.
  {
    const a=kit(origin('Tủ điện cạnh mái che',-19.68,84.365,PI));
    a.box(0,.249,0,1.34,.328,.84,0x908e83);
    a.box(0,1.287,0,1.24,1.824,.718,0x888f92);
    for(let s of [-1,1]){
      a.box(.304*s,1.299,.373,.565,1.696,.049,0xb4b7b1);
      a.box(.081*s,1.237,.417,.038,.175,.091,0x424949);
      for(let k=0;k<8;k++)a.box(.304*s,.563+k*.043,.406,.458,.023,.022,0x646962);
    }
    a.board('line|CẨN THẬN CÓ ĐIỆN|#f8eee0|#ae3626',-.238,1.757,.41,.63,.244,steel,.012);
    a.box(0,2.26,0,1.345,.105,.799,0x777f83);
    a.block(0,0,1.36,.848);a.end();
  }
  // The shop occupies the B2 side of the gap. Its open front faces east.
  {
    const g=origin('Cửa hàng tiện lợi',east,shopZ,PI/2);
    const shop=reg('Cửa hàng tiện lợi',g,east-2.3,shopZ,4.93,'tt');
    shop.entry={x:-18.72,z:shopZ};shop.entryYaw=PI/2;
    const a=kit(g),{box,block,board}=a;
    box(0,2.42,-3.58,5.72,4.6,.18,0x666159);block(0,-3.58,5.73,.19);
    box(0,4.628,-1.717,5.93,.226,4.097,stone);
    box(0,3.185,-1.714,5.88,.174,4.04,0x958c80);
    box(0,.192,-1.79,5.641,.036,3.849,0x777064);
    for(const s of [-1,1]){
      box(2.767*s,2.41,-1.74,.23,4.55,3.827,0xdacbad);
      box(2.529*s,1.655,.06,.688,2.913,.389,0xc7bfa9);
      box(2.191*s,1.652,.21,.094,2.928,.162,red);
      block(2.64*s,-1.758,.43,3.946);
      box(1.20*s,3.053,-1.107,1.69,.076,.202,0xffecc0);
    }
    a.plane('line|CỬA HÀNG TIỆN LỢI|#f5da83|#9e2e20',-2.971,4.022,-1.396,3.46,.918,-PI/2);
    for(const s of [-1,1]){
      a.plane('menu',s*2.567,1.899,.27,.42,.659);
      box(s*2.192,3.006,.279,.079,.354,.068,0x983024);
    }
    box(1.47,1.918,-.309,1.467,.081,.754,0x473b2b);
    for(let n=0;n<3;n++){
      a.plane('line|'+['CÀ PHÊ','TRÀ TẮC','NƯỚC MÁT'][n]+'|#f5e6bf|#6a3a28',.965+.511*n,1.809,.103,.45,.169);
      a.cyl(1.01+.501*n,2.072,-.11,.084,.25,n%2?0xcd9c58:0x884623);
    }
    board('shop',0,4.011,.362,5.849,1.427,0xece4cd);
    box(0,3.19,.351,5.96,.079,.224,0x114572);
    shelf(a,0,-3.109,5.151,5);shelf(a,-1.54,-.866,1.17,5);
    box(1.45,.764,-.456,1.483,1.118,1.268,red);block(1.45,-.453,1.49,1.27);
    box(1.45,1.346,-.456,1.55,.082,1.309,white);
    board('line|NƯỚC GIẢI KHÁT|#dc3429|#fff0aa',1.45,.876,.21,1.368,.306,red);
    for(let j=0;j<5;j++)a.cyl(1+j*.235,1.584,-.057,.078,.393,j%2?0xfaa948:0x5abcb2);
    for(const x of [-3.197,-.388,2.413])umbrella(a,x,1.693,x>0?red:0x418d63,0xf2bd2a,1.461,2.872,true);
    for(const x of [-3.197,-.388,2.413]){
      a.plane('line|CỬA HÀNG TIỆN LỢI|#f1d52a|#c13422',x,2.446,3.132,.733,.138);
      a.cyl(x,.307,1.693,.278,.132,0x514a41);
      for(let i=0;i<12;i++){
        const t=i*PI/6;
        a.umbrellas(x,2.683,1.693,1.468,.435,1.468,t,i%2?0xf6f0da:x>0?0xc4392c:0x498687);
      }
    }
    stools(a,1.413,1.281,0x3957af);stools(a,1.927,.9,red);
    scooter(a,-1.87,1.068,0xcb2720,-.32);block(-1.87,1.068,1.71,.586);
    a.end();
  }
  // Blue playing surface and tall green mesh between B1 and the shop.
  {
    const g=origin('Sân lưới B1 – B2',xRow-1.925,tennisZ),a=kit(g),{box,plane,block,pot}=a;
    box(0,.218,0,21.613,.042,12.303,0x427556);addWalk(g,0,0,10.815,6.16,.245);
    box(0,.242,0,17.254,.015,8.644,0x316c9c);
    for(const s of [-1,1]){
      for(const z of [3.486,4.314])box(0,.253,z*s,17.245,.009,.061);
      for(const x of [4.54,8.61])box(x*s,.255,0,.057,.013,x===4.54?6.949:8.669);
      for(let i=0;i<=8;i++)box(-10.8+i*2.7,2.354,6.147*s,.069,4.334,.075,0x154333);
      for(let i=0;i<=4;i++)box(10.8*s,2.354,-6.147+i*3.073,.067,4.334,.068,0x154333);
      for(const h of [.39,4.462]){
        box(0,h,s*6.147,21.655,.053,.062,0x235541);
        box(s*10.8,h,0,.067,.056,12.331,0x235541);
      }
      plane('mesh',0,2.353,6.147*s,21.6,4.232,0,0,36,7);
      plane('mesh',10.8*s,2.353,0,12.294,4.232,PI/2,0,20,7);
      block(0,6.147*s,21.6,.115);block(10.8*s,0,.1,12.228);
      box(0,.824,s*4.82,.073,1.19,.075,ink);
    }
    box(0,.253,0,9.139,.012,.063);plane('mesh',0,.807,0,9.654,1.033,PI/2,0,23,3);
    box(0,1.336,0,.05,.062,9.651);
    for(let k=0;k<3;k++)pot(11.52,.003+2.569*k,.93);
    a.end();
  }
  function shelter(name,x,z,w,d,c,side=false){
    const a=kit(origin(name,x,z,side?PI/2:0)),{box,block,pole}=a;
    const top=2.66,rise=w*(name.includes('nhà xe 3')?.154:.195);
    const pt=(t,v)=>[w*.5*Math.sin(t),top+rise*Math.cos(t),v];
    for(let i=0;i<14;i++){
      const a0=PI*(i/14-.5),a1=a0+PI/14,[u,y]=pt(a0,0),[v,h]=pt(a1,0);
      box((u+v)/2,(y+h)/2,0,Math.hypot(v-u,h-y)+.024,.056,d,c,0,Math.atan2(h-y,v-u));
      for(const k of [-.496,-.25,0,.25,.496])pole(pt(a0,d*k),pt(a1,d*k),.042,steel);
    }
    for(const s of [-1,1]){
      box(w*.5*s,top,0,.084,.121,d,steel);
      for(const k of [-.485,0,.485]){
        const u=w*.49*s,v=k*d;
        box(u,1.438,v,.073,2.463,.079,steel);block(u,v,.1,.1);
      }
    }
    a.end();
  }
  shelter('Mái vòm nhà xe Cổng B',-26.81,83.07,4.21,16.094,0x1779a8,true);
  shelter('Mái che bên căn tin',xRow+2.76,mid45-3.49,2.977,21.398,0x91c1ad,true);
  // The planters and bay breaks leave pedestrian paths down each side.
  for(const [name,x,z,count] of [['Bãi xe B2',xRow-.255,parkingZ,21],['Xe Cổng B',-26.65,83.07,13]]){
    const a=kit(origin(name,x,z)),two=count>16;
    for(let i=0;i<count;i++){
      const u=(i-(count-1)/2)*1.014;
      if(two&&(Math.abs(u)<1.85||Math.abs(u-5.36)<1.49||Math.abs(u+5.74)<1.424))continue;
      for(const s of two?[-1,1]:[1]){
        // Keep the second row clear of the lower flight and its landing.
        if(two&&s>0&&u>6.9)continue;
        const v=two?s*1.58:0;
        scooter(a,u,v,[ink,0x30475e,0x8e202b,0xf0eee2,0x34383c,0x245484][i%6],PI*.41*s);
        a.block(u,v,.706,1.759,{lo:-1,hi:1.53});
      }
    }
    a.end();
  }
  for(const [z,group] of beds){
    const banyan=z===beds[0][0];
    const a=kit(origin('Bồn cây dãy B',0,z));
    for(const [dx] of group){
      const x=xRow+dx;
      const r=banyan?1.365:.794;
      a.cyl(x,.363,0,r,.362,rust);
      a.cyl(x,.556,0,r+.062,.076,0xd9c4a5);a.cyl(x,.596,0,r-.08,.02,0x454e29);a.block(x,0,r*1.53,r*1.53);
      if(!banyan)for(let k=0;k<12;k++){
        const t=k*PI/6,dx=Math.sin(t)*r,dz=Math.cos(t)*r;
        a.leaf(x+dx*.7,.715,dz*.7,.302,.234,.21,-t,k%3?0x59892f:0x729130);
      }
      if(banyan&&dx!==13.12){
        const u=x;
        a.box(u,.65,-2.6,2.315,.133,.592,wood);a.box(u,1.061,-2.87,2.315,.353,.119,wood);
        for(const s of [-1,1])a.box(u+.941*s,.419,-2.6,.125,.53,.556,steel);
        a.block(u,-2.6,2.3,.606);
      }
    }
    a.end();
  }
  {
    const a=kit(origin('Vòm triết lý giáo dục',-12.895,mid45-1)),{box,pole,block}=a;
    const radius=5.033,y=x=>5.023+1.683*(1-x*x/(radius*radius));
    for(const s of [-1,1])for(const z of [-.254,.254]){
      const x=s*radius;
      box(x,2.613,z,.091,4.932,.11,blue);block(x,0,.172,.626);
      for(let k=0;k<10;k++)box(x,.42+.453*k,0,.066,.045,.591,steel);
    }
    const arc=new T.PlaneGeometry(2*radius,.872,40,1),pos=arc.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+y(pos.getX(i)));
    arc.translate(0,0,.337);a.print('arc',arc);
    const reverse=arc.clone().translate(0,0,-.674),uv=reverse.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));
    a.print('arc',reverse);
    for(let i=0;i<40;i++){
      const x=radius*(i/20-1),u=x+radius/20;
      for(const t of [-1,1])box((x+u)/2,(y(x)+y(u))/2+t*.474,0,Math.hypot(x-u,y(x)-y(u))+.014,.107,.692,0x12698a,0,Math.atan2(y(u)-y(x),u-x));
    }
    for(let i=-7;i<=7;i++){
      const x=i*.643,h=y(x);
      pole([x,h+.431,0],[x,h+1.667,0],.016,steel);
      const cloth=[0xf3aa07,0xf45845,0x15976a,0xa856ce,0x3b8dd1,0xf4db4a][(i+7)%6];
      for(let j=0;j<4;j++)box(x+.029*j+.04,h+1.036+.219*j,.062*Math.sin(j+i),.156+j*.031,.243,.03,cloth,0,-.139,.465*Math.sin(j+i));
    }
    a.end();
  }
  // Street frontage seen from B1 through Gate B. Facades face the campus.
  // Keep the far pavement free, and batch the repeated doors and railings.
  {
    const g=origin('Dãy nhà đối diện Cổng B',-12.8,122,PI);
    const a=kit(g),{box,pole,plane}=a;
    const shops=['VĂN PHÒNG PHẨM','PHOTO • IN MÀU','QUÁN CƠM','NHÀ SÁCH','TRÀ • CÀ PHÊ','PHOTOCOPY','TẠP HÓA','NHÀ TRỌ'];
    for(let i=-8;i<=8;i++){
      const j=i+8,x=i*5.46,h=7.13+(j%3)*.27+(j%5===0?3.37:0);
      const base=[0xe2e2ce,0x92bdb2,0xb3c8d2,0xf4debc,0xd8cec6][j%5];
      const sign=[0x2a6651,0x285785,0x996034,0x884931][j%4];
      box(x,h/2,-6.37,5.45,h,10.82,base);box(x,.02,-5,5.47,.21,12.37,0xabab9f);
      box(x,1.59,-.91,4.92,3.05,.14,0x323c3c);
      a.block(x,-6.22,5.441,11.86);
      for(const side of [1,-1]){
        box(x+side*2.52,1.67,-.45,.36,3.34,1.24,base);
        box(x+side*1.34,1.27,-.77,1.58,2.39,.23,0x606966);
        for(let k=0;k<6;k++)box(x+side*1.34,.46+k*.338,-.629,1.53,.051,.055,0xb7c3bd);
        box(x+side*1.34,1.58,.91,.058,2.91,.066,steel);
      }
      box(x,3.29,0,5.42,.75,.39,sign);
      if(Math.abs(i)<=4)plane('line|'+shops[(j+1)%8]+'|#'+sign.toString(16)+'|#f7f6e9',x,3.29,.204,5.13,.58);
      box(x,2.81,.49,5.38,.083,1.75,[0x526c7c,0x718767,0xc49c57][j%3],.17);
      box(x,2.59,1.327,5.38,.213,.062,sign);
      for(let y=3.73;y<h-1.6;y+=3.34){
        box(x,y,-.41,5.465,.162,1.8,white);
        for(const s of [-1,1]){
          box(x+2.578*s,y+1.58,-.436,.247,3.2,.987,base);
          box(x+s*1.11,y+1.38,-.84,2.06,2.48,.132,j%2?0x3b535f:0x4e6263);
          box(x+s*1.11,y+1.38,-.751,.056,2.47,.05,trim);
        }
        for(let k=-5;k<=5;k++)box(x+k*.46,y+.5,.335,.045,.96,.045,trim);
        for(let k=0;k<3;k++)box(x,y+.37+k*.333,.335,5.12,.054,.064,steel);
        box(x,y+2.18,-.733,4.29,.06,.056,trim);
      }
      box(x,h,-5.27,5.58,.218,11.65,white);
      if(j%2===0){
        box(x,h+.57,-2.05,5.36,1.15,.14,base);
        for(let k=-2;k<=2;k++)box(x+k*.938,h+.66,-1.97,.67,.33,.069,0x637881);
      }
    }
    for(const z of [33.8,1.97]){
      for(let j=-2;j<=2;j++){
        const x=13.55+j*29;
        a.cyl(x,4.74,z,.136,9.51,0x828586);
        for(const y of [5.7,8.54])box(x,y,z,.128,.095,1.42,0x42434a);
        if(j===2)continue;
        for(let c=0;c<6;c++){
          const point=t=>[x+t*29,(c<4?5.72:8.6)+.074*c-(.36+c*.036)*Math.sin(PI*t),z+(c%3-1)*.27];
          for(let m=0;m<9;m++)pole(point(m/9),point((m+1)/9),c===0?.034:.014,0x25242a);
        }
      }
    }
    a.end();
  }
  {
    const a=kit(origin('Ô trực ở chốt bảo vệ Cổng B',-5.76,80.5,PI));
    umbrella(a,0,0,0x255e88,0x1d436d,1.34,2.77);
    a.board('line|TRƯỜNG ĐẠI HỌC ĐỒNG THÁP|#f3f4ed|#133e6c',0,2.34,1.34,1.89,.231,white,.018);
    a.plane('line|TRƯỜNG ĐẠI HỌC ĐỒNG THÁP|#f3f4ed|#133e6c',1.34,2.34,0,1.89,.231,PI/2);
    for(const x of [-1.14,1.14]){
      a.box(x,.536,-.74,.407,.068,.427,0x245595);
      a.box(x,.718,-.918,.389,.395,.062,0x245595,.14);
      for(const s of [-1,1])for(const k of [-1,1])a.box(x+s*.168,.295,-.74+k*.168,.049,.442,.054,0x16407b);
      a.block(x,-.74,.43,.42,{hi:.93});
    }
    a.end();
  }
  const promenade=buildFutsalWalk({FB,scene,reg,lbl,kit,origin,scooter,shelter,addWalk,b1,xRow,house});
  return {potsB,centers,xRow,east,shopZ,parkingZ,letters,planting,...promenade};
}
