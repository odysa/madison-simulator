// Playwright on a development server. Ride the library's elevator with
// real keys or taps, on a good connection and on a broken one.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
import {atChair} from './indoor-seats.mjs';
const {MOBILE,WIDTH,HEIGHT,TAG,RENDERER='webgl2'}=process.env,phone=MOBILE==='1',tag=TAG||'elevator-';
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
for(const [k,v] of [['inside','college'],['quality','performance'],['rt','off'],['light','morning']])url.searchParams.set(k,v);
process.env.URL=url.href;
const {browser,page,errors,key,shot}=await launch(Number(WIDTH)||(phone?390:1190),Number(HEIGHT)||(phone?844:720),phone,RENDERER);
const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:60000});
const hit=q=>phone?page.locator(q).first().tap():page.locator(q).first().click();
const ride=()=>phone?hit('#door'):key('Enter');
const sheets=[];
page.on('request',r=>{if(r.url().includes('hcw-2f-'))sheets.push(r.url())});
const state=()=>page.evaluate(()=>{
  const {game:g,state:s,player:p,indoors}=tour,r=g.interior;
  indoors.update();g.render(.01,{force:true});
  return {up:s.foot===r?.upper,down:s.foot===r?.floor,eye:p.eye-s.foot,area:document.querySelector('#area').textContent,
    door:document.querySelector('#door').textContent,here:tour.view(),clear:!!r&&!r.blocked(s.x,s.z,.3,s.foot),
    calls:g.renderer.info.render.calls,tris:g.renderer.info.render.triangles,error:(g.renderer.getContext?.().getError()??0)}
});
// Walk to the doors the way a visitor would, by holding a key.
async function toDoors(i){
  await page.evaluate(i=>{
    const {game:g,player:p,state:s}=tour,r=g.interior,at=r.elevators[i];
    p.enter(r,{...r.elevators[1-i].arrive});p.stop();
    s.yaw=Math.atan2(at.x-s.x,s.z-at.z)*180/Math.PI;s.pitch=0;g.force=true
  },i);
  const far=await page.evaluate(i=>Math.hypot(tour.game.interior.elevators[i].x-tour.state.x,tour.game.interior.elevators[i].z-tour.state.z),i);
  if(far>.4){
    await page.keyboard.down('w');
    await wait(i=>{const a=tour.game.interior.elevators[i],s=tour.state;return Math.hypot(a.x-s.x,a.z-s.z)<.35||tour.player.speed===0&&tour.player.keys.size===0},i);
    await page.keyboard.up('w')
  }
  await page.evaluate(i=>{const s=tour.state;s.yaw=tour.game.interior.elevators[i].yaw;tour.game.force=true},i);
  await wait(i=>document.querySelector('#door').textContent.includes(tour.game.interior.elevators[i].label),i)
}
const there=up=>wait(up=>tour.view()==='game'&&document.querySelector('#loading').hidden&&tour.state.foot===(up?tour.game.interior.upper:tour.game.interior.floor),up);
try{
  await wait(()=>window.tour);
  await hit('#play');
  await wait(()=>tour.view()==='game'&&tour.game.interior?.id===2&&document.querySelector('#loading').hidden);
  assert(await page.evaluate(()=>tour.game.interior.elevators?.length===2),'No elevator in College Library');
  assert.equal(sheets.length,0,'The second floor must not load with the first');
  // Leaving is still what the button offers anywhere else.
  assert.match((await state()).door,/Step outside/);
  await toDoors(0);
  await shot(tag+'doors');

  // The connection drops during the first ride.
  await page.route('**/hcw-2f-light*',r=>r.abort());
  await ride();
  await wait(()=>document.querySelector('#toast')?.textContent.includes('Could not load the second floor. Try again.'));
  let s=await state();
  assert(s.down&&s.here==='game'&&s.clear&&s.error===0,JSON.stringify(s));
  await page.waitForTimeout(400);
  await shot(tag+'dropped');
  await page.unroute('**/hcw-2f-light*');
  errors.length=0;

  await toDoors(0);
  const {x,y,width,height}=await page.locator('#door').boundingBox();
  await ride();
  await wait(()=>document.querySelector('#loading strong').textContent==='Second floor'&&!document.querySelector('#loading').hidden);
  await there(true);
  // An impatient second press stays in the building. Soon the way out is back.
  await (phone?page.touchscreen.tap(x+width/2,y+height/2):key('Enter'));
  await page.waitForTimeout(250);
  assert(await page.evaluate(()=>tour.view()==='game'&&tour.state.foot===tour.game.interior?.upper),'A second press led outside');
  await wait(()=>!document.querySelector('#door').hidden&&document.querySelector('#door').textContent.includes('Step outside'));
  s=await state();
  console.log('up',s);
  assert(s.up&&s.clear&&s.error===0&&Math.abs(s.eye-1.65)<.02&&s.calls<=48&&s.tris<=288000);
  assert.equal(s.area,'Second floor lobby');
  await shot(tag+'second');
  // Walk through the glass doors into the quiet room.
  await page.evaluate(()=>{tour.state.yaw=271});
  await page.keyboard.down('w');
  await wait(()=>document.querySelector('#area').textContent==='Quiet study · 2191');
  await page.waitForTimeout(1500);
  await page.keyboard.up('w');
  s=await state();
  assert(s.up&&s.clear);assert.match(s.door,/Step outside/);
  await shot(tag+'2191');

  // Sit down with the button, get up again.
  const pick=await page.evaluate(()=>{
    const r=tour.game.interior,used=new Set(r.readers.map(p=>p[0]));
    return r.seats.findIndex((p,i)=>p.y>r.upper&&!used.has(i)&&p.room==='2191')
  });
  const seat=await atChair(page,pick);
  if(phone)await hit('#chair');else await key('x');
  await wait(()=>!!tour.player.chair);
  assert(await page.evaluate(y=>Math.abs(tour.player.eye-y-.766)<.003,seat.y));
  assert.match((await state()).door,/Step outside/);
  await shot(tag+'seat');
  if(phone)await hit('#chair');else await key('x');
  await wait(()=>!tour.player.chair&&tour.state.foot===tour.game.interior.upper);

  // The prayer space offers no dance and says why. A wave is quiet enough.
  await page.evaluate(()=>{
    const {game:g,player:p}=tour,r=g.interior,a=r.seats.find(c=>c.room==='reflection');
    window.lobby={...r.elevators[0].arrive};
    for(let d=0;d<6.3;d+=.2){
      const q={x:a.x+1.1*Math.sin(d),z:a.z+1.1*Math.cos(d),yaw:0,y:r.upper};
      if(r.quietAt(q.x,q.z,q.y)&&!r.blocked(q.x,q.z,.3,q.y)&&p.enter(r,q))break
    }
    p.stop();g.force=true
  });
  await wait(()=>document.querySelector('#area').textContent==='Prayer and Reflection Space');
  await hit('#gesture-button');
  assert.equal(await page.locator('#gestures .note').textContent(),'Quiet space. Step out to dance.');
  assert(await page.locator('[data-move="twist"]').isDisabled());
  await shot(tag+'quiet');
  await hit('[data-move="wave"]');
  assert.equal(await page.evaluate(()=>tour.friends.gestures.pose?.kind),'wave');
  await page.evaluate(()=>{const {player:p,game:g}=tour;p.enter(g.interior,lobby);p.stop();g.force=true});
  await wait(()=>!tour.friends.gestures.pose);
  await hit('#gesture-button');
  await hit('[data-move="twist"]');
  assert.equal(await page.evaluate(()=>tour.friends.gestures.pose?.kind),'twist');
  await hit('#gesture-button');

  // Map, photo mode and pause belong to the floor one stands on.
  await hit('#map-thumb');await wait(()=>tour.view()==='map');await key('Escape');await wait(()=>tour.view()==='game');
  await key('p');await wait(()=>tour.view()==='photo');await shot(tag+'photo');await key('Escape');await wait(()=>tour.view()==='game');
  await key('Escape');await wait(()=>tour.view()==='pause');await key('Escape');await wait(()=>tour.view()==='game');
  assert((await state()).up);

  // Down and up again, as often as one likes. Nothing loads twice.
  const loaded=sheets.length;
  for(let i=0;i<3;i++){
    await toDoors(1);
    // Call it in the middle of a hop, too.
    if(i)await (phone?hit('#jump-button'):key('Space'));
    await ride();await there(false);
    s=await state();assert(s.down&&s.clear&&s.error===0&&s.area==='College Library'&&Math.abs(s.eye-1.65)<.02,JSON.stringify(s));
    if(!i)await shot(tag+'first');
    await toDoors(0);await ride();await there(true);
    s=await state();assert(s.up&&s.clear&&s.error===0)
  }
  assert.equal(sheets.length,loaded);

  // Outside from upstairs, then back in through the front door.
  await page.evaluate(()=>{
    const {game:g,player:p}=tour,r=g.interior;p.enter(r,{...r.elevators[0].arrive});tour.state.yaw=277;g.force=true
  });
  await wait(()=>document.querySelector('#door').textContent.includes('Step outside'));
  await ride();
  await wait(()=>tour.view()==='game'&&!tour.game.interior);
  await wait(()=>document.querySelector('#door').textContent.includes('Enter'));
  await ride();
  await wait(()=>tour.view()==='game'&&tour.game.interior?.id===2&&tour.state.foot===tour.game.interior.floor);
  assert.deepEqual(errors,[]);

  // A link can start upstairs. If the pictures do not come, it opens the
  // first floor in front of the elevator, where the ride works later.
  url.searchParams.set('start','second-floor');
  for(const broken of [false,true]){
    if(broken)await page.route('**/hcw-2f-*',r=>r.abort());
    await page.goto(url.href);
    await wait(()=>document.querySelector('#where svg'));
    assert.equal(await page.locator('#origin').textContent(),'Open Book Café');
    await hit('#play');
    await wait(()=>window.tour&&tour.view()==='game'&&tour.game.interior&&document.querySelector('#loading').hidden);
    s=await state();
    if(!broken){assert(s.up&&s.clear&&s.area==='Quiet study · 2191',JSON.stringify(s));continue}
    assert(s.down&&s.clear&&/Elevator to floor 2/.test(s.door),JSON.stringify(s));
    assert.equal(await page.locator('#toast').textContent(),'Could not load the second floor. Try again.');
    await shot(tag+'link');
    await page.unroute('**/hcw-2f-*');
    await ride();await there(true)
  }
  console.log('Rode up and down',phone?'by touch':'with the keyboard','after a dropped download, sat upstairs, left and came back.')
}finally{await browser.close()}
