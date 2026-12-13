import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Sky} from 'three/addons/objects/Sky.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {installRetro} from './graphics/RetroShader.js';
import {automaticQuality,styleOf} from './graphics/QualityPresets.js';
import {frameGate} from './graphics/PerformanceManager.js';
import {cinematicCamera} from './graphics/CinematicCamera.js';
import {clock,cloudsAt} from './graphics/Atmosphere.js';
import {skyLight} from './graphics/LightingSystem.js';
import {glass} from './graphics/MaterialLibrary.js';
import {pond} from './graphics/WaterSystem.js';
import {breeze,palms} from './graphics/VegetationSystem.js';
import {glasses,lanyard,tailored} from './graphics/Student.js';
let walkSpeed=0,autoTime=false,showFrames=false;
const tickClock=clock(setTime);

const setRetro=installRetro(THREE);
// Nhân vật dựng lại trong Blender (dthu_character.py). Lỗi nạp → tự quay về mẫu khối hộp cũ.
const CH_LOD=35,CH_LODS=[]; // quá khoảng cách này (m) thì dùng mẫu khối hộp cho nhẹ
// tài nguyên tách riêng (web/models, web/textures) – nạp bằng fetch/Image theo URL tương đối với index.html
// [perf] Gộp mesh tĩnh cùng vật liệu theo ô lưới 40 m (giữ nguyên UV/normal/màu đỉnh; ô lưới giữ được frustum culling). Tắt để so sánh: window.__noMerge=true
function mergeStatic(root,cell=40){if(window.__noMerge)return;
  root.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(root.matrixWorld).invert(),groups=new Map(),used=new Set(),keep=new Set(),before=[];
  root.traverse(o=>{if(!o.isMesh)return;before.push(o);const m=o.material;
    if(o.isSkinnedMesh||o.isInstancedMesh||Array.isArray(m)||!m||m.transparent||m.alphaTest>0||m.visible===false||!o.visible||Object.keys(o.userData||{}).some(k=>k!=="name")||o.geometry.morphAttributes&&Object.keys(o.geometry.morphAttributes).length||o.geometry.groups.length>1)return;
    const mat=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld);if(mat.determinant()<0)return;
    const g=o.geometry;if(!g.attributes.position)return;g.computeBoundingBox();const c=g.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(mat);
    const key=[m.uuid,o.castShadow|0,o.receiveShadow|0,Object.keys(g.attributes).sort().join(','),g.index?1:0,Math.floor(c.x/cell),Math.floor(c.z/cell)].join('|');
    (groups.get(key)||groups.set(key,[]).get(key)).push({o,mat});keep.add(o)});
  let merged=0,made=0;
  for(const list of groups.values()){if(list.length<2)continue;
    const geos=list.map(({o,mat})=>{const g=o.geometry.clone();g.applyMatrix4(mat);return g});
    const mg=mergeGeometries(geos,false);geos.forEach(g=>g.dispose());if(!mg)continue;
    const first=list[0].o,mesh=new THREE.Mesh(mg,first.material);mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;mesh.name='merged';mesh.frustumCulled=true;root.add(mesh);made++;
    list.forEach(({o})=>{o.parent&&o.parent.remove(o);used.add(o);merged++});}
  const still=new Set();root.traverse(o=>{if(o.isMesh)still.add(o.geometry)});
  used.forEach(o=>{if(!still.has(o.geometry))o.geometry.dispose()});
  console.info('[perf] mergeStatic: '+before.length+' mesh → '+(before.length-merged+made)+' (gộp '+merged+')')}
const MOBILE=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const ASSET={ "chglb": "models/chglb.glb", "plglb": MOBILE?"models/student-mobile.glb":"models/plglb.glb", "bikeglb": "models/bikeglb.glb", "gateglb": "models/gateglb.glb", "a1glb": "models/a1glb.glb", "b1glb": "models/b1glb.glb", "logoalpha": "textures/logoalpha.png", "logoyouth": "textures/logoyouth.jpg", "logohsv": "textures/logohsv.png", "baloglb": "models/baloglb.glb", "thermosglb": "models/thermosglb.glb", "cardglb": "models/cardglb.glb", "logoyouthdthu": "textures/logoyouthdthu.png", "giaykhenimg": "textures/giaykhenimg.jpg", "rdasphalt": "textures/rdasphalt.jpg", "rdpaint": "textures/rdpaint.png", "rdtile": "textures/rdtile.jpg", "rdtileh": "textures/rdtileh.jpg", "nnthglb": "models/nnthglb.glb", "sanbongglb": "models/sanbongglb.glb", "roadvien": "textures/road-vien.jpg", "roadpbr": "textures/road-pbr.jpg", "roadmask": "textures/road-mask.png", "asphaltnor": "textures/asphalt-normal.jpg", "asphaltrou": "textures/asphalt-rough.jpg", "dthu-garden-a": "models/dthu-garden-a.glb" };
// tải trước mọi mô hình .glb song song ngay từ đầu (không chờ lần lượt từng cái)
// (bản gộp một file: ASSET[id]='#id' → đọc base64 trong khối <script id> của trang như bản cũ, chạy được cả khi mở bằng file://)
const b64Of=u=>{const el=document.getElementById(u.slice(1));if(!el)throw new Error('thiếu '+u);return el.textContent.trim()};
const loadBuf=u=>{const b=atob(b64Of(u)),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a.buffer};
const PREF=Object.fromEntries(Object.entries(ASSET).filter(([,u])=>u.endsWith('.glb')).map(([k,u])=>{const p=fetch(u).then(r=>{if(!r.ok)throw new Error(r.status+' '+u);return r.arrayBuffer()});p.catch(()=>{});return [k,p]}));
const glbNodes=async(id,what)=>{let failed=false;try{const url=ASSET[id];if(!url){failed=true;return null;}const u=new Uint8Array(await (PREF[id]||loadBuf(url)));
  const g=await new GLTFLoader().parseAsync(u.buffer,'');const o={};g.scene.children.forEach(n=>o[n.name]=n);return o}
  catch(e){failed=true;console.warn('Không nạp được '+what,e);return null}finally{window.DTHULoad.step(what,failed);await new Promise(requestAnimationFrame)}};
const CH=await glbNodes('chglb','nhân vật Blender, dùng mẫu khối hộp');
{const PL=await glbNodes('plglb','nhân vật chính nam/nữ');if(CH&&PL){tailored(PL);Object.assign(CH,PL)}}   // PM_/PF_*: mẫu nhân vật chính theo file tham chiếu
const BK=await glbNodes('bikeglb','xe đạp Blender');   // xe đạp DThU (dthu_bike.py)
const GA=await glbNodes('gateglb','cổng A Blender');   // cổng A (dthu_gate_a.py)
const A1T=await glbNodes('a1glb','tháp kính A1 Blender');   // tháp kính tròn A1 (dthu_a1_tower.py)
const B1G=await glbNodes('b1glb','tòa B1 Blender');          // tòa B1 3 tầng (dthu_b1.py)
// Túi đồ (gói Phu_Kien_DThU_ThreeJS + The_Xe_DThU_No0310_ThreeJS): balo, bình giữ nhiệt, thẻ giữ xe – nguyên cảnh glTF (đã giảm lưới viền balo, thu nhỏ texture)
const glbScene=async(id,what)=>{let failed=false;try{const url=ASSET[id];if(!url){failed=true;return null;}const u=new Uint8Array(await (PREF[id]||loadBuf(url)));
  return (await new GLTFLoader().parseAsync(u.buffer,'')).scene}catch(e){failed=true;console.warn('Không nạp được '+what,e);return null}finally{window.DTHULoad.step(what,failed);await new Promise(requestAnimationFrame)}};
const ACC={balo:await glbScene('baloglb','balo DThU'),thermos:await glbScene('thermosglb','bình giữ nhiệt DThU'),card:await glbScene('cardglb','thẻ giữ xe DThU')};
const NNTH=await glbScene('nnthglb','Trung tâm Ngoại ngữ – Tin học');
const SANBONG=await glbScene('sanbongglb','sân bóng đá 11 người');   // gói San_Bong_DTHU_Da_Sua (Blender), gộp theo vật liệu: 17 khối

// logo DThU gốc, nền trong suốt (không có ô trắng) – dùng cho bia rùa, biển cổng C/D
const imgFrom=(id,mime)=>new Promise(res=>{const finish=(image)=>{window.DTHULoad.step('hình ảnh '+id,!image);res(image)};const url=ASSET[id];if(!url)return finish(null);const i=new Image();i.onload=()=>finish(i);i.onerror=()=>finish(null);i.src=url[0]==='#'?'data:'+mime+';base64,'+b64Of(url):url});
const LOGO_ALPHA=await imgFrom('logoalpha','image/png');
const LOGO_YOUTH=await imgFrom('logoyouth','image/jpeg'),LOGO_HSV=await imgFrom('logohsv','image/png');   // dùng cho tủ đồ (áo Đoàn / áo Hội)
const LOGO_YOUTH_DTHU=await imgFrom('logoyouthdthu','image/png');   // cụm logo Trường + "Tuổi trẻ Trường ĐH Đồng Tháp" (PNG gốc 1920×1080) – áo Đoàn, cập nhật 21/11/2026
const CERT_IMG=await imgFrom('giaykhenimg','image/jpeg');            // nền giấy khen (Giấy khen.svg, đã bỏ chữ "Tên" để điền tên người chơi)
// bộ đường đi (gói Duong_Di_DThU_ThreeJS): nhựa đường, atlas vạch sơn, gạch lát lối bộ hoa văn vòng tròn + bản độ nổi (đã thu nhỏ để nhúng)
const ROAD_STYLE=(()=>{try{return new URLSearchParams(location.search).get('road')||'vien'}catch(e){return 'vien'}})();   // 'vien' (bó vỉa) | 'pbr' (sạch)
const RD={asphalt:await imgFrom('rdasphalt','image/jpeg'),paint:await imgFrom('rdpaint','image/png'),tile:await imgFrom('rdtile','image/jpeg'),tileh:await imgFrom('rdtileh','image/jpeg'),
  // bộ ảnh PBR mặt đường từ DThU_Campus.blend (phủ cả tấm mặt đường 539×316 m): màu nhựa + viền bó vỉa, độ gồ ghề, độ nhám
  // gói Campus_Road (Blender): ảnh màu đường 4096×2400 (bản "có viền" bó vỉa, hoặc ?road=pbr bản sạch) + mặt nạ hình đường + normal/độ nhám nhựa
  alb:await imgFrom(ROAD_STYLE==='pbr'?'roadpbr':'roadvien','image/jpeg'),mask:await imgFrom('roadmask','image/png'),nor:await imgFrom('asphaltnor','image/jpeg'),rou:await imgFrom('asphaltrou','image/jpeg')};
await new Promise(requestAnimationFrame);
await new Promise(requestAnimationFrame); // Paint the 95% state before synchronous scene construction.
const FF='"Be Vietnam Pro","Segoe UI",Roboto,Arial,sans-serif';
try{await new Promise(r=>{const l=document.querySelector('link[href*="fonts.googleapis"]');if(!l||l.sheet)r();else{l.onload=l.onerror=r;setTimeout(r,2500)}});
  await Promise.all([document.fonts.load('700 40px "Be Vietnam Pro"'),document.fonts.load('800 60px "Be Vietnam Pro"')])}catch(e){}
// logo chính thức của trường (nhúng sẵn trong file)
const LOGO_IMG=LOGO_ALPHA; // dùng ảnh logo đã tải, không phụ thuộc phần tử loading
const drawLogo=(k,x,y,r)=>{k.save();k.fillStyle='#fff';k.beginPath();k.arc(x,y,r,0,7);k.fill();if(LOGO_IMG)k.drawImage(LOGO_IMG,x-r,y-r,2*r,2*r);k.restore()};
const logoTex=(()=>{const c=document.createElement('canvas');c.width=c.height=512;drawLogo(c.getContext('2d'),256,256,255);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t})();

const S=3.8, X=px=>(px-1024)/S, Z=py=>(py-600)/S, R=Math.PI/180; // ~3,8px bản đồ = 1m (suy ra từ diện tích Khát Vọng 900 m² và GĐ1 447 m²)
const renderer=new THREE.WebGLRenderer({antialias:!MOBILE});
renderer.setPixelRatio(Math.min(devicePixelRatio,MOBILE?1:2));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene();renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.85;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const sky=new Sky();sky.scale.setScalar(3200);scene.add(sky);
{const u=sky.material.uniforms;u.turbidity.value=4;u.rayleigh.value=1.6;u.mieCoefficient.value=.004;u.mieDirectionalG.value=.8;u.sunPosition.value.set(200,360,250).normalize()}
scene.fog=new THREE.Fog(0xcfe0ee,500,2000);
const camera=new THREE.PerspectiveCamera(40,innerWidth/innerHeight,1,4000);
const adjustFov=cinematicCamera(camera);
const controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.49;controls.minDistance=15;controls.maxDistance=1300;controls.autoRotateSpeed=.8;
scene.add(new THREE.HemisphereLight(0xdcecff,0x6a8a4a,1.2));
const sun=new THREE.DirectionalLight(0xfff2da,2.4);sun.position.set(200,360,250);sun.castShadow=true;
sun.shadow.mapSize.set(MOBILE?1024:4096,MOBILE?1024:4096);Object.assign(sun.shadow.camera,{left:-340,right:340,top:340,bottom:-340,near:10,far:1200});sun.shadow.bias=-0.00012;sun.shadow.normalBias=.025;sun.shadow.radius=2;scene.add(sun);

const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.85,...o});
const mc={};const MC=c=>mc[c]||(mc[c]=M(c));
function mesh(geo,mat,x,y,z,p=scene,sh=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=sh;p.add(m);return m}
const box=(w,h,d,x,y,z,c,p)=>mesh(new THREE.BoxGeometry(w,h,d),typeof c==='number'?MC(c):c,x,y,z,p);

// nền cỏ
const gr=mesh(new THREE.PlaneGeometry(3200,3200),grassMat(),0,0,0,scene);gr.rotation.x=-Math.PI/2;gr.castShadow=false;
// mặt đất chân trời (theo DThU_Campus.blend: Ground_Horizon): vành cỏ rất rộng thấp hơn mặt đất → thu nhỏ bản đồ không thấy mép, sương mù hoà dần ra chân trời
{const hz=new THREE.Mesh(new THREE.RingGeometry(1500,30000,64,1),new THREE.MeshLambertMaterial({color:0x5c8a3e}));hz.rotation.x=-Math.PI/2;hz.position.y=-.3;hz.userData.noGround=1;scene.add(hz)}
// mặt phẳng theo toạ độ bản đồ (px)
function flat(x,y,w,h,a,c,yy=.06){const m=box(w/S,.12,h/S,X(x),yy,Z(y),c);m.rotation.y=-a*R;m.castShadow=false;return m}
const ROADS=[],RFLAT=[];   // các đoạn road() và tấm phẳng mặt đường / vỉa hè – applyRoadKit() phủ vật liệu bộ đường + vạch sơn
function road(x1,y1,x2,y2,w,c=0x2f3034){const m=flat((x1+x2)/2,(y1+y2)/2,Math.hypot(x2-x1,y2-y1)+w*1.7,w*1.7,Math.atan2(y2-y1,x2-x1)/R,c);ROADS.push({x1,y1,x2,y2,w,m});return m}
const rflat=(kind,m,o)=>{RFLAT.push({kind,m,...(o||{})});return m};   // kind: 'asphalt' | 'tile'
// ===== Bộ đường đi DThU (gói Duong_Di_DThU_ThreeJS, cập nhật 21/11/2026) =====
// Đường xe (road() rộng ≥ 10 px sơ đồ ≈ 4,5 m, sân Cổng A, đường Phạm Hữu Lầu): nhựa đường + vạch vàng đứt giữa đường + vạch trắng hai mép
// (vạch tự ngắt ở chỗ giao với đường khác/sân), vạch qua đường trước Cổng A. Lối đi bộ (road() ≤ 9 px) và vỉa hè: gạch lát vòng tròn 0,4 m,
// vỉa hè Phạm Hữu Lầu có bó vỉa. Vạch sơn lấy từng vùng atlas bằng UV (không cắt ảnh), gom vào InstancedMesh cho nhẹ.
function applyRoadKit(){if(!RD.asphalt)return;
  const base=(img,srgb)=>{const t=new THREE.Texture(img);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
  const TA=base(RD.asphalt,1),TT=RD.tile?base(RD.tile,1):null,TH=RD.tileh?base(RD.tileh,0):null;
  const rep=(t,u,v)=>{const c=t.clone();c.repeat.set(u,v);c.needsUpdate=true;return c};            // clone dùng chung ảnh (1 lần tải lên GPU)
  const dim=m=>{const p=m.geometry.parameters;return [p.width,p.depth]};
  // chống nhấp nháy (z-fighting) ở chỗ các tấm mặt đường chồng nhau cùng độ cao: mỗi tấm 1 mức polygonOffset riêng → thứ tự vẽ cố định
  let po=0;const ofs=m=>{po++;m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-2*po;return m};
  const asph=(m,tint=0xc9cdd0)=>{const[w,d]=dim(m);m.material=ofs(new THREE.MeshStandardMaterial({map:rep(TA,w/7,d/7),color:tint,roughness:.9}))};
  const tile=m=>{if(!TT)return;const[w,d]=dim(m);m.material=ofs(new THREE.MeshStandardMaterial({map:rep(TT,w/.4,d/.4),bumpMap:TH?rep(TH,w/.4,d/.4):null,bumpScale:.8,color:0xf6f2e9,roughness:.94}))};
  // đoạn đường: tâm, hướng, dài, rộng (m); veh = đường xe
  const segs=ROADS.map(r=>{const ax=X(r.x1),az=Z(r.y1),bx=X(r.x2),bz=Z(r.y2),L=Math.hypot(bx-ax,bz-az),W=r.w*1.7/S;
    return {...r,ax,az,ux:(bx-ax)/L,uz:(bz-az)/L,L,W,veh:r.w>=10}});
  // lối nhánh hẹp trong trường: cùng mặt nhựa (không lát gạch xám – theo yêu cầu), không kẻ vạch; đường rộng vẽ sau → nằm trên ở chỗ giao
  segs.filter(s=>!s.veh).forEach(s=>tile(s.m));segs.filter(s=>s.veh).forEach(s=>asph(s.m));
  RFLAT.forEach(f=>f.kind==='tile'?tile(f.m):asph(f.m,f.tint));
  // Separate masks keep vehicle asphalt and pedestrian paving visually distinct.
  const makeMask=()=>{const c=document.createElement('canvas');c.width=2048;c.height=1200;return c};
  const roadCanvas=makeMask(), walkCanvas=makeMask();
  const rc=roadCanvas.getContext('2d'),wc=walkCanvas.getContext('2d');
  for(const k of [rc,wc]){k.fillStyle='#fff';k.strokeStyle='#fff';k.lineCap='round';k.lineJoin='round'}
  for(const r of ROADS){const k=r.w>=10?rc:wc;k.lineWidth=r.w*1.7;k.beginPath();k.moveTo(r.x1,r.y1);k.lineTo(r.x2,r.y2);k.stroke();r.m.visible=false}
  for(const f of RFLAT){if(f.kind!=='asphalt')continue;const m=f.m,[w,d]=dim(m);
    rc.save();rc.translate(m.position.x*S+1024,m.position.z*S+600);rc.rotate(-m.rotation.y);rc.fillRect(-w*S/2,-d*S/2,w*S,d*S);rc.restore();m.visible=false}
  // Smooth the outline of the union, including acute, overlapping junctions.
  const smooth=makeMask(),sc=smooth.getContext('2d');sc.filter='blur(1px)';sc.drawImage(roadCanvas,0,0);rc.clearRect(0,0,2048,1200);rc.drawImage(smooth,0,0);
  // Cut paths at the edge of the vehicle surface instead of painting over it.
  wc.globalCompositeOperation='destination-out';wc.drawImage(roadCanvas,0,0);wc.globalCompositeOperation='source-over';
  const roadMask=rc.getImageData(0,0,2048,1200).data,walkMask=wc.getImageData(0,0,2048,1200).data;
  const onRoad=(x,z)=>{const px=Math.round(x*S+1024),py=Math.round(z*S+600);return px>=0&&px<2048&&py>=0&&py<1200&&roadMask[(py*2048+px)*4+3]>180&&walkMask[(py*2048+px)*4+3]<128};
  const surface=(canvas,context,image,name,y,tint)=>{
    // đường xe chạy: bộ ảnh Campus_Road (Blender, giống vật liệu "DThU Asphalt PBR"): ảnh màu phủ cả mặt phẳng 539×316 m,
    // hình đường lấy từ mặt nạ của chính bộ ảnh (bó vỉa khớp mép), normal nhựa cường độ .45 + ảnh độ nhám
    if(name==='DThU_Vehicle_Roads'&&RD.alb&&RD.nor&&RD.rou){
      const T=(img,srgb)=>{if(MOBILE&&img&&img.width>2048){const c=document.createElement("canvas");c.width=img.width/2;c.height=img.height/2;c.getContext("2d").drawImage(img,0,0,c.width,c.height);img=c}const t=new THREE.Texture(img);t.flipY=false;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};   // ảnh Blender: mép trên = phía nam (đường Phạm Hữu Lầu)
      let am;if(RD.mask)am=T(RD.mask);else{const mk=document.createElement('canvas');mk.width=2048;mk.height=1200;const k=mk.getContext('2d');k.fillStyle='#000';k.fillRect(0,0,2048,1200);k.drawImage(canvas,0,0);am=new THREE.CanvasTexture(mk)}
      const surf=new THREE.Mesh(new THREE.PlaneGeometry(2048/S,1200/S),new THREE.MeshStandardMaterial({map:T(RD.alb,true),normalMap:T(RD.nor),normalScale:new THREE.Vector2(.45,.45),roughnessMap:T(RD.rou),roughness:1,
        color:new THREE.Color(1.18,1.19,1.2),alphaMap:am,transparent:false,alphaTest:.5,depthWrite:true}));   // cắt theo alphaTest → mép gọn; sáng nhẹ cho hợp ánh sáng trong game
      surf.rotation.x=-Math.PI/2;surf.position.y=y;surf.receiveShadow=true;surf.name=name;surf.userData.noGround=1;scene.add(surf);return}
    context.globalCompositeOperation='source-in';context.fillStyle=tint;context.fillRect(0,0,2048,1200);
    if(image){const grain=document.createElement('canvas');grain.width=grain.height=64;grain.getContext('2d').drawImage(image,0,0,64,64);context.globalCompositeOperation='source-atop';context.globalAlpha=name==='DThU_Vehicle_Roads'?.10:.4;context.fillStyle=context.createPattern(grain,'repeat');context.fillRect(0,0,2048,1200)}
    context.globalAlpha=1;context.globalCompositeOperation='source-over';const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
    const surface=new THREE.Mesh(new THREE.PlaneGeometry(2048/S,1200/S),new THREE.MeshStandardMaterial({map:tex,transparent:true,alphaTest:.5,roughness:.95,depthWrite:true}));surface.rotation.x=-Math.PI/2;surface.position.y=y;surface.receiveShadow=true;surface.name=name;surface.userData.noGround=1;scene.add(surface)};
  surface(roadCanvas,rc,RD.asphalt,'DThU_Vehicle_Roads',.121,'#42494a');
  surface(walkCanvas,wc,RD.tile,'DThU_Pedestrian_Paving',.155,'#d0c9b9');

  // vùng không vẽ vạch: thân các đường xe khác (đã nối dài như mesh) + sân lát nhựa
  const inSeg=(s,x,z,pad=0)=>{const dx=x-s.ax,dz=z-s.az,a=dx*s.ux+dz*s.uz,c=-dx*s.uz+dz*s.ux;return a>-s.W*.85-pad&&a<s.L+s.W*.85+pad&&Math.abs(c)<s.W/2+pad};
  const inFlat=(m,x,z,pad=0)=>{const[w,d]=dim(m),dx=x-m.position.x,dz=z-m.position.z,a=m.rotation.y,c=Math.cos(a),sn=Math.sin(a),u=dx*c-dz*sn,v=dx*sn+dz*c;return Math.abs(u)<w/2+pad&&Math.abs(v)<d/2+pad};
  const plazas=RFLAT.filter(f=>f.kind==='asphalt'&&!f.street).map(f=>f.m),street=RFLAT.find(f=>f.street);
  const blockedAt=(self,x,z,pad)=>segs.some(o=>o!==self&&o.veh&&inSeg(o,x,z,pad))||plazas.some(m=>inFlat(m,x,z,pad));
  // đường Phạm Hữu Lầu: coi như 1 đoạn thẳng dọc trục X
  const vsegs=segs.filter(s=>s.veh);
  if(street){const m=street.m,[w,d]=dim(m);vsegs.push({ax:m.position.x-w/2,az:m.position.z,ux:1,uz:0,L:w,W:d,veh:true,street:true})}
  // tấm vạch đơn vị: dài theo Z cục bộ, rộng theo X; UV lấy 1 vùng atlas (rot: trục dài atlas nằm ngang)
  const AW=1254,REG={yellowDash:[298,51,331,214],whiteLine:[932,51,950,611],crosswalk:[57,711,572,1209],stopLine:[665,910,1217,977]};
  const unit=(name,rot)=>{const[x0,y0,x1,y1]=REG[name],u0=x0/AW,u1=x1/AW,v0=1-y1/AW,v1=1-y0/AW,g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);
    const uv=g.attributes.uv;for(let i=0;i<uv.count;i++){let u=uv.getX(i),v=uv.getY(i);if(rot)[u,v]=[v,1-u];uv.setXY(i,u0+(u1-u0)*u,v0+(v1-v0)*v)}return g};   // sau rotateX: v của tấm chạy theo −Z
  const pm=new THREE.MeshStandardMaterial({map:base(RD.paint,1),transparent:true,alphaTest:.08,depthWrite:false,roughness:.86,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2*po-20});   // vạch sơn luôn trên mọi tấm mặt đường
  pm.map.wrapS=pm.map.wrapT=THREE.ClampToEdgeWrapping;
  const L={yellowDash:[],whiteLine:[],crosswalk:[]},o3=new THREE.Object3D(),Y=.128;
  const add=(name,x,z,ang,wid,len)=>{o3.position.set(x,Y,z);o3.rotation.set(0,ang,0);o3.scale.set(wid,1,len);o3.updateMatrix();L[name].push(o3.matrix.clone())};
  for(const s of vsegs){const ang=Math.atan2(s.ux,s.uz),nx=s.uz,nz=-s.ux,P=(a,c)=>[s.ax+s.ux*a+nx*c,s.az+s.uz*a+nz*c];
    // vạch vàng đứt: dài 1,4 m, chu kỳ 2,7 m
    for(let a=1;a<s.L-1;a+=2.7){const[mx,mz]=P(a+.7,0);if((!s.street&&blockedAt(s,mx,mz,1))||!onRoad(mx,mz)||!onRoad(...P(a,0))||!onRoad(...P(a+1.4,0)))continue;add('yellowDash',mx,mz,ang,.14,1.4)}
  }
  // (đã bỏ vạch qua đường trước Cổng A theo yêu cầu 21/11/2026)
  const grp=new THREE.Group();grp.name='roadPaint';grp.userData.noGround=1;
  for(const[name,ms]of Object.entries(L)){if(!ms.length)continue;const im=new THREE.InstancedMesh(unit(name,name==='crosswalk'),pm,ms.length);ms.forEach((mt,i)=>im.setMatrixAt(i,mt));im.renderOrder=1;im.receiveShadow=true;grp.add(im)}
  scene.add(grp);
  // bó vỉa dọc hai mép đường Phạm Hữu Lầu (cao ~0,2 m)
  const cm=new THREE.MeshStandardMaterial({color:0xaaa99c,roughness:.9});
  RFLAT.filter(f=>f.curb).forEach(f=>{const[w]=dim(f.m),z=Z(f.curb),b=new THREE.Mesh(new THREE.BoxGeometry(w,.2,.16),cm);b.position.set(f.m.position.x,.1,z+(f.curb<1000?-.08:.08));b.receiveShadow=true;scene.add(b)})}

// nhãn
// va chạm: khối chữ nhật xoay trên mặt phẳng (nhân vật, NPC, lọc cây, đèn)
const colliders=[];
// ===== Sàn / bậc / dốc đi lên được: hộp cục bộ trong nhóm g (xoay quanh Y); mặt cao y0 (phẳng) hoặc y0→y1 dọc trục cục bộ ax (từ −h tới +h) =====
const WALKS=[],STEP_UP=.45,LIFTS=[],INTERIORS=[];   // INTERIORS: nội thất các tòa {g,x,z,r} – chỉ hiện khi camera ở gần   // LIFTS: thang máy các tòa {name,hp,stops:[[tên,lx,lz,y,hướng,camNgoài]],near(u,v,y)}
const CAMG=new Set();   // nhóm công trình đi vào được → camera không xuyên tường/cột của chúng
function gXZ(g,lx,lz){CAMG.add(g);const a=g.rotation.y,c=Math.cos(a),s=Math.sin(a);return [g.position.x+lx*c+lz*s,g.position.z-lx*s+lz*c,a]}
// camera Khám phá: nếu tường/cột chắn giữa nhân vật và camera thì kéo camera lại gần (chỉ khi vẽ; khung sau trả lại vị trí cũ cho OrbitControls)
const CAMC={ray:new THREE.Raycaster(),d:new THREE.Vector3(),saved:new THREE.Vector3(),has:false,list:null};
function camRestore(){if(CAMC.has){camera.position.copy(CAMC.saved);CAMC.has=false}}
function camClip(){if(walk!==true)return;const t=controls.target;
  if(!CAMC.list||CAMC.n!==pickables.length){CAMC.n=pickables.length;const seen=new Set(),L=[];[...CAMG,...pickables].forEach(g=>{if(!g||!g.isObject3D||seen.has(g))return;seen.add(g);const m=[];g.traverse(o=>{if(o.isMesh&&!o.isSprite&&o.visible!==false)m.push(o)});if(m.length){g.updateMatrixWorld(true);L.push({g,m,box:new THREE.Box3().setFromObject(g)})}});CAMC.list=L}
  const d=CAMC.d.copy(camera.position).sub(t),len=d.length();if(len<.7)return;d.divideScalar(len);
  CAMC.ray.set(t,d);CAMC.ray.far=len;const near=CAMC.near||(CAMC.near=[]);near.length=0;   // [perf] chỉ dò mesh của công trình mà tia camera đi qua hộp bao
  for(const e of CAMC.list){const hb=CAMC.ray.ray.intersectBox(e.box,CAMC.hp||(CAMC.hp=new THREE.Vector3()));if(hb&&hb.distanceTo(t)<=len||e.box.containsPoint(t))for(const m of e.m)near.push(m)}if(!near.length)return;
  const h=CAMC.ray.intersectObjects(near,false)[0];
  if(h){CAMC.saved.copy(camera.position);CAMC.has=true;const k=Math.max(.6,h.distance-.35);camera.position.copy(t).addScaledVector(d,k);if(k<1.8)camera.position.y+=(1.8-k)*1.1}}   // quá gần: nâng camera lên nhìn qua đầu, không chui vào người/xe
function addWalk(g,lx,lz,hw,hd,y0,y1,ax){const[x,z,a]=gXZ(g,lx,lz);WALKS.push({x,z,a,hw,hd,y0,y1:y1===undefined?y0:y1,ax:ax||'z',R:Math.hypot(hw,hd)})}
// vật cản theo nhóm g. o.top: bệ cao – người chơi đứng ở độ cao ≥ top−1 bậc thì đi qua; o.lo/o.hi: chỉ chặn khi chân người chơi ở tầng đó;
// o.npc: chỉ chặn NPC (vd. khối bậc cấp, để NPC không đi xuyên bậc)
function addCol(g,lx,lz,hw,hd,o){const[x,z,a]=gXZ(g,lx,lz);const c={x,z,hw,hd,r:a,...(o||{})};colliders.push(c);return c}
// sàn tròn (tháp A1) + vòng vật cản tròn ghép từ n đoạn tiếp tuyến; gap: chừa cửa quanh hướng +z (rad)
function addWalkC(x,z,r,y){WALKS.push({x,z,a:0,hw:r,hd:r,y0:y,y1:y,ax:'z',R:r+.1,cr:r})}
function ringCol(x,z,r,n,o,gap){for(let k=0;k<n;k++){const t=(k+.5)/n*Math.PI*2,tt=Math.atan2(Math.sin(t),Math.cos(t));if(gap&&Math.abs(tt)<gap)continue;
  colliders.push({x:x+r*Math.sin(t),z:z+r*Math.cos(t),hw:r*Math.tan(Math.PI/n)+.05,hd:.1,r:t,...(o||{})})}}
function walkH(w,x,z){const dx=x-w.x,dz=z-w.z;if(dx*dx+dz*dz>w.R*w.R)return null;if(w.cr)return dx*dx+dz*dz<=(w.cr+.06)**2?w.y0:null;const c=Math.cos(w.a),s=Math.sin(w.a),u=dx*c-dz*s,v=dx*s+dz*c;
  if(Math.abs(u)>w.hw+.06||Math.abs(v)>w.hd+.06)return null;if(w.y1===w.y0)return w.y0;   // chồng mép 6 cm: không rơi qua đường nối giữa 2 mặt sàn
  const t=Math.min(1,Math.max(0,w.ax==='x'?(u+w.hw)/(2*w.hw):(v+w.hd)/(2*w.hd)));return w.y0+(w.y1-w.y0)*t}
function pushOut(c,x,z,r){const ct=Math.cos(c.r),st=Math.sin(c.r),dx=x-c.x,dz=z-c.z,lx=dx*ct-dz*st,lz=dx*st+dz*ct;
  const qx=Math.max(-c.hw,Math.min(c.hw,lx)),qz=Math.max(-c.hd,Math.min(c.hd,lz)),ex=lx-qx,ez=lz-qz,d2=ex*ex+ez*ez;
  const inside=Math.abs(lx)<c.hw&&Math.abs(lz)<c.hd;if(d2>=r*r&&!inside)return null;
  let nx,nz,pen;
  if(!inside&&d2>1e-10){const d=Math.sqrt(d2);nx=ex/d;nz=ez/d;pen=r-d}
  else{const a=c.hw-Math.abs(lx),b=c.hd-Math.abs(lz);if(a<b){nx=Math.sign(lx)||1;nz=0;pen=a+r}else{nx=0;nz=Math.sign(lz)||1;pen=b+r}}
  return[(nx*ct+nz*st)*pen,(-nx*st+nz*ct)*pen]}
const blocked=(x,z,r)=>colliders.some(c=>pushOut(c,x,z,r));
// [perf] lưới ô 8 m chứa vật cản (vật cản tĩnh; dựng lại khi số vật cản đổi) → NPC/xe đạp chỉ xét vật cản gần thay vì toàn bộ ~1500 cái
const CG={n:-1,cs:8,m:new Map(),e:[]};
function colNear(x,z){if(CG.n!==colliders.length){CG.n=colliders.length;CG.m.clear();for(const c of colliders){const R=Math.hypot(c.hw,c.hd)+1.5,i0=Math.floor((c.x-R)/CG.cs),i1=Math.floor((c.x+R)/CG.cs),j0=Math.floor((c.z-R)/CG.cs),j1=Math.floor((c.z+R)/CG.cs);
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const k=i*100003+j;let a=CG.m.get(k);if(!a)CG.m.set(k,a=[]);a.push(c)}}}
  return CG.m.get(Math.floor(x/CG.cs)*100003+Math.floor(z/CG.cs))||CG.e}
// Procedural Three.js turf: muted variation and fine relief without extra geometry.
function grassMat(){const c=document.createElement('canvas');c.width=c.height=512;const k=c.getContext('2d');
 k.fillStyle='#7fb45d';k.fillRect(0,0,512,512);
 for(let i=0;i<220;i++){const x=Math.random()*512,y=Math.random()*512,r=9+Math.random()*36;
  const g=k.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,i%2?'rgba(47,91,36,.075)':'rgba(178,185,96,.065)');g.addColorStop(1,'rgba(80,120,60,0)');k.fillStyle=g;k.fillRect(x-r,y-r,r*2,r*2)}
 for(let i=0;i<11000;i++){k.strokeStyle=i%3?'rgba(42,77,35,.16)':'rgba(191,189,118,.14)';k.lineWidth=.7;k.beginPath();const x=Math.random()*512,y=Math.random()*512;k.moveTo(x,y);k.lineTo(x+Math.random()*2-1,y-1-Math.random()*4);k.stroke()}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(400,400);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 return new THREE.MeshStandardMaterial({map:t,roughness:1,bumpMap:t,bumpScale:.055})}
const labels=new THREE.Group();scene.add(labels);
function lbl(t,x,y,z,sc=1){const c=document.createElement('canvas');const big=t.length>7;c.width=big?640:256;c.height=96;
  const k=c.getContext('2d');k.font=`700 ${big?40:56}px ${FF}`;k.textAlign='center';k.textBaseline='middle';
  k.lineWidth=9;k.strokeStyle='#0b1b33';k.strokeText(t,c.width/2,50,c.width-16);k.fillStyle='#fff';k.fillText(t,c.width/2,50,c.width-16);
  const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,transparent:true,depthTest:false}));
  s.scale.set(c.width/21*sc,c.height/21*sc,1);s.position.set(x,y,z);s.renderOrder=10;
  // T04: lưu kích thước gốc để bộ quản lý nhãn clamp cỡ chữ, ưu tiên, che khuất, tránh chồng
  s.userData.lab={t,ar:c.width/c.height,wf:Math.min(1,(k.measureText(t).width+20)/c.width),sc,op:1,occ:false};labels.add(s)}

// kết cấu mặt đứng (1 nhịp 4m x 1 tầng)
const bc=document.createElement('canvas');bc.width=bc.height=512;
{const k=bc.getContext('2d');k.fillStyle='#f4f3eb';k.fillRect(0,0,512,512);
 // Fine plaster variation and a shaded recess around each window.
 for(let i=0;i<1400;i++){let x=Math.random()*512,y=Math.random()*512;k.fillStyle=i%2?'rgba(111,105,91,.018)':'rgba(255,255,255,.035)';k.fillRect(x,y,1.2,1.2)}
 k.fillStyle='#c2c3be';k.fillRect(92,126,328,252);k.fillStyle='#526572';k.fillRect(100,134,312,238);
 let g=k.createLinearGradient(0,134,0,372);g.addColorStop(0,'#708d9b');g.addColorStop(.36,'#49697a');g.addColorStop(1,'#243c50');k.fillStyle=g;k.fillRect(107,141,298,224);
 k.fillStyle='rgba(225,239,240,.18)';k.beginPath();k.moveTo(112,146);k.lineTo(202,146);k.lineTo(120,361);k.lineTo(109,361);k.closePath();k.fill();
 k.fillStyle='#e3e4de';k.fillRect(250,136,10,235);k.fillRect(101,247,310,5);k.fillStyle='#bdc1ba';k.fillRect(80,374,352,15);k.fillStyle='#f4f3ea';k.fillRect(80,370,352,5);
 k.fillStyle='rgba(89,88,77,.08)';k.fillRect(0,473,512,5);k.fillStyle='#d6d6cd';k.fillRect(0,478,512,34)}
const bt=new THREE.CanvasTexture(bc);bt.colorSpace=THREE.SRGBColorSpace;bt.anisotropy=8;
// bản đồ phát sáng cửa sổ ban đêm: 8x8 ô, ô sáng ngẫu nhiên, màu ấm/lạnh khác nhau
const ec=document.createElement('canvas');ec.width=ec.height=512;
{const k=ec.getContext('2d');k.fillStyle='#000';k.fillRect(0,0,512,512);
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){if(Math.random()<.42)continue;const w=Math.random();k.fillStyle=w<.6?'#ffd9a0':w<.85?'#fff4dc':'#cfe6ff';k.globalAlpha=.55+Math.random()*.45;k.fillRect(i*64+13,j*64+17,38,29)}}
const et=new THREE.CanvasTexture(ec);et.colorSpace=THREE.SRGBColorSpace;
const winMats=[];
const fc={};const fac=(rx,ry,tn=0xffffff)=>{const k=rx+'_'+ry+'_'+tn;if(!fc[k]){const t=bt.clone();t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.needsUpdate=true;
  const e=et.clone();e.wrapS=e.wrapT=THREE.RepeatWrapping;e.repeat.set(rx/8,ry/8);e.offset.set(Math.random(),Math.random());e.needsUpdate=true;
  fc[k]=M(tn,{map:t,emissiveMap:e,emissive:0xffffff,emissiveIntensity:0});winMats.push(fc[k])}return fc[k]};
// ===== danh mục công trình (bấm để xem) =====
const REG=[],pickables=[];let lampMat=null,glowPts=null,poolLight=null,FLOOD=null;
const CAT={hoc:['Khu học tập','#3d7be0'],tt:['Trung tâm & dịch vụ','#39b8e8'],bieu:['Công trình biểu tượng','#f2c21a'],tt2:['Thể thao','#e8681e'],cong:['Cổng & giao thông','#9aa3ad'],khac:['Khác','#6fbf73']};
const INFO={
 'NHÀ KHÁT VỌNG':{cat:'bieu',d:'Tòa nhà cao nhất khuôn viên (H3), mặt đứng trắng với lô gia, biển hiệu đỏ “ĐẠI HỌC ĐỒNG THÁP” và logo tròn trên tháp.',f:['9 tầng · cao 40,6 m','Diện tích xây dựng ≈ 900 m²','Tổng diện tích sàn ≈ 7.890 m²','2 thang bộ, 5 thang máy'],ok:1},
 'A7 – Trường Sư phạm':{cat:'hoc',d:'Trụ sở Trường Sư phạm (School of Education) – đơn vị nòng cốt đào tạo giáo viên của DThU. Nhà 2 tầng, hành lang cột trắng, mái ngói cam.',f:['SP Toán – Tin · SP KHTN · SP KHXH','GD Tiểu học – Mầm non','GD Thể chất – SP Nghệ thuật','GD Chính trị và QLGD'],ok:1},
 'TT Ngoại ngữ - Tin học':{cat:'tt',d:'Trung tâm Ngoại ngữ – Tin học (FLiC): mặt tiền 4 khoang cửa kính xanh có cửa kéo, bảng tên xanh, bảng Trung tâm tiếng Trung – khảo thí HSK, standee chiêu sinh ngoại ngữ, CNTT và VSTEP; mặt sau và đầu hồi là tranh tường quay ra đường chạy. Đi bộ tới trước mặt tiền để mở bảng: website, đăng kí học, tra cứu điểm, đăng kí thi VSTEP / HSK / Tin học, danh sách lớp.',f:['1 tầng','Đào tạo: Tiếng Anh, Tiếng Trung, HSK, Tiếng Pháp, Tin học cơ bản','Khảo thí: VSTEP, HSK, Ứng dụng CNTT cơ bản','nnth.dthu.edu.vn'],ok:1},
 'Cổng A (cổng chính)':{cat:'cong',d:'Cổng chính trên đường Phạm Hữu Lầu: trụ xanh giữa có logo, hai cánh mái trắng cong, hai nhà bảo vệ hoa văn.',f:['Số 783 Phạm Hữu Lầu','Chữ vàng “ĐẠI HỌC ĐỒNG THÁP”'],ok:1},
 'Sân bóng đá 11 người':{cat:'tt2',d:'Sân cỏ nhân tạo 11 người có khán đài mái xanh ngọc, phòng chức năng, hệ thống đèn pha.',f:['Cỏ nhân tạo','Khán đài có mái che','7 cột đèn pha'],ok:1},
 'Hồ bơi':{cat:'tt2',d:'Nhà hồ bơi phía tây khuôn viên: khung thép, vách kính có ô cửa hất, mái vòm xanh ngọc; đối diện là hồ bơi nhỏ ngoài trời qua sân lát gạch. Lối vào từ cổng Nha khoa Phương Thành.',f:['Hồ chính 25 m (trong nhà)','Hồ nhỏ ngoài trời','Hình khối nhà hồ bơi dựng theo ảnh tham chiếu (ước dựng)'],ok:1},
 'Nha khoa Phương Thành':{cat:'tt',d:'Nha khoa Phương Thành: nhà 1 tầng vách kính, dải biển vàng có tên, tranh tường rừng nhiệt đới, bồn hoa dọc mặt kính. Có cổng riêng ra đường Phạm Hữu Lầu, cạnh Trung tâm Ngoại ngữ – Tin học; phía sau là nhà hồ bơi.',f:['Implant · Răng sứ · Niềng răng (theo bảng hiệu)','Dựng theo ảnh tham chiếu (ảnh tái dựng AI, cần đối chiếu thực tế)']},
 'Nhà tắm – vệ sinh':{cat:'tt2',d:'Dãy nhà tắm – vệ sinh phục vụ khu hồ bơi, nằm sát hàng rào phía tây (vị trí theo bản phác của người dùng; hình khối ước dựng).'},
 'Tòa văn phòng':{cat:'khac',d:'Tòa văn phòng 2 tầng phía bắc khu hồ bơi (vị trí theo bản phác của người dùng; hình khối ước dựng, chưa xác minh chức năng cụ thể).'},
 'Cổng Nha khoa':{cat:'cong',d:'Cổng riêng của Nha khoa Phương Thành trên đường Phạm Hữu Lầu, cạnh Trung tâm Ngoại ngữ – Tin học: khung nâu sẫm, bảng hiệu “Nha khoa Phương Thành – Implant, Răng sứ, Niềng răng”; dọc hàng rào có tường bảng hiệu dài.'},
 'H1':{cat:'bieu',d:'Tòa H1 mái vòm, mặt kính xanh, chữ “ĐẠI HỌC ĐỒNG THÁP” trên mặt đứng.'},
 'GĐ1':{cat:'bieu',d:'Giảng đường GĐ1.',f:['Diện tích bảng dịch vụ: 447 m²; loại diện tích cần xác minh'],ok:1},
 'A1':{cat:'hoc',d:'Dãy A1 hướng ra sân Cổng A, cạnh tháp kính tròn và biển “TRƯỜNG ĐẠI HỌC ĐỒNG THÁP”.'},
 'TT Học liệu':{cat:'tt',d:'Trung tâm Học liệu (thư viện).'},
 'Sân FUSAL':{cat:'tt2',d:'Nhà thi đấu / sân futsal trong nhà.'},
 'Sân thể thao':{cat:'tt2',d:'Cụm sân thể thao ngoài trời mặt cam theo sơ đồ chỉ dẫn.'},
 'P.TH Ô tô':{cat:'hoc',d:'Phòng thực hành Ô tô – Khoa Công nghệ và Kỹ thuật.'},'P.TH Xây dựng':{cat:'hoc',d:'Phòng thực hành Xây dựng – Khoa Công nghệ và Kỹ thuật.'},
 'Hồ Con Rùa':{cat:'bieu',d:'Hồ tròn có tượng rùa xanh đội bia đá mang logo trường ở bệ giữa; quanh hồ là các tượng rồng men xanh phun nước, viền đá granite và dải sỏi, lối đi lát đá dẫn vào bệ.',f:['Dựng theo bộ ảnh tham chiếu (ảnh tái dựng AI, cần đối chiếu thực tế)']},
 'B5':{cat:'tt',d:'Căn tin (theo chú giải màu trên sơ đồ chỉ dẫn).'},'B6':{cat:'tt',d:'Căn tin (theo chú giải màu trên sơ đồ chỉ dẫn: cùng màu với B5).'},
 'Khu nông - thủy sản':{cat:'hoc',d:'Nhà lưới, nhà vòm thực hành nông nghiệp – thủy sản (Khoa Nông nghiệp, Tài nguyên và Môi trường).'},
};
function reg(n,obj,x,z,h,cat){const i=INFO[n]||{};const r={n,obj,x,z,h,cat:i.cat||cat||(/^[ABCT]\d|^A$|^B\d/.test(n)?'hoc':/Cổng/.test(n)?'cong':/Nhà để xe/.test(n)?'cong':'khac'),d:i.d||'',f:i.f||[],ok:i.ok};
  REG.push(r);if(obj){obj.userData.reg=r;pickables.push(obj)}return r}
const RC={blue:0x378de8,cyan:0x40caee,yellow:0xf5ca31,red:0xe55642};
const plain=M(0xe9e7df);

const INM={};   // vật liệu nội thất dùng chung cho mọi tòa
function inMats(){if(INM.slab)return INM;Object.assign(INM,{tile:M(0xd8d4ca,{roughness:.4}),cream:M(0xeee7d6),wood:M(0x7a5236,{roughness:.55}),frame:M(0x5d6268),
  slab:M(0xf2f1ec,{emissive:0x9a9890,emissiveIntensity:.45}),lamp:M(0xffffff,{emissive:0xfff0cc,emissiveIntensity:.9}),steel:M(0xb8bdc2,{metalness:.3,roughness:.35}),
  sign:M(0x1f5fb8),win:M(0x3a4a58,{roughness:.2,metalness:.3}),glass:M(0xa9cde0,{transparent:true,opacity:.35,roughness:.1}),gold:M(0xf3c64a),table:M(0xc9b48f,{roughness:.6}),
  court:(()=>{const c=document.createElement('canvas');c.width=512;c.height=512;const k=c.getContext('2d');k.fillStyle='#2f7fb8';k.fillRect(0,0,512,512);k.fillStyle='#3d9a5b';k.fillRect(40,60,432,392);
    k.strokeStyle='#fff';k.lineWidth=5;k.strokeRect(40,60,432,392);k.beginPath();k.moveTo(256,60);k.lineTo(256,452);k.stroke();k.beginPath();k.arc(256,256,50,0,7);k.stroke();
    for(const x of[40,472]){k.beginPath();k.arc(x,256,90,x<256?-Math.PI/2:Math.PI/2,x<256?Math.PI/2:Math.PI*1.5);k.stroke()}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return M(0xffffff,{map:t,roughness:.6})})()});return INM}
function bldIn(o){const{n,x,y,w,h,a=0,f=4,c='blue',wc=0xffffff,roof='flat',rc}=o,W0=w/S,D0=h/S,FH=3.4,NF=f,Ht=NF*FH,T=.25;
  const swap=D0>W0,L=swap?D0:W0,Dd=swap?W0:D0;   // L: trục dài (x cục bộ), Dd: bề sâu (z cục bộ); cửa chính giữa mặt +z
  const g=new THREE.Group();g.position.set(X(x),0,Z(y));g.rotation.y=-a*R+(swap?Math.PI/2:0);scene.add(g);
  const fd=fac(Math.max(1,Math.round(Dd/4)),NF,wc),fw=fac(Math.max(1,Math.round(L/4)),NF,wc),pl=M(wc===0xffffff?0xe9e7df:wc),I=inMats();
  const hall=n==='Sân FUSAL'||Dd<9||NF<2,lift=n==='C1'||n==='H2',DW=hall?1.6:1.3,DH=2.8;
  // vỏ: tấm tường có UV theo phần của cả mặt nhà (ô cửa liền mạch), mặt trong cũng thấy ô cửa
  const wall=(ax,c0,c1,y0,y1,pos)=>{const len=c1-c0,hh=y1-y0,mid=(c0+c1)/2,geo=ax==='x'?new THREE.BoxGeometry(T,hh,len):new THREE.BoxGeometry(len,hh,T);
    const P=geo.attributes.position,Nn=geo.attributes.normal,U=geo.attributes.uv;
    for(let i=0;i<P.count;i++){const yy=P.getY(i)+y0+hh/2;
      if(ax==='x'&&Math.abs(Nn.getX(i))>.5){const zz=P.getZ(i)+mid;U.setXY(i,Nn.getX(i)>0?(Dd/2-zz)/Dd:(zz+Dd/2)/Dd,yy/Ht)}
      if(ax==='z'&&Math.abs(Nn.getZ(i))>.5){const xx=P.getX(i)+mid;U.setXY(i,Nn.getZ(i)>0?(xx+L/2)/L:(L/2-xx)/L,yy/Ht)}}
    return ax==='x'?mesh(geo,[fd,fd,pl,pl,pl,pl],pos,y0+hh/2,mid,g):mesh(geo,[pl,pl,pl,pl,fw,fw],mid,y0+hh/2,pos,g)};
  wall('z',-L/2,L/2,0,Ht,-Dd/2+T/2);wall('x',-Dd/2+T,Dd/2-T,0,Ht,-L/2+T/2);wall('x',-Dd/2+T,Dd/2-T,0,Ht,L/2-T/2);
  wall('z',-L/2,-DW,0,Ht,Dd/2-T/2);wall('z',DW,L/2,0,Ht,Dd/2-T/2);wall('z',-DW,DW,DH,Ht,Dd/2-T/2);
  const col=rc??RC[c];
  if(roof==='gable'){const rh=Math.min(3.2,Dd*.22),sh=new THREE.Shape();sh.moveTo(-Dd/2-.7,0);sh.lineTo(Dd/2+.7,0);sh.lineTo(0,rh);
    const ge=new THREE.ExtrudeGeometry(sh,{depth:L+1.4,bevelEnabled:false});ge.translate(0,0,-(L+1.4)/2);ge.rotateY(Math.PI/2);mesh(ge,M(col,{side:THREE.DoubleSide}),0,Ht,0,g)}
  else if(roof==='arch'){const rh=Math.min(4.2,Dd*.35),m=mesh(new THREE.CylinderGeometry(1,1,1,28,1,false,0,Math.PI),M(col,{side:THREE.DoubleSide,metalness:.3,roughness:.5}),0,Ht,0,g);m.scale.set(rh,L+1,Dd/2+.4);m.rotation.z=Math.PI/2}
  else box(L+.5,.5,Dd+.5,0,Ht+.25,0,col,g);
  // ----- nội thất (nhóm riêng, chỉ hiện khi camera ở gần)
  const inn=new THREE.Group();g.add(inn);const b=boxBatch(inn),IL0=-L/2+T,IL1=L/2-T,ID0=-Dd/2+T,ID1=Dd/2-T,G0={lo:-5,hi:2.2};
  b(IL1-IL0,.15,ID1-ID0,0,.075,0,hall&&n==='Sân FUSAL'?I.court:I.tile);b(IL1-IL0,.3,ID1-ID0,0,Ht,0,I.slab);                // sàn trệt, trần trên cùng
  b(2*DW+1.2,.22,2.2,0,DH+.3,Dd/2+1.1,I.slab);for(const s of[-1,1])b(.15,DH+.2,.15,s*(DW+.4),(DH+.2)/2,Dd/2+2,I.steel);       // mái đón ngoài cửa
  addWalk(g,0,0,(IL1-IL0)/2,(ID1-ID0)/2,.15);
  addCol(g,0,0,L/2+.4,Dd/2+.4,{npc:1});                                                                                        // NPC / cây không vào trong
  addCol(g,0,-Dd/2+T/2,L/2,T/2+.05);addCol(g,-L/2+T/2,0,T/2+.05,Dd/2);addCol(g,L/2-T/2,0,T/2+.05,Dd/2);
  addCol(g,(-L/2-DW)/2,Dd/2-T/2,(L/2-DW)/2,T/2+.05);addCol(g,(L/2+DW)/2,Dd/2-T/2,(L/2-DW)/2,T/2+.05);addCol(g,0,Dd/2-T/2,DW,T/2+.05,{lo:2.2,hi:99});
  for(const s of[-1,1])addCol(g,s*(DW+.4),Dd/2+2,.12,.12);
  if(hall){   // 1 gian lớn cao hết nhà
    for(let x=IL0+2.5;x<IL1-1;x+=4)for(const z of[ID0+Dd*.3,ID1-Dd*.3])b(1.2,.04,1.2,x,Ht-.17,z,I.lamp);
    if(n==='Sân FUSAL'){for(const s of[-1,1]){const gx=s*(IL1-1.2);b(.08,2,3,gx,1.15,0,I.steel);b(.08,2,.08,gx,1.15,-1.5,I.steel);b(1,.08,3,gx-s*.5,2.1,0,I.steel);addCol(g,gx,0,.6,1.6)}
      for(let k=0;k<3;k++)b(L*.6,.45,.8,0,.15+.22+k*.45,ID0+.6+k*.8,I.sign);addCol(g,0,ID0+1.4,L*.3,1.3)}               // 2 khung thành, 3 bậc khán đài
    else for(let x=IL0+2;x<IL1-1.5;x+=3.2){b(1.8,.08,.9,x,.15+.8,0,I.table);for(const dx of[-.8,.8])b(.08,.8,.8,x+dx,.15+.4,0,I.frame);addCol(g,x,0,1,.5,G0)}
  }else{   // dãy phòng: hành lang giữa, sảnh phía trước, cầu thang phía sau (đối diện sảnh)
    const CZ=1.2,LB=3,SX0=-4.1,SX1=4.1,ZS1=-CZ,ZS0=ID0,SW=ZS1-ZS0,LDG=1.3,FX0=SX0+LDG,FX1=SX1-LDG,LW=SW/2-.06,ZA=ZS0+SW/4,ZB=ZS1-SW/4,SMZ=(ZS0+ZS1)/2,EX=[LB+1.2,LB+2.9];
    const blocks=[[IL0,-LB,CZ,ID1],[LB,IL1,CZ,ID1],[IL0,SX0,ID0,-CZ],[SX1,IL1,ID0,-CZ]];
    for(const[x0,x1,z0,z1]of blocks){b(x1-x0,Ht,z1-z0,(x0+x1)/2,Ht/2,(z0+z1)/2,I.cream);addCol(g,(x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2)}
    for(let i=1;i<=NF;i++){const yy=i*FH;
      if(i<NF){b(IL1-IL0,.3,2*CZ,0,yy,0,I.slab);b(2*LB,.3,ID1-CZ,0,yy,(CZ+ID1)/2,I.slab);b(FX0-SX0,.3,SW,(SX0+FX0)/2,yy,SMZ,I.slab)}
      for(let xx=IL0+2;xx<IL1-1;xx+=4)b(1.1,.04,.6,xx,yy-.17,0,I.lamp)}
    for(let i=0;i<NF;i++){const yb=i*FH+.15;
      for(let xx=IL0+2;xx<IL1-1;xx+=4.2)for(const s of[-1,1]){if(s>0&&(Math.abs(xx)<LB+.8||(lift&&xx>LB&&xx<EX[1]+1.2)))continue;if(s<0&&xx>SX0-.8&&xx<SX1+.8)continue;
        b(1.0,2.2,.06,xx,yb+1.1,s*(CZ-.03),I.wood);b(1.2,2.35,.04,xx,yb+1.17,s*(CZ-.01),I.frame);b(.42,.16,.03,xx+.85,yb+1.85,s*(CZ-.05),I.sign)}}
    // cầu thang 2 vế: vế A sát tường sau lên chiếu nghỉ giữa (đông), vế B quay lại lên tầng trên (tây, sát hành lang)
    const steps=(xa,ya,xb,yb2,zc)=>{const nn=Math.max(1,Math.round((yb2-ya)/.17)),dx=(xb-xa)/nn;for(let k=0;k<nn;k++){const top=ya+(yb2-ya)*(k+1)/nn;b(Math.abs(dx)+.01,.36,LW,xa+dx*(k+.5),top-.18,zc,I.slab)}};
    if(NF>1){b(FX1-FX0,Ht,.12,(FX0+FX1)/2,Ht/2,SMZ,I.cream);addCol(g,(FX0+FX1)/2,SMZ,(FX1-FX0)/2,.08)}
    for(let i=0;i<NF-1;i++){const yf=i*FH+.15,ym=i*FH+FH/2+.15,yn=(i+1)*FH+.15;b(LDG,.3,SW,FX1+LDG/2,ym-.15,SMZ,I.slab);steps(FX0,yf,FX1,ym,ZA);steps(FX1,ym,FX0,yn,ZB);
      addWalk(g,FX1+LDG/2,SMZ,LDG/2,SW/2,ym);addWalk(g,(FX0+FX1)/2,ZA,(FX1-FX0)/2,LW/2,yf,ym,'x');addWalk(g,(FX0+FX1)/2,ZB,(FX1-FX0)/2,LW/2,yn,ym,'x')}
    const rail=(x1,z1,x2,z2,yy)=>{const Ln=Math.hypot(x2-x1,z2-z1),axx=Math.abs(x2-x1)>Math.abs(z2-z1),cx=(x1+x2)/2,cz=(z1+z2)/2;
      b(axx?Ln:.05,.05,axx?.05:Ln,cx,yy+1.0,cz,I.steel);b(axx?Ln:.02,.85,axx?.02:Ln,cx,yy+.5,cz,I.glass)};
    for(let i=1;i<NF;i++)rail(FX0,ZS1,SX1,ZS1,i*FH+.15);if(NF>1)rail(FX0,SMZ,FX0,ZS0,(NF-1)*FH+.15);
    for(let i=0;i<NF;i++)addCol(g,(FX0+SX1)/2,ZS1,(SX1-FX0)/2,.06,{lo:i*FH,hi:i*FH+3.2});if(NF>1)addCol(g,FX0,(SMZ+ZS0)/2,.06,(SMZ-ZS0)/2,{lo:(NF-1)*FH,hi:99});
    for(let i=1;i<NF;i++){const yy=i*FH+.15;addWalk(g,0,0,(IL1-IL0)/2,CZ,yy);addWalk(g,0,(CZ+ID1)/2,LB,(ID1-CZ)/2,yy);addWalk(g,(SX0+FX0)/2,SMZ,(FX0-SX0)/2,SW/2,yy)}
    // sảnh trệt: quầy + chậu cây; thang máy (C1, H2): 2 cửa inox trên mặt hành lang của dãy phòng trước, mọi tầng
    b(2.6,1.0,.7,-LB+1.6,.15+.5,ID1-1.3,I.wood);addCol(g,-LB+1.6,ID1-1.3,1.4,.45,G0);
    if(lift){for(let i=0;i<NF;i++){const yb=i*FH+.15;for(const ex of EX){b(1.4,2.6,.05,ex,yb+1.3,CZ-.025,I.frame);b(1.1,2.3,.06,ex,yb+1.15,CZ-.05,I.steel);b(.02,2.3,.07,ex,yb+1.15,CZ-.06,I.frame);b(.12,.22,.06,ex+.8,yb+1.2,CZ-.05,I.gold)}}
      const st=[];for(let i=0;i<NF;i++)st.push([i?`Tầng ${i+1}`:'Tầng 1 · Sảnh',(EX[0]+EX[1])/2,0,i*FH+.15,Math.PI/2,true]);
      LIFTS.push({name:n,hp:g,stops:st,near:(u,v)=>u>EX[0]-1.2&&u<EX[1]+1.2&&Math.abs(v)<CZ+.2})}
  }
  b.flush();inn.traverse(m=>{if(m.isMesh){m.castShadow=false;m.receiveShadow=false}});
  INTERIORS.push({g:inn,x:X(x),z:Z(y),r:Math.hypot(L,Dd)/2});
  if(n){lbl(n,X(x),Ht+(roof==='flat'?5:8),Z(y),n.length>12?1.2:1);reg(n,g,X(x),Z(y),Ht,c==='yellow'?'bieu':c==='cyan'?'tt':undefined)}
  return{g,W:W0,D:D0,Ht}}
function bld(o){if(!o.solid)return bldIn(o);const{n,x,y,w,h,a=0,f=4,c='blue',wc=0xffffff,roof='flat',rc}=o,W=w/S,D=h/S,Ht=f*3.4;
  const g=new THREE.Group();g.position.set(X(x),0,Z(y));g.rotation.y=-a*R;scene.add(g);
  const fw=fac(Math.max(1,Math.round(W/4)),f,wc),fd=fac(Math.max(1,Math.round(D/4)),f,wc),pl=M(wc===0xffffff?0xe9e7df:wc);
  mesh(new THREE.BoxGeometry(W,Ht,D),[fd,fd,pl,pl,fw,fw],0,Ht/2,0,g);
  const col=rc??RC[c];
  if(roof==='gable'){const rh=Math.min(3.2,D*.22),sh=new THREE.Shape();sh.moveTo(-D/2-.7,0);sh.lineTo(D/2+.7,0);sh.lineTo(0,rh);
    const ge=new THREE.ExtrudeGeometry(sh,{depth:W+1.4,bevelEnabled:false});ge.translate(0,0,-(W+1.4)/2);ge.rotateY(Math.PI/2);
    mesh(ge,M(col,{side:THREE.DoubleSide}),0,Ht,0,g)}
  else if(roof==='arch'){const rh=Math.min(4.2,D*.35),m=mesh(new THREE.CylinderGeometry(1,1,1,28,1,false,0,Math.PI),M(col,{side:THREE.DoubleSide,metalness:.3,roughness:.5}),0,Ht,0,g);
    m.scale.set(rh,W+1,D/2+.4);m.rotation.z=Math.PI/2}
  else box(W+.5,.5,D+.5,0,Ht+.25,0,col,g);
  colliders.push({x:X(x),z:Z(y),hw:W/2+.4,hd:D/2+.4,r:-a*R});
  if(n){lbl(n,X(x),Ht+(roof==='flat'?5:8),Z(y),n.length>12?1.2:1);reg(n,g,X(x),Z(y),Ht,c==='yellow'?'bieu':c==='cyan'?'tt':undefined)}
  return{g,W,D,Ht}}
function textPlane(t,wm,hm,color,x,y,z,ry=0){const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*hm/wm);const k=c.getContext('2d');
  k.font=`800 ${c.height*.72}px ${FF}`;k.textAlign='center';k.textBaseline='middle';k.lineJoin='round';
  k.lineWidth=c.height*.09;k.strokeStyle='#fff';k.strokeText(t,512,c.height/2+4,1000);k.fillStyle=color;k.fillText(t,512,c.height/2+4,1000);
  const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(wm,hm),new THREE.MeshBasicMaterial({map:tx,transparent:true,side:THREE.DoubleSide}));
  m.position.set(x,y,z);m.rotation.y=ry;scene.add(m);return m}

const B=[
 {n:'B6',x:950,y:309,w:141,h:41,a:-46,f:5,c:'cyan',wc:0xa9c4e8,roof:'gable',rc:0xb0dfda},{n:'B5',x:883,y:413,w:102,h:45,f:2,c:'cyan'},
 {n:'TT Học liệu',x:1068,y:433,w:80,h:62},
 {n:'B4',x:883,y:499,w:102,h:45},{n:'B3',x:883,y:592,w:102,h:45},{n:'B2',x:883,y:689,w:102,h:45},
 
 {n:'A1',x:1195,y:636,w:200,h:45,f:3,wc:0xf3efe4,roof:'gable',rc:0xe0592e},{n:'A4',x:1382,y:539,w:80,h:42,a:43,f:3,wc:0xf3efe4,roof:'gable',rc:0xd95e36},{x:1345,y:610,w:95,h:42,a:-45,f:3,wc:0xf3efe4,roof:'gable',rc:0xd95e36},
 {n:'A2',x:1484,y:664,w:96,h:42,a:-57,f:3,roof:'gable',rc:0x9cc4b2},{n:'A3',x:1530,y:695,w:96,h:42,a:-57,f:3,roof:'gable',rc:0x9cc4b2},
    // tòa A dựng riêng bằng aBuilding(), GĐ1 bằng gd1Building() – theo bộ tham chiếu
 {n:'A9',x:1931,y:674,w:185,h:46,a:-65,f:3,roof:'gable',rc:0xcbd3d8},{n:'A8',x:1865,y:504,w:152,h:46,a:30},
 {n:'T1',x:1860,y:407,w:112,h:40,a:30,f:3},{n:'T2',x:1965,y:462,w:105,h:40,a:30,f:3},{x:1981,y:550,w:60,h:35,a:45,f:2},
 {n:'H2',x:1592,y:553,w:125,h:42,a:-55,f:5,roof:'gable',rc:0xdc5a42},{x:1673,y:616,w:135,h:42,a:-55,f:5,c:'red'},{x:1632,y:586,w:70,h:38,a:35,f:3},
 {n:'P.TH Ô tô',x:1630,y:290,w:120,h:32,a:48,f:2},{n:'P.TH Xây dựng',x:1710,y:378,w:110,h:32,a:48,f:2},
 {n:'Sân FUSAL',x:635,y:710,w:128,h:138,f:3},
 {n:'C2',x:222,y:722,w:48,h:128},{n:'C1',x:352,y:715,w:40,h:128},{x:440,y:715,w:40,h:128},{x:396,y:742,w:60,h:30},
];
B.forEach(bld);ttBuilding();a7Building();gd1Building();aBuilding();rearA();b1Building();h1Building();
// --- TÒA A – dựng theo bộ tham chiếu 6 góc: 3 tầng mái bằng gờ trắng; mặt trước hành lang lan can đặc trắng + cột gạch đỏ suốt chiều cao;
//     đầu trái cầu thang ngoài gấp khúc thành trắng trên tường gạch; đầu phải tháp thang tròn trắng có vách kính cao hơn mái + sảnh mái ngói đỏ viền xanh dương;
//     khối đầu hồi phải trắng cửa nhỏ. Nền 11,8 × 31,6 m theo sơ đồ (trục dài Bắc–Nam), mặt trước quay về phía đông (Cổng A). Mặt sau/phải ước dựng.
// ===== KHU PHÍA SAU TÒA A – chuyển từ gói Khu_Sau_Toa_A_DThU (environment.js), giảm số lá/đá cho nhẹ =====
// Trình tự từ mặt sau nhà ra đường: vách đá khô xám xanh → dải cỏ, đá tảng, cây lá dài → sân lát gạch hoa văn quạt
// (4 bàn gỗ chân thép chữ A + 4 ô che bát giác có diềm "TRƯỜNG ĐẠI HỌC ĐỒNG THÁP", 4 bồn gạch tròn có cây bóng mát thân cong gốc quét vôi) → bó vỉa → đường.
// Hệ cục bộ như gói zip: x dọc nhà, +z hướng ra đường; mặt sau nhà A ở z = -6. Kích thước ước dựng theo ảnh, không phải số đo.
function rearA(){
  // mặt sau nhà A (tính cả cột gạch) ở x thế giới = X(1077) − 45/S/2 − 0,3; quay −90°: z cục bộ → −x thế giới, x cục bộ → +z (dọc nhà)
  // → z cục bộ = -6 trùng mặt sau; z = TZ (11 m) là mép bó vỉa, sát mép đông của đường dọc x=975
  const L=29,TZ=11.0,root=new THREE.Group();root.name='DThU_RearA';
  root.position.set(X(1077)-45/S/2-.3-6,0,Z(772));root.rotation.y=-Math.PI/2;root.userData.noGround=1;scene.add(root);
  let seed=42391;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const tex=(size,paint,rx=1,ry=1)=>{const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');paint(x,size);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=4;return t};
  const grain=(x,s,n=16)=>{const im=x.getImageData(0,0,s,s);for(let i=0;i<im.data.length;i+=4){const a=(rnd()-.5)*n;im.data[i]+=a;im.data[i+1]+=a;im.data[i+2]+=a}x.putImageData(im,0,0)};
  const TD=TZ+2.3,paving=tex(512,(x,s)=>{x.fillStyle='#c2b4aa';x.fillRect(0,0,s,s);x.strokeStyle='#8d8982';x.lineWidth=2;
    for(let iy=0;iy<2;iy++)for(let ix=0;ix<2;ix++){x.save();x.beginPath();x.rect(ix*256,iy*256,256,256);x.clip();for(let j=1;j<=9;j++){x.beginPath();x.arc(ix*256,(iy+1)*256,j*35,Math.PI*1.5,Math.PI*2);x.stroke()}x.restore();x.strokeRect(ix*256+1,iy*256+1,254,254)}grain(x,s,23)},L/2.2,TD/2);
  const brickT=tex(512,(x,s)=>{x.fillStyle='#c06d50';x.fillRect(0,0,s,s);for(let r=0;r<16;r++)for(let c=-1;c<7;c++){x.fillStyle=`hsl(${16+rnd()*5} 40% ${44+rnd()*11}%)`;x.fillRect(c*86+(r%2)*43+2,r*32+2,82,28)}grain(x,s,22)},7,.5);
  const stoneT=tex(256,(x,s)=>{x.fillStyle='#899593';x.fillRect(0,0,s,s);grain(x,s,67)});
  const lawnT=tex(256,(x,s)=>{x.fillStyle='#7a8d52';x.fillRect(0,0,s,s);grain(x,s,50);for(let i=0;i<1600;i++){x.strokeStyle=rnd()>.5?'#adad6855':'#405a2844';const a=rnd()*s,b=rnd()*s;x.beginPath();x.moveTo(a,b);x.lineTo(a+1,b-3-rnd()*5);x.stroke()}},10,1);
  const barkT=tex(256,(x,s)=>{x.fillStyle='#b0aaa0';x.fillRect(0,0,s,s);grain(x,s,50);for(let i=0;i<180;i++){x.strokeStyle=rnd()>.5?'#44434077':'#f2e7d744';x.lineWidth=1+rnd()*3;const a=rnd()*s,b=rnd()*s;x.beginPath();x.moveTo(a,b);x.bezierCurveTo(a+5,b+20,a-5,b+55,a+1,b+110);x.stroke()}},2,3);
  const woodT=tex(256,(x,s)=>{x.fillStyle='#a87d56';x.fillRect(0,0,s,s);for(let i=0;i<300;i++){x.strokeStyle=rnd()>.5?'#573f2933':'#cfaa7e66';const y=rnd()*s;x.beginPath();x.moveTo(0,y);x.bezierCurveTo(100,y+rnd()*3,170,y-rnd()*4,s,y);x.stroke()}grain(x,s,12)},3,1);
  const m={paving:new THREE.MeshStandardMaterial({map:paving,roughness:1}),planter:new THREE.MeshStandardMaterial({map:brickT,roughness:1}),
    frame:new THREE.MeshStandardMaterial({color:0xa3aaa0,roughness:.8}),steel:new THREE.MeshStandardMaterial({color:0x3c4947,roughness:.77,metalness:.24}),
    wood:new THREE.MeshStandardMaterial({map:woodT,roughness:.92}),stone:new THREE.MeshStandardMaterial({map:stoneT,roughness:1}),
    rock:new THREE.MeshStandardMaterial({map:stoneT,roughness:1,flatShading:true}),lawn:new THREE.MeshStandardMaterial({map:lawnT,roughness:1}),
    soil:new THREE.MeshStandardMaterial({color:0x504d37,roughness:1}),coping:new THREE.MeshStandardMaterial({color:0x9a5341,roughness:.95}),
    bark:new THREE.MeshStandardMaterial({map:barkT,vertexColors:true,roughness:1}),leaf:new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,side:THREE.DoubleSide}),
    grass:new THREE.MeshStandardMaterial({color:0x5b783d,roughness:.95,side:THREE.DoubleSide})};
  const boxGeo=new THREE.BoxGeometry(1,1,1);
  const mk=(geo,mat,par=root)=>{const o=new THREE.Mesh(geo,mat);o.castShadow=o.receiveShadow=true;par.add(o);return o};
  const bx=(x,y,z,w,h,d,mat,par=root)=>{const o=mk(boxGeo,mat,par);o.position.set(x,y,z);o.scale.set(w,h,d);return o};
  const pole=(a,b,r,mat,par)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),D=B.clone().sub(A);const o=mk(new THREE.CylinderGeometry(r,r,D.length(),6),mat,par);o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),D.normalize());return o};
  const inst=(geo,mat,items,cast=true)=>{const o=new THREE.InstancedMesh(geo,mat,items.length),t=new THREE.Object3D();items.forEach((v,i)=>{t.position.set(...v.p);t.rotation.set(...(v.r||[0,0,0]));t.scale.set(...(v.s||[1,1,1]));t.updateMatrix();o.setMatrixAt(i,t.matrix);if(v.c)o.setColorAt(i,new THREE.Color(v.c))});o.castShadow=cast;o.receiveShadow=true;root.add(o);return o};
  // sân lát gạch (mở rộng tới mép đường), dải cỏ, bó vỉa 2 phía
  bx(0,.075,(TZ-2.3)/2,L+3,.13,TD,m.paving);bx(0,.07,-3.65,L,.12,2.6,m.lawn);
  const curbs=[];for(let x=-L/2-1.4;x<L/2+1.5;x+=.35){curbs.push({p:[x,.17,TZ+.08],s:[.32,.26,.24],c:0xa2a59b});curbs.push({p:[x,.19,-2.26],s:[.19,.26,.18],c:0x8d968b})}
  inst(boxGeo,m.stone,curbs,false);
  // vách đá khô xám xanh: lõi tối + các mảnh đá dựng đứng gồ ghề, đỉnh cao thấp (không có nước)
  bx(0,.98,-5.54,L,1.96,.7,new THREE.MeshStandardMaterial({color:0x344647,roughness:1}));
  const rocks=[],cragGeo=new THREE.CylinderGeometry(.9,1,1,6,3),cp=cragGeo.attributes.position;
  for(let i=0;i<cp.count;i++){const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i),a=Math.atan2(z,x),sw=(.54+.46*Math.sin((y+.5)*Math.PI))*(1+.19*Math.sin(13*y+a*3)+.12*Math.sin(a*7+y*11));cp.setXYZ(i,x*sw,y+.055*Math.sin(a*3+y*8),z*sw)}cragGeo.computeVertexNormals();
  for(let col=0;col<130;col++){const x=-L/2+.1+col*(L-.2)/129,h=2.42+.26*Math.sin(x*2.1)+.2*Math.sin(x*5.2)+(col%19<2?.55:0);
    for(let row=0;row<6;row++){const y=.22+row*(h/6);rocks.push({p:[x+(rnd()-.5)*.09,y,-5.1-rnd()*.17],s:[.11+rnd()*.08,h/6*(.9+rnd()*.6),.1+rnd()*.1],r:[(rnd()-.5)*.12,rnd()*3,(rnd()-.5)*.15],c:new THREE.Color().setHSL(.51,.045,.58+rnd()*.28)})}}
  inst(cragGeo,m.rock,rocks);
  const boulders=[];for(let i=0;i<12;i++)boulders.push({p:[-L/2+1.2+i*(L-2.4)/11,.39+rnd()*.17,-3.74+(rnd()-.5)*.65],s:[.3+rnd()*.25,.48+rnd()*.45,.29+rnd()*.27],r:[rnd()*.4,rnd()*6,rnd()*.4],c:new THREE.Color().setHSL(.14,.05,.44+rnd()*.18)});
  inst(new THREE.IcosahedronGeometry(1,1),m.stone,boulders);
  // bàn gỗ liền ghế, chân thép chữ A
  const TX=[-10.5,-3.5,3.5,10.5],TRX=[-12.6,-4.4,4.8,12.8],TBZ=1.8,TRZ=TZ-1.9;
  TX.forEach(x=>{const g=new THREE.Group();g.position.set(x,.14,TBZ);root.add(g);
    for(let j=0;j<4;j++)bx(0,.91,(j-1.5)*.21,2.85,.09,.2,m.wood,g);
    for(const s of[-1,1])for(let j=0;j<2;j++)bx(0,.46,s*.87+(j-.5)*.18,2.93,.075,.17,m.wood,g);
    for(const a of[-1,1]){const x0=a*.99;pole([x0,.86,0],[x0,.08,.98],.045,m.steel,g);pole([x0,.86,0],[x0,.08,-.98],.045,m.steel,g);pole([x0,.39,-1.02],[x0,.39,1.02],.037,m.steel,g)}
    pole([-1,.24,0],[1,.24,0],.036,m.steel,g)});
  // ô che bát giác có múi, diềm vải in tên trường
  const vc=document.createElement('canvas');vc.width=1024;vc.height=128;const vk=vc.getContext('2d');vk.fillStyle='#e9ecef';vk.fillRect(0,0,1024,128);vk.fillStyle='#215c86';vk.textAlign='center';vk.textBaseline='middle';vk.font=`bold 57px ${FF}`;vk.fillText('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',512,65,980);
  const vt=new THREE.CanvasTexture(vc);vt.colorSpace=THREE.SRGBColorSpace;const valMat=new THREE.MeshStandardMaterial({map:vt,roughness:1,side:THREE.DoubleSide});
  TX.forEach((x,i)=>{const g=new THREE.Group();g.position.set(x,.14,TBZ);root.add(g);pole([0,.1,0],[0,3.73,0],.045,m.frame,g);
    const rim=[[-1.82,-1.55],[-1.55,-1.82],[1.55,-1.82],[1.82,-1.55],[1.82,1.55],[1.55,1.82],[-1.55,1.82],[-1.82,1.55]],p=[],col=[];
    const pal=i%2?[0x2f7fc1,0x3c93d6]:[0xe0b43a,0x2f7fc1];   // xanh dương / vàng như ảnh
    for(let k=0;k<8;k++){const a=rim[k],b=rim[(k+1)%8];p.push(0,3.64,0,a[0],2.96,a[1],b[0],2.96,b[1]);const c=new THREE.Color(pal[k%2]);for(let v=0;v<3;v++)col.push(c.r,c.g,c.b)}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();
    mk(geo,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.97}),g);
    for(const s of[-1,1]){const a=mk(new THREE.PlaneGeometry(3.15,.27),valMat,g);a.position.set(0,2.825,s*1.82);a.rotation.y=s===1?0:Math.PI;const b=mk(new THREE.PlaneGeometry(3.15,.27),valMat,g);b.position.set(s*1.82,2.825,0);b.rotation.y=s*Math.PI/2}
    const v=mk(new THREE.ConeGeometry(.47,.2,4),new THREE.MeshStandardMaterial({color:pal[1],roughness:1}),g);v.position.y=3.76;v.rotation.y=Math.PI/4});
  // cây lá dài (cỏ dứa) – dùng chung cho dải cỏ và bồn cây
  const bladeG=(()=>{const p=[],idx=[];for(let i=0;i<=7;i++){const t=i/7,y=.08+Math.sin(t*Math.PI*.72)*.78,z=t*t*.78,w=Math.sin(t*Math.PI)*.047+.001;for(const s of[-1,1])p.push(s*w,y,z)}for(let i=0;i<7;i++){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g})();
  const blades=[],clump=(x,y,z,sc=1)=>{for(let j=0;j<9;j++)blades.push({p:[x+(rnd()-.5)*.08,y,z+(rnd()-.5)*.08],s:[sc*(.65+rnd()*.6),sc*(.65+rnd()*.55),sc*(.6+rnd()*.55)],r:[(rnd()-.5)*.15,rnd()*Math.PI*2,0],c:new THREE.Color().setHSL(.24+rnd()*.04,.36,.25+rnd()*.13)})};
  for(let i=0;i<24;i++)clump(-L/2+.8+i*(L-1.6)/23,.13,-3.7+(rnd()-.5)*1.4,.65+rnd()*.35);
  // bồn gạch tròn + cây bóng mát thân cong, gốc quét vôi trắng; lá dùng instancing
  const leaves=[],trunk=(pts,r0,par,tip=.12)=>{const path=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),nr=12,ns=7,fr=path.computeFrenetFrames(nr,false),p=[],col=[],idx=[];
    for(let i=0;i<=nr;i++){const t=i/nr,v=path.getPointAt(t),r=r0*(1-t)+tip*t;for(let j=0;j<=ns;j++){const a=j/ns*Math.PI*2,w=v.clone().addScaledVector(fr.normals[i],Math.cos(a)*r).addScaledVector(fr.binormals[i],Math.sin(a)*r);p.push(w.x,w.y,w.z);const c=new THREE.Color(w.y<1.55?0xd8d8c9:0x9a8c74);col.push(c.r,c.g,c.b)}}
    for(let i=0;i<nr;i++)for(let j=0;j<ns;j++){const a=i*(ns+1)+j,b=a+ns+1;idx.push(a,b,a+1,b,b+1,a+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return mk(g,m.bark,par)};
  const ringG=new THREE.CylinderGeometry(1.37,1.37,.53,40,1,true);
  TRX.forEach((x,i)=>{const z=TRZ,g=new THREE.Group();g.position.set(x,.14,z);root.add(g);
    mk(ringG,m.planter,g).position.y=.27;const cap=mk(new THREE.TorusGeometry(1.36,.075,6,40),m.coping,g);cap.rotation.x=Math.PI/2;cap.position.y=.57;mk(new THREE.CylinderGeometry(1.29,1.29,.1,32),m.soil,g).position.y=.45;
    const ln=(i%2?1:-1)*.68;trunk([[0,.47,0],[ln*.38,1.6,.05],[ln,3.15,.22],[ln*1.9,4.2,.15],[ln*2.8,4.85,.3]],.38,g,.19);
    const cc=[];for(let b=0;b<7;b++){const a=b/7*Math.PI*2+rnd()*.28,len=2.25+rnd(),ex=Math.cos(a)*len,ez=Math.sin(a)*len,ey=5.9+rnd()*1.1;trunk([[ln*.8,3.25,.16],[ex*.4,3.9,ez*.38],[ex*.76,4.6,ez*.75],[ex,ey,ez]],.17,g,.035);cc.push([ex,ey,ez])}
    cc.push([0,7.3,0]);
    for(let k=0;k<2600;k++){const c=cc[k%cc.length],u=rnd()*Math.PI*2,v=Math.acos(2*rnd()-1),r=Math.cbrt(rnd());leaves.push({p:[x+c[0]+Math.cos(u)*Math.sin(v)*r*1.8,.14+c[1]+Math.cos(v)*r*.95,z+c[2]+Math.sin(u)*Math.sin(v)*r*1.5],r:[rnd()*Math.PI,rnd()*Math.PI*2,rnd()*Math.PI],s:[.5+rnd()*.35,.5+rnd()*.35,1],c:new THREE.Color().setHSL(.22+rnd()*.085,.38+rnd()*.2,.16+rnd()*.15)})}
    for(let k=0;k<10;k++){const a=k/10*Math.PI*2;clump(x+Math.cos(a)*.91,.62,z+Math.sin(a)*.91,.8)}});
  const leafG=new THREE.BufferGeometry();leafG.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.12,.22,0,0,.28,.025,.12,.22,0,0,.55,0],3));leafG.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);leafG.computeVertexNormals();
  inst(leafG,m.leaf,leaves,true);inst(bladeG,m.grass,blades,false);
  const shrubs=[];for(let i=0;i<900;i++){const cl=i%11,cx=-L/2+1+cl*(L-2)/10,cy=.65+(cl%4)*.34;shrubs.push({p:[cx+(rnd()-.5)*1.12,cy+rnd()*.9,-4.78+rnd()*.5],s:[.3+rnd()*.25,.3+rnd()*.25,1],r:[rnd()*Math.PI,rnd()*6,rnd()*Math.PI],c:new THREE.Color().setHSL(.25,.36,.2+rnd()*.12)})}
  inst(leafG,m.leaf,shrubs,false);
  // va chạm: vách đá, bàn, bồn cây (đổi từ hệ cục bộ sang thế giới)
  const W=(lx,lz)=>{const v=new THREE.Vector3(lx,0,lz);root.updateMatrixWorld(true);return root.localToWorld(v)};
  {const c=W(0,-5.54);colliders.push({x:c.x,z:c.z,hw:.45,hd:L/2,r:0})}
  TX.forEach(x=>{const c=W(x,TBZ);colliders.push({x:c.x,z:c.z,hw:1.1,hd:1.5,r:0})});
  TRX.forEach(x=>{const c=W(x,TRZ);colliders.push({x:c.x,z:c.z,hw:1.35,hd:1.35,r:0})})}
// ===== TÒA B1 – dựng trong Blender (dthu_b1.py) theo ảnh thực tế, kiến trúc dãy phòng như tòa A: 3 tầng, hành lang dọc cạnh dài
// (lan can đặc trắng, hàng cột), mái ngói đỏ 4 mái, ô cửa vòm giật cấp ở 2 đầu hành lang; đầu hồi đông: bảng quảng cáo, mái che + cửa kính sảnh,
// biển B1; đầu hồi tây: vách gạch đỏ xiên, ban công, mái tôn xanh. Nền giữ như nhà cũ (102 × 45 px sơ đồ). GLB lỗi → dựng lại khối cũ.
function b1Building(){const x=X(883),z=Z(790);
  if(!B1G){bld({n:'B1',x:883,y:790,w:102,h:45});return}
  const g=B1G.B1;g.position.set(x,0,z);g.rotation.y=Math.PI/2;   // đầu hồi có bảng quảng cáo quay ra đông, hành lang quay về nam (đường y = 850)
  g.traverse(m=>{if(!m.isMesh)return;m.castShadow=m.receiveShadow=true;const mt=m.material;
    if(/^(Silver|Frame|Glass)$/.test(mt.name))mt.metalness=Math.min(mt.metalness,.3);if(mt.name==='GreenTin')mt.side=THREE.DoubleSide;
    if(mt.name==='Glass'){mt.emissive=new THREE.Color(0xffd59a);mt.emissiveIntensity=0;winMats.push(mt)}});
  scene.add(g);
  // đi lên được (số đo khớp dthu_b1.py, toạ độ cục bộ của mô hình): nền lát, hành lang 3 tầng, lồng cầu thang 2 vế ở gian thứ 2 từ đầu hồi trước
  {const WF=11.8,DP=26.8,FH=3.4,NF=3,GY=.14,CD=2.2,XC=-WF/2+CD,ZF=DP/2,BAYS=7,TW=.2,XB=WF/2-TW,CXR=(XC+WF/2)/2,
     SZ0=-ZF+(BAYS-2)*DP/BAYS,SZ1=SZ0+DP/BAYS,IZ0=SZ0+TW,IZ1=SZ1-TW,SW=IZ1-IZ0,SM=(IZ0+IZ1)/2,LD=1.3,FX0=XC+LD,FX1=XB-LD,FR=FX1-FX0,LW=SW/2-.08;
   addWalk(g,0,0,(WF+1.6)/2,(DP+1.6)/2,GY);                                                         // nền lát
   for(let i=1;i<NF;i++)addWalk(g,-WF/2+CD/2-.15,0,(CD+.3)/2,(DP+.3)/2,i*FH+GY+.14);                 // sàn hành lang tầng 2, 3
   for(let i=1;i<NF;i++)addWalk(g,XC+LD/2,SM,LD/2,SW/2,i*FH+GY+.14);                                 // chiếu nghỉ tầng
   for(let i=0;i<NF-1;i++){const ym=i*FH+FH/2+GY+.14;addWalk(g,XB-LD/2,SM,LD/2,SW/2,ym);             // chiếu nghỉ giữa
     addWalk(g,(FX0+FX1)/2,IZ0+SW/4,FR/2,LW/2,i?i*FH+GY+.14:GY,ym,'x');                                // vế 1: hành lang → chiếu nghỉ giữa
     addWalk(g,(FX0+FX1)/2,IZ1-SW/4,FR/2,LW/2,(i+1)*FH+GY+.14,ym,'x')}                                 // vế 2: chiếu nghỉ giữa → tầng trên
   addCol(g,CXR,(-ZF+SZ0+TW)/2,(WF/2-XC)/2,(SZ0+TW+ZF)/2);addCol(g,CXR,(SZ1-TW+ZF)/2,(WF/2-XC)/2,(ZF-SZ1+TW)/2);   // 2 khối phòng
   addCol(g,XB+TW/2,SM,TW/2,(SZ1-SZ0)/2);addCol(g,(FX0+FX1)/2,SM,FR/2,.08);                          // tường sau lồng thang, tường giữa 2 vế
   for(let k=0;k<=BAYS;k++)addCol(g,-WF/2+.05,-ZF+k*DP/BAYS,.22,.22);                                // hàng cột hành lang
   for(let i=1;i<NF;i++)addCol(g,-WF/2-.05,0,.1,DP/2,{lo:i*FH+GY,hi:i*FH+GY+2.5});                   // lan can đặc hành lang tầng trên
   for(const zf of[ZF+.1,-ZF-.1])addCol(g,(-WF/2-.15+XC)/2,zf,(XC+WF/2+.15)/2,.13,{lo:FH,hi:99});    // lan can 2 đầu hành lang tầng trên
   addCol(g,WF/2-1.05,-ZF-1.35,.25,1.25)}                                                            // vách gạch xiên đầu hồi sau
  lbl('B1',x,10.2+6,z,1);reg('B1',g,x,z,10.2)}
// H1 reference geometry adapted from the supplied standalone source.
function h1Building(){
 if(new URLSearchParams(location.search).get('h1')==='legacy')return h1BuildingLegacy();
 const g=new THREE.Group();g.position.set(X(1187),0,Z(535));g.rotation.y=-Math.PI/2;scene.add(g);
 const model=new THREE.Group();model.scale.set((95/S)/42,.75,(112/S)/25);g.add(model);
const mat=(c,opts={})=>new THREE.MeshStandardMaterial({color:c,roughness:.76,...opts});
const M={wall:mat(0xe0f0f5),blue:mat(0xa2c7de),blue2:mat(0x85b3d0),white:mat(0xe7eeee),dark:mat(0x25383e),frame:mat(0xb7c8c8,{metalness:.35}),glass:mat(0x8fcbd0,{transparent:true,opacity:.53,roughness:.24,metalness:.1,side:THREE.DoubleSide}),silver:mat(0xaab7b9,{metalness:.8,roughness:.29}),floor:mat(0xd9d6ce),tileDark:mat(0x49494a),roof:mat(0xa9b6be,{metalness:.4,roughness:.52}),red:mat(0x792d2e),wood:mat(0x96643d),leaf:mat(0x397b42),trunk:mat(0x75563e),pavement:mat(0xc0c5c0),grass:mat(0x7cab72),black:mat(0x172526)};
function box(parent,w,h,d,x,y,z,m){let o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function cyl(parent,r,h,x,y,z,m){let o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,24),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function sphere(parent,r,x,y,z,m){let o=new THREE.Mesh(new THREE.SphereGeometry(r,12,9),m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o}
function texture(path){const t=new THREE.TextureLoader().load(path);t.colorSpace=THREE.SRGBColorSpace;return t}
function picture(parent,path,w,h,x,y,z){let o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture(path),transparent:true,side:THREE.DoubleSide}));o.position.set(x,y,z); parent.add(o);return o}
function label(text, w=512){const c=document.createElement('canvas'); c.width=w;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,w,96);ctx.fillStyle='#134b75';ctx.font='bold 31px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,w/2,48,w-20);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide});}
function sign(parent,text,w,x,y,z){return box(parent,w,.52,.08,x,y,z,label(text));}
const exterior=new THREE.Group(), upper=new THREE.Group(), interior=new THREE.Group(), ground=new THREE.Group();model.add(ground,interior,exterior,upper);
const W=42,D=25,H=4.5,F=3.75; box(interior,W,.36,D,0,.17,0,M.floor);
// Tile floor in main hall
for(let x=-13;x<=13;x+=2)for(let z=-10;z<=11;z+=2)box(interior,1.96,.025,1.96,x,.37,z,((Math.abs(x)>4&&Math.abs(x)<7)||z<-7)?M.tileDark:M.floor);
// ground floor side and back walls
// Two opposed side exits frame the transverse corridor at z = -6.
for (const x of [-21,21]) {
 box(interior,.3,H,4.5,x,H/2,-10.25,M.wall);
 box(interior,.3,H,15.5,x,H/2,4.75,M.wall);
 box(interior,.3,.85,5,x,4.075,-5.5,M.wall);
 box(interior,.45,.12,5,x,.38,-5.5,M.frame);
}
// Horizontal hall intersects the central entrance axis, forming a T.
box(interior,41.5,.035,5,0,.41,-5.5,M.floor);
for (const z of [-7.8,-3.2]) box(interior,41.3,.015,.18,0,.435,z,M.tileDark);
for (const x of [-22,22]) box(ground,3,.15,5,x,.12,-5.5,M.pavement);
// Continuous rear wall closes both gaps in the ground floor facade.
box(interior,W,H,.3,0,H/2,-12.5,M.wall);
// Glass ground-floor frontage, actual window facade (with central open entry)
function glassFront(x1,x2,z,y=2.3,h=3.9){const len=x2-x1;box(interior,len,h,.09,(x1+x2)/2,y,z,M.glass);for(let x=x1;x<=x2+.1;x+=2)box(interior,.085,h,.13,x,y,z,M.frame);box(interior,len,.08,.14,(x1+x2)/2,y+h/2,z,M.frame);box(interior,len,.08,.14,(x1+x2)/2,y-.1,z,M.frame)}
glassFront(-20.8,-5,12.45);
// Front office glazing split to leave the marked exterior door opening.
glassFront(5,9.1,12.45); glassFront(11.9,20.8,12.45);
for(const x of [9.1,11.9])box(interior,.1,3.3,.17,x,2.05,12.45,M.frame);
box(interior,2.8,.12,.17,10.5,3.7,12.45,M.frame);
// Open exterior double doors swing toward the room.
for(const side of [-1,1]){
 const leaf=new THREE.Group();leaf.position.set(10.5+side*1.4,0,12.45);leaf.rotation.y=side*Math.PI*.42;interior.add(leaf);
 box(leaf,1.3,3.1,.08,-side*.65,2,0,M.glass);
 for(const dx of [0,-side*1.3])box(leaf,.07,3.1,.12,dx,2,0,M.frame);
}
// Rooms inside lobby, glass screens parallel to walkway
// Right-hand screen remains glazed. On the left, the book-room facade replaces
// the middle glass panels and faces the main corridor at x = -7.
const rightWallX=8.5;
// Door opening near the transverse corridor; split glazing around it.
for(const [a,b] of [[-3.5,-2.65],[.15,9.5]]) {
 box(interior,.11,3.5,b-a,rightWallX,2.15,(a+b)/2,M.glass);
 for(let z=a;z<=b+.01;z+=1.55)box(interior,.15,3.5,.08,rightWallX,2.15,z,M.frame);
}
box(interior,.16,.10,13,rightWallX,3.85,3,M.frame);
// Framed double glass office doors, set inside the opening.
for(const z of [-2.65,.15])box(interior,.18,3.0,.1,rightWallX,1.92,z,M.red);
box(interior,.18,.12,2.8,rightWallX,3.42,-1.25,M.red);
for(const side of [-1,1]){
 const leaf=new THREE.Group();leaf.position.set(rightWallX,0,-1.25+side*1.4);leaf.rotation.y=side*Math.PI*.42;interior.add(leaf);
 box(leaf,.07,2.8,1.3,0,1.95,-side*.65,M.glass);
 for(const dz of [0,-side*1.3])box(leaf,.1,2.8,.07,0,1.95,dz,M.red);
}
// Extend both corridor partitions to the front; right side is a door.
box(interior,.11,3.5,2.95,-8.5,2.15,10.975,M.glass);
for(const z of [9.5,11,12.45])box(interior,.16,3.5,.08,-8.5,2.15,z,M.frame);
for(const z of [9.5,12.45])box(interior,.16,3.2,.09,8.5,2,z,M.frame);
box(interior,.16,.12,2.95,8.5,3.6,10.975,M.frame);
for(const side of [-1,1]){
 const leaf=new THREE.Group();leaf.position.set(8.5,0,10.975+side*1.475);leaf.rotation.y=side*Math.PI*.4;interior.add(leaf);
 box(leaf,.07,3,1.37,0,2.02,-side*.685,M.glass);
 for(const dz of [0,-side*1.37])box(leaf,.1,3,.07,0,2.02,dz,M.frame);
}
// Book facade moves toward the transverse hall, away from the column.
// Retain glazing towards the main entrance; no glass overlaps the facade.
box(interior,.11,3.5,5,-8.5,2.15,7,M.glass);
for(let z=4.5;z<=9.5;z+=1.25)box(interior,.16,3.5,.08,-8.5,2.15,z,M.frame);
box(interior,.16,.1,13,-8.5,3.9,3,M.frame);
// Glazed partitions across the backs of the book and consultation rooms.
// They stop at the central hall, preserving the T-shaped circulation.
for (const [a,b] of [[-20.8,-8.6],[8.6,20.8]]) {
 const mid=(a+b)/2, width=b-a, z=-3.45;
 box(interior,width,3.5,.11,mid,2.15,z,M.glass);
 for(let x=a;x<=b+.05;x+=2.2)box(interior,.08,3.5,.16,x,2.15,z,M.frame);
 for(let y of [.45,2,3.9])box(interior,width,.08,.16,mid,y,z,M.frame);
} 
// Back wall elevators, metal columns, stairs
box(interior,11,H,.25,0,H/2,-10.2,M.white); for(let x of [-2.4,2.4]){box(interior,3.3,3.3,.15,x,2.03,-10.02,M.silver);box(interior,.08,3.3,.2,x,2.03,-9.9,M.dark);box(interior,3.6,.12,.2,x,3.7,-9.9,M.frame)}
picture(interior,"textures/interior-picture.jpg",11,1.5,0,4.1,-9.98);
// Light satin finish reads as silver even without an environment map.
const columnSilver=mat(0xc6d1d3,{metalness:.18,roughness:.3});
for(const x of [-7.2,7.2])cyl(interior,.62,4.1,x,2.4,3.8,columnSilver);
// Staircases turn into their rooms, rising toward the rear wall. The front
// is closed with a wall; the inward-facing side retains a framed door.
for(const x of [-13,13]) {
 const inward=x<0?1:-1;
 const stairs=new THREE.Group();stairs.position.set(x,0,-10.6);interior.add(stairs);
 for(let i=0;i<7;i++)box(stairs,2.7,.15,.37,0,.48+i*.25,1.05-i*.34,M.floor);
 const outsideX=x-inward*2.0, entranceX=x+inward*2.0;
 box(interior,.16,4.1,3.5,outsideX,2.4,-10.7,M.wall);
 box(interior,.16,4.1,.7,entranceX,2.4,-12.05,M.wall);
 box(interior,.16,4.1,.7,entranceX,2.4,-9.35,M.wall);
 box(interior,.16,.95,2.1,entranceX,4.0,-10.7,M.wall);
 for(const z of [-11.75,-9.65])box(interior,.20,3.1,.1,entranceX,1.95,z,M.frame);
 box(interior,.20,.1,2.1,entranceX,3.5,-10.7,M.frame);
 const leaf=new THREE.Group();leaf.position.set(entranceX,0,-11.7);leaf.rotation.y=-inward*Math.PI*.45;interior.add(leaf);
 box(leaf,.09,3,2,0,1.95,1,M.white);
 box(leaf,.18,.35,.06,inward*.06,1.75,1.8,M.silver);
 // The stair room beside the WC has a doorway facing the hallway.
 if (x>0) {
  for(const dx of [-1.52,1.52])box(interior,1.03,4.1,.18,x+dx,2.4,-8.95,M.wall);
  box(interior,2,.95,.18,x,4.0,-8.95,M.wall);
  for(const dx of [-1,1])box(interior,.1,3.1,.2,x+dx,1.95,-8.86,M.frame);
  box(interior,2,.1,.2,x,3.5,-8.86,M.frame);
  const door=new THREE.Group();door.position.set(x-1,0,-8.86);door.rotation.y=-Math.PI*.43;interior.add(door);
  box(door,1.95,3,.09,.975,1.95,0,M.white);
 } else box(interior,4.05,4.1,.18,x,2.4,-8.95,M.wall);
}
// Studio occupies the left rear bay, without blocking the side exit.
box(interior,.16,3.8,3.5,-16.4,2.35,-10.6,M.wall);
box(interior,1.2,3.8,.16,-20.3,2.35,-8.85,M.wall);
box(interior,1.2,3.8,.16,-17,2.35,-8.85,M.wall);
box(interior,2.1,.8,.16,-18.65,3.85,-8.85,M.wall);
for(const x of [-19.65,-17.65])box(interior,.09,2.9,.14,x,1.85,-8.8,M.frame);
const studioDoor=new THREE.Group();studioDoor.position.set(-19.65,0,-8.85);studioDoor.rotation.y=-Math.PI*.4;interior.add(studioDoor);
box(studioDoor,2,2.75,.08,1,1.83,0,M.glass);
for(const x of [0,2])box(studioDoor,.09,2.9,.14,x,1.85,0,M.frame);
sign(interior,'STUDIO',3,-18.65,4.18,-8.72);
// Glazed zone beside the right staircase, aligned with the rear passage.
for(const x of [15.5,17.1,18.7,20.3])box(interior,.08,3.3,.16,x,2.1,-9.3,M.frame);
box(interior,4.8,3.3,.08,18,2.1,-9.3,M.glass);
box(interior,4.8,.1,.16,18,3.8,-9.3,M.frame);
// Restroom enclosure: partitions extend from the rear wall to the corridor.
for(const x of [6.2,10.8])box(interior,.16,4,3.35,x,2.35,-10.75,M.wall);
// Open WC passage in the marked position, without a door leaf.
box(interior,1.45,4,.16,6.925,2.35,-9.08,M.wall);
box(interior,1.45,4,.16,10.075,2.35,-9.08,M.wall);
box(interior,1.7,.95,.16,8.5,3.875,-9.08,M.wall);
for(const x of [7.65,9.35])box(interior,.08,3.05,.2,x,1.925,-8.98,M.frame);
sign(interior,'WC',1.5,8.5,4.13,-8.95);
// Book area and student consultation
// Door/storefront is at the corridor edge, not inside the room.
const bookFacade=picture(interior,"textures/book-facade.jpg",8,3.5,-8.43,2.15,.5);
bookFacade.rotation.y=Math.PI/2;
bookFacade.material.transparent=false;
// Remove the two painted door panels from the facade, then model them open.
bookFacade.material.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  if(vMapUv.x>0.35 && vMapUv.x<0.65 && vMapUv.y>0.10 && vMapUv.y<0.625) discard;
 `);
};
for(const side of [-1,1]){
 const door=new THREE.Group();door.position.set(-8.43,0,.5+side*1.2);door.rotation.y=side*Math.PI*.43;interior.add(door);
 box(door,.06,1.84,1.18,0,1.82,-side*.59,M.glass);
 for(const dz of [0,-side*1.18])box(door,.1,1.84,.06,0,1.82,dz,M.frame);
 for(const y of [.9,2.74])box(door,.1,.06,1.18,0,y,-side*.59,M.frame);
}
box(interior,.16,.1,8,-8.5,3.94,.5,M.frame);
for(let x=-18;x<-9;x+=2.8){box(interior,2.3,2,.35,x,1.4,8,M.wood);for(let j=0;j<3;j++)box(interior,2.3,.08,.5,x,.65+j*.57,8.05,M.white)}
box(interior,3.5,1.05,1.5,13,.93,5.8,M.wood);for(let x of [11.7,14.3])for(let z of [5.3,6.3])box(interior,.15,.8,.15,x,.42,z,M.wood);for(let x of [11.6,13,14.4]){box(interior,.75,.14,.75,x,.6,8,M.blue2);for(let dx of [-.27,.27])for(let dz of [-.27,.27])box(interior,.07,.55,.07,x+dx,.3,8+dz,M.blue2)}
// Office sign uses the provided artwork and sits on the outside front fascia.
const officeSign=picture(interior,"textures/office-sign.png",12,.78,13.7,4.12,12.57);
officeSign.material.map.offset.set(43/2047,565/1390);
officeSign.material.map.repeat.set((2005-43)/2047,(825-565)/1390);
officeSign.material.alphaTest=.01; officeSign.material.depthWrite=true;
sign(interior,'FOREIGN LANGUAGE ZONE',4.7,18,4,-9.2);
box(interior,1.6,2.6,.75,-19,1.68,8,M.red); // vending machine
// plinth, entrance portal and canopy
box(exterior,W+.5,.35,D+.5,0,4.4,0,M.red); for(let x of [-20.2,20.2])box(exterior,1.1,4.3,.8,x,2.25,12.3,M.dark);
// Wider landing, front steps, and the two gently sloping side ramps.
box(ground,18,.42,4.3,0,.22,14.5,M.floor);
for(let i=0;i<5;i++)box(ground,13,.2,.9,0,.1+(4-i)*.13,17.1+i*.9,M.dark);
function ramp(x){
 const shape=new THREE.Shape();
 shape.moveTo(0,0);shape.lineTo(5.5,0);shape.lineTo(0,.55);shape.closePath();
 const geo=new THREE.ExtrudeGeometry(shape,{depth:2.5,bevelEnabled:false});
 const mesh=new THREE.Mesh(geo,M.floor);
 // local X maps along +Z, local extrusion depth spans X.
 mesh.rotation.y=-Math.PI/2;mesh.position.set(x+1.25,.08,16.6);mesh.receiveShadow=true;ground.add(mesh);
}
ramp(-7.75);ramp(7.75);
// The supplied portal is an RGBA cutout: preserve its original transparent opening.
const portal=picture(exterior,"textures/portal.png",10.2,4.1,0,2.6,12.94);
portal.material.alphaTest=0.02;
portal.material.depthWrite=true;

box(exterior,16,.18,4.8,0,5.15,14.5,M.glass);for(let x=-7;x<=7;x+=2.8)box(exterior,.1,.13,5,x,5.25,14.5,M.silver);for(let z=12.2;z<=16.8;z+=1.1)box(exterior,16,.1,.1,0,5.24,z,M.silver);
// Building upper levels: facade on all four sides, glazed windows, vertical ribs
const topY=H+5*F;
// Hollow exterior shell: upper interiors and floors remain accessible.
box(upper,W,5*F,.28,0,H+5*F/2,-D/2,M.wall);
box(upper,W,5*F,.28,0,H+5*F/2,D/2,M.wall);
for(const x of [-W/2,W/2])box(upper,.28,5*F,D,x,H+5*F/2,0,M.wall);
// Four accessible floors are approximate, derived from the reference shell.
for(let i=0;i<4;i++){
 const y=H+i*F;box(upper,W-.6,.2,D-.6,0,y,0,M.floor);
 for(const x of [-2.4,2.4]){box(upper,3.2,2.7,.15,x,y+1.5,-10.02,M.silver);box(upper,.06,2.7,.2,x,y+1.5,-9.9,M.dark)}
 const pl=document.createElement('canvas');pl.width=256;pl.height=64;const c=pl.getContext('2d');c.fillStyle='#18558a';c.fillRect(0,0,256,64);c.fillStyle='#fff';c.font='bold 34px Arial';c.textAlign='center';c.fillText('H1 · TẦNG '+(i+2),128,44);
 const tx=new THREE.CanvasTexture(pl);tx.colorSpace=THREE.SRGBColorSpace;const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.8,.7),new THREE.MeshBasicMaterial({map:tx,side:THREE.DoubleSide}));sign.position.set(0,y+2.8,-9.8);upper.add(sign);
}

for(let x=-18;x<=18;x+=6){box(upper,1.15,5*F,.32,x,H+5*F/2,12.64,M.blue2);box(upper,.7,5*F,.32,x,H+5*F/2,-12.64,M.blue)}
function windowFront(x,y,z,back=false){box(upper,3.3,1.8,.13,x,y,z,M.frame);box(upper,3.05,1.55,.16,x,y,z+(back?-.09:.09),M.glass);for(let dx of [-.75,0,.75])box(upper,.05,1.6,.2,x+dx,y,z+(back?-.14:.14),M.white)}
for(let f=0;f<5;f++){let y=H+f*F+2.05;for(let x=-15;x<=15;x+=6){windowFront(x,y,12.57);windowFront(x,y,-12.57,true)}for(let z=-9;z<=9;z+=4.5)for(let x of [-21.04,21.04]){box(upper,.14,1.7,2.65,x,y,z,M.frame);box(upper,.17,1.48,2.4,x+(x>0?.08:-.08),y,z,M.glass);box(upper,.20,1.5,.06,x+(x>0?.11:-.11),y,z,M.white)}}
// simple louvers below upper windows
for(let x=-15;x<=15;x+=6)for(let j=0;j<7;j++)box(upper,3.45,.035,.14,x,topY-4.0+j*.12,12.76,M.white);
// gently arched roof as continuous strip geometry, approximated
const vs=[],ix=[];for(let i=0;i<=40;i++){let x=-22.7+i*45.4/40;let y=topY+.52+1.9*(1-(x/22.7)**2);vs.push(x,y,-14.1,x,y,14.1);if(i<40){let k=i*2;ix.push(k,k+2,k+1,k+1,k+2,k+3)}}const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));rg.setIndex(ix);rg.computeVertexNormals();const roof=new THREE.Mesh(rg,new THREE.MeshStandardMaterial({color:0xb6c4cb,metalness:.4,roughness:.55,side:THREE.DoubleSide}));roof.castShadow=true;upper.add(roof);for(let x=-20;x<=20;x+=4){let y=topY+.54+1.9*(1-(x/22.7)**2);box(upper,.07,.08,28,x,y,0,M.white)}
// Roof lettering, placed at the rear edge as in the reference image.
function roofLettering(){
 const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=256;
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);
 ctx.font='900 178px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.lineJoin='round';ctx.lineWidth=15;ctx.strokeStyle='#ffffff';ctx.fillStyle='#ef302f';
 ctx.strokeText('ĐẠI HỌC ĐỒNG THÁP',1024,130,1900);ctx.fillText('ĐẠI HỌC ĐỒNG THÁP',1024,130,1900);
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;
 const m=new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide,depthWrite:false});
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(22,2.75),m);
 sign.position.set(0,topY+2.75,-14.18);sign.rotation.y=Math.PI;upper.add(sign);
}
roofLettering();

 // Local ground-floor collision envelope matched to the adapted footprint.
 const sx=(95/S)/42, sz=(112/S)/25, hx=21*sx, hz=12.5*sz, doorway=5*sx;
 addWalk(g,0,0,hx,hz,.28);
 addCol(g,0,-hz,hx,.15);addCol(g,(-hx-doorway)/2,hz,(hx-doorway)/2,.15);addCol(g,7.05*sx,hz,2.05*sx,.15);addCol(g,16.45*sx,hz,4.55*sx,.15);
 // Side openings at the transverse corridor remain accessible.
 for(const side of [-1,1]){
  addCol(g,side*hx,-10.25*sz,.16,2.25*sz);
  addCol(g,side*hx,4.75*sz,.16,7.75*sz);
 }
 // Exact partition segments follow the glass, leaving the modeled doors open.
 const localCol=(x,z,hw,hd)=>addCol(g,x*sx,z*sz,hw*sx,hd*sz,{lo:-1,hi:3.3});
 localCol(-8.5,-2.1,.12,1.4);localCol(-8.5,7.075,.12,5.375);
 localCol(8.5,-3.075,.12,.425);localCol(8.5,4.825,.12,4.675);
 localCol(-14.7,-3.45,6.1,.12);localCol(14.7,-3.45,6.1,.12);
 for(const x of [-7.2,7.2])localCol(x,3.8,.68,.68);
 // Upper slabs have independent walk surfaces and full-height outside guards.
 const upperStart=H*.75, floorStep=F*.75;
 for(let i=0;i<4;i++)addWalk(g,0,0,hx-.2,hz-.2,upperStart+i*floorStep+.075);
 addCol(g,0,hz,hx,.15,{lo:upperStart-.1,hi:99});
 // Reuse the existing game lift UI; ground and floors 2–4 are real walkable stops.
 const liftX=0,liftZ=-8.7*sz,stops=[['Tầng 1 · Sảnh',liftX,liftZ,.28,0,true]];
 for(let i=0;i<3;i++)stops.push([`Tầng ${i+2}`,liftX,liftZ,upperStart+i*floorStep+.075,0,true]);
 LIFTS.push({name:'H1',hp:g,stops,near:(u,v,y)=>Math.abs(u)<4.2*sx&&v>-10.2*sz&&v<-6.8*sz&&y<upperStart+3*floorStep});
 // Keep NPCs out while allowing the player to approach the open lobby.
 addCol(g,0,0,hx,hz,{npc:1});
 lbl('H1',g.position.x,25,g.position.z,1);reg('H1',g,g.position.x,g.position.z,20);
}
function h1BuildingLegacy(){
  const W=112/S,D=95/S,NF=5,FH=3.4,Ht=NF*FH,T=.25,wc=0x9dbbe6,g=new THREE.Group();g.position.set(X(1187),0,Z(535));scene.add(g);
  const fd=fac(Math.max(1,Math.round(D/4)),NF,wc),fw=fac(Math.max(1,Math.round(W/4)),NF,wc),shell=[];
  // tấm tường vỏ: UV theo phần của cả mặt nhà → ô cửa kính liền mạch giữa các mảnh (mặt trong cũng thấy ô cửa)
  const wall=(axis,c0,c1,y0,y1,pos)=>{const len=c1-c0,h=y1-y0,mid=(c0+c1)/2,geo=axis==='x'?new THREE.BoxGeometry(T,h,len):new THREE.BoxGeometry(len,h,T);
    const P=geo.attributes.position,Nn=geo.attributes.normal,U=geo.attributes.uv;
    for(let i=0;i<P.count;i++){const yy=P.getY(i)+y0+h/2;
      if(axis==='x'&&Math.abs(Nn.getX(i))>.5){const zz=P.getZ(i)+mid;U.setXY(i,Nn.getX(i)>0?(D/2-zz)/D:(zz+D/2)/D,yy/Ht)}
      if(axis==='z'&&Math.abs(Nn.getZ(i))>.5){const xx=P.getX(i)+mid;U.setXY(i,Nn.getZ(i)>0?(xx+W/2)/W:(W/2-xx)/W,yy/Ht)}}
    const m=axis==='x'?mesh(geo,[fd,fd,plain,plain,plain,plain],pos,y0+h/2,mid,g):mesh(geo,[plain,plain,plain,plain,fw,fw],mid,y0+h/2,pos,g);shell.push(m);return m};
  const DW=1.6,DH=2.9;                                                           // cửa chính đầu hồi đông: rộng 3,2 m, cao 2,9 m
  wall('z',-W/2,W/2,0,Ht,D/2-T/2);wall('z',-W/2,W/2,0,Ht,-D/2+T/2);wall('x',-D/2+T,D/2-T,0,Ht,-W/2+T/2);
  wall('x',-D/2+T,-DW,0,Ht,W/2-T/2);wall('x',DW,D/2-T,0,Ht,W/2-T/2);wall('x',-DW,DW,DH,Ht,W/2-T/2);
  {const rh=Math.min(4.2,D*.35),m=mesh(new THREE.CylinderGeometry(1,1,1,28,1,false,0,Math.PI),M(0xe4e8ec,{side:THREE.DoubleSide,metalness:.3,roughness:.5}),0,Ht,0,g);
   m.scale.set(rh,W+1,D/2+.4);m.rotation.z=Math.PI/2;shell.push(m)}
  // ----- nội thất
  const ib=boxBatch(g),tile=M(0xd8d4ca,{roughness:.4}),cream=M(0xeee7d6),wood=M(0x7a5236,{roughness:.55}),frameM=M(0x5d6268),slabM=M(0xf2f1ec,{emissive:0x9a9890,emissiveIntensity:.45}),   // tự sáng nhẹ: trần không bị ám màu cỏ từ đèn bán cầu
        lamp=M(0xffffff,{emissive:0xfff0cc,emissiveIntensity:.9}),steel=M(0xb8bdc2,{metalness:.3,roughness:.35}),signM=M(0x1f5fb8),winG=M(0x3a4a58,{roughness:.2,metalness:.3}),
        glassR=M(0xa9cde0,{transparent:true,opacity:.35,roughness:.1}),sofa=M(0x2f5d8a,{roughness:.8}),pot=M(0x9a7b5a),leafM=M(0x4f7d35);
  const IW0=-W/2+T,IW1=W/2-T,ID0=-D/2+T,ID1=D/2-T,LX=W/2-10,CZ=1.5;           // LX: ranh giới sảnh (phía đông), CZ: nửa bề rộng hành lang
  const XS0=W/2-9.75,XS1=IW1,ZS1=ID1,ZS0=ZS1-3,LDG=1.4,FX0=XS0+LDG,FX1=XS1-LDG,LW=1.42,ZA=ZS1-.75,ZB=ZS0+.75,SMZ=(ZS0+ZS1)/2;   // giếng thang
  ib(IW1-IW0,.15,ID1-ID0,0,.075,0,tile);                                          // sàn trệt
  for(let i=1;i<=NF;i++){const y=i*FH;                                            // sàn tầng 2–5 (chừa giếng thang) / trần tầng 5
    if(i<NF){ib(LX-IW0,.3,2*CZ,(IW0+LX)/2,y,0,slabM);ib(IW1-LX,.3,ZS0-ID0,(LX+IW1)/2,y,(ID0+ZS0)/2,slabM);ib(FX0-LX,.3,ZS1-ZS0,(LX+FX0)/2,y,SMZ,slabM)}
    else ib(IW1-IW0,.3,ID1-ID0,0,y,0,slabM);
    for(let x=IW0+3;x<LX;x+=4.5)ib(1.2,.04,.6,x,y-.17,0,lamp);for(const xx of[LX+2.5,LX+6.5])for(const zz of[-7,-2.5])ib(1.2,.04,1.2,xx,y-.17,zz,lamp)}
  for(const s of[-1,1])ib(LX-IW0,Ht,ID1-CZ,(IW0+LX)/2,Ht/2,s*(CZ+(ID1-CZ)/2),cream);   // 2 dãy phòng (kín) dọc hành lang
  for(let i=0;i<NF;i++){const yb=i*FH+.15;
    for(let x=IW0+2.2;x<LX-1.5;x+=4.6)for(const s of[-1,1]){const zf=s*(CZ-.03);
      ib(1.0,2.2,.06,x,yb+1.1,zf,wood);ib(1.2,2.35,.04,x,yb+1.17,s*(CZ-.01),frameM);ib(.42,.16,.03,x+.85,yb+1.85,s*(CZ-.05),signM);
      if(x+2.3<LX-.8){ib(1.5,1.0,.05,x+2.3,yb+1.55,zf,winG);ib(1.62,1.12,.03,x+2.3,yb+1.55,s*(CZ-.01),frameM)}}}
  // cầu thang: vế A sát tường bắc lên chiếu nghỉ giữa (đông), vế B quay lại lên tầng trên (tây); tường giữa 2 vế; lan can kính quanh giếng
  const steps=(xa,ya,xb,yb,zc)=>{const n=Math.max(1,Math.round((yb-ya)/.17)),dx=(xb-xa)/n;for(let k=0;k<n;k++){const top=ya+(yb-ya)*(k+1)/n;ib(Math.abs(dx)+.01,.36,LW,xa+dx*(k+.5),top-.18,zc,slabM)}};
  ib(FX1-FX0,Ht,.12,(FX0+FX1)/2,Ht/2,SMZ,cream);
  for(let i=0;i<NF-1;i++){const yf=i*FH+.15,ym=i*FH+FH/2+.15,yn=(i+1)*FH+.15;ib(LDG,.3,ZS1-ZS0,FX1+LDG/2,ym-.15,SMZ,slabM);steps(FX0,yf,FX1,ym,ZA);steps(FX1,ym,FX0,yn,ZB)}
  const rail=(x1,z1,x2,z2,y)=>{const L=Math.hypot(x2-x1,z2-z1),ax=Math.abs(x2-x1)>Math.abs(z2-z1),cx=(x1+x2)/2,cz=(z1+z2)/2;
    ib(ax?L:.05,.05,ax?.05:L,cx,y+1.0,cz,steel);ib(ax?L:.02,.85,ax?.02:L,cx,y+.5,cz,glassR);for(let t=0;t<=L+.01;t+=1.2)ib(.05,1.0,.05,ax?Math.min(x1,x2)+t:x1,y+.5,ax?z1:Math.min(z1,z2)+t,steel)};
  for(let i=1;i<NF;i++)rail(FX0,ZS0,XS1,ZS0,i*FH+.15);rail(FX0,SMZ,FX0,ZS1,(NF-1)*FH+.15);
  // sảnh trệt: lễ tân, ghế chờ, chậu cây, cửa kính mở 2 bên, mái đón ngoài cửa
  ib(3.6,1.05,.8,LX+5.2,.15+.52,-7.6,wood);ib(3.8,.06,1.0,LX+5.2,.15+1.08,-7.6,M(0xeeeae0));
  for(const zz of[-3.4,-1.2]){ib(2.2,.45,.8,LX+6,.15+.22,zz,sofa);ib(2.2,.5,.18,LX+6,.15+.6,zz-.4,sofa)}
  // 2 thang máy trên mặt đông dãy phòng phía nam (giếng thang máy nằm trong dãy phòng): cửa inox, khung, nút gọi.
  // Thang máy chỉ chạy tầng 1–4 (theo yêu cầu); tầng 5 đi thang bộ → tầng 5 không có cửa thang máy
  const EZ=[-3.5,-10.3],LIFT_TOP=NF-2;                                            // tầng cao nhất có thang máy (chỉ số 0 = tầng 1)
  for(let i=0;i<=LIFT_TOP;i++){const yb=i*FH+.15;for(const ez of EZ){ib(.05,2.6,1.5,LX+.025,yb+1.3,ez,frameM);ib(.06,2.3,1.1,LX+.05,yb+1.15,ez,steel);
    ib(.07,2.3,.02,LX+.06,yb+1.15,ez,frameM);ib(.06,.22,.12,LX+.05,yb+1.2,ez+.85,M(0xf3c64a))}}
  for(const[xx,zz]of[[IW1-.7,-DW-1],[IW1-.7,DW+1],[LX+.8,-ID1+.8]]){ib(.6,.6,.6,xx,.15+.3,zz,pot);mesh(new THREE.IcosahedronGeometry(.6,1),leafM,xx,.15+1.3,zz,g,false)}
  for(const s of[-1,1])ib(.04,DH-.1,1.5,IW1-.12,DH/2,s*(DW+.75),glassR);
  ib(2.6,.25,5.2,W/2+1.3,DH+.3,0,slabM);for(const s of[-1,1])ib(.18,DH+.2,.18,W/2+2.4,(DH+.2)/2,s*2.4,steel);
  ib.flush();
  g.children.forEach(m=>{if(m.isMesh&&!shell.includes(m)){m.castShadow=false;m.receiveShadow=false}});   // nội thất sáng, không đổ bóng thừa
  // logo + biển tầng (chữ trên canvas), đèn sảnh
  {const lg=new THREE.Mesh(new THREE.CircleGeometry(1.3,48),new THREE.MeshBasicMaterial({map:logoTex}));lg.position.set(LX+.03,2.5,(CZ+ZS0)/2);lg.rotation.y=Math.PI/2;g.add(lg);
   const pl=new THREE.PointLight(0xfff2d8,22,18,1.6);pl.position.set(LX+5,2.7,-3);g.add(pl);
   for(let i=0;i<NF;i++){const c=document.createElement('canvas');c.width=512;c.height=128;const k=c.getContext('2d');k.fillStyle='#1f5fb8';k.fillRect(0,0,512,128);
     k.fillStyle='#fff';k.font=`700 64px ${FF}`;k.textAlign='center';k.fillText(i?`H1 · TẦNG ${i+1}`:'H1 · SẢNH',256,86,490);
     const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const p=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.6),new THREE.MeshBasicMaterial({map:t}));
     p.position.set(LX+.03,i*FH+.15+2.35,-(CZ+ID1)/2);p.rotation.y=Math.PI/2;g.add(p)}}
  // ----- đi lại
  addWalk(g,0,0,(IW1-IW0)/2,(ID1-ID0)/2,.15);
  for(let i=1;i<NF;i++){const y=i*FH+.15;addWalk(g,(IW0+LX)/2,0,(LX-IW0)/2,CZ,y);addWalk(g,(LX+IW1)/2,(ID0+ZS0)/2,(IW1-LX)/2,(ZS0-ID0)/2,y);addWalk(g,(LX+FX0)/2,SMZ,(FX0-LX)/2,(ZS1-ZS0)/2,y)}
  for(let i=0;i<NF-1;i++){const yf=i*FH+.15,ym=i*FH+FH/2+.15,yn=(i+1)*FH+.15;addWalk(g,FX1+LDG/2,SMZ,LDG/2,(ZS1-ZS0)/2,ym);
    addWalk(g,(FX0+FX1)/2,ZA,(FX1-FX0)/2,LW/2,yf,ym,'x');addWalk(g,(FX0+FX1)/2,ZB,(FX1-FX0)/2,LW/2,yn,ym,'x')}
  const G0={lo:-5,hi:2.2};
  addCol(g,0,0,W/2+.4,D/2+.4,{npc:1});                                              // NPC / cây không vào trong nhà
  addCol(g,0,D/2-T/2,W/2,T/2+.05);addCol(g,0,-D/2+T/2,W/2,T/2+.05);addCol(g,-W/2+T/2,0,T/2+.05,D/2);
  addCol(g,W/2-T/2,(-D/2-DW)/2,T/2+.05,(D/2-DW)/2);addCol(g,W/2-T/2,(D/2+DW)/2,T/2+.05,(D/2-DW)/2);addCol(g,W/2-T/2,0,T/2+.05,DW,{lo:2.2,hi:99});
  for(const s of[-1,1])addCol(g,(IW0+LX)/2,s*(CZ+(ID1-CZ)/2),(LX-IW0)/2,(ID1-CZ)/2);  // dãy phòng
  addCol(g,(FX0+FX1)/2,SMZ,(FX1-FX0)/2,.08);                                        // tường giữa 2 vế
  for(let i=0;i<NF;i++)addCol(g,(FX0+XS1)/2,ZS0,(XS1-FX0)/2,.06,{lo:i*FH,hi:i*FH+3.2});   // lan can giếng thang theo từng tầng
  addCol(g,FX0,(SMZ+ZS1)/2,.06,(ZS1-SMZ)/2,{lo:(NF-1)*FH,hi:99});
  addCol(g,LX+5.2,-7.6,1.9,.5,G0);for(const zz of[-3.4,-1.2])addCol(g,LX+6,zz-.1,1.1,.5,G0);
  // thang máy: đứng trước cửa (bất kỳ tầng nào) → nút ⇅; tới nơi đứng quay lưng về cửa thang, camera phía trước nhìn chéo vào
  {const st=[];for(let i=0;i<=LIFT_TOP;i++)st.push([i?`Tầng ${i+1}`:'Tầng 1 · Sảnh',LX+1.3,-6.9,i*FH+.15,Math.PI/2,true]);
   LIFTS.push({name:'H1 (tầng 5 đi thang bộ)',hp:g,stops:st,near:(u,v,y)=>y<LIFT_TOP*FH+1.5&&u>LX&&u<LX+2.6&&v>-11.8&&v<-2})}
  {const c=document.createElement('canvas');c.width=512;c.height=64;const k=c.getContext('2d');k.fillStyle='#2b3138';k.fillRect(0,0,512,64);k.fillStyle='#f3c64a';k.font=`700 40px ${FF}`;k.textAlign='center';k.fillText('THANG MÁY',256,46);
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const sm=new THREE.MeshBasicMaterial({map:t});
   for(let i=0;i<=LIFT_TOP;i++)for(const ez of EZ){const p=new THREE.Mesh(new THREE.PlaneGeometry(1.4,.18),sm);p.position.set(LX+.04,i*FH+.15+2.75,ez);p.rotation.y=Math.PI/2;g.add(p)}}
  for(const[xx,zz]of[[IW1-.7,-DW-1],[IW1-.7,DW+1],[LX+.8,-ID1+.8]])addCol(g,xx,zz,.45,.45,G0);
  for(const s of[-1,1])addCol(g,W/2+2.4,s*2.4,.15,.15);                             // cột mái đón
  lbl('H1',X(1187),Ht+8,Z(535),1);reg('H1',g,X(1187),Z(535),Ht)}
function aBuilding(){
  const g=new THREE.Group();g.position.set(X(1077),0,Z(772));g.rotation.y=Math.PI/2;scene.add(g);const b=boxBatch(g); // x cục bộ +: Bắc; z cục bộ +: Đông (mặt trước)
  const L=120/S,D=45/S,FH=3.6,N=3,H=FH*N,F=D/2,x0=-L/2,x1=L/2,CX0=x0+2.6,CX1=x1-5.2,CR=2.0;
  const brickT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const k=c.getContext('2d');k.fillStyle='#d9cfc4';k.fillRect(0,0,128,128);
    for(let y=0;y<16;y++)for(let x=0;x<8;x++){k.fillStyle=['#a5452c','#b24e33','#9a3f28','#ad4a30'][(x*3+y)%4];k.fillRect(x*16+(y%2)*8+1,y*8+1,14,6)}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,6);t.colorSpace=THREE.SRGBColorSpace;return t})();
  const brick=M(0xffffff,{map:brickT,roughness:.9}),white=M(0xf3f1ea),cream=M(0xe6e2d6),base=M(0xd8cdb8),frame=M(0xfafafa),
        glass=M(0x46576a,{roughness:.25,metalness:.35,emissive:0xffd59a,emissiveIntensity:0}),dark=M(0x2c3238);winMats.push(glass);
  const win=(x,y,z,w,h)=>{b(w+.2,h+.2,.05,x,y,z+.02,frame);b(w,h,.06,x,y,z+.05,glass);b(.06,h,.08,x,y,z+.07,frame)};
  // thân nhà: chân bệ, tường phòng lùi sau hành lang, sàn hành lang + lan can đặc trắng, gờ mái
  b(L,.6,D+.2,0,.3,0,base);
  b(CX1-CX0,H,D-CR,(CX0+CX1)/2,H/2,-CR/2,cream);
  for(let i=0;i<=N;i++){const y=i*FH;if(i>0)b(CX1-CX0,.35,CR+.2,(CX0+CX1)/2,y,F-CR/2,white);
    if(i>0&&i<N+1)b(CX1-CX0,1.05,.25,(CX0+CX1)/2,y+.52,F-.1,white)}
  b(L+.6,.9,D+.6,0,H+.45,0,white);b(L,.3,D,0,H+.05,0,M(0xc9c9c4));
  // cửa sổ + cửa đi trên tường hành lang và mặt sau
  const bays=7,bw=(CX1-CX0)/bays;
  for(let i=0;i<N;i++){const yc=i*FH+1.75;for(let j=0;j<bays;j++){const cx=CX0+(j+.5)*bw;
    win(cx-.8,yc+.25,F-CR,1.1,1.3);b(.9,2.1,.06,cx+.9,i*FH+.6+1.05,F-CR+.03,dark);
    win(cx-.7,yc+.2,-F,1.0,1.3);win(cx+.7,yc+.2,-F,1.0,1.3)}}
  // cột gạch đỏ suốt chiều cao (trước + sau)
  for(let j=0;j<=bays;j++){const x=CX0+j*bw;b(.6,H+.3,.5,x,(H+.3)/2,F+.05,brick);b(.6,H+.3,.4,x,(H+.3)/2,-F-.1,brick)}
  // đầu trái (Nam): tường gạch, khung góc trắng, cầu thang ngoài gấp khúc thành đặc trắng
  b(.4,H,D-CR,CX0-.2,H/2,-CR/2,brick);for(let i=0;i<N;i++){const fy=i?i*FH+.175:.6,top=(i+1)*FH;b(.4,top-fy-2.3,CR,CX0-.2,(fy+2.3+top)/2,F-CR/2,brick)}b(.6,H+.3,.6,CX0-.2,(H+.3)/2,F,white);b(.6,H+.3,.6,CX0-.2,(H+.3)/2,-F,white);
  // vế thang chạy dọc tường đầu hồi, đổi chiều mỗi tầng; chiếu nghỉ ở 2 đầu mỗi tầng
  const SZ=F-1.0,SXo=x0+.65,SXi=x0+1.75,SL=2*SZ-1.6,LW=1.05;
  for(let i=1;i<=N-1;i++){b(2.2,.3,1.6,x0+1.2,i*FH,SZ,white);b(2.2,1.0,.12,x0+1.2,i*FH+.65,SZ+.86,white)}        // chiếu nghỉ tầng (trước) + thành
  for(let i=0;i<N-1;i++){const y=i*FH+FH/2;b(2.2,.3,1.6,x0+1.2,y,-SZ,white);b(2.2,1.0,.12,x0+1.2,y+.65,-SZ-.86,white)} // chiếu nghỉ giữa (sau) + thành
  for(let i=0;i<N;i++)for(const z of[SZ,-SZ])if(z>0?i>0:i<N-1)b(.12,1.0,1.6,x0+.06,(z>0?i*FH:i*FH+FH/2)+.65,z,white);     // thành ngoài chiếu nghỉ
  b.flush();
  // vế thang: ya = cao độ đầu phía trước (+z), yb = đầu phía sau (−z); thành đặc trắng bên ngoài / lan can giữa 2 làn
  const nosM=M(0xd7d4cc),railM=M(0xd3d7da,{metalness:.3,roughness:.4});
  const flight=(x,ya,yb,outer)=>{const rise=yb-ya,sl=Math.hypot(SL,rise),fl=new THREE.Group();fl.position.set(x,(ya+yb)/2,0);fl.rotation.x=Math.atan2(rise,SL);g.add(fl);
    mesh(new THREE.BoxGeometry(LW,.3,sl),white,0,0,0,fl);
    for(let k=1;k<sl/.32;k++)mesh(new THREE.BoxGeometry(LW-.04,.025,.05),nosM,0,.16,-sl/2+k*.32,fl,false);       // gờ bậc
    if(outer){mesh(new THREE.BoxGeometry(.12,1.0,sl),white,-LW/2-.06,.65,0,fl);mesh(new THREE.BoxGeometry(.05,.9,sl),railM,LW/2+.02,.6,0,fl)}};
  for(let i=0;i<N-1;i++){const ym=i*FH+FH/2;flight(SXo,i?i*FH:.45,ym,true);flight(SXi,(i+1)*FH,ym,false)}
  // tháp thang tròn trắng + vách kính phía trước, cao hơn mái
  const tx=CX1-.4,tz=F-1.2,tr=2.4,TH=H+2.4;
  mesh(new THREE.CylinderGeometry(tr,tr,TH,40),white,tx,TH/2,tz,g);
  {const gt=(()=>{const c=document.createElement('canvas');c.width=256;c.height=256;const k=c.getContext('2d');k.fillStyle='#4d6276';k.fillRect(0,0,256,256);k.fillStyle='#f5f5f2';
     for(let x=0;x<=256;x+=32)k.fillRect(x-3,0,6,256);for(let y=0;y<=256;y+=36)k.fillRect(0,y-3,256,6);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.repeat.set(1,2.2);t.wrapT=THREE.RepeatWrapping;return t})();
   mesh(new THREE.CylinderGeometry(tr+.06,tr+.06,TH-3.6,40,1,true,-.95,1.9),M(0xffffff,{map:gt,roughness:.2,metalness:.3,side:THREE.DoubleSide}),tx,3.6+(TH-3.6)/2-.4,tz,g)}
  mesh(new THREE.CylinderGeometry(tr+.25,tr+.25,.5,40),white,tx,TH+.2,tz,g);
  // khối đầu hồi phải (Bắc) trắng, cửa sổ nhỏ chồng tầng, cạnh gạch
  const b2=boxBatch(g);
  b2(x1-CX1,H,D,(CX1+x1)/2,H/2,0,white);b2(.6,H+.3,.5,CX1,(H+.3)/2,-F-.1,brick);
  for(let i=0;i<N;i++){const yc=i*FH+1.9;for(const z of[-2.2,0,2.2])b2(.06,1.1,1.6,x1+.03,yc,z,glass);for(const x of[CX1+1.6,x1-1.4])b2(1.4,1.1,.06,x,yc,-F-.03,glass)}
  // sảnh mái ngói đỏ viền xanh dương, 4 cột trắng, trước tháp
  const px=tx,pz=F+2.4;for(const dx of[-2.6,2.6])for(const dz of[-1.6,1.9])b2(.4,3.2,.4,px+dx,1.6,pz+dz,white);
  b2(6.4,.35,4.6,px,3.3,pz+.15,M(0x2357c7));b2.flush();
  const tileM=M(0xd1572e,{side:THREE.DoubleSide,roughness:.8});mesh(hipRoofGeo(7.2,5.2,1.5),tileM,px,3.5,pz+.15,g);
  mesh(new THREE.BoxGeometry(L,.3,.5),base,0,.15,F+.35,g);addWalk(g,0,F+.35,L/2,.25,.3);   // bậc lên chân bệ dọc mặt trước
  addWalk(g,0,0,L/2,D/2+.1,.6);addCol(g,0,0,L/2,D/2+.1,{top:.6});                          // chân bệ 0,6 m (hành lang trệt)
  for(let i=1;i<N;i++)addWalk(g,(CX0-.45+CX1)/2,F-CR/2,(CX1-CX0+.45)/2,CR/2,i*FH+.175);      // sàn hành lang tầng 2, 3
  for(let i=1;i<=N-1;i++)addWalk(g,x0+1.2,SZ,1.1,.8,i*FH+.15);                               // chiếu nghỉ tầng
  for(let i=0;i<N-1;i++){const ym=i*FH+FH/2+.15;addWalk(g,x0+1.2,-SZ,1.1,.8,ym);            // chiếu nghỉ giữa
    addWalk(g,SXo,0,LW/2,SL/2,ym,i?i*FH+.15:.6);addWalk(g,SXi,0,LW/2,SL/2,ym,(i+1)*FH+.15)}  // 2 vế (y0 = đầu sau, y1 = đầu trước)
  addCol(g,(CX0+CX1)/2,-CR/2,(CX1-CX0)/2,(D-CR)/2);                                          // dãy phòng (chưa dựng bên trong)
  addCol(g,(CX1+x1)/2,0,(x1-CX1)/2,D/2);addCol(g,tx,tz,tr,tr);                               // khối đầu hồi Bắc, tháp thang tròn
  addCol(g,CX0-.2,-CR/2,.2,(D-CR)/2);addCol(g,CX0-.2,F,.3,.3);                               // tường đầu hồi Nam (chừa cửa hành lang) + cột góc
  for(let j=0;j<=bays;j++)addCol(g,CX0+j*bw,F+.05,.3,.25);                                   // cột gạch mặt trước
  for(let i=1;i<N;i++)addCol(g,(CX0+CX1)/2,F-.1,(CX1-CX0)/2,.14,{lo:i*FH+.1,hi:i*FH+2.5});  // lan can đặc hành lang tầng trên
  addCol(g,x0+.06,0,.08,F,{lo:1.2,hi:99});addCol(g,x0+1.2,0,.05,SZ-.8,{lo:1.2,hi:99});        // thành ngoài cầu thang, lan can giữa 2 làn
  addCol(g,x0+1.2,SZ+.86,1.1,.08,{lo:1.2,hi:99});addCol(g,x0+1.2,-SZ-.86,1.1,.08,{lo:1.2,hi:99});
  for(const dx of[-2.6,2.6])for(const dz of[-1.6,1.9])addCol(g,px+dx,pz+dz,.22,.22);          // 4 cột sảnh
  
  lbl('A',X(1077),H+5,Z(772),1);reg('A',g,X(1077),Z(772),H)}
// --- GIẢNG ĐƯỜNG 1 (GĐ1) – dựng theo bộ tham chiếu 6 góc: hội trường tường xám chân đá hộc, dải cửa chớp lấy sáng, mái ngói cam 4 mái 2 tầng,
//     hành lang 3 phía cột gạch cam + lan can inox, vách ốp sáng giữa mặt trước, bậc cấp đá + thành vịn hồng, mái nhô trên lối vào, lam đứng trắng hai hông.
//     Nền 24,2 × 18,4 m (≈ 447 m², giữ đúng số liệu hiệu chỉnh tỉ lệ); mặt trước quay về đường nội bộ phía nam. Mặt sau/phải là ước dựng.
function hipRoofGeo(w,d,h){const r=Math.max(0,(w-d)/2),A=[-w/2,0,-d/2],B=[w/2,0,-d/2],C=[w/2,0,d/2],D=[-w/2,0,d/2],R1=[-r,h,0],R2=[r,h,0];
  const tri=[D,C,R2,D,R2,R1,B,A,R1,B,R1,R2,C,B,R2,A,D,R1],p=new Float32Array(tri.flat()),uv=new Float32Array(tri.length*2);
  tri.forEach((v,i)=>{uv[i*2]=v[0]/2.2;uv[i*2+1]=(v[2]+v[1]*1.4)/2.2});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.computeVertexNormals();return g}
function gd1Building(){
  const g=new THREE.Group();g.position.set(X(1573),0,Z(791));g.rotation.y=-Math.PI/2;scene.add(g);const b=boxBatch(g); // xoay 90° theo yêu cầu: mặt tiền + bậc cấp quay về hướng tây (phía Cổng A / A2–A3)
  const W=24.2,D=18.4,CW=17.6,CF=4.6,CB=-D/2,CZ=(CF+CB)/2,CD=CF-CB,CH=7.0,PL=1.2;
  const tileT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const k=c.getContext('2d');k.fillStyle='#c4572c';k.fillRect(0,0,128,128);
    for(let y=0;y<128;y+=16){k.fillStyle='#9e3f1e';k.fillRect(0,y+12,128,4);for(let x=(y/16)%2*8;x<128;x+=16){k.fillStyle='rgba(255,190,150,.18)';k.fillRect(x,y,7,11)}}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t})();
  const stoneT=(()=>{const c=document.createElement('canvas');c.width=256;c.height=64;const k=c.getContext('2d');k.fillStyle='#4d5054';k.fillRect(0,0,256,64);
    for(let i=0;i<70;i++){k.fillStyle=['#7a7d80','#8e9194','#666a6e','#a3a5a7'][i%4];k.beginPath();k.ellipse(Math.random()*256,Math.random()*64,6+Math.random()*9,4+Math.random()*6,Math.random()*3,0,7);k.fill()}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(6,1);t.colorSpace=THREE.SRGBColorSpace;return t})();
  const tile=M(0xffffff,{map:tileT,side:THREE.DoubleSide,roughness:.8}),stone=M(0xffffff,{map:stoneT,roughness:1}),wall=M(0xd5d8db),white=M(0xf4f4f2),
        brick=M(0xc8642f,{roughness:.9}),dark=M(0x2b3036),steel=M(0xd3d7da,{metalness:.6,roughness:.35}),granite=M(0x3b3e44,{roughness:.6}),pink=M(0xd9a99c),
        panel=M(0xe2dccf),vent=M(0x3a3f45);
  // nền hành lang nâng 1,2 m bọc đá hộc + khối hội trường (chân đá, tường xám)
  b(W,PL,D,0,PL/2,0,stone);b(W+.1,.12,D+.1,0,PL+.06,0,M(0xb9b4ab));
  b(CW,CH-PL,CD,0,PL+(CH-PL)/2,CZ,wall);
  // trụ áp tường trắng + ô thông gió (mặt sau và hai hông)
  for(let x=-CW/2;x<=CW/2+.01;x+=CW/4){b(.5,CH-PL,.25,x,PL+(CH-PL)/2,CB-.13,white)}
  for(const x of[-CW/2+2.2,0,CW/2-2.2]){b(1.6,.5,.06,x,3.6,CB-.05,vent);b(1.8,.12,.08,x,3.3,CB-.07,white)}
  // dải cửa chớp lấy sáng trên đỉnh hội trường
  b(CW-.6,1.6,CD-.6,0,CH+.8,CZ,M(0xcfd2d5));
  for(let i=0;i<5;i++){const y=CH+.35+i*.28;b(CW-.3,.06,.12,0,y,CF-.25,dark);b(CW-.3,.06,.12,0,y,CB+.25,dark);b(.12,.06,CD-.4,CW/2-.25,y,CZ,dark);b(.12,.06,CD-.4,-CW/2+.25,y,CZ,dark)}
  // lam đứng trắng hai hông (phần sau, phía trên mái hành lang)
  for(const s of[-1,1])for(let z=CB+1;z<CB+8.6;z+=1.25)b(.8,4.6,.22,s*(CW/2+.4),PL+3.7,z,white);
  // mặt trước hội trường: vách ốp sáng giữa + 2 cửa song sắt hai bên
  b(7,4.6,.12,0,PL+2.3,CF+.06,panel);for(let i=1;i<4;i++)b(.04,4.6,.14,-3.5+i*1.75,PL+2.3,CF+.07,M(0xcfc8b8));b(7,.04,.14,0,PL+2.3,CF+.07,M(0xcfc8b8));
  for(const s of[-1,1]){b(1.8,2.8,.1,s*6.3,PL+1.4,CF+.05,dark);for(let i=0;i<7;i++)b(.05,2.8,.14,s*6.3-.8+i*.27,PL+1.4,CF+.08,white)}
  // cột gạch cam: hàng trước + hai hông
  const cols=[[-11.7,8.8],[-7.6,8.8],[-3.9,8.8],[3.9,8.8],[7.6,8.8],[11.7,8.8]];for(const s of[-1,1])for(const z of[4.6,0,-4.6,-8.8])cols.push([s*11.7,z]);
  for(const[x,z]of cols)b(.75,4.2,.75,x,PL+2.1,z,brick);
  // dầm viền trắng trên hàng cột
  b(W,.55,.4,0,PL+4.3,8.8,white);for(const s of[-1,1])b(.4,.55,D,s*11.7,PL+4.3,0,white);
  // lan can inox giữa các cột (chừa lối bậc cấp ở giữa)
  const rail=(x1,z1,x2,z2)=>{const L=Math.hypot(x2-x1,z2-z1),cx=(x1+x2)/2,cz=(z1+z2)/2,ax=Math.abs(x2-x1)>Math.abs(z2-z1);
    for(const y of[PL+1.0,PL+.62,PL+.3])b(ax?L:.05,.05,ax?.05:L,cx,y,cz,steel);for(let t=0;t<=L;t+=1.6)b(.06,1.0,.06,ax?x1+Math.sign(x2-x1)*t:x1,PL+.5,ax?z1:z1+Math.sign(z2-z1)*t,steel)};
  rail(-11.3,8.8,-4.3,8.8);rail(4.3,8.8,11.3,8.8);for(const s of[-1,1])rail(s*11.7,-8.4,s*11.7,8.4);
  // bậc cấp đá rộng giữa mặt trước + thành vịn hồng có tay vịn inox
  for(let i=0;i<5;i++)b(7.2,.24,.36,0,PL-.12-i*.24,9.2+.18+i*.36,granite);
  for(const s of[-1,1]){const m=b;m(.45,PL,2.2,s*3.85,PL/2,10.1,pink);b(.06,.06,2.4,s*3.85,PL+.9,10.1,steel)}
  b.flush();
  for(const s of[-1,1]){const tr=mesh(new THREE.BoxGeometry(.45,.35,2.6),pink,s*3.85,PL+.55,10.15,g);tr.rotation.x=.42}
  // mái: mái chính 4 mái trên dải cửa chớp, mái hành lang bao quanh (phần trong khuất trong khối hội trường), mái nhô nhỏ trên lối vào
  mesh(hipRoofGeo(CW+1.8,CD+1.8,3.0),tile,0,CH+1.6,CZ,g);
  mesh(new THREE.BoxGeometry(CW+1.9,.35,CD+1.9),white,0,CH+1.6,CZ,g);
  mesh(hipRoofGeo(W+.8,D+1,2.4),tile,0,PL+4.55,0,g);
  mesh(new THREE.BoxGeometry(W+.9,.3,D+1.1),white,0,PL+4.5,0,g).material=white;
  mesh(hipRoofGeo(8.6,3.6,1.2),tile,0,PL+4.75,9.6,g);mesh(new THREE.BoxGeometry(8.7,.3,3.7),white,0,PL+4.7,9.6,g);
  // loa phát thanh + khối kỹ thuật trên mái
  {const s=mesh(new THREE.ConeGeometry(.35,.7,12,1,true),MC(0xd8dadc),5.5,CH+3.5,CZ+3,g);s.rotation.x=-Math.PI/2.4}mesh(new THREE.BoxGeometry(3,1,2),MC(0xc9ccd0),-4,CH+3.2,CZ-4.5,g);
  addWalk(g,0,0,W/2+.05,D/2+.05,PL+.12);                                        // mặt nền hành lang (cao 1,32 m)
  for(let i=0;i<5;i++)addWalk(g,0,9.2+.18+i*.36,3.6,.18,PL-i*.24);             // 5 bậc cấp, mỗi bậc 24 cm
  addCol(g,0,0,W/2+.05,D/2+.05,{top:PL+.12});                                   // bệ đá: từ dưới đất bị chặn, đã lên nền thì đi qua
  addCol(g,0,10.1,3.6,.9,{npc:1});                                              // NPC không đi xuyên bậc cấp
  addCol(g,0,CZ,CW/2+.1,CD/2+.1);                                               // khối hội trường (chưa dựng bên trong)
  for(const[x,z]of cols)addCol(g,x,z,.38,.38);                                  // cột gạch cam
  for(const[x1,z1,x2,z2]of[[-11.3,8.8,-4.3,8.8],[4.3,8.8,11.3,8.8],[-11.7,-8.4,-11.7,8.4],[11.7,-8.4,11.7,8.4]])
    addCol(g,(x1+x2)/2,(z1+z2)/2,Math.max(.08,Math.abs(x2-x1)/2),Math.max(.08,Math.abs(z2-z1)/2),{lo:PL,hi:PL+3});   // lan can inox (khi đứng trên nền)
  for(const s of[-1,1])addCol(g,s*3.85,10.1,.25,1.3);                           // thành vịn hồng 2 bên bậc
  lbl('GĐ1',X(1573),CH+6,Z(791),1);reg('GĐ1',g,X(1573),Z(791),CH+4,'bieu')}
// --- A7 (Trường Sư phạm): 2 tầng, hành lang cột trắng, mái ngói cam, cửa xanh ngọc, biển xanh dương (dựng theo ảnh) ---
function tileTex(rx,ry){const c=document.createElement('canvas');c.width=c.height=128;const k=c.getContext('2d');k.fillStyle='#b5605a';k.fillRect(0,0,128,128);
  k.strokeStyle='#d9a08f';k.lineWidth=5;for(let i=0;i<2;i++)for(let j=0;j<2;j++){k.beginPath();k.arc(i*64+32,j*64+32,26,0,7);k.stroke()}
  k.strokeStyle='#8f3f3c';k.lineWidth=3;k.strokeRect(1,1,126,126);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
function a7Building(){
  const W=185/S,D=45/S,z0=-D/2,H1=4.0,HT=8.2,g=new THREE.Group();g.position.set(X(1827),0,Z(815));scene.add(g);   // mặt tiền hướng -z (về phía vườn)
  const b=(w,h,d,x,y,z,c)=>box(w,h,d,x,y,z,c,g),white=0xf6f6f2,cream=0xe6e3d6,mint=0xa8d4c4,glass=0x3a4a58,brick=0xd8742b;
  b(W,HT,D-3,0,HT/2,1.5,cream);                                  // khối phòng học (lùi 3 m tạo hành lang)
  b(W,.4,3.2,0,H1,z0+1.6,white);b(W,.5,.4,0,H1-.15,z0+.2,white);   // sàn hành lang tầng 2 + dầm
  b(W+1,.3,3.4,0,HT-.1,z0+1.5,white);                            // trần hành lang tầng 2
  const nb=8,bw=W/nb;
  for(let i=0;i<=nb;i++){const th=(i===3||i===5);b(th?1:.5,HT,th?.7:.5,-W/2+i*bw,HT/2,z0+.3,white)}   // cột vuông trắng
  b(W,1,.3,0,H1+.7,z0+.25,brick);b(W,.06,.06,0,H1+1.25,z0+.25,0xcfd3d6);  // lan can gạch cam tầng 2
  b(W,1.2,.1,0,.6,z0+3.05,0xf2f2ee);                              // chân tường ốp gạch men trắng
  const win=(x,y,w,h)=>{b(w,h,.12,x,y,z0+3.08,mint);b(w-.25,h-.25,.14,x,y,z0+3.1,glass);b(.06,h-.2,.16,x,y,z0+3.12,0xe8f0ee)};
  for(let i=0;i<nb;i++){const xc=-W/2+(i+.5)*bw;
    if(i%2===0){b(1.7,2.7,.12,xc-1.2,1.35+.1,z0+3.08,mint);b(1.4,1.2,.14,xc-1.2,2.3,z0+3.1,glass);win(xc+1.5,1.9,1.4,1.5)}
    else{win(xc-1.2,1.9,1.4,1.5);win(xc+1.2,1.9,1.4,1.5)}
    b(2.6,.45,.1,xc,3.35,z0+3.08,0x5b6670);                       // ô thoáng
    win(xc-1.3,H1+2.2,1.3,1.5);win(xc+1.3,H1+2.2,1.3,1.5);b(2.6,.45,.1,xc,HT-.7,z0+3.08,0x5b6670);
    if([1,2,5,6].includes(i))b(bw-.7,1,.2,xc,.5,z0+.3,brick)}      // tường gạch cam thấp
  const rh=2.2,sh=new THREE.Shape();sh.moveTo(-D/2-.8,0);sh.lineTo(D/2+.8,0);sh.lineTo(0,rh);
  const ge=new THREE.ExtrudeGeometry(sh,{depth:W+1.6,bevelEnabled:false});ge.translate(0,0,-(W+1.6)/2);ge.rotateY(Math.PI/2);
  mesh(ge,M(0xd9763a,{side:THREE.DoubleSide}),0,HT,0,g);b(W+1.6,.5,.4,0,HT-.1,z0-.7,brick);   // mái ngói cam + dải gạch cam
  // biển xanh "TRƯỜNG SƯ PHẠM – SCHOOL OF EDUCATION"
  {const c=document.createElement('canvas');c.width=1024;c.height=170;const k=c.getContext('2d'),gr=k.createLinearGradient(0,0,0,170);gr.addColorStop(0,'#1f58d4');gr.addColorStop(1,'#1740a8');
   k.fillStyle=gr;k.fillRect(0,0,1024,170);k.strokeStyle='#fff';k.lineWidth=5;k.strokeRect(5,5,1014,160);
   drawLogo(k,95,85,64);
   k.fillStyle='#fff';k.textAlign='center';k.textBaseline='middle';k.font=`800 76px ${FF}`;k.fillText('TRƯỜNG SƯ PHẠM',590,70,780);k.font=`400 48px ${FF}`;k.fillText('SCHOOL OF EDUCATION',590,128,780);
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
   const sg=new THREE.Mesh(new THREE.PlaneGeometry(13.4,2.2),new THREE.MeshBasicMaterial({map:t}));sg.position.set(0,4.25,z0-.05);sg.rotation.y=Math.PI;g.add(sg)}
  // tường hồi phía đông: bảng A7 + ô thoáng hoa văn
  { // tường hồi phía đông ốp tấm panel + biển hiệu tòa "A7" (trắng, viền xanh dày, logo nhỏ + tên trường, chữ A7 lớn)
   
   {const pc=document.createElement('canvas');pc.width=pc.height=128;const q=pc.getContext('2d');q.fillStyle='#ecebe4';q.fillRect(0,0,128,128);q.strokeStyle='#c9c8c0';q.lineWidth=3;q.strokeRect(1,1,126,126);
    const pt=new THREE.CanvasTexture(pc);pt.wrapS=pt.wrapT=THREE.RepeatWrapping;pt.repeat.set((D-3)/1.4,HT/2.4);pt.colorSpace=THREE.SRGBColorSpace;
    const pw=new THREE.Mesh(new THREE.PlaneGeometry(D-3,HT),new THREE.MeshStandardMaterial({map:pt,roughness:.9}));pw.position.set(W/2+.02,HT/2,1.5);pw.rotation.y=Math.PI/2;g.add(pw)}
   const c=document.createElement('canvas');c.width=300;c.height=330;const k=c.getContext('2d');
   k.fillStyle='#fff';k.fillRect(0,0,300,330);k.strokeStyle='#1f4fc7';k.lineWidth=8;k.strokeRect(5,5,290,320);
   drawLogo(k,52,58,33);
   k.fillStyle='#1f4fc7';k.textAlign='left';k.textBaseline='middle';k.font=`700 21px ${FF}`;k.fillText('TRƯỜNG ĐẠI HỌC',96,48,190);k.fillText('ĐỒNG THÁP',96,76,190);
   k.fillRect(22,112,256,196);k.fillStyle='#fff';k.textAlign='center';k.font=`800 170px ${FF}`;k.fillText('A7',150,212,230);
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
   b(.14,1.0,D-3,W/2+.03,.5,1.5,0xb9c0c8);                       // dải chân tường xám xanh
   b(.08,1.4,1.3,W/2+.05,5.0,.2,0xffffff);
   const tg=new THREE.Mesh(new THREE.PlaneGeometry(1.2,1.32),new THREE.MeshBasicMaterial({map:t}));tg.position.set(W/2+.1,5.0,.2);tg.rotation.y=Math.PI/2;g.add(tg);
   const lc=document.createElement('canvas');lc.width=lc.height=64;const q=lc.getContext('2d');q.fillStyle='#f4f4f0';q.fillRect(0,0,64,64);q.fillStyle='#9aa0a6';[[16,16],[48,16],[16,48],[48,48]].forEach(([x,y])=>{q.beginPath();q.arc(x,y,9,0,7);q.fill()});
   const lt=new THREE.CanvasTexture(lc);lt.wrapS=lt.wrapT=THREE.RepeatWrapping;lt.repeat.set(5,8);const lp=new THREE.Mesh(new THREE.PlaneGeometry(6,8),new THREE.MeshStandardMaterial({map:lt}));lp.position.set(W/2-3.1,4.1,D/2+.03);g.add(lp)}
  // vỉa hè lát gạch đỏ hoa văn + lối đi giữa + cỏ
  {const m1=new THREE.MeshStandardMaterial({map:tileTex(W+6,5.5),roughness:.9}),w1=mesh(new THREE.PlaneGeometry(W+6,5.5),m1,0,.14,z0-2.9,g,false);w1.rotation.x=-Math.PI/2;
   const m2=new THREE.MeshStandardMaterial({map:tileTex(3.4,16),roughness:.9}),w2=mesh(new THREE.PlaneGeometry(3.4,16),m2,-1,.14,z0-13.5,g,false);w2.rotation.x=-Math.PI/2}
  // cây: cây lớn bên phải, cây hồng lộc (đọt đỏ cam) bên trái, bụi cắt tròn, ghế đá xanh, lan can trắng
  function tree(x,z,sc,col,tip){const tg=new THREE.Group();tg.position.set(x,0,z);g.add(tg);
    const tk=mesh(new THREE.CylinderGeometry(.3*sc,.5*sc,6*sc,7),MC(0x5a4636),0,3*sc,0,tg);tk.rotation.z=.08;
    [[0,7.5,0,3.8],[-2.2,6.5,.8,2.9],[2.3,6.8,-.6,3],[.3,9.2,.4,2.6]].forEach(([a,b2,c2,r])=>{mesh(new THREE.IcosahedronGeometry(r*sc,1),M(col,{roughness:1}),a*sc,b2*sc,c2*sc,tg)});
    if(tip)for(let i=0;i<34;i++){const a=Math.random()*6.28,e=Math.random()*3,rr=3.4*sc;mesh(new THREE.SphereGeometry(.28*sc,6,5),M(0xe8742a),Math.cos(a)*rr*Math.cos(e-1)*1.0,(7+Math.sin(e)*2.4)*sc,Math.sin(a)*rr*Math.cos(e-1),tg,false)}}
  tree(14,z0-9,1.1,0x6fae3b,false);tree(-18,z0-7,.95,0x2f7a35,true);tree(-30,z0-10,1,0x5a9a3a,false);
  mesh(new THREE.CylinderGeometry(.08,.1,.9,6),MC(0x5a4636),6,.45,z0-5,g);mesh(new THREE.SphereGeometry(1.35,14,10),M(0x2f6f33,{roughness:1}),6,1.7,z0-5,g);
  b(1.7,.1,.55,-5,.5,z0-5.2,0x2a5bbf);b(1.7,.55,.08,-5,.85,z0-5.5,0x2a5bbf);[-.7,.7].forEach(d=>b(.08,.5,.5,-5+d,.25,z0-5.2,0x3a3f46));
  for(let k=0;k<8;k++)b(.08,1.05,.08,22+k*1.6,.55,z0-7,0xf4f4f0);b(13,.06,.06,28,.95,z0-7,0xf4f4f0);b(13,.06,.06,28,.5,z0-7,0xf4f4f0);
  colliders.push({x:X(1827),z:Z(815)+1.5,hw:W/2+.4,hd:(D-3)/2+.4,r:0});     // khối phòng học
  {const SX0=-W/2-2.7,SX1=-W/2,SC=(SX0+SX1)/2,FZ0=z0+3,FZ1=D/2-1.5,FR=FZ1-FZ0,FC=(FZ0+FZ1)/2,LW=1.25,XA=SX0+.65,XB=SX1-.65,HU=H1+.2,HM=HU/2,sb=boxBatch(g);
   const steps=(za,ya,zb,yb,xc)=>{const nn=Math.round(Math.abs(yb-ya)/.17),dz=(zb-za)/nn;for(let k=0;k<nn;k++){const top=ya+(yb-ya)*(k+1)/nn,hh=Math.min(top,.4);sb(LW,hh,Math.abs(dz)+.01,xc,top-hh/2,za+dz*(k+.5),white)}};   // bậc dày ≤ 40 cm
   sb(2.7,.3,3,SC,HU-.15,z0+1.5,white);sb(2.7,.3,1.5,SC,HM-.15,D/2-.75,white);                                     // chiếu nghỉ tầng 2 (trước) + chiếu nghỉ giữa (sau)
   steps(FZ0,0,FZ1,HM,XA);steps(FZ1,HM,FZ0,HU,XB);
   sb(.15,HU+1.1,D,SX0+.07,(HU+1.1)/2,0,white);sb(2.7,1.0,.15,SC,HU+.5,z0+.07,0xd8742b);sb(2.7,1.0,.15,SC,HM+.5,D/2-.07,white);   // thành ngoài, lan can trước, thành sau
   sb(.12,HU+1.0,FR,SC,(HU+1.0)/2,FC,0xe6e3d6);sb.flush();                                                         // tường giữa 2 vế
   addWalk(g,0,z0+1.6,W/2,1.6,HU);addWalk(g,SC,z0+1.5,1.35,1.5,HU);addWalk(g,SC,D/2-.75,1.35,.75,HM);
   addWalk(g,XA,FC,LW/2,FR/2,0,HM,'z');addWalk(g,XB,FC,LW/2,FR/2,HU,HM,'z');
   for(let i=0;i<=nb;i++){const th=(i===3||i===5);addCol(g,-W/2+i*bw,z0+.3,th?.5:.25,th?.35:.25)}               // cột hành lang
   addCol(g,0,z0+.25,W/2,.15,{lo:3.5,hi:99});addCol(g,W/2+.1,z0+1.6,.1,1.6,{lo:3.5,hi:99});                      // lan can tầng 2, đầu hồi đông
   addCol(g,SX0+.07,0,.1,D/2,{lo:1.0,hi:99});addCol(g,SC,z0+.07,1.35,.1,{lo:3,hi:99});addCol(g,SC,D/2-.07,1.35,.1,{lo:1.0,hi:99});addCol(g,SC,FC,.08,FR/2);
   for(let i=0;i<nb;i++)if([1,2,5,6].includes(i))addCol(g,-W/2+(i+.5)*bw,z0+.3,(bw-.7)/2,.12,{lo:-5,hi:2})}      // tường gạch thấp     // chỉ chặn khối phòng học, hành lang đi qua được
  lbl('A7 – Trường Sư phạm',X(1827),HT+6,Z(815),1.2);reg('A7 – Trường Sư phạm',g,X(1827),Z(815),HT)}

// --- Tường mural mặt sau Trung tâm Ngoại ngữ - Tin học (quay ra đường chạy) ---
function muralTex(){const w=3072,h=334,c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d');
  const g=k.createLinearGradient(0,0,0,h);g.addColorStop(0,'#2f7fd8');g.addColorStop(.55,'#8fc4f0');g.addColorStop(1,'#d5e9f8');k.fillStyle=g;k.fillRect(0,0,w,h);
  const R=(a,y1,b,y2,col)=>{k.fillStyle=col;k.fillRect(a*w,y1*h,(b-a)*w,(y2-y1)*h)},B=(x,y,r,col)=>{k.fillStyle=col;k.beginPath();k.arc(x,y,r,0,7);k.fill()};
  for(let i=0;i<42;i++){const x=Math.random()*w,y=18+Math.random()*80;[0,.7,1.4].forEach(d=>B(x+d*26,y+(d%2)*5,13+Math.random()*10,'rgba(255,255,255,.88)'))}
  // tòa kem-đỏ bên trái + kệ sách
  R(.15,.38,.235,.86,'#efe0c4');R(.15,.38,.235,.46,'#c8452f');for(let i=0;i<5;i++)for(let j=0;j<4;j++)R(.158+i*.015,.5+j*.08,.168+i*.015,.55+j*.08,'#6a8fc8');
  R(.295,.24,.35,.8,'#6b4426');for(let j=0;j<6;j++)for(let i=0;i<9;i++)R(.298+i*.0055,.27+j*.085,.302+i*.0055,.33+j*.085,['#c8452f','#2f6fb5','#e8c040','#3a8a4a'][(i+j)%4]);
  // tòa trắng-xanh có mái nghiêng + mái hiên xanh lá
  k.fillStyle='#f4f4f6';k.beginPath();k.moveTo(.36*w,.42*h);k.lineTo(.5*w,.52*h);k.lineTo(.5*w,.82*h);k.lineTo(.36*w,.82*h);k.fill();
  R(.37,.55,.49,.62,'#d8dde6');for(let i=0;i<6;i++)R(.385+i*.017,.65,.395+i*.017,.76,'#3d86d1');R(.4,.74,.455,.78,'#3a9a5a');
  // sân xanh
  k.fillStyle='#1f3fc9';k.beginPath();k.moveTo(.395*w,.9*h);k.lineTo(.445*w,.78*h);k.lineTo(.585*w,.8*h);k.lineTo(.56*w,.93*h);k.fill();k.strokeStyle='#fff';k.lineWidth=3;k.beginPath();k.moveTo(.41*w,.88*h);k.lineTo(.57*w,.84*h);k.stroke();
  // tòa hồng-kem dài
  R(.53,.5,.88,.84,'#f1d2e4');R(.53,.5,.88,.58,'#f7e9b0');for(let i=0;i<26;i++){R(.54+i*.0125,.52,.549+i*.0125,.56,'#9fd0ee');R(.54+i*.0125,.64,.549+i*.0125,.7,'#9fd0ee')}
  // cây lớn + quả địa cầu
  B(.66*w,.3*h,70,'#3f7d36');B(.63*w,.33*h,48,'#4f9040');B(.69*w,.34*h,50,'#356d2e');
  B(.667*w,.56*h,50,'#1f4fb8');k.fillStyle='#fff';k.font=`700 15px ${FF}`;k.textAlign='center';k.save();k.translate(.667*w,.56*h);k.rotate(.2);k.fillText('DONGTHAP - UNIVERSITY',0,5,92);k.restore();
  // nền vàng + 5 sinh viên ngồi
  R(.59,.78,.86,.93,'#f0b83a');
  ['#3a7bd5','#e8c040','#b86a3a','#2b4fb0','#e8a0b8'].forEach((cl,i)=>{const x=(.62+i*.04)*w;k.fillStyle=cl;k.fillRect(x-14,.68*h,28,.14*h);k.fillStyle='#2a2f4a';k.fillRect(x-12,.82*h,24,.08*h);B(x,.64*h,11,'#f0c8a0');k.fillStyle='#1d1b1a';k.beginPath();k.arc(x,.63*h,11,Math.PI,0);k.fill()});
  // tán cây xanh bên phải + bụi hoa dưới chân tường
  for(let i=0;i<70;i++)B((.86+Math.random()*.14)*w,(.25+Math.random()*.65)*h,12+Math.random()*26,`hsl(${95+Math.random()*40},${45+Math.random()*25}%,${24+Math.random()*20}%)`);
  for(let i=0;i<260;i++)B(Math.random()*w,(.9+Math.random()*.1)*h,8+Math.random()*14,`hsl(${Math.random()<.2?340:100+Math.random()*30},55%,${28+Math.random()*22}%)`);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
// mô hình mới (GLB, đã co theo nền cũ 36,8 × 11,6 m; +z là mặt tiền, tranh tường ảnh thật ở mặt sau + đầu hồi trái)
function ttGlb(){const W=140/S,D=44/S,g=new THREE.Group();g.position.set(X(265),0,Z(905));scene.add(g);
  NNTH.traverse(o=>{if(!o.isMesh)return;o.castShadow=o.receiveShadow=true;for(const m of [].concat(o.material))if(m.map)m.map.anisotropy=8});g.add(NNTH);
  // 2 standee chiêu sinh: trong ảnh đứng trước nhà bên cạnh → trong game dời vào trước khoang cửa đầu để không chắn cổng Nha khoa
  for(const[n,x]of[['Stand_languageStand',-14.9],['Stand_itStand',-13.56]]){const s=NNTH.getObjectByName(n);if(s)s.position.x=x}
  addCol(g,0,0,W/2+.1,D/2+.25);                                                    // khối nhà đặc (cửa kéo đang đóng)
  for(const[x,z]of[[-17.15,7.72],[-15.61,7.72],[9.15,7.58]])addCol(g,x,z,.6,.28);  // 3 standee trên vỉa hè
  window.NNTH_AT={x:X(265),z:Z(905),W,D};
  lbl('TT Ngoại ngữ - Tin học',X(265),10,Z(905),1.2);reg('TT Ngoại ngữ - Tin học',g,X(265),Z(905),5.8)}
function ttBuilding(){if(NNTH)return ttGlb();
  const W=140/S,D=44/S,Ht=3.4,g=new THREE.Group();g.position.set(X(265),0,Z(905));scene.add(g);
  const wl=M(0xe9e7df),mm=new THREE.MeshStandardMaterial({map:muralTex(),roughness:.85});
  const T2=.25,HH=Ht+.6,DW=1.3,DH=2.6;   // vỏ rỗng: tường sau (−z) giữ tranh tường, tường trước (+z) chừa cửa
  mesh(new THREE.BoxGeometry(W,HH,T2),[wl,wl,wl,wl,wl,mm],0,HH/2,-D/2+T2/2,g);for(const s of[-1,1])mesh(new THREE.BoxGeometry(T2,HH,D),wl,s*(W/2-T2/2),HH/2,0,g);
  mesh(new THREE.BoxGeometry(W/2-DW,HH,T2),wl,-(W/2+DW)/2,HH/2,D/2-T2/2,g);mesh(new THREE.BoxGeometry(W/2-DW,HH,T2),wl,(W/2+DW)/2,HH/2,D/2-T2/2,g);mesh(new THREE.BoxGeometry(2*DW,HH-DH,T2),wl,0,DH+(HH-DH)/2,D/2-T2/2,g);
  {const I=inMats(),inn=new THREE.Group();g.add(inn);const b=boxBatch(inn),IL=W/2-T2,ID=D/2-T2;
   b(2*IL,.15,2*ID,0,.075,0,I.tile);b(2*IL,.2,2*ID,0,Ht,0,I.slab);
   for(let x=-IL+3;x<IL-2;x+=4)for(const z of[-2.5,2])b(1.1,.04,1.1,x,Ht-.12,z,I.lamp);
   for(let x=-IL+2.5;x<IL-2;x+=3.6)for(const z of[-3.2,-1.2,1.8]){if(Math.abs(x)<2.2&&z>1)continue;b(2.8,.06,.8,x,.15+.76,z,I.table);b(2.8,.7,.06,x,.15+.38,z-.37,I.frame);
     for(const dx of[-.7,.7]){b(.5,.32,.04,x+dx,.15+1.0,z-.2,M(0x1c2229));b(.08,.15,.08,x+dx,.15+.84,z-.2,I.frame)}addCol(g,x,z,1.45,.45,{lo:-5,hi:2})}   // bàn máy tính 2 chỗ
   b(6,1.4,.06,0,1.6,-ID+.04,M(0xf4f6f6));b(6.2,1.55,.04,0,1.6,-ID+.02,I.frame);                                   // bảng trắng
   b(3.2,.5,.05,0,DH+.45,D/2+.03,I.sign);b(2*DW+1,.2,1.6,0,DH+.2,D/2+.8,I.slab);b.flush();inn.traverse(m=>{if(m.isMesh){m.castShadow=false;m.receiveShadow=false}});
   const sc=document.createElement('canvas');sc.width=512;sc.height=80;const sk=sc.getContext('2d');sk.fillStyle='#1f5fb8';sk.fillRect(0,0,512,80);sk.fillStyle='#fff';sk.font=`700 40px ${FF}`;sk.textAlign='center';sk.fillText('TT NGOẠI NGỮ - TIN HỌC',256,54,490);
   const st=new THREE.CanvasTexture(sc);st.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Mesh(new THREE.PlaneGeometry(3.1,.48),new THREE.MeshBasicMaterial({map:st}));sp.position.set(0,DH+.45,D/2+.06);g.add(sp);
   INTERIORS.push({g:inn,x:X(265),z:Z(905),r:W/2});
   addWalk(g,0,0,IL,ID,.15);addCol(g,0,0,W/2+.4,D/2+.4,{npc:1});addCol(g,0,-D/2+T2/2,W/2,T2/2+.05);for(const s of[-1,1])addCol(g,s*(W/2-T2/2),0,T2/2+.05,D/2);
   addCol(g,-(W/2+DW)/2,D/2-T2/2,(W/2-DW)/2,T2/2+.05);addCol(g,(W/2+DW)/2,D/2-T2/2,(W/2-DW)/2,T2/2+.05)}
  box(W+.3,.3,D+.3,0,Ht+.75,0,0xd9d7cf,g);
  const ac=new THREE.Group();ac.position.set(-W/2+4,Ht-.3,-D/2-.45);g.add(ac);box(1.6,1.1,.8,0,0,0,0xdcdfe3,ac);
  mesh(new THREE.CircleGeometry(.4,20),MC(0x333840),0,0,-.41,ac,false).rotation.y=Math.PI;
  
  lbl('TT Ngoại ngữ - Tin học',X(265),Ht+5,Z(905),1.2);reg('TT Ngoại ngữ - Tin học',g,X(265),Z(905),Ht)}
// đường chạy: mặt đỏ tím, vạch trắng, sát chân tường mural
function trackMesh(){const c=document.createElement('canvas');c.width=1024;c.height=140;const k=c.getContext('2d');k.fillStyle='#a1505a';k.fillRect(0,0,1024,140);
  for(let i=0;i<500;i++){k.fillStyle=`rgba(${150+Math.random()*60|0},${90+Math.random()*60|0},40,.55)`;k.fillRect(Math.random()*1024,Math.random()*140,3,2)}
  k.fillStyle='#f4f1ee';for(let i=0;i<=6;i++)k.fillRect(0,i*23+1,1024,3);k.fillRect(30,0,5,140);k.fillRect(990,0,5,140);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
  const m=mesh(new THREE.PlaneGeometry(290/S,40/S),new THREE.MeshStandardMaterial({map:t,roughness:.9}),X(400),.12,Z(863),scene,false);m.rotation.x=-Math.PI/2;m.receiveShadow=true}
trackMesh();
if(!A1T)colliders.push({x:X(1307),z:Z(A1T?653:636),hw:5.7,hd:5.7,r:0});   // tháp Blender: vật cản riêng (đi vào được)
// A1: tháp kính tròn, biển hiệu, cờ
// tháp dựng trong Blender (dthu_a1_tower.py): tầng trệt trống có hàng cột trắng, băng trắng tầng 2, vách kính khung trắng 9 hàng, vành mái trắng
// tháp dời ra trước mặt nhà (tâm py 653, mép trước cách mép đường y=685 ~0,4 m) để không bị 2 cánh nhà che
if(A1T){const t=A1T.A1Tower;t.position.set(X(1307),0,Z(653));
  t.traverse(m=>{if(!m.isMesh)return;m.castShadow=m.receiveShadow=true;const mt=m.material;
    if(/^Glass/.test(mt.name)){mt.metalness=Math.min(mt.metalness,.3);mt.emissive=new THREE.Color(0xffd59a);mt.emissiveIntensity=0;winMats.push(mt);
      mt.side=THREE.DoubleSide;mt.transparent=true;mt.opacity=.72;mt.depthWrite=false}});   // kính sáng đèn ban đêm; 2 mặt + trong mờ: từ bên trong nhìn ra được
  scene.add(t);
  // ===== đi vào được: sảnh tròn tầng trệt (cửa hướng nam), tầng 2 (5,0 m), tầng 3 (9,4 m), sân thượng (15,6 m); thang máy ở trục giữa
  {const cx=X(1307),cz=Z(653),hp={position:new THREE.Vector3(cx,0,cz),rotation:{y:0},traverse:f=>t.traverse(f)};CAMG.add(hp);
   addWalkC(cx,cz,5.45,.12);addWalkC(cx,cz,5.2,5.0);addWalkC(cx,cz,5.3,9.4);addWalkC(cx,cz,5.55,15.6);
   colliders.push({x:cx,z:cz,hw:5.7,hd:5.7,r:0,npc:1},{x:cx,z:cz,hw:1.0,hd:1.0,r:0});                       // NPC không vào; trục thang máy
   for(let k=0;k<12;k++){const a=Math.PI*2*k/12;colliders.push({x:cx+5.05*Math.sin(a),z:cz+5.05*Math.cos(a),hw:.26,hd:.26,r:0,lo:-5,hi:3})}   // hàng cột trệt
   ringCol(cx,cz,3.8,32,{lo:-5,hi:3},.35);ringCol(cx,cz,5.25,36,{lo:4.5,hi:14});ringCol(cx,cz,5.45,36,{lo:15,hi:99});   // tường sảnh (chừa cửa), vách kính, mép mái
   colliders.push({x:cx,z:cz,hw:.25,hd:.25,r:0,lo:15,hi:99});                                                // cột cờ trên mái
   LIFTS.push({name:'Tháp A1',hp,stops:[['Tầng 1 · Sảnh',0,1.7,.12,0,true],['Tầng 2',0,1.7,5.0,0,true],['Tầng 3',0,1.7,9.4,0,true],['Sân thượng',0,2.6,15.6,0,false]],
     near:(u,v,y)=>{const r=Math.hypot(u,v);return y<2?r<3.6:r<5.4}})}}
else mesh(new THREE.CylinderGeometry(5.4,5.4,15,24),M(0x1d2a38,{metalness:.7,roughness:.25}),X(1307),7.5,Z(636));
if(!A1T)mesh(new THREE.CylinderGeometry(5.9,5.9,.7,24),M(0x55595f),X(1307),15.3,Z(636));
if(!A1T)[3,7,11].forEach(yy=>mesh(new THREE.CylinderGeometry(5.5,5.5,.25,24),MC(0xf2f2f0),X(1307),yy,Z(636)));
// chữ "TRƯỜNG ĐẠI HỌC ĐỒNG THÁP" đứng trên mép mái trước của A1 (mái hiên cao 10,2 m), có chân đỡ phía sau
{const ex=X(1195),ez=Z(636)+200/S*0+45/S/2+.45,ey=3*3.4;textPlane('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',28,2.6,'#d8231a',ex,ey+.3+1.3,ez).material.side=THREE.FrontSide; // chỉ hiện mặt trước, không lộ chữ ngược phía sau
 for(let i=-2;i<=2;i++)mesh(new THREE.BoxGeometry(.12,1.6,.12),MC(0x9aa0a6),ex+i*6.5,ey+.8,ez-.35)}
// logo DThU đứng trên mép mái A1, ngay trước (bên trái) dòng chữ TRƯỜNG ĐẠI HỌC ĐỒNG THÁP
{const lx=X(1195)-14-2.1,lz=Z(636)+45/S/2+.45,ly=3*3.4+.3+1.55;
 mesh(new THREE.CylinderGeometry(1.72,1.72,.1,48),MC(0xffffff),lx,ly,lz-.07).rotation.x=Math.PI/2;
 const l=new THREE.Mesh(new THREE.CircleGeometry(1.6,48),new THREE.MeshBasicMaterial({map:logoTex,side:THREE.DoubleSide}));l.position.set(lx,ly,lz);scene.add(l);
 mesh(new THREE.BoxGeometry(.12,1.6,.12),MC(0x9aa0a6),lx,3*3.4+.8,lz-.35)}
// chữ ĐẠI HỌC ĐỒNG THÁP đứng trên mép mái (đỉnh mặt tiền) của H1 – mặt tiền cao 17 m, mép mái vòm ở +12,9 m
// chữ ĐẠI HỌC ĐỒNG THÁP đứng ngay trên đỉnh mái vòm cong của H1 (sống vòm chạy dọc nhà, cao 17 + 4,2 m); 2 mặt quay lưng để đọc được từ trước và sau
// → đặt NGANG qua mái vòm (vuông góc sống mái), giữa chiều dài nhà, quay về 2 đầu hồi; chân đỡ theo độ cong của vòm
// (đặt ngay mép mái vòm ở đầu hồi phía đông)
if(new URLSearchParams(location.search).get('h1')==='legacy'){const hx=X(1187)+112/S/2+.2,hz=Z(535),ey=5*3.4,rh=Math.min(4.2,95/S*.35),half=95/S/2+.4,top=ey+rh+.35,TW=18;
 [[.05,Math.PI/2],[-.05,-Math.PI/2]].forEach(([dx,r])=>{textPlane('ĐẠI HỌC ĐỒNG THÁP',TW,2.2,'#d8231a',hx+dx,top+1.1,hz,r).material.side=THREE.FrontSide}); // mỗi mặt chỉ hiện 1 phía
 for(let i=-2;i<=2;i++){const z=i*TW/4.5,s=ey+rh*Math.sqrt(Math.max(0,1-(z/half)**2)),h=top-s+.05;mesh(new THREE.BoxGeometry(.14,h,.14),MC(0x9aa0a6),hx,s+h/2,hz+z)}
 mesh(new THREE.BoxGeometry(.12,.12,TW),MC(0x9aa0a6),hx,top-.03,hz)}

// gộp nhiều hộp cùng vật liệu thành 1 mesh (giảm draw call trên điện thoại)
function boxBatch(parent){const parts=new Map();
  const add=(w,h,d,x,y,z,m)=>{if(typeof m==='number')m=MC(m);const g=new THREE.BoxGeometry(w,h,d).toNonIndexed();g.translate(x,y,z);let a=parts.get(m);if(!a)parts.set(m,a=[]);a.push(g)};
  add.flush=()=>{for(const[m,arr]of parts){let n=0;arr.forEach(a=>n+=a.attributes.position.count);const P=new Float32Array(n*3),Nn=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
    arr.forEach(a=>{P.set(a.attributes.position.array,o*3);Nn.set(a.attributes.normal.array,o*3);U.set(a.attributes.uv.array,o*2);o+=a.attributes.position.count;a.dispose()});
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(Nn,3));G.setAttribute('uv',new THREE.BufferAttribute(U,2));G.computeBoundingSphere();mesh(G,m,0,0,0,parent)}parts.clear()};
  return add}
// NHÀ KHÁT VỌNG – dựng lại theo ảnh thực tế chụp mặt trước (đo tỉ lệ ≈15 px/m trên ảnh):
// trái → phải: tháp đặc cao hơn mái (logo tròn trên đỉnh, 1 cột ô cửa nhỏ) | khe lõm ban công lan can sẫm, trần nâu |
// khối chính: cột cửa sổ cặp · lô gia giữa (tầng 2–8) · cột ô cửa nhỏ · mảng tường đặc | chữ đỏ "ĐẠI HỌC ĐỒNG THÁP" trên mái;
// trệt: sảnh kính sẫm, mái đón khung thép kính, sân nâng có 2 bậc cấp 2 bên và 2 bồn cây. Mặt hông/sau: cửa sổ nhỏ + cục lạnh (ước dựng).
function khatVong(){
  // theo sơ đồ chỉ dẫn: tâm khối vàng (1542,380) px, trục dài 40°; nhóm g đặt sao cho tâm nhà (g + 3 m theo trục x) trùng tâm đó
  const g=new THREE.Group();g.position.set(X(1542)-3*Math.cos(40*R),0,Z(380)-3*Math.sin(40*R));g.rotation.y=-40*R;scene.add(g);
  const h=new THREE.Group();h.position.x=3;g.add(h);
  const GF=5,FH=4.25,N=8,H=GF+N*FH,D=25,F=D/2,xL=-19,xR=19,TX1=-8.7,BX1=-4.7,LX0=1.9,LX1=8.2,SX=9.55,RE=1.2,TH=H+1.6;
  const white=M(0xf6f6f2),shade=M(0xd9d6ce),dark=M(0x23272d),brown=M(0x87472f),frame=M(0xfafafa),ac=M(0xcfd2d6),
        steel=M(0x4b5058,{metalness:.6,roughness:.4}),conc=M(0xc9cacb),conc2=M(0xb3b5b7),planter=M(0xc8b49a),leaf=M(0x4f7d35),
        glass=M(0x485a6e,{roughness:.25,metalness:.35,emissive:0xffd59a,emissiveIntensity:0}),
        railM=M(0x2a2d33,{transparent:true,opacity:.88}),gl2=M(0xa9cde0,{transparent:true,opacity:.45,roughness:.1});
  winMats.push(glass);
  const b=boxBatch(h);
  const cy=i=>GF+(i-1)*FH;                                   // cao độ sàn tầng i (1..8 trên trệt)
  const winZ=(x,yc,w,hh)=>{b(w+.24,hh+.24,.05,x,yc,F+.03,frame);b(w,hh,.06,x,yc,F+.06,glass);b(.07,hh,.08,x,yc,F+.08,frame);b(w+.36,.12,.28,x,yc-hh/2-.14,F+.12,white)};
  const winX=(x,s,z,yc,w,hh)=>{b(.05,hh+.24,w+.24,x+s*.03,yc,z,frame);b(.06,hh,w,x+s*.06,yc,z,glass);b(.28,.12,w+.36,x+s*.12,yc-hh/2-.14,z,white)};
  const winB=(x,yc,w,hh)=>{b(w+.24,hh+.24,.05,x,yc,-F-.03,frame);b(w,hh,.06,x,yc,-F-.06,glass)};
  // --- khối: tháp trái (sâu hết nhà, cao hơn mái), thân chính lùi RE so với mặt tiền, vỏ mặt tiền
  b(TX1-xL,TH,D,(xL+TX1)/2,TH/2,0,white);
  const LB0=BX1,LB1=LX1+2.2,LZ0=F-RE-7;                         // sảnh: x LB0..LB1, z LZ0..F, cao GF
  b(xR-TX1,H-GF,D-RE,(TX1+xR)/2,GF+(H-GF)/2,-RE/2,white);       // thân chính từ tầng 2 trở lên
  b(LB0-TX1,GF,D-RE,(TX1+LB0)/2,GF/2,-RE/2,white);b(xR-LB1,GF,D,(LB1+xR)/2,GF/2,0,white);b(LB1-LB0,GF,LZ0+F,(LB0+LB1)/2,GF/2,(LZ0-F)/2,white);  // trệt quanh sảnh
  b(LX0-BX1,H-GF,RE,(BX1+LX0)/2,GF+(H-GF)/2,F-RE/2,white);               // vỏ trái của khối chính (cột cửa sổ cặp)
  b(xR-LX1,H-GF,RE,(LX1+xR)/2,GF+(H-GF)/2,F-RE/2,white);                 // vỏ phải (cột ô cửa nhỏ + tường đặc)
  const LC=(LX0+LX1)/2,LW=LX1-LX0;
                             // trệt dưới lô gia
  b(LW,H-cy(8),RE,LC,(H+cy(8))/2,F-RE/2,white);               // tầng 9 + tường chắn mái trên lô gia
  // --- tầng 2..9
  for(let i=1;i<=N;i++){const yb=cy(i),yc=yb+FH/2;
    // tháp: 1 cột ô cửa nhỏ
    b(1.1,2.2,.05,-11.55,yc+.2,F+.03,dark);b(.7,1.1,.06,-11.55,yc+.5,F+.06,glass);
    // khe ban công: sàn đua ra, mép trắng, trần nâu đỏ, lan can sẫm, cửa kính phía trong
    const BC=(TX1+BX1)/2,BW=BX1-TX1;
    b(BW,FH,.05,BC,yc,F-RE+.03,shade);b(1.4,2.5,.06,BC-.7,yb+1.3,F-RE+.07,glass);b(1.2,1.4,.06,BC+1.1,yc+.3,F-RE+.07,glass);
    b(BW,.32,RE+.45,BC,yb,F-RE/2+.22,white);b(BW-.1,.06,RE+.35,BC,yb-.19,F-RE/2+.2,brown);
    if(i<N){b(BW-.1,1.0,.05,BC,yb+.66,F+.38,railM);b(BW-.1,.07,.09,BC,yb+1.18,F+.38,dark)}else b(BW-.1,1.1,.05,BC,yb+.7,F+.38,gl2);
    // cột cửa sổ cặp
    winZ(-2.1,yc+.25,1.9,1.6);winZ(.05,yc+.25,1.6,1.6);
    // lô gia giữa: tầng 2–8 mở, tầng 9 cửa sổ
    if(i<N){b(LW,.45,RE,LC,yb+.02,F-RE/2,white);b(LW,FH,.05,LC,yc,F-RE+.03,shade);
      b(1.5,2.6,.06,LX0+1.3,yb+1.35,F-RE+.07,glass);b(2.4,1.6,.06,LX1-1.8,yc+.25,F-RE+.07,glass);
      b(LW-.1,1.0,.05,LC,yb+.73,F-.12,railM);b(LW-.1,.07,.09,LC,yb+1.25,F-.12,dark)}
    else{winZ(3.3,yc+.25,1.7,1.6);winZ(6.5,yc+.25,1.7,1.6)}
    // cột ô cửa nhỏ bên phải
    b(1.1,2.6,.05,SX,yc+.1,F+.03,dark);b(.7,1.2,.06,SX,yc+.45,F+.06,glass);
    // mặt hông phải: cửa sổ nhỏ + cục lạnh (ước dựng)
    for(let z=-F+2.2,k=0;z<F-1.5;z+=3.4,k++){winX(xR,1,z,yc+.25,1.2,1.5);if(k%2===0)b(.5,.6,.85,xR+.3,yb+.55,z,ac)}
    // mặt sau (ước dựng)
    for(let x=xL+2;x<xR-1;x+=3.4)winB(x,yc+.25,1.3,1.5);
    // hông trái tháp: vài ô cửa nhỏ
    for(const z of[F-1.6,F-3.6,-F+3,-F+6.4])winX(xL,-1,z,yc+.25,.8,1.4);
  }
  b(1.1,2,.05,-11.55,H+.2+0,F+.03,dark);                       // ô cửa phần tháp nhô trên mái
  // --- mái: tường chắn, lan can kính phía sau lô gia, lan can tháp
  b(xR-BX1,.8,.25,(BX1+xR)/2,H+.4,F-.12,white);b(.25,.8,D,xR-.12,H+.4,0,white);b(xR-TX1,.8,.25,(TX1+xR)/2,H+.4,-F+.12,white);
  b(5.6,1.2,.06,4.6,H+.6,F-1.5,gl2);b(.06,1.2,2,1.8,H+.6,F-2.5,gl2);b(.06,1.2,2,7.4,H+.6,F-2.5,gl2);
  b(TX1-xL,.7,.2,(xL+TX1)/2,TH+.35,F-.1,white);
  // --- trệt: mặt kính sẫm có đố trắng
  // mặt kính sảnh (nhìn xuyên vào trong) chừa cửa chính rộng 3,2 m dưới giữa mái đón; dải tường trên kính
  const DC=(BX1-1.1+LX1+2.4)/2,lobbyGl=M(0x3d4f60,{transparent:true,opacity:.5,roughness:.15,metalness:.3});
  b(DC-1.6-LB0,GF-1,.08,(LB0+DC-1.6)/2,GF/2-.1,F+.04,lobbyGl);b(LB1-DC-1.6,GF-1,.08,(DC+1.6+LB1)/2,GF/2-.1,F+.04,lobbyGl);b(LB1-LB0,.6,.3,(LB0+LB1)/2,GF-.3,F-.1,white);
  // nội thất sảnh: sàn đá, đèn trần, 5 cửa thang máy + cửa thang bộ ở tường sau, quầy lễ tân
  b(LB1-LB0,.6,F-LZ0,(LB0+LB1)/2,.3,(LZ0+F)/2,M(0xd9d3c6,{roughness:.35}));
  {const lamp=M(0xffffff,{emissive:0xfff0cc,emissiveIntensity:.9});for(const x of[LB0+3,(LB0+LB1)/2,LB1-3])for(const z of[LZ0+2,LZ0+5.5])b(1.4,.05,1.4,x,GF-.03,z,lamp)}
  {const st=M(0xb9bec4,{metalness:.3,roughness:.3}),fr=M(0x5b6068);for(let k=0;k<5;k++){const x=LB0+2.2+k*2.1;
     b(1.5,2.75,.05,x,.6+1.37,LZ0+.03,fr);b(1.1,2.4,.06,x,.6+1.2,LZ0+.06,st);b(.02,2.4,.07,x,.6+1.2,LZ0+.07,fr);b(.12,.2,.06,x+.85,.6+1.2,LZ0+.06,M(0xf3c64a))}
   b(1.2,2.3,.06,LB1-1.4,.6+1.15,LZ0+.05,M(0x6b4a2e));b(.5,.3,.04,LB1-1.4,.6+2.55,LZ0+.06,M(0x2e9e57))}   // cửa thang bộ + biển thoát hiểm
  b(3.4,1.05,.8,LB1-2.6,.6+.52,LZ0+4.6,M(0x8a5a3a,{roughness:.5}));b(3.6,.06,1.0,LB1-2.6,.6+1.08,LZ0+4.6,M(0xeeeae0));   // quầy lễ tân
  for(let x=BX1+.2;x<=LX1+2.2;x+=2.1)if(Math.abs(x-DC)>1.7)b(.1,GF-1,.12,x,GF/2-.1,F+.08,frame);
  b(1.8,2.6,.06,-14,1.3,F+.03,dark);                           // cửa phụ chân tháp
  // --- sân nâng, bậc cấp hai bên, bồn cây
  const PZ=8.2;b(29,.6,PZ,-1.5,.3,F+PZ/2,conc);
  for(let s=0;s<3;s++){const d=.4*(s+1),y=.6-.2*(s+1)+.1;b(3.8,.2,.4,-13.3,y,F+PZ+d-.2,conc2);b(4.4,.2,.4,8.3,y,F+PZ+d-.2,conc2)}
  for(const x of[-9,2.9]){b(2.8,.55,2.8,x,.6+.27,F+PZ-1.6,planter);b(2.4,.1,2.4,x,1.18,F+PZ-1.6,M(0x5b4632))}
  b.flush();
  // bụi cây trong bồn
  for(const x of[-9,2.9]){mesh(new THREE.CylinderGeometry(.12,.16,1,6),MC(0x6b4a2e),x,1.6,F+PZ-1.6,h);
    [[0,2.6,0,1.15],[.5,2.3,.3,.8],[-.5,2.2,-.2,.85]].forEach(([dx,y,dz,r])=>mesh(new THREE.IcosahedronGeometry(r,1),leaf,x+dx,y,F+PZ-1.6+dz,h))}
  // --- mái đón: khung thép + kính, cột và thanh giằng lên mặt tiền
  const CX0=BX1-1.1,CX1=LX1+2.4,CW=CX1-CX0,CC=(CX0+CX1)/2,CD=3.8,CY=GF-.3;
  const cb=boxBatch(h);
  cb(CW,.22,.22,CC,CY,F+CD,steel);cb(CW,.18,.18,CC,CY+.15,F+.25,steel);
  for(let k=0;k<=Math.round(CW/2);k++){const x=CX0+k*CW/Math.round(CW/2);cb(.12,.12,CD,x,CY+.08,F+CD/2,steel)}
  cb(CW,.05,CD,CC,CY+.22,F+CD/2,gl2);
  for(const x of[CX0+.3,CC,CX1-.3])cb(.18,CY,.18,x,CY/2,F+CD-.1,steel);
  cb.flush();
  for(const x of[CX0+2,CC-2,CC+2,CX1-2]){const L=Math.hypot(3.2,CD),r=mesh(new THREE.CylinderGeometry(.04,.04,L,5),steel,x,CY+1.7,F+CD/2,h);r.rotation.x=-Math.atan2(CD,3.2)}
  // --- chữ đỏ viền trắng gắn trên mái (không có bảng nền)
  const t=document.createElement('canvas');t.width=2048;t.height=320;const k=t.getContext('2d');
  k.font=`800 210px ${FF}`;k.textAlign='center';k.textBaseline='middle';k.lineJoin='round';
  k.lineWidth=22;k.strokeStyle='#fff';k.strokeText('ĐẠI HỌC ĐỒNG THÁP',1024,170,1980);k.fillStyle='#d8231a';k.fillText('ĐẠI HỌC ĐỒNG THÁP',1024,170,1980);
  const tt=new THREE.CanvasTexture(t);tt.colorSpace=THREE.SRGBColorSpace;tt.anisotropy=8;
  const sg=new THREE.Mesh(new THREE.PlaneGeometry(23.4,3.66),new THREE.MeshBasicMaterial({map:tt,transparent:true,side:THREE.DoubleSide}));
  sg.position.set(6.3,H+.9+1.83,F-1.2);h.add(sg);
  for(const x of[-3,2,6.3,10.6,15])mesh(new THREE.BoxGeometry(.12,1.2,.12),steel,x,H+1.2,F-1.4,h);
  mesh(new THREE.BoxGeometry(22,.12,.12),steel,6.3,H+1.4,F-1.35,h);
  // --- logo tròn trên đỉnh tháp
  const lg=new THREE.Mesh(new THREE.CircleGeometry(3,56),new THREE.MeshBasicMaterial({map:logoTex,side:THREE.DoubleSide}));
  lg.position.set(-14.4,TH+3.25,F-1.4);h.add(lg);
  mesh(new THREE.CylinderGeometry(3.12,3.12,.12,56),MC(0xffffff),-14.4,TH+3.25,F-1.48,h).rotation.x=Math.PI/2;
  mesh(new THREE.BoxGeometry(.3,1.2,.3),steel,-14.4,TH+.55,F-1.6,h);
  lbl('NHÀ KHÁT VỌNG',X(1542),H+14,Z(380),1.3);reg('NHÀ KHÁT VỌNG',g,X(1542),Z(380),H);
  // logo trường trên tường trái sảnh + đèn trong sảnh
  {const lgL=new THREE.Mesh(new THREE.CircleGeometry(1.1,48),new THREE.MeshBasicMaterial({map:logoTex}));lgL.position.set(LB0+.03,3.1,LZ0+4.2);lgL.rotation.y=Math.PI/2;h.add(lgL);
   const pl=new THREE.PointLight(0xfff2d8,18,16,1.6);pl.position.set((LB0+LB1)/2,GF-.6,LZ0+4);h.add(pl);
   const sgc=document.createElement('canvas');sgc.width=1024;sgc.height=96;const sk=sgc.getContext('2d');sk.fillStyle='#2b3138';sk.fillRect(0,0,1024,96);sk.fillStyle='#f3c64a';sk.font=`700 54px ${FF}`;sk.textAlign='center';sk.fillText('THANG MÁY · ELEVATOR',512,66);
   const st=new THREE.CanvasTexture(sgc);st.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Mesh(new THREE.PlaneGeometry(6,.56),new THREE.MeshBasicMaterial({map:st}));sp.position.set(LB0+6.4,.6+3.25,LZ0+.07);h.add(sp)}
  // ===== đi lại: nhóm cục bộ h (lệch 3 m trong g) → proxy có toạ độ thế giới của h
  {const a=g.rotation.y,hp={position:new THREE.Vector3(g.position.x+3*Math.cos(a),0,g.position.z-3*Math.sin(a)),rotation:{y:a},traverse:f=>h.traverse(f)};
   const G0={lo:-5,hi:GF-.5},UP={lo:GF,hi:H-1},TOP={lo:H-1,hi:999},BC=(TX1+BX1)/2,BW=BX1-TX1;
   addWalk(hp,-1.5,F+PZ/2,14.5,PZ/2,.6);addWalk(hp,(LB0+LB1)/2,(LZ0+F)/2,(LB1-LB0)/2,(F-LZ0)/2,.6);            // sân nâng, sàn sảnh
   for(let s=0;s<3;s++){const zc=F+PZ+.4*(s+1)-.2,y=.6-.2*s;addWalk(hp,-13.3,zc,1.9,.2,y);addWalk(hp,8.3,zc,2.2,.2,y)}   // 2 cụm bậc cấp
   for(let i=1;i<=N;i++)addWalk(hp,BC,F-.38,BW/2,(RE+.45)/2,cy(i)+.16);                                          // ban công khe mặt tiền tầng 2–9
   addWalk(hp,(TX1+xR)/2,-RE/2,(xR-TX1)/2,(D-RE)/2,H);                                                            // sân thượng
   addCol(hp,-1.5,F+PZ/2,14.5,PZ/2,{top:.6});addCol(hp,(xL+TX1)/2,0,(TX1-xL)/2,F);                               // bệ sân nâng, tháp (kín)
   addCol(hp,(TX1+LB0)/2,-RE/2,(LB0-TX1)/2,(D-RE)/2,G0);addCol(hp,(LB1+xR)/2,0,(xR-LB1)/2,F,G0);addCol(hp,(LB0+LB1)/2,(LZ0-F)/2,(LB1-LB0)/2,(LZ0+F)/2,G0);
   addCol(hp,(LB0+DC-1.6)/2,F+.04,(DC-1.6-LB0)/2,.08,G0);addCol(hp,(DC+1.6+LB1)/2,F+.04,(LB1-DC-1.6)/2,.08,G0);   // mặt kính 2 bên cửa chính
   addCol(hp,LB1-2.6,LZ0+4.6,1.8,.5,G0);for(const x of[-9,2.9])addCol(hp,x,F+PZ-1.6,1.4,1.4,G0);                 // quầy, bồn cây
   for(const x of[BX1-1.1+.3,DC,LX1+2.4-.3])addCol(hp,x,F+3.7,.15,.15,G0);                                        // cột mái đón
   addCol(hp,(TX1+xR)/2,-RE/2,(xR-TX1)/2,(D-RE)/2,UP);addCol(hp,(BX1+xR)/2,F-RE/2,(xR-BX1)/2,RE/2,UP);addCol(hp,BC,F+.38,BW/2,.06,UP);   // ban công: tường + lan can
   addCol(hp,(BX1+xR)/2,F-RE-.12,(xR-BX1)/2,.13,TOP);addCol(hp,xR-.12,0,.13,F,TOP);addCol(hp,(TX1+xR)/2,-F+.12,(xR-TX1)/2,.13,TOP);addCol(hp,BC,F-RE,BW/2,.1,TOP);   // tường chắn mái
   addCol(hp,4.6,F-1.5,2.8,.06,TOP);addCol(hp,1.8,F-2.5,.06,1,TOP);addCol(hp,7.4,F-2.5,.06,1,TOP);                     // lan can kính trên mái
   // ===== thang máy: đứng trước cửa thang máy (sảnh) hoặc ở ban công / sân thượng → nút 🛗 chọn tầng
   const stops=[['Tầng 1 · Sảnh',DC,LZ0+2.2,.6,0,false]];for(let i=1;i<=N;i++)stops.push([`Tầng ${i+1} · Ban công`,BC,F-.5,cy(i)+.16,0,true]);stops.push(['Sân thượng',6,-3,H,0,false]);
   LIFTS.push({name:'Nhà Khát Vọng',hp,stops,near:(u,v,y)=>(y<2&&u>LB0&&u<LB1&&v>LZ0&&v<LZ0+3.2)||(y>GF&&Math.abs(u)<21&&Math.abs(v)<14)})}
}
khatVong();


// Vườn Địa Cầu trước tòa A: vị trí, nhãn, va chạm đăng ký ngay; mô hình (3 MB) nạp sau khi màn hình chờ tắt
{const gA=new THREE.Group();gA.position.set(X(1165),.13,Z(770));gA.rotation.y=-Math.PI/2;gA.scale.setScalar(.8);gA.userData.noGround=1;scene.add(gA);
 const cx=gA.position.x,cz=gA.position.z;
 colliders.push({x:cx,z:cz,hw:1.75,hd:1.75,r:0});
 const sx=cx-6.2*.8,sz=cz+3.65*.8;colliders.push({x:sx,z:sz,hw:.35,hd:.75,r:0});
 lbl('Vườn Địa Cầu',cx,8,cz,.8);reg('Vườn Địa Cầu',gA,cx,cz,4,'bieu');
 window.__loadGarden=()=>glbScene('dthu-garden-a','khu vườn đối diện tòa A').then(m=>{if(!m)return;m.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true}});try{mergeStatic(m)}catch(e){console.warn('mergeStatic lỗi, giữ nguyên mesh gốc',e)}gA.add(m);renderer.shadowMap.needsUpdate=true})}
// đường, cổng, hàng rào
road(165,800,610,800,14);road(608,800,608,945,14);road(610,850,1655,850,14);road(975,380,975,940,16);
road(985,480,1100,480,10);road(985,568,1100,568,10);road(985,685,1385,685,10);
road(1060,345,1275,490,28);road(1262,830,1480,545,34);road(1655,880,1750,690,12);road(1655,945,1655,876,12);
road(975,380,1040,352,16);                       // trục dọc B -> nhà để xe 1
 // lối đi từ H1 qua đầu A4 (đã rút ngắn) sang Hồ Rùa / Nhà Khát Vọng (H3)
road(1385,685,1480,765,10);road(1480,765,1485,850,10); // nhánh nối đường y=685 xuống trục ngang gần GĐ1
road(1107,690,1107,850,8);   // nhánh trước A: nối trục ngang với sân Cổng A
road(772,750,772,850,10);                        // nhà để xe 3 -> trục ngang phía tây
road(1715,500,1760,600,8);road(1760,600,1750,690,8);road(1750,690,1850,735,8); // nhà để xe 2 -> đường Cổng D
rflat('asphalt',flat(1245,885,190,110,0,0x2f3034));rflat('asphalt',flat(1470,540,300,220,35,0x4b4d53,.07));
rflat('asphalt',flat(1024,1000,2048,100,0,0x3a3b40,.05),{street:1});rflat('tile',flat(1024,946,2048,14,0,0xb8b8b4,.07),{curb:950});rflat('tile',flat(1024,1054,2048,10,0,0xb8b8b4,.07),{curb:1050});
for(let i=0;i<48;i++)box(3,.05,.25,X(i*44+20),.14,Z(1000),0xffffff);
lbl('ĐƯỜNG PHẠM HỮU LẦU',X(1390),3,Z(1000),1.6);lbl('Nội ô phường Cao Lãnh ←',X(180),3,Z(1000),1.2);lbl('→ Bến phà Cao Lãnh',X(1900),3,Z(1000),1.2);
// CỔNG A – trụ xanh giữa, hai cánh mái trắng cong, hai nhà bảo vệ hoa văn lục giác
// ===== Cổng A dựng lại trong Blender (dthu_gate_a.py) theo gói Cong_A_Chinh_DThU + bảng 6 góc nhìn =====
// Kích thước như tham chiếu (ước dựng): trụ xanh cao 13,4 m (bệ 5,35 m), cánh 3 dải rộng 28 m – đầu cánh cao ~8,4 m,
// chữ vàng nổi rộng 17,4 m ở cao 9,26 m, chốt bảo vệ 3,25×3,75 m cao 5,6 m tại ±11,5 m – đầu cánh tựa liền lên mái chốt, 2 phiến đá granite trên vỉa hè.
// Tim cổng lùi 8 m so với mép nhựa đường Phạm Hữu Lầu (py 953) như gói tham chiếu; hai chốt bảo vệ nối liền hàng rào.
function gateA(){if(!GA)return gateAOld();
  const gx=X(1262),gz=Z(953)-8,g=GA.GateA;g.position.set(gx,.1,gz);
  g.traverse(m=>{if(!m.isMesh)return;m.castShadow=m.receiveShadow=true;const mt=m.material;
    if(/^(Logo|StoneFace)/.test(mt.name)){mt.alphaTest=.5;mt.transparent=false;mt.polygonOffset=true;mt.polygonOffsetFactor=-2;mt.polygonOffsetUnits=-2;m.castShadow=false}
    if(mt.name==='Glass'){mt.transparent=true;mt.opacity=.45;mt.depthWrite=false;m.castShadow=false;winMats.push(mt)}
    if(mt.name==='Paint'){m.castShadow=false;mt.polygonOffset=true;mt.polygonOffsetFactor=-4;mt.polygonOffsetUnits=-4}
    if(/^(Gold|Steel|Blue|DeepBlue|Black)$/.test(mt.name))mt.metalness=Math.min(mt.metalness,.25)});   // không có env map: giảm kim loại cho khỏi tối
  scene.add(g);
  lbl('Cổng A (cổng chính)',gx,16.5,gz,1.2);reg('Cổng A (cổng chính)',g,gx,gz,12);
  colliders.push({x:gx,z:gz+.45,hw:2.75,hd:2.5,r:0},{x:gx-11.5,z:gz-.75,hw:1.9,hd:2.1,r:0},{x:gx+11.5,z:gz-.75,hw:1.9,hd:2.1,r:0},
    {x:gx-17,z:gz+5.9,hw:1.75,hd:.9,r:.24},{x:gx+16.6,z:gz+2.9,hw:1.75,hd:.9,r:-.2})}
function gateAOld(){
  const g=new THREE.Group();g.position.set(X(1262),0,Z(925));scene.add(g);
  const b=(w,h,d,x,y,z,c)=>box(w,h,d,x,y,z,c,g),white=M(0xf6f6f2,{side:THREE.DoubleSide}),blue=M(0x2455a8,{roughness:.5});
  // cánh mái cong: chân vòm sát trụ xanh, vươn lên và ra ngoài, hai đầu hất lên
  const sh=new THREE.Shape();sh.moveTo(2.3,0);sh.lineTo(3.9,0);sh.quadraticCurveTo(3.9,7,14,7.8);sh.lineTo(21,9.2);sh.lineTo(21,10);sh.lineTo(14,8.6);sh.quadraticCurveTo(2.3,8.8,2.3,0);
  const wg=new THREE.ExtrudeGeometry(sh,{depth:5.4,bevelEnabled:false});wg.translate(0,0,-2.7);
  [1,-1].forEach(s=>{mesh(wg,white,0,0,0,g).scale.x=s});
  // 3 lớp "lông vũ" trắng xòe ra hai bên (theo ảnh flycam)
  for(let k=0;k<3;k++){const f=new THREE.Shape(),tx=21.5-k*1.2,y0=8.3+k*1.0,yt=10.4+k*1.9;
    f.moveTo(2.2,y0);f.quadraticCurveTo(11,y0+.5+k*.4,tx,yt);f.lineTo(tx-.4,yt+.55);f.quadraticCurveTo(11,y0+1.15+k*.45,2.2,y0+.75);
    const fg2=new THREE.ExtrudeGeometry(f,{depth:4.2-k*.9,bevelEnabled:true,bevelSize:.06,bevelThickness:.06,bevelSegments:1});fg2.translate(0,0,-(4.2-k*.9)/2);
    [1,-1].forEach(s=>{const m=mesh(fg2,white,0,0,(k-1)*.35,g);m.scale.x=s})}
  // trụ xanh giữa + cột tháp mảnh
  b(5,.4,3.8,0,.2,0,0x8a8d93);b(4.4,6.5,3.2,0,3.45,0,blue);b(4.8,.4,3.6,0,6.9,0,0xf2f2ee);
  mesh(new THREE.CylinderGeometry(.28,.75,20,16),blue,0,17,0,g);mesh(new THREE.ConeGeometry(.28,1.2,16),blue,0,27.6,0,g);
  mesh(new THREE.CylinderGeometry(1.6,2.6,1.4,6),blue,0,-.2+.7,0,g);   // đế lục giác xanh dưới trụ
  // logo tròn trên thân trụ (hai mặt)
  const lc=document.createElement('canvas');lc.width=lc.height=256;const q=lc.getContext('2d');
  q.fillStyle='#fff';q.beginPath();q.arc(128,128,124,0,7);q.fill();q.strokeStyle='#1d5ba8';q.lineWidth=12;q.beginPath();q.arc(128,128,106,0,7);q.stroke();
  q.fillStyle='#1d5ba8';q.beginPath();q.moveTo(100,170);q.quadraticCurveTo(108,90,146,66);q.quadraticCurveTo(142,110,160,170);q.fill();q.fillStyle='#c2362c';q.fillRect(88,176,80,8);
  const lt=new THREE.CanvasTexture(lc);lt.colorSpace=THREE.SRGBColorSpace;
  [1,-1].forEach(s=>{const l=new THREE.Mesh(new THREE.CircleGeometry(1.6,40),new THREE.MeshBasicMaterial({map:logoTex}));l.position.set(0,3.7,s*1.62);l.rotation.y=s>0?0:Math.PI;g.add(l)});
  // nhà bảo vệ hai bên: kính xanh + panel hoa văn
  const pc=document.createElement('canvas');pc.width=pc.height=128;const k=pc.getContext('2d');k.fillStyle='#f4f4f0';k.fillRect(0,0,128,128);k.strokeStyle='#c4c7cc';k.lineWidth=3;
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){k.beginPath();k.arc(16+i*32,16+j*32,13,0,7);k.stroke();k.strokeRect(i*32+2,j*32+2,28,28)}
  const pt=new THREE.CanvasTexture(pc);pt.wrapS=pt.wrapT=THREE.RepeatWrapping;pt.repeat.set(3,3);pt.colorSpace=THREE.SRGBColorSpace;
  const glass=M(0x4c86c4,{roughness:.2,metalness:.4});
  [1,-1].forEach(s=>{
    b(5,7.9,5.6,s*17,3.95,0,white);b(5.7,.5,6.3,s*17,8.0,0,white);b(5.4,.3,6,s*17,.15,0,0xbfc2c6);
    b(1.6,3.2,.12,s*16.1,2.0,2.82,glass);b(1.6,3.2,.12,s*18.0,2.0,2.82,glass);b(3.9,.25,.3,s*17,3.8,2.9,0xe9e9e5);
    const lp=new THREE.Mesh(new THREE.PlaneGeometry(4.4,4),new THREE.MeshStandardMaterial({map:pt,roughness:.9}));lp.position.set(s*14.48,3.6,0);lp.rotation.y=-s*Math.PI/2;g.add(lp);
    const lq=new THREE.Mesh(new THREE.PlaneGeometry(1.6,3.2),new THREE.MeshStandardMaterial({map:pt,roughness:.9}));lq.position.set(s*19.52,2.0,0);lq.rotation.y=s*Math.PI/2;g.add(lq);
  });
  // dây giằng mảnh từ đỉnh tháp ra hai đầu cánh
  const cm=new THREE.LineBasicMaterial({color:0xf2f2f2});
  [1,-1].forEach(s=>[[21,10.8],[19.8,12.7],[18.6,14.6],[12,10.5]].forEach(([x,y])=>g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,25,0),new THREE.Vector3(s*x,y,0)]),cm))));
  // đá kỷ niệm bên phải cổng (trong hàng rào)
  {const rk=mesh(new THREE.DodecahedronGeometry(1.6,0),M(0x9b8a74,{roughness:.95}),25,1.9,-5,g);rk.scale.set(1,1.5,.7);rk.rotation.y=.3;b(3,.5,2.2,25,.25,-5,0x2b2b2b);
   const pc2=document.createElement('canvas');pc2.width=256;pc2.height=320;const q2=pc2.getContext('2d');q2.fillStyle='#d9c9a8';q2.fillRect(0,0,256,320);drawLogo(q2,128,80,56);q2.fillStyle='#1d3f86';q2.font=`700 26px ${FF}`;q2.textAlign='center';q2.fillText('TRƯỜNG ĐẠI HỌC',128,180);q2.fillText('ĐỒNG THÁP',128,214);q2.font=`400 20px ${FF}`;q2.fillText('783 Phạm Hữu Lầu',128,262);
   const pt2=new THREE.CanvasTexture(pc2);pt2.colorSpace=THREE.SRGBColorSpace;const pl2=new THREE.Mesh(new THREE.PlaneGeometry(1.2,1.5),new THREE.MeshBasicMaterial({map:pt2}));pl2.position.set(25.1,2.2,-5+1.15);pl2.rotation.y=.3;g.add(pl2)}
  // chữ vàng giữa hai cánh
  textPlane('ĐẠI HỌC ĐỒNG THÁP',18,1.6,'#e3a621',X(1262),9.4,Z(925)+3.1);
  colliders.push({x:X(1262)+25,z:Z(925)-5,hw:1.7,hd:1.3,r:0});
  lbl('Cổng A (cổng chính)',X(1262),23,Z(925),1.2);reg('Cổng A (cổng chính)',g,X(1262),Z(925),12);
  colliders.push({x:X(1262),z:Z(925),hw:2.4,hd:2,r:0},{x:X(1262)+17,z:Z(925),hw:2.8,hd:3,r:0},{x:X(1262)-17,z:Z(925),hw:2.8,hd:3,r:0});
}
// ===== CỔNG B – theo gói Cong_A_DThU_ThreeJS (gate.js), kích thước ước dựng theo ảnh 6 góc =====
// Hệ cục bộ như gói: X trái/phải khi đứng ngoài nhìn vào, +Z ra đường; hàng rào ở z = 0. Gốc đặt lệch tâm cổng cũ 1,09 m
// để hai đầu (-7,78 và +5,60) nối khít hai đoạn hàng rào; làn xe (giữa trụ trái -5,2 và cổng xếp +2,96) trùng đường dọc x = 975.
const GBX=975+1.09*S;
function gateB(){
  const C={leftMainX:-5.2,rightMainX:5.2,outerLeftX:-7.4,pierWidth:.72,pierHeight:2.66,shoulderEndX:3.0,boothCenter:[6.3,-2.4],boothWidth:3.2,boothDepth:3.1,accordionRightX:2.96,accordionZ:-.30,accordionFrames:25,compressedSpan:1.18};
  const root=new THREE.Group();root.name='DThU_Gate_B';root.position.set(X(GBX),.1,Z(925));scene.add(root);
  let seed=94;const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const texture=(size,draw,rep=[1,1])=>{const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep);return t};
  const stoneMap=texture(512,(c,s)=>{c.fillStyle='#e1d2bb';c.fillRect(0,0,s,s);for(let i=0;i<14000;i++){const v=rnd()>.5?255:85;c.fillStyle=`rgba(${v},${v*.95},${v*.9},${rnd()*.06})`;c.fillRect(rnd()*s,rnd()*s,1+rnd()*3,1+rnd()*3)}for(let i=0;i<28;i++){let x=rnd()*s,y=rnd()*s;c.beginPath();c.moveTo(x,y);for(let j=0;j<10;j++){x+=(rnd()-.35)*45;y+=(rnd()-.5)*80;c.lineTo(x,y)}c.strokeStyle=i%3?'rgba(107,100,87,.21)':'rgba(255,251,230,.65)';c.lineWidth=.5+rnd()*1.6;c.stroke()}});
  const sidewalkMap=texture(512,(c,s)=>{c.fillStyle='#b5a99b';c.fillRect(0,0,s,s);c.strokeStyle='#8e877c';c.lineWidth=2;for(let y=0;y<s;y+=128)for(let x=0;x<s;x+=128){c.strokeRect(x,y,128,128);for(let k=1;k<=4;k++){c.beginPath();c.arc(x,y,k*31,0,Math.PI/2);c.stroke()}}},[1.5,1]);
  const roofMap=texture(512,(c,s)=>{c.fillStyle='#b84e27';c.fillRect(0,0,s,s);for(let y=0;y<s;y+=32){c.fillStyle=y%64?'#c95e30':'#d36b3b';c.fillRect(0,y,s,29);c.fillStyle='#863c25';c.fillRect(0,y+29,s,3);for(let x=0;x<s;x+=32){c.fillStyle='rgba(255,209,144,.25)';c.fillRect(x+3,y,4,27);c.fillStyle='rgba(62,19,9,.22)';c.fillRect(x+29,y,3,29)}}},[2,2]);
  const mat=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.8,...o});
  const stone=mat('#fff6e5',{map:stoneMap}),cap=mat('#d4cdbb',{map:stoneMap}),blue=mat('#138f9e',{metalness:.3,roughness:.43}),paving=mat('#ffffff',{map:sidewalkMap}),
    silver=mat('#bac7cf',{metalness:.5,roughness:.28}),dark=mat('#333c40',{metalness:.25}),yellow=mat('#d8b248',{polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),white=mat('#d1dce0'),fascia=mat('#4e6976'),
    glass=mat('#4a6672',{metalness:.3,roughness:.3,emissive:0xffd59a,emissiveIntensity:0}),tile=mat('#ffffff',{map:roofMap,side:THREE.DoubleSide}),trim=mat('#abb5ad'),ridge=mat('#b54c28'),tileRow=mat('#c46034');
  winMats.push(glass);
  const mesh=(g,geo,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o};
  const box=(g,w,h,d,m,x,y,z)=>mesh(g,new THREE.BoxGeometry(w,h,d),m,x,y,z);
  const sphere=(g,r,m,x,y,z)=>mesh(g,new THREE.SphereGeometry(r,20,14),m,x,y,z);
  const bar=(g,a,b,r,m)=>{const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),d=q.clone().sub(p);const o=mesh(g,new THREE.CylinderGeometry(r,r,d.length(),8),m);o.position.copy(p.add(q).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o};
  // 3 trụ đá kem, đỉnh có gờ và quả cầu
  const pier=(x,h=C.pierHeight)=>{box(root,.79,.12,.79,cap,x,.06,0);box(root,C.pierWidth,h,.72,stone,x,.12+h/2,0);box(root,.95,.16,.94,cap,x,h+.2,0);box(root,.83,.07,.83,cap,x,h+.315,0);sphere(root,.245,stone,x,h+.59,0)};
  pier(C.outerLeftX,2.55);pier(C.leftMainX);pier(C.rightMainX);
  // tường cong ốp đá bên phải (lõm trên mặt đứng) + gờ viền
  const ws=new THREE.Shape();ws.moveTo(0,0);ws.lineTo(2.2,0);ws.lineTo(2.2,2.83);ws.bezierCurveTo(1.55,2.83,2.02,1.15,0,1.04);ws.closePath();
  mesh(root,new THREE.ExtrudeGeometry(ws,{depth:.48,bevelEnabled:false,curveSegments:24}),stone,C.shoulderEndX,.1,-.24);
  mesh(root,new THREE.TubeGeometry(new THREE.CubicBezierCurve3(new THREE.Vector3(0,1.04,0),new THREE.Vector3(2.02,1.15,0),new THREE.Vector3(1.55,2.83,0),new THREE.Vector3(2.2,2.83,0)),32,.055,6,false),cap,C.shoulderEndX,.11,0);
  // sân lát trước cửa đi bộ, 5 vạch vàng, gờ giảm tốc vàng–đen, vạch giữa làn phía trong
  box(root,3.4,.05,1.9,paving,-6.3,.045,1.35);
  for(let i=0;i<5;i++)box(root,13.4,.012,.2,yellow,-1,.05,1.35+i*.56);
  for(let i=0;i<28;i++){const o=mesh(root,new THREE.CylinderGeometry(.11,.11,.46,10,1,false,0,Math.PI),i%2?dark:yellow,-7.3+i*.46,.03,4.63);o.rotation.z=Math.PI/2}
  for(let z=-7;z<-2;z+=2.3)box(root,.12,.012,.9,yellow,-1.1,.05,z);
  // nhà bảo vệ sau hàng rào bên phải: chân tường, nửa trên kính 4 mặt, cửa phía trong, mái ngói 4 mái
  const [bx,bz]=C.boothCenter,W=C.boothWidth,D=C.boothDepth;
  box(root,W+.25,.17,D+.25,cap,bx,.15,bz);box(root,W,.93,D,white,bx,.65,bz);box(root,W,.15,D,fascia,bx,2.65,bz);box(root,W,.1,D,white,bx,1.13,bz);
  for(const z of[bz+D/2+.012,bz-D/2-.012]){box(root,W-.28,1.32,.025,glass,bx,1.86,z);for(let i=0;i<6;i++)box(root,.045,1.38,.055,trim,bx-W/2+.14+i*(W-.28)/5,1.86,z);for(const y of[1.19,1.84,2.53])box(root,W-.19,.045,.06,trim,bx,y,z)}
  for(const x of[bx-W/2-.012,bx+W/2+.012]){box(root,.025,1.32,D-.25,glass,x,1.86,bz);for(let i=0;i<5;i++)box(root,.055,1.38,.04,trim,x,1.86,bz-D/2+.13+i*(D-.26)/4);for(const y of[1.19,2.53])box(root,.055,.045,D-.14,trim,x,y,bz)}
  for(const x of[bx-W/2+.06,bx+W/2-.06])for(const z of[bz-D/2+.06,bz+D/2-.06])box(root,.12,2.53,.12,white,x,1.43,z);
  const dz=bz-.4;box(root,.045,2.17,.83,fascia,bx-W/2-.028,1.26,dz);box(root,.028,.91,.68,glass,bx-W/2-.055,1.78,dz);
  const rw=W/2+.4,rd=D/2+.4,eave=2.79,peak=3.91,RV=[[bx-rw,eave,bz-rd],[bx+rw,eave,bz-rd],[bx+rw,eave,bz+rd],[bx-rw,eave,bz+rd],[bx,peak,bz]];
  for(let i=0;i<4;i++){const a=RV[i],b=RV[(i+1)%4],p=RV[4],geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...p],3));geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,1,2],2));geo.computeVertexNormals();mesh(root,geo,tile);
    bar(root,a,b,.065,fascia);bar(root,a,p,.055,ridge);const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),P=new THREE.Vector3(...p);for(let r=1;r<=9;r++){const t=r/10,l=A.clone().lerp(P,t),q=B.clone().lerp(P,t);bar(root,[l.x,l.y+.015,l.z],[q.x,q.y+.015,q.z],.015,tileRow)}}
  // cửa đi bộ 1 cánh màu xanh (bản lề ở trụ ngoài trái, đang mở vào trong)
  const hinge=new THREE.Group();hinge.position.set(C.outerLeftX+.38,.12,0);hinge.rotation.y=Math.PI/2;root.add(hinge);const pw=1.42,ph=2.15;
  box(hinge,pw,.69,.055,blue,pw/2,.39,0);for(const x of[0,pw])box(hinge,.045,ph,.06,blue,x,ph/2,0);for(const y of[.06,.75,ph])box(hinge,pw,.045,.06,blue,pw/2,y,0);
  for(let k=0;k<2;k++){const y=.78+k*.66;bar(hinge,[0,y,0],[pw,y+.66,0],.016,blue);bar(hinge,[pw,y,0],[0,y+.66,0],.016,blue)}
  // cổng xếp inox tự động: ray dọc X ở z = -0,3, đang thu gọn sát tường cong (cổng mở)
  box(root,8.3,.013,.025,silver,(C.accordionRightX+C.leftMainX)/2,.062,C.accordionZ);
  const N=C.accordionFrames,span=C.compressedSpan,pitch=span/(N-1),hoop=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,.16,-.2),new THREE.Vector3(0,1.62,-.2),new THREE.Vector3(0,1.83,-.15),new THREE.Vector3(0,1.88,0),new THREE.Vector3(0,1.83,.15),new THREE.Vector3(0,1.62,.2),new THREE.Vector3(0,.16,.2)],false,'centripetal'),16,.025,6,false);
  for(let i=0;i<N;i++)mesh(root,hoop,silver,C.accordionRightX-i*pitch,0,C.accordionZ);
  for(let i=0;i<N-1;i++)for(const z of[-.19,.19])for(const f of[0,1]){const a=[C.accordionRightX-i*pitch,f?1.66:.34,C.accordionZ+z],b=[C.accordionRightX-(i+1)*pitch,f?.34:1.66,C.accordionZ+z];bar(root,a,b,.017,silver)}
  const mx=C.accordionRightX-span-.1;box(root,.3,1.65,.46,silver,mx,.98,C.accordionZ);box(root,.265,.24,.475,dark,mx,1.56,C.accordionZ);
  // nhãn, thông tin, va chạm (trụ, tường cong, cổng xếp, nhà bảo vệ)
  const gx=X(GBX),gz=Z(925);lbl('Cổng B',X(975),7,gz,1);reg('Cổng B',root,X(975),gz,4,'cong');
  colliders.push({x:gx+C.outerLeftX,z:gz,hw:.45,hd:.45,r:0},{x:gx+C.leftMainX,z:gz,hw:.45,hd:.45,r:0},{x:gx+C.rightMainX,z:gz,hw:.45,hd:.45,r:0},
    {x:gx+C.shoulderEndX+1.1,z:gz,hw:1.15,hd:.3,r:0},{x:gx+C.accordionRightX-.6,z:gz+C.accordionZ,hw:.75,hd:.3,r:0},{x:gx+bx,z:gz+bz,hw:W/2+.2,hd:D/2+.2,r:0})}
// ===== CỔNG D – theo gói Cong_D_DThU_ThreeJS (gate-d.js): 2 trụ gạch đỏ, 2 cánh xanh ngọc mở vào trong,
// bảng hiệu xanh "TRƯỜNG SƯ PHẠM / SCHOOL OF EDUCATION" trên 2 cột inox, biển "CỔNG D" trên trụ phải, gờ giảm tốc. Kích thước ước dựng.
function gateD(){
  const C={clearWidth:4.4,pierWidth:.8,pierDepth:.7,pierHeight:2.53,leafHeight:2.26,signWidth:6.1,signHeight:1.62,signBottom:3.9};
  const root=new THREE.Group();root.name='DThU_Gate_D';root.position.set(X(1655),.1,Z(925));scene.add(root);
  let seed=193;const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const tex=(w,h,paint,rep=[1,1])=>{const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep);t.anisotropy=4;return t};
  const brickTex=tex(512,512,(c,w,h)=>{c.fillStyle='#947668';c.fillRect(0,0,w,h);for(let r=0;r<16;r++)for(let k=-1;k<5;k++){const x=k*128+(r%2)*64,y=r*32;c.fillStyle=`hsl(${15+rnd()*3} 57% ${40+rnd()*9}%)`;c.fillRect(x+1,y+1,126,30)}},[.6,2]);
  const mat=(color,p={})=>new THREE.MeshStandardMaterial({color,roughness:.75,...p});
  const brick=mat('#ffffff',{map:brickTex}),cyan=mat('#0b96aa',{metalness:.3,roughness:.35}),silver=mat('#c5cdd0',{metalness:.5,roughness:.27}),steel=mat('#657782',{metalness:.4,roughness:.43}),cap=mat('#b96c50'),dark=mat('#3a4140'),yellow=mat('#d8b554');
  const mesh=(g,geo,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o};
  const box=(g,w,h,d,m,x,y,z)=>mesh(g,new THREE.BoxGeometry(w,h,d),m,x,y,z);
  const bar=(g,a,b,r,m=cyan)=>{const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),d=q.clone().sub(p);const o=mesh(g,new THREE.CylinderGeometry(r,r,d.length(),8),m);o.position.copy(p.add(q).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o};
  const half=C.clearWidth/2,px=half+C.pierWidth/2;
  for(let i=0;i<12;i++){const o=mesh(root,new THREE.CylinderGeometry(.09,.09,.41,10,1,false,0,Math.PI),i%2?yellow:dark,-2.36+i*.43,.03,1.4);o.rotation.z=Math.PI/2}   // gờ giảm tốc
  for(const s of[-1,1]){box(root,C.pierWidth,C.pierHeight,C.pierDepth,brick,s*px,C.pierHeight/2+.06,0);box(root,C.pierWidth+.07,.06,C.pierDepth+.07,cap,s*px,C.pierHeight+.09,0)}
  // 2 cánh cổng xanh ngọc: tấm đặc phía dưới, song đứng mũi nhọn, đầu cánh vát, hàng vòng trang trí; đang mở vào trong
  const leaf=s=>{const hinge=new THREE.Group();hinge.position.set(s*half,.11,0);root.add(hinge);
    const fr=new THREE.Group();fr.scale.x=-s;hinge.add(fr);const w=half-.035,h=C.leafHeight;
    box(fr,w,.67,.055,cyan,w/2,.37,0);bar(fr,[0,.04,0],[0,h,0],.028);bar(fr,[w,.04,0],[w,h-.18,0],.028);bar(fr,[0,.04,0],[w,.04,0],.028);bar(fr,[0,.75,0],[w,.75,0],.028);bar(fr,[0,h,0],[w-.23,h,0],.028);bar(fr,[w-.23,h,0],[w,h-.18,0],.028);
    for(let x=.11;x<w-.03;x+=.112){const top=x>w-.23?h-(x-(w-.23))*.78:h;bar(fr,[x,.69,0],[x,top+.14,0],.013);mesh(fr,new THREE.ConeGeometry(.025,.08,5),cyan,x,top+.18,0);const r=mesh(fr,new THREE.TorusGeometry(.064,.01,6,14),cyan,x,1.51,.012);r.rotation.z=.15}
    return hinge};
  const L=leaf(-1),R=leaf(1);L.rotation.y=Math.PI/2;R.rotation.y=-Math.PI/2;
  // bảng hiệu: logo thật DThU + chữ, khung inox, mặt sau xám có sườn
  const logoImg=LOGO_ALPHA||(CH&&CH.M_logoDThU&&CH.M_logoDThU.material.map&&CH.M_logoDThU.material.map.image);
  const signTex=tex(2048,544,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#17688b');g.addColorStop(1,'#064262');c.fillStyle=g;c.fillRect(0,0,w,h);c.strokeStyle='#e7e5d8';c.lineWidth=11;c.strokeRect(18,18,w-36,h-36);
    if(logoImg){c.save();c.beginPath();c.arc(262,263,200,0,7);c.clip();c.drawImage(logoImg,62,63,401,401);c.restore()}
    c.fillStyle='#f6f2e7';c.shadowColor='rgba(0,0,0,.55)';c.shadowOffsetX=3;c.shadowOffsetY=5;c.shadowBlur=2;c.font=`700 145px ${FF}`;c.fillText('TRƯỜNG SƯ PHẠM',520,208,1450);c.font=`700 114px ${FF}`;c.fillText('SCHOOL OF EDUCATION',520,350,1450);
    c.shadowBlur=0;c.shadowOffsetX=c.shadowOffsetY=0;c.fillStyle='#ecece1';c.beginPath();c.roundRect(505,396,1465,86,42);c.fill();c.fillStyle='#125375';c.font=`600 45px ${FF}`;c.fillText('783 Phạm Hữu Lầu, phường Cao Lãnh, tỉnh Đồng Tháp',550,451,1370)});
  const sb=C.signBottom,sh=C.signHeight,sw=C.signWidth;
  box(root,sw+.11,sh+.11,.16,steel,0,sb+sh/2,0);box(root,sw,sh,.012,mat('#ffffff',{map:signTex,roughness:.46}),0,sb+sh/2,.088);
  for(const s of[-1,1]){bar(root,[s*px,C.pierHeight+.13,0],[s*px,sb+sh-.16,0],.064,silver);box(root,.045,sh+.16,.055,silver,s*(sw/2+.045),sb+sh/2,.09)}
  for(const y of[sb-.045,sb+sh+.045])box(root,sw+.16,.045,.055,silver,0,y,.09);
  box(root,sw-.06,sh-.06,.02,mat('#738592',{metalness:.3}),0,sb+sh/2,-.096);
  for(const x of[-sw/2+.12,0,sw/2-.12])box(root,.04,sh-.12,.045,silver,x,sb+sh/2,-.12);
  for(const y of[sb+.12,sb+sh/2,sb+sh-.12])box(root,sw-.12,.035,.04,silver,0,y,-.12);
  // biển "CỔNG D" trên mặt ngoài trụ phải
  const pt=tex(400,520,(c,w,h)=>{c.fillStyle='#0874a1';c.fillRect(0,0,w,h);c.strokeStyle='#e4ecdf';c.lineWidth=8;c.strokeRect(15,15,w-30,h-30);if(logoImg)c.drawImage(logoImg,94,42,212,212);c.fillStyle='#fff';c.textAlign='center';c.font=`700 83px ${FF}`;c.fillText('CỔNG D',w/2,414,340)});
  box(root,.53,.69,.025,silver,px,2.01,.368);box(root,.49,.65,.012,mat('#ffffff',{map:pt}),px,2.01,.388);
  const gx=X(1655),gz=Z(925);lbl('Cổng D',gx,7.2,gz,1);reg('Cổng D',root,gx,gz,5,'cong');
  colliders.push({x:gx-px,z:gz,hw:.45,hd:.4,r:0},{x:gx+px,z:gz,hw:.45,hd:.4,r:0},{x:gx-half,z:gz-1.1,hw:.08,hd:1.1,r:0},{x:gx+half,z:gz-1.1,hw:.08,hd:1.1,r:0})}
// ===== CỔNG C – theo gói Cong_C_DThU_ThreeJS (gate-c.js): 3 trụ gạch, cửa đi bộ bên trái, cổng trượt xanh ngọc hoa văn
// chéo + vòng tròn trên bánh xe hồng (đang mở, trượt vào sau tường), tường gạch có logo tròn DThU, biển "CỔNG C", 5 vạch vàng.
// Gốc cục bộ đặt tại tim đường vào x = 608 để làn xe (-2,4…2,4) trùng mặt đường; hai đầu (-4,95 / +6,74) nối khít hàng rào.
function gateC(){
  const C={mainWidth:4.8,pedestrianWidth:1.35,pierHeight:2.78,wallHeight:2.32,wallWidth:3.4,gateHeight:2.35,slideDistance:5.2};
  const root=new THREE.Group();root.name='DThU_Gate_C';root.position.set(X(608),.1,Z(925));scene.add(root);
  let seed=252;const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const tex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t};
  const brickTex=tex(512,512,(c,w,h)=>{c.fillStyle='#995944';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=32)for(let k=-1;k<9;k++){const x=k*64+(y%64?32:0);c.fillStyle=`hsl(${11+rnd()*5} 53% ${39+rnd()*10}%)`;c.fillRect(x+1,y+1,62,30)}});
  const mat=(color,p={})=>new THREE.MeshStandardMaterial({color,roughness:.78,...p});
  const cap=mat('#a45037'),blue=mat('#099bb4',{metalness:.18,roughness:.4}),steel=mat('#687a7c',{metalness:.4}),pink=mat('#ce7973',{metalness:.2}),rubber=mat('#343b3c'),
    yellow=mat('#cbb05d',{polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  const mesh=(g,geo,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o};
  const box=(g,w,h,d,m,x,y,z)=>mesh(g,new THREE.BoxGeometry(w,h,d),m,x,y,z);
  const bar=(g,a,b,r=.015,m=blue)=>{const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),v=q.clone().sub(p);const o=mesh(g,new THREE.CylinderGeometry(r,r,v.length(),6),m);o.position.copy(p.add(q).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return o};
  const brickBox=(g,w,h,d,x,y,z)=>{const t=brickTex.clone();t.repeat.set(w/1.6,h/1.6);t.needsUpdate=true;return box(g,w,h,d,mat('#ffffff',{map:t}),x,y,z)};
  const leftEdge=-C.mainWidth/2,rightEdge=C.mainWidth/2,leftPier=leftEdge-.3,rightPier=rightEdge+.4,outerPier=leftPier-.6-C.pedestrianWidth;
  const pier=(x,w,h)=>{brickBox(root,w,h,.62,x,h/2+.07,0);box(root,w+.045,.055,.66,cap,x,h+.095,0)};
  pier(outerPier,.6,C.pierHeight-.05);pier(leftPier,.6,C.pierHeight);pier(rightPier,.8,C.pierHeight+.1);
  const wS=rightPier+.4,wE=wS+C.wallWidth;brickBox(root,C.wallWidth,C.wallHeight,.35,(wS+wE)/2,C.wallHeight/2+.07,0);box(root,C.wallWidth,.06,.4,cap,(wS+wE)/2,C.wallHeight+.1,0);
  brickBox(root,.27,C.wallHeight+.2,.46,wE,C.wallHeight/2+.17,0);box(root,.31,.055,.49,cap,wE,C.wallHeight+.3,0);
  for(let i=0;i<5;i++)box(root,C.mainWidth+C.pedestrianWidth+.62,.012,.18,yellow,(outerPier+rightPier)/2+.1,.04,1.02+i*.45);
  box(root,C.mainWidth+C.slideDistance+.22,.016,.028,steel,C.slideDistance/2,.03,-.35);
  const ornament=(g,w,h,lowY)=>{const top=h-.1,base=lowY+.04,mid=(top+base)/2,n=Math.max(1,Math.round(w/.82)),cw=w/n,rr=Math.min(cw*.45,(top-base)*.41);
    for(let i=0;i<n;i++){const a=i*cw,b=(i+1)*cw,c=(a+b)/2;bar(g,[a,base,0],[b,top,0],.013);bar(g,[a,top,0],[b,base,0],.013);mesh(g,new THREE.TorusGeometry(rr,.012,6,28),blue,c,mid,.006);
      const r2=cw*.35;const up=mesh(g,new THREE.TorusGeometry(r2,.011,5,14,Math.PI),blue,c,top,.006);up.rotation.z=Math.PI;mesh(g,new THREE.TorusGeometry(r2,.011,5,14,Math.PI),blue,c,base,.006)}
    for(let x=.1;x<w-.04;x+=.2){bar(g,[x,base,0],[x,h+.12,0],.011);mesh(g,new THREE.ConeGeometry(.022,.1,5),blue,x,h+.17,0)}};
  // cổng trượt chính: đang mở (trượt sang phải ra sau tường logo)
  const W=C.mainWidth,H=C.gateHeight,pt=.73,panel=new THREE.Group();panel.position.set(leftEdge+C.slideDistance,.08,-.35);root.add(panel);
  box(panel,W,.57,.055,blue,W/2,.445,0);for(const x of[0,W])box(panel,.045,H-.12,.075,blue,x,H/2+.1,0);for(const y of[.16,pt,H])box(panel,W,.045,.075,blue,W/2,y,0);ornament(panel,W,H,pt);
  for(const x of[.4,W-.4]){let a=mesh(panel,new THREE.CylinderGeometry(.12,.12,.07,16),rubber,x,.07,.028);a.rotation.x=Math.PI/2;let b=mesh(panel,new THREE.CylinderGeometry(.085,.085,.079,16),pink,x,.07,.028);b.rotation.x=Math.PI/2;box(panel,.08,.17,.055,steel,x,.23,0)}
  // cửa đi bộ (đóng) giữa trụ ngoài và trụ giữa
  const hinge=new THREE.Group();hinge.position.set(outerPier+.3,.08,0);root.add(hinge);const PW=C.pedestrianWidth-.035;
  box(hinge,PW,.57,.055,blue,PW/2,.445,0);for(const x of[0,PW])box(hinge,.04,H-.12,.07,blue,x,H/2+.1,0);for(const y of[.16,pt,H])box(hinge,PW,.04,.07,blue,PW/2,y,0);ornament(hinge,PW,H,pt);box(hinge,.04,.16,.07,steel,PW-.1,1.05,.06);
  // logo tròn DThU trên tường + biển "CỔNG C" trên trụ phải (logo thật lấy từ GLB nhân vật)
  const logoImg=LOGO_ALPHA||(CH&&CH.M_logoDThU&&CH.M_logoDThU.material.map&&CH.M_logoDThU.material.map.image);
  if(logoImg){const lt=tex(512,512,(c,w,h)=>{c.beginPath();c.arc(256,256,252,0,7);c.clip();c.drawImage(logoImg,0,0,w,h)});
    mesh(root,new THREE.CircleGeometry(.66,48),mat('#ffffff',{map:lt,alphaTest:.5,roughness:.54}),(wS+wE)/2,1.42,.188)}
  const ptx=tex(400,500,(c,w,h)=>{c.fillStyle='#138cba';c.fillRect(0,0,w,h);c.lineWidth=9;c.strokeStyle='#eef3e7';c.strokeRect(14,14,w-28,h-28);if(logoImg)c.drawImage(logoImg,112,38,176,176);c.fillStyle='#fff';c.textAlign='center';c.font=`700 80px ${FF}`;c.fillText('CỔNG C',w/2,388,340)});
  box(root,.49,.61,.025,steel,rightPier,2.25,.326);box(root,.45,.57,.012,mat('#ffffff',{map:ptx}),rightPier,2.25,.345);
  const gx=X(608),gz=Z(925);lbl('Cổng C',gx,7,gz,1);reg('Cổng C',root,gx,gz,4,'cong');
  colliders.push({x:gx+outerPier,z:gz,hw:.35,hd:.35,r:0},{x:gx+leftPier,z:gz,hw:.35,hd:.35,r:0},{x:gx+rightPier,z:gz,hw:.45,hd:.35,r:0},
    {x:gx+(outerPier+leftPier)/2,z:gz,hw:.7,hd:.12,r:0},{x:gx+(wS+wE)/2+.1,z:gz,hw:C.wallWidth/2+.2,hd:.3,r:0},{x:gx+leftEdge+C.slideDistance+W/2,z:gz-.35,hw:W/2,hd:.12,r:0})}
function gate(px,py,w,t,hh=6){const g=new THREE.Group();g.position.set(X(px),0,Z(py));scene.add(g);const W=w/S;
  box(1.2,hh,1.4,-W/2,hh/2,0,0xf2c21a,g);box(1.2,hh,1.4,W/2,hh/2,0,0xf2c21a,g);box(W+1.2,1.8,1.6,0,hh+.5,0,0xf2c21a,g);lbl(t,X(px),hh+4,Z(py),1);reg(t,g,X(px),Z(py),hh,'cong')}
gateC();gateB();gateA();rflat('asphalt',flat(1262,925,175,60,0,0x2f3034,.06));rflat('asphalt',flat(1262,946,100,14,0,0x2f3034,.08));gateD();
// ===== Hàng rào Đại học Đồng Tháp: trụ trắng chóp ngói đỏ, chân tường gạch đỏ có gờ vữa, 2 thanh ngang + song sắt xanh ngọc mũi nhọn, móng bê tông =====
// Theo mẫu Hang_Rao_DThU (fence.js, kích thước ước dựng theo ảnh). Cả chu vi ~1,4 km dựng bằng InstancedMesh → ~11 draw call.
// Nhịp được chia đều trên từng đoạn thẳng (≈3,45 m thông thủy + trụ 0,34 m); trụ chung giữa hai nhịp / ở góc chỉ dựng một lần.
{const PW=.34,PH=2.38,BH=.51,BD=.20,BASE=.055,CW=3.45,PITCH=CW+PW,TOP=BASE+PH-.12,BOT=BASE+BH+.03,R_LO=BOT+.18,R_HI=TOP-.21,segs=[];
  const add=(x1,y1,x2,y2)=>{const ax=X(x1),az=Z(y1),bx=X(x2),bz=Z(y2),L=Math.hypot(bx-ax,bz-az),ang=Math.atan2(bz-az,bx-ax);
    colliders.push({x:(ax+bx)/2,z:(az+bz)/2,hw:L/2,hd:.4,r:-ang});segs.push({ax,az,bx,bz,L,ry:-ang})};
  // phía nam, giữa các cổng; hai đoạn sát Cổng A nối thẳng vào chốt bảo vệ (mép ngoài chốt cách tim cổng 13,1 m)
  const GAE=GA?13.125*S:87.5;[[10,150],[194,608-4.95*S],[608+6.74*S,GBX-7.78*S],[GBX+5.6*S,1262-GAE],[1262+GAE,1655-3.0*S],[1655+3.0*S,2038]].forEach(([a,b])=>add(a,925,b,925));
  add(10,925,10,60);add(10,60,2038,60);add(2038,60,2038,925);                                         // tây, bắc, đông
  let seed=674;const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const tex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};
  const plasterT=tex(256,256,(c,w,h)=>{c.fillStyle='#e8e3d8';c.fillRect(0,0,w,h);for(let i=0;i<9000;i++){const v=70+rnd()*150;c.fillStyle=`rgba(${v},${v},${v},${.02+rnd()*.06})`;c.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*2)}
    const g=c.createLinearGradient(0,h*.78,0,h);g.addColorStop(0,'rgba(85,85,60,0)');g.addColorStop(1,'rgba(85,85,60,.16)');c.fillStyle=g;c.fillRect(0,0,w,h)});
  const brickT=tex(1024,256,(c,w,h)=>{c.fillStyle='#d9d2c4';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=32)for(let col=-1;col<17;col++){const x=col*64+(y%64?32:0);
    c.fillStyle=`hsl(${14+rnd()*4} 63% ${42+rnd()*8}%)`;c.fillRect(x+2,y+2,60,28);for(let k=0;k<12;k++){c.fillStyle='rgba(50,19,4,.07)';c.fillRect(x+rnd()*58,y+rnd()*28,6,1)}}});
  const terraT=tex(128,128,(c,w,h)=>{c.fillStyle='#c87052';c.fillRect(0,0,w,h);for(let i=0;i<2500;i++){c.fillStyle=rnd()>.5?'rgba(250,210,180,.12)':'rgba(60,20,10,.07)';c.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*2)}});
  const fm=(c,o)=>new THREE.MeshStandardMaterial({color:c,roughness:.8,...o});
  const plaster=fm(0xffffff,{map:plasterT}),brick=fm(0xffffff,{map:brickT}),terra=fm(0xffffff,{map:terraT}),metal=fm(0x078b96,{metalness:.18,roughness:.4}),mortar=fm(0xcbc6b6),concrete=fm(0xa8a69a);
  // song sắt: thân vuông 2 cm + mũi nhọn 4 cạnh, gộp 1 lưới (~20 tam giác)
  const SH=TOP-.055-BOT,shaft=new THREE.BoxGeometry(.02,SH,.02);shaft.translate(0,SH/2,0);const tip=new THREE.ConeGeometry(.016,.09,4);tip.rotateY(Math.PI/4);tip.translate(0,SH+.045,0);
  const picketG=mergeGeometries([shaft,tip]);
  const cap=new THREE.ConeGeometry((PW+.1)/Math.SQRT2,.115,4);cap.rotateY(Math.PI/4);
  const P={post:[],pfoot:[],lip:[],cap:[],brick:[],coping:[],rail:[],brk:[],pick:[],foot:[]},seen=new Set(),O=new THREE.Object3D();
  const put=(a,x,y,z,ry,sx=1)=>{O.position.set(x,y,z);O.rotation.set(0,ry,0);O.scale.set(sx,1,1);O.updateMatrix();a.push(O.matrix.clone())};
  segs.forEach(s=>{const n=Math.max(1,Math.round(s.L/PITCH)),p=s.L/n,cw=p-PW,ux=(s.bx-s.ax)/s.L,uz=(s.bz-s.az)/s.L,nx=Math.sin(s.ry),nz=Math.cos(s.ry);
    const at=(d,off=0)=>[s.ax+ux*d+nx*off,s.az+uz*d+nz*off],np=Math.round(29*cw/CW);
    put(P.foot,(s.ax+s.bx)/2,.017,(s.az+s.bz)/2,s.ry,s.L+.15);
    for(let i=0;i<=n;i++){const[x,z]=at(i*p),k=Math.round(x*2)+','+Math.round(z*2);if(seen.has(k))continue;seen.add(k);
      put(P.post,x,BASE+PH/2,z,s.ry);put(P.pfoot,x,.045,z,s.ry);put(P.lip,x,BASE+PH+.026,z,s.ry);put(P.cap,x,BASE+PH+.111,z,s.ry)}
    for(let i=0;i<n;i++){const a=i*p+PW/2,[cx,cz]=at(a+cw/2),sc=cw/CW;
      put(P.brick,cx,BASE+BH/2,cz,s.ry,sc);put(P.coping,cx,BASE+BH+.014,cz,s.ry,sc);
      for(const y of[R_LO,R_HI]){const[rx,rz]=at(a+cw/2,.025);put(P.rail,rx,y,rz,s.ry,sc);
        for(const d of[a+.012,a+cw-.012]){const[qx,qz]=at(d,.035);put(P.brk,qx,y,qz,s.ry)}}
      for(let k=0;k<np;k++){const[x,z]=at(a+(k+1)*cw/(np+1));put(P.pick,x,BOT,z,s.ry)}}});
  const inst=(geo,mat,arr,cast=true)=>{const m=new THREE.InstancedMesh(geo,mat,arr.length);arr.forEach((a,i)=>m.setMatrixAt(i,a));m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m};
  inst(new THREE.BoxGeometry(PW,PH,PW),plaster,P.post);inst(new THREE.BoxGeometry(PW+.1,.045,PW+.1),concrete,P.pfoot,false);
  inst(new THREE.BoxGeometry(PW+.1,.055,PW+.1),terra,P.lip);inst(cap,terra,P.cap);
  inst(new THREE.BoxGeometry(CW,BH,BD),brick,P.brick);inst(new THREE.BoxGeometry(CW,.028,BD+.035),mortar,P.coping,false);
  inst(new THREE.BoxGeometry(CW,.045,.05),metal,P.rail);inst(new THREE.BoxGeometry(.07,.13,.038),metal,P.brk,false);
  inst(picketG,metal,P.pick,false);inst(new THREE.BoxGeometry(1,.055,.45),concrete,P.foot,false);
  console.info('Hàng rào DThU:',P.post.length,'trụ,',P.brick.length,'nhịp,',P.pick.length,'song sắt')}
// thể thao
const field=document.createElement('canvas');field.width=1024;field.height=560;
{const k=field.getContext('2d');for(let i=0;i<10;i++){k.fillStyle=i%2?'#2f9a3f':'#3aab4a';k.fillRect(i*102.4,0,103,560)}
 k.strokeStyle='#fff';k.lineWidth=6;k.strokeRect(24,24,976,512);k.beginPath();k.moveTo(512,24);k.lineTo(512,536);k.stroke();
 k.beginPath();k.arc(512,280,70,0,7);k.stroke();k.strokeRect(24,150,130,260);k.strokeRect(870,150,130,260)}
const ft=new THREE.CanvasTexture(field);ft.colorSpace=THREE.SRGBColorSpace;
const fp=mesh(new THREE.PlaneGeometry(240/S,130/S),new THREE.MeshStandardMaterial({map:ft}),X(1295),.14,Z(330),scene,false);
fp.visible=false;
lbl('Sân bóng đá',X(1295),4,Z(290),1);
// ===== SÂN BÓNG ĐÁ 11 NGƯỜI – dựng theo ảnh chụp từ phía nhà lưới nhìn vào =====
// u: dọc sân (+u về phía Khát Vọng / sân xe), v: ngang sân (+v về phía khán đài và H1, -v về phía nhà lưới)
const FL=80,FW=50,HL=FL/2,HW=FW/2;
const fg=new THREE.Group();fg.position.set(X(1295),0,Z(290));fg.rotation.y=-36*R;scene.add(fg);
const fcol=(u,v,hw,hd)=>colliders.push({x:fg.position.x+u*.809-v*.588,z:fg.position.z+u*.588+v*.809,hw,hd,r:-36*R});
const inField=(x,z)=>{const dx=x-fg.position.x,dz=z-fg.position.z,u=dx*.809+dz*.588,v=-dx*.588+dz*.809;return Math.abs(u)<HL+10&&v>-HW-16&&v<HW+14};
const fb=(w,h,d,u,y,v,c)=>box(w,h,d,u,y,v,c,fg),teal=M(0x72c3ad,{roughness:.6,side:THREE.DoubleSide});
// sân mới (Blender, gói San_Bong_DTHU_Da_Sua): mặt sân 102×51 m + khán đài chính có mái, khán đài đối diện, ghế HLV, banner, lưới chắn.
// Thu 0,8 cho vừa khu đất sân cũ; quay 180° để khán đài chính (có mái) hướng về phía H1 như khán đài cũ (+v).
// nền sân đặt cao hơn lớp mặt đường/lát nền toàn bản đồ (y .121 và .155) → không chồng mặt, hết sọc xéo nhấp nháy
if(SANBONG){SANBONG.scale.setScalar(.8);SANBONG.rotation.y=Math.PI;SANBONG.position.set(-5,.19,0);fg.add(SANBONG);   // dời 5 m về phía tây (không đè mặt đường phía Nhà Khát Vọng)
  // phong cách vật liệu theo DThU_Campus.blend mới: bề mặt có vân loang + gồ ghề (noise), kính bóng xanh, mái tôn sóng
  const noiseTex=(base,amp,sz=256,lines=0)=>{const c=document.createElement('canvas');c.width=c.height=sz;const k=c.getContext('2d');k.fillStyle=base;k.fillRect(0,0,sz,sz);
    for(let i=0;i<sz*1.6;i++){const x=Math.random()*sz,y=Math.random()*sz,r=4+Math.random()*sz/9,g=k.createRadialGradient(x,y,0,x,y,r),a=amp*(.4+Math.random()*.6),l=Math.random()<.5;
      g.addColorStop(0,l?`rgba(255,255,255,${a})`:`rgba(0,0,0,${a})`);g.addColorStop(1,'rgba(0,0,0,0)');k.fillStyle=g;k.fillRect(x-r,y-r,2*r,2*r)}
    for(let i=0;i<sz*sz/14;i++){k.fillStyle=Math.random()<.5?`rgba(0,0,0,${amp*.8})`:`rgba(255,255,255,${amp*.6})`;k.fillRect(Math.random()*sz,Math.random()*sz,1,1)}
    if(lines){k.fillStyle='rgba(0,0,0,.22)';for(let x=0;x<sz;x+=sz/lines)k.fillRect(x,0,sz/lines*.28,sz)}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t};
  const grassN=noiseTex('#dedede',.10),concN=noiseTex('#808080',.07);
  const withMap=(m,t,rx,ry,bump,keepCol)=>{if(!keepCol){const a=t.clone();a.repeat.set(rx,ry);a.colorSpace=THREE.SRGBColorSpace;a.needsUpdate=true;m.map=a}
    if(bump){const b=t.clone();b.repeat.set(rx,ry);b.needsUpdate=true;m.bumpMap=b;m.bumpScale=bump}m.needsUpdate=true};
  const seen=new Set();
  SANBONG.traverse(o=>{if(!o.isMesh)return;o.castShadow=o.receiveShadow=true;const m=o.material;if(seen.has(m))return;seen.add(m);if(m.map)m.map.anisotropy=8;const n=m.name||'';
    if(/^Grass/.test(n)){withMap(m,grassN,2,9,1.2);m.roughness=.95}                                         // cỏ nhân tạo: loang màu + gồ nhẹ
    else if(/concrete/i.test(n)){withMap(m,concN,3,3,.6,true)}                                             // bê tông khán đài: giữ nguyên màu, chỉ thêm gồ ghề
    else if(/glazing/i.test(n)){m.color.set(0x8fb8d8);m.roughness=.04;m.metalness=.35;m.transparent=true;m.opacity=.82;m.depthWrite=false}   // kính văn phòng: xanh, bóng
    else if(/polycarbonate/i.test(n)){m.color.set(0xb4e2f2);m.roughness=.03;m.transparent=true;m.opacity=.42;m.depthWrite=false}            // mái ghế HLV: tấm polycarbonate trong
    else if(/steel/i.test(n)){m.roughness=.35;m.metalness=.7}});
}
// ===== TV LED mới ở sân: màn hình 10 × 5,6 m trên 2 cột thép — đúng chỗ bảng điện tử của bản đồ gốc: đường biên dọc phía nhà lưới, giữa sân, nhô trên mái khán đài B, quay vào sân =====
// nội dung tự chạy: tỉ số + đồng hồ trận, logo trường, dòng chữ chạy; chỉ vẽ lại khi camera ở gần (đỡ tốn máy)
if(SANBONG){const tv=new THREE.Group();tv.position.set(-3,0,-29.4);fg.add(tv);   // sau lưng khán đài đối diện, trước vòm nhà lưới
  const steel=new THREE.MeshStandardMaterial({color:0x5f6a72,roughness:.35,metalness:.7}),dark=new THREE.MeshStandardMaterial({color:0x14181d,roughness:.6});
  for(const s of[-3.6,3.6]){const p=new THREE.Mesh(new THREE.BoxGeometry(.35,8.4,.35),steel);p.position.set(s,4.2,-.25);p.castShadow=true;tv.add(p);addCol(fg,-3+s,-29.65,.3,.3)}
  const fr=new THREE.Mesh(new THREE.BoxGeometry(10.6,6.2,.45),dark);fr.position.set(0,8.4,-.2);fr.castShadow=true;tv.add(fr);
  const W=1024,H=576,c=document.createElement('canvas');c.width=W;c.height=H;const k=c.getContext('2d'),tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(10,5.6),new THREE.MeshBasicMaterial({map:tx,toneMapped:false}));scr.position.set(0,8.4,.03);tv.add(scr);
  const ticker='TRƯỜNG ĐẠI HỌC ĐỒNG THÁP  ·  GIẢI BÓNG ĐÁ SINH VIÊN MỞ RỘNG 2026  ·  CHÀO MỪNG TÂN SINH VIÊN  ·  ';let tk=0,t0=performance.now(),slide=0,lastS=-1;
  function draw(){const now=performance.now(),sec=((now-t0)/1000)|0,min=(37+sec/60|0)%90;
    k.fillStyle='#04070d';k.fillRect(0,0,W,H);
    // LED: lưới chấm mờ
    const sl=(sec/8|0)%3;
    if(sl!==2){const g=k.createLinearGradient(0,0,0,H*.78);g.addColorStop(0,'#0b2a63');g.addColorStop(1,'#06142f');k.fillStyle=g;k.fillRect(0,0,W,H*.8);
      if(LOGO_IMG)k.drawImage(LOGO_IMG,W/2-60,22,120,120);
      k.textAlign='center';k.fillStyle='#ffd34d';k.font=`700 30px ${FF}`;k.fillText(sl===0?'TỈ SỐ TRỰC TIẾP':'TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',W/2,182);
      if(sl===0){k.font=`800 56px ${FF}`;k.fillStyle='#fff';k.fillText('DThU',W*.15,300);k.fillText('KHÁCH',W*.85,300);
        k.font=`900 150px ${FF}`;k.fillStyle='#4ee6ff';k.fillText('2 - 1',W/2,320);
        k.font=`700 40px ${FF}`;k.fillStyle='#fff';k.fillText(`${String(min).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}  ·  Hiệp 1`,W/2,400)}
      else{k.font=`800 54px ${FF}`;k.fillStyle='#fff';k.fillText('Sân bóng đá 11 người',W/2,275);k.font=`600 36px ${FF}`;k.fillStyle='#bfe7ff';k.fillText('Cỏ nhân tạo · Khán đài 1.000 chỗ',W/2,335);k.fillText('Kiến tạo tri thức – Phục vụ cộng đồng',W/2,390)}}
    else{k.textAlign='center';k.fillStyle='#ffd34d';k.font=`800 70px ${FF}`;k.fillText('GOAL!!!',W/2,190+Math.sin(now/120)*8);k.font=`700 44px ${FF}`;k.fillStyle='#fff';k.fillText('Số 10 · DThU',W/2,280);if(LOGO_IMG)k.drawImage(LOGO_IMG,W/2-55,310,110,110)}
    k.fillStyle='#c81f2c';k.fillRect(0,H*.8,W,H*.2);k.fillStyle='#fff';k.font=`700 46px ${FF}`;k.textAlign='left';
    const tw=k.measureText(ticker).width;tk=(tk+6)%tw;k.fillText(ticker+ticker,-tk,H*.93);
    k.fillStyle='rgba(0,0,0,.18)';for(let y=0;y<H;y+=4)k.fillRect(0,y,W,1);                                        // vạch quét LED
    tx.needsUpdate=true}
  draw();const wp=new THREE.Vector3();setInterval(()=>{scr.getWorldPosition(wp);if(camera.position.distanceTo(wp)<180&&!document.hidden)draw()},120);
  fg.updateMatrixWorld(true);{const w=scr.getWorldPosition(new THREE.Vector3());lbl('Màn hình LED sân bóng',w.x,12.6,w.z,.8)}}
// ===== cột đèn pha (7 cột như bản đồ gốc: 3 phía nhà lưới, 4 sau khán đài chính), chùm đèn quay về giữa sân =====
if(SANBONG){const lampM=M(0xfffbe8,{emissive:0xfff3c8,emissiveIntensity:.6}),poleM=M(0xdfe3e7),h=18;
  const mast=(u,v)=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(.18,.28,h,8),poleM);p.position.set(u,h/2,v);p.castShadow=true;fg.add(p);addCol(fg,u,v,.3,.3);
    const rg=new THREE.Group();rg.position.set(u,h,v);rg.rotation.y=Math.atan2(-5-u,-v);fg.add(rg);
    const fr=new THREE.Mesh(new THREE.BoxGeometry(3.6,1.8,.15),poleM);fr.position.set(0,-.3,.05);rg.add(fr);
    [-1,0,1].forEach(a=>[0,1].forEach(b=>{const l=new THREE.Mesh(new THREE.BoxGeometry(1,.6,.35),lampM);l.position.set(a*1.15,-b*.8+.1,.3);l.rotation.x=.35;rg.add(l)}))};
  [33,-3,-40].forEach(u=>mast(u,-30.1));[25,11,-30,-48].forEach(u=>mast(u,41.6));
  // mỗi cột 1 đèn chiếu thật (SpotLight, không đổ bóng) rọi vào 1 ô của mặt sân → 7 ô gối nhau phủ kín sân 77 × 36 m (u −43,4…33,4; v ±18,2)
  // phía nhà lưới rọi nửa xa (v +7), phía khán đài chính rọi nửa gần nhà lưới (v −7): mỗi điểm trên sân nhận 2–3 chùm sáng
  const aim=[[33,-30.1,26,6],[-3,-30.1,-5,7],[-40,-30.1,-36,6],[25,41.6,22,-7],[11,41.6,4,-7],[-30,41.6,-16,-7],[-48,41.6,-36,-7]],spots=[];
  // điện thoại: KHÔNG dùng 7 SpotLight (mỗi đèn tính cho mọi điểm ảnh của cả cảnh, kể cả ban ngày → giật); thay bằng 1 tấm sáng cộng màu phủ mặt sân
  if(!MOBILE)aim.forEach(([u,v,tu,tv])=>{const L=new THREE.SpotLight(0xfff6e6,0,95,.62,.55,0);L.position.set(u,h-.6,v);L.target.position.set(tu,0,tv);fg.add(L,L.target);spots.push(L)});
  let pool=null;if(MOBILE){const pc=document.createElement("canvas");pc.width=256;pc.height=128;const k=pc.getContext("2d"),g=k.createRadialGradient(128,64,10,128,64,128);g.addColorStop(0,"rgba(255,255,250,1)");g.addColorStop(.7,"rgba(250,252,255,.7)");g.addColorStop(1,"rgba(250,252,255,0)");k.fillStyle=g;k.fillRect(0,0,256,128);
    pool=new THREE.Mesh(new THREE.PlaneGeometry(92,46),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(pc),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0,toneMapped:false}));
    pool.rotation.x=-Math.PI/2;pool.position.set(-5,.32,0);pool.userData.noGround=1;pool.raycast=()=>{};pool.renderOrder=2;fg.add(pool)}
  // vầng sáng trên đầu đèn (thấy từ xa ban đêm)
  const gc=document.createElement('canvas');gc.width=gc.height=64;{const k=gc.getContext('2d'),g=k.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,250,230,1)');g.addColorStop(.25,'rgba(255,240,200,.55)');g.addColorStop(1,'rgba(255,240,200,0)');k.fillStyle=g;k.fillRect(0,0,64,64)}
  const glowM=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(gc),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0});
  aim.forEach(([u,v])=>{const sp=new THREE.Sprite(glowM);sp.raycast=()=>{};sp.userData.noGround=1;sp.position.set(u,h,v);sp.scale.setScalar(9);fg.add(sp)});
  // dãy đèn dưới mép mái khán đài chính (9 đèn) – soi cổ động viên ban đêm
  for(let u=-32;u<=22.1;u+=6.75){const l=new THREE.Mesh(new THREE.BoxGeometry(1.3,.28,.5),lampM);l.position.set(u,7.75,28.7);l.rotation.x=-.5;fg.add(l);
    const sp=new THREE.Sprite(glowM);sp.raycast=()=>{};sp.userData.noGround=1;sp.position.set(u,7.6,28.4);sp.scale.setScalar(3.6);fg.add(sp)}
  const standL=MOBILE?null:new THREE.SpotLight(0xfff4e0,0,70,.95,.6,0);if(standL){standL.position.set(-5,15,16);standL.target.position.set(-5,3,35);fg.add(standL,standL.target)}
  // cầu thủ + cổ động viên tự sáng theo màu áo khi đèn sân bật (điện thoại không có đèn chiếu thật nên sáng mạnh hơn)
  let glowList=null;const collect=()=>{glowList=[];const add=x=>{if(x&&x.emissive&&!glowList.includes(x))glowList.push(x)};
    players.forEach(o=>o.p.traverse(m=>{if(m.isMesh)[].concat(m.material).forEach(add)}));scene.traverse(m=>{if(m.isMesh&&m.material)[].concat(m.material).forEach(x=>{if(x&&x.userData&&x.userData.nightGlow)add(x)})})};
  FLOOD=(lit,day)=>{const k=Math.max(lit,.0);spots.forEach(L=>L.intensity=.25*(1-k)+2.2*k);if(standL)standL.intensity=k*1.6;if(pool)pool.material.opacity=k*.2;lampM.emissiveIntensity=.6+k*4;glowM.opacity=k;
    if(!glowList)collect();const g=k*(MOBILE?.5:.22);glowList.forEach(x=>{if(x.userData.instGlow)x.emissive.setScalar(g);else x.emissive.copy(x.color).multiplyScalar(g)})}}
// ===== khán giả ngồi đúng từng ghế của khán đài mới (toạ độ ghế lấy từ San_Bong_DTHU_Da_Sua.blend: [y, mặt ghế z, x…]) =====
if(SANBONG){const R=[[38.88,2.96,-34.8,-33.9,-32.9,-32,-31,-30.1,-29.1,-28.2,-27.2,-26.3,-25.3,-24.4,-23.4,-22.5,-21.5,-20.6,-19.6,-18.7,-17.7,-16.8,-15.8,-11.9,-10.9,-10,-9,-8.1,-7.1,-6.2,-5.2,-4.3,-3.3,-2.4,-1.4,-0.5,0.5,1.4,2.4,3.3,4.3,5.2,6.2,7.1,8.1,9,10,10.9,11.9,16.1,17.1,18,19,19.9,20.9,21.8,22.8,23.7,24.7,25.6,26.6,27.5,28.5,29.4,30.4,31.3,32.3,33.2,34.2,35.1],[40.24,3.32,-34.8,-33.9,-32.9,-32,-31,-30.1,-29.1,-28.2,-27.2,-26.3,-25.3,-24.4,-23.4,-22.5,-21.5,-20.6,-19.6,-18.7,-17.7,-16.8,-15.8,-11.9,-10.9,-10,-9,-8.1,-7.1,-6.2,-5.2,-4.3,-3.3,-2.4,-1.4,-0.5,0.5,1.4,2.4,3.3,4.3,5.2,6.2,7.1,8.1,9,10,10.9,11.9,16.1,17.1,18,19,19.9,20.9,21.8,22.8,23.7,24.7,25.6,26.6,27.5,28.5,29.4,30.4,31.3,32.3,33.2,34.2,35.1],[41.6,3.68,-34.8,-33.9,-32.9,-32,-31,-30.1,-29.1,-28.2,-27.2,-26.3,-25.3,-24.4,-23.4,-22.5,-21.5,-20.6,-19.6,-18.7,-17.7,-16.8,-15.8,-11.9,-10.9,-10,-9,-8.1,-7.1,-6.2,-5.2,-4.3,-3.3,-2.4,-1.4,-0.5,0.5,1.4,2.4,3.3,4.3,5.2,6.2,7.1,8.1,9,10,10.9,11.9,16.1,17.1,18,19,19.9,20.9,21.8,22.8,23.7,24.7,25.6,26.6,27.5,28.5,29.4,30.4,31.3,32.3,33.2,34.2,35.1],[42.96,4.04,-34.8,-33.9,-32.9,-32,-31,-30.1,-29.1,-28.2,-27.2,-26.3,-25.3,-24.4,-23.4,-22.5,-21.5,-20.6,-19.6,-18.7,-17.7,-16.8,-15.8,-11.9,-10.9,-10,-9,-8.1,-7.1,-6.2,-5.2,-4.3,-3.3,-2.4,-1.4,-0.5,0.5,1.4,2.4,3.3,4.3,5.2,6.2,7.1,8.1,9,10,10.9,11.9,16.1,17.1,18,19,19.9,20.9,21.8,22.8,23.7,24.7,25.6,26.6,27.5,28.5,29.4,30.4,31.3,32.3,33.2,34.2,35.1],[44.32,4.4,-34.8,-33.9,-32.9,-32,-31,-30.1,-29.1,-28.2,-27.2,-26.3,-25.3,-24.4,-23.4,-22.5,-21.5,-20.6,-19.6,-18.7,-17.7,-16.8,-15.8,-11.9,-10.9,-10,-9,-8.1,-7.1,-6.2,-5.2,-4.3,-3.3,-2.4,-1.4,-0.5,0.5,1.4,2.4,3.3,4.3,5.2,6.2,7.1,8.1,9,10,10.9,11.9,16.1,17.1,18,19,19.9,20.9,21.8,22.8,23.7,24.7,25.6,26.6,27.5,28.5,29.4,30.4,31.3,32.3,33.2,34.2,35.1],[45.68,4.76,-34.8,-33.9,-32.9,-32,-31,-30.1,-29.1,-28.2,-27.2,-26.3,-25.3,-24.4,-23.4,-22.5,-21.5,-20.6,-19.6,-18.7,-17.7,-16.8,-15.8,-11.9,-10.9,-10,-9,-8.1,-7.1,-6.2,-5.2,-4.3,-3.3,-2.4,-1.4,-0.5,0.5,1.4,2.4,3.3,4.3,5.2,6.2,7.1,8.1,9,10,10.9,11.9,16.1,17.1,18,19,19.9,20.9,21.8,22.8,23.7,24.7,25.6,26.6,27.5,28.5,29.4,30.4,31.3,32.3,33.2,34.2,35.1],[-31.88,0.79,-41.5,-40.4,-39.4,-38.3,-37.3,-36.2,-35.2,-34.1,-33.1,-32,-31,-29.9,-28.9,-27.8,-26.8,-25.7,-24.7,-23.6,-22.6,-21.5,-20.5,-19.4,-18.4,-17.3,-16.3,-15.2,-14.2,-10.8,-9.7,-8.7,8.5,9.6,10.6,14.4,15.5,16.5,17.6,18.6,19.7,20.7,21.8,22.8,23.9,24.9,26,27,28.1,29.1,30.2,31.2,32.3,33.3,34.4,35.4,36.5,37.5,38.6,39.6,40.7,41.7],[-33.16,1.51,-41.5,-40.4,-39.4,-38.3,-37.3,-36.2,-35.2,-34.1,-33.1,-32,-31,-29.9,-28.9,-27.8,-26.8,-25.7,-24.7,-23.6,-22.6,-21.5,-20.5,-19.4,-18.4,-17.3,-16.3,-15.2,-14.2,-10.8,-9.7,-8.7,8.5,9.6,10.6,14.4,15.5,16.5,17.6,18.6,19.7,20.7,21.8,22.8,23.9,24.9,26,27,28.1,29.1,30.2,31.2,32.3,33.3,34.4,35.4,36.5,37.5,38.6,39.6,40.7,41.7],[-34.44,2.23,-41.5,-40.4,-39.4,-38.3,-37.3,-36.2,-35.2,-34.1,-33.1,-32,-31,-29.9,-28.9,-27.8,-26.8,-25.7,-24.7,-23.6,-22.6,-21.5,-20.5,-19.4,-18.4,-17.3,-16.3,-15.2,-14.2,-10.8,-9.7,-8.7,8.5,9.6,10.6,14.4,15.5,16.5,17.6,18.6,19.7,20.7,21.8,22.8,23.9,24.9,26,27,28.1,29.1,30.2,31.2,32.3,33.3,34.4,35.4,36.5,37.5,38.6,39.6,40.7,41.7]],pal=[0xd8231a,0xf4f4f4,0x2455a8,0x1d1b1a,0xf2c21a,0xe07a9a,0x2e9b45],spots=[];
  R.forEach(([y,z,...xs])=>xs.forEach(x=>{if(Math.random()<.72)spots.push([-.8*x-5,.8*z+.19,.8*y])}));   // blend → fg: u=−0,8x−5, v=0,8y
  const n=spots.length,bm=new THREE.InstancedMesh(new THREE.BoxGeometry(.4,.58,.26),M(0xffffff),n),hm=new THREE.InstancedMesh(new THREE.SphereGeometry(.13,8,6),M(0xe2b48c),n),d=new THREE.Object3D();
  spots.forEach(([u,y,v],i)=>{d.position.set(u,y+.29,v);d.updateMatrix();bm.setMatrixAt(i,d.matrix);bm.setColorAt(i,new THREE.Color(pal[(Math.random()*7)|0]));d.position.y=y+.74;d.updateMatrix();hm.setMatrixAt(i,d.matrix)});
  bm.castShadow=true;fg.add(bm,hm);
  // ban đêm: tự sáng theo màu áo từng người (màu instance nhân vào phần phát sáng)
  bm.material.userData.nightGlow=1;bm.material.userData.instGlow=1;hm.material.userData.nightGlow=1;
  bm.material.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
#ifdef USE_INSTANCING_COLOR
totalEmissiveRadiance*=vColor;
#endif`)}}
if(SANBONG)// ===== sân bóng mới: sàn/bậc khán đài + vật cản (sinh từ model.js của gói sân: thu 0,8, quay 180°, dời u -5) =====
// vật cản chỉ chặn khi chắn ngang thân người ở độ cao đang đứng (lo/hi theo sàn), nên đứng trên bậc/bục không bị đẩy ra
{const SW=[[-5,34.96,29.05,5.29,2.21],[-5,30.24,29.05,0.73,2.21],[6.2,26.78,1.25,0.38,0.33],[6.2,27.04,1.25,0.38,0.48],[6.2,27.3,1.25,0.38,0.62],[6.2,27.55,1.25,0.38,0.77],[6.2,27.81,1.25,0.38,0.91],[6.2,28.06,1.25,0.38,1.05],[6.2,28.32,1.25,0.38,1.2],[6.2,28.58,1.25,0.38,1.34],[6.2,28.83,1.25,0.38,1.49],[6.2,29.09,1.25,0.38,1.63],[6.2,29.34,1.25,0.38,1.77],[6.2,29.6,1.25,0.38,1.92],[6.2,29.86,1.25,0.38,2.06],[6.2,30.11,1.25,0.38,2.21],[-16.2,26.78,1.25,0.38,0.33],[-16.2,27.04,1.25,0.38,0.48],[-16.2,27.3,1.25,0.38,0.62],[-16.2,27.55,1.25,0.38,0.77],[-16.2,27.81,1.25,0.38,0.91],[-16.2,28.06,1.25,0.38,1.05],[-16.2,28.32,1.25,0.38,1.2],[-16.2,28.58,1.25,0.38,1.34],[-16.2,28.83,1.25,0.38,1.49],[-16.2,29.09,1.25,0.38,1.63],[-16.2,29.34,1.25,0.38,1.77],[-16.2,29.6,1.25,0.38,1.92],[-16.2,29.86,1.25,0.38,2.06],[-16.2,30.11,1.25,0.38,2.21],[15.38,31.2,8.27,0.79,2.21],[-5,31.2,10.29,0.79,2.21],[-25.38,31.2,8.27,0.79,2.21],[15.38,32.29,8.27,0.79,2.49],[-5,32.29,10.29,0.79,2.49],[-25.38,32.29,8.27,0.79,2.49],[15.38,33.38,8.27,0.79,2.78],[-5,33.38,10.29,0.79,2.78],[-25.38,33.38,8.27,0.79,2.78],[15.38,34.46,8.27,0.79,3.07],[-5,34.46,10.29,0.79,3.07],[-25.38,34.46,8.27,0.79,3.07],[15.38,35.55,8.27,0.79,3.36],[-5,35.55,10.29,0.79,3.36],[-25.38,35.55,8.27,0.79,3.36],[15.38,36.64,8.27,0.79,3.65],[-5,36.64,10.29,0.79,3.65],[-25.38,36.64,8.27,0.79,3.65],[6.2,30.93,1.37,0.53,2.21],[6.2,31.47,1.37,0.53,2.35],[6.2,32.02,1.37,0.53,2.49],[6.2,32.56,1.37,0.53,2.64],[6.2,33.1,1.37,0.53,2.78],[6.2,33.65,1.37,0.53,2.93],[6.2,34.19,1.37,0.53,3.07],[6.2,34.74,1.37,0.53,3.21],[6.2,35.28,1.37,0.53,3.36],[6.2,35.82,1.37,0.53,3.5],[6.2,36.37,1.37,0.53,3.65],[6.2,36.91,1.37,0.53,3.79],[-16.2,30.93,1.37,0.53,2.21],[-16.2,31.47,1.37,0.53,2.35],[-16.2,32.02,1.37,0.53,2.49],[-16.2,32.56,1.37,0.53,2.64],[-16.2,33.1,1.37,0.53,2.78],[-16.2,33.65,1.37,0.53,2.93],[-16.2,34.19,1.37,0.53,3.07],[-16.2,34.74,1.37,0.53,3.21],[-16.2,35.28,1.37,0.53,3.36],[-16.2,35.82,1.37,0.53,3.5],[-16.2,36.37,1.37,0.53,3.65],[-16.2,36.91,1.37,0.53,3.79],[-5,38.08,28.65,0.71,3.74],[15,23.28,6.25,1.29,0.29],[-25,23.28,6.25,1.29,0.29],[17.36,-25.36,11.49,0.76,0.48],[2.72,-25.36,1.57,0.76,0.48],[17.36,-26.38,11.49,0.76,1.05],[2.72,-26.38,1.57,0.76,1.05],[17.36,-27.41,11.49,0.76,1.63],[2.72,-27.41,1.57,0.76,1.63],[5.08,-24.46,1.21,0.38,0.33],[5.08,-24.72,1.21,0.38,0.48],[5.08,-24.98,1.21,0.38,0.62],[5.08,-25.23,1.21,0.38,0.77],[5.08,-25.49,1.21,0.38,0.91],[5.08,-25.74,1.21,0.38,1.05],[5.08,-26,1.21,0.38,1.2],[5.08,-26.26,1.21,0.38,1.34],[5.08,-26.51,1.21,0.38,1.49],[5.08,-26.77,1.21,0.38,1.63],[5.08,-27.02,1.21,0.38,1.77],[5.08,-27.28,1.21,0.38,1.92],[15,-28.04,13.85,0.57,1.92],[-12.72,-25.36,1.57,0.76,0.48],[-27.36,-25.36,11.49,0.76,0.48],[-12.72,-26.38,1.57,0.76,1.05],[-27.36,-26.38,11.49,0.76,1.05],[-12.72,-27.41,1.57,0.76,1.63],[-27.36,-27.41,11.49,0.76,1.63],[-15.08,-24.46,1.21,0.38,0.33],[-15.08,-24.72,1.21,0.38,0.48],[-15.08,-24.98,1.21,0.38,0.62],[-15.08,-25.23,1.21,0.38,0.77],[-15.08,-25.49,1.21,0.38,0.91],[-15.08,-25.74,1.21,0.38,1.05],[-15.08,-26,1.21,0.38,1.2],[-15.08,-26.26,1.21,0.38,1.34],[-15.08,-26.51,1.21,0.38,1.49],[-15.08,-26.77,1.21,0.38,1.63],[-15.08,-27.02,1.21,0.38,1.77],[-15.08,-27.28,1.21,0.38,1.92],[-25,-28.04,13.85,0.57,1.92]];
 const SC=[[-5,34.96,28.8,5.04,-1.21,1.76],[-5,30.24,28.8,0.48,0.69,1.76],[6.2,27.55,1,0.13,-1.21,0.32],[6.2,27.81,1,0.13,-1.21,0.46],[6.2,28.06,1,0.13,-1.21,0.6],[6.2,28.32,1,0.13,-1.21,0.75],[6.2,28.58,1,0.13,-1.21,0.89],[6.2,28.83,1,0.13,-1.21,1.04],[6.2,29.09,1,0.13,-1.21,1.18],[6.2,29.34,1,0.13,-1.21,1.32],[6.2,29.6,1,0.13,-1.21,1.47],[6.2,29.86,1,0.13,-1.21,1.61],[6.2,30.11,1,0.13,-1.21,1.76],[-16.2,27.55,1,0.13,-1.21,0.32],[-16.2,27.81,1,0.13,-1.21,0.46],[-16.2,28.06,1,0.13,-1.21,0.6],[-16.2,28.32,1,0.13,-1.21,0.75],[-16.2,28.58,1,0.13,-1.21,0.89],[-16.2,28.83,1,0.13,-1.21,1.04],[-16.2,29.09,1,0.13,-1.21,1.18],[-16.2,29.34,1,0.13,-1.21,1.32],[-16.2,29.6,1,0.13,-1.21,1.47],[-16.2,29.86,1,0.13,-1.21,1.61],[-16.2,30.11,1,0.13,-1.21,1.76],[15.38,31.2,8.02,0.54,-1.21,1.76],[-5,31.2,10.04,0.54,-1.21,1.76],[-25.38,31.2,8.02,0.54,-1.21,1.76],[15.38,32.29,8.02,0.54,-1.21,2.04],[-5,32.29,10.04,0.54,-1.21,2.04],[-25.38,32.29,8.02,0.54,-1.21,2.04],[15.38,33.38,8.02,0.54,-1.21,2.33],[-5,33.38,10.04,0.54,-1.21,2.33],[-25.38,33.38,8.02,0.54,-1.21,2.33],[15.38,34.46,8.02,0.54,-1.21,2.62],[-5,34.46,10.04,0.54,-1.21,2.62],[-25.38,34.46,8.02,0.54,-1.21,2.62],[15.38,35.55,8.02,0.54,-1.21,2.91],[-5,35.55,10.04,0.54,-1.21,2.91],[-25.38,35.55,8.02,0.54,-1.21,2.91],[15.38,36.64,8.02,0.54,-1.21,3.2],[-5,36.64,10.04,0.54,-1.21,3.2],[-25.38,36.64,8.02,0.54,-1.21,3.2],[6.2,30.93,1.12,0.28,-1.21,1.76],[6.2,31.47,1.12,0.28,-1.21,1.9],[6.2,32.02,1.12,0.28,-1.21,2.04],[6.2,32.56,1.12,0.28,-1.21,2.19],[6.2,33.1,1.12,0.28,-1.21,2.33],[6.2,33.65,1.12,0.28,-1.21,2.48],[6.2,34.19,1.12,0.28,-1.21,2.62],[6.2,34.74,1.12,0.28,-1.21,2.76],[6.2,35.28,1.12,0.28,-1.21,2.91],[6.2,35.82,1.12,0.28,-1.21,3.05],[6.2,36.37,1.12,0.28,-1.21,3.2],[6.2,36.91,1.12,0.28,-1.21,3.34],[-16.2,30.93,1.12,0.28,-1.21,1.76],[-16.2,31.47,1.12,0.28,-1.21,1.9],[-16.2,32.02,1.12,0.28,-1.21,2.04],[-16.2,32.56,1.12,0.28,-1.21,2.19],[-16.2,33.1,1.12,0.28,-1.21,2.33],[-16.2,33.65,1.12,0.28,-1.21,2.48],[-16.2,34.19,1.12,0.28,-1.21,2.62],[-16.2,34.74,1.12,0.28,-1.21,2.76],[-16.2,35.28,1.12,0.28,-1.21,2.91],[-16.2,35.82,1.12,0.28,-1.21,3.05],[-16.2,36.37,1.12,0.28,-1.21,3.2],[-16.2,36.91,1.12,0.28,-1.21,3.34],[-5,38.08,28.4,0.46,2.2,3.29],[17.36,-26.38,11.24,0.51,-0.52,0.6],[2.72,-26.38,1.32,0.51,-0.52,0.6],[17.36,-27.41,11.24,0.51,0.05,1.18],[2.72,-27.41,1.32,0.51,0.05,1.18],[5.08,-25.23,0.96,0.13,-1.21,0.32],[5.08,-25.49,0.96,0.13,-1.21,0.46],[5.08,-25.74,0.96,0.13,-1.21,0.6],[5.08,-26,0.96,0.13,-1.21,0.75],[5.08,-26.26,0.96,0.13,-1.21,0.89],[5.08,-26.51,0.96,0.13,-1.21,1.04],[5.08,-26.77,0.96,0.13,-1.21,1.18],[5.08,-27.02,0.96,0.13,-1.21,1.32],[5.08,-27.28,0.96,0.13,-1.21,1.47],[15,-28.04,13.6,0.32,0.34,1.47],[-12.72,-26.38,1.32,0.51,-0.52,0.6],[-27.36,-26.38,11.24,0.51,-0.52,0.6],[-12.72,-27.41,1.32,0.51,0.05,1.18],[-27.36,-27.41,11.24,0.51,0.05,1.18],[-15.08,-25.23,0.96,0.13,-1.21,0.32],[-15.08,-25.49,0.96,0.13,-1.21,0.46],[-15.08,-25.74,0.96,0.13,-1.21,0.6],[-15.08,-26,0.96,0.13,-1.21,0.75],[-15.08,-26.26,0.96,0.13,-1.21,0.89],[-15.08,-26.51,0.96,0.13,-1.21,1.04],[-15.08,-26.77,0.96,0.13,-1.21,1.18],[-15.08,-27.02,0.96,0.13,-1.21,1.32],[-15.08,-27.28,0.96,0.13,-1.21,1.47],[-25,-28.04,13.6,0.32,0.34,1.47],[-5,34.96,28.8,5.04,-1.21,1.76],[-5,30.24,28.8,0.48,0.69,1.76],[15.38,31.2,8.02,0.54,-1.21,1.76],[-5,31.2,10.04,0.54,-1.21,1.76],[-25.38,31.2,8.02,0.54,-1.21,1.76],[15.38,32.29,8.02,0.54,-1.21,2.04],[-5,32.29,10.04,0.54,-1.21,2.04],[-25.38,32.29,8.02,0.54,-1.21,2.04],[15.38,33.38,8.02,0.54,-1.21,2.33],[-5,33.38,10.04,0.54,-1.21,2.33],[-25.38,33.38,8.02,0.54,-1.21,2.33],[15.38,34.46,8.02,0.54,-1.21,2.62],[-5,34.46,10.04,0.54,-1.21,2.62],[-25.38,34.46,8.02,0.54,-1.21,2.62],[15.38,35.55,8.02,0.54,-1.21,2.91],[-5,35.55,10.04,0.54,-1.21,2.91],[-25.38,35.55,8.02,0.54,-1.21,2.91],[15.38,36.64,8.02,0.54,-1.21,3.2],[-5,36.64,10.04,0.54,-1.21,3.2],[-25.38,36.64,8.02,0.54,-1.21,3.2],[6.2,30.93,1.12,0.28,-1.21,1.76],[6.2,31.47,1.12,0.28,-1.21,1.9],[6.2,32.02,1.12,0.28,-1.21,2.04],[6.2,32.56,1.12,0.28,-1.21,2.19],[6.2,33.1,1.12,0.28,-1.21,2.33],[6.2,33.65,1.12,0.28,-1.21,2.48],[6.2,34.19,1.12,0.28,-1.21,2.62],[6.2,34.74,1.12,0.28,-1.21,2.76],[6.2,35.28,1.12,0.28,-1.21,2.91],[6.2,35.82,1.12,0.28,-1.21,3.05],[6.2,36.37,1.12,0.28,-1.21,3.2],[6.2,36.91,1.12,0.28,-1.21,3.34],[-16.2,30.93,1.12,0.28,-1.21,1.76],[-16.2,31.47,1.12,0.28,-1.21,1.9],[-16.2,32.02,1.12,0.28,-1.21,2.04],[-16.2,32.56,1.12,0.28,-1.21,2.19],[-16.2,33.1,1.12,0.28,-1.21,2.33],[-16.2,33.65,1.12,0.28,-1.21,2.48],[-16.2,34.19,1.12,0.28,-1.21,2.62],[-16.2,34.74,1.12,0.28,-1.21,2.76],[-16.2,35.28,1.12,0.28,-1.21,2.91],[-16.2,35.82,1.12,0.28,-1.21,3.05],[-16.2,36.37,1.12,0.28,-1.21,3.2],[-16.2,36.91,1.12,0.28,-1.21,3.34],[-5,38.08,28.4,0.46,2.2,3.29],[15,23.32,6.08,1.12,0.57,1.56],[-25,23.32,6.08,1.12,0.57,1.56],[17.36,-26.38,11.24,0.51,-0.52,0.6],[2.72,-26.38,1.32,0.51,-0.52,0.6],[17.36,-27.41,11.24,0.51,0.05,1.18],[2.72,-27.41,1.32,0.51,0.05,1.18],[15,-28.04,13.6,0.32,0.34,1.47],[-12.72,-26.38,1.32,0.51,-0.52,0.6],[-27.36,-26.38,11.24,0.51,-0.52,0.6],[-12.72,-27.41,1.32,0.51,0.05,1.18],[-27.36,-27.41,11.24,0.51,0.05,1.18],[-25,-28.04,13.6,0.32,0.34,1.47],[6.2,27.55,1,0.13,-1.21,0.32],[-16.2,27.55,1,0.13,-1.21,0.32],[6.2,27.81,1,0.13,-1.21,0.46],[-16.2,27.81,1,0.13,-1.21,0.46],[6.2,28.06,1,0.13,-1.21,0.6],[-16.2,28.06,1,0.13,-1.21,0.6],[6.2,28.32,1,0.13,-1.21,0.75],[-16.2,28.32,1,0.13,-1.21,0.75],[6.2,28.58,1,0.13,-1.21,0.89],[-16.2,28.58,1,0.13,-1.21,0.89],[6.2,28.83,1,0.13,-1.21,1.04],[-16.2,28.83,1,0.13,-1.21,1.04],[6.2,29.09,1,0.13,-1.21,1.18],[-16.2,29.09,1,0.13,-1.21,1.18],[6.2,29.34,1,0.13,-1.21,1.32],[-16.2,29.34,1,0.13,-1.21,1.32],[6.2,29.6,1,0.13,-1.21,1.47],[-16.2,29.6,1,0.13,-1.21,1.47],[6.2,29.86,1,0.13,-1.21,1.61],[-16.2,29.86,1,0.13,-1.21,1.61],[6.2,30.11,1,0.13,-1.21,1.76],[-16.2,30.11,1,0.13,-1.21,1.76],[7.26,28.46,0.1,1.92,-0.44,2.56],[7.26,26.8,0.1,0.1,-1.21,0.54],[7.26,27.84,0.1,0.1,-0.63,1.12],[7.26,28.88,0.1,0.1,-0.06,1.69],[7.26,29.92,0.1,0.1,0.52,2.27],[5.14,28.46,0.1,1.92,-0.44,2.56],[5.14,26.8,0.1,0.1,-1.21,0.54],[5.14,27.84,0.1,0.1,-0.63,1.12],[5.14,28.88,0.1,0.1,-0.06,1.69],[5.14,29.92,0.1,0.1,0.52,2.27],[-15.14,28.46,0.1,1.92,-0.44,2.56],[-15.14,26.8,0.1,0.1,-1.21,0.54],[-15.14,27.84,0.1,0.1,-0.63,1.12],[-15.14,28.88,0.1,0.1,-0.06,1.69],[-15.14,29.92,0.1,0.1,0.52,2.27],[-17.26,28.46,0.1,1.92,-0.44,2.56],[-17.26,26.8,0.1,0.1,-1.21,0.54],[-17.26,27.84,0.1,0.1,-0.63,1.12],[-17.26,28.88,0.1,0.1,-0.06,1.69],[-17.26,29.92,0.1,0.1,0.52,2.27],[-5,40.04,28.8,0.11,-1.21,8.78],[-27.4,28.18,2.48,0.1,6.39,7.95],[-5,29.86,11.6,0.1,0.27,1.7],[16.6,29.87,0.7,0.1,-1.21,1.24],[-0.2,29.87,0.7,0.1,-1.21,1.24],[-9.8,29.87,0.7,0.1,-1.21,1.24],[-26.6,29.87,0.7,0.1,-1.21,1.24],[15.6,29.64,8.2,0.1,0.81,2.6],[-5,29.64,10,0.1,0.81,2.6],[-25.6,29.64,8.2,0.1,0.81,2.6],[23.8,34.71,0.1,5.09,0.81,2.6],[22.52,29.64,0.1,0.1,0.81,2.6],[21.24,29.64,0.1,0.1,0.81,2.6],[19.96,29.64,0.1,0.1,0.81,2.6],[18.68,29.64,0.1,0.1,0.81,2.6],[17.4,29.64,0.1,0.1,0.81,2.6],[16.12,29.64,0.1,0.1,0.81,2.6],[14.84,29.64,0.1,0.1,0.81,2.6],[13.56,29.64,0.1,0.1,0.81,2.6],[12.28,29.64,0.1,0.1,0.81,2.6],[11,29.64,0.1,0.1,0.81,2.6],[9.72,29.64,0.1,0.1,0.81,2.6],[8.44,29.64,0.1,0.1,0.81,2.6],[5,29.64,0.1,0.1,0.81,2.6],[3.72,29.64,0.1,0.1,0.81,2.6],[2.44,29.64,0.1,0.1,0.81,2.6],[1.16,29.64,0.1,0.1,0.81,2.6],[-0.12,29.64,0.1,0.1,0.81,2.6],[-1.4,29.64,0.1,0.1,0.81,2.6],[-2.68,29.64,0.1,0.1,0.81,2.6],[-3.96,29.64,0.1,0.1,0.81,2.6],[-5.24,29.64,0.1,0.1,0.81,2.6],[-6.52,29.64,0.1,0.1,0.81,2.6],[-7.8,29.64,0.1,0.1,0.81,2.6],[-9.08,29.64,0.1,0.1,0.81,2.6],[-10.36,29.64,0.1,0.1,0.81,2.6],[-11.64,29.64,0.1,0.1,0.81,2.6],[-12.92,29.64,0.1,0.1,0.81,2.6],[-14.2,29.64,0.1,0.1,0.81,2.6],[-17.4,29.64,0.1,0.1,0.81,2.6],[-18.68,29.64,0.1,0.1,0.81,2.6],[-19.96,29.64,0.1,0.1,0.81,2.6],[-21.24,29.64,0.1,0.1,0.81,2.6],[-22.52,29.64,0.1,0.1,0.81,2.6],[-23.8,29.64,0.1,0.1,0.81,2.6],[-25.08,29.64,0.1,0.1,0.81,2.6],[-26.36,29.64,0.1,0.1,0.81,2.6],[-27.64,29.64,0.1,0.1,0.81,2.6],[-28.92,29.64,0.1,0.1,0.81,2.6],[-30.2,29.64,0.1,0.1,0.81,2.6],[-31.48,29.64,0.1,0.1,0.81,2.6],[-32.76,29.64,0.1,0.1,0.81,2.6],[-33.8,34.8,0.1,5,0.81,2.56],[15.02,23.71,5.68,0.1,-0.79,0.64],[-24.98,23.71,5.68,0.1,-0.79,0.64],[21,22.28,0.1,0.1,-1.21,1.38],[21,22.74,0.1,0.47,0.4,1.65],[21,23.74,0.1,0.57,-1.21,1.64],[19,22.28,0.1,0.1,-1.21,1.38],[19,22.74,0.1,0.47,0.4,1.65],[19,23.74,0.1,0.57,-1.21,1.64],[17,22.28,0.1,0.1,-1.21,1.38],[17,22.74,0.1,0.47,0.4,1.65],[17,23.74,0.1,0.57,-1.21,1.64],[15,22.28,0.1,0.1,-1.21,1.38],[15,22.74,0.1,0.47,0.4,1.65],[15,23.74,0.1,0.57,-1.21,1.64],[13,22.28,0.1,0.1,-1.21,1.38],[13,22.74,0.1,0.47,0.4,1.65],[13,23.74,0.1,0.57,-1.21,1.64],[11,22.28,0.1,0.1,-1.21,1.38],[11,22.74,0.1,0.47,0.4,1.65],[11,23.74,0.1,0.57,-1.21,1.64],[9,22.28,0.1,0.1,-1.21,1.38],[9,22.74,0.1,0.47,0.4,1.65],[9,23.74,0.1,0.57,-1.21,1.64],[15,24.28,6.08,0.1,-1.21,1.42],[-25,24.28,6.08,0.1,-1.21,1.42],[-19,22.28,0.1,0.1,-1.21,1.38],[-19,22.74,0.1,0.47,0.4,1.65],[-19,23.74,0.1,0.57,-1.21,1.64],[-21,22.28,0.1,0.1,-1.21,1.38],[-21,22.74,0.1,0.47,0.4,1.65],[-21,23.74,0.1,0.57,-1.21,1.64],[-23,22.28,0.1,0.1,-1.21,1.38],[-23,22.74,0.1,0.47,0.4,1.65],[-23,23.74,0.1,0.57,-1.21,1.64],[-25,22.28,0.1,0.1,-1.21,1.38],[-25,22.74,0.1,0.47,0.4,1.65],[-25,23.74,0.1,0.57,-1.21,1.64],[-27,22.28,0.1,0.1,-1.21,1.38],[-27,22.74,0.1,0.47,0.4,1.65],[-27,23.74,0.1,0.57,-1.21,1.64],[-29,22.28,0.1,0.1,-1.21,1.38],[-29,22.74,0.1,0.47,0.4,1.65],[-29,23.74,0.1,0.57,-1.21,1.64],[-31,22.28,0.1,0.1,-1.21,1.38],[-31,22.74,0.1,0.47,0.4,1.65],[-31,23.74,0.1,0.57,-1.21,1.64],[17.28,-25.69,11.26,0.1,-0.59,0.72],[2.8,-25.69,1.18,0.1,-0.59,0.72],[-12.64,-25.69,1.18,0.1,-0.59,0.72],[-27.44,-25.69,11.26,0.1,-0.59,0.72],[17.36,-25.93,11.24,0.1,-0.85,0.5],[2.72,-25.93,1.32,0.1,-0.85,0.5],[-12.72,-25.93,1.32,0.1,-0.85,0.5],[-27.36,-25.93,11.24,0.1,-0.85,0.5],[17.28,-26.71,11.26,0.1,-0.02,1.3],[2.8,-26.71,1.18,0.1,-0.02,1.3],[-12.64,-26.71,1.18,0.1,-0.02,1.3],[-27.44,-26.71,11.26,0.1,-0.02,1.3],[17.36,-26.95,11.24,0.1,-0.27,1.08],[2.72,-26.95,1.32,0.1,-0.27,1.08],[-12.72,-26.95,1.32,0.1,-0.27,1.08],[-27.36,-26.95,11.24,0.1,-0.27,1.08],[17.28,-27.74,11.26,0.1,0.56,1.88],[2.8,-27.74,1.18,0.1,0.56,1.88],[-12.64,-27.74,1.18,0.1,0.56,1.88],[-27.44,-27.74,11.26,0.1,0.56,1.88],[5.08,-25.23,0.96,0.13,-1.21,0.32],[-15.08,-25.23,0.96,0.13,-1.21,0.32],[5.08,-25.49,0.96,0.13,-1.21,0.46],[-15.08,-25.49,0.96,0.13,-1.21,0.46],[5.08,-25.74,0.96,0.13,-1.21,0.6],[-15.08,-25.74,0.96,0.13,-1.21,0.6],[5.08,-26,0.96,0.13,-1.21,0.75],[-15.08,-26,0.96,0.13,-1.21,0.75],[5.08,-26.26,0.96,0.13,-1.21,0.89],[-15.08,-26.26,0.96,0.13,-1.21,0.89],[5.08,-26.51,0.96,0.13,-1.21,1.04],[-15.08,-26.51,0.96,0.13,-1.21,1.04],[5.08,-26.77,0.96,0.13,-1.21,1.18],[-15.08,-26.77,0.96,0.13,-1.21,1.18],[5.08,-27.02,0.96,0.13,-1.21,1.32],[-15.08,-27.02,0.96,0.13,-1.21,1.32],[5.08,-27.28,0.96,0.13,-1.21,1.47],[-15.08,-27.28,0.96,0.13,-1.21,1.47],[15,-28.4,13.6,0.1,0.45,2.28],[-25,-28.4,13.6,0.1,0.45,2.28],[28.6,-26.64,0.1,1.84,-0.17,1.58],[28.6,-24.16,0.1,0.1,-1.21,3.32],[1.4,-24.16,0.1,0.1,-1.21,3.32],[-11.4,-24.16,0.1,0.1,-1.21,3.32],[-38.6,-24.16,0.1,0.1,-1.21,3.32],[28.6,-28.48,0.1,0.1,-1.21,3.32],[1.4,-28.48,0.1,0.1,-1.21,3.32],[-11.4,-28.48,0.1,0.1,-1.21,3.32],[-38.6,-28.48,0.1,0.1,-1.21,3.32],[28.6,-26.8,0.1,1.22,-1.21,1.1],[1.4,-26.64,0.1,1.84,-0.17,1.58],[1.4,-26.8,0.1,1.22,-1.21,1.1],[6.12,-25.92,0.1,1.61,-0.43,2.2],[4.04,-25.92,0.1,1.61,-0.43,2.2],[-11.4,-26.64,0.1,1.84,-0.17,1.58],[-11.4,-26.8,0.1,1.22,-1.21,1.1],[-38.6,-26.64,0.1,1.84,-0.17,1.58],[-38.6,-26.8,0.1,1.22,-1.21,1.1],[-14.04,-25.92,0.1,1.61,-0.43,2.2],[-16.12,-25.92,0.1,1.61,-0.43,2.2],[33.4,2.92,0.1,0.1,-1.21,1.69],[33.4,-2.92,0.1,0.1,-1.21,1.69],[34.32,2.92,0.93,0.1,0.36,1.72],[-44.32,2.92,0.93,0.1,0.36,1.72],[34.32,-2.92,0.93,0.1,0.36,1.72],[-44.32,-2.92,0.93,0.1,0.36,1.72],[-43.4,2.92,0.1,0.1,-1.21,1.69],[-43.4,-2.92,0.1,0.1,-1.21,1.69],[36.6,0,0.1,22,-1.21,6.94],[36.6,21.6,0.1,0.1,-1.21,6.94],[-46.6,21.6,0.1,0.1,-1.21,6.94],[36.6,18,0.1,0.1,-1.21,6.94],[-46.6,18,0.1,0.1,-1.21,6.94],[36.6,14.4,0.1,0.1,-1.21,6.94],[-46.6,14.4,0.1,0.1,-1.21,6.94],[36.6,10.8,0.1,0.1,-1.21,6.94],[-46.6,10.8,0.1,0.1,-1.21,6.94],[36.6,7.2,0.1,0.1,-1.21,6.94],[-46.6,7.2,0.1,0.1,-1.21,6.94],[36.6,3.6,0.1,0.1,-1.21,6.94],[-46.6,3.6,0.1,0.1,-1.21,6.94],[36.6,0,0.1,0.1,-1.21,6.94],[-46.6,0,0.1,0.1,-1.21,6.94],[36.6,-3.6,0.1,0.1,-1.21,6.94],[-46.6,-3.6,0.1,0.1,-1.21,6.94],[36.6,-7.2,0.1,0.1,-1.21,6.94],[-46.6,-7.2,0.1,0.1,-1.21,6.94],[36.6,-10.8,0.1,0.1,-1.21,6.94],[-46.6,-10.8,0.1,0.1,-1.21,6.94],[36.6,-14.4,0.1,0.1,-1.21,6.94],[-46.6,-14.4,0.1,0.1,-1.21,6.94],[36.6,-18,0.1,0.1,-1.21,6.94],[-46.6,-18,0.1,0.1,-1.21,6.94],[36.6,-21.6,0.1,0.1,-1.21,6.94],[-46.6,-21.6,0.1,0.1,-1.21,6.94],[-46.6,0,0.1,22,-1.21,6.94],[36.6,-22.4,0.1,0.1,-1.21,5.34],[33.4,-22.4,0.1,0.1,-1.21,5.34],[30.2,-22.4,0.1,0.1,-1.21,5.34],[27,-22.4,0.1,0.1,-1.21,5.34],[23.8,-22.4,0.1,0.1,-1.21,5.34],[20.6,-22.4,0.1,0.1,-1.21,5.34],[17.4,-22.4,0.1,0.1,-1.21,5.34],[14.2,-22.4,0.1,0.1,-1.21,5.34],[11,-22.4,0.1,0.1,-1.21,5.34],[7.8,-22.4,0.1,0.1,-1.21,5.34],[4.6,-22.4,0.1,0.1,-1.21,5.34],[1.4,-22.4,0.1,0.1,-1.21,5.34],[-1.8,-22.4,0.1,0.1,-1.21,5.34],[-8.2,-22.4,0.1,0.1,-1.21,5.34],[-11.4,-22.4,0.1,0.1,-1.21,5.34],[-14.6,-22.4,0.1,0.1,-1.21,5.34],[-17.8,-22.4,0.1,0.1,-1.21,5.34],[-21,-22.4,0.1,0.1,-1.21,5.34],[-24.2,-22.4,0.1,0.1,-1.21,5.34],[-27.4,-22.4,0.1,0.1,-1.21,5.34],[-30.6,-22.4,0.1,0.1,-1.21,5.34],[-33.8,-22.4,0.1,0.1,-1.21,5.34],[-37,-22.4,0.1,0.1,-1.21,5.34],[-40.2,-22.4,0.1,0.1,-1.21,5.34],[-43.4,-22.4,0.1,0.1,-1.21,5.34],[-46.6,-22.4,0.1,0.1,-1.21,5.34],[36.6,-22.4,0.1,0.1,-1.21,5.34],[36,-22.4,0.1,0.1,-1.21,5.34],[35.4,-22.4,0.1,0.1,-1.21,5.34],[34.8,-22.4,0.1,0.1,-1.21,5.34],[34.2,-22.4,0.1,0.1,-1.21,5.34],[33.6,-22.4,0.1,0.1,-1.21,5.34],[33,-22.4,0.1,0.1,-1.21,5.34],[32.4,-22.4,0.1,0.1,-1.21,5.34],[31.8,-22.4,0.1,0.1,-1.21,5.34],[31.2,-22.4,0.1,0.1,-1.21,5.34],[30.6,-22.4,0.1,0.1,-1.21,5.34],[30,-22.4,0.1,0.1,-1.21,5.34],[29.4,-22.4,0.1,0.1,-1.21,5.34],[28.8,-22.4,0.1,0.1,-1.21,5.34],[28.2,-22.4,0.1,0.1,-1.21,5.34],[27.6,-22.4,0.1,0.1,-1.21,5.34],[27,-22.4,0.1,0.1,-1.21,5.34],[26.4,-22.4,0.1,0.1,-1.21,5.34],[25.8,-22.4,0.1,0.1,-1.21,5.34],[25.2,-22.4,0.1,0.1,-1.21,5.34],[24.6,-22.4,0.1,0.1,-1.21,5.34],[24,-22.4,0.1,0.1,-1.21,5.34],[23.4,-22.4,0.1,0.1,-1.21,5.34],[22.8,-22.4,0.1,0.1,-1.21,5.34],[22.2,-22.4,0.1,0.1,-1.21,5.34],[21.6,-22.4,0.1,0.1,-1.21,5.34],[21,-22.4,0.1,0.1,-1.21,5.34],[20.4,-22.4,0.1,0.1,-1.21,5.34],[19.8,-22.4,0.1,0.1,-1.21,5.34],[19.2,-22.4,0.1,0.1,-1.21,5.34],[18.6,-22.4,0.1,0.1,-1.21,5.34],[18,-22.4,0.1,0.1,-1.21,5.34],[17.4,-22.4,0.1,0.1,-1.21,5.34],[16.8,-22.4,0.1,0.1,-1.21,5.34],[16.2,-22.4,0.1,0.1,-1.21,5.34],[15.6,-22.4,0.1,0.1,-1.21,5.34],[15,-22.4,0.1,0.1,-1.21,5.34],[14.4,-22.4,0.1,0.1,-1.21,5.34],[13.8,-22.4,0.1,0.1,-1.21,5.34],[13.2,-22.4,0.1,0.1,-1.21,5.34],[12.6,-22.4,0.1,0.1,-1.21,5.34],[12,-22.4,0.1,0.1,-1.21,5.34],[11.4,-22.4,0.1,0.1,-1.21,5.34],[10.8,-22.4,0.1,0.1,-1.21,5.34],[10.2,-22.4,0.1,0.1,-1.21,5.34],[9.6,-22.4,0.1,0.1,-1.21,5.34],[9,-22.4,0.1,0.1,-1.21,5.34],[8.4,-22.4,0.1,0.1,-1.21,5.34],[7.8,-22.4,0.1,0.1,-1.21,5.34],[7.2,-22.4,0.1,0.1,-1.21,5.34],[6.6,-22.4,0.1,0.1,-1.21,5.34],[6,-22.4,0.1,0.1,-1.21,5.34],[5.4,-22.4,0.1,0.1,-1.21,5.34],[4.8,-22.4,0.1,0.1,-1.21,5.34],[4.2,-22.4,0.1,0.1,-1.21,5.34],[3.6,-22.4,0.1,0.1,-1.21,5.34],[3,-22.4,0.1,0.1,-1.21,5.34],[2.4,-22.4,0.1,0.1,-1.21,5.34],[1.8,-22.4,0.1,0.1,-1.21,5.34],[1.2,-22.4,0.1,0.1,-1.21,5.34],[0.6,-22.4,0.1,0.1,-1.21,5.34],[0,-22.4,0.1,0.1,-1.21,5.34],[-0.6,-22.4,0.1,0.1,-1.21,5.34],[-1.2,-22.4,0.1,0.1,-1.21,5.34],[-1.8,-22.4,0.1,0.1,-1.21,5.34],[17.4,-22.4,19.2,0.1,-0.62,0.35],[-27.4,-22.4,19.2,0.1,-0.62,0.35],[17.4,-22.4,19.2,0.1,-0.02,0.95],[-27.4,-22.4,19.2,0.1,-0.02,0.95],[17.4,-22.4,19.2,0.1,0.58,1.55],[-27.4,-22.4,19.2,0.1,0.58,1.55],[17.4,-22.4,19.2,0.1,1.18,2.15],[-27.4,-22.4,19.2,0.1,1.18,2.15],[17.4,-22.4,19.2,0.1,1.78,2.75],[-27.4,-22.4,19.2,0.1,1.78,2.75],[17.4,-22.4,19.2,0.1,2.38,3.35],[-27.4,-22.4,19.2,0.1,2.38,3.35],[17.4,-22.4,19.2,0.1,2.98,3.95],[-27.4,-22.4,19.2,0.1,2.98,3.95],[17.4,-22.4,19.2,0.1,3.58,4.55],[-27.4,-22.4,19.2,0.1,3.58,4.55],[17.4,-22.4,19.2,0.1,4.18,5.15],[-27.4,-22.4,19.2,0.1,4.18,5.15],[-8.2,-22.4,0.1,0.1,-1.21,5.34],[-8.8,-22.4,0.1,0.1,-1.21,5.34],[-9.4,-22.4,0.1,0.1,-1.21,5.34],[-10,-22.4,0.1,0.1,-1.21,5.34],[-10.6,-22.4,0.1,0.1,-1.21,5.34],[-11.2,-22.4,0.1,0.1,-1.21,5.34],[-11.8,-22.4,0.1,0.1,-1.21,5.34],[-12.4,-22.4,0.1,0.1,-1.21,5.34],[-13,-22.4,0.1,0.1,-1.21,5.34],[-13.6,-22.4,0.1,0.1,-1.21,5.34],[-14.2,-22.4,0.1,0.1,-1.21,5.34],[-14.8,-22.4,0.1,0.1,-1.21,5.34],[-15.4,-22.4,0.1,0.1,-1.21,5.34],[-16,-22.4,0.1,0.1,-1.21,5.34],[-16.6,-22.4,0.1,0.1,-1.21,5.34],[-17.2,-22.4,0.1,0.1,-1.21,5.34],[-17.8,-22.4,0.1,0.1,-1.21,5.34],[-18.4,-22.4,0.1,0.1,-1.21,5.34],[-19,-22.4,0.1,0.1,-1.21,5.34],[-19.6,-22.4,0.1,0.1,-1.21,5.34],[-20.2,-22.4,0.1,0.1,-1.21,5.34],[-20.8,-22.4,0.1,0.1,-1.21,5.34],[-21.4,-22.4,0.1,0.1,-1.21,5.34],[-22,-22.4,0.1,0.1,-1.21,5.34],[-22.6,-22.4,0.1,0.1,-1.21,5.34],[-23.2,-22.4,0.1,0.1,-1.21,5.34],[-23.8,-22.4,0.1,0.1,-1.21,5.34],[-24.4,-22.4,0.1,0.1,-1.21,5.34],[-25,-22.4,0.1,0.1,-1.21,5.34],[-25.6,-22.4,0.1,0.1,-1.21,5.34],[-26.2,-22.4,0.1,0.1,-1.21,5.34],[-26.8,-22.4,0.1,0.1,-1.21,5.34],[-27.4,-22.4,0.1,0.1,-1.21,5.34],[-28,-22.4,0.1,0.1,-1.21,5.34],[-28.6,-22.4,0.1,0.1,-1.21,5.34],[-29.2,-22.4,0.1,0.1,-1.21,5.34],[-29.8,-22.4,0.1,0.1,-1.21,5.34],[-30.4,-22.4,0.1,0.1,-1.21,5.34],[-31,-22.4,0.1,0.1,-1.21,5.34],[-31.6,-22.4,0.1,0.1,-1.21,5.34],[-32.2,-22.4,0.1,0.1,-1.21,5.34],[-32.8,-22.4,0.1,0.1,-1.21,5.34],[-33.4,-22.4,0.1,0.1,-1.21,5.34],[-34,-22.4,0.1,0.1,-1.21,5.34],[-34.6,-22.4,0.1,0.1,-1.21,5.34],[-35.2,-22.4,0.1,0.1,-1.21,5.34],[-35.8,-22.4,0.1,0.1,-1.21,5.34],[-36.4,-22.4,0.1,0.1,-1.21,5.34],[-37,-22.4,0.1,0.1,-1.21,5.34],[-37.6,-22.4,0.1,0.1,-1.21,5.34],[-38.2,-22.4,0.1,0.1,-1.21,5.34],[-38.8,-22.4,0.1,0.1,-1.21,5.34],[-39.4,-22.4,0.1,0.1,-1.21,5.34],[-40,-22.4,0.1,0.1,-1.21,5.34],[-40.6,-22.4,0.1,0.1,-1.21,5.34],[-41.2,-22.4,0.1,0.1,-1.21,5.34],[-41.8,-22.4,0.1,0.1,-1.21,5.34],[-42.4,-22.4,0.1,0.1,-1.21,5.34],[-43,-22.4,0.1,0.1,-1.21,5.34],[-43.6,-22.4,0.1,0.1,-1.21,5.34],[-44.2,-22.4,0.1,0.1,-1.21,5.34],[-44.8,-22.4,0.1,0.1,-1.21,5.34],[-45.4,-22.4,0.1,0.1,-1.21,5.34],[-46,-22.4,0.1,0.1,-1.21,5.34],[-46.6,-22.4,0.1,0.1,-1.21,5.34],[23.95,34.96,0.12,5.29,2.41,2.51],[-33.95,34.96,0.12,5.29,2.41,2.51],[-5,40.15,29.05,0.12,2.41,2.51],[-25.79,29.77,8.26,0.12,2.41,2.51],[-5,29.77,10.02,0.12,2.41,2.51],[15.79,29.77,8.26,0.12,2.41,2.51],[23.95,30.24,0.12,0.73,2.41,2.51],[-33.95,30.24,0.12,0.73,2.41,2.51],[-25.79,29.61,8.26,0.12,2.41,2.51],[-5,29.61,10.02,0.12,2.41,2.51],[15.79,29.61,8.26,0.12,2.41,2.51],[7.35,27.81,0.12,0.38,1.11,1.21],[5.05,27.81,0.12,0.38,1.11,1.21],[7.35,28.06,0.12,0.38,1.25,1.35],[5.05,28.06,0.12,0.38,1.25,1.35],[7.35,28.32,0.12,0.38,1.4,1.5],[5.05,28.32,0.12,0.38,1.4,1.5],[7.35,28.58,0.12,0.38,1.54,1.64],[5.05,28.58,0.12,0.38,1.54,1.64],[7.35,28.83,0.12,0.38,1.69,1.79],[5.05,28.83,0.12,0.38,1.69,1.79],[7.35,29.09,0.12,0.38,1.83,1.93],[5.05,29.09,0.12,0.38,1.83,1.93],[7.35,29.34,0.12,0.38,1.97,2.07],[5.05,29.34,0.12,0.38,1.97,2.07],[7.35,29.47,0.12,0.25,2.12,2.22],[5.05,29.47,0.12,0.25,2.12,2.22],[-15.05,27.81,0.12,0.38,1.11,1.21],[-17.35,27.81,0.12,0.38,1.11,1.21],[-15.05,28.06,0.12,0.38,1.25,1.35],[-17.35,28.06,0.12,0.38,1.25,1.35],[-15.05,28.32,0.12,0.38,1.4,1.5],[-17.35,28.32,0.12,0.38,1.4,1.5],[-15.05,28.58,0.12,0.38,1.54,1.64],[-17.35,28.58,0.12,0.38,1.54,1.64],[-15.05,28.83,0.12,0.38,1.69,1.79],[-17.35,28.83,0.12,0.38,1.69,1.79],[-15.05,29.09,0.12,0.38,1.83,1.93],[-17.35,29.09,0.12,0.38,1.83,1.93],[-15.05,29.34,0.12,0.38,1.97,2.07],[-17.35,29.34,0.12,0.38,1.97,2.07],[-15.05,29.47,0.12,0.25,2.12,2.22],[-17.35,29.47,0.12,0.25,2.12,2.22],[23.55,33.38,0.12,0.79,2.98,3.08],[-33.55,33.38,0.12,0.79,2.98,3.08],[23.55,34.46,0.12,0.79,3.27,3.37],[-33.55,34.46,0.12,0.79,3.27,3.37],[23.55,35.55,0.12,0.79,3.56,3.66],[-33.55,35.55,0.12,0.79,3.56,3.66],[23.55,36.64,0.12,0.79,3.85,3.95],[-33.55,36.64,0.12,0.79,3.85,3.95],[23.55,38.08,0.12,0.71,3.94,4.04],[-33.55,38.08,0.12,0.71,3.94,4.04],[-5,38.69,28.65,0.12,3.94,4.04],[28.75,-26.38,0.12,0.76,1.25,1.35],[17.61,-25.72,11.24,0.12,1.25,1.35],[1.25,-26.38,0.12,0.76,1.25,1.35],[2.46,-25.72,1.31,0.12,1.25,1.35],[28.75,-27.41,0.12,0.76,1.83,1.93],[17.61,-26.75,11.24,0.12,1.83,1.93],[1.25,-27.41,0.12,0.76,1.83,1.93],[2.46,-26.75,1.31,0.12,1.83,1.93],[6.19,-25.61,0.12,0.25,1.25,1.35],[3.97,-25.61,0.12,0.25,1.25,1.35],[6.19,-26.64,0.12,0.25,1.83,1.93],[3.97,-26.64,0.12,0.25,1.83,1.93],[28.75,-28.04,0.12,0.57,2.12,2.22],[1.25,-28.04,0.12,0.57,2.12,2.22],[15,-28.51,13.85,0.12,2.12,2.22],[-11.25,-26.38,0.12,0.76,1.25,1.35],[-12.46,-25.72,1.31,0.12,1.25,1.35],[-38.75,-26.38,0.12,0.76,1.25,1.35],[-27.61,-25.72,11.24,0.12,1.25,1.35],[-11.25,-27.41,0.12,0.76,1.83,1.93],[-12.46,-26.75,1.31,0.12,1.83,1.93],[-38.75,-27.41,0.12,0.76,1.83,1.93],[-27.61,-26.75,11.24,0.12,1.83,1.93],[-13.97,-25.61,0.12,0.25,1.25,1.35],[-16.19,-25.61,0.12,0.25,1.25,1.35],[-13.97,-26.64,0.12,0.25,1.83,1.93],[-16.19,-26.64,0.12,0.25,1.83,1.93],[-11.25,-28.04,0.12,0.57,2.12,2.22],[-38.75,-28.04,0.12,0.57,2.12,2.22],[-25,-28.51,13.85,0.12,2.12,2.22]];
 SW.forEach(([u,v,hw,hd,y])=>addWalk(fg,u,v,hw,hd,y));
 SC.forEach(([u,v,hw,hd,lo,hi])=>addCol(fg,u,v,hw,hd,{lo,hi}))}

if(!SANBONG){
{const k2=25.6,c=document.createElement('canvas');c.width=2048;c.height=1280;const q=c.getContext('2d');
 for(let i=0;i<16;i++){q.fillStyle=i%2?'#2c9a3c':'#38ae48';q.fillRect(i*128,0,128,1280)}
 const P=(u,v)=>[(u+HL)*k2,(v+HW)*k2],ln=(a,b,c2,d)=>{const s0=P(a,b),e=P(c2,d);q.beginPath();q.moveTo(...s0);q.lineTo(...e);q.stroke()},
 rc=(a,b,c2,d)=>{const s0=P(a,b),e=P(c2,d);q.strokeRect(s0[0],s0[1],e[0]-s0[0],e[1]-s0[1])},ar=(u,v,r,a0,a1)=>{const o=P(u,v);q.beginPath();q.arc(o[0],o[1],r*k2,a0,a1);q.stroke()};
 q.strokeStyle='#fff';q.lineWidth=7;rc(-HL+.3,-HW+.3,HL-.3,HW-.3);ln(0,-HW,0,HW);ar(0,0,9.15,0,7);
 [-1,1].forEach(sg=>{rc(sg*HL,-20.15,sg*(HL-16.5),20.15);rc(sg*HL,-9.16,sg*(HL-5.5),9.16);ar(sg*(HL-11),0,.3,0,7);ar(sg*(HL-11),0,9.15,sg>0?Math.PI-.93:-.93,sg>0?Math.PI+.93:.93)});
 q.strokeStyle='#e8b81f';q.lineWidth=6;ln(-5,-HW,-5,HW);ln(5,-HW,5,HW);ar(-25,0,6,0,7);ar(25,0,6,0,7);
 const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;
 const pt=new THREE.Mesh(new THREE.PlaneGeometry(FL,FW),new THREE.MeshStandardMaterial({map:tx,roughness:.95}));pt.rotation.x=-Math.PI/2;pt.position.y=.14;pt.receiveShadow=true;fg.add(pt)}
// biển quảng cáo quanh sân
const adc=document.createElement('canvas');adc.width=1024;adc.height=48;
{const a=adc.getContext('2d'),cs=['#ffffff','#1f5fb8','#d8231a','#f2c21a','#2e9b45','#ffffff','#0e3a8a'];for(let i=0;i<16;i++){a.fillStyle=cs[i%7];a.fillRect(i*64,0,64,48);a.fillStyle='rgba(0,0,0,.55)';a.fillRect(i*64+10,18,44,10)}}
const adt=new THREE.CanvasTexture(adc);adt.wrapS=THREE.RepeatWrapping;adt.colorSpace=THREE.SRGBColorSpace;
function adBoard(len,u,v,ry){const t=adt.clone();t.needsUpdate=true;t.repeat.set(len/16,1);const m=new THREE.Mesh(new THREE.BoxGeometry(len,1,.12),new THREE.MeshStandardMaterial({map:t,roughness:.8}));m.position.set(u,.55,v);m.rotation.y=ry;fg.add(m)}
// phía khán đài (+v) chỉ chạy trước các khán đài (u −41..23); đầu sân phía Hồ Rùa (+u) dừng ở v=14 → góc sân (+u,+v) để trống làm lối vào khán đài từ lối đi H1 ↔ H3
adBoard(64,-9,HW+1,0);adBoard(FL+2,0,-HW-1,0);adBoard(FW+2,-HL-1,0,Math.PI/2);adBoard(40,HL+1,-6,Math.PI/2);
// khung thành + lưới
[-1,1].forEach(sg=>{const x=sg*HL;[-3.66,3.66].forEach(z=>fb(.12,2.44,.12,x,1.22,z,0xffffff));fb(.12,.12,7.4,x,2.44,0,0xffffff);
  const nt=new THREE.Mesh(new THREE.BoxGeometry(2,2.4,7.3),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.2}));nt.position.set(x+sg,1.2,0);fg.add(nt)});
// cột đèn pha: 3 cột phía nhà lưới, 4 cột phía khán đài
function mast(u,v,h=16){fb(.35,h,.35,u,h/2,v,0xdfe3e7);const rg=new THREE.Group();rg.position.set(u,h,v);fg.add(rg);
  [-1,0,1].forEach(a=>[0,1].forEach(b=>{const l=new THREE.Mesh(new THREE.BoxGeometry(.8,.5,.4),M(0xfffbe8,{emissive:0xfff3c8,emissiveIntensity:.5}));l.position.set(a*1.1,-b*.75,.3);rg.add(l)}))}
[38,2,-35].forEach(u=>mast(u,-HW-2.5));[30,16,-25,-43].forEach(u=>mast(u,HW+13));
// khán đài có mái xanh ngọc + khán giả
const palS=['#d8231a','#f4f4f4','#2455a8','#1d1b1a','#f2c21a','#e07a9a'],specs=[];
const crowdRow=(u1,u2,v,y)=>{for(let u=u1;u<u2;u+=.75)specs.push([u+Math.random()*.2,y,v])};
function stand(u1,u2,v0,rows,roofH){const len=u2-u1,uc=(u1+u2)/2,dep=rows*1.3;
  for(let r=0;r<rows;r++){fb(len,.5+r*.5,1.3,uc,(.5+r*.5)/2,v0+.65+r*1.3,0xc4c6c8);crowdRow(u1+.5,u2-.5,v0+.65+r*1.3,.5+r*.5)}
  fb(len,roofH,.3,uc,roofH/2,v0+dep+.15,0xf1f1ec);
  const rf=new THREE.Mesh(new THREE.BoxGeometry(len+.6,.25,dep+1.5),teal);rf.position.set(uc,roofH+.4,v0+dep/2);rf.rotation.x=-.12;rf.castShadow=true;fg.add(rf);
  const st=len/Math.max(2,Math.round(len/5));for(let u=u1;u<=u2+.1;u+=st)fb(.2,roofH-.4,.2,u,(roofH-.4)/2,v0-.2,0x8d9096);
  fcol(uc,v0+dep/2,len/2,dep/2+.3)}
function banner(t,w,h,bg,col,u,y,v){const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);const k=c.getContext('2d');k.fillStyle=bg;k.fillRect(0,0,c.width,c.height);
  k.fillStyle=col;k.font=`700 ${c.height*.5}px ${FF}`;k.textAlign='center';k.textBaseline='middle';k.fillText(t,512,c.height/2+2,c.width-30);
  const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tx}));m.position.set(u,y,v);m.rotation.y=Math.PI;fg.add(m)}
stand(5.5,23,HW+3.5,4,4.2);stand(-12,5.5,HW+3.5,6,6.2);stand(-45,-12,HW+3.5,4,4.2);
banner('GIẢI BÓNG ĐÁ SINH VIÊN MỞ RỘNG TRANH CÚP TRƯỜNG ĐẠI HỌC ĐỒNG THÁP - LẦN I - NĂM 2025',17.5,1.2,'#1d4fa0','#ffffff',-3.25,6.3,HW+2.7);
banner('DONG THAP UNIVERSITY',17.5,1.1,'#ffffff','#1d4fa0',-3.25,1.0,HW+3.1);
// ghế huấn luyện viên
[9,-13].forEach(u=>{fb(6,.15,1.8,u,2.3,HW+1.8,0x2f6fc9);fb(5.5,.5,1,u,.5,HW+1.8,0x2f6fc9);[-2.8,2.8].forEach(d=>fb(.12,2.2,.12,u+d,1.1,HW+1.8,0x8d9096))});
// mái che dọc đường biên ngang đầu sân phía tây bắc (bên phải ảnh) + chòi vòm trắng
for(let r=0;r<3;r++){fb(1.3,.5+r*.5,36,-HL-3.5-r*1.3-.65,(.5+r*.5)/2,0,0xc4c6c8);for(let v=-16;v<=16;v+=.75)specs.push([-HL-3.5-r*1.3-.65,.5+r*.5,v])}
{const rf=new THREE.Mesh(new THREE.BoxGeometry(5.6,.25,37),teal);rf.position.set(-HL-6,3.6,0);rf.rotation.z=-.1;fg.add(rf);for(let v=-17;v<=17;v+=6)fb(.2,3.3,.2,-HL-3.2,1.7,v,0x8d9096);fcol(-HL-6,0,3.4,18.5)}
fb(4,3,4,-HL-4,1.5,HW+1,0xf4f4ee);{const dm2=new THREE.Mesh(new THREE.SphereGeometry(2.1,16,8,0,Math.PI*2,0,Math.PI/2),M(0xf4f4ee));dm2.position.set(-HL-4,3,HW+1);fg.add(dm2)}fcol(-HL-4,HW+1,2.1,2.1);
// khán giả (instanced)
{const n=specs.length,bm=new THREE.InstancedMesh(new THREE.BoxGeometry(.42,.6,.26),M(0xffffff),n),hm=new THREE.InstancedMesh(new THREE.SphereGeometry(.13,8,6),M(0xe2b48c),n),d=new THREE.Object3D();
  specs.forEach(([u,y,v],i)=>{d.position.set(u,y+.3,v);d.updateMatrix();bm.setMatrixAt(i,d.matrix);bm.setColorAt(i,new THREE.Color(palS[(Math.random()*6)|0]));d.position.y=y+.78;d.updateMatrix();hm.setMatrixAt(i,d.matrix)});fg.add(bm,hm)}
}   // hết phần sân cũ (chỉ dựng khi không nạp được sân mới)
// nhà lưới nông - thủy sản (phía -v, sát đường biên dọc): vòm trong suốt ở giữa, nhà lưới phẳng bên trái ảnh, nhà mái xanh bên phải ảnh
{const gv=new THREE.Group();gv.position.set(-5,0,-HW-13);fg.add(gv);const GL=28,GR=8,NB=10;
 box(GL,.2,GR*2,0,.1,0,0x6b4f3a,gv);
 for(let k=0;k<=NB;k++){const rb=mesh(new THREE.TorusGeometry(1,.03,6,28,Math.PI),MC(0xdfe5e8),-GL/2+k*GL/NB,0,0,gv);rb.scale.set(GR,6.5,1);rb.rotation.y=Math.PI/2}
 const sk=mesh(new THREE.CylinderGeometry(1,1,GL,28,1,true,0,Math.PI),M(0xeaf3f1,{transparent:true,opacity:.42,side:THREE.DoubleSide}),0,0,0,gv,false);sk.scale.set(6.5,1,GR);sk.rotation.z=Math.PI/2;
 const gm=M(0xeaf3f1,{transparent:true,opacity:.38,side:THREE.DoubleSide});mesh(new THREE.BoxGeometry(15,3,8),gm,14,1.5,-HW-9,fg,false);
 for(let k=0;k<=7;k++)fb(.1,3.1,8.1,7+k*2.14,1.55,-HW-9,0xcfd4d8);fb(15.4,.15,8.4,14,3.1,-HW-9,0xdfe5e8);
 fb(12,3.5,8,-30,1.75,-HW-8,0xe9e7df);fb(12.8,.3,9,-30,3.8,-HW-8,0x5fbfa8);
 fcol(-5,-HW-13,14,8);fcol(14,-HW-9,7.6,4.2);fcol(-30,-HW-8,6.2,4.5)}
// màn hình LED / bảng điện tử (mặt sau tối màu) trên đường biên dọc phía nhà lưới
if(!SANBONG){fb(12,5,.5,2,2.9,-HW-2.5,0x1b2738);[-1.5,1.5].forEach(d=>fb(1.3,1.3,.1,2+d,3,-HW-2.8,0xe8863a));[-5,5].forEach(d=>fb(.3,2.9,.3,2+d,1.45,-HW-2.5,0x5c6169));fcol(2,-HW-2.5,6,.5);
// hàng rào thấp phía nhà lưới (đã bỏ xe buýt và 3 ô tô ở sân xe đầu phía đông nam theo yêu cầu)
fb(FL+3,1.2,.15,-5.5,.6,-HW-4.3,0x8d9096); // dừng trước Nhà Khát Vọng (u -47..36)
fb(20,.06,14,HL+8,.09,HW+6,0x6f7378)}      // sân lát ở góc sân: lối từ đường H1 ↔ H3 vào khu khán đài (sân mới đã có lối riêng)
// 22 cầu thủ + trọng tài + quả bóng, chạy quanh vị trí
const PITCH_PLAYERS=false; // tạm bỏ cầu thủ trên sân, chờ bản cập nhật sau
const players=[],base=[[-37,0],[-26,-15],[-26,-5],[-26,5],[-26,15],[-14,-14],[-14,-5],[-14,5],[-14,14],[-3,-7],[-3,7]];
if(PITCH_PLAYERS)[[1,0xd8231a],[-1,0x2455a8]].forEach(([sg,col])=>base.forEach((h,i)=>{const pl=person(i===0?0xf2d21a:col,sg>0?0xffffff:0x16233f,0xe2b48c,0x1d1b1a,false);pl.scale.setScalar(1.05);fg.add(pl);players.push({p:pl,h:[h[0]*sg,h[1]]})}));
if(PITCH_PLAYERS){const rf=person(0x1d1b1a,0x1d1b1a,0xe2b48c,0x1d1b1a,false);fg.add(rf);players.push({p:rf,h:[2,3]})}
const ball=new THREE.Mesh(new THREE.SphereGeometry(.22,10,8),M(0xffffff));if(PITCH_PLAYERS)fg.add(ball);
function stepPlayers(t){if(!players.length)return;players.forEach((o,i)=>{const s=i*1.7,a=(i%11===0)?.3:1,p=o.p;p.position.set(o.h[0]*(SANBONG?.95:1)+(SANBONG?-5:0)+Math.sin(t*.35+s)*5*a,SANBONG?.21:.14,o.h[1]+Math.cos(t*.27+s)*3.5*a);
  p.rotation.y=Math.atan2(Math.cos(t*.35+s)*1.75*a,-Math.sin(t*.27+s)*.95*a);limbs(p,Math.sin(t*5+s)*.8)});
  const q=players[9].p.position;ball.position.set(q.x+.8,SANBONG?.43:.36,q.z+.3)}
fg.updateMatrixWorld(true);{const gw=fg.localToWorld(new THREE.Vector3(-5,0,-HW-13));lbl('Khu nông - thủy sản',gw.x,11,gw.z,1.1);reg('Khu nông - thủy sản',null,gw.x,gw.z,6)}
lbl('Sân bóng đá 11 người (cỏ nhân tạo)',fg.position.x,22,fg.position.z,1.2);reg('Sân bóng đá 11 người',fg,fg.position.x,fg.position.z,6);
// cột viễn thông xa phía chân trời
[[-60,125],[-5,130]].forEach(([x,z])=>{box(.7,48,.7,x,24,z,0xd8d8d8);[18,30,42].forEach(y=>box(3,.3,3,x,y,z,0xb8b8b8))});
// nhà lưới nông - thủy sản
// sân cam, hồ bơi, đường chạy, sân xám
[[428,607,55,55],[500,607,55,55],[600,600,55,55],[675,600,55,55],[518,688,40,40],[518,745,40,40],[884,742,35,30]].forEach(([x,y,w,h])=>{
  flat(x,y,w+8,h+8,0,0x4cae3c,.07);flat(x,y,w,h,0,0xe8681e,.12)});
flat(655,485,75,110,0,0x8a8d93,.1);
// mặt nước động (gợn sóng + vạch đáy bể)
const wc=document.createElement('canvas');wc.width=wc.height=256;
{const k=wc.getContext('2d');k.fillStyle='#4fb8e6';k.fillRect(0,0,256,256);for(let i=0;i<90;i++){k.strokeStyle=`rgba(255,255,255,${.12+Math.random()*.3})`;k.lineWidth=1+Math.random()*2;k.beginPath();const x=Math.random()*256,y=Math.random()*256,r=8+Math.random()*26;k.ellipse(x,y,r,r*.45,Math.random(),0,Math.PI*(.6+Math.random()));k.stroke()}}
const wtx=new THREE.CanvasTexture(wc);wtx.wrapS=wtx.wrapT=THREE.RepeatWrapping;wtx.repeat.set(4,2);wtx.colorSpace=THREE.SRGBColorSpace;
const waterMat=new THREE.MeshStandardMaterial({map:wtx,color:0xbfefff,roughness:.05,metalness:.25,transparent:true,opacity:.92,emissive:0x0a3550,emissiveIntensity:.25});
// ===== KHU HỒ BƠI + NHA KHOA PHƯƠNG THÀNH (góc tây nam, cạnh TT Ngoại ngữ – Tin học) – dựng theo bộ ảnh tham chiếu (ảnh tái dựng AI, cần đối chiếu) =====
// bố cục px sơ đồ: nhà hồ bơi kín đúng ô "HỒ BƠI" (62–168 × 809–859); nha khoa phía trước (118–150 × 866–920); cổng riêng 152–192 trên hàng rào;
// hồ bơi nhỏ ngoài trời đối diện nhà hồ bơi qua lối đi (185–235 × 863–881); sân lát gạch nối cổng – nha khoa – nhà hồ bơi.
const pool=(()=>{const pv=M(0xffffff,{map:(()=>{const c=document.createElement('canvas');c.width=c.height=128;const k=c.getContext('2d');k.fillStyle='#b78378';k.fillRect(0,0,128,128);
    for(let y=0;y<8;y++)for(let x=0;x<4;x++){k.fillStyle=['#c08d80','#a9766b','#b98679','#c69a8c'][(x+y*3)%4];k.fillRect(x*32+(y%2)*16+1,y*16+1,30,14)}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(14,10);t.colorSpace=THREE.SRGBColorSpace;return t})(),roughness:.95});
  // sân lát gạch
  // bố trí theo bản phác của người dùng (tây → đông): nhà tắm–vệ sinh | hồ bơi nhỏ | nhà hồ bơi (trục Bắc–Nam, đầu kính ra đường) | nha khoa | cổng; tòa văn phòng phía bắc
  [[102,838,180,176]].forEach(([x,y,w,h])=>{const m=flat(x,y,w,h,0,0,.09);m.material=pv});
  // --- nhà hồ bơi: chân tường xanh xám, vách kính khung trắng (có ô cửa hất), khung thép, mái vòm xanh ngọc
  const cx=93,cy=862,BW=105/S,BD=54/S,WH=1.2,GH=4.0,g=new THREE.Group();g.position.set(X(cx),0,Z(cy));g.rotation.y=Math.PI/2;scene.add(g);const b=boxBatch(g); // trục dài (x cục bộ) → Bắc–Nam; x cục bộ âm = phía đường
  const wall=M(0xa8c2c4),frame=M(0xf3f5f5),steel=M(0xdfe3e6,{metalness:.5,roughness:.4}),gl=M(0x6fa7b4,{transparent:true,opacity:.42,roughness:.08,metalness:.3});
  b(BW,WH,.3,0,WH/2,BD/2,wall);b(BW,WH,.3,0,WH/2,-BD/2,wall);b(.3,WH,BD,BW/2,WH/2,0,wall);for(const s of[-1,1])b(.3,WH,BD/2-1.2,-BW/2,WH/2,s*(BD/4+.6),wall);
  b(BW,GH,.06,0,WH+GH/2,BD/2,gl);b(BW,GH,.06,0,WH+GH/2,-BD/2,gl);b(.06,GH,BD,BW/2,WH+GH/2,0,gl);for(const s of[-1,1])b(.06,GH,BD/2-1.2,-BW/2,WH+GH/2,s*(BD/4+.6),gl);b(.06,WH+GH-2.6,2.4,-BW/2,(2.6+WH+GH)/2,0,gl);
  const nb=Math.round(BW/2.6),bw=BW/nb;
  for(const z of[BD/2,-BD/2]){for(let i=0;i<=nb;i++)b(.12,GH,.12,-BW/2+i*bw,WH+GH/2,z,frame);[WH+.05,WH+GH*.5,WH+GH].forEach(y=>b(BW,.1,.12,0,y,z,frame));
    for(let i=1;i<nb;i+=3){const w=b;w(bw-.25,GH*.42,.05,-BW/2+(i+.5)*bw,WH+GH*.75,z+(z>0?.35:-.35),M(0x5d93a0,{transparent:true,opacity:.5}))}} // ô cửa hất mở
  const nd=Math.round(BD/2.6),dw=BD/nd;for(const x of[BW/2,-BW/2]){for(let i=0;i<=nd;i++)b(.12,GH,.12,x,WH+GH/2,-BD/2+i*dw,frame);[WH+.05,WH+GH*.5,WH+GH].forEach(y=>{if(x<0&&y<2.7){for(const s of[-1,1])b(.12,.1,BD/2-1.2,x,y,s*(BD/4+.6),frame)}else b(.12,.1,BD,x,y,0,frame)})}
  for(let i=0;i<=nb;i+=2){b(.25,.25,BD,-BW/2+i*bw,WH+GH+.1,0,steel)}                                   // dầm khung thép
  b(.15,.15,2.6,-BW/2,2.65,0,frame);for(const s of[-1,1])b(.12,2.6,.12,-BW/2,1.3,s*1.25,frame);   // khung cửa (cửa mở)                                                           // cửa vào ở đầu kính phía đường
  b.flush();
  const rT=(()=>{const c=document.createElement('canvas');c.width=256;c.height=64;const k=c.getContext('2d');k.fillStyle='#5aa596';k.fillRect(0,0,256,64);for(let x=0;x<256;x+=8){k.fillStyle='rgba(255,255,255,.12)';k.fillRect(x,0,2,64);k.fillStyle='rgba(0,40,30,.15)';k.fillRect(x+4,0,2,64)}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1,6);t.colorSpace=THREE.SRGBColorSpace;return t})();
  const roof=mesh(new THREE.CylinderGeometry(1,1,BW+.8,40,1,true,0,Math.PI),M(0xffffff,{map:rT,side:THREE.DoubleSide,metalness:.35,roughness:.45}),0,WH+GH,0,g);
  roof.rotation.z=Math.PI/2;roof.scale.set(2.3,1,BD/2+.4);                                               // vòm cung theo chiều ngang nhà
  [-1,1].forEach(s=>{const e=mesh(new THREE.CircleGeometry(1,24,0,Math.PI),gl,s*(BW/2),WH+GH,0,g);e.scale.set(BD/2,2.3,1);e.rotation.y=Math.PI/2});
  // hồ chính 25 m trong nhà + phao chia làn + cầu thang inox
  const pw=95/S,pd=34/S,p=mesh(new THREE.BoxGeometry(pw,.1,pd),waterMat,0,.18,0,g,false);
  b(pw+1.6,.12,pd+1.6,0,.1,0,M(0xe9eef0));b.flush();
  for(let i=1;i<5;i++){const m=box(pw-.6,.08,.12,0,.26,-pd/2+i*pd/5,i%2?0xf2c21a:0xd8231a,g);m.castShadow=false}
  [-1,1].forEach(s=>{const r=mesh(new THREE.TorusGeometry(.35,.04,6,12,Math.PI),MC(0xd8dde0),pw/2-1,.6,s*(pd/2-.6),g);r.rotation.y=Math.PI/2});
  addCol(g,0,0,BW/2+.4,BD/2+.4,{npc:1});addCol(g,0,BD/2,BW/2,.2);addCol(g,0,-BD/2,BW/2,.2);addCol(g,BW/2,0,.2,BD/2);   // tường quanh nhà
  for(const s of[-1,1])addCol(g,-BW/2,s*(BD/4+.6),.2,BD/4-.6);                                                      // đầu kính chừa cửa
  addCol(g,0,0,pw/2,pd/2);                                                                                          // mép hồ: không đi xuống nước
  // --- hồ bơi nhỏ ngoài trời đối diện nhà hồ bơi: thành đá trắng, nước xanh
  const sx=48,sy=870,sw=20/S,sd=50/S;box(sw+1.2,.35,sd+1.2,X(sx),.17,Z(sy),0xf1efe9);mesh(new THREE.BoxGeometry(sw,.1,sd),waterMat,X(sx),.38,Z(sy),scene,false);
  colliders.push({x:X(sx),z:Z(sy),hw:sw/2+.6,hd:sd/2+.6,r:0});
  // đèn sân vườn kiểu cột đen bóng tròn
  [[164,845],[164,900],[48,820],[124,810]].forEach(([x,y])=>{mesh(new THREE.CylinderGeometry(.07,.1,3.6,8),MC(0x1d1f22),X(x),1.8,Z(y));mesh(new THREE.SphereGeometry(.28,12,10),M(0xfff6dc,{emissive:0xffe9b0,emissiveIntensity:.6}),X(x),3.75,Z(y))});
  return g})();
lbl('Hồ bơi',X(93),9.5,Z(862),1);lbl('Sân thể thao',X(500),6,Z(607),1);
reg('Hồ bơi',pool,X(93),Z(862),7);reg('Sân thể thao',null,X(500),Z(607),2);
bld({n:'Nhà tắm – vệ sinh',x:24,y:866,w:100,h:16,a:90,f:1,wc:0xf2cfc0,roof:'gable',rc:0x6f9b72});   // dãy nhà dài sát hàng rào tây
bld({n:'Tòa văn phòng',x:100,y:776,w:120,h:34,f:2,wc:0x86bde6,roof:'gable',rc:0xd2553a});           // phía bắc khu hồ bơi
// logo chính thức Nha khoa Phương Thành (người dùng cung cấp; đã tách nền trắng thành trong suốt, nhúng sẵn để chạy offline)
const NK_LOGO=new Image();NK_LOGO.src='textures/nk-logo.webp';
function nkLogo(k,x,y,w){if(!(NK_LOGO.complete&&NK_LOGO.naturalWidth))return false;const hh=w*NK_LOGO.naturalHeight/NK_LOGO.naturalWidth;k.drawImage(NK_LOGO,x,y-hh/2,w,hh);return true}
nhaKhoa();
function lotus(k,cx,cy,r){const gr=k.createLinearGradient(cx,cy-r,cx,cy+r);gr.addColorStop(0,'#ffe9a6');gr.addColorStop(.5,'#e9b437');gr.addColorStop(1,'#b8821e');k.fillStyle=gr; // biểu tượng hoa sen vàng (cách điệu)
  [-1.0,-.5,0,.5,1.0].forEach(a=>{k.save();k.translate(cx,cy+r*.45);k.rotate(a*.62);k.beginPath();k.ellipse(0,-r*.55,r*.24,r*.62,0,0,7);k.fill();k.restore()});
  k.beginPath();k.ellipse(cx,cy+r*.55,r*.9,r*.16,0,0,7);k.fill()}
function nhaKhoa(){const redraw=[],tex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d');f(k,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    redraw.push(()=>{k.clearRect(0,0,w,h);f(k,w,h);t.needsUpdate=true});return t};
  if(!(NK_LOGO.complete&&NK_LOGO.naturalWidth))NK_LOGO.addEventListener('load',()=>redraw.forEach(r=>r()),{once:true}); // logo giải mã xong thì vẽ lại bảng hiệu
  const brown=M(0x4a2c24,{roughness:.6}),gold=M(0xd2b14c,{metalness:.35,roughness:.4});
  // --- cổng riêng: khung chữ U nâu sẫm + bảng hiệu (trái kem/vàng có hoa sen + tên, phải nâu chữ trắng)
  const gx=168,G=new THREE.Group();G.position.set(X(gx),0,Z(925));scene.add(G);const GW=40/S,PH=7.2;
  [-1,1].forEach(s=>{mesh(new THREE.BoxGeometry(1.1,PH,1.1),brown,s*(GW/2+.55),PH/2,0,G);colliders.push({x:X(gx)+s*(GW/2+.55),z:Z(925),hw:.7,hd:.7,r:0})});
  mesh(new THREE.BoxGeometry(GW+2.2,1.0,1.1),brown,0,PH-.5,0,G);
  const signT=tex(1536,384,(k,w,h)=>{const sp=w*.64,g1=k.createLinearGradient(0,0,0,h);g1.addColorStop(0,'#f4e8cc');g1.addColorStop(1,'#dcc489');k.fillStyle=g1;k.fillRect(0,0,sp,h);
    k.fillStyle='#4a2c24';k.fillRect(sp,0,w-sp,h);k.beginPath();k.moveTo(sp-60,0);k.lineTo(sp+20,0);k.lineTo(sp-20,h);k.lineTo(sp-100,h);k.fill();
    if(!nkLogo(k,40,h*.5,sp-130)){lotus(k,150,h*.48,110);k.fillStyle='#6b4a1e';k.textAlign='left';k.textBaseline='middle';k.font=`600 ${h*.17}px ${FF}`;k.fillText('NHA KHOA',300,h*.34);k.font=`800 ${h*.25}px ${FF}`;k.fillText('PHƯƠNG THÀNH',300,h*.64,sp-360)}
    k.textAlign='left';k.textBaseline='middle';
    k.fillStyle='#fff';k.font=`800 ${h*.2}px ${FF}`;['IMPLANT','RĂNG SỨ','NIỀNG RĂNG'].forEach((t,i)=>k.fillText(t,sp+40,h*(.24+i*.27),w-sp-60))});
  const sb=mesh(new THREE.BoxGeometry(GW+2.2,2.5,.5),[brown,brown,brown,brown,new THREE.MeshStandardMaterial({map:signT,roughness:.5}),new THREE.MeshStandardMaterial({map:signT,roughness:.5})],0,PH+1.25,0,G);
  // --- tường bảng hiệu dài dọc hàng rào phía tây cổng (mặt ra đường)
  const wallT=tex(2048,256,(k,w,h)=>{const g2=k.createLinearGradient(0,0,0,h);g2.addColorStop(0,'#f6eedb');g2.addColorStop(1,'#e8d7ae');k.fillStyle=g2;k.fillRect(0,0,w,h);
    k.fillStyle='#e2b23c';k.beginPath();k.moveTo(0,h*.82);for(let x=0;x<=w;x+=16)k.lineTo(x,h*.8+Math.sin(x/140)*h*.07);k.lineTo(w,h);k.lineTo(0,h);k.fill();
    if(!nkLogo(k,w*.3,h*.42,720)){lotus(k,w*.38,h*.42,70);k.fillStyle='#7a5320';k.textAlign='left';k.textBaseline='middle';k.font=`600 ${h*.17}px ${FF}`;k.fillText('NHA KHOA',w*.38+90,h*.3);k.font=`800 ${h*.27}px ${FF}`;k.fillText('PHƯƠNG THÀNH',w*.38+90,h*.58)}});
  const ww=(148-12)/S,wm=new THREE.MeshStandardMaterial({map:wallT,roughness:.6});
  mesh(new THREE.BoxGeometry(ww,3,.3),[MC(0xe9dfc6),MC(0xe9dfc6),MC(0xe9dfc6),MC(0xe9dfc6),wm,MC(0xe9dfc6)],X(80),1.5,Z(925)+.35);
  // --- pavilion 1 tầng: vách kính mặt đông (nhìn ra lối vào), tranh rừng nhiệt đới đầu nam + mặt tây, dải biển vàng có tên, mái phẳng
  const kx=143,ky=877,KW=30/S,KD=76/S,KH=3.6,P=new THREE.Group();P.position.set(X(kx),0,Z(ky));scene.add(P);const kb=boxBatch(P);
  const jungle=tex(1024,512,(k,w,h)=>{const g3=k.createLinearGradient(0,0,0,h);g3.addColorStop(0,'#cfe8d8');g3.addColorStop(1,'#5f9a6c');k.fillStyle=g3;k.fillRect(0,0,w,h);
    for(let i=0;i<170;i++){const x=Math.random()*w,y=Math.random()*h,r=18+Math.random()*60;k.save();k.translate(x,y);k.rotate(Math.random()*6.28);k.fillStyle=['#2f7a46','#3e9156','#1f5e3a','#6fb36a','#8ccf7a','#245c4a'][i%6];k.beginPath();k.ellipse(0,0,r*.32,r,0,0,7);k.fill();k.restore()}
    for(let i=0;i<7;i++){const x=60+Math.random()*(w-120),y=60+Math.random()*(h-160),c=['#1e6fd6','#e2412f','#f2c12e','#2bb3c9'][i%4];k.fillStyle=c;k.beginPath();k.ellipse(x,y,14,30,.5,0,7);k.fill();k.beginPath();k.moveTo(x+6,y+20);k.lineTo(x+20,y+70);k.lineTo(x-4,y+28);k.fill()}
    k.strokeStyle='#ffffff';k.lineWidth=6;k.beginPath();k.moveTo(w*.8,h*.9);k.quadraticCurveTo(w*.84,h*.55,w*.8,h*.42);k.stroke()});
  const jm=new THREE.MeshStandardMaterial({map:jungle,roughness:.35,metalness:.1}),dk=M(0x1f2427),glassK=M(0x3a4f58,{transparent:true,opacity:.55,roughness:.08,metalness:.4,emissive:0xffe2b0,emissiveIntensity:0});winMats.push(glassK);
  kb(KW,.3,KD,0,.15,0,M(0xd7d4cc));kb(KW,.2,KD,0,KH+.1,0,M(0xe7e7e2));
  kb(.06,KH,KD-.4,KW/2,KH/2,0,glassK);for(let i=0;i<=8;i++)kb(.1,KH,.1,KW/2+.02,KH/2,-KD/2+.2+i*(KD-.4)/8,dk);  // vách kính + đố sẫm
  kb(KW-.4,KH,.06,0,KH/2,-KD/2,glassK);                                                                   // mặt bắc kính
  kb(.08,KH,KD,-KW/2,KH/2,0,jm);kb(KW,KH,.08,0,KH/2,KD/2,jm);                                            // tranh tường tây + nam
  kb(2.4,1,.6,-.5,.5+.3,0,M(0xc8a46a));kb(1.6,.8,.5,-1.6,.7,-4,M(0xd9cbb3));kb(1.6,.8,.5,-1.6,.7,4,M(0xd9cbb3));   // quầy lễ tân gỗ, ghế chờ
  for(let i=0;i<9;i++){const z=-KD/2+1+i*(KD-2)/8;kb(.5,.4,.5,KW/2+.7,.2,z,M(0x8d5a3b));}                       // bồn hoa dọc vách kính
  kb.flush();
  for(let i=0;i<9;i++){const z=-KD/2+1+i*(KD-2)/8;mesh(new THREE.IcosahedronGeometry(.42,0),M(i%3?0x3f8f3c:0xd23a52),KW/2+.7,.65,z,P)}
  const fasT=tex(1024,96,(k,w,h)=>{const g4=k.createLinearGradient(0,0,0,h);g4.addColorStop(0,'#e8cc6a');g4.addColorStop(1,'#bf9a35');k.fillStyle=g4;k.fillRect(0,0,w,h);
    k.fillStyle='#f7efdc';k.fillRect(w/2-180,6,360,h-12);   // nền kem sau logo cho dễ đọc trên dải vàng
    if(!nkLogo(k,w/2-165,h/2,330)){lotus(k,w*.36,h*.5,32);k.fillStyle='#5a3418';k.textAlign='left';k.textBaseline='middle';k.font=`600 ${h*.28}px ${FF}`;k.fillText('Nha khoa',w*.36+42,h*.3);k.font=`800 ${h*.42}px ${FF}`;k.fillText('PHƯƠNG THÀNH',w*.36+42,h*.68)}});
  const fasM=new THREE.MeshStandardMaterial({map:fasT,metalness:.3,roughness:.45});
  mesh(new THREE.BoxGeometry(KW+.8,1.1,KD+.8),[fasM,gold,gold,gold,gold,gold],0,KH+.75,0,P);                    // dải biển vàng (+x = mặt đông có tên)
  colliders.push({x:X(kx),z:Z(ky),hw:KW/2+1.2,hd:KD/2+.5,r:0});
  lbl('Nha khoa Phương Thành',X(kx),KH+5,Z(ky),1);reg('Nha khoa Phương Thành',P,X(kx),Z(ky),KH);
  lbl('Cổng Nha khoa',X(gx),PH+5,Z(925),.95);reg('Cổng Nha khoa',G,X(gx),Z(925),PH,'cong');
}
// nhà để xe + vòng xuyến rùa
[[1060,345,'Nhà để xe 1'],[1715,470,'Nhà để xe 2'],[772,730,'Nhà để xe 3']].forEach(([x,y,t])=>{
  mesh(new THREE.CylinderGeometry(8,8,.3,28),MC(0x1a1a1d),X(x),.2,Z(y),scene,false);
  box(4,2.2,3,X(x),1.3,Z(y),0xf3f3f0);box(4.6,.5,3.6,X(x),2.7,Z(y),0xc2362c);lbl(t,X(x),7,Z(y),.95);reg(t,null,X(x),Z(y),3,'cong')});
// HỒ CON RÙA – dựng lại theo bộ ảnh tham chiếu: hồ tròn, viền đá granite sẫm + dải sỏi vàng, vòng nước xanh rêu,
// lối đi lát đá sẫm dẫn vào bệ giữa, tượng rùa xanh đồng đội bia đá sa thạch có logo, tượng rồng men xanh phun nước vào giữa.
// ===== HỒ CON RÙA – chuyển từ gói Ho_Con_Rua_DThU_ThreeJS (pond.js, turtle.js, dragon.js; số liệu ước dựng theo ảnh) =====
// Hồ vành khăn hơi elip, thành ốp đá sẫm + dải sỏi vàng; đảo sỏi giữa có rùa (mai hoa văn đa giác, cổ ngẩng, mắt xanh) đội bia đá:
// mặt trước logo trường, mặt sau BẢNG VÀNG VINH DANH 18 giảng viên; lối vòng quanh đảo + 3 lối hướng tâm chia mặt nước 3 khoang;
// 9 tượng rồng R01–R09 trên bệ mây phun nước vào hồ (tia + giọt chuyển động, vòng gợn). Cả cụm thu nhỏ 5,8/9,1 để giữ đúng chỗ & diện tích cũ.
let POND_Y=null;   // hàm độ cao mặt đất trong Hồ Con Rùa (gán khi dựng hồ)
const TPOND=(()=>{
  const logoImg=LOGO_ALPHA||(CH&&CH.M_logoDThU&&CH.M_logoDThU.material.map&&CH.M_logoDThU.material.map.image);
  const HON=[['Nguyễn Văn Đệ',2013,'Giáo dục học'],['Huỳnh Vĩnh Phúc',2016,'Vật lý'],['Phạm Minh Giản',2018,'Giáo dục học'],['Nguyễn Dương Hoàng',2018,'Giáo dục học'],
    ['Đỗ Minh Hùng',2018,'Ngôn ngữ học'],['Hồ Sỹ Thắng',2018,'Hóa học'],['Trần Quốc Trị',2018,'Hóa học'],['Huỳnh Mộng Tuyền',2018,'Giáo dục học'],
    ['Trần Văn Tấn',2020,'Hóa học'],['Hà Danh Đức',2022,'Sinh học'],['Nguyễn Văn Hùng',2022,'Hóa học'],['Lê Thị Tuyết Trinh',2022,'Giáo dục học'],
    ['Lê Trung Hiếu',2023,'Toán học'],['Lê Minh Cường',2024,'Khoa học giáo dục'],['Phùng Thái Dương',2024,'Khoa học trái đất'],['Nguyễn Văn Dũng',2024,'Toán học'],
    ['Nguyễn Giác Trí',2024,'Kinh tế'],['Hồ Văn Thống',2024,'Khoa học giáo dục']];
  const V3=(a,b,c)=>new THREE.Vector3(a,b,c);
  const mk=(g,geo,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o};
  // gộp các lưới tĩnh cùng vật liệu trong 1 nhóm → ít draw call
  const batch=g=>{g.updateMatrixWorld(true);const inv=g.matrixWorld.clone().invert(),bk=new Map(),rm=[];
    g.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.userData.keep){let a=bk.get(o.material);if(!a)bk.set(o.material,a=[]);a.push(o)}});
    for(const[m,parts]of bk){if(parts.length<2)continue;const gs=parts.map(o=>{let q=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();q=q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld));
        for(const k of Object.keys(q.attributes))if(k!=='position'&&k!=='normal'&&k!=='uv')q.deleteAttribute(k);if(!q.attributes.uv)q.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(q.attributes.position.count*2),2));return q});
      const mg=mergeGeometries(gs,false);gs.forEach(q=>q.dispose());if(mg){mk(g,mg,m);parts.forEach(o=>rm.push(o))}}
    rm.forEach(o=>o.parent.remove(o))};
  // ---------------- tượng rùa + bia (turtle.js; giảm số mặt các khối cầu nhỏ)
  function turtleMonument(){
    const W=2.22,L=2.85;let seed=14673;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    const cv=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
    const noiseT=(size,base,spread)=>{const[c,x]=cv(size);const d=x.createImageData(size,size);for(let i=0;i<d.data.length;i+=4){const n=(random()-.5)*spread;d.data[i]=base[0]+n;d.data[i+1]=base[1]+n;d.data[i+2]=base[2]+n;d.data[i+3]=255}x.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t};
    const rockTex=noiseT(256,[205,210,200],50);rockTex.repeat.set(3,3);const graniteTex=noiseT(256,[186,157,136],62);
    const model=new THREE.Group(),turtle=new THREE.Group(),stele=new THREE.Group();model.add(turtle,stele);
    const stone=new THREE.MeshStandardMaterial({color:0x7d9a58,map:rockTex,roughness:.7}),ridgeMat=new THREE.MeshStandardMaterial({color:0xa9bd78,map:rockTex,roughness:.75}),darkStone=new THREE.MeshStandardMaterial({color:0x5c7444,map:rockTex,roughness:.85});   // đồng xanh rêu như ảnh (vân noise làm tối nên chọn màu nền sáng)
    const sph=new THREE.SphereGeometry(1,14,10),sphBig=new THREE.SphereGeometry(1,28,18);
    const ell=(p,s,m=stone,par=turtle,big=false)=>{const o=mk(par,big?sphBig:sph,m);o.position.set(...p);o.scale.set(...s);return o};
    const tube=(pts,r=.012,m=ridgeMat,par=turtle,closed=false)=>mk(par,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>Array.isArray(p)?V3(...p):p),closed,'centripetal'),Math.max(24,pts.length*2),r,4,closed),m);
    const shellY=(x,z)=>{const r=(x/W)**2+(z/L)**2;return .72+.98*Math.pow(Math.max(0,1-r),.62)+.013*Math.sin(5*x+z)*Math.sin(4*z)};
    {const p=[],uv=[],idx=[],nr=24,nt=96;for(let j=0;j<=nr;j++){const r=Math.max(1e-5,j/nr);for(let i=0;i<=nt;i++){const a=i/nt*Math.PI*2,x=W*r*Math.cos(a),z=L*r*Math.sin(a);p.push(x,shellY(x,z),z);uv.push((x/W+1)/2,(z/L+1)/2)}}
     for(let j=0;j<nr;j++)for(let i=0;i<nt;i++){const a=j*(nt+1)+i,b=a+nt+1;idx.push(a,a+1,b,b,a+1,b+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();mk(turtle,g,stone)}
    ell([0,.69,0],[2.08,.52,2.7],darkStone,turtle,true);
    {const rim=[];for(let i=0;i<96;i++){const a=i/96*Math.PI*2;rim.push([W*Math.cos(a),.735,L*Math.sin(a)])}tube(rim,.048,ridgeMat,turtle,true)}
    // vảy mai: đa giác Voronoi theo elip, 3 vòng gờ đồng tâm mỗi ô
    const sites=[];for(let j=-3;j<=3;j++)for(let i=-2;i<=2;i++){const x=i*.72+(j%2)*.17+(random()-.5)*.22,z=j*.73+(random()-.5)*.2;if((x/W)**2+(z/L)**2<.85)sites.push([x,z])}
    for(let i=0;i<22;i++){const a=i/22*2*Math.PI;sites.push([W*.91*Math.cos(a),L*.91*Math.sin(a)])}
    const boundary=[];for(let i=0;i<80;i++){const a=i/80*2*Math.PI;boundary.push([W*.99*Math.cos(a),L*.99*Math.sin(a)])}
    const clip=(poly,a,b,c)=>{const out=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],dp=a*p[0]+b*p[1]-c,dq=a*q[0]+b*q[1]-c;if(dp<=0)out.push(p);if((dp<=0)!=(dq<=0)){const t=dp/(dp-dq);out.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])])}}return out};
    sites.forEach((s,i)=>{let poly=boundary.map(p=>[...p]);sites.forEach((t,k)=>{if(k!==i)poly=clip(poly,2*(t[0]-s[0]),2*(t[1]-s[1]),t[0]**2+t[1]**2-s[0]**2-s[1]**2)});if(poly.length<3)return;
      const c=poly.reduce((v,p)=>[v[0]+p[0]/poly.length,v[1]+p[1]/poly.length],[0,0]);
      for(let ring=0;ring<3;ring++){const sc=.92-ring*.22;tube(poly.map(p=>{const x=c[0]+(p[0]-c[0])*sc,z=c[1]+(p[1]-c[1])*sc;return[x,shellY(x,z)+.018+ring*.007,z]}),.013,ring%2?stone:ridgeMat,turtle,true)}
      ell([c[0],shellY(...c)+.018,c[1]],[.16,.045,.19],ridgeMat)});
    for(const side of[-1,1])for(const front of[-1,1]){const z=front===1?1.9:-1.75,x=side*1.86;const limb=ell([x,.47,z],[.6,.43,.72]);limb.rotation.y=-side*front*.35;ell([x+side*.27,.28,z+front*.23],[.61,.27,.52]);
      for(let t=0;t<4;t++)ell([x+side*.28+(t-1.5)*.2,.2,z+front*.61],[.13,.13,.22],ridgeMat);
      for(let k=0;k<16;k++){const a=random()*Math.PI*2,r=Math.sqrt(random()),sx=x+Math.cos(a)*r*.5,sz=z+Math.sin(a)*r*.6,sy=.48+.35*Math.sqrt(Math.max(0,1-r*r));ell([sx,sy,sz],[.075+random()*.04,.025,.105],random()>.5?stone:ridgeMat)}}
    mk(turtle,new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0,.5,-2.2),V3(.05,.38,-2.8),V3(.16,.3,-3.06)]),16,.09,8,false),stone);
    const neck=new THREE.CatmullRomCurve3([V3(0,.85,2.03),V3(0,1.3,2.59),V3(0,1.95,2.82),V3(0,2.48,3.06)]);
    {const nr=24,ns=16,fr=neck.computeFrenetFrames(nr,false),p=[],uv=[],ix=[];for(let i=0;i<=nr;i++){const t=i/nr,v=neck.getPointAt(t),r=.43-.13*t;for(let j=0;j<=ns;j++){const a=j/ns*Math.PI*2,w=v.clone().addScaledVector(fr.normals[i],r*Math.cos(a)).addScaledVector(fr.binormals[i],r*Math.sin(a));p.push(w.x,w.y,w.z);uv.push(j/ns,t)}}
     for(let i=0;i<nr;i++)for(let j=0;j<ns;j++){const a=i*(ns+1)+j,b=a+ns+1;ix.push(a,b,a+1,b,b+1,a+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();mk(turtle,g,stone)}
    for(let i=0;i<12;i++){const t=.12+i*.065,v=neck.getPointAt(t),r=.43-.13*t,pts=[];for(let j=0;j<=12;j++){const a=Math.PI*.08+j/12*Math.PI*1.8;pts.push([v.x+r*Math.cos(a),v.y+.035*Math.sin(a*2),v.z+r*.77*Math.sin(a)])}tube(pts,.01,darkStone)}
    const head=new THREE.Group();head.position.set(0,2.57,3.12);head.rotation.x=.38;turtle.add(head);
    ell([0,0,0],[.43,.58,.4],stone,head);ell([0,.29,.14],[.34,.31,.33],stone,head);
    for(let row=0;row<5;row++)for(let k=0;k<8;k++){const phi=.25+row/5*2.4,a=k/8*Math.PI*2,p=[.43*Math.sin(phi)*Math.cos(a),.58*Math.cos(phi),.4*Math.sin(phi)*Math.sin(a)];const t=ell(p,[.1,.065,.09],ridgeMat,head);t.lookAt(V3(...p).multiplyScalar(2))}
    const iris=new THREE.MeshStandardMaterial({color:0x9cab59,roughness:.4}),pupil=new THREE.MeshStandardMaterial({color:0x172820,roughness:.26});
    for(const side of[-1,1]){const eye=new THREE.Group();eye.position.set(side*.365,.23,.17);eye.quaternion.setFromUnitVectors(V3(0,0,1),V3(side,.08,.2).normalize());head.add(eye);
      ell([0,0,0],[.15,.12,.065],darkStone,eye);ell([0,0,.045],[.112,.092,.031],iris,eye);ell([0,0,.071],[.053,.067,.012],pupil,eye)}
    // bia đá sa thạch: mặt trước logo trường, mặt sau bảng vàng vinh danh (vẽ canvas 1024 × 1088)
    const SW=3.5,SH=3.72,SB=1.54,SZ=-.22,outline=[[-1.75,0],[1.75,0],[1.75,3.41],[1.68,3.65],[1.4,3.72],[.97,3.67],[.49,3.73],[-.3,3.67],[-1.02,3.48],[-1.48,3.19],[-1.69,2.92]];
    const shape=new THREE.Shape();outline.forEach((p,i)=>i?shape.lineTo(...p):shape.moveTo(...p));shape.closePath();
    const graniteMat=new THREE.MeshStandardMaterial({color:0xbda38e,map:graniteTex,roughness:.93});
    const slab=mk(stele,new THREE.ExtrudeGeometry(shape,{depth:.29,bevelEnabled:true,bevelSize:.028,bevelThickness:.025,bevelSegments:2}),graniteMat,0,SB,SZ-.145);
    mk(stele,new THREE.BoxGeometry(3.49,.23,.55),graniteMat,0,SB-.01,SZ);
    const logo=(ctx,cx,cy,r)=>{if(!logoImg)return;const w0=logoImg.width,h0=logoImg.height,s=2*r/Math.max(w0,h0);ctx.drawImage(logoImg,cx-w0*s/2,cy-h0*s/2,w0*s,h0*s)};
    const face=back=>{const[c,x]=cv(1024,1088);x.scale(.5,.5);const im=x.createImageData(1024,1088);for(let i=0;i<im.data.length;i+=4){const n=(random()-.5)*35;im.data[i]=192+n;im.data[i+1]=165+n;im.data[i+2]=144+n;im.data[i+3]=255}x.putImageData(im,0,0);
      if(!back){logo(x,1024,1085,660);return c}
      logo(x,410,372,140);x.fillStyle='#087fa3';x.textAlign='left';x.font=`600 67px ${FF}`;x.fillText('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',583,360);x.font=`42px ${FF}`;x.fillText('DONG THAP UNIVERSITY',737,424);
      x.strokeStyle='#eee9d9';x.lineWidth=4;for(let k=0;k<3;k++){const a=140+k*20,b=1910-k*20,top=625+k*18,bot=2040-k*18;x.beginPath();x.moveTo(a,top);x.lineTo(370,top);x.quadraticCurveTo(700,top-160,1024,top+5);x.quadraticCurveTo(1370,top-110,1660,top);x.lineTo(b,top);x.lineTo(b,bot);x.lineTo(1640,bot);x.quadraticCurveTo(1300,bot-120,1024,bot+5);x.quadraticCurveTo(700,bot-110,370,bot);x.lineTo(a,bot);x.closePath();x.stroke()}
      x.fillStyle='#9c211f';x.textAlign='center';x.font=`bold 44px ${FF}`;x.fillText('BẢNG VÀNG VINH DANH',610,699);x.font=`bold 24px ${FF}`;x.fillText('GIẢNG VIÊN ĐƯỢC BỔ NHIỆM CHỨC DANH GIÁO SƯ, PHÓ GIÁO SƯ',610,743,780);
      x.textAlign='left';x.font=`bold 27px ${FF}`;x.fillText('STT',215,816);x.fillText('Họ và Tên',410,816);x.fillText('Ngành',847,816);x.textAlign='center';x.font=`bold 23px ${FF}`;x.fillText('Năm',765,796);x.fillText('bổ nhiệm',765,831);x.textAlign='left';
      x.font=`27px ${FF}`;HON.forEach((p,i)=>{const y=887+i*48;x.fillText(String(i+1),219,y);x.fillText('PGS.TS. '+p[0],277,y,421);x.fillText(String(p[1]),729,y);x.fillText(p[2],830,y,172)});return c};
    for(const back of[false,true]){const g=new THREE.ShapeGeometry(shape,16),a=g.attributes.position,uv=[];for(let i=0;i<a.count;i++)uv.push((a.getX(i)+SW/2)/SW,a.getY(i)/SH);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      const t=new THREE.CanvasTexture(face(back));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;if(back){t.wrapS=THREE.RepeatWrapping;t.repeat.x=-1;t.offset.x=1}
      const m=mk(stele,g,new THREE.MeshStandardMaterial({map:t,roughness:.96,side:back?THREE.BackSide:THREE.FrontSide}),0,SB,SZ+(back?-.173:.173));m.userData.keep=1}
    // đảo sỏi
    const base=mk(model,new THREE.CylinderGeometry(3.45,3.52,.16,72),new THREE.MeshStandardMaterial({color:0xb7ad97,roughness:1}),0,.05,0);base.scale.z=1.09;
    const NP=900,peb=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:0xcac0aa,roughness:1}),NP),d=new THREE.Object3D(),col=new THREE.Color();peb.receiveShadow=true;model.add(peb);
    for(let i=0;i<NP;i++){const a=random()*Math.PI*2,r=Math.sqrt(random())*3.43;d.position.set(Math.cos(a)*r,.13+random()*.035,Math.sin(a)*r*1.09);d.rotation.set(random()*3,random()*6,random()*3);d.scale.set(.055+random()*.07,.035+random()*.035,.065+random()*.08);d.updateMatrix();peb.setMatrixAt(i,d.matrix);col.setHSL(.10+random()*.03,.08+random()*.12,.43+random()*.24);peb.setColorAt(i,col)}
    batch(turtle);batch(stele);return model}
  // ---------------- tượng rồng R01–R09 (dragon.js)
  const DM={blue:new THREE.MeshStandardMaterial({color:'#7fbbd1',roughness:.46,metalness:.06}),white:new THREE.MeshStandardMaterial({color:'#ecf3e9',roughness:.55}),scale:new THREE.MeshStandardMaterial({color:'#c8e3e8',roughness:.52}),dark:new THREE.MeshStandardMaterial({color:'#243e4a',roughness:.55}),eye:new THREE.MeshStandardMaterial({color:'#c4a654',roughness:.35}),black:new THREE.MeshStandardMaterial({color:'#111d24',roughness:.32}),base:new THREE.MeshStandardMaterial({color:'#d9d8bd',roughness:.85})};
  function dragon(index){const root=new THREE.Group(),dsph=new THREE.SphereGeometry(1,12,8);
    const ell=(g,p,s,m=DM.blue)=>{const o=mk(g,dsph,m,...p);o.scale.set(...s);return o};
    const curve=(g,ps,r,m=DM.white)=>mk(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps.map(v=>V3(...v))),Math.max(12,ps.length*5),r,6,false),m);
    const coneB=(g,a,b,r,m=DM.white)=>{const p=V3(...a),q=V3(...b),dd=q.clone().sub(p),o=mk(g,new THREE.ConeGeometry(r,dd.length(),6),m);o.position.copy(p.add(q).multiplyScalar(.5));o.quaternion.setFromUnitVectors(V3(0,1,0),dd.normalize());return o};
    const kind=[0,1,2,1,0,1,0,1,2][index],variant=Math.floor(index/3)+(index%3)*.15,headY=kind===1?1.52+variant*.035:1.85-variant*.045;
    mk(root,new THREE.CylinderGeometry(.72,.76,.14,32),DM.base,0,.07,-.25);
    const head=new THREE.Group();head.position.set(0,headY,.43);head.rotation.y=(variant-1)*.08;root.add(head);
    ell(head,[0,0,0],[.22,.22,.29]);ell(head,[0,.015,.24],[.2,.13,.26],DM.white);ell(head,[0,-.17,.25],[.17,.045,.24],DM.white);ell(head,[0,-.075,.414],[.155,.085,.034],DM.dark);
    const lip=mk(head,new THREE.TorusGeometry(.098,.02,6,18),DM.blue,0,-.072,.448);lip.scale.x=1.4;lip.scale.y=.75;
    const nozzle=new THREE.Object3D();nozzle.position.set(0,-.071,.473);head.add(nozzle);
    for(const side of[-1,1]){ell(head,[side*.189,.11,.13],[.092,.085,.053],DM.white);ell(head,[side*.207,.115,.162],[.052,.057,.026],DM.eye);ell(head,[side*.21,.113,.182],[.025,.04,.013],DM.black);
      curve(head,[[side*.12,.17,.24],[side*.2,.22,.15],[side*.25,.2,.02]],.032,DM.blue);ell(head,[side*.1,.1,.36],[.044,.029,.034],DM.dark);
      curve(head,[[side*.13,.19,-.1],[side*.21,.42,-.19],[side*.24,.63,-.32],[side*.21,.73,-.43]],.031);curve(head,[[side*.21,.43,-.2],[side*.39,.56,-.24],[side*.41,.67,-.3]],.022);
      curve(head,[[side*.17,-.01,.28],[side*.4,-.04,.41],[side*.55,.04,.34],[side*.53,.16,.24],[side*.43,.19,.28]],.012);
      for(let k=0;k<4;k++)coneB(head,[side*.17,.07-k*.07,-.11],[side*(.36+k*.025),.16-k*.065,-.42-k*.04],.075-k*.008)}
    for(let k=0;k<5;k++)coneB(head,[0,.13,-.22-k*.015],[0,.23+k*.05,-.47-k*.075],.1-k*.013);
    let pts;if(kind===0)pts=[[0,headY-.13,.35],[-.07,1.32,.19],[-.3,.87,.02],[-.47,.47,-.37],[0,.39,-.66],[.49,.64,-.43],[.34,.8,-.1],[-.06,.55,-.12],[-.15,.29,-.42],[.22,.28,-.79],[.52,.52,-.94],[.38,.93,-1.02]];
    else if(kind===1)pts=[[0,headY-.13,.35],[-.3,1.03,.12],[-.76,.66,-.16],[-.65,.35,-.47],[-.14,.4,-.55],[.24,.82,-.53],[.59,.88,-.67],[.86,.56,-.83],[1.03,.31,-1.03],[1.2,.49,-1.2],[1.12,.88,-1.27]];
    else pts=[[0,headY-.13,.34],[-.12,1.26,.21],[-.37,.86,.03],[-.38,.48,-.32],[.08,.34,-.62],[.57,.52,-.5],[.6,.83,-.16],[.25,1.02,-.06],[-.08,.78,-.28],[.06,.52,-.55],[.51,.42,-.88],[.81,.65,-.99],[.73,1.03,-1.03]];
    pts=pts.map(([x,y,z],i)=>[x*(1+(variant-1)*.09),i===0?y:y*(1+(variant-1)*.035),z+(variant-1)*.035*Math.sin(i)]);
    const path=new THREE.CatmullRomCurve3(pts.map(p=>V3(...p))),N=72,K=10,fr=path.computeFrenetFrames(N,false),P=[],UV=[],IX=[];
    const rad=t=>t<.64?.13+.045*Math.sin(t/.64*Math.PI):.16*Math.pow((1-t)/.36,.7)+.007;
    for(let i=0;i<=N;i++){const t=i/N,p=path.getPointAt(t),r=rad(t);for(let j=0;j<=K;j++){const a=j/K*Math.PI*2,v=p.clone().addScaledVector(fr.normals[i],r*Math.cos(a)).addScaledVector(fr.binormals[i],r*Math.sin(a));P.push(v.x,v.y,v.z);UV.push(j/K,t*7)}}
    for(let i=0;i<N;i++)for(let j=0;j<K;j++){const a=i*(K+1)+j,b=a+K+1;IX.push(a,a+1,b,b,a+1,b+1)}
    const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));bg.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));bg.setIndex(IX);bg.computeVertexNormals();mk(root,bg,DM.blue);
    const sd=[];for(let i=1;i<64;i+=2){const t=i/N,p=path.getPointAt(t),r=rad(t);for(let j=0;j<8;j++){const a=(j+(i%4?0:.5))/8*Math.PI*2,n=fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i],Math.sin(a)),tg=fr.tangents[i],vx=new THREE.Vector3().crossVectors(n,tg).normalize(),q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(vx,n,tg));sd.push(new THREE.Matrix4().compose(p.clone().addScaledVector(n,r*.99),q,V3(.045,.012,.066)))}}
    const sc=new THREE.InstancedMesh(new THREE.SphereGeometry(1,5,3),DM.scale,sd.length);sd.forEach((m,i)=>sc.setMatrixAt(i,m));root.add(sc);
    for(let i=6;i<68;i+=5){const t=i/N,p=path.getPointAt(t),r=rad(t),dir=V3(0,1,-.3).addScaledVector(fr.tangents[i],-fr.tangents[i].dot(V3(0,1,-.3))).normalize(),a=p.clone().addScaledVector(dir,r*.92),b=a.clone().addScaledVector(dir,.12*(1-t)+.035);coneB(root,a.toArray(),b.toArray(),.053*(1-t)+.015)}
    for(const t of[.32,.58])for(const side of[-1,1]){const p=path.getPointAt(t),b=p.clone().add(V3(side*.24,-.12,.1)),c=V3(p.x+side*.39,.27,p.z+.21);curve(root,[p.toArray(),b.toArray(),c.toArray()],.065,DM.blue);ell(root,c.toArray(),[.12,.065,.15]);for(let f=0;f<4;f++)ell(root,c.clone().add(V3((f-1.5)*.052,-.014,.14)).toArray(),[.031,.031,.07],DM.white)}
    for(let i=0;i<6;i++){const a=i/6*Math.PI*2,x=Math.sin(a)*.48,z=-.25+Math.cos(a)*.47;ell(root,[x,.18,z],[.26,.14,.23],DM.white);const tor=mk(root,new THREE.TorusGeometry(.13,.031,5,14,Math.PI*1.6),DM.scale,x,.27,z+.07);tor.rotation.x=-.2}
    const end=path.getPointAt(1);for(const side of[-1,0,1])coneB(root,end.toArray(),end.clone().add(V3(side*.12,.18,-.08)).toArray(),.045);
    batch(root);return{root,nozzle}}
  // ---------------- hồ (pond.js)
  const C={outerRadius:9.1,waterLevel:.3,ovalScale:1.07,dragonRadius:7,monumentY:.64};
  let seed=48584;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const tex=(w,h,paint)=>{const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t};
  const tilesT=tex(256,256,(c,w,h)=>{c.fillStyle='#4c5559';c.fillRect(0,0,w,h);for(let i=0;i<6000;i++){const v=rnd()<.5?255:0;c.fillStyle=`rgba(${v},${v},${v},.12)`;c.fillRect(rnd()*w,rnd()*h,1.3,1.3)}c.strokeStyle='#89908d';c.lineWidth=2;for(let x=0;x<=256;x+=64){c.beginPath();c.moveTo(x,0);c.lineTo(x,256);c.stroke();c.beginPath();c.moveTo(0,x);c.lineTo(256,x);c.stroke()}});
  const waterT=tex(256,256,(c,w,h)=>{c.fillStyle='#71895e';c.fillRect(0,0,w,h);for(let i=0;i<60;i++){const x=rnd()*w,y=rnd()*h;c.strokeStyle=`rgba(190,222,177,${rnd()*.17+.04})`;c.lineWidth=.7;c.beginPath();c.ellipse(x,y,6+rnd()*20,2+rnd()*5,rnd()*Math.PI,0,Math.PI*2);c.stroke()}});waterT.repeat.set(2.2,2.2);
  const mm=(color,p={})=>new THREE.MeshStandardMaterial({color,roughness:.8,...p});
  const tile=mm('#ffffff',{map:tilesT,roughness:.44,metalness:.08}),wallMat=mm('#343d40',{map:tilesT}),floorMat=mm('#4f6249'),pebbleMat=mm('#d3c5a0'),
    waterMat=mm('#ffffff',{map:waterT,transparent:true,opacity:.8,metalness:.14,roughness:.25,depthWrite:false}),streamMat=mm('#c1eff5',{transparent:true,opacity:.67,roughness:.17,depthWrite:false}),rippleMat=mm('#c3ddd0',{transparent:true,opacity:.43,depthWrite:false});
  const root=new THREE.Group(),basin=new THREE.Group(),jets=new THREE.Group();root.add(basin,jets);
  const annulus=(inner,outer,start,len,seg)=>{const pos=[],uv=[],idx=[];for(let i=0;i<=seg;i++){const a=start+i/seg*len;for(const r of[inner,outer]){const x=Math.sin(a)*r,z=Math.cos(a)*r*C.ovalScale;pos.push(x,0,z);uv.push(x/3,z/3)}}for(let i=0;i<seg;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g};
  const ringS=(inner,outer,y,h,m)=>{const s=new THREE.Shape();s.absarc(0,0,outer,0,Math.PI*2,false);const hole=new THREE.Path();hole.absarc(0,0,inner,0,Math.PI*2,true);s.holes.push(hole);const o=mk(basin,new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:72}),m,0,y,0);o.rotation.x=-Math.PI/2;o.scale.y=C.ovalScale;return o};
  {const f=mk(basin,new THREE.CylinderGeometry(9.1,9.1,.18,96),floorMat,0,.03,0);f.scale.z=C.ovalScale}
  ringS(8.55,9.1,.1,.43,wallMat);ringS(8.67,9.01,.535,.025,pebbleMat);ringS(9.01,9.1,.535,.035,tile);ringS(8.55,8.67,.535,.035,tile);
  {const s=mk(basin,new THREE.CylinderGeometry(3.62,3.65,.54,96),wallMat,0,.3,0);s.scale.z=C.ovalScale}
  ringS(3.62,4.7,.18,.39,tile);
  const SPA=[0,Math.PI*2/3,Math.PI*4/3],half=.105;
  for(let i=0;i<3;i++){const a=SPA[i],pp=[];for(let j=0;j<=12;j++){const t=a-half+j/12*half*2;pp.push([Math.sin(t)*9.09,-Math.cos(t)*9.09*C.ovalScale])}for(let j=12;j>=0;j--){const t=a-half+j/12*half*2;pp.push([Math.sin(t)*4.67,-Math.cos(t)*4.67*C.ovalScale])}
    const s=new THREE.Shape();pp.forEach((p,j)=>j?s.lineTo(...p):s.moveTo(...p));s.closePath();const o=mk(basin,new THREE.ExtrudeGeometry(s,{depth:.404,bevelEnabled:false}),tile,0,.17,0);o.rotation.x=-Math.PI/2}
  const waters=[];for(let i=0;i<3;i++){const a=SPA[i]+half,b=SPA[i]+Math.PI*2/3-half,o=mk(root,annulus(4.7,8.55,a,b-a,72),waterMat,0,C.waterLevel,0);o.castShadow=false;o.renderOrder=1;waters.push(o)}
  {const peb=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),pebbleMat,1200),t=new THREE.Object3D(),col=new THREE.Color();basin.add(peb);
   for(let i=0;i<1200;i++){let a,r;do{a=rnd()*Math.PI*2;r=8.71+rnd()*.25}while(SPA.some(v=>Math.abs(Math.atan2(Math.sin(a-v),Math.cos(a-v)))<half));t.position.set(Math.sin(a)*r,.575+rnd()*.018,Math.cos(a)*r*C.ovalScale);t.rotation.set(rnd()*3,rnd()*6,rnd()*3);t.scale.set(.026+rnd()*.032,.018+rnd()*.024,.03+rnd()*.03);t.updateMatrix();peb.setMatrixAt(i,t.matrix);col.setHSL(.10+rnd()*.045,.14+rnd()*.25,.46+rnd()*.21);peb.setColorAt(i,col)}}
  batch(basin);
  const mon=turtleMonument();mon.position.y=C.monumentY;root.add(mon);
  const DA=[25,60,95,145,180,215,265,300,335].map(v=>v*Math.PI/180),drs=[];
  for(let i=0;i<9;i++){const a=DA[i],d=dragon(i);d.root.position.set(Math.sin(a)*C.dragonRadius,.34,Math.cos(a)*C.dragonRadius*C.ovalScale);d.root.rotation.y=a+Math.PI;root.add(d.root);d.angle=a;drs.push(d)}
  root.updateMatrixWorld(true);const rinv=root.matrixWorld.clone().invert(),jc=[],rip=[];
  for(let i=0;i<9;i++){const d=drs[i],a=d.angle,st=d.nozzle.getWorldPosition(new THREE.Vector3()).applyMatrix4(rinv),im=V3(Math.sin(a)*5.14,C.waterLevel+.015,Math.cos(a)*5.14*C.ovalScale),dir=im.clone().sub(st);dir.y=0;
    const path=new THREE.CatmullRomCurve3([st,st.clone().addScaledVector(dir,.25).add(V3(0,-.11,0)),st.clone().lerp(im,.67).add(V3(0,.34,0)),im]);
    const j=mk(jets,new THREE.TubeGeometry(path,20,.014,5,false),streamMat);j.castShadow=false;j.renderOrder=3;jc.push(path);
    for(let r=0;r<3;r++){const o=mk(jets,new THREE.TorusGeometry(.15,.007,4,24),rippleMat,im.x,C.waterLevel+.018+r*.001,im.z);o.rotation.x=-Math.PI/2;o.castShadow=false;o.renderOrder=3;rip.push({m:o,off:r/3+i*.07})}}
  const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(.022,5,4),streamMat,9*18),tmp=new THREE.Object3D();drops.castShadow=false;drops.renderOrder=4;jets.add(drops);
  let last=-1;
  function update(time){if(time-last<1/30)return;last=time;   // ~30 lần/giây như gói gốc
    for(const o of waters){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i);a.setY(i,.004*Math.sin(x*3.2+z*2.3-time*2.2)+.002*Math.cos(z*5-time*1.1))}a.needsUpdate=true}
    for(let i=0;i<9;i++)for(let p=0;p<18;p++){const t=(p/18+time*.65+i*.037)%1;tmp.position.copy(jc[i].getPointAt(t));tmp.scale.setScalar(.8+.35*Math.sin(t*Math.PI));tmp.updateMatrix();drops.setMatrixAt(i*18+p,tmp.matrix)}drops.instanceMatrix.needsUpdate=true;
    for(const{m,off}of rip)m.scale.setScalar(.45+((time*.64+off)%1)*2.6)}
  update(0);
  // đặt vào sơ đồ: thu nhỏ vừa bán kính cũ 5,8 m; mặt rùa + bia hướng về Nhà Khát Vọng (H3), lệch phải 15° như trước
  const fx=X(1450),fz=Z(503),PS=5.8/9.1,RY=Math.atan2(X(1542)-fx,Z(380)-fz)-15*R;root.position.set(fx,0,fz);root.scale.setScalar(PS);root.rotation.y=RY;scene.add(root);
  // đi lên được: chỉ chặn MẶT NƯỚC (3 khoang) và thân rùa; lối hướng tâm, lối vòng quanh đảo, viền hồ và đảo sỏi đều đi được
  const cr=Math.cos(RY),sr=Math.sin(RY),W2=(lx,lz)=>({x:fx+(lx*cr+lz*sr)*PS,z:fz+(-lx*sr+lz*cr)*PS});
  const addBox=(lx,lz,dirLx,dirLz,hw,hd)=>{const c=W2(lx,lz),dx=dirLx*cr+dirLz*sr,dz=-dirLx*sr+dirLz*cr;colliders.push({x:c.x,z:c.z,hw,hd,r:-Math.atan2(dz,dx)})};
  const RM=(4.7+8.55)/2,STEP=.16,INSET=.07;
  for(let i=0;i<3;i++){const a0=SPA[i]+half+INSET,a1=SPA[i]+Math.PI*2/3-half-INSET,n=Math.ceil((a1-a0)/STEP);
    for(let k=0;k<n;k++){const ac=a0+(k+.5)*(a1-a0)/n;addBox(Math.sin(ac)*RM,Math.cos(ac)*RM*C.ovalScale,Math.sin(ac),Math.cos(ac),(8.55-4.7)/2*PS-.12,RM*Math.sin((a1-a0)/n/2)*PS*1.15)}}
  addBox(0,.2,1,0,(2.22+.25)*PS,(3.1+.2)*PS);                                                     // thân rùa (đầu/cổ hướng +z)
  // độ cao mặt đất trong hồ cho người/xe: đảo sỏi, lối đi + viền (thay cho dò tia – khối gộp cao quá ngưỡng của groundY)
  POND_Y=(x,z)=>{const dx=(x-fx)/PS,dz=(z-fz)/PS,lx=dx*cr-dz*sr,lz=dx*sr+dz*cr,r=Math.hypot(lx,lz/C.ovalScale);
    if(r>9.1)return null;return r<3.55?(C.monumentY+.15)*PS:.575*PS};
  lbl('Hồ Con Rùa',fx,5.6,fz,.95);reg('Hồ Con Rùa',root,fx,fz,3,'bieu');
  return{root,update}})();
// vườn có viền trắng
{const gx=1813,gy=626,gw=172,gh=121,ga=-53;flat(gx,gy,gw,gh,ga,0x93c46a,.07); // vườn: hình chữ nhật xoay, viền trắng như sơ đồ
 const c=Math.cos(ga*R),s=Math.sin(ga*R);[[0,gh/2,gw,5],[0,-gh/2,gw,5],[gw/2,0,5,gh],[-gw/2,0,5,gh]].forEach(([u,v,w,h])=>flat(gx+u*c-v*s,gy+u*s+v*c,w,h,ga,0xf2f2ee,.09))}

// cây
const T=[[630,390],[672,388],[420,545],[490,545],[275,665],[275,715],[275,760],[1023,520],[1070,520],[1170,725],[1210,750],[1280,715],[1420,750],[1425,818],[1590,725],[1635,708],[1040,265],[1085,245],[1127,223],[1525,258],[650,822],[690,822],[880,828],[570,840],[1820,572],[1865,608],[1778,628],[1805,668],[1810,700]];
for(let px=30;px<2030;px+=52){const gap=[[605,60],[975,60],[1262,100],[1655,60]].some(([c,r])=>Math.abs(px-c)<r);if(!gap)T.push([px,912])}
T.push([1180,560],[1230,585],[1300,592],[1335,562],[1520,545],[1545,600],[1580,490],[1605,470],[1500,612],[1410,612],[1380,640],[1560,560],[1440,590]);for(let i=T.length-1;i>=0;i--){const q=T[i];if((q[0]>=10&&q[0]<=2038&&Math.abs(Z(q[1])-Z(60))<5)||blocked(X(q[0]),Z(q[1]),2.4)||inField(X(q[0]),Z(q[1]))||nearAvenue(q[0],q[1]))T.splice(i,1)} // bỏ cây đè công trình + cây trong hành lang đại lộ Cổng A
function nearAvenue(x,y){const ax=1262,ay=830,bx=1480,by=545,dx=bx-ax,dy=by-ay,t=Math.max(-.15,Math.min(1.05,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));return Math.hypot(x-(ax+dx*t),y-(ay+dy*t))<75} // đại lộ Cổng A → Khát Vọng (±75 px ≈ 20 m)
// Campus trees: several instanced foliage clusters make an irregular crown while
// keeping the same placement and low draw-call cost as the original trees.
const nT=T.length,tr=new THREE.InstancedMesh(new THREE.CylinderGeometry(.21,.36,3.4,9),MC(0x66503a),nT),
      crownMaterial=M(0xffffff,{roughness:1}), crownGeometry=new THREE.IcosahedronGeometry(1,MOBILE?1:2),
      cr=new THREE.InstancedMesh(crownGeometry,crownMaterial,nT*4),dm=new THREE.Object3D();
tr.castShadow=cr.castShadow=true;cr.receiveShadow=true;
const foliageLobes=[[-.85,4.35,-.3,1.55],[.9,4.3,.2,1.65],[0,5.35,0,1.8],[.1,4.15,.9,1.45]];
const palmsAt=[];let crownCount=0;
T.forEach(([px,py],i)=>{const s=.9+((i*37)%10)/16;dm.position.set(X(px),1.7*s,Z(py));dm.rotation.set(0,0,0);dm.scale.setScalar(s);dm.updateMatrix();tr.setMatrixAt(i,dm.matrix);
 if(i%7===2&&!nearAvenue(px,py)){
   dm.position.y=2.55*s;dm.scale.set(.76*s,1.5*s,.76*s);dm.updateMatrix();tr.setMatrixAt(i,dm.matrix);
   dm.position.y=5.02*s;dm.scale.setScalar(s);dm.rotation.y=i;dm.updateMatrix();palmsAt.push(dm.matrix.clone());return;
 }
 const fl=(i*29)%17;const color=fl===3?new THREE.Color(0x8d70a6):fl===8?new THREE.Color(0xb85839):fl===12?new THREE.Color(0xb7a547):new THREE.Color().setHSL(.28+((i*13)%10)/120,.51,.32+((i*7)%10)/75);
 const turn=(i*2.399)%(Math.PI*2),co=Math.cos(turn),si=Math.sin(turn);
 foliageLobes.forEach(([x,y,z,r],j)=>{dm.position.set(X(px)+(x*co-z*si)*s,y*s,Z(py)+(x*si+z*co)*s);dm.rotation.set(0,turn+j*.9,0);dm.scale.set(r*s,r*s*(.76+(i%3)*.06),r*s);dm.updateMatrix();const q=crownCount++;cr.setMatrixAt(q,dm.matrix);cr.setColorAt(q,color.clone().multiplyScalar(.87+j*.055))})});
cr.count=crownCount;
const tropical=palms(THREE,palmsAt);
scene.add(tr,cr,tropical);
const stepWind=breeze(crownMaterial),stepPalms=breeze(tropical.material);
pond(waterMat,scene.fog);
// đại lộ Cổng A -> Khát Vọng: đã bỏ hàng dừa/cau vua và chậu cây cắt tròn theo yêu cầu; giữ hàng cây bách tháp dọc hàng rào
{const d=new THREE.Object3D();
 const C=[];for(let x=1345;x<1640;x+=17)C.push([x,903]);for(let x=700;x<960;x+=19)C.push([x,903]);
 const okc=C.filter(([x,y])=>!blocked(X(x),Z(y),1)),cy=new THREE.InstancedMesh(new THREE.ConeGeometry(1.1,9,9),M(0x2e6b2f,{roughness:1}),okc.length);
 okc.forEach(([x,y],i)=>{const s=.85+((i*31)%7)/18;d.position.set(X(x),4.5*s,Z(y));d.scale.set(s,s,s);d.updateMatrix();cy.setMatrixAt(i,d.matrix)});cy.castShadow=true;scene.add(cy)}
let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
const FT=[];while(FT.length<2600){const x=-950+rnd()*1900,z=-950+rnd()*1150;if(x>-290&&x<290&&z>Z(60)-9&&z<130)continue;FT.push([x,z])}
const fr=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(3,1),M(0x4ba63d,{roughness:1}),FT.length),ftr=new THREE.InstancedMesh(new THREE.CylinderGeometry(.3,.4,3,5),MC(0x5a3d26),FT.length);
FT.forEach(([x,z],i)=>{const sc=1.1+rnd()*1.2;dm.position.set(x,1.5*sc,z);dm.scale.setScalar(sc);dm.updateMatrix();ftr.setMatrixAt(i,dm.matrix);
  dm.position.y=4.8*sc;dm.updateMatrix();fr.setMatrixAt(i,dm.matrix);fr.setColorAt(i,new THREE.Color().setHSL(.26+rnd()*.07,.58,.27+rnd()*.12))});
scene.add(fr,ftr);
for(let i=0;i<80;i++){const x=-560+rnd()*1120,z=-560+rnd()*700;if(Math.abs(x)<300&&z>-145&&z<135)continue;const hh=new THREE.Group();hh.position.set(x,0,z);hh.rotation.y=rnd()*3;scene.add(hh);
  box(8+rnd()*5,3.2,6+rnd()*3,0,1.6,0,0xe9e6dd,hh);box(10,.6,8,0,3.5,0,[0xc9503a,0xb8bec4,0x8a4a3a][i%3],hh)}

// điều khiển
const V={over:[[0,330,330],[0,0,-5]],kv:[[68,32,-33],[130,20,-58]],gate:[[60,16,134],[62,11,82]],top:[[0,560,60],[0,0,-5]],photo:[[62,75,24],[118,16,-66]],pitch:[[118,32,-136],[60,3,-55]]};
camera.position.set(...V.over[0]);controls.target.set(...V.over[1]);controls.update();
let tw=null;
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{const[p,t]=V[b.dataset.v];tw={p:new THREE.Vector3(...p),t:new THREE.Vector3(...t)};controls.autoRotate=false;rot.classList.remove('on')});
const rot=document.getElementById('rot');rot.onclick=()=>{controls.autoRotate=!controls.autoRotate;rot.classList.toggle('on',controls.autoRotate)};
document.getElementById('info').onclick=function(){const q=document.getElementById('panel');q.hidden=!q.hidden;this.classList.toggle('on',!q.hidden)};
const lb=document.getElementById('lb');lb.onclick=()=>{labels.visible=!labels.visible;lb.classList.toggle('on',labels.visible)};
// T02: menu Địa điểm và Thêm trên điện thoại (trên máy tính hai nút này bị ẩn)
const placesB=document.getElementById('placesb'),moreB=document.getElementById('moreb');
function setMenu(cls,on){document.body.classList.toggle('menu-'+cls,on);(cls==='places'?placesB:moreB).classList.toggle('on',on)}
placesB.onclick=()=>{setMenu('more',false);setMenu('places',!document.body.classList.contains('menu-places'))};
moreB.onclick=()=>{setMenu('places',false);setMenu('more',!document.body.classList.contains('menu-more'))};
document.querySelectorAll('.btns.places button').forEach(b=>b.addEventListener('click',()=>setMenu('places',false)));
document.querySelectorAll('.btns .more').forEach(b=>b.addEventListener('click',()=>setMenu('more',false)));
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
// ===== Nhân vật điều khiển được, NPC, đèn đường =====
function person(shirt,pants,skin=0xe2b48c,hair=0x1d1b1a,pack=true){
  const p=new THREE.Group();
  const add=(geo,c,x,y,z,par=p)=>{const o=new THREE.Mesh(geo,M(c));o.position.set(x,y,z);o.castShadow=true;par.add(o);return o};
  add(new THREE.BoxGeometry(.5,.7,.28),shirt,0,1.15,0);add(new THREE.SphereGeometry(.14,12,10),skin,0,1.68,0);
  add(new THREE.SphereGeometry(.15,12,8,0,Math.PI*2,0,Math.PI/2),hair,0,1.7,0);
  const lim=(w,h,d,c,x,y)=>{const pv=new THREE.Group();pv.position.set(x,y,0);p.add(pv);add(new THREE.BoxGeometry(w,h,d),c,0,-h/2,0,pv);return pv};
  p.userData={ll:lim(.2,.8,.22,pants,-.13,.8),rl:lim(.2,.8,.22,pants,.13,.8),la:lim(.13,.62,.15,shirt,-.33,1.46),ra:lim(.13,.62,.15,shirt,.33,1.46)};
  if(pack)add(new THREE.BoxGeometry(.4,.5,.2),0x2455a8,0,1.2,-.24);
  return p}
// Sinh viên mặc đồng phục DThU: polo trắng #FFFFFF, cổ/tay/mảng sườn xanh #2356A7, logo ngực trái, dây thẻ xanh + thẻ SV;
// nữ: váy xếp ly đen qua gối, giày búp bê đen, tóc buộc đuôi ngựa; nam: quần tây đen, thắt lưng đen, giày da đen
const UB=0x2356A7,UW=0xf6f7f9,BLK=0x16171a;
const logoPatch=new THREE.MeshBasicMaterial({map:logoTex}),pleat=(()=>{const c=document.createElement('canvas');c.width=128;c.height=8;const k=c.getContext('2d');for(let i=0;i<16;i++){k.fillStyle=i%2?'#1c1d21':'#0d0e10';k.fillRect(i*8,0,8,8)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,roughness:.9})})();
// Áo Khoa Ngoại ngữ (FLF): polo xanh dương, cổ + nẹp + viền tay cam, huy hiệu FLF ngực trái, chữ in trắng "FLF 2022" ngực phải, giày thể thao trắng
const FB=0x1f84d4,FO=0xf47a20;
const flfPatch=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const k=c.getContext('2d');k.fillStyle='#fff';k.beginPath();k.arc(128,128,126,0,7);k.fill();
  k.strokeStyle='#1d4f9c';k.lineWidth=26;k.beginPath();k.arc(128,128,108,0,7);k.stroke();k.fillStyle='#fff';k.font=`700 15px ${FF}`;k.textAlign='center';k.textBaseline='middle';
  const arc=(s,a0,a1,r,flip)=>{for(let i=0;i<s.length;i++){const a=a0+(a1-a0)*i/(s.length-1);k.save();k.translate(128+Math.cos(a)*r,128+Math.sin(a)*r);k.rotate(a+(flip?-Math.PI/2:Math.PI/2));k.fillText(s[i],0,0);k.restore()}};
  arc('FOREIGN LANGUAGES FACULTY',-Math.PI*.92,-Math.PI*.08,108);arc('DONG THAP UNIVERSITY',Math.PI*.85,Math.PI*.15,108,true);
  k.fillStyle='#1d4f9c';k.font=`900 64px ${FF}`;k.fillText('FLF',112,104);k.fillStyle='#d8231a';k.beginPath();k.moveTo(160,70);k.quadraticCurveTo(185,80,176,118);k.lineTo(166,116);k.quadraticCurveTo(172,88,160,70);k.fill();
  k.fillStyle='#1d4f9c';k.fillRect(70,140,40,18);k.fillStyle='#fff';k.font=`700 14px ${FF}`;k.fillText('1982',90,150);k.fillStyle='#1d4f9c';k.font=`700 16px ${FF}`;k.fillText('KHOA',140,150);k.font=`800 26px ${FF}`;k.fillText('NGOẠI NGỮ',128,180);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return new THREE.MeshBasicMaterial({map:t})})();
const flfPrint=(()=>{const c=document.createElement('canvas');c.width=256;c.height=200;const k=c.getContext('2d');k.fillStyle='#fff';
  [[20,20,40,150],[20,20,80,24],[20,80,70,22],[100,20,40,150],[100,146,60,24],[180,20,40,150],[180,20,70,24],[180,80,62,22]].forEach(([x,y,w,h])=>k.fillRect(x,y,w,h));
  k.globalCompositeOperation='destination-out';for(let y=34;y<170;y+=16)k.fillRect(0,y,256,5);k.globalCompositeOperation='source-over';k.font=`700 30px ${FF}`;k.textAlign='right';k.fillText('2022',250,195);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:t,transparent:true})})();
function studentBox(fem,skin=0xe2b48c,hair=0x1d1b1a,pack=false,flf=false){
  const p=new THREE.Group(),add=(geo,c,x,y,z,par=p)=>{const o=new THREE.Mesh(geo,typeof c==='number'?MC(c):c);o.position.set(x,y,z);o.castShadow=true;par.add(o);return o};
  const sw=fem?.42:.5,body=flf?FB:UW,trim=flf?FO:UB;
  add(new THREE.BoxGeometry(sw,.6,.25),body,0,1.18,0);                                  // thân áo
  if(!flf)[-1,1].forEach(s=>add(new THREE.BoxGeometry(.075,.58,.255),UB,s*(sw/2-.03),1.17,0));    // mảng sườn xanh (áo trường)
  add(new THREE.CylinderGeometry(.12,.15,.08,12),trim,0,1.5,0);                          // cổ áo
  add(new THREE.BoxGeometry(.05,.16,.01),flf?FO:UW,0,1.4,.128);                         // nẹp nút
  if(flf){add(new THREE.CircleGeometry(.055,20),flfPatch,.12,1.33,.127);add(new THREE.PlaneGeometry(.13,.1),flfPrint,-.12,1.36,.127)}  // huy hiệu FLF + chữ in
  else{add(new THREE.CircleGeometry(.05,16),logoPatch,.12,1.34,.127);                   // logo ngực trái
  [-1,1].forEach(s=>{const l=add(new THREE.BoxGeometry(.024,.34,.01),UB,s*.055,1.33,.132);l.rotation.z=s*.2});  // dây thẻ
  add(new THREE.BoxGeometry(.075,.1,.012),0xeaf2fb,0,1.12,.134)}                        // thẻ sinh viên
  add(new THREE.SphereGeometry(.135,14,12),skin,0,1.68,0);add(new THREE.CylinderGeometry(.05,.06,.08,8),skin,0,1.55,0);
  add(new THREE.SphereGeometry(.145,14,10,0,Math.PI*2,0,Math.PI/1.8),hair,0,1.71,-.01);
  if(fem){const pt=add(new THREE.CylinderGeometry(.04,.025,.32,8),hair,0,1.55,-.15);pt.rotation.x=.25;
    add(new THREE.CylinderGeometry(.2,.32,.6,16,1,true),pleat,0,.6,0).material.side=THREE.DoubleSide;add(new THREE.CylinderGeometry(.2,.2,.06,14),BLK,0,.9,0)}  // váy xếp ly
  else add(new THREE.BoxGeometry(sw-.02,.06,.255),0x111111,0,.87,0);                    // thắt lưng
  if(pack)add(new THREE.BoxGeometry(.34,.44,.16),0x1f2b45,0,1.2,-.21);
  const pv=(x,y)=>{const g=new THREE.Group();g.position.set(x,y,0);p.add(g);return g};
  const arm=s=>{const g=pv(s*(sw/2+.07),1.45);add(new THREE.BoxGeometry(.14,.22,.16),flf?FB:UB,0,-.1,0,g);if(flf)add(new THREE.BoxGeometry(.145,.045,.165),FO,0,-.2,0,g);add(new THREE.BoxGeometry(.1,.42,.11),skin,0,-.42,0,g);return g};
  const leg=s=>{const g=pv(s*.1,.84);if(fem)add(new THREE.BoxGeometry(.1,.76,.11),skin,0,-.42,0,g);else add(new THREE.BoxGeometry(.19,.8,.21),BLK,0,-.4,0,g);
    if(flf){add(new THREE.BoxGeometry(fem?.12:.17,.1,.29),0xf4f4f2,0,-.79,.04,g);add(new THREE.BoxGeometry(fem?.125:.175,.03,.3),0xdadada,0,-.835,.04,g)}   // giày thể thao trắng
    else add(new THREE.BoxGeometry(fem?.11:.17,.08,.27),0x0c0c0d,0,-.8,.04,g);return g};
  p.userData={ll:leg(-1),rl:leg(1),la:arm(-1),ra:arm(1)};return p}
// legK: nữ mặc váy bước ngắn hơn (≤ ~0,36 rad) để đùi không xuyên qua váy
const limbs=(p,s)=>{const k=p.userData.legK||1,f=u=>{u.ll.rotation.x=s*k;u.rl.rotation.x=-s*k;u.la.rotation.x=-s;u.ra.rotation.x=s};f(p.userData);if(p.userData.lo)f(p.userData.lo)};
// ===== Sinh viên dựng trong Blender: bộ phận rời (thân, tay, chân có tâm xoay ở vai/hông), đổi màu theo đồng phục =====
// Mỗi bộ phận gộp mọi vật liệu thành 1 lưới tô màu theo đỉnh (vertex color) → ~8 draw call/nhân vật thay vì ~30.
// Lưới gộp được dùng chung theo tổ hợp (giới tính × đồng phục × màu da × màu tóc).
const CHG={},CHMAT=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72});
function bakedGeo(name,pal,key){const k=name+'|'+key;if(CHG[k])return CHG[k];const src=CH[name],geos=[];src.updateMatrixWorld(true);
  const inv=src.matrixWorld.clone().invert(),col=new THREE.Color();
  src.traverse(m=>{if(!m.isMesh)return;const g=m.geometry.clone();g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld));
    for(const a of Object.keys(g.attributes))if(a!=='position'&&a!=='normal')g.deleteAttribute(a);
    const h=pal[m.material.name];if(h!==undefined)col.setHex(h);else col.copy(m.material.color);
    const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++){c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b}
    g.setAttribute('color',new THREE.BufferAttribute(c,3));geos.push(g)});
  const out=mergeGeometries(geos,false);geos.forEach(g=>g.dispose());return CHG[k]=out}
const chPal=(flf,skin,hair)=>({Skin:skin,Hair:hair,Shirt:flf?FB:UW,Side:flf?FB:UB,Collar:flf?FO:UB,Placket:flf?FO:UW,SleeveMain:flf?FB:UB,Cuff:flf?FO:UB,
    Shoe:0xf4f4f2,Sole:0xdadada,P_Vai_may_quan_tay:0x18253b});
function chPart(p,P,n,pal,key){const s=CH[P+n];let o;
  if(!s){o=new THREE.Group();o.userData.cn=n;p.add(o);return o}                                 // mẫu không có bộ phận này (vd. dây thẻ ở mẫu nhân vật chính)
  if(/logo/.test(n)){o=s.clone(true);o.traverse(m=>{if(m.isMesh)m.castShadow=false})}         // logo: giữ ảnh texture
  else if(n==='face'){o=s.clone(true);o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.material.roughness=.6;m.material.metalness=0}})}   // đầu: texture mặt nướng từ ảnh
  else{o=new THREE.Group();o.position.copy(s.position);o.quaternion.copy(s.quaternion);const m=new THREE.Mesh(bakedGeo(P+n,pal,key),CHMAT);m.castShadow=true;o.add(m)}
  o.userData.cn=n;p.add(o);return o}
function flfPrintMesh(p,P,fem){const a=CH[P+'logoR'],o=new THREE.Mesh(new THREE.PlaneGeometry(fem?.1:.12,fem?.078:.093),flfPrint);o.position.copy(a.position);o.quaternion.copy(a.quaternion);o.userData.cn='flfPrint';p.add(o);return o}
function studentHi(fem,skin,hair,pack,flf,P0){
  const P=P0||(fem?'F_':'M_'),p=new THREE.Group(),pal=chPal(flf,skin,hair),key=[fem,flf,skin,hair].join('_');
  const part=n=>chPart(p,P,n,pal,key);
  part('torso');if(pack)part('bag');if(CH[P+'face'])part('face');
  // logo thật (ảnh gốc DThU / Khoa Ngoại ngữ) là mảng dán ôm theo ngực, nằm sẵn trong GLB
  if(flf){part('logoFLF');flfPrintMesh(p,P,fem)}
  else{part('lanyard');part('logoDThU')}
  p.userData={P,fem,skin,hair,ll:part('legL'),rl:part('legR'),la:part('armL'),ra:part('armR')};
  if(CH[P+'skirt'])skirtRig(part('skirt'),p.userData);
  if(P==='PM_'||P==='PF_'){const frame=glasses(fem);frame.visible=showFrames;p.add(frame)}
  if(P==='PM_')seatFill(p,P);return p}
// mẫu nam nhân vật chính: chân rời xoay quanh khớp hông, quần ở thân chỉ dài tới ~5 cm dưới khớp → khi đùi đưa ra trước
// (đi bộ, ngồi, đạp xe) mặt sau đùi xoay theo, để lộ khoảng trống chỗ mông. Thêm khối mông elip cùng màu vải quần, gắn vào thân;
// khi đứng thẳng nó nằm khuất bên trong quần + đùi.
function seatFill(p,P){const col=new THREE.Color(0x15161a);CH[P+'torso'].traverse(m=>{if(m.isMesh&&m.material.name==='P_Vai_may_quan_tay')col.copy(m.material.color)});
  const L=CH[P+'legL'].position,g=new THREE.SphereGeometry(1,24,16),n=g.attributes.position.count,c=new Float32Array(n*3);
  for(let i=0;i<n;i++){c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b}g.setAttribute('color',new THREE.BufferAttribute(c,3));
  const m=new THREE.Mesh(g,CHMAT);m.scale.set(.168,.08,.086);m.position.set(0,L.y-.03,L.z-.006);m.castShadow=true;m.userData.cn='seat';p.add(m);return m}
// váy (mẫu nữ nhân vật chính) uốn theo đùi mỗi khung hình (đi bộ, nhảy, ngồi, đạp xe – lấy xương RIG khi đang dùng). Trọng số h: 0 ở cạp → 1 dưới hông ~22 cm.
// • Đi bộ: mỗi đỉnh xoay quanh trục hông theo góc đùi bên đó; chân đưa ra trước thì vạt trước theo gần đủ, vạt sau theo ít, và ngược lại.
// • Đùi gập ra trước (đạp xe / ngồi, mức rf): vạt trước nằm phủ lên mặt đùi tới gối rồi rủ xuống trước gối (che kín giữa hai chân),
//   vạt sau vén ra sau trùm lên yên (yên không xuyên váy); hai nửa trái/phải nối liền theo góc đùi trung bình.
function skirtRig(o,u){const m=o.children[0],g=m.geometry.clone();m.geometry=g;m.frustumCulled=false;
  const P=g.attributes.position,N=g.attributes.normal,n=P.count,b0=P.array.slice(),n0=N.array.slice(),W=new Float32Array(n*3);
  const hy=(u.ll.position.y+u.rl.position.y)/2,hz=(u.ll.position.z+u.rl.position.z)/2,ss=(a,b,x)=>{let t=(x-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t)};
  for(let i=0;i<n;i++){const k=i*3,h=ss(hy+.04,hy-.22,b0[k+1]),sl=ss(-.06,.06,b0[k]);W[k]=h*sl;W[k+1]=ss(-.07,.07,b0[k+2]-hz);W[k+2]=h*(1-sl)}
  let la=1e9,ra=1e9,lr=null;const cb=Math.cos(.42),sb=Math.sin(.42),TR=.095;
  m.onBeforeRender=()=>{let rg=false;try{rg=!!(RIG&&RIG.ll.pv===u.ll&&RIG.ll.m.visible)}catch(e){}
    const aL=rg?RIG.ll.b0.rotation.x:u.ll.rotation.x,aR=rg?RIG.rl.b0.rotation.x:u.rl.rotation.x;
    if(Math.abs(aL-la)<1e-3&&Math.abs(aR-ra)<1e-3&&rg===lr)return;la=aL;ra=aR;lr=rg;const p=P.array,q=N.array;
    const Lk=rg?RIG.ll.a:.38,rfL=rg?ss(.3,1.1,-aL):0,rfR=rg?ss(.3,1.1,-aR):0,wt=(a,f)=>a*(a<0?.35+.9*f:.35+.9*(1-f));
    for(let i=0;i<n;i++){const k=i*3,f=W[k+1],wl=W[k],wr=W[k+2],h=wl+wr,sl=h>1e-4?wl/h:.5,y0=b0[k+1]-hy,z0=b0[k+2]-hz,ny0=n0[k+1],nz0=n0[k+2];
      const a=wl*wt(aL,f)+wr*wt(aR,f),c=Math.cos(a),s=Math.sin(a);let Y=y0*c-z0*s,Z=y0*s+z0*c,NY=ny0*c-nz0*s,NZ=ny0*s+nz0*c;
      const rf=sl*rfL+(1-sl)*rfR;
      if(rf>0&&h>1e-4){const av=sl*aL+(1-sl)*aR,ty=-Math.cos(av),tz=-Math.sin(av),uy=tz,uz=-ty;   // t: hướng đùi, u: pháp tuyến hướng lên của mặt đùi
        const d=Math.max(0,-y0),d1=Math.min(d,Lk),e=d-d1;let dy=ty*.3-1,dz=tz*.3;const dl=Math.hypot(dy,dz);dy/=dl;dz/=dl;
        const fy=ty*d1+uy*TR+dy*e,fz=tz*d1+uz*TR+dz*e,by=y0*cb-z0*sb,bz=y0*sb+z0*cb;     // vạt trước: phủ đùi → rủ trước gối; vạt sau: vén ra sau
        const hh=Math.min(1,h),ry=y0+(f*fy+(1-f)*by-y0)*hh,rz=z0+(f*fz+(1-f)*bz-z0)*hh;
        Y+=(ry-Y)*rf;Z+=(rz-Z)*rf;
        const bny=ny0*cb-nz0*sb,bnz=ny0*sb+nz0*cb,eny=ny0+(f*(e>0?dz:uy)+(1-f)*bny-ny0)*hh,enz=nz0+(f*(e>0?-dy:uz)+(1-f)*bnz-nz0)*hh;
        NY+=(eny-NY)*rf;NZ+=(enz-NZ)*rf}
      p[k+1]=hy+Y;p[k+2]=hz+Z;q[k+1]=NY;q[k+2]=NZ}
    P.needsUpdate=N.needsUpdate=true}}
function student(fem,skin=0xe2b48c,hair=0x1d1b1a,pack=false,flf=false,P0=null){
  const legK=fem?(P0?.65:.45):1;   // váy mẫu nhân vật chính uốn theo đùi → bước dài hơn
  if(!CH){const b=studentBox(fem,skin,hair,pack,flf);b.userData.legK=legK;return b}
  if(!logoPatch.userData.real){logoPatch.map=CH.M_logoDThU.material.map;flfPatch.map=CH.M_logoFLF.material.map;   // mẫu xa cũng dùng logo thật
    logoPatch.needsUpdate=flfPatch.needsUpdate=true;logoPatch.userData.real=1}
  // xa > CH_LOD m: bản giản lược của CHÍNH mẫu 3D (M_lod/F_lod, 1 lưới, 1 draw call) – cùng dáng & màu nên không còn cảnh "khối hộp hoá 3D"
  const hi=studentHi(fem,skin,hair,pack,flf,P0),l=new THREE.LOD();
  const far=new THREE.Mesh(bakedGeo((P0||(fem?'F_':'M_'))+'lod',chPal(flf,skin,hair),[fem,flf,skin,hair].join('_')),CHMAT);far.castShadow=true;
  l.addLevel(hi,0);l.addLevel(far,CH_LOD,.1);l.userData={...hi.userData,legK};CH_LODS.push(l);return l}
// ===== Độ cao mặt đất dưới chân (mặt đường/sân lát dày 12 cm): tia chiếu xuống, nhớ theo ô 0,5 m =====
const GND={list:null,cache:new Map(),ray:new THREE.Raycaster(),down:new THREE.Vector3(0,-1,0),v:new THREE.Vector3()};
function groundY(x,z){if(typeof POND_Y==='function'){const py=POND_Y(x,z);if(py!==null)return py}   // lối đi / đảo Hồ Con Rùa
  const k=Math.round(x*2)+','+Math.round(z*2);let y=GND.cache.get(k);if(y!==undefined)return y;
  if(!GND.list){GND.list=[];const bb=new THREE.Box3();scene.updateMatrixWorld(true);
    scene.traverse(m=>{if(!m.isMesh||m.isInstancedMesh)return;for(let o=m;o;o=o.parent)if(o.isLOD||(o.userData&&(o.userData.ll||o.userData.noGround)))return;
      if(m.material&&m.material.transparent&&m.material.depthWrite===false)return;
      bb.setFromObject(m);if(bb.max.y-bb.min.y<.3&&bb.max.y>.01&&bb.max.y<.35&&Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z)>.8)GND.list.push(m)})}
  GND.ray.set(GND.v.set(x,2,z),GND.down);GND.ray.far=3;const hit=GND.ray.intersectObjects(GND.list,false)[0];
  y=hit?Math.max(0,hit.point.y):0;if(GND.cache.size>200000)GND.cache.clear();GND.cache.set(k,y);return y}
// độ cao chân người chơi: mặt đất hoặc sàn/bậc cao nhất không vượt quá chân hiện tại + 1 bậc (đứng dưới hành lang tầng trên vẫn ở mặt đất)
function walkY(x,z,foot){let y=groundY(x,z);for(const w of WALKS){const h=walkH(w,x,z);if(h!==null&&h<=foot+STEP_UP&&h>y)y=h}return y}
// mép bệ / thành dốc cao hơn 1 bậc mà thấp hơn đầu → coi như tường
function walkWall(x,z,foot){for(const w of WALKS){const h=walkH(w,x,z);if(h!==null&&h>foot+STEP_UP&&h<foot+1.7)return true}return false}
const colOn=c=>!(c.npc||(c.top!==undefined&&JB.gt>=c.top-STEP_UP)||(c.lo!==undefined&&(JB.gt<c.lo-.3||JB.gt>c.hi)));
// ===== Tự giảm chất lượng khi máy yếu: đo FPS mỗi 2,5 s (bỏ qua 6 s đầu lúc đang nạp), FPS < 40 thì hạ dần từng cấp =====
// Khung hình cách nhau > 250 ms = trình duyệt tạm dừng/hãm tab (không phải máy yếu) → bỏ qua; cần 2 lần đo liên tiếp mới hạ cấp.
{let lvl=0,f=0,bad=0,t0=performance.now()+6000,last=performance.now();
  (function aq(){const now=performance.now(),gap=now-last;last=now;
    if(window.__gfxAutoLvl===0&&lvl){lvl=bad=f=0;t0=now+2500}
    if(gap>250||document.hidden){f=0;t0=Math.max(t0,now);bad=0}
    else if(now>=t0){f++;if(now-t0>2500){const fps=f*1000/(now-t0);f=0;t0=now;bad=fps<((window.__gfx&&window.__gfx.cap)?window.__gfx.cap*.8:40)?bad+1:0;   // đang khoá FPS thì so với mức khoá
    if(bad>=2&&lvl<3&&window.__gfxAuto!==false){lvl++;bad=0;window.__gfxAutoLvl=lvl;   // chỉ tự hạ cấp khi Cài đặt › Đồ hoạ = Tự động
      if(lvl===1&&!MOBILE){renderer.setPixelRatio(Math.min(1,renderer.getPixelRatio()));renderer.setSize(innerWidth,innerHeight)}   // cấp 1: độ phân giải ≤ 1x (không nâng lên nếu cấu hình RAM đã đặt thấp hơn)
      if(MOBILE&&lvl===1)window.__gfx.shUpd=Math.max(.25,window.__gfx.shUpd);
      if(MOBILE&&lvl===3){window.__gfx.shUpd=Math.max(.5,window.__gfx.shUpd);clouds.visible=false}
      if(lvl===2)CH_LODS.forEach(l=>{if(l.levels[1])l.levels[1].distance=Math.min(20,l.levels[1].distance)});   // cấp 2: mẫu chi tiết chỉ khi < 20 m
      if(lvl===3&&!MOBILE){sun.shadow.mapSize.set(1024,1024);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}  // cấp 3: bóng đổ nhẹ
        renderer.shadowMap.type=THREE.PCFShadowMap;scene.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>m.needsUpdate=true)})}
      console.info('Giảm chất lượng đồ hoạ cấp',lvl,'– FPS',fps.toFixed(0))}}}
    requestAnimationFrame(aq)})()}
const PGEN=(()=>{try{return localStorage.getItem('dthu_gender')==='f'?'f':'m'}catch(e){return 'm'}})();const me=student(PGEN==='f',0xe2b48c,0x1d1b1a,false,false,CH&&CH.PM_torso?(PGEN==='f'?'PF_':'PM_'):null);me.visible=false;scene.add(me);
{const mk=new THREE.Mesh(new THREE.ConeGeometry(.12,.3,8),M(0xe63a2e));mk.rotation.x=Math.PI;mk.position.y=2.25;me.add(mk)}
// ===== Xe đạp Đại học Đồng Tháp dựng trong Blender (dthu_bike.py) =====
// E / nút 🚲: lên – xuống xe (xe ở xa thì dắt tới) · W/↑: đạp · Shift / nút Tăng tốc · S/↓: phanh (đứng yên: lùi chậm) · A D: lái
// Space / nút Bốc đầu (giữ, cần > 4 km/h) · K / nút Chân chống (khi dừng; đạp tới thì tự gạt lên)
const HINT_WALK='W A S D / phím mũi tên: đi · Shift/nút Chạy · Space: nhảy · C: ngồi · bấm nền đất: đi tới đó · kéo chuột: xoay camera · cuộn: zoom · E: xe đạp · Esc: thoát';
const JB={g:0,gt:0,y:0,v:0,sit:false,sitT:0,rig:false};   // trạng thái nhảy / ngồi của nhân vật chính
let SUN_EL=1;   // độ cao mặt trời (sin) – setTime cập nhật; đèn xe đạp / đèn pin sáng khi chiều tối (SUN_EL < ~0,4 ≈ sau 16h30)
const doJump=()=>{if(!walk||(BIKE&&BIKE.riding))return;if(JB.sit){JB.sit=false;return}if(JB.y===0)JB.v=5.2};
const doSit=()=>{if(!walk||(BIKE&&BIKE.riding)||JB.y>0)return;JB.sit=!JB.sit;if(JB.sit)dest=null};
const HINT_BIKE='W/↑: đạp · Shift: tăng tốc · S/↓: phanh · A D: lái · Space: bốc đầu · K/E: xuống xe · Esc: thoát';
const WHEEL_R=.335;
const BIKE=BK?(()=>{
  const root=new THREE.Group(),roll=new THREE.Group(),pitch=new THREE.Group(),body=new THREE.Group();
  root.rotation.order='YXZ';root.userData.noGround=1;root.add(roll);roll.add(pitch);pitch.add(body);
  const part=n=>{const o=BK[n];o.traverse(m=>{if(!m.isMesh)return;m.castShadow=true;const mt=m.material;
    if(/^Decal/.test(mt.name)){mt.alphaTest=.5;mt.transparent=false;mt.polygonOffset=true;mt.polygonOffsetFactor=-2;mt.polygonOffsetUnits=-2;m.castShadow=false}});return o};
  const frame=part('B_frame'),fork=part('B_fork'),wf=part('B_wheelF'),wr=part('B_wheelR'),crank=part('B_crank'),pl=part('B_pedalL'),pr=part('B_pedalR'),stand=part('B_stand');
  body.add(frame,fork,wr,crank,stand);
  const rel=(c,p)=>{c.position.sub(p.position);p.add(c)};rel(wf,fork);rel(pl,crank);rel(pr,crank);   // bánh trước theo phuộc, bàn đạp theo giò
  const grip=n=>{const o=new THREE.Object3D();o.position.copy(BK[n].position).sub(fork.position);fork.add(o);return o};
  const rz=wr.position.z;pitch.position.z=rz;body.position.z=-rz;                                     // bốc đầu: xoay quanh điểm chạm đất bánh sau
  root.position.set(X(1262)+1.6,0,Z(925)-10.5);scene.add(root);                                       // đậu cạnh chỗ bắt đầu khám phá
  return {root,roll,pitch,body,fork,wf,wr,crank,pl,pr,stand,gL:grip('B_gripL'),gR:grip('B_gripR'),seat:BK.B_seat.position.clone(),
    axis:BK.B_axisTop.position.clone().sub(BK.B_axisBot.position).normalize(),wb:fork.position.z+wf.position.z-rz,
    heading:Math.PI,v:0,steer:0,lean:-.12,pa:0,pv:0,wheelA:0,crankA:0,standK:0,standT:0,riding:false,want:false,btn:false}})():null;
// chân/tay người lái: bản sao có 2 xương (đùi–cẳng, cánh tay–cẳng tay) để gập gối/khuỷu; chỉ hiện khi đang đạp xe
const mkRIG=()=>(BIKE&&me.levels)?(()=>{const u=me.levels[0].object.userData;
  const mk=(pv,endUp,arm)=>{const rigid=pv.children[0],g0=rigid.geometry;g0.computeBoundingBox();let end=g0.boundingBox.min.y+endUp,hx=0;
    // tay mẫu nhân vật chính dang chữ A: chiều dài tay = đỉnh xa vai nhất (không chỉ theo trục đứng); hx = độ lệch ngang của đầu ngón tay
    if(arm){const P0=g0.attributes.position;let L=0;for(let i=0;i<P0.count;i++){const d=Math.hypot(P0.getX(i),P0.getY(i),P0.getZ(i));if(d>L){L=d;hx=P0.getX(i)}}end=Math.min(end,-(L-endUp))}
    const jy=end*.5;
    const g=g0.clone(),P=g.attributes.position,n=P.count,si=new Uint16Array(n*4),sw=new Float32Array(n*4);
    for(let i=0;i<n;i++){const y=P.getY(i),t=Math.min(1,Math.max(0,(jy+.04-y)/.08)),w=Math.min(1,Math.max(0,(y+.03)/.07));   // w: phần vai/hông phía trên khớp bám xương gốc đứng yên → giơ tay/đạp chân không làm vai áo, mông bật ra sau
      si[i*4+1]=1;si[i*4+2]=2;sw[i*4]=(1-t)*(1-w);sw[i*4+1]=t*(1-w);sw[i*4+2]=w}
    g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4));
    const b0=new THREE.Bone(),b1=new THREE.Bone(),br=new THREE.Bone();b1.position.y=jy;b0.add(b1);
    const m=new THREE.SkinnedMesh(g,CHMAT);m.add(b0,br);m.updateMatrixWorld(true);m.bind(new THREE.Skeleton([b0,b1,br]));
    m.castShadow=true;m.frustumCulled=false;m.visible=false;pv.add(m);return {pv,rigid,m,b0,b1,a:-jy,b:jy-end,hx}};
  return {ll:mk(u.ll,.075),rl:mk(u.rl,.075),la:mk(u.la,.07,true),ra:mk(u.ra,.07,true),hipY:u.ll.position.y}})():null;
let RIG=mkRIG();   // dựng lại khi đổi giới tính (setGender)
const lodHi=on=>{if(!me.levels)return;me.autoUpdate=!on;if(on)me.levels.forEach((l,i)=>l.object.visible=i===0)};   // đạp xe/ngồi: luôn dùng mẫu chi tiết (mẫu LOD xa không có khung xương → tay chân bật về tư thế đứng)
const rigOn=on=>{lodHi(on);if(RIG)['ll','rl','la','ra'].forEach(k=>{const r=RIG[k];r.rigid.visible=!on;r.m.visible=on;r.pv.rotation.x=0;r.b0.rotation.z=0})};
const _ik=new THREE.Vector3(),_ip=new THREE.Vector3();
let IKS=1;   // hệ số làm mượt khớp (1 = đặt thẳng); stepBike đặt theo dt
function ik(r,tw,k){_ik.copy(tw);r.pv.parent.worldToLocal(_ik).sub(r.pv.position);   // IK 2 đoạn trong mặt phẳng dọc; k=1 gối ra trước, k=-1 khuỷu ra sau
  const dx=k<0?_ik.x-r.hx:0,dp=Math.hypot(_ik.y,_ik.z),d=Math.min(r.a+r.b-.002,Math.max(.05,Math.hypot(dx,dp))),th=Math.atan2(-_ik.z,-_ik.y),cl=x=>Math.min(1,Math.max(-1,x));
  const al=Math.acos(cl((r.a*r.a+d*d-r.b*r.b)/(2*r.a*d))),be=Math.acos(cl((r.a*r.a+r.b*r.b-d*d)/(2*r.a*r.b)));
  const ax=th-k*al,ex=k*(Math.PI-be);r.b0.rotation.x+=(ax-r.b0.rotation.x)*IKS;r.b1.rotation.x+=(ex-r.b1.rotation.x)*IKS;
  if(k<0)r.b0.rotation.z+=(Math.atan2(dx,dp)-r.b0.rotation.z)*IKS}   // tay: xoay ngang cho bàn tay ra đúng tay cầm (tay cầm rộng hơn vai)
function riderPose(B){const lean=.36+B.pa*.8+(RIG&&RIG.xl||0),hy=RIG?RIG.hipY:.85;                    // ngồi chồm về trước; bốc đầu thì ngả ra sau
  me.rotation.set(lean,B.steer*.9,0,'YXZ');me.position.set(B.seat.x,B.seat.y+.03-hy*Math.cos(lean),B.seat.z+.03-hy*Math.sin(lean));
  B.root.updateMatrixWorld(true);if(!RIG)return;
  // tay ngắn (mẫu nữ) không với tới tay cầm → cúi người thêm (đo 1 lần cho mỗi bộ RIG)
  if(RIG.xl===undefined){const r=RIG.la;_ip.copy(B.gL.getWorldPosition(_ik));r.pv.parent.worldToLocal(_ip).sub(r.pv.position);
    RIG.xl=Math.min(.35,Math.max(0,(_ip.length()-.95*(r.a+r.b))/.42));if(RIG.xl>0)return riderPose(B)}
  ik(RIG.rl,B.pr.localToWorld(_ip.set(0,.075,-.03)),1);
  if(Math.abs(B.v)<.4&&B.standK>.9)ik(RIG.ll,B.body.localToWorld(_ip.set(.3,.075,B.seat.z+.22)),1);   // dừng mà không gạt chân chống: chống chân trái
  else ik(RIG.ll,B.pl.localToWorld(_ip.set(0,.075,-.03)),1);
  ik(RIG.la,B.gL.getWorldPosition(_ip),-1);ik(RIG.ra,B.gR.getWorldPosition(_ip),-1)}
function bikeAnim(B,dt){B.standK+=Math.sign(B.standT-B.standK)*Math.min(Math.abs(B.standT-B.standK),dt*3.5);B.stand.rotation.x=B.standK*1.34;
  B.root.rotation.y=B.heading;B.roll.rotation.z=B.lean;B.pitch.rotation.x=B.pa;B.fork.quaternion.setFromAxisAngle(B.axis,B.steer);
  B.wf.rotation.x=B.wr.rotation.x=B.wheelA;B.crank.rotation.x=B.crankA;B.pl.rotation.x=B.pr.rotation.x=-B.crankA}
function bikeIdle(dt){const B=BIKE,o=B.root.position;B.lean+=((B.standK<.5?-.12:0)-B.lean)*Math.min(1,dt*5);B.steer*=Math.max(0,1-dt*3);
  B.pv+=(-B.pa*32-B.pv*7)*dt;B.pa=Math.min(0,B.pa+B.pv*dt);o.y+=(groundY(o.x,o.z)-o.y)*Math.min(1,dt*12);bikeAnim(B,dt)}
const spdEl=document.getElementById('spd'),runT=document.querySelector('#run .t'),hintEl=document.getElementById('hint');
function stepBike(dt){const B=BIKE,now=performance.now()/1000;
  let ix=Math.max(-1,Math.min(1,(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy.x)),iz=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y;
  // tự đạp theo tuyến dẫn đường ("Đạp xe tới đây"): lái về điểm kế tiếp, chậm lại ở khúc cua; người dùng chạm điều khiển → trả quyền lái
  if(nav){if(Math.abs(ix)>.05||Math.abs(iz)>.05)navClear('Đã dừng dẫn đường, bạn đang tự lái xe.');
    else{const o=B.root.position;let p=nav.pts[nav.i];while(p&&Math.hypot(p.x-o.x,p.z-o.z)<1.6){nav.i++;p=nav.pts[nav.i]}
      if(!p){navArrive();B.brakeT=2}
      else{let d=Math.atan2(p.x-o.x,p.z-o.z)-B.heading;d=Math.atan2(Math.sin(d),Math.cos(d));const vt=Math.abs(d)>1.1?1.4:5.2*(1-Math.min(.75,Math.abs(d)*.8))+.6;
        ix=-Math.max(-1,Math.min(1,d*2.2));iz=B.v<vt?1:B.v>vt+.6?-.5:0;
        navProgress(B.v<.3&&B.standK>.95,dt)}}}
  if(!nav&&B.brakeT>0){B.brakeT-=dt;if(Math.abs(ix)<.05&&Math.abs(iz)<.05){if(B.v>.05)iz=-1;else{B.v=0;B.brakeT=0}}}   // tới nơi: phanh tới khi dừng hẳn, không lùi
  const boost=runOn||keys.ShiftLeft||keys.ShiftRight||B.boostBtn,up=B.standK>.95;dest=null;dmk.visible=false;
  if(iz>.1&&B.standT===0)B.standT=1;                                                  // đạp tới: tự gạt chân chống lên
  let pedal=false;
  if(iz>.1&&up){const f=Math.min(1,iz),vmax=(boost?13.9:6)*f,acc=boost?(B.v<9?5:3.2):2.4;pedal=true;   // đạp thường tối đa ~22 km/h; giữ Tăng tốc tối đa 50 km/h (13,9 m/s)
    if(B.v<vmax)B.v=Math.min(vmax,B.v+acc*f*dt);else B.v=Math.max(vmax,B.v-1.5*dt)}
  else if(iz<-.1){if(B.v>.05)B.v=Math.max(0,B.v-7*Math.min(1,-iz)*dt);else if(up)B.v=Math.max(-1.2,B.v-2*dt)}
  else B.v-=Math.sign(B.v)*Math.min(Math.abs(B.v),(.3+.012*B.v*B.v)*dt);               // thả trôi: ma sát + gió
  if(!up)B.v*=Math.max(0,1-dt*8);
  const smax=.6/(1+Math.abs(B.v)*.22);B.steer+=(-ix*smax-B.steer)*Math.min(1,dt*7);    // càng nhanh càng đánh lái ít
  B.heading+=B.v*Math.tan(B.steer)/B.wb*dt;
  const o=B.root.position,sh=Math.sin(B.heading),ch=Math.cos(B.heading);let bump=false;
  const nSub=Math.max(1,Math.ceil(Math.abs(B.v*dt)/.25));for(let si=0;si<nSub;si++){o.x+=sh*B.v*dt/nSub;o.z+=ch*B.v*dt/nSub;   // chia nhỏ bước: chạy nhanh không lọt qua tường mỏng
  for(let it=0;it<2;it++)for(const k of[-.55,0,.6]){const r=k?.25:.38;colNear(o.x,o.z).forEach(c=>{if(c.npc||(c.lo!==undefined&&(o.y<c.lo-.3||o.y>c.hi)))return;const q=pushOut(c,o.x+sh*k,o.z+ch*k,r);if(q){o.x+=q[0];o.z+=q[1];bump=true}})}}
  if(bump&&Math.abs(B.v)>1.5)B.v*=.5;
  o.x=Math.max(-300,Math.min(300,o.x));o.z=Math.max(-140,Math.min(118,o.z));o.y+=(groundY(o.x,o.z)-o.y)*Math.min(1,dt*12);
  B.wheelA+=B.v/WHEEL_R*dt;if(pedal)B.crankA+=Math.max(B.v,1.5)/WHEEL_R/2.3*dt;      // tỉ số truyền ~2,3
  // bốc đầu: giật lên khi bắt đầu giữ, rồi giữ thăng bằng quanh ~28°; thả ra thì bánh trước rơi xuống, nảy nhẹ
  const hold=(keys.Space||B.btn)&&up,want=hold&&B.v>1.2,tgt=want?-(.48+.06*Math.sin(now*2.2)):hold?-.12:0;
  if(want&&!B.want)B.pv-=2.8;B.want=want;
  B.pv+=((tgt-B.pa)*32-B.pv*7)*dt;B.pa+=B.pv*dt;if(B.pa>0){B.pa=0;B.pv=B.pv>.8?-B.pv*.3:0}if(B.pa<-.8){B.pa=-.8;B.pv=0}
  if(B.pa<-.2)B.steer*=.9;
  const lt=!up?-.12:Math.abs(B.v)<.4?-.1:-Math.max(-.45,Math.min(.45,Math.atan(B.v*B.v*Math.tan(B.steer)/(B.wb*9.8))));   // nghiêng vào cua
  B.lean+=(lt-B.lean)*Math.min(1,dt*5);
  IKS=1-Math.exp(-dt*22);bikeAnim(B,dt);riderPose(B);IKS=1;
  camera.position.x+=o.x-controls.target.x;camera.position.z+=o.z-controls.target.z;controls.target.set(o.x,1.5,o.z);
  // camera bám theo xe ở GÓC NGƯỜI DÙNG ĐÃ CHỌN: đang kéo xoay (và ~0,8 s quán tính sau khi nhả) thì chỉ ghi lại độ lệch so với sau lưng,
  // không kéo camera về nữa → xoay ra bên hông / phía trước khi đạp xe được; nhấn đúp vào màn hình để về lại sau lưng
  {const dx=camera.position.x-o.x,dz=camera.position.z-o.z,back=Math.atan2(-sh,-ch),cur=Math.atan2(dx,dz),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
   if(gesture.points.size||performance.now()-gestureEndT<800)B.camOff=wrap(cur-back);
   else if(Math.abs(B.v)>1){const d=wrap(back+(B.camOff||0)-cur),a=d*Math.min(1,dt*1.6),ca=Math.cos(a),sa=Math.sin(a);
    camera.position.x=o.x+dx*ca+dz*sa;camera.position.z=o.z-dx*sa+dz*ca}}
  spdEl.textContent=Math.round(Math.abs(B.v)*3.6)+' km/h'}
function bikeMount(){const B=BIKE,o=me.position;if(nav)navClear();JB.sit=false;JB.sitT=0;JB.y=JB.v=0;JB.rig=false;
  if(B.root.position.distanceTo(o)>4){B.heading=me.rotation.y;B.root.position.copy(o);B.standK=B.standT=0;B.lean=-.12}   // xe ở xa: dắt tới chỗ mình
  B.riding=true;B.v=0;B.camOff=0;B.body.add(me);rigOn(true);document.body.classList.add('riding');spdEl.hidden=false;runT.textContent=' Tăng tốc';hintEl.textContent=HINT_BIKE;
  const sh=Math.sin(B.heading),ch=Math.cos(B.heading),p=B.root.position;camera.position.set(p.x-sh*6,p.y+3.2,p.z-ch*6);controls.target.set(p.x,1.5,p.z);
  bikeAnim(B,0);riderPose(B)}
function bikeDismount(){const B=BIKE;B.riding=false;B.v=0;B.standT=0;B.btn=false;rigOn(false);scene.add(me);
  const p=B.root.position,sh=Math.sin(B.heading),ch=Math.cos(B.heading);me.position.set(p.x+ch*.75,p.y,p.z-sh*.75);me.rotation.set(0,B.heading,0);   // bước xuống bên trái xe
  document.body.classList.remove('riding');spdEl.hidden=true;runT.textContent=' Chạy';if(walk)hintEl.textContent=HINT_WALK}
const bikeToggle=()=>{if(!BIKE||!walk)return;if(BIKE.riding)bikeDismount();else bikeMount()};
// "Đạp xe tới đây": lên xe (xe ở xa thì dắt tới), tìm tuyến A* từ chỗ xe đứng rồi tự đạp theo tuyến
function bikeTo(r){if(!r)return;if(!BIKE)return navTo(r);if(!walk)setWalk(true);if(!BIKE.riding)bikeMount();if(nav)navClear();
  const o=BIKE.root.position,res=navPlan(o.x,o.z,r);
  if(!res.pts){navMsg(`Không tìm được đường đạp xe tới ${r.n}. Bạn vẫn tự lái xe bình thường.`);return false}
  nav={r,pts:res.pts,i:1,stuck:0,retry:0,from:'🚲 ',bike:true};dest=null;card.hidden=true;BIKE.brakeT=0;drawRoute();navLabel(true);return true}
const navPos=()=>BIKE&&BIKE.riding?BIKE.root.position:me.position;   // vị trí dùng cho dẫn đường (xe hoặc người)
const bikeStandToggle=()=>{const B=BIKE;if(B&&B.riding){if(nav)navClear();B.v=0;bikeDismount()}};
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.repeat)return;if(e.code==='KeyE')bikeToggle();if(e.code==='KeyK')bikeStandToggle();
  if(e.code==='Space')doJump();if(e.code==='KeyC')doSit()});
document.getElementById('jump').addEventListener('pointerdown',e=>{e.preventDefault();doJump()});document.getElementById('sit').addEventListener('pointerdown',e=>{e.preventDefault();doSit()});   // bấm là nhảy ngay (không đợi nhả tay)
// nút Ngồi/Nhảy (đi bộ) và Chân chống/Bốc đầu (xe đạp) nằm cố định bên phải màn hình (#footacts, xem CSS)
{const bb=document.getElementById('bike'),wh=document.getElementById('wheelie'),sb=document.getElementById('stand');if(!BIKE){bb.remove();wh.remove();sb.remove()}
  bb.onclick=bikeToggle;sb.onclick=bikeStandToggle;
  const hw=v=>e=>{if(BIKE)BIKE.btn=v;wh.classList.toggle('on',v);if(v)wh.setPointerCapture(e.pointerId)};wh.addEventListener('pointerdown',hw(true));['pointerup','pointercancel','lostpointercapture'].forEach(n=>wh.addEventListener(n,hw(false)));
  // nút Tăng tốc (giữ): như giữ Shift khi đạp xe
  const bs=document.getElementById('boost');if(!BIKE)bs.remove();else{const hb=v=>e=>{BIKE.boostBtn=v;bs.classList.toggle('on',v);if(v)bs.setPointerCapture(e.pointerId)};
    bs.addEventListener('pointerdown',hb(true));['pointerup','pointercancel','lostpointercapture'].forEach(n=>bs.addEventListener(n,hb(false)))}}
// ===== Tủ đồ nhân vật chính – 4 bộ theo gói Trang_Phuc_DThU_ThreeJS (áo trường, áo Đoàn, áo Hội, áo Khoa Ngoại ngữ) =====
// Mô hình áo trong gói là áo tĩnh chưa gắn xương; nhân vật lại có tay/chân rời có khớp → không mặc thẳng lưới của gói,
// mà đổi màu từng vùng vật liệu (Shirt, Collar, Placket, Cuff…) theo bảng màu của gói rồi gắn logo GỐC (DThU, FLF, huy hiệu Đoàn,
// logo Hội SV), cà vạt và túi áo ôm theo ngực (dò mặt ngực bằng tia). Lựa chọn được nhớ trong trình duyệt.
const OUTFITS=[
  {id:'school',n:'Áo trường',d:'Polo trắng – xanh, logo DThU',c:[UW,UB]},
  {id:'formal',n:'Sơ mi trắng',d:'Quần tây xanh đậm, thẻ sinh viên',c:[UW,0x18253b]},
  {id:'youth',n:'Áo Đoàn',d:'Sơ mi xanh, logo Trường + huy hiệu Đoàn',c:[0x1241b0,0xd8262e]},
  {id:'association',n:'Áo Hội',d:'Sơ mi trắng, cà vạt Hội SV',c:[0xf5f4eb,0x12c4d1]},
  {id:'flf',n:'Áo Khoa Ngoại ngữ',d:'Polo xanh – cam, logo FLF',c:[FB,FO]}];
const outfitPal=(id,skin,hair)=>{if(id==='flf')return chPal(true,skin,hair);const b=chPal(false,skin,hair);if(id==='school')return b;if(id==='formal')return {...b,Shirt:UW,Collar:UW,SleeveMain:UW,Cuff:UW,Side:UW};
  const m=id==='youth'?0x1241b0:0xf5f4eb;return {...b,Shirt:m,Side:m,Collar:m,Placket:m,SleeveMain:m,Cuff:id==='youth'?0x0f3699:m}};
const mkWARD=()=>(CH&&me.levels&&me.levels[0].object.userData.P)?(()=>{
  const hi=me.levels[0].object,{P,fem,skin,hair}=hi.userData,parts={};
  hi.children.forEach(o=>{if(o.userData.cn)parts[o.userData.cn]=o});
  const pal0=chPal(false,skin,hair),key0=[fem,false,skin,hair].join('_');
  for(const n of['lanyard','logoDThU','logoFLF'])if(!parts[n])parts[n]=chPart(hi,P,n,pal0,key0);
  if(!parts.flfPrint)parts.flfPrint=flfPrintMesh(hi,P,fem);
  // khung cục bộ của nhân vật (đứng tại gốc, mặt trước theo dấu fs của trục Z)
  const tor=parts.torso,tm=new THREE.Mesh(tor.children[0].geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  tm.position.copy(tor.position);tm.quaternion.copy(tor.quaternion);tm.updateMatrixWorld(true);
  const aL=CH[P+'logoL'],aR=CH[P+'logoR'],fs=Math.sign(aL.position.z)||1,rc=new THREE.Raycaster(),dir=new THREE.Vector3(0,0,-fs),o3=new THREE.Vector3();
  const fz=(x,y,off)=>{rc.set(o3.set(x,y,fs*3),dir);const h=rc.intersectObject(tm,false)[0];return (h?h.point.z:aL.position.z)+fs*off};
  const s=new THREE.Box3().setFromObject(tm).max.y/1.75;                       // tỉ lệ so với phom 1,75 m của gói
  if(P==='PM_'||P==='PF_')lanyard(parts.lanyard,hi.userData.la.position.y/1.464,fz);
  let lr=.03*s;parts.logoDThU.traverse(m=>{if(m.isMesh){m.geometry.computeBoundingSphere();lr=m.geometry.boundingSphere.radius}});
  const ctex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};
  const dmat=t=>new THREE.MeshBasicMaterial({map:t,transparent:true,alphaTest:.04,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  // vải (túi, cà vạt) nhận ánh sáng như thân áo; logo gốc dùng dmat (không đổ bóng) để giữ đúng màu ảnh
  const lmat=t=>new THREE.MeshStandardMaterial({map:t,roughness:.72,transparent:true,alphaTest:.04,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  // mảng dán ôm ngực: lưới N×N, mỗi đỉnh đặt lên mặt áo + off
  const patch=(cx,cy,w,h,t,off,N=10)=>{const ps=[],uv=[],ix=[];for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const x=cx+(i/N-.5)*w*fs,y=cy+(j/N-.5)*h;ps.push(x,y,fz(x,y,off));uv.push(i/N,j/N)}
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+N+1;ix.push(a,a+1,b,b,a+1,b+1)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
    const m=new THREE.Mesh(g,lmat(t));m.renderOrder=2;hi.add(m);return m};
  const acc={};
  // huy hiệu Đoàn: ảnh JPG gốc 636×600, chỉ cắt theo viền huy hiệu như gói (không vẽ lại)
  if(LOGO_YOUTH){const px=[[50,128],[585,128],[585,244],[529,244],[318,390],[104,244],[50,244]],W=535,Hh=262;
    const t=ctex(W,Hh,k=>{k.beginPath();px.forEach(([x,y],i)=>k[i?'lineTo':'moveTo'](x-50,y-128));k.closePath();k.clip();k.drawImage(LOGO_YOUTH,-50,-128)});
    const w=lr*2.5,m=new THREE.Mesh(new THREE.PlaneGeometry(w,w*Hh/W),dmat(t));m.position.copy(aL.position);m.quaternion.copy(aL.quaternion);m.renderOrder=3;hi.add(m);acc.badge=m}
  // túi ngực có nắp + nút (sơ mi Đoàn / Hội), vẽ trên canvas theo màu áo
  const pocketTex=(hex,thread)=>ctex(128,140,(k,w,h)=>{const c='#'+hex.toString(16).padStart(6,'0');
    k.fillStyle=c;k.beginPath();k.moveTo(6,30);k.lineTo(122,30);k.lineTo(122,118);k.lineTo(64,136);k.lineTo(6,118);k.closePath();k.fill();
    k.strokeStyle='rgba(0,0,0,.28)';k.lineWidth=3;k.stroke();k.setLineDash([5,4]);k.strokeStyle=thread;k.lineWidth=2;k.beginPath();k.moveTo(12,36);k.lineTo(116,36);k.lineTo(116,114);k.lineTo(64,130);k.lineTo(12,114);k.closePath();k.stroke();k.setLineDash([]);
    k.fillStyle=c;k.beginPath();k.moveTo(2,4);k.lineTo(126,4);k.lineTo(120,40);k.lineTo(64,58);k.lineTo(8,40);k.closePath();k.fill();k.strokeStyle='rgba(0,0,0,.35)';k.lineWidth=3;k.stroke();
    k.setLineDash([5,4]);k.strokeStyle=thread;k.lineWidth=2;k.beginPath();k.moveTo(10,12);k.lineTo(118,12);k.lineTo(113,36);k.lineTo(64,51);k.lineTo(15,36);k.stroke();k.setLineDash([]);
    k.fillStyle='rgba(0,0,0,.25)';k.beginPath();k.arc(65,42,7,0,7);k.fill();k.fillStyle=thread==='#2e57b5'?'#0c3189':'#f4f4f0';k.beginPath();k.arc(64,41,6,0,7);k.fill()});
  const pockets=(hex,thread)=>{const g=new THREE.Group(),t=pocketTex(hex,thread),w=.105*s,h=w*140/128;
    for(const a of[aL,aR]){const p=patch(a.position.x,a.position.y-lr-h*.5-.004*s,w,h,t,.005*s,8);hi.remove(p);g.add(p)}hi.add(g);return g};
  acc.pocketsY=pockets(0x1241b0,'#2e57b5');acc.pocketsA=pockets(0xf5f4eb,'#dbdfdc');
  // Áo Đoàn – cập nhật 21/11/2026 theo gói Trang_Phuc_DThU_ThreeJS: cụm logo Trường + dòng chữ (PNG gốc 1920×1080, chỉ lấy vùng có hình
  // 510,46–1410,923 bằng offset/repeat UV, không cắt/sửa ảnh) phía trên túi ngực trái; huy hiệu Thanh niên Việt Nam chuyển xuống nắp túi.
  {const ph=.105*s*140/128,flapY=aL.position.y-lr-.004*s-ph*.22;
    if(acc.badge){const w=.088*s,b=acc.badge;b.geometry.dispose();b.geometry=new THREE.PlaneGeometry(w,w*262/535);b.position.set(aL.position.x,flapY,fz(aL.position.x,flapY,.009*s))}
    if(LOGO_YOUTH_DTHU){const t=new THREE.Texture(LOGO_YOUTH_DTHU);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.repeat.set(900/1920,877/1080);t.offset.set(510/1920,1-923/1080);t.needsUpdate=true;
      const w=.104*s,h=w*877/900,cy=flapY+ph*.22+.006*s+h*.5;acc.lockup=patch(aL.position.x,cy,w,h,t,.004*s,10);acc.lockup.material.dispose();acc.lockup.material=dmat(t);acc.lockup.renderOrder=3}}
  // cà vạt xanh ngọc của áo Hội, có logo Hội Sinh viên gốc trên thân cà vạt
  {const t=ctex(128,1024,(k,w,h)=>{k.fillStyle='#12c4d1';k.beginPath();k.moveTo(40,8);k.lineTo(88,8);k.lineTo(78,92);k.lineTo(50,92);k.closePath();k.fill();
      k.fillStyle='#0fb3bf';k.beginPath();k.moveTo(52,92);k.lineTo(76,92);k.lineTo(112,900);k.lineTo(64,1016);k.lineTo(16,900);k.closePath();k.fill();
      k.strokeStyle='rgba(0,0,0,.18)';k.lineWidth=3;k.beginPath();k.moveTo(50,92);k.lineTo(78,92);k.stroke();
      if(LOGO_HSV)k.drawImage(LOGO_HSV,34,470,60,60)});
    acc.tie=patch(0,aL.position.y-.138*s,.072*s,.52*s,t,.007*s,12);acc.tie.renderOrder=3}
  // logo Hội Sinh viên gốc trên mặt ngoài bắp tay trái (áo Hội) – vị trí theo ảnh người dùng đánh dấu.
  // Mảng dán ôm theo ống tay (dò tia từ +X vào lưới tay), gắn vào tay nên đung đưa theo; bản sao gắn xương cánh tay khi đạp xe.
  if(LOGO_HSV){const am=parts.armL.children[0],tmA=new THREE.Mesh(am.geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));tmA.updateMatrixWorld(true);
    const dx=new THREE.Vector3(-1,0,0),sx=(y,z)=>{rc.set(o3.set(1,y,z),dx);const h=rc.intersectObject(tmA,false)[0];return h?h.point.x:null};
    const D=.06*s,cy=-.105*s,N=8,ps=[],uv=[],ix=[];let ok=true;
    for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const y=cy+(j/N-.5)*D,z=-(i/N-.5)*D*fs,x=sx(y,z);if(x===null)ok=false;ps.push((x||0)+.004*s,y,z);uv.push(i/N,j/N)}
    if(ok){for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+N+1;ix.push(a,a+1,b,b,a+1,b+1)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
      const t=new THREE.Texture(LOGO_HSV);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=true;
      const m=new THREE.Mesh(g,dmat(t));m.renderOrder=3;am.add(m);acc.sleeve=[m];
      if(RIG){const c=m.clone();RIG.la.b0.add(c);acc.sleeve.push(c)}}}
  // gắn lại trọng số da 2 xương (như RIG.mk) cho lưới tay/chân mới – cùng khớp gối/khuỷu jy=-r.a
  const reskin=(r,g0)=>{const g=g0.clone(),pp=g.attributes.position,n=pp.count,si=new Uint16Array(n*4),sw=new Float32Array(n*4),jy=-r.a;
    for(let i=0;i<n;i++){const t=Math.min(1,Math.max(0,(jy+.04-pp.getY(i))/.08));si[i*4+1]=1;sw[i*4]=1-t;sw[i*4+1]=t}
    g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4));
    const old=r.m.geometry;r.m.geometry=g;old.dispose()};
  function apply(id){if(!OUTFITS.some(o=>o.id===id))id='school';
    const pal=outfitPal(id,skin,hair),key=id==='school'?key0:id==='flf'?[fem,true,skin,hair].join('_'):[fem,id,skin,hair].join('_');
    // áo Đoàn: tay dài xắn tới khuỷu (armLlong/armRlong trong dthu_character.py); bộ khác: tay ngắn
    const trousers=id==='formal'&&P==='PF_'&&CH.PT_torso;
    if(parts.skirt)parts.skirt.visible=!trousers;
    const src=n=>trousers&&CH['PT_'+n]?'PT_'+n:P+n+(id==='youth'&&/^arm/.test(n)&&CH[P+n+'long']?'long':'');
    for(const n of['torso','legL','legR','armL','armR'])parts[n].children[0].geometry=bakedGeo(src(n),pal,key);
    if(RIG)for(const[k,n]of[['ll','legL'],['rl','legR'],['la','armL'],['ra','armR']])reskin(RIG[k],bakedGeo(src(n),pal,key));
    if(me.levels[1])me.levels[1].object.geometry=bakedGeo(P+'lod',pal,key);
    parts.lanyard.visible=id==='school'||id==='formal';parts.logoDThU.visible=parts.lanyard.visible||id==='association';parts.logoFLF.visible=parts.flfPrint.visible=id==='flf';
    if(acc.sleeve)acc.sleeve.forEach(m=>m.visible=id==='association');
    if(acc.badge)acc.badge.visible=id==='youth';if(acc.lockup)acc.lockup.visible=id==='youth';acc.pocketsY.visible=id==='youth';acc.pocketsA.visible=acc.tie.visible=id==='association';
    document.querySelectorAll('#wardgrid button').forEach(b=>b.classList.toggle('on',b.dataset.id===id));
    {const ce=document.getElementById('choutfit');if(ce)ce.textContent='Trang phục: '+OUTFITS.find(o=>o.id===id).n}
    try{localStorage.setItem('dthu_outfit',id)}catch(e){}
    WARD.cur=id}
  return {apply,cur:'school',fs}})():null;
let WARD=mkWARD();
// ===== Giới tính nhân vật chính (tab Giới tính): thay bộ phận tại chỗ bằng mẫu nam/nữ theo file tham chiếu (dthu_player.py),
// rồi dựng lại chân/tay có khớp khi đạp xe (RIG) và tủ đồ (WARD) cho mẫu mới, giữ nguyên bộ trang phục đang mặc.
const HAS_PL=!!(CH&&CH.PM_torso&&CH.PF_torso);
function setGender(g){if(!HAS_PL||!me.levels)return;const fem=g==='f',P=fem?'PF_':'PM_',hi=me.levels[0].object;
  try{localStorage.setItem('dthu_gender',fem?'f':'m')}catch(e){}
  document.querySelectorAll('#gendergrid button').forEach(b=>b.classList.toggle('on',b.dataset.g===(fem?'f':'m')));
  {const ce=document.getElementById('chgender');if(ce)ce.textContent='Giới tính: '+(fem?'Nữ':'Nam')}
  const ns=me.children.find(c=>c.isSprite);if(ns)ns.position.y=fem?2.0:2.2;   // thẻ tên theo chiều cao (nam 1,82 m / nữ 1,61 m)
  if(hi.userData.P===P)return;
  if(BIKE&&BIKE.riding)bikeDismount();JB.sit=false;JB.sitT=0;JB.rig=false;
  const outfit=WARD?WARD.cur:'school',{skin,hair}=hi.userData;
  hi.clear();const nh=studentHi(fem,skin,hair,false,false,P);[...nh.children].forEach(c=>hi.add(c));hi.userData=nh.userData;
  me.userData={...nh.userData,legK:fem?.65:1};
  RIG=mkRIG();WARD=mkWARD();if(WARD)WARD.apply(outfit)}
// ===== Bảng NHÂN VẬT (nút 👤 / phím O): các mục con dạng tab – Trang phục, Tên hiển thị; chức năng nhân vật mới thêm tab vào đây =====
{const panel=document.getElementById('wardrobe'),grid=document.getElementById('wardgrid'),ob=document.getElementById('outfit'),hex=c=>'#'+c.toString(16).padStart(6,'0');
  const tab=k=>{panel.querySelectorAll('.ch-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===k));panel.querySelectorAll('.ch-sec').forEach(s=>s.hidden=s.dataset.sec!==k)};
  panel.querySelectorAll('.ch-tabs button').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
  if(!WARD){panel.querySelector('[data-tab="outfit"]').remove();panel.querySelector('[data-sec="outfit"]').remove();tab('name')}
  else{OUTFITS.forEach(o=>{const b=document.createElement('button');b.dataset.id=o.id;
      b.innerHTML=`<span class="sw" style="background:linear-gradient(135deg,${hex(o.c[0])} 58%,${hex(o.c[1])} 58%)"></span><span><b>${o.n}</b><small>${o.d}</small></span>`;
      b.onclick=()=>WARD.apply(o.id);grid.appendChild(b)});
    let saved='formal';try{saved=localStorage.getItem('dthu_outfit')||'formal'}catch(e){}
    WARD.apply(saved)}
  // ----- thẻ tên trên đầu (thay mũi tên đỏ): sprite luôn quay về camera, chữ trắng trên nền xanh đêm viền neon
  me.children.filter(c=>c.isMesh&&c.geometry&&c.geometry.type==='ConeGeometry').forEach(c=>me.remove(c));
  const NT={c:document.createElement('canvas')};NT.c.width=512;NT.c.height=128;NT.t=new THREE.CanvasTexture(NT.c);NT.t.colorSpace=THREE.SRGBColorSpace;NT.t.anisotropy=4;
  NT.s=new THREE.Sprite(new THREE.SpriteMaterial({map:NT.t,transparent:true,depthWrite:false}));NT.s.position.y=2.2;NT.s.renderOrder=5;me.add(NT.s);
  const drawName=n=>{const k=NT.c.getContext('2d'),W=512,H=128;k.clearRect(0,0,W,H);k.font=`800 58px ${FF}`;const tw=Math.min(470,k.measureText(n).width),bw=tw+56,x0=(W-bw)/2;
    k.fillStyle='rgba(6,20,40,.82)';k.strokeStyle='#46e3ff';k.lineWidth=5;k.beginPath();k.moveTo(x0+14,18);k.lineTo(x0+bw,18);k.lineTo(x0+bw,H-30);k.lineTo(x0+bw-14,H-16);k.lineTo(x0,H-16);k.lineTo(x0,32);k.closePath();k.fill();k.stroke();
    k.fillStyle='#ffffff';k.textAlign='center';k.textBaseline='middle';k.shadowColor='#46e3ff';k.shadowBlur=10;k.fillText(n,W/2,H/2+1,470);k.shadowBlur=0;
    NT.t.needsUpdate=true;NT.s.scale.set(1.5*Math.max(.45,bw/W),.375,1)};
  const inp=document.getElementById('nameinp'),nameEl=document.getElementById('chname');
  const setName=n=>{n=(n||'').replace(/\s+/g,' ').trim().slice(0,20)||'Sinh viên DThU';drawName(n);nameEl.textContent=n;inp.value=n;try{localStorage.setItem('dthu_name',n)}catch(e){}};
  let sn='';try{sn=localStorage.getItem('dthu_name')||''}catch(e){}setName(sn);
  // công tắc bật/tắt thẻ tên trên đầu (nhớ trong trình duyệt)
  const shw=document.getElementById('nameshow'),setShow=v=>{NT.s.visible=v;shw.checked=v;try{localStorage.setItem('dthu_name_show',v?'1':'0')}catch(e){}};
  {let v='1';try{v=localStorage.getItem('dthu_name_show')??'1'}catch(e){}setShow(v!=='0')}
  shw.onchange=()=>setShow(shw.checked);
  document.getElementById('namesave').onclick=()=>setName(inp.value);
  ['keydown','keyup'].forEach(t=>inp.addEventListener(t,e=>{e.stopPropagation();if(t==='keydown'&&e.key==='Enter'&&!e.isComposing)setName(inp.value)}));   // gõ tên không làm nhân vật đi / thoát
  // Bàn phím Android (Gboard Telex/VNI…) ghép dấu qua "composition": KHÔNG dùng maxlength (Chrome Android làm hỏng bộ gõ tiếng Việt),
  // chỉ cắt còn 20 ký tự sau khi ghép xong 1 chữ
  {const cut=()=>{if(inp.value.length>20)inp.value=inp.value.slice(0,20)};inp.addEventListener('compositionend',cut);inp.addEventListener('input',e=>{if(!e.isComposing)cut()})}
  // tab Giới tính: nam / nữ theo 2 file mẫu tham chiếu (nhớ trong trình duyệt)
  if(!HAS_PL){panel.querySelector('[data-tab="gender"]').remove();panel.querySelector('[data-sec="gender"]').remove()}
  else{document.querySelectorAll('#gendergrid button').forEach(b=>b.onclick=()=>setGender(b.dataset.g));setGender(PGEN)}
  tab(WARD?'outfit':(HAS_PL?'gender':'name'));
  // mở bảng: quay camera ra phía trước nhân vật để thấy rõ áo & thẻ tên
  const open=on=>{panel.hidden=!on;ob.classList.toggle('on',on);if(!on&&document.activeElement===inp)inp.blur();
    if(on&&walk&&!(BIKE&&BIKE.riding)){const fs=WARD?WARD.fs:1,ry=me.rotation.y,fx=Math.sin(ry)*fs,fzz=Math.cos(ry)*fs;
      controls.target.set(me.position.x,me.position.y+1.35,me.position.z);camera.position.set(me.position.x+fx*3.4,me.position.y+1.8,me.position.z+fzz*3.4);tw=null}};
  ob.onclick=()=>open(panel.hidden);document.getElementById('wardx').onclick=()=>open(false);
  addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.repeat)return;if(e.code==='KeyO'&&walk)open(panel.hidden)});
  new MutationObserver(()=>{if(!document.body.classList.contains('walking'))open(false)}).observe(document.body,{attributes:true,attributeFilter:['class']})}
// ===== TÚI ĐỒ (bảng Nhân vật › 🎒 Túi đồ) – cập nhật 21/11/2026 =====
// • Balo DThU đeo sau lưng · Bình giữ nhiệt cầm tay trái · Đèn pin cầm tay phải (tự sáng khi chiều tối) – bật/tắt từng món; đạp xe thì bình & đèn pin để trong rổ xe.
// • 20 thẻ giữ xe No.0310 rơi rải rác khắp trường (cột sáng xanh để dễ thấy) – đi bộ / đạp xe tới gần để nhặt; đủ 20 thẻ nhận giấy khen ghi tên người chơi.
// • Đèn pha xe đạp: chiều tối / ban đêm sáng theo tốc độ (như đèn dynamo) – dừng xe hoặc đạp chậm thì yếu dần rồi tắt.
// Lựa chọn túi đồ và các thẻ đã nhặt được nhớ trong trình duyệt (localStorage).
const BAG=(()=>{const ld=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}},sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
  const ON=Object.assign({balo:false,thermos:false,torch:false},ld('dthu_bag',{}));
  const prep=o=>{o.traverse(m=>{if(m.isMesh)m.castShadow=true});return o};
  const balo=ACC.balo?prep(ACC.balo.clone(true)):null,thermos=ACC.thermos?prep(ACC.thermos.clone(true)):null;
  // đèn pin (gói phụ kiện không có → dựng bằng khối): thân nhôm đen, tay cầm cao su, nút đỏ, kính đèn; trục chiếu theo +Z
  const torch=(()=>{const g=new THREE.Group(),al=new THREE.MeshStandardMaterial({color:0x1d2228,metalness:.7,roughness:.35}),rub=new THREE.MeshStandardMaterial({color:0x0e0f11,roughness:.85});
    const cyl=(r1,r2,h,m,z)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,18),m);o.rotation.x=Math.PI/2;o.position.z=z;g.add(o);return o};
    cyl(.016,.016,.13,al,0);cyl(.026,.018,.045,al,.085);cyl(.0175,.0175,.05,rub,-.03);
    const bt=new THREE.Mesh(new THREE.BoxGeometry(.008,.006,.014),new THREE.MeshStandardMaterial({color:0xd8262e}));bt.position.set(0,.017,.02);g.add(bt);
    const lens=new THREE.Mesh(new THREE.CircleGeometry(.022,20),new THREE.MeshBasicMaterial({color:0x6f6f6f}));lens.position.z=.1082;g.add(lens);
    const L=new THREE.SpotLight(0xfff4dc,0,30,.42,.6,1.3),tg=new THREE.Object3D();L.position.z=.11;tg.position.z=5;g.add(L,tg);L.target=tg;
    g.traverse(m=>{if(m.isMesh)m.castShadow=true});return {g,L,lens,k:0}})();
  // đèn pha xe đạp: dưới đáy rổ, phía trước phuộc
  const bl=BIKE?(()=>{const g=new THREE.Group();g.position.set(0,-.085,.578);BIKE.fork.add(g);
    const sh=new THREE.Mesh(new THREE.CylinderGeometry(.034,.027,.056,18),new THREE.MeshStandardMaterial({color:0x1b1d21,metalness:.55,roughness:.4}));sh.rotation.x=Math.PI/2;sh.castShadow=true;g.add(sh);
    const lens=new THREE.Mesh(new THREE.CircleGeometry(.029,18),new THREE.MeshBasicMaterial({color:0x666666}));lens.position.z=.0285;g.add(lens);
    // điểm ngắm đặt trong thế giới (cập nhật mỗi khung hình: mặt đường ~7 m trước xe) – khung phuộc nghiêng theo trục lái nên không ngắm theo khung cục bộ
    const L=new THREE.SpotLight(0xfff1d0,0,42,.52,.35,1),tg=new THREE.Object3D();L.position.z=.03;g.add(L);scene.add(tg);L.target=tg;return {g,L,lens,tg,k:0}})():null;
  const lensCol=(m,k)=>m.color.setRGB(.42+.58*k,.42+.55*k,.42+.42*k);
  // ---- gắn phụ kiện vào nhân vật (tính lại khi đổi giới tính / trang phục)
  const handOf=part=>{const m=part&&part.children.find(c=>c.isMesh),g=m&&m.geometry;if(!g)return new THREE.Vector3(0,-.6,0);if(g.userData.hand)return g.userData.hand;
    const P=g.attributes.position,b=new THREE.Vector3();let L=0;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),d=x*x+y*y+z*z;if(d>L){L=d;b.set(x,y,z)}}
    return g.userData.hand=b.multiplyScalar(.93)};
  const put=(o,p,x,y,z)=>{if(o.parent!==p)p.add(o);o.position.set(x,y,z)};
  // quai balo đeo qua vai xuống trước ngực (quai trong mô hình balo chỉ ở phía sau lưng): ống mềm bám theo bề mặt thân áo (dò tia),
  // đi từ balo → đỉnh vai → trước ngực → vòng dưới nách về đáy balo; dựng lại khi đổi giới tính / trang phục
  const strapM=new THREE.MeshStandardMaterial({color:0x14161a,roughness:.78}),buckM=new THREE.MeshStandardMaterial({color:0x2a2d33,metalness:.5,roughness:.4});
  function mkStraps(hi,tor,tm,fs,sc,sy){const g=new THREE.Group();g.name='baloStraps';const geo=tm.geometry;geo.computeBoundingBox();const bb=geo.boundingBox;
    const T=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));T.position.copy(tor.position);T.quaternion.copy(tor.quaternion);T.updateMatrixWorld(true);
    const rc=new THREE.Raycaster(),o=new THREE.Vector3(),d=new THREE.Vector3(),zc=tor.position.z+(bb.min.z+bb.max.z)/2,off=.014*sc;
    const surf=(x,y,side)=>{o.set(x,y,zc+side*fs*2);d.set(0,0,-side*fs);rc.set(o,d);const h=rc.intersectObject(T,false)[0];return h?h.point.z+side*fs*off:tor.position.z+(side*fs>0?bb.max.z:bb.min.z)};
    const top=x=>{o.set(x,tor.position.y+bb.max.y+1,zc);d.set(0,-1,0);rc.set(o,d);const h=rc.intersectObject(T,false)[0];return h?h.point.y+off:sy+.04*sc};
    const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
    for(const s of[-1,1]){const x=s*.088*sc,ty=Math.min(top(x),sy+.06*sc);
      const pts=[V3(x*1.02,sy-.16*sc,surf(x,sy-.16*sc,-1)),V3(x,ty-.03*sc,zc+(surf(x,ty-.03*sc,-1)-zc)*.75),V3(x,ty,zc),V3(x,ty-.03*sc,zc+(surf(x,ty-.03*sc,1)-zc)*.8),
        V3(x*.98,sy-.09*sc,surf(x*.98,sy-.09*sc,1)),V3(x*1.08,sy-.21*sc,surf(x*1.08,sy-.21*sc,1)),V3(s*.132*sc,sy-.30*sc,surf(s*.132*sc,sy-.30*sc,1)),
        V3(s*.158*sc,sy-.35*sc,zc),V3(s*.13*sc,sy-.40*sc,surf(s*.13*sc,sy-.40*sc,-1)-fs*.02*sc)];
      const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),64,.013*sc,6,false),strapM);m.scale.set(1,1,1);m.castShadow=true;g.add(m);
      const bk=new THREE.Mesh(new THREE.BoxGeometry(.036*sc,.022*sc,.01*sc),buckM);bk.position.copy(pts[5]).add(V3(0,0,fs*.006*sc));g.add(bk)}   // khoá điều chỉnh trước ngực
    return g}
  const V=new THREE.Vector3();
  function wear(){const hi=me.levels&&me.levels[0].object;if(!hi||!hi.userData.la)return;const u=hi.userData,fs=WARD?WARD.fs:1,riding=!!(BIKE&&BIKE.riding),rig=!!(RIG&&RIG.la.m.visible);
    if(balo){balo.visible=ON.balo;if(ON.balo){const tor=hi.children.find(c=>c.userData.cn==='torso'),tm=tor&&tor.children.find(c=>c.isMesh);
      if(tm&&balo.userData.fitP!==tm.geometry.uuid){tm.geometry.computeBoundingBox();const bb=tm.geometry.boundingBox,back=tor.position.z+(fs>0?bb.min.z:bb.max.z),sc=u.la.position.y/1.464;
        balo.scale.setScalar(sc);balo.rotation.set(0,fs>0?Math.PI:0,0);balo.position.set(0,u.la.position.y-.45*sc,back-fs*.13*sc);balo.userData.fitP=tm.geometry.uuid;
        if(balo.userData.straps){balo.userData.straps.parent&&balo.userData.straps.parent.remove(balo.userData.straps);balo.userData.straps.traverse(m=>{if(m.geometry)m.geometry.dispose()})}
        balo.userData.straps=mkStraps(hi,tor,tm,fs,sc,u.la.position.y)}
      if(balo.parent!==hi)hi.add(balo);const st=balo.userData.straps;if(st&&st.parent!==hi)hi.add(st)}
      if(balo.userData.straps)balo.userData.straps.visible=ON.balo}
    // tay: bộ phận tay cứng (u.la/u.ra) hoặc xương cẳng tay khi đang ngồi (RIG hiện); đạp xe → để vào rổ
    const holdIn=(o,side,x0)=>{if(riding&&BIKE){put(o,BIKE.fork,x0,-.035,.4);return 'basket'}
      const part=side==='l'?u.la:u.ra,h=handOf(part);
      if(rig){const r=side==='l'?RIG.la:RIG.ra;put(o,r.b1,h.x,h.y+r.a,h.z);return 'rig'}
      put(o,part,h.x,h.y,h.z);return 'hand'};
    // bình: nằm TRƯỚC lòng bàn tay (lệch ra trước ~7 cm theo hướng mặt nhân vật, bán kính bình 3,6 cm) để ngón tay ôm phần trên của bình, không xuyên qua tay
    if(thermos){thermos.visible=ON.thermos;if(ON.thermos){const dock=ON.balo&&balo&&!riding;
      if(dock)put(thermos,hi,balo.position.x+.18*balo.scale.x,balo.position.y+.05,balo.position.z);
      const w=dock?'basket':holdIn(thermos,'l',.055);thermos.rotation.set(0,0,0);if(w!=='basket'){thermos.position.y-=.15;thermos.position.z+=fs*.052}}}
    torch.g.visible=ON.torch;if(ON.torch){const w=holdIn(torch.g,'r',-.06);
      if(w==='basket'){torch.g.rotation.set(-.15,0,0);torch.g.position.y+=.02}
      else torch.g.rotation.set(w==='hand'?-u.ra.rotation.x:0,fs>0?0:Math.PI,0);torch.where=w}else torch.where=null}
  // ---- 20 thẻ giữ xe
  const CARDS={items:null,got:new Set(ld('dthu_cards',[])),group:new THREE.Group(),N:20};scene.add(CARDS.group);
  function initCards(){const rnd=(s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296})(310);   // vị trí cố định (hạt giống 0310)
    const pts=[],ok=(x,z,paved)=>!blocked(x,z,1.1)&&walkY(x,z,0)<.3&&!(typeof POND_Y==='function'&&POND_Y(x,z)!==null)&&(!paved||groundY(x,z)>.05)&&pts.every(p=>Math.hypot(p.x-x,p.z-z)>24)&&Math.hypot(x-X(1262),z-Z(925)+22)>6;
    for(let pass=0;pass<2&&pts.length<CARDS.N;pass++)for(let i=0;i<8000&&pts.length<CARDS.N;i++){const x=-265+rnd()*530,z=-122+rnd()*228;if(ok(x,z,pass===0))pts.push({x,z})}
    CARDS.items=pts.map((p,i)=>{const g=new THREE.Group(),y=groundY(p.x,p.z);g.position.set(p.x,y,p.z);
      // thẻ nhỏ (≈ 21 cm, ×2,5 thẻ thật), lơ lửng thấp, xoay chậm – không cột sáng / vòng sáng
      if(ACC.card){const c=ACC.card.clone(true);c.scale.setScalar(2.5);c.position.y=.55;c.traverse(m=>{if(m.isMesh)m.castShadow=true});g.add(c);g.userData.card=c}
      const got=CARDS.got.has(i);g.visible=!got;CARDS.group.add(g);return {i,x:p.x,z:p.z,y,g,got,ph:rnd()*6}})}
  // nhặt thẻ: cất vào túi đồ (không hiện trên người) và mở bảng xem thẻ – có số thẻ còn thiếu
  function collect(c){c.got=true;c.g.visible=false;CARDS.got.add(c.i);sv('dthu_cards',[...CARDS.got]);ui();viewCard(true)}
  // ---- giao diện: chip đếm thẻ, thông báo nhanh, tab Túi đồ, giấy khen
  const css=document.createElement('style');css.textContent=`
    #cardhud{position:fixed;z-index:14;right:calc(env(safe-area-inset-right,0px) + 12px);top:calc(env(safe-area-inset-top,0px) + 58px);display:none;padding:4px 10px;border-radius:999px;background:rgba(6,20,40,.72);border:1px solid rgba(127,233,255,.55);color:#fff;font:700 13px system-ui,sans-serif;pointer-events:none}
    body.walking #cardhud{display:block}body.clean #cardhud{display:none!important}#cardhud.full{border-color:#ffd400;color:#ffe680}
    #bagtoast{position:fixed;z-index:40;left:50%;top:28%;transform:translate(-50%,-50%) scale(.9);padding:10px 18px;border-radius:14px;background:rgba(6,20,40,.86);border:1px solid rgba(127,233,255,.7);color:#fff;font:800 16px system-ui,sans-serif;opacity:0;transition:opacity .25s,transform .25s;pointer-events:none;white-space:nowrap}
    #bagtoast.show{opacity:1;transform:translate(-50%,-50%) scale(1)}
    #wardrobe .bag-item small,#wardrobe .bag-cards small{display:block;opacity:.75;font-size:11.5px;margin-top:2px;line-height:1.35}
    #wardrobe .bag-cards{margin-top:14px;padding-top:10px;border-top:1px solid rgba(70,227,255,.25)}
    #wardrobe .bag-bar{height:8px;margin:8px 0 4px;background:rgba(255,255,255,.12)}#wardrobe .bag-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#46e3ff,#ffd400);transition:width .3s}
    #wardrobe .bag-cards .ch-row{margin-top:8px}#wardrobe .bag-cards button[disabled]{opacity:.45;cursor:default}
    #cert{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:rgba(4,10,20,.72)}#cert[hidden]{display:none}
    #cert .cb{width:min(940px,calc(100vw - 20px));max-height:calc(100vh - 20px);overflow:auto;box-sizing:border-box;padding:12px;background:#0b1d36;border:1px solid rgba(255,212,0,.6);border-radius:14px;color:#fff;position:relative}
    #cert h3{margin:0 40px 8px 2px;font:800 16px system-ui,sans-serif;color:#ffe680}#cert canvas{display:block;width:100%;height:auto;border-radius:6px;box-shadow:0 6px 30px rgba(0,0,0,.5)}
    #cert .x{position:absolute;right:10px;top:8px;width:30px;height:30px;padding:0}#cert .row{display:flex;gap:8px;margin-top:10px}#cert input{flex:1;min-width:0;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#fff;font:600 14px system-ui,sans-serif}
    #cert small{display:block;margin-top:6px;opacity:.7;font-size:11.5px}
    #wardrobe .bag-thumbs{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-top:8px}
    #wardrobe .bag-thumbs b{display:block;aspect-ratio:85.6/54;border:1px dashed rgba(70,227,255,.35);background:rgba(0,0,0,.25) center/cover no-repeat;cursor:default}
    #wardrobe .bag-thumbs b.got{border:1px solid rgba(255,255,255,.55);cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.4)}
    #cardview{position:fixed;inset:0;z-index:49;display:grid;place-items:center;background:rgba(4,10,20,.6)}#cardview[hidden]{display:none}
    #cardview .cb{width:min(520px,calc(100vw - 20px));max-height:calc(100vh - 20px);overflow:auto;box-sizing:border-box;padding:14px;background:#0b1d36;border:1px solid rgba(70,227,255,.6);border-radius:14px;color:#fff;position:relative;text-align:center}
    #cardview h3{margin:0 34px 10px;font:800 15px system-ui,sans-serif;color:#7fe9ff}#cardview canvas{display:block;width:100%;height:auto;border-radius:12px;box-shadow:0 8px 26px rgba(0,0,0,.55);transition:transform .35s}
    #cardview canvas.flip{transform:rotateY(180deg) scaleX(-1)}#cardview p{margin:12px 0 4px;font:700 14px system-ui,sans-serif}#cardview p b{color:#ffe680}
    #cardview .x{position:absolute;right:10px;top:8px;width:30px;height:30px;padding:0}#cardview .row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:10px}
    @media (max-width:760px),(max-height:560px){#cardhud{top:calc(env(safe-area-inset-top,0px) + 44px);right:calc(env(safe-area-inset-right,0px) + 6px);font-size:11.5px;padding:3px 8px}#bagtoast{font-size:13px}}`;document.head.appendChild(css);
  const hud=document.createElement('div');hud.id='cardhud';   // không gắn ra màn hình: thẻ cất trong túi đồ (xem ở bảng Nhân vật › Túi đồ)
  const toast=document.createElement('div');toast.id='bagtoast';document.body.appendChild(toast);let toastT=0;
  const flash=t=>{toast.textContent=t;toast.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>toast.classList.remove('show'),2200)};
  const panel=document.getElementById('wardrobe'),tabs=panel.querySelector('.ch-tabs');
  const tb=document.createElement('button');tb.dataset.tab='bag';tb.textContent='🎒 Túi đồ';tabs.appendChild(tb);
  const sec=document.createElement('div');sec.className='ch-sec';sec.dataset.sec='bag';sec.hidden=true;
  const ITEMS=[['balo','🎒 Balo DThU','Đeo sau lưng',!!balo],['thermos','🧴 Bình giữ nhiệt DThU','Cầm tay trái · khi đạp xe để vào rổ xe',!!thermos],['torch','🔦 Đèn pin','Cầm tay phải · tự sáng khi trời chiều tối / ban đêm · đạp xe để vào rổ',true]];
  sec.innerHTML=ITEMS.filter(i=>i[3]).map(([k,n,d])=>`<label class="ch-sw bag-item"><input type="checkbox" data-k="${k}"><span class="ch-tg"></span><span><b>${n}</b><small>${d}</small></span></label>`).join('')+
    `<div class="bag-cards"><b>🎫 Thẻ giữ xe DThU</b> · <span id="bagcount"></span><div class="bag-bar"><i></i></div>
     <small>20 thẻ xe No.0310 rơi rải rác khắp trường (bản đồ nhỏ có chấm vàng). Đi bộ hoặc đạp xe tới gần để nhặt – thẻ được cất vào túi đồ. Nhặt đủ 20 thẻ nhận giấy khen ghi tên bạn. Bấm vào thẻ để xem.</small>
     <div class="bag-thumbs"></div>
     <div class="ch-row"><button id="certbtn">🏆 Xem giấy khen</button><button id="cardreset">Rải lại thẻ</button></div></div>`;
  panel.appendChild(sec);
  tb.onclick=()=>{panel.querySelectorAll('.ch-tabs button').forEach(b=>b.classList.toggle('on',b===tb));panel.querySelectorAll('.ch-sec').forEach(s=>s.hidden=s!==sec);ui()};
  sec.querySelectorAll('input[data-k]').forEach(c=>{c.checked=!!ON[c.dataset.k];c.onchange=()=>{ON[c.dataset.k]=c.checked;sv('dthu_bag',ON);flash((c.checked?'Đã mang ':'Đã cất ')+ITEMS.find(i=>i[0]===c.dataset.k)[1])}});
  // ảnh 2 mặt thẻ lấy từ texture trong GLB thẻ xe (mặt trước / mặt sau quy định)
  const cardImg={};if(ACC.card)ACC.card.traverse(m=>{if(m.isMesh&&m.material&&m.material.map){const k=/Front/.test(m.name)?'front':/Back/.test(m.name)?'back':null;if(k)cardImg[k]=m.material.map.image}});
  // texture glTF (flipY=false) lưu ảnh theo chiều ngược canvas → lật dọc khi vẽ ra 2D
  const drawCardImg=(k,im,w,h)=>{k.save();k.translate(0,h);k.scale(1,-1);k.drawImage(im,0,0,w,h);k.restore()};
  const thumbURL=(()=>{try{const im=cardImg.front;if(!im)return '';const c=document.createElement('canvas');c.width=214;c.height=135;drawCardImg(c.getContext('2d'),im,214,135);return c.toDataURL('image/jpeg',.82)}catch(e){return ''}})();
  const thumbs=sec.querySelector('.bag-thumbs');for(let i=0;i<CARDS.N;i++){const b=document.createElement('b');b.title='Chưa nhặt';thumbs.appendChild(b)}
  thumbs.onclick=e=>{const b=e.target.closest('b.got');if(b)viewCard(true)};
  // bảng xem thẻ (mở khi nhặt, hoặc bấm thẻ trong túi đồ): mặt trước / lật xem mặt sau, số thẻ đã có và còn thiếu
  const cv=document.createElement('div');cv.id='cardview';cv.hidden=true;
  cv.innerHTML=`<div class="cb" role="dialog" aria-label="Thẻ giữ xe"><button class="x" title="Cất vào túi đồ">✕</button><h3>🎫 Thẻ giữ xe DThU · No.0310</h3><canvas width="1024" height="646"></canvas><p></p>
    <div class="row"><button class="flipb">↻ Lật thẻ</button><button class="certb on" hidden>🏆 Xem giấy khen</button><button class="keep">🎒 Cất vào túi đồ</button></div></div>`;
  document.body.appendChild(cv);
  const vcv=cv.querySelector('canvas'),vk=vcv.getContext('2d');let back=false;
  const drawFace=()=>{const im=back?cardImg.back:cardImg.front;vk.fillStyle='#fff';vk.fillRect(0,0,1024,646);if(im)drawCardImg(vk,im,1024,646)};
  function viewCard(show){cv.hidden=!show;if(!show)return;back=false;drawFace();const n=CARDS.got.size,N=CARDS.N,left=N-n;
    cv.querySelector('p').innerHTML=left>0?`Bạn đã có <b>${n}/${N}</b> thẻ · còn <b>${left}</b> thẻ nữa là đủ nhận giấy khen`:`🎉 Đủ <b>${N}/${N}</b> thẻ! Bạn đã nhận giấy khen`;
    cv.querySelector('.certb').hidden=left>0;if(left<=0)sv('dthu_cert_seen',true)}
  cv.querySelector('.flipb').onclick=()=>{back=!back;vcv.classList.add('flip');setTimeout(()=>{drawFace();vcv.classList.remove('flip')},180)};
  cv.querySelector('.keep').onclick=cv.querySelector('.x').onclick=()=>viewCard(false);
  cv.querySelector('.certb').onclick=()=>{viewCard(false);cert(true)};cv.addEventListener('click',e=>{if(e.target===cv)viewCard(false)});
  addEventListener('keydown',e=>{if(e.code==='Escape'&&!cv.hidden){viewCard(false);e.stopPropagation()}},true);
  function ui(){const n=CARDS.got.size,N=CARDS.N;hud.innerHTML=`🎫 <b>${n}</b>/${N}`;hud.classList.toggle('full',n>=N);
    [...thumbs.children].forEach((b,i)=>{const g=i<n;b.classList.toggle('got',g);b.style.backgroundImage=g&&thumbURL?`url(${thumbURL})`:'';b.title=g?'Bấm để xem thẻ':'Chưa nhặt'});
    const bc=sec.querySelector('#bagcount');if(bc)bc.textContent=`${n}/${N}`;sec.querySelector('.bag-bar i').style.width=(n/N*100)+'%';
    const cb=sec.querySelector('#certbtn');cb.disabled=n<N;cb.title=n<N?`Cần nhặt thêm ${N-n} thẻ`:'Mở giấy khen'}
  sec.querySelector('#certbtn').onclick=()=>cert(true);
  sec.querySelector('#cardreset').onclick=()=>{if(!confirm('Rải lại 20 thẻ xe khắp trường và đặt lại số thẻ đã nhặt về 0?'))return;
    CARDS.got.clear();sv('dthu_cards',[]);sv('dthu_cert_seen',false);if(CARDS.items)CARDS.items.forEach(c=>{c.got=false;c.g.visible=true});ui();flash('Đã rải lại 20 thẻ xe')};
  // giấy khen: nền Giấy khen.svg (đã bỏ chữ "Tên") + tên người chơi bằng phông Great Vibes (có dấu tiếng Việt), lưu được thành ảnh
  const cbox=document.createElement('div');cbox.id='cert';cbox.hidden=true;
  cbox.innerHTML=`<div class="cb" role="dialog" aria-label="Giấy khen"><button class="x" title="Đóng">✕</button><h3>🏆 Giấy khen – nhặt đủ 20 thẻ giữ xe DThU</h3><canvas width="2246" height="1588"></canvas>
    <div class="row"><input id="certname" type="text" lang="vi" inputmode="text" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Tên của bạn"><button id="certsave" class="on">💾 Lưu ảnh</button></div><small>Tên trên giấy khen là tên hiển thị của nhân vật – sửa ở đây cũng đổi tên hiển thị.</small></div>`;
  document.body.appendChild(cbox);
  const ccv=cbox.querySelector('canvas'),cin=cbox.querySelector('#certname');
  const curName=()=>{let n='';try{n=localStorage.getItem('dthu_name')||''}catch(e){}return n||'Sinh viên DThU'};
  async function drawCert(n){const k=ccv.getContext('2d');k.fillStyle='#fff';k.fillRect(0,0,2246,1588);if(CERT_IMG)k.drawImage(CERT_IMG,0,0,2246,1588);
    try{await document.fonts.load('160px "Great Vibes"',n)}catch(e){}
    let fz=176;const font=()=>`${fz}px "Great Vibes","Segoe Script","Brush Script MT",cursive`;k.font=font();while(k.measureText(n).width>1300&&fz>70){fz-=6;k.font=font()}
    k.fillStyle='#061d55';k.textAlign='center';k.textBaseline='alphabetic';k.fillText(n,1123,872)}
  function cert(show){if(CARDS.got.size<CARDS.N)return;cbox.hidden=!show;if(show){cin.value=curName();drawCert(cin.value)}}
  cbox.querySelector('.x').onclick=()=>cert(false);cbox.addEventListener('click',e=>{if(e.target===cbox)cert(false)});
  ['keydown','keyup'].forEach(t=>cin.addEventListener(t,e=>e.stopPropagation()));
  cin.oninput=e=>{if(e&&e.isComposing)return;if(cin.value.length>30)cin.value=cin.value.slice(0,30);drawCert(cin.value.trim()||'Sinh viên DThU')};
  cin.addEventListener('compositionend',()=>cin.oninput(null));
  cin.onchange=()=>{const ni=document.getElementById('nameinp'),ns=document.getElementById('namesave');if(ni&&ns){ni.value=cin.value;ns.click()}};
  cbox.querySelector('#certsave').onclick=()=>{const n=cin.value.trim()||curName(),slug=n.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'');
    drawCert(n).then(()=>ccv.toBlob(b=>saveBlob(b,'Giay-khen-DThU-'+(slug||'nguoi-choi')+'.jpg'),'image/jpeg',.92))};
  addEventListener('keydown',e=>{if(e.code==='Escape'&&!cbox.hidden){cert(false);e.stopPropagation()}},true);
  ui();
  // ---- mỗi khung hình (gọi từ stepWalk)
  function step(dt){if(!CARDS.items)initCards();wear();
    const night=1-THREE.MathUtils.smoothstep(SUN_EL,.15,.4),t=performance.now()/1000;
    // đèn pin: sáng khi cầm trên tay lúc chiều tối (để trong rổ thì tắt)
    {const tk=ON.torch&&walk&&torch.where&&torch.where!=='basket'?night:0;torch.k+=(tk-torch.k)*Math.min(1,dt*4);torch.L.intensity=torch.k*28;lensCol(torch.lens.material,torch.k)}
    // đèn xe: theo tốc độ (dynamo) – dưới ~2 km/h tắt, ~15 km/h sáng hết; sáng lên nhanh, tắt dần chậm
    if(bl){const sp=BIKE.riding?Math.abs(BIKE.v):0,tk=night*THREE.MathUtils.smoothstep(sp,.6,4.2);bl.k+=(tk-bl.k)*Math.min(1,dt*(tk>bl.k?3:1.4));bl.L.intensity=bl.k*300;lensCol(bl.lens.material,bl.k);
      if(bl.k>.002){const o=BIKE.root.position,h=BIKE.heading+BIKE.steer;bl.tg.position.set(o.x+Math.sin(h)*5,o.y,o.z+Math.cos(h)*5)}}   // ngắm mặt đường ~5 m trước bánh trước: vùng sáng rộng ~4 m
    CARDS.group.visible=walk;if(!walk)return;
    const p=BIKE&&BIKE.riding?BIKE.root.position:me.position,R=BIKE&&BIKE.riding?2.2:1.5;
    for(const c of CARDS.items){if(c.got)continue;const cd=c.g.userData.card;if(cd){cd.rotation.y=t*1.1+c.ph;cd.position.y=.55+Math.sin(t*1.6+c.ph)*.04}
      if(Math.abs(c.x-p.x)<R&&Math.abs(c.z-p.z)<R&&Math.hypot(c.x-p.x,c.z-p.z)<R&&Math.abs(c.y-p.y)<2.5)collect(c)}}
  // chấm vàng các thẻ chưa nhặt trên bản đồ nhỏ
  function drawMini(s){if(!CARDS.items||!walk)return;mk.fillStyle='#ffd400';mk.strokeStyle='rgba(11,27,51,.9)';mk.lineWidth=1.2*s;
    for(const c of CARDS.items){if(c.got)continue;const[x,y]=m2p(c.x,c.z);mk.beginPath();mk.arc(x,y,2.6*s,0,7);mk.fill();mk.stroke()}}
  return {step,drawMini,ON,CARDS}})();
// ===== Thang máy Nhà Khát Vọng (H3): hiện nút khi đứng trước cửa thang máy ở sảnh, trên ban công hoặc sân thượng =====
// nội thất các tòa bldIn chỉ vẽ khi camera trong khoảng 40 m quanh tòa (hoặc nhân vật ở trong) – giữ khung hình mượt
setInterval(()=>{const cp=camera.position,mp=me.position;for(const it of INTERIORS){const d=Math.hypot(cp.x-it.x,cp.z-it.z),dm=Math.hypot(mp.x-it.x,mp.z-it.z);it.g.visible=d<it.r+40||(walk&&dm<it.r+6)}},500);
// (dùng chung cho mọi tòa trong LIFTS; nút ⇅ hiện theo tòa đang đứng, bảng chọn tầng dựng lại khi đổi tòa)
{const lb=document.getElementById('liftbtn'),lp=document.getElementById('liftpanel'),lg=document.getElementById('liftgrid'),lt=document.getElementById('liftt');
 if(!LIFTS.length){lb.remove();lp.remove()}else{let cur=null;
  const loc=L=>{const p=me.position,a=L.hp.rotation.y,c=Math.cos(a),s=Math.sin(a),dx=p.x-L.hp.position.x,dz=p.z-L.hp.position.z;return [dx*c-dz*s,dx*s+dz*c]};
  const go=(L,i)=>{const[,lx,lz,y,face,outCam]=L.stops[i],[x,z,ga]=gXZ(L.hp,lx,lz),a=ga+(face||0);if(BIKE&&BIKE.riding)bikeDismount();if(nav)navClear();dest=null;
    me.position.set(x,y,z);me.rotation.y=a;JB.gt=JB.g=y;JB.y=JB.v=0;JB.sit=false;
    const fx=Math.sin(a),fz=Math.cos(a);controls.target.set(x,y+1.5,z);   // outCam: chỗ hẹp → camera phía trước nhìn chéo vào nhân vật
    if(outCam)camera.position.set(x+fx*4.2+fz*2.2,y+2.4,z+fz*4.2-fx*2.2);else camera.position.set(x-fx*4.5,y+2.6,z-fz*4.5);tw=null;lp.hidden=true};
  const build=L=>{lg.innerHTML='';lt.textContent='⇅ Thang máy · '+L.name;L.stops.forEach((st,i)=>{const b=document.createElement('button');b.textContent=st[0];b.onclick=()=>go(L,i);lg.appendChild(b)})};
  setInterval(()=>{let L=null;if(walk&&!(BIKE&&BIKE.riding))L=LIFTS.find(q=>{const[u,v]=loc(q);return q.near(u,v,JB.gt)})||null;
    if(L!==cur){cur=L;if(L)build(L);lp.hidden=true}lb.hidden=!L},300);
  lb.onclick=()=>{lp.hidden=!lp.hidden};document.getElementById('liftx').onclick=()=>{lp.hidden=true}}}
// ===== Trung tâm Ngoại ngữ – Tin học: đi tới trước mặt tiền → bảng tùy chọn, bấm mở thẳng trang web trên trình duyệt =====
if(window.NNTH_AT){const A=window.NNTH_AT,N='https://nnth.dthu.edu.vn/',REG_U=N+'Register.aspx';
 const GR=[['🌐 Website Trung tâm',[['Website Trung tâm',N]]],
  ['📝 Đăng kí học',[['Tiếng Anh',REG_U],['Tiếng Trung',REG_U],['Lớp HSK',REG_U],['Tiếng Pháp',REG_U],['Tin học cơ bản',REG_U],['Ôn Tin học cơ bản',REG_U]]],
  ['🔎 Tra cứu điểm thi',[['Tra cứu điểm thi',N+'SummaryInformation.aspx']]],
  ['🗓️ Đăng kí thi',[['Thi VSTEP','https://vstep.dthu.edu.vn/'],['Thi HSK','https://hsk.dthu.edu.vn/'],['Thi Tin học cơ bản','https://udcntt.dthu.edu.vn/home']]],
  ['📋 Danh sách lớp học',[['Danh sách lớp',N+'Tracuu_DSLop.aspx']]]];
 const css=document.createElement('style');css.textContent=`#nnthbtn{position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 62px);z-index:16;max-width:calc(100vw - 24px);box-sizing:border-box;padding:8px 16px;border-radius:12px;border:1.5px solid #46e3ff;background:rgba(8,20,40,.85);color:#fff;font:700 14px system-ui,sans-serif;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 4px 16px rgba(0,0,0,.35);animation:nnthIn .3s ease-out}
  #nnthbtn small{font-weight:600;opacity:.75;margin-left:6px}@keyframes nnthIn{from{opacity:0;transform:translate(-50%,-6px)}to{opacity:1;transform:translate(-50%,0)}}
  #nnthp{position:fixed;top:calc(env(safe-area-inset-top,0px) + 56px);left:50%;transform:translateX(-50%);z-index:31;width:min(430px,calc(100vw - 24px));max-height:calc(100vh - 150px);overflow:auto;box-sizing:border-box;padding:12px 14px 14px;border-radius:16px;background:rgba(8,20,40,.92);border:1px solid rgba(70,227,255,.45);color:#fff;font:14px/1.3 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.4)}
  #nnthbtn[hidden],#nnthp[hidden]{display:none}#nnthp h4{margin:0 0 2px;font-size:15px;display:flex;justify-content:space-between;align-items:center;gap:8px;color:#7fe9ff}
  #nnthp h4 button{background:none;border:0;color:#fff;font-size:18px;cursor:pointer;padding:0 4px}#nnthp>small{display:block;opacity:.7;font-size:11.5px;margin-bottom:6px}
  #nnthp .g{margin-top:9px}#nnthp .g b{display:block;font-size:13px;margin-bottom:5px;color:#ffe680}#nnthp .r{display:flex;flex-wrap:wrap;gap:6px}
  #nnthp .r a{flex:1 1 auto;min-width:calc(50% - 6px);box-sizing:border-box;padding:8px 10px;border-radius:9px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.07);color:#fff;text-decoration:none;font-weight:600;font-size:13px;text-align:center}
  #nnthp .r a:active,#nnthp .r a:hover{background:rgba(70,227,255,.22);border-color:#46e3ff}
  @media (max-height:560px){#nnthp{top:calc(env(safe-area-inset-top,0px) + 8px);max-height:calc(100vh - 16px)}#nnthbtn{top:calc(env(safe-area-inset-top,0px) + 52px)}}`;document.head.appendChild(css);
 const btn=document.createElement('button');btn.id='nnthbtn';btn.hidden=true;btn.innerHTML='🏫 Trung tâm Ngoại ngữ – Tin học<small>Bấm để xem</small>';
 const p=document.createElement('div');p.id='nnthp';p.hidden=true;
 p.innerHTML=`<h4><span>🏫 Trung tâm Ngoại ngữ – Tin học</span><button title="Đóng">✕</button></h4><small>Bấm một mục để mở trang trên trình duyệt (cần mạng)</small>`+
  GR.map(([t,L])=>`<div class="g"><b>${t}</b><div class="r">${L.map(([n,u])=>`<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join('')}</div></div>`).join('');
 document.body.append(btn,p);
 // app (Capacitor): điều hướng ra ngoài được chặn lại và mở bằng trình duyệt của máy, game vẫn giữ nguyên; bản web: mở tab mới
 p.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;e.preventDefault();const C=window.Capacitor;
  if(C&&C.isNativePlatform&&C.isNativePlatform())location.href=a.href;else window.open(a.href,'_blank','noopener')});
 p.querySelector('h4 button').onclick=()=>{p.hidden=true;btn.hidden=!inZ};btn.onclick=()=>{p.hidden=false;btn.hidden=true};
 let inZ=false;   // vùng kích hoạt: vỉa hè trước mặt tiền (kể cả chỗ standee) → hiện ô chữ dưới thanh công cụ, bấm vào mới mở bảng
 setInterval(()=>{const q=BIKE&&BIKE.riding?BIKE.root.position:me.position,lx=q.x-A.x,lz=q.z-A.z;
  const z=walk&&lx>-A.W/2-7&&lx<A.W/2+2&&lz>A.D/2&&lz<A.D/2+7;
  if(z!==inZ){inZ=z;if(!z)p.hidden=true}btn.hidden=!z||!p.hidden},300)}
const WP=[[1440,560],[1330,575],[1262,850],[1200,690],[1000,700],[975,500],[975,850],[1150,850],[1500,850],[1620,850],[1300,420],[1400,470],[1220,420],[1090,605],[700,850],[640,780]];
const npcs=[],shirts=[0xffffff,0xe7eef7,0xcfe3f5,0xf4d6d6,0xe9e2c8,0x2455a8];
WP.push([1300,790],[1340,740],[1380,690],[1420,640],[1455,590]);   // đại lộ Cổng A -> Khát Vọng (đông sinh viên như ảnh flycam)
for(let i=0;i<46;i++){const w=WP[i%WP.length],p=student(i%2===0,[0xe2b48c,0xd9a47a,0xf0c8a0][i%3],[0x1d1b1a,0x2a1d14][i%2],i%4===1);void shirts;
  p.position.set(X(w[0])+(Math.random()-.5)*8,0,Z(w[1])+(Math.random()-.5)*8);scene.add(p);npcs.push({p,t:null,s:1.1+Math.random()*.6,w:Math.random()*6,wait:0})}
// sinh viên Khoa Ngoại ngữ (áo FLF xanh – cam): 16 bạn đi lại + 1 nhóm 6 bạn đứng trò chuyện ở sân trong Cổng A
for(let i=0;i<16;i++){const w=WP[(i*3+5)%WP.length],p=student(i%3!==0,[0xe2b48c,0xd9a47a,0xf0c8a0][i%3],[0x1d1b1a,0x2a1d14][i%2],i%3===2,true);
  p.position.set(X(w[0])+(Math.random()-.5)*8,0,Z(w[1])+(Math.random()-.5)*8);scene.add(p);npcs.push({p,t:null,s:1+Math.random()*.5,w:Math.random()*6,wait:0})}
const chat=[];{const cx=X(1345),cz=Z(868);for(let i=0;i<6;i++){const a=i/6*6.283,p=student(i%2===0,[0xe2b48c,0xf0c8a0][i%2],0x1d1b1a,i===3,true);
  p.position.set(cx+Math.cos(a)*1.3,0,cz+Math.sin(a)*1.3);p.rotation.y=Math.atan2(-Math.cos(a),-Math.sin(a));scene.add(p);chat.push(p)}colliders.push({x:cx,z:cz,hw:1.8,hd:1.8,r:0})}
let npcPlanAt=0,chatGround=false;
function stepNpc(n,dt){const p=n.p,o=p.position;
  if(!chatGround){chatGround=true;chat.forEach(c=>c.position.y=groundY(c.position.x,c.position.z))}  // nhóm đứng trò chuyện: đặt lên mặt sân
  o.y+=(groundY(o.x,o.z)-o.y)*Math.min(1,dt*12);                                                       // đứng trên mặt đường, không lún
  if(n.wait>0){n.wait-=dt;limbs(p,0);return}
  if(!n.path){const now=performance.now();if(now<npcPlanAt){limbs(p,0);return}npcPlanAt=now+30; // tối đa ~33 lần tìm đường mỗi giây
    ASTAR_MAX=20000;const w=WP[(Math.random()*WP.length)|0],r=navPlan(o.x,o.z,{x:X(w[0])+(Math.random()-.5)*10,z:Z(w[1])+(Math.random()-.5)*10});ASTAR_MAX=1e9; // NPC: giới hạn số ô tìm
    if(!r.pts||r.pts.length<2){n.wait=.5+Math.random();return}n.path=r.pts;n.pi=1;n.stuck=0}
  const t=n.path[n.pi],dx=t.x-o.x,dz=t.z-o.z,d=Math.hypot(dx,dz);
  if(d<.5){if(++n.pi>=n.path.length){n.path=null;n.wait=1+Math.random()*4}return}
  const st=Math.min(d,n.s*dt);o.x+=dx/d*st;o.z+=dz/d*st;const ax=o.x,az=o.z;
  for(let k=0;k<2;k++)colNear(o.x,o.z).forEach(c=>{const q=pushOut(c,o.x,o.z,.4);if(q){o.x+=q[0];o.z+=q[1]}});
  if(Math.hypot(o.x-ax,o.z-az)>.02){if((n.stuck+=dt)>1)n.path=null}else n.stuck=Math.max(0,n.stuck-dt*.5); // bị kẹt thì tìm đường mới
  let da=Math.atan2(dx,dz)-p.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));p.rotation.y+=da*Math.min(1,dt*8); // quay người mượt khi rẽ
  n.w+=dt*n.s*3;limbs(p,Math.sin(n.w)*.8)}
{const pts=[];for(let x=640;x<1650;x+=130)pts.push([x,836]);for(let y=420;y<930;y+=120)pts.push([960,y]);
  const L=pts.filter(([x,y])=>!blocked(X(x),Z(y),1.5)),lm=new THREE.InstancedMesh(new THREE.CylinderGeometry(.08,.1,6,6),MC(0x4b5058),L.length),
  lh=new THREE.InstancedMesh(new THREE.BoxGeometry(1.2,.25,.5),M(0xfff6d8,{emissive:0xfff0b0,emissiveIntensity:.6}),L.length),ld=new THREE.Object3D();
  L.forEach(([x,y],i)=>{ld.position.set(X(x),3,Z(y));ld.updateMatrix();lm.setMatrixAt(i,ld.matrix);ld.position.y=6.1;ld.updateMatrix();lh.setMatrixAt(i,ld.matrix)});scene.add(lm,lh);
  lampMat=lh.material;
  // quầng sáng + vũng sáng trên mặt đất (chỉ hiện ban đêm)
  const gcv=document.createElement('canvas');gcv.width=gcv.height=128;const gk=gcv.getContext('2d'),gg=gk.createRadialGradient(64,64,0,64,64,64);gg.addColorStop(0,'rgba(255,236,190,1)');gg.addColorStop(.25,'rgba(255,210,140,.55)');gg.addColorStop(1,'rgba(255,190,110,0)');gk.fillStyle=gg;gk.fillRect(0,0,128,128);
  const gtx=new THREE.CanvasTexture(gcv);const pos=[],pool2=[];L.forEach(([x,y])=>pos.push(X(x),6,Z(y)));
  [[1262,925],[1520,470],[1307,A1T?653:636],[975,925],[605,925],[1655,925]].forEach(([x,y])=>pos.push(X(x),9,Z(y)));
  glowPts=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pos,3)),new THREE.PointsMaterial({map:gtx,size:9,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,opacity:0}));scene.add(glowPts);
  const pd=new THREE.InstancedMesh(new THREE.CircleGeometry(7,24),new THREE.MeshBasicMaterial({map:gtx,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0}),L.length);
  L.forEach(([x,y],i)=>{ld.position.set(X(x),.2,Z(y));ld.rotation.set(-Math.PI/2,0,0);ld.updateMatrix();pd.setMatrixAt(i,ld.matrix)});pd.renderOrder=2;scene.add(pd);poolLight=pd.material}
const keys={},joy={x:0,y:0},joyR={x:0,y:0};let walk=false,lastT=performance.now(),walkT=0;
addEventListener('keydown',e=>{keys[e.code]=true;if(walk&&(e.code.startsWith('Arrow')||e.code==='Space'))e.preventDefault();if(e.code==='Escape'&&walk)setWalk(false)});addEventListener('keyup',e=>{keys[e.code]=false});
const wb=document.getElementById('walk'),jz=document.getElementById('joy'),jk=jz.firstElementChild;
function setWalk(on,noTween){if(!on&&BIKE&&BIKE.riding)bikeDismount();if(!on&&nav)navClear();walk=on;wb.classList.toggle('on',on);document.body.classList.toggle('walking',on);me.visible=on;jz.hidden=!on;
  controls.minDistance=on?3:15;controls.maxDistance=on?30:1300;controls.autoRotate=false;rot.classList.remove('on');
  document.getElementById('hint').textContent=on?HINT_WALK:'Kéo để xoay · cuộn/chụm để phóng to';
  if(on){let px=X(1262),pz=Z(925)-22;
   // If a tour/POI is active, begin at the closest accessible point to it.
   if(sel){navGrid();const [ci,cj]=ncell(sel.x,sel.z),spot=nearestFree(ci,cj,90);if(spot){const q=nworld(spot[0],spot[1]);px=q.x;pz=q.z}};
   stopTour();const gy=walkY(px,pz,0);me.position.set(px,gy,pz);JB.gt=JB.g=gy;JB.y=JB.v=0;me.rotation.y=Math.PI;controls.target.set(px,gy+1.5,pz);camera.position.set(px,gy+4.5,pz+9);tw=null}

  else if(!noTween){const[p,t]=V.over;tw={p:new THREE.Vector3(...p),t:new THREE.Vector3(...t)}}}
wb.onclick=()=>setWalk(!walk);
document.querySelectorAll('[data-v]').forEach(b=>b.addEventListener('click',()=>{if(walk)setWalk(false,true)}));
const jm=e=>{const r=jz.getBoundingClientRect(),c=r.width/2,dx=e.clientX-r.left-c,dy=e.clientY-r.top-c,d=Math.min(1,Math.hypot(dx,dy)/(c*.83)),a=Math.atan2(dy,dx);joyR.x=Math.cos(a)*d;joyR.y=Math.sin(a)*d;jk.style.transform=`translate(${joyR.x*c*.66}px,${joyR.y*c*.66}px)`};
jz.addEventListener('pointerdown',e=>{jz.setPointerCapture(e.pointerId);jm(e)});jz.addEventListener('pointermove',e=>{if(e.buttons||e.pressure)jm(e)});
const jr=()=>{joyR.x=joyR.y=0;jk.style.transform=''};
// Smooth Sensitivity: joystick lọc theo thời gian thật (không theo số khung hình) + vùng chết nhỏ chống rung ngón tay → cảm giác như nhau ở 30/60/120 FPS
function smoothJoy(dt){const S=window.__settings,m=Math.hypot(joyR.x,joyR.y);
  if(!S||!S.smooth){joy.x=joyR.x;joy.y=joyR.y;return}
  const dz=.08,k=m<dz?0:(m-dz)/(1-dz)/m,tx=joyR.x*k,ty=joyR.y*k,a=1-Math.exp(-dt/(m<dz?.05:.08));   // nhả tay thì dừng nhanh hơn
  joy.x+=(tx-joy.x)*a;joy.y+=(ty-joy.y)*a;if(Math.abs(joy.x)<1e-3&&Math.abs(joy.y)<1e-3&&!m)joy.x=joy.y=0}jz.addEventListener('pointerup',jr);jz.addEventListener('pointercancel',jr);
const fwd=new THREE.Vector3(),rgt=new THREE.Vector3();
let dest=null,runOn=false;
const ray=new THREE.Raycaster(),gp=new THREE.Plane(new THREE.Vector3(0,1,0),0),hit=new THREE.Vector3(),nd=new THREE.Vector2(),cv=renderer.domElement;
const dmk=new THREE.Mesh(new THREE.RingGeometry(.5,.8,24),new THREE.MeshBasicMaterial({color:0xe63a2e,side:THREE.DoubleSide}));dmk.rotation.x=-Math.PI/2;dmk.visible=false;scene.add(dmk);
cv.tabIndex=0;addEventListener('pointerdown',()=>window.focus());
// Z01: một chủ thể gesture; pinch chỉ kết thúc khi nhả hết ngón, không bao giờ thành tap/xoay.
const gesture={points:new Map(),multi:false,moved:false,primary:null,pan:true,rotate:true,damp:true};
const tapEvents=new WeakSet();
function cancelManualAutomation(){tw=null;const wasAuto=controls.autoRotate;stopTour();
  // quán tính còn lại của tự xoay (damping) không được kéo camera sau khi người dùng chạm
  if(wasAuto&&controls._sphericalDelta)controls._sphericalDelta.set(0,0,0);
  controls.autoRotate=false;rot.classList.remove('on')}
controls.addEventListener('start',cancelManualAutomation);
cv.addEventListener('wheel',cancelManualAutomation,{capture:true,passive:true});
let gestureEndT=0;   // lúc nhả tay khỏi màn hình (camera xe đạp giữ góc người dùng vừa xoay)
cv.addEventListener('dblclick',()=>{if(BIKE&&BIKE.riding)BIKE.camOff=0});   // nhấn đúp: camera về lại sau lưng
function endGesture(){if(gesture.primary===null&&!gesture.points.size)return;gestureEndT=performance.now();gesture.points.clear();controls.enablePan=gesture.pan;controls.enableRotate=gesture.rotate;controls.enableDamping=gesture.damp;gesture.primary=null;gesture.multi=false;gesture.moved=false}
cv.addEventListener('pointerdown',e=>{
  cancelManualAutomation();
  if(!gesture.points.size){gesture.multi=false;gesture.moved=false;gesture.primary=e.pointerId;gesture.pan=controls.enablePan;gesture.rotate=controls.enableRotate;gesture.damp=controls.enableDamping}
  gesture.points.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button});
  // pinch = chỉ zoom: khóa pan/xoay, tắt quán tính để camera đứng yên khi nhả
  if(gesture.points.size>1){gesture.multi=true;controls.enablePan=false;controls.enableRotate=false;controls.enableDamping=false}
  cv.focus();
},{capture:true});
cv.addEventListener('pointermove',e=>{
  const p=gesture.points.get(e.pointerId);if(p&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>6)gesture.moved=true;
  // OrbitControls sẽ biến ngón còn lại thành xoay sau pinch → chặn phần đuôi
  if(gesture.multi&&gesture.points.size<2)e.stopImmediatePropagation();
},{capture:true});
function finishGesture(e){
  const p=gesture.points.get(e.pointerId);
  if(e.type==='pointerup'&&p&&p.button===0&&gesture.points.size===1&&!gesture.multi&&!gesture.moved&&gesture.primary===e.pointerId&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<=6)tapEvents.add(e);
  gesture.points.delete(e.pointerId);
  if(!gesture.points.size)endGesture();
}
cv.addEventListener('pointerup',finishGesture,{capture:true});
cv.addEventListener('pointercancel',finishGesture,{capture:true});
// mất focus / chuyển nền: không giữ pointer mồ côi
addEventListener('blur',endGesture);document.addEventListener('visibilitychange',()=>{if(document.hidden)endGesture()});
document.getElementById('run').onclick=function(){runOn=!runOn;this.classList.toggle('on',runOn)};
function stepWalk(){
  walkSpeed=0;const now=performance.now(),dt=Math.min(.05,(now-lastT)/1000);lastT=now;smoothJoy(dt);
  {const cp=camera.position;for(const n of npcs){const q=n.p.position,dx=q.x-cp.x,dz=q.z-cp.z,d2=dx*dx+dz*dz;n._a=(n._a||0)+dt; // [perf] NPC: gần mỗi khung · tầm trung ~15 Hz · xa ~5 Hz (dt cộng dồn nên tốc độ đi không đổi)
    const iv=d2<3600?0:d2<14400?.033:.1;if(n._a<iv)continue;const ndt=Math.min(.25,n._a);n._a=0;stepNpc(n,ndt)}}stepPlayers(now/1000);BAG.step(dt);
  if(BIKE&&!BIKE.riding)bikeIdle(dt);if(!walk)return;if(PK.on){PK.step(dt);return}if(BIKE&&BIKE.riding){stepBike(dt);return}
  const ix=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy.x,iz=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y,o=me.position,ox=o.x,oz=o.z;
  let mx=0,mz=0,mag=Math.min(1,Math.hypot(ix,iz));if(JB.sitT>.02||JB.sit){if(mag>.05)JB.sit=false;mag=0;dest=null}   // đang ngồi: bấm đi thì đứng dậy trước
  camera.getWorldDirection(fwd);fwd.y=0;fwd.normalize();rgt.set(-fwd.z,0,fwd.x);
  if(mag>.05){dest=null;if(nav)navClear('Đã dừng dẫn đường, bạn đang tự điều khiển.');mx=fwd.x*iz+rgt.x*ix;mz=fwd.z*iz+rgt.z*ix}
  else if(nav){const p=nav.pts[nav.i],dx=p.x-o.x,dz=p.z-o.z;if(Math.hypot(dx,dz)<.8){nav.i++;if(nav.i>=nav.pts.length)navArrive();else drawRoute()}else{mx=dx;mz=dz;mag=1}}
  else if(dest){const dx=dest.x-o.x,dz=dest.z-o.z;if(Math.hypot(dx,dz)<.5)dest=null;else{mx=dx;mz=dz;mag=1}}
  dmk.visible=!!dest;if(dest)dmk.position.set(dest.x,.15,dest.z);
  let sp=0;
  if(mag>.05){const ml=Math.hypot(mx,mz),run=runOn||keys.ShiftLeft||keys.ShiftRight||((joy.x||joy.y)&&mag>.9);walkSpeed=sp=(run?12:nav?8:5)*mag;
    o.x+=mx/ml*sp*dt;o.z+=mz/ml*sp*dt;
    let da=Math.atan2(mx,mz)-me.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));me.rotation.y+=da*Math.min(1,dt*12);
    walkT+=dt*sp*1.5;limbs(me,Math.sin(walkT)*.9)}else limbs(me,0);
  for(let k=0;k<2;k++)colNear(o.x,o.z).forEach(c=>{if(!colOn(c))return;const q=pushOut(c,o.x,o.z,.4);if(q){o.x+=q[0];o.z+=q[1]}});
  if(walkWall(o.x,o.z,JB.gt)){if(!walkWall(o.x,oz,JB.gt))o.z=oz;else if(!walkWall(ox,o.z,JB.gt))o.x=ox;else{o.x=ox;o.z=oz}}
  o.x=Math.max(-300,Math.min(300,o.x));o.z=Math.max(-140,Math.min(118,o.z));
  JB.v-=16*dt;JB.y=Math.max(0,JB.y+JB.v*dt);if(JB.y===0&&JB.v<0)JB.v=0;                              // trọng lực ~16 m/s² (nhảy cao ~0,85 m)
  JB.sitT+=((JB.sit?1:0)-JB.sitT)*Math.min(1,dt*6);JB.gt=walkY(o.x,o.z,JB.gt);JB.g+=(JB.gt-JB.g)*Math.min(1,dt*12);   // gt: độ cao sàn đích (bậc/sàn tầng), g: bám mượt
  o.y=JB.g+JB.y-JB.sitT*.62;
  {const u=me.userData;
   if(JB.y>0){u.ll.rotation.x=-.75;u.rl.rotation.x=.25;u.la.rotation.x=-1.1;u.ra.rotation.x=-1.1}           // trên không: co chân, đưa tay ra trước
   if(JB.sitT>.02){const k=JB.sitT;if(RIG){rigOn(true);for(const n of['ll','rl']){RIG[n].b0.rotation.x=-1.45*k;RIG[n].b1.rotation.x=.35*k}   // ngồi bệt: đùi nằm ngang, gối hơi co
       for(const n of['la','ra']){RIG[n].b0.rotation.x=.45*k;RIG[n].b1.rotation.x=-.3*k}}                    // hai tay chống ra sau
     else{u.ll.rotation.x=u.rl.rotation.x=-1.45*k;u.la.rotation.x=u.ra.rotation.x=.45*k}JB.rig=true}
   else if(JB.rig){rigOn(false);JB.rig=false}}
  if(dest&&sp>0&&Math.hypot(o.x-ox,o.z-oz)<sp*dt*.3)dest=null;
  if(nav)navProgress(sp>0&&Math.hypot(o.x-ox,o.z-oz)<sp*dt*.3,dt);
  const ty=JB.g+1.5;camera.position.x+=o.x-controls.target.x;camera.position.y+=ty-controls.target.y;camera.position.z+=o.z-controls.target.z;controls.target.set(o.x,ty,o.z)}
// ===== Ngày / đêm, mây, sao, cờ bay =====
const hemi=scene.children.find(o=>o.isHemisphereLight);
const stars=(()=>{const p=[];for(let i=0;i<1800;i++){const a=Math.random()*6.283,e=Math.acos(Math.random()*.95),r=1400;p.push(r*Math.sin(e)*Math.cos(a),r*Math.cos(e),r*Math.sin(e)*Math.sin(a))}
  const s=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(p,3)),new THREE.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));scene.add(s);return s})();
const clouds=new THREE.Group();scene.add(clouds);
{const c=document.createElement('canvas');c.width=256;c.height=128;const k=c.getContext('2d');
 for(let i=0;i<26;i++){const x=40+Math.random()*176,y=50+Math.random()*40,r=18+Math.random()*30,g=k.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');k.fillStyle=g;k.fillRect(0,0,256,128)}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
 for(let i=0;i<34;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false,opacity:.85}));const sc=160+Math.random()*200;s.scale.set(sc,sc*.45,1);
   s.position.set(-1300+Math.random()*2600,260+Math.random()*160,-1100+Math.random()*1700);clouds.add(s)}}
// cờ bay (đỉnh A1, sân Cổng A, trước Khát Vọng): thay lá cờ phẳng cũ bằng lá cờ gợn sóng
scene.children.filter(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.width===3.3).forEach(o=>scene.remove(o));
const flags=[];
function flagTex(){const c=document.createElement('canvas');c.width=300;c.height=200;const k=c.getContext('2d');k.fillStyle='#da251d';k.fillRect(0,0,300,200);k.fillStyle='#ffde00';k.beginPath();
  for(let i=0;i<10;i++){const r=i%2?24:60,a=-Math.PI/2+i*Math.PI/5;k.lineTo(150+r*Math.cos(a),100+r*Math.sin(a))}k.fill();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function schoolFlagTex(){const c=document.createElement('canvas');c.width=300;c.height=200;const k=c.getContext('2d');k.fillStyle='#1d5ba8';k.fillRect(0,0,300,200);drawLogo(k,150,88,62);
  k.fillStyle='#fff';k.font=`700 20px ${FF}`;k.textAlign='center';k.fillText('ĐẠI HỌC ĐỒNG THÁP',150,182);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
const vnT=flagTex(),dtT=schoolFlagTex();
function flag(x,z,h,tex,w=3.3,y0=0){mesh(new THREE.CylinderGeometry(.07,.1,h,8),MC(0xd8dce0),x,y0+h/2,z);mesh(new THREE.SphereGeometry(.14,8,6),MC(0xf2c21a),x,y0+h+.08,z);
  const g=new THREE.PlaneGeometry(w,w*.66,16,6);g.translate(w/2,0,0);const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:tex,side:THREE.DoubleSide,roughness:.8}));m.position.set(x,y0+h-w*.36,z);m.castShadow=true;scene.add(m);
  flags.push({m,base:g.attributes.position.array.slice(),w,ph:Math.random()*6})}
flag(X(1307),Z(A1T?653:636),7,vnT,3.3,15.65);   // cờ đặt chính giữa mái đen của tháp tròn A1
// đã bỏ 2 cột cờ phía sau Cổng A
{const kv=new THREE.Vector3(X(1542),0,Z(380)),dir=new THREE.Vector3(Math.sin(-40*R),0,Math.cos(-40*R));[[-6,vnT],[6,dtT]].forEach(([o,t])=>{const p=kv.clone().addScaledVector(dir,24).addScaledVector(new THREE.Vector3(dir.z,0,-dir.x),o);flag(p.x,p.z,11,t,2.8)})}
function stepFlags(t){flags.forEach(f=>{const p=f.m.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=f.base[i*3],k=x/f.w;p.setZ(i,Math.sin(x*1.9-t*4.2+f.ph)*.28*k+Math.sin(x*3.1-t*6+f.ph)*.08*k);p.setY(i,f.base[i*3+1]-k*k*.18)}p.needsUpdate=true;f.m.geometry.computeVertexNormals()})}
const trg=document.getElementById('tr'),to=document.getElementById('to'),C1=new THREE.Color(),FD=new THREE.Color(0xcfe0ee),FN=new THREE.Color(0x0d1a2e),FS=new THREE.Color(0xf58caf);
let hour=17.2;
function setTime(h){hour=h;trg.value=h;
  const minutes=Math.round(h*60)%1440;
  to.value=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  const a=(h-6)/12*Math.PI,el=Math.sin(a),az=Math.cos(a);SUN_EL=el;renderer.shadowMap.needsUpdate=true;   // 6h mọc ở đông, 18h lặn ở tây (mặt trời đổi chỗ → vẽ lại bóng)
  const sp=new THREE.Vector3(az*380,Math.max(el,-.3)*400,180),day=THREE.MathUtils.smoothstep(el,-.08,.25),night=1-day,dusk=Math.max(0,1-Math.abs(el)/.38)*THREE.MathUtils.smoothstep(el,-.2,0);
  sky.material.uniforms.sunPosition.value.copy(sp).normalize();sky.material.uniforms.rayleigh.value=.6+day*1.2;sky.material.uniforms.turbidity.value=4+dusk*6;
  if(el>-.05){sun.position.copy(sp);sun.color.setHSL(.09,.5+dusk*.5,.6+day*.3);sun.intensity=2.25*THREE.MathUtils.smoothstep(el,-.05,.3)}
  else{sun.position.set(-200,300,-120);sun.color.set(0xa9bcff);sun.intensity=.9}
  skyLight(THREE,hemi,day,dusk);
  renderer.toneMappingExposure=.80+day*.10;
  C1.copy(FN).lerp(FD,day).lerp(FS,dusk*.68);scene.fog.color.copy(C1);
  const tint=cloudsAt(THREE,day,dusk);
  stars.material.opacity=night;clouds.children.forEach(c=>{c.material.opacity=.25+day*.6;c.material.color.copy(tint)});
  const lit=THREE.MathUtils.smoothstep(night,.2,.8);winMats.forEach(m=>m.emissiveIntensity=lit*1.1);
  if(lampMat)lampMat.emissiveIntensity=.6+lit*3;if(FLOOD)FLOOD(lit,day);if(glowPts)glowPts.material.opacity=lit;if(poolLight)poolLight.opacity=lit*.55;waterMat.emissiveIntensity=.25+lit*.8}
trg.oninput=()=>setTime(+trg.value);
// ===== Chọn công trình, thẻ thông tin, danh mục, bản đồ nhỏ, tham quan =====
const card=document.getElementById('card'),side=document.getElementById('side'),dirEl=document.getElementById('dir');let sel=null;
const selRing=new THREE.Mesh(new THREE.RingGeometry(.92,1,64),new THREE.MeshBasicMaterial({color:0xffd400,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false}));selRing.rotation.x=-Math.PI/2;selRing.visible=false;scene.add(selRing);
const selPin=new THREE.Mesh(new THREE.ConeGeometry(1.2,3,4),new THREE.MeshBasicMaterial({color:0xffd400}));selPin.rotation.x=Math.PI;selPin.visible=false;scene.add(selPin);
function radius(r){if(!r.obj)return 10;const b=new THREE.Box3().setFromObject(r.obj),s=b.getSize(new THREE.Vector3());return Math.max(6,Math.hypot(s.x,s.z)/2)}
function flyTo(r){const rad=radius(r),d=Math.max(35,rad*2.4+r.h*1.2),v=camera.position.clone().sub(controls.target).setY(0);if(v.lengthSq()<1)v.set(1,0,1);v.normalize();
  tw={p:new THREE.Vector3(r.x+v.x*d,Math.max(18,r.h*1.1+d*.45),r.z+v.z*d),t:new THREE.Vector3(r.x,r.h*.45,r.z)};controls.autoRotate=false;rot.classList.remove('on')}
function select(r,fly){sel=r;const cat=CAT[r.cat]||CAT.khac;document.getElementById('ct').textContent=r.n;const cc=document.getElementById('cc');cc.textContent=cat[0];cc.style.background=cat[1];
  document.getElementById('cd').innerHTML=(r.d?`<div>${r.d}</div>`:'')+(r.f.length?'<ul>'+r.f.map(x=>`<li>${x}</li>`).join('')+'</ul>':'')+
   (!r.d&&!r.f.length?'<div><b>Công năng:</b> chưa có dữ liệu đã xác minh.</div>':'')+
   (r.ok?'<div class="note">✔ Mô tả theo tài liệu/ảnh tham chiếu của dự án.</div>':'<div class="note">⚠ Vị trí và hướng theo sơ đồ chỉ dẫn 2026. Số tầng, chiều cao, mái là dựng hình giả định, chưa xác minh.</div>');
  card.hidden=false;const rad=radius(r)+3;selRing.scale.set(rad,rad,1);selRing.position.set(r.x,.3,r.z);selRing.visible=selPin.visible=true;selPin.userData.y=r.h+(r.obj?10:6);selPin.position.set(r.x,selPin.userData.y,r.z);
  dirEl.querySelectorAll('a').forEach(a=>a.classList.toggle('on',a.dataset.n===r.n));if(fly)flyTo(r)}
function unselect(){sel=null;card.hidden=true;selRing.visible=selPin.visible=false;dirEl.querySelectorAll('a.on').forEach(a=>a.classList.remove('on'))}
document.getElementById('cx').onclick=unselect;document.getElementById('cfly').onclick=()=>sel&&flyTo(sel);
document.getElementById('cwalk').onclick=()=>{if(sel)navTo(sel)};document.getElementById('cbike').onclick=()=>{if(sel)bikeTo(sel)};
// ===== T06: dẫn đường đi bộ – lưới đi được dựng từ chính colliders của nhân vật, A* 8 hướng, tuyến vẽ trên mặt đất + minimap =====
const NG={x0:-300,z0:-160,cs:1,w:601,h:279,blk:null,near:null};let nav=null,navHideT=0;
function navGrid(){if(NG.blk)return NG;const W=NG.w,H=NG.h,b=new Uint8Array(W*H),m=.55,t0=performance.now();
  for(const c of colliders){const R=Math.hypot(c.hw,c.hd)+m,i0=Math.max(0,Math.floor((c.x-R-NG.x0)/NG.cs)),i1=Math.min(W-1,Math.ceil((c.x+R-NG.x0)/NG.cs)),j0=Math.max(0,Math.floor((c.z-R-NG.z0)/NG.cs)),j1=Math.min(H-1,Math.ceil((c.z+R-NG.z0)/NG.cs)),ct=Math.cos(c.r),st=Math.sin(c.r);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const dx=NG.x0+i*NG.cs-c.x,dz=NG.z0+j*NG.cs-c.z,lx=dx*ct-dz*st,lz=dx*st+dz*ct,ex=Math.max(0,Math.abs(lx)-c.hw),ez=Math.max(0,Math.abs(lz)-c.hd);if(ex*ex+ez*ez<m*m)b[j*W+i]=1}}
  const nr=new Uint8Array(W*H);for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){const k=j*W+i;if(!b[k]&&(b[k-1]||b[k+1]||b[k-W]||b[k+W]))nr[k]=1}
  NG.blk=b;NG.near=nr;NG.buildMs=+(performance.now()-t0).toFixed(1);return NG}
const ncell=(x,z)=>[Math.round((x-NG.x0)/NG.cs),Math.round((z-NG.z0)/NG.cs)],nworld=(i,j)=>({x:NG.x0+i*NG.cs,z:NG.z0+j*NG.cs});
const nfree=(i,j)=>i>=0&&j>=0&&i<NG.w&&j<NG.h&&!NG.blk[j*NG.w+i];
function nearestFree(i,j,max){if(nfree(i,j))return[i,j,0];for(let r=1;r<=max;r++){let best=null,bd=1e9;for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){if(Math.max(Math.abs(di),Math.abs(dj))!==r||!nfree(i+di,j+dj))continue;const d=Math.hypot(di,dj);if(d<bd){bd=d;best=[i+di,j+dj,d]}}if(best)return best}return null}
let ASTAR_BUF=null,ASTAR_MAX=1e9;function astar(s,gx,gz,R){const W=NG.w,N=W*NG.h;if(!ASTAR_BUF)ASTAR_BUF={g:new Float32Array(N),par:new Int32Array(N),cl:new Uint8Array(N)};const g=ASTAR_BUF.g.fill(Infinity),par=ASTAR_BUF.par.fill(-1),cl=ASTAR_BUF.cl.fill(0),hp=[];
  const push=(k,f)=>{hp.push([f,k]);let i=hp.length-1;while(i>0){const p=(i-1)>>1;if(hp[p][0]<=hp[i][0])break;[hp[p],hp[i]]=[hp[i],hp[p]];i=p}};
  const pop=()=>{const top=hp[0],last=hp.pop();if(hp.length){hp[0]=last;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<hp.length&&hp[l][0]<hp[m][0])m=l;if(r<hp.length&&hp[r][0]<hp[m][0])m=r;if(m===i)break;[hp[m],hp[i]]=[hp[i],hp[m]];i=m}}return top};
  const hf=(i,j)=>Math.max(0,Math.hypot(i-gx,j-gz)-R),D=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]];
  const s0=s[1]*W+s[0];g[s0]=0;push(s0,hf(s[0],s[1]));let n=0;
  while(hp.length&&n<ASTAR_MAX){const k=pop()[1];if(cl[k])continue;cl[k]=1;n++;const i=k%W,j=(k/W)|0;
    if(Math.hypot(i-gx,j-gz)<=R){const cells=[];for(let q=k;q!==-1;q=par[q])cells.push([q%W,(q/W)|0]);return{cells:cells.reverse(),expanded:n}}
    for(const[di,dj,c]of D){const ni=i+di,nj=j+dj;if(!nfree(ni,nj)||(di&&dj&&(!nfree(i+di,j)||!nfree(i,j+dj))))continue;const nk=nj*W+ni;if(cl[nk])continue;
      const ng=g[k]+c*(NG.near[nk]?1.6:1);if(ng<g[nk]){g[nk]=ng;par[nk]=k;push(nk,ng+hf(ni,nj))}}}
  return{cells:null,expanded:n}}
function nlos(a,b){const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2);for(let t=1;t<n;t++)if(!nfree(Math.round(a[0]+(b[0]-a[0])*t/n),Math.round(a[1]+(b[1]-a[1])*t/n)))return false;return true}
// điểm tiếp cận: ô đi được gần tâm POI nhất trong bán kính (khoảng cách tới ô trống gần nhất + 4 m) – chưa phải lối vào chính thức
function navPlan(sx,sz,r){navGrid();const st=ncell(sx,sz),s=nearestFree(st[0],st[1],8);if(!s)return{fail:'start'};
  const c=ncell(r.x,r.z),nf=nearestFree(c[0],c[1],90);if(!nf)return{fail:'goal'};
  const res=astar(s,c[0],c[1],nf[2]+4/NG.cs);if(!res.cells)return{fail:'nopath',expanded:res.expanded};
  const sm=[res.cells[0]];let a=0;for(let k=2;k<res.cells.length;k++)if(!nlos(res.cells[a],res.cells[k])){a=k-1;sm.push(res.cells[a])}sm.push(res.cells[res.cells.length-1]);
  const pts=sm.map(([i,j])=>nworld(i,j));let len=0;for(let k=1;k<pts.length;k++)len+=Math.hypot(pts[k].x-pts[k-1].x,pts[k].z-pts[k-1].z);
  return{pts,len,expanded:res.expanded}}
const navMat=new THREE.MeshBasicMaterial({color:0x22d3ee,transparent:true,opacity:.85,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4});let navMesh=null;
function drawRoute(){if(navMesh){scene.remove(navMesh);navMesh.geometry.dispose();navMesh=null}if(!nav)return;
  const NP=navPos(),P=[{x:NP.x,z:NP.z},...nav.pts.slice(nav.i)],pos=[],w=.45,y=.16;
  for(let k=0;k<P.length-1;k++){const a=P[k],b=P[k+1],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1,nx=-dz/L*w,nz=dx/L*w;
    pos.push(a.x+nx,y,a.z+nz,a.x-nx,y,a.z-nz,b.x+nx,y,b.z+nz,a.x-nx,y,a.z-nz,b.x-nx,y,b.z-nz,b.x+nx,y,b.z+nz)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));navMesh=new THREE.Mesh(g,navMat);navMesh.renderOrder=3;scene.add(navMesh)}
const navbar=document.getElementById('navbar'),navt=document.getElementById('navt');
function navMsg(t,keep){navt.textContent=t;navbar.hidden=false;navbar.classList.toggle('done',!keep);clearTimeout(navHideT);if(!keep)navHideT=setTimeout(()=>{if(!nav)navbar.hidden=true},4500)}
function navRemain(){const o=navPos();let d=0,p={x:o.x,z:o.z};for(let k=nav.i;k<nav.pts.length;k++){d+=Math.hypot(nav.pts[k].x-p.x,nav.pts[k].z-p.z);p=nav.pts[k]}return d}
function navTo(r){if(BIKE&&BIKE.riding)bikeDismount();const fromGate=!walk;if(!walk)setWalk(true); // setWalk(true) đặt nhân vật ở Cổng A
  if(nav)navClear();const o=me.position,res=navPlan(o.x,o.z,r);window.__navLast={poi:r.n,from:[+o.x.toFixed(1),+o.z.toFixed(1)],...res,pts:res.pts&&res.pts.length};
  if(!res.pts){navMsg(`Không tìm được đường đi bộ tới ${r.n}. Bạn vẫn điều khiển nhân vật bình thường.`);return false}
  nav={r,pts:res.pts,i:1,stuck:0,retry:0,from:fromGate?'Xuất phát từ Cổng A · ':''};dest=null;card.hidden=true;drawRoute();navLabel(true);return true}
let navLastTxt='';function navLabel(force){const m=Math.round(navRemain()),t=`🧭 ${nav.from}${nav.r.n} · còn ${m} m`;if(force||t!==navLastTxt){navLastTxt=t;navMsg(t,true)}}
function navProgress(stuck,dt){navLabel();nav.rd=(nav.rd||0)+dt;if(nav.rd>.4){nav.rd=0;drawRoute()} // đoạn đã đi qua biến mất
  if(!stuck){nav.stuck=0;return}nav.stuck+=dt;if(nav.stuck<1.2)return;nav.stuck=0;
  // kẹt: tính lại tuyến từ vị trí hiện tại tối đa 2 lần, sau đó báo và trả quyền điều khiển
  if(++nav.retry>2){const n=nav.r.n;navClear(`Bị kẹt khi đi tới ${n}. Hãy dùng joystick để đi tiếp.`);return}
  const NP=navPos(),res=navPlan(NP.x,NP.z,nav.r);if(!res.pts){navClear(`Không tìm được đường đi tiếp tới ${nav.r.n}.`);return}nav.pts=res.pts;nav.i=1;drawRoute()}
function navArrive(){const r=nav.r;nav=null;drawRoute();navMsg(`✔ Đã tới ${r.n} (điểm tiếp cận gần nhất)`);if(sel===r)card.hidden=false}
function navClear(msg){nav=null;drawRoute();if(msg)navMsg(msg);else navbar.hidden=true}
document.getElementById('navx').onclick=()=>navClear('Đã hủy dẫn đường.');
// N01: chuẩn hóa tìm kiếm – bỏ dấu (NFD), đ→d, chữ thường; so khớp cả bản bỏ khoảng trắng/gạch ("a8", "khat vong", "khatvong")
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[–—-]/g,' ').replace(/\s+/g,' ').trim();
const squash=s=>s.replace(/[^a-z0-9]/g,'');
// T05: id ổn định + chuỗi tìm kiếm dựng 1 lần từ dữ liệu POI (không chạm mesh); alias chỉ lấy từ chính dữ liệu đã có (ví dụ "(H3)" trong mô tả)
REG.forEach(r=>{r.id=squash(norm(r.n))||'poi';const al=[...(r.d||'').matchAll(/\(([A-ZĐ]{1,3}\d{1,2})\)/g)].map(m=>m[1]);r.al=al;
  r.key=norm([r.n,r.d,...r.f,...al,(CAT[r.cat]||CAT.khac)[0]].join(' '));r.keyS=squash(r.key);r.nS=squash(norm(r.n));r.tok=r.key.split(/[^a-z0-9]+/).filter(Boolean)});
{const seen={};REG.forEach(r=>{if(seen[r.id])r.id+='-'+(++seen[r.id]);else seen[r.id]=1})}
function searchPOI(q){const n=norm(q),s=squash(n);if(!n)return REG.slice();const words=n.split(' ');
  return REG.map(r=>{let sc=0;if(r.nS===s)sc=100;else if(r.nS.startsWith(s))sc=60;else if(r.al.some(a=>squash(norm(a))===s))sc=90;else if(words.every(w=>r.tok.some(t=>t.startsWith(w))))sc=30;else if(s.length>=3&&r.keyS.includes(s))sc=20;return[r,sc]})
   .filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).map(x=>x[0])}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function buildDir(q=''){const g={},res=searchPOI(q);res.forEach(r=>(g[r.cat]=g[r.cat]||[]).push(r));const ranked=!!norm(q);
  dirEl.innerHTML=Object.keys(CAT).filter(k=>g[k]).map(k=>`<h4>${CAT[k][0]}</h4>`+(ranked?g[k]:g[k].sort((a,b)=>a.n.localeCompare(b.n,'vi',{numeric:true}))).map(r=>`<a data-n="${esc(r.n)}"><i style="background:${CAT[k][1]}"></i>${esc(r.n)}</a>`).join('')).join('')||`<div style="opacity:.75;padding:8px">Không tìm thấy “${esc(q.trim())}”.<br>Thử mã tòa (A8, H1), tên viết không dấu (khat vong) hoặc xem cả danh mục.</div>`;
  dirEl.querySelectorAll('a').forEach(a=>a.onclick=()=>{stopTour();select(REG.find(r=>r.n===a.dataset.n),true)})}
buildDir();document.getElementById('q').oninput=e=>buildDir(e.target.value);
const dirb=document.getElementById('dirb');dirb.onclick=()=>{side.hidden=!side.hidden;dirb.classList.toggle('on',!side.hidden)};
const about=document.getElementById('about');document.getElementById('aboutb').onclick=()=>about.hidden=false;document.getElementById('ax').onclick=()=>about.hidden=true;about.onclick=e=>{if(e.target===about)about.hidden=true};
function pick(e){nd.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);ray.setFromCamera(nd,camera);const h=ray.intersectObjects(pickables,true)[0];if(!h)return null;
  let o=h.object;while(o&&!o.userData.reg)o=o.parent;return o?o.userData.reg:null}
cv.addEventListener('pointerup',e=>{if(!tapEvents.has(e))return;const r=pick(e);if(r){stopTour();select(r,!walk)}else if(walk){nd.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);ray.setFromCamera(nd,camera);if(ray.ray.intersectPlane(gp,hit)){if(nav)navClear();dest={x:hit.x,z:hit.z}}}else unselect()});
// tham quan tự động
const TOUR=['Cổng A (cổng chính)','A1','H1','NHÀ KHÁT VỌNG','Sân bóng đá 11 người','A7 – Trường Sư phạm','GĐ1','TT Học liệu','Hồ bơi','TT Ngoại ngữ - Tin học'].map(n=>REG.find(r=>r.n===n)).filter(Boolean);
let tourI=-1,tourT=null,tourEpoch=0;const tourTimeouts=new Set();const tourB=document.getElementById('tour');
function stopTour(){tourEpoch++;if(tourT)clearInterval(tourT);tourT=null;tourTimeouts.forEach(clearTimeout);tourTimeouts.clear();tourB.classList.remove('on');tourB.innerHTML='<i>▶</i><span class="t"> Tham quan</span>';controls.autoRotate=false}
function nextStop(){tourI=(tourI+1)%TOUR.length;select(TOUR[tourI],true);const epoch=tourEpoch;const h=setTimeout(()=>{tourTimeouts.delete(h);if(tourT&&tourEpoch===epoch){controls.autoRotate=true;controls.autoRotateSpeed=1.2}},2600);tourTimeouts.add(h)}
tourB.onclick=()=>{if(tourT)return stopTour();if(walk)setWalk(false,true);tourB.classList.add('on');tourB.innerHTML='<i>■</i><span class="t"> Dừng</span>';nextStop();tourT=setInterval(nextStop,9000)};
document.querySelectorAll('[data-v]').forEach(b=>b.addEventListener('click',stopTour));
// chụp ảnh màn hình độ phân giải cao
function shotScreen(){renderer.shadowMap.needsUpdate=true;const pr=renderer.getPixelRatio();renderer.setPixelRatio(Math.min(3,devicePixelRatio*2));renderer.setSize(innerWidth,innerHeight);renderer.render(scene,camera);
  renderer.domElement.toBlob(b=>saveBlob(b,'DThU-3D-'+to.value.replace(':','h')+'.png'));
  renderer.setPixelRatio(pr);renderer.setSize(innerWidth,innerHeight)}
// ===== Chụp 6 góc tòa nhà đang chọn (kiểu 6 hình chiếu kiến trúc): trước, sau, trái, phải, trên, dưới → ghép 1 ảnh lưới 3×2 =====
// Tòa nhà được chụp tách riêng (ẩn cây, người, tòa khác) trên nền sáng, ánh nắng 12h; khung hình theo hộp bao của chính tòa (theo hướng của tòa).
function shot6(r){
  if(!r||!r.obj){alert('Hãy bấm chọn một tòa nhà trước (bấm vào tòa hoặc chọn trong Danh mục), rồi chọn "Chụp 6 góc".');return}
  const obj=r.obj,qw=new THREE.Quaternion(),pq=new THREE.Quaternion(),q0=obj.quaternion.clone(),wp=new THREE.Vector3();
  obj.updateMatrixWorld(true);obj.getWorldQuaternion(qw);if(obj.parent)obj.parent.getWorldQuaternion(pq);
  obj.quaternion.copy(pq).invert();obj.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(obj);obj.getWorldPosition(wp);   // hộp bao theo trục của tòa
  obj.quaternion.copy(q0);obj.updateMatrixWorld(true);if(box.isEmpty()){alert('Không đo được kích thước tòa này.');return}
  const hs=box.getSize(new THREE.Vector3()).multiplyScalar(.5),C=wp.clone().add(box.getCenter(new THREE.Vector3()).sub(wp).applyQuaternion(qw)),Lw=(x,y,z)=>new THREE.Vector3(x,y,z).applyQuaternion(qw);
  const W=960,H=720,A=W/H,FOV=30,tv=Math.tan(FOV*Math.PI/360),fit=(w,h)=>Math.max(h/tv,w/(tv*A))*1.12,EL=Math.tan(10*Math.PI/180);
  // "mặt trước" = mặt của tòa đang hướng về phía camera lúc bấm chụp (mỗi tòa trong mô hình quay một hướng khác nhau) → xoay camera trước để chọn mặt chính
  const vl=camera.position.clone().sub(C).applyQuaternion(qw.clone().invert()),F=Math.abs(vl.x)>Math.abs(vl.z)?[Math.sign(vl.x)||1,0]:[0,Math.sign(vl.z)||1],Rt=[F[1],-F[0]];   // Rt: bên phải người đứng trước mặt tòa
  const ext=(a)=>a[0]?[hs.z,hs.x]:[hs.x,hs.z];   // [nửa bề ngang, nửa chiều sâu] khi nhìn dọc theo hướng a
  const V=[['Mặt trước',F[0],0,F[1],...ext(F)],['Mặt sau',-F[0],0,-F[1],...ext(F)],['Bên trái',-Rt[0],0,-Rt[1],...ext(Rt)],['Bên phải',Rt[0],0,Rt[1],...ext(Rt)],['Từ trên xuống',0,1,0],['Từ dưới nhìn lên',0,-1,0]];
  // tách riêng tòa: ẩn mọi thứ ngang hàng trên đường từ tòa lên tới scene (giữ đèn)
  const hidden=[];for(let n=obj;n.parent;n=n.parent)for(const s of n.parent.children)if(s!==n&&s.visible&&!s.isLight){s.visible=false;hidden.push(s)}
  const h0=hour,fog=scene.fog,bg=scene.background,pr=renderer.getPixelRatio();setTime(12);scene.fog=null;scene.background=new THREE.Color(0xe9eef4);
  const gnd=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShadowMaterial({opacity:.22}));gnd.rotation.x=-Math.PI/2;gnd.receiveShadow=true;
  const R=hs.length();gnd.scale.set(R*6,R*6,1);gnd.position.set(C.x,C.y-hs.y+.02,C.z);scene.add(gnd);
  const out=document.createElement('canvas'),G=14,P=24,TOP=86,BOT=40;out.width=P*2+W*3+G*2;out.height=TOP+H*2+G+BOT+P;const k=out.getContext('2d');
  k.fillStyle='#0d1b30';k.fillRect(0,0,out.width,out.height);
  const cam=new THREE.PerspectiveCamera(FOV,A,.1,10);
  const sAU=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=true;   // ảnh 6 góc: luôn vẽ bóng mới
  try{renderer.setPixelRatio(1);renderer.setSize(W,H,false);
    V.forEach(([t,x,y,z,w,dep],i)=>{const dir=Lw(x,y,z);let d;
      const tg=C.clone();cam.fov=FOV;gnd.visible=true;
      if(y>0){const[w2,h2]=F[0]?[hs.z,hs.x]:[hs.x,hs.z];d=hs.y+fit(w2,h2);cam.up.copy(Lw(-F[0],0,-F[1]));cam.position.copy(C).addScaledVector(dir,d)}   // trên: mặt trước nằm phía dưới ảnh
      else if(y<0){cam.fov=62;cam.up.set(0,1,0);const g=Lw(F[0]*.8+Rt[0]*.6,0,F[1]*.8+Rt[1]*.6);d=Math.max(hs.x,hs.z)+hs.y*.55+4;   // dưới: đứng sát chân tòa (chéo phía trước bên phải) ngước nhìn lên
        cam.position.copy(C).addScaledVector(g,d);cam.position.y=C.y-hs.y+1.6;tg.y=C.y+hs.y*.35}
      else{d=dep+fit(w,hs.y);cam.up.set(0,1,0);cam.position.copy(C).addScaledVector(dir,d);cam.position.y+=d*EL}
      cam.near=y<0?.1:Math.max(.1,d-R*1.6);cam.far=d+R*3;cam.updateProjectionMatrix();cam.lookAt(tg);
      renderer.render(scene,cam);const cx=P+(i%3)*(W+G),cy=TOP+Math.floor(i/3)*(H+G);k.drawImage(renderer.domElement,0,0,W,H,cx,cy,W,H);
      k.font=`700 26px ${FF}`;const lb=(i+1)+' · '+t,lw=k.measureText(lb).width;k.fillStyle='rgba(13,27,48,.78)';k.fillRect(cx+12,cy+12,lw+24,42);
      k.fillStyle='#fff';k.textBaseline='middle';k.fillText(lb,cx+24,cy+34)})}
  finally{renderer.shadowMap.autoUpdate=sAU;renderer.shadowMap.needsUpdate=true;renderer.setPixelRatio(pr);renderer.setSize(innerWidth,innerHeight);scene.remove(gnd);gnd.geometry.dispose();gnd.material.dispose();
    hidden.forEach(s=>s.visible=true);scene.fog=fog;scene.background=bg;setTime(h0)}
  k.fillStyle='#fff';k.textBaseline='middle';k.font=`800 36px ${FF}`;k.fillText('🏛 '+r.n+' – 6 góc chụp',P,TOP/2);
  k.font=`500 20px ${FF}`;k.fillStyle='rgba(255,255,255,.7)';k.fillText('Sơ đồ 3D – Trường Đại học Đồng Tháp · mô hình dựng hình minh hoạ',P,out.height-P/2-BOT/2+4);
  const slug=r.n.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'');
  out.toBlob(b=>saveBlob(b,'DThU-6goc-'+(slug||'toa-nha')+'.jpg'),'image/jpeg',.92)}
// nút 📷: menu nhỏ – chụp màn hình / chụp 6 góc tòa đang chọn
{const sb=document.getElementById('shot'),mn=document.createElement('div');mn.id='shotmenu';mn.className='glass';mn.hidden=true;document.body.appendChild(mn);
  const css=document.createElement('style');css.textContent=`#shotmenu{position:fixed;z-index:30;display:flex;flex-direction:column;gap:6px;padding:8px;min-width:220px;max-width:calc(100vw - 16px);box-sizing:border-box}#shotmenu[hidden]{display:none}
    #shotmenu button{text-align:left;padding:8px 12px;border-radius:10px;font-size:13px;white-space:normal}#shotmenu small{display:block;opacity:.72;font-size:11px;margin-top:2px}#shotmenu button:disabled{opacity:.55;cursor:default}`;document.head.appendChild(css);
  const close=()=>mn.hidden=true;
  sb.onclick=e=>{e.stopPropagation();if(!mn.hidden)return close();
    const ok=!!(sel&&sel.obj);mn.innerHTML=`<button data-a="s">📷 Chụp màn hình<small>Ảnh độ phân giải cao của góc nhìn hiện tại</small></button><button data-a="6" ${ok?'':'disabled'}>🏛 Chụp 6 góc tòa nhà<small>${ok?esc(sel.n)+': trước · sau · trái · phải · trên · dưới (mặt đang nhìn = mặt trước)':'Bấm chọn một tòa nhà trước'}</small></button>`;
    mn.hidden=false;const b=sb.getBoundingClientRect(),m=mn.getBoundingClientRect();mn.style.left=Math.max(8,Math.min(innerWidth-m.width-8,b.left))+'px';mn.style.top=(b.bottom+6)+'px';
    mn.querySelectorAll('button').forEach(x=>x.onclick=ev=>{ev.stopPropagation();close();if(x.dataset.a==='s')shotScreen();else shot6(sel)})};
  addEventListener('pointerdown',e=>{if(!mn.hidden&&!mn.contains(e.target)&&e.target!==sb&&!sb.contains(e.target))close()});
  document.getElementById('c6').onclick=()=>sel&&shot6(sel)}
// bản đồ nhỏ: chụp 1 lần từ trên xuống bằng camera trực giao
const MB={x0:-275,x1:275,z0:-155,z1:122},mcv=document.getElementById('mc'),mk=mcv.getContext('2d'),mapImg=document.createElement('canvas');
function bakeMap(){const w=Math.min(MOBILE?1024:2048,renderer.capabilities.maxTextureSize),h=Math.round(w*(MB.z1-MB.z0)/(MB.x1-MB.x0)),rt=new THREE.WebGLRenderTarget(w,h,{colorSpace:THREE.SRGBColorSpace}),oc=new THREE.OrthographicCamera(MB.x0,MB.x1,-MB.z0,-MB.z1,1,900);
  oc.position.set(0,600,0);oc.up.set(0,0,-1);oc.lookAt(0,0,0);const lv=labels.visible,hold=[clouds.visible,sky.visible];labels.visible=clouds.visible=false;
  renderer.setRenderTarget(rt);renderer.render(scene,oc);renderer.setRenderTarget(null);labels.visible=lv;clouds.visible=hold[0];
  const px=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(rt,0,0,w,h,px);mapImg.width=w;mapImg.height=h;const k=mapImg.getContext('2d'),id=k.createImageData(w,h);
  for(let y=0;y<h;y++)id.data.set(px.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);k.putImageData(id,0,0);rt.dispose()}
const m2p=(x,z)=>[(x-MB.x0)/(MB.x1-MB.x0)*mcv.width,(z-MB.z0)/(MB.z1-MB.z0)*mcv.height];
// O12: ký hiệu minimap tính theo pixel hiển thị (mS = số pixel canvas trên 1 pixel CSS) để không bị teo trên điện thoại
let mS=2;const mini=document.getElementById('mini'),mxb=document.getElementById('mxb');
const mScale=()=>{const w=mcv.getBoundingClientRect().width;mS=w?mcv.width/w:2};window.mScale=mScale;addEventListener('resize',mScale);
mxb.addEventListener('click',e=>{e.stopPropagation();mini.classList.toggle('big');mxb.textContent=mini.classList.contains('big')?'✕':'⤢';mScale()});
// tên địa điểm trên bản đồ: tên rút gọn, ưu tiên công trình mốc, bỏ nhãn chồng nhau; bản đồ quá nhỏ (<200px) thì không vẽ
const MSHORT={'NHÀ KHÁT VỌNG':'Khát Vọng','Cổng A (cổng chính)':'Cổng A','Sân bóng đá 11 người':'Sân bóng','A7 – Trường Sư phạm':'A7 Sư phạm','TT Ngoại ngữ - Tin học':'TT NN-TH','Khu nông - thủy sản':'Khu nông','TT Học liệu':'Học liệu','Sân FUSAL':'Sân Fusal','P.TH Ô tô':'TH Ô tô','P.TH Xây dựng':'TH Xây dựng','Hồ Con Rùa':'Hồ Rùa','Nha khoa Phương Thành':'Nha khoa','Cổng Nha khoa':'Cổng NK','Nhà tắm – vệ sinh':'Nhà tắm','Tòa văn phòng':'Văn phòng','Nhà để xe 1':'Xe 1','Nhà để xe 2':'Xe 2','Nhà để xe 3':'Xe 3','Sân thể thao':'Sân TT'};
const MKEY=new Set(['NHÀ KHÁT VỌNG','Cổng A (cổng chính)','Sân bóng đá 11 người','A7 – Trường Sư phạm','H1','GĐ1','Hồ bơi','TT Ngoại ngữ - Tin học','Sân FUSAL','Hồ Con Rùa']);
let MLAB=null;const MOFF={'TT Ngoại ngữ - Tin học':[80,0],'Hồ bơi':[0,-20]}; // dịch nhãn (px sơ đồ) để 2 nhãn sát nhau cùng hiện
function drawMiniLabels(s){const cw=mcv.width/s;if(cw<200)return;
  if(!MLAB)MLAB=REG.map(r=>({r,t:MSHORT[r.n]||r.n,p:MKEY.has(r.n)?1:0})).sort((a,b)=>b.p-a.p);
  const big=mini.classList.contains('big'),fs=(big?11:9)*s,placed=[];mk.font=`700 ${fs}px ${FF}`;mk.textAlign='center';mk.textBaseline='middle';mk.lineJoin='round';
  for(const L of MLAB){const o=MOFF[L.r.n]||[0,0];let[x,y]=m2p(L.r.x+o[0]/S,L.r.z+o[1]/S);const w=mk.measureText(L.t).width+4*s,h=fs*1.1;
    if(y<h/2||y>mcv.height-h/2)continue;x=Math.min(mcv.width-w/2,Math.max(w/2,x)); // sát mép trái/phải thì đẩy nhãn vào trong
    const rc=[x-w/2,y-h/2,x+w/2,y+h/2];
    if(placed.some(q=>rc[0]<q[2]&&rc[2]>q[0]&&rc[1]<q[3]&&rc[3]>q[1]))continue;placed.push(rc);
    mk.lineWidth=3*s;mk.strokeStyle='rgba(11,27,51,.9)';mk.strokeText(L.t,x,y);mk.fillStyle=sel===L.r?'#ffd400':'#fff';mk.fillText(L.t,x,y)}}
let mST=0,mDrawT=0;
function drawMini(){const now=performance.now();if(now-mDrawT<83)return;mDrawT=now; // [perf] minimap vẽ ~12 lần/giây thay vì mỗi khung hình
  if(now-mST>500){mST=now;mScale()} // minimap có thể vừa hiện lại / đổi cỡ
  mk.clearRect(0,0,mcv.width,mcv.height);mk.drawImage(mapImg,0,0,mcv.width,mcv.height);
  const s=mS,t=walk?me.position:controls.target,[px,py]=m2p(t.x,t.z),f=new THREE.Vector3();camera.getWorldDirection(f);const a=Math.atan2(f.z,f.x);
  mk.fillStyle='rgba(255,255,255,.3)';mk.beginPath();mk.moveTo(px,py);mk.arc(px,py,22*s,a-.5,a+.5);mk.fill();
  if(sel){const[sx,sy]=m2p(sel.x,sel.z);mk.strokeStyle='#ffd400';mk.lineWidth=2*s;mk.beginPath();mk.arc(sx,sy,(6+Math.sin(performance.now()/200)*1.2)*s,0,7);mk.stroke();}
  drawMiniLabels(s);BAG.drawMini(s);
  if(nav){mk.strokeStyle='#22d3ee';mk.lineWidth=2.5*s;mk.lineJoin='round';mk.beginPath();mk.moveTo(px,py);for(let k=nav.i;k<nav.pts.length;k++){const[qx,qy]=m2p(nav.pts[k].x,nav.pts[k].z);mk.lineTo(qx,qy)}mk.stroke()}
  // vị trí hiện tại: mũi tên đỏ viền trắng, mũi nhọn chỉ hướng nhìn
  mk.save();mk.translate(px,py);mk.rotate(a+Math.PI/2);const markerScale=mini.classList.contains('big')?1:0.55;const r=6*s*markerScale;mk.beginPath();mk.moveTo(0,-r*1.3);mk.lineTo(r,r);mk.lineTo(0,r*.5);mk.lineTo(-r,r);mk.closePath();
  mk.fillStyle='#e63a2e';mk.strokeStyle='#fff';mk.lineWidth=1.5*s*markerScale;mk.fill();mk.stroke();mk.restore()}
mcv.addEventListener('click',e=>{if(!mini.classList.contains('big')){mxb.click();return}const b=mcv.getBoundingClientRect(),x=MB.x0+(e.clientX-b.left)/b.width*(MB.x1-MB.x0),z=MB.z0+(e.clientY-b.top)/b.height*(MB.z1-MB.z0);stopTour();
  const target={n:'Điểm trên bản đồ',x,z};if(BIKE&&BIKE.riding)bikeTo(target);else navTo(target)});
applyRoadKit();   // phủ bộ đường đi trước khi chụp bản đồ nhỏ
{const h0=+trg.value;setTime(12);bakeMap();setTime(h0)}
// lưu ảnh/video: trên trình duyệt thì tải file; trong app Android (Capacitor) thì ghi file rồi mở bảng Chia sẻ / Lưu
async function saveBlob(b,name){const C=window.Capacitor;
  if(C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins.Filesystem&&C.Plugins.Share){try{
    const data=await new Promise((r,j)=>{const fr=new FileReader();fr.onload=()=>r(String(fr.result).split(',')[1]);fr.onerror=j;fr.readAsDataURL(b)});
    const w=await C.Plugins.Filesystem.writeFile({path:name,data,directory:'CACHE'});
    await C.Plugins.Share.share({title:name,files:[w.uri],dialogTitle:'Lưu hoặc chia sẻ'});}catch(e){if(!/cancel/i.test(String(e&&e.message)))alert('Không lưu được: '+(e&&e.message||e))}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),15000)}
// ===== Quay phim (ghi trực tiếp khung hình 3D, không dính giao diện) + ẩn giao diện =====
const recB=document.getElementById('rec'),recInd=document.getElementById('recind'),recTxt=document.getElementById('rect');let rec=null,recChunks=[],recT0=0;
function recAudioTrack(){const A=audGraph();if(!A)return null;if(A.ctx.state==='suspended')A.ctx.resume().catch(()=>{});return A.dst.stream.getAudioTracks()[0]||null} // lỗi → quay hình không tiếng như trước
function toggleRec(){if(rec){rec.stop();return}
  if(!window.MediaRecorder||!renderer.domElement.captureStream){alert('Trình duyệt này không hỗ trợ quay phim. Hãy dùng Chrome hoặc Edge bản mới.');return}
  // tiếng: nhạc nền đi qua Web Audio → vừa ra loa vừa vào luồng ghi (tắt loa 🔇 thì video không có nhạc)
  const vs=renderer.domElement.captureStream(30),at=recAudioTrack(),stream=at?new MediaStream([...vs.getVideoTracks(),at]):vs;
  const mt=[...(at?['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus']:[]),'video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';
  try{const o={videoBitsPerSecond:16e6,audioBitsPerSecond:128e3};if(mt)o.mimeType=mt;rec=new MediaRecorder(stream,o)}catch(e){alert('Không khởi động được quay phim: '+e.message);rec=null;return}
  recChunks=[];rec.ondataavailable=e=>{if(e.data.size)recChunks.push(e.data)};
  rec.onstop=()=>{const type=rec.mimeType||'video/webm',b=new Blob(recChunks,{type});
    saveBlob(b,'DThU-3D-'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+(type.includes('mp4')?'.mp4':'.webm'));
    rec=null;recB.classList.remove('on');recB.innerHTML='<i>⏺</i><span class="t"> Quay phim</span>';recInd.hidden=true};
  rec.start(500);recT0=performance.now();recB.classList.add('on');recB.innerHTML='<i>⏹</i><span class="t"> Dừng &amp; lưu</span>';recInd.hidden=false}
recB.onclick=toggleRec;recInd.style.cursor='pointer';recInd.onclick=()=>rec&&rec.stop();
const setClean=on=>{document.body.classList.toggle('clean',on)};
document.getElementById('hideui').onclick=()=>setClean(true);document.getElementById('showui').onclick=()=>setClean(false);
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.code==='KeyH')setClean(!document.body.classList.contains('clean'));if(e.code==='KeyN')lb.click();if(e.code==='KeyR')toggleRec();if(e.code==='KeyM')sndB.click()});
// ===== Nhạc nền: nút 🔊/🔇 góc phải; nhớ lựa chọn; trình duyệt chỉ cho phát sau lần chạm đầu; tạm dừng khi app vào nền =====
const bgm=document.getElementById('bgm'),sndB=document.getElementById('sndb');
let sndOn=true;try{sndOn=localStorage.getItem('dthu-sound')!=='off'}catch(e){}
const MUSIC_TRACKS=[
 {id:'doan',title:'Đoàn ca',src:'audio/doan-ca.mp3'},
 {id:'hoisv',title:'Hội ca Hội Sinh viên Việt Nam',src:'audio/hoi-sinh-vien.mp3'},
 {id:'lhtn',title:'Hội ca Hội Liên hiệp Thanh niên Việt Nam – Lên đàng',src:'audio/lien-hiep-thanh-nien.mp3'},
 {id:'dthu',title:'Đại học Đồng Tháp – Mái trường tôi yêu',src:'audio/dai-hoc-dong-thap.mp3'}];
let musicId='doan',musicRandom=false;try{const v=JSON.parse(localStorage.getItem('dthu-music-player')||'{}');if(MUSIC_TRACKS.some(t=>t.id===v.id))musicId=v.id;musicRandom=!!v.random}catch(e){}
function persistMusic(){try{localStorage.setItem('dthu-music-player',JSON.stringify({id:musicId,random:musicRandom}))}catch(e){}}
function musicNotify(){window.dispatchEvent(new Event('dthu-audio-change'))}
function selectMusic(id,autoplay){const track=MUSIC_TRACKS.find(t=>t.id===id);if(!track)return;musicId=id;bgm.src=track.src;bgm.load();persistMusic();musicNotify();if(autoplay){setSound(true)}}
function chooseRandom(){const choices=MUSIC_TRACKS.filter(t=>t.id!==musicId);return choices[Math.floor(Math.random()*choices.length)].id}
bgm.loop=false;bgm.src=MUSIC_TRACKS.find(t=>t.id===musicId).src;
bgm.addEventListener('ended',()=>{if(musicRandom)selectMusic(chooseRandom(),sndOn);else if(sndOn){bgm.currentTime=0;sndPlay(false)}});

// Âm lượng / tắt tiếng đi qua Web Audio (bgm → GainNode → loa, + luồng ghi khi quay phim): trên WebView Android/iOS thuộc tính volume
// của <audio> có thể bị bỏ qua, và khi nhạc đã đi qua Web Audio thì chỉ GainNode mới đổi được âm lượng. Tạo đồ thị ở lần chạm đầu.
let AUD=null,BGM_VOL=.45;
function audGraph(){if(AUD)return AUD;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  const ctx=new AC(),src=ctx.createMediaElementSource(bgm),g=ctx.createGain(),dst=ctx.createMediaStreamDestination();src.connect(g);g.connect(ctx.destination);g.connect(dst);
  AUD={ctx,g,dst};applyBgmVol();return AUD}catch(e){return null}}
function applyBgmVol(){const v=sndOn?Math.max(0,Math.min(1,BGM_VOL)):0;
  if(AUD){bgm.volume=1;AUD.g.gain.setTargetAtTime(v,AUD.ctx.currentTime,.03)}else bgm.volume=v;   // không nhân 2 lần (volume × gain)
  if(v===0&&!bgm.paused)bgm.pause()}
window.setBgmVolume=(v,gesture)=>{BGM_VOL=v;applyBgmVol();if(v>0)sndPlay(gesture)};   // gọi từ Cài đặt › Âm lượng
function sndUI(){sndB.textContent=sndOn?'🔊':'🔇';sndB.classList.toggle('off',!sndOn);sndB.setAttribute('aria-label',sndOn?'Tắt nhạc nền':'Bật nhạc nền');sndB.title=(sndOn?'Tắt':'Bật')+' nhạc nền (phím M)';musicNotify()}
let sndStarted=false,sndTried=false;
let PK_MUSIC=false;   // đang chơi minigame: nhạc nền chính không được phát (kể cả khi bấm 🔊, đổi bài, hết bài)
function sndPlay(gesture){if(PK_MUSIC||!sndOn||document.hidden||BGM_VOL<=0)return;const A=gesture?audGraph():AUD;if(A&&A.ctx.state==='suspended')A.ctx.resume().catch(()=>{});
  if(bgm.paused){sndTried=true;bgm.play().then(()=>sndStarted=true,()=>{})}}
function setSound(on){sndOn=on;try{localStorage.setItem('dthu-sound',on?'on':'off')}catch(e){}sndUI();applyBgmVol();if(on)sndPlay(true);else bgm.pause();if(window.__pkSound)window.__pkSound(on)}
window.setSound=setSound;
// pointerdown (không đợi click) để bấm 1 lần là tắt/bật ngay trên màn hình cảm ứng; chặn lan ra để lần chạm này không tự bật nhạc lại
sndB.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();
  setSound(!sndOn)},{capture:true});
sndB.onclick=e=>{if(e.detail===0)setSound(!sndOn)};   // phím M / bàn phím (click không do chạm)
addEventListener('pointerdown',e=>{if(e.target!==sndB&&!sndB.contains(e.target))sndPlay(true)},{capture:true});addEventListener('keydown',e=>{if(e.code!=='KeyM')sndPlay(true)},{capture:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){bgm.pause();if(AUD)AUD.ctx.suspend().catch(()=>{})}else sndPlay()});
sndUI();applyBgmVol();sndPlay();
// ===== CÀI ĐẶT (bấm logo DThU): đồ hoạ (Tự động/Thấp/Trung bình/Cao/Rất cao), độ nhạy camera, âm lượng nhạc, hiện FPS – nhớ lựa chọn =====
(()=>{const DEF={style:null,retro:true,cycle:false,glasses:false,q:'auto',sens:1,vol:45,fps:false,smooth:true,ram:'auto',mapShape:'circle',mapPos:'bottom-right',btnPos:'right'};const ST={...DEF};try{Object.assign(ST,JSON.parse(localStorage.getItem('dthu-settings')||'{}'))}catch(e){}
  const save=()=>{try{localStorage.setItem('dthu-settings',JSON.stringify(ST))}catch(e){}};
  const DPR=devicePixelRatio||1,WEAK=MOBILE&&((navigator.deviceMemory||4)<=3||(navigator.hardwareConcurrency||8)<=4);
  // pr: độ phân giải hiển thị · sh: cỡ bản đồ bóng (0 = tắt bóng) · lod: nhân vật dùng mẫu chi tiết trong bán kính (m) · far: tầm nhìn xa (m)
  // Máy yếu – đẹp nhất có thể mà vẫn mượt (cập nhật 21/11/2026):
  //  · bóng đổ VẪN BẬT nhưng không vẽ lại mỗi khung hình: shUpd = chu kỳ vẽ lại bản đồ bóng (giây) – công trình đứng yên nên bóng vẫn đúng,
  //    chỉ bóng người/xe đi lại cập nhật chậm hơn chút; đổi giờ trong ngày thì vẽ lại ngay
  //  · drs = [thấp nhất, cao nhất] độ phân giải tự điều chỉnh theo FPS thật (giật thì hạ, dư sức thì nâng – nét nhất mà máy chạy nổi)
  //  · cap = khoá FPS (30) – khung hình đều, đỡ nóng máy & tốn pin; FPS dao động 20–45 trông giật hơn 30 đều
  const Q={low:{pr:Math.min(DPR,.8),sh:512,lod:15,far:1800,shUpd:.4,drs:[Math.min(DPR,.65),Math.min(DPR,.9)],cap:30,t:'Thấp',d:'Cho máy yếu: vẫn có bóng đổ (vẽ lại 2–3 lần/giây), độ phân giải tự điều chỉnh theo FPS, khoá 30 FPS cho mượt và đỡ nóng máy.'},
           med:{cap:30,pr:Math.min(DPR,1.05),sh:1024,lod:25,far:2600,shUpd:.12,drs:[Math.min(DPR,.85),Math.min(DPR,1.15)],t:'Trung bình',d:'Cân bằng: bóng đổ nhẹ, độ phân giải tự điều chỉnh để giữ mượt – hợp đa số điện thoại.'},
           high:{pr:Math.min(DPR,1.5),sh:2048,lod:CH_LOD,far:4000,t:'Cao',d:'Hình nét, bóng mềm – cho điện thoại tầm trung/khá.'},
           ultra:{pr:Math.min(DPR,2),sh:4096,lod:60,far:4000,t:'Rất cao',d:'Nét nhất (độ phân giải gốc màn hình), bóng chi tiết – cho máy mạnh, tốn pin hơn.'}};
  // Cấu hình theo RAM của máy: giới hạn trên cho mức đồ hoạ đã chọn (bộ nhớ đồ hoạ chủ yếu nằm ở bộ đệm khung hình = độ phân giải, và bản đồ bóng đổ)
  // Tự động: đọc navigator.deviceMemory (Chrome/WebView Android trả về 0,5 · 1 · 2 · 4 · 8 GB); không đọc được thì coi là 3 GB+
  const DMEM=navigator.deviceMemory||0,RAM_AUTO=DMEM&&DMEM<=1?'1':DMEM&&DMEM<=2?'2':'3';
  const RAMCAP={'1':{pr:1,sh:1024,lod:10,far:1400,cl:false,shUpd:.6,drsMin:.8,cap:30,t:'1 GB',d:'Máy RAM 1 GB: độ phân giải tự điều chỉnh 0,8–1× (vẫn rõ nét), bóng đổ nhẹ vẽ lại chậm (~2 lần/giây), tắt mây, khoá 30 FPS, tầm nhìn 1,4 km.'},
                '2':{pr:1.25,sh:1024,lod:18,far:2200,cl:true,shUpd:.25,drsMin:.9,cap:0,t:'2 GB',d:'Máy RAM 2 GB: độ phân giải tự điều chỉnh 0,9–1,25×, bóng đổ nhẹ (1024) vẽ lại ~4 lần/giây, nhân vật chi tiết trong 18 m, tầm nhìn 2,2 km.'},
                '3':{pr:9,sh:8192,lod:999,far:9e9,cl:true,t:'3 GB trở lên',d:'Máy RAM 3 GB trở lên: không giới hạn, dùng đúng mức đồ hoạ đã chọn.'}};
  const ramKey=()=>ST.ram==='auto'?RAM_AUTO:ST.ram;
  let curSh=-1;
  function setShadow(sz){if(sz===curSh&&sun.shadow.mapSize.x===sz)return;const first=curSh<0;curSh=sz;
    if(!sz)sun.castShadow=false;else{sun.castShadow=true;sun.shadow.mapSize.set(sz,sz);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}renderer.shadowMap.type=sz>=2048?THREE.PCFSoftShadowMap:THREE.PCFShadowMap}
    if(!first)scene.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>m.needsUpdate=true)})} // đổi kiểu bóng cần dịch lại shader
  function applyGfx(){
    window.__gfxAutoLvl=0;
    const style=styleOf(ST);
    setRetro(style);autoTime=ST.cycle;showFrames=ST.glasses;
    const frame=me.getObjectByName('studentGlasses');if(frame)frame.visible=showFrames;
    renderer.domElement.style.imageRendering=style==='modern'?'auto':'pixelated';
    let p;
    if(ST.q==='auto'){window.__gfxAuto=true;p=automaticQuality(Q,MOBILE,WEAK,DPR,CH_LOD)}
    else{window.__gfxAuto=false;p=Q[ST.q]||Q.high}
    {const c=RAMCAP[ramKey()],caps=[p.cap,c.cap].filter(Boolean),shU=Math.max(p.shUpd||0,c.shUpd||0);
     let drs=null;if(p.drs||c.drsMin){const hi=Math.min(p.drs?p.drs[1]:p.pr,c.pr),lo=Math.min(hi,Math.min(p.drs?p.drs[0]:hi,c.drsMin||9));drs=[lo,hi]}
     if(style==='classic'){
       const limit=Math.min(DPR,Math.max(.5,480/Math.min(innerWidth,innerHeight)));
       if(drs)drs=drs.map(x=>Math.min(limit,x));
       p={...p,pr:Math.min(p.pr,limit)};
     }
     p={pr:Math.min(p.pr,c.pr),sh:Math.min(p.sh,c.sh),lod:Math.min(p.lod,c.lod),far:Math.min(p.far,c.far)};clouds.visible=c.cl;
     window.__gfx={cap:caps.length?Math.min(...caps):0,shUpd:p.sh?shU:0,drs};
     renderer.shadowMap.autoUpdate=!window.__gfx.shUpd;renderer.shadowMap.needsUpdate=true;window.__perfReset=1}
    renderer.setPixelRatio(p.pr);renderer.setSize(innerWidth,innerHeight);setShadow(p.sh);
    CH_LODS.forEach(l=>{if(l.levels[1])l.levels[1].distance=p.lod});camera.far=p.far;camera.updateProjectionMatrix()}
  // Smooth Sensitivity: OrbitControls xoay 2π theo chiều cao màn hình → điện thoại xoay ngang (màn thấp ~360px) bị quá nhạy;
  // khi bật, hạ độ nhạy chạm theo cỡ màn hình để một lần vuốt quay một góc tương đương trên máy tính bảng / PC
  function applySens(){const k=ST.smooth&&MOBILE?Math.max(.6,Math.min(1,Math.min(innerWidth,innerHeight)/620)):1;
    controls.rotateSpeed=ST.sens*k*.55;controls.zoomSpeed=ST.sens;controls.panSpeed=ST.sens*k}
  addEventListener('resize',()=>applySens());
  function applyVol(){window.setBgmVolume(Math.max(0,Math.min(1,ST.vol/100)))}
  // --- giao diện
  const css=document.createElement('style');css.textContent=`
    .title{pointer-events:auto;cursor:pointer}.title:hover{filter:brightness(1.15)}
    #settings{position:fixed;inset:0;z-index:45;display:grid;place-items:center;background:rgba(4,10,20,.55)}#settings[hidden]{display:none}
    #settings .glass{width:min(440px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;padding:14px 16px;position:relative;font-size:13px;box-sizing:border-box}
    #settings h3{margin:0 0 6px;font-size:16px}#settings .x{position:absolute;right:10px;top:10px;width:30px;height:30px;padding:0}
    #settings .row{margin:12px 0 4px;display:flex;flex-direction:column;gap:6px}#settings .row>b{font-size:13px}
    #settings .seg{display:flex;flex-wrap:wrap;gap:4px}#settings .seg button{flex:1 1 auto;min-width:60px;font-size:12px;padding:6px 6px}
    #settings .rr{display:flex;align-items:center;gap:10px}#settings input[type=range]{flex:1;accent-color:var(--accent)}#settings output{min-width:44px;text-align:right;font-variant-numeric:tabular-nums}
    #settings small{opacity:.78;line-height:1.4}#settings .chk{flex-direction:row;align-items:center;gap:8px}#settings .foot{display:flex;justify-content:space-between;align-items:center;margin-top:12px}
    #fpsm{position:fixed;z-index:16;left:calc(env(safe-area-inset-left,0px) + 8px);top:calc(env(safe-area-inset-top,0px) + 92px);background:rgba(0,0,0,.55);color:#9effa6;font:700 11px ui-monospace,monospace;padding:3px 7px;border-radius:6px;pointer-events:none}
    @media (max-width:760px),(max-height:560px){#fpsm{top:calc(env(safe-area-inset-top,0px) + 44px)}#settings .glass{font-size:12px;padding:12px}}`;document.head.appendChild(css);
  const box=document.createElement('div');box.id='settings';box.hidden=true;box.innerHTML=`<div class="glass" role="dialog" aria-label="Cài đặt"><button class="x" title="Đóng">✕</button>
    <h3>⚙️ Cài đặt</h3><small>Chọn mức đồ hoạ hợp với điện thoại. Mức càng cao hình càng nét nhưng tốn pin và có thể giật trên máy yếu.</small>
    <div class="row"><b>Chất lượng đồ hoạ</b><div class="seg" id="qseg">${[['auto','Tự động'],['low','Thấp'],['med','Trung bình'],['high','Cao'],['ultra','Rất cao']].map(([k,t])=>`<button data-q="${k}">${t}</button>`).join('')}</div><small id="qnote"></small></div>
    <div class="row"><b>Cấu hình máy (RAM)</b><div class="seg" id="rseg">${[['auto','Tự động'],['1','1 GB'],['2','2 GB'],['3','3 GB trở lên']].map(([k,t])=>`<button data-r="${k}">${t}</button>`).join('')}</div><small id="rnote"></small></div>
    <div class="row"><b>Độ nhạy camera (xoay · kéo · thu phóng)</b><div class="rr"><span>Chậm</span><input type="range" id="sSens" min="0.3" max="2.5" step="0.1"><span>Nhanh</span><output id="oSens"></output></div></div>
    <div class="row"><b>Âm lượng nhạc nền</b><div class="rr"><span>🔈</span><input type="range" id="sVol" min="0" max="100" step="5"><span>🔊</span><output id="oVol"></output></div><small>Nút 🔊 góc phải vẫn dùng để bật/tắt nhạc.</small></div>
    <div class="row"><b>Chọn nhạc nền</b><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><select id="music-select" aria-label="Chọn bài hát" style="flex:1;min-width:180px;padding:9px;border-radius:8px;background:#12242c;color:#fff;border:1px solid #526a72"></select><button id="music-toggle" type="button">Tắt nhạc</button><button id="music-next" type="button">Bài ngẫu nhiên</button></div><label class="chk" style="margin-top:8px"><input type="checkbox" id="music-random"> Phát ngẫu nhiên khi hết bài</label><small id="music-status"></small></div>
    <div class="row"><b>Thiết lập giao diện</b>
      <small>Kéo từng nút và bản đồ trực tiếp trên màn hình. Bạn có thể lưu hoặc khôi phục bố cục mặc định.</small>
      <div class="seg" id="mapShapeSeg" style="margin-top:8px"><button type="button" data-val="circle">Bản đồ tròn</button><button type="button" data-val="rect">Bản đồ chữ nhật</button></div><div class="seg" style="margin-top:8px"><button id="hud-edit-start" type="button">✥ Tùy chỉnh vị trí các nút</button></div>
    </div>
    <label class="row chk"><input type="checkbox" id="sSmooth"> <span><b>Smooth Sensitivity</b> – làm mượt xoay camera &amp; joystick theo FPS (cảm giác như nhau khi máy chạy 30, 60 hay 120 FPS; tự giảm độ nhạy chạm trên điện thoại)</span></label>
    <label class="row">Phong cách <select id="sStyle" style="padding:8px;border-radius:8px;background:#123452;color:white">
    <option value="classic">Retro cổ điển</option><option value="cinematic">Retro điện ảnh</option><option value="modern">Điện ảnh hiện đại</option></select></label>
    <label class="row chk"><input type="checkbox" id="sCycle"> Chu kỳ ngày đêm · 24 phút</label>
    <label class="row chk"><input type="checkbox" id="sFrames"> Kính gọng đen</label>
    <a href="studio.html" target="_blank" rel="noopener" style="color:#8ae4ff">Xem nhân vật từ 6 góc ↗</a>
    <label class="row chk"><input type="checkbox" id="sFps"> Hiện số khung hình/giây (FPS) để chọn mức đồ hoạ</label>
    <div class="foot"><button id="sReset">Đặt lại mặc định</button><button id="sOk" class="on">Xong</button></div></div>`;document.body.appendChild(box);
  const $=s=>box.querySelector(s),fpsEl=document.createElement('div');fpsEl.id='fpsm';fpsEl.hidden=true;document.body.appendChild(fpsEl);
  for(const t of MUSIC_TRACKS){const o=document.createElement('option');o.value=t.id;o.textContent=t.title;$('#music-select').appendChild(o)}
  function refreshMusic(){ $('#music-select').value=musicId;$('#music-random').checked=musicRandom;$('#music-toggle').textContent=sndOn?'Tắt nhạc':'Bật nhạc';$('#music-status').textContent=(sndOn?'Đang chọn: ':'Nhạc đang tắt · Đã chọn: ')+MUSIC_TRACKS.find(t=>t.id===musicId).title }
  $('#music-select').onchange=e=>selectMusic(e.target.value,true);
  $('#music-random').onchange=e=>{musicRandom=e.target.checked;persistMusic();refreshMusic()};
  $('#music-toggle').onclick=()=>{setSound(!sndOn);refreshMusic()};
  $('#music-next').onclick=()=>selectMusic(chooseRandom(),true);
  window.addEventListener('dthu-audio-change',refreshMusic);refreshMusic();

  const AUTO_T=['Cao','Cao (đã hạ độ phân giải)','Trung bình','Thấp'];
  function applyUIConfig(){
    document.body.classList.remove('map-shape-circle','map-shape-rect','map-pos-top-right','map-pos-bottom-left','map-pos-bottom-right','btn-pos-right','btn-pos-left','btn-pos-bottom-right');
    document.body.classList.add('map-shape-'+(ST.mapShape==='rect'?'rect':'circle'));
    document.body.classList.add('map-pos-'+(['top-right','bottom-left','bottom-right'].includes(ST.mapPos)?ST.mapPos:'bottom-right'));
    document.body.classList.add('btn-pos-right');
    if(typeof window.mScale === 'function') window.mScale();
  }
  window.applyUIConfig = applyUIConfig;
  applyUIConfig();
  $('#sStyle').onchange=e=>{ST.style=e.target.value;save();applyGfx()};
  $('#sCycle').onchange=e=>{autoTime=ST.cycle=e.target.checked;save()};
  $('#sFrames').onchange=e=>{showFrames=ST.glasses=e.target.checked;save();
    const frame=me.getObjectByName('studentGlasses');if(frame)frame.visible=showFrames};
  function ui(){$('#sStyle').value=styleOf(ST);$('#sCycle').checked=ST.cycle;$('#sFrames').checked=ST.glasses;box.querySelectorAll('#qseg button').forEach(b=>b.classList.toggle('on',b.dataset.q===ST.q));
    box.querySelectorAll('#rseg button').forEach(b=>b.classList.toggle('on',b.dataset.r===ST.ram));
    box.querySelectorAll('#mapShapeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.val===(ST.mapShape||'circle')));
    box.querySelectorAll('#mapPosSeg button').forEach(b=>b.classList.toggle('on',b.dataset.val===(ST.mapPos||'top-right')));
    box.querySelectorAll('#btnPosSeg button').forEach(b=>b.classList.toggle('on',b.dataset.val===(ST.btnPos||'right')));
    $('#rnote').textContent=(ST.ram==='auto'?`Tự nhận: ${DMEM?'máy báo khoảng '+DMEM+' GB RAM':'không đọc được RAM'} → dùng cấu hình ${RAMCAP[RAM_AUTO].t}. `:'')+RAMCAP[ramKey()].d;
    $('#qnote').textContent=ST.q==='auto'?`Tự giảm khi bị giật · ${MOBILE?(WEAK?'Thấp':'Trung bình')+' · 30 FPS':AUTO_T[window.__gfxAutoLvl||0]}`:Q[ST.q].d;
    $('#sSens').value=ST.sens;$('#oSens').textContent='×'+(+ST.sens).toFixed(1);$('#sVol').value=ST.vol;$('#oVol').textContent=ST.vol+'%';$('#sFps').checked=ST.fps;$('#sSmooth').checked=ST.smooth;fpsEl.hidden=!ST.fps}
  box.querySelectorAll('#qseg button').forEach(b=>b.onclick=()=>{ST.q=b.dataset.q;save();applyGfx();ui()});
  box.querySelectorAll('#rseg button').forEach(b=>b.onclick=()=>{ST.ram=b.dataset.r;save();applyGfx();ui()});
  box.querySelectorAll('#mapShapeSeg button').forEach(b=>b.onclick=()=>{ST.mapShape=b.dataset.val;save();applyUIConfig();ui()});
  box.querySelectorAll('#mapPosSeg button').forEach(b=>b.onclick=()=>{ST.mapPos=b.dataset.val;save();applyUIConfig();ui()});
  box.querySelectorAll('#btnPosSeg button').forEach(b=>b.onclick=()=>{ST.btnPos=b.dataset.val;save();applyUIConfig();ui()});
  $('#sSens').oninput=e=>{ST.sens=+e.target.value;applySens();ui()};$('#sSens').onchange=save;
  $('#sVol').oninput=e=>{ST.vol=+e.target.value;window.setBgmVolume(ST.vol/100,true);ui()};$('#sVol').onchange=save;
  $('#sFps').onchange=e=>{ST.fps=e.target.checked;save();ui()};
  $('#sSmooth').onchange=e=>{ST.smooth=e.target.checked;save();applySens();ui()};
  $('#sReset').onclick=()=>{Object.assign(ST,DEF);save();applyGfx();applySens();applyVol();ui()};
  const close=()=>box.hidden=true;$('.x').onclick=close;$('#sOk').onclick=close;box.addEventListener('click',e=>{if(e.target===box)close()});
  addEventListener('keydown',e=>{if(e.code==='Escape'&&!box.hidden){close();e.stopPropagation()}},true);
  document.querySelectorAll('.title').forEach(t=>{t.title='Cài đặt (đồ hoạ, độ nhạy, âm lượng)';t.addEventListener('click',()=>{ui();box.hidden=false})});
  // Count main renders, not browser callbacks skipped by the frame cap.
  let count=0,start=performance.now();
  window.__campusStats=()=>{
    if(!ST.fps){count=0;return}
    const now=performance.now();
    if(!count)start=now;
    count++;
    if(now-start<1000)return;
    const {calls,triangles}=renderer.info.render;
    fpsEl.textContent=Math.round((count-1)*1000/(now-start))+' FPS · '+calls+' lượt vẽ · '+Math.round(triangles/1000)+'k tam giác';
    count=0;
  };
  applyGfx();applySens();applyVol();ui();
  window.__settings=ST;})();
// khởi đầu: cảnh bay vào từ trên cao
camera.position.set(-260,420,520);controls.target.set(0,0,0);{const[p,t]=V.over;tw={p:new THREE.Vector3(...p),t:new THREE.Vector3(...t)}}
const clk=new THREE.Clock();let first=true;
// ===== T04: quản lý nhãn – cỡ chữ theo pixel, ưu tiên, che khuất, tránh chồng nhau và tránh HUD =====
const LAB=labels.children.filter(s=>s.userData.lab);
const LMARK=new Set(['NHÀ KHÁT VỌNG','Cổng A (cổng chính)','A7 – Trường Sư phạm','H1','GĐ1','Sân bóng đá 11 người (cỏ nhân tạo)','TT Học liệu','TT Ngoại ngữ - Tin học']);
LAB.forEach(s=>{const L=s.userData.lab;L.reg=REG.find(r=>r.n===L.t)||(L.t.startsWith('Sân bóng đá 11')?REG.find(r=>r.n==='Sân bóng đá 11 người'):null)||null;
  L.pri=LMARK.has(L.t)?2:/ĐƯỜNG|←|→/.test(L.t)?0:1}); // 2 = công trình mốc, 1 = thường, 0 = đường/hướng
const _lv=new THREE.Vector3(),_lr=new THREE.Raycaster();let labI=0,hudR=[],hudT=0;
const ownReg=o=>{while(o&&!o.userData.reg)o=o.parent;return o?o.userData.reg:null};
function stepLabels(){if(!labels.visible||!LAB.length)return;const W=innerWidth,H=innerHeight,now=performance.now();
  if(now-hudT>300){hudT=now;hudR=[...document.querySelectorAll('#ui button,#ui .title,#card:not([hidden]),#side:not([hidden]),#mini,#tod,#joy:not([hidden]),#footacts button,#panel:not([hidden]),#navbar:not([hidden])')].map(e=>e.getBoundingClientRect()).filter(b=>b.width&&b.height)}
  // che khuất: tia từ camera tới điểm neo, bỏ qua chính công trình của nhãn; ngân sách 4 tia/khung hình
  for(let k=0;k<4;k++){const s=LAB[labI=(labI+1)%LAB.length],L=s.userData.lab,d=camera.position.distanceTo(s.position);
    _lr.set(camera.position,_lv.copy(s.position).sub(camera.position).normalize());_lr.far=Math.max(0,d-2);
    L.occ=_lr.intersectObjects(pickables,true).some(h=>{const r=ownReg(h.object);return !L.reg||r!==L.reg})}
  const fovK=2*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2),cand=[];
  for(const s of LAB){const L=s.userData.lab,d=camera.position.distanceTo(s.position),isSel=!!(sel&&L.reg===sel);
    _lv.copy(s.position).project(camera);let show=_lv.z<1&&Math.abs(_lv.x)<1.05&&Math.abs(_lv.y)<1.05;
    const hy=96/21*L.sc,basePx=hy/(d*fovK)*H; // chiều cao sprite trên màn hình nếu giữ cỡ gốc
    const minPx=isSel?30:L.pri===2?22:18,maxPx=isSel?44:L.pri===2?34:28,px=Math.min(maxPx,Math.max(minPx,basePx));
    if(!isSel&&L.pri<2&&basePx<minPx*.4)show=false; // quá xa: không phóng to nhãn phụ, đọc qua danh mục
    if(!isSel&&L.occ)show=false;
    const k=px/basePx;s.scale.set(hy*L.ar*k,hy*k,1);
    const x=(_lv.x+1)/2*W,y=(1-_lv.y)/2*H,w=px*L.ar*L.wf,h=px*.62;
    L.rect=[x-w/2,y-h/2,x+w/2,y+h/2];L.isSel=isSel;L.d=d;L.show=show;if(show)cand.push(L)}
  cand.sort((a,b)=>(b.isSel-a.isSel)||(b.pri-a.pri)||(a.d-b.d));
  const placed=[],hit=(r,q)=>r[0]<q[2]&&r[2]>q[0]&&r[1]<q[3]&&r[3]>q[1];
  for(const L of cand){let ok=true;const r=L.rect;
    if(!L.isSel)for(const b of hudR)if(hit(r,[b.left-4,b.top-4,b.right+4,b.bottom+4])){ok=false;break}
    if(ok)for(const q of placed)if(hit(r,q)){ok=false;break}
    if(ok)placed.push([r[0]-4,r[1]-2,r[2]+4,r[3]+2]);L.show=ok}
  for(const s of LAB){const L=s.userData.lab;L.op+=((L.show?1:0)-L.op)*.25;s.material.opacity=L.op;s.visible=L.op>.02}}
let fdtE=1/60,fT0=performance.now();   // thời gian khung hình đã làm mượt (giây)
// máy yếu (Cài đặt › Thấp / RAM 1–2 GB, xem window.__gfx): khoá FPS, vẽ lại bóng theo chu kỳ, độ phân giải tự điều chỉnh theo FPS thật
const PERF={shT:0,acc:0,n:0,up:0,down:0,fa:0,fn:0,sl:0,slow:false};
function perfStep(fdt){const G=window.__gfx;if(!G)return;if(window.__perfReset){window.__perfReset=0;PERF.acc=PERF.n=PERF.up=PERF.shT=0;PERF.slow=false;PERF.sl=PERF.fa=PERF.fn=0}
  if(G.shUpd){PERF.shT+=fdt;if(PERF.shT>=G.shUpd){PERF.shT=0;renderer.shadowMap.needsUpdate=true}}
  else if(walk&&PERF.slow){PERF.slow=false;PERF.sl=0;renderer.shadowMap.autoUpdate=true}   // vào đi bộ/đạp xe: trả bóng về cập nhật mỗi khung
  else if(sun.castShadow&&!walk){ // [perf] Cao/Rất cao/Tự động: bóng tự cập nhật mỗi khung; nếu FPS thấp kéo dài thì chuyển sang vẽ lại theo chu kỳ ~0,1 s
    PERF.fa+=fdt;PERF.fn++;if(PERF.fa>=1.5){const f=PERF.fn/PERF.fa;PERF.fa=0;PERF.fn=0;
      if(!PERF.slow&&f<38){if(++PERF.sl>=2){PERF.slow=true;PERF.sl=0;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true}}
      else if(PERF.slow&&f>=56){if(++PERF.sl>=3){PERF.slow=false;PERF.sl=0;renderer.shadowMap.autoUpdate=true}}else PERF.sl=0}
    if(PERF.slow){PERF.shT+=fdt;if(PERF.shT>=.05){PERF.shT=0;renderer.shadowMap.needsUpdate=true}}}
  if(!G.drs)return;PERF.acc+=fdt;PERF.n++;if(PERF.acc<1.2)return;
  const fps=PERF.n/PERF.acc,target=G.cap||50;PERF.acc=0;PERF.n=0;let pr=renderer.getPixelRatio();const[lo,hi]=G.drs;
  // hạ ngay khi giật rõ (< 80 % mục tiêu); chỉ nâng sau 3 lần đo liên tiếp đạt mục tiêu – tránh đổi qua lại gây khựng
  if(fps<target*.8){PERF.up=0;if(pr>lo+.001)pr=Math.max(lo,pr-(fps<target*.6?.1:.05))}
  else if(fps>=target*.95){if(++PERF.up>=3&&pr<hi-.001){PERF.up=0;pr=Math.min(hi,pr+.05)}}else PERF.up=0;
  if(Math.abs(pr-renderer.getPixelRatio())>.001){renderer.setPixelRatio(pr);renderer.setSize(innerWidth,innerHeight)}}
// Camera độc lập của điện thoại: chỉ khung hình canvas này được chụp/quay.
window.__dthuPhoneEngine={ready:false,renderer:null,cam:new THREE.PerspectiveCamera(55,480/600,.1,1800),facing:'front',active:false,
 start(canvas,facing){this.stop();this.facing=facing;this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,alpha:false});this.renderer.setPixelRatio(1);this.renderer.setSize(480,600,false);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.active=true;this.ready=true},
 switch(f){this.facing=f},stop(){this.active=false;this.ready=false;if(this.renderer){this.renderer.dispose();this.renderer.forceContextLoss();this.renderer=null}},
 render(){if(!this.active||!this.renderer)return;const _n=performance.now();if(_n-(this._t||0)<30)return;this._t=_n; // [perf] preview <=~30 Hz (khớp captureStream(30))
  const p=new THREE.Vector3();me.getWorldPosition(p);const q=new THREE.Quaternion();me.getWorldQuaternion(q);const dir=new THREE.Vector3(0,0,1).applyQuaternion(q).setY(0).normalize();if(dir.lengthSq()<.01)dir.set(0,0,1);
 if(!walk){this.cam.position.copy(camera.position);this.cam.quaternion.copy(camera.quaternion)}else if(this.facing==='front'){this.cam.position.copy(p).addScaledVector(dir,3.4);this.cam.position.y=p.y+1.65;this.cam.lookAt(p.x,p.y+1.25,p.z)}else{this.cam.position.copy(p).addScaledVector(dir,.35);this.cam.position.y=p.y+1.62;this.cam.lookAt(this.cam.position.x+dir.x,this.cam.position.y,this.cam.position.z+dir.z)}
 const v=me.visible;if(this.facing==='rear'&&walk)me.visible=false;this.renderer.render(scene,this.cam);me.visible=v}
};
let playerView=0,firstYaw=0,firstPitch=0,lookPointer=null;
const viewButton=document.getElementById('view-cycle');
const labelView=()=>{const t=['Góc nhìn: sau lưng','Góc nhìn: phía trước','Góc nhìn: thứ nhất'][playerView];viewButton.title=t;viewButton.setAttribute('aria-label',t)};
function playerWorld(){const p=new THREE.Vector3(),q=new THREE.Quaternion();me.getWorldPosition(p);me.getWorldQuaternion(q);let d=new THREE.Vector3(0,0,1).applyQuaternion(q);d.y=0;if(d.lengthSq()<1e-6)d.set(0,0,1);return {p,dir:d.normalize()}}
function selectPlayerView(){if(!walk)return;const {p,dir}=playerWorld();playerView=(playerView+1)%3;tw=null;controls.autoRotate=false;
  if(playerView===2){firstYaw=Math.atan2(dir.x,dir.z);firstPitch=0;controls.enabled=false;lookPointer=null}
  else{controls.enabled=true;const sign=playerView===1?1:-1;camera.position.copy(p).addScaledVector(dir,sign*4.5);camera.position.y=p.y+2.2;controls.target.set(p.x,p.y+1.35,p.z);camera.lookAt(controls.target);controls.update()}
  labelView()}
if(viewButton)viewButton.onclick=selectPlayerView;
// Ở góc nhìn thứ nhất, chuột hoặc một ngón tay điều khiển hướng nhìn độc lập với hướng quay của nhân vật.
cv.addEventListener('pointerdown',e=>{if(!walk||playerView!==2||!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;lookPointer={id:e.pointerId,x:e.clientX,y:e.clientY};try{cv.setPointerCapture(e.pointerId)}catch(_){}},{capture:true});
cv.addEventListener('pointermove',e=>{if(!walk||playerView!==2||!lookPointer||lookPointer.id!==e.pointerId)return;const dx=e.clientX-lookPointer.x,dy=e.clientY-lookPointer.y;lookPointer.x=e.clientX;lookPointer.y=e.clientY;const sensitivity=Math.max(.3,Math.min(2.5,Number(window.__settings?.sens)||1)),rate=.0022*sensitivity;firstYaw-=dx*rate;firstPitch=Math.max(-1.25,Math.min(1.25,firstPitch-dy*rate));},{capture:true});
for(const event of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(event,e=>{if(lookPointer&&lookPointer.id===e.pointerId)lookPointer=null},{capture:true});
addEventListener('blur',()=>{lookPointer=null});
function applyPlayerView(){if(!walk||playerView!==2)return;const {p,dir}=playerWorld();camera.position.copy(p).addScaledVector(dir,.15);camera.position.y=p.y+1.65;const cp=Math.cos(firstPitch);controls.target.set(camera.position.x+Math.sin(firstYaw)*cp,camera.position.y+Math.sin(firstPitch),camera.position.z+Math.cos(firstYaw)*cp);camera.lookAt(controls.target)}

// ===== Shader theo DThU_Campus.blend (bản chỉnh vật liệu 27/11): nhiễu loang màu + gồ ghề theo toạ độ thế giới, kính bóng xanh =====
// Mỗi vật liệu Blender (Material_xxx) được xuất từ chính game → nhận ra bằng màu gốc (giá trị tuyến tính), rồi áp thông số mới của file .blend.
{const near=(c,v)=>Math.abs(c.r-v[0])<.006&&Math.abs(c.g-v[1])<.006&&Math.abs(c.b-v[2])<.006;
 // kính: [màu cũ → màu mới], độ nhám .03 (Blender: Principled roughness .03 + Fresnel)
 const GLASS=[[[.027,.048,.068],[.022,.041,.065]],[[.332,.546,.604],[.266,.464,.574]],[[.01,.019,.051],[.008,.016,.049]],[[.156,.242,.381],[.125,.206,.362]],[[.034,.063,.144],[.027,.054,.137]],
   [[.397,.61,.745],[.317,.519,.708]],[[.275,.597,.631],[.22,.508,.599]],[[.047,.078,.117],[.037,.066,.111]],[[.159,.386,.456],[.127,.328,.434]],[[.042,.078,.098],[.034,.066,.093]],[[.533,.863,.913],[.427,.734,.867]]];
 const ROOF=[[.687,.175,.024],[.694,.181,.042],[.807,.175,.023]];
 const TREE=[[.014,.229,.009],[.021,.191,.005],[.014,.191,.005],[.021,.229,.009],[.014,.153,.005],[.021,.229,.005],[.007,.153,.005],[.007,.191,.005],[.014,.229,.005],[.028,.229,.009],[.021,.153,.005]];
 // nhiễu giá trị 2D (rẻ, chạy tốt trên điện thoại) – fbm 3 tầng; p là toạ độ x/z thế giới
 const NOISE=`varying vec3 vBW;float bH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float bN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bH(i),bH(i+vec2(1,0)),f.x),mix(bH(i+vec2(0,1)),bH(i+vec2(1,1)),f.x),f.y);}
  float bF(vec2 p){return ${MOBILE?"bN(p)*.7+bN(p*2.03+7.1)*.3":"bN(p)*.55+bN(p*2.03+7.1)*.3+bN(p*4.11+3.7)*.15"};}`;
 // o: {s: tần số loang, lo/hi: hệ số nhân màu (Color Ramp .35→.65), s2/lo2/hi2: lớp loang thứ 2, bs/bk: tần số/độ mạnh gồ ghề}
 const look=(m,o)=>{if(m.userData.blendLook)return;m.userData.blendLook=1;const v3=a=>`vec3(${a.map(x=>x.toFixed(3)).join(',')})`;
  const baseHook=m.onBeforeCompile;
  m.onBeforeCompile=(sh,r)=>{
   baseHook.call(m,sh,r);
   sh.vertexShader='varying vec3 vBW;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n#ifdef USE_INSTANCING\nvBW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvBW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif');
   let f=NOISE+'\n'+sh.fragmentShader;
   f=f.replace('#include <color_fragment>',`#include <color_fragment>
    {float n=bF(vBW.xz*${o.s.toFixed(4)});diffuseColor.rgb*=mix(${v3(o.lo)},${v3(o.hi)},smoothstep(.35,.65,n));
     ${o.s2?`float n2=bF(vBW.xz*${o.s2.toFixed(4)}+19.3);diffuseColor.rgb*=mix(${v3(o.lo2)},${v3(o.hi2)},smoothstep(.35,.65,n2));`:''}}`);
   if(o.bk&&!MOBILE&&f.includes('#include <normal_fragment_maps>'))f=f.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    {float h=bF(vBW.xz*${o.bs.toFixed(3)})*${o.bk.toFixed(3)};vec3 d1=dFdx(-vViewPosition),d2=dFdy(-vViewPosition);float h1=dFdx(h),h2=dFdy(h);
     vec3 r1=cross(d2,normal),r2=cross(normal,d1);float det=dot(d1,r1);normal=normalize(abs(det)*normal-sign(det)*(h1*r1+h2*r2));}`);
   sh.fragmentShader=f};
  m.customProgramCacheKey=()=>'blendLook'+JSON.stringify(o);m.needsUpdate=true};
 const cnt={glass:0,roof:0,tree:0};
 scene.traverse(o=>{if(!o.isMesh)return;(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(!m||!m.color||m.userData.blendSeen)return;m.userData.blendSeen=1;const c=m.color;
   const g=GLASS.find(([a])=>near(c,a));if(g){glass(m);c.setRGB(...g[1]);if('roughness' in m)m.roughness=.03;if('metalness' in m)m.metalness=Math.max(m.metalness,.15);if(m.transparent)m.opacity=Math.min(1,(m.opacity??1)+.05);cnt.glass++;return}
   if(ROOF.some(a=>near(c,a))){look(m,{s:.15,lo:[.75,.75,.728],hi:[1.08,1.08,1.102],bs:4,bk:.05});cnt.roof++;return}
   if(TREE.some(a=>near(c,a))){look(m,{s:.09,lo:[.62,.8,.75],hi:[1.5,1.35,.8]});cnt.tree++}})});
 // nền đất (Material_0): 2 lớp loang lớn vàng–xanh + gồ ghề nhẹ
 look(gr.material,{s:.03,lo:[.72,.82,.62],hi:[1.22,1.16,.82],s2:.006,lo2:[.8,.88,.72],hi2:[1.15,1.1,.85],bs:1.4,bk:.06});
 // sân lát / vạch sơn (Material_823 / 824): loang bẩn theo vị trí
 scene.traverse(o=>{if(o.name==='DThU_Pedestrian_Paving'&&o.material)look(o.material,{s:.08,lo:[.7,.7,.679],hi:[1.05,1.05,1.071],bs:1.5,bk:.03});
   if(o.parent&&o.parent.name==='roadPaint'&&o.material)look(o.material,{s:.07,lo:[.75,.75,.728],hi:[1.05,1.05,1.071]})});
 console.log('[blend look]',cnt)}

// ===== MINIGAME SÚT PHẠT (sân bóng 11 người) – 5 lượt, mỗi bàn 100 điểm, ≥ 3 bàn nhận giấy chứng nhận "Thể lực tốt" =====
// Toạ độ theo hệ của sân (fg): khung thành phía đông, vạch cầu môn x = 33,4; hai cột z = ±2,93; xà ngang cao 2,13; chấm phạt đền x = 24,7.
// Vật lý bóng chạy theo bước nhỏ 1/240 s để bắt chính xác lúc bóng qua vạch / chạm cột, xà.
const PK=(()=>{if(!SANBONG)return{on:false,step(){},idle(){}};
  const GX=33.4,POST=2.93,BAR=2.13,PR=.06,FLOOR=.21,BR=.12,SPOT=new THREE.Vector3(24.7,FLOOR+BR,0),NETX=GX+1.75,G=9.8,TURNS=5;
  const L2W=v=>fg.localToWorld(v.clone()),dirW=()=>{const a=fg.localToWorld(new THREE.Vector3(0,0,0)),b=fg.localToWorld(new THREE.Vector3(1,0,0));return b.sub(a).setY(0).normalize()};
  const st={on:false,mode:'idle',turn:0,goals:0,res:[],aimY:1.15,aimZ:0,pow:0,spin:0,t:0,ball:{p:SPOT.clone(),v:new THREE.Vector3(),a:0,done:false,crossed:false,res:null},netT:9,netHit:new THREE.Vector2()};
  // ---- bóng
  const bc=document.createElement('canvas');bc.width=256;bc.height=128;{const k=bc.getContext('2d');k.fillStyle='#f4f6f8';k.fillRect(0,0,256,128);k.fillStyle='#14233f';
    const pent=(x,y,r)=>{k.beginPath();for(let i=0;i<5;i++){const a=-Math.PI/2+i*Math.PI*2/5;k.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}k.closePath();k.fill()};
    [[32,30],[96,64],[160,30],[224,64],[32,98],[160,98],[96,8],[224,8],[96,120],[224,120]].forEach(([x,y])=>pent(x,y,15))}
  const btx=new THREE.CanvasTexture(bc);btx.colorSpace=THREE.SRGBColorSpace;
  const ball=new THREE.Mesh(new THREE.SphereGeometry(BR,24,16),new THREE.MeshStandardMaterial({map:btx,roughness:.45}));ball.castShadow=true;ball.position.copy(SPOT);fg.add(ball);
  // ---- vòng sáng đánh dấu chỗ chơi + nhãn
  const ring=new THREE.Mesh(new THREE.RingGeometry(.55,.72,40),new THREE.MeshBasicMaterial({color:0xffc83a,transparent:true,opacity:.8,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.set(SPOT.x,FLOOR+.02,0);fg.add(ring);
  // ---- điểm ngắm trên mặt khung thành
  const rc=document.createElement('canvas');rc.width=rc.height=128;{const k=rc.getContext('2d');k.strokeStyle='#5ef2ff';k.lineWidth=8;k.shadowColor='#00e5ff';k.shadowBlur=12;
    k.beginPath();k.arc(64,64,40,0,Math.PI*2);k.stroke();k.lineWidth=6;[[64,4,64,34],[64,94,64,124],[4,64,34,64],[94,64,124,64]].forEach(([a,b,c,d])=>{k.beginPath();k.moveTo(a,b);k.lineTo(c,d);k.stroke()});
    k.fillStyle='#fff';k.beginPath();k.arc(64,64,7,0,Math.PI*2);k.fill()}
  const rtx=new THREE.CanvasTexture(rc);rtx.colorSpace=THREE.SRGBColorSpace;
  const retG=new THREE.PlaneGeometry(.62,.62);retG.rotateY(-Math.PI/2);
  const AIMN=28,aimLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:AIMN},()=>new THREE.Vector3())),new THREE.LineDashedMaterial({color:0x8ff6ff,dashSize:.32,gapSize:.22,transparent:true,opacity:.85,depthTest:false}));aimLine.renderOrder=19;aimLine.visible=false;fg.add(aimLine);
  const ret=new THREE.Mesh(retG,new THREE.MeshBasicMaterial({map:rtx,transparent:true,depthTest:false,depthWrite:false}));ret.renderOrder=20;ret.visible=false;fg.add(ret);
  // ---- lưới sau khung thành (rung khi bóng vào)
  const nc=document.createElement('canvas');nc.width=nc.height=64;{const k=nc.getContext('2d');k.strokeStyle='rgba(255,255,255,.9)';k.lineWidth=3;k.strokeRect(0,0,64,64)}
  const ntx=new THREE.CanvasTexture(nc);ntx.wrapS=ntx.wrapT=THREE.RepeatWrapping;ntx.repeat.set(26,9);
  const netG=new THREE.PlaneGeometry(2*POST,BAR-FLOOR,20,8);netG.rotateY(-Math.PI/2);const net0=netG.attributes.position.array.slice();
  const netM=new THREE.Mesh(netG,new THREE.MeshBasicMaterial({map:ntx,transparent:true,opacity:.6,side:THREE.DoubleSide,depthWrite:false}));netM.position.set(NETX,(BAR+FLOOR)/2,0);fg.add(netM);
  // ---- âm thanh (Web Audio, theo nút bật/tắt âm thanh chung 🔊)
  // âm thanh minigame: file mp3 trong audio/ (giải mã sẵn qua Web Audio → phát tức thì, đi cả vào luồng quay phim); chưa giải mã xong hoặc mở file:// thì phát bằng <audio>
  const SFX={kick:'audio/sfx-kick.mp3',goal:'audio/sfx-goal.mp3',miss:'audio/sfx-miss.mp3',win:'audio/sfx-win.mp3',lose:'audio/sfx-lose.mp3'},SB={},SE={},ACT=new Set();
  const sfxLoad=k=>{const A=audGraph();if(!A||SB[k]!==undefined)return;SB[k]=null;fetch(SFX[k]).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>A.ctx.decodeAudioData(b)).then(d=>{SB[k]=d}).catch(()=>{SB[k]=false})};
  const sfx=k=>{if(!sndOn||!SFX[k])return;const A=audGraph();if(A&&A.ctx.state==='suspended')A.ctx.resume().catch(()=>{});
    if(A&&SB[k]){const src=A.ctx.createBufferSource();src.buffer=SB[k];const g=A.ctx.createGain();g.gain.value=.9;src.connect(g);g.connect(A.ctx.destination);if(A.dst)g.connect(A.dst);src.start();ACT.add(src);src.onended=()=>ACT.delete(src);return}
    try{const a=SE[k]||(SE[k]=new Audio(SFX[k]));a.currentTime=0;a.volume=.9;a.play().catch(()=>{})}catch(e){}if(SB[k]===undefined)sfxLoad(k)};
  // ---- nhạc nền riêng khi chơi (audio/pk-bgm.mp3, lặp): tạm dừng nhạc nền chính, thoát thì trả lại; theo nút 🔊 và Cài đặt › Âm lượng
  const PKM={a:null,g:null};
  const pkVol=()=>{if(!PKM.a)return;const v=sndOn?Math.max(0,Math.min(1,BGM_VOL)):0;if(PKM.g){PKM.a.volume=1;PKM.g.gain.value=v}else PKM.a.volume=v};
  function pkMusic(on){if(on){if(!PKM.a){PKM.a=new Audio('audio/pk-bgm.mp3');PKM.a.loop=true;PKM.a.preload='auto';const A=audGraph();
      if(A){try{const src=A.ctx.createMediaElementSource(PKM.a);PKM.g=A.ctx.createGain();src.connect(PKM.g);PKM.g.connect(A.ctx.destination);if(A.dst)PKM.g.connect(A.dst)}catch(e){PKM.g=null}}}
      PK_MUSIC=true;bgm.pause();pkVol();PKM.a.currentTime=0;if(sndOn&&BGM_VOL>0)PKM.a.play().catch(()=>{})}
    else{PK_MUSIC=false;if(PKM.a)PKM.a.pause();sndPlay(true)}}
  // tắt tiếng (nút 🔊, phím M, trình phát nhạc) → dừng ngay mọi âm minigame đang phát dở
  window.__pkSound=on=>{if(on){if(st.on)pkMusicTick();return}if(PKM.a)PKM.a.pause();ACT.forEach(x=>{try{x.stop()}catch(e){}});ACT.clear();Object.values(SE).forEach(a=>{try{a.pause()}catch(e){}})};
  function pkMusicTick(){if(!bgm.paused)bgm.pause();if(!PKM.a)return;pkVol();const want=sndOn&&BGM_VOL>0;if(want&&PKM.a.paused)PKM.a.play().catch(()=>{});else if(!want&&!PKM.a.paused)PKM.a.pause()}
  // ---- giao diện
  const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e};
  const startB=el('button','','⚽ Sút phạt <small>5 lượt · nhận giấy chứng nhận</small>');startB.id='pk-start';startB.hidden=true;document.body.appendChild(startB);
  const hud=el('div','');hud.id='pk-hud';hud.hidden=true;hud.innerHTML=`
    <div class="pk-top"><div class="pk-score"><div class="pk-k"><small>LƯỢT</small><b class="pk-turn">1/5</b></div><div class="pk-dots"></div><div class="pk-k r"><small>ĐIỂM</small><b class="pk-pts">0</b></div></div></div>
    <button class="pk-snd" title="Bật/tắt âm thanh" aria-label="Bật/tắt âm thanh"></button><button class="pk-x" title="Thoát minigame" aria-label="Thoát minigame"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z" fill="currentColor"/></svg></button>
    <div class="pk-hint">Kéo điểm ngắm hoặc dùng phím hướng · giữ <b>SÚT</b>, thả khi lực nằm trong <b>vùng sáng</b> (đổi mỗi lượt)</div>
    <div class="pk-pad"><button data-d="u" aria-label="Ngắm cao"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6 19 15H5z" fill="currentColor"/></svg></button><button data-d="l" aria-label="Ngắm trái"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12 15 5v14z" fill="currentColor"/></svg></button><span class="pk-c"></span><button data-d="r" aria-label="Ngắm phải"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 12 9 19V5z" fill="currentColor"/></svg></button><button data-d="d" aria-label="Ngắm thấp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 18 5 9h14z" fill="currentColor"/></svg></button></div>
    <div class="pk-act"><div class="pk-side"><div class="pk-spin" role="radiogroup" aria-label="Xoáy bóng"><button data-s="1" title="Xoáy trái"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7V3L3 9l6 6v-4c4 0 7 1.5 9 5-.5-5-3.5-9-9-9z" fill="currentColor"/></svg></button><button data-s="0" title="Không xoáy"><i></i></button><button data-s="2" title="Xoáy phải"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 7V3l6 6-6 6v-4c-4 0-7 1.5-9 5 .5-5 3.5-9 9-9z" fill="currentColor"/></svg></button></div><small class="pk-cap">XOÁY</small></div>
      <div class="pk-meter"><div class="pk-tube"><em></em><i></i><u></u></div><small class="pk-cap">LỰC</small></div>
      <button class="pk-kick" title="Giữ để lấy lực, thả để sút"><img src="textures/pk-kick.webp" alt="Sút" draggable="false"></button></div>
    <div class="pk-big"></div>`;document.body.appendChild(hud);
  const res=el('div','');res.id='pk-res';res.hidden=true;res.innerHTML=`<div class="pk-panel"><img class="pk-cup" src="textures/pk-cup.webp" alt=""><div class="pk-ttl"></div>
    <div class="pk-stars"><img src="textures/pk-star.webp" alt=""><img src="textures/pk-star.webp" alt=""><img src="textures/pk-star.webp" alt=""></div><div class="pk-rank"></div>
    <div class="pk-fields"><div class="pk-f"><span>BÀN THẮNG:</span><b class="pk-g">0/5</b></div><div class="pk-f"><span>ĐIỂM:</span><b class="pk-p">0</b></div></div>
    <div class="pk-btns"><button class="pk-ib pk-replay" title="Chơi lại"><img src="textures/pk-btn-replay.webp" alt="Chơi lại"></button><button class="pk-ib pk-exit" title="Thoát"><img src="textures/pk-btn-exit.webp" alt="Thoát"></button></div>
    <button class="pk-ib pk-certb" title="Nhận giấy chứng nhận"><img src="textures/pk-btn-cert.webp" alt="Nhận giấy chứng nhận"></button></div><canvas class="pk-conf"></canvas>`;document.body.appendChild(res);
  const $h=s=>hud.querySelector(s),$r=s=>res.querySelector(s),bigEl=$h('.pk-big'),barI=$h('.pk-tube i'),spinB=$h('.pk-spin'),kickB=$h('.pk-kick');   // vùng lực đẹp 55–85 % (vẽ bằng CSS)
  const setSpin=v=>{if(!st.on)return;st.spin=v;hudUI()};spinB.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>setSpin(+b.dataset.s)));
  const SPINS=[['⟲','Không xoáy'],['↶','Xoáy trái'],['↷','Xoáy phải']];
  function hudUI(){$h('.pk-turn').textContent=`${Math.min(TURNS,st.turn+1)}/${TURNS}`;$h('.pk-pts').textContent=st.goals*100;
    $h('.pk-dots').innerHTML=Array.from({length:TURNS},(_,i)=>`<i class="${st.res[i]===true?'g':st.res[i]===false?'m':i===st.turn?'c':''}"></i>`).join('');
    spinB.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.s===st.spin));$h('.pk-cap').textContent='XOÁY · '+SPINS[st.spin][1].replace('Xoáy ','').replace('Không xoáy','thẳng').toUpperCase();
    hint(st.turn===0&&st.mode==='aim')}
  let hintT=0;const hint=v=>{const h=$h('.pk-hint');clearTimeout(hintT);h.classList.toggle('show',v);if(v)hintT=setTimeout(()=>h.classList.remove('show'),5500)};
  let bigT=0;const big=(t,cls)=>{bigEl.textContent=t;bigEl.className='pk-big show '+(cls||'');clearTimeout(bigT);bigT=setTimeout(()=>bigEl.className='pk-big',1300)};
  // ---- vị trí người chơi, camera
  const placeMe=(lx,lz)=>{const w=L2W(new THREE.Vector3(lx,0,lz));me.position.set(w.x,groundY(w.x,w.z),w.z);const d=dirW();me.rotation.set(0,Math.atan2(d.x,d.z),0)};
  const kickLeg=a=>{const f=u=>{if(u&&u.rl)u.rl.rotation.x=a};f(me.userData);if(me.userData.lo)f(me.userData.lo)};
  let tagS=null;const tags=hide=>{if(hide){tagS={lab:labels.visible,spr:me.children.filter(o=>o.isSprite).map(o=>[o,o.visible])};labels.visible=false;tagS.spr.forEach(([o])=>o.visible=false)}   // ẩn nhãn công trình + tên trên đầu khi chơi
    else if(tagS){labels.visible=tagS.lab;tagS.spr.forEach(([o,v])=>o.visible=v);tagS=null}};
  function camPose(){const e=L2W(new THREE.Vector3(SPOT.x-7.2,2.55,1.25)),t=L2W(new THREE.Vector3(GX,1.0,-.25));camera.position.copy(e);controls.target.copy(t);camera.lookAt(t)}
  // vùng lực chuẩn: hẹp (14 % thanh) và đổi chỗ ngẫu nhiên mỗi lượt (cách lượt trước ≥ 18 %)
  const ZW=.14,zoneEl=()=>$h('.pk-tube em');st.zc=.6;
  function newZone(){let c;do{c=.25+Math.random()*.62}while(Math.abs(c-st.zc)<.18);st.zc=c;const z=zoneEl();z.style.bottom=((c-ZW/2)*100).toFixed(1)+'%';z.style.height=(ZW*100)+'%'}
  function resetTurn(){Object.assign(st.ball,{done:false,crossed:false,res:null,a:0});st.ball.p.copy(SPOT);st.ball.v.set(0,0,0);ball.position.copy(SPOT);ball.rotation.set(0,0,0);
    st.pow=0;barI.style.height='0%';st.mode='aim';newZone();st.t=0;placeMe(SPOT.x-1.7,-.55);limbs(me,0);kickLeg(0);ret.visible=true;hudUI()}
  function start(){if(st.on)return;if(BIKE&&BIKE.riding)bikeDismount();if(!walk)setWalk(true,true);if(nav)navClear();dest=null;JB.sit=false;JB.sitT=0;JB.y=JB.v=0;
    st.on=true;st.turn=0;st.goals=0;st.res=[];st.aimY=1.15;st.aimZ=0;st.spin=0;startB.hidden=true;res.hidden=true;hud.hidden=false;document.body.classList.add('pk-on');ring.visible=false;tags(true);
    resetTurn();camPose();big('Sút phạt – 5 lượt','info');Object.keys(SFX).forEach(sfxLoad);pkMusic(true)}
  function exit(){st.on=false;st.mode='idle';tags(false);pkMusic(false);hud.hidden=true;res.hidden=true;stopConf();document.body.classList.remove('pk-on');ret.visible=false;ring.visible=true;
    ball.position.copy(SPOT);limbs(me,0);kickLeg(0);placeMe(SPOT.x-1.7,-.55);
    const d=dirW(),p=me.position;camera.position.set(p.x-d.x*4.5,p.y+2.2,p.z-d.z*4.5);controls.target.set(p.x,p.y+1.35,p.z);controls.update()}
  // ---- ngắm: mũi tên / kéo điểm ngắm
  const clampAim=()=>{st.aimZ=Math.max(-4.2,Math.min(4.2,st.aimZ));st.aimY=Math.max(.3,Math.min(3,st.aimY))};
  const pad={u:0,d:0,l:0,r:0};
  hud.querySelectorAll('.pk-pad button').forEach(b=>{const d=b.dataset.d,on=v=>e=>{e.preventDefault();pad[d]=v;b.classList.toggle('on',!!v)};
    b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);on(1)(e)});['pointerup','pointercancel','lostpointercapture'].forEach(n=>b.addEventListener(n,on(0)))});
  const ray2=new THREE.Raycaster(),nd2=new THREE.Vector2(),goalPlane=new THREE.Plane(),tmpV=new THREE.Vector3();let drag=false;
  function aimFrom(e){nd2.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);ray2.setFromCamera(nd2,camera);
    const n=dirW().negate(),pt=L2W(new THREE.Vector3(GX,0,0));goalPlane.setFromNormalAndCoplanarPoint(n,pt);if(!ray2.ray.intersectPlane(goalPlane,tmpV))return;
    const l=fg.worldToLocal(tmpV.clone());st.aimZ=l.z;st.aimY=l.y;clampAim()}
  const canvasEv=e=>st.on&&e.target===renderer.domElement;
  addEventListener('pointerdown',e=>{if(!canvasEv(e))return;e.stopImmediatePropagation();if(st.mode==='aim'||st.mode==='charge'){drag=true;aimFrom(e)}},true);
  addEventListener('pointermove',e=>{if(!st.on||!drag)return;e.stopImmediatePropagation();aimFrom(e)},true);
  ['pointerup','pointercancel'].forEach(n=>addEventListener(n,e=>{if(drag){drag=false;e.stopImmediatePropagation()}else if(canvasEv(e))e.stopImmediatePropagation()},true));
  ['click','dblclick','wheel','contextmenu'].forEach(n=>addEventListener(n,e=>{if(canvasEv(e))e.stopImmediatePropagation()},true));
  // ---- lực sút: giữ để tăng (1,15 s đầy thanh), thả để sút
  const chargeOn=()=>{if(st.mode!=='aim')return;st.mode='charge';st.pow=0;kickB.classList.add('on')};
  const chargeOff=()=>{kickB.classList.remove('on');if(st.mode!=='charge')return;st.mode='run';st.t=0;ret.visible=false};
  kickB.addEventListener('pointerdown',e=>{e.preventDefault();kickB.setPointerCapture(e.pointerId);chargeOn()});['pointerup','pointercancel','lostpointercapture'].forEach(n=>kickB.addEventListener(n,chargeOff));
  
  $h('.pk-x').onclick=exit;startB.onclick=start;
  // nút âm thanh trong HUD (nút 🔊 chung bị ẩn khi chơi) – dùng chung trạng thái bật/tắt của game
  const sndBtn=$h('.pk-snd'),sndIco=()=>{sndBtn.innerHTML=sndOn?"<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z\" fill=\"currentColor\"/></svg>":"<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 9v6h4l5 4V5L8 9H4zm12.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z\" fill=\"currentColor\"/></svg>";sndBtn.classList.toggle('off',!sndOn);sndBtn.setAttribute('aria-pressed',String(!sndOn))};
  sndBtn.onclick=()=>{window.setSound(!sndOn);sndIco()};addEventListener('dthu-audio-change',sndIco);sndIco();
  // bàn phím (bắt trước các phím đi lại/nhảy của game khi đang chơi)
  addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;
    if(!st.on){if(e.code==='KeyF'&&!startB.hidden){e.preventDefault();start()}return}
    if(!res.hidden){if(e.code==='Enter')$r('.pk-replay').click();if(e.code==='Escape')exit();e.stopImmediatePropagation();return}
    const m={ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'}[e.code];if(m){pad[m]=1;e.preventDefault()}
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)chargeOn()}if(e.code==='KeyQ'&&!e.repeat)setSpin((st.spin+1)%3);if(e.code==='Escape')exit();e.stopImmediatePropagation()},true);
  addEventListener('keyup',e=>{if(!st.on)return;const m={ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'}[e.code];if(m)pad[m]=0;if(e.code==='Space')chargeOff();e.stopImmediatePropagation()},true);
  // ---- cú sút: lực quyết định độ cao thực tế (yếu → thấp/chạm đất, quá mạnh → vọt xà), xoáy làm bóng cong (đã bù hướng ban đầu)
  function shoot(){const p=st.pow,b=st.ball,S=SPOT,dv=p-st.zc;let ty=st.aimY+dv*5.5;if(dv<-.22)ty=st.aimY*.4+dv*3;   // lệch khỏi vùng lực chuẩn của lượt → bóng vọt lên / cắm xuống
    const spread=.16+1.1*Math.max(0,Math.abs(dv)-ZW/2),tz=st.aimZ+(Math.random()-.5)*spread,v=12+18*p,T=(GX-S.x)/v,spinA=[0,-7,7][st.spin],tz0=tz-.5*spinA*T*T*.85;
    b.v.set((GX-S.x)/T,(ty-S.y)/T+.5*G*T,(tz0-S.z)/T);b.a=spinA;b.t=0;sfx('kick');st.mode='fly'}
  function finish(goal,label){if(st.ball.res!==null)return;st.ball.res=goal;st.res[st.turn]=goal;if(goal){st.goals++;big('VÀO!','goal');sfx('goal')}else{big(label||'TRƯỢT!','miss');sfx('miss')}
    hudUI();st.mode='result';st.t=0}
  function ballStep(h){const b=st.ball,p=b.p,v=b.v,px=p.x;v.y-=G*h;v.z+=b.a*h;p.addScaledVector(v,h);
    // qua vạch cầu môn
    if(!b.crossed&&px<GX&&p.x>=GX){b.crossed=true;const k=(GX-px)/(p.x-px),y=p.y-v.y*h*(1-k),z=p.z-v.z*h*(1-k);
      const onPostZ=Math.abs(Math.abs(z)-POST)<PR+BR&&y<BAR+PR;
      if(onPostZ){v.x=-Math.abs(v.x)*.55;v.z+=Math.sign(z)*1.5;p.x=GX-.01;b.crossed=false;b.hitWood=1;finish(false,'TRÚNG CỘT!');return}
      if(Math.abs(y-BAR)<PR+BR&&Math.abs(z)<POST){v.x=-Math.abs(v.x)*.5;v.y=-Math.abs(v.y)*.4-1;p.x=GX-.01;b.crossed=false;b.hitWood=1;finish(false,'TRÚNG XÀ!');return}
      if(Math.abs(z)<POST-PR-BR*.5&&y<BAR-PR-BR*.5&&y>FLOOR-.05){finish(true);st.netHit.set(z,y);st.netT=0;return}
      finish(false,y>=BAR?'VỌT XÀ!':'RA NGOÀI!')}
    // lưới giữ bóng
    if(b.res===true&&p.x>NETX-BR){p.x=NETX-BR;v.x=-v.x*.08;v.z*=.3;v.y*=.5}
    if(b.res===true&&(Math.abs(p.z)>POST-BR)){p.z=Math.sign(p.z)*(POST-BR);v.z*=-.2}
    // nảy trên mặt sân
    if(p.y<FLOOR+BR){p.y=FLOOR+BR;if(v.y<-.6){v.y=-v.y*.45;v.x*=.86;v.z*=.86}else{v.y=0;const f=Math.max(0,1-2.2*h);v.x*=f;v.z*=f}}}
  // ---- màn kết quả
  function results(){st.mode='done';const g=st.goals,win=g>=3,stars=g>=5?3:g===4?2:g===3?1:0,rank=['Chưa hoàn thành','Chưa hoàn thành','Chưa hoàn thành','Hoàn thành','Rất tốt','Xuất sắc'][g];
    try{const o=JSON.parse(localStorage.getItem('dthu_pk')||'{}');o.best=Math.max(o.best||0,g);if(win)o.cert=true;localStorage.setItem('dthu_pk',JSON.stringify(o))}catch(e){}
    res.classList.toggle('win',win);res.classList.toggle('lose',!win);
    $r('.pk-ttl').innerHTML=win?'<img src="textures/pk-title.webp" alt="Chiến thắng">':'<span>THỬ LẠI NHÉ!</span>';
    $r('.pk-stars').querySelectorAll('img').forEach((s,i)=>s.classList.toggle('got',i<stars));$r('.pk-rank').textContent=rank+(stars?' '+'★'.repeat(stars):'');
    $r('.pk-g').textContent=g+'/5';$r('.pk-p').textContent=g*100;$r('.pk-certb').hidden=!win;
    res.classList.remove('play');void res.offsetWidth;res.classList.add('play');res.hidden=false;if(win){sfx('win');conf()}else sfx('lose')}
  $r('.pk-replay').onclick=()=>{res.hidden=true;stopConf();st.turn=0;st.goals=0;st.res=[];resetTurn();camPose()};
  $r('.pk-exit').onclick=exit;$r('.pk-certb').onclick=()=>pkCert(true);
  // ---- pháo giấy xanh – vàng
  const cc=$r('.pk-conf');let confRAF=0;
  function conf(){const k=cc.getContext('2d'),W=cc.width=innerWidth,H=cc.height=innerHeight,cols=['#ffd23f','#ffb000','#2ec5ff','#1e6bff','#ffe680','#00e0d0'];
    const P=Array.from({length:MOBILE?90:170},()=>({x:Math.random()*W,y:-Math.random()*H*.6,vx:(Math.random()-.5)*60,vy:90+Math.random()*140,r:Math.random()*6,vr:(Math.random()-.5)*8,w:6+Math.random()*8,h:3+Math.random()*5,c:cols[(Math.random()*cols.length)|0]}));
    const t0=performance.now();let last=t0;cancelAnimationFrame(confRAF);
    (function f(now){const dt=Math.min(.05,(now-last)/1000);last=now;const age=(now-t0)/1000;k.clearRect(0,0,W,H);k.globalAlpha=Math.min(1,Math.max(0,(4.5-age)/1));
      for(const p of P){p.x+=p.vx*dt+Math.sin(age*3+p.r)*20*dt;p.y+=p.vy*dt;p.r+=p.vr*dt;k.save();k.translate(p.x,p.y);k.rotate(p.r);k.fillStyle=p.c;k.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.abs(Math.cos(p.r*1.3)));k.restore()}
      if(age<4.5)confRAF=requestAnimationFrame(f);else k.clearRect(0,0,W,H)})(t0)}
  function stopConf(){cancelAnimationFrame(confRAF);const k=cc.getContext('2d');k.clearRect(0,0,cc.width,cc.height)}
  // ---- giấy chứng nhận "Thể lực tốt" (nền certtheluc.jpg đã bỏ chữ "Tên"; tên người chơi bằng phông Great Vibes)
  const cbx=el('div','');cbx.id='pk-cert';cbx.hidden=true;cbx.innerHTML=`<div class="cb" role="dialog" aria-label="Giấy chứng nhận"><button class="x" title="Đóng">✕</button><h3>🏅 Giấy chứng nhận “Thể lực tốt” – minigame sút phạt</h3><canvas width="2246" height="1588"></canvas>
    <div class="row"><input type="text" lang="vi" inputmode="text" autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="30" placeholder="Tên của bạn"><button class="sv on">💾 Lưu ảnh</button></div><small>Tên mặc định là tên hiển thị của nhân vật.</small></div>`;document.body.appendChild(cbx);
  const ccv=cbx.querySelector('canvas'),cin=cbx.querySelector('input');let CIMG=null;
  const curName=()=>{let n='';try{n=localStorage.getItem('dthu_name')||''}catch(e){}return n||'Sinh viên DThU'};
  async function drawCert(n){if(!CIMG){CIMG=new Image();CIMG.src='textures/certtheluc.jpg';try{await CIMG.decode()}catch(e){}}
    const k=ccv.getContext('2d');k.fillStyle='#fff';k.fillRect(0,0,2246,1588);if(CIMG.complete&&CIMG.naturalWidth)k.drawImage(CIMG,0,0,2246,1588);
    try{await document.fonts.load('160px "Great Vibes"',n)}catch(e){}let fz=170;const font=()=>`${fz}px "Great Vibes","Segoe Script","Brush Script MT",cursive`;k.font=font();while(k.measureText(n).width>1180&&fz>70){fz-=6;k.font=font()}
    const gr=k.createLinearGradient(0,690,0,830);gr.addColorStop(0,'#e2c06a');gr.addColorStop(.55,'#b8902f');gr.addColorStop(1,'#8a6a1e');k.fillStyle=gr;k.textAlign='center';k.textBaseline='alphabetic';k.fillText(n,1123,808)}
  function pkCert(show){cbx.hidden=!show;if(show){cin.value=curName();drawCert(cin.value)}}
  cbx.querySelector('.x').onclick=()=>pkCert(false);cbx.addEventListener('click',e=>{if(e.target===cbx)pkCert(false)});
  ['keydown','keyup'].forEach(t=>cin.addEventListener(t,e=>e.stopPropagation()));
  cin.oninput=e=>{if(e&&e.isComposing)return;drawCert(cin.value.trim()||'Sinh viên DThU')};cin.addEventListener('compositionend',()=>cin.oninput(null));
  cbx.querySelector('.sv').onclick=()=>{const n=cin.value.trim()||curName(),slug=n.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'');
    drawCert(n).then(()=>ccv.toBlob(b=>saveBlob(b,'Chung-nhan-The-luc-tot-'+(slug||'nguoi-choi')+'.jpg'),'image/jpeg',.92))};
  // ---- mỗi khung hình khi đang chơi (gọi từ stepWalk thay cho điều khiển đi bộ)
  function step(dt){st.t+=dt;ring.rotation.z+=dt;pkMusicTick();
    const sp=1.6*dt;if(st.mode==='aim'||st.mode==='charge'){st.aimY+=(pad.u-pad.d)*sp;st.aimZ+=(pad.l-pad.r)*sp*1.5;clampAim()}
    ret.position.set(GX-.05,st.aimY,st.aimZ);aimLine.visible=st.mode==='aim'||st.mode==='charge';
    if(aimLine.visible){const a=aimLine.geometry.attributes.position,sg=[0,1,-1][st.spin],ap=st.mode==='charge'?st.pow:.7,lift=.25+Math.max(0,st.aimY-.6)*.35;
      for(let i=0;i<AIMN;i++){const t=i/(AIMN-1),b=4*t*(1-t);a.setXYZ(i,SPOT.x+(GX-.1-SPOT.x)*t,SPOT.y+(st.aimY-SPOT.y)*t+lift*b,st.aimZ*t+sg*.55*b)}a.needsUpdate=true;aimLine.computeLineDistances();aimLine.material.opacity=.55+.3*Math.sin(st.t*5)}ret.material.opacity=.75+Math.sin(st.t*6)*.25;
    if(st.mode==='charge'){st.pow=Math.min(1,st.pow+dt/1);barI.style.height=(st.pow*100).toFixed(1)+'%';barI.classList.toggle('over',st.pow>st.zc+ZW/2)}
    if(st.mode==='run'){const k=Math.min(1,st.t/.45);placeMe(SPOT.x-1.7+1.3*k,-.55+.35*k);limbs(me,Math.sin(st.t*20)*.7);if(st.t>=.45){limbs(me,0);kickLeg(-1.25);shoot()}}
    if(st.mode==='fly'||st.mode==='result'){const b=st.ball;const n=Math.ceil(dt*240),h=dt/n;for(let i=0;i<n;i++)ballStep(h);b.t+=dt;ball.position.copy(b.p);
      const sv=b.v.length();ball.rotation.z-=sv*dt/BR*.6;ball.rotation.y+=b.a*dt*.4;if(st.mode==='fly'&&st.t>.25)kickLeg(-1.25+Math.min(1.25,(st.t-.25)*3));
      if(st.mode==='fly'&&(b.t>3.2||(sv<.4&&b.p.y<=FLOOR+BR+.01&&b.t>.4)))finish(false,b.p.x<GX?'CHƯA TỚI!':'TRƯỢT!')}
    if(st.mode==='result'&&st.t>1.7){kickLeg(0);st.turn++;if(st.turn>=TURNS)results();else resetTurn()}
    // lưới rung
    if(st.netT<2){st.netT+=dt;const a=netG.attributes.position,arr=a.array,amp=.45*Math.exp(-st.netT*3.2)*Math.cos(st.netT*20),hz=st.netHit.x,hy=st.netHit.y-netM.position.y;
      for(let i=0;i<arr.length;i+=3){const d2=(net0[i+2]-hz)**2+(net0[i+1]-hy)**2;arr[i]=net0[i]+amp*Math.exp(-d2/.9)}a.needsUpdate=true}
    camPose()}
  // ---- khi đi bộ: hiện nút "Sút phạt" lúc đứng gần chấm phạt đền
  let idleT=0;function idle(){if(st.on)return;const now=performance.now();if(now-idleT<200)return;idleT=now;
    let near=false;if(walk&&!(BIKE&&BIKE.riding)){const l=fg.worldToLocal(me.position.clone());near=Math.hypot(l.x-SPOT.x,l.z-SPOT.z)<3.2}
    if(startB.hidden===near)startB.hidden=!near}
  return{get on(){return st.on},step,idle,start,exit}})();

const frameDue=frameGate();
renderer.setAnimationLoop(()=>{
  if(document.hidden||!frameDue(performance.now(),window.__gfx?.cap))return;
  const t=clk.getElapsedTime(),fNow=performance.now(),fdt=Math.min(.1,Math.max(.001,(fNow-fT0)/1000));fT0=fNow;fdtE+=(fdt-fdtE)*.15;perfStep(fdt);stepWind(t);stepPalms(t);tickClock(fdt,autoTime,hour);
  // Smooth Sensitivity: quán tính camera (damping) và các cú bay camera tính theo thời gian thật → máy 30 FPS không bị "ì", 120 FPS không bị "trơn"
  const SM=window.__settings&&window.__settings.smooth,lk=SM?1-Math.pow(.95,fdtE*60):.05;controls.dampingFactor=SM?Math.min(.5,1-Math.pow(.92,fdtE*60)):.05;
  if(tw){camera.position.lerp(tw.p,lk);controls.target.lerp(tw.t,lk);if(camera.position.distanceTo(tw.p)<.3)tw=null}
  wtx.offset.set(t*.02,t*.013);stepFlags(t);clouds.children.forEach((c,i)=>{c.position.x+=(.04+(i%5)*.01)*60*fdt;if(c.position.x>1400)c.position.x=-1400});
  TPOND.update(t); // vòi nước từ miệng rồng vào giữa hồ
  if(sel){selRing.material.opacity=.55+Math.sin(t*3)*.35;selPin.position.y=selPin.userData.y+Math.sin(t*2.5)*.8;selPin.rotation.y=t}
  chat.forEach((p,i)=>{const u=p.userData;u.ra.rotation.x=-.25+Math.sin(t*1.7+i*1.3)*.3;u.la.rotation.x=Math.sin(t*1.1+i)*.08;p.rotation.z=Math.sin(t*.9+i)*.015});
  if(rec){const s=((performance.now()-recT0)/1000)|0;recTxt.textContent=String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
  camRestore();stepWalk();PK.idle();adjustFov(fdt,walk&&playerView!==2&&!PK.on,walkSpeed,BIKE?.riding);controls.enabled=!(walk&&playerView===2)&&!PK.on;if(controls.enabled){controls.update();camClip()}applyPlayerView();stepLabels();const playerVisibleBefore=me.visible;if(walk&&playerView===2)me.visible=false;renderer.render(scene,camera);window.__campusStats();me.visible=playerVisibleBefore;window.__dthuPhoneEngine.render();if(!document.body.classList.contains('clean'))drawMini();
  if(first){first=false;window.DTHULoad.ready();setTimeout(()=>window.__loadGarden&&window.__loadGarden(),700)}});


