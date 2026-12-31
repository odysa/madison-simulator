// No Cargo dependencies. Compile both paths so old engines can choose the scalar module.
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
const cwd=fileURLToPath(new URL('.',import.meta.url));
mkdirSync(cwd+'dist',{recursive:true});
console.log(execFileSync('rustc',['--version'],{encoding:'utf8'}).trim());
for(const [kind,feature] of [['scalar','-simd128'],['simd','+simd128']]){
  const out='dist/'+kind+'.wasm';
  execFileSync('rustc',['--edition=2021','--crate-type=cdylib','--target=wasm32-unknown-unknown',
    '-Copt-level=3','-Clto=fat','-Ccodegen-units=1','-Cpanic=abort','-Cstrip=symbols',
    '-Ctarget-feature='+feature,'-Dwarnings','lib.rs','-o',out],{cwd,stdio:'inherit'});
  const bytes=readFileSync(cwd+out);
  const module=new WebAssembly.Module(bytes);
  console.log(kind,bytes.length,'bytes,',gzipSync(bytes,{level:9}).length,'gzip, imports',WebAssembly.Module.imports(module));
}

// Emit private, ignored copies with only two dependency-injection points.
// Default npm builds never load, rewrite or package the experimental code.
const {writeFileSync}=await import('node:fs');
function fixture(name,patches){
  let source=readFileSync(cwd+'../../src/'+name+'.js','utf8');
  for(const [needle,value,count=1] of patches){
    if(source.split(needle).length!==count+1)throw Error('Baseline changed in '+name+': check '+needle);
    source=source.replaceAll(needle,value);
  }
  writeFileSync(cwd+'dist/'+name+'.mjs',source);
}
fixture('ray-bvh',[
  ['distance=53,extraRows=0){','distance=53,extraRows=0,construct=hierarchy){'],
  ['const result=hierarchy(records,chosen,extraRows);','const result=construct(records,chosen,extraRows);']
]);
fixture('walk-surface',[
  ["from './geo.js'", "from '../../../src/geo.js'"],
  ['update(w,x,z){','update(w,x,z,paint=writeWalk){'],
  ['writeWalk(this.data,','paint(this.data,',5]
]);

// Control for the effect of reusing working sets in WASM. Keep the result
// transferable. Never reuse an output buffer which could still be on the GPU.
const control=readFileSync(cwd+'dist/ray-bvh.mjs','utf8')
  .replace('export function hierarchy(', 'let scratch;\nexport function hierarchy(')
  .replace('const order=new Uint32Array(count);',
    'if(!scratch||scratch.order.length<count)scratch={order:new Uint32Array(count),box:new Float32Array(count*9),nodes:new Float32Array(Math.max(1,2*count)*8)};\n  const {order,box,nodes}=scratch;')
  .replace('const box=new Float32Array(count*9);','')
  .replace('const nodes=new Float32Array(Math.max(1,2*count)*8);','')
  .replace('const offset=used++*8;', 'const offset=used++*8;nodes[offset+7]=0;');
if(!control.includes('nodes[offset+7]=0')||!control.includes('const {order,box,nodes}=scratch;'))
  throw Error('Review the BVH control against main');
writeFileSync(cwd+'dist/pooled.mjs',control);
