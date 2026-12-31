// End-to-end interaction in the actual Vite game. Optional TOUCH=1 uses
// an emulated handset. OUT selects the directory for review images.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
url.searchParams.set('mode','sail');url.searchParams.set('start','terrace');
if(!url.searchParams.has('quality'))url.searchParams.set('quality','performance');
if(!url.searchParams.has('rt'))url.searchParams.set('rt','off');
process.env.URL=url.href;
const {launch}=await import('./screen.mjs');
const touch=process.env.TOUCH==='1',out=process.env.OUT||'../scratch';
const width=Number(process.env.WIDTH)||(touch?390:1280),height=Number(process.env.HEIGHT)||(touch?844:760);
const {browser,page,shot,errors,key}=await launch(width,height,touch);
const tag=process.env.TAG||(touch?'sail-touch-':'sail-');
const click=selector=>touch?page.locator(selector).first().tap():page.locator(selector).first().click();
const action=id=>click('#hud [data-sail="'+id+'"]');
const info=()=>page.evaluate(()=>{
  const {player:p,state:s,game:g,guide}=tour,r=p.sail;
  return {mode:s.mode,x:s.x,z:s.z,yaw:s.yaw,speed:s.speed,auto:r.auto,started:r.engaged,
    chase:r.chase,angle:r.sheet*180/Math.PI,look:r.look,crew:r.crew,tack:!!r.hold?.direction,
    depth:r.depth,board:r.board,visible:g.sailboat?.root.visible,view:tour.view(),guide:guide.active,
    dock:!document.querySelector('[data-sail=dock]').hidden}
});
const tick=seconds=>page.evaluate(t=>{
  const {game:g,player:p,guide}=tour;
  while(t>1e-6){
    const h=Math.min(t,.046);
    if(guide.active)guide.tick(h);else p.tick(h);
    g.time+=h;
    if(g.state.mode==='sail'&&g.sailWake)g.sailWake.update(g.weather.wake,g.state,g.time);
    t-=h
  }
},seconds);
const frame=()=>page.evaluate(()=>{tour.game.force=true;window.paintFrame()});
const held=async(input,seconds)=>{
  await page.keyboard.down(input);
  await tick(seconds);
  await page.keyboard.up(input)
};
try{
  page.setDefaultTimeout(120000);
  assert.equal(await page.getAttribute('#title [data-do=sail]','aria-pressed'),'true');
  // Pause only the named animation loop. Drive the real app's update
  // function for deterministic screenshots even on a software renderer.
  await page.evaluate(()=>{
    const next=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=callback=>{
      if(callback.name==='update'){window.paintFrame=callback;return -1}
      return next(callback)
    };
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async writeText(link){window.copiedLocation=link}
    }})
  });
  await click('#play');
  await page.waitForSelector('#hud:visible');
  await page.waitForSelector('#loading',{state:'hidden'});
  const first=await info();
  console.log('At the landing',first);
  assert(first.mode==='sail'&&first.dock&&!first.started&&first.auto&&first.visible&&first.depth<.36);
  await shot(tag+'launch');
  if(touch){
    await action('go');
    assert((await info()).started);
    // Hold one finger on the analogue stick and move it right. This
    // exercises touch-action, pointer capture and release on the real pad.
    const pad=await page.locator('#stick').boundingBox();
    const device=await page.context().newCDPSession(page);
    const drag=(type,u)=>device.send('Input.dispatchTouchEvent',{type,touchPoints:u==null?[]:
      [{x:pad.x+u*pad.width,y:pad.y+.48*pad.height,id:1}]});
    await drag('touchStart',.5);await drag('touchMove',.84);
    await tick(.52);await drag('touchEnd');await device.detach();
    const turn=await info();
    assert(turn.yaw>first.yaw+5);
    await page.touchscreen.tap(.49*width,.51*height);
    assert(await page.evaluate(()=>!!tour.player.goal));
    await action('tack');assert((await info()).tack);
    const slider=await page.locator('#sail-sheet').boundingBox();
    await page.touchscreen.tap(slider.x+.81*slider.width,slider.y+.5*slider.height);
    const eased=await info();assert(!eased.auto&&eased.angle>49);
    await action('auto');assert((await info()).auto);
    await tick(6);
    await action('view');await frame();
    assert((await info()).chase);
    await shot(tag+'chase');
    await action('go');assert(!(await info()).started)
  }else{
    await held('w',.12);await tick(12);
    await frame();
    const run=await info();
    console.log('On the first reach',run);
    assert(run.started&&run.speed>1.64&&run.board>.84&&run.z<first.z-15);
    await shot(tag+'underway');
    await key('c');await frame();
    assert((await info()).chase);
    await shot(tag+'chase');
    await key('t');
    assert((await info()).tack);
    await tick(7);const other=await info();
    assert(run.crew*other.crew<-.45&&!other.tack);
    await held('x',.56);
    const ease=await info();
    await held('z',.4);
    assert(!ease.auto&&(await info()).angle<ease.angle-8);
    await key('r');assert((await info()).auto);
    await held('Space',.12);await tick(3.5);
    assert(!(await info()).started&&(await info()).speed<.026);
    await key('c');
    const before=await info();
    await page.mouse.move(.58*width,.5*height);
    await page.mouse.down();await page.mouse.move(.48*width,.51*height,{steps:7});await page.mouse.up();
    const after=await info();
    assert(Math.abs(after.look-before.look)>2&&Math.abs(after.yaw-before.yaw)<.001);
    await key('p');assert.equal((await info()).view,'photo');
    await key('c');assert((await info()).chase);
    await page.mouse.move(.47*width,.48*height);
    await page.mouse.wheel(0,-461);
    await page.waitForFunction(()=>Number(document.querySelector('#zoom').value)>1.9);
    await page.mouse.down();await page.mouse.move(.47*width,.665*height,{steps:9});await page.mouse.up();
    await page.evaluate(()=>{
      const {game:g,state:s,player:p}=tour;
      if(!(p.sail.orbitPitch-s.pitch>6))throw Error('Photo tilt did not release the orbit');
      g.render(0,{force:true,photo:true,zoom:Number(document.querySelector('#zoom').value)})
    });
    await shot(tag+'photo');
    await key('p');await key('c');
    // Check the same route button, sharing and keyboard follow command
    // exposed to a user. Clipboard writes stay in this isolated page.
    await key('m');
    assert.equal((await info()).view,'map');
    const plan=await page.evaluate(async()=>{
      const a=tour.atlas,p=a.pins.find(r=>r.place.id==='picnic').place;
      a.choose(p);
      await a.copyLink();
      return {url:window.copiedLocation,count:a.previewRoute?.path?.length,
        disabled:a.action('route').disabled,landing:a.previewRoute?.water?.x}
    });
    assert(new URL(plan.url).searchParams.get('mode')==='sail');
    assert(!plan.disabled&&plan.count>1&&Number.isFinite(plan.landing));
    await shot(tag+'route');
    await click('[data-action=route]');
    await key('g');assert((await info()).guide);
    await tick(5);
    assert((await info()).guide);
    await held('d',.2);assert(!(await info()).guide);
    // Resume from the manually adjusted heading. Advance to within one
    // normal update of arrival, then let the app itself finish the trip.
    if(!process.env.SHORT){
      await key('g');assert((await info()).guide);
      const crossing=await page.evaluate(()=>{
        const {game:g,state,guide,atlas}=tour;
        const to=guide.arrival;
        let elapsed=0,meters=0;
        while(guide.active&&elapsed<3400){
          const last=guide.index===guide.legs.length&&guide.rotation;
          const remain=last?last.duration-guide.time:1;
          if(remain<.18)break;
          const dt=Math.min(.374,remain-.092);
          meters+=guide.tick(dt);
          elapsed+=dt;g.time+=dt;
          atlas.follow(state)
        }
        return {to,elapsed,meters}
      });
      await page.waitForTimeout(410);
      await frame();
      const arrived=await info();
      assert(crossing.meters>1500&&arrived.dock&&!arrived.started&&!arrived.guide);
      assert(Math.hypot(arrived.x-crossing.to.x,arrived.z-crossing.to.z)<.02);
      assert(await page.locator('#nav').isHidden());
      console.log('Reached Picnic Point',crossing);
      await shot(tag+'picnic')
    }
    await key('m');
    if(!process.env.SHORT){
      // Seven metres short of this berth is already inside the landmark
      // radius. Verify the user can still set a route for those last metres.
      const berth=await page.evaluate(()=>{
        const {atlas:a,state:s,game:g}=tour,p=a.pins.find(r=>r.place.id==='picnic').place;
        a.choose(p);
        const landed=a.action('route').disabled;
        g.relocate({x:p.x+19.5,z:p.z,yaw:265,pitch:-8});
        a.choose(p);
        return {landed,enabled:!a.action('route').disabled,distance:a.previewRoute.distance}
      });
      assert(berth.landed&&berth.enabled&&berth.distance>5&&berth.distance<9)
    }
    await key('Escape')
  }
  // Exactly the same landing and key transitions are available from
  // both form factors. Avoid additional GPU work for mode-only checks.
  await page.evaluate(initial=>{
    const {player:p,state:s,game,atlas}=tour;
    s.target=null;atlas.routeTo(null,s);
    if(p.sail.chase)p.sail.camera();
    game.relocate({...initial,pitch:-8});
    game.force=true
  },first);
  await page.waitForTimeout(100);
  await frame();
  assert((await info()).dock);
  await action('dock');
  assert.equal((await info()).mode,'walk');
  await frame();assert(!(await info()).visible);
  if(touch){
    await click('#hud [data-do=sail]');
    assert.equal((await info()).mode,'sail')
  }else{
    await key('4');assert.equal((await info()).mode,'kayak');
    await key('b');assert.equal((await info()).mode,'sail');
    await key('b');assert.equal((await info()).mode,'walk');
    await key('5');assert.equal((await info()).mode,'sail')
  }
  await frame();
  const last=await info();
  assert(last.visible&&last.dock&&!last.started);
  const pixels=await page.evaluate(()=>{
    const g=tour.game;
    // Exercise a rapid transition with a cockpit overlay still fading.
    g.kayak.raising=.91;g.recumbent.raising=.62;g.bike.raising=.11;
    g.render(0,{force:true});
    if(g.kayak.raising||g.bike.raising||g.recumbent.raising)throw Error('Old cockpit remained visible over the dinghy');
    if(g.renderer.getContext().getError())throw Error('WebGL error on return to sail');
    return g.canvas.toDataURL('image/jpeg',.96).split(',')[1]
  });
  assert(pixels.length>10000);
  writeFileSync(out+'/'+tag+'return.jpg',Buffer.from(pixels,'base64'));
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('Live controls, safe return and visible rig passed',last)
}finally{await browser.close()}
