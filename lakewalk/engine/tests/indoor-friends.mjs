import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {findSite} from '../src/indoor-sites.js';
import {atChair} from './indoor-seats.mjs';

// Two invited guests cross from the Terrace to the same room. A third
// party outside must never see a visitor behind an exterior wall.
export async function testMeeting({a,b,wait,log,out,tag}){
  const site=findSite(process.env.INSIDE||'union');
  async function inspect(page,which){
    const data=await page.evaluate(()=>{
      const {game:g,player:p,friends:f,state:s}=tour;
      const r=g.interior,peer=[...f.room.peers.values()][0];
      g.render(.01,{force:true});
      const record=f.company.records.get(peer.id);
      const remote=peer.motion.read(performance.now());
      const d=Math.hypot(s.x-remote.x,s.z-remote.z);
      return {name:peer.name,room:r?.name,remote:remote.interior,d,
        seated:record?.actor.seated,chair:r.seats.indexOf(record?.chair),visitor:record?.actor.visitor?.asset.id,
        clear:p.inside===r&&!r.blocked(s.x,s.z,.224,s.foot),calls:g.renderer.info.render.calls,
        people:record?.actor.mesh.parent===r.scene&&record?.actor.mesh.visible,
        shadows:f.company.shadows.mesh.parent===r.scene&&f.company.shadows.mesh.visible,
        wave:document.querySelector('.friend-label').textContent.includes('Waving'),
        error:g.renderer.getContext().getError(),pixels:g.canvas.toDataURL('image/jpeg',.966).split(',')[1]}
    });
    const {pixels,...r}=data;
    log(which,r);
    writeFileSync(out+'/'+tag+which+'.jpg',Buffer.from(pixels,'base64'));
    assert(r.clear&&r.remote===site.id&&r.d>=(r.seated?.566:1.2)&&r.d<=3.46&&r.shadows&&r.people&&r.error===0);
    return r
  }
  assert.equal((await inspect(b,'indoor-guest')).name,'Cardinal');
  assert.equal((await inspect(a,'indoor-host')).name,'Blue Jay');
  await a.keyboard.press('y');
  await wait(b,()=>[...tour.friends.room.peers.values()][0].motion.samples.at(-1).greeting===1);
  const greeting=await inspect(b,'indoor-wave');
  assert(greeting.wave);
  if(site.slug==='redgym'){
    // The second-floor gallery projects over the entry corridor. Keep
    // both players close in plan while separating them by a full floor.
    const move=(page,upper)=>page.evaluate(async upper=>{
      const {pose}=await import('/src/redgym-plan.js');
      const {game:g,player:p}=tour,r=g.interior;
      const at=pose(-1.714,upper?-7.317:-4.561,upper?180:0,0,upper?r.upper:r.floor);
      if(!p.enter(r,at))throw Error('Could not reach the overlap');
      g.force=true;
      return at
    },upper);
    const lower=await move(b,false),upper=await move(a,true);
    for(const [page,pos] of [[a,lower],[b,upper]]){
      await wait(page,q=>{
        const peer=[...tour.friends.room.peers.values()][0];
        const t=peer.motion.read(performance.now(),tour.game.interior);
        return Math.hypot(t.x-q.x,t.z-q.z,t.y-q.y)<.012
      },pos);
      assert(await page.evaluate(()=>{
        const {game:g,friends:f,indoors:i}=tour,r=g.interior;
        const peer=[...f.room.peers.values()][0];
        i.update();g.render(.01,{force:true});
        return !f.company.records.get(peer.id)?.actor.mesh.visible&&
          !f.company.shadows.mesh.visible&&document.querySelector('.friend-label').hidden&&
          !r.floorplan.last.split('/').includes(peer.id)
      }))
    }
    log('No guest, label, shadow or floor-plan dot on the opposite storey.')
  }
  const pos=await atChair(a,site.slug==='college'?110:site.slug==='redgym'?9:125);
  await a.keyboard.press('x');
  assert(await a.evaluate(()=>!!tour.player.chair));
  await wait(b,q=>{
    const p=[...tour.friends.room.peers.values()][0].motion.read(performance.now());
    return Math.hypot(q.x-p.x,q.z-p.z)<.009
  },pos);
  await b.locator('[data-do="friends"]').tap();
  await b.locator('[data-room="meet"]').tap();
  await wait(b,()=>tour.view()==='game'&&tour.game.interior);
  await wait(a,()=>performance.now()-tour.friends.wavedAt>1400);
  await a.keyboard.press('y');
  await wait(b,()=>[...tour.friends.room.peers.values()][0].motion.samples.at(-1).greeting===2);
  const seated=await inspect(b,'indoor-chair');
  assert(seated.seated&&seated.chair===pos.index&&seated.wave);
  assert.equal(seated.visitor,greeting.visitor);
  assert(await b.evaluate(index=>{
    const {indoors,game}=tour;
    indoors.update();
    return indoors.seat!==game.interior.seats[index]
  },pos.index));
  log('Guest met the seated host and saw the same person wave from a chair.');
  await a.keyboard.press('Enter');
  await wait(a,()=>tour.view()==='game'&&!tour.game.interior);
  await wait(b,()=>![...tour.friends.room.peers.values()][0].motion.read(performance.now()).interior);
  assert(await b.evaluate(()=>{
    const {game:g,friends:f}=tour;
    g.render(.01);
    const r=[...f.company.records.values()][0];
    return !r.actor.mesh.visible&&document.querySelector('.friend-label').hidden&&!f.company.shadows.mesh.visible
  }));
  log('Indoor guest cannot see the outside player.');
  await b.locator('[data-do="friends"]').tap();
  await b.locator('[data-room="meet"]').tap();
  await wait(b,()=>tour.view()==='game'&&!tour.game.interior);
  assert(await b.evaluate(()=>{
    const {game:g,player:p,friends:f}=tour;
    g.render(0);
    const peer=[...f.room.peers.values()][0];
    const r=f.company.records.get(peer.id);
    return !p.inside&&r.actor.mesh.visible&&r.actor.mesh.parent===g.life.people.group
  }));
  log('Guest rejoined host outside.')
}
