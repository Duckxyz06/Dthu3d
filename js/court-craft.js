import {signText} from './vietnamese.js';
// Small fabricated objects and printed graphics around A1 and H1.
import * as T from 'three';
import {instances} from './garden-utils.js';
export const pi=Math.PI;
export function batches(root,cell=0){
 const all=[],plain=new T.MeshStandardMaterial({name:root.name,roughness:.79});
 function batch(geo,mat=plain,cast=true){
  const f=instances(T,root,geo,mat,{cast,name:root.name,cell});all.push(f);return f;
 }
 const box=batch(new T.BoxGeometry()), ball=batch(new T.SphereGeometry(1,12,8)), rod=batch(new T.CylinderGeometry(1,1,1,9));
 const v=new T.Vector3(0,1,0);
 function beam(a,b,r,col,batch=rod){
  const d=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)),len=d.length(),q=new T.Quaternion().setFromUnitVectors(v,d.normalize());
  batch((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len+.006,r,q,col);
 }
 return {batch,box,ball,beam,rod,finish:()=>all.forEach(f=>f.finish())};
}
export function attach(g,geo,mat,x,y,z,ry=0,shadow=true){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=shadow;m.receiveShadow=true;g.add(m);return m;
}
export function map(w,h,paint){
 const el=document.createElement('canvas');el.width=w;el.height=h;
 paint(el.getContext('2d'),w,h);
 const m=new T.CanvasTexture(el);m.colorSpace=T.SRGBColorSpace;m.anisotropy=8;return m;
}
export function face(g,x,y,z,w,h,tex,ry=0,cut=false){
 const m=new T.MeshStandardMaterial({map:tex,alphaTest:cut?.41:0,roughness:.83,side:T.DoubleSide,emissive:0xffffff,emissiveIntensity:.095,emissiveMap:tex});
 return attach(g,new T.PlaneGeometry(w,h),m,x,y,z,ry,false);
}
export function disc(g,x,y,z,r,tex,ry=0){
 return attach(g,new T.CircleGeometry(r,48),new T.MeshStandardMaterial({map:tex,side:T.DoubleSide}),x,y,z,ry);
}
export const letter=signText;
export function spot(c,x,y,r,color,ry=r,a=0){
 c.beginPath();c.ellipse(x,y,r,ry,a,0,pi*2);c.fillStyle=color;c.fill();
}
export function star(c,x,y,r,n,col){
 c.beginPath();for(let k=0;k<n*2;k++){
  const t=k*pi/n,d=k%2?r*.422:r;c.lineTo(x+d*Math.sin(t),y-d*Math.cos(t));
 }c.closePath();c.fillStyle=col;c.fill();
}
export function plank(c,x,y,w,h,r,col){
 c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
export function gradient(c,y,h,a,b){
 const d=c.createLinearGradient(0,y,0,h);d.addColorStop(0,a);d.addColorStop(1,b);return d;
}
export function badge(c,logo,x,y,r){
 spot(c,x,y,r,'white');c.drawImage(logo.image,x-r,y-r,2*r,2*r);
}
export function slab(g,s,x,y,z,d,color,ry=0){
 const geo=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:32});geo.translate(0,0,-d/2);
 return attach(g,geo,new T.MeshStandardMaterial({color}),x,y,z,ry);
}
