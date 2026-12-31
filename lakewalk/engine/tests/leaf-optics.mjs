import assert from 'node:assert/strict';
import {leafOptics} from '../src/leaf-optics.js';
import {makeShoot} from '../src/shoot.js';
import {insertion} from '../src/petiole.js';
import {twigRadius} from '../src/leaf-range.js';
import {plus,vec} from '../src/mesh.js';

let checked=0;
for(let s=0;s<3;s++)for(let j=0;j<3;j++)for(const projected of [false,true]){
  const {leaves}=makeShoot(s,j,projected);
  for(const {p,origin,blade,half,tile} of leaves){
    const [u,v]=insertion(tile);
    const joint=plus(plus(origin,vec(origin,blade),v),half,2*u-1);
    assert(Math.hypot(...vec(joint,p))<1e-8);
    checked++
  }
  if(projected){
    const kept=leaves.filter(leaf=>leaf.kept).length;
    assert(kept>leaves.length*.18&&kept<leaves.length*.68)
  }
}
for(const q of [0,1,2]){
  for(const small of [false,true]){
    let prev=0;
    for(let i=1;i<=8;i+=.125){
      const r=twigRadius(q,i,small);
      assert(r>=prev&&r<20);
      prev=r
    }
  }
}

for(const width of [256,512]){
  const arr=new Uint8Array(61*width*width*4);
  const src=new Uint8Array(width*width*4);
  for(let i=0;i<width;i++)for(let j=0;j<width;j++){
    const k=(i*width+j)*4;
    if(i<10||j<10||i>width-11||j>width-11)continue;
    const value=j>=width/4&&j<width/4+2?74:181;
    src[k]=src[k+1]=src[k+2]=value;src[k+3]=255
  }
  for(let layer=48;layer<=60;layer++)arr.set(src,layer*src.length);
  const palette={image:{width,data:arr}};
  const t=performance.now(),tex=leafOptics(palette);
  const {width:n,depth,data}=tex.image;
  assert.equal(n,width/2);assert.equal(depth,13);
  assert(tex.generateMipmaps);
  for(let j=0;j<depth;j++){
    const offset=4*(n*n*j+n*n*.5);
    const p=x=>offset+4*x;
    assert(data[p(n*.25)+2]+48<data[p(n*.375)+2],'Thick vein must transmit less light');
    assert(data[p(n*.25)+3]>data[p(n*.375)+3],'Mottled tissue should be less glossy');
    assert(data[p(n*.25-1)]<126&&data[p(n*.25+1)]>130,'Raised vein must have two slopes');
    assert.equal(data[p(5)],128,'Transparent border must not be a dark ridge')
  }
  assert.deepEqual(arr.subarray(48*src.length,49*src.length),src);
  console.log({width,n,checked,depth,bytes:data.byteLength,ms:Math.round(performance.now()-t)})
}
