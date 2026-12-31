// Playwright on a room-enabled development server.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
import {atChair} from './indoor-seats.mjs';
const {MOBILE,WIDTH,HEIGHT,TAG,INDOOR_QUALITY,INDOOR_LIGHT}=process.env;
const phone=MOBILE==='1',tag=TAG||'indoor-';
const college=process.env.INSIDE==='college';
const armory=process.env.INSIDE==='redgym';
const counterNames=armory?[]:college?['open-book']:['rathskeller','stiftskeller','lakeview-lounge'];
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
url.searchParams.set('quality',INDOOR_QUALITY||'performance');
url.searchParams.set('rt','off');url.searchParams.set('light',INDOOR_LIGHT||'morning');
url.searchParams.set('start',armory?'uw-343':counterNames[0]);url.searchParams.set('mode','walk');
if(process.env.DIRECT)url.searchParams.set('inside',armory?'redgym':college?'college':'union');
process.env.URL=url.href;
const {browser,page,errors,key,shot}=await launch(Number(WIDTH)||(phone?390:1190),Number(HEIGHT)||(phone?844:720),phone);
const wait=fn=>page.waitForFunction(fn,null,{timeout:95000});
const hit=q=>phone?page.locator(q).first().tap():page.locator(q).first().click();
const door=()=>phone?hit('#door'):key('Enter');
const inside=armory?
  ()=>tour.view()==='game'&&tour.game.interior?.id===3:
  college?
  ()=>tour.view()==='game'&&tour.game.interior?.id===2:
  ()=>tour.view()==='game'&&tour.game.interior?.id===1;
const show=async name=>{
  const data=await page.evaluate(()=>{
    const {game:g,indoors:i,player:p,state:s,counters:c}=tour;
    return {name:g.interior?.name,spot:[s.x,s.z,s.foot],area:document.getElementById('area').textContent,
      entry:i.door()?.i,eye:p.eye,mode:s.mode,counter:c.here?.id,
      calls:g.renderer.info.render.calls,tris:g.renderer.info.render.triangles,
      err:g.renderer.getContext().getError()}
  });
  console.log(name,JSON.stringify(data));
  assert.equal(data.err,0);assert.deepEqual(errors,[]);
  if((data.name||process.env.DOORS)&&!process.env.NO_SHOTS)await shot(tag+name);
  return data
};
try{
  await wait(()=>window.tour||document.querySelector('#panel[data-name=error]'));
  await hit('#play');
  await wait(()=>tour.view()==='game'&&document.querySelector('#loading').hidden);
  if(!process.env.DIRECT){
    const ext=await show('outside');
    assert.equal(ext.counter,counterNames[0]);assert.equal(ext.entry,0);
    if(process.env.RECOVERY){
      const recovered=await page.evaluate(async()=>{
        const {state:s,player:p,game:g,enter,indoors}=tour,d=indoors.door(),draw=g.render;
        let failed=false;
        const goal=s.target={x:39,z:34,name:'Meet the group'};
        const before=[s.x,s.z,p.eye,s.foot,s.mode];
        g.render=function(...args){
          if(g.interior){failed=true;throw Error('Simulated first-frame interruption')}
          draw.apply(g,args)
        };
        try{
          const ok=await enter(d.site,d.i);
          return failed&&!ok&&!p.inside&&!g.interior&&!document.querySelector('#hud').classList.contains('inside')&&
            tour.view()==='game'&&s.target===goal&&[s.x,s.z,p.eye,s.foot,s.mode].every((n,i)=>n===before[i])
        }finally{g.render=draw}
      });
      assert(recovered);console.log('First-frame failure kept the route and world position.')
    }
    await door()
  }
  await wait(inside);
  const r=await show('hall');
  assert(Math.abs(r.eye-(armory?4.51:college?11.12:5.91))<.04&&r.mode==='walk'&&r.calls<65);
  await key('2');assert.equal(await page.evaluate(()=>tour.state.mode),'walk');
  await page.keyboard.down('w');
  await wait(()=>tour.player.speed>.1);
  await page.keyboard.up('w');
  assert(await page.evaluate(()=>tour.state.foot===tour.game.interior.floor));
  await key('p');await key('l');
  await wait(()=>tour.view()==='photo'&&!!tour.game.focus);
  await wait(()=>{
    const {camera, optics}=tour.game,plane=optics.u.plane.value,p=camera.projectionMatrix.elements;
    return Math.abs(plane.x*p[0]-1)<1e-5&&Math.abs(plane.y*p[5]-1)<1e-5
  });
  await show('lens');
  await key('Escape');
  for(const [i,name] of counterNames.entries()){
    await page.evaluate(i=>{
      const {game:g,player:p}=tour,r=g.interior;
      p.enter(r,r.counters[i]);g.force=true
    },i);
    await page.waitForFunction(name=>tour.counters.near?.id===name,name);
    await show(name);
    if(phone)await hit('.market-visit');else await key('o');
    await wait(()=>tour.counters.open);
    assert.equal(await page.evaluate(()=>tour.counters.place.id),name);
    await key('Escape');await wait(inside)
  }
  if(armory){
    const path=await page.evaluate(async()=>{
      const {game:g,player:p,state:s}=tour,r=g.interior;
      const {roomPoint}=await import('/src/redgym-plan.js');
      p.enter(r,r.spawn);
      let steps=0;
      for(const [a,b] of [[-5.712,-5.59],[6.606,-5.59],[6.606,-2.393],[-1.714,-2.393],[-1.714,-9.7],[0,-14.53],[0,-19.46],[4.853,-19.46]]){
        const {x,z}=roomPoint(a,b);
        p.stop();s.yaw=Math.atan2(x-s.x,s.z-z)*180/Math.PI;
        p.keys.add('KeyW');
        while(Math.hypot(x-s.x,z-s.z)>.04&&steps++<3000)p.tick(1/48)
      }
      p.stop();s.yaw=45;s.pitch=-4;g.force=true;
      return [steps,s.foot]
    });
    assert(path[0]<3000&&path[1]===7.6);
    await wait(()=>document.getElementById('area').textContent==='MSC Lounge');
    await show('upstairs')
  }
  const seat=await atChair(page,armory?9:college?110:125);
  if(phone)await hit('#chair');else await key('x');
  await wait(()=>!!tour.player.chair&&document.querySelector('#chair').dataset.posture==='sit');
  const seated=await show('chair');
  assert(Math.hypot(seat.x-seated.spot[0],seat.z-seated.spot[1])<.0001);
  assert(Math.abs(seated.eye-seat.y-.766)<.003);
  if(phone)await hit('#chair');else await key('x');
  await wait(()=>!tour.player.chair);
  assert(await page.evaluate(p=>Math.hypot(p.x-tour.state.x,p.z-tour.state.z)<.0001,seat.from));
  if(process.env.INSIDE_ONLY)console.log('Interior walkthrough and counters complete.');
  else {
  await hit('#map-thumb');await wait(()=>tour.view()==='map');
  await key('Escape');await wait(inside);
  const exit=armory||college?0:2;
  await page.evaluate(i=>{
    const {game:g,player:p}=tour;p.enter(g.interior,g.interior.exits[i]);g.force=true
  },exit);
  await door();
  await wait(()=>tour.view()==='game'&&!tour.game.interior&&!tour.player.inside);
  const home=await show(armory?'langdon-exit':college?'court-exit':'lakeview-exit');
  assert.equal(home.entry,exit);
  assert.deepEqual(errors,[]);
  console.log('Entered, walked, focused, visited',counterNames,'and returned outside.')
  }
}finally{await browser.close()}
