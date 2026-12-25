window.qa={
 info(){
  let objects=0,meshes=0,lod=0,instanced=0,instances=0,materials=new Set,tex=new Set,groups={},byType={};
  scene.traverse(o=>{
    objects++;if(o.isLOD)lod++;
    if(!o.isMesh&&!o.isSprite&&!o.isPoints&&!o.isLine)return;
    if(o.isMesh)meshes++;
    if(o.isInstancedMesh){instanced++;instances+=o.count}
    for(let m of [].concat(o.material||[])){materials.add(m);for(let t of Object.values(m))if(t?.isTexture)tex.add(t)}
  });
  for(let m of materials)byType[m.type]=(byType[m.type]||0)+1;
  for(let t of tex){let k=t.image?.width+'x'+t.image?.height;groups[k]=(groups[k]||0)+1}
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  return {objects,meshes,lod,instanced,instances,materials:materials.size,byType,textures:tex.size,groups,colliders:colliders.length,walks:WALKS.length,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),failures:window.DTHULoad.failures,fonts:[400,700,800].map(i=>document.fonts.check(i+' 32px "Be Vietnam Pro"','ĐẠI HỌC ĐỒNG THÁP')),poi:REG.map(r=>[r.n,r.x,r.z,r.entry])}
 },
 inspect(){
  let out=[];scene.updateMatrixWorld();
  for(let g of scene.children){
    let n=0,tri=0,mats=new Map;
    g.traverse(m=>{if(!m.isMesh)return;n++;let t=(m.geometry.index||m.geometry.attributes.position)?.count/3*(m.isInstancedMesh?m.count:1)||0;tri+=t;let key=m.material?.name||m.material?.color?.getHexString();mats.set(key,(mats.get(key)||0)+t)});
    if(n>8||tri>10000)out.push([g.name,...g.position.toArray().map(Math.round),n,tri,[...mats.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6)])
  }
  return out.sort((a,b)=>b[5]-a[5])
 },
 goto(id){
  if(walk)setWalk(false,true);stopTour();tw=null;setLabels(false);unselect();prepareView(id);
  camera.position.set(...V[id][0]);controls.target.set(...V[id][1]);framePreset(id,camera.position,controls.target);
  controls.autoRotate=false;controls.update();renderer.shadowMap.needsUpdate=true
 },
 render(id){
  if(id)this.goto(id);
  tick(performance.now()+100);
  const result={pos:camera.position.toArray(),target:controls.target.toArray(),fov:camera.fov,hour,pr:renderer.getPixelRatio(),...renderer.info.render};
  return [result,renderer.domElement.toDataURL('image/jpeg',.966)]
 },
 run(){
  this.goto('condao');wb.click();
  const routes=[];
  for(const id of ['Cổng B','B2','B5','Nhà để xe 1','Căn tin Chị Cương','H1','Hồ sen','A1','NHÀ KHÁT VỌNG']){
    const r=id==='Hồ sen'?{n:id,entry:{x:11.5,z:-14}}:REG.find(e=>e.n===id);
    if(id!=='Cổng B'&&(!r||!navTo(r))){routes.push([id,'no route']);continue}
    const points=nav.pts.slice();let steps=0,tries=0;
    while(nav&&steps++<3200){stepOnFoot(1/30);tries=Math.max(tries,nav?.retry||0)}
    routes.push({id,steps,tries,points,end:me.position.toArray(),status:navt.textContent});
  }
  setWalk(false,true);return routes
 },
 walk(id){
  this.goto(id);setWalk(true,true);
  let back=this.render();selectPlayerView();selectPlayerView();let eye=this.render();
  setWalk(false,true);return [back,eye]
 },
 async bench(n){
  this.goto('gateb');const times=[],calls=[],tri=[];
  for(let i=0;i<n+4;i++){
   await new Promise(requestAnimationFrame);const start=performance.now();
   camera.position.x+=.035;controls.target.x+=.035;tick(start);
   const gl=renderer.getContext();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
   if(i>=4){times.push(performance.now()-start);calls.push(renderer.info.render.calls);tri.push(renderer.info.render.triangles)}
  }
  return {times,calls,tri,fps:1000*n/times.reduce((a,b)=>a+b),pr:renderer.getPixelRatio()}
 }
}
V.gatebout=[[-13.54,1.83,97.26],[-12.94,2.12,78.59]];
viewHours.gatebout=14.7;
V.h1walk=[[11.7,1.74,-16.89],[28.6,5.1,-16.84]];viewHours.h1walk=9.47;
V.a1sign=[[37.1,1.75,27.27],[39.4,6,14]];viewHours.a1sign=10.1;
V.lotus=[[8.88,1.3,-16.18],[5.27,.89,-18.02]];viewHours.lotus=9.47;
const perfGroups={};const liveRender=qa.render;
qa.render=function(id){
 const res=liveRender.call(this,id);
 let groups={};
 const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 for(let [i,g] of scene.children.entries()){
   let c=0,t=0,arr=[];
   g.traverseVisible(m=>{
    if(!m.isMesh||m.frustumCulled&&!frustum.intersectsObject(m))return;
    c++;let tri=Math.floor((m.geometry.index||m.geometry.attributes.position)?.count/3*(m.isInstancedMesh?m.count:1)||0);
    t+=tri; arr.push([m.name||m.material.name||m.material.color?.getHexString(),tri])
   });
   if(c>5||t>8000)groups[(REG.find(x=>x.obj===g)?.n||g.name||i)+' '+Math.round(g.position.x)+' '+Math.round(g.position.z)]=[c,t,arr.sort((a,b)=>b[1]-a[1]).slice(0,8)]
 }
 perfGroups[id]=groups;
 return res;
}
qa.geo=()=>({perfGroups,end:colliders.filter(c=>c.x>-35&&c.x<25&&c.z<-29),clearance:landscape.clearance,plants:scene.getObjectByName('Vườn sen và non bộ trước H1').userData.plants,zone:colliders.filter(c=>c.x>-126&&c.x<-5&&c.z>55&&c.z<92),LODs:scene.getObjectByName('H3_KhatVong')?.levels.map(l=>[l.distance,l.object.name])})
for(let [id,view] of Object.entries({canteen:[[-12.7,1.82,-43],[-5,4,-68]],parking:[[-11.8,1.78,-57],[4,3.1,-68]],b5side:[[-11.74,1.66,-49],[-29,4,-54]],endmap:[[-10,74,-48],[-10,0,-61]]})){
 V[id]=view;bViews[id]=view;viewHours[id]=15.2;
}
bViews.gatebout=V.gatebout;
for(let [id,view] of Object.entries({nhaxe1:[[-7.9,1.7,-60.23],[8.3,2.86,-68.39]],canteenfront:[[.39,1.72,-65.79],[-.76,2.88,-57.09]]})){
 V[id]=view;bViews[id]=view;viewHours[id]=14.7;
}
const previousGeo=qa.geo;
qa.geo=()=>{
 const data=previousGeo(),hits=[];
 const solid=(x,z)=>colliders.filter(c=>!c.npc&&(c.lo??0)<1.65&&(c.hi??2)>.18&&c.top===undefined&&pushOut(c,x,z,.4));
 for(const [key,x0,x1,z0,z1] of [['middle',X(975),X(975),78.5,90],['pedestrian',X(GBX)-6.25,X(GBX)-6.25,83.63,87.42],['pond',10.05,10.05,-24.15,-11.9]]){
   for(let i=0;i<=80;i++){
     const x=x0+(x1-x0)*i/80,z=z0+(z1-z0)*i/80,s=solid(x,z);
     if(s.length){hits.push({key,x,z,obstacle:s[0]});break}
   }
 }
 const rows=[];
 scene.traverse(m=>{if(m.userData.rangeCounts)rows.push(m.userData.rangeCounts)});
 data.lodCounts=[0,1,2].map(i=>rows.reduce((s,c)=>s+c[i],0));
 data.tests={hits,hinge:solid(X(GBX)-7.02,Z(925)-.71).length,motor:solid(X(GBX)+1.68,Z(925)-.3).length};
 return data;
};
