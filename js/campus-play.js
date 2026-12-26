const lines={
 settings:'M10 2h4l.6 2.2 2.2 1.2 2.3-.5 2 3.5-1.7 1.7v3.8l1.7 1.7-2 3.5-2.3-.5-2.2 1.2L14 22h-4l-.6-2.2-2.2-1.2-2.3.5-2-3.5 1.7-1.7v-3.8L2.9 8.4l2-3.5 2.3.5 2.2-1.2ZM15.4 12a3.4 3.4 0 1 0-6.8 0 3.4 3.4 0 1 0 6.8 0Z',
 close:'M6 6l12 12M6 18 18 6',next:'m9 5 7 7-7 7',down:'m6 9 6 6 6-6',
 pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0Zm-2 5 6 6',
 play:'m7 4 13 8-13 8z',stop:'M5 5h14v14H5Z',pause:'M8 5v14m8-14v14',
 expand:'M14 4h6v6m-6 0 6-6M4 14v6h6m0-6-6 6',
 fly:'m3 6 5-2 8 3 5-2v13l-5 2-8-3-5 2zm5-2v13m8 3V7',
 audio:'M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8m3-11q6 7 0 14',
 silent:'M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 dusk:'M2 16h20M5 20h14M7 13a5 5 0 0 1 10 0M12 2v3m-8 1 2 2m12 0 2-2M2 12h1m18 0h1',
 moon:'M10 3a9.4 9.4 0 1 0 11 11A9 9 0 0 1 10 3Zm7 0v5m-2.5-2.5h5',
 arrow:'M12 2 4 21l8-4 8 4z',check:'m4 13 5 5L20 6',
 key:'M2 5h20v14H2ZM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8',
 mail:'M2 5h20v14H2ZM2 5l10 8L22 5M2 19l7-8m6 0 7 8',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 stamp:'M4 20h16M3 16v-2l7-2-1-5a3.16 3.16 0 1 1 6 0l-1 5 7 2v2Z'
};
export const icon=name=>'<svg class="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+lines[name]+'"/></svg>';
const $=id=>document.getElementById(id);
const buttons=(selector,fn)=>document.querySelectorAll(selector).forEach(fn);
const editable=e=>e.target.closest?.('select,textarea,input,[contenteditable]');
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const KEY='dthu-postmarks-v1';
function thumb(s){return 'textures/views/'+s.key+'.webp'}
function read(){
  try{const arr=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(arr)?arr:[]}catch{return []}
}
async function postcard(stop,all,save){
  const pic=new Image();pic.src=stop.photo;await pic.decode();
  const c=document.createElement('canvas');c.width=1600;c.height=1080;
  const k=c.getContext('2d');
  k.fillStyle='#fff5df';k.fillRect(0,0,1600,1080);
  k.save();k.beginPath();k.rect(40,40,1520,770);k.clip();
  const scale=Math.max(1520/pic.width,770/pic.height);
  k.drawImage(pic,800-pic.width*scale/2,425-pic.height*scale/2,pic.width*scale,pic.height*scale);
  k.restore();
  k.fillStyle='#1b5551';k.font='800 66px "Be Vietnam Pro"';k.fillText(stop.title,52,915,970);
  k.font='700 29px "Be Vietnam Pro"';k.fillText('ĐẠI HỌC ĐỒNG THÁP   /   CAO LÃNH',56,987);
  k.fillStyle=stop.ink;k.fillRect(55,1020,225,5);
  k.lineWidth=4;k.strokeStyle='#be5846';k.setLineDash([15,12]);
  k.beginPath();k.moveTo(980,845);k.lineTo(980,1034);k.stroke();
  k.fillStyle='#775f4f';k.font='700 27px "Be Vietnam Pro"';k.fillText('DThU 3D   /   0'+(stop.index+1),1040,925);
  k.font='400 25px "Be Vietnam Pro"';k.fillText(all?'Trọn bộ 5 dấu':stop.motto,1040,975);
  k.translate(1410,891);k.rotate(-.18);k.fillStyle='#fff5df';k.beginPath();k.arc(0,0,152,0,7);k.fill();
  k.drawImage(stop.art,-154,-154,308,308);
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.94));
  if(!blob)throw Error();
  return save(blob,'DThU-'+stop.key+'.jpg');
}
export function playUI(api){
  const {stops,clear}=api,got=new Set(read().filter(k=>stops.some(s=>s.key===k)));
  let current=stops.find(s=>!got.has(s.key))||stops[0],near=null,frameTime=-10,prev='';
  const book=$('book'),help=$('keys-help'),body=document.body;
  const count=()=>got.size+'/'+stops.length;
  const show=(el,value)=>{if(el.hidden===value)el.hidden=!value};
  const text=(e,str)=>{if(e.textContent!==str)e.textContent=str};
  const tools=['dirb','placesb','moreb','daybutton','journal','phone-toggle'];
  const toggle=(id,on)=>$(id).setAttribute('aria-expanded',String(on));
  function close(){
    api.setMenu('more',false);api.setMenu('places',false);
    $('side').hidden=true;$('tod').hidden=true;
    $('dirb').classList.remove('on');$('daybutton').classList.remove('on');
    tools.forEach(k=>toggle(k,false));
    if(book.open)book.close();
    if(help.open)help.close();
  }
  function isOpen(id){
    return {dirb:!$('side').hidden,placesb:body.classList.contains('menu-places'),
      moreb:body.classList.contains('menu-more'),daybutton:!$('tod').hidden,
      journal:book.open,'phone-toggle':$('dphone').classList.contains('show')}[id];
  }
  const options=['settings','wardrobe','about','cert','cardview','lg-ov','liftpanel'];
  const panels=options.map($).filter(Boolean);
  const blocked=()=>book.open||help.open||!$('side').hidden||$('mini').classList.contains('big')||
    panels.some(el=>!el.hidden)||$('dphone').classList.contains('show')||!!$('hud-edit-overlay');
  buttons('[data-icon]',e=>e.innerHTML=icon(e.dataset.icon));
  $('dirb').querySelector('i').innerHTML=icon('search');
  $('mxb').innerHTML=icon('expand');$('tour').querySelector('i').innerHTML=icon('play');
  $('mxb').setAttribute('aria-label','Phóng to bản đồ');
  const walkIcon=$('walk').querySelector('i').innerHTML;
  const locations={cuahang:'Biển Chị Cương',nhaxe1:'Nhà xe số 1',canteenfront:'Căn tin Chị Cương',gatebout:'Ngoài cổng B',...{"docsoi": "Dốc bên trái H1", "daosen": "Đá và sen", "vomxanh": "Hướng B5", "toancanhh1": "Toàn cảnh sân H1"},...{"letraobang": "Lễ trao bằng H1", "daitan": "Sen hồng", "quacong": "Qua cổng chào", "banghoa": "Góc chụp kỷ niệm", "loihoclieu": "Lối sang Học liệu", "vienho": "Bờ hồ H1", "honbo": "Hòn non bộ", "hacsen": "Vườn nhìn về B4"},buoitoi:'Cửa hàng tối',b5dem:'B5 lên đèn',daya1:'Dãy A1',loia1:'Đường trước A1',congchao:'Cổng chào',dongthap:'Chữ Đồng Tháp',sanhh1:'Sảnh H1',hosen:'Hồ sen',vuonhac:'Vườn hạc',hoclieu:'Trung tâm Học liệu',tuh1:'Từ bậc thềm',kvdrone:'H3 từ trên cao',kvwing:'Cánh trái H3',kvlake:'Từ Hồ Con Rùa',kvfield:'H3 và sân bóng',kvside:'Hông nhà H3',kvfoyer:'Sảnh H3',kvroof:'Mái H3',kvyard:'Sân H3',kvterrace:'Ban công H3',glass:'Góc kính A1',h1front:'Mái vòm H1',a1:'Sảnh A1',condao:'Đường Côn Đảo',caheo:'Hồ cá heo B1',gatec:'Cổng C',nhaxe3:'Nhà xe số 3',...{"gateb": "Cổng B", "court": "Sân B2 – B3", "store": "Cửa hàng", "b5": "Căn tin B5", "b1": "Giảng đường B1", "b2": "Giảng đường B2", "b3": "Phòng Truyền thống", "b4": "Giảng đường B4", "arch": "Vòm cờ", "full": "Toàn cảnh dãy B", "tennis": "Sân lưới", "balcony": "Hành lang B1", "lane": "Đường Cổng B"},gate:'Cổng A',model:'Sa bàn',campus:'Sân trường',arcade:'Hành lang H1',photo:'Flycam H1',top:'Bản đồ',river:'Góc cầu',over:'Tổng quan',pitch:'Sân bóng',stand:'Khán đài',miniature:'Góc sa bàn',square:'Sân A7',plan:'Sân H1 – A4'};
  for(const s of stops)locations[s.key]=s.title;
  
  buttons('#views [data-v]',b=>{
    const id=b.dataset.v;
    b.style.backgroundImage='linear-gradient(0deg,#041b20e8,transparent 88%),url("textures/views/'+id+'.webp")';
    b.onclick=wrap(b.onclick,()=>{close();clear()});
  });
  function wrap(fn,start){
    return function(ev){start();return fn?.call(this,ev)};
  }
  $('options').onclick=()=>document.querySelector('#ui .title').click();
  for(const id of tools){
    const btn=$(id);
    if(id!=='phone-toggle')btn.onclick=()=>{
      const open=isOpen(id);
      close();if(open)return;
      clear();
      if(id!=='daybutton'){api.stopTour();api.unselect()}
      toggle(id,true);
      if(id==='placesb'||id==='moreb')api.setMenu(id==='placesb'?'places':'more',true);
      if(id==='dirb'){
        $('side').hidden=false;btn.classList.add('on');
        if(matchMedia('(pointer:fine)').matches)$('q').select();
      }
      if(id==='daybutton'){$('tod').hidden=false;btn.classList.add('on')}
      if(id==='journal'){
        current=near&&!got.has(near.key)?near:stops.find(s=>!got.has(s.key))||near||current;
        display();book.showModal();
      }
    };
  }
  $('closehelp').onclick=$('closebook').onclick=close;
  for(const dlg of [book,help]){
    dlg.addEventListener('click',e=>{if(e.target===dlg){
      const rect=dlg.getBoundingClientRect();
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)close()
    }});
    dlg.addEventListener('close',()=>toggle('journal',false));
  }
  $('help').onclick=()=>{close();clear();help.showModal()};
  $('instructions-list').innerHTML=[
    ['W A S D','Di chuyển hoặc dùng cần tròn'],['Shift','Chạy nhanh hoặc tăng tốc xe'],['Space','Nhảy hoặc bốc đầu xe'],['E','Lên hoặc xuống xe'],['V','Đổi góc nhìn khi đi bộ'],['G','Hoá chim sẻ: Space bay lên, C hạ xuống, chạm mái hay cành cây để đậu'],['C','Ngồi hoặc đứng lên'],['O','Nhân vật và túi đồ'],['J','Mở sổ hành trình'],['F','Đóng dấu tại trạm'],['/','Tìm địa điểm'],['B','Bản đồ lớn'],['N','Tên các tòa nhà'],['H','Ẩn hoặc hiện giao diện'],['M','Nhạc nền'],['Esc','Đóng bảng hoặc thoát đi bộ']
  ].map(([key,title])=>'<div><kbd>'+key+'</kbd>'+title+'</div>').join('');
  $('instructions-list').insertAdjacentHTML('beforeend','<p>Kéo để xoay, chụm hai ngón để thu phóng. Chạm mặt đất khi đi bộ để tự đi tới. Chọn phong bì trên bản đồ để đến trạm dấu.</p>');
  buttons('.dismiss',el=>el.addEventListener('click',close));
  buttons('#dock button:not(#dirb,#placesb,#moreb),#quick button,#tools button,#ui .title,#mxb',el=>el.addEventListener('click',()=>{close()},true));
  function dismissPanels(){
    if(tools.slice(0,4).some(isOpen)||!$('card').hidden||!$('panel').hidden||isOpen('phone-toggle')){
      close();api.unselect();
      if(!$('panel').hidden)$('info').click();
      if(isOpen('phone-toggle'))$('phone-toggle').click();
      return true;
    }
    return false;
  }
  function touchPress(e,camera,ray,nd){
    const s=nearest();if(!s)return false;
    nd.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
    ray.setFromCamera(nd,camera);
    const hit=ray.intersectObject(s.root,true).find(h=>h.object.visible);
    if(!hit)return false;
    const pet=hit.object.parent?.userData.pet;
    if(pet){pet();return true}
    if(got.has(s.key)){$('journal').click();current=s;display()}
    else claim(s);
    return true;
  }
  for(const el of panels)new MutationObserver(()=>{if(!el.hidden)clear()}).observe(el,{attributes:true,attributeFilter:['hidden']});
  new MutationObserver(()=>{if(isOpen('phone-toggle'))clear();toggle('phone-toggle',isOpen('phone-toggle'))}).observe($('dphone'),{attributes:true,attributeFilter:['class']});
  const search=$('q');
  function query(t){
    search.value=t;search.dispatchEvent(new Event('input'));search.focus();search.select();
  }
  $('clearQ').onclick=()=>query('');
  for(const q of ['A4','H2','Khát Vọng','Futsal']){
    const btn=document.createElement('button');btn.textContent=q;btn.onclick=()=>query(q);$('shortlist').append(btn)
  }
  search.addEventListener('input',()=>{$('dir').scrollTop=0});
  $('dir').addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();e.target.click()}
  });
  function updateScore(){
    $('score').textContent=count();
    $('segments').innerHTML=stops.map(s=>'<i class="'+(got.has(s.key)?'found':'')+'"></i>').join('');
    $('journal').setAttribute('aria-label','Sổ hành trình · '+count()+' dấu');
  }
  function nearest(){
    const {walk,point}=api.state;
    if(!walk||point.y>2.1)return null;
    return stops.find(s=>distance(point,s)<=4.65)||null;
  }
  function display(){
    const all=got.size===stops.length;
    $('instructions').textContent=all?'Đã đủ 5 con dấu! Chọn một dấu để tải bưu thiếp kỷ niệm.':'Mỗi trạm có một con dấu và một tấm bưu thiếp riêng.';
    $('stamps').replaceChildren();
    for(const s of stops){
      const b=document.createElement('button');b.classList.toggle('collected',got.has(s.key));
      b.setAttribute('aria-pressed',String(current===s));b.title=s.title;
      b.setAttribute('aria-label',s.title+(got.has(s.key)?' · Đã đóng dấu':' · Chưa đóng dấu'));
      b.append(s.art);
      const caption=document.createElement('span');caption.textContent=['Cổng A','H1 – A4','Khát Vọng','H2','Futsal'][s.index];
      b.append(caption);
      b.onclick=()=>{current=s;display();$('stamps').children[s.index].focus({preventScroll:true})};
      $('stamps').append(b);
    }
    const marked=got.has(current.key);
    $('scenePic').style.backgroundImage='url("'+thumb(current)+'")';
    $('sceneInfo').innerHTML='<small>TRẠM 0'+(current.index+1)+'   /   05</small><b>'+current.title+'</b><span>'+
      (marked?icon('check')+' Đã đóng dấu':current===nearest()?'Bạn đang ở trạm':current.motto)+'</span>';
    const actions=$('bookActions');actions.replaceChildren();
    function add(label,glyph,fn,primary=false){
      const b=document.createElement('button');b.innerHTML=icon(glyph)+label;b.onclick=fn;
      if(primary)b.className='primary';actions.append(b);return b;
    }
    if(marked){
      if(!all)add('Trạm tiếp','next',()=>{current=stops.find(s=>!got.has(s.key));display()});
      const download=add('Tải bưu thiếp','save',async()=>{
        download.disabled=true;
        try{await postcard(current,all,api.saveBlob)}
        catch{$('storage').textContent='Chưa lưu được ảnh. Hãy thử lại.'}
        finally{download.disabled=false}
      },true);
    }else if(nearest()===current)add('Đóng dấu','stamp',()=>claim(current),true);
    else{
      add('Đến ngay','pin',()=>{close();api.start(current)});
      add('Đi theo lộ trình','arrow',()=>{close();api.route(current)},true);
    }
  }
  function claim(s){
    if(!s||s!==nearest()||got.has(s.key))return;
    if(api.state.nav)$('navx').click();
    current=s;got.add(s.key);api.chime();updateScore();$('press').hidden=true;
    try{localStorage.setItem(KEY,JSON.stringify([...got]))}
    catch{$('storage').textContent='Trình duyệt chỉ giữ tiến độ trong lần chơi này.'}
    display();
    if(!book.open)book.showModal();
    const e=$('stamps').children[s.index].firstElementChild;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)e.animate([
      {transform:'scale(2) rotate(-24deg)',opacity:0},{transform:'scale(.88) rotate(7deg)',opacity:1,offset:.68},{transform:'scale(1)'}
    ],{duration:400,easing:'ease-out'});
  }
  $('press').onclick=()=>claim(nearest());
  updateScore();
  // Keyboard focus stays with text fields and dialogs. Esc closes the top layer first.
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing||body.classList.contains('pk-on')||body.classList.contains('bd-on'))return;
    const stop=()=>{e.preventDefault();e.stopImmediatePropagation()};
    if(e.key==='Escape'){
      if($('mini').classList.contains('big'))return;
      if(book.open||help.open||tools.slice(0,4).some(isOpen)){close();stop();return}
      if(isOpen('phone-toggle')){$('phone-toggle').click();stop();return}
      if(!$('settings').hidden||!$('cardview').hidden||!$('cert').hidden){return}
      for(const [panel,btn] of [['wardrobe','wardx'],['about','ax'],['liftpanel','liftx'],['panel','info']]){
        if($(panel)&&!$(panel).hidden){$(btn).click();stop();return}
      }
      if(!$('shotmenu').hidden){$('shotmenu').hidden=true;stop();return}
      if(!$('card').hidden){api.stopTour();api.unselect();stop();return}
      if(api.state.nav){$('navx').click();stop();return}
      return;
    }
    if(e.target===search&&(e.key==='Enter'||e.key==='ArrowDown')){
      const row=$('dir').querySelector('a');
      if(e.key==='Enter'){search.blur();row?.click()}else row?.focus();
      stop();return;
    }
    if(editable(e)||blocked()){
      if(!editable(e)&&!e.target.closest?.('#dir')&&!['Tab','Space','Enter'].includes(e.code))e.stopImmediatePropagation();
      return;
    }
    if(e.repeat||body.classList.contains('clean'))return;
    const action={KeyJ:'journal',KeyB:'mxb',Slash:'dirb',KeyV:'view-cycle',KeyF:'press'}[e.code];
    if(action&&(!$(action).hidden)&&(action!=='view-cycle'||api.state.walk)){
      stop();$(action).click();if(action==='dirb'&&!$('side').hidden)search.focus()
    }
  },true);
  function refresh(t){
    if(t-frameTime<.08)return;
    frameTime=t;
    const {walk,point,riding,nav,viewName,sel,hour,playerView,runOn}=api.state;
    near=nearest();
    const canStamp=near&&!got.has(near.key)&&!nav&&!blocked()&&$('card').hidden;
    show($('press'),!!canStamp);
    if(canStamp&&$('press').dataset.key!==near.key){
      $('press').dataset.key=near.key;
      $('press').innerHTML='<kbd>F</kbd>'+icon('stamp')+'Đóng dấu · '+near.title;
    }
    if(nav){
      $('compass').style.transform='rotate('+api.aim()+'rad)';
      const btn=$('pauseRoute'),act=nav.paused?'Tiếp tục':'Tạm dừng';
      if(btn.dataset.action!==act){
        btn.dataset.action=act;btn.title=act;btn.setAttribute('aria-label',act);btn.innerHTML=icon(nav.paused?'play':'pause');
      }
    }
    const secs=Math.round(hour*60)%1440,time=String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0');
    const tour=!walk&&viewName==='condao'&&!sel;
    const along=nav?.promenade?(point.x < -76?'Sân Futsal':point.x < -59?'Nhà xe số 3':point.x < -42?'Giảng đường B1':point.x < -30?'Hồ cá heo':'Cổng B'):null;
    const loc=walk?(along||near?.title||'Khuôn viên'):(sel?.n||locations[viewName]||'Khuôn viên');
    const flying=api.state.flying,key=[flying,walk,riding,loc,time,playerView,runOn,tour,!!along].join('.');
    if(key===prev)return;
    prev=key;text($('digital'),time);
    $('dayglyph').innerHTML=icon(hour>=18.5||hour<5.8?'moon':hour>=16||hour<7?'dusk':'sun');
    text($('district'),loc+' · Cao Lãnh');
    const button=$('walk');
    button.querySelector('i').innerHTML=walk?icon('fly'):walkIcon;
    text(button.querySelector('.t'),walk?'Toàn cảnh':tour?'Đi theo tuyến':'Khám phá');
    button.title=walk?'Trở lại toàn cảnh':tour?'Đi bộ từ sân Futsal tới Cổng B':'Khám phá bằng cách đi bộ';
    text($('bike').querySelector('.t'),riding?'Xuống xe':'Xe đạp');
    $('run').setAttribute('aria-pressed',String(runOn));
    $('guide').innerHTML=tour?'<span>Futsal → Cổng B</span><i></i><span>Đi bộ tự động · 1 phút</span>':
      along?'<span>Kéo để nhìn quanh</span><i></i><span><kbd>WASD</kbd> Tự đi</span><i></i><span><kbd>Shift</kbd> Đi nhanh</span>':!walk?'<span>Kéo để xoay</span><i></i><span>Cuộn để thu phóng</span><i></i><span><kbd>B</kbd> Bản đồ</span>':
      flying?'<span><kbd>WASD</kbd> Bay theo hướng nhìn</span><span><kbd>Space</kbd> Lên</span><span><kbd>C</kbd> Xuống</span><span><kbd>Shift</kbd> Nhanh</span><span><kbd>G</kbd> Về người</span>':
      riding?'<span><kbd>WASD</kbd> Lái xe</span><span><kbd>Shift</kbd> Tăng tốc</span><span><kbd>E</kbd> Xuống xe</span>':
      '<span><kbd>WASD</kbd> Di chuyển</span><span><kbd>Shift</kbd> Chạy</span><span><kbd>Space</kbd> Nhảy</span><span><kbd>V</kbd> Góc nhìn</span>';
  }
  function drawPins(k,map,scale){
    const full=$('mini').classList.contains('big');
    k.save();
    for(const s of stops){
      const [x,y]=map(s.x,s.z);
      k.save();k.translate(x,y);k.scale(scale,scale);
      k.beginPath();k.arc(0,0,full?9:4.4,0,7);k.lineWidth=full?1.5:1;k.strokeStyle='#fffae9';
      k.fillStyle=got.has(s.key)?'#2cb396':'#ffc44d';k.fill();k.stroke();
      if(full){k.strokeStyle='#163c3e';k.lineWidth=1.3;k.stroke(new Path2D(got.has(s.key)?'M-4 0l3 3 5-6':'M-5-3h10v6H-5ZM-5-3 0 1 5-3'))}
      k.restore();
    }
    k.restore();
  }
  return {got,blocked,close,refresh,drawPins,touchPress,dismissPanels};
}
