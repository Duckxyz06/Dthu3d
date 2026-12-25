import {northCourt} from './north-court.js';
import {canvasMap,instances} from './garden-utils.js';

// Nhà xe 3 is part of the B1 pedestrian forecourt in row-b.js.
export function parkingAreas(T,scene,{X,Z,RD,colliders,lbl,reg,addCol,addWalk,logo}) {
  const root=new T.Group();root.name='Nhà để xe';scene.add(root);
  const materials=new T.MeshStandardMaterial({roughness:.85});
  const part=instances(T,root,new T.BoxGeometry(),materials,{cast:true});
  const label=canvasMap(T,256,(c,n)=>{
    c.fillStyle='#144a76';c.fillRect(0,0,n,n);
    c.strokeStyle='#fafafa';c.lineWidth=8;c.strokeRect(6,6,n-12,n-12);
    c.textAlign='center';c.fillStyle='#fff';c.font='800 194px "Be Vietnam Pro",sans-serif';
    c.fillText('P',128,200);
  });
  const sign=instances(T,root,new T.PlaneGeometry(),new T.MeshStandardMaterial({map:label}));
  const surface=new T.MeshStandardMaterial({color:0x878783,roughness:.92});
  if(RD.asphalt){
    const map=new T.Texture(RD.asphalt);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
    map.repeat.set(3,3);map.anisotropy=4;map.needsUpdate=true;
    surface.color.setRGB(1.94,1.89,1.78);surface.map=map;
  }
  northCourt(scene,{addCol,addWalk,reg,lbl,logo,apron:surface});
  for(const [x,y,name] of [[1715,470,'Nhà để xe 2']]){
    const px=X(x),pz=Z(y);
    const group=new T.Group();group.position.set(px,0,pz);root.add(group);
    const apron=new T.Mesh(new T.CylinderGeometry(8,8,.25,56),surface);
    apron.position.y=.125;apron.receiveShadow=true;group.add(apron);
    const box=(u,h,v,w,H,d,c,pitch=0)=>part(px+u,h,pz+v,w,H,d,0,c,pitch);
    for(const side of [-1,1]){
      for(let j=0;j<7;j++)box(side*4.82,.257,(j-3)*1.38,2.6,.012,.075,0xe1dbc3);
      box(side*6.1,.258,0,.07,.012,8.35,0xe1dbc3);
      for(let j=0;j<6;j++)box(side*5.86,.31,(j-2.5)*1.38,.23,.12,.86,0xbbaf89);
    }
    box(0,.69,0,4,.88,3,0xe5dac4);
    box(0,1.65,0,3.92,1.05,2.93,0x345361);
    box(0,2.31,0,4.12,.3,3.12,0xf0e4d1);
    for(const s of [-1,1]){
      for(const u of [-1.96,-.68,.68,1.96])box(u,1.65,s*1.46,.086,1.18,.098,0xe5dbc8);
      box(0,2.705,s*.94,4.75,.14,2.08,0xa7472e,s*.32);
      for(let k=-10;k<=10;k++)box(k*.227,2.795,s*.94,.061,.048,2.08,0xcf613b,s*.32);
    }
    box(0,3.062,0,4.88,.132,.19,0xcf6945);
    box(2.7,1.34,1.54,.07,2.22,.07,0xb3b2ac);
    box(2.7,2.42,1.54,.87,.87,.076,0x536878);
    sign(px+2.7,2.42,pz+1.584,.864,.864,1);
    colliders.push({x:px,z:pz,hw:2,hd:1.5,r:0},{x:px+2.7,z:pz+1.54,hw:.07,hd:.07,r:0});
    lbl(name,px,7,pz,.95);reg(name,group,px,pz,3,'cong');
  }
  part.finish();sign.finish();
}
