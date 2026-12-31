import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {Street} from '../src/street.js';
import * as T from 'three';
const w=new Campus(JSON.parse(gunzipSync(readFileSync('public/world/campus.gz'))),new Int16Array(gunzipSync(readFileSync('public/world/height.gz')).buffer));
const scene=new T.Scene(),light={solid:new T.MeshBasicMaterial()};
let start=performance.now();
const street=new Street(scene,w,light);
const items=[...street.tiles.cells.values()].flat();
console.log('init',performance.now()-start,'objects',items.length,'banners',items.filter(x=>x.side).length);
console.log('stats',Object.fromEntries(Object.entries(Object.groupBy(items,x=>x.kind)).map(([k,a])=>[k,a.length])));
for(const [name,x,z,az] of [['T',40,24,335],['U',60,120,254],['B',-225,195,278],['M',61,224,98],['L',-654,-97,247],['O',-731,65,150],['G',-1054,30,311],['S',-871,752,230],['D',-61,550,280],['A',82,321,177]]){
 start=performance.now();
 street.update(x,z,1);
 let ms=performance.now()-start;
 const f=new T.Frustum(),c=new T.PerspectiveCamera(65,1.65,.073,10000);
 c.position.set(x,w.altitude(x,z)+1.7,z);c.rotation.set(0,-az*Math.PI/180,0,'YXZ');c.updateMatrixWorld(true);
 f.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
 const entries=[...street.visible.values()].filter(t=>t.mesh);
 const visible=entries.filter(t=>f.intersectsObject(t.mesh));
 const count=arr=>arr.reduce((a,b)=>a+b.mesh.geometry.index.count/3,0);
 console.log(name,'ms',Math.round(ms*10)/10,'total',entries.length,count(entries),'visible',visible.length,count(visible));
}

