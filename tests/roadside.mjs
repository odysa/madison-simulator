// Node audit with the same roads, crossings and elevation mesh as the game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Roadside} from '../src/roadside.js';
import {buildGround} from '../src/ground.js';
import {lanes} from '../src/road-controls.js';
import {oneWay} from '../src/oneway.js';
import {overpasses,upperLevel} from '../src/overpasses.js';
import {Campus,closest,contains,dist,RAD,inPolygon} from '../src/geo.js';
import {Street} from '../src/street.js';
import {Player} from '../src/player.js';
import {PLACES} from '../src/places.js';
import {atStop,back,eastFrame,front,span,westFrame} from '../src/street-station.js';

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
      for(const [k,width,mat,name,line] of world.street.get(a,b)){
        if(width>24||mat===4)continue;
        // The State Street cross section is 24 ft curb to curb east of Lake.
        const state=name==='State Street'&&mat===1&&a>213;
        const gap=closest(line,a,b).dist-(state?3.66:width*.5);
        if(k===1||k===2||state)nearest=Math.min(nearest,gap);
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
  [-732,405],[-1133,741],[-1029,64],[-859,37],[-1530,57],
  [214,232],[344,235],[543,240],[677,242],[820,246],[973,248]];
for(let q=0;q<3;q++){
  for(const [a,b] of corners)inspect(a,b,q);
  for(const {x,z} of PLACES)inspect(x,z,q);
}
for(let z=55;z<670;z+=6)inspect(-52,z,1);
// Confirm paint on the actual triangles, including the absence of
// two-way center stripes over a one-way street or pedestrian crossing.
function ink(x0,x1,z0,z1,audit=true){
  const x=(x0+x1)*.5,z=(z0+z1)*.5;
  if(audit)inspect(x,z,2);
  else do street.update(x,z,0);while(street.jobs.length);
  let yellow=0,white=0,red=0,green=0;
  const dashes=[],stops=[];
  for(const mesh of street.group.children){
    const {position:p,tint:c,normal:n}=mesh.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      if(x<x0||x>x1||z<z0||z>z1||n.getY(i)<.995)continue;
      const h=p.getY(i)-world.altitude(x,z);
      if(h<.009||h>.026)continue;
      const r=c.getX(i),g=c.getY(i),b=c.getZ(i);
      if(r>1.1&&g>.75&&b<.59){yellow++;dashes.push([x,z])}
      if(Math.min(r,g,b)>1.01)white++;
      if(Math.min(r,g,b)>.99&&Math.abs(h-.017)<.0003)stops.push([x,z]);
      if(r>.68&&g<.38&&b<.31)red++;
      if(g>.535&&r<.5)green++;
    }
  }
  return {yellow,white,red,green,dashes,stops};
}
// Look down onto the actual curb meshes at Gilman, then along the shops.
inspect(554.5,239.8,2);
const ray=new T.Raycaster();
function streetHeight(x,z){
  const y=world.altitude(x,z);
  ray.set(new T.Vector3(x,y+1,z),new T.Vector3(0,-1,0));
  const hit=ray.intersectObjects(street.group.children,false)[0];
  return hit?hit.point.y-y:0
}
for(const [x,z] of [[538.04,238.76],[548.08,236.86],[547.22,242.865],[554.5,236.3],[554.5,243.5]])
  assert(streetHeight(x,z)<.04,'raised curb across State Street at '+[x,z]);
assert.equal(streetHeight(554.5,240),0,'keep the concrete visible between the crossing lines');
for(const x of [553.34,555.66])
  assert(streetHeight(x,240)>.01,'missing State Street crossing line');
for(const side of [-1,1])
  assert(streetHeight(572,240.17+side*3.78)>.09,'missing curb alongside State Street');
inspect(-40,228,2);
assert(streetHeight(-39.84,229.54)<.04,'curb on the Library Mall footpath');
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
// Curbs run out before a bridge deck instead of lying on it. Look along every edge.
for(const {x,z,l,style} of overpasses){
  if(style!=='divided'&&style!=='street')continue;
  do street.update(x,z,2);while(street.jobs.length);
  const lying=[];
  let near=0;
  for(const {geometry:{index:{array:order},attributes:{position:p}}} of street.group.children)
    for(let k=0;k<order.length;k++){
      const [a,b]=[order[k],order[k%3===2?k-2:k+1]].map(i=>[p.getX(i),p.getY(i),p.getZ(i)]);
      if(dist(a[0],a[2],x,z)>l+2)continue;
      for(let t=0;t<1;t+=.125){
        const [u,y,v]=a.map((c,i)=>c+(b[i]-c)*t),deck=upperLevel(u,v);
        if(deck===null||Math.abs(y-deck)>.5)continue;
        near++;
        if(y>deck+.005)lying.push([u,v]);
      }
    }
  assert(near>100);
  assert.equal(lying.length,0,'curb on the bridge at '+lying[0]);
}
const bars=[...street.bars.cells.values()].flat();
const byControl=(x,z,r)=>bars.filter(p=>Math.hypot(p.x-x,p.z-z)<=r);
assert.equal(byControl(-49.4,125.9,17).length,3,'all-way stop on Langdon');
assert.equal(byControl(-51.1,226.4,14).length,0,'uncontrolled crossing at Library Mall');
const park=byControl(-51.2,412.1,19);
assert.equal(park.length,3,'Park and University have three inbound approaches');
assert(park.some(b=>b.u<-.99&&b.right-b.left>12),'westbound stop bar spans the carriageway');
assert(byControl(-68.2,545.2,22).some(b=>b.u>.99&&b.right-b.left>12),'eastbound West Johnson stop bar');

// One-way streets. The list names each street by its ends, so one that is added,
// split or moved has to fail here until the script has been run again.
const tally=kind=>[1,-1,0].map(flow=>world.roads.filter(r=>r[0]===kind&&!r.estimated&&oneWay(r)===flow).length);
assert.deepEqual([1,2,3].map(tally),[[247,0,124],[98,0,310],[3,0,1317]],
  'streets no longer match src/oneway.js, run scripts/oneway.mjs again');
// All of them happen to be drawn in driving order. Drawn backward they answer -1.
for(const road of world.roads)if(oneWay(road)){
  const back=[];
  for(let i=road[4].length;i;i-=2)back.push(...road[4].slice(i-2,i));
  assert.equal(oneWay(road.with(4,back)),-1);
}
// The piece of a street under a point, and whether it is drawn toward (u,v).
function beneath({name,x,z,u,v}){
  let best={dist:9};
  for(const road of world.street.near(x,z,9)){
    const [kind,,,title,p]=road;
    if(kind!==1&&kind!==2||title!==name)continue;
    for(let i=2;i<p.length;i+=2){
      const {dist,angle}=closest(p.slice(i-2,i+2),x,z),along=Math.cos(angle)*u+Math.sin(angle)*v;
      if(Math.abs(along)>.8&&dist<best.dist)best={dist,along,road};
    }
  }
  return best;
}
// Direction and lanes come from the photos and the city ordinance listed in
// roadside-references.md, so the list is not its own witness.
const facts=[
  ['West Gorham Street',647,270,-.72,.69,2],['Babcock Drive',-974,356,-.78,-.62,1],
  ['Highland Avenue',-2366,55,0,1,1],['Highland Avenue',-2355,55,0,-1,1],
  ['Highland Avenue',-2353,330,0,1,2],['University Bay Drive',-2753,312,0,1,2],
  ['University Avenue',-300,407,-1,0,4],['University Avenue',-1250,394,-1,0,1],
  ['West Johnson Street',-232,542,1,0,4],['North Randall Avenue',-738,777,.2,.98,1]
].map(([name,x,z,u,v,count])=>({name,x,z,count,...beneath({name,x,z,u,v})}));
for(const {name,road,along} of facts)assert(oneWay(road)*along>0,name+' runs the other way');
for(const [name,x,z,u,v] of [['Langdon Street',105,129,1,0],['North Park Street',-51,240,0,1],
  ['Observatory Drive',-1504,57,1,0],['West Dayton Street',-247,667,1,0]]){
  assert.equal(oneWay(beneath({name,x,z,u,v}).road),0,name+' runs both ways');
}
const gorham=ink(640,654,263,277),babcock=ink(-981,-967,349,363),highland=ink(-2371,-2351,48,62);
assert.equal(gorham.yellow+babcock.yellow+highland.yellow,0,'two-way line on a one-way street');
assert(gorham.white>15&&!babcock.white&&!highland.white,'dashes belong between two lanes');
const single=bars.map(bar=>({bar,...beneath(bar)})).filter(({road})=>oneWay(road));
assert.equal(single.filter(({road,along})=>oneWay(road)*along<0).length,0,'stop lines for traffic that never comes');
assert(single.every(({bar})=>bar.left< -2),'a one-way stop line spans the street');
assert.equal(bars.length,228);
// The crosswalk at State Street is slanted. The line in front of it is as well,
// so it reaches both curbs without touching the stripes.
const {stops}=ink(679,694,223,241);
assert(Math.max(...stops.map(([x,z])=>Math.hypot(x-stops[0][0],z-stops[0][1])))>6);
for(const [x,z] of stops)for(const [kind,width,,,p] of world.street.near(x,z,6)){
  if(kind===5)assert(closest(p,x,z).dist>width*.5+.4,'stop line on the crosswalk');
}
for(const {name,x,z,road,count} of facts)assert.equal(lanes(road,x,z).count,count,'lanes on '+name);

// The ground texture carries the same lines into the distance. Record its
// strokes on a stand-in canvas over every main street.
let line,dash;
const strokes=[],nothing=()=>({addColorStop(){}});
const pen=new Proxy({
  beginPath(){line=[]},moveTo(x,z){line.push(x,z)},lineTo(x,z){line.push(x,z)},setLineDash(d){dash=d},
  stroke(){if(this.strokeStyle==='#ffffff'&&this.lineWidth>.1)strokes.push([line.join(),dash])}
},{get:(o,k)=>o[k]??nothing});
globalThis.document={createElement:()=>({getContext:()=>pen})};
const main=new Map(world.roads.filter(r=>r[0]===1&&r[1]>6).map(r=>[r[4].join(),r])),far=new Map();
for(const tile of new Set([...main.values()].map(([,,,,p])=>[p[0],p[1]].map(v=>Math.floor(v/128)*128).join()))){
  buildGround(world,{u:{}},...tile.split(',').map(Number),1);
  for(const [p,dash] of strokes.splice(0))far.set(main.get(p),dash);
}
delete globalThis.document;
const stray=[...main.values()].filter(r=>far.has(r)===(oneWay(r)!==0));
assert.deepEqual(stray.map(r=>r.slice(3)),[],'distant and close lines disagree');
// Up close too, every main street has a yellow line exactly when traffic runs both
// ways. Look at the middle of its longest piece. Short ones may lie inside a junction.
for(const road of main.values()){
  const p=road[4];
  let length=0,x,z;
  for(let i=2;i<p.length;i+=2){
    const l=Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1]);
    if(l>length){length=l;x=(p[i]+p[i-2])*.5;z=(p[i+1]+p[i-1])*.5}
  }
  const yellow=ink(x-9,x+9,z-9,z+9,false).dashes
    .some(([a,b])=>closest(p,a,b).dist<3&&Math.hypot(a-x,b-z)<length*.4);
  assert(oneWay(road)?!yellow:yellow||length<15,'center line of '+road[3]+' at '+[x,z]);
}
// Langdon has dashes. They fall on the same spots from near and far.
const langdon=beneath({name:'Langdon Street',x:105,z:129,u:1,v:0}).road[4];
const pattern=far.get(main.get(langdon.join())),{dashes}=ink(90,120,122,135);
assert(pattern?.length===2&&dashes.length>40,'Langdon is dashed near and far');
const [on,off]=pattern;
for(const [x,z] of dashes){
  let run=0,best={dist:9};
  for(let i=2;i<langdon.length;i+=2){
    const [a,b,c,d]=langdon.slice(i-2),q=closest([a,b,c,d],x,z);
    if(q.dist<best.dist)best={dist:q.dist,run:run+Math.hypot(q.x-a,q.z-b)};
    run+=Math.hypot(c-a,d-b);
  }
  assert((best.run+.01)%(on+off)<on+.02,'Langdon dash at '+[x,z]);
}
console.log({chunks,high,planterVertices,stairVertices,bars:bars.length,peak,peakDepth,peakCalls,frames,worst});
assert.deepEqual(problems,[]);
assert(high>5000);

const furniture=new Street(scene,world,{solid:new T.ShaderMaterial(),u:{}});
// A bench with a direction on the map faces that way. Its seat is on local +z.
const benches=world.props.filter(([kind,,,direction])=>kind==='bench'&&direction>=0);
const facing=benches.flatMap(([kind,x,z,direction])=>[...furniture.tiles.near(x,z,1)]
  .filter(o=>o.kind===kind&&dist(o.x,o.z,x,z)<1)
  .map(o=>({at:[x,z],off:Math.sin(o.a)*Math.sin(direction*RAD)+Math.cos(o.a)*Math.cos(direction*RAD)+1})));
assert.equal(facing.length,11); // There is no room for the twelfth.
assert.deepEqual(facing.filter(b=>b.off>.001).map(b=>b.at),[],'benches face another way than the map says');
const state={mode:'walk'},player=new Player(world,state,{step(){}},()=>{});
// Walk directly and diagonally into the Sellery portico. A misplaced bed
// could cover the doors without triggering a solid collision.
const planted=(x,z)=>world.gardensGrid.get(x,z).some(p=>inPolygon([p],x,z));
assert(planted(7,616));
for(const mode of ['walk','bike'])for(const [x,z] of [[.55,622],[5.5,621]]){
  state.mode=mode;
  player.relocate({x,z,yaw:Math.atan2(.55-x,z-612.5)/RAD,pitch:0});
  player.keys.add('KeyW');
  for(let i=0;i<160;i++){
    const old=state.foot;
    player.tick(1/30);
    const {x:u,z:v}=state;
    assert(!planted(u,v)&&!world.onLawn(u,v)&&Math.abs(state.foot-old)<.025)
  }
  assert(Math.abs(state.x-.55)<.67&&state.z>612.68&&state.z<612.85)
}
const posts=[...furniture.tiles.near(37,636,24)].filter(o=>o.kind==='basketball');
assert.equal(posts.length,4);
for(const {x,z,a} of posts){
  assert.equal(world.collide(x,z,.08),'furniture');
  assert(!world.roadway(x,z));
  const u=x-Math.sin(a)*12.23,v=z+Math.cos(a)*12.23;
  assert(Math.min(dist(u,v,28.65,636.6),dist(u,v,46.45,636.95))<.01);
  assert(!world.onLawn(u,v)&&!world.collide(u,v,.4))
}
assert(!world.onLawn(37.5,636.6));
for(const [x,z] of [[19.9,622.5],[19.4,650.5]])for(let i=0;i<35;i+=.4)
  assert(!world.collide(x+i,z+.02*i,.34),'blocked Sellery walk');
// The shadows on the floor of a bus shelter lie under its posts. Nothing stands in the middle.
// The front posts are in the gutter. Its concrete must not hide their shadow.
for(const frame of [westFrame,eastFrame]){
  const {contact,tiles}=furniture;
  contact.update(new Map([[0,{lod:0,items:tiles.get(frame.x,frame.z)}]]));
  contact.mesh.geometry.setAttribute('uv',contact.mesh.geometry.attributes.spot);
  do street.update(frame.x,frame.z,2);while(street.jobs.length);
  const dark=(u,v,r)=>{
    const [x,z]=atStop(frame,u,v),y=world.floor(x,z)+1;
    ray.set(new T.Vector3(x,y,z),new T.Vector3(0,-1,0));
    const curb=ray.intersectObjects(street.group.children,false)[0]?.distance??2;
    return ray.intersectObject(contact.mesh,false).filter(({uv,distance})=>uv.length()<r&&distance<curb).length
  };
  assert.equal(dark(0,0,.8),0,'shadow without a post in the shelter at '+[frame.x,frame.z]);
  for(const u of [-span,span])for(const v of [back,front])
    assert.equal(dark(u,v+.15,.8),1,'no shadow at the foot of a post in the shelter at '+[frame.x,frame.z]);
}
