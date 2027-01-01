// A separate dev-only Vite server. Rebind kernels in memory and leave all
// application files and production output untouched. Use the original GLSL,
// geometry settings, weather and texture uploads on both sides.
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';

const root=fileURLToPath(new URL('../../',import.meta.url));

function insert(source,find,next){
  if(source.split(find).length!==2)throw Error('Recheck main at '+find);
  return source.replace(find,()=>next);
}

export async function serve(port=0){
  const binary='/devtool/wasm/dist/';
  for(const variant of ['scalar','simd'])readFileSync(root+binary+variant+'.wasm');
  const plugin={
    name:'madverse-local-wasm-replay',
    apply:'serve',
    enforce:'pre',
    transform(source,id){
      const file=id.split('?')[0];
      if(file===root+'src/main.js'){
        return insert(source,'async function prepare(startsInside=!!initialVisit){',`
          import {configure} from '/devtool/wasm/session.mjs';
          const loaded=configure(location.search);
          async function prepare(startsInside=!!initialVisit){
            await loaded;
          `);
      }
      if(file===root+'src/ground.js'){
        return insert(source,'const g=packet===undefined?terrainGeo(w,x,z,step,scale):terrainGeometry(packet);',
          'const g=packet===undefined?(globalThis.wasmLab?.terrain || terrainGeo)(w,x,z,step,scale):terrainGeometry(packet);');
      }
      if(file===root+'src/walk-bridge.js'){
        return insert(source,"const disabled=options.get('wasm')==='off';",'const disabled=true;');
      }
      if(file===root+'src/terrain-prefetch.js'){
        return insert(source,"this.enabled=new URLSearchParams(globalThis.location?.search).get('wasm')!=='off';",'this.enabled=false;');
      }
      if(file===root+'src/stream.js'){
        return insert(source,'this.paintWalk=pavement();','this.paintWalk=undefined;')
          .replace('this.walk.update(this.w,px,pz,this.paintWalk);',
            'this.walk.update(this.w,px,pz,globalThis.wasmLab?.paint);');
      }
      if(file===root+'src/ray-worker.js'&&!id.includes('worker&url')){
        // Isolate the lab's JS baseline and selectable modules from the
        // default production worker. Reuse the instance across timed jobs.
        const withInit=insert(source,"import {staticBuilder} from './ray-kernel.js';",
          "import {rayKernel} from '/src/ray-bridge.js'; let kind;");
        const selectable=insert(withInit,'construct??=staticBuilder(job.wasm!==false);',`
          if(job.wasmModule && kind!==job.wasmKind){
            construct=rayKernel(new WebAssembly.Instance(job.wasmModule).exports);
            kind=job.wasmKind;
          }`);
        const original=insert(selectable,'construct.select(active,job)??','');
        return insert(original,'job.extraRows,construct);',
          'job.extraRows,job.wasmModule?construct:undefined);result.wasmKind=job.wasmModule?kind:"js";');
      }
      if(file===root+'src/ray-world.js'){
        return insert(source,'worker.postMessage({eye:point.toArray(),',
          'worker.postMessage({wasmModule:globalThis.wasmLab?.module,wasmKind:globalThis.wasmLab?.kind,eye:point.toArray(),');
      }
    }
  };
  const server=await createServer({root,logLevel:'error',plugins:[plugin],
    server:{host:'127.0.0.1',port,hmr:false}});
  await server.listen();
  const url='http://127.0.0.1:'+server.httpServer.address().port;
  return {url,server};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {url}=await serve(Number(process.env.PORT||5189));
  console.log('Unmodified calculations',url+'/?wasm=off');
  console.log('Rust ray worker only',url+'/?renderer=webgl2&wasm=bvh&rt=on');
  console.log('Rust calculations',url+'/?wasm=auto');
  console.log('CPU benchmark',url+'/devtool/wasm/');
}
