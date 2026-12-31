import * as T from 'three';
import {terrain} from './henry.js';

export const scales=[8,2,.5,.25],steps=[2,4,8,16];

// Keep the JS sampler for custom grades and the quay landings. Normals
// sample beyond the tile boundary, so include a 1.5 metre margin.
export function specialTile(w,x,z){
  const touches=(west,north,east,south)=>x<=east+1.5&&z<=south+1.5&&x+129.5>=west&&z+129.5>=north;
  return touches(-42,-20,144,60)||touches(-309,177,-295,197)||
    !!(w.east&&touches(terrain.west,terrain.north,terrain.east,terrain.south))
}

export function terrainGeometry(packet){
  if(!packet)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(packet.position,3));
  g.setAttribute('normal',new T.BufferAttribute(packet.normal,3));
  g.setAttribute('uv',new T.BufferAttribute(packet.uv,2));
  g.setIndex(new T.BufferAttribute(packet.index,1));
  g.userData.needsClip=packet.clip;
  return g
}
