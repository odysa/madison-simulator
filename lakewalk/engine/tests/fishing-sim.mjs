import assert from 'node:assert/strict';
import {FishingLine} from '../src/fishing-sim.js';
import {AnglerLog,fish,lures,tackleById,fishAt,waterAt,fieldNote} from '../src/fishing-catch.js';
import {castLane} from '../src/fishing-water.js';

const w={waterways:{contains:()=>true,shore:{get:()=>[]}},collideWater:()=>null,deck:()=>.86,floor:()=>.86};
const lane={...castLane(w,{mode:'walk',x:147.8,z:-36.8,yaw:245}),start:5.35};
const rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const lure=tackleById('blade');
function setup(seed=3813,id='blade',log=new AnglerLog(null)){
  const events=[];
  const f=new FishingLine(w,{log,random:rng(seed),notify:event=>events.push(event)});
  f.events=events;f.ready(lane);f.select(id);
  return f
}
function cast(f){
  f.press();assert.equal(f.phase,'charging');
  f.tick(.38);f.tick(.38);f.release();
  assert.equal(f.phase,'flight');
  while(f.phase==='flight')f.tick(1/30);
  assert.equal(f.phase,'retrieve');
  assert.equal(f.distance,f.target)
}
function fishOn(f,dt=1/30,style='active'){
  cast(f);
  let landing,high=0;
  for(let t=0;t<=104&&!f.aiming;t+=dt){
    switch(f.phase){
      case 'retrieve':{
        const r=f.age;
        const reel=(
          f.lure.id==='jig'?r%1.1<.45:
          f.lure.id==='popper'?r%1.2<.27:
          f.lure.id==='spoon'?r%3.5<2.18:
          f.lure.id==='crank'?r%2.7<2.1:
          f.lure.id==='minnow'?r%2<.27||r%2>.5&&r%2<.77:true
        );
        if(reel)f.press();else f.release();
        break
      }
      case 'strike':
        if(f.age>.41){f.release();f.press()}
        break;
      case 'fight':
        if(style==='hold')f.press();
        else if(style==='slack'||f.tension>.8)f.release();
        else if(f.tension<.57)f.press();
        high=Math.max(high,f.tension);
        break;
      case 'landed':landing=f.fish;f.press();break
    }
    f.tick(dt);
    assert(Number.isFinite(f.tension+f.depth+f.distance+f.side+f.energy));
    assert(f.distance<=lane.end);
    assert(f.tension>=0&&f.tension<=1.16);
    assert(f.energy>=0&&f.energy<=1)
  }
  assert.equal(f.phase,'ready');
  return {landing,high}
}

const waiting=setup();
cast(waiting);
for(let i=0;i<50;i++)waiting.tick(.3);
assert.equal(waiting.phase,'retrieve','a dead spinner cannot draw a strike');
assert(waiting.depth>.45);
waiting.press();
while(waiting.phase==='retrieve')waiting.tick(.12);
assert.equal(waiting.phase,'strike');
waiting.press();
assert.equal(waiting.phase,'strike','holding is not a hook set');
for(let i=0;i<25;i++)waiting.tick(.12);
assert(waiting.events.includes('miss'));
waiting.recall();assert.equal(waiting.phase,'ready');
waiting.press();waiting.release(true);
assert.equal(waiting.phase,'ready','losing pointer capture cancels a cast');
waiting.leave();assert(!waiting.active);
const a=setup(),b=setup(81,'crank'),c=setup(900,'popper');
for(const f of [a,b,c]){
  cast(f);
  for(let i=0;i<14;i++)f.tick(.18)
}
assert(a.depth>.7&&b.depth===0&&c.depth===0);
b.press();b.tick(.34);b.tick(.34);assert(b.depth>.5);
b.release();b.tick(.33);b.tick(.33);assert(b.depth<.6);
const water=waterAt(w,lane,24);
assert(fishAt(water,lure,0,true).scores[4]>fishAt(water,lure,0,false).scores[4]);


// In the basin, a jig that reaches the suspended feeding band should
// out-fish the same cadence immediately after splashdown.
const basin=castLane(w,{mode:'kayak',x:-1650,z:-1690,yaw:38});
const column=waterAt(w,basin,22);
const nearSurface=fishAt(column,tackleById('jig'),.35,false);
const deep=fishAt(column,tackleById('jig'),8.25,false);
assert(column.depth>14&&deep.reach>nearSurface.reach+.54);
let dives=0,surfaceBites=0;
for(let i=0;i<24;i++){
  for(const wait of [0,14]){
    const f=setup(31152+5139*i,'jig');
    f.log.total=1;f.ready(basin);cast(f);
    for(let j=0;j<wait*10;j++)f.tick(.1);
    if(wait)assert(f.depth>7);
    for(let j=0;j<620&&f.phase==='retrieve';j++){
      if(j%11<4)f.press();else f.release();
      f.tick(.1)
    }
    if(f.phase==='strike'){
      if(wait)dives++;else surfaceBites++
    }
  }
}
assert(dives>surfaceBites+12);
const suspended=setup(103,'minnow');
suspended.ready(basin);cast(suspended);
suspended.threshold=1e4;
for(let i=0;i<300&&suspended.phase==='retrieve';i++){
  if(i%13<3)suspended.press();else suspended.release();
  suspended.tick(.085);
  assert(suspended.depth<=suspended.lure.dive+.2)
}

const species=new Set();
let breaks=0;
for(const tackle of lures)for(let i=0;i<24;i++){
  const f=setup(338+i*41137,tackle.id);
  const {landing}=fishOn(f,[1/60,1/24,1/12,.225][i%4]);
  assert(landing,tackle.id+' '+i+' '+f.hint+' '+f.events.join('/'));
  species.add(landing.species.id);
  assert(f.events.includes('returned'));
  assert.equal(f.log.total,1);
  assert(landing.mm>=landing.species.min&&landing.mm<=landing.species.max);
  assert(landing.best);
  assert(landing.note.dm>=landing.note.down&&landing.note.down>=0);
  assert(landing.note.name&&landing.note.late===false);
  assert.deepEqual(f.log.entries[landing.species.id].note,landing.note);
  const slack=setup(338+i*41137,tackle.id);
  assert(!fishOn(slack,1/15,'slack').landing);
  assert.match(slack.hint,/slipped/);
  const hold=setup(338+i*41137,tackle.id);
  const result=fishOn(hold,1/15,'hold');
  if(!result.landing){assert.match(hold.hint,/snapped/);breaks++}
}
assert.equal(species.size,fish.length);
assert(breaks>0&&breaks<144,'light fish can be landed by winding, strong fish run');
let stored='broken';
const storage={getItem:()=>stored,setItem:(_,value)=>stored=value};
const book=new AnglerLog(storage);
assert.equal(book.total,0);
book.select(tackleById('jig'));
const note=fieldNote(water,1.85,true);
book.landed({species:fish[0],mm:282,note});
const smaller={species:fish[0],mm:245};
book.landed(smaller);assert(!smaller.best);
const saved=new AnglerLog(storage);
assert.equal(saved.lure.id,'jig');
assert.equal(saved.total,2);
assert.equal(saved.entries.perch.mm,282);
assert.deepEqual(saved.entries.perch.note,note);
stored=JSON.stringify({entries:{perch:{mm:172,lure:'bad',count:1,note:{...note,name:'unknown'}}}});
assert.equal(new AnglerLog(storage).entries.perch.note,undefined);
stored='{"entries":{"perch":{"count":1,"mm":9898},"unknown":{"count":1,"mm":177}}}';
assert.equal(new AnglerLog(storage).total,0);
const blocked=new AnglerLog({getItem(){throw Error()},setItem(){throw Error()}});
blocked.landed({species:fish[0],mm:263});
assert.equal(blocked.total,1);
assert.equal(blocked.storage,null);
const quota=new AnglerLog({getItem:()=>null,setItem(){throw Error('quota exceeded')}});
quota.landed({species:fish[1],mm:163});
assert.equal(quota.total,1);
assert.equal(quota.storage,null);
console.log('Verified 432 strike and fight sequences across six lures,',species.size,'species and four frame rates.');
