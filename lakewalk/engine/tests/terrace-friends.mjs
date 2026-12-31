import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';

export async function testSeats({a,b,wait,log,out,tag}){
  async function remote(page,name){
    const result=await page.evaluate(()=>{
      const {state:s,friends:f,game:g}=tour;
      const peer=[...f.room.peers.values()][0];
      g.render(.01,{force:true});
      const model=f.company.records.get(peer.id);
      const sample=peer.motion.read(performance.now(),g.outdoorChairs);
      return {seated:model.actor.seated,visible:model.actor.mesh.visible,
        chair:g.outdoorChairs.seats.indexOf(model.chair),
        wave:document.querySelector('.friend-label')?.textContent.includes('Waving'),
        distance:Math.hypot(s.x-sample.x,s.z-sample.z),
        error:g.renderer.getContext().getError(),
        image:g.canvas.toDataURL('image/jpeg',.95).split(',')[1]}
    });
    const {image,...r}=result;
    writeFileSync(out+'/'+tag+name+'.jpg',Buffer.from(image,'base64'));
    log(name,r);
    assert(r.visible&&r.error===0);
    return r
  }
  const seated=await remote(b,'guest');
  assert(seated.seated&&seated.chair===12&&seated.distance>1);
  const observer=await b.evaluate(()=>{const {x,z,yaw,pitch}=tour.state;return {x,z,yaw,pitch}});
  const host=await remote(a,'host');
  assert(!host.seated);
  await a.keyboard.press('y');
  await wait(b,()=>[...tour.friends.room.peers.values()][0].motion.samples.at(-1).greeting>0);
  assert((await remote(b,'wave')).wave);
  // Try the host's chair from the real return position.
  const aisle=await a.evaluate(()=>({...tour.player.chair.returnTo,yaw:346.73,pitch:-11}));
  const blocked=await b.evaluate(aisle=>{
    const {player,indoors}=tour;
    player.relocate(aisle);
    indoors.update();
    return indoors.seat===tour.game.outdoorChairs.seats[12]
  },aisle);
  assert(!blocked);
  // A stale client may commit locally one round trip before it sees its
  // peer. Reproduce that race, then let the two actual rooms resolve it.
  assert(await b.evaluate(async()=>{
    const {sitDown}=await import('/src/indoor-chair.js');
    const {player,indoors,game}=tour,r=game.outdoorChairs;
    const success=sitDown(player,r.seats[12],r);
    indoors.update();
    return success&&!player.chair&&!game.world.collide(player.state.x,player.state.z,.22)
  }));
  await a.keyboard.press('x');
  await a.evaluate(at=>tour.player.relocate(at),observer);
  await wait(b,()=>{tour.indoors.update();return tour.indoors.seat===tour.game.outdoorChairs.seats[12]});
  await b.locator('#chair').tap();
  await wait(b,()=>tour.player.chair?.at===tour.game.outdoorChairs.seats[12]);
  await wait(a,()=>{
    const p=[...tour.friends.room.peers.values()][0].motion.read(performance.now(),tour.game.outdoorChairs);
    const chair=tour.game.outdoorChairs.seats[12];
    return Math.hypot(p.x-chair.x,p.z-chair.z)<.01
  });
  assert((await remote(a,'swap')).seated);
  await b.keyboard.press('2');
  await wait(a,()=>[...tour.friends.room.peers.values()][0].motion.read(performance.now()).mode==='bike');
  assert(!(await remote(a,'bike')).seated)
}
