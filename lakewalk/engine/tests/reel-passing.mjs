import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {CampusLife} from '../src/life.js';
import {Player} from '../src/player.js';
import {Terrace} from '../src/terrace.js';
import * as T from 'three';
import {begin,move,shots} from './reel-path.mjs';
const asset=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=asset('height');
const w=new Campus(JSON.parse(asset('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),sun:new T.Vector3(.595,.686,.452).normalize(),u:{}};
const camera=new T.PerspectiveCamera(64,16/9,.065,11200);
new Terrace(scene,w,light);
const life=new CampusLife(scene,w,light);
const state={},player=new Player(w,state,{step(){}},()=>{});
const fps=Number(process.env.FPS)||24;
const names=process.argv.slice(2);
for(const shot of shots.filter(s=>names.length===0||names.includes(s.id))){
  light.afternoon=!!shot.late;
  light.sun.set(shot.late?-.864:.65,shot.late?.276:.604,shot.late?.416:.464).normalize();
  const show=process.env.BEST?Array.from({length:+process.env.BEST},(_,i)=>i*2+3):[shot.time];
  const options=[];
  for(const t0 of show){
    const start=begin(player,shot);player.relocate(start);
    const close=new Map();
    let min=1e6,cleared=0,near=0,pop=0,at=-1;
    for(let k=0;k<Math.round(fps*shot.seconds);k++){
      if(k)move(player,shot,k-1,fps);
      player.camera(camera,false);
      life.people.update(camera,t0+k/fps,k?1/fps:0,2);
      const curr=new Set();
      for(const [walker,{mesh}] of life.people.active){
        if(!mesh.visible)continue;
        const d=Math.hypot(state.x-mesh.position.x,state.z-mesh.position.z);
        if(d<min){min=d;at=k}
        if(d<4)near++;
        curr.add(walker);close.set(walker,d)
      }
      for(const [other,last] of close)if(!curr.has(other)){
        if(last<3)pop++;
        else cleared++;
        close.delete(other)
      }
    }
    console.log(shot.id,'at',t0,'min',min.toFixed(3),'frame',at,'near',near,'cleared',cleared,'pop',pop);
    options.push({at,min,pop,t0})
  }
  if(!process.env.BEST)assert(options[0].min>.98&&!options[0].pop,'Close pass '+shot.id)
}
