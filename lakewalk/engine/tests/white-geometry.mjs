// Check the two walkable heights at the stair head using the actual
// court mesh, grade, movement controller and guided return.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus,RAD} from '../src/geo.js';
import {building} from '../src/architecture.js';
import {Batch} from '../src/mesh.js';
import {Street} from '../src/street.js';
import {Player} from '../src/player.js';
import {Guide} from '../src/guide.js';
import {VENUE_BY_ID} from '../src/dining.js';
import {findSite,entrance} from '../src/indoor-sites.js';
import {GLASS,STAIR} from '../src/landmark-surfaces.js';
import {courtPoint,courtLocal,piers,stair,whiteAngle as a,whiteFloor as floor} from '../src/white-site.js';
import {bridgeBlocked,bridgeFloor} from '../src/park-bridge.js';
import {approach} from '../src/college-plan.js';
const hook=registerHooks({load(url,ctx,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  return next(url,ctx)
}});
const {Atlas}=await import('../src/atlas.js');
hook.deregister();
const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const heights=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));
new Street(new T.Scene(),w,{solid:new T.ShaderMaterial(),u:{}});
const b=w.buildings.find(p=>p[0]===37749300),triangles=[];
const near=(v,t,d=.002)=>assert(Math.abs(v-t)<=d,v+' vs '+t);
const scene=new T.MeshBasicMaterial({side:T.DoubleSide});
const down=new T.Vector3(0,-1,0),north=new T.Vector3(Math.sin(a),0,-Math.cos(a));
const cast=new T.Raycaster();
let mesh,rays=0;
function hit(u,v,y,d,far){
  const [x,z]=courtPoint(u,v);
  cast.set(new T.Vector3(x,floor+y,z),d);cast.far=far;
  const q=cast.intersectObject(mesh,false)[0];
  assert(q,'missing surface at '+[u,v,y]);
  rays++;
  return {tile:mesh.geometry.attributes.tile.getX(q.face.a),y:q.point.y-floor,d:q.distance}
}
for(const lod of [2,1,0]){
  const m=new Batch();
  building(m,b,w,lod);
  triangles[lod]=m.idx.length/3;
  assert(triangles[lod]<=[9800,2540,1500][lod]);
  for(const arr of [m.pos,m.tile,m.uv,m.ns,m.col])assert(arr.every(Number.isFinite));
  for(let i=0;i<m.ns.length;i+=3)assert(Math.hypot(...m.ns.slice(i,i+3))>.97,'zero normal '+i);
  mesh=m.mesh(scene);
  for(const [x,z,y] of [[2,-10,16.59],[38,-13,12.53],[-17,16,28.032],
    [-23,5,33.607],[-46,-15,30.935],[-47,12,30.935]]){
    near(hit(x,z,48,down,48).y,y,.046)
  }
  if(!lod)break;
  mesh.geometry.dispose()
}
for(let i=0;i<8;i++){
  const ray=hit((i-3.5)*1.19,1.812,1.71,north,1.84);
  assert.equal(ray.tile,GLASS);near(ray.d,1.542)
}
for(const x of piers)assert(w.collide(...courtPoint(x,3.681),.219));
const {west,east,w:width,h,start,run,n}=stair;
const turn=start-run-1.05;
const upper=floor+2*h;
for(const f of [0,1])for(let i=0;i<n;i++){
  const y=h*(f+(i+1)/n),v=start-run*(f?1-(i+.5)/n:(i+.5)/n);
  for(const side of [-.36,0,.36]){
    const u=(f?east:west)+side*width;
    const q=hit(u,v,y+.29,down,.36);
    near(q.y,y);
    assert.equal(q.tile,STAIR);
    near(w.floor(...courtPoint(u,v)),floor+y-h/(2*n),.054)
  }
}
const site=findSite('college'),order=VENUE_BY_ID.get('open-book');
near(order.x,approach.x);near(order.z,approach.z);
assert.equal(entrance({...order,mode:'walk',foot:w.floor(order.x,order.z)}).site,site);
const at=(u,v,foot)=>{
  const [x,z]=courtPoint(u,v);
  return {x,z,yaw:a/RAD,pitch:0,foot}
};
for(let u=-9.49;u< -4.99;u+=.109){
  const {x,z}=at(u,start+.858),y=w.floor(x,z);
  near(y,floor,.113);
  near(bridgeFloor(x,z,y,upper),upper);
  near(bridgeFloor(x,z,y,y),y);
  near(hit(u,start+.85,4.715,down,.61).y,2*h);
  assert(!w.collide(x,z,.22)&&!bridgeBlocked(x,z,.22,upper)&&!bridgeBlocked(x,z,.22,y))
}
const state={mode:'walk'},player=new Player(w,state,{step(){}},()=>{});
let meters=0;
function walk(u,v){
  const {x,z}=at(u,v);
  player.stop();
  state.yaw=Math.atan2(x-state.x,state.z-z)/RAD;
  player.keys.add('KeyW');
  for(let j=0;j<1800;j++){
    const d=Math.hypot(x-state.x,z-state.z),foot=state.foot;
    if(d<.046)return;
    meters+=player.tick(.014);
    near(state.foot,foot,.033)
  }
  assert.fail('blocked approaching '+[u,v]+' from '+courtLocal(state.x,state.z))
}
player.relocate(at(west,15.73));
walk(west,turn);near(state.foot,floor+h);
walk(east,turn);walk(east,start+.88);near(state.foot,upper);
walk(-9.43,start+.88);near(state.foot,upper);
walk(east,start+.88);walk(east,turn);walk(west,turn);
walk(west,15.73);near(state.foot,floor,.104);
const atlas=Object.assign(Object.create(Atlas.prototype),{world:w});
const guide=new Guide(player,atlas);
let routes=0;
for(const mode of ['walk','bike','recumbent']){
  state.mode=mode;
  for(const [u,v,y] of [[west,11.61],[west,turn],[east,turn],[east,11.477],[east,13.647,upper],[-9.147,13.683,upper]]){
    player.relocate(at(u,v,y));
    state.target=order;
    const route=atlas.routeTo(order,state);
    assert(guide.start());
    let elapsed=0;
    while(guide.active){
      const t=[.016,.144,.093,.286,.021][elapsed++%5];
      meters+=guide.tick(t);
      if(elapsed%7===0)atlas.follow(state);
      assert(elapsed<route.distance*30+200);
    }
    assert.equal(guide.reason,'arrived',mode+' '+[u,v]+' '+guide.reason+' at '+courtLocal(state.x,state.z));
    near(state.x,order.x);near(state.z,order.z);
    assert.equal(entrance(state).site,site);
    routes++
  }
}
mesh.geometry.dispose();scene.dispose();
console.log({triangles,rays,routes,meters:Math.round(meters)});
