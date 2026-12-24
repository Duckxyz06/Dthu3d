// The promenade runs east (+X) between the hall and Gate B. Heights in metres.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {randomSource,canvasMap} from './garden-utils.js';

const pi=Math.PI,white=0xf5f1e6,steel=0x6c777c,blue=0x126c9e;
export function buildFutsalWalk({FB,scene,reg,lbl,kit,origin,scooter,shelter,addWalk,b1,xRow,house}){
  const rnd=randomSource(3128),offset=40/3.8;
  // Parking shed, separate narrow connecting arcade and booth.
  const lot=origin('Nhà xe sinh viên số 3',-67.4,44.9+offset);
  const parking=reg('Nhà để xe 3',lot,-67.4,44.9+offset,4,'cong');
  parking.entry={x:-67.4,z:60.9+offset};parking.entryYaw=0;
  lbl(parking.n,parking.x,7,parking.z,.95);
  if(FB){
    lot.add(FB.Lot3);
    const posts=kit(lot);
    for(const x of [-4.8,4.8])for(let i=0;i<8;i++)posts.block(x,12.8-25.6*i/7,.09,.09);
    for(const x of [4.865,7.195])for(let i=0;i<5;i++)posts.block(x,13.12-14.7*i/4,.09,.09);
    for(const x of [-3.45,4.6])posts.block(x,14.61,.079,.079);
    posts.end();
  }else{
  shelter('Vòm tôn nhà xe 3',-67.4,44.9+offset,9.6,25.6,0x4c959d);
  shelter('Lối có mái bên B1',-59.2,48.9+offset,4.4,16.71,0x95a68c);
  }
  {
    const a=kit(lot),{plane,box,block,pole,board,cyl}=a;
    const rear=origin('Xe trong nhà xe 3',-67.4,44.9+offset),bikes=kit(rear);
    // At long range only the two front rows are visible under the canopy.
    const lod=new T.LOD();scene.add(lod);lod.position.copy(rear.position);
    rear.position.set(0,0,0);lod.addLevel(rear,0);lod.addLevel(new T.Group(),52,.06);
    // Short bowed fascia and corrugated eaves, viewed from the path.
    if(!FB){
    plane('garage',0,3.465,12.9,9.59,1.448);
    for(let i=-45;i<=45;i++)box(i*.106,2.833,13.18,.026,.052,1.146,0x92c1a9,.12);
    for(let j=0;j<=5;j++){
      const z=12.41-j*4.93;
      box(0,2.68,z,9.5,.062,.07,0x33434a);
      for(let k=0;k<12;k++){
        const u=-4.72+9.44*k/12;
        const arch=x=>2.66+1.395*Math.sqrt(Math.max(0,1-x*x/23.04));
        pole([u,2.68,z],[u+.393,arch(u+.393),z],.023,0x566468);
        pole([u+.393,arch(u+.393),z],[u+.787,2.68,z],.023,0x566468);
      }
    }
    }
    for(let s of [-1,1]){
      box(s*4.672,1.884,-.64,.047,1.47,22.21,0x29575c);
      for(let j=0;j<8;j++)box(s*4.647,1.324+j*.159,-.64,.056,.026,22.21,0x46656c);
    }
    box(0,1.83,-12.4,9.54,1.73,.048,0x204e58);
    box(-2.41,1.169,11.64,.4,.282,.269,0x192828);
    box(-2.41,1.195,11.78,.36,.175,.013,0x487273);
    box(-3.78,1.564,11.31,.073,2.61,.083,blue);
    box(-3.78,2.135,11.42,1.24,.31,.083,blue);
    plane('line|GIỮ XE|#13518c|#fff9d8',-3.78,2.135,11.465,1.23,.293);
    if(!FB){
    box(0,2.784,13.18,9.74,.077,1.12,0x75b4a1,.12);
    for(let j=-4;j<=4;j++)box(j,2.756,13.18,.023,.081,1.18,steel,.12);
    for(const u of [-4.58,4.58]){
      cyl(u,1.53,12.7,.069,2.72,blue);
      pole([u,2.33,12.7],[u*.7,2.75,12.7],.048,blue);
      for(let j=-3;j<=3;j++)pole([u,2.66,3.52*j],[u*.43,4.39,3.52*j],.032,steel);
    }
    }
    // Shared scooter instances leave an unobstructed aisle down the middle.
    for(const s of [-1,1]){
      for(let i=0;i<18;i++){
        const z=-10.98+i*1.125+.11*Math.sin(i*7.3);
        scooter(i<14?bikes:a,3.48*s,z,[0x263039,0xc32b29,0xe6dec9,0x38424d,0x303748,0x224875][Math.floor(rnd()*6)],(s>0?pi:0)+.25+.18*Math.sin(i*19.4));
      }
      block(3.48*s,-1.3,1.95,20.8,{hi:1.59});
    }
    bikes.end();
    // Small ticket desk, stools, barriers and a wheeled sign.
    box(-2.89,1,11.64,2,.12,.84,0x70412c);
    for(const u of [-3.73,-2.05])box(u,.599,11.64,.125,.798,.75,steel);
    block(-2.89,11.64,2,.84);
    for(const u of [-3.42,-2.46]){
      box(u,.582,12.49,.427,.068,.389,0x6a6dae);
      for(const s of [-1,1])for(const k of [-1,1])
        box(u+s*.16,.392,12.49+k*.15,.054,.34,.054,0x485399);
    }
    a.board('rules',-5.98,2.39,13.08,1.93,2.72,blue);
    for(const u of [-6.8,-5.16])cyl(u,.63,13,.042,1.19,steel);
    block(-5.98,13,2,.14);
    const rails=[[-7.15,-4.75],[4.87,6.4]];
    for(const [l,r] of rails){
      for(const x of [l,r])cyl(x,.534,12.81,.035,.73,white);
      for(let j=0;j<7;j++)box(l+(r-l)*(j+.5)/7,.9,12.81,(r-l)/7,.069,.066,j%2?0xb52626:white);
      block((l+r)/2,12.81,r-l,.098);
    }
    for(const [x,title,sub] of [[5.94,'LỐI VÀO','NHÀ XE SỐ 3'],[8.02,'GIỮ VÉ XE','CẨN THẬN']]){
      board('line|'+title+'|#fffdf3|#ae3235',x,1.474,12.83,1.68,.458);
      board('line|'+sub+'|#fffdf3|#123d6e',x,1.077,12.83,1.68,.286);
      for(const s of [-1,1]){
        cyl(x+.725*s,.597,12.8,.026,.8,steel);box(x+.725*s,.25,12.8,.071,.08,.72,steel);
      }
      block(x,12.8,1.78,.3);
    }
    plane('bud',10.28,1.787,13.3,2.36,3.11);
    box(10.28,.234,13.24,1.28,.089,.63,steel);block(10.28,13.23,1.29,.55);
    scooter(a,2.33,12.31,0x6bbc9d,-1.06);block(2.33,12.31,1.12,1.74,{hi:1.53});
    a.end();
  }
  {
    const g=origin('Biển đường Côn Đảo',-74.63,64.22+offset,-.81),a=kit(g);
    for(let i=0;i<12;i++)a.cyl(0,.133+i*.256,0,.043,.256,i%2?white:0xc9302e);
    a.board('street',0,2.991,.062,1.038,.555,blue,.017);
    a.plane('street',0,2.991,-.068,1.038,.555,pi);
    a.block(0,0,.098,.098);a.end();
  }
  if(!FB){
  // B1 west stairs. The low landing is open on the south side.
  {
    const g=origin('Cầu thang tây B1',xRow-13.4,b1,0,house(1));
    const a=kit(g),{box,block,plane,pole}=a;
    // The existing hip roof recedes behind a steep tiled apron. At street
    // level the apron runs along both wings and turns the corner at B1.
    function apron(x,z,half,yaw){
      const tile=new T.PlaneGeometry(half*2,.956),p=tile.attributes.position;
      for(const i of [0,1])p.setX(i,Math.sign(p.getX(i))*(half-.48));
      tile.rotateX(-.535).rotateY(yaw).translate(x,11.07,z);
      a.print('roof',tile,half*.87,.67);
    }
    for(const sign of [-1,1]){
      apron(13.4+sign*14.15,0,6.905,sign*pi*.5);
      apron(13.4,sign*6.66,14.395,sign===1?0:pi);
      for(const h of [-1,1]){
        pole([13.4+sign*14.39,10.66,h*6.9],[13.4+sign*13.91,11.48,h*6.42],.069,0xa9422c);
      }
    }
    const lo=-.89,hi=3.42,span=hi-lo,mid=(hi+lo)/2;
    box(-2.01,5.43,1.33,.38,10.52,5.64,0xa8462c);
    // The upper brick screen flares out over the top landing.
    box(-2.01,8.886,1.07,.465,3.638,6.31,0xa8462c);
    plane('brick',-2.251,8.89,1.07,6.31,3.64,-pi/2,0,4.7,2.8);
    plane('brick',-1.769,8.89,1.07,6.31,3.64,pi/2,0,4.7,2.8);
    for(let k=0;k<3;k++)box(-2.01,10.7+.054*k,1.07,.78-.12*k,.075,6.51,0xbc4a32);
    plane('brick',-2.21,3.61,1.33,5.64,6.89,-pi/2,0,4.15,5.33);
    plane('brick',-2.01,5.43,4.156,.39,10.52,0,0,.25,7.6);
    block(-2.01,1.33,.38,5.64);
    box(-2.01,10.69,1.33,.46,.19,5.84,0xb84732);
    for(const x of [-2.14,-1.88])plane('vinyl',x,9.22,4.17,.21,2.53);
    // Concrete base, verticals, circular infill and top cap on a sloping handrail.
    function railing(x0,z0,x1,z1,y0,y1,n){
      const at=(t,h)=>[x0+(x1-x0)*t,y0+(y1-y0)*t+h,z0+(z1-z0)*t];
      for(const h of [.12,.66,.86])pole(at(0,h),at(1,h),h>.8?.065:.029,h>.8?white:steel);
      for(let i=0;i<=n;i++)pole(at(i/n,.04),at(i/n,.86),.026,steel);
      for(let i=0;i<n;i++){
        let last;
        for(let j=0;j<=12;j++){
          const t=j*pi/6,v=at((i+.5+.39*Math.sin(t))/n,.39+.238*Math.cos(t));
          if(last)pole(last,v,.015,0x9d7544);last=v;
        }
      }
    }
    for(let level=0;level<2;level++){
      const y0=level?3.68:.2,y1=3.68+level*3.4,ym=(y0+y1)/2;
      const landing=(z,d,y,center=-2.01,width=4.04)=>{
        box(center,y-.142,z,width,.284,d,white);
        addWalk(g,center,z,width/2,d/2,y);
      };
      landing(lo-.865,1.75,ym);
      landing(hi+1.21,2.44,y1,-1.94,4.21);
      for(const [x,h0,h1,side] of [[-1,ym,y0,-.858],[-3.06,ym,y1,-3.99]]){
        addWalk(g,x,mid,.91,span/2,h0,h1);
        const steps=11;
        for(let k=0;k<steps;k++){
          const h=h0+(h1-h0)*(k+.5)/steps;
          box(x,h-.174,lo+(k+.5)*span/steps,1.802,.343,span/steps+.014,0xc6c3ba);
        }
        const angle=-Math.atan2(h1-h0,span);
        box(x,(h0+h1)*.5-.31,mid,1.861,.222,Math.hypot(span,h1-h0),white,angle);
        if(x<-2){
          railing(side,lo,side,hi,h0,h1,8);
          box(side,(h0+h1)*.5-.091,mid,.13,.363,Math.hypot(span,h1-h0),white,angle);
        }
      }
      railing(-4,lo-1.72,-.05,lo-1.72,ym,ym,7);
      railing(-4,lo-1.72,-4,lo,ym,ym,3);
      railing(-4,hi,-4,hi+2.4,y1,y1,4);
      railing(-4,hi+2.4,-.1,hi+2.4,y1,y1,7);
    }
    block(-4,1.588,.13,8.36);block(-2.02,lo-1.72,4.04,.12);
    block(-2.02,hi+2.4,4.04,.12,{lo:3.05,hi:9});
    block(-3.08,hi+.014,1.68,.15,{lo:0,hi:1.89});
    a.end();
  }
  // Pale blue folding doors, transoms, shallow tiled entrance and planting
  // beneath the long arcade. Leave the existing internal stair bay open.
  {
    const a=kit(origin('Hành lang nam B1',xRow,b1+3.7,0,house(1)));
    const {box,block,pole,plane}=a, pale=0xacccd2,pane=0x405b67;
    for(let i=0;i<7;i++){
      const u=-13.4+(i+.5)*26.8/7;
      if(i===5)continue;
      for(const h of [0,3.4,6.8]){
        const door=u-.89,window=u+.72;
        box(door,h+1.42,.114,1.315,2.52,.102,pale);
        for(const k of [-1,1]){
          const v=door+k*.316;
          box(v,h+1.747,.18,.54,1.53,.049,pane);
          box(v,h+.577,.193,.48,.508,.021,0x91b4bf);
          box(v,h+1.997,.215,.54,.047,.032,pale);
          box(v,h+1.571,.215,.046,1.47,.032,pale);
          box(door+k*.086,h+1.199,.248,.031,.316,.038,0x79623d);
        }
        box(window,h+1.975,.107,1.532,1.52,.121,pale);
        box(window,h+1.975,.18,1.409,1.41,.037,pane);
        for(let j=-1;j<=1;j++)box(window+j*.354,h+1.975,.213,.043,1.44,.033,pale);
        box(window,h+2.185,.219,1.407,.037,.035,pale);
        box(window,h+1.169,.2,1.67,.095,.312,white);
        box(u,h+2.978,.083,3.03,.372,.079,0x49585b);
        for(let j=-1;j<=1;j++)box(u,h+2.978+j*.108,.156,3.06,.046,.081,white);
      }
      if(i===3)continue;
      box(u+.71,.392,2.75,1.958,.43,.57,0xab5534);
      block(u+.71,2.75,1.96,.57,{hi:.83});
      for(let j=0;j<10;j++)a.leaf(u-.06+j*.173,.746,2.75,.346,.298,.354,j, j%2?0x567c2e:0x689436);
    }
    box(0,3.41,2.99,4.62,.158,1.764,white);
    for(const side of [-1,1]){
      const x=side*2.087;
      box(x,1.846,3.562,.266,3.314,.27,white);block(x,3.562,.282,.278);
      box(x,3.14,3.562,.39,.224,.393,0xd6d1c1);
      box(side*1.187,3.742,2.99,2.453,.14,1.911,0xb14c39,0,-side*.235);
      for(let j=0;j<15;j++)pole([side*.035,4.083,2.09+j*.13],[side*2.406,3.513,2.09+j*.13],.044,0xcf6043);
    }
    a.end();
  }
  }
  const pots=[[-90.4,57.8],[-84.4,57.6],[-80.6,54.5],[-87.4,61.5]];
  const hedges=[[-114.1,70.1,7.38],[-96.5,64.39,21.13],[-96.7,71.32,14.3],[-78.6,71.38,7.1],[-93.9,54.9,12.9]];
  {
    const a=kit(origin('Vườn cau sân Futsal',0,offset));
    for(const [x,z] of pots){
      a.cyl(x,.18,z,1.08,.36,0x9d452d);a.cyl(x,.38,z,1.14,.11,0xd5885c);a.cyl(x,.449,z,1.03,.067,0x413834);
      a.cyl(x,1.41,z,.1,2,0x704e32);a.block(x,z,1.82,1.82);
    }
    for(const [x,z,l] of hedges)a.block(x+l/2,z,l,.62,{hi:.73});
    // Service cabin, wall-mounted fan, louvres and utility conduit near Gate B.
    const u=-38.35;
    a.box(u,1.78,72.92,6.32,3.517,3.74,0xe1e1d6);
    a.box(u,3.579,72.92,6.61,.181,3.98,0xa8b3b5);
    a.block(u,72.92,6.32,3.74);
    a.box(u+.57,1.369,70.991,2.75,2.51,.14,0x276891);
    for(let j=0;j<22;j++)a.box(u+.57,.238+j*.106,70.91,2.64,.028,.077,blue);
    a.box(u-1.89,2.386,70.821,1.12,.72,.392,white);
    a.box(u-3.223,2.44,72.184,.269,.768,1.27,white);
    a.cyl(u-3.38,2.44,72.13,.276,.064,0x4d5956,pi/2);
    for(let k=0;k<13;k++)a.box(u-3.419,2.156+k*.046,72.13,.035,.017,.633,0xafb2ad);
    for(const x of [-3.336,-3.427])a.pole([u+x,.1,72.95],[u+x,3.53,72.95],.033,steel);
    for(let k=0;k<13;k++)a.box(u-1.956,2.112+k*.046,70.6,.785,.029,.067,steel);
    a.pole([u-2.57,.06,70.97],[u-2.57,3.534,70.97],.046,steel);
    a.end();
  }
  const place=([x,z,l])=>[x,z+offset,l];
  return {ripples:pond(origin('Hồ cá heo B1',-36.1,62.5+offset),kit,rnd,FB),
          pots:pots.map(place),hedges:hedges.map(place)};
}

// Rounded masonry basin, three glazed dolphins and a few floating lotus leaves.
function pond(g,kit,rnd,FB){
  const a=kit(g);
  g.userData.noGround=true;
  function surface(geo,opt){
    const o=new T.Mesh(geo,new T.MeshStandardMaterial(opt));
    o.castShadow=o.receiveShadow=true;g.add(o);return o;
  }
  function outline(inset=0){
    const w=3.45-inset,d=1.858-inset,r=1.61-inset,s=new T.Shape();
    s.moveTo(-w+r,-d);s.lineTo(w-r,-d);s.absarc(w-r,-d+r,r,-pi/2,0);
    s.lineTo(w,d-r);s.absarc(w-r,d-r,r,0,pi/2);
    s.lineTo(-w+r,d);s.absarc(-w+r,d-r,r,pi/2,pi);
    s.lineTo(-w,-d+r);s.absarc(-w+r,-d+r,r,pi,pi*1.5);return s;
  }
  if(FB)g.add(FB.Basin,FB.Dolphins);
  else for(const [e,y,d,c] of [[.06,.185,.345,0x964b39],[.025,.51,.043,0x694433],[0,.553,.091,0xe6cfa9],[.229,.472,.043,0x866448]]){
    const ring=outline(e);ring.holes.push(outline(e+.217));
    const geo=new T.ExtrudeGeometry(ring,{depth:d,bevelSegments:1,bevelThickness:.008,bevelSize:.011,curveSegments:10});
    surface(geo.rotateX(-pi/2).translate(0,y,0),{color:c,roughness:.63});
  }
  const waterMap=canvasMap(T,256,(c,n)=>{
    c.fillStyle='#275249';c.fillRect(0,0,n,n);
    for(let i=0;i<1500;i++){
      const x=rnd()*n,y=rnd()*n;
      c.fillStyle=i%7?'rgba(15,54,49,.28)':'rgba(169,210,195,.36)';
      c.beginPath();c.ellipse(x,y,rnd()*12+1,rnd()*1.6,.14*Math.cos(x/50),0,2*pi);c.fill();
    }
  });
  waterMap.wrapS=waterMap.wrapT=T.RepeatWrapping;waterMap.repeat.set(.36,.46);
  const water=surface(new T.ShapeGeometry(outline(.281),16).rotateX(-pi/2).translate(0,FB?.492:.49,0),
    {color:0xbbdadd,map:waterMap,bumpMap:waterMap,bumpScale:.06,roughness:.18,metalness:.16});
  water.castShadow=false;
  a.block(0,0,4.87,3.71);a.block(0,0,6.8,2.26);a.block(0,0,6.29,3.13);
  // Tapered rings follow a curved spine. The light belly is on the concave side.
  if(!FB){
  const bits=[];
  function tint(geo,col){
    const colors=[],c=new T.Color(col);
    for(let i=0;i<geo.attributes.position.count;i++)colors.push(c.r,c.g,c.b);
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));return geo;
  }
  for(const [x,z,scale,yaw] of [[-.42,-.06,1,-.49],[.62,.38,.77,.56],[.36,-.59,.6,2.69]]){
    const matrix=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(scale,scale,scale)).setPosition(x,.49,z);
    const add=geo=>bits.push(geo.deleteAttribute('uv').applyMatrix4(matrix));
    const profile=[[-.42,.08,.045],[-.23,.23,.085],[-.124,.57,.122],[-.113,.95,.199],
      [.014,1.282,.251],[.32,1.502,.249],[.65,1.54,.185],[.747,1.491,.104],[.92,1.406,.059],[1.03,1.365,.034],[1.05,1.349,.004]];
    const curve=new T.CatmullRomCurve3(profile.map(([u,v,w])=>new T.Vector3(u,v,w)));
    const pts=[],cols=[],tri=[];
    for(let i=0;i<=32;i++){
      const p=curve.getPoint(i/32),d=curve.getTangent(i/32),r=Math.max(p.z,.006);
      for(let j=0;j<14;j++){
        const t=2*pi*j/14,k=i*14+j,next=i*14+(j+1)%14;
        pts.push(p.x-Math.cos(t)*r*d.y,p.y+Math.cos(t)*r*d.x,Math.sin(t)*r*.88);
        const c=new T.Color(Math.cos(t)<-.51?0x86a6a6:Math.cos(t)<0?0x285569:0x265364);
        cols.push(c.r,c.g,c.b);
        if(i)tri.push(k-14,next-14,k,next-14,next,k);
      }
    }
    const tube=new T.BufferGeometry();
    tube.setAttribute('position',new T.Float32BufferAttribute(pts,3));tube.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    tube.setIndex(tri);tube.computeVertexNormals();add(tube);
    const oval=(u,v,w,s,h,d,rot,angle,color=0x2c5965)=>add(tint(new T.SphereGeometry(1,12,8).scale(s,h,d).rotateZ(rot).rotateY(angle).translate(u,v,w),color));
    oval(-.353,1.206,0,.303,.098,.055,-.54,0);
    for(const sign of [-1,1]){
      oval(-.56,.147,sign*.183,.256,.042,.125,-.33,sign*.78);
      oval(.078,1.128,sign*.273,.29,.069,.085,.587,sign*.719);
      oval(.644,1.491,sign*.163,.029,.026,.022,0,0,0x020d14);
    }
  }
  surface(mergeGeometries(bits),{vertexColors:true,roughness:.23,metalness:.23,side:T.DoubleSide});
  for(const b of bits)b.dispose();
  }
  for(let i=0;i<57;i++){
    const t=2.4*i,dist=.79+.2*rnd(),x=2.94*dist*Math.cos(t),z=1.41*dist*Math.sin(t);
    const y=i%9===0?.92+rnd()*.39:.502+rnd()*.021;
    if(y>.6)a.pole([x-.19,.46,z+.03],[x,y,z],.012,0x728839);
    a.leaf(x,y,z,.23,.034,.213,t,i%4?0x56904b:0x749446,y>.6?.91:.064);
    if(i%11===0){
      for(let j=0;j<8;j++){
        const r=j*pi/4;
        a.leaf(x+.084*Math.sin(r),y+.131,z+.084*Math.cos(r),.068,.139,.061,r,j%2?0xf884aa:0xfcc4d3,.59);
      }
      a.cyl(x,y+.17,z,.064,.1,0xeebc4d);
    }
  }
  a.end();
  const waves=new T.InstancedMesh(new T.RingGeometry(.96,1,40).rotateX(-pi/2),
    new T.MeshBasicMaterial({transparent:true,color:0xc3e1de,opacity:.48,depthWrite:false}),6);
  waves.frustumCulled=false;g.add(waves);
  const transform=new T.Matrix4();
  return (t,camera)=>{
    if(g.position.distanceToSquared(camera.position)>1950){waves.visible=false;return}
    waves.visible=true;waterMap.offset.x=t*.021;
    for(let i=0;i<6;i++){
      const radius=.222+.508*((t*.394+i/6)%1);
      waves.setMatrixAt(i,transform.makeScale(radius,1,radius).setPosition(i%2?.8:-.62,.496,i%2?.16:-.08));
    }
    waves.instanceMatrix.needsUpdate=true;
  };
}
