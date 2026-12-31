// One uninterrupted session. Deliberately choose a different first outing
// from the deep link, then change mode and enter and leave several rooms.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
import {activityList} from '../src/activities.js';
import {resolveDestination} from '../src/destinations.js';
import {VENUES} from '../src/dining.js';

const phone=process.env.MOBILE==='1',tag=process.env.TAG||'outing-';
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
url.search=phone?'?start=terrace&mode=sail':'?start=uw-343&inside=redgym';
url.searchParams.set('quality',process.env.QUALITY||'performance');
process.env.URL=url.href;
const {page,browser,shot,errors}=await launch(Number(process.env.WIDTH)||(phone?390:972),
  Number(process.env.HEIGHT)||(phone?844:615),phone);
const hit=q=>phone?page.locator(q).first().tap():page.locator(q).first().click();
const match=async fn=>page.waitForFunction(fn,null,{timeout:110000});
const route=process.argv.slice(2);
if(!route.length)route.push(...(phone?
  ['college','msc','terrace','pike','brat','kayak','rathskeller','recumbent','chicken','dinghy','brats','lakeshore-ride']:
  ['pike','dinghy','rathskeller','college','msc','terrace','brat','recumbent','kayak','chicken','lakeshore-ride','brats']));
let current='title';
try{
  page.setDefaultTimeout(80000);
  for(const id of route){
    const spec=activityList.find(p=>p.id===id);
    assert(spec,id);
    const place=resolveDestination(spec.start,VENUES);
    if(current==='play')await hit('#tools [data-do=pause]');
    await hit((current==='play'?'#panel':'#title')+' [data-do=activities]');
    await hit('[data-outing="'+id+'"]');
    await match(()=>window.tour&&document.querySelector('#loading').hidden&&
      (tour.view()==='game'||tour.counters.open||document.querySelector('#panel[data-name=error][open]')));
    if(spec.cast)await match(()=>tour.game.fishing.busy);
    const snapshot=await page.evaluate(()=>{
      const {game,state,counters,player,view}=tour;
      return {mode:state.mode,room:game.interior?.slug,cast:!!game.fishing.active,
        counter:counters.open?counters.place?.id:null,tab:counters.open?counters.tab:null,
        seat:!!player.chair,water:game.world.onWater(state.x,state.z),
        error:game.renderer.getContext().getError(),view:view(),x:state.x,z:state.z,
        panel:document.querySelector('#panel[open]')?.dataset.name}
    });
    console.log(id,snapshot);
    assert.equal(snapshot.error,0);
    assert.equal(snapshot.mode,spec.mode||'walk');
    assert.equal(snapshot.room,spec.inside);
    assert.equal(snapshot.seat,!!spec.seat);
    assert.equal(snapshot.cast,!!spec.cast);
    if(['kayak','sail'].includes(spec.mode))assert(snapshot.water);
    if(!spec.inside&&!spec.seat&&!snapshot.water){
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
