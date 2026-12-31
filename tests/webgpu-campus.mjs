import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {INDOORS} from '../src/indoor-sites.js';
import {PLACES} from '../src/places.js';
const out=process.env.OUT||'test-results/campus';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:process.env.SOFTWARE==='1'?
['--enable-features=Vulkan','--use-vulkan=swiftshader','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
try{
  const page=await browser.newPage({viewport:{width:640,height:360}});
  const errors=[];
  const submitted=new Set();
  page.on('request',r=>{
    const match=new URL(r.url()).pathname.match(/\/assets\/(campus|index)-[\w-]+\.js$/);
    if(match)submitted.add(match[1])
  });
  page.setDefaultTimeout(180000);
  page.on('console',m=>{if(['warning','error'].includes(m.type())){
    if(m.type()==='error')errors.push(m.text());
    if(errors.length<10)console.log(m.text().slice(0,900))
  }});
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,900))});
  page.on('framenavigated',f=>console.log(f.url().slice(0,180)));
  await page.routeWebSocket(u=>['127.0.0.1','localhost'].includes(u.hostname),()=>{});
  const url=new URL(process.env.URL||'http://127.0.0.1:5792/');
  url.search=new URLSearchParams({renderer:'webgpu',benchmark:1,start:process.env.START||'bascom',quality:process.env.QUALITY||'auto',mode:process.env.MODE||'walk'});
  await page.goto(url.href);
  await page.waitForSelector('#where svg');
  await page.click('#play');
  await page.waitForFunction(()=>window.tour?.view()==='game'||location.search.includes('renderer=webgl'));
  assert(!page.url().includes('renderer=webgl'),'WebGL fallback');
  for(const id of (process.env.STOPS??'bascom,state-street,lakeshore,mendota,terrace').split(',').filter(Boolean)){
    const place=PLACES.find(p=>p.id===id)??{
      'state-street':{id,name:'State Street',x:324.8,z:241.8,yaw:81,pitch:-2},
      'brats-sign':{id,name:'State Street Brats',x:326.15,z:234.1,yaw:180,pitch:16}
    }[id];
    assert(place,'Unknown stop '+id);
    const n=await page.evaluate(async p=>{
      if(p.id!=='bascom')await tour.travel(p,'walk');
      if(!tour.game.renderer.backend.isWebGPUBackend)throw Error('Wrong renderer');
      tour.game.handling=1;
      return window.__madverseRenderer.frames
    },place);
    await page.waitForFunction(n=>window.__madverseRenderer?.frames>=n+2,n);
    await page.evaluate(()=>tour.game.renderer.backend.device.queue.onSubmittedWorkDone());
    console.log(id,await page.evaluate(()=>[tour.state.x,tour.state.z,window.__madverseRenderer]));
    const pixels=await page.evaluate(async()=>{
      const {game}=tour;
      game.force=true;
      return new Promise(resolve=>{
        game.optics.capture=async(read,width,height,row)=>{
          await read.mapAsync(GPUMapMode.READ);
          const src=new Uint8Array(read.getMappedRange()),img=new ImageData(width,height);
          for(let y=0;y<height;y++)img.data.set(src.subarray(y*row,y*row+4*width),4*y*width);
          read.unmap();read.destroy();
          const data=img.data;
          if(navigator.gpu.getPreferredCanvasFormat()==='bgra8unorm'){
            for(let i=0;i<data.length;i+=4){const r=data[i];data[i]=data[i+2];data[i+2]=r}
          }
          const canvas=document.createElement('canvas');
          canvas.width=width;canvas.height=height;
          canvas.getContext('2d').putImageData(img,0,0);
          resolve(canvas.toDataURL().split(',')[1])
        }
      })
    });
    writeFileSync(out+'/'+id+'.png',Buffer.from(pixels,'base64'));
    await page.screenshot({path:out+'/'+id+'-hud.png'})
  }
  if(process.env.VISIT){
    for(const id of process.env.VISIT.split(',')){
      const site=INDOORS.find(s=>s.slug===id);
      assert(site);
      const ok=await page.evaluate(p=>tour.enter(p,0),JSON.parse(JSON.stringify(site)));
      assert(ok,'Failed to enter '+id);
      await page.evaluate(()=>tour.game.renderer.backend.device.queue.onSubmittedWorkDone());
      await page.screenshot({path:out+'/'+id+'-hud.png'});
      console.log('Visited',id)
    }
  }
  if(process.env.BIKE){
    const place=PLACES.find(p=>p.id==='lakeshore');
    await page.evaluate(async p=>{
      if(tour.state.mode!=='bike')await tour.travel(p,'bike')
    },place);
    assert.equal(await page.evaluate(()=>tour.state.mode),'bike');
    const n=await page.evaluate(()=>window.__madverseRenderer.frames);
    await page.keyboard.down('w');
    await page.waitForFunction(()=>tour.player.speed>.01);
    await page.waitForFunction(n=>window.__madverseRenderer.frames>=n+3,n);
    await page.keyboard.up('w');
    await page.evaluate(()=>tour.game.renderer.backend.device.queue.onSubmittedWorkDone());
    await page.screenshot({path:out+'/bike-hud.png'});
    console.log('Bike moved')
  }
  assert.deepEqual([...submitted],['campus']);
  assert.equal(await page.evaluate(()=>tour.game.renderer.backend.isWebGPUBackend),true);
  assert.deepEqual(errors,[])
}finally{await browser.close()}
