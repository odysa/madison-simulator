import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {decodeVisitors} from '../src/visitor-library.js';
import {motionRows,refitPeople} from '../src/ray-people.js';
import {textureWidth} from '../src/ray-bvh.js';

const b=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const cast=decodeVisitors(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
const actors=[...cast.values()].map((asset,i)=>{
  const mesh=new T.Object3D();
  mesh.position.set(-709+2*i,4.2,-83.2);
  mesh.rotation.y=i*.454;
  return {mesh,visitor:{asset,pose:Array.from({length:15},()=>new T.Matrix4())}}
});
const data=new Float32Array(textureWidth*(3+motionRows(5))*4);
const texture=new T.DataTexture(data,textureWidth,data.length/4/textureWidth,T.RGBAFormat,T.FloatType);
const range=new T.Vector2(),start=3*textureWidth;
data.fill(7,0,start*4);
function check(){
  let total=0,plants=0;
  const [from,end]=range.toArray();
  assert.equal(from,start);
  for(let i=from;i<end;i+=2){
    const k=i*4,after=data[k+3],f=data[k+7];
    assert(after>i&&after<=end);
    if(!f){
      for(const child of [i+2,data[k+11]])for(let a=0;a<3;a++){
        assert(child<after);
        assert(data[k+a]<=data[4*child+a]&&data[k+4+a]>=data[4*child+4+a])
      }
    }else{
      for(let j=0;j<(f&7);j++){
        const offset=end*4+((f>>3)+j)*16;
        assert(offset<data.length);
        for(let a=0;a<3;a++){
          const x=data[offset+a];
          for(const v of [x,x+data[offset+4+a],x+data[offset+8+a]]){
            assert(v>=data[k+a]&&v<=data[k+4+a]);
            assert(v>-713&&v<10)
          }
        }
        total++;plants+=Number(data[offset+7]!==0)
      }
    }
  }
  assert.equal(plants,0);
  assert(data.subarray(0,start*4).every(x=>x===7),'wrote over the static field');
  return total
}
for(let i=0;i<actors.length;i+=5){
  const slice=actors.slice(i,i+5);
  const {people,faces,rows}=refitPeople(texture,range,start,slice,5);
  assert.equal(people,slice.length);
  assert.equal(faces,slice.reduce((n,p)=>n+p.visitor.asset.distant.index.count/3,0));
  assert(rows<=motionRows(5)&&rows>0);
  assert.equal(check(),faces);
  const previous=data.slice(start*4);
  texture.userData.ready=true;
  for(const {mesh,visitor} of slice){
    mesh.position.x+=.13;
    visitor.pose[5].makeRotationZ(.13);
    visitor.pose[7].makeRotationX(.35);
  }
  refitPeople(texture,range,start,slice,5);
  assert.equal(texture.updateRanges.length,rows);
  assert.equal(check(),faces);
  assert(previous.some((x,k)=>Math.abs(x-data[start*4+k])>.04),'no joint motion');
  assert(texture.updateRanges.every(r=>r.start>=4*start&&r.count===textureWidth*4))
}
const startTime=performance.now();
for(let step=0;step<70;step++){
  actors[0].mesh.position.x-=.031;
  refitPeople(texture,range,start,actors,5);
}
console.log('13 skinned models, five-person refit',((performance.now()-startTime)/70).toFixed(2),'ms mean.');
// Verify single contiguous band upload via renderer.copyTextureToTexture.
{
  const copies=[];
  const props=new WeakSet([texture]);
  const renderer={
    properties:props,
    getContext:()=>({isContextLost:()=>false}),
    copyTextureToTexture(src,dst,region,pos){
      copies.push({
        dst,region,x:pos.x,y:pos.y,
        width:src.image.width,height:src.image.height,
        data:src.image.data.slice()
      })
    }
  };
  texture.userData.ready=true;
  texture.clearUpdateRanges();
  const prevVersion=texture.version;
  actors[0].mesh.position.x+=.07;
  const {rows}=refitPeople(texture,range,start,actors.slice(0,5),5,[],renderer);
  assert.equal(copies.length,1);
  assert.equal(copies[0].dst,texture);
  assert.equal(copies[0].region,null);
  assert.equal(copies[0].x,0);
  assert.equal(copies[0].y,start/textureWidth);
  assert.equal(copies[0].width,textureWidth);
  assert.equal(copies[0].height,rows);
  assert.deepEqual(copies[0].data,data.subarray(start*4,(start+rows*textureWidth)*4));
  assert.equal(texture.version,prevVersion);
  assert.equal(texture.updateRanges.length,0);
  // Fallback to row updateRanges if copyTextureToTexture fails.
  const failing={
    properties:props,
    getContext:()=>({isContextLost:()=>false}),
    copyTextureToTexture(){throw Error('driver copy failed')}
  };
  refitPeople(texture,range,start,actors.slice(0,5),5,[],failing);
  assert.equal(texture.updateRanges.length,rows);
  assert.equal(texture.version,prevVersion+1)
}
refitPeople(texture,range,start,[],5);
assert.equal(range.length(),0);
