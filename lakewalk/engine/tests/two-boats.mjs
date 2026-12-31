// A two-seat live WebGL check. Run AFLOAT=1 node tests/friends-live.mjs
// on the local rooms server. Only the pilot inputs and clock are scripted.
// All remote boat geometry must come from frames received over the network.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';

export async function testBoats({a,b,wait,log,out,tag}){
  const spawn=await b.evaluate(()=>({mode:tour.state.mode,x:tour.state.x,z:tour.state.z}));
  assert.equal(spawn.mode,'sail');
  log('Mobile guest met the host in a sailboat');
  async function step(page,offset){
    return page.evaluate(offset=>{
      const {game:g,player:p,state:s}=tour;
      if(s.mode!=='sail'||tour.view()!=='game')throw Error('Missing helm');
      const yaw=offset?196:205;
      g.time=p.sail.time=13.41;
      g.relocate({x:31+offset,z:-88+offset*-.88,yaw,pitch:-7});
      if(!p.sail.chase)p.sail.camera();
      p.sail.go();
      g.sailWake.reset(g.weather.wake);
      for(let i=0;i<160;i++){
        p.tick(.045);
        g.time+=.045;
        g.sailWake.update(g.weather.wake,s,g.time)
      }
      // A gentle turn leaves a visible rudder angle in the final frame.
      p.keys.add(offset?'KeyA':'KeyD');
      p.tick(.115);p.keys.clear();
      p.sail.look=160-s.yaw-p.sail.chaseSide*32;
      return {x:s.x,z:s.z,speed:s.speed,...p.sail.pose()}
    },offset)
  }
  const [host,guest]=await Promise.all([step(a,0),step(b,5.73)]);
  assert(Math.hypot(host.x-guest.x,host.z-guest.z)>4.6);
  const ids={};
  for(const [observer,expected,name] of [[a,guest,'fleet'],[b,host,'fleet-mobile']]){
    assert(expected.speed>1.2&&expected.load>.25);
    await wait(observer,expected=>{
      const peer=[...tour.friends.room.peers.values()][0];
      const frame=peer?.motion.samples.at(-1);
      return frame?.mode==='sail'&&frame.sail&&Math.hypot(frame.x-expected.x,frame.z-expected.z)<.02
    },expected);
    const result=await observer.evaluate(()=>{
      const {game:g,friends:f}=tour;
      const p=[...f.room.peers.values()][0];
      // Align only the local camera to include the other skipper.
      const sample=p.motion.samples.at(-1),{state:s,player}=tour;
      const bearing=Math.atan2(sample.x-s.x,s.z-sample.z)*180/Math.PI;
      player.sail.look=bearing-s.yaw-player.sail.chaseSide*32;
      g.render(0,{force:true});
      const record=f.company.records.get(p.id),boat=record.boat;
      return {image:g.canvas.toDataURL('image/jpeg',.967).split(',')[1],
        local:g.sailboat.id,crew:boat?.id,mode:record.mode,seen:!!boat?.root.visible&&boat.remote,
        soloRider:record.actor.mesh.visible,fields:boat?.pose,
        gl:g.renderer.getContext().getError(),calls:g.renderer.info.render.calls}
    });
    const {image,...data}=result;
    writeFileSync(out+'/'+tag+name+'.jpg',Buffer.from(image,'base64'));
    assert(data.seen&&data.crew&&!data.soloRider&&data.mode==='sail'&&!data.gl&&data.calls>20);
    for(const field of ['boom','heel','rudder','load','crew'])
      assert(Math.abs(data.fields[field]-expected[field])<.0051,name+' '+field);
    ids[name]=data;
    log(name,data)
  }
  const mobile=ids['fleet-mobile'];
  assert.notEqual(mobile.local,ids.fleet.local);
  assert.equal(ids.fleet.crew,mobile.local);
  assert.equal(mobile.crew,ids.fleet.local);
  await a.keyboard.press('1');
  await wait(b,()=>[...tour.friends.room.peers.values()][0]?.motion.samples.at(-1)?.mode==='walk');
  await b.evaluate(()=>{
    const {game:g,friends:f}=tour;
    g.render(0);
    if(g.scene.children.some(root=>root.name.startsWith('Visiting dinghy')))throw Error('Remote hull still afloat')
  })
}
