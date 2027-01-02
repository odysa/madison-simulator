// Shared by the upright and recumbent cockpits. The dark hex socket sits
// flush with the head so it needs only a face, without a second cylinder.
import {plus,unit,cross,rgb} from './mesh.js';
import {TAU} from './geo.js';

export function bolt(m,p,axis,r){
  const dark=4,satin=7,n=unit(axis),end=f=>plus(p,n,f*r);
  m.tube(end(-.16),end(.13),r*1.31,r*1.22,0x4f504c,8,dark,1,true);
  m.tube(end(.08),end(.51),r,r*.94,0xdadcda,8,satin,1,true);
  const x=unit(cross(n,Math.abs(n[0])>.9?[0,1,0]:[1,0,0])),y=cross(n,x);
  const first=m.tile.length;
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    m.v(plus(plus(end(.53),x,.52*r*Math.cos(a)),y,.52*r*Math.sin(a)),n,rgb(0x242322),0,0,dark);
    if(i>1)m.idx.push(first,first+i-1,first+i)
  }
}
