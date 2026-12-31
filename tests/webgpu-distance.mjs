// Compare the real horizon and weather GLSL with the game's material
// translator. The same camera, seed buffer, synthetic atlases and lighting
// are used on both sides before presentation, AO, TAA or upscaling.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';

const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))});
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>`,
      contentType:'text/html'});
    if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async()=>{
    const GL=await import('three'),T=await import('three/webgpu');
    const {gameMaterials}=await import('/src/webgpu/game-materials.js');
    const {buildHorizon}=await import('/src/horizon.js');
    const {Precipitation}=await import('/src/precipitation.js');
    const {conditions}=await import('/src/climate.js');
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    const shader=device.createShaderModule.bind(device),dropCalls=[];
    device.createShaderModule=descriptor=>{
      if(/fn fallingVertex\s*\(/.test(descriptor.code))
        dropCalls.push((descriptor.code.match(/fallingVertex\s*\(/g)??[]).length-1);
      return shader(descriptor)
    };
    const gl=new GL.WebGLRenderer({alpha:true,premultipliedAlpha:false});
    const gpu=new T.WebGPURenderer({device,alpha:true});
    await gpu.init();
    const width=192,height=96;
    const targetGL=new GL.WebGLRenderTarget(width,height),targetGPU=new T.RenderTarget(width,height);
    gl.setRenderTarget(targetGL);gpu.setRenderTarget(targetGPU);
    gl.setClearColor(0,95/255);gpu.setClearColor(0,95/255);
    const results={};
    const convert=gameMaterials(),scene=new T.Scene();
    const actual=new Uint8Array(width*height*4);
    async function compare(name,mesh,camera,weather=false){
      scene.clear();scene.add(mesh);
      const source=mesh.material;
      source.uniformsNeedUpdate=true;
      camera.coordinateSystem=GL.WebGLCoordinateSystem;
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      gl.render(scene,camera);
      gl.readRenderTargetPixels(targetGL,0,0,width,height,actual);
      mesh.material=convert(mesh,source);
      camera.coordinateSystem=T.WebGPUCoordinateSystem;
      camera.updateProjectionMatrix();
      gpu.render(scene,camera);
      mesh.material=source;
      const pixels=await gpu.readRenderTargetPixelsAsync(targetGPU,0,0,width,height);
      let ink=0,peak=0,total=0,preserved=true,significant=0,samples=0;
      const strips=Array(9).fill(0);
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const i=(y*width+x)*4,j=((height-1-y)*width+x)*4;
        if(weather&&(pixels[j+3]!==95||actual[i+3]!==95))preserved=false;
        const active=actual[i]+actual[i+1]+actual[i+2]>1;
        if(active){ink++;strips[Math.floor(x*9/width)]++}
        if(!active&&pixels[j]+pixels[j+1]+pixels[j+2]<=1)continue;
        let delta=0;
        for(let k=0;k<4;k++)delta=Math.max(delta,Math.abs(actual[i+k]-pixels[j+k]));
        peak=Math.max(peak,delta);
        total+=delta;samples++;
        if(delta>2)significant++
      }
      results[name]={ink,peak,mean:+(total/Math.max(1,samples)).toFixed(5),significant,
        ...(weather?{preserved}:{strips})}
    }
    const image=(data,w=1,h=1)=>{
      const map=new T.DataTexture(new Uint8Array(data),w,h);
      map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;return map
    };
    const trees=image([75,132,60,255, 189,72,32,255, 66,128,49,0, 205,149,42,192],2,2);
    const palette=new T.DataArrayTexture(new Uint8Array(4*38).fill(158),1,1,38);
    palette.minFilter=palette.magFilter=T.LinearFilter;
    palette.needsUpdate=true;
    const u={
      palette,sun:new T.Vector3(.26,.62,.72).normalize(),highQuality:2,time:0,
      lampMap:image([126,103,148,6]),lampRect:new T.Vector4(0,0,.5,.5),
      beamAt:Array.from({length:6},()=>new T.Vector4(0,0,0,0)),
      beamTo:Array.from({length:6},()=>new T.Vector3(0,0,-1)),
      foliageYear:new T.Vector4(0,0,0,0),climate:new T.Vector4(0,0,0,0),
      keyLight:new T.Vector4(0,0,0,0),dusk:new T.Vector4(0,0,0,0)
    };
    const light={u:Object.fromEntries(Object.entries(u).map(([k,value])=>[k,{value}])),
      plants:{uniforms:{trees:{value:null}}}};
    // The real horizon shader uses 'normal' as an unnormalized channel
    // for LOD bounds or tree billboard data. 'blockN' is a signed byte.
    const positions=[],tints=[],normals=[],faces=[],uvs=[],tiles=[],indices=[];
    for(let id=0;id<9;id++){
      const i=tiles.length;
      for(const [s,t] of [[0,0],[1,0],[1,1],[0,1]]){
        positions.push(-96+id-4+(id===2?0:(s-.5)*.887),.68+t*5.12,-.23);
        normals.push(...(id===2?[.444,1,0]:id>2?[-128,2,-128]:[0,0,0]));
        faces.push(id%2?0:-127,0,id%2?127:0);
        tints.push(.58,.465,.307);
        uvs.push(id===2?s:s*(3.48+.53*id)-1.24,id===2?t:t*(id===8?62.35:5.49)+.149);
        tiles.push(id)
      }
      indices.push(i,i+1,i+2,i,i+2,i+3)
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('blockN',new T.Int8BufferAttribute(faces,3,true));
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    g.setAttribute('tint',new T.Float32BufferAttribute(tints,3));
    g.setAttribute('tile',new T.Float32BufferAttribute(tiles,1));
    g.setIndex(indices);
    const skyline=buildHorizon({backdrop:true,bounds:[-800,-200,800,200]},light,g);
    const horizon=new T.OrthographicCamera(-4.5,4.5,3.5,-3.5,.1,5000);
    const far=async(name,d,q,mirror=false)=>{
      light.u.highQuality.value=q;
      horizon.position.set(-96,mirror?-3.2:3.2,d);
      horizon.lookAt(-96,3.2,0);
      await compare(name,skyline,horizon)
    };
    await far('noAtlas',1357,2);
    light.plants.uniforms.trees.value=trees;
    await far('clear',1357,2);
    u.foliageYear.y=.003;
    await far('earlySpring',1357,2);
    u.foliageYear.y=0;
    await far('terrainNear',121,0);
    await far('billboardSwap',353,0);
    await far('buildingSwap',801,1);
    await far('mirror',1357,2,true);
    u.foliageYear.set(0,1,.82,0);
    await far('spring',1357,2);
    u.foliageYear.set(1,0,0,0);u.climate.set(.8,.12,1,.1);u.keyLight.set(.74,0,.92,.0006);
    await far('winter',1091,1);
    u.foliageYear.set(0,0,0,0);u.climate.set(.1,0,0,0);
    u.keyLight.set(.1,0,0,.00004);u.sun.set(.78,.234,.57).normalize();u.dusk.set(.596,-.803,.57,0);
    await far('sunset',1700,1);
    u.climate.set(.47,1,0,.65);u.keyLight.set(1,1,1,.00003);
    await far('windows',1280,2);
    u.dusk.set(0,0,0,0);u.climate.set(.35,1,0,1);
    const wet=new Precipitation(new T.Scene(),light);
    const seed=wet.geometry.attributes.seed;
    // Deterministic rain/snow volume, with a dense near strip to test
    // streak widths and the per-vertex clip as droplets cross lake level.
    let state=72;
    const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<seed.count;i++){
      if(i<72)seed.setXYZW(i,.5+((i%12)-5.5)*.17/26,.5+(1.54+(Math.floor(i/12)-2.5)*.213)/15,
        .5-(2.3+.34*random())/26,random());
      else if(i<90)seed.setXYZW(i,.5+(i-81)*.09/26,.5+.08/15,.5-1.72/26,.6);
      else seed.setXYZW(i,random(),random(),random(),random())
    }
    const camera=new T.PerspectiveCamera(29,2,.05,60);
    const drops=async(name,snow,x,y,z,time,q=2)=>{
      wet.update(snow?'snow':'rain',q);
      camera.position.set(x,y,z);
      light.u.highQuality.value=q;light.u.time.value=time;
      u.beamAt[0].set(x,y,z,1.3);
      await compare(name,wet.mesh,camera,true)
    };
    await drops('rain',false,0,1.54,0,0);
    await drops('snow',true,0,1.54,0,0);
    await drops('rainUnder',false,0,-1.6,0,0);
    await drops('snowUnder',true,0,-1.6,0,0);
    u.climate.set(.76,0,0,1);
    await drops('lakeLevel',false,0,.12,0,0);
    await drops('rainShift',false,.21,.12,-.63,3.16);
    await drops('snowWind',true,-226,21.7,198,345.315);
    await drops('rainWind',false,-697,4,-100.7,61.75,1);
    await drops('rainNear',false,0,1.54,0,0,0);
    // Exercise the same uniforms as Light.setScene, without changing
    // feature flags. Include all six beams, camera roll, jitter and a
    // long-running session (the volume wraps in world units each frame).
    const date=new Date('2026-10-15T12:00:00Z');
    for(const [name,season,weather,time,q,x,y,z,yaw,pitch,seconds] of [
      ['stateNight','winter','snow','night',2,324.8,13.2,241.8,81,-2,1841.25],
      ['mendotaDusk','spring','rain','sunset',1,147.8,1.2,-36.8,245,-4,7302.2],
      ['bascomNight','fall','rain','night',0,-226,26.2,198,278,5,1381.6],
      ['lakeshoreDawn','winter','snow','sunrise',2,-697,4,-100.7,289,-2,31.16]
    ]){
      const c=conditions({season,weather,time},date);
      u.climate.set(c.cloud,c.night,c.snow,c.wet);
      u.keyLight.set(1-c.power,+c.moonlit,c.moonlit?1:c.cloud,c.fog);
      u.lampRect.set(x-10,z-10,.05,.05);
      camera.fov=62;
      camera.setViewOffset(width,height,.35,-.15,width,height);
      camera.rotation.set(pitch*Math.PI/180,-yaw*Math.PI/180,.073,'YXZ');
      for(let i=0;i<6;i++){
        u.beamAt[i].set(x+.42*i,y-.81,z-.39*i,1.05);
        u.beamTo[i].set(.09*i,-.04,-1).normalize().applyQuaternion(camera.quaternion)
      }
      await drops(name,c.falling==='snow',x,y,z,seconds,q)
    }
    const validation=await device.popErrorScope();
    return {results,dropCalls,validation:validation?.message,glError:gl.getContext().getError()}
  });
  if(process.argv.includes('--verbose'))console.log(values.results);
  assert.deepEqual(errors,[]);
  assert.equal(values.glError,0);
  assert.equal(values.validation,undefined);
  assert.ok(values.dropCalls.length&&values.dropCalls.every(n=>n===1),JSON.stringify(values.dropCalls));
  const r=values.results;
  assert.equal(r.noAtlas.strips[2],0);
  assert.ok(r.clear.strips.every(n=>n>250));
  assert.equal(r.terrainNear.ink,0);
  assert.ok(r.billboardSwap.strips[2]>0&&r.billboardSwap.strips[3]===0);
  assert.ok(r.buildingSwap.ink>r.billboardSwap.ink);
  assert.equal(r.rainUnder.ink+r.snowUnder.ink,0);
  assert.ok(r.rain.ink>40&&r.snow.ink>40);
  for(const [key,t] of Object.entries(r)){
    if('preserved' in t){
      assert.ok(t.preserved,key+' changed AO weight');
      if(!key.endsWith('Under'))assert.ok(t.ink>8,key+' empty')
    }
    assert.ok(t.mean<=1&&t.significant<=Math.max(1,t.ink*.002),key+' '+JSON.stringify(t))
  }
  const frames=Object.values(r);
  console.log('Horizon and precipitation',frames.length,'frames,',frames.reduce((a,s)=>a+s.ink,0),
    'lit pixels, worst frame mean',Math.max(...frames.map(s=>s.mean)))
}finally{await browser.close()}
