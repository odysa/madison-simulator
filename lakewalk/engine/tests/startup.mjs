// Compare the shared assets loaded at the title with the actual set
// after the first outdoor trip. Uses Vite's dev hook and real workers.
// URL=http://127.0.0.1:5174/ node tests/startup.mjs
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.URL||'http://127.0.0.1:5174/';
const chrome=process.env.CHROME||'/usr/bin/chromium';
const browser=await chromium.launch({executablePath:chrome,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const errors=[];
const suffixes=['close.webp','relief.webp','close-maps.webp','woodland.gz','woodland.webp','woods.webp'];
const files=new Set(suffixes);
const count=(list,k)=>list.filter(v=>v.file===k).length;
async function visit(phone,inside){
  const url=new URL(base);
  if(inside)url.searchParams.set('inside','college');
  const context=await browser.newContext({isMobile:phone,hasTouch:phone,
    viewport:phone?{width:390,height:844}:{width:1024,height:600}});
  const page=await context.newPage();
  await page.routeWebSocket(u=>u.hostname==='127.0.0.1'||u.hostname==='localhost',()=>{});
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    performance.setResourceTimingBufferSize(2000);
    const tasks=window.jobs=[];
    new PerformanceObserver(list=>{
      for(const t of list.getEntries())tasks.push([t.startTime,t.duration])
    }).observe({entryTypes:['longtask']});
    window.measure=()=>{
      const entries=performance.getEntriesByType('resource')
        .filter(r=>/\/(art|world)\//.test(r.name)&&!r.name.endsWith('/terrace.webp'));
      const start=Math.min(...entries.map(r=>r.startTime)),end=performance.now();
      const list=entries.map(r=>({file:r.name.split('/').at(-1),size:r.encodedBodySize}))
        .sort((a,b)=>a.file.localeCompare(b.file));
      return {
        total:list.reduce((sum,r)=>sum+r.size,0),list,
        prep:Math.round(end-start),
        longest:Math.round(Math.max(0,...tasks.filter(([t])=>t>=start).map(([,d])=>d)))
      }
    }
  });
  try{
    await page.goto(url.href);
    await page.waitForFunction(()=>window.tour,null,{timeout:60000});
    const initial=await page.evaluate(()=>window.measure());
    for(const f of files)assert.equal(count(initial.list,f),inside?0:1,f);
    assert.equal(await page.evaluate(()=>tour.game.compact),phone);
    if(inside){
      // Concurrent exits and a repeated request must not allocate two
      // sets of textures, cockpits, workers or outdoor scenery.
      await page.evaluate(async()=>{
        const {game:g,settings}=tour;
        if(g.stream||g.districts||g.lakeData||g.light.u.reliefMap.value||g.kayak)throw Error('Early scene creation');
        settings.quality='1';g.apply();settings.quality='auto';g.apply();
        await Promise.all([g.prepareOutside(),g.prepareOutside()]);
        await g.prepareOutside()
      })
    }
    const {list,total}=await page.evaluate(()=>window.measure());
    for(const f of files)assert.equal(count(list,f),1,f);
    const scene=await page.evaluate(()=>{
      const {game:g}=tour;
      const {light:l,world:w}=g,u=l.u,mat=l.plants.uniforms;
      if(!g.stream||!g.weather||!g.signs||!g.roads||!g.woodland||!g.life.traffic)throw Error('Incomplete campus');
      if(g.lakeData||g.stream.queue!==(g.districts??null))throw Error('District worker ownership');
      if(g.threaded&&!g.districts?.worker)throw Error('Unexpected inline fallback');
      if(!g.bike||!g.recumbent||g.optics.reflections.boat!==g.kayak)throw Error('Missing vehicle');
      g.life.traffic.begin(1);
      for(const val of [u.palette,u.skyDome,u.skyField,u.closeTex,u.reliefMap,mat.shoots,mat.trees,mat.tissue,
        l.crowns.uniforms.crowns,g.life.traffic.environment.canopyAtlas]){
        if(!val?.value?.isTexture)throw Error('Missing sampler')
      }
      if(mat.palette!==u.palette||mat.shoots!==l.plantDepth.uniforms.shoots||
        mat.trees!==g.life.traffic.environment.canopyAtlas)throw Error('Detached sampler');
      return {objects:g.scene.children.length,visitors:l.visitors.size,moorings:w.moorings.length,
        seats:w.terraceSeats.length,obstacles:w.solid.cells.size,ships:w.sailFleet.length,
        heights:[u.palette,u.reliefMap,u.closeTex].map(v=>v.value.image.height)}
    });
    console.log({phone,inside,ms:initial.prep,longest:initial.longest,initial:initial.total,total,saved:total-initial.total});
    return {scene,list}
  }finally{await context.close()}
}
try{
  for(const phone of [true,false]){
    const reference=await visit(phone,false),staged=await visit(phone,true);
    assert.deepEqual(staged,reference)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
