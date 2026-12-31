import {MADISON} from './madison-time.js';

const FRESH=15*6e4,RETRY=2*6e4,PATIENCE=9000;
// An old report says little about the sky right now.
const STALE=2*36e5;
const query=new URLSearchParams({...MADISON,timezone:'America/Chicago',temperature_unit:'fahrenheit',
  current:'temperature_2m,weather_code,cloud_cover,snow_depth,visibility'});
const SOURCE='https://api.open-meteo.com/v1/forecast?'+query;

// WMO 4677 codes, as listed in the Open-Meteo documentation.
export function weatherOf({weather_code:code,cloud_cover:cloud}){
  if(code===45||code===48)return 'fog';
  if(code>=71&&code<=77||code===85||code===86)return 'snow';
  if(code>=51)return 'rain';
  return cloud>=60||code===3?'cloudy':'clear'
}
export function readReport(json){
  const now=json?.current;
  if(!Number.isFinite(now?.weather_code)||!Number.isFinite(now.cloud_cover))throw Error('Unexpected weather report');
  const number=v=>Number.isFinite(v)?v:null;
  return {weather:weatherOf(now),cloud:Math.min(1,Math.max(0,now.cloud_cover/100)),
    temperature:number(now.temperature_2m),snowDepth:number(now.snow_depth),visibility:number(now.visibility)}
}
// The request names only the campus. Nothing about the visitor is sent.
export class LiveWeather{
  constructor(fetcher=(...args)=>fetch(...args)){
    this.fetcher=fetcher;this.report=null;this.failed=false;this.next=0
  }
  // Resolves to true when there is something new to show.
  async refresh(now=Date.now()){
    if(this.pending||now<this.next)return false;
    this.pending=true;
    try{
      // The downloaded edition never makes requests, even with a connection.
      if(globalThis.location?.protocol==='file:'||globalThis.navigator?.onLine===false)throw Error('Offline');
      const reply=await this.fetcher(SOURCE,{signal:AbortSignal.timeout(PATIENCE),credentials:'omit',referrerPolicy:'no-referrer'});
      if(!reply.ok)throw Error('Weather service returned '+reply.status);
      this.report=readReport(await reply.json());
      this.failed=false;this.taken=now;this.next=now+FRESH
    }catch{
      this.failed=true;this.next=now+RETRY;
      if(this.report&&now-this.taken>STALE)this.report=null
    }finally{this.pending=false}
    return true
  }
}
