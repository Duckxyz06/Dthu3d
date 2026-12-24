// Lớp hiển thị DThU, three r170. Driver vẫn sở hữu chuyển động và vật phẩm.
const clamp = (x,a,b) => x<a?a:x>b?b:x;
const smooth = (a,b,x) => {const v=clamp((x-a)/(b-a),0,1);return v*v*(3-2*v)};
const damp = (x,y,k,dt) => x+(y-x)*(1-Math.exp(-k*dt));
const wrap = x => Math.atan2(Math.sin(x),Math.cos(x));
const ids = ['idle','walk','jog','run','talk','jumpStart','jumpAir','jumpLand','sit','wave'];
const sets = {school:[0xf6f7f9,0x2356a7],youth:[0x1241b0,0x0f3699],
  association:[0xf5f4eb,0xf5f4eb],flf:[0x1f84d4,0xf47a20]};
const sides = ['L','R'], keys = ['ll','rl','la','ra'];
const width=132, stride=width*4, baked=10; // 32 ma trận, 4 màu mỗi hàng
const defaults={};
const paletteIndex=128*4;

function spring(o,target,w,dt){
  // Nghiệm giải tích lò xo tắt dần tới hạn.
  const x=o.x-target,b=o.v+w*x,e=Math.exp(-w*dt);
  o.x=target+(x+b*dt)*e;o.v=(o.v-w*b*dt)*e;
}
function chooseLod(d,last){
  if(d<(last===0?15.4:14))return 0;
  return d<(last===0||last===1?41.8:38)?1:2;
}
function gait(speed,w){
  const moving=smooth(.035,.72,speed),jog=smooth(2.1,4.4,speed),run=smooth(4.9,7.9,speed);
  w[0]=1-moving;w[1]=moving-jog;w[2]=jog-run;w[3]=run;
}
function random(a){
  a.seed=(Math.imul(1664525,a.seed)+1013904223)>>>0;
  return a.seed/4294967296;
}

// Giải theo cực là hướng gập trong hệ thế giới, trả về hai điểm đích khả thi.
function solveIK(root,target,pole,a,b,joint,end){
  const dx=target.x-root.x,dy=target.y-root.y,dz=target.z-root.z;
  const l=Math.sqrt(dx*dx+dy*dy+dz*dz),inv=l>1e-9?1/l:0;
  const x=dx*inv,y=inv?dy*inv:-1,z=dz*inv;
  const d=clamp(l,Math.max(1e-8,Math.abs(a-b)),a+b);
  const dot=pole.x*x+pole.y*y+pole.z*z;
  let u=pole.x-x*dot,v=pole.y-y*dot,w=pole.z-z*dot;
  let len=u*u+v*v+w*w;
  if(len<1e-10){
    if(Math.abs(x)<.8){u=0;v=z;w=-y}else{u=-z;v=0;w=x}
    len=u*u+v*v+w*w;
  }
  const along=d>0?(a*a-b*b+d*d)/(2*d):0;
  const h=Math.sqrt(Math.max(0,a*a-along*along)/len);
  joint.set(root.x+x*along+u*h,root.y+y*along+v*h,root.z+z*along+w*h);
  end.set(root.x+x*d,root.y+y*d,root.z+z*d);
}
export const testMath={solveIK,spring,gait,chooseLod};

// Mỗi instance chọn một hàng xương động hoặc hai tư thế nướng kề nhau.
const batchDecl=`
attribute vec4 castRow;
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute float castSkin;
uniform highp sampler2D castBones;
varying float vCastSkin;
vec4 castFetch(int x,int y){return texelFetch(castBones,ivec2(x,y),0);}
mat4 castAt(int x,int y){
 return mat4(castFetch(x,y),castFetch(x+1,y),castFetch(x+2,y),castFetch(x+3,y));
}
mat4 castBone(float idx){
 int x=int(idx)*4;
 mat4 a=castAt(x,int(castRow.y));
 #ifdef CAST_FAR
 return a+(castAt(x,int(castRow.z))-a)*castRow.w;
 #else
 return a;
 #endif
}
`;
const batchColor=`
 int row=int(castRow.x);
 vec3 mask=color.rgb;
 vec3 dye=(1.0-dot(mask,vec3(1.0)))*vec3(1.0)+
    mask.r*castFetch(128,row).rgb+mask.g*castFetch(129,row).rgb+mask.b*castFetch(130,row).rgb;
 vCastSkin=castSkin*(1.0-clamp(dot(mask,vec3(1.0)),0.0,1.0));
 vColor.rgb=dye*mix(vec3(1.0),castFetch(131,row).rgb,vCastSkin);
 #ifdef USE_COLOR_ALPHA
 vColor.a=1.0;
 #endif
`;
function batchShader(v,far){
  return (far?'#define CAST_FAR\n':'')+batchDecl+v
    .replace('#include <color_vertex>',batchColor)
    .replace('#include <skinbase_vertex>',`
      mat4 castMatrix=castBone(skinIndex.x)*skinWeight.x;
      if(skinWeight.y>0.0)castMatrix+=castBone(skinIndex.y)*skinWeight.y;
      if(skinWeight.z>0.0)castMatrix+=castBone(skinIndex.z)*skinWeight.z;
      if(skinWeight.w>0.0)castMatrix+=castBone(skinIndex.w)*skinWeight.w;`)
    .replace('#include <skinnormal_vertex>','objectNormal=mat3(castMatrix)*objectNormal;')
    .replace('#include <skinning_vertex>','transformed=(castMatrix*vec4(transformed,1.0)).xyz;');
}
function toon(ctx,src,kind,batch=0){
  const T=ctx.T,eyes=kind==='eye',skin=kind==='skin',hair=kind==='hair';
  const m=new T.MeshToonMaterial({map:src.map||null,color:src.color||0xffffff,side:src.side,
    alphaTest:eyes?Math.max(.25,src.alphaTest||0):src.alphaTest||0,
    vertexColors:!!batch||!!src.vertexColors,fog:true});
  m.name=src.name;
  m.customProgramCacheKey=()=> 'dthu-v4-'+kind+batch;
  m.onBeforeCompile=shader=>{
    shader.uniforms.castNight=ctx.night;
    if(batch){
      shader.uniforms.castBones=ctx.uniform;
      shader.vertexShader=batchShader(shader.vertexShader,batch===2);
    }
    // Giữ đường chiếu sáng, đổ bóng, sương và chuyển màu của Three.
    const direct=T.ShaderChunk.lights_toon_pars_fragment.replace(
      'getGradientIrradiance( geometryNormal, directLight.direction )',
      'vec3(0.085+0.835*smoothstep(0.045,0.32,dot(geometryNormal,directLight.direction)))');
    shader.fragmentShader='uniform float castNight;\n'+(batch?'varying float vCastSkin;\n':'')+
      shader.fragmentShader.replace('#include <lights_toon_pars_fragment>',direct)
      .replace('#include <opaque_fragment>',`
       float skinAmount=${batch?'vCastSkin':skin?'1.0':'0.0'};
       vec3 shade=mix(vec3(0.86,0.91,1.055),vec3(1.07,0.905,0.846),skinAmount);
       outgoingLight+=reflectedLight.indirectDiffuse*(shade-1.0);
       ${eyes?`outgoingLight=max(outgoingLight,diffuseColor.rgb*mix(0.67,0.066,castNight));`:''}
       ${!batch&&!eyes?`
       #if NUM_DIR_LIGHTS > 0
         vec3 sunDir=directionalLights[0].direction;
         vec3 sunTint=min(directionalLights[0].color,vec3(3.4))*(1.0-0.94*castNight);
         float edge=1.0-clamp(dot(normal,geometryViewDir),0.0,1.0);
         float facing=smoothstep(-0.34,0.68,dot(normal,sunDir));
         outgoingLight+=sunTint*edge*edge*edge*facing*0.088;
         ${hair?`
          vec3 halfDir=normalize(geometryViewDir+sunDir+vec3(0.00001));
          float stripe=1.0-smoothstep(0.025,0.185,abs(dot(normal,halfDir)-0.76));
          outgoingLight+=sunTint*stripe*mix(0.012,0.062,facing)*smoothstep(-0.16,0.25,normal.y);
         `:''}
       #endif`:''}
       float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
       float extra=max(0.0,peak-0.73);
       outgoingLight*=mix(1.0,(0.73+extra/(1.0+extra*2.4))/max(peak,0.73),skinAmount);
       #include <opaque_fragment>`);
  };
  return m;
}
function inkMaterial(T){
  const m=new T.MeshBasicMaterial({side:T.BackSide,color:0x211c32,fog:true});
  m.onBeforeCompile=s=>{
    // Nới lưới sau khi áp xương.
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
        transformed+=normalize(objectNormal)*0.0027;
        #include <project_vertex>`);
  };
  return m;
}

// Đọc cả node nhiều primitive (GLTFLoader tạo Group cho body0).
function readModel(T,gltf,P){
  const scene=gltf.scene;
  const meshes={},model={P,meshes,clips:[],stride:[0,1.38,2.28,3.58]};
  const parts=['body0','cloth0','tie0','lanyard0','jacket0'];
  for(const k of ['hair0_','mid_','far_'])for(const h of 'abc')parts.push(k+h);
  for(const k of parts){
    const node=scene.getObjectByName(P+k),list=meshes[k]=[];
    node?.traverse(o=>{if(o.isSkinnedMesh)list.push(o)});
    if(!list.length)throw Error('Thiếu SkinnedMesh '+P+k);
  }
  const ref=meshes.body0[0].skeleton,all=ref.bones;
  if(all.length>32)throw Error(P+'quá 32 xương');
  const names=model.names=all.map(b=>b.name.slice(P.length));
  const root=all[names.indexOf('hips')];
  if(!root)throw Error('Thiếu '+P+'hips');
  model.ref=ref;
  model.base=root.parent.matrixWorld.clone();
  model.parents=all.map(b=>all.indexOf(b.parent));
  model.count=names.length;model.span=4*names.length+3;
  model.headHeight=P==='F_'?1.64:1.76;
  for(const id of ids){
    const c=gltf.animations.find(c=>c.name===P+id||c.name===id);
    if(!c)throw Error('Thiếu clip '+P+id);
    const frames=Math.max(1,Math.round(c.duration*24)),size=model.span;
    const data=new Float32Array((frames+1)*size);
    for(let i=0;i<=frames;i++){
      for(let j=0;j<all.length;j++)all[j].quaternion.toArray(data,i*size+j*4);
      root.position.toArray(data,(i+1)*size-3);
    }
    for(const t of c.tracks){
      const dot=t.name.lastIndexOf('.'),node=t.name.slice(0,dot).split('/').pop();
      if(!node.startsWith(P))continue;
      const j=names.indexOf(node.slice(P.length)),prop=t.name.slice(dot+1);
      if(j<0||!(prop==='quaternion'||prop==='position'&&node===P+'hips'))continue;
      const interp=t.createInterpolant(),off=prop==='quaternion'?j*4:size-3;
      for(let i=0;i<=frames;i++)data.set(interp.evaluate(c.duration*i/frames),i*size+off);
    }
    model.clips.push({frames,data,duration:c.duration||1/24});
  }
  return model;
}

function makeRig(T,m){
  const base=new T.Group(),map={},bones=m.ref.bones.map((src,i)=>{
    const b=new T.Bone();b.name=src.name;b.position.copy(src.position);
    b.quaternion.copy(src.quaternion);b.scale.copy(src.scale);map[m.names[i]]=b;
    return b;
  });
  base.matrixAutoUpdate=false;base.matrix.copy(m.base);
  bones.forEach((b,i)=>(bones[m.parents[i]]||base).add(b));
  base.updateMatrixWorld(true);
  const rig={base,map,bones,skeleton:new T.Skeleton(bones,m.ref.boneInverses.slice()),
    chains:[],restChest:map.chest.matrixWorld.clone().invert(),restHips:map.hips.position.clone(),
    restShoulder:new T.Vector3().setFromMatrixPosition(map.upperArmL.matrixWorld)};
  for(let i=0;i<4;i++){
    const arm=i>=2,k=sides[i%2],upper=map[(arm?'upperArm':'upperLeg')+k],
      lower=map[(arm?'lowerArm':'lowerLeg')+k],tip=map[(arm?'hand':'foot')+k];
    const rest=new T.Quaternion(),scale=new T.Vector3(),pos=new T.Vector3();
    tip.matrixWorld.decompose(pos,rest,scale);
    rig.chains.push({upper,lower,tip,rest,pos,pv:keys[i]});
  }
  rig.hipY=map.upperLegL.matrixWorld.elements[13];
  rig.up=new T.Vector3(0,1,0).applyMatrix4(m.base.clone().invert()).sub(new T.Vector3().applyMatrix4(m.base.clone().invert()));
  rig.locks=bones.filter(b=>/hair[1-4]$/.test(b.name));
  rig.skirts=bones.filter(b=>/skirt[FBLR]$/.test(b.name));
  // Trục của Blender có thể khác trục của nhân vật ngay ở tư thế nghỉ.
  for(const bone of [map.chest,map.head,...rig.locks,...rig.skirts]){
    const inv=bone.matrixWorld.clone().invert();
    bone.userData.x=new T.Vector3(1,0,0).transformDirection(inv);
    bone.userData.y=new T.Vector3(0,1,0).transformDirection(inv);
    bone.userData.z=new T.Vector3(0,0,1).transformDirection(inv);
  }
  return rig;
}

// Trộn các khóa đã lấy mẫu sẵn ở 24 Hz.
function mixPose(a,id,t,weight){
  if(weight<=0)return;
  const m=a.model,{map,bones}=a.rig,c=m.clips[id],f=clamp(t,0,1)*c.frames;
  const i=Math.min(c.frames-1,f|0),u=f-i,s=m.span,arr=c.data;
  const l=i*s,r=l+s,q=a.ctx.q0,q2=a.ctx.q1;
  const frac=weight/(a.mass+weight);
  for(let j=0;j<bones.length;j++){
    const off=j*4,b=bones[j];
    q.fromArray(arr,l+off);q2.fromArray(arr,r+off);
    q.slerp(q2,u);
    if(a.mass===0)b.quaternion.copy(q);else b.quaternion.slerp(q,frac);
  }
  const p=a.ctx.p0.fromArray(arr,r-3).lerp(a.ctx.p1.fromArray(arr,r+s-3),u);
  if(a.mass===0)map.hips.position.copy(p);else map.hips.position.lerp(p,frac);
  a.mass+=weight;
}
function writeBones(a,row){
  const {rig,ctx}=a,b=rig.bones,inv=rig.skeleton.boneInverses;
  let at=row*stride;
  for(let i=0;i<b.length;i++,at+=16){
    ctx.mat.multiplyMatrices(b[i].matrixWorld,inv[i]).toArray(ctx.pixels,at);
  }
  ctx.dirty=true;
}
function precalc(ctx,model){
  const T=ctx.T,rig=makeRig(T,model),a={ctx,model,rig,mass:0};
  const p=new T.Vector3();
  for(let i=0;i<baked;i++){
    a.mass=0;
    mixPose(a,i===0?0:i===9?4:1,(i-1)/8,1);
    rig.base.updateMatrixWorld(true);writeBones(a,model.row+i);
  }
  // Đo vận tốc lùi của cổ chân lúc thấp nhất, khớp pha chân trái của ba clip.
  model.align=[0,0,0,0];
  for(let id=1;id<=3;id++){
    const n=model.clips[id].frames,ys=[],zs=[],rates=[];
    let minimum=Infinity,sin=0,cos=0;
    for(let j=0;j<n;j++){
      a.mass=0;mixPose(a,id,j/n,1);rig.base.updateMatrixWorld(true);
      p.setFromMatrixPosition(rig.map.footL.matrixWorld);
      ys.push(p.y);zs.push(p.z);minimum=Math.min(minimum,p.y);
      sin+=p.z*Math.sin(j*2*Math.PI/n);cos+=p.z*Math.cos(j*2*Math.PI/n);
    }
    for(let j=0;j<n;j++){
      const k=(j+1)%n,rate=(zs[j]-zs[k])*n;
      if(Math.max(ys[j],ys[k])<minimum+.034&&rate>.25)rates.push(rate);
    }
    if(rates.length){
      rates.sort((x,y)=>x-y);
      model.stride[id]=clamp(rates[rates.length>>1],.65,5.4);
    }
    if(sin*sin+cos*cos>.01)model.align[id]=(1-Math.atan2(cos,sin)/(2*Math.PI))%1;
  }
  model.align[2]=(model.align[2]-model.align[1]+1)%1;
  model.align[3]=(model.align[3]-model.align[1]+1)%1;
  model.align[1]=0;
  rig.skeleton.dispose();
}


// Theo dõi cả những khung NPC ngừng dịch chuyển do stepNpc chạy thưa.
function measure(a,dt){
  const d=a.driver,e=d.matrixWorld.elements,s=a.state;
  const dx=e[12]-a.x,dz=e[14]-a.z,dy=e[13]-a.y,dist=Math.sqrt(dx*dx+dz*dz);
  const yaw=Math.atan2(e[8],e[10]);
  const limit=a.hero?(s.riding?32:14)*dt+.09:Math.max(.32,6*(dt+(a.held||0))+.08);
  const reset=!a.ready||d.parent!==a.parent||dist>limit||Math.abs(dy)>1.65;
  a.reset=reset;
  if(reset){
    a.speed=a.turn=a.held=a.accel=a.look=a.pitch=0;
    a.hairSpring.x=a.hairSpring.v=a.skirtSpring.x=a.skirtSpring.v=0;
    a.air=0;a.land=0;a.inAir=false;a.ready=true;a.force=true;
  }else{
    const old=a.speed;
    a.held+=dt;
    if(dist>1e-6){
      const v=dist/a.held;
      a.speed=damp(a.speed,v,18,a.held);a.held=0;
    }else if(a.hero||a.distance<56||a.held>.12){
      a.speed=damp(a.speed,0,20,dt);a.held=0;
    }
    a.turn=damp(a.turn,clamp(wrap(yaw-a.yaw)/dt,-5,5),9,dt);
    a.accel=damp(a.accel,clamp((a.speed-old)/dt,-14,14),8,dt);
  }
  a.x=e[12];a.y=e[13];a.z=e[14];a.yaw=yaw;a.parent=d.parent;
  const w=a.weights;
  gait(s.riding?0:a.speed,w);
  const strides=a.model.stride;
  const cycle=w[1]*strides[1]+w[2]*strides[2]+w[3]*strides[3];
  if(!reset&&!s.riding&&!s.airborne&&cycle>.001)a.phase=(a.phase+dist*(1-w[0])/cycle)%1;
  a.clock+=dt;
  if(s.airborne){
    if(!a.inAir)a.air=0;
    a.air+=dt;a.land=0;
  }else if(a.inAir)a.land=.25;
  else a.land=Math.max(0,a.land-dt);
  a.inAir=!!s.airborne;
  a.elapsed+=dt;
}
function animate(a,dt,close){
  const s=a.state,w=a.weights,rig=a.rig,b=rig.map,time=a.clock,ctx=a.ctx;
  const chat=a.chat||s.talk,sit=s.riding?0:clamp(s.sitT||0,0,1);
  const air=a.inAir,landing=a.land>0;
  a.mass=0;
  const rest=chat?4:0,clips=a.model.clips;
  mixPose(a,rest,(time/clips[rest].duration)%1,w[0]);
  for(let i=1;i<4;i++)if(w[i]>0)mixPose(a,i,(a.phase+a.model.align[i])%1,w[i]);
  a.action=chat?'talk':w[0]>.5?'idle':w[1]>.5?'walk':w[2]>.5?'jog':'run';
  if(air||landing){
    const start=air&&s.vy>0?1-smooth(.07,.19,a.air):0;
    const blend=air?1:smooth(0,.135,a.land);
    if(blend>=1)a.mass=0;else a.mass*=1-blend;
    mixPose(a,5,a.air/clips[5].duration,start);
    mixPose(a,6,clamp(.5-(s.vy||0)/12,0,1),air?1-start:0);
    mixPose(a,7,1-a.land/.25,landing?blend:0);
    a.action=landing?'jumpLand':start>.5?'jumpStart':'jumpAir';
  }
  if(sit>0){
    a.mass*=1-sit;mixPose(a,8,(time/clips[8].duration)%1,sit);
    // JB đã hạ gốc .62 m: bù đúng phần hạ hông có sẵn trong clip.
    const drop=rig.restHips.y-clips[8].data[a.model.span-2];
    b.hips.position.y+=drop*sit;
    if(sit>.5)a.action='sit';
  }
  if(s.riding){
    const rigOld=a.rigOld;
    b.hips.position.copy(rig.restHips);
    if(rigOld?.hipY){
      const dy=rigOld.hipY-a.rig.hipY;
      b.hips.position.addScaledVector(rig.up,dy);
    }
    a.action='bike';
  }
  const turn=a.turn*(s.riding?.024:.052);
  let look=turn,pitch=0;
  if(a.hero&&w[0]>.03&&!s.riding&&!s.badminton&&!s.penalty){
    const dx=ctx.eye.x-a.x,dz=ctx.eye.z-a.z,delta=wrap(Math.atan2(dx,dz)-a.yaw);
    const follow=(1-smooth(1.48,2.62,Math.abs(delta)))*w[0];
    look+=clamp(delta,-.62,.62)*follow;
    pitch=clamp(-Math.atan2(ctx.eye.y-a.y-a.model.headHeight+.16,Math.sqrt(dx*dx+dz*dz)),-.25,.26)*follow;
  }
  a.look=damp(a.look,look,6,dt);a.pitch=damp(a.pitch,pitch,6,dt);
  const breath=Math.sin(time*2.41);
  const chestAxes=b.chest.userData,headAxes=b.head.userData;
  b.chest.rotateOnAxis(chestAxes.z,-turn*.56).rotateOnAxis(chestAxes.y,a.look*.28).rotateOnAxis(chestAxes.x,.012*breath);
  b.head.rotateOnAxis(headAxes.y,a.look*.72).rotateOnAxis(headAxes.x,a.pitch-.007*breath-(s.riding?.18:0));
  if(close){
    a.blinkIn-=dt;
    if(a.blinkIn<-.16)a.blinkIn=1.8+random(a)*4.1;
    const blink=a.blinkIn>0?0:Math.sin(-a.blinkIn*Math.PI/.16);
    for(let i=0;i<a.faces.length;i++){
      const m=a.faces[i],map=m.morphTargetDictionary,f=m.morphTargetInfluences;
      if(map.blink!==undefined)f[map.blink]=Math.max(0,blink);
      if(map.talk!==undefined)f[map.talk]=chat?.32+.25*Math.sin(time*18):0;
      if(map.smile!==undefined)f[map.smile]=chat?.34:.075;
    }
  }
  spring(a.hairSpring,clamp(a.accel*.019+a.speed*.035-(s.vy||0)*.032,-.36,.55),12,dt);
  spring(a.skirtSpring,clamp(a.accel*.009+turn*.32+.042*Math.sin(time*8)*(1-w[0]),-.22,.24),17,dt);
  for(let i=0;i<rig.locks.length;i++){
    const lock=rig.locks[i];
    lock.rotateOnAxis(lock.userData.x,a.hairSpring.x*(.54+.12*i)).rotateOnAxis(lock.userData.z,-a.turn*.036);
  }
  rig.base.updateMatrixWorld(true);
  if(close&&!s.riding&&!air&&!landing&&!sit&&!s.penalty&&!s.badminton&&w[0]>.995){
    // Hạ hông nếu nhịp thở của clip kéo gót ra ngoài tầm chân.
    let down=0;
    for(let i=0;i<2;i++){
      const c=rig.chains[i],p=ctx.cur.setFromMatrixPosition(c.upper.matrixWorld);
      const reach=ctx.axis.setFromMatrixPosition(c.lower.matrixWorld).distanceTo(p)
        +ctx.go.setFromMatrixPosition(c.tip.matrixWorld).distanceTo(ctx.axis);
      const h2=reach*reach-(p.x-c.pos.x)**2-(p.z-c.pos.z)**2;
      down=Math.max(down,p.y-c.pos.y-Math.sqrt(Math.max(0,h2)));
    }
    if(down>1e-6){b.hips.position.addScaledVector(rig.up,-down);rig.base.updateMatrixWorld(true)}
  }
  if(close)poseIK(a,s);
  if(rig.skirts.length){
    const left=rig.chains[0],right=rig.chains[1];
    const fL=thigh(left),fR=thigh(right);
    for(let i=0;i<rig.skirts.length;i++){
      const bone=rig.skirts[i],kind=bone.name.slice(-1);
      const bend=kind==='F'?Math.max(fL,fR):kind==='B'?Math.min(fL,fR)*.38:kind==='L'?fL:fR;
      const extra=s.riding||s.penalty?-clamp(bend,-.36,1.48)*.93:0;
      bone.rotateOnAxis(bone.userData.x,extra+a.skirtSpring.x*(kind==='B'?1:.56)).rotateOnAxis(bone.userData.z,turn*.21);
      bone.updateMatrixWorld(true);
    }
  }
}
function thigh(c){
  const u=c.upper.matrixWorld.elements,v=c.lower.matrixWorld.elements;
  return Math.atan2(v[14]-u[14],u[13]-v[13]);
}
function worldPos(point,bone,world){
  return point.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(world);
}
function aimBone(ctx,bone,from,to,world){
  const cur=ctx.cur.setFromMatrixPosition(bone.matrixWorld);
  const axis=ctx.axis.setFromMatrixPosition(from.matrixWorld).sub(cur).normalize();
  const goal=ctx.go.copy(to).applyMatrix4(world).sub(cur).normalize();
  if(goal.lengthSq()<.5)return;
  const q=ctx.q0.setFromUnitVectors(axis,goal);
  bone.parent.matrixWorld.decompose(ctx.tmp,ctx.q1,ctx.scale);
  q.multiply(ctx.q1);ctx.q1.invert();
  bone.quaternion.premultiply(q.premultiply(ctx.q1));
  bone.updateMatrixWorld(true);
}
function fitChain(a,c,target,arm,flat){
  const {ctx,driver}=a,world=driver.matrixWorld;
  const root=worldPos(ctx.root,c.upper,world);
  const mid=worldPos(ctx.mid,c.lower,world),end=worldPos(ctx.end,c.tip,world);
  const side=c.pv==='la'||c.pv==='ll'?1:-1;
  const pole=ctx.pole.set((arm?.38:.095)*side,arm?-.36:0,arm?-1:1).transformDirection(world);
  solveIK(root,target,pole,root.distanceTo(mid),mid.distanceTo(end),mid,end);
  aimBone(ctx,c.upper,c.lower,mid,ctx.inverse);
  aimBone(ctx,c.lower,c.tip,end,ctx.inverse);
  if(flat){
    c.lower.matrixWorld.decompose(ctx.tmp,ctx.q1,ctx.scale);
    c.tip.quaternion.copy(ctx.q1.invert());
    // Giữ đế giày song song khung xe khi người cúi.
    if(a.state.riding)c.tip.quaternion.multiply(ctx.q0.copy(driver.quaternion).invert());
    c.tip.quaternion.multiply(c.rest);
    c.tip.updateMatrixWorld(true);
  }
}
function gripOf(node,tag){
  if(!node)return null;
  const list=node.children;
  for(let i=0;i<list.length;i++){
    const item=list[i];
    if(!item.visible)continue;
    if(item.userData.castProp===tag)return item;
    if(tag==='racket'&&Math.abs(item.position.y+.58)<.0001&&item.userData.castProp==null)return item;
  }
  return null;
}
function poseIK(a,s){
  const {ctx,driver}=a,u=driver.userData,world=driver.matrixWorld;
  const target=ctx.target,rig=a.rigOld;
  ctx.inverse.copy(world).invert();
  for(let i=0;i<4;i++){
    const c=a.rig.chains[i],key=c.pv,pv=u[key],arm=i>=2,r=rig?.[key];
    if(s.riding&&r?.b1){
      // Độ lệch ngang hx theo mkRIG.
      r.b1.updateWorldMatrix(true,false);
      target.set(arm?r.hx||0:0,-r.b,0).applyMatrix4(r.b1.matrixWorld);
      fitChain(a,c,target,arm,!arm);
    }else if(!arm){
      if(s.penalty&&pv){
        pv.updateWorldMatrix(true,false);
        const len=a.rig.hipY-c.pos.y;
        target.set(0,-len,0).applyMatrix4(pv.matrixWorld);
        fitChain(a,c,target,false,false);
      }else if(!s.riding&&!s.airborne&&!s.badminton&&!(s.sitT>.01)&&a.land===0&&a.weights[0]>.995){
        // Lấy độ cao cổ chân lúc nghỉ so với đế (y=0).
        target.copy(c.pos).applyMatrix4(world);
        fitChain(a,c,target,false,true);
      }
    }else{
      const racket=s.badminton&&i===3,tag=racket?'racket':i===2?'thermos':'torch';
      const prop=gripOf(pv,tag)||gripOf(r?.b1,tag);
      if(prop){
        prop.updateWorldMatrix(true,false);
        target.set(0,tag==='thermos'?.15:0,0).applyMatrix4(prop.matrixWorld);
        fitChain(a,c,target,true,false);
      }else if(s.badminton&&pv){
        pv.updateWorldMatrix(true,false);
        target.set(0,-.58,0).applyMatrix4(pv.matrixWorld);
        fitChain(a,c,target,true,false);
      }
    }
  }
}


// Gom người theo giới, tóc và mức chi tiết. Cùng một bảng xương cho mọi lô.
function skinMask(T,g,m){
  const {position,skinIndex,skinWeight}=g.attributes;
  const mask=new Float32Array(position.count);
  const exposed=m.names.map(n=>/^(head|neck|hand|lowerArm|upperArm)/.test(n)||m.P==='F_'&&/^lowerLeg/.test(n));
  for(let i=0;i<position.count;i++){
    let sum=0;
    for(let j=0;j<4;j++)if(exposed[skinIndex.getComponent(i,j)])sum+=skinWeight.getComponent(i,j);
    mask[i]=smooth(.28,.77,sum);
  }
  g.setAttribute('castSkin',new T.BufferAttribute(mask,1));
}
function batch(ctx,src,model,level){
  const T=ctx.T,body=!!level;
  const g=body?src.geometry.clone():src.geometry,m=body?toon(ctx,src.material,'mid',level):src.material;
  let rows=null;
  if(body){
    if(!g.attributes.color)throw Error(src.name+' thiếu COLOR_0');
    // glTF thường dùng bindMatrix đơn vị. Gộp biến đổi đầu vào nếu có.
    if(!src.bindMatrix.equals(ctx.identity))g.applyMatrix4(src.bindMatrix);
    skinMask(T,g,model);
    rows=new T.InstancedBufferAttribute(new Float32Array(ctx.capacity*4),4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('castRow',rows);
  }
  const mesh=new T.InstancedMesh(g,m,ctx.capacity);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.name='DThU '+(body?src.name:'balo');
  mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true;
  mesh.matrixAutoUpdate=false;mesh.userData.noGround=true;
  if(level===1)mesh.customDepthMaterial=ctx.depth;
  ctx.container.add(mesh);
  const b={mesh,rows,body,level,actors:new Array(ctx.capacity)};
  ctx.batches.push(b);
  return b;
}
function palette(a){
  const {ctx,model}=a,colors=sets[a.outfit],pixels=ctx.pixels,pt=a.row*stride+paletteIndex;
  ctx.color.setHex(a.hair).toArray(pixels,pt);
  ctx.color.setHex(colors[0]).toArray(pixels,pt+4);
  ctx.color.setHex(colors[1]).toArray(pixels,pt+8);
  ctx.color.setHex(a.skin).multiply(ctx.skinScale).toArray(pixels,pt+12);
  a.middle=model.mid[a.style];a.far=model.far[a.style];
  ctx.dirty=true;
}
function pushBatch(a,level){
  const {ctx}=a,b=level===1?a.middle:a.far,mesh=b.mesh,j=mesh.count++;
  b.actors[j]=a;
  mesh.setMatrixAt(j,ctx.mat.multiplyMatrices(ctx.groupInverse,a.driver.matrixWorld));
  let from=a.row,to=from,k=0;
  if(level===2){
    const start=a.model.row;
    if(a.chat||a.state.talk)from=to=start+9;
    else if(a.speed<.085)from=to=start;
    else{
      const phase=a.phase*8,i=phase|0;
      from=start+1+i;to=start+1+(i+1)%8;k=phase-i;
    }
  }
  b.rows.setXYZW(j,a.row,from,to,k);
}
function clearBatchActor(b,a){
  const mesh=b.mesh;
  for(let i=mesh.count-1;i>=0;i--)if(b.actors[i]===a){
    const j=--mesh.count;
    if(i!==j){
      mesh.getMatrixAt(j,a.ctx.mat);mesh.setMatrixAt(i,a.ctx.mat);
      if(b.rows){b.rows.copyAt(i,b.rows,j);b.rows.needsUpdate=true}
      mesh.instanceMatrix.needsUpdate=true;
      b.actors[i]=b.actors[j];
    }
    b.actors[j]=null;
  }
}
function setupNear(a){
  const {ctx,model}=a,T=ctx.T;
  a.rig=makeRig(T,model);
  a.near=new T.Group();a.near.name=model.P+'anime';a.near.userData.noGround=true;
  // Three vẫn duyệt cây vô hình khi cập nhật ma trận của cảnh.
  a.near.updateMatrixWorld=function(force){
    if(this.visible)T.Group.prototype.updateMatrixWorld.call(this,force);
  };
  a.near.visible=false;
  a.items=[];a.faces=[];a.materials=new Map();
  for(const key in model.meshes){
    if(key.startsWith('mid')||key.startsWith('far'))continue;
    for(const src of model.meshes[key]){
      const base=src.material;
      const kind=key==='body0'?(/eye/i.test(base.name)?'eye':'skin'):
        key.startsWith('hair')?'hair':key==='jacket0'?'jacket':'cloth';
      let mat=a.materials.get(base);
      if(!mat){
        mat=toon(ctx,base,kind);a.materials.set(base,mat);
        if(kind==='skin'){
          if(base.map)mat.color.multiply(ctx.color.setHex(a.skin).multiply(ctx.skinScale));
          else mat.color.setHex(a.skin);
        }
      }
      const mesh=new T.SkinnedMesh(src.geometry,mat);
      mesh.name=model.P+key;
      mesh.bindMode=T.DetachedBindMode;
      mesh.bind(a.rig.skeleton,src.bindMatrix);
      mesh.matrix.copy(src.bindMatrix);mesh.matrixAutoUpdate=false;
      mesh.frustumCulled=false;mesh.receiveShadow=mesh.castShadow=kind!=='eye';
      if(src.morphTargetDictionary){
        mesh.morphTargetDictionary={...src.morphTargetDictionary};
        a.faces.push(mesh);
      }
      a.near.add(mesh);
      let outline=null;
      if(a.hero&&kind!=='eye'&&key!=='tie0'&&key!=='lanyard0'){
        outline=new T.SkinnedMesh(src.geometry,ctx.ink);
        outline.name='viền '+mesh.name;
        outline.bindMode=T.DetachedBindMode;outline.bind(a.rig.skeleton,src.bindMatrix);
        outline.matrix.copy(src.bindMatrix);outline.matrixAutoUpdate=false;
        outline.frustumCulled=false;outline.visible=false;
        outline.morphTargetInfluences=mesh.morphTargetInfluences;
        a.near.add(outline);
      }
      a.items.push({key,kind,mesh,base,outline});
    }
  }
  a.driver.add(a.near);
  wear(a);a.force=true;
}
function wear(a){
  const {ctx,model}=a;
  for(const it of a.items){
    const {mesh,key,kind,base,outline}=it;
    const m=mesh.material;
    if(kind==='cloth'){
      const tex=ctx.textures[model.P+a.outfit]||base.map||null;
      if(!!m.map!==!!tex)m.needsUpdate=true;
      m.map=tex;
    }
    if(kind==='hair')m.color.setHex(a.hair);
    mesh.visible=kind==='hair'?key.endsWith('abc'[a.style]):
      key==='jacket0'?a.jacket:key==='tie0'?a.outfit==='association':
      key==='lanyard0'?a.lanyard&&a.outfit==='school':true;
    if(outline)outline.visible=mesh.visible&&a.outline;
  }
  palette(a);
}
function releaseNear(a){
  a.near.removeFromParent();
  for(const m of a.materials.values())m.dispose();
  a.materials.clear();a.rig.skeleton.dispose();
  a.faces.length=0;a.items.length=0;
}
function clearLegacy(a){
  for(const [o,mask] of a.hidden)o.layers.mask=mask;
  a.hidden.clear();
  for(const b of a.bags){
    if(b.instance)continue;
    b.o.matrixAutoUpdate=b.auto;
    b.o.updateMatrix();
  }
  a.bags.length=0;
}
function pin(a){
  const d=a.driver;
  // rigOn đọc m.visible, nên chỉ tắt lớp vẽ của lưới cũ.
  if(d.isLOD){
    d.autoUpdate=false;
    for(let j=0;j<d.levels.length;j++)d.levels[j].object.visible=j===0;
  }
}
function bagTag(o){
  return o.userData.cn==='bag'||o.name==='baloStraps'||o.userData.castProp==='balo'||o.userData.straps||o.userData.fitP;
}
function registerBag(a,o){
  for(const b of a.bags)if(b.o===o)return;
  const {ctx}=a,T=ctx.T;
  if(!a.hero&&(o.userData.cn==='bag'||o.isMesh)){
    o.traverse(m=>{
      if(!m.isMesh)return;
      a.hidden.set(m,m.layers.mask);m.layers.mask=0;
      const box=m.geometry.type==='BoxGeometry'?m.geometry.parameters:null;
      const key=box?[m.material.id,box.width,box.height,box.depth].join('/'):m.geometry;
      let b=ctx.packs.get(key);
      if(!b){b=batch(ctx,m,null,0);ctx.packs.set(key,b)}
      m.updateWorldMatrix(true,false);
      const local=new T.Matrix4().copy(a.driver.matrixWorld).invert().multiply(m.matrixWorld);
      a.bags.push({o:m,instance:b,local,top:o});
    });
  }else{
    a.bags.push({o,auto:o.matrixAutoUpdate});
    o.matrixAutoUpdate=false;
  }
}
function bindLegacy(a){
  clearLegacy(a);
  const d=a.driver,hi=d.isLOD?d.levels[0].object:d;
  a.hi=hi;a.oldData=d.userData;
  const visit=o=>{
    if(o===a.near||o.isSprite||o.userData.castKeep||o.isLight)return;
    if(bagTag(o)){registerBag(a,o);return}
    if(o.userData.castProp||o.parent===d.userData.ra&&Math.abs(o.position.y+.58)<.0001)return;
    if(o.isMesh){
      if(o.parent===hi&&o.position.y>2)return;
      if(!d.isLOD&&o.parent===hi&&o.position.z<-.18&&o.position.y>1){
        registerBag(a,o);return;
      }
      a.hidden.set(o,o.layers.mask);o.layers.mask=0;
    }
    for(const c of o.children)visit(c);
  };
  visit(hi);
  if(d.isLOD)for(let i=1;i<d.levels.length;i++)visit(d.levels[i].object);
  a.rigOld=d.userData.castRig||null;
  if(!a.rigOld&&a.hero){
    // Đọc trực tiếp xương nếu game chưa truyền RIG.
    const found={hipY:d.userData.ll?.position.y};
    for(const k of keys){
      const pv=d.userData[k],sk=pv?.children.find(c=>c.isSkinnedMesh);
      if(!sk)continue;
      const b1=sk.skeleton.bones[1];
      if(b1)found[k]={b1,b:Math.abs(b1.position.y),hx:0};
    }
    a.rigOld=found;
  }
  a.shoulderY=(d.userData.la?.position.y||a.rig.restShoulder.y);
  pin(a);
}
function accessories(a){
  const {ctx,rig,hi,driver}=a;
  if(a.hero){
    const items=hi.children;
    if(a.lastChildCount!==items.length||a.lastChild!==items[items.length-1]){
      for(let j=a.bags.length-1;j>=0;j--){
        const b=a.bags[j];
        if(b.o.parent!==hi){
          b.o.matrixAutoUpdate=b.auto;b.o.updateMatrix();a.bags.splice(j,1);
        }
      }
      for(let i=0;i<items.length;i++)if(bagTag(items[i]))registerBag(a,items[i]);
      a.lastChildCount=items.length;a.lastChild=items[items.length-1];
    }
  }
  if(!a.bags.length)return;
  const chest=ctx.chest;
  if(a.lod===2)chest.identity();
  else chest.multiplyMatrices(rig.map.chest.matrixWorld,rig.restChest);
  const dy=rig.restShoulder.y-a.shoulderY;
  chest.multiply(ctx.mat.makeTranslation(0,dy,0));
  for(let i=0;i<a.bags.length;i++){
    const b=a.bags[i],o=b.o;
    if(!o.visible)continue;
    if(b.instance){
      if(!b.top.visible)continue;
      const {mesh,actors}=b.instance,j=mesh.count++;
      ctx.mat.multiplyMatrices(ctx.groupInverse,driver.matrixWorld).multiply(chest).multiply(b.local);
      mesh.setMatrixAt(j,ctx.mat);actors[j]=a;
    }else{
      o.matrix.compose(o.position,o.quaternion,o.scale).premultiply(chest);
      o.matrixWorldNeedsUpdate=true;
    }
  }
}


class Actor {
  constructor(ctx,driver,options,row){
    const u=driver.userData;
    this.ctx=ctx;this.driver=driver;this.row=row;this.state={};
    this.fem=!!(options.fem??u.fem);this.hero=!!options.hero;this.chat=!!options.chat;
    this.hair=options.hair??u.hair??0x1d1b1a;this.skin=options.skin??u.skin??0xe2b48c;
    this.style=clamp(options.style|0,0,2);this.outfit=Object.hasOwn(sets,options.outfit)?options.outfit:'school';
    this.seed=(options.seed??(row*2654435761))>>>0;this.lanyard=!this.hero;this.jacket=false;
    this.hidden=new Map();this.bags=[];this.lod=-1;this.outline=false;this.distance=Infinity;
    this.savedAuto=driver.autoUpdate;this.savedLevels=driver.levels?.map(l=>l.object.visible);
    this.weights=new Float32Array(4);this.phase=random(this);this.clock=3*random(this);
    this.blinkIn=1+random(this)*3.2;this.elapsed=0;this.stagger=random(this);this.tick=this.stagger;
    this.hairSpring={x:0,v:0};this.skirtSpring={x:0,v:0};this.frames=0;
    this.model=ctx.models[+this.fem];
    setupNear(this);bindLegacy(this);
  }
  setOutfit(id){
    this.outfit=Object.hasOwn(sets,id)?id:'school';
    wear(this);
  }
  setJacket(v){this.jacket=!!v;wear(this)}
  setLanyard(v){this.lanyard=!!v;wear(this)}
  setStyle(n,color=this.hair){
    this.style=clamp(n|0,0,2);this.hair=color;wear(this);
  }
  setGender(fem){
    if(this.dead)return;
    if(this.fem!==!!fem){
      releaseNear(this);
      this.fem=!!fem;this.model=this.ctx.models[+this.fem];
      setupNear(this);this.ready=false;
    }
    bindLegacy(this);
  }
  dispose(){
    if(this.dead)return;
    this.dead=true;
    const {ctx,driver}=this;
    clearLegacy(this);releaseNear(this);
    if(driver.isLOD){
      driver.autoUpdate=this.savedAuto;
      driver.levels.forEach((level,j)=>level.object.visible=this.savedLevels[j]);
    }
    for(const b of ctx.batches)clearBatchActor(b,this);
    for(let i=0;i<ctx.best.length;i++)if(ctx.best[i]===this)ctx.best[i]=null;
    ctx.free.push(this.row);ctx.active.delete(driver);
    ctx.actors.splice(ctx.actors.indexOf(this),1);
    if(!ctx.actors.length)ctx.container.removeFromParent();
    this.rig=this.rigOld=this.model=this.oldData=this.driver=this.hi=this.lastChild=null;
    this.near=this.middle=this.far=this.parent=this.ctx=null;
  }
}
function select(a,ctx,dt){
  const d=a.driver;
  if(a.oldData!==d.userData)bindLegacy(a);
  pin(a);
  d.updateWorldMatrix(true,false);
  const pos=ctx.sphere.center.setFromMatrixPosition(d.matrixWorld);
  a.distance=pos.distanceTo(ctx.eye);
  measure(a,dt);
  for(let p=d;p;p=p.parent)if(!p.visible)return false;
  if(a.hero)return true;
  pos.y+=.86;
  if(!ctx.frustum.intersectsSphere(ctx.sphere))return false;
  if(chooseLod(a.distance,a.lod)!==0)return true;
  // Giữ 2 hoặc 4 người gần nhất, ưu tiên người đã gần thêm 10%.
  const score=a.score=a.distance*(a.lod===0?1/1.1:1);
  let j=ctx.limit;
  while(j>0&&(!ctx.best[j-1]||score<ctx.best[j-1].score))j--;
  if(j<ctx.limit){
    for(let i=ctx.limit-1;i>j;i--)ctx.best[i]=ctx.best[i-1];
    ctx.best[j]=a;
  }
  return true;
}
function draw(a,ctx,dt){
  if(!a.shown){
    a.near.visible=false;a.force=true;
    return;
  }
  const level=a.hero||a.chosen?0:Math.max(1,chooseLod(a.distance,a.lod));
  const changed=level!==a.lod||a.force;
  a.near.visible=level===0;
  a.lod=level;
  if(a.hero){
    const ink=ctx.quality!=='low'&&a.distance<12;
    if(a.outline!==ink){
      a.outline=ink;
      for(let i=0;i<a.items.length;i++){
        const it=a.items[i];
        if(it.outline)it.outline.visible=ink&&it.mesh.visible;
      }
    }
  }
  if(level===1){
    a.tick+=dt*(30-20*smooth(10,38,a.distance));
    if(changed)a.tick=a.stagger;
  }
  if(level===0||level===1&&(changed||a.tick>=1)){
    if(a.tick>=1)a.tick%=1;
    animate(a,Math.min(.2,a.elapsed),level===0);
    a.elapsed=0;a.frames++;
    if(level===1)writeBones(a,a.row);
  }
  a.force=false;
  if(level!==0)pushBatch(a,level);
  accessories(a);
}
function update(ctx,dt,camera,opts){
  if(ctx.dead||!ctx.actors.length)return;
  dt=clamp(Number.isFinite(dt)?dt:1/60,1e-5,.25);
  ctx.night.value=clamp(+opts.night||0,0,1);
  camera.updateWorldMatrix(true,false);
  ctx.eye.setFromMatrixPosition(camera.matrixWorld);
  ctx.frustum.setFromProjectionMatrix(ctx.mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const actors=ctx.actors,batches=ctx.batches,root=ctx.container;
  if(!root.parent){
    let scene=actors[0].driver;
    while(scene.parent)scene=scene.parent;
    if(scene!==actors[0].driver)scene.add(root);
  }
  root.updateWorldMatrix(true,false);ctx.groupInverse.copy(root.matrixWorld).invert();
  ctx.best.fill(null);
  for(let j=0;j<batches.length;j++){
    const b=batches[j];
    for(let i=0;i<b.mesh.count;i++)b.actors[i]=null;
    b.mesh.count=0;
  }
  for(let i=0;i<actors.length;i++){
    const a=actors[i];a.chosen=false;a.shown=select(a,ctx,dt);
  }
  for(let i=0;i<ctx.limit;i++)if(ctx.best[i])ctx.best[i].chosen=true;
  for(let i=0;i<actors.length;i++)draw(actors[i],ctx,dt);
  for(let j=0;j<batches.length;j++){
    const {mesh,rows}=batches[j];
    mesh.visible=mesh.count>0;
    if(mesh.visible){
      mesh.castShadow=batches[j].level===1&&ctx.limit===4&&ctx.quality==='high';
      mesh.instanceMatrix.needsUpdate=true;
      if(rows)rows.needsUpdate=true;
    }
  }
  if(ctx.dirty){ctx.uniform.value.needsUpdate=true;ctx.dirty=false}
}
function dispose(ctx,sources){
  if(ctx.dead)return;
  ctx.dead=true;
  while(ctx.actors.length)ctx.actors[ctx.actors.length-1].dispose();
  for(const {mesh,body} of ctx.batches){
    mesh.dispose();
    if(body){mesh.geometry.dispose();mesh.material.dispose()}
  }
  ctx.container.clear();ctx.container.removeFromParent();ctx.batches.length=0;ctx.packs.clear();
  ctx.uniform.value.dispose();ctx.ink.dispose();ctx.depth.dispose();
  if(sources){
    const shared=new Set(Object.values(ctx.textures));
    ctx.gltf.scene.traverse(o=>{
      if(!o.isMesh)return;
      shared.add(o.geometry);if(o.skeleton)shared.add(o.skeleton);
      for(const m of [].concat(o.material)){
        shared.add(m);
        for(const v of Object.values(m))if(v?.isTexture)shared.add(v);
      }
    });
    const bitmaps=new Set();
    for(const r of shared){
      if(r?.isTexture&&r.image?.close)bitmaps.add(r.image);
      r?.dispose();
    }
    for(const bitmap of bitmaps)bitmap.close();
  }
  ctx.models.length=0;ctx.best.fill(null);
  ctx.pixels=ctx.uniform.value=ctx.gltf=ctx.textures=null;
}
export async function loadCast({THREE:T,gltf,textures={},mobile=false,quality='medium',capacity=96}){
  gltf.scene.updateMatrixWorld(true);
  for(const map of Object.values(textures)){
    if(map?.isTexture&&(map.flipY||map.colorSpace!==T.SRGBColorSpace)){
      map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
    }
  }
  const models=[readModel(T,gltf,'M_'),readModel(T,gltf,'F_')];
  const rows=capacity+baked*2,pixels=new Float32Array(stride*rows);
  const tex=new T.DataTexture(pixels,width,rows,T.RGBAFormat,T.FloatType);
  tex.needsUpdate=true;
  const ctx={T,gltf,models,textures,capacity,quality,night:{value:0},uniform:{value:tex},pixels,
    limit:mobile?2:4,best:new Array(mobile?2:4),actors:[],active:new Map(),free:[],packs:new Map(),
    batches:[],container:new T.Group(),ink:inkMaterial(T),color:new T.Color(),skinScale:new T.Color(0xe2b48c),
    mat:new T.Matrix4(),identity:new T.Matrix4(),inverse:new T.Matrix4(),groupInverse:new T.Matrix4(),chest:new T.Matrix4(),
    frustum:new T.Frustum(),sphere:new T.Sphere(new T.Vector3(),1.18),q0:new T.Quaternion(),q1:new T.Quaternion()};
  for(const k of ['eye','p0','p1','root','mid','end','target','pole','cur','axis','go','tmp','scale'])ctx[k]=new T.Vector3();
  ctx.depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  ctx.depth.onBeforeCompile=s=>{
    s.uniforms.castBones=ctx.uniform;
    s.vertexShader=batchShader(s.vertexShader,false);
  };
  const scale=ctx.skinScale;scale.setRGB(1/scale.r,1/scale.g,1/scale.b);
  ctx.container.name='DThU • sinh viên';ctx.container.userData.noGround=true;
  for(let i=rows-1;i>=baked*2;i--)ctx.free.push(i);
  for(let i=0;i<models.length;i++){
    const m=models[i];m.row=baked*i;
    precalc(ctx,m);
    m.mid=[];m.far=[];
    for(const h of 'abc'){
      m.mid.push(batch(ctx,m.meshes['mid_'+h][0],m,1));
      m.far.push(batch(ctx,m.meshes['far_'+h][0],m,2));
    }
  }
  return {
    attach(driver,opts=defaults){
      if(ctx.dead)throw Error('cast đã đóng');
      if(ctx.active.has(driver))return ctx.active.get(driver);
      if(!ctx.free.length)throw Error('Hết hàng xương, tăng capacity khi loadCast');
      const a=new Actor(ctx,driver,opts,ctx.free.pop());
      ctx.actors.push(a);ctx.active.set(driver,a);
      return a;
    },
    update(dt,camera,opts=defaults){update(ctx,dt,camera,opts)},
    setQuality(q){ctx.quality=q},
    dispose({sources=false}={}){dispose(ctx,sources)}
  };
}

