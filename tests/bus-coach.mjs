// Shapes and route signs of the two buses, without a GPU.
import assert from 'node:assert/strict';
import * as T from 'three';
import {net} from './bus-near.mjs';
import {vehicles} from '../src/bus-chassis.js';
import {coachGeometry,coaches,seatsOf,HUB} from '../src/bus-coach.js';
import {coachFace,SignSheet,STRIPS} from '../src/bus-signs.js';

const v3=(a,i)=>new T.Vector3().fromBufferAttribute(a,i);

// ---- shapes: the wheels are where the chassis has its axles
const size={long:[12000,2000],short:[8000,1500]};
for(const kind of ['long','short'])for(const near of [true,false]){
  const g=coachGeometry(kind,near),{position,uv,tile,axis}=g.attributes;
  const k=vehicles[kind],c=coaches[kind],faces=g.index.count/3;
  for(const a of [...Object.values(g.attributes),g.index])
    assert.ok(a.array.every(Number.isFinite),'broken vertex');
  assert.ok(faces<size[kind][near?0:1],`${kind} ${near} ${faces}`);
  assert.equal(g.groups.length,near?3:1);
  g.computeBoundingBox();const {min,max}=g.boundingBox;
  assert.ok(Math.abs(min.y)<.01&&max.y<3.5&&max.x<1.6);
  assert.ok(Math.abs(max.z-c.nose)<.32&&Math.abs(c.nose-c.length-min.z)<.06,'length');
  // zero is the middle of the front body, as the chassis gives it
  assert.ok(Math.abs(2*c.nose-k.front-k.base-(k.tail?k.joint:k.rear))<1e-9);
  const hubs=new Set(),limit={};
  for(let i=0;i<axis.count;i++){
    const a=axis.getX(i);if(!a||Math.abs(a)>50)continue;
    hubs.add(a.toFixed(3));
    limit[a]=Math.max(limit[a]??0,Math.hypot(position.getY(i)-HUB,position.getZ(i)-a))
  }
  const at=[k.front,k.front+k.base,...k.tail?[k.front+k.base+k.joint+k.tail]:[]];
  assert.deepEqual([...hubs].map(Number).sort((a,b)=>b-a),at.map(d=>+(c.nose-d).toFixed(3)));
  for(const r of Object.values(limit))assert.ok(Math.abs(r-HUB)<.01,'round wheels on the road');
  // ---- no letter is mirrored or upside down
  let signs=0;
  for(let i=0;i<g.index.count;i+=3){
    const [a,b,d]=[0,1,2].map(j=>g.index.getX(i+j));
    if(![-11,-22,-23].includes(tile.getX(a)))continue;
    const A=v3(position,a),e=v3(position,b).sub(A),f=v3(position,d).sub(A);
    const [u,v,U,V]=[uv.getX(b)-uv.getX(a),uv.getY(b)-uv.getY(a),uv.getX(d)-uv.getX(a),uv.getY(d)-uv.getY(a)];
    const q=1/(u*V-U*v),right=e.clone().multiplyScalar(V*q).addScaledVector(f,-v*q);
    const up=f.clone().multiplyScalar(u*q).addScaledVector(e,-U*q);
    const out=v3(g.attributes.normal,a);
    assert.ok(right.clone().cross(up).dot(out)>0,'mirrored '+tile.getX(a));
    assert.ok(up.y>0&&Math.abs(right.y)<1e-6,'upside down');signs++
  }
  assert.ok(signs>(near?14:8),`${signs} sign faces`)
}
// Doors on the right only, but a long bus also opens to the left.
const doors=kind=>new Set([...coachGeometry(kind,true).attributes.axis.array]
  .filter(a=>Math.abs(a)>50).map(a=>Math.abs(a)>250?'left':Math.abs(a)>150?'right':'fold'));
assert.deepEqual([...doors('long')].sort(),['fold','left','right']);
assert.deepEqual([...doors('short')],['fold']);

// The first seat is for the visitor: at the curb and free, with room ahead.
for(const c of Object.values(coaches)){
  const list=seatsOf(c),[first]=list;
  assert.ok(first.x<0&&!first.taken&&!first.rear&&first.d>c.axles[0]+1.2);
  assert.ok(list.filter(o=>o.taken).length>1&&list.filter(o=>o.taken).length<6);
  for(const o of list)assert.ok(o.cushion-o.foot>.4&&o.cushion-o.foot<.5&&o.d<c.length-1.4)
}

// ---- what the signs say
const pairs=new Map(net.runs.map(r=>[r.label+'|'+r.text,r]));
assert.ok(pairs.size>50);
for(const r of pairs.values()){
  const {label,lines,red}=coachFace(r);
  assert.equal(label,r.label);assert.equal(red,label==='A1'||label==='A2');
  assert.ok(lines.length<3&&lines.every(t=>t.length&&t.length<23),lines.join());
  assert.ok(!/ or |ending|stop|^\d-|undefined/i.test(lines.join(' ')),lines.join())
}
const face=(label,text)=>coachFace({label,text}).lines;
assert.deepEqual(face('D2','2-AIRPORT'),['AIRPORT']);
assert.deepEqual(face('80','MEMORIAL UNION VIA EAGLE HEIGHTS'),['MEMORIAL UNION','VIA EAGLE HEIGHTS']);
{
  const sheet=new SignSheet(),all=[...pairs.values()];sheet.tick();
  const first=all.slice(0,STRIPS).map(r=>sheet.strip(r));
  assert.deepEqual(first.sort((a,b)=>a-b),[...Array(STRIPS).keys()]);
  assert.equal(sheet.strip(all[STRIPS]),-1,'a sign in sight is never overwritten');
  sheet.tick();for(const r of all.slice(1,STRIPS))sheet.strip(r);
  const free=sheet.keys.indexOf(all[0].label+'|'+all[0].text);
  assert.equal(sheet.strip(all[STRIPS]),free);
  assert.equal(sheet.strip(null),-1);assert.equal(sheet.strip({label:'80',text:''}),-1)
}

console.log('Buses: shapes and signs',{signs:pairs.size});
