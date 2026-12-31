// node tests/garden-pond.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import {Campus,dist,contains,closest} from '../src/geo.js';
import {Player} from '../src/player.js';
import {Batch} from '../src/mesh.js';
import {districtSeed,openDistrict} from '../src/district-packets.js';
import {CUT_STONE,GARDEN_POND} from '../src/landmark-surfaces.js';
import {stand} from '../src/foliage.js';
import {gardenPond} from '../src/garden-pond.js';
import {span,planks,width,point,tea,rails,water,pool,turn,bx,bz,pondSeats,maple} from '../src/pond-site.js';

const unpack=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=unpack('height');
const w=new Campus(JSON.parse(unpack('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const env=openDistrict(structuredClone(districtSeed(w)));
const counts=[];
for(let lod=0;lod<3;lod++){
  const a=new Batch(),b=new Batch();
  gardenPond(a,w,lod);gardenPond(b,env,lod);
  for(const key of ['pos','ns','tile','uv','idx','col']){
    assert(a[key].every(Number.isFinite),key);
    assert.deepEqual(a[key],b[key])
  }
  counts.push(a.idx.length/3);
  for(let i=0;i<a.tile.length;i++){
    if(![41,42,43,72,75].includes(a.tile[i]))continue;
    const x=a.pos[3*i]-bx,z=a.pos[3*i+2]-bz;
    const u=x*Math.cos(turn)+z*Math.sin(turn),v=z*Math.cos(turn)-x*Math.sin(turn);
    if(Math.abs(v)<span+.29&&Math.abs(u)<width(v)+.07)
      assert(a.pos[3*i+1]<planks(v)-.037,'plant across the deck '+[u,v])
  }
  let faceArea=0,pavilionTopArea=0;
  for(let i=0;i<a.idx.length;i+=3){
    const [p,q,r]=a.idx.slice(i,i+3);
    const X=a.pos[p*3],Y=a.pos[p*3+1],Z=a.pos[p*3+2];
    const ux=a.pos[q*3]-X,uy=a.pos[q*3+1]-Y,uz=a.pos[q*3+2]-Z;
    const vx=a.pos[r*3]-X,vy=a.pos[r*3+1]-Y,vz=a.pos[r*3+2]-Z;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const area=Math.hypot(nx,ny,nz)*.5;
    const cx=(X+a.pos[q*3]+a.pos[r*3])/3,cz=(Z+a.pos[q*3+2]+a.pos[r*3+2])/3;
    if(Math.abs(cx-tea.x)<1.75&&Math.abs(cz-tea.z)<1.75&&ny>area*1.98&&
      Math.abs(Y-tea.y)<.02&&Math.abs(a.pos[q*3+1]-tea.y)<.02&&Math.abs(a.pos[r*3+1]-tea.y)<.02){
      assert.equal(a.tile[p],CUT_STONE,'coplanar floor face at pavilion LOD '+lod);
      pavilionTopArea+=area
    }
    if(a.tile[p]===46&&Math.abs(cx-tea.x)<1.695&&Math.abs(cz-tea.z)<1.695){
      for(const t of [p,q,r])assert(a.pos[3*t+1]<=tea.y-.17,'pedestal protrudes into pavilion cap LOD '+lod)
    }
    if(a.tile[p]===46&&Math.abs(cx-(tea.x+1.503))<.2&&Math.abs(cz-tea.z)>=1.7&&Math.abs(cz-tea.z)<6.2){
      for(const t of [p,q,r])assert(a.pos[3*t+1]<=7.022,'return wall overlaps cap LOD '+lod)
    }
    if(a.tile[p]!==GARDEN_POND)continue;
    for(const t of [p,q,r])assert.equal(a.pos[3*t+1],water);
    const twice=(a.pos[q*3+2]-Z)*(a.pos[r*3]-X)-(a.pos[r*3+2]-Z)*(a.pos[q*3]-X);
    assert(twice>0);
    faceArea+=twice*.5
  }
  assert(Math.abs(pavilionTopArea-3.405*3.454)<.05,'pavilion floor area '+pavilionTopArea+' at LOD '+lod);
  assert(faceArea>146&&faceArea<164,faceArea)
}
assert(counts[0]<9250&&counts[1]<2120&&counts[2]<360,'pond cost '+counts);

// No foliage on the bridge or unexplained steps onto the deck.
// The mapped walk goes through the pavilion on the upper level.
for(let i=0;i<=250;i++){
  const v=(i/125-1)*span,y=planks(v);
  for(const s of [-.84,-.32,0,.36,.862]){
    const [x,z]=point(width(v)*s,v);
    assert(w.altitude(x,z)<y-.008,'terrain through bridge '+[x,z]);
    assert(Math.abs(w.floor(x,z)-y)<.002);
    assert(!w.onLawn(x,z),'lawn on deck '+[x,z,v,s]);
    assert.equal(w.collide(x,z,.05),null,'on deck '+[x,z])
  }
  for(const d of [-1,1])if(Math.abs(v)<=rails.at(-1)){
    assert.equal(w.collide(...point(width(v)*d,v),.211),'wall')
  }
}
assert(width(0)>width(3.1)+.325);
assert(Math.abs(w.floor(tea.x,tea.z)-7.061)<.002);
for(let dx=-1.68;dx<=1.68;dx+=.21)for(let dz=-1.7;dz<=1.7;dz+=.21){
  const x=tea.x+dx,z=tea.z+dz;
  assert(w.altitude(x,z)<tea.y-.03,'terrain through pavilion '+[x,z]);
  assert.equal(w.onLawn(x,z),false,'lawn on pavilion '+[x,z])
}
for(const d of [-1,1])assert(w.collide(tea.x+d*tea.r,tea.z,.12));

for(let z=23.69;z<34.95;z+=.11)
  assert.equal(w.collide(tea.x+1.5,z,.1),'wall');
for(const [x,z] of pondSeats)assert.equal(w.collide(x,z,.14),'wall');
assert.equal(w.collide(maple[0],maple[1],.2),'tree');
// All of this small crown fits in the live leaf radius. Keep the
// outer shoots, without pairing every inner spray with another mesh.
const tree=w.trees.find(t=>t[0]===maple[0]&&t[1]===maple[1]);
assert.equal(tree[2],maple[2]);
const light={u:{highQuality:{value:2}}};
let shoots=0;
stand([structuredClone(tree)],w,light,0,(_,species,tips)=>{
  shoots+=tips.length;
  assert(tips.every(t=>t.variant<3))
});
assert(shoots>12&&shoots<116,shoots);

let samples=0;
for(let x=-1120;x< -1098;x+=.161)for(let z=22;z<37;z+=.147){
  if(!contains(pool,x,z))continue;
  samples++;
  assert(!w.onLawn(x,z));
  assert(!w.onWater(x,z));
  const onBridge=!w.collide(x,z,.198);
  if(onBridge)assert(w.floor(x,z)>6.36,'walk in pond '+[x,z]);
  if(x< -1103.3&&closest(pool,x,z,true).dist>.246)
    assert(w.altitude(x,z)<water-.016,'islet '+[x,z])
}
assert(samples>5900);

const lines=[
  [-1102.203,22.136,-1102.073,24.15],[-1102.073,24.15,-1101.609,25.83],
  [-1101.609,25.83,-1100.6,29.6],[-1100.6,29.6,-1099.1,33.4],[-1099.1,33.4,-1097.9,37.3],
  [...point(0,-4.83),...point(0,4.83)],
  [-1124.087,31.47,-1123.553,25.21],[-1120.5,25,-1122.2,28.9],[-1122.2,28.9,-1121.9,31.8],
  [-1121.9,31.8,-1121.5,34.8],[-1115.9,40.2,-1113.8,39.3],[-1113.8,39.3,-1110.9,39],
  [-1108.4,39.5,-1102.4,39],[-1102.4,39,-1097.9,37.3],[-1109.2,19.9,-1104.4,21],
  [-1104.4,21,-1102.2,22.1],[-1116.4,21.1,-1112.4,19.9],[-1112.4,19.9,-1109.2,19.9]
];
let step=0,trips=0;
const state={mode:'walk'},player=new Player(w,state,{step(){},ring(){}},()=>{});
for(const [x,z,u,v] of lines){
  const n=Math.ceil(dist(x,z,u,v)*20);
  for(let j=0;j<=n;j++){
    const U=x+(u-x)*j/n,V=z+(v-z)*j/n;
    assert.equal(w.collide(U,V,.519),null,'clearance '+[U,V]);
    assert.equal(w.onLawn(U,V),false,'missing path '+[U,V])
  }
  for(const mode of ['walk','bike','recumbent']){
    state.mode=mode;
    for(const [X,Z,U,V] of [[x,z,u,v],[u,v,x,z]]){
      player.relocate({x:X,z:Z,pitch:0,yaw:Math.atan2(U-X,Z-V)*180/Math.PI});
      player.keys.add('KeyW');
      for(let j=0;j<1200&&dist(state.x,state.z,U,V)>.36;j++){
        const y=state.foot;
        player.tick(1/90,true);
        step=Math.max(step,Math.abs(state.foot-y))
      }
      assert(dist(state.x,state.z,U,V)<.38,mode+' blocked '+[state.x,state.z,U,V]);
      player.stop();trips++
    }
  }
}
assert(step<.043,'height jump '+step);

const hooks=registerHooks({load(url,context,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  return next(url,context)
}});
const {Atlas}=await import('../src/atlas.js');
hooks.deregister();
const atlas=Object.assign(Object.create(Atlas.prototype),{world:w});
let routes=0;
for(const [x,z,u,v,max] of [
  [-1102.2,22.1,-1097.9,37.3,18],[-1123.7,25.9,-1124.26,32.6,10],
  [-1116.4,21.1,-1115.9,40.2,31],[-1112.4,19.9,-1097.9,37.3,33],
  [-1115.9,40.2,-1097.9,37.3,23]
]){
  for(const mode of ['walk','bike','recumbent'])for(const [X,Z,U,V] of [[x,z,u,v],[u,v,x,z]]){
    const {path,distance}=atlas.routeTo({x:U,z:V},{x:X,z:Z,mode});
    assert(path.length>=2&&distance<max,'Detour '+[x,z,u,v,mode,distance]);
    const points=path.map(([x,z])=>({x,z}));
    for(let i=1;i<points.length;i++)assert(atlas.paths.clear(points[i-1],points[i]));
    routes++
  }
}
console.log({counts,samples,shoots,trips,step,routes});
