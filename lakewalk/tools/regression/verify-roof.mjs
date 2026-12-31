import fs from 'node:fs'; import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {districtStyles} from './candidate/src/district-materials.js';
import {Campus} from './candidate/src/geo.js';
import {Batch} from './candidate/src/mesh.js';
import {building as before} from './original/src/architecture.js';
import {building as after} from './candidate/src/architecture.js';
const read=n=>gunzipSync(fs.readFileSync('candidate/public/world/'+n+'.gz'));
const w=new Campus(JSON.parse(read('campus')),new Int16Array(Uint8Array.from(read('height')).buffer));
const env={altitude:(x,z)=>w.altitude(x,z),floor:(x,z)=>w.floor(x,z),street:w.street};
function model(path){
 const s=fs.readFileSync(path+'/src/district-apartments.js','utf8');
 let roof;
 const caps=Function('ENAMEL','red','hipRoof',s.slice(s.indexOf('function branchingRoof'),s.indexOf('function vault'))+';return caps')(0,0,(_,x,y,z,w,d)=>roof=[x,z,w,d]);
 return p=>{roof=null;caps({at(){},tri(){},quad(){}},p,0,true,false);return roof}
}
const base=model('original'),fixed=model('candidate'); let controls=0,changed=0;
for(const b of w.buildings){
 const [id,,,,,,[p]]=b;
 if(districtStyles.get(id)?.name!=='village')continue;
 const a=base(p),c=fixed(p),change=a[1]!==c[1];
 for(let l=0;l<3;l++){
  const u=new Batch(),v=new Batch();before(u,b,env,l);after(v,b,env,l);
  assert.deepEqual(u.idx,v.idx);assert.deepEqual(u.tile,v.tile);
  assert.equal(u.pos.some((x,j)=>v.pos[j]!==x),change,id+' '+l);
  if(!change)for(const k of ['uv','ns','col'])assert.deepEqual(u[k],v[k]);
 }
 if(!change){controls++;assert.deepEqual(a,c);continue}
 assert.notEqual(id,37924692);changed++;
 let d=0,i=0;for(let j=0;j<p.length;j+=2){let h=Math.hypot(p[j]-p[(j+p.length-2)%p.length],p[j+1]-p[(j+p.length-1)%p.length]);if(h>d){i=j;d=h}}
 let co=(p[(i+p.length-2)%p.length]-p[i])/d,si=(p[(i+p.length-1)%p.length]-p[i+1])/d;
 let X=[],Z=[];for(let j=0;j<p.length;j+=2){X.push((p[j]-p[i])*co+(p[j+1]-p[i+1])*si);Z.push((p[j+1]-p[i+1])*co-(p[j]-p[i])*si)}
 const cuts=[];for(let j=0,k=X.length-1;j<X.length;k=j++)if((X[j]<c[0])!==(X[k]<c[0]))cuts.push(Z[j]+(c[0]-X[j])*(Z[k]-Z[j])/(X[k]-X[j]));
 const lo=Math.min(...cuts),hi=Math.max(...cuts);
 assert.equal(cuts.length,2);assert(a[1]>hi);
 assert(Math.abs(c[1]+c[3]/2-hi-.38)<1e-6);assert(Math.abs(lo-c[1]+c[3]/2-.38)<1e-6);
 console.log(id,a[1],c[1].toFixed(4),'limits',lo.toFixed(4),hi.toFixed(4),'eaves 0.380 0.380');
}
assert.equal(controls,19);assert.equal(changed,11);console.log({controls,changed,lod:3});
