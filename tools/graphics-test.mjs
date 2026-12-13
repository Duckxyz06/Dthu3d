import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {frameGate} from '../js/graphics/PerformanceManager.js';
import {cinematicCamera} from '../js/graphics/CinematicCamera.js';
import {styleOf} from '../js/graphics/QualityPresets.js';
import {clock} from '../js/graphics/Atmosphere.js';
for(const hz of [60,90,120,144]){
  const due=frameGate();
  let frames=0;
  for(let i=0;i<hz*10;i++)if(due(i*1000/hz,30))frames++;
  assert.equal(frames,300);
  assert(due(20000,30));
  assert(!due(20001,30));
}
assert.equal(styleOf({retro:false}),'modern');
assert.equal(styleOf({}),'cinematic');
const cam={fov:40,updateProjectionMatrix(){}};
const follow=cinematicCamera(cam);
for(const [active,speed,cycling,target] of [[true,0,false,48],[true,5,false,55],[true,12,false,63],[true,0,true,70],[false,0,false,40]]){
  for(let i=0;i<90;i++)follow(1/30,active,speed,cycling);
  assert.equal(cam.fov,target);
}
let hour=23.99;
const tick=clock(h=>hour=h);
tick(1,true,hour);
assert(hour>=0&&hour<.01);
const buf=readFileSync(new URL('../models/student-mobile.glb',import.meta.url));
assert.equal(buf.readUInt32LE(8),buf.length);
const doc=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
const bin=28+buf.readUInt32LE(12);
for(const mesh of doc.meshes)for(const p of mesh.primitives){
  const a=doc.accessors[p.indices];
  const offset=bin+doc.bufferViews[a.bufferView].byteOffset;
  const idx=new Uint16Array(buf.buffer,buf.byteOffset+offset,a.count);
  assert.equal(a.componentType,5123);
  for(const i of idx)assert(i<doc.accessors[p.attributes.POSITION].count);
}
for(const prefix of ['PM','PF']){
 const meshes=doc.meshes.filter(m=>m.name.startsWith(prefix)&&!/lod|logoFLF/.test(m.name));
 const count=meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+doc.accessors[p.indices].count/3,0);
 assert(count>=8000&&count<=15000);
 console.log(prefix,count);
}
console.log('Graphics checks passed');
