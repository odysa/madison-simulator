// node scripts/bus-lines.mjs
// Packs the bus lines and the printed times for the game. Reads
// scripts/bus/lines.json and times.json, looks up lights, stop signs, speed
// limits and bridges along each line in the map of the game, and writes
// public/world/bus-lines.gz and bus-times.gz. Then run bus-plan.mjs.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Campus,closest} from '../src/geo.js';
import {approaches} from '../src/road-controls.js';
import {stopApproaches} from '../src/stops.js';
import {isStateRoad} from '../src/state-street.js';
import {upperLevel} from '../src/overpasses.js';
import {spline,network,PAD} from '../src/bus-net.js';

const at=n=>new URL('../'+n,import.meta.url);
const source=n=>JSON.parse(readFileSync(at('scripts/bus/'+n+'.json')));
const load=n=>gunzipSync(readFileSync(at('public/world/'+n+'.gz')));
const w=new Campus(JSON.parse(load('campus')),new Int16Array(load('height').buffer));
const ways=source('lines'),times=source('times'),round=(v,k=10)=>Math.round(v*k)/k;
const fail=text=>{throw Error(text)};

// Waiting lines of the game: is it a light or a stop sign that stands there?
const bars=[...approaches(w).near(-1200,0,9000)].map(b=>{
  let best=4;let kind='';
  for(const [k,x,z] of w.props)if(k==='stop'||k==='traffic_signals'){
    const a=(x-b.x)*b.u+(z-b.z)*b.v,l=Math.abs((z-b.z)*b.u-(x-b.x)*b.v);
    if(a>=-3&&a<=26&&l<=4&&Math.abs(a)+l<(kind?best:1e9)){best=Math.abs(a)+l;kind=k}
  }
  return {...b,kind}
});
const signs=stopApproaches(w);

function street(p,last){
  let best=1e9,name='';
  for(const r of w.street.near(p.x,p.z,8)){
    if(!(r[0]<=3||r[0]===4&&isStateRoad(r[3],r[4])))continue;
    const e=closest(r[4],p.x,p.z);if(e.dist>7)continue;
    const c=Math.abs(Math.cos(e.angle)*p.u+Math.sin(e.angle)*p.v);if(c<.6)continue;
    const score=e.dist+(1-c)*6-(r[3]===last?2:0);
    if(score<best){best=score;name=r[3]}
  }
  return name
}
const ids=Object.keys(ways.poles),kinds=['','rapid','busy','terminal'];
function line(d){
  const nodes=d.way.join(' ').split(' ').map(p=>p.split(',').map(Number));
  const {x,z,length}=spline(nodes),n=x.length,used=new Set();
  const spot=i=>{
    const a=Math.max(0,i-2),b=Math.min(n-1,i+2),u=x[b]-x[a],v=z[b]-z[a],l=Math.hypot(u,v);
    return {x:x[i],z:z[i],u:u/l,v:v/l}
  };
  const lights=[],stop=[],speeds=[],deck=[];let name='',top=null;
  for(let i=0;i<n;i++){
    const p=spot(i);
    for(const b of bars){
      if(used.has(b)||Math.abs(b.x-p.x)>9||Math.abs(b.z-p.z)>9)continue;
      const a=(p.x-b.x)*b.u+(p.z-b.z)*b.v,l=(p.z-b.z)*b.u-(p.x-b.x)*b.v;
      const c=p.u*b.u+p.v*b.v;
      if(Math.abs(a)>.6||c<.75||l<b.left-1.5||l>b.right+1.5)continue;
      used.add(b);
      if(b.kind==='stop')stop.push(i-a/c);
      else lights.push([i-a/c,Number(Math.abs(p.v)>Math.abs(p.u)),0])
    }
    for(const b of signs)if(!used.has(b)&&Math.hypot(b.x-p.x,b.z-p.z)<4&&
      Math.abs((p.x-b.x)*b.u+(p.z-b.z)*b.v)<.6&&b.u*p.u+b.v*p.v>.8){
      used.add(b);if(!stop.some(s=>Math.abs(s-i)<16))stop.push(i)
    }
    name=street(p,name)||name;
    const v=ways.speeds[name]??25;if(v!==speeds.at(-1))speeds.push(i,v);
    // a bridge counts only when it carries on from the height just before
    const ground=w.floor(p.x,p.z),up=name==='Campus Drive'?upperLevel(p.x,p.z):null;
    const y=up!==null&&(top===null||Math.abs(up-top)<.6)?up:ground;
    if(y!==ground){if(deck.at(-1)===i-1)deck[deck.length-1]=i;else deck.push(i,i)}
    top=y
  }
  for(const [[a,b],lines] of ways.masts){
    if(!lines.includes(d.line))continue;
    let best=16,k=0;
    for(let i=0;i<n;i++){const e=Math.hypot(x[i]-a,z[i]-b);if(e<best){best=e;k=i}}
    if(k<34||lights.some(o=>o[0]>k-45&&o[0]<k+12))continue;
    const p=spot(k-14);lights.push([k-14,Number(Math.abs(p.v)>Math.abs(p.u)),1])
  }
  const stops=d.stops.map(t=>{
    const [id,s,kind='']=t.split(' '),n=ids.indexOf(id),k=kinds.indexOf(kind);
    if(n<0||k<0)fail(d.line+': unknown stop '+t);
    const p=spot(Math.min(x.length-1,Math.round(s))),[a,b]=ways.poles[id];
    return [n,+s,k,Number((b-p.z)*p.u-(a-p.x)*p.v<0)]
  });
  const way=[];let a=0,b=0;
  for(const p of nodes){
    const u=Math.round(p[0]*20),v=Math.round(p[1]*20);way.push(u-a,v-b);a=u;b=v
  }
  const low=l=>Math.floor(Math.min(...l))-20,high=l=>Math.ceil(Math.max(...l))+20;
  return {key:d.line,route:d.route,...d.long&&{long:1},...d.lead&&{lead:d.lead},
    length:round(length,1000),box:[low(x),low(z),high(x),high(z)],stops,speeds,deck,
    lights:lights.sort((a,b)=>a[0]-b[0]),signs:stop.sort((a,b)=>a-b),way}
}
const lines=ways.lines.map((d,i)=>'as' in d?
  {key:d.line,route:d.route,as:ways.lines.findIndex(o=>o.line===d.as)}:line(d));
const poles=ids.map(id=>[id,times.names[id]??fail('no name for '+id),
  ...ways.poles[id].map(v=>round(v)),0,0]);

// A bus that waits at a light must not stand where other buses turn:
// move its waiting line back until it is out of their way.
function setBack(net){
  const cells=new Map(),cell=(x,z)=>Math.floor(x/12)+','+Math.floor(z/12);let moved=0;
  const own=net.lines.filter((l,i)=>!('as' in lines[i]));
  for(const l of own){
    const r=l.sweep();
    for(let i=PAD;i<l.count-PAD;i+=2){
      const k=cell(r.x[i],r.z[i]);if(!cells.has(k))cells.set(k,[]);cells.get(k).push([l,i])
    }
  }
  for(const l of own){
    const clear=s=>{
      const p=l.at(s-1.9);
      for(let a=-12;a<=12;a+=12)for(let b=-12;b<=12;b+=12)
        for(const [m,i] of cells.get(cell(p.x+a,p.z+b))??[]){
          if(m===l&&Math.abs(i-PAD-s)<30)continue;
          const r=m.sweep();
          if(Math.hypot(r.x[i]-p.x,r.z[i]-p.z)>2.75+r.wide[i])continue;
          const q=m.at(i-PAD);if(q.dx*p.dx+q.dz*p.dz<.9)return false
        }
      return true
    };
    const back=s=>{
      const floor=Math.max(0,...l.stops.map(o=>o.s+l.kind.front)
        .filter(o=>o<s-1).map(o=>o+.8));let n=0;
      while(n<18&&s-n>floor&&!clear(s-n))n++;
      if(n&&clear(s-n)){moved++;s-=n}return round(s)
    };
    const d=lines[l.i];
    d.lights=d.lights.map(([s,...rest])=>[back(s),...rest]);d.signs=d.signs.map(back)
  }
  return moved
}
const net=network({stops:poles,lines}),moved=setBack(net);
for(const o of net.stops){
  const {line,s}=o.calls[0]??fail('no line stops at '+o.id),p=line.at(s);
  poles[o.i].splice(4,2,round(p.dx,1000),round(p.dz,1000))
}

// ---- trips
const minute=t=>{
  const [,h,m,half]=/^(\d+):(\d\d)([ap])$/.exec(t)??fail('no time: '+t);
  const v=h%12*60+ +m+(half==='p'?720:0);return v<240?v+1440:v
};
const kindsOfDay=['class','friday','saturday','sunday','break','break-saturday',
  'break-sunday','holiday'];
const texts=[],groups=new Map();let trips=0;
for(const t of times.tables){
  const n=lines.findIndex(l=>l.key===t.line),l=net.lines[n]??fail('no line '+t.line);
  const days=t.days.split(' ').reduce((a,d)=>
    a|(kindsOfDay.includes(d)?1<<kindsOfDay.indexOf(d):fail('no day '+d)),0);
  let from=-1;
  const s=t.points.map(p=>{
    const m=/ ([+-]\d+)$/.exec(p);
    if(m)return m[1]<0?+m[1]:round(l.length+ +m[1]);
    const o=l.stops.find(o=>o.stop.id===p&&o.s>from)??fail(t.line+' has no stop '+p);
    return from=o.s
  });
  for(const [name,rows] of Object.entries(t.trips)){
    const [,label,text]=/^(\S+) (.+)$/.exec(name);
    if(/ or |ending|\bstop\b/i.test(text)||text!==text.toUpperCase())fail('sign: '+text);
    if(!label.startsWith(l.route))fail(t.line+' has the sign '+name);
    let sign=texts.findIndex(o=>o[0]===label&&o[1]===text);
    if(sign<0)sign=texts.push([label,text])-1;
    for(const row of rows){
      const c=row.split(' ');if(c.length!==s.length+2)fail(t.line+': '+row);
      const S=[],M=[];
      c.slice(1,-1).forEach((v,i)=>{if(v!=='-'){S.push(s[i]);M.push(minute(v))}});
      if(S.length<2||M.some((m,i)=>i&&(m<M[i-1]||S[i]<=S[i-1])))fail(t.line+': '+row);
      const routes=[c[0],c.at(-1)].map(r=>r==='-'?'':r);
      const g={line:n,days,sign,routes,...t.on&&{on:1},s:S,minute:M.map(m=>m-M[0])};
      const k=JSON.stringify(g);
      if(!groups.has(k))groups.set(k,{...g,first:[]});groups.get(k).first.push(M[0]);trips++
    }
  }
}
const runs=[...groups.values()].map(g=>
  ({...g,first:g.first.sort((a,b)=>a-b).map((t,i,l)=>i?t-l[i-1]:t)}));
const {valid,calendar}=times,about=[...ways.about.slice(1,3),times.about[0]];
const text=JSON.stringify({about,stops:poles,lines});
const stamp=createHash('sha1').update(text+JSON.stringify([calendar,texts,runs])).digest('hex').slice(0,8);
const write=(n,t)=>{
  const zip=gzipSync(t,{level:9});writeFileSync(at('public/world/'+n+'.gz'),zip);
  console.log(`${n}.gz ${zip.length} bytes, unpacked ${t.length}`)
};
write('bus-lines',text);
write('bus-times',JSON.stringify({about:times.about[0],stamp,valid,calendar,signs:texts,runs}));
const sum=k=>lines.reduce((a,l)=>a+(l[k]?.length??0),0);
console.log(`${lines.length} lines, ${poles.length} stops, ${sum('lights')} lights, `+
  `${sum('signs')} stop signs, ${moved} waiting lines set back, ${trips} printed rows, ${stamp}`)
