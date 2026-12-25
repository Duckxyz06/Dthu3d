import {randomSource,canvasMap} from './garden-utils.js';

// A spray is painted once. Each real branch carries several at different angles.
export function leafSpray(T,kind) {
  const rnd=randomSource(kind==='flame'?344:kind==='bush'?712:805);
  const low=kind==='bush'||kind==='flowers';
  const map=canvasMap(T,512,c=>{
    const leaf=(x,y,a,len,w,col)=>{
      const dx=Math.cos(a)*len,dy=Math.sin(a)*len,nx=-Math.sin(a)*w,ny=Math.cos(a)*w;
      c.fillStyle=col;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+dx*.56+nx,y+dy*.56+ny,x+dx,y+dy);
      c.quadraticCurveTo(x+dx*.45-nx,y+dy*.45-ny,x,y);c.fill();
    };
    const tips=[];
    const green=(light)=>'hsl('+(79+rnd()*29)+' '+(31+rnd()*22)+'% '+light+'%)';
    function twig(x,y,a,len,pass) {
      const dx=Math.cos(a)*len,dy=Math.sin(a)*len;
      c.strokeStyle=pass===0?'#645538':'#68703a';
      c.lineWidth=pass===0?3.2:1.4;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.stroke();
      const count=pass===0?7:8;
      for(let i=1;i<=count;i++) {
        const p=i/count,px=x+dx*p,py=y+dy*p;
        const angle=a+(i%2?1:-1)*(.43+rnd()*.72);
        if(pass===0)twig(px,py,angle,len*(.22+rnd()*.29),1);
        else {
          const light=15+21*(1-py/512)+rnd()*20;
          for(let q=-1;q<=1;q++){
            const size=(low?21:11)*(1+rnd()*.88);
            leaf(px,py,angle+q*.55,size,size*(.25+rnd()*.32),green(light+q*5));
          }
          if(i===count)tips.push([px,py]);
        }
      }
    }
    for(let i=0;i<20;i++) {
      const a=(i/20)*6.283+rnd()*.35;
      twig(256+15*Math.sin(3*a),256+23*Math.cos(3*a),a,(low?89:92)+rnd()*48,0);
    }
    if(kind==='flame'||kind==='flowers') {
      for(const [x,y] of tips){
        if(rnd()>(kind==='flame'?.34:.23))continue;
        const size=kind==='flame'?9:13;
        for(let j=0;j<7;j++){
          const u=x+(rnd()-.5)*size*4,v=y+(rnd()-.5)*size*4;
          for(let k=0;k<5;k++)leaf(u,v,k*1.257+j,size*.8,size*.61,
            kind==='flame'?(k%3?'#ff5229':'#c72b23'):(k%2?'#ffb312':'#ffdd58'));
          c.fillStyle=kind==='flame'?'#ffb847':'#be5811';
          c.beginPath();c.arc(u,v,size*.22,0,6.29);c.fill();
        }
      }
    }
  });
  map.anisotropy=2;
  return map;
}

export function livingLeaves(T,kind,wind) {
  const mat=new T.MeshLambertMaterial({map:leafSpray(T,kind),alphaTest:.37,side:T.DoubleSide});
  mat.userData.blendSeen=1;
  mat.onBeforeCompile=sh=>{
    sh.uniforms.breeze=wind;
    sh.vertexShader='uniform float breeze;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 origin=instanceMatrix[3].xyz;
      float phase=breeze*1.65+dot(origin.xz,vec2(.63,.27));
      float sway=(sin(phase)+.42*sin(phase*2.3+.76))*smoothstep(.08,.8,abs(position.y)+.4*abs(position.x));
      transformed.x+=sway*.024;transformed.z+=sway*.014;
    `).replace('#include <defaultnormal_vertex>',`
      #include <defaultnormal_vertex>
      vec3 axis=normalize(instanceMatrix[2].xyz);
      vec3 up=normalize(vec3(axis.x*.43,1.,axis.z*.43));
      transformedNormal=normalMatrix*up;
    `);
    // Both faces of a leaf transmit light. Keep the diffuse normal facing the sky.
    sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;');
  };
  return mat;
}

export function bark(T) {
  const rnd=randomSource(391);
  const map=canvasMap(T,256,(c,n)=>{
    c.fillStyle='#725341';c.fillRect(0,0,n,n);
    for(let j=0;j<2100;j++){
      const x=rnd()*n,y=rnd()*n;
      c.strokeStyle=j%3?'rgba(49,38,27,.24)':'rgba(223,192,144,.33)';
      c.lineWidth=.4+rnd()*2.7;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+rnd()*7-3,y-11,x+rnd()*6-3,y-3-rnd()*30);c.stroke();
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.026,roughness:.96});
}

import {crownFit} from './garden-spacing.js';
export function growTrees({T,batch,trees,X,Z,rnd,wind,MOBILE,layout}) {
  let fit;
  const nextTree=evergreenB(T,batch,wind,MOBILE);
  const material=bark(T);
  const base=batch(new T.CylinderGeometry(.76,1,1,9),material,{cast:true,name:'Gốc cây'});
  const paint=batch(new T.CylinderGeometry(.86,1,1,9),new T.MeshStandardMaterial({
    color:0xd7cfad,roughness:1,bumpMap:material.map,bumpScale:.034}),{cast:true,name:'Vôi gốc'});
  const branch=batch(new T.CylinderGeometry(.39,1,1,6,1,true),material,
    {cast:true,name:'Cành cây',cell:146});
  const Y=new T.Vector3(0,1,0);
  function segment(add,a,b,r) {
    const diff=b.clone().sub(a),q=new T.Quaternion().setFromUnitVectors(Y,diff.clone().normalize());
    const mid=a.clone().lerp(b,.5);
    add(mid.x,mid.y,mid.z,r,diff.length()+.025,r,q,0xffffff,0,0,add===branch?fit:null);
  }
  const square=new T.PlaneGeometry(1,1,2,2);
  // The centre of a leaf spray arches out from the branch.
  const pos=square.attributes.position;
  for(let j=0;j<pos.count;j++)pos.setZ(j,.66-2.1*(pos.getX(j)**2+pos.getY(j)**2));
  square.computeBoundingSphere();
  const canopy=batch(square,livingLeaves(T,'leaf',wind),{cast:true,leaves:true,name:'Lá xanh',cell:114});
  const flowers=batch(square,livingLeaves(T,'flame',wind),{cast:true,leaves:true,name:'Phượng vĩ',cell:172});
  for(const [idx,[px,py,size,kind]] of trees.entries()){
    fit=crownFit(layout[idx]);
    const x=X(px),z=Z(py),cypress=kind==='cypress',angle=rnd()*6.28;
    if(x< -5.4 && x> -39 && z> -67 && z<78 && kind!=='cypress'){
      nextTree(layout[idx],size,fit);
      // Keep the existing deterministic layout outside the B courts.
      const arms=kind==='flame'?7:kind==='rain'?5:6;
      rnd();rnd();rnd();rnd();rnd();
      for(let i=0;i<=arms;i++){
        rnd();if(i<arms){rnd();rnd()}rnd();rnd();
        for(let j=0;j<(i===arms?5:4);j++){rnd();rnd();rnd();if(j!==3)rnd();rnd()}
      }
      continue;
    }
    const narrow=kind==='shade';
    // Compact specimens in tight planters have shorter trunks, too.
    const height=Math.min(1,.55+layout[idx].radius/layout[idx].ideal*.92);
    const V=(u,v,w)=>new T.Vector3(x+u*size*(narrow?.68:1),v*size*(narrow?1.24:1)*height,z+w*size*(narrow?.68:1));
    const foot=V(0,-.015,0),knee=V(.035,1.12,.04);
    const fork=V(.17*Math.sin(angle),2.55+rnd()*.6,.18*Math.cos(angle));
    const r=size*(cypress?.165:.285);
    if((x>-5&&x<72&&z>-30&&z<34)||(x>-103&&x<-23&&z>62&&z<86))segment(base,foot,knee,r);
    else segment(paint,foot,knee,r);
    segment(base,knee,fork,r*.86);
    if(cypress){
      segment(branch,fork,V(0,6,0),r*.65);
      for(let k=0;k<6;k++)for(let j=0;j<3;j++){
        const w=size*(3.5-k*.48);
        canopy(x,(1.2+k*.98)*size*height,z,w,2.66*size*height,1,angle+k*2.2+j*1.047,0x80a99a,.05+rnd()*.3,0,fit);
      }
      fit.finish();continue;
    }
    const arms=kind==='flame'?7:kind==='rain'?5:6;
    const spread=(kind==='flame'||kind==='rain'?3.06:2.38)+rnd()*.58;
    const tone=new T.Color().setHSL(.19+rnd()*.19,.23+rnd()*.22,(kind==='rain'?.46:.54)+rnd()*.16);
    for(let i=0;i<=arms;i++){
      const a=angle+6.283*i/arms+rnd()*.36, c=Math.cos(a),s=Math.sin(a),top=i===arms;
      const reach=top?.23:spread*(.74+rnd()*.27);
      const h=top?6.55:4.33+rnd()*1.18;
      const elbow=V(c*reach*.48+s*.26,3.6+rnd()*.7,s*reach*.48-c*.26);
      const end=V(c*reach,h,s*reach);
      const start=fork.clone().lerp(knee,.056+(i%3)*.114);
      segment(branch,start,elbow,r*(.60+i*.025));
      segment(branch,elbow,end,r*.4);
      if(!MOBILE&&!top)segment(branch,elbow,V(c*reach+s*.86,h-.49,s*reach-c*.86),r*.3);
      const w=size*(narrow?.72:1)*(3.75+rnd()*1.16),n=top?5:4;
      for(let j=0;j<n;j++){
        const b=a+j*2.4;
        const tint=tone.clone().multiplyScalar((top?1.32:.79)+rnd()*.41);
        if(x>-115&&x<-21&&z>60&&z<86)tint.setHex(top?0xbfc694:0x8b9a87);
        const fill=(kind==='flame'&&(j===1||j===3||top))?flowers:canopy;
        fill(end.x+Math.cos(b)*size*.47,end.y+size*(rnd()-.45),end.z+Math.sin(b)*size*.47,
          w,w*height*(.69+rnd()*.24),size,b,tint,j===3?-1.02:(rnd()-.58)*1.43,rnd()*.86-.43,fit);
      }
    }
    fit.finish();
  }
}

// Distant woodland uses three intersecting silhouettes. The canopy is painted
// with the same leaf sprays as the trees within the grounds.
export function forestTrees(T,merge) {
  const rnd=randomSource(133);
  const spray=leafSpray(T,'leaf');
  const map=canvasMap(T,512,(c,n)=>{
    const line=(x,y,a,b,w)=>{
      c.strokeStyle='#634936';c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
    };
    line(256,512,246,273,27);
    for(let j=0;j<9;j++){
      const a=j/9*6.28;
      line(249,365,245+Math.sin(a)*129,225+Math.cos(a)*72,11);
    }
    for(let i=0;i<27;i++){
      const a=i*2.4,r=70+rnd()*70,w=175+rnd()*95;
      c.save();c.translate(256+Math.sin(a)*r,205+Math.cos(a)*r*.79);
      c.rotate(a);c.drawImage(spray.image,-w*.5,-w*.5,w,w);c.restore();
    }
  });
  spray.dispose();
  const g=merge([0,Math.PI/3,-Math.PI/3].map(yaw=>new T.PlaneGeometry(6.1,6.9).translate(0,3.44,0).rotateY(yaw)));
  const normals=g.attributes.normal;
  for(let i=0;i<normals.count;i++)normals.setXYZ(i,0,1,0);
  const m=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.36});
  m.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;');
  };
  return [g,m];
}

// The banyans by the B1 fishpond have fused roots, spreading scaffold limbs
// and hanging aerial roots. The stems reuse the same bark map as the canopy.
export function courtyardPlanting(T,batch,wind,trees,plan,layout){
  let fit=null;
  const rand=randomSource(7088),tau=2*Math.PI;
  const material=bark(T),Y=new T.Vector3(0,1,0);
  const limb=batch(new T.CylinderGeometry(.635,1,1,8),material,{cast:true,name:'Thân đa'});
  const root=batch(new T.CylinderGeometry(.52,1,1,4),material,{cast:false,name:'Rễ buông',detail:true});
  const sheet=new T.PlaneGeometry(1,1,2,2);
  const pos=sheet.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,.13-.47*(pos.getX(i)**2+pos.getY(i)**2));
  const leaf=batch(sheet,livingLeaves(T,'bush',wind),{cast:true,name:'Cây cắt tỉa',cell:36});
  const blades=batch(new T.PlaneGeometry(1,1),livingLeaves(T,'leaf',wind),{cast:false,name:'Rìa tán lá',cell:36});
  function stem(a,b,r,tint,detail=false){
    const v=new T.Vector3().subVectors(b,a);
    const mid=a.clone().lerp(b,.5);
    (detail?root:limb)(mid.x,mid.y,mid.z,r,v.length()+r*.47,r,
      new T.Quaternion().setFromUnitVectors(Y,v.normalize()),tint,0,0,fit);
  }
  for(const [x,z] of trees.slice(0,4)){
    const tree=layout.find(p=>Math.hypot(p.x-x,p.z-z)<.01);
    fit=crownFit(tree);
    const pt=(angle,d,y)=>new T.Vector3(x+Math.cos(angle)*d,y,z+Math.sin(angle)*d);
    for(let j=0;j<8;j++){
      const a=j*tau/8+rand()*.27, tint=[0xa7b3a7,0x989c96,0xbabca7,0x92948e][j%4];
      const p=pt(a,.25+rand()*.19,.62),elbow=pt(a-.19,.32+rand()*.13,1.55+rand()*.34);
      const fork=pt(a+.27,.79+rand()*.38,3.25+rand()*.51),end=pt(a,2.57+rand()*.77,5.02+rand()*.77);
      stem(p,elbow,.204,tint);stem(elbow,fork,.152,tint);stem(fork,end,.117,tint);
      for(let k=0;k<3;k++){
        const foot=pt(a+k*.29,.76+rand()*.4,.64);
        const join=p.clone().lerp(elbow,.32+rand()*.47);
        stem(join,foot,.071,tint);
        stem(join,fork,.04,0xb0ada3);
      }
      for(let k=0;k<4;k++){
        const side=pt(a+(k-1.5)*.239,2.45+rand()*.83,4.92+rand()*.86);
        stem(fork.clone().lerp(end,.66),side,.058,tint);
        for(let j=0;j<6;j++){
          const top=side.clone().add(new T.Vector3((rand()-.5)*.38,0,(rand()-.5)*.38));
          const foot=top.clone().add(new T.Vector3((rand()-.5)*.16,-1.21-rand()*2.01,(rand()-.5)*.19));
          const join=top.clone().lerp(foot,.51);join.x+=rand()*.12-.06;
          stem(top,join,.018,0xb88a67,true);stem(join,foot,.012,0xb79678,true);
        }
        const w=2.57+rand();
        for(let j=0;j<3;j++)blades(side.x,side.y+.47,side.z,w,w*.87,.78,a+j*1.89,0x8da381,j*.84-.4,.38,fit);
      }
    }
    fit.finish();
    for(let j=0;j<47;j++){
      const a=j*2.4,p=pt(a,.67+rand()*.56,.73+rand()*.16);
      leaf(p.x,p.y,p.z,.57,.56,.52,a,j%3?0x829878:0xb29279,-rand(),rand());
    }
  }
  for(const [x,z] of plan.pots){
    for(let j=0;j<72;j++){
      const v=j/72,angle=j*2.4,r=.796*Math.sqrt(1-v*v),w=.91+.31*rand();
      leaf(x+r*Math.sin(angle),1.28+v*2.05,z+r*Math.cos(angle),w,w,.86,angle,
           j%3?0x96ae73:0xc6ca8c,.9*rand()-.62,.7*rand()-.35);
    }
  }
  for(const [u,z,length] of plan.hedges){
    for(let j=0;j<length/.227;j++){
      const x=u+.227*j;
      for(let k=0;k<5;k++){
        const t=k*2.4;
        leaf(x+.16*rand(),.34+rand()*.204,z+.22*Math.sin(t),.7,.6,.66,t,
          k%3?0xe1dd8c:0xb1be74,-.92*rand(),.65*rand()-.34);
      }
    }
  }
  // Uneven tufts and fallen leaves beside the fence, clear of the tiled path.
  const litter=batch(new T.CircleGeometry(1,6).rotateX(-Math.PI/2),new T.MeshLambertMaterial({side:T.DoubleSide}),
    {name:'Lá rụng',detail:true});
  for(let j=0;j<540;j++){
    const x=-96+rand()*53,z=81.27+rand()*3.65;
    leaf(x,.07,z,.36+rand()*.47,.29,.33,j,0xa1ac67,rand(),rand());
    const v=80.93-rand()**3*2.68;
    litter(x,.205+rand()*.008,v,.023+rand()*.044,1,.016+rand()*.016,j,
       [0x9d6537,0x987231,0xbba367,0x8f8d40][j%4],.06,.023);
  }
}
// The trunks use the surveyed tree locations and the same radial clearances
// as the paths. Every twig and leaf spray is collected by crownFit.
function evergreenB(T,batch,wind,mobile){
 const up=new T.Vector3(0,1,0),drum=new T.CylinderGeometry(.79,1,1,9,1,true);
 const material=bark(T),trunk=batch(drum,material,{name:'Thân cây dãy B',cell:80,cast:true});
 const wood=batch(new T.CylinderGeometry(.49,1,1,6,1,true),material,{name:'Cành nhỏ dãy B',cell:55,cast:true});
 const geom=new T.PlaneGeometry(1,1,2,2),vert=geom.attributes.position;
 for(let i=0;i<vert.count;i++)vert.setZ(i,.19-.69*(vert.getX(i)**2+vert.getY(i)**2));
 const foliage=livingLeaves(T,'leaf',wind);
 foliage.alphaTest=.4;
 const cluster=batch(geom,foliage,{name:'Tán cây dãy B',leaves:true,cell:39,cast:true});
 return (plant,scale,fit)=>{
   const {x,z,radius:r}=plant;
   const rand=randomSource((1278+Math.round(x*71+z*817))>>>0);
   const southern=z>52&&x<-25;
   const tall=plant.kind==='shade',verge=x>-10;
   const ht=(tall?7.27:5.87)*scale*(.93+.15*rand()),rad=Math.min(5.87,r);
   const R=Math.min(.336,(tall?.146:.204)*scale),variety=rand();
   const tint=variety<.33?0xd2d6d2:variety<.66?0xdbd5bd:0xe1e6df;
   const pt=(u,y,v)=>new T.Vector3(x+u,y,z+v);
   function limb(base,end,width,major=false){
     const delta=end.clone().sub(base),mid=base.clone().lerp(end,.5);
     (major?trunk:wood)(mid.x,mid.y,mid.z,width,delta.length()+width*.3,width,
       new T.Quaternion().setFromUnitVectors(up,delta.normalize()),tint,0,0,major?null:fit);
   }
   const sin=Math.sin,cos=Math.cos,aa=rand()*6.28;
   const entry=pt(0,.28,0),knee=pt(.067*sin(aa),ht*.226,.097*cos(aa));
   const fork=pt(.18*sin(aa),ht*(tall?.46:.351),.16*cos(aa));
   limb(pt(0,0,0),entry,R*1.46,true);limb(entry,knee,R*1.08,true);limb(knee,fork,R*.9,true);
   for(let j=0;j<6;j++){
     const a=aa+j*1.047;
     limb(pt(.445*sin(a),.181,.445*cos(a)),entry.clone().lerp(knee,rand()*.17+.012),R*.43,true);
   }
   // Two irregular tiers and a lighter crown. Keep the opening below the
   // canopy clear so the address signs remain legible from the opposite kerb.
   for(let j=0;j<10;j++){
     const a=aa+j*2.4+rand()*.4,dist=rad*(.56+.16*rand())*(j===9?.23:j>6?.67:1);
     const reach=j<6?ht*(.622+rand()*.157):ht*(.812+rand()*.124);
     const coord=(ang,d,y)=>pt(d*sin(ang),y,d*cos(ang));
     const start=fork.clone().lerp(knee,.23*rand());
     const elbow=coord(a+.35*rand(),dist*.39,reach*.738),main=coord(a,dist*.738,reach*.887);
     limb(start,elbow,R*(.36+rand()*.25));limb(elbow,main,R*.33);
     for(let k=-1;k<2;k++){
       const theta=a+.279*k,foot=coord(theta,dist*(.93+.2*rand()),reach+rand()*.43);
       limb(main,foot,R*.17);
       const w=(1.83+rand()*.86)*Math.min(1.55,rad*.36+.37);
       for(let l=0;l<(mobile?2:3);l++){
         const v=theta+l*2.06+.7*rand(),c=foot.clone();
         c.x+=sin(v)*w*.148;c.z+=cos(v)*w*.148;c.y+=w*(rand()-.48)*.288;
         const light=.694+.59*(j>5?1:.32)+.228*rand();
         const leaf=new T.Color().setRGB((.384+.141*variety)*light,(.449+.095*variety)*light,(.531+.176*rand())*light);
         cluster(c.x,c.y,c.z,w,w*(.68+rand()*.22),w*.91,v,leaf,rand()*1.58-.74,rand()*1.16-.58,fit);
       }
     }
   }
   fit.finish();
 };
}
