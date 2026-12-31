import {dist,Grid} from './geo.js';

// A coordinated two-phase cycle for the central campus streets. The game
// clock drives both signal faces and vehicle decisions. Both axes get
// three seconds of amber followed by three seconds of all-red clearance.
export const SIGNAL_CYCLE=66;
const wrap=t=>t-SIGNAL_CYCLE*Math.floor(t/SIGNAL_CYCLE);
const phaseClock=(time,axis,offset)=>wrap(time-offset-(axis==='EW'?0:40));
export function signalPhase(time,axis,offset=0){
  const t=phaseClock(time,axis,offset),green=axis==='EW'?34:20;
  return t<green?'green':t<green+3?'amber':'red';
}
// Seconds remaining before the next change of this face's colour.
export function signalTime(time,axis,offset=0){
  const t=phaseClock(time,axis,offset),green=axis==='EW'?34:20;
  return (t<green?green:t<green+3?green+3:SIGNAL_CYCLE)-t;
}

// The source contains separately digitized carriageways in driven order.
// Retain the mapped widths. These profiles resolve lanes where paint can
// be observed in the UW street and aerial references.
export function lanes(name,x,z,r){
  const park=name==='North Park Street',university=name==='University Avenue';
  const parkSouth=park&&z>412.1;
  const westObservatory=name==='Observatory Drive'&&x< -1903.2&&x> -2139.84;
  const paired=parkSouth||westObservatory||name==='West Johnson Street'||name==='Campus Drive'||
    (university&&(x> -1298.8||x< -1363.1&&x> -1435))||
    (name==='North Charter Street'&&z>375.8&&z<404.5)||
    (name==='North Randall Avenue'&&(z>466.7&&z<593||z>749&&z<791));
  const bus=university&&x>=-819&&r>=4.9;
  const bicycle=park&&z>125.9||name==='North Charter Street'&&z<375.8||
    name==='West Dayton Street'||name==='Observatory Drive'&&x< -1034.4||
    university&&x< -898.2||name==='North Lake Street'&&z>336&&z<416;
  const shared=park&&z>82.1&&z<125.9||name==='Observatory Drive'&&x> -478.5||
    name==='Linden Drive'||name==='Elm Drive'||name==='North Lake Street'&&z<287;
  const split=park&&z>309.3&&z<412.1;
  const count=westObservatory?1:r>6.1?4:r>4.65?3:2;
  const cycle=bus?r-3.79:shared?r*.55:bicycle?r-Math.min(.99,.224*r):0;
  return {paired,bus,bicycle,shared,split,count,cycle};
}
// A signal is usually at the roadway junction. Follow the actual
// approaches outward to the first crossing and mark the waiting side.
// A divided one-way street gets a full-width bar on the inbound legs.
export function approaches(w){
  const crossings=new Map(),controls=new Set(),bars=new Grid(32);
  const key=(x,z)=>x+','+z;
  for(const [kind,x,z] of w.props){
    if(kind==='stop'||kind==='traffic_signals')controls.add(key(x,z));
  }
  for(const [k,width,,,p] of w.roads)if(k===5&&p.length>=4){
    for(let i=0;i<p.length;i+=2)crossings.set(key(p[i],p[i+1]),width*.5);
  }
  for(const [k,width,,name,p] of w.roads){
    if((k!==1&&k!==2)||width>24||width<6)continue;
    const r=width*.5;
    for(let i=0;i<p.length;i+=2){
      if(!controls.has(key(p[i],p[i+1])))continue;
      // The stop at the foot of Observatory Drive is an approach node.
      if(name==='Observatory Drive'&&p[i]===-61.5){
        bars.insert({name,x:-61.5,z:81.8,u:1,v:.016,left:.14,right:3.57},-61.5,81.8);
        continue;
      }
      // At Charter and Johnson each signal node marks its own inbound
      // approach, upstream of the crosswalk. The intersection centre
      // itself has no signal tag. Keep the three surveyed locations.
      const x=p[i],z=p[i+1];
      if(name==='West Johnson Street'&&x===-481.3&&z===536.2){
        bars.insert({name,x,z,u:1,v:0,left:-r+.44,right:r-.44},x,z);
        continue;
      }
      if(name==='North Charter Street'&&(x===-467.1&&z===520.3||x===-467.5&&z===550.1)){
        const v=z<536?1:-1;
        bars.insert({name,x,z,u:-.02*v,v,left:.13,right:r-.44},x,z);
        continue;
      }
      for(const step of [-2,2]){
        let run=0;
        for(let j=i+step;j>=0&&j<p.length;j+=step){
          const a=p[j],b=p[j+1],c=p[j-step],d=p[j-step+1];
          run+=dist(a,b,c,d);
          if(run>20.7)break;
          const radius=crossings.get(key(a,b));
          if(!radius||run<4.5)continue;
          const road=lanes(name,a,b,r);
          if(road.paired&&step===2)break;
          // Use the incoming tangent for an oblique or curved approach.
          let u=c-a,v=d-b;
          if(j+step>=0&&j+step<p.length){u=a-p[j+step];v=b-p[j+step+1]}
          const length=Math.hypot(u,v);
          if(length<.02)break;
          u/=length;v/=length;
          const gap=radius+1.31;
          const x=a-u*gap,z=b-v*gap;
          const left=road.paired?-r+.44:road.split&&v>0?-2.52:.13;
          const right=r-.44;
          if(!bars.get(x,z).some(s=>dist(s.x,s.z,x,z)<2.75))bars.insert({name,x,z,u,v,left,right},x,z);
          break;
        }
      }
    }
  }
  return bars;
}
