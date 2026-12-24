// Pháp lý: hộp đồng ý Điều khoản khi mở app lần đầu (+ hộp hỏi lại khi "Không đồng ý") và trang Pháp lý trong menu Thêm.
// App không thu thập dữ liệu: chỉ lưu phiên bản điều khoản + thời điểm đồng ý trên máy (localStorage) làm bằng chứng đồng ý.
(function(){
'use strict';
const TERMS_VERSION='1.0',TERMS_DATE='29/11/2026',KEY='dthu_terms';
const native=()=>{const C=window.Capacitor;return !!(C&&C.isNativePlatform&&C.isNativePlatform())};
// trang web đầy đủ (GitHub Pages) – cũng là URL chính sách quyền riêng tư khai trên Google Play
const SITE='https://duckxyz06.github.io/Dthu3d/',PAGES=[SITE+'dieu-khoan.html',SITE+'quyen-rieng-tu.html'];
const openWeb=i=>{const u=native()?PAGES[i]:PAGES[i].replace(SITE,'');
 if(window.openExt)window.openExt(u);else window.open(u,'_blank','noopener')};
const get=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}};
const SECTIONS=[
 ['Điều khoản',`<p><b>1. Phạm vi.</b> University Map Simulator là sơ đồ 3D khuôn viên Trường Đại học Đồng Tháp do sinh viên thực hiện, phát hành miễn phí.</p>
  <p><b>2. Không chính thức.</b> Ứng dụng không đại diện cho nhà trường; thông tin trong game chỉ để tham khảo.</p>
  <p><b>3. Sử dụng.</b> Không dùng ứng dụng, ảnh hay video tạo từ ứng dụng để đăng tải nội dung vi phạm pháp luật, sai sự thật hoặc xúc phạm người khác.</p>
  <p><b>4. Thời gian chơi.</b> Người dưới 18 tuổi nên chơi không quá 60 phút mỗi ngày.</p>
  <p><b>5. Thay đổi.</b> Khi điều khoản thay đổi, ứng dụng sẽ hỏi lại sự đồng ý của bạn.</p>`],
 ['Quyền riêng tư',`<p><b>Không thu thập.</b> Ứng dụng không có tài khoản, quảng cáo, công cụ phân tích hay theo dõi; không gửi dữ liệu cá nhân của bạn đi đâu.</p>
  <p><b>Lưu trên máy.</b> Tên nhân vật, trang phục, cài đặt, ảnh/video tạo từ cảnh 3D và lần đồng ý điều khoản chỉ nằm trên thiết bị của bạn.</p>
  <p><b>Quyền truy cập.</b> Chỉ dùng Internet để mở website của trường khi bạn bấm vào liên kết. Bản web tải phông chữ và thư viện 3D cùng với các tệp game.</p>
  <p><b>Quyền của bạn.</b> Bấm "Xoá dữ liệu trên máy" để xoá toàn bộ dữ liệu ứng dụng đã lưu trên thiết bị này bất cứ lúc nào.</p>`],
 ['Ghi công',`<p><b>Logo, tên trường, hình ảnh khuôn viên.</b> Thuộc Trường Đại học Đồng Tháp.</p>
  <p><b>Logo Đoàn Thanh niên, Hội Sinh viên.</b> Thuộc các tổ chức tương ứng.</p>
  <p><b>Nhạc nền.</b> Bản quyền thuộc tác giả và đơn vị sở hữu bản ghi âm.</p>
  <p><b>Thư viện mã nguồn mở.</b> three.js (MIT), Capacitor (MIT); phông chữ Be Vietnam Pro và Great Vibes (SIL Open Font License).</p>`],
 ['Liên hệ',`<p><b>Nhà phát triển.</b> Nguyễn Việt Đức (Duck06xyz).</p>
  <p><b>Góp ý, khiếu nại bản quyền, yêu cầu gỡ nội dung.</b> Gửi email tới <a href="mailto:nguyenvietduc06xyz@gmail.com">nguyenvietduc06xyz@gmail.com</a> kèm mô tả; phản hồi trong 7 ngày làm việc.</p>`]];

const css=document.createElement('style');css.textContent=`
#lg-ov{position:fixed;inset:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;background:rgba(4,14,20,.66);padding:16px;box-sizing:border-box;font-family:inherit}
#lg-ov[hidden]{display:none}
.lg-box{background:#f7f5ef;color:#1b2333;border-radius:16px;box-sizing:border-box;max-height:calc(100vh - 32px);overflow:auto;box-shadow:0 18px 50px rgba(0,0,0,.35)}
.lg-terms{width:min(560px,100%);padding:18px 20px;display:flex;gap:18px}
.lg-terms .l{flex:1.5;min-width:0}.lg-terms .r{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:6px;border-left:1px solid #e1ddd2;padding-left:16px}
.lg-h{display:flex;align-items:center;gap:9px;margin-bottom:9px;font-size:15px;font-weight:700}
.lg-h img{width:30px;height:30px;border-radius:50%;background:#fff;flex:none}
.lg-list{font-size:13px;line-height:1.55;color:#3b4456}.lg-list a{color:#1f63c6;cursor:pointer;text-decoration:underline}
.lg-yb{border:none;border-radius:20px;height:40px;font:inherit;font-size:14px;font-weight:700;width:100%;cursor:pointer}
.lg-yes{background:#ffd84d;color:#3a2e00}.lg-no{background:transparent;color:#5b6475;height:34px;font-weight:500}.lg-out{background:transparent;border:1px solid #c9cfd8;color:#3b4456}
.lg-ver{font-size:11px;color:#8a92a3;text-align:center;margin-top:2px}
.lg-confirm{width:min(340px,100%);padding:20px 20px 16px;text-align:center}
.lg-confirm .ic{width:38px;height:38px;border-radius:50%;background:#fff3c4;color:#7a5a00;display:flex;align-items:center;justify-content:center;margin:0 auto 9px;font-weight:800;font-size:19px}
.lg-closed{position:fixed;inset:0;z-index:2147483200;background:#0b0d10;color:#c6ccd6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;padding:24px;font-size:14px}
.lg-closed button{border:1px solid #9ee9d3;background:transparent;color:#9ee9d3;border-radius:10px;padding:8px 18px;font:inherit;cursor:pointer}
#lg-page{width:min(680px,100%);height:min(420px,calc(100vh - 32px));display:flex;background:#071b25;color:#d9e8e6;border:1px solid #1d3a44;padding:0;overflow:hidden}
#lg-page .side{width:170px;flex:none;border-right:1px solid #1d3a44;display:flex;flex-direction:column}
#lg-page .top{display:flex;align-items:center;gap:8px;padding:14px 14px 10px;color:#fff;font-weight:700;font-size:15px}
#lg-page .top button{background:transparent;border:none;color:#fff;font-size:18px;cursor:pointer;padding:0 4px}
#lg-page .tab{display:block;width:100%;text-align:left;border:none;background:transparent;color:#a9c6c3;font:inherit;font-size:13px;padding:9px 14px;border-left:2px solid transparent;cursor:pointer}
#lg-page .tab.on{color:#9ee9d3;border-left-color:#9ee9d3;background:#0b2937}
#lg-page .wipe{margin:auto 12px 12px;background:transparent;border:1px solid #e07a6b;color:#ffb4a8;border-radius:8px;font:inherit;font-size:12.5px;padding:8px 6px;cursor:pointer}
#lg-page .body{flex:1;min-width:0;overflow:auto;padding:16px 18px;font-size:13px;line-height:1.6}
#lg-page .body p{margin:0 0 9px}#lg-page .body b{color:#fff}#lg-page .body a{color:#9ee9d3}
#lg-page .meta{margin-top:12px;font-size:11.5px;color:#7f9ea3}
@media(max-width:560px){.lg-terms{flex-direction:column;gap:12px}.lg-terms .r{border-left:0;border-top:1px solid #e1ddd2;padding:12px 0 0}#lg-page{flex-direction:column;height:calc(100vh - 32px)}#lg-page .side{width:auto;border-right:0;border-bottom:1px solid #1d3a44}#lg-page .tabs{display:flex;overflow-x:auto}#lg-page .tab{border-left:0;border-bottom:2px solid transparent;white-space:nowrap}#lg-page .tab.on{border-bottom-color:#9ee9d3}#lg-page .wipe{margin:0 12px 10px}}`;
document.head.appendChild(css);

const ov=document.createElement('div');ov.id='lg-ov';ov.hidden=true;ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
document.body.appendChild(ov);
const logo=()=>{const i=document.querySelector('#ui .title img');return i?`<img src="${i.getAttribute('src')}" alt="">`:''};

function showTerms(){
 ov.innerHTML=`<div class="lg-box lg-terms"><div class="l"><div class="lg-h">${logo()}Điều khoản và quyền riêng tư</div>
  <div class="lg-list"><div>1. Không thu thập hay gửi dữ liệu cá nhân đi đâu.</div><div>2. Tên nhân vật, cài đặt chỉ lưu trên máy này.</div>
  <div>3. Ảnh, video tạo từ cảnh 3D, không dùng camera.</div><div>4. Dự án sinh viên, không phải app chính thức của Trường ĐH Đồng Tháp.</div>
  <div style="margin-top:5px">Đọc đầy đủ <a href="${PAGES[0]}" data-go="0">Điều khoản</a> và <a href="${PAGES[1]}" data-go="1">Quyền riêng tư</a>.</div></div></div>
  <div class="r"><button class="lg-yb lg-yes" data-act="agree">Đồng ý</button><button class="lg-yb lg-no" data-act="deny">Không đồng ý</button>
  <div class="lg-ver">Điều khoản v${TERMS_VERSION} · ${TERMS_DATE}</div></div></div>`;
 ov.hidden=false;ov.querySelector('.lg-yes').focus();
}
function showConfirm(){
 ov.innerHTML=`<div class="lg-box lg-confirm"><div class="ic">i</div><div style="font-size:15px;font-weight:700;margin-bottom:6px">Bạn cần đồng ý Điều khoản để vào game</div>
  <div style="font-size:13px;line-height:1.5;color:#3b4456;margin-bottom:15px">Ứng dụng không thu thập dữ liệu cá nhân của bạn.</div>
  <div style="display:flex;gap:10px"><button class="lg-yb lg-yes" data-act="review">Xem lại</button><button class="lg-yb lg-out" data-act="quit">Thoát</button></div></div>`;
 ov.hidden=false;
}
function quit(){
 const C=window.Capacitor,A=C&&C.Plugins&&C.Plugins.App;
 if(native()&&A&&A.exitApp){A.exitApp();return}
 const d=document.createElement('div');d.className='lg-closed';
 d.innerHTML='<div style="color:#fff;font-size:16px;font-weight:700">Bạn chưa đồng ý Điều khoản</div><div>Bạn có thể đóng trang này. Muốn vào game, bấm Mở lại để xem lại điều khoản.</div><button>Mở lại</button>';
 d.querySelector('button').onclick=()=>{d.remove();showTerms()};document.body.appendChild(d);ov.hidden=true;
}
let returnToTerms=false;
function showPage(tab){
 const acc=get();
 ov.innerHTML=`<div class="lg-box" id="lg-page"><div class="side"><div class="top"><button data-act="back" aria-label="Quay lại">‹</button>Pháp lý</div>
  <div class="tabs">${SECTIONS.map((s,i)=>`<button class="tab" data-tab="${i}">${s[0]}</button>`).join('')}</div>
  <button class="wipe" data-act="wipe">Xoá dữ liệu trên máy</button></div><div class="body"></div></div>`;
 const body=ov.querySelector('.body');
 const pick=i=>{ov.querySelectorAll('.tab').forEach((b,j)=>b.classList.toggle('on',i===j));
  body.innerHTML=SECTIONS[i][1]+(i<2?`<p><a href="#" data-web="${i}">Xem bản đầy đủ trên web ↗</a></p>`:'')+`<div class="meta">Điều khoản v${TERMS_VERSION} · ${TERMS_DATE}${acc?` · Bạn đã đồng ý lúc ${new Date(acc.t).toLocaleString('vi-VN')}`:''}</div>`;body.scrollTop=0};
 ov.querySelectorAll('.tab').forEach(b=>b.onclick=()=>pick(+b.dataset.tab));pick(tab||0);ov.hidden=false;
}
async function wipe(){
 if(!confirmInline())return;
 try{Object.keys(localStorage).filter(k=>/^dthu/i.test(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}
 try{await new Promise(r=>{const q=indexedDB.deleteDatabase('DTHU-phone-gallery-v1');q.onsuccess=q.onerror=q.onblocked=()=>r()})}catch(e){}
 location.reload();
}
function confirmInline(){
 const b=ov.querySelector('.wipe');if(b.dataset.armed){return true}
 b.dataset.armed='1';b.textContent='Bấm lần nữa để xoá';setTimeout(()=>{if(b.isConnected){delete b.dataset.armed;b.textContent='Xoá dữ liệu trên máy'}},4000);return false;
}
ov.addEventListener('click',e=>{
 const web=e.target.closest('[data-web]');if(web){e.preventDefault();openWeb(+web.dataset.web);return}
 // liên kết trong hộp đồng ý: mở trang web; không có mạng thì mở bản trong app
 const go=e.target.closest('[data-go]');if(go){e.preventDefault();if(navigator.onLine)openWeb(+go.dataset.go);else{returnToTerms=true;showPage(+go.dataset.go)}return}
 const a=e.target.closest('[data-act]');if(!a)return;const act=a.dataset.act;
 if(act==='agree'){try{localStorage.setItem(KEY,JSON.stringify({v:TERMS_VERSION,t:new Date().toISOString()}))}catch(e){}ov.hidden=true;ov.innerHTML=''}
 else if(act==='deny')showConfirm();
 else if(act==='review')showTerms();
 else if(act==='quit')quit();
 else if(act==='back'){if(returnToTerms){returnToTerms=false;showTerms()}else{ov.hidden=true;ov.innerHTML=''}}
 else if(act==='wipe')wipe();
});
// phím tắt trong game không chạy khi hộp đang mở (trừ Tab di chuyển giữa các nút)
['keydown','keyup'].forEach(t=>window.addEventListener(t,e=>{if(!ov.hidden&&e.key!=='Tab')e.stopImmediatePropagation()},true));
// nút Pháp lý trong menu Thêm
const lb=document.getElementById('legalb');if(lb)lb.addEventListener('click',()=>{returnToTerms=false;showPage(0)});
// lần đầu (hoặc khi đổi phiên bản điều khoản): hỏi đồng ý ngay, kể cả lúc game đang tải
const acc=get();if(!acc||acc.v!==TERMS_VERSION)showTerms();
window.DTHULegal={showTerms,showPage};
})();
