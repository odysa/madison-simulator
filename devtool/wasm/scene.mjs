// Keep the world and camera frozen. Rebuild ground, pavement and the ray field
// from the same live scene, then compare complete WebGL drawing buffers.
import {serve} from './live.mjs';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out=fileURLToPath(new URL('./results/',import.meta.url));
mkdirSync(out,{recursive:true});
const {server,url}=await serve();
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
    args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-networking']});
  const page=await browser.newPage({viewport:{width:480,height:270},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e);console.error(e)});
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('WASM')||m.text().includes('Checking'))console.log(m.text().slice(0,360))});
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin===url)return route.continue();
    if(u.hostname==='api.open-meteo.com')return route.fulfill({json:{current:{weather_code:0,cloud_cover:0,temperature_2m:50,snow_depth:0,visibility:24000}}});
    return route.abort();
  });
  const quality=process.env.QUALITY||'performance';
  await page.goto(url+'/?renderer=webgl2&start=terrace&quality='+quality+'&rt=on&wasm=off',{waitUntil:'load',timeout:180000});
  await page.waitForFunction(()=>!!window.tour,null,{timeout:240000});
  const report={quality,chromium:browser.version(),cases:[]};
  for(const id of (process.env.PLACES||'terrace,bascom,lakeshore').split(',')){
    const output=await page.evaluate(async id=>{
      const {configure}=await import('/devtool/wasm/session.mjs');
      const {game:g,settings,atlas}=window.tour;
      const {optics,scene,renderer,world,stream,camera,canvas,rays}=g;
      const gl=renderer.getContext();
      const assert=(ok,msg)=>{if(!ok)throw Error(id+' '+msg)};
      const compare=(a,b,label)=>{
        assert(a.length===b.length,label+' length');
        const x=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),y=new Uint8Array(b.buffer,b.byteOffset,b.byteLength);
        for(let i=0;i<x.length;i++)if(x[i]!==y[i])throw Error(label+' byte mismatch '+i);
      };
      const capture=()=>{
        optics.temporal.reset();
        optics.rays.reset();
        optics.render(scene,camera,g.time,g.q);
        const pixels=new Uint8Array(canvas.width*canvas.height*4);
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        assert(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,'WebGL failed');
        assert(optics.rays.frames>0,'ray shader inactive');
        return {pixels,png:canvas.toDataURL('image/png')};
      };
      console.log('Checking '+id+' JS');
      await configure('?wasm=off');
      settings.rays='on';
      rays.stop();
      g.time=12;
      g.place(atlas.pins.find(p=>p.place.id===id).place);
      assert(await rays.ready(),'no baseline BVH');
      assert(rays.stats.wasmKind==='js','unexpected baseline');
      const original=stream.walk.data.slice();
      const atlasData=g.light.u.rayAtlas.value.image.data.slice();
      const originalStart=rays.start;
      const atlasCount=rays.stats.count;
      const base=capture();
      const second=capture();
      compare(base.pixels,second.pixels,'two baseline renders');
      assert(base.pixels.some((b,k)=>k%4!==3&&b>60),'blank baseline');

      console.log('Checking '+id+' SIMD');
      await configure('?wasm=auto');
      const lab=globalThis.wasmLab;
      assert(lab?.kind==='simd','SIMD did not load');
      // Preserve materials, object IDs, transforms and current draw order.
      for(const [key,{node,lod}] of stream.active){
        if(!key.startsWith('g')||!node)continue;
        const [i,j]=key.slice(1).split('_').map(Number);
        const args=[world,128*i,128*j,[2,4,8,16][lod],[8,2,.5,.25][lod]];
        const fresh=lab.terrain(...args);
        const old=node.geometry;
        for(const name of ['position','normal','uv'])compare(old.attributes[name].array,fresh.attributes[name].array,key+' '+name);
        compare(old.index.array,fresh.index.array,key+' index');
        assert(old.userData.needsClip===fresh.userData.needsClip,key+' clip');
        old.dispose();
        node.geometry=fresh;
      }
      const walk=stream.walk;
      const [X,Z]=walk.origin.toArray();
      walk.origin.set(Infinity,Infinity);
      walk.update(world,X+32,Z+32,lab.paint);
      compare(original,walk.data,'pavement');
      rays.stop();
      rays.update(true);
      assert(await rays.ready(),'no SIMD BVH');
      assert(rays.stats.wasmKind==='simd','renderer used wrong Worker');
      assert(rays.stats.count===atlasCount&&originalStart===rays.start,'BVH bounds');
      compare(atlasData,g.light.u.rayAtlas.value.image.data,'ray atlas');
      assert(lab.counts.patches&&lab.counts.tiles,'no kernel dispatch');
      const simd=capture();
      let different=0,maxError=0;
      for(let i=0;i<base.pixels.length;i+=4){
        const delta=Math.max(...[0,1,2,3].map(k=>Math.abs(base.pixels[i+k]-simd.pixels[i+k])));
        if(delta)different++;
        maxError=Math.max(maxError,delta);
      }
      return {id,gl:gl.getParameter(gl.RENDERER),width:canvas.width,height:canvas.height,
        triangles:atlasCount,mode:rays.stats.wasmKind,...lab.counts,different,maxError,
        js:base.png,simd:simd.png};
    },id);
    for(const key of ['js','simd']){
      writeFileSync(out+id+'-'+key+'.png',Buffer.from(output[key].split(',')[1],'base64'));
      delete output[key];
    }
    console.log(JSON.stringify(output));
    report.cases.push(output);
    writeFileSync(out+'frames.json',JSON.stringify(report,null,2)+'\n');
    assert.equal(output.different,0);
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();
  await server.close();
}
