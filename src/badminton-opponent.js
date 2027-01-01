// The computer runs, reaches and hits through the same code as a visitor. It
// never changes the score or the flight, and it never reads a key press. It
// sees your racket go back, as a person would.
import {SWING,HOLD,TOP,LEAP,HUMAN,canHit,span} from './badminton-reach.js';
import {COURT,clamp,mix,classify,plan,trace,rough} from './badminton-flight.js';

// lunge: extra reach, 1 for a visitor. quality and spread: how cleanly it
// hits. look: how much planning counts against heat, a random choice.
// read: how often it recognizes your stroke. stamina: rallies tire it.
// World championship singles players start moving about .25 s after the hit.
// https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0316632
export const LEVELS={
  easy:{react:.35,speed:3.95,accel:9.5,lunge:.62,quality:.68,spread:.13,wide:.6,power:.35,
    look:.35,heat:1.1,read:0,adapt:.3,leave:.35,jump:0,stamina:10},
  medium:{react:.25,speed:4.45,accel:11,lunge:.76,quality:.86,spread:.13,wide:.88,power:.7,
    look:.8,heat:.52,read:.3,adapt:.4,leave:.75,jump:.35,stamina:16},
  hard:{react:.23,speed:4.65,accel:12.2,lunge:.9,quality:.9,spread:.09,wide:1,power:.84,
    look:1,heat:.37,read:.7,adapt:.9,leave:.94,jump:.8,stamina:26}
};
const average=()=>.5;
const home={smash:3.5,drive:3.6,kill:3,push:3.7,net:2.65,block:3.2,drop:3.3};
const risks={smash:.16,drop:.15,net:.12,block:.1,drive:.12,kill:.05,push:.1,clear:.03,lift:.03};

// Where to wait. Shift toward the side and depth the other player favors.
export function anticipate(game,p,spot){
  const o=game.players[1-p.i],{skill}=p;
  spot.x+=skill.adapt*.4*o.habit;spot.z+=skill.adapt*.7*o.depth;
  // A backswing takes a moment before it gives the stroke away.
  if(o.load&&game.time-o.load.at>.17){
    if(p.watched!==o.load){p.watched=o.load;p.sees=game.random()<skill.read}
    if(p.sees)spot.z+={soft:-1,high:.6,hard:.3}[o.load.kind]
  }
  if(game.level==='easy')return;
  // Repeat one side or one stroke and the computer waits there, which leaves
  // the other side open.
  if(game.level==='medium')spot.z-=.24;
  else if(!p.sees)spot.z+=.12;
  spot.x=mix(spot.x,1.45*o.lane,clamp((o.streak-2)*.28));
  spot.z=mix(spot.z,o.lastKind==='soft'?2.15:o.lastKind==='hard'?3.7:4.55,clamp((o.repeat-2)*.4))
}

// List the shots worth a look. ponder() then scores one every other step.
export function decide(game,p){
  const t=p.plan,{skill}=p,{random,land}=game,box=game.service?game.box:0;
  const margin=Math.max(Math.abs(land.x)-COURT.single,Math.abs(land.z)-COURT.back);
  if(!land.hit&&!game.isIn(land.x,land.z,box)&&(margin>.12||box)&&random()<skill.leave){
    t.skip=true;return
  }
  p.jumping=!!t.leap&&t.spare>.3&&random()<skill.jump;
  if(game.mode==='practice'){
    t.kind=game.feed;t.aim={x:random()*1.6-.8,d:0};return
  }
  // Punish a run of high shots with a full smash to either side.
  const o=game.players[1-p.i];
  t.attack=game.level!=='easy'&&o.lastKind!=='soft'&&o.repeat>=4&&t.y>2.1&&t.spare>.3;
  if(t.attack&&t.leap)p.jumping=true;
  t.kind='high';t.aim={x:0,d:0};t.best=-Infinity;
  const q=t.queue=[];
  for(const x of [-1,-.5,0,.5,1])q.push(['high',x,.3],['soft',x,0],['hard',x,-.4],['hard',x,.6]);
  for(let i=q.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [q[i],q[j]]=[q[j],q[i]]
  }
}

// How uncomfortable would this shot make the next one for the other player?
function ponder(game,p){
  const t=p.plan;
  if(!t?.queue?.length)return;
  const [kind,x,d]=t.queue.pop(),{skill}=p;
  const c=p.jumping&&kind==='hard'&&t.leap?t.leap:{x:t.sx,y:t.y,z:t.sz};
  const type=classify(kind,c.y,Math.abs(c.z));
  const aim={x:x*(t.attack?1:skill.wide),d:t.attack&&type==='smash'&&d<0?-1:d};
  if(type==='push'&&d<0)return;
  const o=game.players[1-p.i],back=game.base(o);
  const value=rough(()=>{
    const power=t.attack?1:skill.power*(t.spare>.25?1:.5);
    const path=trace(c,plan(kind,c,p.side,aim,1,average,{power}));
    // By then the other player is partway back to base.
    const left=clamp(t.t-game.time),far=Math.hypot(back.x-o.x,back.z-o.z);
    const step=far?Math.min(1,left*3.6/far):0;
    const ghost={side:o.side,x:mix(o.x,back.x,step),z:mix(o.z,back.z,step),
      vx:step<1?(back.x-o.x)/far*3:0,vz:step<1?(back.z-o.z)/far*3:0};
    const a=game.intercept(ghost,path,0,HUMAN,HUMAN.react+.06);
    let v=0;
    if(!a||a.spare<-.12)v=3;
    else{
      v=a.spare<.06?1.7:a.spare<.2?.8:-.25*Math.min(a.spare,1);
      // A fast shot comes back fast. Leave time to recover.
      const recover=Math.hypot(c.x,Math.abs(c.z)-(home[type]||4.05))/skill.speed+.3;
      v-=1.6*Math.max(0,recover-a.t);
      const depth=Math.abs(a.sz);
      v+=depth<1.7&&a.y>1.5?-1.5:a.y<.9?(a.spare<.2?.7:.3):a.y<1.7?(a.spare<.2?.35:.1):
        a.y>2.2?(depth<4.6?-1.1:depth<5.3?-.3:.2):0;
      if(t.spare<.08)v+=kind==='high'?1:kind==='hard'?-.5:.1
    }
    const deep=Math.max(0,Math.abs(c.z)-4.6);
    const risk=risks[type]+(Math.abs(x)===1?.06:0)+(type==='smash'?deep*.14:type==='drop'?deep*.05:0);
    if(type==='clear'&&game.level!=='easy')v+=Math.abs(c.z)>4.8?(game.level==='hard'?1.4:1.14):.25;
    if(t.attack&&type==='smash'&&Math.abs(x)===1)v+=d<0?2:1;
    return v-.9*skill.adapt*p.used[kind]-(risk+1.5*game.fuss(kind,c))*(1.25-skill.quality)*9
  });
  const whim=-Math.log(-Math.log(clamp(game.random(),1e-6,1-1e-6)));
  const score=skill.look*value+skill.heat*whim*.5+(kind==='high'?.25*(1-skill.look):0);
  if(score>t.best){t.best=score;t.kind=kind;t.aim=aim}
}

export function think(game,p){
  const t=p.plan;
  if(!t||t.skip||game.dead)return;
  if(game.ticks%2===p.i)ponder(game,p);
  const {time}=game,{skill}=p;
  const lead=SWING+HOLD*(t.attack?1:skill.power)+.08;
  if(!p.load&&!p.hit&&time>game.due(p)-lead)p.load={kind:t.kind,at:time};
  if(p.load)p.load.kind=t.kind;
  if(p.hit||time<game.due(p)-SWING)return;
  const c=game.at(time+SWING)||game.b;
  if(!canHit(p,c,p.jumping?LEAP:TOP)){
    if(time<t.t+.25)return;
    // Let a shuttle go rather than swing at the air.
    if(span(p,c)>2.3){t.skip=true;p.load=null;return}
  }
  const power=t.attack?1:skill.power*clamp(.35+t.spare*2);
  p.load=null;
  game.release(p,t.kind,power,t.aim,false,p.jumping&&t.kind==='hard'&&!!t.leap)
}
