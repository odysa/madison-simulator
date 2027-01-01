import {Vector3} from 'three';
import {cruiseWind,lakeWind} from './sailing-rules.js';

// Use the same gust fronts as the sailing model. Its compass bearing is
// upwind; motion in the world follows the opposite vector (+X east, +Z south).
export function windAt(seconds,x=0,z=0,out={}){
  lakeWind(x,z,seconds,out);
  out.x=-Math.sin(out.from)*out.speed;
  out.z=Math.cos(out.from)*out.speed;
  return out
}

export function windUniforms(){
  const w=windAt(12);
  return {plantWind:{value:new Vector3(w.x/cruiseWind,w.z/cruiseWind,1)}}
}

// Plant motion is scaled separately from the weather, so reduced motion
// does not alter particle drift, water, or the actual wind speed.
export function updateWind(game){
  const {camera,time,settings,light}=game;
  const p=camera.position,w=windAt(time,p.x,p.z,game.wind);
  const weather=game.climate?.wind??1;
  w.x*=weather;w.z*=weather;w.speed*=weather;
  game.wind=w;
  const scale=settings.reduce?0:1/cruiseWind;
  light.u.plantWind.value.set(w.x*scale,w.z*scale,w.speed*scale);
  if(typeof document==='undefined')return;
  if(!game.windLabel){
    const parent=document.querySelector('#hud .location');
    if(!parent)return;
    const label=document.createElement('small');
    label.id='campus-wind';
    label.className='glass';
    label.style.cssText='position:absolute;top:calc(100% + 7px);left:0;white-space:nowrap;border-radius:16px;padding:4px 9px;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums';
    label.innerHTML='<style>#hud.inside #campus-wind,#hud.sail #campus-wind{display:none}</style><svg aria-hidden="true" width="16" height="16" style="vertical-align:middle;margin-right:5px" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 7h9a2.5 2.5 0 1 0-2.5-2.5M2 11h14a2.5 2.5 0 1 0-2.5-2.5M4 15h6a2 2 0 1 1-2 2"/></svg>';
    parent.append(label);
    game.windLabel=label.appendChild(document.createTextNode(''))
  }
  const tick=Math.floor(time*2);
  if(tick===game.windTick)return;
  game.windTick=tick;
  const from=['N','NE','E','SE','S','SW','W','NW'][Math.round(w.from*4/Math.PI)%8];
  game.windLabel.data=from+' '+w.speed.toFixed(1)+' m/s'
}
