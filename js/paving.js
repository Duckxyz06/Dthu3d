import {asphalt,sidewalk,outer,court,islands} from './paving-data.js';
import {instances,randomSource,canvasMap} from './garden-utils.js';

export function buildPaving({THREE:T,scene,rowPlan,ROADS,RFLAT,RD,S,X,Z,MOBILE,style}) {
  const random=randomSource(50211), root=new T.Group();
  root.name='Đường và vỉa hè';
  scene.add(root);
  // The survey rectangles are kept for the minimap and lane layout only.
  for(const {m} of [...ROADS,...RFLAT]){m.visible=false;m.userData.noGround=true}
  const batches=[];
  function batch(geo,mat,options) {
    const fn=instances(T,root,geo,mat,options);
    batches.push(fn);return fn;
  }
  function tex(image,metres,color=false) {
    if(!image)return null;
    const t=new T.Texture(image);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.repeat.setScalar(1/metres);t.anisotropy=MOBILE?4:8;
    if(color)t.colorSpace=T.SRGBColorSpace;
    t.needsUpdate=true;return t;
  }
  // Polygon holes preserve lawns, round corners and intersections. World-space
  // UVs give individual stones the same size on long roads and short paths.
  function surface(name,data,y,mat) {
    const pos=[],uv=[],idx=[];
    for(const polygon of data) {
      const rings=polygon.map(ring=>ring.map(([x,z])=>new T.Vector2(X(x),Z(z))));
      const faces=T.ShapeUtils.triangulateShape(rings[0],rings.slice(1));
      const base=pos.length/3;
      for(const ring of rings)for(const p of ring){pos.push(p.x,y,p.y);uv.push(p.x,-p.y)}
      for(const [a,b,c] of faces)idx.push(base+c,base+b,base+a);
    }
    const g=new T.BufferGeometry();
    g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    const m=new T.Mesh(g,mat);m.name=name;m.receiveShadow=true;root.add(m);
  }
  const roadMaterial=new T.MeshStandardMaterial({
    color:RD.asphalt?new T.Color(2.08,1.98,1.91):0x474949,map:tex(RD.asphalt,4.6,true),
    normalMap:tex(RD.nor,5.8),normalScale:new T.Vector2(.32,.32),
    roughnessMap:tex(RD.rou,8.3),roughness:style==='pbr'?.84:.98
  });
  if(RD.asphalt)roadMaterial.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec4 aggregate=texture2D(map,vMapUv);
    vec3 worn=texture2D(map,mat2(.43,.21,-.21,.43)*vMapUv).rgb;
    float dust=texture2D(map,vMapUv*.122+vec2(.2,.4)).r;
    diffuseColor.rgb *= (aggregate.rgb*.80+worn*.20)*clamp(.79+dust*3.7,.8,1.35);
    // Aged, sun-bleached aggregate along the road between B1 and B5.
    vec2 road=vMapUv*4.6;
    float lane=abs(road.x+12.7);
    float strip=(1.-smoothstep(3.65,4.3,lane))*(1.-smoothstep(64.,77.,abs(road.y+6.)));
    float cracks=texture2D(map,road*vec2(.068,.028)).g;
    float wear=1.-smoothstep(.02,.43,abs(abs(lane-1.85)-.78));
    float lip=1.-smoothstep(.0,.32,abs(lane-3.55));
    vec3 tar=mix(diffuseColor.rgb,vec3(.097,.092,.089),.43);
    tar*=vec3(1.14,1.094,1.04)*(.91+clamp(cracks*2.3,.0,.32)-.069*wear-.25*lip);
    diffuseColor.rgb=mix(diffuseColor.rgb,tar,strip);

    `);
  };
  surface('DThU_Vehicle_Roads',asphalt,.121,roadMaterial);
  // Rosette pavers near the B entrance, using the original world-space UVs
  // so seams remain continuous across the reconstructed pedestrian courts.
  const rose=canvasMap(T,512,(c,n)=>{
    c.fillStyle='#745c52';c.fillRect(0,0,n,n);
    for(let row=0;row<4;row++)for(let i=0;i<4;i++){
      c.save();c.translate(i*128+64,row*128+64);
      c.fillStyle=['#d4a48d','#d8ae96','#dab29f','#d5ab94'][(i*3+row*7+i*row)%4];
      c.fillRect(-63,-63,126,126);c.strokeStyle='#80554388';c.lineWidth=1.35;
      c.beginPath();c.arc(0,0,14,0,2*Math.PI);c.stroke();
      for(let k=0;k<4;k++){
        c.beginPath();c.arc(64,64,46,Math.PI,1.5*Math.PI);c.stroke();
        c.beginPath();c.ellipse(0,-39,14,25,0,0,2*Math.PI);c.stroke();
        c.rotate(Math.PI/2);
      }
      c.restore();
    }
  });
  rose.wrapS=rose.wrapT=T.RepeatWrapping;rose.anisotropy=4;
  const pavingMat=new T.MeshStandardMaterial({
    color:0xffe3c9,map:tex(RD.tile,.51,true),bumpMap:tex(RD.tileh,.51),bumpScale:.081,roughness:.9
  });
  // Bake soft contact shading into a small map rather than drawing extra
  // translucent geometry across thresholds and bicycle parking.
  const contact=canvasMap(T,MOBILE?1024:2048,(c,n)=>{
    c.fillStyle='#fff';c.fillRect(0,0,n,n);
    const shade=(x,z,w,h,r,alpha)=>{
      c.filter='blur('+r+'px)';c.fillStyle='rgba(10,12,22,'+alpha+')';
      c.fillRect((x+106-w/2)*n/90,(z+66-h/2)*n/152,w*n/90,h*n/152);
    };
    const {centers,xRow,east,parkingZ,letters,shopZ}=rowPlan;
    const [b1,b2,,b4]=centers;
    for(const z of centers){
      shade(xRow,z,27.4,12.37,7,.66);shade(xRow,z,29.87,14.37,16,.36);
      shade(east,z,2.84,9.7,9,.285);
    }
    for(const [x,z,w,d] of [[east+3.1,b2-letters,1.98,6.8],[east+.98,b2+1.17,.7,7.46],[east+2.54,b1-7.24,.5,6.65],
       [east+2.36,b4-7.94,.68,4.4],[east,shopZ,5.2,6.9],[xRow-.255,parkingZ-1.58,21,2],
       [xRow-.255,parkingZ+1.58,21,2],[-27,83.07,15,3.8],[-36.1,73.026,6.9,3.5],[-44.2,72.86,2,4.5],[-53.35,72.866,2,4.42],...rowPlan.planting.slice(0,4).map(([x,z])=>[x,z,2.9,2.9])]){
      shade(x,z,w,d,4,.47);shade(x,z,w+.48,d+.8,9,.24);
    }
    // Bake shade from the covered parking and the uneven edge of each crown.
    // The same UV space is used by the smallest mobile preset.
    shade(-67.4,55.78,10.04,25.9,10,.63);
    shade(-38.35,83.44,6.62,4,6,.46);
    shade(-75.4,72.38,3.14,4.31,7,.29);
    shade(-59.2,59.43,4.65,16.71,10,.34);
    shade(-54.86,63.526,4.44,8.45,8,.4);
    shade(-67,67.63,9.57,3.65,17,.21);
    shade(-64.98,68.1,.91,1.75,4,.55);
    for(const x of [-70.9,-63.92])shade(x,53.97,2,21.1,5,.67);
    shade(-36.1,73.03,6.08,3.526,6,.4);
    const rng=randomSource(6124);
    c.filter='none';
    function spot(x,z,w,d,intensity){
      c.save();c.translate((x+106)*n/90,(z+66)*n/152);c.scale(w*n/90,d*n/152);
      const fade=c.createRadialGradient(0,0,0,0,0,1);
      fade.addColorStop(0,'rgba(19,34,48,'+intensity+')');
      fade.addColorStop(.59,'rgba(26,35,50,'+intensity*.72+')');
      fade.addColorStop(1,'rgba(38,41,58,0)');
      c.fillStyle=fade;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(const [u,v] of [[-92,71],[-78,71],[-54,83],[-65,83],[-76,83],[-86,83],[-94,83],[-45,83],...rowPlan.planting.slice(0,4)]){
      const z=v>78?v-3.34:v+2.4;
      spot(u+.3,z,5.6,5.3,.225);
      for(let i=0;i<22;i++){
        const t=rng()*6.28,r=rng()*4.7;
        const x=u+Math.sin(t)*r,y=z+Math.cos(t)*r;
        spot(x,y,1.48,1.11,.123);
        for(let k=0;k<49;k++)spot(x+rng()*3-1.5,y+rng()*2.4-1.2,.095+rng()*.29,.085+rng()*.18,.073+.134*rng());
      }
    }
  });
  if(RD.tile)pavingMat.onBeforeCompile=shader=>{
    shader.uniforms.rosette={value:rose};shader.uniforms.contactB={value:contact};
    shader.fragmentShader='uniform sampler2D rosette,contactB;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 posB=vMapUv*vec2(.51,-.51);
      bool courtB=posB.x < -16.3 && posB.x > -55.8 && posB.y > -65.5 && posB.y < 85.4;
      bool walkC=posB.x > -99.3 && posB.x < -16.4 && posB.y > 68. && posB.y < 85.5;
      if(courtB || walkC){
        vec3 pattern=texture2D(rosette,posB/2.13).rgb;
        float edgeB=smoothstep(-24.,-19.,posB.x);
        diffuseColor.rgb=mix(diffuseColor.rgb,pattern*.87,.46+.38*edgeB);
        if(walkC) diffuseColor.rgb=mix(diffuseColor.rgb,pattern*vec3(.90,.85,.94),.81);
        }
      if(posB.x > -7. && posB.x < 73. && posB.y > -37. && posB.y < 30.){
        vec3 pink=texture2D(rosette,posB/2.12).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,pink*vec3(1.,.78,.73),.85);
      }
      if(posB.x > -106. && posB.x < -16. && posB.y > -66. && posB.y < 86.)
        diffuseColor.rgb*=texture2D(contactB,(posB+vec2(106.,66.))/vec2(90.,152.)*vec2(1.,-1.)+vec2(0.,1.)).rgb;`);
  };
  surface('DThU_Pedestrian_Paving',sidewalk,.196,pavingMat);

  const tile=canvasMap(T,512,(ctx,n)=>{
    const rnd=randomSource(734);
    ctx.fillStyle='#8a725c';ctx.fillRect(0,0,n,n);
    for(let i=0;i<8;i++)for(let j=-1;j<16;j++){
      const x=i*64,y=j*32+(i%2)*16;
      ctx.fillStyle='hsl(34 32% '+(69+rnd()*12)+'%)';ctx.fillRect(x+1,y+1,62,30);
      ctx.fillStyle='#fff5d966';ctx.fillRect(x+1,y+1,62,1);ctx.fillRect(x+1,y+1,1,30);
    }
    for(let i=0;i<8000;i++){
      ctx.fillStyle=i%2?'#75513619':'#ffffed29';ctx.fillRect(rnd()*n,rnd()*n,1.5,1.5);
    }
  });
  tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.repeat.setScalar(.28);tile.anisotropy=8;
  surface('Sân gạch H1, H2, Futsal và sân A7',court,.196,new T.MeshStandardMaterial({map:tile,roughness:.94}));
  const medallion=canvasMap(T,1024,c=>{
    c.translate(512,512);
    const circle=(r,col)=>{c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()};
    for(const [r,col] of [[512,'#a35946'],[488,'#e3be83'],[462,'#af6550'],[452,'#e8c896']])circle(r,col);
    for(let i=0;i<16;i++){
      c.rotate(Math.PI/8);c.fillStyle=i%2?'#ba7053':'#a15541';
      c.beginPath();c.moveTo(-56,130);c.lineTo(0,448);c.lineTo(56,130);c.fill();
    }
    circle(168,'#b5624a');circle(145,'#e7cb91');
    for(let i=0;i<96;i++){
      c.rotate(Math.PI/48);c.fillStyle='#71503836';c.fillRect(0,145,1.6,368);
    }
  });
  const motif=new T.Mesh(new T.CircleGeometry(7.8,80).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:medallion}));
  motif.position.set(X(1814),.207,Z(626));motif.receiveShadow=true;root.add(motif);

  const stone=new T.MeshStandardMaterial({roughness:.94});
  const block=batch(new T.BoxGeometry(),stone,{name:'Bó vỉa và rãnh thoát nước',cell:165});
  const horizontal=()=>new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const closeDetail=[];
  const strips=batch(horizontal(),stone,{name:'Gờ gạch và rãnh nước',cell:110,onCreate:m=>closeDetail.push(m)});
  const inRings=(x,y,rings)=>{
    let hit=false;
    for(const ring of rings)for(let j=ring.length-1,i=0;i<ring.length;j=i++){
      const [a,b]=ring[j],[c,d]=ring[i];
      if((b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b))hit=!hit;
    }
    return hit;
  };
  const paved=(x,y)=>outer.some(rings=>inRings(x,y,rings));
  const onRoad=(x,y)=>asphalt.some(rings=>inRings(x,y,rings));
  const entrance=(x,y)=>y>914&&y<961&&[[168,22],[635,17],[975,19],[1262,66],[1655,17]].some(([gx,w])=>Math.abs(x-gx)<w);
  const curbColors=[0xb6ae9d,0xbdb6a8,0xbcb5a9,0xc6bfad,0xaba89f];
  // Align kerbstones to the exterior rings, including the islands in the middle.
  for(const [rings,street] of [[asphalt,true],[outer,false]])for(const poly of rings)for(const ring of poly){
    for(let i=0;i<ring.length;i++){
      const [x,y]=ring[i],[u,v]=ring[(i+1)%ring.length];
      if((x<1&&u<1)||(x>2047&&u>2047))continue;
      const length=Math.hypot(u-x,v-y)/S, angle=-Math.atan2(v-y,u-x);
      if(length<.025)continue;
      const n=Math.max(1,Math.round(length/(street?1.14:1.58))),pitch=length/n;
      const nx=Math.sin(angle),nz=Math.cos(angle);
      const sign=(street?onRoad:paved)((x+u)/2+nx*.1,(y+v)/2+nz*.1)?1:-1;
      for(let j=0;j<n;j++){
        const f=(j+.5)/n,a=x+(u-x)*f,b=y+(v-y)*f;
        const xx=X(a),zz=Z(b);
        if(entrance(a,b)||(xx>14.583&&xx<27.88&&zz>-33.58&&zz<2.8)||(xx>-5.7&&xx<15&&((zz< -6.241&&zz> -10.88)||(zz< -27.6&&zz> -33.44))))continue;
        const h=street?.222:.203;
        block(xx,h/2,zz,pitch-.009,h,street?.226:.145,angle,curbColors[Math.floor(random()*5)]);
        if(!street)continue;
        // Recessed gutter on asphalt and warm paver trim on the walkway.
        strips(xx+nx*sign*.213,.126,zz+nz*sign*.213,pitch+.006,1,.212,angle,0x565754);
        strips(xx-nx*sign*.225,.202,zz-nz*sign*.225,pitch-.012,1,.232,angle,j%4?0xa5664f:0x985b45);
        if(j%15===6&&length>11&&b<951){
          const px=xx+nx*sign*.318,pz=zz+nz*sign*.318;
          strips(px,.133,pz,.66,1,.385,angle,0x262c2a);
          for(let k=-4;k<=4;k++)strips(px+.067*k*nz,.141,pz-.067*k*nx,.032,1,.34,angle,0x565650);
        }
      }
    }
  }

  const segs=ROADS.map(s=>{
    const ax=X(s.x1),az=Z(s.y1),dx=X(s.x2)-ax,dz=Z(s.y2)-az;
    const L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,W=s.w*1.7/S;
    return {...s,ax,az,L,ux,uz,W,angle:-Math.atan2(uz,ux),
      point:(a,c)=>[ax+a*ux-c*uz,az+a*uz+c*ux]};
  });
  const vehicle=segs.filter(s=>s.w>=10);
  const plazas=RFLAT.filter(f=>f.kind==='asphalt'&&!f.street);
  function junction(self,x,z,pad=.4) {
    return vehicle.some(s=>{
      if(self===s)return false;
      const dx=x-s.ax,dz=z-s.az,t=dx*s.ux+dz*s.uz;
      return t>-s.W*.5-pad&&t<s.L+s.W*.5+pad&&Math.abs(dz*s.ux-dx*s.uz)<s.W/2+pad;
    })||plazas.some(({m})=>{
      const c=Math.cos(m.rotation.y),s=Math.sin(m.rotation.y),dx=x-m.position.x,dz=z-m.position.z;
      const {width,depth}=m.geometry.parameters;
      return Math.abs(dx*c-dz*s)<width*.5+pad&&Math.abs(dx*s+dz*c)<depth*.5+pad;
    });
  }
  const wornPaint=canvasMap(T,256,(ctx,n)=>{
    ctx.fillStyle='#f9f7ed';ctx.fillRect(0,0,n,n);
    for(let i=0;i<5600;i++){
      ctx.fillStyle=i%3?'#b0aea9':'#686764';
      ctx.fillRect(random()*n,random()*n,.5+random()*2.5,random()*1.5);
    }
  });
  wornPaint.anisotropy=4;
  const stripe=batch(horizontal(),new T.MeshStandardMaterial({map:wornPaint,roughness:.86,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),{name:'Sơn kẻ đường'});
  const white=0xe3dfcb,amber=0xf7bf40;
  const street={ax:X(0),az:Z(1000),L:2048/S,W:100/S,angle:0,street:true,
    point:(a,c)=>[X(0)+a,Z(1000)+c]};
  const crossings=[];
  for(const s of [...vehicle,street]){
    const place=(a,c,length,width,tint)=>{
      const [x,z]=s.point(a,c);
      if(!s.street&&![0,-.5,.5].every(f=>onRoad((x+s.ux*length*f)*S+1024,(z+s.uz*length*f)*S+600)))return;
      stripe(x,.137,z,length,1,width,s.angle,tint);
    };
    // Zebra crossings to the garden, lecture halls and the sports area.
    const cross=s.w===30?[12.4]:s.x1===975&&s.y1===850?[23,104]:s.x1===975&&s.y1===380?[60]:s.x1===196?[39]:[];
    for(const a of cross){
      if(junction(s,...s.point(a,0),2))continue;
      crossings.push(s.point(a,0));
      const count=Math.floor((s.W-1.2)/.81);
      for(let i=0;i<count;i++)place(a,(i-(count-1)/2)*.81,2.55,.41,white);
      for(const side of [-1,1])place(a-side*2.4,side*(s.W/4-.08),.21,s.W/2-1.05,white);
    }
    const length=s.street?3:1.55,pitch=s.street?6.5:3.3;
    for(let a=1.7;a<s.L-.9;a+=pitch){
      if(s.x1===635||s.W<5.1||cross.some(p=>Math.abs(a-p)<3.65))continue;
      if(!s.street&&(junction(s,...s.point(a,0),1.1)||s.point(a,0)[1]>Z(905)))continue;
      place(a,0,length,.139,amber);
      if(s.street)for(const side of [-1,1])place(a,side*6.48,length,.12,white);
    }
    if(s.W>=6&&s.y1!==685)for(const side of [-1,1]){
      const offset=side*(s.W/2-.61);
      for(let a=.55;a<s.L-.45;a+=1.1){
        const [x,z]=s.point(a,offset);
        if(s.street?side<0&&entrance(x*S+1024,950):junction(s,x,z,.95)||z>Z(910))continue;
        place(a,offset,1.101,.107,white);
      }
    }
  }

  // Low relief cast-iron inspection lids and small brass fittings.
  const lidTexture=canvasMap(T,256,(ctx,n)=>{
    ctx.fillStyle='#373c3a';ctx.fillRect(0,0,n,n);ctx.translate(128,128);
    for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++)if(Math.hypot(i,j)<6.5){
      ctx.fillStyle='#74736b';ctx.fillRect(16*i-5,16*j-1,10,3);ctx.fillRect(16*i-1,16*j-6,3,11);
    }
    for(const r of [108,112,122]){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.strokeStyle='#888780';ctx.lineWidth=3;ctx.stroke()}
    ctx.fillStyle='#434543';ctx.fillRect(-63,-18,126,36);
    ctx.fillStyle='#bbb6a9';ctx.textAlign='center';ctx.font='bold 27px sans-serif';ctx.fillText('DThU',0,10);
  });
  const lid=batch(new T.CircleGeometry(.39,30).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({map:lidTexture,roughness:.72,metalness:.2}),{name:'Nắp hố ga'});
  for(const s of vehicle)for(let d=21;d<s.L-4;d+=42) {
    const [x,z]=s.point(d,s.W*.5-1.3);
    if(!junction(s,x,z,1)&&crossings.every(([a,b])=>Math.hypot(x-a,z-b)>8))lid(x,.135,z,1,1,1,s.angle);
  }
  batches.forEach(f=>f.finish());
  // Reuse the same clipped polygons for navigation and for the minimap.
  function drawPlan(ctx,drive,foot){
    for(const [polys,color] of [[outer,foot],[asphalt,drive]]){
      ctx.fillStyle=color;
      for(const rings of polys){
        ctx.beginPath();
        for(const ring of rings){
          ring.forEach(([x,z],i)=>i?ctx.lineTo(X(x),Z(z)):ctx.moveTo(X(x),Z(z)));
          ctx.closePath();
        }
        ctx.fill('evenodd');
      }
    }
  }
  return {paved,onRoad,segs,junction,closeDetail,islands,drawPlan};
}
