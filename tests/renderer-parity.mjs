// CHROME=/path/to/chromium node tests/renderer-parity.mjs [--tier=1|--tier=2] [--shard=i/n]
// Cross-backend WebGPU (native) vs WebGL 2 numeric alignment & PSNR parity test.
//
// Tier 1 (Auto-discovered per-op / per-shader micro-probes):
//   Statically discovers every surfaceKind in src/native-surface.js,
//   src/native-waterfront.js, src/native-surface-textures.js and
//   src/native-college.js, then walks the
//   live campus + every registered interior in src/indoor-sites.js (INDOORS) to
//   deduplicate unique (domain, kind, transparent, matType, colorSpace) ops,
//   renders isolated 64x64 micro-probes on both backends, and checks PSNR, MAE,
//   p99, luminance ratio, NaN/black-frame safety and surfaceKind coverage.
//
// Tier 2 (Full-scene canonical PSNR):
//   Renders canonical outdoor (day, sunset, night) viewpoints and every
//   auto-discovered registered interior from INDOORS at 640x360 with a frozen
//   clock and deterministic camera on both WebGPU and WebGL 2.
//
// Set OUT=/path/to/dir to write [WebGPU | WebGL 2 | 4x diff heatmap] PNGs
// plus a Tier 1 shader-probe contact sheet.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateSync} from 'node:zlib';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {fairWeather} from './screen.mjs';
import {PLACES} from '../src/places.js';
import {INDOORS} from '../src/indoor-sites.js';
import {collegeKinds} from '../src/native-college.js';

const ROOT=fileURLToPath(new URL('../',import.meta.url));
const WIDTH=640,HEIGHT=360,PROBE_SIZE=64;
const FIXED_DATE='2026-10-14T17:00:00Z';

const tierArg=process.argv.find(a=>a.startsWith('--tier='))?.split('=')[1];
const RUN_TIER1=!tierArg||tierArg==='1';
const RUN_TIER2=!tierArg||tierArg==='2';
const shardArg=process.argv.find(a=>a.startsWith('--shard='))?.split('=')[1];
let SHARD_INDEX=1,SHARD_TOTAL=1;
if(shardArg){
  const m=/^(\d+)\/(\d+)$/.exec(shardArg);
  if(!m)throw Error(`Invalid --shard=${shardArg} (expected i/n, e.g. 1/2)`);
  SHARD_INDEX=Number(m[1]);SHARD_TOTAL=Number(m[2]);
  if(SHARD_TOTAL<1||SHARD_INDEX<1||SHARD_INDEX>SHARD_TOTAL){
    throw Error(`Invalid --shard=${shardArg}: index must be in 1..${SHARD_TOTAL}`)
  }
}

const place=id=>{
  const p=PLACES.find(v=>v.id===id);
  if(!p)throw Error('Unknown place '+id);
  return {id,x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch,mode:'walk'}
};

// Static discovery of every surfaceKind ID defined across the native shader routers.
// Any newly added surfaceKind MUST either be live-probed in Tier 1 or explicitly
// documented in MODE_GATED_KINDS below, otherwise CI fails.
function discoverDefinedKinds(){
  const surf=readFileSync(join(ROOT,'src/native-surface.js'),'utf8');
  const wf=readFileSync(join(ROOT,'src/native-waterfront.js'),'utf8');
  const tex=readFileSync(join(ROOT,'src/native-surface-textures.js'),'utf8');
  const classifyBlock=surf.slice(surf.indexOf('export function classify('),surf.indexOf('export const surfaceWGSL'));
  const wfBlock=wf.slice(wf.indexOf('export function waterfrontKind('),wf.indexOf('export function waterfrontPass('));
  const outlookBlock=tex.slice(tex.indexOf('export const outlookKinds'),tex.indexOf('function outlookTable'));
  const kinds=new Set([0,...Object.values(collegeKinds)]);
  for(const m of classifyBlock.matchAll(/kind:[^,}]+/g))
    for(const n of m[0].matchAll(/\b(\d+)\b/g))kinds.add(Number(n[1]));
  const kindExpr=classifyBlock.match(/const kind=[\s\S]*?;/);
  if(kindExpr)for(const n of kindExpr[0].matchAll(/[?:]\s*(\d+)\b/g))kinds.add(Number(n[1]));
  for(const m of wfBlock.matchAll(/return\s+([^;\n]+)/g))
    for(const n of m[1].matchAll(/\b(\d+)\b/g))if(Number(n[1])>0)kinds.add(Number(n[1]));
  for(const m of outlookBlock.matchAll(/,(\d+)\]/g))kinds.add(Number(m[1]));
  if(classifyBlock.includes("object.name==='Opal light'?87"))kinds.add(87);
  return [...kinds].sort((a,b)=>a-b)
}

// Kinds that only spawn inside interactive modes/minigames or sub-pixel distant
// billboards/overlays not reliably framed by static walk-mode probes.
const MODE_GATED_KINDS=new Map([
  [4,'distant treeline billboard cards (covered in Tier 2 outdoor horizon)'],
  [7,'active rider cockpit (bicycle/recumbent/kayak)'],
  [14,'small carried student accessories (covered in Tier 2 crowds)'],
  [18,'moving vehicle ground footprint shadows (covered in Tier 2 traffic)'],
  [44,'active sailing dinghy cockpit water seal'],
  [45,'active visiting sailboat wake'],
  [46,'active backlit sailcloth'],
  [47,'active sailing dinghy hull'],
  [48,'active fishing tackle'],
  [49,'active visiting angler line'],
  [50,'active fishing rod'],
  [51,'active fishing bobber'],
  [52,'active fishing splash'],
  [62,'active motorcycle chassis'],
  [63,'active motorcycle ground shadow'],
  [64,'active held snack mesh'],
  [65,'active held snack steam'],
  [67,'articulated Bucky ground shadow (covered in Tier 2 bascom-day)'],
  [82,'Maples through glass outlook (covered in tests/native-outlook.mjs)'],
  [84,'College window foliage outlook (covered in tests/native-outlook.mjs)'],
  [86,'College reflected sails outlook (covered in tests/native-outlook.mjs)'],
  [87,'Red Gym opal lamp bulb card (covered in tests/native-outlook.mjs)'],
  [92,'College window glass, seen from its open side only (covered in Tier 2 indoor-college)']
]);

// Strict, general, zero-waiver parity bars applied uniformly across all
// auto-discovered Tier 1 shader ops and Tier 2 full-scene viewpoints.
const TIER1_BAR={
  minPsnr:19.5,        // ops with >= 256 foreground pixels
  minSmallPsnr:16.0,   // sub-256 px silhouettes (single-pixel edge sensitivity)
  maxMae:26,
  maxSmallMae:32,
  minRatio:0.72,maxRatio:1.28,           // general (>= 256 px, mean luma > 20)
  minSmallRatio:0.65,maxSmallRatio:1.35, // sub-256 px cutout silhouettes (e.g. 27 px needles)
  minBrightRatio:0.85,maxBrightRatio:1.15 // bright surfaces (>= 256 px, mean luma > 100)
};
const TIER2_BAR={
  indoor:{minPsnr:25.5,maxMae:10,minRatio:0.92,maxRatio:1.08},
  outdoor:{minPsnr:20.0,minGeomPsnr:21.0,minSkyPsnr:25.0,maxMae:14,minRatio:0.90,maxRatio:1.10,minGeomRatio:0.88,maxGeomRatio:1.12}
};

// Discovery stops for Tier 1 (outdoor stops + every registered interior in INDOORS).
const TIER1_OUTDOOR_STOPS=['terrace','bascom','library','avenue','mendota','garden','lakeshore'].map(place);
const TIER1_INDOOR_STOPS=[];
for(const site of INDOORS){
  TIER1_INDOOR_STOPS.push({slug:site.slug,entry:0,label:site.slug});
  if(site.slug==='union')TIER1_INDOOR_STOPS.push({slug:'union',arrival:'lakeview-lounge',label:'union-lakeview'});
  if(site.slug==='college')TIER1_INDOOR_STOPS.push({slug:'college',arrival:'second-floor',label:'college-upstairs'});
}

// Tier 2 canonical viewpoints: outdoor day/sunset/night + architectural hero
// exteriors (glass curtain walls, sandstone/rubble masonry, dappled shadows)
// + all auto-discovered registered interiors in INDOORS.
const TIER2_VIEWPOINTS=[
  {name:'terrace-day',kind:'outdoor',spot:place('terrace'),time:'morning'},
  {name:'terrace-winter',kind:'outdoor',spot:place('terrace'),time:'noon',season:'winter',weather:'clear'},
  {name:'lakeshore-winter',kind:'outdoor',spot:place('lakeshore'),time:'noon',season:'winter',weather:'clear'},
  {name:'bascom-day',kind:'outdoor',spot:place('bascom'),time:'morning'},
  {name:'hslc-court',kind:'outdoor',spot:{id:'hslc-court',x:-2426.61,z:-60.82,yaw:269.3,pitch:13.1,mode:'walk'},time:'morning'},
  {name:'nick-dayton',kind:'outdoor',spot:{id:'nick-dayton',x:94,z:683.3,yaw:248,pitch:7,mode:'walk'},time:'morning'},
  {name:'liz-waters',kind:'outdoor',spot:{id:'liz-waters',x:-570.1,z:55.5,yaw:0,pitch:9,mode:'walk'},time:'morning'},
  {name:'terrace-sunset',kind:'outdoor',spot:place('terrace'),time:'sunset'},
  // Look across the north basin from the footbridge. A sky-only
  // reflection washes out the silhouettes of the surrounding trees.
  {name:'botany-pond',kind:'outdoor',spot:{id:'botany-pond',x:-335.3,z:372,yaw:357,pitch:-23,mode:'walk'},time:'sunset'},
  {name:'botany-winter',kind:'outdoor',spot:{id:'botany-winter',x:-335.3,z:372,yaw:357,pitch:-23,mode:'walk'},time:'night',season:'winter',weather:'fog'},
  {name:'library-night',kind:'outdoor',spot:place('library'),time:'night'},
  ...INDOORS.map(site=>({name:`indoor-${site.slug}`,kind:'indoor',site:site.slug,entry:0,time:'morning'}))
];
const SELECTED_TIER2_VIEWPOINTS=SHARD_TOTAL>1
  ?TIER2_VIEWPOINTS.filter((_,idx)=>idx%SHARD_TOTAL===SHARD_INDEX-1)
  :TIER2_VIEWPOINTS;

function launchArgs(backend){
  const software=process.platform==='linux'||process.env.SWIFTSHADER==='1';
  if(software){
    if(backend==='webgpu')return [
      '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
      '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
      '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
    ];
    return [
      '--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist'
    ]
  }
  return [
    '--no-sandbox','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
  ]
}

const TRANSIENT_RE=/Instance reference no longer exists|Target closed|browser has been closed|GPU process|crash/i;

async function withBrowser(backend,fn){
  const bin=process.env.CHROME||(process.platform==='linux'?'/usr/bin/chromium':undefined);
  let lastError;
  for(let attempt=1;attempt<=2;attempt++){
    let browser;
    try{
      browser=await chromium.launch({executablePath:bin,args:launchArgs(backend)});
      return await fn(browser)
    }catch(err){
      lastError=err;
      if(attempt<2&&TRANSIENT_RE.test(String(err?.message||err))){
        console.warn(`Retrying ${backend} browser after transient GPU/Dawn error (attempt ${attempt}):`,err.message);
        continue
      }
      throw err
    }finally{
      await browser?.close().catch(()=>{})
    }
  }
  throw lastError
}

async function probeWebGPU(baseUrl){
  return withBrowser('webgpu',async browser=>{
    const page=await browser.newPage();
    try{
      await page.route(baseUrl+'**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>probe</title>'}));
      await page.goto(baseUrl,{waitUntil:'domcontentloaded',timeout:30000});
      return await page.evaluate(async()=>{
        if(!navigator.gpu)return {available:false,reason:'navigator.gpu unavailable'};
        const a=await navigator.gpu.requestAdapter({powerPreference:'high-performance'})
          ||await navigator.gpu.requestAdapter({forceFallbackAdapter:true});
        if(!a)return {available:false,reason:'no WebGPU adapter'};
        const d=await a.requestDevice();
        const info=a.info||{};
        const out={
          available:true,
          fallback:!!(info.isFallbackAdapter||a.isFallbackAdapter),
          description:info.description||info.vendor||info.architecture||'WebGPU'
        };
        d.destroy();
        return out
      })
    }finally{await page.close()}
  })
}

// Run both Tier 1 and Tier 2 inside a single Chromium + campus boot per backend.
async function runBackend(baseUrl,backend,tier1Plan=null){
  return withBrowser(backend,async browser=>{
    const page=await browser.newPage({viewport:{width:WIDTH,height:HEIGHT},deviceScaleFactor:1});
    page.setDefaultTimeout(240000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.routeWebSocket(u=>u.protocol==='ws:'&&(u.hostname==='127.0.0.1'||u.hostname==='localhost'),()=>{});
    await fairWeather(page);
    await page.addInitScript(()=>{
      localStorage.setItem('mendota.v1',JSON.stringify({
        reduce:true,sound:false,visited:['terrace','bascom','library','redgym']
      }))
    });
    // Headless Linux SwiftShader only returns a WebGPU adapter when
    // forceFallbackAdapter is requested; allow openNative() to fall back to it
    // during parity runs without altering normal production adapter selection.
    if(backend==='webgpu'){
      await page.addInitScript(()=>{
        const gpu=navigator.gpu;
        if(!gpu||typeof gpu.requestAdapter!=='function')return;
        const orig=gpu.requestAdapter.bind(gpu);
        gpu.requestAdapter=async opts=>(await orig(opts))||(await orig({...opts,forceFallbackAdapter:true}))
      })
    }

    const url=new URL(baseUrl);
    url.search=new URLSearchParams({
      start:'terrace',mode:'walk',renderer:backend,quality:'balanced',
      light:'morning',weather:'clear',season:'fall',stream:'sync',textures:'sync',rt:'off'
    }).toString();

    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.tour?.game?.ready,null,{timeout:240000});

    const expected=backend==='webgpu'?'native':'webgl2';
    const meta=await page.evaluate(()=>{
      const g=tour.game;
      return {
        backend:g.canvas.dataset.backend,
        software:!!g.software,
        quality:g.q,
        nativeErrors:g.native?[...g.native.errors]:[],
        glError:g.renderer.getContext?.().getError?.()??0
      }
    });
    assert.equal(meta.backend,expected,`Expected backend ${expected}, got ${meta.backend}`);

    const result=await page.evaluate(async({
      runTier1,runTier2,tier1Outdoor,tier1Indoor,tier1Plan,tier2Viewpoints,
      width,height,probeSize,fixedDate
    })=>{
      const T=await import('/node_modules/three/build/three.module.js');
      const {classify}=await import('/src/native-surface.js');
      const {conditions}=await import('/src/climate.js');
      const {findSite}=await import('/src/indoor-sites.js');
      const {game:g,settings,state,indoors}=tour;

      const toB64=u8=>{
        let s='';
        for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode(...u8.subarray(i,i+0x8000));
        return btoa(s)
      };

      // Direct GPU-texture readback for WebGPU avoids Chromium headless Linux
      // SwiftShader's blank 2D-canvas blit from a WebGPU swapchain canvas.
      const gpuCapture=g.native?(()=>{
        const d=g.native.device,fmt=g.native.format,bgra=fmt==='bgra8unorm';
        let tex=null,buf=null,tw=0,th=0,bpr=0;
        const ensure=(w,h)=>{
          if(tex&&tw===w&&th===h)return;
          tex?.destroy();buf?.destroy();
          tw=w;th=h;bpr=Math.ceil(w*4/256)*256;
          tex=d.createTexture({size:[w,h],format:fmt,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
          buf=d.createBuffer({size:bpr*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
        };
        return {
          async capture(w,h,draw){
            ensure(w,h);
            const ctx=g.native.context,orig=ctx.getCurrentTexture.bind(ctx);
            ctx.getCurrentTexture=()=>tex;
            try{draw()}
            finally{ctx.getCurrentTexture=orig}
            const enc=d.createCommandEncoder();
            enc.copyTextureToBuffer({texture:tex},{buffer:buf,bytesPerRow:bpr},[w,h]);
            d.queue.submit([enc.finish()]);
            await buf.mapAsync(GPUMapMode.READ);
            const mapped=new Uint8Array(buf.getMappedRange());
            const out=new Uint8Array(w*h*4);
            for(let y=0;y<h;y++){
              const srcRow=y*bpr,dstRow=y*w*4;
              if(bgra){
                for(let x=0;x<w;x++){
                  const s=srcRow+x*4,t=dstRow+x*4;
                  out[t]=mapped[s+2];out[t+1]=mapped[s+1];out[t+2]=mapped[s];out[t+3]=255
                }
              }else{
                out.set(mapped.subarray(srcRow,srcRow+w*4),dstRow);
                for(let x=3;x<w*4;x+=4)out[dstRow+x]=255
              }
            }
            buf.unmap();
            return out
          },
          destroy(){tex?.destroy();buf?.destroy()}
        }
      })():null;

      settings.reduce=true;
      settings.quality='1';
      settings.season='fall';
      settings.weather='clear';
      state.mode='walk';

      // Freeze main.js's background requestAnimationFrame(update) loop while
      // capturing probes/viewpoints so slow GPU readbacks (e.g. SwiftShader
      // mapAsync) never race with background sim ticks that mutate g.time,
      // g.camera, or dynamic meshes like FloatingLeaves mid-capture.
      const origRaf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=cb=>cb?.name==='update'?-1:origRaf(cb);
      await new Promise(r=>origRaf(()=>origRaf(r)));

      const pinClocks=()=>{
        g.time=12;
        g.weatherTick=null;
        const u=g.light?.u;
        if(u){
          if(u.time)u.time.value=12;
          if(u.weatherTime)u.weatherTime.value=12;
          if(u.fountainTime)u.fountainTime.value=12;
        }
        if(g.weather?.water?.material?.uniforms?.time)g.weather.water.material.uniforms.time.value=12;
      };

      const setTime=async (time,season='fall',weather='clear')=>{
        settings.time=time;
        const scene=conditions({time,season,weather},new Date(fixedDate));
        await g.setOutlook(scene);
        pinClocks()
      };

      // Stream and position an outdoor spot without triggering arrive()'s
      // throwaway full-scene render before our actual capture render.
      const primeOutdoor=async spot=>{
        if(g.interior)indoors.leave();
        pinClocks();
        if(!g.outdoors)await g.prepareOutside();
        g.relocate(spot);
        g.size(0,false,false,true);
        g.player.camera(g.camera,g.settings.reduce);
        await g.stream.prime(g.state.x,g.state.z,g.camera,()=>{});
        pinClocks();
        g.optics.temporal.reset()
      };

      // Compile specialized WebGPU surface pipelines needed by a scene in
      // parallel via createRenderPipelineAsync instead of synchronously 1-by-1
      // on first draw (major win under SwiftShader LLVM/Subzero JIT).
      const warmScenePipelines=async scene=>{
        if(!g.native?.p?.warmPipelines)return;
        const pairs=[];
        scene.traverseVisible(o=>{
          if(!o.isMesh||o===g.weather?.sky||o===g.weather?.water||o===g.fireworks?.mesh)return;
          const geo=o.geometry;
          if(!geo?.attributes?.position?.count||!geo.drawRange.count)return;
          if(o.isInstancedMesh&&!o.count)return;
          const mats=Array.isArray(o.material)?o.material:[o.material];
          for(const m of mats){
            if(!m?.visible)continue;
            const info=classify(m,geo,o);
            if(info.skip||info.waterfront)continue;
            pairs.push([info.kind,!!info.transparent])
          }
        });
        if(pairs.length)await g.native.p.warmPipelines(pairs)
      };

      // ---- TIER 1: Auto-discovered per-op micro-probes ----
      const tier1Discovered=tier1Plan?null:{};
      const tier1Results={};
      const tier2Results={};
      const tStart=performance.now();
      let tTier1=0,tTier2=0;

      try{
      if(runTier1){
        await setTime('morning');

        function listMeshes(scene){
          const list=[];
          scene.updateMatrixWorld(true);
          scene.traverseVisible(o=>{
            if(!o.isMesh||o===g.weather?.sky||o===g.weather?.water||o===g.fireworks?.mesh)return;
            const geo=o.geometry;
            if(!geo?.attributes?.position?.count||!geo.drawRange.count)return;
            if(o.isInstancedMesh&&!o.count)return;
            const mats=Array.isArray(o.material)?o.material:[o.material];
            for(let mi=0;mi<mats.length;mi++){
              const m=mats[mi];
              if(!m||!m.visible)continue;
              const info=classify(m,geo,o);
              if(info.skip)continue;
              const matType=m.isShaderMaterial?'shader':m.isMeshStandardMaterial?'std':m.isMeshBasicMaterial?'basic':m.type;
              const colorSpace=m.map?.colorSpace||m.emissiveMap?.colorSpace||'none';
              const key=`${g.interior?'indoor':'outdoor'}|k=${info.kind}|t=${+!!info.transparent}|${matType}|${colorSpace}`;
              list.push({o,geo,m,mi,info,key,matType,colorSpace})
            }
          });
          return list
        }

        function frameMesh(o,geo,eyePos){
          const posAttr=geo.attributes.position,idx=geo.index;
          const vA=new T.Vector3(),vB=new T.Vector3(),vC=new T.Vector3();
          const e1=new T.Vector3(),e2=new T.Vector3(),nrm=new T.Vector3(),cen=new T.Vector3();
          const mat=new T.Matrix4();
          if(o.isInstancedMesh){
            let bestI=0,bestD=Infinity;
            const tmpM=new T.Matrix4(),tmpP=new T.Vector3();
            const step=Math.max(1,Math.floor(o.count/128));
            for(let i=0;i<o.count;i+=step){
              o.getMatrixAt(i,tmpM);
              tmpM.premultiply(o.matrixWorld);
              tmpP.setFromMatrixPosition(tmpM);
              const d=tmpP.distanceToSquared(eyePos);
              if(d<bestD){bestD=d;bestI=i}
            }
            o.getMatrixAt(bestI,mat);
            mat.premultiply(o.matrixWorld)
          }else{
            mat.copy(o.matrixWorld)
          }

          const totalIdx=idx?idx.count:posAttr.count;
          const startIdx=Math.max(0,geo.drawRange.start||0);
          const endIdx=Math.min(totalIdx,startIdx+(Number.isFinite(geo.drawRange.count)?geo.drawRange.count:totalIdx));
          const triCount=Math.floor(Math.max(0,endIdx-startIdx)/3);
          const stride=Math.max(1,Math.floor(triCount/256));
          let bestScore=Infinity,bestC=null,bestN=null,bestSpan=1;
          const isTerrain=o.name.startsWith('g')&&/^g-?\d+_-?\d+$/.test(o.name);
          for(let t=0;t<triCount;t+=stride){
            const base=startIdx+t*3;
            const i0=idx?idx.getX(base):base;
            const i1=idx?idx.getX(base+1):base+1;
            const i2=idx?idx.getX(base+2):base+2;
            vA.fromBufferAttribute(posAttr,i0).applyMatrix4(mat);
            vB.fromBufferAttribute(posAttr,i1).applyMatrix4(mat);
            vC.fromBufferAttribute(posAttr,i2).applyMatrix4(mat);
            e1.subVectors(vB,vA);e2.subVectors(vC,vA);
            nrm.crossVectors(e1,e2);
            const area=nrm.length();
            if(area<1e-6)continue;
            nrm.divideScalar(area);
            cen.copy(vA).add(vB).add(vC).multiplyScalar(1/3);
            // Skip terrain triangles inside the Lake Mendota / Terrace deck cutout.
            if(isTerrain&&(cen.y<.25||(cen.x>=-26&&cen.x<=146&&cen.z>=-22&&cen.z<42)))continue;
            const d=cen.distanceTo(eyePos);
            const score=d/(Math.min(Math.sqrt(area),3)+.1);
            if(score<bestScore){
              bestScore=score;bestC=cen.clone();bestN=nrm.clone();
              bestSpan=Math.max(e1.length(),e2.length(),vB.distanceTo(vC))
            }
          }
          if(!bestC)return null;
          const toEye=new T.Vector3().subVectors(eyePos,bestC);
          if(bestN.dot(toEye)<0)bestN.negate();
          const dir=bestN.clone().normalize();
          const dist=Math.max(.55,Math.min(18,bestSpan*1.35));
          const camPos=bestC.clone().addScaledVector(dir,dist);
          return {camPos:camPos.toArray(),target:bestC.toArray(),normal:dir.toArray(),dist}
        }

        function makeProxy(o,mat){
          let proxy;
          if(o.isInstancedMesh){
            proxy=new T.InstancedMesh(o.geometry,mat,o.count);
            proxy.instanceMatrix=o.instanceMatrix;
            proxy.instanceColor=o.instanceColor
          }else{
            proxy=new T.Mesh(o.geometry,mat)
          }
          proxy.name=o.name;proxy.userData=o.userData;proxy.layers.mask=o.layers.mask;
          proxy.frustumCulled=false;proxy.matrixAutoUpdate=false;
          proxy.matrix.copy(o.matrixWorld);proxy.matrixWorld.copy(o.matrixWorld);
          if(Object.hasOwn(o,'onBeforeRender'))proxy.onBeforeRender=o.onBeforeRender;
          if(Object.hasOwn(o,'onAfterRender'))proxy.onAfterRender=o.onAfterRender;
          return proxy
        }

        const pCanvas=document.createElement('canvas');
        pCanvas.width=probeSize;pCanvas.height=probeSize;
        const pCtx=pCanvas.getContext('2d',{willReadFrequently:true});
        const probeCam=new T.PerspectiveCamera(45,1,.05,4000);
        const backingGeo=new T.PlaneGeometry(80,80);
        const backingMat=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide});

        async function renderProbe(o,mat,camSpec,isIndoor,transparent,sourceScene){
          const probeScene=new T.Scene();
          probeScene.matrixWorldAutoUpdate=false;
          if(sourceScene.environment)probeScene.environment=sourceScene.environment;
          sourceScene.traverse(node=>{
            if(node.isLight){
              const lc=node.clone(false);
              lc.matrixAutoUpdate=false;
              lc.matrix.copy(node.matrixWorld);
              lc.matrixWorld.copy(node.matrixWorld);
              probeScene.add(lc)
            }
          });
          const proxy=makeProxy(o,mat);
          probeScene.add(proxy);

          probeCam.position.fromArray(camSpec.camPos);
          probeCam.up.set(0,1,0);
          if(Math.abs(camSpec.normal[1])>.95)probeCam.up.set(0,0,1);
          probeCam.lookAt(camSpec.target[0],camSpec.target[1],camSpec.target[2]);
          probeCam.updateMatrixWorld(true);
          probeCam.updateProjectionMatrix();

          // Keep g.camera synchronized so WebGPU view() writes the exact probe
          // eye position into frame.eyeTime.xyz (matching WebGL 2 cameraPosition).
          const savedPos=g.camera.position.clone();
          const savedQuat=g.camera.quaternion.clone();
          g.camera.position.copy(probeCam.position);
          g.camera.quaternion.copy(probeCam.quaternion);
          g.camera.updateMatrixWorld(true);

          if(transparent){
            const back=new T.Mesh(backingGeo,backingMat);
            if(camSpec.target[1]>-.1&&camSpec.target[1]<.15){
              // Keep lake-surface backing strictly horizontal and well below
              // wave-curled water meshes (lake.draw is disabled for probes).
              back.position.set(camSpec.target[0],camSpec.target[1]-.05,camSpec.target[2]);
              back.rotation.set(-Math.PI/2,0,0)
            }else{
              const offset=Math.min(.25,camSpec.dist*.25);
              back.position.fromArray(camSpec.target)
                .addScaledVector(new T.Vector3().fromArray(camSpec.normal),-offset);
              back.lookAt(probeCam.position)
            }
            back.updateMatrixWorld(true);
            back.matrixAutoUpdate=false;
            back.frustumCulled=false;
            probeScene.add(back)
          }

          g.optics.temporal.reset();
          g.time=12;g.weatherTick=null;

          async function snap(bgHex){
            probeScene.background=bgHex!=null?new T.Color(bgHex):null;
            g.optics.temporal.reset();
            if(g.native){
              const prevLake=transparent?g.native.p.lake.draw:null;
              if(prevLake)g.native.p.lake.draw=()=>{};
              try{
                return await gpuCapture.capture(probeSize,probeSize,()=>{
                  g.native.begin();g.native.render(probeScene,probeCam);g.native.finish()
                })
              }finally{
                if(prevLake)g.native.p.lake.draw=prevLake
              }
            }
            if(isIndoor){
              g.optics.renderInterior(probeScene,probeCam,1)
            }else{
              g.optics.render(probeScene,probeCam,12,1)
            }
            pCtx.drawImage(g.canvas,0,0,probeSize,probeSize);
            return new Uint8Array(pCtx.getImageData(0,0,probeSize,probeSize).data)
          }

          let rgba,mask=null;
          try{
            if(g.native){
              rgba=await snap(null)
            }else if(!transparent){
              const a=await snap(0x000000),b=await snap(0xff00ff);
              rgba=a;
              mask=new Uint8Array(probeSize*probeSize);
              for(let p=0;p<mask.length;p++){
                const i=p*4;
                if(Math.abs(a[i]-b[i])<=2&&Math.abs(a[i+1]-b[i+1])<=2&&Math.abs(a[i+2]-b[i+2])<=2)mask[p]=1
              }
            }else{
              rgba=await snap(0x000000);
              probeScene.remove(proxy);
              const bgOnly=await snap(0x000000);
              mask=new Uint8Array(probeSize*probeSize);
              for(let p=0;p<mask.length;p++){
                const i=p*4;
                if(Math.abs(rgba[i]-bgOnly[i])>1||Math.abs(rgba[i+1]-bgOnly[i+1])>1||Math.abs(rgba[i+2]-bgOnly[i+2])>1)mask[p]=1
              }
            }
          }finally{
            g.camera.position.copy(savedPos);
            g.camera.quaternion.copy(savedQuat);
            g.camera.updateMatrixWorld(true)
          }
          return {rgba,mask}
        }

        async function visitTier1(locType,loc){
          const where=locType==='outdoor'?loc.id:loc.label;
          const planned=tier1Plan
            ?Object.values(tier1Plan).filter(s=>s.locType===locType&&s.where===where)
            :null;
          if(planned&&!planned.length)return;

          if(locType==='outdoor'){
            await primeOutdoor(loc);
            await warmScenePipelines(g.scene);
            g.render(0,{force:true,primed:true})
          }else{
            const site=findSite(loc.slug,loc.arrival);
            if(!site)throw Error('Unknown indoor site '+loc.slug);
            const ok=await indoors.enter(site,loc.arrival?-1:loc.entry);
            if(!ok)throw Error('Failed to enter indoor site '+loc.label);
            pinClocks();
            await warmScenePipelines(g.interior.scene);
            g.render(0,{force:true})
          }
          const scene=g.interior?g.interior.scene:g.scene;
          const meshes=listMeshes(scene);

          function meshSignature(o,geo){
            if(!geo.boundingBox)geo.computeBoundingBox();
            const c=new T.Vector3();
            if(geo.boundingBox)geo.boundingBox.getCenter(c).applyMatrix4(o.matrixWorld);
            return {center:c.toArray(),verts:geo.attributes.position.count,inst:o.isInstancedMesh?o.count:1}
          }

          const prevW=g.canvas.width,prevH=g.canvas.height;
          g.renderer.setSize(probeSize,probeSize,false);
          try{
          if(!tier1Plan){
            for(let idx=0;idx<meshes.length;idx++){
              const item=meshes[idx];
              if(tier1Discovered[item.key])continue;
              const camSpec=frameMesh(item.o,item.geo,g.camera.position);
              if(!camSpec)continue;
              const {rgba,mask}=await renderProbe(item.o,item.m,camSpec,!!g.interior,!!item.info.transparent,scene);
              const cov=mask?mask.reduce((a,b)=>a+b,0):0;
              if(cov<16)continue;
              const sig=meshSignature(item.o,item.geo);
              tier1Discovered[item.key]={
                key:item.key,kind:item.info.kind,transparent:!!item.info.transparent,
                waterfront:!!item.info.waterfront,
                matType:item.matType,colorSpace:item.colorSpace,
                locType,where,meshIndex:idx,objName:item.o.name||'',matName:item.m.name||'',
                sig,camSpec,isIndoor:!!g.interior
              };
              tier1Results[item.key]={rgba:toB64(rgba),mask:toB64(mask),cov}
            }
          }else{
            for(const spec of planned){
              const candidates=meshes.filter(m=>m.key===spec.key);
              if(!candidates.length)continue;
              const named=candidates.filter(m=>m.o.name===spec.objName);
              const pool=named.length?named:candidates;
              let item=pool[0],bestDist=Infinity;
              for(const cand of pool){
                const s=meshSignature(cand.o,cand.geo);
                const d=Math.hypot(s.center[0]-spec.sig.center[0],s.center[1]-spec.sig.center[1],s.center[2]-spec.sig.center[2])
                  +(s.verts===spec.sig.verts?0:100)+(s.inst===spec.sig.inst?0:50);
                if(d<bestDist){bestDist=d;item=cand}
              }
              const {rgba}=await renderProbe(item.o,item.m,spec.camSpec,spec.isIndoor,spec.transparent,scene);
              tier1Results[spec.key]={rgba:toB64(rgba)}
            }
          }
          }finally{
            g.renderer.setSize(prevW,prevH,false)
          }
        }

        if(tier1Plan&&g.native?.p?.warmPipelines){
          const pairs=Object.values(tier1Plan)
            .filter(s=>!s.waterfront)
            .map(s=>[s.kind,!!s.transparent]);
          if(pairs.length)await g.native.p.warmPipelines(pairs)
        }
        const t1Start=performance.now();
        for(const loc of tier1Outdoor)await visitTier1('outdoor',loc);
        for(const loc of tier1Indoor)await visitTier1('indoor',loc);
        if(g.interior)indoors.leave();
        tTier1=performance.now()-t1Start
      }

      // ---- TIER 2: Full-scene canonical viewpoints ----
      if(runTier2){
        const t2Start=performance.now();
        const shotCanvas=document.createElement('canvas');
        shotCanvas.width=width;shotCanvas.height=height;
        const shotCtx=shotCanvas.getContext('2d',{willReadFrequently:true});
        g.renderer.setSize(width,height,false);
        g.camera.aspect=width/height;
        g.camera.updateProjectionMatrix();

        for(const vp of tier2Viewpoints){
          await setTime(vp.time,vp.season,vp.weather);
          let rgba,geomMask=null,skyMask=null;
          if(vp.kind==='outdoor'){
            await primeOutdoor(vp.spot);
            if(g.native){
              await warmScenePipelines(g.scene);
              rgba=await gpuCapture.capture(width,height,()=>g.render(0,{force:true,primed:true}))
            }else{
              g.render(0,{force:true,primed:true});
              shotCtx.drawImage(g.canvas,0,0,width,height);
              rgba=new Uint8Array(shotCtx.getImageData(0,0,width,height).data);
              // Extract exact opaque geometry mask and pure-sky mask (excluding
              // semi-transparent foliage fringes) by rendering without skyDome
              // over two contrasting clears.
              const sky=g.weather?.sky,prevBg=g.scene.background,prevVis=sky?.visible;
              if(sky)sky.visible=false;
              try{
                const readBg=hex=>{
                  g.scene.background=new T.Color(hex);
                  g.optics.temporal.reset();
                  g.optics.render(g.scene,g.camera,12,1);
                  shotCtx.drawImage(g.canvas,0,0,width,height);
                  return new Uint8Array(shotCtx.getImageData(0,0,width,height).data)
                };
                const bg0=readBg(0x000000),bg1=readBg(0xff00ff);
                geomMask=new Uint8Array(width*height);
                const rawSky=new Uint8Array(width*height);
                for(let p=0;p<geomMask.length;p++){
                  const i=p*4;
                  if(Math.abs(bg0[i]-bg1[i])<=2&&Math.abs(bg0[i+1]-bg1[i+1])<=2&&Math.abs(bg0[i+2]-bg1[i+2])<=2)geomMask[p]=1;
                  else if(bg0[i]<=12&&bg0[i+1]<=12&&bg0[i+2]<=12&&bg1[i]>=210&&bg1[i+1]<=45&&bg1[i+2]>=210)rawSky[p]=1
                }
                // Erode pure sky mask by 2 px so skyPsnr grades true sky & clouds
                // without 1-2 px semi-transparent tree-leaf fringe contamination.
                skyMask=new Uint8Array(width*height);
                for(let y=2;y<height-2;y++)for(let x=2;x<width-2;x++){
                  const p=y*width+x;
                  if(rawSky[p]&&rawSky[p-1]&&rawSky[p+1]&&rawSky[p-width]&&rawSky[p+width]&&
                     rawSky[p-2]&&rawSky[p+2]&&rawSky[p-2*width]&&rawSky[p+2*width])skyMask[p]=1
                }
              }finally{
                if(sky)sky.visible=prevVis;
                g.scene.background=prevBg
              }
            }
          }else{
            const site=findSite(vp.site);
            if(!site)throw Error('Unknown indoor site '+vp.site);
            const ok=await indoors.enter(site,vp.entry??0);
            if(!ok)throw Error('Failed to enter indoor site '+vp.site);
            pinClocks();
            g.optics.temporal.reset();
            if(g.native){
              await warmScenePipelines(g.interior.scene);
              rgba=await gpuCapture.capture(width,height,()=>g.render(0,{force:true}))
            }else{
              g.render(0,{force:true});
              shotCtx.drawImage(g.canvas,0,0,width,height);
              rgba=new Uint8Array(shotCtx.getImageData(0,0,width,height).data)
            }
          }
          tier2Results[vp.name]={
            width:g.canvas.width,height:g.canvas.height,
            rgba:toB64(rgba),
            ...(geomMask?{geomMask:toB64(geomMask)}:{}) ,
            ...(skyMask?{skyMask:toB64(skyMask)}:{})
          }
        }
        tTier2=performance.now()-t2Start
      }

      if(g.native)await g.native.device.queue.onSubmittedWorkDone();
      }finally{
        window.requestAnimationFrame=origRaf;
        gpuCapture?.destroy()
      }
      return {
        tier1Discovered,tier1Results,tier2Results,
        timing:{evalMs:performance.now()-tStart,tier1Ms:tTier1,tier2Ms:tTier2},
        nativeErrors:g.native?[...g.native.errors]:[],
        glError:g.renderer.getContext?.().getError?.()??0
      }
    },{
      runTier1:RUN_TIER1,runTier2:RUN_TIER2,
      tier1Outdoor:TIER1_OUTDOOR_STOPS,tier1Indoor:TIER1_INDOOR_STOPS,
      tier1Plan,tier2Viewpoints:SELECTED_TIER2_VIEWPOINTS,
      width:WIDTH,height:HEIGHT,probeSize:PROBE_SIZE,fixedDate:FIXED_DATE
    });

    assert.deepEqual(result.nativeErrors,[],`${backend} WebGPU uncaptured errors`);
    assert.equal(result.glError,0,`${backend} WebGL error`);
    assert.deepEqual(errors,[],`${backend} console/page errors`);
    return {meta,...result}
  })
}

const luma=(pixels,i)=>.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];

function lumaStats(rgba,mask=null){
  let sum=0,sumSq=0,n=0;
  for(let p=0;p<rgba.length/4;p++){
    if(mask&&!mask[p])continue;
    const i=p*4;
    const y=luma(rgba,i);
    sum+=y;sumSq+=y*y;n++
  }
  const mean=n?sum/n:0;
  const std=n?Math.sqrt(Math.max(0,sumSq/n-mean*mean)):0;
  return {mean,std,count:n}
}

// Keep the railing, bank and lily pads out of the measurement. A flat
// sky or a displaced reflection can have the right mean brightness, so
// also require local contrast and matching tree silhouettes.
function checkPond(a,b,failures){
  const mask=new Uint8Array(WIDTH*HEIGHT);
  for(let y=168;y<208;y++)mask.fill(1,y*WIDTH+144,y*WIDTH+424);
  const gpu=lumaStats(a,mask),gl=lumaStats(b,mask);
  let covariance=0;
  for(let p=0;p<mask.length;p++)if(mask[p]){
    covariance+=(luma(a,p*4)-gpu.mean)*(luma(b,p*4)-gl.mean)
  }
  const correlation=covariance/(gpu.count*gpu.std*gl.std);
  const contrast=gpu.std/gl.std;
  console.log(`Botany pond: correlation ${correlation.toFixed(3)}, contrast ratio ${contrast.toFixed(2)}`);
  if(!(gpu.std>=6&&gl.std>=6&&contrast>=.75&&contrast<=1.25&&correlation>=.85)){
    failures.push(`Botany pond: tree reflections differ (correlation ${correlation.toFixed(3)}, luma std ${gpu.std.toFixed(2)} vs ${gl.std.toFixed(2)})`)
  }
}

// Grade Terrace winter concrete flagstones (k=27), planter shrubs (k=21) and
// limestone coping (k=26) separately so bare ground or bare winter foliage on
// WebGPU cannot hide behind a matching sky/lake average.
function checkTerraceWinter(a,b,failures){
  for(const [surface,x,y,w,h] of [
    ['flagstones',180,260,180,80],['planter-shrubs',490,305,135,50],['planter-coping',420,315,70,30]
  ]){
    const mask=new Uint8Array(WIDTH*HEIGHT);
    for(let j=y;j<y+h;j++)mask.fill(1,j*WIDTH+x,j*WIDTH+x+w);
    const {mae}=comparePixels(a,b,mask);
    console.log(`Terrace winter ${surface}: MAE ${mae.toFixed(2)}/255`);
    if(mae>TIER2_BAR.outdoor.maxMae)failures.push(`Terrace winter ${surface}: MAE ${mae.toFixed(2)}/255`)
  }
}

// Grade water and the two exposed surfaces separately. A snowless
// deck can otherwise hide in a dim but well-matched night scene.
function checkWinter(a,b,failures){
  for(const [surface,x,y,w,h] of [
    ['water',144,168,280,40],['deck',480,327,70,28],['bank',357,67,103,23]
  ]){
    const mask=new Uint8Array(WIDTH*HEIGHT);
    for(let j=y;j<y+h;j++)mask.fill(1,j*WIDTH+x,j*WIDTH+x+w);
    const {mae}=comparePixels(a,b,mask);
    console.log(`Botany winter ${surface}: MAE ${mae.toFixed(2)}/255`);
    if(mae>TIER2_BAR.outdoor.maxMae)failures.push(`Botany winter ${surface}: MAE ${mae.toFixed(2)}/255`)
  }
}

function comparePixels(a,b,mask=null){
  assert.equal(a.length,b.length);
  const hist=new Uint32Array(256);
  let sse=0,sae=0,maxDiff=0,cnt=0,bR=0,bG=0,bB=0;
  for(let p=0;p<a.length/4;p++){
    if(mask&&!mask[p])continue;
    const i=p*4;cnt++;
    bR+=a[i]-b[i];bG+=a[i+1]-b[i+1];bB+=a[i+2]-b[i+2];
    for(let c=0;c<3;c++){
      const d=Math.abs(a[i+c]-b[i+c]);
      sse+=d*d;sae+=d;
      if(d>maxDiff)maxDiff=d;
      hist[d]++
    }
  }
  const channels=cnt*3;
  const mse=channels?sse/channels:0;
  const mae=channels?sae/channels:0;
  const psnr=mse===0?Infinity:10*Math.log10((255*255)/mse);
  const pct=q=>{
    const target=Math.ceil(channels*q);
    let acc=0;
    for(let v=0;v<256;v++){acc+=hist[v];if(acc>=target)return v}
    return 255
  };
  return {
    count:cnt,psnr,mae,p95:pct(.95),p99:pct(.99),maxDiff,
    bias:cnt?[bR/cnt,bG/cnt,bB/cnt]:[0,0,0]
  }
}

// Dependency-free RGBA PNG encoder for side-by-side visual proof & contact sheets.
const CRC_TABLE=(()=>{
  const t=new Uint32Array(256);
  for(let n=0;n<256;n++){
    let c=n;
    for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);
    t[n]=c>>>0
  }
  return t
})();
function crc32(buf){
  let c=0xffffffff;
  for(let i=0;i<buf.length;i++)c=CRC_TABLE[(c^buf[i])&0xff]^(c>>>8);
  return (c^0xffffffff)>>>0
}
function pngChunk(type,data){
  const len=Buffer.alloc(4);len.writeUInt32BE(data.length,0);
  const body=Buffer.concat([Buffer.from(type,'ascii'),data]);
  const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(body),0);
  return Buffer.concat([len,body,crc])
}
function encodePNG(width,height,rgba){
  const stride=width*4;
  const raw=Buffer.alloc((stride+1)*height);
  for(let y=0;y<height;y++){
    const dst=y*(stride+1);
    raw[dst]=0;
    Buffer.from(rgba.buffer,rgba.byteOffset+y*stride,stride).copy(raw,dst+1)
  }
  const ihdr=Buffer.alloc(13);
  ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);
  ihdr[8]=8;ihdr[9]=6;ihdr[10]=0;ihdr[11]=0;ihdr[12]=0;
  return Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),
    pngChunk('IHDR',ihdr),
    pngChunk('IDAT',deflateSync(raw,{level:6})),
    pngChunk('IEND',Buffer.alloc(0))
  ])
}
function heatColor(v){
  const t=Math.min(1,v/255);
  let r=0,g=0,b=0;
  if(t<.25){const k=t/.25;b=Math.round(180*k)}
  else if(t<.5){const k=(t-.25)/.25;g=Math.round(220*k);b=Math.round(180+75*k)}
  else if(t<.75){const k=(t-.5)/.25;r=Math.round(255*k);g=Math.round(220+35*k);b=Math.round(255*(1-k))}
  else{const k=(t-.75)/.25;r=255;g=Math.round(255*(1-k))}
  return [r,g,b]
}
function writeSideBySide(outPath,w,h,gpuRgba,glRgba){
  const gap=4,totalW=w*3+gap*2;
  const out=new Uint8Array(totalW*h*4);
  out.fill(255);
  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++){
      const s=(y*w+x)*4;
      const d0=(y*totalW+x)*4;
      const d1=(y*totalW+w+gap+x)*4;
      const d2=(y*totalW+(w+gap)*2+x)*4;
      out[d0]=gpuRgba[s];out[d0+1]=gpuRgba[s+1];out[d0+2]=gpuRgba[s+2];out[d0+3]=255;
      out[d1]=glRgba[s];out[d1+1]=glRgba[s+1];out[d1+2]=glRgba[s+2];out[d1+3]=255;
      const diff=Math.max(
        Math.abs(gpuRgba[s]-glRgba[s]),
        Math.abs(gpuRgba[s+1]-glRgba[s+1]),
        Math.abs(gpuRgba[s+2]-glRgba[s+2])
      );
      const [hr,hg,hb]=heatColor(Math.min(255,diff*4));
      out[d2]=hr;out[d2+1]=hg;out[d2+2]=hb;out[d2+3]=255
    }
    for(const gx of [w,w*2+gap]){
      for(let k=0;k<gap;k++){
        const p=(y*totalW+gx+k)*4;
        out[p]=32;out[p+1]=32;out[p+2]=36;out[p+3]=255
      }
    }
  }
  writeFileSync(outPath,encodePNG(totalW,h,out))
}

function writeProbeContactSheet(outPath,items,size){
  if(!items.length)return;
  const cols=4,rows=Math.ceil(items.length/cols);
  const pad=2,cellGap=6;
  const cellW=size*3+pad*2,cellH=size;
  const totalW=cols*cellW+(cols+1)*cellGap;
  const totalH=rows*cellH+(rows+1)*cellGap;
  const out=new Uint8Array(totalW*totalH*4);
  for(let i=0;i<out.length;i+=4){out[i]=22;out[i+1]=24;out[i+2]=28;out[i+3]=255}
  for(let idx=0;idx<items.length;idx++){
    const {a,b,mask}=items[idx];
    const col=idx%cols,row=Math.floor(idx/cols);
    const ox=cellGap+col*(cellW+cellGap),oy=cellGap+row*(cellH+cellGap);
    for(let y=0;y<size;y++){
      for(let x=0;x<size;x++){
        const p=y*size+x,s=p*4;
        const d0=((oy+y)*totalW+(ox+x))*4;
        const d1=((oy+y)*totalW+(ox+size+pad+x))*4;
        const d2=((oy+y)*totalW+(ox+(size+pad)*2+x))*4;
        out[d0]=a[s];out[d0+1]=a[s+1];out[d0+2]=a[s+2];out[d0+3]=255;
        out[d1]=b[s];out[d1+1]=b[s+1];out[d1+2]=b[s+2];out[d1+3]=255;
        if(mask[p]){
          const diff=Math.max(Math.abs(a[s]-b[s]),Math.abs(a[s+1]-b[s+1]),Math.abs(a[s+2]-b[s+2]));
          const [hr,hg,hb]=heatColor(Math.min(255,diff*4));
          out[d2]=hr;out[d2+1]=hg;out[d2+2]=hb;out[d2+3]=255
        }else{
          out[d2]=40;out[d2+1]=42;out[d2+2]=48;out[d2+3]=255
        }
      }
    }
  }
  writeFileSync(outPath,encodePNG(totalW,totalH,out))
}

const definedKinds=discoverDefinedKinds();
console.log(`Static discovery found ${definedKinds.length} surfaceKinds and ${INDOORS.length} registered interiors (${INDOORS.map(s=>s.slug).join(', ')})`);

const externalUrl=process.env.URL||process.env.GAME_URL;
let server=null,baseUrl=externalUrl;
if(!baseUrl){
  server=await createServer({root:ROOT,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}});
  await server.listen();
  baseUrl=server.resolvedUrls.local[0]
}
if(!baseUrl.endsWith('/'))baseUrl+='/';

try{
  const probe=await probeWebGPU(baseUrl);
  if(!probe.available){
    if(process.env.CI||process.env.REQUIRE_WEBGPU==='1'){
      throw Error(`WebGPU adapter required in CI but unavailable: ${probe.reason}`)
    }
    console.log(`Skipping renderer parity: ${probe.reason}`);
    process.exit(0)
  }
  console.log(`WebGPU adapter ready: ${probe.description} (fallback=${probe.fallback})`);

  const t0=Date.now();
  // Run WebGL 2 first so Tier 1 discovers meshes + exact foreground coverage masks,
  // then WebGPU replays the exact same Tier 1 probe plan + Tier 2 viewpoints.
  const webgl2=await runBackend(baseUrl,'webgl2',null);
  const t1=Date.now();
  const webgpu=await runBackend(baseUrl,'webgpu',webgl2.tier1Discovered);
  const t2=Date.now();
  const fmtPhase=r=>`t1=${(r.timing.tier1Ms/1000).toFixed(1)}s, t2=${(r.timing.tier2Ms/1000).toFixed(1)}s`;
  console.log(`Backends: webgl2 (${((t1-t0)/1000).toFixed(1)}s, ${fmtPhase(webgl2)}, software=${webgl2.meta.software}) vs webgpu (${((t2-t1)/1000).toFixed(1)}s, ${fmtPhase(webgpu)}, software=${webgpu.meta.software})`);

  if(process.env.OUT)mkdirSync(process.env.OUT,{recursive:true});
  const failures=[];

  // ---- Evaluate Tier 1 ----
  if(RUN_TIER1){
    const specs=Object.values(webgl2.tier1Discovered).sort((a,b)=>a.kind-b.kind||a.key.localeCompare(b.key));
    const probedKinds=new Set(specs.map(s=>s.kind));
    const uncoveredKinds=definedKinds.filter(k=>!probedKinds.has(k)&&!MODE_GATED_KINDS.has(k));
    if(uncoveredKinds.length){
      failures.push(`Tier 1 coverage gap: new/uncovered surfaceKind(s) [${uncoveredKinds.join(', ')}] neither live-probed nor listed in MODE_GATED_KINDS`)
    }

    const tier1Rows=[];
    const sheetItems=[];
    for(const spec of specs){
      const rGL=webgl2.tier1Results[spec.key];
      const rGPU=webgpu.tier1Results[spec.key];
      if(!rGPU){
        failures.push(`Tier 1 op ${spec.key} (${spec.where}) missing on WebGPU`);
        continue
      }
      const a=new Uint8Array(Buffer.from(rGPU.rgba,'base64'));
      const b=new Uint8Array(Buffer.from(rGL.rgba,'base64'));
      const mask=new Uint8Array(Buffer.from(rGL.mask,'base64'));
      const stA=lumaStats(a,mask),stB=lumaStats(b,mask);
      const m=comparePixels(a,b,mask);
      const ratio=stB.mean>1?stA.mean/stB.mean:1;
      const small=m.count<256;
      const minPsnr=small?TIER1_BAR.minSmallPsnr:TIER1_BAR.minPsnr;
      const maxMae=small?TIER1_BAR.maxSmallMae:TIER1_BAR.maxMae;
      const minRatio=small?TIER1_BAR.minSmallRatio:(stB.mean>100?TIER1_BAR.minBrightRatio:TIER1_BAR.minRatio);
      const maxRatio=small?TIER1_BAR.maxSmallRatio:(stB.mean>100?TIER1_BAR.maxBrightRatio:TIER1_BAR.maxRatio);
      sheetItems.push({key:spec.key,a,b,mask});

      tier1Rows.push({
        op:spec.key,
        where:spec.where,
        px:m.count,
        psnr:Number.isFinite(m.psnr)?`${m.psnr.toFixed(1)} dB`:'inf',
        mae:+m.mae.toFixed(1),
        p99:m.p99,
        ratio:+ratio.toFixed(2),
        luma:`${stA.mean.toFixed(0)}/${stB.mean.toFixed(0)}`
      });

      if(!Number.isFinite(stA.mean)||!Number.isFinite(stB.mean)){
        failures.push(`Tier 1 ${spec.key}: non-finite pixel statistics`)
      }
      if(stB.mean>12&&stA.mean<2){
        failures.push(`Tier 1 ${spec.key}: WebGPU black frame (luma ${stA.mean.toFixed(1)} vs WebGL2 ${stB.mean.toFixed(1)})`)
      }
      if(stA.mean>12&&stB.mean<2){
        failures.push(`Tier 1 ${spec.key}: WebGL 2 black frame (luma ${stB.mean.toFixed(1)} vs WebGPU ${stA.mean.toFixed(1)})`)
      }
      if(m.psnr<minPsnr){
        failures.push(`Tier 1 ${spec.key} (${spec.where}): PSNR ${m.psnr.toFixed(2)} dB < ${minPsnr} dB (MAE=${m.mae.toFixed(1)}, p99=${m.p99})`)
      }
      if(m.mae>maxMae){
        failures.push(`Tier 1 ${spec.key} (${spec.where}): MAE ${m.mae.toFixed(1)}/255 > ${maxMae}/255`)
      }
      if(stB.mean>20&&(ratio<minRatio||ratio>maxRatio)){
        failures.push(`Tier 1 ${spec.key} (${spec.where}): lumaRatio ${ratio.toFixed(2)} outside [${minRatio}, ${maxRatio}]`)
      }
    }

    console.log(`\n[Tier 1] Auto-discovered ${specs.length} unique shader ops across ${probedKinds.size}/${definedKinds.length} surfaceKinds (${MODE_GATED_KINDS.size} mode-gated):`);
    console.table(tier1Rows);
    if(process.env.OUT){
      writeProbeContactSheet(join(process.env.OUT,'tier1-ops-sheet.png'),sheetItems,PROBE_SIZE)
    }
  }

  // ---- Evaluate Tier 2 ----
  if(RUN_TIER2){
    const tier2Rows=[];
    for(const vp of SELECTED_TIER2_VIEWPOINTS){
      const rGPU=webgpu.tier2Results[vp.name],rGL=webgl2.tier2Results[vp.name];
      assert(rGPU&&rGL,`Missing Tier 2 capture for ${vp.name}`);
      assert.equal(rGPU.width,WIDTH,`${vp.name} WebGPU width`);
      assert.equal(rGPU.height,HEIGHT,`${vp.name} WebGPU height`);
      assert.equal(rGL.width,WIDTH,`${vp.name} WebGL 2 width`);
      assert.equal(rGL.height,HEIGHT,`${vp.name} WebGL 2 height`);
      const a=new Uint8Array(Buffer.from(rGPU.rgba,'base64'));
      const b=new Uint8Array(Buffer.from(rGL.rgba,'base64'));
      const stA=lumaStats(a),stB=lumaStats(b);
      if(stA.std<=4)failures.push(`Tier 2 ${vp.name}: WebGPU frame looks blank/flat (std=${stA.std.toFixed(2)})`);
      if(stB.std<=4)failures.push(`Tier 2 ${vp.name}: WebGL 2 frame looks blank/flat (std=${stB.std.toFixed(2)})`);
      if(vp.name==='botany-winter')checkWinter(a,b,failures);
      if(vp.name==='terrace-winter')checkTerraceWinter(a,b,failures);
      if(vp.name==='botany-pond')checkPond(a,b,failures);
      const bar=TIER2_BAR[vp.kind];
      const m=comparePixels(a,b);
      const geomMask=rGL.geomMask?new Uint8Array(Buffer.from(rGL.geomMask,'base64')):null;
      const skyMask=rGL.skyMask?new Uint8Array(Buffer.from(rGL.skyMask,'base64')):null;
      let skyCount=0;
      if(skyMask)for(let p=0;p<skyMask.length;p++)skyCount+=skyMask[p];
      const gm=geomMask?comparePixels(a,b,geomMask):null;
      const sm=skyMask&&skyCount>=512?comparePixels(a,b,skyMask):null;
      const gStA=geomMask?lumaStats(a,geomMask):null;
      const gStB=geomMask?lumaStats(b,geomMask):null;
      const gRatio=gStB&&gStB.mean>1?gStA.mean/gStB.mean:null;
      const ratio=stB.mean>1?stA.mean/stB.mean:1;
      tier2Rows.push({
        view:vp.name,
        psnr:`${Number.isFinite(m.psnr)?m.psnr.toFixed(2):'inf'} dB`,
        geomPsnr:gm?`${Number.isFinite(gm.psnr)?gm.psnr.toFixed(2):'inf'} dB`:'—',
        skyPsnr:sm?`${Number.isFinite(sm.psnr)?sm.psnr.toFixed(2):'inf'} dB`:'—',
        min:`${bar.minPsnr} dB`,
        mae:`${m.mae.toFixed(2)}/255`,
        p95:`${m.p95}/255`,
        p99:`${m.p99}/255`,
        lumaRatio:+ratio.toFixed(2),
        geomRatio:gRatio!=null?+gRatio.toFixed(2):'—',
        meanLuma:`${stA.mean.toFixed(1)} vs ${stB.mean.toFixed(1)}`
      });
      if(process.env.OUT){
        writeSideBySide(join(process.env.OUT,`${vp.name}.png`),WIDTH,HEIGHT,a,b)
      }
      if(!Number.isFinite(stA.mean)||!Number.isFinite(stB.mean)){
        failures.push(`Tier 2 ${vp.name}: non-finite pixel statistics`)
      }
      if(m.psnr<bar.minPsnr){
        failures.push(`Tier 2 ${vp.name}: PSNR ${m.psnr.toFixed(2)} dB < ${bar.minPsnr} dB (MAE=${m.mae.toFixed(2)}/255, p95=${m.p95}/255)`)
      }
      if(m.mae>bar.maxMae){
        failures.push(`Tier 2 ${vp.name}: MAE ${m.mae.toFixed(2)}/255 > ${bar.maxMae}/255`)
      }
      if(ratio<bar.minRatio||ratio>bar.maxRatio){
        failures.push(`Tier 2 ${vp.name}: lumaRatio ${ratio.toFixed(2)} outside [${bar.minRatio}, ${bar.maxRatio}]`)
      }
      if(gm&&bar.minGeomPsnr!=null&&gm.psnr<bar.minGeomPsnr){
        failures.push(`Tier 2 ${vp.name}: non-sky geomPsnr ${gm.psnr.toFixed(2)} dB < ${bar.minGeomPsnr} dB (MAE=${gm.mae.toFixed(2)}/255)`)
      }
      if(sm&&bar.minSkyPsnr!=null&&sm.psnr<bar.minSkyPsnr){
        failures.push(`Tier 2 ${vp.name}: sky/clouds skyPsnr ${sm.psnr.toFixed(2)} dB < ${bar.minSkyPsnr} dB (MAE=${sm.mae.toFixed(2)}/255)`)
      }
      if(gRatio!=null&&bar.minGeomRatio!=null&&(gRatio<bar.minGeomRatio||gRatio>bar.maxGeomRatio)){
        failures.push(`Tier 2 ${vp.name}: non-sky geomRatio ${gRatio.toFixed(2)} outside [${bar.minGeomRatio}, ${bar.maxGeomRatio}]`)
      }
    }
    const shardTag=SHARD_TOTAL>1?` [shard ${SHARD_INDEX}/${SHARD_TOTAL} of ${TIER2_VIEWPOINTS.length}]`:'';
    console.log(`\n[Tier 2] Full-scene canonical parity (${WIDTH}x${HEIGHT}) across ${SELECTED_TIER2_VIEWPOINTS.length} viewpoints${shardTag}:`);
    console.table(tier2Rows)
  }

  if(failures.length){
    throw Error('Renderer parity check failed:\n  - '+failures.join('\n  - '))
  }
  const scope=[RUN_TIER1&&'Tier 1',RUN_TIER2&&(SHARD_TOTAL>1?`Tier 2 shard ${SHARD_INDEX}/${SHARD_TOTAL}`:'Tier 2')].filter(Boolean).join(' + ');
  console.log(`\nRenderer parity passed (${scope})`)
}finally{
  await server?.close()
}
