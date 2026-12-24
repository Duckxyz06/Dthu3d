import {signText} from './vietnamese.js';
// Vector artwork for the photographed east gables. Timetables and advertising
// are scenery only. No real registration codes or contact data are embedded.
import * as T from 'three';
export function makeGraphics(logo){
  const cache=new Map(),white='#fffef6',navy='#11366b',denim='#185996',red='#b51d2c';
  return function artwork(id){
    if(cache.has(id))return cache.get(id);
    const [kind,title,bg,ink]=id.split('|');
    const [w,h]=({render:[768,768],menu:[320,512],garage:[1536,278],bud:[512,674],street:[512,273],rules:[512,718],football:[1280,768],vstep:[1536,960],hsk:[960,640],five:[768,576],
      shop:[1024,248],motto:[1536,184],notice:[1152,348],seal:[1024,280],relief:[512,640],
      plaque:[384,344],love:[1024,240],arc:[2048,160],canteen:[1024,210],line:[1024,82],
      roof:[256,256],brick:[256,256],mesh:[128,128],vinyl:[128,64],blind:[128,64]})[kind];
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const c=cv.getContext('2d');
    function rect(x,y,s,t,col){c.fillStyle=col;c.fillRect(x,y,s,t)}
    function fill(col){rect(0,0,w,h,col)}
    function text(str,x,y,sz,col,max=w*.96,weight=800,stroke){
      signText(c,str,x,y,sz,max,col,stroke,weight);
    }
    function grad(a,b,x=w,y=h){const g=c.createLinearGradient(0,0,x,y);g.addColorStop(0,a);g.addColorStop(1,b);return g}
    function circle(x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
    function poly(pts,col,l=0){c.beginPath();for(let k=0;k<pts.length;k+=2)c.lineTo(pts[k],pts[k+1]);
      if(l){c.lineWidth=l;c.strokeStyle=col;c.stroke()}else{c.closePath();c.fillStyle=col;c.fill()}}
    function mark(x,y,r){c.drawImage(logo,x-r,y-r,2*r,2*r)}
    function stripe(x,y,width,height,columns){
      for(let i=0;i<columns;i++){
        const px=x+width*i/columns,pw=width/columns;
        rect(px+4,y,pw-8,height,'#f3faf9');rect(px+4,y,pw-8,18,denim);
        rect(px+pw*.2,y+28,pw*.6,6,red);
        for(let j=0;j<10;j++)rect(px+16,y+46+j*(height-52)/10,(pw-30)*(.48+.47*Math.abs(Math.cos(i+j*3.7))),4,'#7594aa');
      }
    }
    function tower(x,y,s){
      c.save();c.translate(x,y);c.scale(s,s);
      poly([-104,0,-104,-198,80,-218,80,0],'#fefbf2');poly([80,0,80,-218,145,-198,145,0],'#b6d3e5');
      for(let i=0;i<9;i++){const yy=-18-21*i;
        rect(-69,yy,38,13,'#557087');rect(-20,yy-5,9,11,navy);rect(-5,yy-6,9,11,navy);
        rect(14,yy-10,43,14,'#557087');for(let j=0;j<4;j++)rect(88+14*j,yy-7+j*2,6,9,'#427197');
      }
      text('ĐẠI HỌC ĐỒNG THÁP',6,-227,15,red,149);mark(-89,-213,13);c.restore();
    }
    switch(kind){
    case 'render':{
      const g=grad('#c9cac5','#f0eee7',0,h);
      g.addColorStop(.056,'#e1e3e3');g.addColorStop(.62,'#ebebe7');
      g.addColorStop(.968,'#e3e2dd');fill(g);
      let seed=8719;
      const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      for(let i=0;i<28000;i++){
        const x=rnd()*w,y=rnd()*h;
        rect(x,y,rnd()*2,rnd()*1.5,i%2?'#48291313':'#fffce658');
      }
      for(let j=1;j<=2;j++){
        const y=h*j/3;
        rect(0,y,w,1.66,'#7a7c7728');rect(0,y+1.8,w,1,'#ffffff67');
      }
      for(let j=0;j<57;j++){
        const x=(j%2?w*.87:0)+rnd()*w*.13;
        rect(x,0,rnd()*5,rnd()**3*318,'#4538270a');
      }
      for(let i=0;i<73;i++){
        const x=i%3?rnd()*w:rnd()*w*.122,y=i%3?rnd()*85:rnd()*h;
        for(let j=0;j<7;j++)circle(x+rnd()*8,y+rnd()*6,rnd()*2.76,'#a188612a');
      }
      break;
    }
    case 'menu':
      fill('#fffce9');rect(0,0,w,85,'#bd3227');
      text('CĂN TIN B5',w/2,49,42,white);
      for(const [i,name] of ['CƠM PHẦN','BÚN','BÁNH MÌ','CÀ PHÊ','TRÀ TẮC'].entries()){
        const y=133+78*i;
        circle(47,y,27,i<3?'#e69723':'#78af40');
        circle(47,y,19,i<3?'#fbdb8a':'#dce99b');
        text(name,185,y,28,navy,206);
      }break;
    case 'garage':
      c.beginPath();c.moveTo(0,h);c.lineTo(0,136);c.quadraticCurveTo(w/2,-126,w,136);c.lineTo(w,h);c.closePath();c.clip();
      fill(grad('#18bfe1','#12709d',0,h));mark(w/2,55,39);
      text('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',w/2,118,29,white);
      text('NHÀ XE SINH VIÊN SỐ 3',w/2,204,101,white,w*.915,900,'#11628e');
      rect(0,h-9,w,5,'#9bdfea');break;
    case 'street':
      fill('#084188');rect(4,4,w-8,h-8,white);rect(11,11,w-22,h-22,'#084588');
      mark(62,60,36);text('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',285,63,25,white,361);
      text('ĐƯỜNG',w/2,127,35,white);text('CÔN ĐẢO',w/2,208,75,white);break;
    case 'rules':
      fill('#1176bc');rect(14,14,w-28,h-28,'#fffefb');mark(65,67,33);
      text('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',285,69,24,navy,345);
      text('NỘI QUY',w/2,144,44,red);text('NHÀ XE SINH VIÊN',w/2,192,26,navy);
      ['Để xe đúng nơi quy định','Tắt máy khi vào nhà xe','Giữ vé xe cẩn thận','Khóa xe trước khi rời đi','Giữ lối đi thông thoáng','Giữ gìn vệ sinh chung'].forEach((s,j)=>{
        circle(54,256+j*76,16,denim);text(j+1,54,257+j*76,19,white);
        text(s,273,255+j*76,23,navy,377,600);rect(42,291+j*76,427,2,'#c3ced5');
      });break;
    case 'bud':
      circle(255,267,188,'#fffef2');circle(254,468,136,denim);
      for(const s of [-1,1]){
        circle(250+s*86,605,60,navy);circle(250+s*86,600,54,'#f6f5ec');
        circle(250+s*165,411,64,'#f8f6ef');
        poly([257,210,255+s*65,44,255+s*138,132,255+s*177,80,255+s*176,262],'#e86d9e');
      }
      circle(255,258,157,'#fff3f5');
      poly([195,125,257,13,313,123],'#f694b7');
      for(const s of [-1,1]){
        circle(255+s*59,234,21,navy);circle(249+s*59,228,8,white);circle(255+s*96,271,16,'#f6a1ab');
      }
      c.beginPath();c.arc(253,283,47,0,Math.PI);c.fillStyle='#b52249';c.fill();
      rect(114,400,352,136,'#13497c');rect(120,406,340,124,white);
      text('CHÀO BẠN!',290,449,33,denim);text('DThU',289,498,48,red);break;

    case 'roof':
      fill('#692b21');
      for(let i=0;i<12;i++)for(let j=0;j<6;j++){
        const x=i*w/12,y=j*h/6;
        const g=c.createLinearGradient(x,0,x+w/12,0);
        ['#833224','#b94b35','#d8704b','#b04932','#873124','#a5422e'].forEach((v,n)=>g.addColorStop(n/5,v));
        rect(x,y,22,h/6-2,g);rect(x,y,22,4,'#57191060');rect(x,y+h/6-3,22,1,'#ffda9688');
      }break;
    case 'brick':
      fill('#caa593');
      for(let j=0;j<20;j++)for(let i=-1;i<8;i++)
        rect(i*32+(j%2)*16+.6,j*12.8+.6,30.8,11.5,'hsl(14,42%,'+(43+5*Math.sin(i*23-j*48))+ '%)');
      break;
    case 'blind':case 'vinyl':
      fill(kind==='blind'?'#129789':'#f9f5e9');
      for(let j=0;j<4;j++){rect(j*32,0,16,64,kind==='blind'?'#034d51':'#4683b5');rect(j*32+14,0,3,64,'#13243830')}
      break;
    case 'mesh':
      for(let k=-128;k<=128;k+=32)for(const sign of [-1,1])
        poly([k+(sign<0?128:0),0,k+(sign>0?128:0),128],'#184632',2.2);
      break;
    case 'line':fill(bg);text(title,w/2,h*.55,60,ink,w*.94);break;
    case 'plaque':
      fill('#134b99');rect(6,6,w-12,h-12,white);rect(12,123,w-24,h-135,'#1656b2');
      mark(w/2,35,24);text('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',w/2,80,21,navy);text('DONG THAP UNIVERSITY',w/2,104,15,navy);
      text(title,w/2,236,202,white);break;
    case 'football':{
      fill(grad('#272248','#07172b'));
      for(let j=0;j<9;j++)poly([610,590-j*39,1280,369-j*35],'#4ab9ed55',4);
      for(let k=0;k<56;k++){circle(700+k*11,336-k*3,2.8,'#b8edff');circle(700+k*11,355-k*3,2,'#9ad1ff')}
      circle(5,480,846,grad('#f89a44','#ffe881',430,640));
      poly([0,0,640,0,0,277],'#d4264430');
      text('ĐÓN XEM',372,139,43,white);text('CÚP CHÂU ÂU',376,259,106,white,660,900,'#c18d26');
      rect(95,341,560,76,white);text('ĐỘC QUYỀN VÀ ĐẦY ĐỦ',375,380,44,'#252444',534);
      text('TRÊN',230,482,34,white);text('TV360',461,497,98,white,320);
      text('B Ó N G   Đ Á',1040,95,27,'#e0edf8');text('CHÂU ÂU',1040,145,39,white);
      const silver=grad('#5182a6','#f4ffff',1000,0);
      for(const side of [-1,1]){
        c.beginPath();c.ellipse(1024+side*109,357,56,92,side*.43,0,2*Math.PI);
        c.strokeStyle='#bdd5df';c.lineWidth=16;c.stroke();
      }
      poly([902,254,1146,254,1130,402,1110,452,1044,509,1044,582,1101,615,1101,647,947,647,947,615,1004,582,1004,509,938,452,918,402],silver);
      poly([957,265,1032,265,1019,492,970,420],'#61839a');rect(900,254,248,14,white);
      text('★',1050,381,62,'#eaac35');text('TV360',232,687,42,navy);text('TRỌN VẸN TỪNG KHOẢNH KHẮC',525,691,21,navy,364);break;
    }
    case 'five':
      fill(grad('#ef8d9f','#cb4262',0,h));text('viettel',w/2,107,72,white);c.save();c.translate(350,297);
      c.transform(1,0,-.16,1,0,0);text('5G',0,0,262,white);c.restore();text('CUỘC SỐNG MỚI',w/2,480,72,white);break;
    case 'shop':
      fill(grad('#d6162b','#aa0916'));circle(77,72,49,white);
      text('CỬA HÀNG TIỆN LỢI',564,83,81,white,867,900);
      text('Hân hạnh được phục vụ Quý khách!',652,168,39,'#ffe5bc',680,'italic 600');
      rect(0,206,w,42,white);text('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP     •     783 PHẠM HỮU LẦU     •     CAO LÃNH',457,229,20,'#273844',839);break;
    case 'vstep':
      fill('#f7fbfa');rect(0,0,w,411,grad('#1172b1','#14b1cf',1432,288));
      for(let i=0;i<7;i++)poly([500+100*i,406,930+68*i,0,958+68*i,0],'#ffffff25');
      poly([0,0,829,0,778,127,0,127],white);mark(74,62,52);
      text('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',449,53,42,navy,615);text('DONG THAP UNIVERSITY',449,97,29,red);
      tower(1275,382,1.48);
      for(const [s,y] of [['CÁC KỲ THI ĐÁNH GIÁ',191],['NĂNG LỰC TIẾNG ANH NĂM 2026',280]])
        text(s,516,y,79,white,991,900,navy);
      text('Theo Khung năng lực ngoại ngữ 6 bậc dùng cho Việt Nam (VSTEP)',541,363,35,white,1030);
      ['THỜI GIAN VÀ ĐỊA ĐIỂM','HỒ SƠ DỰ THI','LỊCH THI'].forEach((s,i)=>{
        const x=28+i*497;rect(x,443,449,48,denim);text(s,x+224,470,28,white,420);
      });
      for(const [line,i] of ['Địa điểm thi','Trường Đại học Đồng Tháp','783 Phạm Hữu Lầu, Cao Lãnh','HÌNH THỨC THI','Thi trên máy tính','Nghe, nói, đọc, viết','ĐĂNG KÝ DỰ THI','Thông tin tại trường'].map((l,i)=>[l,i]))
        text(line,250,535+i*49,28,[0,3,6].includes(i)?red:navy,441,600);
      stripe(517,508,466,377,1);
      for(let i=0;i<12;i++){rect(1022,505+i*34,449,32,i%2?'#e0f2fe':'#cee7f7');
        text('Tháng '+(i+1),1100,522+i*34,18,navy);text('VSTEP',1280,522+i*34,17,denim);text('3  •  4  •  5',1410,522+i*34,17,navy)}
      rect(0,933,w,7,red);rect(0,944,w,16,denim);break;
    case 'hsk':
      fill(grad('#119666','#007757'));mark(149,62,35);text('HSK     BCT     YCT',475,63,42,white);
      text('欢迎参加 HSK 考试',w/2,169,72,white);text('同塔大学 HSK 考点',w/2,255,62,white);
      text('Dong Thap University HSK Test Center',w/2,338,40,white);
      text('Welcome!',w/2,398,32,'#effccb');
      rect(0,461,w,157,'#2f80ab');poly([0,500,175,463,897,535,960,572,0,600],'#5e9c46');
      for(let k=0;k<10;k++){rect(124+54*k,518,57,65,'#d8f6f2');rect(124+54*k,503,57,17,'#d05239');for(let j=0;j<3;j++)rect(137+k*54,524+19*j,35,11,navy)}
      tower(745,590,.75);rect(0,600,w,40,'#e7763d');text('783 Phạm Hữu Lầu, Cao Lãnh, Đồng Tháp',w/2,620,21,white);break;
    case 'notice':
      fill('#adc5d2');stripe(0,0,w,h,6);for(let i=0;i<6;i++){
        rect(9+i*192,40,174,41,i===3?'#efb929':'#4da7cc');
        text(['HỌC VỤ','SINH VIÊN','THÔNG BÁO','LỊCH HỌC','ĐÀO TẠO','TIN MỚI'][i],96+192*i,61,19,white)
      }break;
    case 'seal':
      fill(white);mark(231,55,44);text('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',558,35,28,navy);
      text('DONG THAP UNIVERSITY',558,72,20,red);
      for(let j=0;j<4;j++){
        rect(26+j*249,107,231,152,'#e9f1f6');text('UPM',142+j*249,147,39,'#25837f');
        text(['Dong Thap University','Mathematics Education','Biology Education','Physics Education'][j],142+j*249,188,15,navy,217);
        text('★  ★  ★  ★',142+j*249,222,22,'#79a598');
      } break;
    case 'relief':{
      fill('#758595');
      const gold=grad('#f2cd79','#775028');
      for(const [r,col] of [[166,'#433121'],[160,gold],[151,'#92682d'],[144,gold],[116,'#674921'],[108,gold],[91,'#533d26']])circle(247,278,r,col);
      for(let i=0;i<36;i++){let a=i*Math.PI/18;circle(247+130*Math.cos(a),278+130*Math.sin(a),7,'#604621')}
      const pts=[];for(let k=0;k<28;k++){const a=Math.PI*k/14,r=k%2?38:88;pts.push(247+r*Math.cos(a),278+r*Math.sin(a))}
      poly(pts,gold);
      const boat=[21,334,93,365,372,372,462,278,478,315,410,407,365,424,126,421];
      poly(boat,'#422f18',13);poly(boat,gold);
      for(let j=0;j<4;j++){const x=129+62*j;circle(x,302,15,'#412912');poly([x,318,x-9,351,x+31,369,x+64,499],'#503622',15);poly([x,318,x-9,351,x+31,369,x+64,499],gold,8)}
      for(let i=-2;i<=2;i++){c.beginPath();c.ellipse(274+i*39,557,31,86,i*.52,0,Math.PI*2);c.fillStyle=gold;c.fill();c.lineWidth=6;c.strokeStyle='#554222';c.stroke()}
      break;
    }
    case 'motto':
      fill(white);mark(91,92,75);text('TRIẾT LÝ GIÁO DỤC CỦA TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',840,49,42,navy,1300);
      text('KIẾN TẠO - CHUYÊN NGHIỆP - HỘI NHẬP',840,124,70,red,1300);break;
    case 'arc':
      fill('#124d95');rect(0,4,w,4,white);rect(0,h-8,w,4,white);mark(106,79,53);mark(w-106,79,53);
      text('KIẾN TẠO - CHUYÊN NGHIỆP - HỘI NHẬP',w/2,87,95,white,1664);break;
    case 'love':{
      const g=grad('#ffffff','#0a4297',0,h);g.addColorStop(.47,white);g.addColorStop(.48,'#1158ae');g.addColorStop(1,'#0a4297');
      text('I',57,126,245,g,90);text('DThU',690,126,253,g,657,900);
      c.beginPath();c.moveTo(229,218);c.bezierCurveTo(43,91,161,-15,229,64);c.bezierCurveTo(297,-15,415,91,229,218);
      c.fillStyle='#db2032';c.fill();break;
    }
    case 'canteen':
      fill(white);text('CĂN TIN',w/2,93,137,'#303278',665,900);text('TRƯỜNG ĐẠI HỌC ĐỒNG THÁP',w/2,178,25,navy);
      for(const x of [92,930]){
        circle(x,112,55,'#7fb848');circle(x,112,42,'#fffce2');
        for(let i=-1;i<=1;i++)circle(x+i*32,49+i*i*8,29,'#75c259');
        for(const i of [-1,1])circle(x+i*15,108,6,navy);
        poly([x-16,128,x,136,x+16,128],navy,4);
      }break;
    }
    const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    t.wrapS=t.wrapT=T.RepeatWrapping;cache.set(id,t);return t;
  };
}
