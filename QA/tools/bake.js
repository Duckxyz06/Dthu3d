async function bakeProbe(post){
 // Capture 6 faces with an unoccupied foreground. Map Three's image-cube X convention.
 qa.goto('hosen');
 tick(performance.now());
 scene.getObjectByName('Vườn sen và non bộ trước H1').visible=false;
 const lens=new THREE.PerspectiveCamera(90,1,1.45,610);
 lens.position.set(5.3,1.43,-18.75);
 renderer.setPixelRatio(1);renderer.setSize(512,512,false);
 for(const [n,x,y,z] of [['px',-1,0,0],['nx',1,0,0],['py',0,1,0],['ny',0,-1,0],['pz',0,0,1],['nz',0,0,-1]]){
   lens.up.set(0,1-Math.abs(y),-y);
   lens.lookAt(5.3+x,1.43+y,-18.75+z);
   renderer.render(scene,lens);
   await post(n+'.jpg',renderer.domElement.toDataURL('image/jpeg',.93));
 }
 await post('done',{});
}
