import * as T from 'three';
import {Batch,shade} from './mesh.js';
import {car} from './life-motor.js';

const inside=-14,sides=[-1,1],seat=0x252a2c;
// y marks the seated eye line.
function steeringWheel(m,x,y,z){
  const wheel=.165,drop=.301,reach=.367;
  const tube=(a,b,r,s,c)=>m.tube(a,b,r,s,c,6,inside);
  const hub=[x,y-drop,z+reach];
  const grip=t=>[x+wheel*Math.cos(t),y-drop+wheel*Math.sin(t)*.75,z+reach+wheel*Math.sin(t)*.66];
  for(let j=0;j<14;j++)tube(grip(Math.PI*j/7),grip(Math.PI*(j+1)/7),.015,.015,seat);
  tube([x,y-drop-.19,z+reach+.112],hub,.044,.062,seat);
  for(const k of sides)tube(hub,grip(k>0?0:Math.PI),.026,.013,seat);
  return grip
}
// Drivers and passengers are full characters, seated by car-driver.js and
// bus-riders.js.
function cabin(m,seed){
  const high=seed%3===0?.077:0;
  m.box(0,.593,-.161,1.599,.33,2.95,0x121418,inside);
  m.box(0,.847,.817,1.58,.15,.474,seat,inside);
  m.box(0,.859,-1.267,1.588,.22,.705,seat,inside);
  for(const s of sides){
    m.box(s*.76,.771,-.178,.093,.21,1.992,seat,inside);
    for(const j of [0,1]){
      const z=-.143-j*.776;
      m.oval(s*.363,.851,z,.241,.295,.086,seat,7,4,inside);
      m.oval(s*.363,1.139+high*.7,z-.038,.123,.099,.066,seat,7,4,inside)
    }
  }
  steeringWheel(m,.361,1.204+high,.057)
}

export function motorGeometry(seed,detail){
  const m=new Batch(),axes=[];
  car(m,{x:0,z:0,sx:0,sz:0,seed,bodyColor:0xffffff,axles:axes},detail?0:1);
  if(detail)cabin(m,seed);
  const axis=new Float32Array(m.tile.length);
  for(const [first,end,z] of axes)axis.fill(z,first,end);
  // Keep opaque geometry and the glazing in the same vertex buffer.
  // Close up the windows are a second pass. From a distance they use
  // the same reflections over dark backs and everything is one draw.
  let count=m.idx.length;
  if(detail){
    const body=[],windows=[];
    for(let i=0;i<m.idx.length;i+=3){
      const id=m.tile[m.idx[i]];
      const list=id===-1||id===-8||id===-13||id===-19?windows:body;
      list.push(m.idx[i],m.idx[i+1],m.idx[i+2])
    }
    count=body.length;m.idx=body.concat(windows)
  }
  const geometry=m.geometry();
  geometry.setAttribute('axis',new T.BufferAttribute(axis,1));
  geometry.addGroup(0,count,0);
  if(count<m.idx.length)geometry.addGroup(count,m.idx.length-count,1);
  geometry.userData.shared=true;
  return geometry
}
