// One uninterrupted session. Deliberately choose a different first outing
// from the deep link, then change mode and enter and leave several rooms.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
import {BAGS_SPOT} from '../src/bags-sim.js';
import {activityList} from '../src/activities.js';
import {resolveDestination} from '../src/destinations.js';
import {VENUES} from '../src/dining.js';

const phone=process.env.MOBILE==='1',tag=process.env.TAG||'outing-';
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
url.search=phone?'?start=terrace&mode=sail':'?start=uw-343&inside=redgym';
url.searchParams.set('quality',process.env.QUALITY||'performance');
process.env.URL=url.href;
const {page,browser,shot,errors}=await launch(Number(process.env.WIDTH)||(phone?390:972),
  Number(process.env.HEIGHT)||(phone?844:process.argv.slice(2).some(item=>item.startsWith('quick:'))?760:615),phone);
const hit=q=>phone?page.locator(q).first().tap():page.locator(q).first().click();
const match=async fn=>page.waitForFunction(fn,null,{timeout:110000});
const route=process.argv.slice(2);
if(!route.length)route.push(...(phone?
  ['flock','college','msc','terrace','bags','fieldgoal','badminton','bowling','angler','pike','brat','sprint','kayak','reach','rathskeller','pool','recumbent','chicken','dinghy','brats','lakeshore-ride']:
  ['pike','flock','bowling','fieldgoal','badminton','bags','angler','reach','dinghy','sprint','rathskeller','pool','college','msc','terrace','brat','recumbent','kayak','chicken','lakeshore-ride','brats']));
let current='title';
try{
  page.setDefaultTimeout(80000);
  // Optional prefixes exercise the same routes from the alternate entry
  // points, e.g. quick:bags map:bowling hud:fieldgoal map:pool.
  for(const item of route){
    const [via,id]=item.includes(':')?item.split(':'):['menu',item];
    const spec=activityList.find(p=>p.id===id);
    assert(spec,id);
    const place=resolveDestination(spec.start,VENUES);
    if(via==='quick'){
      assert.equal(current,'title');
      await hit('[data-quick="'+id+'"]')
    }else if(via==='map'){
      assert.equal(current,'play');
      await hit('#map-thumb');
      if(await page.isVisible('[data-action=list]'))await hit('[data-action=list]');
      if(await page.isVisible('[data-action=clear-search]'))await hit('[data-action=clear-search]');
      await hit('[data-action=group-games]');
      await hit('.atlas-results [data-destination="'+place.id+'"]');
      await hit('.atlas-card [data-play="'+id+'"]')
    }else{
      if(via==='hud')await hit('#games-button');
      else{
        if(current==='play')await hit('#tools [data-do=pause]');
        await hit((current==='play'?'#panel':'#title')+' [data-do=activities]')
      }
      await hit('[data-outing="'+id+'"]')
    }
    await match(()=>window.tour&&document.querySelector('#loading').hidden&&
      (tour.view()==='game'||tour.view()==='pool'||tour.view()==='bags'||tour.view()==='bowling'||tour.view()==='fieldgoal'||tour.view()==='badminton'||(tour.view()==='pause'&&tour.flock.hunt)||tour.counters.open||document.querySelector('#panel[data-name=error][open]')));
    if(spec.hunt){
      await match(()=>tour.view()==='pause'&&tour.flock.hunt);
      await hit('#panel .primary[data-do=dismiss]');
      await match(()=>tour.view()==='game')
    }
    if(spec.game==='fieldgoal'){
      await match(()=>tour.view()==='fieldgoal'&&tour.game.fieldgoal.ready&&!tour.game.fieldgoal.queued);
      await hit('#field-goal [data-fg=leave]');
      await match(()=>tour.view()==='game'&&!document.querySelector('#field-goal')&&!document.querySelector('#fieldgoal-near').hidden)
    }
    if(spec.game==='bowling'){
      await match(()=>tour.view()==='bowling'&&tour.game.bowling.ready&&!tour.game.bowling.queued);
      await hit('#bowling header [data-bowling=leave]');
      await match(()=>tour.view()==='game'&&!document.querySelector('#bowling')&&!document.querySelector('#bowling-near').hidden)
    }
    if(spec.game==='badminton'){
      await match(()=>tour.view()==='badminton'&&tour.game.badminton.menu==='menu');
      await hit('#badminton [data-bd=start]');
      await match(()=>tour.game.badminton.live&&tour.game.badminton.match.clock>.3);
      await hit('#badminton nav [data-bd=leave]');
      await match(()=>tour.view()==='game'&&!document.querySelector('#badminton')&&!document.querySelector('#badminton-near').hidden)
    }
    if(spec.game==='bags'){
      await match(()=>tour.view()==='bags'&&tour.game.bags.ready);
      await hit('#bags [data-bags=leave]');
      await match(()=>tour.view()==='game'&&!document.querySelector('#bags'))
    }
    if(spec.pool){
      await match(()=>tour.view()==='pool');
      await hit('[data-pool="leave"]');
      await match(()=>tour.view()==='game')
    }
    if(spec.cast)await match(()=>tour.game.fishing.busy);
    const snapshot=await page.evaluate(()=>{
      const {game,state,counters,player,view}=tour;
      return {mode:state.mode,course:game.regatta?.course.id,hunt:!!game.flock,trip:game.fishing.line.trip.stop?.id,room:game.interior?.slug,cast:!!game.fishing.active,
        counter:counters.open?counters.place?.id:null,tab:counters.open?counters.tab:null,
        seat:!!player.chair,water:game.world.onWater(state.x,state.z),
        error:game.renderer.getContext().getError(),view:view(),x:state.x,z:state.z,
        panel:document.querySelector('#panel[open]')?.dataset.name}
    });
    console.log(id,snapshot);
    assert.equal(snapshot.error,0);
    assert.equal(snapshot.mode,spec.mode||'walk');
    assert.equal(snapshot.room,spec.inside);
    assert.equal(snapshot.course,spec.race);
    assert.equal(snapshot.hunt,!!spec.hunt);
    assert.equal(snapshot.seat,!!spec.seat);
    assert.equal(snapshot.cast,!!spec.cast);
    assert.equal(snapshot.trip,spec.trip==='mendota'?'pier':undefined);
    if(['kayak','sail'].includes(spec.mode))assert(snapshot.water);
    if(spec.game==='bags')assert(Math.hypot(snapshot.x-BAGS_SPOT.x,snapshot.z-BAGS_SPOT.z)<.03);
    else if(!spec.inside&&!spec.seat&&!snapshot.water){
      assert(Math.hypot(snapshot.x-place.x,snapshot.z-place.z)<12)
    }
    if(process.env.CAPTURE)await shot(tag+id);
    if(spec.counter){
      assert.equal(snapshot.counter,spec.start);
      assert.equal(snapshot.tab,'menu');
      await hit('#panel .panel-x');
      await match(()=>tour.view()==='game')
    }else assert.equal(snapshot.view,'game');
    current='play'
  }
  assert.deepEqual(errors,[]);
  console.log('Completed',route.length,'activity launches. Mobile',phone)
}catch(error){
  console.error('While at',await page.evaluate(()=>[window.tour?.view(),document.querySelector('#panel')?.dataset.name,document.querySelector('#hud #area')?.textContent]));
  await shot(tag+'error').catch(()=>{});
  throw error
}finally{await browser.close()}
