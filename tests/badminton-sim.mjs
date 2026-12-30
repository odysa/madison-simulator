// Calls, serves, timing and footwork, all on the match the game runs.
import assert from 'node:assert/strict';
import {COURT,CORK,LINE,STEP} from '../src/badminton-flight.js';
import {SWING,SWEET,canHit} from '../src/badminton-reach.js';
import {Match} from '../src/badminton-sim.js';

const near=(a,b,tol,label)=>assert(Math.abs(a-b)<=tol,label+': '+a+' is not '+b+' ± '+tol);
const kinds=['high','soft','hard'];
const until=(m,done,limit=6)=>{
  const end=m.time+limit;
  while(!done()&&m.time<end)m.step(STEP);
  assert(done(),'timed out')
};
const serve=(m,kind='high',aim={x:0,d:0})=>{
  m.step(.25);m.step(.15);
  m.tap(m.score.server,kind,aim);
  while(m.phase==='serve')m.step(STEP)
};
// A rally where the far player is about to hit and nobody has pressed yet.
const facing=()=>{
  const m=new Match({mode:'pair',seed:4}),p=m.players[1];
  serve(m);until(m,()=>p.plan);
  return {m,p,reach:offset=>until(m,()=>m.time>=m.due(p)-SWING+offset)}
};

// Calls use where the path crosses the net and floor. This shuttle crosses
// 5 mm away at 25 m/s: 1.560 m at the tape, but 1.540 m when the step ends.
{
  const m=new Match({mode:'pair'});
  const fly=b=>{const c={x:0,vx:0,age:1,...b};return [m.fly(c),c]};
  assert.equal(fly({y:1.561,z:.005,vy:-5,vz:-25})[0],null);
  assert.equal(fly({y:1.53,z:.005,vy:-5,vz:-25})[0],'tape');
  assert.equal(fly({y:1.45,z:.005,vy:0,vz:-25})[0],'net');
  assert.equal(fly({x:3.2,y:3,z:.005,vy:0,vz:-25})[0],'post');
  const [call,c]=fly({x:2.6,y:.03,z:-3,vx:2.6,vy:-12,vz:0});
  assert.equal(call,'floor');near(c.x,2.6022,.0008,'landing point');assert(m.isIn(c.x,c.z));
  // Lines are in, on both sides of the court and of the service box.
  for(const s of [1,-1]){
    assert(m.isIn(s*(COURT.single+.01),3)&&!m.isIn(s*(COURT.single+.02),3));
    assert(m.isIn(0,s*(COURT.back+.01))&&!m.isIn(0,s*(COURT.back+.02)));
    const edge=LINE/2+CORK;
    assert(m.isIn(-s*(edge-.001),-3,s)&&!m.isIn(-s*(edge+.002),-3,s));
    assert(m.isIn(s,-1.98,s)&&!m.isIn(s,-1.9,s))
  }
}

for(let seed=1;seed<60;seed++){
  const m=new Match({mode:'pair',seed,server:seed%2});
  m.score.points=[seed%5,seed%3];m.serveUp();
  const a=m.players[m.score.server],b=m.players[1-m.score.server];
  assert.equal(Math.sign(a.x*a.side),m.score.right?1:-1);
  assert(a.x*b.x<0,'diagonal');assert(m.b.y<1.15,'height of the serve');
  for(const p of [a,b])assert(Math.abs(p.z)>COURT.short&&Math.abs(p.z)<COURT.back);
  serve(m,kinds[seed%3],{x:seed%2?1:-1,d:0});
  assert.equal(m.phase,'rally');assert(m.service)
}
// A good serve nobody returns scores and keeps the serve, even though the
// server has already run back to base.
let faults=0;
for(const auto of [true,false])for(const kind of kinds)for(const server of [0,1])
  for(const x of [-1,0,1])for(let seed=1;seed<7;seed++){
    const m=new Match({mode:'pair',seed,server,auto});
    let end;
    m.onEvent=(type,d)=>{if(type==='point')end=d};
    serve(m,kind,{x,d:0});
    for(let i=0;i<120&&!end;i++)m.step(1/30);
    if(end.why==='ace')assert.deepEqual([end.winner,m.score.server],[server,server]);
    else{faults++;assert(end.why==='net'||!m.isIn(end.x,end.z,m.box),kind+' '+end.why)}
  }
assert(faults<=4,faults+' of 216 serves missed');

// Aim is read at contact, one swing after letting go.
for(const x of [1,-1]){
  const {m,reach}=facing();
  let aim=0;
  reach(0);m.aimOf=()=>({x:aim,d:0});
  const start=m.time;
  m.tap(1,'high');aim=x;
  until(m,()=>m.strokes===2);
  assert(m.land.x*x>1);near(m.struck-start,SWING,STEP*2,'swing')
}
const timed=offset=>{
  const {m,reach}=facing();
  let word;
  reach(offset-.3);m.down(1,'high');reach(offset);m.up(1,'high',{x:0,d:0});
  m.onEvent=type=>{if(type==='hit')word=m.word};
  until(m,()=>m.strokes===2);
  return [m.shot.quality,word]
};
const [best,clean]=timed(0),[early]=timed(-.12),[late,word]=timed(.1),[close]=timed(SWEET*.6);
assert.equal(clean,'clean');assert.notEqual(word,'clean');
assert(best>.97&&close>.97);assert(early<best-.05&&late<best-.04);
{
  // Never letting go still swings, late and weaker.
  const {m}=facing();
  let last;
  m.down(1,'high');m.onEvent=type=>{if(type==='hit')last=m.word};
  until(m,()=>m.strokes===2);
  assert(m.shot.quality<.85);assert.equal(last,'late')
}
{
  // Let go early and the swing waits for the first moment it can connect.
  const {m,p,reach}=facing();
  reach(-.2);m.tap(1,'high');
  const {tc,C}=p.swing;
  assert(tc>p.hit.at+SWING+.1);assert.equal(tc,p.hit.tc);
  while(m.time+STEP<tc){m.step(STEP);assert(!canHit(p,m.b));assert.equal(p.swing.tc,tc)}
  m.step(STEP);assert.equal(m.strokes,2);near(m.struck,tc,1e-8,'contact');
  for(const k of ['x','y','z'])near(m.shot.contact[k],C[k],.001,'racket '+k)
}
{
  const {m}=facing();
  let misses=0;
  m.onEvent=type=>{if(type==='miss')misses++};
  m.tap(1,'high');until(m,()=>misses===1,1);
  assert(m.players[1].lock>0);assert.equal(m.strokes,1)
}
{
  // Out of turn, or without a press, nothing happens.
  const {m}=facing();
  for(let i=0;i<9;i++){m.tap(0,'high');m.step(.01)}
  assert.equal(m.strokes,1);
  m.up(1,'high');m.down(1,'high');m.up(1,'soft');
  assert(m.players[1].load&&!m.players[1].hit)
}
// Reach is long in front, shorter on the backhand and short behind.
for(const side of [1,-1]){
  const p={side,x:0,z:side*4},can=(r,f,y)=>canHit(p,{x:side*r,z:side*(4-f),y});
  assert(can(0,1.4,1)&&can(1.4,.2,1)&&can(-1.3,.2,1)&&can(1.6,.2,1.3)&&can(0,-.5,2));
  assert(!can(-1.6,.2,1.3)&&!can(0,-.9,1)&&!can(.5,-.9,1.4))
}
{
  let smashes=0,high=0;
  for(let seed=1;seed<40;seed++){
    const m=new Match({mode:'pair',seed}),p=m.players[1],over=()=>m.phase!=='rally';
    serve(m);until(m,()=>p.plan||over());
    if(!p.plan?.leap)continue;
    until(m,()=>m.time>=p.plan.leap.t-SWING-.4);m.down(1,'hard');
    until(m,()=>over()||m.time>=m.due(p)-SWING);m.up(1,'hard',{x:0,d:0});
    until(m,()=>m.strokes===2||over());
    if(m.strokes!==2)continue;
    smashes++;assert.equal(m.shot.type,'smash');
    if(m.shot.contact.y>2.6)high++
  }
  assert(smashes>10&&high/smashes>.8,high+' of '+smashes+' jump smashes')
}
{
  // Between points both players walk. Nobody jumps to the next spot.
  const m=new Match({mode:'watch',level:'easy',seed:3});
  let points=0,most=0,old=m.players.map(p=>[p.x,p.z]);
  m.onEvent=type=>{if(type==='point')points++};
  while(points<10&&m.time<400){
    m.step(1/60);
    m.players.forEach((p,i)=>{most=Math.max(most,Math.hypot(p.x-old[i][0],p.z-old[i][1]));old[i]=[p.x,p.z]})
  }
  assert(points>=10);assert(most<.16,'moved '+most+' m in a frame')
}
{
  // The change of ends comes with the point, and pause holds the next serve.
  const m=new Match({mode:'pair',target:11,server:0}),ends=[];
  m.score.points=[5,3];m.serveUp();
  m.onEvent=(type,d)=>{if(type==='point')ends.push(d.ends)};
  m.phase='rally';m.last=0;m.shot={type:'smash'};m.b.z=-3;m.ground();
  assert.deepEqual(ends,[true]);
  m.pause=true;for(let i=0;i<50;i++)m.step(.1);
  assert.equal(m.phase,'point');
  m.pause=false;m.step(.1);assert.equal(m.phase,'serve')
}
// Odd frame times are harmless and the frame rate changes nothing.
const m=new Match({mode:'watch'});
for(const v of [NaN,-1,undefined,0])m.step(v);
assert.equal(m.time,0);
m.step(1e9);assert(m.time<.26);
const replay=frame=>{
  const m=new Match({mode:'watch',seed:42}),log=[];
  m.onEvent=(type,d)=>{if(type==='hit')log.push(d)};
  for(let i=0;i<Math.round(20/frame);i++)m.step(frame);
  return [m.score.points,log]
};
assert.deepEqual(replay(1/60),replay(1/30));
console.log('Badminton rules passed')
