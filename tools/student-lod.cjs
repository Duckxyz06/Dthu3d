// Run from repository root with meshoptimizer@0.22.0 installed.
// Preserve nodes, pivots and material boundaries required by the game rig.
const fs=require('node:fs');
const {MeshoptSimplifier:opt}=require('meshoptimizer');
const src=fs.readFileSync('models/plglb.glb');
const end=20+src.readUInt32LE(12),bin=src.subarray(end+8);
const doc=JSON.parse(src.toString('utf8',20,end));
const views=doc.bufferViews.map(v=>bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength));
const acc=i=>doc.accessors[i];
function read(i){
 const a=acc(i),v=views[a.bufferView],T=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType];
 if(!T||a.byteOffset||doc.bufferViews[a.bufferView].byteStride)throw Error('Unexpected layout');
 return new T(v.buffer,v.byteOffset,v.length/T.BYTES_PER_ELEMENT);
}
function write(i,array){
 const a=acc(i),d={SCALAR:1,VEC2:2,VEC3:3}[a.type];
 a.count=array.length/d;
 if(a.min||a.max){
  a.min=Array(d).fill(Infinity);a.max=Array(d).fill(-Infinity);
  array.forEach((x,k)=>{a.min[k%d]=Math.min(a.min[k%d],x);a.max[k%d]=Math.max(a.max[k%d],x)});
 }
 views[a.bufferView]=Buffer.from(array.buffer,array.byteOffset,array.byteLength);
}
function build(){
 // Blender shares identical index buffers between meshes. Split them
 // before remapping, since each mesh has its own new vertex order.
 const seen=new Set();
 function unique(id){
   if(!seen.has(id)){seen.add(id);return id}
   const a=structuredClone(acc(id));
   const v=a.bufferView;
   a.bufferView=doc.bufferViews.push({...doc.bufferViews[v]})-1;
   views.push(views[v]);
   return doc.accessors.push(a)-1;
 }
 for(const m of doc.meshes)for(const p of m.primitives){
   p.indices=unique(p.indices);
   for(const key in p.attributes)p.attributes[key]=unique(p.attributes[key]);
 }
 const totals={PM:0,PF:0};
 for(const m of doc.meshes){
  let faces=0;
  for(const p of m.primitives){
   const idx=read(p.indices),pos=read(p.attributes.POSITION);
   const ratio=/face/.test(m.name)?.31:/logo/.test(m.name)?.14:/lod/.test(m.name)?.42:/arm/.test(m.name)?.27:.16;
   const target=Math.min(idx.length,Math.max(12,Math.round(idx.length*ratio/3)*3));
   const [out]=opt.simplify(idx,pos,3,target,.08);
   const remap=new Map();
   const indices=idx.constructor.from(out,i=>{
    if(!remap.has(i))remap.set(i,remap.size);
    return remap.get(i);
   });
   for(const id of Object.values(p.attributes)){
    const v=read(id),d=v.length/acc(id).count,r=new v.constructor(remap.size*d);
    remap.forEach((k,i)=>r.set(v.subarray(i*d,i*d+d),k*d));write(id,r);
   }
   write(p.indices,indices);faces+=indices.length/3;
  }
  if(!/lod|logoFLF/.test(m.name))totals[m.name.slice(0,2)]+=faces;
  console.log(m.name,faces);
 }
 console.log(totals);
 let size=0;
 views.forEach((v,i)=>{Object.assign(doc.bufferViews[i],{byteOffset:size,byteLength:v.length});size+=(v.length+3)&~3});
 doc.buffers[0].byteLength=size;
 const json=Buffer.from(JSON.stringify(doc)),n=(json.length+3)&~3,b=Buffer.alloc(28+n+size);
 src.copy(b,0,0,20);b.writeUInt32LE(b.length,8);b.writeUInt32LE(n,12);
 b.fill(32,20,20+n);json.copy(b,20);b.writeUInt32LE(size,20+n);b.write('BIN\0',24+n);
 views.forEach((v,i)=>v.copy(b,28+n+doc.bufferViews[i].byteOffset));
 fs.writeFileSync('models/student-mobile.glb',b);
}
opt.ready.then(build);
