// node tests/portico.mjs. Check the rendered meshes against the same
// terrain, clearance and obstructions the player and guide will sample.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {facade} from '../src/landmark-corridor-kit.js';
import {GLASS,ENAMEL,CUT_STONE,IRON_SASH,STAIR,LETTERS} from '../src/landmark-surfaces.js';
import {unionBase,unionAxis,pyleAxis,main,west,east,pyleUpper,pyleLower,wing,pyleSign} from '../src/portico-floor.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const material=new T.MeshBasicMaterial({side:T.DoubleSide}),ray=new T.Raycaster();
function model(id){
  const b=w.buildings.find(b=>b[0]===id&&b[4]>5);
  const batch=new Batch(),frame=new Batch();
  if(id===37965574)facade(frame,b,w,2);
  else frame.at(...Object.values(unionBase));
  building(batch,b,w,0);
  for(const key of ['pos','ns','uv'])assert(batch[key].every(Number.isFinite),b[1]+' '+key);
  const mesh=batch.mesh(material),axis=id===37965574?pyleAxis:unionAxis;
  const point=(u,v,y=0)=>frame.point(axis+u,y,v);
  return {mesh,frame,point}
}
const hall=model(-19355831),pyle=model(37965574);
function cast(m,o,d,far=6){
  ray.set(new T.Vector3(...o),new T.Vector3(...d).normalize());
  ray.far=far;
  const hit=ray.intersectObject(m.mesh,false)[0];
  assert(hit,'no geometry at '+o);
  return {depth:hit.distance,tile:m.mesh.geometry.attributes.tile.getX(hit.face.a),y:hit.point.y}
}
const front=(m,u,y,v)=>cast(m,m.point(u,v,y),[m.frame.sin,0,-m.frame.cos]);
const near=(a,b,e=.008)=>assert(Math.abs(a-b)<e,a+' ≠ '+b);
function clear(m,u,v){
  const [x,,z]=m.point(u,v);
  return w.collide(x,z,.34)===null
}
let samples=0;
function walk(m,...path){
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[c,d]=path[i],n=Math.ceil(Math.hypot(c-a,d-b)/.079);
    let prev;
    for(let j=0;j<=n;j++){
      const u=a+(c-a)*j/n,v=b+(d-b)*j/n,[x,,z]=m.point(u,v);
      assert(clear(m,u,v),'blocked approach at '+[x,z]);
      assert(!w.onLawn(x,z),'grass on approach at '+[x,z]);
      const y=w.floor(x,z);
      if(j)near(y,prev,.047);
      prev=y;samples++
    }
  }
}
function steps(m,f,at){
  // Sample each tread at its center and either side of each riser.
  for(let j=0;j<=f.n;j++){
    for(const q of [j-.41,j,j+.41]){
      if(q<=0||q>=f.n)continue;
      const [x,,z]=m.point(...at(f.start+(f.end-f.start)*q/f.n)),y=w.floor(x,z);
      const hit=cast(m,[x,y+.162,z],[0,-1,0],.313);
      assert.equal(hit.tile,STAIR);
      near(hit.y,f.top+(f.bottom-f.top)*j/f.n);
      near(hit.y,y,.084);
      assert(w.altitude(x,z)<hit.y-.002,'terrain piercing tread at '+[x,z])
    }
  }
}
for(const s of [-1,1]){
  walk(hall,[3.056*s,-4.371],[3.056*s,7.316],[12.23*s,7.316],[12.23*s,17.427]);
  const {across,down}=s<0?west:east;
  steps(hall,main,z=>[3.056*s,z]);
  steps(hall,across,u=>[s*u,7.316]);
  steps(hall,down,v=>[s*12.23,v]);
  assert(!clear(hall,s*1.528,-1.093),'column');
  if(s===1)assert(!clear(hall,s*12.47,5.168),'east rear wall');
  for(const dx of [-1.61,1.61]){
    assert.equal(front(hall,s*12.585+dx,1.199,2.044).tile,IRON_SASH,'occluded lower window')
  }
  assert(!clear(pyle,s*4.089,3.994),'canopy column');
  assert(!clear(pyle,s*1.198,6.446),'handrail')
}
walk(hall,[-13.224,7.316],[-13.224,.815]);
for(const u of [-3.056,0,3.056]){
  assert(clear(hall,u,-4.359));
  assert(!clear(hall,u,-5.522));
  assert.equal(front(hall,u+.466,4.699,-3.043).tile,GLASS)
}
assert(!clear(hall,0,1.948),'center rail');
// Keep the projecting moulding and reveal at one radius. Misaligned
// facets show up as black triangles when looking up through the arcade.
for(const q of [1.5,4.5,6.5,9.5,11.5,14.5]){
  const a=q*Math.PI/16,co=Math.cos(a);
  for(const v of [-.201,.236,.333,.405]){
    const soffit=cast(hall,hall.point(0,-1.093+v,6.882),
      [co*hall.frame.cos,Math.sin(a),co*hall.frame.sin]);
    near(soffit.depth,1.307*Math.cos(Math.PI/32),.001);
    assert.equal(soffit.tile,CUT_STONE)
  }
}
for(let u=-9;u<=9;u++){
  const [x,,z]=hall.point(u,11.334);
  assert(w.altitude(x,z)<5.253,'lawn overtops the planting bed')
}
assert.equal(front(pyle,pyleSign.u-.575,.579,pyleSign.v+1).tile,LETTERS);
// The covered cross-aisle is open between the doors. Each bay has a
// continuous ceiling spanning from one side of the pier to the next.
walk(hall,[-7.119,-3.356],[7.119,-3.356]);
for(const u of [-1.528,.542,1.528]){
  const vault=cast(hall,hall.point(u,-3.356,3.643),[0,1,0]);
  near(vault.y,13.682,.038)
}
for(const u of [-2.239,0,2.239])walk(pyle,[u,.389],[u,12.056]);
walk(pyle,[.414,3.146],[-17.115,3.146]);
for(const f of [pyleUpper,pyleLower])steps(pyle,f,v=>[0,v]);
for(const f of [wing.upper,wing.lower])steps(pyle,f,u=>[-u,3.751]);
for(const [u,y] of [[0,7.678],[-4.322,7.164],[4.322,7.164]]){
  const roof=cast(pyle,pyle.point(u,2.776,2.321),[0,1,0]);
  assert.equal(roof.tile,CUT_STONE);near(roof.y,y)
}
near(cast(pyle,pyle.point(0,3.048,7.656),[0,-1,0]).y,8.961);
for(const u of [-1.443,-.481,.481,1.443]){
  const door=front(pyle,u,2.032,1.208);
  assert.equal(door.tile,GLASS);near(door.depth,1.453)
}
// Locate the long wall on its actual surveyed bearing. Measure the
// visible outer cap, both door leaves and projection of the eave.
const f=new Batch().at(unionBase.x,unionBase.y,unionBase.z,unionBase.a+Math.PI);
const width=Math.hypot(40.806,.047),bay=width/11;
f.at(...f.point(-34.183,0,58.8245),unionBase.a+Math.PI+Math.atan2(.047,40.806));
const terrace={mesh:hall.mesh,frame:f,point:(u,v,y)=>f.point(u,y,v)};
for(const s of [-1,1]){
  assert.equal(front(terrace,bay/6+s*.021,.243,3).tile,ENAMEL);
  assert.equal(front(terrace,bay/6+s*.03,.243,3).tile,GLASS);
  const door=front(terrace,2*bay+s*.47,-.974,3);
  assert.equal(door.tile,GLASS);near(door.depth,2.925);
  assert.equal(front(terrace,2*bay+s*.47,-.224,3).tile,ENAMEL);
  assert.equal(front(terrace,2*bay+s*1.39,-.974,3).tile,ENAMEL)
}
// The real angle of neither corner is quite 90 degrees. Confirm that
// the adjoining faces share the outer vertices of the soffit.
const positions=hall.mesh.geometry.attributes.position;
for(const [u,v] of [[width*.5+1.47,1.459],[-width*.5-1.461,1.459]]){
  const p=new T.Vector3(...terrace.point(u,v,2.337));
  const corners=[];
  for(let i=0;i<positions.count;i++){
    const v=new T.Vector3().fromBufferAttribute(positions,i);
    if(v.distanceTo(p)<.016)corners.push(v)
  }
  assert.equal(corners.length,4);
  for(const v of corners)assert(corners[0].distanceTo(v)<.00001,'open mitre')
}
near(front(terrace,2*bay-.48,2.516,3).depth,1.507);
near(front(terrace,2*bay-.48,2.441,3).depth,1.562);
const [doorX,,doorZ]=terrace.point(2*bay,.842,0);
near(w.floor(doorX,doorZ),4.26);
assert(!w.collide(doorX,doorZ,.34),'blocked Terrace walkway');
for(const item of [hall,pyle])item.mesh.geometry.dispose();
material.dispose();
console.log('Langdon approaches, 9 flights, Pyle canopy and Terrace mullions passed.',samples,'path samples')
