// The texts of the card at a bus stop, against the printed trips.
import assert from 'node:assert/strict';
import {net,duties as dutiesOf} from './bus-near.mjs';
import {addDays,clockText,dayKind,dayKinds,madison} from '../src/bus-clock.js';
import {runsOf} from '../src/bus-net.js';
import {at} from '../src/bus-plan.js';
import {cardText,placeName,printed,StopCard} from '../src/bus-board.js';

const time=/\d+:\d\d [ap]m/g,seconds=(text,after)=>{
  const [,h,m,half]=text.match(/(\d+):(\d\d) ([ap])m/);
  let s=((h%12)+(half==='p'?12:0))*3600+m*60;if(s<after)s+=86400;return s
};
const plain=t=>[t.name+' / '+t.number,t.note,...t.rows.map(r=>
  [`${r.route} ${r.to}${r.loop?' (round trip)':''}`,r.when,r.more].join(' | ')),
  `${t.time} in Madison, ${t.day}`,t.source].filter(Boolean);
function card(id,local,{zone='-06:00',near}={}){
  const {date,second}=madison(Date.parse(local+zone));
  const {kind}=dayKind(date,net.calendar);
  return plain(cardText(id.split('+').map(i=>net.stop.get(i)),second,net,{date,duties:dutiesOf(kind),near}))
}

// What Metro prints for a stop: [second, sign] of every trip that goes on.
const table=new Map();
function timesAt(stop,date){
  const key=stop.id+date;
  if(!table.has(key)){
    const {kind,off}=dayKind(date,net.calendar),list=[];
    for(const r of runsOf(net,kind))r.stop.forEach((o,i)=>{
      if(o!==stop||off.includes(r.route)||!r.leaves&&i===r.stop.length-1)return;
      list.push([r.minute[i]*60,r.label+' '+placeName(r.text)])
    });
    table.set(key,list.sort((a,b)=>a[0]-b[0]))
  }
  return table.get(key)
}

// Every stop, every kind of day, all day long.
const dates={class:'2027-01-20',friday:'2027-01-22',saturday:'2027-01-23',sunday:'2027-01-24',
  break:'2026-12-29','break-saturday':'2027-01-02','break-sunday':'2026-12-27',holiday:'2027-01-18'};
let cards=0,shown=0;
for(const [kind,date] of Object.entries(dates)){
  assert.equal(dayKind(date,net.calendar).kind,kind);
  const names=new Map();                       // minutes of a sign at a named stop
  for(const r of runsOf(net,kind))r.stop.forEach((o,i)=>{
    if(o)names.set([r.label,placeName(r.text),o.name,clockText(r.minute[i]*60)].join(),true)
  });
  for(const stop of net.stops)for(let s=14400+stop.i*7;s<100800;s+=2399){
    const t=cardText(stop,s,net,{date,duties:dutiesOf(kind)}),list=timesAt(stop,date);
    const say=`${kind} ${stop.id} ${clockText(s)}\n${plain(t).join('\n')}`;
    cards++;
    assert.equal(t.time,clockText(s));assert.equal(t.source,'Scheduled, not live');
    assert(t.day.startsWith(dayKinds[kind].split(',')[0]),say);
    assert(!/undefined|NaN|null|[A-Z]{4}/.test(say.split('\n').slice(1).join()),say);
    assert(t.rows.length>0&&t.rows.length<6,say);
    const later=list.filter(([m])=>m>s),other=/tomorrow|in the morning|later today| on [A-Z]/.test(t.note);
    if(/^No more/.test(t.note))assert(!later.length&&other,say);
    if(/^No buses here to(day|night)/.test(t.note))assert(!list.length&&other,say);
    if(!t.note&&later.length)
      assert(later[0][0]-s<=1860||t.rows.some(r=>!/\d:/.test(r.when)||
        seconds(r.when,14400)<=s),say);
    if(other){
      const on=/tomorrow|morning|later today/.test(t.note)?1:[2,3,4,5,6,...Array(60).keys()].find(n=>n>1&&
        t.note.endsWith(' on '+new Intl.DateTimeFormat('en-US',{timeZone:'UTC',...n>6?{month:'long',day:'numeric'}:
          {weekday:'long'}}).format(Date.parse(addDays(date,n)))+':'));
      for(let n=1;n<on;n++)assert(!timesAt(stop,addDays(date,n)).length,say);
      const next=timesAt(stop,addDays(date,on));
      for(const r of t.rows)if(r.when){
        assert.equal(r.when,clockText(next.find(o=>o[1]===r.route+' '+r.to)[0]),say);shown++
      }
      if(t.rows[0].when)assert.equal(t.rows[0].when,clockText(next[0][0]),say);
      continue
    }
    for(const r of t.rows){
      const own=later.filter(o=>o[1]===r.route+' '+r.to).map(o=>o[0]);
      // Times of this stop are the next ones that Metro prints here.
      const here=[...(r.when+', '+r.more).replace(/(leaves|reaches) (?!\d)[^,]*?\d+:\d\d [ap]m/gi,'')
        .replace(/due [^,]*/,'').matchAll(time)].map(m=>seconds(m[0],s-240)); // or up to 4 minutes late
      here.forEach((m,i)=>{
        const first=own[0]===here[0]?0:own.indexOf(here[0]);
        assert(own.includes(m)||m<=s,say);
        if(m>s&&i===0&&!/due|late/.test(r.more))
          assert(first===0||first===1&&r.now&&own[0]-s<=20,say);
        if(i)assert.equal(m,own[own.indexOf(here[0])+1],say);
        shown++
      });
      // All others name the stop that they belong to.
      for(const [,name,when] of r.more.matchAll(/(?:leaves|reaches) (?!there|\d)([^,]*?) (\d+:\d\d [ap]m)/gi)){
        assert(names.has([r.route,r.to,name,when].join()),say);assert.notEqual(name,stop.name,say);shown++
      }
    }
  }
}
assert(cards>40000&&shown>50000,`${cards} cards, ${shown} times`);

// "2 stops away" counts the stops between the bus and here, to 5 seconds.
{
  const duties=dutiesOf('class'),stop=net.stop.get('0432');let counted=0;
  for(let s=30000;s<70000;s+=307){
    const t=cardText(stop,s,net,{date:dates.class,duties});
    for(const r of t.rows){
      const n=+r.when.match(/^(\d+) stops? away/)?.[1];if(!n)continue;
      const all=[-5,0,5].flatMap(k=>duties.map(d=>at(d,s+k))).filter(p=>p&&p.run.label===r.route&&placeName(p.run.text)===r.to)
        .map(p=>{
          const own=stop.calls.find(c=>c.line===p.line);
          return own?p.line.stops.filter(o=>o.s>p.s+1&&o.s<own.s+.3).length:0
        });
      assert(all.includes(n),`${clockText(s)} ${r.route} ${n}: ${all}`);counted++
    }
  }
  assert(counted>150)
}

// The cases that a visitor meets, compared with the printed table by hand.
const union='Langdon at N Park / Bus stop 0010',live='Scheduled, not live';
const cases=[
  // A class day at noon, with a bus that stands here.
  ['0010','2027-01-20T12:01',[union,
    '80 Memorial Union (round trip) | Here now | leaves 12:04 pm, then 12:09 pm',
    '12:01 pm in Madison, Weekday',live]],
  // A stop with printed minutes.
  ['0200','2027-01-20T12:20',['University at East Campus / Bus stop 0200',
    'C2 UW Hospital | 12:22 pm | 2 stops away, then 1:22 pm',
    '28 Whitney via Sherman | 12:31 pm | then 1:01 pm',
    'D2 Epic Campus | 12:34 pm | then 1:04 pm',
    'C1 UW Hospital | 12:37 pm | then 12:52 pm',
    'R1 Junction | 12:45 pm | then 1:45 pm',
    '12:20 pm in Madison, Weekday',live]],
  // A stop without: 12:05 pm is printed for N Brooks at W Johnson, one stop before.
  ['0432','2027-01-20T12:00',['University at N Mills / Bus stop 0432',
    '28 Whitney via Sherman | 2 stops away | ',
    'D2 Epic Campus | 3 stops away | ',
    'O Erin | 1 stop away | leaves there 12:05 pm',
    'J Westfield | 1 stop away | leaves there 12:05 pm',
    'C1 UW Hospital |  | Leaves University at East Campus 12:07 pm',
    '12:00 pm in Madison, Weekday',live]],
  // Two buses at one stop.
  ['0269','2027-01-20T12:30',['N Brooks at W Johnson / Bus stop 0269',
    'O Erin | Here now | leaves 12:35 pm, then 1:05 pm',
    'J Westfield | Here now | leaves 12:35 pm, then 1:05 pm',
    'O Hughes | 12:50 pm | then 1:50 pm',
    '12:30 pm in Madison, Weekday',live]],
  // Night: the last bus is gone. The night still belongs to the day before.
  ['0010','2027-01-21T03:41',[union,'No more buses here tonight. First one in the morning:',
    '80 Memorial Union via Eagle Heights (round trip) | 6:15 am | ',
    '3:41 am in Madison, Weekday night',live]],
  ['0025','2027-01-22T01:40',['Langdon at N Lake / Bus stop 0025',
    'No more buses here tonight. First one later today:',
    '81 Memorial Union via Johnson/Washington |  | Leaves Langdon at N Park 6:35 pm',
    '1:40 am in Madison, Weekday night',live]],
  ['0201','2027-01-20T23:58',['W Johnson at East Campus / Bus stop 0201',
    'D Ingersoll | 12:03 am | 5 stops away','C Ingersoll | 12:18 am | ',
    '11:58 pm in Madison, Weekday',live]],
  // Sunday, with and without buses.
  ['0010','2027-01-24T12:15',[union,
    '80 Memorial Union via Eagle Heights (round trip) | Here now | leaves 12:20 pm, then 12:45 pm',
    '12:15 pm in Madison, Sunday',live]],
  ['0389','2027-01-24T10:00',['State at W Johnson / Bus stop 0389',
    'No buses here today. It is Sunday. First ones tomorrow:',
    'R2 Capitol Square |  | Leaves W Johnson at East Campus 5:40 am',
    'R1 Capitol Square |  | Leaves W Johnson at East Campus 6:10 am',
    '10:00 am in Madison, Sunday',live]],
  // A break: fewer buses, and none of routes 81 to 84.
  ['0010','2027-01-12T21:30',[union,
    '80 Memorial Union via Eagle Heights (round trip) | 10:00 pm | then 10:40 pm',
    '9:30 pm in Madison, Weekday, UW break',live]],
  ['2502','2026-12-29T20:00',['Walnut at Gifford Pinchot / Bus stop 2502',
    'No buses here today. UW is on break. First one on January 19:',
    '82 Memorial Union via Observatory/Breese |  | Leaves Walnut at Observatory 6:58 pm',
    '8:00 pm in Madison, Weekday, UW break',live]],
  // The last Thursday of the term: the late buses stay away.
  ['0025','2026-12-17T20:00',['Langdon at N Lake / Bus stop 0025',
    'No buses here today. Route 81 does not run on this date. First one on January 19:',
    '81 Memorial Union via Johnson/Washington |  | Leaves Langdon at N Park 6:35 pm',
    '8:00 pm in Madison, Weekday',live]],
  // Martin Luther King Jr. Day.
  ['0010','2027-01-18T12:00',[union,
    '80 Memorial Union via Eagle Heights (round trip) | 12:12 pm | then 12:24 pm',
    '12:00 pm in Madison, Holiday',live]],
  // Two sides of one platform.
  ['0252+10077','2027-01-24T10:00',['State Street / Rapid station 10077, Bus stop 0252',
    'A1 Junction | Here now | ',
    'B Fitchburg/Caddis |  | Reaches East Campus 10:18 am',
    'A2 Junction via High Crossing |  | Reaches East Campus 10:33 am',
    '10:00 am in Madison, Sunday',live]]
];
for(const [id,local,lines] of cases)assert.deepEqual(card(id,local),lines);
// After March 6, 2027 the same timetable goes on, and the card says so.
assert.deepEqual(card('0010','2027-04-14T12:01',{zone:'-05:00'}),
  [...cases[0][2].slice(0,-1),live+' · Times from Dec 2026']);

// Twice a year the clocks of Madison change in the night. The buses go on by
// the seconds of their day, so their times and the clock change together.
for(const [zoned,time,first] of [['2027-03-14T00:30-06:00','12:30 am','12:40 am'],
  ['2027-03-14T03:05-05:00','3:05 am','3:20 am'],['2027-11-07T01:05-06:00','1:05 am','1:20 am']]){
  const {date,second}=madison(Date.parse(zoned)),{kind}=dayKind(date,net.calendar);
  const t=cardText(net.stop.get('0010'),second,net,{date,duties:dutiesOf(kind)});
  assert.equal(t.time,time);assert.equal(t.rows[0].when,first)
}

// A bus that somebody held up: the card follows the bus that is to be seen.
{
  const date=dates.class,duties=dutiesOf('class'),stop=net.stop.get('0010'),s=43200+5*60;
  const leg=duties.flatMap(d=>d.legs).find(l=>l.run.stop[0]===stop&&l.run.minute[0]===724);
  const see=(second,b)=>plain(cardText(stop,second,net,{date,duties,near:[{duty:leg.duty,leg,late:0,door:0,...b}]}))[1];
  const home=leg.s[leg.from];
  const row='80 Memorial Union (round trip) | ';
  assert.equal(see(s,{s:home,door:1,late:62}),row+'Here now | another right behind it');
  // Gone, although by the clock it could still be here. The next one pulls up.
  assert.equal(see(s-70,{s:home+90,late:60}),row+'12:09 pm | arriving, then 12:13 pm');
  // Two minutes behind, it still counts for the stops ahead.
  const {line}=leg,o=line.stops.find(q=>q.s>home+300),there=v=>plain(cardText(net.stop.get(o.stop.id),
    43200+7*60,net,{date,duties,near:v}))[1];
  assert.match(there([{duty:leg.duty,leg,s:home,door:1,late:200}]),/^80 Memorial Union \| \d stops? away/);
}
// Signs in capitals become names.
for(const [sign,name] of [['80 MEMORIAL UNION','80 Memorial Union'],['1-SUN PRAIRIE','Sun Prairie'],
  ['EAGLE HEIGHTS VIA U.W. CAMPUS','Eagle Heights via UW Campus'],['MCKEE','McKee'],
  ['MONONA/DUTCH MILL','Monona/Dutch Mill']])assert.equal(placeName(sign),name);
for(const r of net.runs)assert.match(placeName(r.text),/^(UW |McKee|[A-Z][a-z]+)/);
assert.deepEqual(printed(net.runs.find(r=>r.route==='80'),1e6).to,undefined);

// The card belongs to the sign, which may stand some metres from the stop.
{
  const [a,b]=['0010','2125'].map(id=>net.stop.get(id)),card=new StopCard({stops:[a,b]});
  card.hud={querySelector:()=>null,matches:()=>false};
  const stop=(x,z)=>card.find.call(Object.assign(card,{x,z,stop:null}),0);
  assert.equal(stop(a.x+8,a.z),a);
  a.sign={x:a.x-12,z:a.z};assert.equal(stop(a.x+8,a.z),null);assert.equal(stop(a.x-20,a.z),a);
  a.sign=null
}
// The other checks read this file too: without a page it does nothing.
new StopCard(net).update({x:0,z:0},{clock:madison(0),duties:[]});
console.log(`bus card: ${cards} cards, ${shown} times that Metro prints, ${cases.length+1} cases`);
