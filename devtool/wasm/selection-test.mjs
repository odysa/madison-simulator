// node devtool/wasm/selection-test.mjs [--smoke]
// Compare the game's ray worker against JS selection + the same SIMD BVH.
// Time only postMessage to response. Capturing, cloning and checking the
// complete returned texture are outside the clock. This does not measure FPS.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {cpus} from 'node:os';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const root=fileURLToPath(new URL('../../',import.meta.url));
const rounds=Number(process.env.RAY_ROUNDS||(process.argv.includes('--smoke')?1:12));
assert(Number.isInteger(rounds)&&rounds>0);
// Identify the tested worker even when running before a local commit.
function fingerprint(){
  const hash=createHash('sha256');
  for(const part of ['worker','kernel','binary','selection','bridge','bvh'])
    hash.update(readFileSync(root+'src/ray-'+part+'.js'));
  return hash.digest('hex')
}
const workerSha256=fingerprint();
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}});
let browser;
try{
  await server.listen();
  const url='http://127.0.0.1:'+server.httpServer.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:480,height:270}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.text().startsWith('Selection '))console.log(m.text())});
  await page.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
  await page.goto(url+'/?quality=performance&rt=off&start=terrace',{timeout:120000});
  await page.waitForFunction(()=>window.tour,null,{timeout:180000});
  const rows=await page.evaluate(async rounds=>{
    const {nearbyGeometry}=await import('/src/ray-world.js');
    const {motionRows,actorLimit}=await import('/src/ray-people.js');
    const {vehicleLimit}=await import('/src/ray-vehicles.js');
    const {default:workerUrl}=await import('/src/ray-worker.js?worker&url');
    const {ordered,summarize}=await import('/devtool/wasm/timing.mjs');
    const {game:g,atlas,settings}=window.tour;
    g.light.updateShadow=()=>{};g.weather.reflect=()=>{};
    g.optics.render=()=>{};g.bike.render=()=>{};
    const check=(ok,why)=>{if(!ok)throw Error(why)};
    function compare(a,b,id){
      for(const k of ['source','count','leaves','deepest','width','rows','end','histogram'])
        check(JSON.stringify(a[k])===JSON.stringify(b[k]),id+' changed '+k);
      const x=new Uint32Array(a.data.buffer),y=new Uint32Array(b.data.buffer);
      check(x.length===y.length&&x.length===a.rows*a.width*4,id+' atlas size');
      for(let i=0;i<x.length;i++)if(x[i]!==y[i])
        throw Error(id+' atlas word '+i+' expected '+a.data[i]+' got '+b.data[i]);
    }
    function send(worker,payload,buffers){
      return new Promise((resolve,reject)=>{
        worker.onerror=e=>reject(Error(e.message));
        worker.onmessageerror=()=>reject(Error('Cannot read ray response'));
        worker.onmessage=({data})=>resolve({ms:performance.now()-start,data});
        const start=performance.now();
        worker.postMessage(payload,buffers);
      });
    }
    const rows=[],modes=['js','simd'];
    const workers={js:new Worker(workerUrl,{type:'module'}),simd:new Worker(workerUrl,{type:'module'})};
    const cases=[['terrace',2],['bascom',2],['lakeshore',2],['state',1],['redgym',2],['terrace',0]];
    try{
      for(const [spot,q] of cases){
        const id=spot+'-q'+q;
        settings.quality=String(q);g.time=12;
        g.place(spot==='state'?{x:640,z:260,yaw:270,pitch:0}:atlas.pins.find(p=>p.place.id===spot).place);
        check(g.q===q&&!g.compact,id+' quality changed');
        const position=g.camera.position,distance=[32,44,54][q],limit=[24000,51000,86000][q];
        const {keys,added,transfer,bytes}=nearbyGeometry(g,position,distance,new Set());
        const extraRows=motionRows(actorLimit(g)+vehicleLimit(g)+2);
        const job={distance,limit,extraRows,keys,keepKeys:keys,prevRows:0};
        for(const fresh of [true,false]){
          const label=id+(fresh?'-replaced':'-cached');
          const samples={js:[],simd:[]},counts=[];
          let source;
          for(let i=0;i<rounds+2;i++){
            const results={};
            const eye=position.toArray();
            // Exercise cache reuse with a moving eye, not repeated identical jobs.
            eye[0]+=Math.sin(i*.7)*2;
            eye[2]+=Math.cos(i*.7)*2;
            for(const mode of ordered(modes,i)){
              const [sets,buffers]=fresh?structuredClone([added,transfer]):[[],[]];
              const payload={...job,eye,added:sets};
              if(mode==='js')payload.selection=false;
              const {data,ms}=await send(workers[mode],payload,buffers);
              check(data.wasmKind==='simd'&&data.selectionKind===mode,
                label+' expected '+mode+' selection and SIMD tree, got '+data.selectionKind+'/'+data.wasmKind);
              results[mode]=data;
              if(i>=2)samples[mode].push(ms);
            }
            compare(results.js,results.simd,label+' '+i);
            const ref=results.js;
            check(ref.count>0&&ref.count<=limit,label+' invalid geometry');
            job.prevRows=ref.rows;
            source=ref.source;
            if(i>=2)counts.push(ref.count);
          }
          const stats=summarize(samples);
          const wins=samples.simd.filter((v,i)=>v<samples.js[i]).length;
          rows.push({label,source,counts,extraRows,bytes:fresh?bytes:0,stats,samples,wins});
          console.log('Selection '+label+' median ms '+stats.js.p50.toFixed(2)+' -> '+stats.simd.p50.toFixed(2)+' wins '+wins+'/'+rounds);
        }
      }
      return rows;
    }finally{for(const worker of Object.values(workers))worker.terminate()}
  },rounds);
  assert.deepEqual(errors,[]);
  assert.equal(fingerprint(),workerSha256,'Ray worker changed during replay');
  const result={workerSha256,head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
    cpu:cpus()[0].model,chromium:browser.version(),rounds,rows};
  const out=new URL('./results/',import.meta.url);
  mkdirSync(out,{recursive:true});
  writeFileSync(new URL('selection.json',out),JSON.stringify(result,null,2)+'\n');
}finally{
  await browser?.close();
  await server.close();
}
