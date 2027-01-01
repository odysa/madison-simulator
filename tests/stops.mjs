// Every stop sign faces the traffic it is for, from the right-hand curb. No GPU required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,RAD,closest,dist} from '../src/geo.js';
import {stand} from '../src/foliage.js';
import {STOP} from '../src/life-enamel.js';
import {Street} from '../src/street.js';
import {Terrace} from '../src/terrace.js';
import {stopApproaches} from '../src/stops.js';
import {approaches} from '../src/road-controls.js';
import {trafficSigns} from '../src/wayfinding.js';
import {onStateMall,streetCenter} from '../src/state-street.js';
import {academicDoors} from '../src/directory-doors.js';
import {VENUES} from '../src/dining.js';

const unpack=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=unpack('height');
const w=new Campus(JSON.parse(unpack('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={u:{time:{value:35}}};
new Terrace(scene,w,light);
const street=new Street(scene,w,light),props=[...street.tiles.cells.values()].flat();

// Each sign with the direction (u, v) of the traffic that can read it.
const signs=[
  ...props.filter(o=>o.kind==='stop'),
  ...trafficSigns.filter(([,,,name])=>/stop/.test(name)).map(([x,z,a])=>({x,z,a:a*RAD}))
].map(({x,z,a})=>({x,z,u:Math.sin(a),v:-Math.cos(a)}));
const list=stopApproaches(w);
// How far b is ahead of a and to the right of it, for traffic at a.
const from=(a,b)=>({ahead:(b.x-a.x)*a.u+(b.z-a.z)*a.v,right:(b.z-a.z)*a.u-(b.x-a.x)*a.v});

// The list and the map belong together.
const again='The map has changed. Run scripts/stops.mjs again.';
assert.equal(list.length,260,again);
const stops=w.props.filter(p=>p[0]==='stop').map(([,x,z])=>({x,z}));
const covers=(a,stop)=>{
  const {ahead,right}=from(a,stop);
  return Math.hypot(ahead,right)<.1||ahead>4&&ahead<22&&Math.abs(right)<2.5;
};
for(const a of list)assert(stops.some(stop=>covers(a,stop)),`No stop on the map at ${a.x}, ${a.z}. ${again}`);
// The curb for these two lies beyond the edge of the game.
const edge=[[-744.4,1150],[617.6,37.1]];
for(const stop of stops){
  if(w.collide(stop.x,stop.z,0)==='boundary'||edge.some(([x,z])=>dist(x,z,stop.x,stop.z)<.1))continue;
  assert(list.some(a=>covers(a,stop)),`The stop at ${stop.x}, ${stop.z} is not in the list. ${again}`);
}

// One sign for each approach, on the right and facing its traffic.
const free=new Set(list),wrong=signs.filter(sign=>{
  for(const a of free){
    const {ahead,right}=from(a,sign);
    if(a.u*sign.u+a.v*sign.v>.9&&right>1.5&&right<8.5&&ahead>-12&&ahead<5)return !free.delete(a);
  }
  return true;
});
assert.equal(wrong.length,0,`${wrong.length} of ${signs.length} stop signs do not face their traffic from the right`);
assert.equal(free.size,0,`${free.size} approaches have no stop sign`);

// A stop line beside a stop is for the traffic that has to stop there, not for the lane going away.
const lines=[...new Set([...approaches(w).cells.values()].flat())];
const away=lines.filter(line=>{
  const near=list.filter(a=>{
    const {ahead,right}=from(line,a);
    return Math.hypot(ahead,right)<14&&Math.abs(right)<3&&Math.abs(a.u*line.u+a.v*line.v)>.8;
  });
  return near.length&&near.every(a=>a.u*line.u+a.v*line.v<0);
});
assert.deepEqual(away.map(({name,x,z})=>[name,x,z]),[],'stop lines in the lane that leaves the junction');
// Where the sign stands on the approach, the line is beside it and clear of every crosswalk.
for(const [name,x,z] of [['North Henry Street',599.4,18.4],['Harrison Street',-1660.4,1093.8],['West Dayton Street',589.3,608]]){
  const line=lines.find(l=>l.name===name&&dist(l.x,l.z,x,z)<.1);
  assert(line,'no stop line beside the sign on '+name);
  for(let k=line.left;k<=line.right;k+=.1)for(const [code,width,,,p] of w.roads)if(code===5)
    assert(closest(p,x-line.v*k,z+line.u*k).dist>width*.5+.21,'stop line on a crosswalk on '+name);
}

// Nothing is in the way, and no sign is in the way of others.
const doors=[...Object.values(academicDoors),...VENUES.map(({x,z})=>[x,z])];
for(const {x,z} of signs){
  const at=`Stop sign at ${x.toFixed(1)}, ${z.toFixed(1)} `;
  for(const [code,width,,,p] of w.street.get(x,z)){
    const middle=closest(p,x,z).dist;
    if(code>0&&code<5)assert(middle>width*.5+.28,at+'stands in a roadway or bike path');
    else if(code!==7)assert(middle>Math.min(.51,width*.168)+.28,at+'blocks walkers');
  }
  // Buses need more than the mapped width of State Street.
  if(onStateMall(x,z))assert(Math.abs(z-streetCenter(x))>3.99,at+'stands in a bus lane');
  assert(!w.collide(x,z,.4),at+'touches something');
  assert(props.every(o=>o.x===x&&o.z===z||dist(o.x,o.z,x,z)>1.9),at+'is too close to street furniture');
  assert(doors.every(([a,b])=>dist(a,b,x,z)>3),at+'blocks a door');
}

// Check the actual batched panels at all three distances. The front has a
// single continuous texel scale, and the same triangles show the metal back.
{
  const sign=props.find(o=>o.kind==='stop'&&dist(o.x,o.z,-1932.41,836.86)<.4);
  const step=street.tiles.step,x=Math.floor(sign.x/step)*step,z=Math.floor(sign.z/step)*step;
  const key=street.tiles.key(x,z);
  for(const [lod,d] of [[0,-5],[1,34],[2,97]]){
    street.update(x-d,z+step/2,0);
    while(street.todo.length)street.update(x-d,z+step/2,0);
    const entry=street.visible.get(key);
    assert.equal(entry.lod,lod);
    const {geometry:g,material}=entry.mesh;
    const {position,normal,uv,tile}=g.attributes;
    assert.equal(material,street.fades.keep);
    const stops=entry.items.filter(o=>o.kind==='stop');
    const face=i=>tile.getX(i)===STOP;
    assert.equal(tile.array.filter(t=>t===STOP).length,8*stops.length);
    let triangles=0;
    const P=i=>new T.Vector3().fromBufferAttribute(position,i);
    for(let i=0;i<g.index.count;i+=3){
      const a=g.index.getX(i);
      if(!face(a))continue;
      const b=g.index.getX(i+1),c=g.index.getX(i+2);
      assert(face(b)&&face(c));
      const n=P(b).sub(P(a)).cross(P(c).sub(P(a))).normalize();
      assert(n.dot(new T.Vector3().fromBufferAttribute(normal,a))>.999);
      for(const j of [b,c])assert(Math.abs(P(j).distanceTo(P(a))-
        .762*Math.hypot(uv.getX(a)-uv.getX(j),uv.getY(a)-uv.getY(j)))<.0003);
      triangles++
    }
    assert.equal(triangles,6*stops.length)
  }
}
// Retain world-to-view precision along distant approaches.
assert.match(street.surface.vertexShader,/gl_Position=projectionMatrix\*\(viewMatrix\*p\)/);

const near=(x,z,r)=>signs.filter(s=>dist(s.x,s.z,x,z)<r);
const ways=list=>list.map(({u,v})=>'NESW'[Math.round(Math.atan2(u,-v)/(90*RAD)+4)%4]).sort().join('');
// Two views from #240, plus the Allen approach from further south.
// Cast through the centres and corners of the lettering on the STOP
// signs. A screen-facing pine or low deciduous branch can hide them
// while both the sign and the road still pass all placement checks.
const lightTrees={plants:new T.MeshBasicMaterial({side:T.DoubleSide}),
  solid:new T.MeshBasicMaterial({side:T.DoubleSide}),u:{highQuality:{value:1}}};
const pole=props.find(o=>o.kind==='utility-pole');
assert(pole&&dist(pole.x,pole.z,606.49,582.66)<.06&&w.collide(pole.x,pole.z,.1)==='furniture');
for(const [sx,sz,views] of [
  [-1932.41,836.86,[[-1933.79,851.08],[-1934.73,853.81],[-1933,861.98]]],
  [604.71,588.35,[[614,580],[619,575.35]]]
]){
  const [sign]=near(sx,sz,.1);
  assert(sign,'Missing curb sign at '+[sx,sz]);
  const {x,z,u,v}=sign;
  const trees=w.trees.filter(t=>dist(x,z,t[0],t[1])<22);
  if(sx<0)assert.equal(trees.filter(([a,b,,pine])=>a>-1932&&a<-1929&&b>841&&b<856&&!pine).length,2);
  for(const lod of [0,1]){
    const group=stand(trees,w,lightTrees,lod);
    group.updateMatrixWorld(true);
    for(const [a,b] of views)for(const eye of [1.12,1.71]){
      const origin=new T.Vector3(a,w.floor(a,b)+eye,b);
      for(const i of [-.23,0,.23])for(const j of [-.16,0,.16]){
        if(sx>0)assert(closest([a,b,x+i*v,z-i*u],pole.x,pole.z).dist>.164,'Pole hides lettering');
        const target=new T.Vector3(x+i*v,w.floor(x,z)+2.31+j,z-i*u).sub(origin);
        const ray=new T.Raycaster(origin,target.clone().normalize(),0,target.length());
        assert.equal(ray.intersectObject(group,true).length,0,'Obscured sign at '+[sx,sz,a,b,eye,lod,i,j])
      }
    }
    group.traverse(o=>o.geometry?.dispose())
  }
}
lightTrees.solid.dispose();lightTrees.plants.dispose();

// Coming down Observatory Drive to Park Street, the sign is on the south curb.
const hill=near(-60,82,9);
assert.equal(ways(hill),'E');
assert(hill[0].z>85.8);
// Lake Street stops on both sides of State Street, and State Street stops too.
const lake=near(213.5,231.8,20);
assert.equal(ways(lake),'NSW');
assert(lake.find(s=>s.v>.9).x<209.9&&lake.find(s=>s.v<-.9).x>216.2);
for(const [x,z,v] of [[213.9,219.2,1],[212.2,244.7,-1]]){
  const stop=list.find(a=>dist(a.x,a.z,x,z)<.1);
  assert.equal(stop.street,'North Lake Street');
  assert(stop.v*v>.99);
}
assert.equal(ways(near(-2952,334,9)),'N','North Franklin Avenue');
// Only Linden Drive stops at Easterday Lane.
assert.equal(ways(near(-1761,171.9,16)),'E');
// All-way stops have a sign for each street.
for(const [name,x,z,signs='ENSW'] of [
  ['Observatory and Babcock',-1034.4,63.2],['Observatory and Elm',-1297,59.9],
  ['Linden and Babcock',-1037.7,204.1],['Langdon and Lake',217,131.6],
  ['Langdon and Park',-49.4,125.9,'NSW']
])assert.equal(ways(near(x,z,21)),signs,name);
console.log(signs.length+' stop signs face their traffic from the right-hand curb');
