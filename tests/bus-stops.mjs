// A sign at every real stop: its routes, its place, and the old poles that
// stay until the new ones are there. No GPU required.
import assert from 'node:assert/strict';
import * as T from 'three';
import {world as w,net} from './bus-near.mjs';
import {closest} from '../src/geo.js';
import {Street} from '../src/street.js';
import {ROUTES,StopPoles,isRapid,routesAt} from '../src/bus-stops.js';

const scene=new T.Scene();
const light={u:{},sun:new T.Vector3(.62,.64,.47)},street=new Street(scene,w,light);

// ---- the poles of the map go when ours come, and nothing else goes
const things=()=>{
  const n={};for(const l of street.tiles.cells.values())for(const o of l)n[o.kind]=(n[o.kind]??0)+1;
  return n
};
const before=things();
street.update(-30,124,2,0);while(street.todo.length)street.update(-30,124,2,0);
assert.ok(before.bus_stop>100,'the old poles stay as long as there is no data');
const poles=new StopPoles(scene,w,light,street,net);
const {bus_stop,...rest}=before;assert.deepEqual(things(),rest);
street.update(-30,124,2,0);
assert.ok(street.todo.length||[...street.visible.values()].some(e=>e.lod>=0),'their cells are drawn again');
assert.ok(street.surface.street===street,'bus-fleet.js finds the street on its material');
while(street.todo.length)street.update(-30,124,2,0);
for(const {items} of street.visible.values())assert.ok(items.every(o=>o.kind!=='bus_stop'));

// ---- the plates name the routes that stop there
assert.equal(net.stops.length,152);
assert.deepEqual([...new Set(net.lines.map(l=>l.route))].sort(),[...ROUTES].sort());
for(const o of net.stops){
  const real=new Set(net.lines.filter(l=>l.stops.some(s=>s.stop===o)).map(l=>l.route));
  const shown=routesAt(o);
  assert.deepEqual(new Set(shown),real,o.id);
  assert.ok(shown.length&&shown.length<=9,'nine fields on a plate');
  assert.deepEqual(shown,ROUTES.filter(r=>real.has(r)),'letters first, then numbers');
  assert.match(o.id,isRapid(o)?/^\d{5}$/:/^\d{4}$/);
  if(isRapid(o))assert.ok(shown.every(r=>'ABF'.includes(r)))
}
assert.deepEqual(routesAt(net.stop.get('0432')),'C D J O R 28 38 65'.split(' '));
assert.equal(net.stops.filter(isRapid).length,11);

// ---- off the road, clear of every bus, beside the front door
for(const o of net.stops)poles.place(o);
for(const l of net.lines)l.open();
let odd=0;
for(const o of net.stops){
  const p=o.sign,{line,s}=o.calls[0],nose=line.at(s+line.kind.front);
  const away=Math.hypot(p.x-nose.x,p.z-nose.z);
  assert.ok(away<9.5,`${o.id} ${away}`);if(away>5)odd++;
  assert.ok(Math.abs(Math.hypot(p.dx,p.dz)-1)<1e-6&&p.dx*nose.dx+p.dz*nose.dz>.8,'faces the bus');
  for(const l of net.lines)if(l.near(p.x,p.z,3))for(let s=0;s<=l.length;s++){
    const q=l.at(s);assert.ok(Math.hypot(q.x-p.x,q.z-p.z)>1.8,`${o.id} in the way of ${l.key}`)
  }
  for(const [code,width,,,way] of w.street.get(p.x,p.z))if(code>0&&code<4)
    assert.ok(closest(way,p.x,p.z).dist>width/2+.1,`${o.id} on the road`);
  const hit=w.collide(p.x,p.z,.05);
  assert.ok(!hit||hit==='boundary',`${o.id} in ${hit}`);
  assert.ok(Math.abs(p.y-w.altitude(p.x,p.z))<1e-6)
}
// The real street lamps have taken some places at the curb.
assert.ok(odd<20,`${odd} signs far from the bus`);

// ---- around the visitor, one more in each frame
const camera={position:new T.Vector3(-30,8,124)},made=[];
for(const o of net.stops)o.sign=null;
const fresh=new StopPoles(scene,w,light,street,net);
for(let i=0;i<40;i++){fresh.update(camera,2);made.push(net.stops.filter(o=>o.sign).length)}
assert.ok(made.every((n,i)=>n-(made[i-1]??0)<2)&&made.at(-1)>2&&made.at(-1)===made[20]);
const {geometry,name}=fresh.mesh;assert.equal(name,'Bus stop signs');
assert.equal(scene.children.filter(o=>o===fresh.mesh).length,1);
assert.ok(geometry.index.count/3<made.at(-1)*110);
fresh.update({position:{x:9000,y:0,z:9000}},2);assert.equal(fresh.mesh,null);

// ---- no letter is mirrored, seen from the side it is on
const v3=(a,i)=>new T.Vector3().fromBufferAttribute(a,i);
for(const id of ['0010','0432','10069','10057']){
  const o=net.stop.get(id);poles.place(o);const p=o.sign;
  const one=new StopPoles(scene,w,light,street,{...net,stops:[o]});
  one.update({position:p},2);
  const g=one.mesh.geometry,{position,normal,uv,tile}=g.attributes;let letters=0,ahead=0;
  for(let i=0;i<g.index.count;i+=3){
    const [a,b,d]=[0,1,2].map(j=>g.index.getX(i+j));if(tile.getX(a)!==1)continue;
    const A=v3(position,a),e=v3(position,b).sub(A),f=v3(position,d).sub(A),out=v3(normal,a);
    const [u,v,U,V]=[uv.getX(b)-uv.getX(a),uv.getY(b)-uv.getY(a),uv.getX(d)-uv.getX(a),uv.getY(d)-uv.getY(a)];
    const q=1/(u*V-U*v),right=e.clone().multiplyScalar(V*q).addScaledVector(f,-v*q);
    const up=f.clone().multiplyScalar(u*q).addScaledVector(e,-U*q);
    assert.ok(right.clone().cross(up).dot(out)>0&&up.y>0,id+' mirrored');
    letters++;if(out.x*p.dx+out.z*p.dz<-.99)ahead++
  }
  assert.ok(letters>20&&ahead>=letters/2,`${id} ${letters} ${ahead}`)
}
console.log('Bus stops: 152 signs, their routes and places',{'more than 5 m from the bus':odd});
