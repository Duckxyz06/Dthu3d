// Sân đơn DThU. Tọa độ trong nhà, riêng y đo từ mặt sân.
const H = 1 / 120, G = 9.81, DRAG = G / (6.8 * 6.8);
const NET = -7.3, MID = 4.3, END = 5.7, WIDTH = 2.2, SHORT = 1.68, FLOOR = .15;
// Bề rộng vạch sân, dùng chung cho hình vẽ và trọng tài: chạm vạch là trong sân.
export const lineWidth = mobile => mobile ? .05 : .036;
const SMASH = 'smash', CLEAR = 'clear', DROP = 'drop', DRIVE = 'drive', SERVE = 'serve';
const names = {smash:'Đập', clear:'Bổng', drop:'Bỏ nhỏ', drive:'Tạt', serve:'Giao cầu'};
const levels = [
  {name:'Minh', title:'Tân sinh viên', delay:.29, speed:3.35, error:.21, attack:.23, corner:1.24, power:.78},
  {name:'Hà', title:'Đội tuyển khoa', delay:.20, speed:4.22, error:.12, attack:.47, corner:1.56, power:.91},
  {name:'Thầy Phong', title:'', delay:.13, speed:5.02, error:.056, attack:.68, corner:1.81, power:1.04}
];
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const cord = z => 1.32 + .02 * ((z - MID) / 2.7) ** 2;
const serviceSide = (side,score) => score % 2 ? side : -side;
const noop = () => {};

export function won(a,b){
  return a === 11 || (a >= 7 && a - b >= 2);
}
function legal(x,z,side,box,edge){
  const d = (NET - x) * side, w = z - MID, eps = 1e-7;
  return d >= (box ? SHORT - edge : 0) - eps && d <= END + edge + eps &&
    Math.abs(w) <= WIDTH + edge + eps && (!box || w * box <= edge + eps);
}
function ball(){
  return {x:0,y:0,z:0,vx:0,vy:0,vz:0};
}

// Hai nửa bước trọng lực, ở giữa là lực cản tỉ lệ v².
export function advance(b){
  const u = b.vy - G*H*.5;
  const f = 1 / (1 + DRAG*H*Math.sqrt(b.vx*b.vx + u*u + b.vz*b.vz));
  const dt = H*.5*(1+f);
  b.x += b.vx*dt; b.y += u*dt; b.z += b.vz*dt;
  b.vx *= f; b.vy = u*f - G*H*.5; b.vz *= f;
}

// Trong mặt phẳng đường cầu, tìm tốc độ theo tầm xa, rồi góc theo
// đỉnh quỹ đạo hoặc độ hở mép lưới. Dùng đúng bước tích phân khi chơi.
export function solveLaunch(out,x,y,z,tx,tz,type,power=1,apex=0){
  const dx = tx-x, dz = tz-z, dist = Math.max(.001,Math.hypot(dx,dz));
  const ratio = dx ? (NET-x)/dx : -1, across = ratio>0 && ratio<1;
  const near = dist*ratio, lift = type===CLEAR ? 4.15*power : 0;
  const peak = apex || lift;
  // Sát lưới thì cú bổng chỉ cần hở vừa đủ, nếu không sẽ không có quỹ đạo nào thoả.
  const margin = type===CLEAR ? Math.min(.32,.06+.4*Math.max(0,near)) : type===DROP ? .18 : type===SERVE ? .20 : .105;
  const tape = cord(z+dz*ratio) + margin;
  const limit = peak ? 126 : power*(type===SMASH ? 14+1.92*dist :
    type===DRIVE ? 9+1.15*dist : type===SERVE ? 7+.98*dist : 6+.91*dist);
  let low = 0, high = Math.max(12,peak*4+2), speed = 0, slope = 0;
  for(let i=0;i<12;i++){
    const rise = (low+high)*.5, s = (rise-y)/dist;
    let a = 0, b = 120, top = y, atNet = 0;
    for(let j=0;j<13;j++){
      const v = (a+b)*.5;
      out.x = out.z = out.vz = 0; out.y = y; out.vx = v; out.vy = v*s;
      let px = 0, py = y;
      top = y; atNet = 0;
      for(let k=0;k<500;k++){
        px = out.x; py = out.y;
        advance(out);
        if(out.y>top) top = out.y;
        if(across && px<=near && out.x>near) atNet = py+(out.y-py)*(near-px)/(out.x-px);
        if(out.y<=0) break;
      }
      const range = px + (out.x-px)*py/(py-out.y);
      if(range<dist) a=v; else b=v;
    }
    // Sau khi đạt tầm, chọn góc thấp nhất đủ qua lưới.
    if(b===120 && s>.65) high=rise;
    else if(b===120 || (s<.6 && b*b*(1+s*s)>limit*limit) || top < peak || (across && atNet<tape)){
      low=rise;
    }else{
      high=rise; speed=b; slope=s;
    }
  }
  // Cú quá sát lưới có thể không vượt qua được với lực hiện có.
  if(!speed){
    slope = Math.max(.1,(Math.max(2,y)-y)/dist);
    speed = Math.min(limit,15)/Math.sqrt(1+slope*slope);
  }
  out.x=x; out.y=y; out.z=z;
  out.vx=speed*dx/dist; out.vy=speed*slope; out.vz=speed*dz/dist;
  return out;
}

function athlete(side){
  return {side,x:0,z:MID,y:0,vy:0,vx:0,vz:0,stamina:1,exhausted:false,foot:0,
    swing:1,angle:0,yaw:0,bend:0,wind:0,shot:'',jumping:false};
}
function resetPlayer(p,d,w){
  p.x=NET+d*p.side; p.z=MID+w;
  p.vx=p.vz=p.vy=p.y=p.wind=p.foot=0;
  p.swing=1; p.stamina=1; p.exhausted=p.jumping=false;
}
function reach(p,b){
  const dx = (p.x-b.x)*p.side, dz=b.z-p.z, dy=b.y-p.y;
  if(dy<.22 || dy>2.46 || dx<-.54 || (b.x-NET)*p.side<.04) return false;
  return dx*dx+dz*dz + .37*(dy-1.34)**2 < 1.28**2;
}
function move(p,dx,dz,speed){
  const mag = Math.max(1,Math.hypot(dx,dz));
  p.vx += (speed*dx/mag-p.vx)*.16; p.vz += (speed*dz/mag-p.vz)*.16;
  const d = clamp((p.x+p.vx*H-NET)*p.side,.48,6.02);
  p.x = NET+p.side*d; p.z=clamp(p.z+p.vz*H,MID-2.51,MID+2.51);
  p.foot += H*3.5*Math.hypot(p.vx,p.vz);
  if(p.jumping){
    p.y += H*(p.vy-6*H); p.vy -= 12*H;
    if(p.y<=0){ p.y=p.vy=0; p.jumping=false; }
  }
}
function jump(p){
  if(p.stamina<.26 || p.jumping) return;
  p.jumping=true; p.vy=3.5; p.stamina-=.25;
}
function swing(p,b,kind){
  // Vai, cổ tay và tâm vợt tạo thành tam giác ở thời điểm chạm cầu.
  const f=Math.max(.08,(p.x-b.x)*p.side), l=(b.z-p.z)*p.side-.3, h=1.45+p.y-b.y;
  const d=clamp(Math.hypot(f,l,h),.45,1.129);
  p.yaw=clamp(Math.atan2(l,f),-1.32,1.32);
  p.angle=Math.atan2(Math.hypot(f,l),h)-Math.acos((d*d+.58**2-.55**2)/(2*d*.58));
  p.bend=Math.acos((d*d-.58**2-.55**2)/(2*.58*.55));
  p.swing=0; p.shot=kind; p.wind=0;
}

// Mô phỏng dùng chung cho trò chơi và kiểm thử.
export class Match {
  constructor(level=0,random=Math.random,notify=noop,mobile=false){
    this.edge=lineWidth(mobile)/2;
    this.random=random; this.notify=notify;
    this.you=athlete(1); this.ai=athlete(-1);
    this.b=ball(); this.probe=ball();
    this.reset(level);
  }
  reset(level){
    this.level=level; this.style=levels[level];
    this.a=this.bScore=this.longest=this.best=0;
    this.server=1; this.keys(0,0,false);
    this.prepare();
  }
  prepare(){
    const side=this.server, box=serviceSide(side,side===1?this.a:this.bScore);
    this.phase='serve'; this.t=this.age=this.rally=0; this.winner=0;
    this.last=0; this.box=box; this.crossed=this.clipped=this.netFault=false;
    this.pending=''; this.wait=0; this.quality=''; this.reason='';
    this.plan=''; this.aimZ=MID; this.aimX=NET; this.jumpKey=false;
    resetPlayer(this.you,side===1?3.32:3.62,side*box*1.04);
    resetPlayer(this.ai,side===1?3.62:3.32,-side*box*1.04);
    const s=side===1?this.you:this.ai, b=this.b;
    b.x=s.x-side*.54; b.y=.95; b.z=s.z+side*.30;
    b.vx=b.vy=b.vz=0;
    this.landX=b.x; this.landZ=b.z;
    this.targetX=NET+side*3.6; this.targetZ=MID+box;
    this.hitAt=this.landAt=0;
    this.notify('serve');
  }
  keys(x,z,run){
    this.mx=x; this.mz=z; this.run=run;
  }
  release(){
    this.keys(0,0,false); this.pending=''; this.jumpKey=false;
    this.you.wind=0;
  }
  press(kind){
    if(this.phase==='serve' && this.server===1 && !this.pending){
      this.pending=kind; this.wait=.11;
    }else if(this.phase==='live' && this.you.swing>.18 && !this.pending){
      this.pending=kind; this.wait=.075;
    }
  }
  // Đích của người chơi theo loại cú, dùng chung cho cú đánh và vòng ngắm.
  aimDepth(kind){
    if(this.phase==='serve')
      return clamp((kind===CLEAR?4.94:kind===DROP?2.23:3.28)-this.mx*.46,1.84,5.43);
    if(kind && (this.b.y<.98 || (kind===SMASH && this.b.y<1.78))) kind=DRIVE;
    const depth=kind===DROP?1.43:kind===CLEAR?4.88:kind===DRIVE?4.15:3.75;
    return clamp(depth-this.mx*(kind===DROP ? .66 : 1.05),.78,5.38);
  }
  // Dự báo lại cả khi cầu sượt mép lưới.
  predict(){
    const b=this.b, q=this.probe, side=-this.last;
    q.x=b.x; q.y=b.y; q.z=b.z; q.vx=b.vx; q.vy=b.vy; q.vz=b.vz;
    let cost=Infinity;
    this.targetX=NET+side*1.2; this.targetZ=b.z; this.hitAt=this.age+.1; this.hitHeight=0;
    for(let i=1;i<=500;i++){
      const x=q.x, z=q.z, y=q.y;
      advance(q);
      const d=(q.x-NET)*side;
      if(d>.25 && q.vy<.15){
        const c=Math.abs(q.y-1.92)*.64+Math.max(0,1.42-d)*1.7+
          Math.max(0,q.y-2.24)*4+Math.max(0,.85-q.y)*2;
        if(c<cost){
          this.targetX=NET+side*clamp(d+.48,.72,5.76);
          this.targetZ=clamp(q.z,MID-WIDTH,MID+WIDTH);
          this.hitAt=this.age+i*H; this.hitHeight=q.y; cost=c;
        }
      }
      if(q.y<=0){
        const f=y/(y-q.y);
        this.landX=x+f*(q.x-x); this.landZ=z+f*(q.z-z);
        this.landAt=this.age+(i-1+f)*H;
        break;
      }
    }
  }
  // Kế hoạch được chốt sau phản xạ, đối thủ không đọc phím người chơi.
  choose(){
    const a=this.style, r=this.random, p=this.you, depth=p.x-NET;
    const open=depth>3.72, close=depth<2.48;
    if(close || r()<.17) this.plan=CLEAR;
    else if(open && r()<.7) this.plan=DROP;
    else if(r()<a.attack) this.plan=SMASH;
    else this.plan=r()<.52 ? DROP : CLEAR;
    const sign=Math.abs(p.z-MID)>.38 && r()<.65+.13*this.level ?
      (p.z>MID?-1:1) : (r()<.5?-1:1);
    this.aimZ=MID+sign*(a.corner+(r()-.5)*.46);
    this.aimX=NET+(this.plan===DROP?1.43:this.plan===CLEAR?4.95:3.97)+(r()-.5)*.68;
    this.mistake=r()<a.error;
    this.aiWhen=this.hitAt+(r()-.4)*(.18-.045*this.level)+(this.mistake ? .29 : 0);
  }
  send(side,requested){
    const serve=this.phase==='serve', b=this.b, p=side===1?this.you:this.ai, r=this.random;
    const a=this.style, box=this.box;
    let kind=requested, x,z,power=1, noise=0, miss=false;
    if(serve){
      if(b.y>1.15 || (p.z-MID)*box<0 || (p.x-NET)*side<SHORT){
        this.point(-side,'service'); return;
      }
      const long=kind===CLEAR;
      x=side>0 ? NET-this.aimDepth(kind) : NET+(long?4.9:2.33)+.25*(r()-.5);
      z=MID-box*(1.06+(r()-.5)*.4)+(side>0?this.mz*.85:(r()-.5)*.81);
      kind=long?CLEAR:SERVE;
      if(side<0 && r()<a.error*.27) x=NET+1.51;
    }else{
      this.box=0;
      if(b.y<.98 || (kind===SMASH && b.y<1.78)) kind=DRIVE;
      if(side===1){
        const dt=this.age-this.hitAt+(p.jumping ? .085 : 0);
        const sweet=dt>=-.048 && dt<=.079, good=dt>=-.148 && dt<.177;
        this.quality=sweet?'Tuyệt':good?'Tốt':dt<0?'Sớm':'Trễ';
        noise=sweet ? .09 : good ? .26 : .67;
        power=sweet ? 1.05 : good ? .96 : .80;
        if(kind===SMASH){
          if(p.jumping && p.y>.12) power*=1.24;
          if(dt>.015 && dt<.115) power*=1.1;
          if(p.stamina<.14) power*=.78;
          p.stamina=Math.max(0,p.stamina-.11);
        }
        x=NET-this.aimDepth(kind);
        z=MID+this.mz*1.86;
      }else{
        power=a.power; miss=this.mistake;
        noise=miss?1.03:.34-.09*this.level;
        x=kind===DRIVE?NET+4.12:this.aimX; z=this.aimZ;
        if(miss) power*=.85;
      }
      x+=(r()*2-1)*noise;
      z+=(r()*2-1)*noise;
      if(miss) z+=Math.sign(z-MID)*.75;
    }
    swing(p,b,kind);
    solveLaunch(b,b.x,b.y,b.z,x,z,kind,power);
    if(!serve && (miss || (side>0 && noise>.5))) b.vy-=r()*(miss?2.8:1.45);
    this.speed=Math.round(Math.hypot(b.vx,b.vy,b.vz)*3.6);
    if(kind===SMASH && side===1) this.best=Math.max(this.best,this.speed);
    this.kind=serve?SERVE:kind; this.last=side; this.power=power;
    this.phase='live'; this.age=0; this.rally++;
    this.plan=''; this.react=a.delay*(.74+.52*r());
    this.crossed=this.clipped=false; this.pending='';
    this.predict();
    this.notify('hit');
  }
  point(side,reason){
    if(this.phase==='point'||this.phase==='done') return;
    this.phase='point'; this.t=0; this.winner=this.server=side; this.reason=reason;
    if(side===1) this.a++; else this.bScore++;
    this.longest=Math.max(this.longest,this.rally);
    this.release(); this.ai.wind=0;
    this.notify('point');
  }
  fly(){
    const b=this.b, side=this.last, x=b.x,y=b.y,z=b.z;
    advance(b);
    if(!this.crossed && !this.netFault && (b.x-NET)*side<=0){
      const f=(NET-x)/(b.x-x), h=y+f*(b.y-y), w=z+f*(b.z-z);
      const gap=h-cord(w);
      if(gap<.055 && Math.abs(w-MID)<=2.73){
        this.clipped=true; this.notify('net');
        if(gap<-.018){
          b.x=NET+.028*side; b.vx=side*.48; b.vy=-.76; b.vz*=.08;
          this.netFault=true;
        }else{
          b.x=NET-.027*side; b.y=cord(w)+.06;
          b.vx*=.42; b.vz*=.44; b.vy=Math.max(.46,b.vy*.3);
          this.crossed=true; this.predict();
        }
      }else this.crossed=true;
    }
    if(b.y<=0){
      const f=y/(y-b.y);
      b.x=x+(b.x-x)*f; b.z=z+(b.z-z)*f; b.y=0;
      if(this.netFault || !this.crossed) this.point(-side,'net');
      else if(!legal(b.x,b.z,side,this.box,this.edge)) this.point(-side,this.box?'service':'out');
      else this.point(side,'in');
    }else if(b.y>9.58 || this.age>4.1) this.point(-side,'out');
  }
  human(){
    const p=this.you, incoming=this.last<0 && !this.netFault;
    const mag=Math.hypot(this.mx,this.mz), sprint=this.run && mag>.15 && !p.exhausted && !p.jumping;
    if(this.jumpKey){ jump(p); this.jumpKey=false; }
    p.stamina=clamp(p.stamina+H*(sprint?-.42:p.jumping?0:.17),0,1);
    if(p.stamina<.015) p.exhausted=true;
    if(p.stamina>.28) p.exhausted=false;
    const speed=sprint?6.32:4.36;
    const help=incoming && this.age>.09 ? (mag<.12 ? .44 : .22) : 0;
    const dx=this.targetX-p.x, dz=this.targetZ-p.z;
    const gain=help/Math.max(.5,Math.hypot(dx,dz));
    move(p,this.mx+dx*gain,this.mz+dz*gain,speed);
    if(!this.pending) return;
    this.wait-=H;
    p.wind=clamp(1-this.wait/.075,0,1);
    if(this.wait>0) return;
    if(reach(p,this.b)){
      if(this.last===1) this.point(-1,'double');
      else if(this.crossed) this.send(1,this.pending);
    }else if(this.wait<-.22){
      swing(p,this.b,this.pending); this.pending='';
    }
  }
  computer(){
    const p=this.ai, incoming=this.last>0 && !this.netFault;
    if(incoming && this.age>=this.react && !this.plan) this.choose();
    const chase=incoming && !!this.plan;
    let dx=0, dz=0;
    if(chase){
      dx=this.targetX-p.x; dz=this.targetZ-p.z;
      p.wind=clamp(1-(this.aiWhen-this.age)/.32,.16,1);
    }else if(!incoming){
      dx=NET-3.16-p.x; dz=MID-p.z;
    }
    move(p,dx*2.75,dz*2.75,this.style.speed*(chase?1:.71));
    if(chase && this.age>=this.aiWhen && this.crossed && reach(p,this.b)){
      this.send(-1,this.plan);
    }
  }
  tick(){
    if(this.phase==='done') return;
    this.t+=H; this.you.swing+=H; this.ai.swing+=H;
    if(this.phase==='point'){
      move(this.you,0,0,0); move(this.ai,0,0,0);
      if(this.t>=1.35){
        if(won(this.a,this.bScore)||won(this.bScore,this.a)){
          this.phase='done'; this.notify('done');
        }else this.prepare();
      }
    }else if(this.phase==='serve'){
      if(this.server===1){
        if(this.pending){
          this.wait-=H; this.you.wind=1-this.wait/.11;
          if(this.wait<=0) this.send(1,this.pending);
        }
      }else{
        this.ai.wind=clamp((this.t-.87)*3,0,1);
        if(this.t>=1.21) this.send(-1,this.random()<.62?CLEAR:DROP);
      }
    }else{
      this.age+=H;
      this.fly();
      if(this.phase==='live') this.human();
      if(this.phase==='live') this.computer();
    }
  }
}

// Ghép các mảnh cùng chuyển động, giữ màu ở từng đỉnh.
function batch(T){
  const pos=[], normal=[], color=[];
  const p=new T.Vector3(), n=new T.Vector3(), c=new T.Color(), nm=new T.Matrix3();
  function add(geo,mat,matrix){
    const v=geo.attributes.position, normals=geo.attributes.normal, rgb=geo.attributes.color;
    const idx=geo.index, count=idx?idx.count:v.count;
    if(typeof mat==='number') c.setHex(mat);
    else if(mat?.color) c.copy(mat.color);
    else c.setHex(0xffffff);
    nm.getNormalMatrix(matrix);
    for(let i=0;i<count;i++){
      const j=idx?idx.getX(i):i;
      p.fromBufferAttribute(v,j).applyMatrix4(matrix);
      if(normals) n.fromBufferAttribute(normals,j).applyNormalMatrix(nm);
      else n.set(0,1,0);
      pos.push(p.x,p.y,p.z); normal.push(n.x,n.y,n.z);
      if(rgb) color.push(c.r*rgb.getX(j),c.g*rgb.getY(j),c.b*rgb.getZ(j));
      else color.push(c.r,c.g,c.b);
    }
  }
  function piece(geo,hex,x=0,y=0,z=0){
    add(geo,hex,new T.Matrix4().makeTranslation(x,y,z));
    geo.dispose();
  }
  function finish(material){
    if(!pos.length) return null;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    return new T.Mesh(g,material || new T.MeshBasicMaterial({vertexColors:true}));
  }
  return {add,piece,finish};
}

// Chỉ gộp bản mẫu riêng của đối thủ, không sửa tài nguyên chung.
function prepareRival(T,rival){
  const u=rival.userData, parts=[rival,u.ll,u.rl,u.la,u.ra];
  const bins=parts.map(()=>batch(T));
  if(rival.isLOD){
    rival.autoUpdate=false;
    rival.levels.forEach((l,i)=>l.object.visible=i===0);
  }
  rival.updateMatrixWorld(true);
  const inv=parts.map(o=>o.matrixWorld.clone().invert());
  const m=new T.Matrix4();
  rival.traverseVisible(o=>{
    if(!o.isMesh || !o.geometry.attributes.position) return;
    let anchor=o;
    while(!parts.includes(anchor)) anchor=anchor.parent;
    const index=parts.indexOf(anchor);
    const mat=Array.isArray(o.material)?o.material[0]:o.material;
    const paint=mat?.map && anchor===rival && o.parent?.userData.cn==='face' ? (u.skin||0xe2b48c) : mat;
    bins[index].add(o.geometry,paint,m.multiplyMatrices(inv[index],o.matrixWorld));
    o.visible=false;
  });
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,emissive:0x131a26});
  bins.forEach((b,i)=>{
    const mesh=b.finish(mat);
    if(mesh) parts[i].add(mesh);
  });
}
function racket(T,accent){
  const r=batch(T), ivory=0xe6f9ff, dark=0x132743;
  r.piece(new T.CylinderGeometry(.021,.018,.18,9),dark,0,-.04);
  r.piece(new T.CylinderGeometry(.025,.025,.017,9),accent,0,.05);
  r.piece(new T.CylinderGeometry(.012,.009,.28,8),ivory,0,-.264);
  r.piece(new T.CylinderGeometry(.015,.022,.065,8),accent,0,-.14);
  r.piece(new T.TorusGeometry(.151,.018,6,28).scale(.91,1.17,1),accent,0,-.548);
  r.piece(new T.TorusGeometry(.139,.006,4,26).scale(.91,1.17,1),ivory,0,-.548);
  for(let i=-4;i<=4;i++){
    const f=Math.sqrt(1-(i/5)**2);
    r.piece(new T.BoxGeometry(.0035,.33*f,.0035),ivory,i*.024,-.548);
    r.piece(new T.BoxGeometry(.25*f,.0035,.0035),ivory,0,-.548+i*.033);
  }
  return r.finish();
}
function shuttle(T){
  const s=batch(T);
  s.piece(new T.SphereGeometry(.057,12,8),0xffaf13);
  s.piece(new T.CylinderGeometry(.044,.045,.032,12),0x102c54,0,.029);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    const g=new T.CylinderGeometry(.016,.007,.135,5).scale(1.5,1,.42);
    g.rotateX(.35).translate(0,.10,.056).rotateY(a);
    s.piece(g,i%2?0xffffff:0xbceaff);
  }
  s.piece(new T.TorusGeometry(.082,.006,5,20).rotateX(Math.PI/2),0xffffff,0,.159);
  return s.finish();
}
function courtNet(T,parent,mobile){
  // Lưới võng 2 cm giữa hai cột.
  const c=document.createElement('canvas');
  c.width=mobile?512:1024; c.height=c.width/8;
  const ctx=c.getContext('2d');
  ctx.scale(c.width/1024,c.width/1024);
  ctx.fillStyle='rgba(6,31,61,.68)';
  for(let i=0;i<1024;i+=11) ctx.fillRect(i,0,2,128);
  for(let i=0;i<128;i+=11) ctx.fillRect(0,i,1024,2);
  ctx.fillStyle='#e7f4ff'; ctx.fillRect(0,0,1024,9);
  ctx.fillStyle='#649cc6'; ctx.fillRect(0,9,1024,2);
  ctx.fillStyle='#182f54'; ctx.fillRect(0,123,1024,5);
  const tex=new T.CanvasTexture(c); tex.colorSpace=T.SRGBColorSpace;
  const g=new T.PlaneGeometry(5.4,.675,32,4).rotateY(Math.PI/2);
  const attr=g.attributes.position;
  for(let i=0;i<attr.count;i++) attr.setY(i,attr.getY(i)+cord(MID+attr.getZ(i))-.3375);
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide,depthWrite:false});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(g,mat);
  mesh.position.set(NET,FLOOR,MID); parent.add(mesh);
  const post=batch(T);
  for(const sign of [-1,1]){
    const z=sign*2.7;
    post.piece(new T.BoxGeometry(.44,.065,.22),0x23497e,0,.034,z);
    post.piece(new T.BoxGeometry(.25,.09,.18),0x557db2,0,.102,z);
    post.piece(new T.CylinderGeometry(.026,.035,1.25,10),0xe1edfa,0,.736,z);
    post.piece(new T.CylinderGeometry(.032,.032,.057,10),0xffb12a,0,1.34,z);
    post.piece(new T.CylinderGeometry(.039,.039,.23,10),0x285588,0,.235,z);
  }
  const poles=post.finish();
  poles.position.copy(mesh.position); parent.add(poles);
  let time=1, hitZ=0;
  function ripple(dt){
    if(time>=.65) return;
    time+=dt;
    const a=time>=.65?0:.108*Math.sin(time*40)*Math.exp(-6*time);
    for(let i=0;i<attr.count;i++){
      const z=attr.getZ(i);
      attr.setX(i,a*Math.exp(-((z-hitZ)**2))*(1-(z/2.7)**2));
    }
    attr.needsUpdate=true;
  }
  return {ripple,hit(z){time=0;hitZ=z-MID}};
}
function board(T,parent){
  const c=document.createElement('canvas'); c.width=256; c.height=128;
  const ctx=c.getContext('2d'), map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(.86,.43),new T.MeshBasicMaterial({map}));
  mesh.rotation.y=Math.PI*.56;
  mesh.position.set(NET+.095,FLOOR+1.05,MID+3.105); parent.add(mesh);
  return g=>{
    ctx.fillStyle='#081c3a'; ctx.fillRect(0,0,256,128);
    ctx.textAlign='center'; ctx.strokeStyle='#58daff'; ctx.lineWidth=6; ctx.strokeRect(2,2,252,124);
    for(let i=0;i<2;i++){
      ctx.fillStyle=i?'#ffbd53':'#72eeff';
      const x=64+i*128;
      ctx.font='bold 18px sans-serif'; ctx.fillText(i?g.style.name:'Bạn',x,29,112);
      ctx.font='bold 78px sans-serif'; ctx.fillText(i?g.bScore:g.a,x,106);
    }
    map.needsUpdate=true;
  };
}

// Một lớp màu đỉnh cho bóng đổ, vòng đón, dấu ngắm và vệt cầu.
function effects(T,parent){
  const geo=new T.BufferGeometry(), pos=new T.BufferAttribute(new Float32Array(1800*3),3);
  const rgb=new T.BufferAttribute(new Float32Array(1800*4),4);
  geo.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
  geo.setAttribute('color',rgb.setUsage(T.DynamicDrawUsage));
  // Thảm sân cũng dùng polygonOffset. Giữ các dấu trên thảm khi nhìn xiên.
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false; mesh.position.y=FLOOR; mesh.renderOrder=5; parent.add(mesh);
  const dark=new T.Color(0x06152e), aqua=new T.Color(0x53f3ff), gold=new T.Color(0xffb436), white=new T.Color(0xffffff);
  const trail=new Float32Array(12*3);
  let n=0, len=0;
  function vertex(x,y,z,c,a){
    pos.setXYZ(n,x,y,z); rgb.setXYZW(n,c.r,c.g,c.b,a); n++;
  }
  function circle(x,z,r,R,c,a,b,start=0,end=Math.PI*2,k=1){
    const count=Math.ceil((end-start)*5);
    let u=Math.cos(start), v=Math.sin(start)*k;
    for(let i=1;i<=count;i++){
      const angle=start+i*(end-start)/count, s=Math.cos(angle), t=Math.sin(angle)*k;
      vertex(x+r*u,.016,z+r*v,c,a); vertex(x+R*u,.016,z+R*v,c,b); vertex(x+R*s,.016,z+R*t,c,b);
      if(r){
        vertex(x+r*u,.016,z+r*v,c,a); vertex(x+R*s,.016,z+R*t,c,b); vertex(x+r*s,.016,z+r*t,c,a);
      }
      u=s; v=t;
    }
  }
  function sample(b){
    trail.copyWithin(3,0,33);
    trail[0]=b.x; trail[1]=b.y; trail[2]=b.z; len=Math.min(12,len+1);
  }
  // Viền tối để thấy quả cầu trước bảng trắng và dãy cửa sổ.
  function halo(b){
    const r=clamp((4-b.x)*.016,.116,.232);
    let u=1,v=0;
    for(let i=1;i<=20;i++){
      const s=Math.cos(i*Math.PI/10),t=Math.sin(i*Math.PI/10);
      const x=b.x-.08;
      vertex(x,b.y,b.z,dark,.06);
      vertex(x,b.y+r*u,b.z+r*v,dark,.66);
      vertex(x,b.y+r*s,b.z+r*t,dark,.66);
      vertex(x,b.y+r*u,b.z+r*v,gold,.9);
      vertex(x,b.y+r*1.25*u,b.z+r*1.25*v,gold,0);
      vertex(x,b.y+r*s,b.z+r*t,gold,.9);
      u=s; v=t;
    }
  }
  function draw(g,can){
    const b=g.b, p=g.you, q=g.ai;
    n=0;
    circle(p.x,p.z,0,.49,dark,.56,0,0,Math.PI*2,1.17);
    circle(q.x,q.z,0,.49,dark,.56,0,0,Math.PI*2,1.17);
    circle(b.x,b.z,0,.126+b.y*.022,dark,.72,0);
    if(g.phase==='live' && !g.netFault){
      const x=g.landX,z=g.landZ, r=.18+.12*clamp(g.landAt-g.age,0,1);
      circle(x,z,.23,.28,gold,.95,.95);
      circle(x,z,0,.19,gold,.78,.12);
      for(let i=0;i<4;i++) circle(x,z,r+.09,r+.17,white,.96,.87,i*1.571-.31,i*1.571+.31);
      if(can){
        circle(p.x,p.z,.46,.60,aqua,0,.95);
        circle(p.x,p.z,.6,.63,white,1,.78);
      }
    }
    if((g.phase==='serve' && g.server===1) || (g.phase==='live' && g.last<0 && !g.netFault)){
      const serve=g.phase==='serve';
      const x=NET-g.aimDepth(g.pending);
      const z=serve?MID-g.box*1.06+g.mz*.85:MID+g.mz*1.86;
      circle(x,z,0,.085,white,1,1);
      for(let i=0;i<4;i++) circle(x,z,.26,.31,aqua,1,1,i*1.571-.56,i*1.571+.56);
    }
    if(g.phase==='live' || g.phase==='serve') halo(b);
    if(g.phase==='live'){
      const c=g.kind===SMASH?gold:aqua;
      for(let i=3;i<len*3;i+=3){
        const x=trail[i-3],y=trail[i-2],z=trail[i-1], u=trail[i],v=trail[i+1],w=trail[i+2];
        const k=1-(i-3)/36, h=k*.052, j=h-.0043;
        vertex(x,y+h,z,c,k*.83);vertex(x,y-h,z,c,k*.83);vertex(u,v-j,w,c,k*.63);
        vertex(x,y+h,z,c,k*.83);vertex(u,v-j,w,c,k*.63);vertex(u,v+j,w,c,k*.63);
        vertex(x,y,z+h,white,k*.68);vertex(x,y,z-h,white,k*.68);vertex(u,v,w,white,k*.42);
      }
    }
    geo.setDrawRange(0,n); pos.needsUpdate=rgb.needsUpdate=true;
  }
  return {draw,sample,reset(){ len=0; }};
}

function pose(api,model,p,bat,signal){
  const u=model.userData;
  const speed=Math.min(1,Math.hypot(p.vx,p.vz)/4.2);
  const follow=clamp(p.swing/.27,0,1), weight=1-follow*follow;
  const lead=clamp(p.wind,0,1), finish=Math.sin(follow*Math.PI);
  const lean=.045+speed*.054+.085*finish+.055*lead;
  model.position.set(p.x,FLOOR+p.y,p.z);
  model.rotation.set(lean,-p.side*Math.PI*.5,-p.vz*.013*p.side,'YXZ');
  api.limbs(model,Math.sin(p.foot)*.54*speed + (p.jumping ? .23 : .14*(1-speed)));
  const ready=1.12+lead*1.48+.08*speed;
  const arm=ready+(p.angle-ready)*weight-.55*finish;
  const yaw=.84+lead*(signal-.44)+(p.yaw-.84)*weight-.65*finish;
  u.ra.rotation.set(-arm,yaw,0,'YXZ');
  u.la.rotation.x-=.39+lead*.94+.35*finish;
  if(u.lo){
    u.lo.ra.rotation.copy(u.ra.rotation); u.lo.la.rotation.x=u.la.rotation.x;
  }
  bat.rotation.set(-1.32-(p.bend-1.32)*weight+.55*finish,.63*(1-weight),.19*(1-weight));
}

function world(api){
  const {THREE:T,camera,controls,hall,me}=api;
  const base=new T.Group(), play=new T.Group();
  base.name='bd-net'; play.name='bd-match'; base.userData.noGround=true;
  hall.add(base); base.add(play); play.visible=false;
  const net=courtNet(T,base,api.mobile), fx=effects(T,play), score=board(T,play);
  const rival=api.makeOpponent();
  prepareRival(T,rival);
  const cork=shuttle(T), left=racket(T,0x1beaff), right=racket(T,0xff8d27);
  play.add(rival,cork); rival.userData.ra.add(right);
  left.position.y=right.position.y=-.58;
  const down=new T.Vector3(0,-1,0), v=new T.Vector3(), eye=new T.Vector3(), aim=new T.Vector3();
  const origin=new T.Vector3(), rot=me.rotation.clone(), cam=camera.position.clone();
  const turn=camera.quaternion.clone(), up=camera.up.clone(), focus=controls.target.clone();
  const joints=[], levels=[];
  let parent, enabled, auto, visible, fov, zoom, autoLOD, aspect=0;
  let followZ=0, followX=0, followY=0;

  function near(){
    hall.worldToLocal(me.getWorldPosition(v));
    return (v.x-NET-END)**2+(v.z-MID)**2+(v.y-FLOOR)**2<=3.2**2;
  }
  function enter(){
    parent=me.parent; visible=me.visible; origin.copy(me.position); rot.copy(me.rotation);
    cam.copy(camera.position); turn.copy(camera.quaternion); up.copy(camera.up);
    fov=camera.fov; zoom=camera.zoom; aspect=0;
    focus.copy(controls.target); enabled=controls.enabled; auto=controls.autoRotate;
    controls.enabled=controls.autoRotate=false; camera.zoom=1;
    for(const data of [me.userData,me.userData.lo]){
      if(data) for(const key of ['ll','rl','la','ra']){
        const pivot=data[key]; joints.push([pivot,pivot.rotation.clone()]);
      }
    }
    if(me.isLOD){
      autoLOD=me.autoUpdate; me.autoUpdate=false;
      me.levels.forEach((l,i)=>{ levels.push(l.object.visible); l.object.visible=i===0; });
    }
    play.add(me); me.visible=true;
    me.userData.ra.add(left); play.visible=true;
    followZ=followX=followY=0;
  }
  function leave(){
    play.visible=false; net.ripple(1);
    left.removeFromParent();
    if(parent) parent.add(me); else me.removeFromParent();
    me.visible=visible; me.position.copy(origin); me.rotation.copy(rot);
    for(const [pivot,angles] of joints) pivot.rotation.copy(angles);
    joints.length=0;
    if(me.isLOD){
      me.autoUpdate=autoLOD;
      me.levels.forEach((l,i)=>l.object.visible=levels[i]); levels.length=0;
    }
    controls.target.copy(focus); controls.enabled=enabled; controls.autoRotate=auto;
    camera.position.copy(cam); camera.quaternion.copy(turn); camera.up.copy(up);
    camera.fov=fov; camera.zoom=zoom; camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true); me.updateMatrixWorld(true);
  }
  function frame(g,dt,can){
    const b=g.b,p=g.you;
    pose(api,me,p,left,.14);
    pose(api,rival,g.ai,right,Math.sign(MID-g.aimZ)*.58);
    cork.position.set(b.x,FLOOR+Math.max(.063,b.y),b.z);
    cork.scale.setScalar(clamp((4-b.x)*.121,1.12,1.78));
    if(g.phase==='serve') v.set(-g.server,.35,0);
    else v.set(b.vx,b.vy,b.vz);
    cork.quaternion.setFromUnitVectors(down,v.normalize());
    fx.draw(g,can); net.ripple(dt);
    const k=1-Math.exp(-dt*4.7);
    followZ+=((p.z-MID)*.26+(b.z-MID)*.07-followZ)*k;
    followX+=((p.x-NET-3.25)*.21-followX)*k;
    followY+=(Math.max(0,b.y-2.4)*.36-followY)*k;
    const ratio=camera.aspect;
    if(aspect!==ratio){
      aspect=ratio;
      camera.fov=2*Math.atan(Math.max(.53,.474/ratio))*180/Math.PI;
      camera.updateProjectionMatrix();
    }
    // Camera luôn ở trong nhà, kể cả khi xoay màn hình.
    hall.updateWorldMatrix(true,false);
    eye.set(3.6+followX+Math.max(0,1-ratio)*1.23,3.3+followY*.22,MID+followZ);
    aim.set(-8.6,1.05+followY,MID+followZ*.45);
    camera.position.copy(eye.applyMatrix4(hall.matrixWorld));
    controls.target.copy(aim.applyMatrix4(hall.matrixWorld));
    camera.up.set(0,1,0).transformDirection(hall.matrixWorld);
    camera.lookAt(controls.target);
  }
  return {enter,leave,near,frame,net,fx,score};
}

const icons={
  feather:'M6 16 3 6l4 1 1-4 4 3 2-4 6 5-9 11M7 15l5-9m-2 11 6-10M5 16a3 3 0 1 0 5 3z',
  sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8m3-11q7 7 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  pause:'M9 5H6v14h3zM18 5h-3v14h3z',
  exit:'M6 6l12 12M18 6 6 18',
  clear:'M2 19Q8-6 21 9m-6 .5 6-.5-1-6M6 19h9',
  smash:'M3 3l17 15-7-1m7 1-1-7M3 9l6 5M2 14l3 3m3 4h13',
  drop:'M2 9q15-14 16 10m-5-5 5 5 4-6M8 21v-8m-5 0h9',
  jump:'M4 11l8-8 8 8M4 18l8-8 8 8M6 22h12',
  bolt:'M14 2 4 14h7l-1 8 10-13h-7z',
  move:'M3 12h18M6 9l-3 3 3 3m12-6 3 3-3 3M12 3v18M9 6l3-3 3 3m-6 12 3 3 3-3',
  medal:'M6 2h12l-4 8h-4zM12 10a6 6 0 1 0 .01 0M10 16l1.5 1.5L15 14',
  rally:'M2 8h17l-4-4M22 16H5l4 4'
};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
const lessons=[
  ['move','Đón điểm rơi','Kéo cần trái hoặc dùng WASD, phím mũi tên. Vòng vàng là điểm rơi. Kéo hết cỡ hoặc giữ Shift để chạy nhanh.'],
  ['clear','Chọn đường cầu','J đập, K đánh bổng, L bỏ nhỏ. Cầu thấp sẽ tự chuyển sang cú tạt. Giữ hướng lúc chạm cầu để ngắm vòng xanh.'],
  ['jump','Canh nhịp ra vợt','Đánh khi vòng sáng hiện dưới chân. Nhấn Space để nhảy đập khi còn sức. Dùng một trong ba nút đánh để giao cầu chéo ô.']
];

function interfaceBD(api){
  const start=document.createElement('button'), root=document.createElement('div');
  start.id='bd-start'; start.hidden=true;
  start.innerHTML=`${icon('feather')}<span>Cầu lông<small>Thử sức với 3 đối thủ</small></span><kbd>F</kbd>`;
  root.id='bd-game'; root.hidden=true;
  function stroke(type,key,label){
    return `<button type="button" id="bd-${type}" data-bd="${type}" aria-label="${label} (${key})">
      ${icon(type)}<span>${label}</span><kbd>${key}</kbd></button>`;
  }
  root.innerHTML=`
    <div id="bd-play">
      <div class="bd-top">
        <div class="bd-score bd-glass">
          <span class="bd-name" id="bd-me">${icon('feather')}Bạn</span>
          <b id="bd-a">0</b><i></i><b id="bd-b">0</b>
          <span class="bd-name" id="bd-rival"><span id="bd-short"></span>${icon('feather')}</span>
          <span class="bd-rally" title="Số lần chạm cầu">${icon('rally')}<b id="bd-count">0</b></span>
        </div>
        <div class="bd-tools">
          <button id="bd-sound" title="Bật hoặc tắt âm thanh" aria-label="Âm thanh"></button>
          <button id="bd-pause" title="Tạm dừng (P)" aria-label="Tạm dừng">${icon('pause')}</button>
          <button id="bd-exit" title="Thoát (Esc)" aria-label="Thoát">${icon('exit')}</button>
        </div>
      </div>
      <div id="bd-call" role="status"><b id="bd-big"></b><span id="bd-detail"></span></div>
      <div id="bd-tell" class="bd-glass" hidden></div>
      <div class="bd-left">
        <div class="bd-energy bd-glass" aria-label="Thể lực">${icon('bolt')}<div><i id="bd-fuel"></i></div></div>
        <div id="bd-joy" aria-label="Cần di chuyển">${icon('move')}<i id="bd-stick"></i></div>
        <small class="bd-keyhint">WASD · Shift</small>
      </div>
      <div class="bd-actions">
        ${stroke('jump','Space','Nhảy')}${stroke('clear','K','Bổng')}
        ${stroke('drop','L','Bỏ nhỏ')}${stroke('smash','J','Đập')}
      </div>
      <div id="bd-feedback" class="bd-glass" hidden>
        <b id="bd-timing"></b><span id="bd-force" aria-label="Lực đánh"><i></i></span><span id="bd-power"></span>
      </div>
    </div>
    <div id="bd-shade" hidden>
      <div class="bd-panel bd-glass" role="dialog" aria-modal="true" aria-labelledby="bd-heading">
        <div id="bd-overline"></div>
        <div id="bd-art"></div>
        <h2 id="bd-heading"></h2>
        <p id="bd-copy"></p>
        <div id="bd-stats" hidden>
          <div><small>Pha cầu dài nhất</small><b id="bd-long"></b></div>
          <div><small>Cú đập nhanh nhất</small><b id="bd-speed"></b></div>
        </div>
        <div class="bd-options">
          <button id="bd-skip">Bỏ qua</button>
          <button id="bd-back">Thoát</button>
          <button id="bd-retry">Chơi lại</button>
          <button id="bd-next" class="bd-primary">Trận sau</button>
        </div>
        <button id="bd-cert" class="bd-primary">${icon('medal')}Nhận giấy chứng nhận</button>
      </div>
    </div>`;
  document.body.appendChild(start); document.body.appendChild(root);
  const ui={start,root};
  for(const el of root.querySelectorAll('[id]')) ui[el.id.slice(3)]=el;
  root.classList.toggle('bd-mobile',!!api.mobile);
  return ui;
}

export function createBadminton(api){
  const ui=interfaceBD(api), view=world(api);
  const g=new Match(0,Math.random,noop,!!api.mobile), key=Object.create(null);
  const scales=Array.from({length:101},(_,i)=>'scaleX('+i/100+')');
  const reasons={in:'ĐIỂM!',net:'CHẠM LƯỚI',out:'RA NGOÀI',double:'CHẠM HAI LẦN',service:'LỖI GIAO CẦU'};
  let on=false, ready=false, overlay='', lesson=0, result=null, taught=false;
  let jx=0,jz=0,fast=false,joy=-1,cx=0,cy=0,radius=1;
  let carry=0,feedback=0,lastFuel=-1,lastTell='',muted=null;
  g.notify=event;
  function sfx(name){ if(api.soundOn()) api.playSfx(name); }
  function audio(){
    const off=!api.soundOn();
    if(muted===off) return;
    muted=off; ui.sound.innerHTML=icon(off?'mute':'sound');
    ui.sound.classList.toggle('bd-off',off);
    ui.sound.setAttribute('aria-pressed',String(!off));
  }
  function score(){
    ui.a.textContent=g.a; ui.b.textContent=g.bScore; ui.count.textContent=g.rally;
    ui.short.textContent=g.style.name;
    ui.me.classList.toggle('bd-serving',g.server===1);
    ui.rival.classList.toggle('bd-serving',g.server===-1);
    ui.me.setAttribute('aria-label',g.server===1?'Bạn giao cầu':'Bạn');
    ui.rival.setAttribute('aria-label',g.style.name+(g.server===-1?' giao cầu':''));
    view.score(g);
  }
  function announce(text,sub,style){
    ui.big.textContent=text; ui.detail.textContent=sub;
    ui.call.className='bd-'+style; ui.call.hidden=false;
  }
  function event(type){
    if(type==='hit'){
      view.fx.reset(); ui.count.textContent=g.rally; ui.call.hidden=true;
      sfx(g.kind===SERVE?'serve':g.kind===SMASH?'smash':g.kind===DROP?'drop':'hit');
      if(g.last===1 && g.kind!==SERVE){
        feedback=.88;
        ui.timing.textContent=g.quality;
        ui.force.style.setProperty('--bd-force',Math.min(100,Math.round(g.speed/1.45))+'%');
        ui.power.textContent=names[g.kind]+' · '+g.speed+' km/h';
        ui.feedback.classList.toggle('bd-perfect',g.quality==='Tuyệt');
        ui.feedback.hidden=false;
      }
    }else if(type==='net'){
      view.net.hit(g.b.z); sfx('net');
    }else if(type==='point'){
      score(); ui.feedback.hidden=true;
      announce(reasons[g.reason],g.winner===1?'Bạn ghi điểm':g.style.name+' ghi điểm',g.winner===1?'good':'miss');
      if(g.winner===1) sfx(g.rally>=8?'cheer':'point');
    }else if(type==='serve'){
      score(); view.fx.reset(); ui.feedback.hidden=true;
      const hint=g.server===1?'Chọn Đập, Bổng hoặc Bỏ nhỏ':g.style.name+' giao cầu';
      announce('GIAO CẦU',hint,'serving');
      if(on) axes(); // phím hoặc cần ảo còn giữ từ điểm trước
    }else if(type==='done') results();
  }
  function panel(mode){
    release();
    overlay=mode; ui.shade.hidden=!mode; ui.play.hidden=!!mode;
    if(!mode) return;
    const guide=mode==='lesson', done=mode==='result', win=done && g.winner===1;
    ui.shade.className='bd-'+mode;
    ui.stats.hidden=!done; ui.retry.hidden=!done; ui.skip.hidden=!guide; ui.back.hidden=guide;
    ui.next.hidden=done && (!win || g.level===2);
    ui.retry.classList.toggle('bd-primary',ui.next.hidden && !win);
    ui.cert.hidden=!(win && g.level===2);
    ui.overline.textContent='Trận '+(g.level+1)+'/3  ·  '+g.style.name+(g.style.title?'  ·  '+g.style.title:'');
    if(guide){
      const page=lessons[lesson];
      ui.art.innerHTML=icon(page[0])+'<small>'+(lesson+1)+' / 3</small>';
      ui.heading.textContent=page[1]; ui.copy.textContent=page[2];
      ui.next.textContent=lesson===2?'Vào sân':'Tiếp theo';
    }else if(!done){
      ui.art.innerHTML=icon('pause');
      ui.heading.textContent='Tạm dừng';
      ui.copy.textContent='Đạt 7 điểm và dẫn ít nhất 2 điểm để thắng. Ai đạt 11 trước sẽ thắng ngay.';
      ui.next.textContent='Tiếp tục';
    }else{
      ui.heading.textContent=win?'Chiến thắng!':'Thử lại nhé!';
      ui.art.innerHTML='<span>'+'★'.repeat(result.stars)+'</span>'+'★'.repeat(3-result.stars);
      ui.copy.textContent='Bạn  '+g.a+'  –  '+g.bScore+'  '+g.style.name;
      ui.long.textContent=g.longest+' lần chạm'; ui.speed.textContent=g.best+' km/h';
      ui.next.textContent='Trận sau';
    }
  }
  function results(){
    const diff=g.a-g.bScore, win=diff>0, stars=diff>=5?3:diff>=3?2:win?1:0;
    result={level:g.level+1,opponent:g.style.name,score:g.a,opponentScore:g.bScore,
      stars,longestRally:g.longest,bestSmashKmh:g.best,win};
    if(win){
      try{ api.storage('bd-win-'+result.level,JSON.stringify(result)); }catch{}
    }
    panel('result'); sfx(win?'win':'lose');
  }
  function begin(level){
    result=null; carry=feedback=0; panel('');
    g.reset(level); audio();
    view.frame(g,0,false);
    updateHUD(0);
  }
  function finishGuide(){
    taught=true;
    try{ api.storage('bd-guide','1'); }catch{}
    panel('');
  }
  function next(){
    if(overlay==='lesson'){
      if(++lesson<3) panel('lesson'); else finishGuide();
    }else if(overlay==='pause'){
      panel(''); api.music(true);
    }else if(overlay==='result' && result.win && g.level<2) begin(g.level+1);
  }
  function pause(){
    if(!on || overlay) return;
    panel('pause'); api.music(false);
  }
  function prompt(show){
    if(show===ready) return;
    ready=show; ui.start.hidden=!show;
    if(show) window.addEventListener('keydown',shortcut,true);
    else window.removeEventListener('keydown',shortcut,true);
  }
  function idle(){
    if(!on) prompt(api.isWalking() && !api.isBusy() && view.near());
  }
  function start(){
    if(on || api.isBusy()) return;
    on=true; prompt(false);
    api.dismount();
    if(!api.isWalking()) api.enterWalk();
    view.enter(); api.hideTags(true);
    document.body.classList.add('bd-on');
    ui.root.hidden=false; listen(true); begin(0);
    try{ taught=taught || api.storage('bd-guide')==='1'; }catch{}
    if(!taught){ lesson=0; panel('lesson'); }
    api.music(true);
  }
  function exit(){
    if(!on) return;
    on=false; listen(false); release();
    ui.root.hidden=true; overlay=''; document.body.classList.remove('bd-on');
    view.leave(); api.restoreView?.(); api.hideTags(false); api.music(false);
  }
  function strike(kind){
    if(overlay || !on) return;
    if(kind==='jump'){
      if(g.phase==='live') g.jumpKey=true;
    }else g.press(kind);
  }
  const shots={KeyJ:SMASH,KeyK:CLEAR,KeyL:DROP,Space:'jump'};
  const pads=ui.root.querySelectorAll('[data-bd]');
  const pointers=new Map();
  function axes(){
    const x=jx+Number(!!(key.KeyS||key.ArrowDown))-Number(!!(key.KeyW||key.ArrowUp));
    const z=jz+Number(!!(key.KeyA||key.ArrowLeft))-Number(!!(key.KeyD||key.ArrowRight));
    const norm=Math.max(1,Math.hypot(x,z));
    g.keys(x/norm,z/norm,!!(key.ShiftLeft||key.ShiftRight||fast));
  }
  function release(){
    for(const code in key) key[code]=false;
    joy=-1; jx=jz=0; fast=false;
    for(const [id,pad] of pointers){
      if(pad.hasPointerCapture?.(id)) pad.releasePointerCapture(id);
    }
    pointers.clear();
    ui.stick.style.transform=''; ui.joy.classList.remove('bd-fast');
    for(const pad of pads) pad.classList.remove('bd-held');
    g.release();
  }
  function shortcut(e){
    if(ready && e.code==='KeyF' && !e.repeat && !typing(e)){
      e.preventDefault(); e.stopImmediatePropagation(); start();
    }
  }
  function typing(e){
    return e.target?.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName);
  }
  function keyboard(e){
    if(on && e.type==='keyup' && key[e.code]){
      key[e.code]=false; axes(); // luôn nhả phím, kể cả khi đang giữ Ctrl/Alt
      if(shots[e.code]) ui[shots[e.code]].classList.remove('bd-held');
    }
    if(!on || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    e.stopImmediatePropagation();
    if(e.code==='Tab') return;
    const down=e.type==='keydown';
    if(e.code==='Enter' && e.target?.tagName==='BUTTON' && ui.root.contains(e.target)) return;
    e.preventDefault();
    if(down && e.repeat) return;
    const code=e.code;
    if(down && code==='Escape'){ exit(); return; }
    if(down && code==='KeyP'){ if(overlay==='pause') next(); else pause(); return; }
    if(overlay){
      if(down && code==='Enter'){
        if(overlay==='result' && ui.next.hidden) begin(g.level); else next();
      }
      return;
    }
    key[code]=down; axes();
    const shot=shots[code];
    if(shot){
      ui[shot].classList.toggle('bd-held',down);
      if(down) strike(shot);
    }
    if(down && code==='KeyM') toggle();
  }
  function drag(e){
    if(e.pointerId!==joy) return;
    e.preventDefault();
    const x=(e.clientX-cx)/radius,y=(e.clientY-cy)/radius;
    const size=Math.hypot(x,y), scale=1/Math.max(1,size);
    jx=size<.08?0:y*scale; jz=size<.08?0:-x*scale; fast=size>=1.08;
    ui.stick.style.transform='translate('+(-jz*radius)+'px,'+(jx*radius)+'px)';
    ui.joy.classList.toggle('bd-fast',fast); axes();
  }
  function up(e){
    pointers.delete(e.pointerId);
    if(e.pointerId===joy){
      joy=-1; jx=jz=0; fast=false;
      ui.stick.style.transform=''; ui.joy.classList.remove('bd-fast'); axes();
    }
    e.currentTarget.classList.remove('bd-held');
  }
  function down(e){
    if(!on || overlay) return;
    const pad=e.currentTarget;
    if(pad===ui.joy && joy!==-1) return;
    e.preventDefault(); pad.setPointerCapture(e.pointerId); pointers.set(e.pointerId,pad);
    if(pad===ui.joy){
      const rect=pad.getBoundingClientRect();
      joy=e.pointerId; cx=rect.left+rect.width/2; cy=rect.top+rect.height/2;
      radius=rect.width*.32; drag(e);
    }else{
      pad.classList.add('bd-held'); strike(pad.dataset.bd);
    }
  }
  function bind(pad){
    pad.addEventListener('pointerdown',down);
    for(const name of ['pointerup','pointercancel','lostpointercapture']) pad.addEventListener(name,up);
  }
  function block(e){
    if(e.target===api.renderer.domElement || e.type==='wheel' && ui.root.contains(e.target)){
      e.stopImmediatePropagation();
      if(e.cancelable) e.preventDefault();
    }
  }
  // 'blur' nghe ở pha capture nên nhận cả blur của nút vừa bị ẩn (Tiếp tục, Vào sân…): chỉ tạm dừng khi cả cửa sổ mất tiêu điểm
  function blur(e){
    if(e && e.target!==window) return;
    release(); pause();
  }
  function visibility(){ if(document.hidden) blur(); }
  function listen(active){
    const method=active?'addEventListener':'removeEventListener';
    for(const name of ['keydown','keyup']) window[method](name,keyboard,true);
    for(const name of ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','contextmenu','wheel']){
      window[method](name,block,{capture:true,passive:false});
    }
    window[method]('blur',blur,true);
    document[method]('visibilitychange',visibility,true);
  }
  function toggle(){ api.toggleSound(); audio(); }
  ui.start.onclick=start; ui.sound.onclick=toggle;
  ui.pause.onclick=pause; ui.exit.onclick=ui.back.onclick=exit;
  ui.retry.onclick=()=>begin(g.level);
  ui.next.onclick=next; ui.skip.onclick=finishGuide;
  ui.cert.onclick=()=>{
    if(on && result?.win && result.level===3){
      exit(); api.openCertificate('badminton',result);
    }
  };
  bind(ui.joy); ui.joy.addEventListener('pointermove',drag);
  for(const pad of pads) bind(pad);

  function updateHUD(dt){
    const stamina=Math.round(g.you.stamina*100);
    if(lastFuel!==stamina){
      lastFuel=stamina; ui.fuel.style.transform=scales[stamina];
      ui.fuel.classList.toggle('bd-low',stamina<26);
      ui.jump.classList.toggle('bd-low',stamina<26);
    }
    if(feedback>0){
      feedback-=dt;
      if(feedback<=0) ui.feedback.hidden=true;
    }
    let tell=g.phase==='live' && g.last===1 && g.ai.wind>.18 ? g.plan : '';
    if(tell && (g.hitHeight<.98 || (tell===SMASH && g.hitHeight<1.78))) tell=DRIVE;
    if(tell!==lastTell){
      lastTell=tell;
      ui.tell.hidden=!tell;
      if(tell) ui.tell.textContent=(g.aimZ>MID?'↖  ':'↗  ')+names[tell];
    }
    audio();
  }
  function step(dt){
    if(!on) return;
    dt=clamp(dt,0,.1);
    if(!overlay){
      carry+=dt;
      while(carry>=H-1e-10 && !overlay){
        g.tick(); carry-=H;
        if(g.phase==='live') view.fx.sample(g.b);
      }
      updateHUD(dt);
    }
    const can=g.phase==='live' && g.last<0 && g.crossed && reach(g.you,g.b);
    view.frame(g,overlay?0:dt,can);
  }
  return {get on(){return on;},step,idle,start,exit,get ready(){return ready;}};
}
