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
varying float vCastFlf;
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
 // Chỉ nhuộm tóc. Áo lấy thẳng từ ảnh đồng phục để giữ đúng màu và logo.
 vec3 dye=mix(vec3(1.0),castFetch(128,row).rgb,mask.r);
 vCastFlf=castFetch(129,row).r;
 vCastSkin=castSkin*(1.0-clamp(dot(mask,vec3(1.0)),0.0,1.0));
 vColor.rgb=dye*mix(vec3(1.0),castFetch(131,row).rgb,vCastSkin);
 #ifdef USE_COLOR_ALPHA
 vColor.a=1.0;
 #endif
`;
// Atlas mid/far: ảnh áo 600×600 đặt tại (0,424) trong khung 1024.
const batchMap=`
 vec4 sampledDiffuseColor=texture2D(map,vMapUv);
 vec4 flfColor=texture2D(castFlfMap,vec2(vMapUv.x*1024.0/600.0,(vMapUv.y*1024.0-424.0)/600.0));
 if(vCastFlf>0.5&&vMapUv.x<0.5859&&vMapUv.y>0.4141&&flfColor.a>0.5)sampledDiffuseColor=vec4(flfColor.rgb,1.0);
 diffuseColor*=sampledDiffuseColor;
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
      shader.uniforms.castFlfMap={value:ctx.textures[src.name.slice(0,2)+'flf']||src.map};
      shader.vertexShader=batchShader(shader.vertexShader,batch===2);
    }
    // Giữ đường chiếu sáng, đổ bóng, sương và chuyển màu của Three.
    const direct=T.ShaderChunk.lights_toon_pars_fragment.replace(
      'getGradientIrradiance( geometryNormal, directLight.direction )',
      'vec3(0.085+0.835*smoothstep(0.045,0.32,dot(geometryNormal,directLight.direction)))');
    shader.fragmentShader='uniform float castNight;\n'+(batch?'varying float vCastSkin;\nvarying float vCastFlf;\nuniform sampler2D castFlfMap;\n':'')+
      (batch?shader.fragmentShader.replace('#include <map_fragment>',batchMap):shader.fragmentShader).replace('#include <lights_toon_pars_fragment>',direct)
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
         outgoingLight+=sunTint*edge*edge*edge*facing*0.088*mix(0.12,1.0,smoothstep(0.01,0.22,dot(diffuseColor.rgb,vec3(0.333))));   // vải tối: viền sáng nhẹ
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
  const meshes={},model={P,meshes,clips:[],stride:[0,0,0,0]};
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
  dimensions(T,model);
  return model;
}

// Các kích thước đều ở hệ driver. Chỉ duyệt đỉnh khi nạp.
function dimensions(T,m){
  const v=new T.Vector3(),p=new T.Vector3();
  const at=n=>new T.Vector3().setFromMatrixPosition(m.ref.bones[m.names.indexOf(n)].matrixWorld);
  const hip=at('upperLegL'),knee=at('lowerLegL'),shoulder=at('upperArmL'),wrist=at('handL');
  const leg=new T.Line3(hip,knee),arm=new T.Line3(at('lowerArmL'),wrist);
  const size=m.size={hip,knee,shoulder,foot:at('footL'),palm:[new T.Vector3(),new T.Vector3()]};
  const body=[],coat=[],fore=[],sleeve=[],thigh=[],palm=[0,0],shoe=new T.Box3(),skirt=new T.Box3();
  let top=0;
  for(const key of ['body0','cloth0','hair0_a','jacket0'])for(const mesh of m.meshes[key]){
    const {position,skinWeight:w,skinIndex:j}=mesh.geometry.attributes;
    const jacket=key==='jacket0';
    for(let i=0;i<position.count;i++){
      let main=0;
      for(let k=1;k<4;k++)if(w.getComponent(i,k)>w.getComponent(i,main))main=k;
      const n=m.names[j.getComponent(i,main)];
      v.fromBufferAttribute(position,i).applyMatrix4(mesh.bindMatrix);
      top=Math.max(top,v.y);
      if(/^hand/.test(n)&&key==='body0'){
        const side=+n.endsWith('R');size.palm[side].add(v);palm[side]++;
      }
      v.x=Math.abs(v.x);
      if(/^(hips|chest|spine)$/.test(n)&&v.y>hip.y)(jacket?coat:body).push(Math.hypot(v.x,v.z));
      if(/^lowerArm/.test(n))(jacket?sleeve:fore).push(arm.closestPointToPoint(v,true,p).distanceTo(v));
      if(/^upperLeg/.test(n)&&v.y<hip.y-.1*(hip.y-knee.y))thigh.push(leg.closestPointToPoint(v,true,p).distanceTo(v));
      if(/^(foot|toes)/.test(n)&&key==='cloth0')shoe.expandByPoint(v);
      if(/^skirt/.test(n))skirt.expandByPoint(v);
    }
  }
  const radius=(arr,fallback)=>arr.length?arr.sort((a,b)=>a-b)[Math.floor(arr.length*.98)]:fallback;
  size.body=radius(body,shoulder.x);size.coat=Math.max(size.body,radius(coat,0));
  size.arm=radius(fore,size.body*.25);size.sleeve=Math.max(size.arm,radius(sleeve,0));
  size.thigh=radius(thigh,hip.x*.76);
  size.hem=skirt.isEmpty()?0:skirt.max.x;
  size.skirtLength=skirt.isEmpty()?0:hip.y-skirt.min.y;
  size.back=skirt.isEmpty()?0:hip.z-skirt.min.z;
  size.ankle=shoe.isEmpty()?size.foot.y:size.foot.y-shoe.min.y;
  size.toe=shoe.isEmpty()?size.ankle:shoe.max.z-size.foot.z;
  size.heel=shoe.isEmpty()?size.ankle:size.foot.z-shoe.min.z;
  for(let i=0;i<2;i++){
    const b=m.ref.bones[m.names.indexOf('hand'+sides[i])];
    if(palm[i])size.palm[i].divideScalar(palm[i]).applyMatrix4(b.matrixWorld.clone().invert());
  }
  m.headHeight=top;
  for(let id=1;id<4;id++)m.stride[id]=(hip.y-size.ankle)*(1.55+1.35*(id-1));
  m.adapted=new Map();
  // Dùng lại bốn xương váy làm bốn góc trước/sau × trái/phải. Giữ nguyên phần cạp.
  const corners=['skirtF','skirtL','skirtB','skirtR'].map(n=>m.names.indexOf(n));
  for(const key in m.meshes)for(const src of m.meshes[key]){
    const cloth=key==='cloth0'||key.startsWith('mid_')||key.startsWith('far_');
    const tag=key==='tie0'||key==='lanyard0';
    const hair=key.startsWith('hair0_')&&m.names.includes('hair3');
    if(!(cloth&&corners.every(i=>i>=0)||tag||hair))continue;
    const g=src.geometry.clone(),{skinIndex:j,skinWeight:w,position}=g.attributes;
    m.adapted.set(src,g);
    const inv=src.bindMatrix.clone().invert();
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(src.bindMatrix);
      if(hair){
        // Giữ tóc dài phía sau cổ áo, ngay cả ở chỗ trọng số head còn cao.
        const n=smooth(shoulder.y+size.body,shoulder.y-size.arm,v.y)*smooth(0,-size.arm,v.z);
        v.z-=n*Math.max(0,v.z+size.body*.89);
        v.applyMatrix4(inv);position.setXYZ(i,v.x,v.y,v.z);
        continue;
      }
      if(tag){
        // Chừa khoảng cách tới cả lớp áo ngoài. Phần cổ vẫn bám áo.
        v.z+=size.body*.09*smooth(shoulder.y+size.arm,shoulder.y-size.arm*2,v.y);
        v.applyMatrix4(inv);position.setXYZ(i,v.x,v.y,v.z);continue;
      }
      let total=0;
      for(let k=0;k<4;k++)if(corners.includes(j.getComponent(i,k)))total+=w.getComponent(i,k);
      if(total<.001)continue;
      const x=smooth(-hip.x*.84,hip.x*.84,v.x),z=smooth(-hip.x*.86,hip.x*.86,v.z-hip.z);
      // Gần cạp còn trọng số hips, bỏ góc có trọng số nhỏ nhất.
      const weights=[z*x,z*(1-x),(1-z)*x,(1-z)*(1-x)];
      const skip=total<.999?weights.indexOf(Math.min(...weights)):-1;
      const f=skip<0?1:total/(1-weights[skip]);
      for(let k=0;k<4;k++){
        j.setComponent(i,k,k===skip?m.names.indexOf('hips'):corners[k]);
        w.setComponent(i,k,k===skip?1-total:weights[k]*f);
      }
    }
  }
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
    const start=new T.Vector3().setFromMatrixPosition(upper.matrixWorld);
    const joint=new T.Vector3().setFromMatrixPosition(lower.matrixWorld);
    const a=start.distanceTo(joint),b=joint.distanceTo(pos),side=i%2?-1:1;
    const reach=a+b,min=Math.sqrt(a*a+b*b+2*a*b*Math.cos((arm?144.8:139.8)*Math.PI/180));
    const down=new T.Vector3(0,-1,0);
    const neutral=(bone,dir)=>new T.Quaternion().setFromUnitVectors(dir.normalize(),down)
      .multiply(new T.Quaternion().setFromRotationMatrix(bone.matrixWorld));
    rig.chains.push({upper,lower,tip,rest,pos,pv:keys[i],a,b,side,start,arm,reach,min,
      neutralU:neutral(upper,joint.clone().sub(start)),neutralL:neutral(lower,pos.clone().sub(joint)),
      target:new T.Vector3(),lock:new T.Vector3(),from:new T.Vector3(),last:pos.clone(),
      plant:false,lift:0,yaw:0,roll:0,angle:0,grip:null,restTip:tip.quaternion.clone()});
  }
  rig.hipY=map.upperLegL.matrixWorld.elements[13];
  rig.up=new T.Vector3(0,1,0).applyMatrix4(m.base.clone().invert()).sub(new T.Vector3().applyMatrix4(m.base.clone().invert()));
  rig.locks=bones.filter(b=>/hair[1-4]$/.test(b.name));
  rig.skirts=bones.filter(b=>/skirt[FBLR]$/.test(b.name));
  // Trục của Blender có thể khác trục của nhân vật ngay ở tư thế nghỉ.
  for(const bone of bones){
    const inv=bone.matrixWorld.clone().invert();
    bone.userData.bind=bone.quaternion.clone();bone.userData.origin=bone.position.clone();
    bone.userData.x=new T.Vector3(1,0,0).transformDirection(inv);
    bone.userData.y=new T.Vector3(0,1,0).transformDirection(inv);
    bone.userData.z=new T.Vector3(0,0,1).transformDirection(inv);
  }
  rig.unbase=new T.Matrix3().setFromMatrix4(m.base.clone().invert());
  rig.level=new T.Quaternion();
  for(const c of rig.chains){c.gripPoint=new T.Vector3();c.previous=new T.Vector3()}
  rig.corners=[map.skirtF,map.skirtL,map.skirtB,map.skirtR];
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
  mixPose(a,4,0,1);
  rig.base.updateMatrixWorld(true);writeBones(a,model.row+9);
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
  bakeSteps(ctx,model,rig);
  rig.skeleton.dispose();
}


const tau=Math.PI*2,rad=Math.PI/180;
function cadence(v,tempo){
  // Đơn vị là bước của CẢ HAI chân mỗi giây.
  const walk=Math.min(2.3,(1.25+.41*v)*tempo)*smooth(0,.48,v);
  const run=Math.min(4.2,(2.36+.175*v)*tempo);
  return walk+(run-walk)*smooth(2.9,4.9,v);
}
function resetFeet(a){
  for(let i=0;i<2;i++){
    const c=a.rig.chains[i];c.plant=false;c.lift=0;c.last.copy(c.pos);c.from.set(0,0,0);c.roll=c.yaw=c.angle=0;
  }
  a.march=-1;a.windup=0;a.struck=false;a.swing=0;a.hipLag=a.chestLag=a.headLag=0;
  a.move=a.strideV=a.kick=a.runUp=a.stroke=a.lean=a.seat=0;
  a.batReady=false;a.pedals=null;a.grips=null;
}
function measure(a,dt){
  const d=a.driver,e=d.matrixWorld.elements,s=a.state;
  const dx=e[12]-a.x,dz=e[14]-a.z,dy=e[13]-a.y,dist=Math.sqrt(dx*dx+dz*dz);
  const yaw=Math.atan2(e[8],e[10]);
  const limit=a.hero?(s.riding?32:14)*dt+.09:Math.max(.32,6*(dt+(a.held||0))+.08);
  const reset=!a.ready||d.parent!==a.parent||dist>limit||Math.abs(dy)>1.65||a.riding!==!!s.riding;
  a.reset=reset;a.riding=!!s.riding;
  if(reset){
    resetFeet(a);a.speed=a.turn=a.held=a.accel=a.look=a.pitch=0;
    a.hairSpring.x=a.hairSpring.v=a.skirtSpring.x=a.skirtSpring.v=0;
    a.air=0;a.land=0;a.inAir=false;a.ready=true;a.force=true;
    if(s.riding&&d.parent){
      // Nếu xe còn nguyên node thì đọc trực tiếp bàn đạp và hai mốc do riderPose dùng.
      const fork=d.parent.getObjectByName('B_fork'),pl=d.parent.getObjectByName('B_pedalL'),pr=d.parent.getObjectByName('B_pedalR');
      if(pl&&pr)a.pedals=[pl,pr];
      const grips=fork?.children.filter(o=>o.type==='Object3D'&&!o.name&&!o.children.length);
      if(grips?.length===2)a.grips=grips.sort((l,r)=>r.position.x-l.position.x);
    }
  }else{
    const old=a.speed,delta=wrap(yaw-a.yaw);
    a.held+=dt;
    if(dist>1e-6){
      a.speed=damp(a.speed,dist/a.held,18,a.held);a.held=0;
    }else if(a.hero||a.distance<56||a.held>.12){
      a.speed=damp(a.speed,0,20,dt);a.held=0;
    }
    a.turn=damp(a.turn,clamp(delta/dt,-6,6),10,dt);
    a.accel=damp(a.accel,clamp((a.speed-old)/dt,-18,18),9,dt);
    // Giữ hướng tuyệt đối rồi đuổi theo driver ở ba tốc độ.
    if(!s.riding){
      a.headLag=damp(clamp(a.headLag-delta,-1.7,1.7),0,32,dt);
      a.chestLag=damp(clamp(a.chestLag-delta,-1.7,1.7),0,13,dt);
      a.hipLag=damp(clamp(a.hipLag-delta,-1.7,1.7),0,7+smooth(0,4,a.speed)*5,dt);
    }
  }
  a.x=e[12];a.y=e[13];a.z=e[14];a.yaw=yaw;a.parent=d.parent;
  const v=s.riding?0:a.speed;
  gait(v,a.weights);
  a.rate=cadence(v,a.tempo);
  const moving=v>.05&&!s.airborne&&!s.sitT;
  a.move=damp(a.move,smooth(.04,1.12,v),moving?16:13,dt);
  if(a.move<.001)a.move=0;
  a.strideV=damp(a.strideV,v,16,dt);
  if(!reset&&moving)a.phase=(a.phase+dt*a.rate*.5)%1;
  a.translating=!reset&&dist>1e-6;
  if(a.hero&&s.penalty){
    a.runUp=a.translating?a.runUp+dt:0;
    if(a.runUp>0&&a.runUp<=.45)a.phase=a.runUp;
    const kick=clamp((-(d.userData.rl?.rotation.x||0)-.74)/.51,0,1);
    if(kick>0)a.struck=true;
    if(a.struck&&kick===0){a.runUp=0;a.struck=false}
    a.kick=damp(a.kick,kick,kick>a.kick?16:12,dt);
  }else a.kick=a.runUp=0;
  a.windup=damp(a.windup||0,a.runUp>0?smooth(.16,.42,a.runUp)*(1-a.kick):0,20,dt);
  a.clock+=dt;
  if(s.airborne){
    if(!a.inAir)a.air=0;
    a.air+=dt;a.land=0;
  }else if(a.inAir)a.land=.29;
  else a.land=Math.max(0,a.land-dt);
  a.inAir=!!s.airborne;
  a.elapsed+=dt;
}
// Xoay từ tư thế nghỉ theo trục của nhân vật.
function pose(b,x,y=0,z=0){
  const u=b.userData;b.quaternion.copy(u.bind);
  if(y)b.rotateOnAxis(u.y,y);
  if(x)b.rotateOnAxis(u.x,x);
  if(z)b.rotateOnAxis(u.z,z);
}
function updateBone(b){
  b.matrix.compose(b.position,b.quaternion,b.scale);
  b.matrixWorld.multiplyMatrices(b.parent.matrixWorld,b.matrix);
}
function locomotion(a,dt){
  const s=a.state,b=a.rig.map,ctx=a.ctx,time=a.clock,w=a.weights;
  const talk=a.chat||s.talk,who=ctx.speaker,active=talk&&(!a.chat||who===a);
  a.voice=damp(a.voice||0,active?1:0,10,dt);
  a.speaking=active;
  const sit=a.sit=s.riding?0:clamp(s.sitT||0,0,1);
  // sitT của game tăng theo hàm mũ. Làm mượt tư thế, bù gốc đúng từng khung.
  a.seat=a.reset?sit:damp(a.seat,sit,10,dt);
  if(a.seat<.0001)a.seat=0;
  const seat=a.seat,air=a.inAir,landing=a.land>0;
  const clips=a.model.clips;
  a.mass=0;
  mixPose(a,0,time/clips[0].duration%1,w[0]*(1-a.voice));
  if(talk||a.voice>.001)mixPose(a,4,time/clips[4].duration%1,w[0]*a.voice);
  for(let i=1;i<4;i++)if(w[i]>0)mixPose(a,i,(a.phase+a.model.align[i])%1,w[i]);
  a.action=active?'talk':w[0]>.5?'idle':w[1]>.5?'walk':w[2]>.5?'jog':'run';
  const vy=s.vy||0;
  a.flight=air?smooth(.025,.207,a.air)*smooth(-5.05,-1.28,vy):0;
  a.crouch=air?.44*Math.sin(Math.PI*clamp(a.air/.115,0,1)):landing?Math.sin(Math.PI*(a.land/.29)**1.7)**2:0;
  if(air||landing){
    const start=air&&vy>0?1-smooth(.07,.16,a.air):0;
    const blend=air?smooth(0,.105,a.air):smooth(0,.20,a.land);
    a.mass*=1-blend;
    mixPose(a,5,a.air/.145,start*blend);
    mixPose(a,6,clamp(.5-vy/9,0,1),air?(1-start)*blend:0);
    mixPose(a,7,1-a.land/.29,landing?blend:0);
    a.action=landing?'jumpLand':start>.5?'jumpStart':'jumpAir';
  }
  if(seat>0){
    a.mass*=1-seat;mixPose(a,8,time/clips[8].duration%1,seat);
    if(sit>.5)a.action='sit';
  }
  const size=a.model.size,L=a.rig.chains[0].reach,turn=clamp(a.turn,-5,5);
  const push=a.move*(1-seat)*(1-a.flight)*(1-a.kick);
  const run=a.run=smooth(2.6,6.5,a.strideV);
  const swing=a.swing=Math.sin(tau*a.phase)*push*a.amp;
  const brake=Math.min(1,Math.abs(turn)*.18);
  let look=turn*.067,pitch=0;
  if(talk&&who&&who!==a){
    look=clamp(wrap(Math.atan2(who.x-a.x,who.z-a.z)-a.yaw),-1.85,1.85);
    pitch=clamp((size.shoulder.y-who.model.size.shoulder.y)*.7,-.15,.15);
  }else if(a.hero&&w[0]>.03&&!s.riding&&!s.badminton&&!s.penalty){
    const dx=ctx.eye.x-a.x,dz=ctx.eye.z-a.z,delta=wrap(Math.atan2(dx,dz)-a.yaw);
    const follow=(1-smooth(1.48,2.62,Math.abs(delta)))*w[0];
    look+=clamp(delta,-1.05,1.05)*follow;
    pitch=clamp(-Math.atan2(ctx.eye.y-a.y-a.model.headHeight+.16,Math.sqrt(dx*dx+dz*dz)),-.25,.26)*follow;
  }
  a.look=damp(a.look,look,10,dt);a.pitch=damp(a.pitch,pitch,7,dt);
  const breath=Math.sin(time*2.41),bat=s.badminton;
  const arm=a.driver.userData.ra;
  a.stroke=damp(a.stroke,bat&&arm?clamp(.7-arm.rotation.y+.32*(arm.rotation.x+1),-1,1):0,16,dt);
  const twist=a.stroke*.54+a.kick*.41;
  const targetLean=(.047+.149*run)*push+clamp(a.accel*.006,-.078,.115)+a.crouch*.27+
    .12*a.flight+.085*seat+(bat?.1:0)+a.kick*.13;
  a.lean=damp(a.lean,s.riding?0:targetLean,16,dt);
  const roll=-turn*.028*push;
  const hipYaw=a.hipLag-(.082+.046*run)*swing+twist*.36;
  const chestYaw=a.chestLag+.5*a.look+(.085+.09*run)*swing+twist;
  const headYaw=a.headLag+a.look+twist*.16;
  const l=a.lean;
  ctx.clipSpine.copy(b.chest.quaternion);
  ctx.clipHead.copy(b.head.quaternion);
  pose(b.hips,l*.51,hipYaw,roll*.38+.026*swing);
  pose(b.spine,l*.42-(s.riding?.13:0),(chestYaw-hipYaw)*.38,roll*.39);
  pose(b.chest,l*.47+.012*breath,(chestYaw-hipYaw)*.62,roll*.5-.045*swing);
  const neck=clamp(headYaw-chestYaw,-65*rad,65*rad);
  const up=(s.riding?.13-a.driver.rotation.x:0)-l*1.21+a.pitch-.007*breath;
  pose(b.neck,up*.48,neck*.58,-roll*.55);
  pose(b.head,up*.52,neck*.42,-roll*.45);
  // Giữ nét riêng của clip, hạn chế độ gập quá lớn trên bộ cũ.
  const accent=seat*.25+a.voice*.13+a.flight*.11;
  b.chest.quaternion.slerp(ctx.clipSpine,accent+.018*push);
  b.head.quaternion.slerp(ctx.clipHead,accent);
  // Giữ nhấp nhô nhẹ từ clip. Phần hạ hông của sit vẫn do clip quyết định.
  const h=b.hips.position,base=a.rig.restHips;
  h.lerp(base,(1-seat)*.94);
  const vertical=(1-run)*(.018+.019*Math.sin(tau*a.phase)**2);
  h.addScaledVector(a.rig.up,.62*sit-L*((.026+.092*run+vertical)*push+
    .045*brake+.135*a.crouch+(bat?.072:0)+a.kick*.06));
  if(s.riding){
    a.action='bike';
    const hy=a.rigOld?.hipY||size.hip.y,lean=a.driver.rotation.x;
    // riderPose() tính ghế trước khi xoay tay lái. Khử cả độ lệch ngang đó.
    ctx.tmp.set(0,hy*Math.cos(lean),hy*Math.sin(lean)).applyQuaternion(ctx.q0.copy(a.driver.quaternion).invert());
    h.copy(base).add(ctx.tmp.sub(ctx.go.set(0,size.hip.y,0)).applyMatrix3(a.rig.unbase));
  }
  for(let i=0;i<2;i++)pose(a.rig.chains[i+2].upper.parent,0,0,s.riding?-a.rig.chains[i].side*.083:0);
  spring(a.hairSpring,clamp(a.accel*.008+a.speed*.021-vy*.018,-.1,.30),12,dt);
  spring(a.skirtSpring,clamp(a.accel*.004+turn*.012+.03*Math.sin(time*8)*push,-.1,.11),17,dt);
}
// Hệ số h là nửa khoảng chống chân trong một chu kỳ hai bước.
// Đoạn chống có vận tốc -v, đoạn vung nối tiếp cùng tiếp tuyến rồi đưa gối lên.
function strideTarget(a,c,i){
  const {run,move,phase,strideV:v,rate}=a,L=c.reach,p=c.target;
  const u=(phase+i*.5)%1-.5,abs=Math.abs(u),cycle=2*v/Math.max(rate,.6);
  const h=Math.min(.253,(.368+.076*run)*L/Math.max(cycle,.001));
  const f=clamp((abs-h)/(.5-h),0,1),rear=u>0;
  const edge=cycle*h,osc=Math.sin(f*Math.PI);
  const z=edge*(1-f*f*(3-2*f))+cycle*(.5-h)*f*(1-f)**(4+run*3)+osc*L*.029;
  const lift=Math.sin(f*Math.PI/2);
  p.copy(c.pos);
  p.x*=1-move*(.13+.08*run);
  p.z+=move*(abs<h?-cycle*u:(rear?-z:z));
  p.y+=L*move*lift*(.124+.256*run)*(rear?1+.44*osc:1-.47*osc);
  c.angle=move*lift*(.36+run*.57+(rear?.5:-.66)*osc);
  c.clearance=L*move*Math.min(.024,abs>h?(abs-h)*1.7:0);
  c.contact=abs<=h;c.yaw=0;
}
function inPlace(a,c,i,dt){
  const {ctx,driver}=a,p=c.target;
  if(!c.plant){
    c.lock.copy(c.last).applyMatrix4(driver.matrixWorld);
    c.lockYaw=a.yaw;c.plant=true;
  }
  p.copy(c.lock).applyMatrix4(ctx.inverse);
  p.y=Math.max(c.pos.y,c.last.y-dt*2.8*c.reach);
  c.yaw=wrap(c.lockYaw-a.yaw);
  const dist=Math.hypot(p.x-c.pos.x,p.z-c.pos.z);
  if(a.march===-1&&(Math.abs(c.yaw)>.18||dist>c.reach*.037)){
    a.march=i;c.from.copy(c.lock);c.fromYaw=c.lockYaw;c.lift=.0001;
  }
  if(a.march===i){
    c.lift=Math.min(1,c.lift+dt*(6+Math.abs(a.turn)*.45));
    const f=smooth(.07,.93,c.lift);
    if(c.lift>=.76&&c.lift-dt*(6+Math.abs(a.turn)*.45)<.76){
      c.lock.copy(c.pos).applyMatrix4(driver.matrixWorld);c.lockYaw=a.yaw;
    }
    const goal=c.lift<.76?c.pos:ctx.tmp.copy(c.lock).applyMatrix4(ctx.inverse);
    p.copy(c.from).applyMatrix4(ctx.inverse).lerp(goal,f);
    p.y=Math.max(c.last.y-dt*2.8*c.reach,c.pos.y+c.reach*.089*Math.sin(c.lift*Math.PI));
    c.yaw=wrap(c.fromYaw-a.yaw)*(1-f)+(c.lift<.76?0:wrap(c.lockYaw-a.yaw)*f);
    if(c.lift>=1){
      c.lift=0;a.march=-1;
    }
  }
  c.contact=!c.lift;c.angle=0;
}
function legTarget(a,c,i,dt){
  const {ctx,driver,seat,flight,kick}=a,s=a.state,p=c.target,L=c.reach;
  const size=a.model.size;
  c.clearance=c.angle=c.yaw=0;c.contact=false;
  if(s.riding){
    const r=a.rigOld?.[c.pv];
    if(r?.b1){
      r.b1.updateWorldMatrix(true,false);
      p.set(0,-r.b,0).applyMatrix4(r.b1.matrixWorld).applyMatrix4(ctx.inverse);
      if(a.pedals){
        const pedal=a.pedals[i];pedal.updateWorldMatrix(true,false);
        const real=ctx.tmp.set(0,.075,-.03).applyMatrix4(pedal.matrixWorld).applyMatrix4(ctx.inverse);
        // Lúc chống chân trái, mốc RIG đã xa bàn đạp.
        if(i||real.distanceToSquared(p)<L*L*.0625)p.copy(real);
      }
      const bend=ctx.tmp.copy(p).sub(ctx.go.setFromMatrixPosition(c.upper.matrixWorld)).applyQuaternion(driver.quaternion);
      c.angle=.075+.22*clamp(-bend.y/L-.57,-.45,.5)+.10*bend.z/L;
      // Mốc RIG đã nâng cổ chân 75 mm và lùi 30 mm so với tâm bàn đạp.
      p.add(ctx.tmp.set(0,size.ankle-.075+size.toe*.32*Math.sin(c.angle),.03-size.toe*.32)
        .applyQuaternion(ctx.q0.copy(driver.quaternion).invert()));
    }else p.copy(c.pos);
    c.plant=false;return;
  }
  const home=!a.translating&&!a.baking&&!s.badminton&&!s.penalty&&!s.airborne&&!a.land&&!seat;
  if(home){
    inPlace(a,c,i,dt);
  }else{
    strideTarget(a,c,i);
    if(s.badminton){
      p.x=c.side*size.shoulder.x*1.12;
      p.z+=c.side*L*.058;
      // Driver nghiêng trên sân nhưng giày vẫn nằm ngang.
      p.applyQuaternion(a.rig.level);
    }
    if(seat){
      // Lần lượt đặt chân, giữ đích đo từ cuối clip.
      const t=clamp((seat-.09-i*.16)/.63,0,1),end=a.model.sitting[i];
      p.lerp(end,smooth(.066,.934,t));
      p.y+=.62*a.sit+L*.094*Math.sin(Math.PI*t);
      c.angle*=1-t;c.contact=t===0||t===1;
    }
    if(s.airborne||a.land){
      p.y+=L*flight*(i?.21:.37);p.z+=L*flight*(i?-.26:.16);
      c.angle+=flight*(i?.68:.29);c.contact=!s.airborne&&c.contact;
    }
    if(s.penalty){
      const load=a.windup,side=i===1;
      if(side){
        const pull=load*(1-kick);
        p.lerp(ctx.tmp.set(c.pos.x,c.pos.y+L*.29,c.pos.z-L*.45),load);
        p.lerp(ctx.tmp.set(c.pos.x*1.12,c.pos.y+L*.43,c.pos.z+L*.75),kick);
        c.angle=c.angle*(1-load)+.63*pull+.38*kick;
        if(kick>.001||load>.01)c.contact=false;
      }else{
        const support=Math.max(load,Math.min(1,kick*4));
        p.x+=(c.pos.x*1.14-p.x)*support;
        p.z+=(c.pos.z+L*.13-p.z)*support;p.y+=(c.pos.y-p.y)*support;
        c.angle*=1-support;c.clearance*=1-support;
        if(support>.96)c.contact=true;
      }
    }
    if(!a.baking){
      if(!seat&&!s.airborne&&!s.badminton&&p.y-c.pos.y<.009&&c.clearance<.008&&Math.abs(c.angle)<.065){
        c.contact=true;
      }
      if(c.contact&&!c.plant){
        c.lock.copy(p).applyMatrix4(driver.matrixWorld);c.lockYaw=a.yaw;
      }
      if(c.contact){
        const fixed=ctx.cur.copy(c.lock).applyMatrix4(ctx.inverse);
        if(Math.hypot(fixed.x-c.pos.x,fixed.z-c.pos.z)<L*.54){
          p.x=fixed.x;p.z=fixed.z;c.yaw=clamp(wrap(c.lockYaw-a.yaw),-.57,.57);
        }else {
          // Khi quá tầm phải nhấc chân rồi mới đổi mốc.
          c.contact=false;p.y=Math.max(p.y,c.pos.y+L*.031);
        }
      }
      c.plant=c.contact;
    }
  }
  if(!a.baking&&!a.reset){
    // Chặn bước nhảy đích do kẹt tường, tiếp đất hoặc đổi pha sút.
    const max=dt*L*(s.penalty?8.4:seat?4.9:5+1.12*a.speed);
    const dist=p.distanceTo(c.last);
    if(dist>max&&(!c.plant||a.translating&&dist>dt*(a.speed+3))){
      p.lerp(c.last,1-max/dist);
      if(c.plant){
        c.plant=false;p.y=Math.max(p.y,c.pos.y+L*.028);
      }
    }
  }
  // Khoảng hở khi mũi giày chúc xuống hoặc gót giày chạm đất.
  const floor=.62*a.sit+size.ankle*Math.cos(c.angle)+(c.angle>=0?size.toe:-size.heel)*Math.sin(c.angle);
  if(!s.badminton)p.y=Math.max(p.y,floor+c.clearance);
  else{
    const up=ctx.tmp.copy(ctx.up).applyQuaternion(a.rig.level);
    p.addScaledVector(up,Math.max(0,floor+c.clearance-p.dot(up)));
  }
  c.last.copy(p);
}
function feet(a,dt){
  const {ctx,rig,state:s}=a,b=rig.map;
  ctx.inverse.copy(a.driver.matrixWorld).invert();
  // Khử pitch và roll của driver sân cầu lông, giữ yaw thế giới.
  rig.level.copy(a.driver.quaternion).invert().multiply(ctx.q0.setFromAxisAngle(ctx.up,a.yaw));
  if(a.translating||s.sitT||s.airborne||s.riding||s.badminton||s.penalty)a.march=-1;
  let down=0;
  for(let i=0;i<2;i++){
    const c=rig.chains[i];
    legTarget(a,c,i,dt);
    if(!s.riding&&!s.airborne){
      const p=c.target,r=ctx.root.setFromMatrixPosition(c.upper.matrixWorld);
      const h2=(c.reach*.9995)**2-(p.x-r.x)**2-(p.z-r.z)**2;
      if(h2>0)down=Math.max(down,r.y-p.y-Math.sqrt(h2));
    }
  }
  if(down>0){
    b.hips.position.addScaledVector(rig.up,-down);
    updateBone(b.hips);updateBone(b.spine);updateBone(b.chest);updateBone(b.neck);updateBone(b.head);
    for(let j=0;j<2;j++){updateBone(rig.chains[j].upper);updateBone(rig.chains[j+2].upper.parent)}
  }
  for(let i=0;i<2;i++){
    const c=rig.chains[i];
    ctx.pole.set(c.side*.012,a.seat*2.2,1);   // ngồi bệt: gối hướng lên trên
    if(s.riding)ctx.pole.applyQuaternion(ctx.q0.copy(a.driver.quaternion).invert());
    else if(s.badminton)ctx.pole.applyQuaternion(rig.level);
    fitChain(a,c,c.target);
    const q=ctx.q0.setFromAxisAngle(ctx.up,c.yaw).multiply(ctx.q1.setFromAxisAngle(ctx.right,c.angle));
    if(s.riding)q.premultiply(ctx.q1.copy(a.driver.quaternion).invert());
    if(s.badminton)q.premultiply(rig.level);
    c.tip.quaternion.copy(ctx.q1.setFromRotationMatrix(c.lower.matrixWorld).invert()).multiply(q).multiply(c.rest);
    c.tip.updateMatrixWorld(true);
  }
}
// Đặt trục mỗi đốt từ tư thế nghỉ. Góc gập được giới hạn bằng khoảng cách hai đầu.
function direct(ctx,b,neutral,from,to,twist){
  const v=ctx.axis.subVectors(to,from).normalize();
  const q=ctx.q0.setFromAxisAngle(ctx.right,Math.atan2(-v.z,-v.y));
  q.multiply(ctx.q1.setFromAxisAngle(ctx.forward,Math.asin(clamp(v.x,-1,1))));
  if(twist)q.multiply(ctx.q1.setFromAxisAngle(ctx.down,twist));
  q.multiply(neutral);
  b.quaternion.copy(ctx.q1.setFromRotationMatrix(b.parent.matrixWorld).invert()).multiply(q);
  updateBone(b);
}
function fitChain(a,c,target){
  const {ctx}=a;
  const root=ctx.root.setFromMatrixPosition(c.upper.matrixWorld);
  const delta=ctx.go.subVectors(target,root),len=delta.length();
  const capped=clamp(len,c.min,c.reach*(c.arm?.991:1));
  if(len<1e-7)delta.copy(ctx.down);else delta.divideScalar(len);
  const goal=ctx.cur.copy(root).addScaledVector(delta,capped);
  solveIK(root,goal,ctx.pole,c.a,c.b,ctx.mid,ctx.end);
  if(c.arm){
    // Khuỷu và cổ tay ở ngoài thân kể cả khi cán vượt qua đường giữa ngực.
    const x=ctx.mid.x*c.side;
    if(x<c.clear&&Math.abs(ctx.mid.z-a.trunkZ)<a.radius+c.r){
      ctx.pole.x+=c.side*1.4;
      solveIK(root,goal,ctx.pole,c.a,c.b,ctx.mid,ctx.end);
    }
  }
  direct(ctx,c.upper,c.neutralU,root,ctx.mid,0);
  direct(ctx,c.lower,c.neutralL,ctx.mid,ctx.end,c.roll*.64);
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
function releaseGrip(c){
  if(!c.grip)return;
  c.grip.matrixAutoUpdate=c.auto;c.grip.updateMatrix();c.grip=null;
}
function placeGrip(a,c,i){
  const {ctx}=a,o=c.grip;
  // Đọc các tham số gốc do BAG.wear và pose() ghi. Không hồi tiếp ma trận đã sửa.
  const hand=ctx.tmp.copy(a.model.size.palm[i]).applyMatrix4(c.tip.matrixWorld)
    .applyMatrix4(a.driver.matrixWorld).applyMatrix4(ctx.mat.copy(o.parent.matrixWorld).invert());
  if(o.userData.castProp==='thermos')hand.sub(ctx.axis.set(0,.15,0).multiply(o.scale).applyQuaternion(o.quaternion));
  o.matrix.compose(hand,o.quaternion,o.scale);o.matrixWorldNeedsUpdate=true;
}
function handTarget(a,c,i,dt){
  const {driver,state:s,rig,ctx,model}=a,side=c.side;
  const arm=driver.userData[c.pv],r=a.rigOld?.[c.pv],p=c.target;
  const bat=s.badminton&&i===1,tag=bat?'racket':i?'torch':'thermos';
  const prop=s.riding?null:gripOf(arm,tag)||gripOf(r?.b1,tag);
  if(c.grip!==prop){
    releaseGrip(c);
    if(prop){c.grip=prop;c.auto=prop.matrixAutoUpdate;prop.matrixAutoUpdate=false}
  }
  const rest=a.seat>.001&&!prop&&!s.riding;   // ngồi, tay không: dùng đúng dáng tay của clip
  if(rest){
    const T=ctx.T,k=c.sit||(c.sit={hand:new T.Vector3(),elbow:new T.Vector3(),turn:new T.Quaternion()});
    k.hand.setFromMatrixPosition(c.tip.matrixWorld);k.turn.setFromRotationMatrix(c.tip.matrixWorld);
    k.elbow.setFromMatrixPosition(c.lower.matrixWorld).sub(ctx.go.setFromMatrixPosition(c.upper.matrixWorld));
  }
  const shoulder=ctx.root.setFromMatrixPosition(c.upper.matrixWorld);
  const size=model.size,reach=c.reach,palm=size.palm[i].length();
  const swing=a.swing*side,run=a.run,push=a.move*(1-a.seat)*(1-a.kick);
  const flex=.29+push*(.16+run*.98)-swing*(.09+.17*run)+.4*a.flight;
  const angle=-flex*.42-swing*(.39+.44*run)+a.flight*(1.76+side*.27)-.25*a.crouch;
  const forward=angle+flex;
  p.set(shoulder.x+side*reach*.082,shoulder.y-c.a*Math.cos(angle)-c.b*Math.cos(forward),
    shoulder.z+c.a*Math.sin(angle)+c.b*Math.sin(forward));
  // Dùng đích tay của clip khi trò chuyện và khi ngồi.
  const gesture=Math.max(a.voice,a.seat,a.flight*.21);
  if(gesture>0)p.lerp(ctx.tmp.setFromMatrixPosition(c.tip.matrixWorld),gesture);
  const balance=i===0?Math.min(1,a.kick+a.windup):a.kick*.42;
  if(balance>0)p.lerp(ctx.tmp.set(shoulder.x+side*reach*.71,shoulder.y-reach*.48,shoulder.z+side*reach*.39),balance);
  if(s.badminton&&!bat)p.set(shoulder.x+reach*.57,shoulder.y-reach*(.26+.18*a.stroke),shoulder.z+reach*.56);
  if(s.riding&&r?.b1){
    r.b1.updateWorldMatrix(true,false);
    p.set(r.hx||0,-r.b,0).applyMatrix4(r.b1.matrixWorld).applyMatrix4(ctx.inverse);
    // Bám bằng tâm lòng bàn tay.
    if(a.grips){
      a.grips[i].updateWorldMatrix(true,false);
      p.setFromMatrixPosition(a.grips[i].matrixWorld).applyMatrix4(ctx.inverse);
    }else p.x=side*Math.abs(p.x);
    c.gripPoint.copy(p);
    p.addScaledVector(ctx.tmp.subVectors(shoulder,p).normalize(),palm);
  }else if(prop||bat&&arm){
    const parent=prop?.parent||arm;
    parent.updateWorldMatrix(true,false);
    if(prop){
      p.set(0,tag==='thermos'?.15:0,0).multiply(prop.scale).applyQuaternion(prop.quaternion).add(prop.position);
    }else p.set(0,-.58,0);
    p.applyMatrix4(parent.matrixWorld).applyMatrix4(ctx.inverse);
    // Khung cũ có thể gắn armR ở +X. Đưa cán vượt thân ra phía trước.
    if(bat){
      if(p.x>-.8*a.radius)p.z=Math.max(p.z,a.trunkZ+a.radius+reach*.27);
      p.x=Math.min(p.x,reach*.21);
      if(a.batReady&&!a.reset){
        const d=p.distanceTo(c.last);
        if(d>0)p.lerp(c.last,Math.max(.16,1-dt*7.1/d));
      }
      c.last.copy(p);a.batReady=true;
    }else{
      p.x=side*Math.max(Math.abs(p.x),a.radius+c.r+size.arm*.45);
      if(a.seat)p.y+=a.seat*(rig.hipY-rig.restHips.y)+rig.map.hips.position.y-rig.restHips.y;
      p.lerp(ctx.tmp.set(shoulder.x+side*reach*.12,shoulder.y-reach*.72,shoulder.z+reach*.28),.28);
    }
    p.addScaledVector(ctx.tmp.subVectors(shoulder,p).normalize(),palm);
  }else if(i===1){a.batReady=false;c.from.set(0,0,0)}
  // Đẩy tay ra ngoài thân và đùi trong hệ driver.
  const hip=ctx.hip,clear=c.clear,extra=size.arm*.32;
  if(!s.riding){
    const lower=p.y<hip.y+size.arm;
    const front=a.trunkZ+a.radius+c.r+extra;
    if(bat&&side*p.x<clear)p.z=Math.max(p.z,front+reach*.18);
    else if(!bat||p.z<front){
      let x=clear+Math.abs(hip.x);
      if(lower){
        const k=rig.chains[i].lower.matrixWorld.elements;
        const skirt=Math.min(size.hem,size.hip.x*1.99);
        x=Math.max(x,side*k[12]+size.thigh+c.r+extra,skirt+c.r+extra);
      }
      if(a.hasPack&&p.z<hip.z)x=Math.max(x,a.packWidth+c.r+extra);
      // Tính cả ngón tay nhô qua tâm lòng bàn tay ở gần đùi.
      const low=1-smooth(hip.y+size.arm*2,hip.y+size.arm*6,p.y);
      const finger=size.palm[i].length();
      x=Math.max(x,clear+low*finger*.84,(size.hip.x+size.thigh+finger*1.02)*low);
      const f=1-smooth(a.radius+c.r,front+reach*.23,p.z);
      p.x=side*(side*p.x+Math.max(0,x-side*p.x)*f);
    }
    if(bat&&p.y>shoulder.y-size.arm&&p.x>-.55*clear)p.z=Math.max(p.z,front+size.arm*2.4);
  }
  if(rest)p.lerp(c.sit.hand,a.seat);
  if(bat){
    if(a.batReady&&!a.reset&&c.from.lengthSq()>0){
      const dist=p.distanceTo(c.from);
      p.lerp(c.from,Math.max(0,1-5.8*dt/dist));
    }
    c.from.copy(p);
  }
  if(!bat&&!s.riding&&!a.baking){
    if(c.recent&&!a.reset){
      const dist=p.distanceTo(c.previous);
      if(dist>reach*dt*10)p.lerp(c.previous,1-reach*dt*10/dist);
    }
    c.previous.copy(p);c.recent=true;
  }else c.recent=false;
  const lift=Math.atan2(Math.hypot(p.x-shoulder.x,p.z-shoulder.z),shoulder.y-p.y);
  const shrug=clamp(lift-60*rad,0,1.65);
  const collar=c.upper.parent;
  pose(collar,0,-side*clamp((p.z-shoulder.z)/reach,0,1)*.19,side*(s.riding?-.10:shrug*.32));
  updateBone(collar);updateBone(c.upper);
  c.roll=side*(s.riding?.97:bat?.52-.3*a.stroke:prop?.39:.16+.22*run);
  ctx.pole.set(side*(s.riding?.39:bat?1.52:.31),s.riding?-1.15:bat?-.63:-.32,-1);
  if(s.riding)ctx.pole.applyQuaternion(ctx.q0.copy(driver.quaternion).invert());
  if(rest)ctx.pole.lerp(c.sit.elbow.normalize(),a.seat);
  fitChain(a,c,p);
  const twist=ctx.axis.copy(c.tip.position).normalize();
  c.tip.quaternion.copy(c.restTip).premultiply(ctx.q0.setFromAxisAngle(twist,c.roll*.36));
  c.tip.rotateOnAxis(c.tip.userData.x,clamp(bat?.26*a.stroke:s.riding?.17:-.065,-.39,.39));
  if(rest)c.tip.quaternion.slerp(ctx.q0.setFromRotationMatrix(c.lower.matrixWorld).invert().multiply(c.sit.turn),a.seat);
  updateBone(c.tip);
  if(s.riding&&r?.b1){
    // Hiệu chỉnh lại sau khi đã biết hướng cổ tay.
    for(let j=0;j<7;j++){
      ctx.tmp.copy(size.palm[i]).applyMatrix4(c.tip.matrixWorld);
      if(ctx.tmp.distanceToSquared(c.gripPoint)<1e-8)break;
      p.add(c.gripPoint).sub(ctx.tmp);
      fitChain(a,c,p);updateBone(c.tip);
    }
  }
  if(prop)placeGrip(a,c,i);
}
function poseIK(a,dt){
  const {rig,model,ctx}=a,b=rig.map,size=model.size;
  feet(a,dt);
  const neck=b.neck.matrixWorld.elements;
  ctx.hip.setFromMatrixPosition(b.hips.matrixWorld);
  a.trunkZ=(neck[14]+ctx.hip.z)*.5;
  a.radius=a.jacket?size.coat:size.body;
  a.hasPack=false;
  for(let i=0;i<a.bags.length;i++)if(a.bags[i].o.visible){a.hasPack=true;break}
  for(let i=0;i<2;i++){
    const c=rig.chains[i+2];
    updateBone(c.upper);
    c.r=a.jacket?size.sleeve:size.arm;
    c.clear=a.radius+c.r+size.arm*.32+Math.abs(neck[12])*.45;
    handTarget(a,c,i,dt);
  }
}
function clothPose(a){
  const {rig,ctx,model}=a,size=model.size;
  for(let i=0;i<rig.locks.length;i++){
    const lock=rig.locks[i],back=i>=2;
    // Hai lọn mái trước không được hất ra sau xuyên qua đầu.
    const pitch=a.state.riding?a.driver.rotation.x-.13:a.lean*1.13;
    const protect=back?(a.hasPack?.67:a.jacket?.18:.088):-.055;
    pose(lock,protect+(back?1:.17)*Math.max(-.038,a.hairSpring.x)+(back?pitch-a.pitch:0),
      -a.look*.43,-a.turn*(back?.018:.006));
    updateBone(lock);
  }
  if(!rig.skirts.length)return;
  // Ngồi: trả lưới váy về trọng số gốc và dùng thẳng khóa xương váy của clip.
  const sitting=a.seat>.02&&!a.baking;
  if(a.sitGeo&&a.sitGeo.on!==sitting){
    a.sitGeo.on=sitting;for(const m of a.sitGeo.list)m.geometry=sitting?a.sitGeo.src:a.sitGeo.walk;
  }
  if(sitting){
    for(const bone of rig.skirts){bone.position.copy(bone.userData.origin);bone.scale.set(1,1,1);updateBone(bone)}
    return;
  }
  const inv=ctx.mat.copy(rig.map.hips.matrixWorld).invert();
  for(let i=0;i<2;i++){
    const c=rig.chains[i],other=rig.chains[1-i];
    const hip=ctx.root.setFromMatrixPosition(c.upper.matrixWorld).applyMatrix4(inv);
    const knee=ctx.mid.setFromMatrixPosition(c.lower.matrixWorld).applyMatrix4(inv);
    const ankle=ctx.end.setFromMatrixPosition(c.tip.matrixWorld).applyMatrix4(inv);
    const t=Math.atan2(knee.z-hip.z,hip.y-knee.y);
    const back=Math.atan2(ankle.z-knee.z,knee.y-ankle.y);
    const nearHip=ctx.axis.setFromMatrixPosition(other.upper.matrixWorld).applyMatrix4(inv);
    const alt=ctx.cur.setFromMatrixPosition(other.lower.matrixWorld).applyMatrix4(inv);
    const u=Math.atan2(alt.z-nearHip.z,nearHip.y-alt.y);
    // Giới hạn khoảng tách vạt và chừa chỗ cho đầu cẳng chân.
    const front=Math.max(t,u-.44,0),rear=Math.min(t,u+.49,t*.7+back*.30,0);
    const wide=Math.max(0,c.side*(knee.x-hip.x)-size.thigh*.48);
    for(let k=0;k<2;k++){
      const bone=rig.corners[i+k*2];
      if(!bone)continue;
      const bend=k?Math.min(rear,Math.atan2(ankle.z-hip.z,hip.y-ankle.y)*.92):front;
      const open=smooth(.18,1.42,t);
      const angle=-bend+(k?.046:-.046)+a.skirtSpring.x*(k?.62:.21);
      pose(bone,angle,0,c.side*(wide/c.a+.026));
      // Chuyển tâm xoay từ cạp váy về khớp háng.
      const q=ctx.q0.copy(bone.quaternion).multiply(ctx.q1.copy(bone.userData.bind).invert());
      bone.position.copy(bone.userData.origin).sub(hip).applyQuaternion(q).add(hip);
      bone.position.x+=c.side*size.thigh*(.28+.22*open);
      if(!k){
        bone.position.z+=size.thigh*(.32*open+.12);
        bone.position.y+=size.thigh*.54*open;
      }else{
        bone.position.z-=size.thigh*.22;
        // Thu vạt sau theo khoảng trống giữa hông và sàn.
        const height=rig.map.hips.matrixWorld.elements[13]-.62*a.sit;
        const available=Math.max(0,height-size.back*Math.abs(Math.sin(angle))*.62);
        const scale=1-a.seat*(1-clamp(available/size.skirtLength,.18,1));
        bone.scale.y=scale;
        bone.position.y-=(bone.userData.origin.y-hip.y)*(1-scale)*Math.cos(angle);
        bone.position.z-=(bone.userData.origin.y-hip.y)*(1-scale)*Math.sin(angle);
      }
      updateBone(bone);
    }
  }
}
function animate(a,dt,close){
  const {rig}=a;
  locomotion(a,dt);
  if(close){
    a.blinkIn-=dt;
    if(a.blinkIn<-.16)a.blinkIn=1.8+random(a)*4.1;
    const blink=a.blinkIn>0?0:Math.sin(-a.blinkIn*Math.PI/.16);
    for(let i=0;i<a.faces.length;i++){
      const m=a.faces[i],map=m.morphTargetDictionary,f=m.morphTargetInfluences;
      if(map.blink!==undefined)f[map.blink]=Math.max(0,blink);
      if(map.talk!==undefined)f[map.talk]=a.voice*(.32+.25*Math.sin(a.clock*18));
      if(map.smile!==undefined)f[map.smile]=a.chat?.21+.13*a.voice:.075;
    }
  }
  rig.base.updateMatrixWorld(true);
  poseIK(a,dt);clothPose(a);
}
// Nướng chính bộ giải gần một lần. Mức giữa chỉ nội suy hàng ma trận 10–30 Hz.
const speeds=[0,1.4,2.8,4.7,10.5],samples=24;
function bakeSteps(ctx,model,rig){
  const T=ctx.T,driver=new T.Group(),w=new Float32Array(4);
  const a={ctx,model,rig,driver,baking:true,hero:false,state:{},bags:[],clock:0,weights:w,
    hairSpring:{x:0,v:0},skirtSpring:{x:0,v:0},turn:0,accel:0,look:0,pitch:0,land:0,air:0,
    yaw:0,amp:1,tempo:1,voice:0};
  resetFeet(a);
  model.sitting=[];
  a.mass=0;mixPose(a,8,0,1);rig.base.updateMatrixWorld(true);
  for(let i=0;i<2;i++){
    const p=new T.Vector3().setFromMatrixPosition(rig.chains[i].tip.matrixWorld);
    p.y=model.size.ankle;model.sitting.push(p);
  }
  const n=model.count*16,pixels=ctx.pixels;
  model.cache=new Float32Array(speeds.length*samples*n);
  model.chestIndex=model.names.indexOf('chest')*16;
  model.chestBind=rig.restChest.clone().invert();
  for(let i=0;i<speeds.length;i++){
    const v=speeds[i];a.speed=a.strideV=v;a.move=i?1:0;a.rate=cadence(v,1);gait(v,w);
    for(let j=0;j<samples;j++){
      a.phase=j/samples;a.clock=a.phase*model.clips[0].duration;
      animate(a,.3,false);
      const row=model.row;
      writeBones(a,row);
      model.cache.set(pixels.subarray(row*stride,row*stride+n),(i*samples+j)*n);
    }
  }
  pixels.set(model.cache.subarray(0,n),model.row*stride);
  for(let j=0;j<8;j++){
    const p=(samples+j*3)*n;
    pixels.set(model.cache.subarray(p,p+n),(model.row+1+j)*stride);
  }
}
function cachedStep(a){
  const {ctx,model:m}=a,dst=ctx.pixels,src=m.cache,n=m.count*16;
  const v=clamp(a.speed*a.amp,0,10.5);
  const i=v<1.4?0:v<2.8?1:v<4.7?2:3;
  const f=(v-speeds[i])/(speeds[i+1]-speeds[i]);
  const phase=(v<.05?a.clock/m.clips[0].duration%1:a.phase)*samples,j=phase|0,u=phase-j;
  const lo=(i*samples+j)*n,hi=lo+(j===samples-1?1-samples:1)*n;
  const step=samples*n,row=a.row*stride;
  for(let k=0;k<n;k++){
    const x=src[lo+k]+u*(src[hi+k]-src[lo+k]),y=src[lo+step+k]+u*(src[hi+step+k]-src[lo+step+k]);
    dst[row+k]=x+(y-x)*f;
  }
  a.rig.map.chest.matrixWorld.fromArray(dst,row+m.chestIndex).multiply(m.chestBind);
  a.action=v<.05?'idle':v<3?'walk':v<6?'jog':'run';
  ctx.dirty=true;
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
  const g=body?(model.adapted.get(src)||src.geometry).clone():src.geometry,m=body?toon(ctx,src.material,'mid',level):src.material;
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
  const {ctx,model}=a,pixels=ctx.pixels,pt=a.row*stride+paletteIndex;
  ctx.color.setHex(a.hair).toArray(pixels,pt);
  pixels[pt+4]=a.outfit==='flf'?1:0;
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
    if(a.chat&&a===ctx.speaker||a.state.talk)from=to=start+9;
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
  a.items=[];a.faces=[];a.materials=new Map();a.sitGeo=null;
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
      const mesh=new T.SkinnedMesh(model.adapted.get(src)||src.geometry,mat);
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
        outline=new T.SkinnedMesh(mesh.geometry,ctx.ink);
        outline.name='viền '+mesh.name;
        outline.bindMode=T.DetachedBindMode;outline.bind(a.rig.skeleton,src.bindMatrix);
        outline.matrix.copy(src.bindMatrix);outline.matrixAutoUpdate=false;
        outline.frustumCulled=false;outline.visible=false;
        outline.morphTargetInfluences=mesh.morphTargetInfluences;
        a.near.add(outline);
      }
      a.items.push({key,kind,mesh,base,outline});
      if(a.hero&&key==='cloth0'&&model.adapted.has(src)&&a.rig.skirts.length)
        a.sitGeo={on:false,walk:model.adapted.get(src),src:src.geometry,list:outline?[mesh,outline]:[mesh]};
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
  for(const c of a.rig.chains)releaseGrip(c);
  a.near.removeFromParent();
  for(const m of a.materials.values())m.dispose();
  a.materials.clear();a.rig.skeleton.dispose();
  a.faces.length=0;a.items.length=0;
}
function clearLegacy(a){
  for(const c of a.rig.chains)releaseGrip(c);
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
  if(o.name!=='baloStraps'){
    const box=new T.Box3().setFromObject(o);
    if(!box.isEmpty())a.packWidth=Math.max(a.packWidth,(box.max.x-box.min.x)*.5);
  }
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
  chest.multiply(ctx.mat.makeTranslation(0,dy,a.jacket?a.model.size.body-a.model.size.coat:0));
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
    if(!this.hero)this.phase=(this.phase+random(this)*.72)%1;
    this.amp=this.hero?1:.946+random(this)*.108;
    this.tempo=this.hero?1:.955+random(this)*.09;
    this.packWidth=0;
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
    this.rig=this.rigOld=this.model=this.oldData=this.driver=this.hi=this.lastChild=this.grips=this.pedals=null;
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
    if(level===1&&!a.chat&&!a.state.talk)cachedStep(a);
    else{
      if(changed&&level===0&&!a.hero)resetFeet(a);
      animate(a,Math.min(.2,a.elapsed),level===0);
      if(level===1)writeBones(a,a.row);
    }
    a.elapsed=0;a.frames++;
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
  ctx.time+=dt;
  let count=0;
  for(let i=0;i<actors.length;i++)if(actors[i].chat)ctx.chat[count++]=actors[i];
  ctx.chat.length=count;
  ctx.speaker=count?ctx.chat[Math.floor(ctx.time/2.65)%count]:null;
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
  ctx.chat.length=0;ctx.speaker=null;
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
  for(const m of ctx.models)for(const g of m.adapted.values())g.dispose();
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
  ctx.clipSpine=new T.Quaternion();ctx.clipHead=new T.Quaternion();
  ctx.up=new T.Vector3(0,1,0);ctx.down=new T.Vector3(0,-1,0);ctx.forward=new T.Vector3(0,0,1);
  ctx.right=new T.Vector3(1,0,0);ctx.hip=new T.Vector3();ctx.chat=[];ctx.time=0;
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

