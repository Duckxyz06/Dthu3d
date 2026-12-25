// Photographs 1–4. The frontages follow the existing bend. Depth is bounded by
// the library and the pitch. Local +Z points out to the street.
import * as T from 'three';
import {batches,map,face,attach,badge,gradient,plank,letter,pi} from './court-craft.js';
const silver=0xbfc9c8,iron=0x414c53,blue=0x366073,mint=0x8ac0b9;
function swept(g,w,d,z,section,m,segments=80){
  const geo=new T.PlaneGeometry(w,d,segments,1),p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i);
    p.setXYZ(i,x,section(x),z-p.getY(i));
  }
  geo.computeVertexNormals();attach(g,geo,m,0,0,0);
}
function fascia(g,x,y,z,w,h,tex){
  const o=face(g,x,y,z,w,h,tex,0,true);
  o.material.side=T.FrontSide;
  return o;
}
export function northCourt(scene,{addCol,addWalk,reg,lbl,logo,apron}){
  const g=new T.Group();g.name='Nhà xe 1';g.position.set(10.18,0,-70.35);
  g.rotation.y=-1.038;scene.add(g);
  const {box,beam,finish}=batches(g);
  const cyl=new T.MeshStandardMaterial({color:0x5d8b92,side:T.DoubleSide,metalness:.29,roughness:.51});
  const crest=x=>3.52+1.39*(1-x*x/28.09);
  swept(g,10.6,6.27,.04,x=>crest(x)+.014*Math.cos(x*54),cyl,190);
  const sheet=new T.MeshStandardMaterial({color:mint,side:T.DoubleSide,roughness:.49,metalness:.22});
  swept(g,10.92,1.04,3.59,x=>3.43+.021*Math.cos(48*x),sheet,164);
  // Rolled edge shadows and the staggered back posts also read from B5.
  box(0,3.3,4.01,10.92,.088,.155,0,0x3c7476);
  for(let i=0;i<5;i++)box(0,3.193,2.53-1.19*i,10.46,.072,.094,0,0x355661);
  for(const sign of [-1,1]){
    const a=sign*5.138;
    for(let i=0;i<6;i++)box(a,1.906,-2.72+i*.923,.052,3.063,.049,0,iron);
    box(a,1.103,-.02,.056,.081,5.99,0,silver);
    // Red-white tubular rail delineating the apron.
    for(let j=0;j<4;j++)beam([a,.561,3.17+j*.29],[a,.561,3.46+j*.29],.033,j%2?silver:0xbb4740);
    for(let v of [3.17,4.33])beam([a,.177,v],[a,.562,v],.026,silver);
    addCol(g,a,3.75,.043,.58,{lo:0,hi:.62});
  }
  const deck=attach(g,new T.BoxGeometry(10.74,.251,7.27),apron,0,.126,.31,0,false);
  deck.name='Bê tông nhà xe';addWalk(g,0,.31,5.37,3.64,.252);
  for(const s of [-1,1]){
    box(s*5.22,1.94,0,.081,3.26,5.93,0,blue);
    addCol(g,s*5.22,0,.082,3.04);
  }
  for(let j=0;j<3;j++){
    const z=2.98-2.94*j;
    box(0,3.368,z,10.64,.127,.105,0,iron);
    for(const x of [-5.19,-2.59,0,2.59,5.19]){
      box(x,1.82,z,.095,3.19,.105,0,silver);
      addCol(g,x,z,.069,.069);
      for(const s of [-1,1])if(x*s<5)beam([x,2.87,z],[x+s*.61,3.325,z],.034,silver);
    }
    for(let k=-8;k<8;k++){
      const x=k*.66,y=crest(x)-.13;
      beam([x,y,z],[x+.66,crest(x+.66)-.13,z],.045,iron);
      beam([x,y,z],[x+(k<0?.66:-.66),3.37,z],.026,silver);
    }
  }
  for(let k=-8;k<=8;k++)box(.64*k,crest(.64*k)-.074,0,.069,.091,6.16,0,iron);
  // Separate exit/entry kiosks and side guards. The visible lanes remain open.
  for(const s of [-1,1]){
    const x=2.59*s;
    box(x,.946,2.34,.519,1.39,.49,0,0xb6aa90);
    box(x,1.394,2.599,.411,.291,.037,0,0x28383c);
    box(x,1.18,2.643,.381,.057,.11,0,0x75685f);
    addCol(g,x,2.34,.268,.28);
    for(const dx of [-1,1]){
      const a=x+dx*.592;
      beam([a,.412,1.17],[a,.412,3.19],.032,silver);
      for(const z of [1.17,3.19])beam([a,.253,z],[a,.412,z],.031,silver);
      addCol(g,a,2.18,.044,1.04,{hi:.51,lo:0});
    }
    face(g,x,3.014,3.126,2.37,.38,map(640,104,(c,w,h)=>{
      plank(c,0,0,w,h,0,s<0?'#8b343a':'#255b85');
      letter(c,s<0?'↓  LỐI RA  ↓':'↑  LỐI VÀO  ↑',320,52,72,570,'#fff');
    }));
  }
  const graphic=map(2048,288,(c,w,h)=>{
    c.beginPath();c.moveTo(0,h);c.quadraticCurveTo(w*.5,-h,w,h);c.closePath();
    c.fillStyle=gradient(c,0,h,'#297ba3','#479dca');c.fill();
    badge(c,logo,1024,51,32);letter(c,'TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',1024,107,23,613,'#f7fafb');
    letter(c,'NHÀ XE SINH VIÊN SỐ 1',1024,209,108,1516,'#144c80');
    letter(c,'NHÀ XE SINH VIÊN SỐ 1',1024,202,108,1516,'#fff');
  });
  fascia(g,0,4.189,3.215,10.64,1.532,graphic);
  box(0,3.393,4.079,10.92,.079,.087,0,silver);
  finish();
  const r=reg('Nhà để xe 1',g,10.18,-70.35,5,'cong');
  r.entry={x:4.91,z:-65.8};r.entryYaw=g.rotation.y;
  r.d='Mái vòm xanh cuối dãy B. Lối ra bên trái, lối vào bên phải.';
  lbl(r.n,r.x,6.3,r.z,.95);
  dining(scene,{addCol,addWalk,reg,lbl,logo});
}

function dining(scene,{addCol,addWalk,reg,lbl,logo}){
  const g=new T.Group();g.name='Căn tin Chị Cương';scene.add(g);
  g.position.set(-.76,0,-57.09);g.rotation.y=-pi+.40675;
  const {batch,box,beam,finish}=batches(g);
  const post=batch(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.78,map:map(128,1024,(c,w,h)=>{
    plank(c,0,0,w,h,0,'#b9937f');
    for(let i=0;i<32;i++)for(let k=-1;k<2;k++)
      plank(c,k*114+(i%2)*57,i*32,111,29,1,['#8f5341','#a0664e','#8c4a39','#854433'][(i*13+k+5)%4]);
  })}));
  const garland=batch(new T.IcosahedronGeometry(1,0));
  const step=2.24,w=step*6;
  for(const [y,h,color] of [[.173,.329,0x726e67],[3.15,.145,0x828481],[5.99,.167,0x697777]])
    box(0,y,-1.31,w,h,2.99,0,color);
  box(0,6.147,-1.29,w+.376,.537,3.623,0,0x699b9c);
  for(let k=0;k<=139;k++)box((k-69.5)*.098,6.154,.535,.029,.504,.036,0,0x80aaa7);
  box(0,3.072,-2.73,w,5.68,.109,0,0x596365);
  addCol(g,0,-2.73,w/2,.061);addWalk(g,0,-1.3,w/2,1.49,.337);
  addCol(g,0,-1.3,w/2,1.5,{npc:true});
  for(let i=0;i<=6;i++){
    const u=step*(i-3);
    post(u,1.71,0,.165,2.873,.225);
    box(u,4.479,0,.13,2.917,.173,0,silver);addCol(g,u,0,.095,.119);
    for(const y of [3.02,5.61])beam([u,y-.244,.08],[u,y,.48],.026,silver);
    if(i===6)break;
    const x=u+step*.5;
    for(const y of [3.034,5.61]){
      box(x,y,.475,step,.042,.065,0,silver);
      for(let k=0;k<10;k++)box(u+(k+.5)*step/10,y-.035,.271,.018,.022,.43,0,silver);
    }
    for(const y of [3.242,.35]){
      if(i===2&&y<2)continue;
      for(const dy of [.113,.991])box(x,y+dy,.061,step,.071,.063,0,iron);
      for(let j=-5;j<=5;j++)box(x+j*.179,y+.529,.06,.035,.896,.041,0,iron);
      if(y<2)addCol(g,x,.06,step/2,.04,{lo:0,hi:1.36});
    }
    if(i!==2&&i<5){
      // Roller awning, alternating lengths, curved nose under the cloth.
      for(let j=-4;j<=4;j++){
        const x1=x+j*.229,h=(j<0&&i%3===0)?1.426:.629,col=j%2?0xf4f2df:0x366ca5;
        box(x1,2.913-h*.5,.163,.229,h,.055,0,col);
        box(x1,2.858-h,.199,.229,.115,.055,0,col,-.61);
        box(x1,2.798-h,.21,.229,.067,.095,0,col);
      }
    }
    if(i===5)for(let k=-6;k<=6;k++)box(x+k*.155,1.673,.161,.072,2.64,.129,.18,0x874d3e);
    if(i>2)for(let j=0;j<12;j++){
      const a=x+(j-5.5)*.17;
      for(let k=0;k<6;k++){
        const l=1-k/8;
        garland(a+.016*Math.sin(j+k),4.29-k*.069*(1+.37*Math.sin(j*13)),.139,.048*l,.076,.05*l,j,k?0x825590:0x779549);
        garland(a,5.562-k*.116*(1+.28*Math.sin(j*3)),.33,.044*l,.093,.048*l,k,0x54854c);
      }
    }
    if(i!==2){
      box(x,.952,-1.381,1.33,.08,.633,0,0xc6c5b9);
      for(const s of [-1,1])box(x+.52*s,.632,-1.38,.048,.613,.49,0,iron);
      addCol(g,x,-1.38,.666,.32,{lo:0,hi:1.01});
    }
  }
  face(g,-.5*step,3.568,.557,step-.09,1.345,map(768,478,(c,w,h)=>{
    plank(c,0,0,w,h,0,'#fbf9f1');plank(c,0,299,w,179,0,'#b54c28');
    letter(c,'CĂN TIN',w/2,128,142,682,'#273479');
    letter(c,'TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',w/2,256,31,701,'#163555');
    letter(c,'CHỊ CƯƠNG',w/2,386,84,642,'white');
  }));
  face(g,-2*step,4.279,.55,2*step-.159,2.361,map(1024,544,(c,w,h)=>{
    plank(c,0,0,w,h,0,'#21568e');plank(c,8,8,w-16,h-26,0,'#ecf4fb');
    letter(c,'TRIẾT LÝ GIÁO DỤC VÀ HỆ GIÁ TRỊ CỐT LÕI CỦA TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',512,68,29,957,'#954545');
    for(let k=0;k<3;k++){
      c.save();c.translate(262,306);c.rotate(k*2*pi/3);
      plank(c,-132,-172,253,68,29,['#1a90bc','#51a1de','#e9b1ab'][k]);c.restore();
    }
    badge(c,logo,262,306,88);
    for(let j=0;j<8;j++){
      const y=136+j*42;
      plank(c,572,y,361,37,0,'#c1d4e3');
      for(let k=0;k<8;k++)plank(c,580+k*44,y+5,27,24,0,'#849fae');
      plank(c,550,y+29,397,9,0,'#7691a2');
    }
  }));
  // A small stepped entrance and the corner return of the steel guardrail.
  box(-step/2,.236,.459,step-.207,.156,.533,0,0x80837e);
  box(-step/2,.178,.781,step-.153,.089,.111,0,0x97958b);
  addWalk(g,-step/2,.462,(step-.207)/2,.271,.309);
  for(const s of [-1,1]){
    const x=s*(w/2-.07);
    for(const y of [3.236,.34]){
      for(let j=0;j<13;j++)box(x,y+.51,-.166-j*.198,.042,.984,.036,0,iron);
      box(x,y+1.006,-1.311,.069,.067,2.68,0,iron);
    }
    addCol(g,x,-1.313,.064,1.331,{lo:0,hi:1.37});
  }
  finish();
  const r=reg(g.name,g,g.position.x,g.position.z,6,'tt');
  r.entry={x:-.59,z:-59.65};r.entryYaw=g.rotation.y;r.d='Căn tin hai tầng ở khúc cua trước nhà xe sinh viên số 1.';
  lbl(g.name,r.x,7.25,r.z,.92);
}
