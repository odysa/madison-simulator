// Serve both checkouts on loopback in a single benchmark process. Each
// sample gets a fresh page, a fixed Madison date and no external network.
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';

const root=fileURLToPath(new URL('../../',import.meta.url));
if(!process.env.BASE)throw Error('Set BASE to a clean main checkout with npm dependencies installed');
const roots={main:resolve(process.env.BASE),pr:root};
export const places=(process.env.PLACES||'terrace,lakeshore,bascom,state,mendota,avenue').split(',');

export async function serve(servers,heads){
  for(const [key,dir] of Object.entries(roots)){
    heads[key]=execFileSync('git',['rev-parse','HEAD'],{cwd:dir,encoding:'utf8'}).trim();
    const server=servers[key]=await createServer({root:dir,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}});
    await server.listen()
  }
}

export async function open(page,server,renderer,quality,errors){
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')console.error(renderer,m.text().slice(0,300))});
  const url=new URL(server.resolvedUrls.local[0]);
  await page.route('**/*',r=>r.request().url().startsWith(url.origin+'/')?r.continue():r.abort());
  url.search=new URLSearchParams({renderer,quality,stream:'sync',textures:'sync',
    season:'fall',weather:'clear',light:'morning',rt:'off',start:'terrace'});
  await page.addInitScript(()=>{
    const RealDate=Date;
    window.Date=class extends RealDate{
      constructor(...args){if(!args.length)args.push(1791817200000);super(...args)}
      static now(){return 1791817200000}
    };
    localStorage.setItem('mendota.v1',JSON.stringify({sound:false}))
  });
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.tour?.game?.ready,null,{timeout:600000});
  return page.evaluate(ids=>ids.map(id=>id==='state'?{x:640,z:260,yaw:270,pitch:0,id}:
    window.tour.atlas.pins.find(p=>p.place.id===id).place),places)
}
