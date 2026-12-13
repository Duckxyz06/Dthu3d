// Skip stale deadlines on tab resume. Do not accumulate a burst of late frames.
export function frameGate(){
  let deadline=0,lastCap=0;
  return (now,cap)=>{
    if(!cap){lastCap=0;return true}
    const period=1000/cap;
    if(lastCap!==cap||now-deadline>period)deadline=now;
    lastCap=cap;
    if(now<deadline-1)return false;
    deadline+=period;
    return true;
  };
}
