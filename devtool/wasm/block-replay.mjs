// Compare real authored geometry against another checkout independently
// of this branch's JS fallback, at all three levels of building detail.
import {strict as assert} from 'node:assert';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';

if(!process.env.BASE)throw Error('Set BASE to a clean main checkout with npm dependencies installed');
const roots={main:resolve(process.env.BASE),pr:fileURLToPath(new URL('../../',import.meta.url))};
assert.notEqual(resolve(roots.main),resolve(roots.pr),'Use two separate checkouts');
const report={heads:{},levels:[]};
async function collect(key){
  const dir=roots[key];
  report.heads[key]=execFileSync('git',['rev-parse','HEAD'],{cwd:dir,encoding:'utf8'}).trim();
  const load=name=>import(pathToFileURL(join(dir,'src',name+'.js')));
  const {Campus}=await load('geo');
  const {blocksFor}=await load('arrival-blocks');
  const {building,blockBatch}=await load('architecture');
  const {Batch}=await load('mesh');
  const read=id=>gunzipSync(readFileSync(join(dir,'public/world',id+'.gz')));
  const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
  let api;
  if(key==='pr'){
    const {nativeKernels,pavement}=await load('walk-bridge');
    assert(await pavement().ready);
    api=nativeKernels();
    assert(api?.panel_expand)
  }
  const {blocks,permanent}=blocksFor(world),rows=[];
  for(const lod of [0,1,2]){
    const cells=new Map(blocks.cells);
    if(lod===2)for(const b of permanent)cells.set('permanent-'+b[0],[b]);
    for(const [cell,items] of cells){
      let batch,pages=0;
      if(api){
        const probe={...api,panel_expand(n){pages++;return api.panel_expand(n)}};
        batch=blockBatch(items,world,lod,probe)
      }else{
        batch=new Batch();
        for(const item of items)building(batch,item,world,lod)
      }
      const g=batch.geometry(),hash=createHash('sha256');
      hash.update(JSON.stringify([cell,lod,items.map(a=>a[0]),g.boundingSphere,batch.street]));
      for(const [id,attr] of Object.entries({index:g.index,...g.attributes})){
        const a=attr.array;
        hash.update(JSON.stringify([id,attr.itemSize,attr.normalized,a.constructor.name,a.byteLength]));
        hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength))
      }
      rows.push({lod,cell,vertices:g.attributes.position.count,pages,digest:hash.digest('hex')});
      g.dispose()
    }
  }
  return rows
}
const main=await collect('main'),pr=await collect('pr');
assert.equal(main.length,pr.length);
assert(main.length>0);
for(const [i,row] of main.entries()){
  const {cell,lod,digest}=row;
  assert.equal(pr[i].digest,digest,'Different output at cell '+cell+', LOD '+lod)
}
for(const lod of [0,1,2]){
  const rows=pr.filter(row=>row.lod===lod),native=rows.filter(row=>row.pages>0);
  assert(native.length>0);
  assert.deepEqual(rows.filter(row=>row.vertices&&!row.pages).map(row=>row.cell),[],
    'Unexpected JS-only blocks, LOD '+lod);
  const count=entries=>entries.reduce((n,row)=>n+row.vertices,0);
  report.levels.push({lod,cells:rows.length,rust:native.length,vertices:count(rows),rustVertices:count(native)})
}
console.table(report.levels);
if(process.env.OUT){
  const contents=JSON.stringify({...report,rows:pr});
  writeFileSync(process.env.OUT,process.env.OUT.endsWith('.gz')?gzipSync(contents):contents)
}
