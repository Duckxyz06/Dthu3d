// Dãy B. A static visibility field shades the nooks under the slabs. Direct
// illumination and foliage shadows still follow the in-game clock.
import * as T from 'three';

const file={
 field:'textures/b-light.jpg',surface:'textures/b-finish.jpg',courtyard:'textures/b-courtyard.jpg',
 pavers:'textures/b-pavers.jpg',normal:'textures/b-paver-nr.jpg'
};
const uniforms={};
const groundTone=new T.Color(0x838292),groundDay=new T.Color(0xa09875);
const skyWeight={value:1},eve={value:0};
export const readyB=Promise.all(Object.entries(file).map(async ([k,url])=>{
  const input=await new T.TextureLoader().loadAsync(url);
  if(k==='field'){
    // Decode 24 RGB sheets to an R8 volume, avoiding per-fragment atlas math.
    const cv=document.createElement('canvas');cv.width=1920;cv.height=2880;
    const c=cv.getContext('2d');c.drawImage(input.image,0,0);
    const data=c.getImageData(0,0,1920,2880).data;
    const light=new Uint8Array(240*960*72);
    for(let layer=0;layer<24;layer++){
      const start=((layer>>3)*960*1920+layer%8*240)*4;
      for(let r=0;r<960;r++){
        let pixel=start+r*1920*4,idx=layer*3*230400+r*240;
        for(let x=0;x<240;x++,idx++,pixel+=4){
          light[idx]=data[pixel];light[idx+230400]=data[pixel+1];light[idx+460800]=data[pixel+2];
        }
      }
    }
    const t=new T.Data3DTexture(light,240,960,72);
    t.format=T.RedFormat;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;
    uniforms[k]={value:t};input.dispose();cv.width=cv.height=1;
  }else{
    input.anisotropy=k==='surface'?2:6;
    if(k!=='courtyard')input.wrapS=input.wrapT=T.RepeatWrapping;
    if(k==='pavers'||k==='courtyard')input.colorSpace=T.SRGBColorSpace;
    uniforms[k]={value:input};
  }
})).then(()=>true).catch(e=>{console.warn('Vật liệu dãy B chưa tải đủ',e);return false});
const vertex=`
 #include <project_vertex>
 vec4 positionB=vec4(transformed,1.);
 #ifdef USE_INSTANCING
    positionB=instanceMatrix*positionB;
 #endif
 vRealB=(modelMatrix*positionB).xyz;
`;
const constants=`
varying vec3 vRealB;
uniform highp sampler3D irradianceB;
uniform sampler2D finishB,viewB,brickB,nrB;
uniform float skyB,lampB;
float traceB(vec3 p){
   vec3 uv=(p.xzy-vec3(-56.,-71.,.216))/vec3(40.,160.,12.);
   return texture(irradianceB,uv).r;
}
`;
// Two existing banks of warm luminaires. Analytic spill avoids extra
// shadow passes and does not brighten the whole street after sunset.
const shopSpill=`
 if(zoneB>.001&&coordB.y<4.85){
    vec3 p=coordB;
    vec3 ds=(p-vec3(-27.18,2.69,32.118))*vec3(.214,.282,.307);
    vec3 dc=(p-vec3(-29.87,2.73,-55.))*vec3(.132,.274,.174);
    float edgeB=1.-smoothstep(3.06,3.32,p.y);
    float shopB=(1.-smoothstep(2.52,3.33,abs(p.z-32.118)))*exp2(-1.26*dot(ds,ds));
    float cafeB=(1.-smoothstep(5.22,5.65,abs(p.z+55.)))*exp2(-1.28*dot(dc,dc));
    float bounceB=edgeB*(shopB+.87*cafeB)*(.115+lampB*1.82);
    float boardB=(1.-smoothstep(.68,.91,abs(p.y-4.02)))*smoothstep(3.17,3.42,p.y);
    float b5Panel=smoothstep(-24.64,-24.31,p.x)*(1.-smoothstep(3.17,3.45,abs(p.z+56.63)));
    float letteringB=boardB*lampB*(.72*shopB+cafeB*(.035+.95*b5Panel));
    totalEmissiveRadiance+=vec3(1.,.743,.472)*(diffuseColor.rgb+.009)*bounceB+diffuseColor.rgb*letteringB;
 }
`;
const grade=`
 vec3 coordB=vRealB;
 vec3 normalB=normalize(inverseTransformDirection(normal,viewMatrix));
 float rB=max(abs(coordB.z-9.)/79.,abs(coordB.x+36.)/20.);
 float zoneB=1.-smoothstep(.92,1.,rB);
 vec2 planarB=abs(normalB.y)>.65?coordB.xz:vec2(abs(normalB.x)>.65?coordB.z:coordB.x,coordB.y);
 vec3 stuccoB=texture2D(finishB,planarB*.3125).rgb;
 float siltB=texture2D(finishB,planarB*.072).b;
 float nearB=traceB(coordB+normalB*.237);
 float farB=traceB(coordB+normalB*.54);
 float ovB=mix(nearB,farB,.26);
 float ocB=smoothstep(.065,normalB.y>.6?.962:.751,ovB);
 float fadeB=.6*(1.-smoothstep(.21,.73,coordB.y))+.13*(1.-smoothstep(.32,1.4,coordB.y));
 float waterB=smoothstep(.28,.73,.66*stuccoB.g+.34*siltB);
 float weatherB=clamp(.925+(stuccoB.r-.56)*.35+(siltB-.5)*.134-.38*fadeB*(.3+waterB)-.116*smoothstep(.59,.87,stuccoB.b),.52,1.16);
 vec3 shadowB=mix(vec3(.144,.161,.192),vec3(.92,.94,.97),ocB);
 reflectedLight.indirectDiffuse*=mix(vec3(1.),shadowB,zoneB);
 reflectedLight.directDiffuse*=mix(vec3(1.),vec3(.37+.58*smoothstep(.14,.65,nearB)),zoneB);
 reflectedLight.indirectSpecular*=mix(1.,.3+.65*ocB,zoneB);
 reflectedLight.directSpecular*=mix(1.,.21+.59*ocB,zoneB);
 totalEmissiveRadiance*=mix(1.,(.35+.43*ocB),zoneB);
`;
const architecture=`
 if(zoneB>.001){
    float whiteB=smoothstep(.27,.69,min(diffuseColor.r,diffuseColor.g));
    float dampB=smoothstep(.41,.82,stuccoB.g)*smoothstep(.38,.72,stuccoB.b);
    float stainsB=(1.-smoothstep(.08,.98,mod(10.81-coordB.y,3.56)))*dampB;
    vec3 surfaceB=vec3(mix(weatherB,1.,.16))*(1.-whiteB*stainsB*.34);
    surfaceB*=mix(vec3(1.),vec3(.97,.96,.975),whiteB);
    totalEmissiveRadiance*=surfaceB;
    reflectedLight.indirectDiffuse*=surfaceB;
    reflectedLight.directDiffuse*=surfaceB;
 }
`;
const ground=`
  if(zoneB>.001){
    vec2 tileB=coordB.xz*.3125;
    vec3 sidewalkB=texture2D(brickB,tileB).rgb;
    vec3 normB=texture2D(nrB,tileB).rgb;
    float runoffB=1.-smoothstep(.0,.54,abs(coordB.x+16.35));
    float scatterB=clamp(.84+(siltB-.5)*.45+normB.r*.15-.38*runoffB,.56,1.12);
    vec3 tintB=sidewalkB*vec3(.93,.89,.86)*scatterB;
    vec3 mulB=mix(vec3(1.),clamp(tintB/max(diffuseColor.rgb,vec3(.1)),vec3(.24),vec3(1.56)),zoneB*.74);
    float contactB=clamp(.32+nearB*.78,.4,1.);
    reflectedLight.indirectDiffuse*=1.08*mulB*mix(1.,contactB,zoneB);
    reflectedLight.directDiffuse*=mulB*mix(1.,contactB,zoneB);
  }
`;
const glass=`
  vec3 vB=normalize(coordB-cameraPosition);
  vec3 reflB=reflect(vB,normalB);
  vec2 viewUV=vec2(.5-atan(reflB.z,max(.025,reflB.x))*.292,.486+reflB.y*.674);
  vec3 lightB=texture2D(viewB,clamp(viewUV,vec2(.05,.03),vec2(.96,.97))).rgb;
  float fresnelB=pow(1.-abs(dot(normalB,vB)),3.);
  float shineB=.23+.45*fresnelB;
  totalEmissiveRadiance+=lightB*vec3(.63,.78,.86)*(.035+skyB)*shineB*(.35+.65*ocB);
  totalEmissiveRadiance+=vec3(1.,.62,.28)*lampB*.095;
`;
function bind(material,mode){
 const base=material.onBeforeCompile,cache=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>cache+' B1-B5 ambient v1 '+mode;
 material.onBeforeCompile=function(sh,r){
   base.call(this,sh,r);
   Object.assign(sh.uniforms,{irradianceB:uniforms.field,finishB:uniforms.surface,viewB:uniforms.courtyard,
    brickB:uniforms.pavers,nrB:uniforms.normal,skyB:skyWeight,lampB:eve});
   sh.vertexShader='varying vec3 vRealB;\n'+sh.vertexShader.replace('#include <project_vertex>',vertex);
   sh.fragmentShader=constants+sh.fragmentShader.replace('#include <lights_fragment_end>',
    '#include <lights_fragment_end>\n'+grade+(mode==='ground'?ground:mode==='glass'?glass:architecture)+shopSpill);
 };
 material.userData.blendSeen=1;material.needsUpdate=true;
}
export function shadeB(scene,records,available,renderer){
 if(!available)return;
 // Keep X and height precision on mobile WebGL 2 devices. Reduce only Z.
 const gl=renderer.getContext();
 const max=gl.getParameter(gl.MAX_3D_TEXTURE_SIZE);
 const volume=uniforms.field.value;
 if(max<960){
   const stride=max>=480?2:4;
   const src=volume.image.data,small=new Uint8Array(src.length/stride);
   for(let i=0;i<small.length;i+=240){
     const start=i*stride;
     for(let x=0;x<240;x++){
       let v=0;
       for(let s=0;s<stride;s++)v+=src[start+s*240+x];
       small[i+x]=Math.round(v/stride);
     }
   }
   volume.image={data:small,width:240,height:960/stride,depth:72};volume.needsUpdate=true;
 }
 const unique=new Map(),b1=records.find(r=>r.n==='B1')?.obj;
 for(const group of scene.children){
   const structure=group===b1||/^(B[12345] ·|Giảng đường B|Cửa hàng tiện lợi|Sân lưới B1|Mái che bên|Bãi xe B2|Bồn cây dãy B|Vòm triết)/.test(group.name);
   const pavement=group.name==='Đường và vỉa hè';
   if(!structure&&!pavement)continue;
   group.traverse(m=>{
    if(!m.isMesh)return;
    if(pavement){
     if(m.name==='DThU_Pedestrian_Paving')bind(m.material,'ground');
     return;
    }
    if(m.parent!==group&&!m.name.startsWith('Dãy B ·'))return;
    function stone(mat){
      if(!mat?.isMeshStandardMaterial||mat.transparent||mat.userData.noB)return mat;
      if(!unique.has(mat)){
        const copy=mat.clone();
        if(copy.map)copy.map.anisotropy=6;
        if(/^Dãy B · (five|vstep|hsk|football|notice|shop|seal|canteen)/.test(m.name)){
          copy.emissiveIntensity=.094;copy.roughness=.67;copy.color.setHex(0xe7e3df);
        }
        bind(copy,mat.name==='Kính phản quang'?'glass':'masonry');
        unique.set(mat,copy);
      }
      return unique.get(mat);
    }
    m.material=Array.isArray(m.material)?m.material.map(stone):stone(m.material);
   });
 }
}
const night=new T.Color(0x0a1428),day=new T.Color(0x1883d5),dusk=new T.Color(0xe56b30),
 hNight=new T.Color(0x344664),hDay=new T.Color(0xa4cbee),hDusk=new T.Color(0xfab16d),
 bZenith=new T.Color(0x387ccc),bHorizon=new T.Color(0xc3dbf6);
export function bSun(p,hemi,sun,fill,renderer,hour,daylight,el,sky,scene){
 const w=(1-T.MathUtils.smoothstep(Math.abs(p.z-7),61,83))*(1-T.MathUtils.smoothstep(Math.abs(p.x+26),19,40))*
   (1-T.MathUtils.smoothstep(p.y,19,47));
 const u=sky.material.uniforms;
 const gold=(1-T.MathUtils.smoothstep(el,.19,.76))*daylight;
 const sunset=gold*(1.-.96*w*T.MathUtils.smoothstep(el,.13,.43));
 u.zenith.value.copy(night).lerp(day,daylight).lerp(dusk,sunset*.98);
 u.horizon.value.copy(hNight).lerp(hDay,daylight).lerp(hDusk,sunset);
 u.golden.value=sunset;
 const openAir=w*daylight;
 u.zenith.value.lerp(bZenith,openAir*(1-sunset*.68));
 u.horizon.value.lerp(bHorizon,openAir*.75*(1-sunset));
 if(scene.fog){
   scene.fog.color.copy(u.horizon.value);scene.fog.near=T.MathUtils.lerp(98+4*daylight-gold*100,10,w);
   scene.fog.far=T.MathUtils.lerp(660+227*daylight-310*gold,217,w);
 }
 const scale=daylight*T.MathUtils.smoothstep(el,.18,.75);
 skyWeight.value=daylight;eve.value=1-T.MathUtils.smoothstep(el,-.1,.28);
 fill.intensity=scale*(1.07-.83*w);
 hemi.intensity=T.MathUtils.lerp(.79,2.03,daylight)-.49*w*daylight;
 hemi.groundColor.setHex(0x394052).lerp(groundDay,daylight).lerp(groundTone,daylight*w);
 const garden=(1-T.MathUtils.smoothstep(Math.abs(p.x-12),13,27))*(1-T.MathUtils.smoothstep(Math.abs(p.z+16),18,31))*(1-T.MathUtils.smoothstep(p.y,15,34))*scale;
 fill.intensity*=1-.31*garden;
 renderer.toneMappingExposure=T.MathUtils.lerp(.95,1.17,daylight)-.147*w*daylight-.101*garden*(1-w);
 u.horizon.value.lerp(bHorizon,.49*garden);
 u.zenith.value.lerp(bZenith,.45*garden);
}
