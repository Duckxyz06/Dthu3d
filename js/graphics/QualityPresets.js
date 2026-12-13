export function automaticQuality(q,mobile,weak,dpr,lod){
  if(!mobile)return {pr:Math.min(dpr,2),sh:4096,lod,far:4000};
  return weak?q.low:{...q.med,pr:Math.min(dpr,1.05),cap:30};
}
export const styles=['classic','cinematic','modern'];
export const styleOf=s=>styles.includes(s.style)?s.style:s.retro===false?'modern':'cinematic';
