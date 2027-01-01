// Serve both checkouts on loopback in a single benchmark process. Each
// sample gets a fresh page, a fixed Madison date and no external network.
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {streetCenter} from '../../src/state-street.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
if(!process.env.BASE)throw Error('Set BASE to a clean main checkout with npm dependencies installed');
const roots={main:resolve(process.env.BASE),pr:resolve(process.env.CANDIDATE||root)};
export const mall={id:'state',x:640,z:streetCenter(640),yaw:270,pitch:0};
// Compare the same source with its JS fallback to distinguish Rust from
// the static-matrix and buffer reuse changes that also benefit that path.
export const disableBaseWasm=process.env.BASE_WASM==='off';
export const places=(process.env.PLACES||'terrace,lakeshore,bascom,state,mendota,avenue').split(',');

export async function serve(servers,heads){
  if(roots.main===roots.pr)throw Error('Use separate checkouts to avoid sharing Vite caches');
  for(const [key,dir] of Object.entries(roots)){
    heads[key]=execFileSync('git',['rev-parse','HEAD'],{cwd:dir,encoding:'utf8'}).trim();
    const server=servers[key]=await createServer({root:dir,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}});
    await server.listen()
  }
}

export async function open(page,server,renderer,quality,errors,key){
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')console.error(renderer,m.text().slice(0,300))});
  const url=new URL(server.resolvedUrls.local[0]);
  await page.route('**/*',r=>{
    if(!r.request().url().startsWith(url.origin+'/'))return r.abort();
    // The bus clock uses this HEAD response to correct local skew.
    if(r.request().method()==='HEAD')return r.fulfill({status:200,
      headers:{date:new Date(1791817200000).toUTCString()}});
    return r.continue()
  });
  url.search=new URLSearchParams({renderer,quality,stream:'sync',textures:'sync',
    season:'fall',weather:'clear',light:'morning',rt:'off',start:'terrace'});
  const baseline=disableBaseWasm&&key==='main';
  if(baseline)url.searchParams.set('wasm','off');
  await page.addInitScript(()=>{
    const RealDate=Date;
    window.Date=class extends RealDate{
      constructor(...args){if(!args.length)args.push(1791817200000);super(...args)}
      static now(){return 1791817200000}
    };
    localStorage.setItem('mendota.v1',JSON.stringify({sound:false}))
  });
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
  await page.waitForFunction(()=>window.tour?.game?.ready,null,{timeout:1200000});
  if(baseline&&await page.evaluate(async()=>{
    const {nativeKernels}=await import('/src/walk-bridge.js');
    return !!nativeKernels()||new URLSearchParams(location.search).get('wasm')!=='off'
  }))throw Error('Expected a JS-only baseline');
  // Traffic normally starts fetching the timetable on the first render.
  // Finish it now, outside the timed route, on both sides of the replay.
  await page.evaluate(async()=>{
    const {game:g}=window.tour;
    const {Buses}=await import('/src/bus-fleet.js');
    const traffic=g.life.traffic;
    const fleet=traffic.buses??=new Buses(traffic);
    await fleet.open(fleet.clock.date);
    if(!fleet.net||!fleet.duties.length)throw Error('Missing local bus service')
  });
  return page.evaluate(({places,mall})=>places.map(id=>id==='state'?mall:
    window.tour.atlas.pins.find(p=>p.place.id===id).place),{places,mall})
}
