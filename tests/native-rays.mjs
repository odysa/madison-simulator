// CHROME=/path/to/chromium node tests/native-rays.mjs
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {fairWeather} from './screen.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROME,args:[
    '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
    '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
    '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
  ]});
  const page=await browser.newPage({viewport:{width:320,height:180},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text());if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>{
    window.glRequests=[];
    for(const kind of [HTMLCanvasElement,OffscreenCanvas]){
      const get=kind.prototype.getContext;
      kind.prototype.getContext=function(type,...args){
        if(/webgl/.test(type)){window.glRequests.push(type);return null}
        return get.call(this,type,...args)
      }
    }
  });
  await fairWeather(page);
  await page.goto(server.resolvedUrls.local[0]+'?start=terrace&mode=walk&renderer=webgpu&quality=high&light=morning&weather=clear&season=fall&rt=on',{timeout:120000});
  await page.waitForFunction(()=>window.tour?.game,null,{timeout:120000});
  const result=await page.evaluate(async()=>{
    const {game:g,settings,state,atlas}=tour;
    const check=(value,message)=>{if(!value)throw Error(message)};
    check(g.native&&g.renderer===g.native&&g.canvas.dataset.backend==='native','WebGPU unavailable');
    const {device,errors}=g.native,world=g.rays,rays=g.optics.rays,u=g.light.u;
    const where=id=>atlas.pins.find(p=>p.place.id===id).place;
    document.querySelector('#tools [data-do=options]').click();
    const select=document.querySelector('#rays');
    check(select&&!select.disabled&&select.value==='on'&&world.enabled,'rt=on unavailable');
    function choose(mode){
      select.value=mode;
      select.dispatchEvent(new Event('change',{bubbles:true}));
      check(settings.rays===mode,'Ray tracing selection ignored')
    }

    // Count blocks submitted to the GPU, not just refits of the CPU mesh.
    const write=device.queue.writeBuffer;
    let full=0,moving=0;
    device.queue.writeBuffer=function(buffer,offset,data,...rest){
      if(data.buffer===u.rayAtlas.value?.image.data.buffer&&data.buffer){
        if(!offset)full++;
        else if(offset===16*world.start)moving++
      }
      return write.call(this,buffer,offset,data,...rest)
    };
    // Read actual rgba16float targets, ignoring any row alignment padding.
    async function hits(texture){
      check(texture?.format==='rgba16float','Missing ray target');
      const {width,height}=texture,bytesPerRow=Math.ceil(width*8/256)*256;
      const buffer=device.createBuffer({size:height*bytesPerRow,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
      const cmd=device.createCommandEncoder();
      cmd.copyTextureToBuffer({texture},{buffer,bytesPerRow},[width,height]);
      device.queue.submit([cmd.finish()]);
      await buffer.mapAsync(GPUMapMode.READ);
      const bits=new Uint16Array(buffer.getMappedRange());
      let count=0;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const i=y*bytesPerRow/2+x*4;
        for(let c=0;c<4;c++)check((bits[i+c]&0x7c00)!==0x7c00,'Non-finite ray sample');
        if(bits[i+3]>0&&bits[i+3]<0x8000)count++
      }
      buffer.destroy();
      return count
    }

    state.mode='walk';g.time=12;
    g.place(where('terrace'));
    await rays.prepare();
    check(await world.ready(),'Missing Terrace field');
    const generation=world.generation;
    g.render(0);
    check(rays.frames>0&&rays.generation===generation&&full===1,'Static field never uploaded');
    const data=u.rayAtlas.value.image.data,first=data.slice(4*world.start),before=moving;
    // Align the on, off and control frames to the same centre sample.
    // Reprojecting RT history into the raster control biases both deltas.
    g.optics.temporal.reset();
    g.render(.076);
    check(full===1&&moving>before&&world.generation===generation,'Expected only a moving BVH upload');
    check(first.some((v,i)=>v!==data[4*world.start+i]),'Motion data unchanged');

    // Capture before the next animation frame clears the WebGPU canvas.
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const {width,height}=g.canvas;
    ctx.canvas.width=width;ctx.canvas.height=height;
    function pixels(){
      ctx.drawImage(g.canvas,0,0);
      return ctx.getImageData(0,0,width,height).data
    }
    const on=pixels(),reflection=await hits(rays.reflection),diffuse=await hits(rays.diffuse);
    check(reflection>0&&diffuse>0,'No ray hits on the Terrace');
    choose('off');
    g.optics.temporal.reset();
    g.render(0);
    const off=pixels();
    check(!world.enabled&&!world.worker&&!world.active&&!u.rayAtlas.value,'Worker or CPU field retained');
    check(!rays.reflection&&!rays.diffuse,'Ray targets retained');
    // Compare against another frozen raster frame to exclude unrelated changes.
    g.optics.temporal.reset();
    g.render(0);
    const control=pixels();
    const difference=(a,b)=>a.reduce((sum,v,i)=>sum+Number(Math.abs(v-b[i])>1),0);
    const changed=difference(on,off),noise=difference(off,control);
    check(changed>noise+100,'No measurable change in final colour: '+changed+' vs '+noise);
    choose('auto');
    const auto=g.q>0&&!g.compact&&!g.software;
    check(world.enabled===auto,'Incorrect automatic selection');

    choose('on');
    g.place(where('redgym'));
    check(await world.ready()&&world.center.distanceTo(g.camera.position)<.1,'Stale field after travel');
    await rays.prepare();
    g.render(0);
    await device.queue.onSubmittedWorkDone();
    check(world.generation>generation&&rays.generation===world.generation&&full===2,'New field not bound');
    return {reflection,diffuse,changed,noise,auto,full,moving,errors,gl:window.glRequests}
  });
  console.log(result);
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.errors,[]);
  assert.deepEqual(result.gl,[])
}finally{
  await browser?.close();
  await server.close()
}
