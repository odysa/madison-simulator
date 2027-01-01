import {addCpuTimes} from './trace.mjs';
import {chromium} from 'playwright';
import {serve} from './live.mjs';
import {createServer} from 'vite';
import {execFileSync} from 'node:child_process';
import {cpus} from 'node:os';
import {fileURLToPath} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const directory=fileURLToPath(new URL('./results/',import.meta.url));
const smoke=process.argv.includes('--smoke');
const scope=process.argv.includes('--walk')?'walk':process.argv.includes('--transfer')?'transfer':process.argv.includes('--ground')?'ground':process.argv.includes('--cpu')?'cpu':process.argv.includes('--rays')?'rays':'all';
const tag=process.env.TAG||[scope,smoke?'smoke':'run'].join('-');
if(!/^[a-zA-Z0-9_-]+$/.test(tag))throw Error('Invalid output file name');
mkdirSync(directory,{recursive:true});
const server=['ground','transfer'].includes(scope)?(await serve()).server:await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,
  headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}}});
let browser;
try{
  if(!server.httpServer.listening)await server.listen();
  const url='http://127.0.0.1:'+server.httpServer.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:[
    '--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-gpu','--disable-background-networking'
  ]});
  const page=await browser.newPage();
  const errors=[];
  page.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,1000))});
  page.on('pageerror',e=>{errors.push(e);console.error(e)});
  await page.route('**/*',route=>new URL(route.request().url()).origin===url?route.continue():route.abort());
  await page.goto(url+'/devtool/wasm/',{waitUntil:'load',timeout:90000});
  await page.waitForFunction(()=>!!window.runExperiment,null,{timeout:45000});
  const opts={scope,cpuRounds:+(process.env.ROUNDS||(smoke?2:24)),workerRounds:+(process.env.RAY_ROUNDS||(smoke?1:12))};
  await browser.startTracing(page,{categories:["blink.user_timing"]});
  const result=scope==='transfer'
    ?await page.evaluate(async n=>(await import('/devtool/wasm/transfer.mjs')).transferReplay(n),opts.workerRounds)
    :scope==='ground'
    ?await page.evaluate(async n=>(await import('/devtool/wasm/ground.mjs')).ground(n),opts.cpuRounds)
    :await page.evaluate(opts=>window.runExperiment(opts),opts);
  const trace=JSON.parse((await browser.stopTracing()).toString());
  if(errors.length)throw errors[0];
  const head=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  const report={head,cpu:cpus()[0].model,chromium:browser.version(),...result};
  try{addCpuTimes(report,trace);}
  catch(e){
    writeFileSync(directory+tag+'-unpaired.json',JSON.stringify({report,marks:trace.traceEvents.filter(evt=>evt.name.startsWith('madverse/'))}));
    throw e;
  }
  for(const row of [...(report.scenarios||[]),...(report.rays||[])]){
    console.log(row.id,'thread CPU p50',Object.fromEntries(Object.entries(row.threadCpu.stats).map(([k,v])=>[k,+v.p50.toFixed(4)])));
  }
  writeFileSync(directory+tag+'.json',JSON.stringify(report,null,2)+'\n');
  console.log('Saved',tag+'.json');
}finally{
  await browser?.close();
  await server.close();
}
