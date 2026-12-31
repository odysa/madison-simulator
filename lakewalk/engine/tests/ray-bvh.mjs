import assert from 'node:assert/strict';
import {buildField,hierarchy,packColor,textureWidth,coverColor} from '../src/ray-bvh.js';

let seed=51375;
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296
}
const pt=s=>Array.from({length:3},()=>s*(random()-.5));
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
function intersection(eye,dir,a,b,c){
  // Independent plane and barycentric reference, including parallel rays.
  const n=cross(b,c);
  if(Math.abs(dot(n,dir))<1e-8)return Infinity;
  const t=dot(n,diff(a,eye))/dot(n,dir);
  if(t<.001)return Infinity;
  const hit=eye.map((e,d)=>e+t*dir[d]-a[d]);
  const u=dot(n,cross(hit,c))/dot(n,n),v=dot(n,cross(b,hit))/dot(n,n);
  return u>=0&&v>=0&&u+v<=1?t:Infinity
}
function nearest(field,eye,dir){
  const {end,data}=field;
  let i=0,hit=Infinity,steps=0;
  while(i<end){
    steps++;
    let low=.001,high=hit;
    for(let a=0;a<3;a++){
      const x=(data[4*i+a]-eye[a])/(dir[a]||1e-8);
      const y=(data[4*i+a+4]-eye[a])/(dir[a]||1e-8);
      low=Math.max(low,Math.min(x,y));high=Math.min(high,Math.max(x,y))
    }
    const skip=data[4*i+3],f=data[4*i+7];
    assert.ok(skip>i&&skip<=end);
    if(low>high){i=skip;continue}
    if(!f){i+=2;continue}
    assert.ok((f&7)>0&&(f&7)<=5);
    for(let j=0;j<(f&7);j++){
      const k=4*end+16*((f>>3)+j);
      const p=d=>data.subarray(k+d,k+d+3);
      hit=Math.min(hit,intersection(eye,dir,p(0),p(4),p(8)))
    }
    i=skip
  }
  return {hit,steps}
}
assert.equal(textureWidth,1024);
assert.equal(packColor(1,.5,-1),0xff8000);
assert.equal(packColor(3,1,1),0xffffff);
const no=buildField([],[0,0,0]);
assert.equal(no.end,0);assert.equal(no.count,0);assert.equal(no.rows,1);
const size=1051;
const input=new Float32Array(size*16);
for(let i=0;i<size;i++){
  input.set(pt(34),i*16);input.set(pt(7),i*16+4);input.set(pt(6),i*16+8);
  input[16*i+3]=i
}
const field=hierarchy(input,size);
const ids=new Set();
for(let i=0;i<size;i++)ids.add(field.data[4*field.end+i*16+3]);
assert.equal(ids.size,size);assert.equal(field.data[3],field.end);
assert.ok(field.data.length===field.width*4*field.rows);
let hits=0,worst=0;
for(let n=0;n<800;n++){
  const eye=pt(36),dir=n%7===0?[0,0,1]:pt(2);
  let brute=Infinity;
  for(let i=0;i<input.length;i+=16){
    const p=d=>input.subarray(i+d,i+d+3);
    brute=Math.min(brute,intersection(eye,dir,p(0),p(4),p(8)))
  }
  const {hit,steps}=nearest(field,eye,dir);
  worst=Math.max(worst,steps);
  assert.equal(hit,brute);
  if(isFinite(hit))hits++
}
assert.ok(hits>100&&hits<800);
const duplicate=new Float32Array(16*6101);
const same=hierarchy(duplicate,6101);
assert.ok(same.deepest<=12);
const plane={kind:'solid',position:new Float32Array([-1,0,3,1,0,3,0,1,3]),
  index:new Uint16Array([0,1,2])};
const sets=Array(900).fill(plane);
const bound=buildField(sets,[0,0,0],23);
assert.equal(bound.count,23);assert.equal(bound.histogram.solid,23);
assert.equal(buildField(sets,[0,0,0],99,2).count,0);
assert.equal(buildField([{...plane,kind:'ground'}],[0,0,0]).count,1);
assert.equal(buildField([{...plane,kind:'ground',position:new Float32Array([20,1,5,21,1,5,20,1,6])}],[21,1,5]).count,0);
assert.equal(buildField([{...plane,position:new Float32Array(9)}],[0,0,0]).count,0);
const cover=new Uint8ClampedArray(128*128*4);
assert.equal(coverColor(cover,0,0),packColor(.425,.463,.253));
cover[4*(128*127+127)]=255;
assert.equal(coverColor(cover,127,127),packColor(.678,.656,.618));
const corner={...plane,kind:'ground',position:new Float32Array([-1,1,-1,0,1,-1,-1,1,0]),cover};
const road=buildField([corner],[-1,1,-1]);
for(const k of [3,11,12,13])assert.equal(road.data[road.end*4+k],packColor(.678,.656,.618));
const wall={...plane,kind:'facade',tint:new Float32Array(9).fill(1),tile:new Float32Array(3).fill(-33)};
const red=buildField([wall],[0,0,0]);
assert.equal(red.data[red.end*4+3],packColor(.704,.430,.333));
wall.tile.fill(-12);
assert.equal(buildField([wall],[0,0,0]).count,0,'inscription occludes a wall');
wall.tile.fill(-26);
assert.equal(buildField([wall],[0,0,0]).count,1,'leaded glass missing');
console.log('800 reference rays,',hits,'hits,',worst,'maximum node tests. Budget, duplicate and shore cases passed.');
