// Offline inventory. No browser, external binary, decoded image cache or network.
import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import * as T from 'three';
import {audit} from './campus-buildings.mjs';
import {visitorPack} from './visitor-packs.mjs';
import {decodeVisitors} from '../src/visitor-library.js';
import {Campus,random} from '../src/geo.js';
import {stand} from '../src/foliage.js';
import {meadow} from '../src/meadow.js';
import {sheets,closeSide} from '../src/atlas-pixels.js';

const args=new Set(process.argv.slice(2));
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root));
const files=path=>readdirSync(new URL(path,root),{withFileTypes:true})
  .flatMap(f=>f.isDirectory()?files(path+'/'+f.name):[path+'/'+f.name]).sort();
const hash=b=>createHash('sha256').update(b).digest('hex');
const mib=n=>+(n/1048576).toFixed(2);
const sum=(list,fn)=>list.reduce((a,v)=>a+fn(v),0);
const out={assets:[],world:{},geometry:{},exceptions:[]};
const arrayBuffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);

// Read the frame dimensions without assuming a particular WebP encoder.
function size(b){
  const text=i=>b.toString('ascii',i,i+4);
  if(text(0)==='RIFF'&&text(8)==='WEBP'){
    assert.equal(b.readUInt32LE(4)+8,b.length,'WebP length');
    const u24=i=>b.readUIntLE(i,3);
    for(let i=12;i+8<=b.length;){
      const n=b.readUInt32LE(i+4),p=i+8;
      assert(p+n<=b.length,'Truncated chunk');
      if(text(i)==='VP8X')return [u24(p+4)+1,u24(p+7)+1];
      if(text(i)==='VP8L'){
        const bits=b.readUInt32LE(p+1);
        return [(bits&16383)+1,((bits>>>14)&16383)+1]
      }
      if(text(i)==='VP8 ')return [b.readUInt16LE(p+6)&16383,b.readUInt16LE(p+8)&16383];
      i=p+n+(n&1)
    }
  }
  if(b.readUInt16BE(0)===0xffd8){
    for(let i=2;i+8<b.length;){
      assert.equal(b[i++],255,'Invalid JPEG marker');
      while(b[i]===255)i++;
      const marker=b[i++],n=b.readUInt16BE(i);
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker))
        return [b.readUInt16BE(i+5),b.readUInt16BE(i+3)];
      assert(n>=2&&marker!==218,'Missing JPEG dimensions');
      i+=n
    }
  }
  throw Error('Unsupported image header')
}
function mipBytes(width,height){
  assert(width>0&&height>0);
  let w=width,h=height,mips=0;
  while(true){
    mips+=4*w*h;
    if(w===1&&h===1)break;
    w=Math.max(1,w>>1);h=Math.max(1,h>>1)
  }
  return mips
}
function image(b){
  const [width,height]=size(b);
  return {width,height,bytes:b.length,rgbaBytes:4*width*height,mipBytes:mipBytes(width,height)}
}
const mesh=(indices,n)=>{
  assert(indices.length>0&&indices.length%3===0&&Number.isInteger(n));
  for(const i of indices)assert(Number.isInteger(i)&&i>=0&&i<n,'Invalid mesh index');
  return indices.length/3
};
const variants=new Map();
for(const compact of [true,false]){
  const path=compact?'art/compact/visitors.bin':'art/visitors.bin';
  variants.set(path,visitorPack(compact))
}
for(const category of ['art','inside','world']){
  for(const path of files('public/'+category))variants.set(path.slice(7),read(path))
}
if(args.has('--dist')){
  const dist=['art','inside','world'].flatMap(dir=>files('dist/'+dir)).map(p=>p.slice(5));
  assert.deepEqual(dist.sort(),[...variants.keys()].sort(),'Output paths differ from sources');
  for(const path of dist)assert(read('dist/'+path).equals(variants.get(path)),'Stale output '+path)
}
for(const [path,b] of [...variants].sort(([a],[b])=>a<b?-1:a>b?1:0)){
  const compact=path.startsWith('art/compact/');
  const key=path.replace('/compact/','/').split('/').at(-1).split('.')[0];
  const row={path,bytes:b.length,sha256:hash(b)};
  if(path.endsWith('.bin')&&key==='visitors'){
    const header=b.readUInt32LE(0),data=JSON.parse(b.toString('utf8',4,4+header));
    let offset=4+header;
    row.images={};
    for(const [id,n] of data){
      assert(!row.images[id]&&Number.isInteger(n)&&n>0);
      row.images[id]=image(b.subarray(offset,offset+n));offset+=n
    }
    assert.equal(offset,b.length);
    row.mipBytes=sum(Object.values(row.images),v=>v.mipBytes);
  }else if(/\.(webp|jpg)$/.test(path)){
    Object.assign(row,image(b));
    if(compact){
      const normal=image(variants.get(path.replace('/compact/','/')));
      assert.equal(row.width,normal.width>>1,path);
      assert.equal(row.height,normal.height>>1,path)
    }
    if(sheets.includes(key)&&/^art\/(compact\/)?[^/]+$/.test(path)){
      const side=(compact?256:512)*(key==='close'?2:1);
      const slots=[16,8,8,20,20,4,16,8,8][sheets.indexOf(key)];
      assert.equal(row.width,side*(key==='perennials'?2:4),path);
      assert.equal(row.height,side*slots/(key==='perennials'?2:4),path);
      row.layers=slots;row.side=side;
      row.mipBytes=slots*mipBytes(side,side)
    }
    if(Math.max(row.width,row.height)>2048)out.exceptions.push(path)
  }else if(path.endsWith('.gz')){
    const data=gunzipSync(b);
    row.rawBytes=data.length;
    if(path==='art/woodland.gz'){
      out.geometry.woodland=JSON.parse(data).flatMap((g,group)=>g.map(({lods},variant)=>({
        group,variant,triangles:lods.map(([v,i])=>mesh(i,v.length/8))
      })));
      row.meshes=out.geometry.woodland.length
    }else if(path==='art/snack/contact.gz'){
      const i=data.indexOf(10);assert(i>0);
      const table=JSON.parse(data.toString('utf8',0,i));
      for(const [id,offset] of Object.entries(table)){
        const n=Number(id.split('/').at(-2));
        assert(Number.isInteger(offset)&&offset>=0&&offset+Math.ceil(n/2)<=data.length-i-1,id)
      }
      row.records=Object.keys(table).length
    }else if(key==='campus'){
      const city=JSON.parse(data);
      for(const [k,v] of Object.entries(city))if(Array.isArray(v)&&k!=='bounds')out.world[k]=v.length
    }else if(key==='visitors'){
      out.geometry.people=Array.from(decodeVisitors(arrayBuffer(data)),([id,{geometry,distant}])=>({
        id,triangles:[geometry,distant].map(g=>mesh(g.index.array,g.attributes.position.count))
      }))
    }
  }else throw Error('Unclassified asset '+path);
  out.assets.push(row)
}
for(const row of out.assets.filter(v=>v.images)){
  const ids=out.geometry.people.flatMap(v=>[v.id,v.id+'-surface']);
  assert.deepEqual(Object.keys(row.images).sort(),ids.sort(),'Missing rig texture');
  for(const [id,v] of Object.entries(row.images)){
    const width=(row.path.includes('/compact/')?512:1024)/(id.endsWith('-surface')?2:1);
    assert(v.width===width&&v.height===width*1.5,id)
  }
}

const h=gunzipSync(variants.get('world/height.gz'));
const w=new Campus(JSON.parse(gunzipSync(variants.get('world/campus.gz'))),new Int16Array(arrayBuffer(h)));
const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),crowns:new T.ShaderMaterial(),u:{highQuality:{value:2}}};
out.geometry.trees=[];
for(const conifer of [true,false]){
  const type=w.trees.filter(t=>!!t[3]===conifer).sort((a,b)=>a[2]-b[2]);
  const n=Math.min(48,type.length);
  for(let i=0;i<n;i++){
    const tree=type[Math.floor((i+.5)*type.length/n)];
    const triangles=[0,1,2].map(lod=>{
      const group=stand([tree],w,light,lod,()=>{});
      return sum(group.children,m=>mesh(m.geometry.index.array,m.geometry.attributes.position.count))
    });
    out.geometry.trees.push({id:tree.id,conifer,triangles})
  }
}
out.geometry.grass=[0,1,2].map(q=>{
  for(let x=-260;x<0;x+=4){
    const g=meadow(w,light.plants,x,196,4,q,random(7));
    if(g)return {q,perSwatch:g.geometry.index.count/3,capacity:g.instanceMatrix.count}
  }
  throw Error('No eligible grass cell')
});
out.geometry.buildings=audit().rows.map(({id,name,authored,triangles})=>({id,name,authored,triangles}));
const stats=group=>group[0].triangles.map((_,lod)=>{
  const values=group.map(m=>m.triangles[lod]).sort((a,b)=>a-b);
  const percentile=q=>values[Math.ceil(q*values.length)-1];
  return {median:percentile(.5),p95:percentile(.95),max:values.at(-1),total:sum(values,v=>v)}
});
const {buildings,trees,woodland,people,grass}=out.geometry;
const groups={
  ordinary:buildings.filter(b=>!b.authored),landmarks:buildings.filter(b=>b.authored),
  hardwood:trees.filter(t=>!t.conifer),conifer:trees.filter(t=>t.conifer),woodland,people
};
assert.equal(buildings.length,out.world.buildings);
const targets={
  ordinary:[1600,360,150],landmarks:[36000,5000,1400],
  hardwood:[6500,1200,2],conifer:[3000,1000,2],woodland:[420,130],people:[10000,1700]
};
out.metrics={};
for(const [key,group] of Object.entries(groups)){
  const levels=stats(group);
  for(const [i,level] of levels.entries()){
    level.target=targets[key][i];
    level.over=group.filter(o=>o.triangles[i]>level.target).length;
    level.pass=level.p95<=level.target;
  }
  const increases=group.filter(o=>o.triangles.some((t,i)=>i>0&&t>o.triangles[i-1]));
  out.metrics[key]={count:group.length,levels,increases}
}
const measure=rows=>({files:rows.length,MiB:mib(sum(rows,v=>v.bytes)),rgbaMipMiB:mib(sum(rows,v=>v.mipBytes||0))});
const sets={
  all:out.assets,art:out.assets.filter(v=>v.path.startsWith('art/')),
  inside:out.assets.filter(v=>v.path.startsWith('inside/')),world:out.assets.filter(v=>v.path.startsWith('world/'))
};
for(const tier of ['compact','full']){
  const rows=sets.art.filter(v=>v.path.includes('/compact/')===(tier==='compact'));
  sets[tier+'Sheets']=rows.filter(v=>v.layers);
  sets[tier+'People']=rows.filter(v=>v.images)
}
out.sets=Object.fromEntries(Object.entries(sets).map(([k,v])=>[k,measure(v)]));
// We resample only the close layers for compact High. Report decoded
// storage separately from the size of the source sheets fetched over HTTP.
out.profiles={};
for(const [name,tier,high] of [['compact','compact',false],['compactHigh','compact',true],['full','full',true]]){
  const sheetsUsed=sets[tier+'Sheets'];
  assert.equal(sheetsUsed.length,sheets.length);
  const side=closeSide(tier==='compact'?256:512,high);
  const isClose=row=>row.path.endsWith('/close.webp');
  const closeSource=sets[(high?'full':tier)+'Sheets'].find(isClose);
  assert(side<=closeSource.side);
  const base=sheetsUsed.filter(v=>!isClose(v));
  out.profiles[name]={
    closeSide:side,
    sourceMiB:mib(sum(base,v=>v.bytes)+closeSource.bytes),
    coreMipMiB:mib(sum(base,v=>v.mipBytes)+closeSource.layers*mipBytes(side,side))
  }
}
if(args.has('--json'))console.log(JSON.stringify(out,null,2));
else {
  console.table(out.sets);
  console.table(out.profiles);
  console.table(Object.entries(out.metrics).flatMap(([group,{count,levels}])=>levels.map((v,lod)=>({group,count,lod,...v}))));
  console.table(grass);
  console.log('World:',out.world,'\nOver 2048px:',out.exceptions.join(', '));
  console.log('Use --json for the per-file, per-rig and per-building inventory.')
}

// Flag changes in distribution while retaining per-object exceptions for review.
if(args.has('--check')){
  for(const [key,group] of Object.entries(out.metrics)){
    assert.equal(group.increases.length,0,key+' has a more expensive distant LOD');
    for(const [i,v] of group.levels.entries())assert(v.pass,key+' LOD '+i+' exceeds P95 triangle target');
  }
  for(const [name,cap] of Object.entries({compact:45,compactHigh:58,full:177}))
    assert(out.profiles[name].coreMipMiB<=cap,name+' exceeds core texture pool target')
}
