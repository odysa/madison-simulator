// Keeps a driven day as few points: from each point the longest drive whose
// formula (src/bus-plan.js) stays close to the bus that was driven.
import {gzipSync} from 'node:zlib';
import {STEP,drive,driven} from '../../src/bus-plan.js';
const CLOSE=1.5,QUICK=1.5;       // metres and m/s
const tenth=v=>Math.round(v*10)/10;

/** Give its step() to a Fleet. legs: what every bus did on every trip. */
export class Recorder{
  constructor(){this.legs=new Map()}
  step(buses,k){
    for(const b of buses){
      if(b.waiting)continue;
      const key=b.id*64+b.n;let g=this.legs.get(key);
      if(!g){
        // over to another line while it drives: both know this moment
        const o=b.v>0&&this.legs.get(key-1);
        if(o)o.s.push(o.s.at(-1)+(o.v.at(-1)+b.v)*.5*STEP),o.v.push(b.v),o.open.push(0);
        this.legs.set(key,g={bus:b.id,n:b.n,long:b.duty.long,trip:b.trip,
          line:b.line,first:k,s:[],v:[],open:[],wins:[]})
      }
      if(b.win&&g.wins.at(-1)?.[0]!==b.win[0])g.wins.push(b.win);
      g.s.push(b.s);g.v.push(b.v);g.open.push(b.dwell>=0?1:0)
    }
  }
}
export const point=(g,i)=>({k:g.first+i,s:tenth(g.s[i]),
  v:g.open[i]?0:tenth(g.v[i]),open:g.open[i]});
function fits(g,i,j){
  const a=point(g,i),b=point(g,j),p={},far=b.s-a.s;
  if(far<=0)return !far&&Math.abs(g.s[j]-g.s[i])<.1;
  if((b.v**2-a.v**2)/(2*far)>1.1)return false;
  // f: how much slower than the formula, or a bus would jump in its speed
  const d=drive(g.line,a.s,a.v,b.s,b.v,(j-i)*STEP),slack=far<3?.08:.02;
  if(Math.abs(d.f-1)>slack)return false;
  for(let k=i+1;k<j;k++){
    driven(d,(k-i)*STEP,p);
    if(Math.abs(p.s-g.s[k])>CLOSE||Math.abs(p.v-g.v[k])>QUICK)return false
  }
  return true
}
/** The points of a trip: every stand and every change of the doors exactly,
 *  the drives between them as long as they fit. */
export function points(g){
  const N=g.s.length,list=[point(g,0)],still=i=>g.v[i]===0;
  const near=(i,j)=>still(j)&&Math.abs(g.s[j]-g.s[i])<.08;
  const same=(i,j)=>near(i,j)&&g.open[j]===g.open[i];
  for(let i=0;i<N-1;){
    let j=i+1,s=null;
    if(still(i)&&near(i,j)){
      // a stand ends where the doors change or the bus moves; the centimetres
      // that it creeps on do not count
      while(j<N-1&&same(i,j))j++;
      if(!near(i,j)&&j>i+1)j--;
      if(near(i,j))s=list.at(-1).s
    }else{
      let end=i+1;while(end<N-1&&!(still(end)&&(still(end+1)||g.open[end])))end++;
      // twice as far each time, then halve; at first from the largest steps
      let good=i+1;
      for(let wide=Math.min(end-i,32);wide>1;wide>>=1)
        if(fits(g,i,i+wide)){good=i+wide;break}
      while(good<end){
        const next=Math.min(end,i+(good-i)*2);
        if(fits(g,i,next)){good=next;continue}
        let a=good,b=next;while(b-a>1){const m=a+b>>1;if(fits(g,i,m))a=m;else b=m}
        good=a;break
      }
      j=good
    }
    list.push(point(g,j));if(s!==null)list.at(-1).s=s;i=j
  }
  return list
}
/** Adds the driven step k to a trip. */
export function pin(g,k){
  const i=g.points.findIndex(p=>p.k>=k);
  if(i<1||g.points[i].k===k)return 0;
  const p=point(g,k-g.first),[a,b]=[g.points[i-1],g.points[i]];
  if(a.s===b.s)p.s=a.s;
  g.points.splice(i,0,p);return 1
}

/** The bytes of a stored day, as readPlan() in src/bus-plan.js reads them.
 *  legs: in the order of the buses and their trips. */
export function pack(kind,stamp,legs){
  const heads=[],K=[],S=[],V=[];
  legs.forEach((g,i)=>{
    heads.push(legs[i-1]?.bus===g.bus?1:0,g.long?1:0,g.trip.run.id,g.first,
      g.points.length,g.wins.length);
    for(const [a,b,c] of g.wins)heads.push(Math.round(a*10),
      Math.round(b*10)-Math.round(a*10),Math.round(c*10));
    let k=g.first,s=0;
    for(const p of g.points){
      const m=Math.round(p.s*10);K.push(p.k-k);S.push(m-s);k=p.k;s=m;
      V.push(p.open?-1:Math.round(p.v*10))
    }
  });
  const out=[...Buffer.from(JSON.stringify({kind,stamp,legs:legs.length,points:V.length})+'\n')];
  for(const list of [heads,K,S,V])for(let n of list){
    n=n<0?-2*n-1:2*n;while(n>127){out.push(n&127|128);n=Math.floor(n/128)}out.push(n)
  }
  return gzipSync(Uint8Array.from(out),{level:9})
}
