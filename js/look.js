// Chỉnh ngay trước bước chuyển sRGB. Vật liệu toneMapped=false giữ nguyên.
const curve=`vec3 CustomToneMapping( vec3 color ) {
  vec3 x=max(color*toneMappingExposure,vec3(0.0));
  float l=dot(x,vec3(0.2126,0.7152,0.0722));
  float peak=max(x.r,max(x.g,x.b));
  float grey=min(x.r,min(x.g,x.b));
  float neutral=1.0-smoothstep(0.16,0.67,(peak-grey)/max(peak,0.001));
  float shadow=1.0-smoothstep(0.03,0.42,l);
  float warm=smoothstep(0.45,1.25,l);
  float foliage=smoothstep(.015,.19,x.g-max(x.r,x.b));
  x=mix(vec3(l),x,.962-.16*foliage);
  x+=foliage*vec3(.018,.011,.007);
  x*=1.0+neutral*(shadow*vec3(-0.018,-0.008,0.085)+warm*vec3(0.023,0.008,-0.017));
  x+=neutral*shadow*min(1.0,l*18.0)*vec3(0.003,0.002,0.009);
  float sky=smoothstep(0.12,0.50,x.b-x.r)*smoothstep(0.26,0.8,x.g)*neutral;
  x.rg*=vec2(1.0-0.09*sky,1.0-0.025*sky);
  peak=max(x.r,max(x.g,x.b));
  float knee=0.77;
  float over=max(peak-knee,0.0);
  x*=(knee+over/(1.0+over/(1.0-knee)))/max(peak,knee);
  return clamp(x,0.0,1.0);
}`;
const installs=new WeakMap();
function patch(T){
  const chunks=T.ShaderChunk;
  let state=installs.get(chunks);
  if(!state){
    const saved=chunks.tonemapping_pars_fragment;
    const next=saved.replace(/vec3\s+CustomToneMapping\s*\([^)]*\)\s*\{[^}]*\}/,curve);
    if(saved===next)throw Error('Cần ShaderChunk của Three r170');
    state={saved,next,count:0};installs.set(chunks,state);chunks.tonemapping_pars_fragment=next;
  }
  state.count++;
}
function unpatch(T){
  const chunks=T.ShaderChunk,state=installs.get(chunks);
  if(state&&--state.count===0){
    if(chunks.tonemapping_pars_fragment===state.next)chunks.tonemapping_pars_fragment=state.saved;
    installs.delete(chunks);
  }
}
// Giờ, nắng, cường độ, trời, đất, cường độ bán cầu, sương, phơi sáng.
const hours=[
  [0,0x9cb6ff,.14,0x748bc5,0x64577b,.51,0x202846,.95],
  [4.8,0x9ba9ef,.16,0x778cc5,0x725e7c,.52,0x252f50,.96],
  [6.25,0xffbe92,1.24,0xffe8dc,0x9983a2,1.43,0xf4cfbe,1.04],
  [8.6,0xffefde,2.46,0xcce4ff,0xb5ad99,1.7,0xb4d6f4,1.01],
  [12.3,0xfff6e6,2.57,0xc7e1ff,0xb4ae9f,1.68,0xaecff2,.96],
  [15.5,0xffecd4,2.49,0xcde2ff,0xb9a292,1.65,0xbdd9f1,1],
  [17.65,0xffac78,1.62,0xffd7c5,0x9885a6,1.36,0xf3b69e,1.02],
  [18.55,0xff9473,.35,0xa49ddc,0x805c8d,.89,0x736d9f,1.03],
  [19.8,0x9cb6ff,.17,0x798ecc,0x64577b,.55,0x263253,.95],
  [24,0x9cb6ff,.14,0x748bc5,0x64577b,.51,0x202846,.95]
];

// Bloom tùy chọn. Giữ khung chính MSAA, chỉ cộng quầng sáng sau khi đã vẽ.
function makeBloom(T,r){
  const size=new T.Vector2(),scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  let copy=null;
  const a=new T.WebGLRenderTarget(1,1,{depthBuffer:false}),b=a.clone();
  const uniforms={frame:{value:null},stepUV:{value:new T.Vector2()},pass:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,toneMapped:false,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.0,1.0);}`,
    fragmentShader:`varying vec2 v;uniform sampler2D frame;uniform vec2 stepUV;uniform int pass;
      vec3 sampleGlow(vec2 offset){
        vec3 rgb=texture2D(frame,v+offset).rgb;
        if(pass==0)rgb*=smoothstep(0.875,0.994,dot(rgb,vec3(0.2126,0.7152,0.0722)));
        return rgb;
      }
      void main(){
        if(pass==2){gl_FragColor=vec4(texture2D(frame,v).rgb*0.052,0.0);return;}
        vec3 sum=sampleGlow(vec2(0.0))*0.227;
        sum+=(sampleGlow(1.385*stepUV)+sampleGlow(-1.385*stepUV))*0.316;
        sum+=(sampleGlow(3.231*stepUV)+sampleGlow(-3.231*stepUV))*0.0705;
        gl_FragColor=vec4(sum,1.0);
      }`});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  scene.add(quad);quad.frustumCulled=false;
  function draw(input,target,pass,x,y){
    uniforms.frame.value=input;uniforms.stepUV.value.set(x,y);uniforms.pass.value=pass;
    material.blending=pass===2?T.CustomBlending:T.NoBlending;
    material.blendSrc=T.OneFactor;material.blendDst=T.OneFactor;
    r.setRenderTarget(target);r.render(scene,cam);
  }
  return {
    draw(){
      if(r.getRenderTarget()!==null||r.xr?.isPresenting)return;
      r.getDrawingBufferSize(size);
      if(size.x<2||size.y<2)return;
      if(!copy||copy.image.width!==size.x||copy.image.height!==size.y){
        copy?.dispose();copy=new T.FramebufferTexture(size.x,size.y);
        copy.minFilter=copy.magFilter=T.LinearFilter;
        a.setSize(size.x>>1,size.y>>1);b.setSize(a.width,a.height);
      }
      const auto=r.autoClear;
      try{
        r.copyFramebufferToTexture(copy);r.autoClear=false;
        draw(copy,a,0,1.6/a.width,0);draw(a.texture,b,1,0,1.6/a.height);draw(b.texture,null,2,0,0);
      }finally{r.setRenderTarget(null);r.autoClear=auto}
    },
    dispose(){copy?.dispose();a.dispose();b.dispose();material.dispose();quad.geometry.dispose()}
  };
}
export function installLook({THREE:T,renderer,scene,sun,hemi,
  mobile=/Android|iPhone|iPad|Mobile/i.test(globalThis.navigator?.userAgent||''),bloom=false}){
  const before={sun:new T.Color(),sky:new T.Color(),ground:new T.Color(),fog:new T.Color()};
  const stops=hours.map(row=>row.map((x,i)=>[1,3,4,6].includes(i)?new T.Color(x):x));
  let enabled=false,hour=12,quality='medium',fx=null,slow=false,closed=false,restored=false;
  function save(){
    before.sun.copy(sun.color);before.sky.copy(hemi.color);before.ground.copy(hemi.groundColor);
    before.si=sun.intensity;before.hi=hemi.intensity;
    before.fogRef=scene.fog;
    if(scene.fog)before.fog.copy(scene.fog.color);
    before.exposure=renderer.toneMappingExposure;before.mode=renderer.toneMapping;
  }
  function restore(){
    sun.color.copy(before.sun);hemi.color.copy(before.sky);hemi.groundColor.copy(before.ground);
    sun.intensity=before.si;hemi.intensity=before.hi;
    if(before.fogRef)before.fogRef.color.copy(before.fog);
    renderer.toneMappingExposure=before.exposure;renderer.toneMapping=before.mode;
  }
  function apply(h){
    hour=Number.isFinite(h)?(h%24+24)%24:12;
    if(!enabled)return;
    if(restored){save();restored=false}
    let i=1;while(stops[i][0]<hour)i++;
    const lo=stops[i-1],hi=stops[i],t=T.MathUtils.smoothstep(hour,lo[0],hi[0]);
    sun.color.lerpColors(lo[1],hi[1],t);
    sun.intensity=T.MathUtils.lerp(lo[2],hi[2],t);
    hemi.color.lerpColors(lo[3],hi[3],t);hemi.groundColor.lerpColors(lo[4],hi[4],t);
    hemi.intensity=T.MathUtils.lerp(lo[5],hi[5],t);
    if(scene.fog)scene.fog.color.lerpColors(lo[6],hi[6],t);
    renderer.toneMappingExposure=T.MathUtils.lerp(lo[7],hi[7],t);
    renderer.toneMapping=T.CustomToneMapping;
  }
  function stop(){fx?.dispose();fx=null}
  function setEnabled(v){
    if(closed||enabled===!!v)return;
    if(v){save();patch(T);enabled=true;apply(hour)}
    else{enabled=false;stop();if(!restored)restore();restored=false;unpatch(T)}
  }
  setEnabled(true);
  return {apply,setEnabled,
    // Gọi trước lightCampus hoặc bSun, rồi apply sau chúng.
    beforeLighting(){if(enabled&&!restored){restore();restored=true}},
    setQuality(q){if(q!==quality)slow=false;quality=q;if(q!=='high')stop()},
    setBloom(v){bloom=!!v;slow=false;if(!v)stop()},
    afterRender(dt){
      if(!enabled||!bloom||mobile||quality!=='high'||slow)return;
      if(dt>.028){slow=true;stop();return}
      (fx??=makeBloom(T,renderer)).draw();
    },
    dispose(){setEnabled(false);closed=true}
  };
}

