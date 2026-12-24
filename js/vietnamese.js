// Both halves of the local font (Latin and Vietnamese extensions) must be
// ready before painting. A rasterized CanvasTexture does not reflow later.
export const family='"Be Vietnam Pro","Segoe UI",Arial,sans-serif';
export function loadVietnamese(){
 const sample='ĐẠI HỌC ĐỒNG THÁP · TRƯỜNG · KIẾN TẠO · CHUYÊN NGHIỆP · HỘI NHẬP · Ắ Ỹ Ề Ở Ứ ự ặ ộ ờ ă â ê ô ơ ư đ';
 return Promise.all([400,700,800].map(w=>document.fonts.load(w+' 32px "Be Vietnam Pro"',sample)));
}

// Centre the actual ink, including marks above capitals and dots below.
// The normalized coordinates used on very wide boards have unequal scales.
export function signText(c,t,x,y,size,max,color,outline='',weight=800,edge=.062){
 const str=String(t).normalize('NFC');
 c.save();
 const matrix=c.getTransform(),ratio=Math.hypot(matrix.c,matrix.d)/Math.hypot(matrix.a,matrix.b);
 c.translate(x,y);c.scale(ratio,1);
 c.font=String(weight).replace('900','800')+' '+size+'px '+family;
 c.textAlign='center';c.textBaseline='alphabetic';c.lineJoin='round';
 const ink=c.measureText(str);
 const border=outline?size*edge:0;
 const w=ink.actualBoundingBoxLeft+ink.actualBoundingBoxRight+border;
 const h=ink.actualBoundingBoxAscent+ink.actualBoundingBoxDescent+border;
 const scale=Math.min(1,max/(w*ratio));
 const sy=Math.min(1,size*1.18/h,scale*1.24);
 c.scale(scale,sy);
 const dx=(ink.actualBoundingBoxLeft-ink.actualBoundingBoxRight)/2;
 const dy=(ink.actualBoundingBoxAscent-ink.actualBoundingBoxDescent)/2;
 if(border){c.lineWidth=border;c.strokeStyle=outline;c.strokeText(str,dx,dy)}
 c.fillStyle=color;c.fillText(str,dx,dy);
 c.restore();
}
