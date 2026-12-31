// CPU regression for the visitors' actual accessory meshes in all three
// distance tiers. Run with node tests/visitor-accessories.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {decodeVisitors} from '../src/visitor-library.js';
import {People} from '../src/people.js';
import {Batch} from '../src/mesh.js';
import {coffeeCup,backpack} from '../src/life-tailor.js';
import {parts,position} from './visitor-skin.mjs';

const P=T.Vector3,ray=new T.Raycaster(),material=new T.MeshBasicMaterial({side:T.DoubleSide});
const mm=n=>+(1000*n).toFixed(3);
function fixture(batch){
  for(const list of [batch.pos,batch.ns,batch.uv,batch.col,batch.tile])assert(list.every(Number.isFinite));
  assert(batch.idx.every(i=>i>=0&&i<batch.tile.length));
  const mesh=new T.Mesh(batch.geometry(),material);
  mesh.geometry.computeBoundingBox();
  return mesh
}
function top(mesh,x,z){
  ray.set(new P(x,.10,z),new P(0,-1,0));
  return ray.intersectObject(mesh,false)[0].point.y
}
const metrics=[];
for(const detail of [0,1,2]){
  const m=new Batch();coffeeCup(m,detail);
  const cup=fixture(m),{min,max}=cup.geometry.boundingBox;
  assert.equal(mm(min.y),-62);
  assert(Math.abs(max.y-.08)<.0005);
  assert(Math.max(max.x,max.z)<.047&&m.idx.length/3<=[90,300,580][detail]);
  const sip=top(cup,0,-.03478),lip=top(cup,.035,0),well=top(cup,0,0);
  assert(Math.abs(lip-max.y)<1e-6);
  if(detail)assert.equal(mm(lip-well),5.2);
  assert.equal(mm(lip-sip),detail===2?1.59:0);
  metrics.push({detail,triangles:m.idx.length/3,grips:0,table:0,closest:1,worst:0})
}

// Use an upright seat at each table. Human-visitors also tests table
// clearances and poses against the full Campus and Terrace.
const data=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
const terraceSeats=[[24.2,1.1],[45,5.2],[35.6,12.8],[43.9,25.2]].map(([x,z])=>
  ({x,z,seats:[[x,z-.792,0],[x,z-.792,0]]}));
const world={walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0,terraceSeats};
const light={solid:new T.ShaderMaterial(),u:{},sun:new P(.654,.602,.458),visitors};
const people=new People(new T.Scene(),world,light),camera=new T.PerspectiveCamera(63,1.6,.073,300);
const rim=new T.Mesh(undefined,material),center=new P(),dir=new P(),from=new P();
const coffee=people.terrace.agents.filter(g=>g.coffee);
assert.equal(coffee.length,5);
let t=0;
for(const guest of coffee){
  const {x,z}=guest;
  people.routes=[{agents:[guest]}];
  for(const detail of [2,1,0,1,2]){
    const m=metrics[detail],range=[24,10,2][detail];
    camera.position.set(x,1.6,z+range);
    people.lastX=x;people.lastZ=z+range;
    camera.lookAt(x,1.1,z);camera.updateMatrixWorld(true);
    for(let f=0;f<5;f++){
      people.update(camera,t+=.39,1/24,2);
      const a=people.active.get(guest);
      assert.equal(a.detail,detail);
      assert(a.mesh.visible&&a.props.visible);
      rim.geometry=a.props.geometry;
      assert.equal(rim.geometry.index.count,m.triangles*3);
      center.setFromMatrixPosition(a.matrices.pedal);
      if(!a.visitor.cup){
        const gap=(center.y-.062)*a.scale-.763;
        assert(gap>=0&&gap<.0011);m.table++;
        continue
      }
      assert(center.distanceTo(a.visitor.cup)<1e-6);
      let count=0,closest=1;
      for(const i of parts(a,13)){
        const p=position(a,i).sub(center);
        if(Math.abs(p.y)>.03)continue;
        const r=Math.hypot(p.x,p.z);
        if(r>.044)continue;
        dir.set(-p.x/r,0,-p.z/r);
        ray.set(from.copy(p).addScaledVector(dir,-.006),dir);
        const gap=ray.intersectObject(rim,false)[0].distance-.006;
        closest=Math.min(gap,closest);
        if(gap<.0036)count++
      }
      m.grips++;
      m.worst=Math.max(m.worst,closest);m.closest=Math.min(m.closest,closest);
      assert(count>0&&closest>-.00012&&closest<.0035)
    }
  }
}
console.table(metrics.map(m=>({...m,closest:mm(m.closest),worst:mm(m.worst)})));

// The first continuous surface is the main compartment. Intersect it
// without the straps, otherwise the end of a strap could hit itself.
function firstShell(mesh){
  const ids=mesh.geometry.index.array;
  let end=3,hi=Math.max(...ids.slice(0,3));
  for(;end<ids.length;end+=3){
    const a=ids[end],b=ids[end+1],c=ids[end+2];
    if(Math.min(a,b,c)>hi)break;
    hi=Math.max(hi,a,b,c)
  }
  assert(end<ids.length&&end>200);
  mesh.geometry.setDrawRange(0,end)
}
let maxFine=0,maxCoarse=0,anchors=0,minFit=1;
const signatures=new Set();
for(let style=0;style<24;style++){
  const a=people.outfit({style,scale:1,speed:1.28,seed:10973+317*style},1);
  if(!a.visitor.pack)continue;
  const {fit}=a.visitor;
  for(const high of [false,true]){
    const m=new Batch();backpack(m,0x54647a,high,style,fit);
    const bag=fixture(m);
    const triangles=m.idx.length/3;
    if(high)maxFine=Math.max(maxFine,triangles);
    else{
      maxCoarse=Math.max(maxCoarse,triangles);
      signatures.add(triangles)
    }
    firstShell(bag);
    for(const [x,y,z] of [fit.path[0],fit.path.at(-1)])for(const side of [-1,1]){
      ray.set(from.set(x*side,y,-.45),dir.set(0,0,1));
      const hits=ray.intersectObject(bag,false);
      assert(hits.length>=2);
      const clearance=Math.min(z-hits[0].point.z,hits.at(-1).point.z-z);
      minFit=Math.min(minFit,clearance);
      assert(clearance>.006,`Style ${style} strap anchor is ${mm(clearance)} mm inside the pack`);
      anchors++
    }
  }
}
assert(anchors>=96&&signatures.size>=4&&maxCoarse<=580&&maxFine<=1900);
console.log('Packs',{anchors,maxFine,maxCoarse,minFitMm:mm(minFit)});
