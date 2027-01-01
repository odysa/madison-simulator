// Run from the project root with CHROME pointing to Chromium. Source modules
// are served from disk, one page at a time. No game server or GPU mocks.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch({
  executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-webgpu','--enable-unsafe-swiftshader',
    '--enable-gpu','--enable-features=Vulkan,WebGPUService','--use-vulkan=swiftshader',
    '--disable-vulkan-surface','--ignore-gpu-blocklist','--use-angle=swiftshader',
    '--disable-dev-shm-usage','--disable-background-networking']
});
try{
  const page=await browser.newPage({viewport:{width:480,height:320}}),errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  page.on('console',message=>{
    if(message.type()==='error')errors.push(message.text());
    else if(message.type()==='log')console.log(message.text())
  });
  await page.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.origin!=='http://localhost:5793')return r.abort();
    if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:`
      <!doctype html><meta charset=utf-8>
      <script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js",
        "three/addons/":"/node_modules/three/examples/jsm/"}}</script>
      <style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style>`});
    if(!/^\/(src|node_modules\/three)\/[\w./-]+\.js$/.test(url.pathname))return r.abort();
    return r.fulfill({contentType:'text/javascript',path:'.'+url.pathname})
  });
  await page.goto('http://localhost:5793/');
  const report=await page.evaluate(async filter=>{
    const T=await import('three');
    const {PoolView}=await import('/src/pool-view.js'),{PoolGame}=await import('/src/pool-sim.js');
    const {BowlingView}=await import('/src/bowling-view.js'),{BowlingGame,defaults}=await import('/src/bowling-sim.js');
    const {FieldGoalView}=await import('/src/field-goal-view.js'),{FieldGoalGame}=await import('/src/field-goal-sim.js');
    const {BagsView}=await import('/src/bags-view.js'),{BagGame,aim}=await import('/src/bags-sim.js');
    const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    const format=navigator.gpu.getPreferredCanvasFormat();
    const problems=[];
    device.addEventListener('uncapturederror',e=>problems.push(e.error.message));
    const get=HTMLCanvasElement.prototype.getContext;
    let nativeMode=true;
    const calls=[];
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(type==='webgpu'||type.includes('webgl')){
        assert((type==='webgpu')===nativeMode,'unexpected context: '+type);
        calls.push(type)
      }
      return get.call(this,type,...args)
    };
    const make=()=>document.body.appendChild(document.createElement('canvas'));
    const readback=document.createElement('canvas'),ctx=readback.getContext('2d',{willReadFrequently:true});
    const snap=canvas=>{
      readback.width=canvas.width;readback.height=canvas.height;
      ctx.drawImage(canvas,0,0);
      return ctx.getImageData(0,0,canvas.width,canvas.height).data
    };
    const reset=()=>{},ui={getBoundingClientRect:()=>({top:11,left:0,width:480,height:288,bottom:299})};
    const panel={getBoundingClientRect:()=>({bottom:14})},footer={getBoundingClientRect:()=>({top:294})};
    const createWorld=(canvas,mode)=>{
      // Replace the large campus with a solid pond colour, but capture a
      // real WebGPU swap-chain texture in BagsView like the full game.
      const context=mode?canvas.getContext('webgpu'):null;
      context?.configure({device,format,alphaMode:'opaque'});
      const native=mode?{device,format,domElement:canvas,
        setSize(w,h){canvas.width=w;canvas.height=h},
        begin(){this.encoder=device.createCommandEncoder()},
        world(){this.encoder.beginRenderPass({colorAttachments:[{
          view:context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',
          clearValue:[.25,.5,.75,1]}]}).end()},
        finish(){device.queue.submit([this.encoder.finish()])}
      }:null;
      const renderer=native||new T.WebGLRenderer({canvas,alpha:false});
      const light={sun:new T.Vector3(.6,.75,.28).normalize(),u:{}};
      const sky=document.createElement('canvas');
      sky.width=sky.height=64;
      const sky2d=sky.getContext('2d');
      sky2d.fillStyle='#6a98cd';sky2d.fillRect(0,0,64,64);
      light.u.skyDome={value:new T.CanvasTexture(sky)};
      light.u.skyDome.value.wrapS=T.RepeatWrapping;
      const optics={temporal:{reset},rays:{reset},render(){renderer.setClearColor(0x4080bf);renderer.clear()}};
      return {native,renderer,canvas,light,optics,camera:{far:300},landscape:{view:{render:reset}},
        weather:{reflect:reset},dispose(){
          light.u.skyDome.value.dispose();
          if(context)context.unconfigure();else{renderer.dispose();renderer.forceContextLoss()}
        }}
    };
    const games={
      pool(game){
        const view=new PoolView(make(),game.native),sim=new PoolGame();
        const draw=opts=>view.render(sim,{aim:true,dx:1,dz:0,power:.8,preview:sim.preview(1,0),...opts});
        draw();
        const pixel=view.screen(.1,.27),q=view.point(pixel.x,pixel.y);
        assert(Math.hypot(q.x-.1,q.z-.27)<1e-6,'pool input transform');
        return {view,move(){sim.hit(1,0,1);sim.step(.07);draw({aim:false})},
          resize(){view.canvas.style.cssText='width:220px;height:350px';view.resize();draw({placing:{x:-.35,z:.2,valid:true}})}}
      },
      bowling(game){
        const view=new BowlingView(game),sim=new BowlingGame(),shot=defaults();
        view.resize(ui);view.render(sim,shot);
        assert(Number.isFinite(view.pick(240,140)),'bowling pick');
        return {view,move(){sim.roll(shot);sim.step(1.65);view.render(sim,shot)},
          resize(){view.wide=true;view.resize(ui);view.render(sim,shot,true)}}
      },
      field(game){
        const view=new FieldGoalView(game),sim=new FieldGoalGame();
        view.resize(ui);view.render(sim,false);
        assert(Number.isFinite(view.aim(210)),'field pick');
        return {view,move(){sim.launch();sim.advance(.48);view.render(sim,false)},
          resize(){sim.advance(10);sim.replayKick();sim.advance(1.2);view.resize(ui);view.render(sim,false)}}
      },
      bags(game){
        const view=new BagsView(game),sim=new BagGame('solo',38);
        view.resize(panel,footer);view.render(sim,0,false);
        assert(Number.isFinite(view.pick(235,160,false).p),'bags pick');
        return {view,move(){sim.toss(aim(.12,.5));sim.step(.64);view.render(sim,0,false)},
          resize(){sim.step(2);view.resize(panel,footer);view.render(sim,.1,false)}}
      }
    };
    const out={};
    for(const [name,play] of Object.entries(games)){
      if(filter&&!filter.split(',').includes(name))continue;
      const images=[];
      for(const mode of [true,false]){
        nativeMode=mode;
        const world=make(),game=createWorld(world,mode),start=calls.length;
        const size=[world.width,world.height];
        const {view,move,resize}=play(game),r=view.renderer,canvas=r.domElement;
        const frames=[snap(canvas)];
        move();frames.push(snap(canvas));resize();frames.push(snap(canvas));
        assert(frames[1].some((v,i)=>Math.abs(v-frames[0][i])>45),name+' static frames');
        if(mode){
          assert(JSON.stringify(calls.slice(start))==='["webgpu"]',name+' created extra contexts');
          await device.queue.onSubmittedWorkDone();
          await new Promise(resolve=>requestAnimationFrame(resolve));
          if(problems.length)throw Error(name+': '+problems.slice(0,4).join('\n'))
        }else assert(!r.getContext().getError(),name+' GL errors');
        view.dispose();
        if(mode){
          assert(!r.buffers.size&&!r.images.size&&!r.draws.size,name+' resource leak');
          if(name!=='pool')assert(!canvas.isConnected,'overlay leak');
          else assert(canvas.isConnected,'removed the dialog-owned pool canvas');
          canvas.remove();
          assert(world.width===size[0]&&world.height===size[1],name+' failed to restore campus');
          const reopened=play(game).view,next=reopened.renderer.domElement;
          assert(next!==canvas&&next.isConnected&&calls.length===start+2,name+' failed to reopen');
          const again=snap(next);
          assert(again.length===frames[0].length,name+' reopened resolution');
          let repeat=0;
          for(let i=0;i<again.length;i++)repeat+=Math.abs(again[i]-frames[0][i]);
          assert(repeat/again.length<1,name+' reopened frame differs');
          reopened.dispose();
          if(name==='pool')next.remove();
          assert(document.querySelectorAll('canvas').length===1&&world.isConnected,name+' leftover canvas');
          await device.queue.onSubmittedWorkDone()
        }else if(name==='pool')r.forceContextLoss();
        canvas.remove();game.dispose();world.remove();
        images.push(frames)
      }
      out[name]=images[0].map((pixels,j)=>{
        const ref=images[1][j];
        assert(pixels.length===ref.length,'resolution mismatch');
        let difference=0,detail=0;
        for(let i=0;i<ref.length;i+=4){
          for(let k=i;k<i+3;k++)difference+=Math.abs(pixels[k]-ref[k]);
          if(i&&Math.abs(pixels[i]-pixels[i-4])>12)detail++
        }
        assert(detail>100,name+' empty frame');
        return Math.round(100*difference/(ref.length*.75))/100
      });
      console.log(name+' mean absolute RGB errors (8-bit) '+out[name])
    }
    await device.queue.onSubmittedWorkDone();
    assert(!problems.length,problems.join('\n'));
    device.destroy();
    return out
  },process.env.ONLY||'');
  assert.deepEqual(errors,[]);
  assert(Object.keys(report).length);
  for(const [game,values] of Object.entries(report))assert(values.every(v=>v<3),game+' image mismatch '+values)
}finally{await browser.close()}
