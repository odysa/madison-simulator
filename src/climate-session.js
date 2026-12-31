import {conditions} from './climate.js';
import {LiveWeather} from './live-weather.js';

// The sun moves a quarter of a degree a minute.
const TICK=6e4;
export class ClimateSession{
  constructor(settings,changed,live=new LiveWeather()){
    Object.assign(this,{settings,changed,live});
    this.taken=-Infinity
  }
  // Weather is only requested for a choice that depends on it.
  get follows(){return this.settings.weather==='auto'||this.settings.season==='auto'}
  read(now=new Date()){
    this.taken=now.getTime();
    return conditions(this.settings,now,this.follows?this.live.report:null)
  }
  async tick(now=Date.now()){
    if(this.follows&&await this.live.refresh(now)){this.changed();return}
    if(this.settings.time==='auto'&&now-this.taken>=TICK)this.changed()
  }
}
