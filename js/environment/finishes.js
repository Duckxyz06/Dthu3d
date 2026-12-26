// Linear-space grain. All UVs in metres, also for scaled, rotated instances.
// R = plaster, G = runoff, B = porosity, A = fine height.
import * as T from 'three';
const reflectors=new Map();
let weather,probe;
function plaster(){
  if(weather)return weather;
  const n=256,bytes=new Uint8Array(n*n*4);
  let seed=7329;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const lut=Float32Array.from({length:65536},rnd);
  function noise(x,y,w,h){
    const u=x*w/n,v=y*h/n,i=u|0,j=v|0,s=u-i,t=v-j;
    const read=(a,b)=>lut[(a%w)+256*(b%h)];
    return (1-t)*((1-s)*read(i,j)+s*read(i+1,j))+t*((1-s)*read(i,j+1)+s*read(i+1,j+1));
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const p=4*(x+n*y);
    bytes[p]=134*noise(x,y,5,6)+79*noise(x,y,17,16)+42*noise(x,y,61,54);
    bytes[p+1]=180*noise(x,y,69,3)+75*noise(x,y,191,11);
    bytes[p+2]=145*noise(x,y,41,43)+110*rnd();
    bytes[p+3]=78*noise(x,y,79,91)+177*rnd();
  }
  weather=new T.DataTexture(bytes,n,n);weather.name='Vữa · RGBA';
  weather.wrapS=weather.wrapT=T.RepeatWrapping;weather.generateMipmaps=true;
  weather.minFilter=T.LinearMipMapLinearFilter;weather.magFilter=T.LinearFilter;weather.needsUpdate=true;
  return weather;
}
function poolProbe(){
  if(!probe){
    probe=new T.CubeTextureLoader().load(['textures/campus/px.jpg','textures/campus/nx.jpg','textures/campus/py.jpg','textures/campus/ny.jpg','textures/campus/pz.jpg','textures/campus/nz.jpg']);
    probe.name='Sân H1 · 6 mặt';probe.colorSpace=T.SRGBColorSpace;
  }
  return probe;
}
function reflect(mat,env,gain){
  mat.envMap=env;mat.envMapIntensity=gain;reflectors.set(mat,gain);return mat;
}
export function updateFinish(day){
  for(const [m,gain] of reflectors)m.envMapIntensity=gain*(.025+.975*day*day);
}
export function courtyardGlass(){
  return reflect(new T.MeshStandardMaterial({name:'Kính sân trong',metalness:.26,roughness:.185}),poolProbe(),.94);
}
export function pondSurface(map){
  const mat=reflect(new T.MeshStandardMaterial({name:'Mặt hồ sen',map,transparent:true,opacity:.763,
    depthWrite:false,roughness:.143,metalness:.15}),poolProbe(),1.57);
  const clock={value:0};
  mat.onBeforeCompile=s=>{
    s.uniforms.clockPond=clock;s.uniforms.rippleMap={value:plaster()};
    s.fragmentShader='uniform float clockPond; uniform sampler2D rippleMap;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec2 aPond=vMapUv*vec2(.47,.89)+vec2(.036,-.021)*clockPond;
      vec2 bPond=vMapUv.yx*vec2(.63,.48)+vec2(.017,.027)*clockPond;
      vec2 slopes=.080*(texture2D(rippleMap,aPond).rg+texture2D(rippleMap,bPond).gr-1.);
      normal=normalize(normal+mat3(viewMatrix)*vec3(slopes.x,0.,slopes.y));
    `);
  };
  return {mat,clock};
}
function limewash(m){
  if(m.userData.rain)return;
  m.userData.rain=true;
  const base=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-plaster1';
  m.onBeforeCompile=function(s,r){
    base.call(this,s,r);
    s.uniforms.finishMap={value:plaster()};
    s.vertexShader='varying vec3 finishW;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      #ifdef USE_INSTANCING
        finishW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
        finishW=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif
    `);
    s.fragmentShader='varying vec3 finishW; uniform sampler2D finishMap;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
       vec2 plasterUV=vec2(finishW.x+.71*finishW.z,finishW.y+.29*finishW.z);
       vec4 grainF=texture2D(finishMap,plasterUV*.32);
       vec4 patina=texture2D(finishMap,plasterUV*.083);
       float baseF=1.-smoothstep(.2,1.1,finishW.y+patina.r*.31);
       diffuseColor.rgb*=1.+.087*(patina.r-.54)+.046*(grainF.g-.49)-.21*baseF*(.7+grainF.r);
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+(grainF.b-.5)*.21,.1,1.);
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(normal+vec3((grainF.ba-.5)*.082,0.));
      `);
  };
}
export function buildingFinish(scene,sky){
  const seen=new Set();
  scene.traverse(o=>{
    const m=o.material;
    if(!m?.isMeshStandardMaterial||seen.has(m))return;
    seen.add(m);
    if(['H3_Facade','H3_Trim','FB_Facade','FB_Brick','FB_Trim','H1 · Sảnh phía vườn sen','A1 · Hành lang','Nhà xe 1','Căn tin Chị Cương'].includes(m.name))limewash(m);
    if(['H3_Glass','H3_Windows'].includes(m.name)){
      m.roughness=.225;m.metalness=.22;reflect(m,sky,.77);
    }
  });
}

// Ground contact from the oriented footprints, excluding overhead collisions.
// One linear channel, 6.4 texels/m. Zero opacity outside the mapped area.
export function groundContact(scene,grass,cols,mobile){
  const dim=mobile?1024:2048,ppm=dim/320;
  const sheet=document.createElement('canvas');sheet.width=dim;sheet.height=dim;
  const c=sheet.getContext('2d');
  c.scale(ppm,ppm);c.translate(135,160);c.fillStyle='#fff';c.fillRect(-135,-160,320,320);
  for(const b of cols){
    if(b.npc||b.top!==undefined||b.lo>.45||b.hi<.33||b.x<-134||b.x>184||Math.max(b.hw,b.hd)>40)continue;
    c.save();c.translate(b.x,b.z);c.rotate(-b.r);
    const extent=Math.min(1.16,.33+.3*Math.max(b.hw,b.hd));
    for(let k=6;k>=0;k--){
      const w=k*extent/6;
      c.beginPath();c.roundRect(-b.hw-w,-b.hd-w,2*(b.hw+w),2*(b.hd+w),w);
      c.fillStyle=k>3?'rgba(0,0,0,.046)':'rgba(0,0,0,.097)';c.fill();
    }
    c.restore();
  }
  const values=c.getImageData(0,0,dim,dim).data;
  const channel=new Uint8Array(dim*dim);
  for(let i=0;i<channel.length;i++)channel[i]=Math.max(98,values[i*4]);
  const contact=new T.DataTexture(channel,dim,dim,T.RedFormat);
  contact.name='AO · khuôn viên';contact.generateMipmaps=true;
  contact.minFilter=T.LinearMipmapLinearFilter;contact.magFilter=T.LinearFilter;contact.needsUpdate=true;
  const selected=new Set([grass]);
  scene.traverse(o=>{
    if(o.isMesh&&(['DThU_Pedestrian_Paving','DThU_Vehicle_Roads','Bê tông nhà xe'].includes(o.name)||
      o.parent.name.startsWith('Sân trước H1')&&o.geometry.type==='ShapeGeometry'))selected.add(o.material);
  });
  for(const m of selected){
    const base=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-contact-v1';
    m.onBeforeCompile=function(s,r){
      base.call(this,s,r);
      s.uniforms.campusContact={value:contact};
      s.vertexShader='varying vec2 baseGround;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      baseGround=((modelMatrix*vec4(transformed,1.)).xz+vec2(135.,160.))/320.;
      `);
      s.fragmentShader='varying vec2 baseGround;uniform sampler2D campusContact;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 inMap=abs(baseGround-.5);
        float occ=texture2D(campusContact,baseGround).r;
        diffuseColor.rgb*=mix(occ,1.,smoothstep(.47,.50,max(inMap.x,inMap.y)));`);
    };
  }
}
