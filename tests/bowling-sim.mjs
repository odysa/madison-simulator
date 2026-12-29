import assert from 'node:assert/strict';
import {Scorecard} from '../src/bowling-score.js';
import {BowlingGame,RACK,HALF,LENGTH,STEP,sweepTime,defaults,speedFor,shotFor,track,lineFor} from '../src/bowling-sim.js';

const approx=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol,a+' differs from '+b);
const all=(n,pins)=>Array(n).fill(pins);
const complete=(rolls,frames=3,players=1)=>{
  const card=new Scorecard(players,frames);
  for(const r of rolls)card.add(r);
  assert(card.finished);
  assert.throws(()=>card.add(0),RangeError);
  return card
};
assert.equal(complete(all(5,10)).total(0),90);
assert.equal(complete(all(12,10),10).total(0),300);
assert.equal(complete(all(21,5),10).total(0),150);
assert.equal(complete(all(20,0),10).total(0),0);
assert.equal(complete([10,7,3,9,0,10,0,8,8,2,0,6,10,10,10,8,1],10).total(0),167);
// Ball 2 after an empty first ball is an ordinary roll in every frame. Only a
// strike or spare in the last frame earns more.
const bonus=(...rolls)=>{const c=new Scorecard();for(const n of rolls)c.add(n);return [c.next,c.left,c.bonus]};
assert.deepEqual(bonus(0),[2,10,false]);
assert.deepEqual(bonus(10,10,0),[2,10,false]);
assert.deepEqual(bonus(10,10,10),[2,10,true]);
assert.deepEqual(bonus(10,10,0,10),[3,10,true]);
assert.deepEqual(bonus(10,10,10,0),[3,10,true]);
const card=new Scorecard();
for(const n of [-1,11,1.1,'8',NaN])assert.throws(()=>card.add(n),RangeError);
assert.equal(card.add(10).mark,'X');
assert.deepEqual(card.scores(0),[null,null,null]);
card.add(8);
assert.throws(()=>card.add(3),RangeError);
assert.deepEqual(card.scores(0),[null,null,null]);
assert.equal(card.add(2).mark,'/');
assert.deepEqual(card.scores(0),[20,null,null]);
card.add(10);card.add(7);
assert.equal(card.left,3);
assert.throws(()=>card.add(4),RangeError);
assert.equal(card.add(3).mark,'/');
assert.deepEqual(card.scores(0),[20,40,60]);
for(const [pins,marks,total] of [
  [[10,5,5],'X5/',20],[[10,10,7],'XX7',27],[[10,0,10],'X–/',20],
  [[7,3,10],'7/X',20],[[0,10,8],'–/8',18],[[9,0],'9–',9]
]){
  const c=complete([0,0,0,0,...pins]);
  assert.equal(c.total(0),total);
  assert.equal(pins.map((_,i)=>c.mark(pins,i)).join(''),marks)
}
assert.equal(complete(all(10,10),3,2).winner,null);
const versus=complete([10,8,2,10,6,2,10,8,2,10,10,10],3,2);
assert.equal(versus.winner,0);
assert.deepEqual(versus.scores(0),[30,58,78]);
assert.deepEqual(versus.scores(1),[16,24,54]);

assert.equal(RACK.length,10);
RACK.forEach((p,i)=>{
  assert(Math.abs(p.x)<HALF);
  approx(Math.min(...RACK.filter((_,j)=>i!==j).map(q=>Math.hypot(p.x-q.x,p.z-q.z))),.3048)
});
assert(speedFor(100)>speedFor(0));
assert.deepEqual(shotFor({aim:-1,hook:101,power:Infinity}),{aim:-.78,hook:100,power:0});
const straight=defaults(),slow={aim:0,power:15,hook:70},quick={...slow,power:100};
assert.equal(track(slow,.55),track(straight,.55));
assert(track(slow,1)>track(quick,1));
const guided={...quick,aim:lineFor(-.29,quick)};
approx(track(guided,1),-.29);
function shoot(s,shot,steps=[.016]){
  const standing=s.standing.length;
  assert(s.roll(shot));
  assert(!s.roll(shot));
  s.step(NaN);s.step(-1);
  assert.equal(s.time,0);
  let frame=0;
  while(s.phase==='rolling'){
    assert(s.time<7);
    s.step(steps[frame++%steps.length]);
    if(!s.past&&!s.gutter&&!s.touched){
      const b=s.ball.p;
      approx(b.x,track(shot,1-b.z/LENGTH));
      approx(s.ball.q.length(),1)
    }
  }
  assert.equal(s.phase,'sweep');
  assert(!s.roll());
  assert.equal(s.result.count+s.result.left.length,standing);
  for(const p of [...s.pins,s.ball]){
    assert(Number.isFinite(p.p.lengthSq()+p.w.lengthSq()+p.v.lengthSq()));
    approx(p.q.length(),1)
  }
  return s.result
}
const finish=s=>s.step(sweepTime+STEP);
const pocket={...straight,aim:.06};
const g=new BowlingGame(),events=[];
g.onEvent=type=>events.push(type);
assert.equal(shoot(g,pocket).count,10);
assert.equal(g.first,0);
assert(g.contacts>=5);
assert.equal(events[0],'release');
assert(events.includes('ball')&&events.includes('pin'));
assert.equal(events.at(-1),'sweep');
assert(g.pins.some(p=>p.up.y<0)); // observed tumble, not a scripted score
finish(g);
assert.equal(g.standing.length,10);
assert.equal(g.card.frame,1);
assert.equal(shoot(g,{...straight,aim:.035}).count,9);
finish(g);
assert.deepEqual(g.standing.map(p=>p.id),[6]);
const spare=shoot(g,{...straight,aim:g.standing[0].p.x});
assert.equal(spare.mark,'/');
finish(g);
assert.equal(g.card.frame,2);
for(let i=0;i<3;i++){
  assert.equal(shoot(g,pocket).count,10);finish(g)
}
assert(g.finished);
assert(!g.roll());
assert.deepEqual(g.card.scores(0),[20,40,70]);
g.reset(2);
assert.equal(g.card.total(0),0);
assert.equal(shoot(g,pocket).count,10);finish(g);
assert.equal(g.turn,1);
for(const sign of [-1,1]){
  const r=shoot(g,{...straight,aim:sign*.75});
  assert(r.gutter);
  assert.equal(r.count,0);
  assert.equal(g.first,null);
  finish(g)
}
assert.equal(g.turn,0);
assert.equal(g.card.frame,1);
const repeat=(shot,steps)=>{
  g.reset();
  const result=shoot(g,shot,steps);
  return [result,g.contacts,g.first,...g.pins.map(p=>p.p.toArray())]
};
let trials=0;
for(const aim of [-.39,-.077,0,.06,.21,.45])
  for(const hook of [-85,0,64])
    for(const power of [0,100]){
      const shot={aim,hook,power};
      assert.deepEqual(repeat(shot,[STEP*24]),repeat(shot,[.051,.008,.025,.014,.07]));
      trials++
    }
console.log('Tenpin scoring, multibody impacts, resets and '+trials+' mixed-timestep replays passed');
