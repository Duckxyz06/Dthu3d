(function(){
 const mini=document.getElementById('mini'),button=document.getElementById('mxb'),canvas=document.getElementById('mc');if(!mini||!button||!canvas)return;
 const backdrop=document.createElement('div');backdrop.id='map-modal-backdrop';backdrop.hidden=true;document.body.appendChild(backdrop);
 let previous=null,transition=null,serial=0,visibilityBefore=null;const props=['position','left','top','right','bottom','transform','margin'];
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 button.addEventListener('click',()=>{const r=mini.getBoundingClientRect(),shot=document.createElement('canvas');shot.width=canvas.width;shot.height=canvas.height;shot.getContext('2d').drawImage(canvas,0,0);transition={r,shot,opening:!mini.classList.contains('big')}},true);
 function animateMap(from){if(!from||reduced())return;const r=from.r;if(!r.width||!r.height)return;
  // Crossfade tại chỗ: không kéo hình chữ nhật xuyên màn hình nên không để lại vệt tối.
  const ghost=document.createElement('div');ghost.setAttribute('aria-hidden','true');
  Object.assign(ghost.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',zIndex:'2147482002',overflow:'hidden',pointerEvents:'none',borderRadius:from.opening?'50%':'12px'});
  Object.assign(from.shot.style,{display:'block',width:'100%',height:'100%'});ghost.appendChild(from.shot);document.body.appendChild(ghost);
  const a=ghost.animate([{opacity:1},{opacity:0}],{duration:190,easing:'ease-out',fill:'forwards'});a.finished.then(()=>ghost.remove(),()=>ghost.remove());
  mini.animate([{opacity:0},{opacity:1}],{duration:240,easing:'ease-out'});
 }
 function update(){const big=mini.classList.contains('big');
  if(big){if(!previous)previous=Object.fromEntries(props.map(p=>[p,[mini.style.getPropertyValue(p),mini.style.getPropertyPriority(p)]]));for(const [p,v] of Object.entries({position:'fixed',left:'50%',top:'50%',right:'auto',bottom:'auto',transform:'translate(-50%, -50%)',margin:'0'}))mini.style.setProperty(p,v,'important');backdrop.hidden=false;backdrop.style.pointerEvents='auto';if(!reduced())backdrop.animate([{opacity:0},{opacity:1}],{duration:240,fill:'none'});button.setAttribute('aria-label','Thu nhỏ bản đồ')}
  else{backdrop.style.pointerEvents='none';if(!backdrop.hidden&&!reduced()){const a=backdrop.animate([{opacity:1},{opacity:0}],{duration:240,fill:'forwards'});a.finished.then(()=>{if(!mini.classList.contains('big'))backdrop.hidden=true;a.cancel()},()=>{})}else backdrop.hidden=true;
   if(previous){for(const p of props){const [v,q]=previous[p];if(v)mini.style.setProperty(p,v,q);else mini.style.removeProperty(p)}previous=null}button.setAttribute('aria-label','Phóng to bản đồ')}
  const old=transition;transition=null;animateMap(old);requestAnimationFrame(()=>{if(typeof window.mScale==='function')window.mScale()});
 }
 new MutationObserver(update).observe(mini,{attributes:true,attributeFilter:['class']});backdrop.addEventListener('click',()=>button.click());document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mini.classList.contains('big')){e.preventDefault();e.stopImmediatePropagation();button.click()}},true);update();
})();

