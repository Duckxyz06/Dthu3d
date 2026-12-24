import {canvasMap,randomSource,instances} from './garden-utils.js';

export function buildCourts(T,scene,flat,S,X,Z,colliders){
  const rnd=randomSource(78144);
  const materials=new Map();
  function paint(basket) {
    if(materials.has(basket))return materials.get(basket);
    const map=canvasMap(T,1024,(c,n)=>{
      c.fillStyle=basket?'#326e70':'#a75335';c.fillRect(0,0,n,n);
      c.fillStyle=basket?'#477f86':'#c66c40';c.fillRect(56,44,912,936);
      c.lineWidth=basket?3:5;
      c.strokeStyle='#eee9d2';
      c.strokeRect(56,44,912,936);
      c.beginPath();c.moveTo(56,512);c.lineTo(968,512);c.stroke();
      if(basket){
        c.beginPath();c.ellipse(512,512,107,66,0,0,Math.PI*2);c.stroke();
        for(let i=0;i<2;i++){
          c.save();if(i){c.translate(n,n);c.rotate(Math.PI)}
          c.fillStyle='#c36b45';c.fillRect(366,44,292,193);c.strokeRect(366,44,292,193);
          c.beginPath();c.ellipse(512,237,103,62,0,0,Math.PI*2);c.stroke();
          c.beginPath();c.moveTo(128,44);c.lineTo(128,145);
          c.bezierCurveTo(205,384,819,384,896,145);c.lineTo(896,44);c.stroke();
          c.restore();
        }
      }else for(let k=0;k<2;k++) {
        c.save();c.translate(k*458,0);
        c.strokeRect(56,44,454,936);c.strokeRect(87,101,392,822);
        c.beginPath();
        for(const y of [376,648]){c.moveTo(56,y);c.lineTo(510,y)}
        c.moveTo(283,44);c.lineTo(283,376);c.moveTo(283,648);c.lineTo(283,980);
        c.stroke();c.restore();
      }
      for(let i=0;i<31000;i++){
        c.fillStyle=i%2?'rgba(65,39,16,.13)':'rgba(245,226,205,.10)';
        c.fillRect(rnd()*n,rnd()*n,1+rnd()*4,1+rnd()*2);
      }
    });
    map.anisotropy=8;
    const mat=new T.MeshStandardMaterial({map,roughness:.91});
    materials.set(basket,mat);
    return mat;
  }
  const group=new T.Group();group.name='Sân thể thao';scene.add(group);
  const mat=new T.MeshStandardMaterial({roughness:.84});
  const part=instances(T,group,new T.BoxGeometry(),mat,{cast:true});
  for(const [x,y,w,h] of [[428,607,55,55],[500,607,55,55],[600,600,55,55],[675,600,55,55],
    [518,688,40,40],[518,745,40,40],[655,485,75,110]]){
    const basket=h===110;
    flat(x,y,w+6,h+6,0,0x4a7c61,.07);
    const court=flat(x,y,w,h,0,paint(basket),.12);court.receiveShadow=true;
    if(!basket)continue;
    for(const sign of [-1,1]){
      const z=Z(y+sign*h*.5),xx=X(x),panel=z-sign*1.35;
      part(xx,1.81,z,.144,3.26,.144,0,0x38545c);
      part(xx,3.45,z-sign*.67,.12,.13,1.36,0,0x38545c);
      part(xx,3.66,panel,1.8,1.06,.085,0,0xe0e2d9);
      for(const i of [-1,1]){
        part(xx+i*.32,3.58,panel-sign*.05,.047,.48,.015,0,0xa54f32);
        part(xx,3.58+i*.24,panel-sign*.05,.68,.043,.015,0,0xa54f32);
      }
      const rim=new T.Mesh(new T.TorusGeometry(.24,.022,6,20),new T.MeshStandardMaterial({color:0xca441b}));
      rim.position.set(xx,3.24,panel-.28*sign);rim.rotation.x=Math.PI/2;group.add(rim);
      colliders.push({x:xx,z,hw:.09,hd:.09,r:0});
    }
  }
  part.finish();
}
