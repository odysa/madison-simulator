// Madison's own clock. Buses and signals follow it, so that every visitor
// sees the same moment, wherever they are.
const HOUR=36e5,DAY=864e5;let format;
const local=ms=>{
  format??=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',
    hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit'});
  const p={};for(const o of format.formatToParts(ms))p[o.type]=o.value;
  return {date:`${p.year}-${p.month}-${p.day}`,hour:+p.hour}
};
export const addDays=(date,n)=>
  new Date(Date.parse(date)+n*DAY).toISOString().slice(0,10);
// 18:00 in Greenwich is noon in Madison, or 1 pm in summer.
const noon=date=>{
  const ms=Date.parse(date+'T18:00Z');return ms-(local(ms).hour-12)*HOUR
};
let day=null;
/** Service day and second of a moment. A day begins at 4 am, and its seconds
 *  count from noon = 43200, as in a timetable: 12:30 am is 88200. */
export function madison(ms){
  if(!day||ms<day.from||ms>=day.to){
    const p=local(ms),date=p.hour<4?addDays(p.date,-1):p.date;
    day={date,noon:noon(date),from:noon(date)-8*HOUR,
      to:noon(addDays(date,1))-8*HOUR}
  }
  return {date:day.date,second:43200+(ms-day.noon)/1000}
}
/** Seconds that the clocks of Madison are put forward, or back, at 2 am at
 *  the end of a service day: 0 but for two nights a year. */
export const nightTurn=date=>(DAY-noon(addDays(date,1))+noon(date))/1000;
/** 54000 becomes "3:00 pm". turn: nightTurn() of the day. */
export function clockText(second,turn=0){
  if(second>=93600)second+=turn;
  const m=Math.floor(second/60),h=Math.floor(m/60)%24;
  return `${(h+11)%12+1}:${String(m%60).padStart(2,'0')} ${h<12?'am':'pm'}`
}

export const dayKinds={class:'Weekday',friday:'Friday',saturday:'Saturday',
  sunday:'Sunday',break:'Weekday, UW break','break-saturday':'Saturday, UW break',
  'break-sunday':'Sunday, UW break',holiday:'Holiday'};
/** Which stored day runs on a date: {kind, label, holiday, off}. off: routes
 *  that do not run although the stored day has them. */
export function dayKind(date,calendar){
  const {class:term,break:rest,noLate,holidays}=calendar;
  const h=holidays.find(o=>o.date===date);
  if(h)return {kind:h.kind,label:dayKinds.holiday,holiday:true,off:h.off??[]};
  // After the last printed date the same timetable goes on.
  const last=rest.at(-1)[1];while(date>last)date=addDays(date,-364);
  const inside=list=>list.some(([a,b])=>date>=a&&date<=b);
  const d=new Date(date+'T12:00Z').getUTCDay();
  const week=d===6?'saturday':d===0?'sunday':'';
  const kind=inside(rest)||!inside(term)?week?'break-'+week:'break':
    week||(d===5?'friday':'class');
  return {kind,label:dayKinds[kind],holiday:false,
    off:noLate.includes(date)?['81','82']:[]}
}

/** The running clock. `now` is only for tests. */
export class BusClock{
  constructor(now=()=>Date.now()){
    this.now=now;this.offset=0;this.jumped=true;
    Object.assign(this,madison(now()))
  }
  /** Once a frame. With dt=0 (pause, photo) everything stands still. */
  tick(dt){
    if(!dt)return;
    const real=madison(this.now()+this.offset),next=this.second+dt;
    const off=real.second-next;
    this.jumped=real.date!==this.date||Math.abs(off)>2;
    this.date=real.date;
    this.second=this.jumped?real.second:
      next+Math.max(-.02*dt,Math.min(.02*dt,off))
  }
  /** Asks the game's own web server for the time, once per visit, because
   *  the clock of a device can be wrong. Without an answer nothing changes. */
  async check(url=globalThis.location?.href){
    if(globalThis.MENDOTA_FILES||!/^http/.test(url??''))return;
    try{
      const a=Date.now(),r=await fetch(url,{method:'HEAD',cache:'no-store'});
      const real=Date.parse(r.headers.get('date'))+500,off=real-(a+Date.now())/2;
      if(Math.abs(off)>2000)this.offset=off
    }catch{}
  }
}
