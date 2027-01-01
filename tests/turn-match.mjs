import assert from 'node:assert/strict';
import {TurnMatch,stateKey} from '../src/turn-match.js';
import {PoolGame} from '../src/pool-sim.js';
import {BagGame} from '../src/bags-sim.js';
import {BowlingGame} from '../src/bowling-sim.js';

for(const game of ['pool','bags','bowling']){
  const messages=[];
  const ids=['host','guest','watch'];
  const matches=ids.map(id=>{
    const peers=new Map(ids.filter(p=>p!==id).map(p=>[p,{}]));
    const connections=new Map([...peers.keys()].map(p=>[p,{send(text){
      assert(text.length<=512);
      messages.push([p,id,JSON.parse(text).turns])
    }}]));
    return new TurnMatch(game,{id,peers,connections,status:'live'},{
      reset(seed){
        this.sim=game==='pool'?new PoolGame(2):game==='bags'?new BagGame('pair',seed):new BowlingGame(2,3)
      },played(){}
    })
  });
  const [host,guest,watch]=matches;
  function sync(){
    for(const m of matches)m.tick();
    while(messages.length){
      const [to,from,data]=messages.shift();
      const m=matches[ids.indexOf(to)];
      m.receive(from,data);
      m.receive(from,data)
    }
  }
  function settle(){
    for(const [i,m] of matches.entries()){
      const s=m.sim;
      if(!s)continue;
      for(let j=0;j<4000&&(s.rolling||s.playing||s.moving);j++)s.step([.015,.03,.08][i])
    }
  }
  host.start('host',123,true);
  sync();
  assert(guest.offers.get('host').free);
  guest.start('host',123,true);
  sync();
  const invalid=game==='pool'?[1,0,-1]:[500,0,0];
  host.submit(invalid);
  assert.equal(host.log.length,0);
  const input=game==='pool'?[1,0,100]:game==='bags'?[0,.857,0]:[0,74,0];
  host.receive('guest',[game,123,'next',0,true,input]);
  assert.equal(host.log.length,0);
  for(let i=0;i<(game==='pool'?4:24)&&!host.sim.finished;i++){
    sync();
    const actor=matches[host.sim.turn];
    assert(actor.ready,game+' '+actor.status);
    const move=host.sim.inHand?[0,-.75,.2]:input;
    const index=host.log.length;
    actor.submit(move);
    messages.length=0; // drop the first guest request
    sync();
    assert.equal(host.log.length,index+1);
    settle();sync();
    assert.equal(stateKey(guest.sim),stateKey(host.sim));
    if(i===1){
      watch.start('host',123,false);
      for(let j=0;j<5;j++){sync();settle()}
      assert.equal(stateKey(watch.sim),stateKey(host.sim));
      assert.equal(watch.seat,-1);
      watch.submit(input);
      host.receive('watch',[game,123,'next',host.log.length,true,input]);
      assert.equal(host.log.length,index+1);
      guest.start('host',123,true);
      for(let j=0;j<5;j++){sync();settle()}
      assert.equal(stateKey(guest.sim),stateKey(host.sim))
    }
  }
  if(game!=='pool')assert(host.sim.finished);
  assert.deepEqual(guest.log,host.log);
  host.room.status='reconnecting';
  assert(!host.ready);
  host.room.status='live';
  host.receive('guest',[game,124,'next',host.log.length,true,input]);
  assert.deepEqual(guest.log,host.log);
  assert.deepEqual(watch.log,host.log);
  // Alter local state to exercise divergence detection.
  if(game==='pool')guest.sim.balls[0].x+=.1;
  else if(game==='bags')guest.sim.points[0]++;
  else guest.sim.card.rows[0][0][0]++;
  sync();
  assert.match(guest.error,/State differs/);
  host.end();
  assert(!host.ready);
  console.log(game,guest.log.length,'committed inputs')
}
