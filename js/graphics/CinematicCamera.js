// Keep OrbitControls and the existing collision solver in charge of position.
export function cinematicCamera(camera){
  const base=camera.fov;
  let velocity=0;
  return (dt,active,speed,cycling)=>{
    const target=active?(cycling?70:speed>8?63:speed>.1?55:48):base;
    const d=camera.fov-target;
    if(Math.abs(d)+Math.abs(velocity)<.001&&d===0)return;
    // Analytic critically damped spring, independent of display refresh rate.
    const k=10,e=Math.exp(-k*dt),b=velocity+k*d;
    velocity=(velocity-k*b*dt)*e;
    camera.fov=target+(d+b*dt)*e;
    if(Math.abs(camera.fov-target)+Math.abs(velocity)<.01){camera.fov=target;velocity=0}
    camera.updateProjectionMatrix();
  };
}
