// Visual QA on a Vite dev server. The game, camera and render passes are
// unmodified. Stop the continuous update loop between captured frames so
// a slow software renderer can inspect an entire strike sequence.
import assert from 'node:assert/strict';

const env=process.env,mobile=env.MOBILE==='1',gallery=env.FISH_GALLERY==='1';
const chase=env.FISH_RUN==='1';
const spot=env.FISH_SPOT||(chase?'pier':'here'),direct=spot==='here';
const selected=new Set((env.FISH_FRAMES||'').split(',').filter(Boolean));
const prefix=env.FISH_PREFIX||'fishing-'+(mobile?'phone':'desktop')+'-';
const want=id=>selected.size===0||selected.has(id);
const params=new URLSearchParams({
  mode:env.FISH_MODE||'walk',start:env.FISH_START||(direct?'mendota':'terrace'),
  quality:env.FISH_QUALITY||'performance',rt:env.FISH_RT||'off',
  light:env.FISH_LIGHT||'morning'
});
if(env.FISH_LINK==='1')params.set('fish','1');
env.URL=env.FISH_URL?new URL('/?'+params,env.FISH_URL).href:
  env.URL||'http://127.0.0.1:5225/?'+params;
env.OUT=env.FISH_SHOTS||env.OUT||'.angling/qa/gl';
const {launch}=await import('./screen.mjs');
const {browser,page,start,key,shot,errors}=await launch(
  Number(env.WIDTH)||(mobile?390:1024),Number(env.HEIGHT)||(mobile?844:640),mobile);
try{
  page.setDefaultTimeout(90_000);
  const manual=env.FISH_LIVE!=='1';
  if(manual)await page.evaluate(()=>{
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=callback=>{
      if(callback.name==='update'&&callback.toString().includes('lastInfo')){
        window.fishingQA=true;return 0
      }
      return raf(callback)
    }
  });
  await page.waitForFunction(()=>window.tour);
  if(env.FISH_SUMMER==='1')await page.evaluate(()=>tour.game.setPiers(true));
  await start();
  await page.waitForFunction(()=>tour.view()==='game'&&document.querySelector('#loading').hidden);
  if(manual)assert(await page.evaluate(()=>window.fishingQA));
  const hit=selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
  if(env.FISH_LINK!=='1'){
    if(mobile)await hit('#go-fishing');else await key('j')
  }else if(direct)assert(await page.evaluate(()=>tour.game.fishing.active),'starting with a fishing link');
  if(!direct){
    const name={kayak:'kayak',steps:'Lakeside Steps',pier:'Goodspeed'}[spot];
    assert(name);
    await hit('#fishing-box [data-spot]:has-text("'+name+'")')
  }
  await page.waitForSelector('#fishing-action:visible');
  const run=fn=>page.evaluate(fn);
  const frame=async(name,force=false)=>{
    if(!want(name))return;
    const stats=await page.evaluate(({manual,force})=>{
      const {game:g}=tour,owner=g.fishing,f=owner.line;
      if(manual){owner.ui.update(f,true);g.render(.083,{force})}
      const gl=g.renderer.getContext();
      let calls=0,triangles=0;
      owner.display?.scene.traverseVisible(o=>{
        if(!o.isMesh)return;
        calls++;triangles+=o.geometry.index.count/3
      });
      return {id:f.phase,quality:g.q,calls,triangles,error:gl.getError()}
    },{manual,force});
    await shot(prefix+name);
    console.log(JSON.stringify(stats));
    assert.equal(stats.error,0);assert(!errors.length,errors[0]);
    if(manual)assert(stats.calls&&stats.calls<=6&&stats.triangles<50_000)
  };
  await page.waitForFunction(()=>tour.game.fishing.active);
  await page.evaluate(id=>{
    const f=tour.game.fishing.line;
    f.random=()=>.281;
    if(id)f.select(id)
  },chase?'spoon':env.FISH_LURE||'blade');
  await frame('ready',true);
  if(!manual){
    await page.keyboard.press('Space');
    await page.waitForFunction(()=>tour.game.fishing.line.phase==='retrieve');
    await frame('live');
    await key('j');
    assert(!await run(()=>tour.game.fishing.busy))
  }else if(chase){
    // Replay a spoon retrieve at Goodspeed, including a close breach.
    // Only the random stream and button timings are fixed. The fish,
    // depth, run, size and personal best come from the simulation.
    assert.equal(spot,'pier');
    const details=await page.evaluate(seed=>{
      const {game,state}=tour,owner=game.fishing,f=owner.line;
      if(!owner.display){owner.prepare(false);owner.display.group.visible=false}
      const tick=dt=>{
        f.tick(dt,owner.fleet);owner.followFish(dt);
        owner.display.wake.update(f,game.canvas.height,game.settings.reduce)
      };
      f.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      f.press();tick(.257);f.release();
      for(let i=0;i<120&&f.phase==='flight';i++)tick(1/30);
      f.press();
      for(let i=0;i<850&&f.phase==='retrieve';i++){
        if((i+1)%93===52)f.release();
        if((i+1)%93===0)f.press();
        tick(1/30)
      }
      if(f.phase!=='strike')throw Error('Expected a strike');
      tick(.258);f.release();f.press();
      for(let i=0;i<1960&&f.phase==='fight';i++){
        if(f.tension>.75)f.release();
        else if(f.tension<.528)f.press();
        tick(1/30);
        if(f.jump>.615&&f.distance<4.9)break
      }
      return {species:f.fish?.species.id,mm:f.fish?.mm,phase:f.phase,d:f.distance,
        y:-f.depth,pitch:state.pitch}
    },Number(env.FISH_SEED||12590575));
    console.log('Close run',details);
    assert(details.y>.15&&details.phase==='fight');
    await frame('surface',true);
    await page.evaluate(({pitch,yaw})=>tour.player.turnView(yaw,pitch-tour.state.pitch),
      {pitch:Number(env.FISH_PITCH||-22),yaw:Number(env.FISH_YAW||21)});
    await frame('breach',true);
    await run(()=>{
      const {game,state,player}=tour,f=game.fishing.line;
      for(let i=0;i<1200&&['fight','lifting'].includes(f.phase);i++){
        if(f.tension>.75)f.release();
        else if(f.tension<.528)f.press();
        f.tick(1/30,game.fishing.fleet)
      }
      f.tick(.317);player.turnView(f.lane.yaw-state.yaw+7,-4-state.pitch)
    });
    assert.equal(await run(()=>tour.game.fishing.line.phase),'landed');
    await frame('trophy',true);
    if(env.FISH_PHOTO==='1'){
      await hit('#catch-photo');
      await page.waitForSelector('#net-button:visible');
      const render=async show=>{
        const result=await page.evaluate(()=>{
          const {game:g}=tour,owner=g.fishing,line=owner.line;
          const gl=g.renderer.getContext();
          g.render(0,{force:true,photo:true});
          const data=new Uint8Array(g.canvas.width*g.canvas.height*4);
          gl.readPixels(0,0,g.canvas.width,g.canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
          return {bytes:data.reduce((sum,x)=>sum+x,0),clock:line.clock,
            at:[tour.state.x,tour.state.z],error:gl.getError(),phase:line.phase,shown:owner.photoCatch}
        });
        assert.equal(result.shown,show);assert.equal(result.phase,'landed');assert.equal(result.error,0);
        await shot(prefix+(show?'portrait':'background'));
        return result
      };
      const net=await render(true);
      const save=async title=>{
        const downloading=page.waitForEvent('download');
        await hit('#camera-bar [data-do=save]');
        const file=await downloading;
        console.log(title,file.suggestedFilename());
        await file.saveAs(env.OUT+'/'+prefix+title+'.png');
        return file.suggestedFilename()
      };
      assert.match(await save('saved'),new RegExp('-'+details.mm+'mm-'));
      await hit('#net-button');
      const plain=await render(false);
      assert.notEqual(net.bytes,plain.bytes);
      assert.equal(net.clock,plain.clock);assert.deepEqual(net.at,plain.at);
      assert(!/mm-/.test(await save('clear')));
      await hit('#photo .round');
      await hit('#fishing-action');
      assert.equal(await run(()=>tour.game.fishing.line.phase),'release')
    }
    await key('j');
  }else if(gallery){
    const ids=await run(async()=>(await import('/src/fishing-catch.js')).fish.map(type=>type.id));
    for(const id of ids){
      if(!want(id))continue;
      await page.evaluate(async id=>{
        const {fish}=await import('/src/fishing-catch.js');
        const f=tour.game.fishing.line;
        const species=fish.find(v=>v.id===id);
        const mm=Math.round(species.min+.77*(species.max-species.min));
        f.phase='landed';f.age=1.63;f.clock=17.39;f.spool=.218;f.fish={mm,species,best:true}
      },id);
      await frame(id)
    }
  }else{

    await page.keyboard.down('Space');
    await run(()=>tour.game.fishing.tick(.32));await frame('power');
    await page.keyboard.up('Space');
    await run(()=>tour.game.fishing.tick(.38));await frame('flight');
    await run(()=>{
      const a=tour.game.fishing;
      for(let i=0;i<160&&a.line.phase==='flight';i++)a.tick(.05);
      a.tick(.084)
    });
    assert.equal(await run(()=>tour.game.fishing.line.phase),'retrieve');
    await frame('splash');
    await page.keyboard.down('Space');
    await run(()=>{
      const a=tour.game.fishing;
      for(let i=0;i<500&&a.line.phase==='retrieve';i++)a.tick(.065)
    });
    assert.equal(await run(()=>tour.game.fishing.line.phase),'strike');
    await frame('strike');
    await page.keyboard.up('Space');await page.keyboard.down('Space');
    assert.equal(await run(()=>tour.game.fishing.line.phase),'fight');
    await run(()=>{
      const a=tour.game.fishing;
      for(let i=0;i<108&&a.line.phase==='fight'&&a.line.tension<.779;i++)a.tick(.048)
    });
    await frame('fight');
    await page.keyboard.up('Space');
    await run(()=>{
      const a=tour.game.fishing,f=a.line;
      for(let i=0;i<2000&&f.phase==='fight';i++){
        if(f.tension>.792)f.release();
        else if(f.tension<.541)f.press();
        a.tick(.05)
      }
      a.tick(.363);a.tick(.26)
    });
    assert.equal(await run(()=>tour.game.fishing.line.phase),'lifting');
    await frame('lift');
    await run(()=>{
      const a=tour.game.fishing;
      for(let i=0;i<8&&a.line.phase==='lifting';i++)a.tick(.3)
    });
    assert.equal(await run(()=>tour.game.fishing.line.phase),'landed');
    await frame('landed');
    await hit('#fishing-action');
    await run(()=>{const a=tour.game.fishing;a.tick(.37);a.tick(.12)});
    await frame('release');
    await run(()=>{
      const a=tour.game.fishing;
      for(let i=0;i<8&&a.line.phase==='release';i++)a.tick(.21)
    });
    assert.equal(await run(()=>tour.game.fishing.line.phase),'ready');
    await key('j');assert(!await run(()=>tour.game.fishing.busy))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
