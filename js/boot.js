window.openExt=url=>{
  const capacitor=window.Capacitor;
  if(capacitor?.isNativePlatform?.())location.href=url;
  else window.open(url,'_blank','noopener');
};

window.DTHULoad={
  completed:0,
  total:23,
  failures:[],
  update(){
    const percent=Math.floor(this.completed/this.total*100);
    document.getElementById('load-fill').style.width=percent+'%';
    document.getElementById('load-percent').textContent=percent+'%';
    document.querySelector('.progress-track').setAttribute('aria-valuenow',percent);
  },
  step(label,failed){
    this.completed=Math.min(this.completed+1,this.total-1);
    if(failed)this.failures.push(label);
    this.update();
    document.getElementById('load-status').textContent=this.completed<this.total-1
      ?'Đang tải '+label+'…':'Đang dựng khuôn viên 3D…';
  },
  ready(){
    this.completed=this.total;
    this.update();
    document.getElementById('load-status').textContent=this.failures.length
      ?'Đã sẵn sàng · Một số tài nguyên đang dùng bản dự phòng':'Đã sẵn sàng';
    setTimeout(()=>{
      const loader=document.getElementById('loader');
      loader.classList.add('done');
      loader.setAttribute('aria-hidden','true');
    },250);
  },
  fail(message){
    const loader=document.getElementById('loader');
    loader.classList.add('failed');
    document.getElementById('load-status').textContent=message;
  },
};

document.addEventListener('DOMContentLoaded',()=>{
  if(location.protocol==='file:'){
    window.DTHULoad.fail('Hãy chạy python -m http.server 3000 trong thư mục game, rồi mở http://localhost:3000.');
    return;
  }
  import('./main.js?v=18').catch(error=>{
    console.error(error);
    if(!document.getElementById('loader').classList.contains('failed')){
      window.DTHULoad.fail('Không mở được khuôn viên. Hãy tải lại trang để thử lại.');
    }
  });
});
