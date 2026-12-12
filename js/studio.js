import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {glasses,lanyard,tailored} from './graphics/Student.js';

const $=s=>document.querySelector(s);
const loader=new GLTFLoader();
const load=async name=>(await loader.loadAsync('models/'+name+'.glb')).scene;
const canvas=$('canvas');
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
const size=Math.min(720,Math.floor(renderer.capabilities.maxTextureSize/3));
renderer.setSize(size*3,size*2,false);
renderer.setScissorTest(true);
const scene=new T.Scene();
scene.background=new T.Color(0xe5e8eb);
scene.add(new T.HemisphereLight(0xffffff,0xe4e0df,1.85));
const key=new T.DirectionalLight(0xfff2df,1.85);
key.position.set(2,3,4);scene.add(key);
const rim=new T.DirectionalLight(0xc8deff,1.6);
rim.position.set(-2,2,-3);scene.add(rim);
const camera=new T.OrthographicCamera(-1,1,1,-1,.01,10);
camera.position.set(0,.91,4);
const colors={Shoe:0xf4f4f2,Sole:0xdadada,Shirt:0xf6f7f9,Collar:0xf6f7f9,
  Cuff:0xf6f7f9,Placket:0xf6f7f9,SleeveMain:0xf6f7f9,P_Vai_may_quan_tay:0x18253b};
function student(src,prefix,parts){
  const group=new T.Group();
  for(const node of src.children){
    if(!node.name.startsWith(prefix+'_')||/lod|logoFLF/.test(node.name))continue;
    if(node.name==='PF_skirt')continue;
    const part=prefix==='PF'&&parts[node.name.replace('PF_','PT_')]||node;
    if(node.name.endsWith('armL'))node.rotation.z=.55;
    if(node.name.endsWith('armR'))node.rotation.z=-.55;
    part.traverse(m=>{
      if(m.isMesh&&m.material.name in colors)m.material.color.set(colors[m.material.name]);
    });
    const copy=part.clone();copy.name=node.name;group.add(copy);
  }
  const scale=group.getObjectByName(prefix+'_armL').position.y/1.464;
  const strap=new T.Group();
  const torso=group.getObjectByName(prefix+'_torso');
  torso.updateMatrixWorld();
  const ray=new T.Raycaster();
  lanyard(strap,scale,(x,y,d)=>{
    ray.set(new T.Vector3(x,y,1),new T.Vector3(0,0,-1));
    return (ray.intersectObject(torso,true)[0]?.point.z??.1)+d;
  });
  group.add(strap,glasses(prefix==='PF'));
  return group;
}

async function start(){
  const [src,bag,bottle]=await Promise.all(['student-mobile','baloglb','thermosglb'].map(load));
  const parts=Object.fromEntries(src.children.map(o=>[o.name,o]));
  tailored(parts);
  const models={PM:student(src,'PM',parts),PF:student(src,'PF',parts)};
  const gear=new T.Group();gear.add(bag,bottle);
  bag.rotation.y=Math.PI;bottle.position.set(.19,.05,0);
  scene.add(models.PM,models.PF);
  function render(){
    const id=$('#gender').value,model=models[id];
    models.PM.visible=id==='PM';models.PF.visible=id==='PF';
    model.getObjectByName('studentGlasses').visible=$('#specs').checked;
    model.add(gear);gear.visible=$('#pack').checked;
    const k=model.getObjectByName(id+'_armL').position.y/1.464;
    gear.scale.setScalar(k);gear.position.set(0,1.014*k,-.178*k);
    [0,-45,-90,-135,180,90].forEach((angle,i)=>{
      model.rotation.y=angle*Math.PI/180;
      const x=i%3*size,y=i<3?size:0;
      renderer.setViewport(x,y,size,size);renderer.setScissor(x,y,size,size);
      renderer.render(scene,camera);
    });
    $('#status').textContent='Chính diện · 45° · Phải / 135° · Sau · Trái · '+canvas.width+' × '+canvas.height+' px';
  }
  document.querySelector('nav').onchange=render;
  render();
  $('#save').disabled=false;
  $('#save').onclick=()=>canvas.toBlob(blob=>{
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download='DThu3D-'+$('#gender').value+'.png';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  });
}
start().catch(e=>{$('#status').textContent='Không tải được mẫu. Hãy thử tải lại trang.';console.error(e)});
