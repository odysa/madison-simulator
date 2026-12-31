// Node audit with the same roads, crossings and elevation mesh as the game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Roadside} from '../src/roadside.js';
import {Campus,closest,contains} from '../src/geo.js';
import {PLACES} from '../src/places.js';

const data=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const raw=data('height');
const world=new Campus(JSON.parse(data('campus')),new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2));
// The surveyed asphalt at Babcock is an area in addition to the
// centerline. A raised profile must sit on the outside of their union.
const court=world.areasGrid.get(-1024,-90).find(([k,p])=>k===2&&p[0][0]===-1039.6)[1][0];
const scene=new T.Scene();
const street=new Roadside(scene,world,{solid:new T.ShaderMaterial()});
const checked=new WeakSet();
let peak=0,peakDepth=0,peakCalls=0,chunks=0,high=0,frames=0,worst=0;
const problems=[];
const planters=world.gardensGrid.get(-57,226).filter(p=>p[0]>-59&&p[0]<-57&&p[1]>222&&p[1]<231)
  .map(p=>[...p,p[0],p[1]]);
assert.equal(planters.length,2);
let planterVertices=0,stairVertices=0;
const before=world.solid.cells.size;
function inspect(x,z,q){
  do {
    const t=performance.now();
    street.update(x,z,q);
    worst=Math.max(worst,performance.now()-t);
    frames++;
  }while(street.jobs.length);
  assert.equal(street.update(x,z,q),false);
  let main=0,depth=0;
  for(const mesh of street.group.children){
    const g=mesh.geometry;
    main+=g.index.count/3;
    for(const c of mesh.children)depth+=c.geometry.index.count/3;
    if(checked.has(g))continue;
    checked.add(g);
    chunks++;
    const p=g.attributes.position;
    for(const a of Object.values(g.attributes))if(!a.array.every(Number.isFinite))throw Error('Invalid vertex');
    mesh.traverse(o=>{
      assert(o.geometry.index.array.every(i=>i<p.count));
    });
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getZ(i),h=p.getY(i)-world.altitude(a,b);
      if(h<.085)continue;
      high++;
      let nearest=Infinity,cross=Infinity;
      for(const [k,width,mat,,line] of world.street.get(a,b)){
        if(width>24||mat===4)continue;
        const gap=closest(line,a,b).dist-width*.5;
        if(k===1||k===2)nearest=Math.min(nearest,gap);
        if(k===3||k===5)cross=Math.min(cross,gap);
      }
      if(a>=-1044&&a<=-1006&&b>=-108&&b<=-71){
        const edge=closest(court,a,b,true).dist;
        nearest=Math.min(nearest,contains(court,a,b)?-edge:edge)
      }
      if(a>-68&&a< -59.75&&b>218.8&&b<233.3&&nearest>2.7){
        assert(h<1.38&&cross>1.42,'stair extends into the crosswalk');
        stairVertices++;
        continue;
      }
      if(h>.25){
        assert(h<.346&&nearest>.25&&cross>.2,'planter overlaps a crossing or roadway');
        assert(planters.some(p=>closest(p,a,b).dist<.105),'unmapped planter edge');
        planterVertices++;
        continue;
      }
      if((nearest<-.11||nearest>.74||cross<-.11||h>.2)&&problems.length<10)
        problems.push({a,b,h,nearest,cross});
    }
  }
  peak=Math.max(peak,main);
  peakDepth=Math.max(peakDepth,depth);
  peakCalls=Math.max(peakCalls,street.group.children.length);
  assert(street.active.size<=43);
}
const corners=[[-1024,-90],[-49,125],[-51,226],[96,129],[-51,412],[-67,544],[-483,102],
  [-732,405],[-1133,741],[-1029,64],[-859,37],[-1530,57]];
for(let q=0;q<3;q++){
  for(const [a,b] of corners)inspect(a,b,q);
  for(const {x,z} of PLACES)inspect(x,z,q);
}
for(let z=55;z<670;z+=6)inspect(-52,z,1);
// Confirm paint on the actual triangles, including the absence of
// two-way center stripes over a one-way street or pedestrian crossing.
function ink(x0,x1,z0,z1){
  inspect((x0+x1)*.5,(z0+z1)*.5,2);
  let yellow=0,white=0,red=0,green=0;
  for(const mesh of street.group.children){
    const {position:p,tint:c,normal:n}=mesh.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      if(x<x0||x>x1||z<z0||z>z1||n.getY(i)<.995)continue;
      const h=p.getY(i)-world.altitude(x,z);
      if(h<.009||h>.026)continue;
      const r=c.getX(i),g=c.getY(i),b=c.getZ(i);
      if(r>1.1&&g>.75&&b<.59)yellow++;
      if(Math.min(r,g,b)>1.01)white++;
      if(r>.68&&g<.38&&b<.31)red++;
      if(g>.535&&r<.5)green++;
    }
  }
  return {yellow,white,red,green};
}
const university=ink(-86,-65,405,418);
assert(university.white>90&&university.green>20&&university.red>55&&!university.yellow);
const johnson=ink(-118,-86,538,552);
assert(johnson.white>32&&!johnson.yellow);
assert(ink(-54,-48,149,219).yellow>100);
const ladder=ink(-54,-48,224.2,228.6);
assert(ladder.white>60&&!ladder.yellow);
assert(ink(72,82,411,418).red>80);
assert(ink(-57,-48,383,397).green>20);
inspect(0,-600,1);
assert.equal(street.group.children.length,0);
assert.equal(world.solid.cells.size,before);
assert(peak<29000&&peakDepth<3600&&peakCalls<30);
assert(planterVertices>350&&stairVertices>1200);
for(let x=-65.97;x< -60.55;x+=.093){
  const z=226.27+(x+60.1)*.025;
  assert.equal(world.collide(x,z+.366,.26),'railing');
  assert(!world.collide(x,z-.972,.31));
  assert(!world.collide(x,z+1.298,.31));
}
for(const [kind,,,,p] of world.roads){
  if(![0,4,5,6,8].includes(kind))continue;
  for(let i=2;i<p.length;i+=2){
    const a=p[i-2],b=p[i-1],u=p[i],v=p[i+1];
    if(closest([a,b,u,v],-63.5,226.1).dist>10)continue;
    const length=Math.hypot(u-a,v-b);
    for(let k=0;k<=length;k+=.027){
      const x=a+(u-a)*k/length,z=b+(v-b)*k/length;
      assert.notEqual(world.collide(x,z,.35),'railing','blocked sidewalk at '+[x,z]);
    }
  }
}
const bars=[...street.bars.cells.values()].flat();
const byControl=(x,z,r)=>bars.filter(p=>Math.hypot(p.x-x,p.z-z)<=r);
assert.equal(byControl(-49.4,125.9,17).length,3,'all-way stop on Langdon');
assert.equal(byControl(-51.1,226.4,14).length,0,'uncontrolled crossing at Library Mall');
const park=byControl(-51.2,412.1,19);
assert.equal(park.length,3,'Park and University have three inbound approaches');
assert(park.some(b=>b.u<-.99&&b.right-b.left>12),'westbound stop bar spans the carriageway');
assert(byControl(-68.2,545.2,22).some(b=>b.u>.99&&b.right-b.left>12),'eastbound West Johnson stop bar');
console.log({chunks,high,planterVertices,stairVertices,bars:bars.length,peak,peakDepth,peakCalls,frames,worst});
assert.deepEqual(problems,[]);
assert(high>5000);
