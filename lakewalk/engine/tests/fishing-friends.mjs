// On a local rooms server run ANGLING=1 node tests/friends-live.mjs.
// The host casts. Only real packets drive the other browser's angler.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';

export async function testFishing({a,b,wait,log,out,tag}){
  for(const mode of ['walk','kayak']){
    if(mode==='kayak')await a.keyboard.press('4');
    const ready=await a.evaluate(mode=>{
      const {game:g,state:s}=tour;
      const pier=g.fishing.spots().find(p=>p.name==='Goodspeed Family Pier');
      g.relocate(mode==='walk'?pier:{x:142.2,z:-40.3,yaw:285,pitch:-7});
      return {mode:s.mode,x:s.x,z:s.z,foot:s.foot}
    },mode);
    assert.equal(ready.mode,mode);
    log('About to cast',ready);
    await a.keyboard.press('j');
    await wait(a,()=>tour.game.fishing.active);
    await a.keyboard.press('Space');
    const end=await a.evaluate(()=>{
      const {game:g,state:s}=tour,f=g.fishing;
      for(let i=0;i<130&&f.line.phase==='flight';i++)f.tick(1/40);
      if(f.line.phase!=='retrieve')throw Error('Casting failed at '+f.line.phase);
      f.tick(.24);g.render(0,{force:true});
      const p=f.pose();
      return {x:s.x+p.dx,y:p.dy,z:s.z+p.dz,range:Math.hypot(p.dx,p.dz),
        clear:s.mode!=='kayak'||!g.kayak.paddle.visible}
    });
    assert(end.clear&&end.range>3);
    await wait(b,({mode,end})=>{
      const peer=[...tour.friends.room.peers.values()][0];
      const s=peer?.motion.read(performance.now()),f=s?.fishing;
      return s?.mode===mode&&f&&Math.hypot(s.x+f.dx-end.x,f.dy-end.y,s.z+f.dz-end.z)<.021
    },{mode,end});
    const result=await b.evaluate(()=>{
      const {game:g,friends:f,state:s}=tour,p=[...f.room.peers.values()][0];
      const peer=p.motion.read(performance.now());
      // Observer on the wider southeastern part of the pier.
      g.relocate({x:149.2,z:-33.1,yaw:216,pitch:-9});
      const d=Math.hypot(peer.x-s.x,peer.z-s.z);
      s.yaw=(Math.atan2(peer.x-s.x,s.z-peer.z)*180/Math.PI+360)%360;
      s.pitch=Math.atan2(peer.y+(peer.mode==='walk'?1.06:.72)-s.foot-1.71,d)*180/Math.PI;
      g.render(0,{force:true});
      const r=f.company.records.get(p.id),{points,line,rod}=r.cast;
      const n=points.count-1;
      return {x:points.getX(n),y:points.getY(n),z:points.getZ(n),
        seen:r.actor.mesh.visible&&line.visible&&rod.visible&&!r.parts.paddle?.visible,
        gl:g.renderer.getContext().getError(),d,image:g.canvas.toDataURL('image/jpeg',.97).split(',')[1]}
    });
    const {image,...view}=result;
    writeFileSync(out+'/'+tag+'angler-'+mode+'.jpg',Buffer.from(image,'base64'));
    log(mode,view);
    assert(view.seen&&view.gl===0&&view.d>2);
    assert(Math.hypot(view.x-end.x,view.y-end.y,view.z-end.z)<.021);
    await a.keyboard.press('j');
    await wait(b,()=>{
      const peer=[...tour.friends.room.peers.values()][0];
      return !peer?.motion.read(performance.now())?.fishing
    });
    assert(await b.evaluate(()=>{
      const {game:g,friends:f}=tour;
      g.render(0);
      const peer=[...f.room.peers.values()][0];
      const r=f.company.records.get(peer.id);
      return !r.cast.rod.visible&&!r.cast.line.visible&&(!r.parts.paddle||r.parts.paddle.visible)
    }))
  }
}
