// The three computer levels: order, honesty and tactics that should not work.
import assert from 'node:assert/strict';
import {Match} from '../src/badminton-sim.js';
import {SWING} from '../src/badminton-reach.js';

const levels=['easy','medium','hard'];
// A full smash wins near the net. From the back it depends on the level, and
// one hit at the body comes back.
const kill=(level,z,power,x,n=32)=>{
  let back=0;
  for(let i=0;i<n;i++){
    const m=new Match({level,seed:i*31+7}),[p,o]=m.players;
    m.phase='rally';
    Object.assign(p,{x:0,z:z+.3,vx:0,vz:0});
    Object.assign(o,{x:(i%5-2)*.18,z:-4.05,vx:0,vz:0});
    Object.assign(m.b,{x:0,y:2.75,z,vx:0,vy:0,vz:0});
    m.turn=0;m.last=1;m.strokes=3;m.shot={type:'lift'};
    if(m.random()<o.skill.read)o.sees=true;
    m.strike(p,'hard',{x,d:0},1,{power});
    for(let k=0;k<360&&m.phase==='rally'&&m.strokes===4;k++)m.step(1/120);
    if(m.strokes>4)back++
  }
  return 1-back/n
};
const deep=levels.map(level=>{
  assert(kill(level,4,1,1)>.9,level+' midcourt');
  assert(kill(level,5,1,0)<.15,level+' body');
  return kill(level,6,1,1)
});
assert(deep[0]>=deep[1]&&deep[1]>deep[2],'back-court smashes '+deep);
assert(kill('medium',6,.4,1)<.2&&kill('hard',6,.4,1)<.1);

// One stroke over and over. Good enough for easy, not for the others.
const farm=(level,kind,x,holding,delay=0)=>{
  const m=new Match({level,seed:17,target:11,server:1}),[p]=m.players;
  m.aimOf=()=>({x,d:0});
  while(m.time<400&&m.score.points[0]+m.score.points[1]<7){
    if(m.phase==='serve'&&!m.turn&&m.clock>.5&&!m.served)m.tap(0,'high');
    if(m.phase==='rally'&&!m.turn&&m.time-m.struck>=delay){
      if(!p.hit&&!p.load)m.down(0,kind);
      if(!holding&&p.load&&p.plan&&m.time>=m.due(p)-SWING)m.up(0,kind)
    }
    m.step(1/60)
  }
  assert.equal(m.score.points[0]+m.score.points[1],7,'endless rally');
  return m.score.points[0]
};
assert(farm('easy','soft',1,true,.24)>=4);
for(const level of ['medium','hard'])
  for(const tactic of [['soft',1,true,.24],['hard',1,true],['soft',-1,false],['high',0,false]]){
    const won=farm(level,...tactic);
    assert(won<=3,level+' gave '+won+' of 7 to '+tactic)
  }

// Played against itself, every level ends its rallies and mixes its shots.
for(const level of levels){
  const m=new Match({mode:'watch',level,seed:11,target:21}),rallies=[],shots={};
  let total=0;
  m.onEvent=(type,d)=>{
    if(type==='point'){
      rallies.push(d.strokes);
      // The winner follows from the call. The score adds up to the rallies.
      const {last}=m;
      assert.equal(d.winner,['floor','ace'].includes(d.why)?last:1-last,d.why)
    }
    if(type==='hit'&&!m.service){total++;shots[d.type]=(shots[d.type]||0)+1}
  };
  while(m.phase!=='over'&&m.time<900)m.step(1/30);
  assert.equal(m.phase,'over',level+' never finished');
  assert.equal(m.score.points[0]+m.score.points[1],rallies.length);
  assert(Math.max(...rallies)<80,level+' longest rally '+Math.max(...rallies));
  for(const type in shots)assert(shots[type]/total<.42,level+' plays '+type+' '+shots[type]+'/'+total)
}
console.log('Badminton opponents passed · back-court smashes win '+deep.map(v=>Math.round(v*100)+'%').join(', '))
