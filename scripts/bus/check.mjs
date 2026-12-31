// Looks at a finished day as the game will play it, from the stored file
// alone: no early departure, no red light, no two buses in each other, no
// long stand, and no bus that comes out of nothing or jumps.
import {STEP,at} from '../../src/bus-plan.js';
import {body,follow,overlap} from '../../src/bus-chassis.js';
import {signalPhase} from '../../src/road-controls.js';
const QUICK=4,HARD=7;            // m/s2, up and down

/** Steps through a stored day. each(buses,k) sees the bodies out there. */
export function play(plan,from,to,each){
  const out=[],list=[...plan.duties].sort((a,b)=>a.begin-b.begin);let next=0;
  for(let k=Math.ceil(from/STEP);k*STEP<=to;k++){
    const t=k*STEP;
    while(next<list.length&&list[next].begin<=t){
      const duty=list[next++];if(duty.end>=t)out.push({duty,at:{},body:body(duty.kind)})
    }
    for(let i=0;i<out.length;i++){
      const b=out[i];
      if(!at(b.duty,t,b.at)){out.splice(i--,1);continue}
      follow(b.body,b.at.line,b.at.s,b.at.win)
    }
    each(out,k)
  }
}
/** Every printed departure with the second at which the bus really leaves,
 *  and every arrival at a last stop: {run, stop, s, due, left, doors}. */
export function printed(plan){
  const list=[];
  for(const d of plan.duties)for(const leg of d.legs){
    const {run,line,t,s,open}=leg;
    run.s.forEach((m,n)=>{
      if(m<0||m>line.length)return;
      const end=n===run.s.length-1&&!run.leaves;
      // a bus with time to rest may stand up to 28 m beyond its first stop
      const off=n?m:Math.max(m,s[leg.from]);
      let i=leg.from;while(i<leg.to&&s[i]<off+(end?-1.5:.6))i++;
      if(i===leg.to&&end)return;
      let left=t[Math.min(i,leg.to-1)],doors=false;
      if(!end&&i>leg.from){
        // it leaves when it starts to move from its last stand before that
        let j=i-1;while(j>leg.from&&s[j]!==s[j-1])j--;left=t[j]
      }
      for(let j=leg.from;j<leg.to&&t[j]<left+.1;j++)if(open[j]&&s[j]>m-50)doors=true;
      list.push({leg,run,stop:run.stop[n],s:m,end,due:run.minute[n]*60,left,doors})
    })
  }
  return list
}
export function check(plan,{from=0,to=1e6,every=1}={}){
  const faults=[],pairs=new Map(),seen=new Map();let lights=0,fastest=0,hardest=0;
  from=Math.max(from,Math.min(...plan.duties.map(d=>d.begin)));
  to=Math.min(to,Math.max(...plan.duties.map(d=>d.end)));
  const fault=(what,b,t,text)=>faults.push({what,second:t,line:b.at?.line.key??b.line.key,
    s:Math.round(b.at?.s??b.s),x:Math.round(b.body?.x??0),z:Math.round(b.body?.z??0),text});
  play(plan,from,to,(buses,k)=>{
    const t=k*STEP;
    for(const b of buses){
      const o=seen.get(b.duty),{s,v,line,leg}=b.at,nose=s+b.duty.kind.front;
      const {fx,fz}=b.body;
      if(o){
        const far=Math.hypot(fx-o.fx,fz-o.fz);
        if(far>Math.max(v,o.v)*STEP+.5)fault('jump',b,t,far.toFixed(1)+' m');
        const more=(v-o.v)/STEP;
        fastest=Math.max(fastest,more);hardest=Math.max(hardest,-more);
        if(more>QUICK||more<-HARD)
          fault('jerk',b,t,o.v.toFixed(1)+' to '+v.toFixed(1)+' m/s');
        if(o.leg===leg&&s<o.s-.011)fault('backwards',b,t,(o.s-s).toFixed(2)+' m');
        // over to another line: the same metres, counted on the new one
        const was=o.leg===leg?o.nose:nose-far;
        for(const l of line.lights)if(l.s>=was&&l.s<nose){
          lights++;
          if([-2,0,2].every(e=>signalPhase(t+e*STEP,l.axis)==='red'))fault('red light',b,t,'')
        }
      }
      if(o)Object.assign(o,{leg,s,v,nose,fx,fz});else seen.set(b.duty,{leg,s,v,nose,fx,fz})
    }
    if(k%every)return;
    for(let i=0;i<buses.length;i++)for(let j=i+1;j<buses.length;j++){
      const a=buses[i],b=buses[j];
      if(Math.abs(a.body.x-b.body.x)>30||Math.abs(a.body.z-b.body.z)>30)continue;
      const deep=overlap(a.body,b.body);
      if(deep<=0||a.at.line.raised(a.at.s)!==b.at.line.raised(b.at.s))continue;
      const key=a.duty.id+' '+b.duty.id,p=pairs.get(key);
      if(p&&k-p.last<150){p.deep=Math.max(p.deep,deep);p.last=k;p.steps++}
      else{
        if(p)p.closed=true;
        const q={a:a.duty,b:b.duty,la:a.at.leg,lb:b.at.leg,first:k,last:k,steps:1,deep,
          x:Math.round(a.body.x),z:Math.round(a.body.z)};
        pairs.set(p?key+' '+k:key,q);if(p)pairs.set(key,q)
      }
    }
  });
  const touches=[...new Set(pairs.values())];
  for(const p of touches)faults.push({what:'touch',second:p.first*STEP,
    line:p.la.line.key+' + '+p.lb.line.key,x:p.x,z:p.z,s:0,
    text:p.deep.toFixed(2)+' m for '+(p.steps*STEP*every).toFixed(1)+' s'});
  // from one edge of the map to the other
  for(const d of plan.duties){
    const a=d.legs[0],b=d.legs.at(-1);
    for(const [l,i,what] of [[a,a.from,'appears'],[b,b.to-1,'vanishes']]){
      const {line,t,s}=l,p=line.at(s[i]);
      if(s[i]<-15||s[i]>line.length+15||t[i]<from||t[i]>to)continue;
      faults.push({what,second:t[i],line:line.key,s:Math.round(s[i]),
        x:Math.round(p.x),z:Math.round(p.z),text:''})
    }
  }
  // stands in the middle of a trip, without the time for a printed minute
  const stands=[],times=printed(plan);
  for(const d of plan.duties)for(const leg of d.legs){
    const {t,s,open,run,line}=leg;let i=leg.from;
    // Before its first departure a bus rests, and may move up in the row.
    if(!run.enters){
      const turns=line.lead&&s[i]<run.s[0]-60,start=(turns?0:run.s[0])+.6;
      while(i<leg.to-1&&(s[i]<start||s[i+1]===s[i]))i++
    }
    for(;i<leg.to-1;i++){
      if(s[i+1]!==s[i]||t[i]<from||t[i]>to)continue;
      let j=i,doors=0;while(j<leg.to-1&&s[j+1]===s[i]){if(open[j])doors+=t[j+1]-t[j];j++}
      const n=run.s.findIndex(m=>Math.abs(m-s[i])<30&&m>=0);
      // waiting for the printed minute is no jam
      const rest=n>=0?Math.max(0,Math.min(t[j],run.minute[n]*60+60)-t[i]):0;
      const long=t[j]-t[i]-(doors?rest:0);
      if(long>60)stands.push({leg,s:s[i],second:t[i],long,doors});i=j-1
    }
  }
  for(const o of stands)if(o.long>100)faults.push({what:'stand',second:o.second,
    line:o.leg.line.key,s:Math.round(o.s),x:0,z:0,text:o.long.toFixed(0)+' s'});
  for(const p of times){
    if(p.left<from||p.left>to)continue;
    if(!p.end&&p.left<p.due-.05)faults.push({what:'early',second:p.left,line:p.run.line.key,
      s:Math.round(p.s),x:0,z:0,text:(p.due-p.left).toFixed(1)+' s'});
    if(!p.end&&!p.doors)faults.push({what:'doors shut',second:p.left,line:p.run.line.key,
      s:Math.round(p.s),x:0,z:0,text:''})
  }
  const night=times.filter(p=>!p.end&&p.run.route==='80'&&p.due>=19*3600);
  const tardy=night.filter(p=>p.left-p.due>120).length;
  if(night.length&&tardy>night.length*.1)faults.push({what:'late 80s at night',second:0,
    line:'80',s:0,x:0,z:0,text:`${tardy} of ${night.length} over 2 minutes`});
  return {faults,touches,stands,times,lights,fastest,hardest}
}
