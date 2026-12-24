import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The tabby sits on the grass beside the little letter press. Three rigid parts
// share one material. Only the head and tail move, and only at close range.
export function campusCat(parent){
  const orange=0xda773b,stripe=0x934321,white=0xfff2d6,dark=0x2f3029;
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.95});
  const cat=new T.Group();cat.name='Mèo ở Cổng A';parent.add(cat);
  cat.position.set(.98,.007,-.25);
  const bits=[];
  function piece(g,color,x,y,z,angle=0,tilt=0){
    g.rotateX(tilt).rotateZ(angle).translate(x,y,z);
    const c=new T.Color(color),values=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<values.length;i+=3)c.toArray(values,i);
    g.setAttribute('color',new T.BufferAttribute(values,3));bits.push(g);
  }
  function oval(color,x,y,z,w,h,d,angle,tilt){
    piece(new T.SphereGeometry(1,10,8).scale(w,h,d),color,x,y,z,angle,tilt);
  }
  function group(){
    const m=new T.Mesh(mergeGeometries(bits),mat);
    m.castShadow=m.receiveShadow=true;cat.add(m);bits.forEach(g=>g.dispose());bits.length=0;return m;
  }
  oval(orange,0,.195,-.046,.153,.195,.205,0,.31);
  oval(white,0,.242,.086,.098,.145,.075);
  for(const i of [-1,1]){
    oval(orange,i*.116,.112,-.058,.074,.108,.113);
    oval(orange,i*.072,.135,.098,.039,.125,.052,.07*i);
    oval(white,i*.079,.034,.124,.05,.035,.071);
  }
  piece(new T.CylinderGeometry(.12,.122,.033,12),0x16887b,0,.353,.052);
  oval(0xffbe31,0,.329,.172,.026,.025,.026);
  group();
  oval(orange,0,0,0,.156,.13,.137);
  oval(white,0,-.05,.086,.116,.068,.062);
  for(const i of [-1,1]){
    piece(new T.ConeGeometry(.07,.15,5).scale(1,1,.66),orange,i*.095,.117,-.008,-i*.24);
    piece(new T.ConeGeometry(.044,.098,5).scale(1,1,.44),0xffac87,i*.096,.122,.019,-i*.24);
    oval(dark,i*.066,.003,.125,.017,.022,.011);
    oval(white,i*.064,.01,.135,.005,.005,.003);
    for(let j=0;j<2;j++){
      oval(stripe,i*.126,-j*.033,.065,.018,.009,.026,-i*.23);
      oval(white,i*.111,-.056+j*.022,.138,.06,.003,.003,i*(j-.5)*.23);
    }
    oval(stripe,i*.038,.088,.093,.009,.041,.012,-i*.26,-.52);
  }
  oval(stripe,0,.081,.104,.012,.052,.011,0,-.53);
  oval(0x82423a,0,-.036,.15,.018,.012,.013);
  const head=group();head.position.set(0,.472,.059);
  for(let i=0;i<15;i++){
    const a=i*.133;
    oval(i>11?white:i%4<2?stripe:orange,.34*Math.sin(a),.047+.013*Math.sin(a*2),.23*(1-Math.cos(a)),.045,.036,.042);
  }
  const tail=group();tail.position.set(0,0,-.182);
  // A tap on the cat is separate from stamping or walking to a point.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=80;
  const k=canvas.getContext('2d');
  const mark=new Path2D('M40 68C-12 34 10 -1 40 21C69 -1 92 34 40 68Z');
  k.strokeStyle='#fff3df';k.lineWidth=6;k.fillStyle='#f26453';k.stroke(mark);k.fill(mark);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const heart=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
  heart.name='Mèo mến bạn';heart.visible=false;cat.add(heart);
  let lastPat=-Infinity;
  cat.userData.pet=()=>{lastPat=performance.now()};
  const point=new T.Vector3();cat.getWorldPosition(point);
  return (time,cp)=>{
    cat.visible=cp.distanceToSquared(point)<21*21;
    if(!cat.visible)return;
    const elapsed=(performance.now()-lastPat)*.001;
    heart.visible=elapsed<1.5;
    const pat=heart.visible&&time!==0?Math.sin(Math.PI*elapsed/1.5):0;
    if(heart.visible){
      heart.position.set(0,.88+.35*(time===0?0:elapsed),0);
      heart.scale.setScalar(.34+.14*pat);
      heart.material.opacity=Math.min(1,(1.5-elapsed)*3);
    }
    head.rotation.set(.04*Math.sin(time*2.7)-.35*pat,-.22+.56*Math.sin(time*.92),.06*Math.cos(time*1.7)+.27*pat);
    tail.rotation.y=.19*Math.sin(time*2.25)+pat*.32*Math.sin(elapsed*16);
  };
}
