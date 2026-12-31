// Live development-runtime QA for the North Park bridge and nearby streets.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
const {page,browser,shot,start,errors}=await launch(920,526);
try{
  await start();
  const result=await page.evaluate(async()=>{
    const {game,state,player}=tour;
    const {bridgeDeck}=await import('/src/park-bridge.js');
    const yaw=90+Math.atan2(7.30,50.09)*180/Math.PI;
    game.place({x:-81.642,z:247.432,yaw,pitch:0});
    player.keys.add('KeyW');
    for(let i=0;i<143;i++)player.tick(.095);
    player.stop();
    const deck=bridgeDeck(state.x,state.z);
    const here={x:state.x,z:state.z,foot:state.foot,yaw,deck,ground:game.world.floor(state.x,state.z)};
    state.yaw=8.3;
    state.pitch=-4;
    game.render(0,{force:true});
    return {...here,visible:game.bridge.active};
  });
  console.log(result);
  assert(result.visible);
  assert(Math.abs(result.foot-result.deck)<.01);
  assert(result.foot>result.ground+4.5);
  await shot('roadside-play-deck');
  const routed=await page.evaluate(async()=>{
    const {game,state,player,atlas,guide}=tour;
    const {PLACES}=await import('/src/places.js');
    const target=state.target=PLACES.find(p=>p.id==='bascom');
    const next=atlas.routeTo(target,state).next;
    if(!guide.start())return null;
    for(let i=0;i<1100&&guide.active;i++){
      guide.tick(.2);
      if(i%5===0)atlas.follow(state);
    }
    return {next,reason:guide.reason,x:state.x,z:state.z};
  });
  console.log(routed);
  assert(routed?.next.x< -81);
  assert.equal(routed?.reason,'arrived');
  const under=await page.evaluate(()=>{
    const {game,state,player}=tour;
    state.target=null;
    state.mode='bike';
    game.place({x:-51.1,z:239,yaw:180,pitch:6});
    player.keys.add('KeyW');
    for(let i=0;i<25;i++)player.tick(.09);
    player.stop();
    game.render(0,{force:true});
    return {x:state.x,z:state.z,foot:state.foot,ground:game.world.floor(state.x,state.z)};
  });
  console.log(under);
  assert(Math.abs(under.foot-under.ground)<.02);
  assert(Math.abs(under.z-251.9)<1);
  await shot('roadside-play-under');
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();
}
