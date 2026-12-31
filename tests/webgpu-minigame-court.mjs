// Browser A/B for The Sett, including the offscreen lane mirror, and
// both presentations of the Alumni Park bags kit. Compare raw swap chains.
// OUT=results/current node tests/webgpu-minigame-court.mjs
// COURT_SHADER=/tmp/old-minigames.js OUT=results/before node tests/webgpu-minigame-court.mjs --report-only
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launch,actorPage} from './webgpu-actor-driver.mjs';

const {COURT_SHADER,OUT}=process.env;
const browser=await launch();
try{
  const {page,errors}=await actorPage(browser,COURT_SHADER?
    {'/src/webgpu/minigames.js':readFileSync(COURT_SHADER,'utf8')}:{});
  await page.setViewportSize({width:384,height:240});
  const data=await page.evaluate(async save=>{
    const T=await import('three/webgpu'),GL=await import('three');
    const {gameMaterials}=await import('/src/webgpu/game-materials.js');
    const {BowlingView}=await import('/src/bowling-view.js');
    const {BowlingGame,defaults}=await import('/src/bowling-sim.js');
    const {BagsView}=await import('/src/bags-view.js');
    const {Kit}=await import('/src/bags-art.js');
    const {BagsCourt}=await import('/src/bags-court.js');
    const {top,BOARD}=await import('/src/bags-sim.js');
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    const width=innerWidth,height=innerHeight,stride=4*width;
    const gl=new GL.WebGLRenderer({alpha:false,antialias:false});
    const gpu=new T.WebGPURenderer({device,alpha:false,antialias:false});
    await gpu.init();
    if(!gpu.backend.isWebGPUBackend)throw Error('No WebGPU backend');
    gpu.outputColorSpace=T.LinearSRGBColorSpace;
    for(const r of [gl,gpu])r.setSize(width,height,false);
    const fallback=[];
    const translate=gameMaterials((obj,src,kind)=>fallback.push([obj.name,kind]));
    const draw=gpu.renderObject.bind(gpu);
    gpu.renderObject=(obj,scene,cam,geometry,src,...args)=>{
      const display=!!gpu.getRenderTarget()?.texture.userData.campusColor;
      draw(obj,scene,cam,geometry,src.isShaderMaterial?translate(obj,src,display):src,...args)
    };
    const rows=[],images={};
    function photo(name,bytes){
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height);
      image.data.set(bytes);ctx.putImageData(image,0,0);
      images[name+'.png']=canvas.toDataURL().split(',')[1]
    }
    const readback=device.createBuffer({size:stride*height,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    async function compare(name,render,region){
      render(gl);
      const ctx=gl.getContext(),pixels=new Uint8Array(stride*height),ref=new Uint8Array(pixels.length);
      ctx.readPixels(0,0,width,height,ctx.RGBA,ctx.UNSIGNED_BYTE,pixels);
      for(let y=0;y<height;y++)ref.set(pixels.subarray(y*stride,(y+1)*stride),(height-y-1)*stride);
      render(gpu);
      const image=gpu.getContext().getCurrentTexture();
      const encoder=device.createCommandEncoder();
      encoder.copyTextureToBuffer({texture:image},{buffer:readback,bytesPerRow:stride},[width,height]);
      device.queue.submit([encoder.finish()]);
      await readback.mapAsync(GPUMapMode.READ);
      pixels.set(new Uint8Array(readback.getMappedRange()));readback.unmap();
      if(image.format.startsWith('bgra'))for(let i=0;i<pixels.length;i+=4){
        const v=pixels[i];pixels[i]=pixels[i+2];pixels[i+2]=v
      }
      if(save){photo('webgl-'+name,ref);photo('webgpu-'+name,pixels)}
      let count=0,sum=0,big=0,squares=0,weighted=0,brightness=0,outside=0;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const offset=y*stride+x*4;
        if(region&&(x<region.left||y<region.top||x>=region.right||y>=region.bottom)){
          for(let i=offset;i<offset+3;i++)outside=Math.max(outside,Math.abs(ref[i]-pixels[i]));
          continue
        }
        for(let c=0;c<3;c++){
          const i=offset+c,d=Math.abs(ref[i]-pixels[i]);
          count++;sum+=d;squares+=d*d;big+=+(d>20);brightness+=pixels[i];
          weighted+=pixels[i]*(i%43)
        }
      }
      rows.push({name,mean:sum/count,rms:Math.sqrt(squares/count),large:big/count,brightness:brightness/count,weighted,outside})
    }

    // The aiming line moves without invalidating the mirror. Move to an
    // asymmetric viewport to expose mismatched top/bottom origins.
    const sim=new BowlingGame(),shot=defaults(),views=new Map();
    const region={left:9,top:12,right:375,bottom:213,width:366,height:201};
    for(const r of [gl,gpu]){
      const view=new BowlingView({renderer:r,software:true});
      view.resize({getBoundingClientRect:()=>region});
      views.set(r,view)
    }
    const roll=name=>compare(name,r=>views.get(r).render(sim,shot),region);
    await roll('rack');
    shot.aim=-.26;
    await roll('aim');
    for(const view of views.values())view.wide=true;
    sim.roll(defaults());sim.step(.13);
    await roll('wide');
    sim.step(1.84);
    await roll('rolling');
    sim.step(.41);
    await roll('collision');
    for(let k=0;k<480&&sim.phase==='rolling';k++)sim.step(1/60);
    sim.step(.47);
    await roll('sweep');
    for(const view of views.values())view.dispose();

    // Render a real half-shaded target. Shadow camera Y points toward
    // -Z, so a wrongly flipped comparison map lights the wrong board end.
    function court(r,walk,shade){
      const scene=new T.Scene(),cam=new T.PerspectiveCamera(33,width/height,.03,30);
      cam.position.set(.39,1.46,1.04);cam.lookAt(0,.18,-.59);
      const sun=new T.Vector3(.5,.8,.3).normalize();
      const d=new T.DepthTexture(96,96,T.UnsignedIntType);
      d.minFilter=d.magFilter=T.LinearFilter;d.compareFunction=T.LessEqualCompare;
      const shadow=new T.RenderTarget(96,96,{depthTexture:d});
      const ceiling=new T.Mesh(new T.BoxGeometry(2,.1,1.2),new T.MeshBasicMaterial());
      ceiling.position.set(0,.7,-1.2);
      const blockers=new T.Scene();blockers.add(ceiling);
      const lamp=new T.OrthographicCamera(-1,1,1,-1,.1,6);
      lamp.position.set(0,3,-.6);lamp.up.set(0,0,-1);lamp.lookAt(0,0,-.6);
      r.setRenderTarget(shadow);r.render(blockers,lamp);r.setRenderTarget(null);
      const vp=new T.Matrix4().multiplyMatrices(lamp.projectionMatrix,lamp.matrixWorldInverse);
      const light={sun,u:{shadows:{value:d},sunVP:{value:vp}}};
      let kit,display;
      if(walk){
        display=new BagsCourt({scene,light});
        display.build();
        const matrix=display.group.matrix;
        cam.applyMatrix4(matrix);
        vp.multiply(matrix.clone().invert());
        sun.transformDirection(matrix)
      }else kit=new Kit(scene,sun,shade?{campusDepth:light.u.shadows,courtVP:light.u.sunVP}:null);
      const color=new T.Color(.228,.367,.179);
      scene.background=r===gl?color.convertSRGBToLinear():color;
      return {kit,display,sun,cam,scene,dispose(){
        display?.clear();
        scene.traverse(obj=>{
          if(obj.isMesh){obj.geometry.dispose();obj.material.dispose()}
        });
        ceiling.geometry.dispose();ceiling.material.dispose();shadow.dispose()
      }}
    }

    const bags=[[-.155,.784,0,-.3],[.067,.54,1,.12],[.165,1.04,0,.32],[-.202,.326,1,-.454]]
      .map(([x,p,side,angle])=>({x,p,y:top(p)+.0205,side,angle,phase:'board'}));
    for(const [walk,shade] of [[false,false],[false,true],[true,true]]){
      const courts=new Map([gl,gpu].map(r=>[r,court(r,walk,shade)]));
      const frame=name=>compare(name,r=>{
        const {scene,cam,kit}=courts.get(r);
        kit?.update(bags);
        r.render(scene,cam)
      });
      if(walk){
        await frame('walk');
        for(const {display,cam} of courts.values()){
          const matrix=display.group.matrix;
          cam.position.set(-.39,1.46,BOARD.gap-1.04);
          cam.lookAt(0,.18,BOARD.gap+.59);
          cam.applyMatrix4(matrix)
        }
        await frame('opposite')
      }else if(shade){
        await frame('shade');
        for(const {kit,sun} of courts.values()){
          sun.set(-.92,.275,.42).normalize();kit.u.warm.value=1
        }
        await frame('dusk')
      }else{
        await frame('cloth');
        const saved=bags[1];
        bags[1]={...saved,phase:'air',p:.17,y:.4,angle:.89,age:.3,t:.8,time:.8};
        await frame('toss');
        bags[1]=saved
      }
      for(const c of courts.values())c.dispose()
    }
    // The throwing view captures a full-size plate of the grounds once,
    // then pans over it. Distinct sky, grass and asymmetric markers make
    // flipped texture coordinates and a stale crop easy to detect.
    function landscape(r){
      const dummy={reset(){},render(){},reflect(){}};
      const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,8);
      cam.position.z=1;
      const band=(x,y,w,h,rgb)=>{
        const color=new T.Color(...rgb);
        const material=new T.MeshBasicMaterial({color:r===gl?color.convertSRGBToLinear():color});
        const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
        mesh.position.set(x,y,scene.children.length*.01);
        scene.add(mesh)
      };
      band(0,.5,2,1,[.22,.56,.86]);
      band(0,-.5,2,1,[.25,.38,.091]);
      band(-.22,-.038,.232,.154,[.68,.266,.031]);
      band(.17,.082,.15,.411,[.94,.897,.749]);
      const game={software:true,renderer:r,camera:{far:200},weather:dummy,scene,
        light:{sun:new T.Vector3(.5,.8,.3).normalize()},
        landscape:{view:dummy},optics:{temporal:dummy,rays:dummy,render:()=>r.render(scene,cam)}};
      const view=new BagsView(game);
      const bounds={getBoundingClientRect:()=>({bottom:21,top:height-39})};
      view.resize(bounds,bounds);
      // Keep the authored plate dimensions and target camera. Use the
      // common test resolution for the readback of the layered result.
      r.setSize(width,height,false);
      scene.children.forEach(mesh=>{mesh.material.dispose();mesh.geometry.dispose()});
      return view
    }
    const platforms=new Map([gl,gpu].map(r=>[r,landscape(r)]));
    await compare('plate',r=>platforms.get(r).render({bags},0,true));
    const flying={...bags[1],phase:'air',p:-.37,y:1.01,angle:.89,age:.3,t:.8,time:.42};
    await compare('follow',r=>platforms.get(r).render({bags:[...bags,flying]},.15,false));
    for(const view of platforms.values())view.dispose();

    const validation=(await device.popErrorScope())?.message;
    readback.destroy();gl.dispose();gpu.dispose();
    return {width,height,rows,images,validation,fallback}
  },!!OUT);
  const {images,...report}=data;
  if(OUT){
    mkdirSync(OUT,{recursive:true});
    for(const [name,image] of Object.entries(images))writeFileSync(join(OUT,name),Buffer.from(image,'base64'));
    writeFileSync(join(OUT,'court.json'),JSON.stringify({...report,browser:browser.version(),errors},null,2)+'\n')
  }
  console.table(report.rows);
  assert.deepEqual(errors,[]);assert.equal(report.validation,undefined);
  if(!process.argv.includes('--report-only')){
    assert.deepEqual(report.fallback,[]);
    assert.equal(new Set(report.rows.map(row=>row.weighted)).size,report.rows.length);
    for(const row of report.rows){
      assert.ok(row.brightness>20&&row.brightness<238,row.name+' non-empty');
      assert.ok(row.outside<=1,row.name+' clear color');
      assert.ok(row.mean<1&&row.rms<7&&row.large<.01,row.name+' WebGL parity')
    }
  }
}finally{await browser.close()}
