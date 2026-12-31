import * as T from 'three';
import {Batch,shade} from './mesh.js';
import {car} from './life-motor.js';
import {bus} from './life-traffic-bus.js';

const inside=-14,sides=[-1,1],seat=0x252a2c;
function driver(m,x,y,z,variant,coach=false){
  // y marks the seated eye line. The bus has a larger, flatter wheel.
  const coat=coach?0x415a72:[0x384553,0x74423c,0x515441][variant%3];
  const skin=[0xc48f70,0x9b674d,0xd3a385,0x885743][variant%4];
  const hair=[0x32231c,0x1b1919,0x79563c][variant%3];
  const wheel=coach?.206:.165,drop=coach?.419:.301,reach=coach?.427:.367;
  const tube=(a,b,r,s,c)=>m.tube(a,b,r,s,c,6,inside);
  tube([x,y-.618,z-.074],[x,y-.203,z-.026],.156,.186,coat);
  m.oval(x,y-.21,z-.027,.217,.079,.119,coat,8,4,inside);
  tube([x,y-.201,z-.021],[x,y-.065,z],.071,.051,skin);
  // A diagonal shoulder belt and the collar are visible through the
  // windshield even when the face itself is only a few pixels wide.
  m.quad([x+.124,y-.169,z+.104],[x+.177,y-.193,z+.094],
    [x-.103,y-.599,z+.105],[x-.156,y-.578,z+.094],0x21252a,inside);
  if(coach){
    for(const s of sides)m.tri([x+s*.058,y-.142,z+.018],[x+s*.101,y-.169,z+.09],
      [x+s*.025,y-.236,z+.142],0x687a8b,inside);
    m.box(x-.093,y-.267,z+.128,.069,.027,.011,0xbbbfb5,inside)
  }
  m.oval(x,y-.024,z,.089,.121,.103,skin,9,6,inside);
  m.oval(x,y+.008,z-.017,.094,.096,.099,hair,9,5,inside);
  m.oval(x,y+.042,z+.027,.086,.047,.077,hair,8,4,inside);
  m.oval(x,y-.023,z+.099,.017,.027,.017,skin,6,3,inside);
  m.oval(x,y-.067,z+.091,.023,.004,.007,shade(skin,.57),6,3,inside);
  for(const k of sides){
    m.oval(x+k*.038,y-.001,z+.092,.019,.005,.006,shade(hair,.74),5,3,inside);
    m.oval(x+k*.085,y-.011,z-.001,.013,.027,.016,skin,6,3,inside)
  }
  const hub=[x,y-drop,z+reach];
  const grip=t=>[x+wheel*Math.cos(t),y-drop+wheel*Math.sin(t)*(coach?.415:.75),
    z+reach+wheel*Math.sin(t)*(coach?.909:.66)];
  for(let j=0;j<14;j++)tube(grip(Math.PI*j/7),grip(Math.PI*(j+1)/7),.015,.015,seat);
  tube([x,y-drop-.19,z+reach+.112],hub,.044,.062,seat);
  for(const k of sides){
    const elbow=[x+k*.212,y-.431,z+.136],hand=grip(k>0?.446:2.69);
    tube([x+k*.163,y-.213,z-.012],elbow,.072,.053,coat);
    tube(elbow,hand,.053,.031,coat);
    m.oval(...hand,.036,.047,.043,skin,6,4,inside);
    tube(hub,grip(k>0?0:Math.PI),.026,.013,seat)
  }
}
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
  driver(m,.361,1.204+high,.057,seed)
}

export function motorGeometry(isBus,seed,detail){
  const m=new Batch(),axes=[];
  if(isBus)bus(m,axes,detail,driver);
  else{
    car(m,{x:0,z:0,sx:0,sz:0,seed,bodyColor:0xffffff,axles:axes},detail?0:1);
    if(detail)cabin(m,seed)
  }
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
