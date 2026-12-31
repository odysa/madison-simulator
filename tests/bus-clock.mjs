// Buses and signals follow the clock of Madison, not the one of the visitor.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {madison,clockText,dayKind,dayKinds,BusClock} from '../src/bus-clock.js';
import {signalPhase,signalTime,tuneSignals,SIGNAL_CYCLE} from '../src/road-controls.js';

const at=text=>madison(Date.parse(text));
for(const zone of ['America/Chicago','UTC','Asia/Tokyo','Pacific/Honolulu']){
  process.env.TZ=zone;
  // noon in winter and in summer
  assert.deepEqual(at('2027-01-20T18:00:00Z'),{date:'2027-01-20',second:43200});
  assert.deepEqual(at('2027-06-20T17:00:00Z'),{date:'2027-06-20',second:43200});
  // the night belongs to the day before, until 4 am
  assert.deepEqual(at('2027-01-21T06:30:00Z'),{date:'2027-01-20',second:88200});
  assert.deepEqual(at('2027-01-21T09:59:59Z'),{date:'2027-01-20',second:100799});
  assert.deepEqual(at('2027-01-21T10:00:00Z'),{date:'2027-01-21',second:14400});
  assert.deepEqual(at('2027-01-01T06:15:00.5Z'),{date:'2026-12-31',second:87300.5})
}
// Both nights with a clock change: the seconds of a day go on evenly, and
// the new day begins when the clock on the wall says 4 am.
for(const [night,four,length] of [['2027-03-13','2027-03-14T09:00:00Z',82800],
  ['2027-11-06','2027-11-07T10:00:00Z',90000]]){
  const start=Date.parse(four)-length*1000;let last=null;
  for(let ms=start;ms<Date.parse(four);ms+=6e5){
    const o=madison(ms);assert.equal(o.date,night);
    if(last!==null)assert.equal(o.second-last,600);last=o.second
  }
  assert.equal(at(four).second,14400);assert.notEqual(at(four).date,night)
}
assert.deepEqual([0,43200,54059,86400+1800,100799].map(s=>clockText(s)),
  ['12:00 am','12:00 pm','3:00 pm','12:30 am','3:59 am']);

const times=JSON.parse(gunzipSync(readFileSync(new URL('../public/world/bus-times.gz',import.meta.url))));
const kind=date=>dayKind(date,times.calendar).kind;
for(const [date,name] of Object.entries({'2027-01-20':'class','2027-01-22':'friday',
  '2027-01-23':'saturday','2027-01-24':'sunday','2027-01-11':'break','2027-01-15':'break',
  '2027-01-09':'break-saturday','2027-01-10':'break-sunday','2027-01-18':'holiday',
  '2026-12-31':'break','2027-01-01':'break-sunday','2027-07-04':'break-sunday'}))
  assert.equal(kind(date),name,date);
assert.deepEqual(dayKind('2027-01-18',times.calendar),
  {kind:'holiday',label:'Holiday',holiday:true,off:[]});
assert.deepEqual(dayKind('2026-12-31',times.calendar).off,['84']);
assert.deepEqual(dayKind('2027-03-19',times.calendar).off,['81','82']);
// every date has a day, also long after the last printed one
for(let ms=Date.parse('2026-12-29');ms<Date.parse('2029-01-01');ms+=864e5)
  assert.ok(dayKinds[kind(new Date(ms).toISOString().slice(0,10))]);

// The running clock: steady, a little faster or slower to catch up, and one
// jump after a long pause.
let now=Date.parse('2027-01-20T18:00:00Z');
const clock=new BusClock(()=>now);
assert.equal(clock.second,43200);
now+=16;clock.tick(.016);assert.ok(!clock.jumped);
const before=clock.second;now+=5e4;clock.tick(0);
assert.equal(clock.second,before,'a photo holds the clock');
clock.tick(.016);assert.ok(clock.jumped);
assert.ok(Math.abs(clock.second-madison(now).second)<1e-9);
now+=1e3;                          // one second behind: catch up, no jump
for(let i=0;i<4000;i++){
  const s=clock.second;now+=16;clock.tick(.016);
  assert.ok(!clock.jumped&&clock.second>s&&clock.second-s<.01633)
}
assert.ok(Math.abs(clock.second-madison(now).second)<.01);
now=Date.parse('2027-01-21T09:59:59.99Z');clock.tick(.016);
assert.equal(clock.date,'2027-01-20');
now+=20;clock.tick(.016);
assert.ok(clock.date==='2027-01-21'&&clock.jumped&&clock.second<14401);

// A wrong device clock is put right by the web server of the game.
const {fetch}=globalThis;let asked=0;
globalThis.fetch=async()=>{asked++;return {headers:new Headers({date:'Wed, 20 Jan 2027 18:00:00 GMT'})}};
await clock.check('https://example.test/');
assert.ok(Math.abs(Date.now()+clock.offset-Date.parse('2027-01-20T18:00:00Z'))<2000);
globalThis.fetch=async()=>{asked++;throw Error('offline')};
await clock.check('https://example.test/');await clock.check('file:///game.html');
globalThis.MENDOTA_FILES={};await clock.check('https://example.test/');
delete globalThis.MENDOTA_FILES;globalThis.fetch=fetch;assert.equal(asked,2);

// Signals take the same clock: every visitor sees the same lamps.
for(const time of [3,47.5,1000])for(const axis of ['EW','NS']){
  const second=70000,want=signalPhase(second,axis),left=signalTime(second,axis);
  tuneSignals((second-time)%SIGNAL_CYCLE);
  assert.equal(signalPhase(time,axis),want);
  assert.ok(Math.abs(signalTime(time,axis)-left)<1e-6);tuneSignals(0)
}
console.log('bus clock: Madison time in every zone, both clock changes, all kinds of day');
