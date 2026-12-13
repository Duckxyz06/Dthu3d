// Day duration is 24 real minutes. Avoid triggering a shadow refresh every frame.
export function clock(update){
  let elapsed=0;
  return (dt,enabled,hour)=>{
    if(!enabled){elapsed=0;return}
    elapsed+=dt;
    if(elapsed>=1){update((hour+elapsed/60)%24);elapsed=0}
  };
}
export function cloudsAt(THREE,day,dusk){
  return new THREE.Color(0x43557e).lerp(new THREE.Color(0xffffff),day)
    .lerp(new THREE.Color(0xff9c98),dusk*.82);
}
