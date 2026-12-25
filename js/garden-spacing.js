// Metres in plan. Choose crown envelopes after all mature trees and palms have
// been placed, including the specimens in fixed masonry planters. Use the same
// limits on desktop and phones. No changes to pathfinding or to planting holes.
export function crownLayout(trees,palms,X,Z,colliders){
 const plants=trees.map(([a,b,s,kind])=>({
   x:X(a),z:Z(b),kind,ideal:s*({shade:4.02,green:5.61,cypress:1.93}[kind]||6.19)
 }));
 for(const [x,z] of palms)plants.push({x,z,kind:'palm',ideal:3.32});
 // Exclude benches, steps, interior partitions, and low planting borders.
 // Hold the drip line back from the main building envelopes and glazed ends.
 const walls=colliders.filter(c=>!c.garden&&c.hw>2.85&&c.hd>2.85&&
   (c.lo??0)<2&&c.top===undefined&&(c.hi??99)>2.8);
 for(const p of plants){
   p.radius=p.ideal;
   for(const w of walls){
     const dx=p.x-w.x,dz=p.z-w.z;
     const a=Math.cos(w.r),b=Math.sin(w.r);
     const dist=Math.hypot(Math.max(0,Math.abs(dx*a-dz*b)-w.hw),Math.max(0,Math.abs(dx*b+dz*a)-w.hd));
     if(dist>0)p.radius=Math.min(p.radius,dist-.16);
   }
   p.radius=Math.max(.67,p.radius);
 }
 // Split the available span proportionally. Keep space for the leaf shader
 // at peak wind. Neither side can grow back into an earlier neighbour's zone.
 // Preserve headroom for the tallest trimmed garden specimens by limiting
 // the crowns at their neighbours. Small urns remain below the fronds.
 for(const p of plants){
   for(const [x,z,r] of [[3.09,8.81,1.9],[-1.13,7.34,2.0],[11.71,-10.59,1.76],[12.29,-24.95,1.79]]){
     if(p.kind!=='palm')p.radius=Math.max(.67,Math.min(p.radius,Math.hypot(x-p.x,z-p.z)-r-.15));
   }
 }
 const gap=.32;
 for(let i=0;i<plants.length;i++){
   const p=plants[i];
   for(let j=0;j<i;j++){
     const q=plants[j],d=Math.hypot(p.x-q.x,p.z-q.z)-gap;
     if(d>=p.radius+q.radius)continue;
     const r=d*p.ideal/(p.ideal+q.ideal);
     const alloc=Math.max(d-q.radius,Math.min(r,p.radius));
     p.radius=alloc;q.radius=d-alloc;
   }
 }
 return plants;
}

// The leaf cards are arched and tilted. Measure the actual world-space
// vertices, then narrow the whole crown about its trunk, preserving height.
// Applying the same transform to the branches keeps the fronds attached.
export function crownFit(plant){
 const {x,z,radius}=plant,matrices=[];
 let max2=0;
 function collect(geo,matrix){
   matrices.push(matrix);
   const v=geo.attributes.position,e=matrix.elements;
   for(let i=0;i<v.count;i++){
     const u=v.getX(i),h=v.getY(i),w=v.getZ(i);
     const dx=e[0]*u+e[4]*h+e[8]*w+e[12]-x;
     const dz=e[2]*u+e[6]*h+e[10]*w+e[14]-z;
     max2=Math.max(max2,dx*dx+dz*dz);
   }
 }
 function finish(){
   const s=Math.min(1,radius/Math.sqrt(max2));
   if(s<1)for(const m of matrices){
     const e=m.elements;
     for(let k=0;k<12;k+=4){e[k]*=s;e[k+2]*=s}
     e[12]=x+(e[12]-x)*s;e[14]=z+(e[14]-z)*s;
   }
   plant.spread=Math.max(plant.spread||0,Math.sqrt(max2)*s);
 }
 return {collect,finish};
}
