// The small card near a bus stop: which stop this is, which buses come and
// where they go, what time it is in Madison, and why nothing comes.
// A time stands there only for the place that Metro prints it for. Between
// those places the card counts stops, which is a fact of the game.
import {addDays,clockText,dayKind,nightTurn} from './bus-clock.js';
import {runsOf} from './bus-net.js';
import {at,roughly} from './bus-plan.js';

const SOON=1800,LATER=5400,ROWS=5;     // seconds, rows
const REACH=9,STATION=15;     // metres from the sign
const {hypot,abs,max,min}=Math;
const flat=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const rapid=stop=>stop.calls.some(c=>c.line.stops[c.n].kind==='rapid');
/** All stops at one place: the two sides of a middle platform. */
const together=(net,stop)=>net.stops.filter(o=>flat(o,stop)<4);

/** The sign text of a bus as a place: "1-SUN PRAIRIE" is Sun Prairie. */
export const placeName=text=>text.replace(/^\d-/,'').replace('U.W.','UW')
  .toLowerCase().replace(/(^|[ /])(\w)/g,(_,a,b)=>a+b.toUpperCase())
  .replace(' Via ',' via ').replace(/\bUw\b/,'UW').replace('Mckee','McKee');

/** The minute that Metro prints for a trip at this stop. Without one: the
 *  nearest stop before or after it that has a minute. */
export function printed(run,s){
  const known=(o,i)=>run.stop[i];
  let i=run.s.findIndex((o,i)=>known(o,i)&&abs(o-s)<.3);
  if(i>=0)return {minute:run.minute[i],here:true};
  i=run.s.findLastIndex((o,i)=>known(o,i)&&o<s);
  if(i>=0)return {minute:run.minute[i],from:run.stop[i].name};
  i=run.s.findIndex(known);
  return {minute:run.minute[i],to:run.stop[i].name}
}
const clock=p=>clockText(p.minute*60,p.turn);
const elsewhere=p=>p.from?`leaves ${p.from} ${clock(p)}`:`reaches ${p.to} ${clock(p)}`;
const sign=r=>r.label+' '+r.text;

/** Every bus of a stored day that comes to one of these stops, by the second
 *  at which it leaves again. */
function visits(stops,duties,off,turn){
  const list=[];
  for(const duty of duties)for(const leg of duty.legs){
    const {run,line,t,s,from,to}=leg;
    if(run.empty||off.includes(run.route))continue;
    for(const stop of stops)for(const c of stop.calls){
      if(c.line!==line||c.s<min(run.s[0],s[from])-.3||c.s>s[to-1]+1)continue;
      const past=max(c.s,s[from])+.6;     // it may rest beyond the pole
      let i=from+1;while(i<to&&s[i]<past)i++;
      const j=i-1,k=min(i,to-1),part=max(0,(c.s-s[j])/(s[k]-s[j]||1));
      list.push({duty,leg,run,turn,s:c.s,past,leave:t[j]+part*(t[k]-t[j]),
        end:!run.leaves&&abs(run.s.at(-1)-c.s)<.3,...printed(run,c.s)})
    }
  }
  return list.sort((a,b)=>a.leave-b.leave)
}
/** The first trips of the next day that has any. */
function nextDay(stops,net,date){
  const calls=stops.flatMap(o=>o.calls);
  const runs=net.runs.filter(r=>calls.some(c=>c.line===r.line));
  for(let n=1;n<120;n++){
    const on=addDays(date,n),{kind,off}=dayKind(on,net.calendar),first=new Map();
    for(const run of runsOf({runs},kind))for(const {line,s} of calls){
      if(line!==run.line||off.includes(run.route)||
        s<run.s[0]-.3||s>run.s.at(-1)-.3)continue;
      const p={run,...printed(run,s)},o=first.get(sign(run));
      if(!o||p.minute<o.minute)first.set(sign(run),p)
    }
    if(!first.size)continue;
    const list=[...first.values()].sort((a,b)=>a.minute-b.minute);
    return {n,on,list:list.filter(p=>p.minute<list[0].minute+60).slice(0,3)}
  }
  return null
}

/** Where the bus of a visit is now, or null when it is not on this trip yet.
 *  b: the bus as the game shows it, when it is near. */
function whereabouts(v,second,b){
  const o=b??roughly(v.duty,second),{line}=v.leg;
  if(o?.leg!==v.leg)return null;
  let {s}=o,doors=b?.door;
  if(!b&&abs(s-v.s)<60)({s,doors}=at(v.duty,second));
  const gap=q=>abs(q.s-s),next=line.stops.reduce((a,q)=>gap(q)<gap(a)?q:a);
  const away=line.stops.filter(q=>q.s>s+1&&q.s<v.s+.3).length;
  if(!away||doors>0&&abs(next.s-v.s)<.3&&gap(next)<50)return {here:true};
  // a bus with time to rest leaves its stop on the printed minute
  const i=v.run.s.findIndex((q,i)=>v.run.stop[i]&&abs(q-s)<50&&
    v.run.minute[i]*60>second+45&&q<v.s-1);
  return {away,rests:i<0?null:{minute:v.run.minute[i],turn:v.turn},text:away>1?
    away+' stops away':i<0&&v.s-s<200?'arriving':'1 stop away'}
}
/** Two short texts for a bus: `when`, and `more` in small letters. */
function words(v,second,b){
  const w=whereabouts(v,second,b),late=v.minute*60<second-60;
  if(w?.here)return {now:true,when:'here now',
    more:v.end?'last stop':b?.ends?'leaves the map here':v.here&&v.minute*60>second+20?'leaves '+clock(v):''};
  if(!w)return {when:v.here?clock(v):'',
    more:[!v.here&&elsewhere(v),late&&!v.to&&'running late'].filter(Boolean).join(', ')};
  if(v.here&&!late)return {when:clock(v),more:w.away<6?w.text:''};
  return {when:w.text,more:v.here?'due '+clock(v):
    w.rests?'leaves there '+clock(w.rests):''}
}

const name=(date,style)=>new Intl.DateTimeFormat('en-US',
  {timeZone:'UTC',...style}).format(Date.parse(date));
const weekday=date=>name(date,{weekday:'long'});
function reason(stops,day,date){
  if(day.holiday)return ' It is a holiday.';
  const off=stops.flatMap(o=>o.routes).filter(r=>day.off.includes(r));
  if(off.length)return ` Route ${off[0]} does not run on this date.`;
  const free=/saturday|sunday/.test(day.kind)&&'it is '+weekday(date);
  const rest=day.kind.startsWith('break')&&'UW is on break';
  const text=[free,rest].filter(Boolean).join(' and ');
  return text&&` ${text[0].toUpperCase()+text.slice(1)}.`
}
/** Why no bus is here soon, and what the rows below it show. */
function explain({stops,come,starts,next,second,day,date}){
  const today=second>=86400?'tonight':'today';
  const ones=n=>n>1?'ones':'one',why=reason(stops,day,date);
  if(come.length)return come[0]===starts[0]?
    `No buses here yet ${second<43200?'this morning':today}. First:`:
    `No bus here for a while.${why} Next:`;
  const none=starts.length?`No more buses here ${today}.`:`No buses here ${today}.${why}`;
  if(!next)return none;
  const {n,on,list}=next;
  return `${none} First ${ones(list.length)} ${n>6?'on '+name(on,{month:'long',day:'numeric'}):
    n>1?'on '+weekday(on):today==='today'?'tomorrow':
    list[0].minute<720?'in the morning':'later today'}:`
}
const kept={};
/** All texts of the card. stop: one stop, or all stops at one place. second,
 *  date: the clock. duties: the stored day. near: the buses around the
 *  visitor as the game shows them, {duty, leg, s, door, late}. */
export function cardText(stop,second,net,{date,duties,near=[]}){
  const stops=[stop].flat(),key=stops.map(o=>o.id)+date;
  const day=dayKind(date,net.calendar);
  if(kept.key!==key||kept.duties!==duties){
    const turn=nightTurn(date);
    Object.assign(kept,{key,duties,turn,
      all:visits(stops,duties,day.off,turn),next:undefined})
  }
  const {all,turn}=kept,starts=all.filter(v=>!v.end);
  const seen=new Map(near.map(b=>[b.duty,b])),bus=v=>seen.get(v.duty);
  const wait=v=>v.leave+(bus(v)?.late??0)-second;
  const left=v=>{
    const b=bus(v);
    return b?b.leg.n>v.leg.n||b.leg===v.leg&&b.s>v.past:wait(v)<=0
  };
  // where a trip ends nobody gets on: only name the bus while it is there
  const come=all.filter(v=>!left(v)&&(!v.end||
    wait(v)<120&&whereabouts(v,second,bus(v))?.here));
  const row=(v,text)=>{
    const {run}=v,o=run.stop[0];
    if(text.when)text.when=text.when[0].toUpperCase()+text.when.slice(1);
    else text.more=text.more[0].toUpperCase()+text.more.slice(1);
    return {route:run.label,to:placeName(run.text),
      loop:stops.includes(o)&&run.stop.at(-1)===o,...text}
  };
  const groups=new Map(),soon=come.length&&wait(come[0])<LATER;
  for(const v of come){
    if(soon?wait(v)>=LATER:groups.size>1)break;
    const id=sign(v.run);
    if(groups.has(id))groups.get(id).push(v);else groups.set(id,[v])
  }
  let rows=[...groups.values()].map(([v,then])=>{
    const text=words(v,second,bus(v)),o=then&&words(then,second,bus(then));
    if(o?.when)text.more=[text.more,o.when===text.when?'another right behind it':
      'then '+o.when].filter(Boolean).join(', ');
    return row(v,text)
  });
  let note='';
  if(!come.length&&kept.next===undefined)kept.next=nextDay(stops,net,date);
  if(!come.length||wait(come[0])>SOON)
    note=explain({stops,come,starts,next:kept.next,second,day,date});
  if(!come.length)rows=(kept.next?.list??[]).map(p=>
    row(p,p.here?{when:clock(p),more:''}:{when:'',more:elsewhere(p)}));
  const station=stops.filter(rapid),other=stops.filter(o=>!rapid(o));
  const ids=(word,l)=>l.length?word+' '+l.map(o=>o.id).join(' and '):'';
  return {name:(station[0]??other[0]).name,number:
      [ids('Rapid station',station),ids('Bus stop',other)].filter(Boolean).join(', '),
    note,rows:rows.slice(0,ROWS),time:clockText(second,turn),
    day:second<86400?day.label:day.label.replace(/^\w+/,'$& night'),
    source:'Scheduled, not live'+(date<=net.valid[1]?'':' · Times from '+
      name(net.valid[0],{month:'short',year:'numeric'}))}
}

const html=t=>`<header><strong>${t.name}</strong> <small>${t.number}</small></header>`+
  (t.note&&`<p>${t.note}</p>`)+'<ul>'+t.rows.map(r=>`<li${r.now?' class="now"':''}>
    <b>${r.route}</b> <div><span>${r.to}${r.loop?' <small>round trip</small>':''}</span>
    <em>${r.when}</em>${r.more&&` <small>${r.more}</small>`}</div></li>`).join('')+
  `</ul><p class="clock"><span><b>${t.time}</b> in Madison · ${t.day}</span>
    <small>${t.source}</small></p>`;
const spoken=r=>`${r.route} to ${r.to}: ${[r.when,r.more].filter(Boolean).join(', ')}.`;

/** Shows the card in the HUD while a visitor is at a stop. */
export class StopCard{
  constructor(net,hud=globalThis.document?.querySelector('#hud')){
    this.net=net;this.hud=hud;this.stop=null;this.second=-1e9;this.x=this.z=0;
    if(!hud)return;           // checks without a page read this file too
    import('./bus-board.css').then(()=>{this.styled=true});
    this.card=document.createElement('section');this.card.id='bus-card';
    this.card.hidden=true;this.card.setAttribute('aria-label','Bus stop');
    // Screen readers hear the stop once and then each bus that opens its doors.
    this.voice=document.createElement('p');this.voice.id='bus-voice';
    this.voice.setAttribute('role','status');hud.append(this.card,this.voice)
  }
  /** Once a frame. at: where the visitor is. The rest as in Buses: the clock,
   *  the duties of the stored day and the buses near by. */
  update(at,{clock,duties,near=[]}){
    const {second,date}=clock,time=second-this.second,{x,z}=at;
    if(!this.styled||time>=0&&time<.3)return;
    const speed=hypot(x-this.x,z-this.z)/max(.3,abs(time));
    Object.assign(this,{second,x,z});
    const stop=duties.length&&!near.some(b=>b.ridden)?this.find(speed):null;
    if(stop!==this.stop){this.stop=stop;this.since=second;this.said=null}
    this.card.hidden=!stop;
    if(!stop){this.voice.textContent='';return}
    const t=cardText(together(this.net,stop),second,this.net,{date,duties,near});
    const text=html(t);
    if(text!==this.text)this.card.innerHTML=this.text=text;
    this.fit();
    this.speak(t)
  }
  /** Moves the card below a long name of the place and the clock. Leaves out
   *  the last buses, or the whole card, where it would lie on what the visitor
   *  needs below it. */
  fit(){
    const {card,hud}=this,rows=[...card.querySelectorAll('li')],box=o=>o.getBoundingClientRect();
    for(const r of rows)r.style.display='';
    card.style.marginTop='';
    const {left,right,top}=box(card),near=list=>[...hud.querySelectorAll(list)]
      .map(box).filter(o=>o.width&&o.left<right&&o.right>left);
    const over=max(...near('.location,#clock-toggle,#nav').map(o=>o.bottom+8-top));
    if(over>0)card.style.marginTop=over+'px';
    const low=min(...near('.modes,#hint.visible,#chat-preview,#world-chat,#run-button').map(o=>o.top));
    while(rows.length>1&&box(card).bottom>low)rows.pop().style.display='none';
    card.hidden=box(card).bottom>low
  }
  find(speed){
    const {hud,x,z}=this,ride=hud.querySelector('.modes [aria-pressed=true]')?.dataset.do;
    if(hud.matches('.inside,.flying,.fishing,.sail,.kayak'))return null;
    // in a car or on a motorcycle only while it stands
    if(!/^(walk|bike|recumbent)$/.test(ride)&&speed>(this.stop?2:.4))return null;
    const far=o=>flat(o.sign??o,{x,z})-(rapid(o)?STATION:REACH);
    const best=this.net.stops.reduce((a,o)=>far(o)<far(a)?o:a),old=this.stop;
    if(old&&far(old)<3&&far(best)>far(old)-2)return old;
    return far(best)<0?best:null
  }
  speak(t){
    if(this.second-this.since<1.2)return;       // only walked past
    const here=t.rows.filter(r=>r.now).map(spoken).join(' ');
    if(this.said===null)this.voice.textContent=
      [t.name+'.',t.note,here||t.rows[0]&&spoken(t.rows[0])].filter(Boolean).join(' ');
    else if(here&&!this.said)this.voice.textContent=here;
    this.said=here
  }
}
