// Fixed-time image checks. This is separate from tests/webgpu-routes.mjs:
// loading all visible chunks, rendering at dt=0 and taking screenshots are
// explicitly excluded from performance measurements.
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {PLACES} from '../src/places.js';
import {installAllocationMeter} from './webgpu-allocations.mjs';

const env=process.env,root=new URL(env.URL||'http://127.0.0.1:4173/');
assert(['localhost','127.0.0.1','[::1]'].includes(root.hostname));
const out=env.OUT||'../views',modes=(env.MODES||'webgl,webgpu').split(',');
const width=Number(env.WIDTH||640),height=Number(env.HEIGHT||360);
const quality=env.QUALITY||'performance',light=env.LIGHT||'morning',rt=env.RT||'auto';
const locations=[...PLACES,
  {id:'state-street',name:'State Street',x:324.8,z:241.8,yaw:81,pitch:-2},
  {id:'brats-front',name:'Brats storefront',x:326.15,z:240.5,yaw:158,pitch:0},
  {id:'library-door',name:'Library vestibule',x:-104.4,z:47.05,yaw:338,pitch:0},
  {id:'gilman',name:'Gilman storefront',x:575,z:234.1,yaw:338,pitch:0},
  {id:'outfitter',name:'State Street outfitter',x:261.8,z:237.5,yaw:158,pitch:0},
  {id:'brats-sign',name:'Brats',x:326.15,z:234.1,yaw:180,pitch:16}];
const stops=(env.STOPS||'terrace,lakeshore,bascom,state-street,mendota,brats-sign').split(',').map(id=>{
  const place=locations.find(p=>p.id===id);
  assert(place,id);
  return {...place,yaw:(place.yaw+(id==='brats-sign'?0:22))%360}
});
assert(modes.every(name=>['webgl','webgpu'].includes(name)));
const q={performance:0,balanced:1,high:2}[quality];
assert(Number.isInteger(q));
mkdirSync(out,{recursive:true});

for(const mode of modes){
  const browser=await chromium.launch({
    executablePath:env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
    args:env.SOFTWARE==='1'?['--enable-features=Vulkan','--use-vulkan=swiftshader','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']:[]
  });
  const results={mode,width,height,quality,light,rt,browser:browser.version(),errors:[],stops:[]};
  const save=()=>writeFileSync(join(out,mode+'.json'),JSON.stringify(results,null,2)+'\n');
  try{
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    page.setDefaultTimeout(360000);
    if(env.ALLOCATIONS==='1')await page.addInitScript(installAllocationMeter);
    page.on('pageerror',e=>{results.errors.push(e.message);console.log(e.message)});
    page.on('console',m=>{
      if(m.type()==='error'){results.errors.push(m.text().slice(0,700));if(results.errors.length<5)console.log(results.errors.at(-1))}
      if(m.type()==='warning'&&env.VERBOSE)console.log(m.text().slice(0,350))
    });
    await page.routeWebSocket(()=>true,()=>{});
    // The benchmark-only tour is published before the first arrival.
    // Keep normal loading and animation state. Only the test advances the
    // renderer, so a slow screenshot cannot advance the sun, boats or wind.
    await page.addInitScript(()=>{
      Object.defineProperty(window,'tour',{configurable:true,set(t){
        Object.defineProperty(window,'tour',{value:t,configurable:true});
        const g=t.game,render=g.render.bind(g);
        g.render=(dt,options)=>{if(options?.force)return render(0,options)};
        window.renderView=render;
      }})
    });
    const url=new URL((mode==='webgl'&&env.WEBGL_URL)||root);
    assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
    url.search=new URLSearchParams({renderer:mode,benchmark:1,quality,light,season:'fall',weather:'clear',
      start:'terrace',mode:'walk',rt});
    for(const [key,value] of [['leafCompute',env.LEAF_COMPUTE],['warmup',env.PRECOMPILE],['bundles',env.BUNDLES],['occlusion',env.OCCLUSION]]){
      if(value!==undefined)url.searchParams.set(key,value)
    }
    results.entry=url.href;
    await page.goto(url.href);
    await page.waitForSelector('#where svg');
    await page.click('#play');
    await page.waitForFunction(()=>window.tour?.view()==='game'&&document.querySelector('#loading').hidden);
    await page.addStyleTag({content:'body > *:not(#game){visibility:hidden!important} #game{visibility:visible!important;filter:none!important;opacity:1!important}'});
    const actual=await page.evaluate(()=>tour.game.renderer.backend?.isWebGPUBackend?'webgpu':tour.game.renderer.isWebGLRenderer?'webgl':'unknown');
    assert.equal(actual,mode,'backend fallback');
    if(mode==='webgpu'){
      const status=await page.evaluate(()=>window.__madverseRenderer);
      results.warmup=status?.warmup;
      if(env.BUNDLES==='1')assert(status?.bundles?.active,'Render bundle path not installed');
      if(env.OCCLUSION==='1'&&env.BUNDLES!=='1')assert(status?.occlusion,'Occlusion path not installed');
      if(results.warmup)assert.deepEqual(results.warmup.failures,[]);
      if(env.PRECOMPILE==='1')assert(results.warmup?.processed>0,'Missing scene pipeline warmup')
    }
    for(const place of stops){
      const shot=await page.evaluate(async({place,settle,inspect})=>{
        const {game:g,player,state:s}=tour;
        const r=g.renderer,device=r.backend?.device;
        if(device)await device.queue.onSubmittedWorkDone();
        else r.getContext().finish();
        g.time=12;
        g.relocate(place);
        s.x=place.x;s.z=place.z;s.yaw=place.yaw;s.pitch=place.pitch;
        s.foot=g.world.floor(s.x,s.z);player.eye=s.foot+1.71;
        g.handling=.72;
        const frames=async opts=>{
          renderView(0,opts);
          if(device)await device.queue.onSubmittedWorkDone();
          else r.getContext().finish()
        };
        await frames({settle:true,force:true});
        // Travel between districts can swap either retail sampler while
        // the new bitmap is decoding. Compare the same complete displays.
        const maps=g.light.counterMaps;
        const shops={};
        if(maps){
          const slots=Object.keys(maps).filter(key=>key.endsWith('Map')&&maps[key].value?.userData?.loading);
          await Promise.all(slots.map(key=>maps[key].value.userData.loading));
          for(const key of ['sideMap','bayMap']){
            const t=maps[key].value;
            shops[key]=[t.name,t.image?.width??0,t.image?.height??0]
          }
          for(const key of slots){
            if(maps[key.slice(0,-3)+'Ready']?.value<0)throw Error('Failed to load '+key)
          }
        }
        if(g.rays.enabled)await g.rays.ready();
        // A pending plate or acceleration atlas must not leave different
        // history in the first TAA frame.
        g.optics.temporal.reset();
        g.optics.rays.reset();
        await frames({force:true,settle:true});
        if(g.rays.enabled)await g.rays.ready();
        for(let i=0;i<settle;i++)await frames({});
        const list={};
        if(inspect)g.scene.traverseVisible(obj=>{
          const mat=obj.material;
          if(!mat?.isShaderMaterial)return;
          const id=[mat.name,mat.vertexShader.length,mat.fragmentShader.length,Object.keys(obj.geometry.attributes).join(',')].join('/');
          const line=list[id]??={count:0,example:obj.name||obj.parent?.name,uniforms:Object.keys(mat.uniforms).slice(-12),end:mat.fragmentShader.slice(-150)};
          line.count++;
        });
        const camera=g.camera;
        const vis=r.campusOcclusion;
        const occlusion=vis&&{tested:vis.tested,walls:vis.walls,rejected:vis.rejected,clipped:vis.clipped};
        const bundles=window.__madverseRenderer?.bundles;
        return {id:place.id,shops,bundles,occlusion,unmatched:window.__madverseRenderer?.unmatched,samples:g.optics.samples,wide:g.optics.wide,allocation:window.campusAllocations?.(device??r.getContext()),season:g.settings.season,weather:g.settings.weather,light:g.settings.time,eye:camera.position.toArray(),orientation:camera.quaternion.toArray(),fov:camera.fov,
          drawingBuffer:[r.domElement.width,r.domElement.height],time:g.time,quality:g.q,exposure:g.optics.u.exposure.value,
          summerPiers:g.world.summerPiers,sun:g.light.sun.toArray(),pending:g.stream.jobs.length,tiles:g.stream.active.size,
          mirror:g.weather.waterUniforms.hasMirror.value,rays:g.rays.active,software:g.software,
          draws:r.info.render.drawCalls??r.info.render.calls,triangles:r.info.render.triangles,materials:list}
      },{place,settle:Number(env.SETTLE??2),inspect:env.INSPECT==='1'});
      assert.equal(shot.quality,q);
      if(env.ALLOCATIONS==='1')assert(shot.allocation.textureBytes>0&&shot.allocation.bufferBytes>0);
      assert.equal(shot.pending,0);
      assert.equal(shot.time,12);
      assert(shot.summerPiers);
      assert.equal(shot.light,light);
      assert.equal(shot.season,'fall');
      assert.equal(shot.weather,'clear');
      if(rt!=='auto')assert.equal(shot.rays,rt==='on');
      await page.screenshot({path:join(out,mode+'-'+place.id+'.png')});
      results.stops.push(shot);save();
      console.log(mode,place.id,shot.eye,shot.draws,shot.triangles,'mirror',shot.mirror,'errors',results.errors.length);
      assert.equal(results.errors.length,0);
      if(shot.unmatched?.length&&env.AUDIT!=='1')assert.deepEqual(shot.unmatched,[],'Unported draw at '+place.id)
    }
  }finally{save();await browser.close()}
}
