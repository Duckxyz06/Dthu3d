// Photograph-based signs, glazing and small items along the five gable walls.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {lettering} from './b-lettering.js';
import {randomSource} from './garden-utils.js';

const pi=Math.PI;
export function courtSign(g,center){
 const letters=[];
 const ink=document.createElement('canvas');ink.width=8;ink.height=128;
 const ctx=ink.getContext('2d');ctx.fillStyle='#0056b9';ctx.fillRect(0,0,8,128);
 ctx.fillStyle='#f4f3e9';ctx.fillRect(0,0,8,59);ctx.fillRect(0,65,8,4);
 const color=new T.CanvasTexture(ink);color.colorSpace=T.SRGBColorSpace;
 for(const [ch,x,w] of [['I',-2.962,.318],['♥',-2.037,1.266],['D',-.634,1.145],['T',.53,.992],['h',1.587,.918],['U',2.71,1.069]]){
   const p=new T.ShapePath();
   if(ch==='♥'){
     p.moveTo(0,-.612);p.bezierCurveTo(-.98,.17,-.45,.91,0,.405);
     p.bezierCurveTo(.45,.91,.98,.17,0,-.612);
   }else for(const [op,...pts] of lettering[ch]){
     if(op==='closePath')p.currentPath.closePath();
     else p[op==='curveTo'?'bezierCurveTo':op](...pts);
   }
   const shapes=p.toShapes(false);
   const h=ch==='♥'?1.188:1.226;
   const geo=new T.ExtrudeGeometry(shapes,{depth:.223,bevelEnabled:false,curveSegments:12});
   geo.computeBoundingBox();const size=geo.boundingBox.getSize(new T.Vector3());
   geo.center().scale(w/size.x,h/size.y,1);
   const a=geo.attributes,uv=a.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,.5,.5+a.position.getY(i)/h);
   geo.translate(center+x,.524+h*.5,3.37);
   if(ch==='♥'){
     const heart=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xc71020,roughness:.36,metalness:.11}));
     heart.name='Trái tim · DThU';heart.castShadow=heart.receiveShadow=true;g.add(heart);
   }else letters.push(geo);
 }
 const m=new T.Mesh(mergeGeometries(letters),new T.MeshStandardMaterial({map:color,roughness:.31,metalness:.13}));
 m.name='Chữ nổi DThU';m.castShadow=m.receiveShadow=true;g.add(m);
 for(const l of letters)l.dispose();
}

export function tradition(a){
 const panes=[];
 for(const x of [-2.99,.35]){
   for(const s of [-1,1]){
     panes.push(new T.BoxGeometry(1.374,2.389,.012).translate(x+.71*s,1.64,.615));
     for(const y of [.457,2.825])a.box(x+.71*s,y,.634,1.386,.034,.05,0x303731);
     a.box(x+s*.018,1.64,.644,.023,2.404,.051,0x52616a);
     for(const y of [1.12,1.74])a.box(x+s*.143,y,.68,.042,.046,.138,0xbda376);
     a.box(x+s*.143,1.431,.749,.036,.713,.04,0xd8b88c);
   }
 }
 const mesh=new T.Mesh(mergeGeometries(panes),new T.MeshStandardMaterial({color:0x15252b,metalness:.24,roughness:.16}));
 mesh.material.name='Kính phản quang';mesh.name='Cửa kính phòng truyền thống';
 mesh.castShadow=mesh.receiveShadow=true;a.g.add(mesh);
 for(const u of panes)u.dispose();
 for(let i=0;i<14;i++)a.box(-5.41+i*.598,3.254,1.07,.023,.025,1.801,0x676a69);
 for(const x of [-5.42,2.28])for(const y of [3.432,4.576])a.box(x,y,.063,.142,.122,.068,0x515554);
}

// Group small props into existing draw calls per building.
export function streetDetails(i,a){
 const {box,cyl,pole}=a;
 const rng=randomSource(i*882+9);
 if(i===3)tradition(a);
 if(i===2||i===3){
   const y=i===2?7.066:7.339,w=i===2?11.26:10.257,h=i===2?6.475:5.99,x=i===2?-.11:.61;
   for(const sign of [-1,1]){
     for(let j=0;j<13;j++)box(x+sign*(w*.5+.019),y-h*.5+j*h/12,.26,.04,.026,.036,0x322e28);
     for(let j=0;j<19;j++)box(x-w*.5+j*w/18,y+sign*(h*.5+.013),.265,.031,.026,.027,0x443d38);
   }
 }
 if(i===2){
   for(let j=0;j<75;j++)box(-5.11+.106*j,2.732,.958,.036,.033,1.497,0x627f76,.166);
   for(const x of [-4.89,-2.42,.08,2.55]){
     box(x,.249,1.023,.186,.095,.193,0x817b6c);
     box(x,2.528,1.025,.055,.06,1.13,0x41585a,.16);
   }
 }
 if(i===4||i===5){
    for(const x of [-5.54,5.51])for(let k=0;k<3;k++){
     cyl(x,3.6+k*3.4,.094,.063,.089,0xc1bfb5);
    }
    for(const x of [-5.74,5.74]){
      pole([x,10.82,.03],[x,12.94,.03],.016,0x3b4248);
      box(x,11.147,.03,.083,.106,.082,0x6b6b62);
    }
 }
 if(i===4){
    for(let k=0;k<3;k++)box(0,3.58+k*3.45,.022,11.42,.019,.027,0xb7b8b7);
    box(0,.292,.031,11.5,.173,.068,0x939288);
 }
 if(i===5){
   // Tiles and green floor strip, hanging red paper knots and ceiling fans.
   for(let j=0;j<12;j++)box(-5.5+j, .206,-4.89,.012,.008,10.14,0x8a8684);
   for(let j=0;j<11;j++)box(0,.206,-.1-j,11.24,.009,.012,0x777877);
   for(const x of [-3.22,3.22])for(const z of [-2.98,-6.03]){
     cyl(x,3.07,z,.031,.42,0x687168);cyl(x,2.861,z,.128,.118,0xb0b4a3);
     for(let j=0;j<3;j++){const t=j*pi*2/3+rng()*.12;
       box(x+.451*Math.cos(t),2.861,z-.451*Math.sin(t),.694,.025,.126,0xbfc2ba,.17,0,t);
     }
   }
   for(const x of [-3.025,2.98]){
    for(let j=0;j<5;j++)box(x,3.047-.189*j,.303,.119,.119,.033,0xbc2722,0,pi*.25);
    cyl(x,2.13,.303,.029,.185,0x903627);
   }
 }
}
// Rounded bottles, foil labels, jar caps and recessed trim. The aisle stays open.
export function kiosk(a,x,y,z,length,row){
 const {box,cyl}=a,n=Math.floor(length/.213),rng=randomSource(8+row);
 box(x,y-.007,z+.225,length,.064,.047,0x303a43);
 const colors=[0x725128,0xa04427,0x236654,0xc68930,0x407799,0xbf6647,0x83928a];
 for(let k=0;k<n;k++){
   const u=x-length/2+.115+k*.213,col=colors[(row*5+Math.floor(k/3))%7];
   const h=.219+Math.floor(k/4)%3*.031;
   if(row===1||row===4){
    cyl(u,y+.038+h*.48,z,.075,h,col);
    cyl(u,y+h+.044,z,.045,.059,0xd1b474);
    cyl(u,y+h+.089,z,.049,.031,0x344037);
    cyl(u,y+h*.45+.05,z,.077,.097,k%4?0xcfc6a5:0xbe7745);
   }else{
    box(u,y+h*.5+.037,z,.177,h,.17,col,0,.044*(rng()-.5));
    box(u,y+h*.54+.025,z+.088,.139,.044,.009,0xe4cf9d);
    box(u,y+.082,z+.09,.138,.013,.008,0x211d15);
   }
 }
}

// Ribbed curved blades share a single mesh. Each planted pot is instanced once.
function specimen(){
 const random=randomSource(3341),points=[],colors=[],uv=[];
 const vertex=(v,c,u,t)=>{points.push(...v);colors.push(c.r,c.g,c.b);uv.push(u,t)};
 for(let j=0;j<36;j++){
   const a=2.399*j,ca=Math.cos(a),sa=Math.sin(a),q=(j+random())/36;
   const reach=.71-.55*q,ht=.66+.57*q+random()*.2,bend=.84-.79*q;
   const hue=new T.Color().setHSL(.20+random()*.072,.45+random()*.21,.092+random()*.081);
   function pt(t,s){
     const f=q*.24+t**1.16*reach,w=s*.062*(.12+.91*Math.sin(pi*t**1.36)**.68);
     return [ca*f-sa*w,t*ht-bend*t*t+.65-.027*Math.abs(s)+.012*Math.sin(15*t+j),sa*f+ca*w];
   }
   for(let k=0;k<6;k++)for(let l=-1;l<1;l++){
    for(const [i,s] of [[k,l],[k+1,l],[k+1,l+1],[k,l],[k+1,l+1],[k,l+1]]){
     const t=i/6;
     vertex(pt(t,s),hue.clone().multiplyScalar((.21+1.29*t)*(!s?1.36:1)),s*.5+.5,t);
    }
   }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.computeVertexNormals();return g;
}
export function pottery(T,batch){
 const ceramic=new T.LatheGeometry([[.02,0],[.295,0],[.313,.048],[.293,.093],[.262,.106],[.287,.139],[.365,.214],[.405,.314],[.456,.449],[.498,.469],[.495,.523],[.453,.53],[.436,.49],[.407,.405],[.015,.404]].map(u=>new T.Vector2(...u)),28);
 const vase=batch(ceramic,new T.MeshStandardMaterial({roughness:.81}),{cast:true,name:'Chậu đất nung'});
 const leaves=batch(specimen(),new T.MeshStandardMaterial({roughness:.75,vertexColors:true,side:T.DoubleSide}),{cast:true,name:'Cây lá dài'});
 const soil=batch(new T.CylinderGeometry(.431,.421,.041,21),new T.MeshStandardMaterial({color:0x352d25}),{name:'Đất trồng'});
 return (x,z,s)=>{
    vase(x,.198,z,s,s,s,0,0x984e3b);soil(x,.198+.428*s,z,s,s,s);
    leaves(x,.198-.15*s,z,s,s,s,z*6.7,0xd9d8d7);
 };
}
