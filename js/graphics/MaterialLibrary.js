// Compose shader changes with existing material hooks, including RetroShader.
export function extend(material,key,edit){
  const prior=material.onBeforeCompile;
  const cache=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    edit(shader);
  };
  material.customProgramCacheKey=()=>cache+'|'+key;
  material.needsUpdate=true;
}
export function glass(material){
  if(!material.isMeshStandardMaterial)return;
  extend(material,'campusGlass',s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float glancing=1.0-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=vec3(.13,.24,.33)*glancing*glancing*min(1.0,length(outgoingLight));
      #include <opaque_fragment>`);
  });
}
