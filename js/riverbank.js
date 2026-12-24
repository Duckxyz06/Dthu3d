import * as T from 'three';
import {instances,randomSource,canvasMap} from './garden-utils.js';

// River and bridge in a local frame whose +x axis follows the deck.
// Distances behind the campus are scenic approximations from the aerial view.
const originX=15.3+.775*600,originZ=68.4-.632*600;
const span=314;
export function inRiver(x,z) {
  const a=(x-originX)*.632+(z-originZ)*.775,b=-(x-originX)*.775+(z-originZ)*.632;
  return a>134+.54*b&&a<730+.54*b&&Math.abs(b)<668;
}
export function buildRiverbank(scene) {
  const rnd=randomSource(9901),g=new T.Group();
  g.position.set(originX,0,originZ);g.rotation.y=-Math.atan2(.775,.632);
  g.name='Sông và cầu dây văng';g.userData.noGround=true;scene.add(g);
  const stone=new T.MeshLambertMaterial({color:0xffffff});
  stone.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
      '#ifdef USE_FOG\n gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,0.79*smoothstep(fogNear,fogFar*1.21,vFogDepth));\n#endif');
  };
  const concrete=instances(T,g,new T.BoxGeometry(),stone);
  const beam=instances(T,g,new T.CylinderGeometry(1,1,1,5,1,true),stone);
  const up=new T.Vector3(0,1,0);
  function wire(x1,y1,z1,x2,y2,z2,r,c=0x7b8589) {
    const v=new T.Vector3(x2-x1,y2-y1,z2-z1),d=v.length();
    const q=new T.Quaternion().setFromUnitVectors(up,v.normalize());
    beam((x1+x2)/2,(y1+y2)/2,(z1+z2)/2,r,d,r,q,c);
  }
  // The flecks are stretched across the current to break up the reflected light.
  const waterMap=canvasMap(T,512,(c,n)=>{
    c.fillStyle='#c5c7bd';c.fillRect(0,0,n,n);
    for(let j=0;j<5600;j++){
      c.fillStyle=j%4?'#365e702f':'#fffce6b3';c.fillRect(rnd()*n,rnd()*n,2+rnd()*26,.42+rnd()*1.6);
    }
  });
  waterMap.wrapS=waterMap.wrapT=T.RepeatWrapping;waterMap.repeat.set(5,12);
  const surface=new T.MeshBasicMaterial({map:waterMap});surface.onBeforeCompile=stone.onBeforeCompile;
  const geometry=new T.PlaneGeometry(596,1360).rotateX(-Math.PI/2),pos=geometry.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)+.54*pos.getZ(i));
  const river=new T.Mesh(geometry,surface);
  river.position.set(432,.26,0);g.add(river);
  const deckHeight=x=>Math.min(39,12+(x+217)*.058);
  for(let x=-246;x<840;x+=44) {
    const y=deckHeight(x);
    for(const z of [-6,6])concrete(x,y/2,z,2.05,y,2.45,0,0x899498);
    concrete(x,y-1.5,0,4.5,2,18,0,0xb6b6ad);
    const next=deckHeight(x+44),tilt=Math.atan2(next-y,44);
    concrete(x+22,(next+y)/2,0,44.4,2.15,17.6,0,0x98a3ab,0,tilt);
    for(const z of [-8.5,8.5])concrete(x+22,(next+y)/2+1.6,z,44.3,1,.44,0,0xbbc0bc,0,tilt);
  }
  for(const x of [span,span+346]){
    concrete(x,1.9,0,26,4.2,31,0,0x8c9190);
    for(const side of [-1,1]){
      const xx=x+side*6.5,zz=side*9;
      concrete(xx,53,zz,4.15,104,5.35,0,0xa3afb3);
      concrete(xx,17,zz,5.4,30,6.85,0,0x909998);
      for(let k=1;k<=16;k++){
        const end=xx+side*(14+k*9.53);
        wire(xx,73+k*1.92,zz,end,deckHeight(end)+1,side*7.65,.185,0x808c95);
      }
    }
    concrete(x,76,0,18,3,3.2,-.95,0x859396);
    concrete(x,25.6,0,22,3.5,3.2,-.95,0x809099);
  }
  // Lattice tower and the low skyline behind the football pitch.
  function mast(x,z,h) {
    const w=h*.104;
    for(let j=0;j<6;j++) {
      const y=h*j/6,Y=h*(j+1)/6,r=w*(1-j/6)+.75,R=w*(1-(j+1)/6)+.75;
      for(const dir of [-1,1]){
        wire(x+r*dir,y,z,x+R*dir,Y,z,.69);
        wire(x+r*dir,y,z,x-R*dir,Y,z,.25);
      }
      wire(x-r,y,z,x+r,y,z,.67);
    }
  }
  mast(104,-61,98);mast(-351,-142,56);
  concrete.finish();beam.finish();
  // Small irregular clusters between woodland and the river.
  const houses=instances(T,scene,new T.BoxGeometry(),stone,{cell:280,name:'Nhà ven sông'});
  for(let i=0;i<245;i++){
    const a=rnd()*6.283,r=280+rnd()*548;
    const cx=r*Math.cos(a),cz=r*Math.sin(a),yaw=rnd()*Math.PI;
    for(let j=0;j<6;j++){
      const x=cx+(rnd()-.5)*78,z=cz+(rnd()-.5)*52;
      if((Math.abs(x)<285&&z>-156&&z<166)||Math.abs(z-104)<21||inRiver(x,z))continue;
      const h=(1+Math.floor(rnd()*4))*3.04,w=6+rnd()*8,d=9+rnd()*12;
      houses(x,h*.5,z,w,h,d,yaw,[0xc4c0af,0xa1aa9e,0xd6cebc,0xb9cbcb][i%4]);
      houses(x,h+.42,z,w+.6,.87,d+.7,yaw,[0x955843,0x677982,0x94a7a9,0xabb6b3][j%4]);
    }
  }
  houses.finish();
  const blue=new T.Color(0x8fb7d7),orange=new T.Color(0xffb866),night=new T.Color(0x19263a);
  return (hour,daylight)=>{
    const gold=1-T.MathUtils.smoothstep(Math.sin((hour-6)*Math.PI/12),.18,.57);
    surface.color.copy(blue).lerp(orange,gold).lerp(night,1-daylight);
  };
}
