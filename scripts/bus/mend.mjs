// Finds short waits at a stop that keep the buses of a day out of trouble.
import {overlap} from '../../src/bus-chassis.js';
import {Fleet,STEP} from './drive.mjs';
const MINUTE=Math.round(60/STEP);
const BACK=[2,4,7,11,16,24],WAIT=[20,40,70]; // minutes before, seconds

/** Buses in each other, or standing long in the middle of a trip. */
export function* trouble(fleet){
  const l=fleet.buses.filter(b=>!b.waiting);
  for(let i=0;i<l.length;i++){
    const a=l[i];if(a.stuck>90&&!a.first)yield [a];
    for(let j=i+1;j<l.length;j++){
      const b=l[j];if(Math.abs(a.x-b.x)>30||Math.abs(a.z-b.z)>30)continue;
      if(overlap(a,b)>0&&a.line.raised(a.s)===b.line.raised(b.s))yield [a,b]
    }
  }
}
const busy=f=>f.buses.length||f.next<f.duties.length;
// Drives on from step k until there is trouble; returns that step.
function clean(f,k,end){
  for(;k<end&&busy(f);k++){f.step(k);if(!trouble(f).next().done)return k}
  return end
}
/** Drives a day. Wherever buses get into trouble it goes back some minutes
 *  and lets one of them wait a little. Returns [{bus, after, wait}]: bus
 *  waits `wait` seconds more at its first stop after second `after`. */
export function mend(net,kind,say){
  let now=new Fleet(net,kind),k=Math.floor(now.duties[0].begin/STEP);
  const marks=[];
  while(busy(now)){
    if(!marks.length||k-marks.at(-1).k>=2*MINUTE){
      marks.push({k,fleet:now.copy()});if(marks.length>16)marks.shift()
    }
    now.step(k++);
    const who=trouble(now).next().value;if(!who)continue;
    // the way through the next ten minutes that stays clean the longest
    const end=k+10*MINUTE;let best=null;
    const tries=BACK.flatMap(back=>WAIT.flatMap(wait=>who.map(b=>
      ({bus:b.id,after:Math.round((k-back*MINUTE)*STEP),wait}))));
    for(const hold of tries){
      const mark=marks.findLast(m=>m.k*STEP<=hold.after+1);if(!mark)continue;
      const f=mark.fleet.copy();f.holds.push({...hold});
      const till=clean(f,mark.k,end);
      if(!best||till>best.till)best={till,mark,hold};
      if(till===end)break
    }
    if(!best||best.till<k){
      say(`nothing helps at step ${k}: `+who.map(b=>b.line.key+' '+Math.round(b.s)).join(', '));
      for(let i=0;i<5*MINUTE&&busy(now);i++)now.step(k++);
      continue
    }
    now=best.mark.fleet.copy();now.holds.push({...best.hold});k=best.mark.k;
    while(marks.at(-1).k>k)marks.pop();
    say(JSON.stringify(best.hold))
  }
  return now.holds.map(({bus,after,wait})=>({bus,after,wait}))
}
