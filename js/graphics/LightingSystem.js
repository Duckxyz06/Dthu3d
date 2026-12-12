export function skyLight(THREE,hemi,day,dusk){
  const tint=(a,b)=>new THREE.Color(a).lerp(new THREE.Color(b),day);
  hemi.intensity=.62+day*.53;
  hemi.color.copy(tint(0x8295dc,0xc8ebfa)).lerp(new THREE.Color(0xb2a0ee),dusk*.4);
  hemi.groundColor.copy(tint(0x29314d,0x7c8970)).lerp(new THREE.Color(0xb77565),dusk*.4);
}
