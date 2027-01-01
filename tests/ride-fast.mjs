// node tests/ride-fast.mjs
// The motorcycle at up to 200 mph: what it sees ahead, dead ends and the edge of the map, cars and
// people far away, friends, the streets that load around it, and the view from the seat.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {CampusLife} from '../src/life.js';
import {Traffic} from '../src/life-traffic.js';
import {People} from '../src/people.js';
import {Roadside} from '../src/roadside.js';
import {Street} from '../src/street.js';
import {RAD,dist,random} from '../src/geo.js';
import {mph} from '../src/streets.js';
import {spare} from '../src/ride-ahead.js';
import {BIKES,figures} from '../src/motorcycle-garage.js';
import {drawn} from './motorcycle-dash-ink.mjs';
import {chosen} from './motorcycles.mjs';
import {bearing,course,hold,net,notes,rider,steer,w} from './riding.mjs';

const near=(a,b,e,text='')=>assert.ok(Math.abs(a-b)<=e,`${text} ${a} is not near ${b}`);
const top=200*mph,dt=1/60;
// The lane from here on, without the small corners of the map: its points, how far on each is, and
// the place at a distance along it and so far to the right.
function road(start,way,length){
  const lane=course(start,way,length);
  const line=lane.map((_,i)=>{const n=Math.min(6,i,lane.length-1-i),part=lane.slice(i-n,i+n+1);return [0,1].map(k=>part.reduce((sum,p)=>sum+p[k],0)/part.length)});
  const far=[0];for(let i=1;i<line.length;i++)far.push(far[i-1]+dist(...line[i-1],...line[i]));
  const at=(d,side=0)=>{const i=far.findIndex(f=>f>=d)||1,[a,b]=line[i-1],[c,e]=line[i],l=far[i]-far[i-1],u=(c-a)/l,v=(e-b)/l,f=d-far[i-1];return {x:a+u*f-v*side,z:b+v*f+u*side,u,v}};
  return {line,far,at}
}

// ---- It looks for cars and people only where they can be. The answer is the same as from every meter.
{
  const r=random(11),[s,p]=rider(-160,409,270),{ride}=p,{ahead}=ride;let held=0;
  // Every meter for everybody, as it was up to 45 mph. The rules for a distance and a gap are the same.
  const plain=v=>{
    const {bike}=ride,{x,z,yaw}=s,u=Math.sin(yaw*RAD),q=-Math.cos(yaw*RAD);let safe=Infinity;
    const pass=(it,ease,stop,then=()=>it)=>{
      let last=spare(bike,it,x,z,u,q);
      for(let d=1-p.distance%1,back=0;last>=0&&d<4+v*.4+v*v/12;back=d,d++){
        const gap=spare(bike,then(d),x+u*d,z+q*d,u,q),far=gap<0?d+gap/(last-gap)*(d-back):d;
        safe=Math.min(safe,Math.max(stop(far),gap>0?1.5+ease*gap:0));last=gap
      }
    };
    for(const c of ride.nearby.cars)pass(c,24,d=>Math.sqrt(12*Math.max(0,d-1.2-v*.3)));
    for(const o of ride.nearby.people)for(const t of [-.5,.5])pass(o,16,d=>Math.sqrt(10*Math.max(0,d-1)),d=>{
      const k=Math.max(0,d/Math.max(v,1.5)+t);return {x:o.x+o.vx*k,z:o.z+o.vz*k}
    });
    return safe
  };
  for(let n=0;n<4000;n++){
    const v=r()*20,some=(count,make)=>Array.from({length:Math.floor(r()*count)},()=>{
      const d=r()*70-12,o=(r()-.5)*(r()<.5?8:40),a=s.yaw*RAD;return make(s.x+Math.sin(a)*d-Math.cos(a)*o*-1,s.z-Math.cos(a)*d+Math.sin(a)*o)
    });
    s.yaw=r()*360;p.distance=r()*50;ahead.reset();
    ride.nearby={cars:some(5,(x,z)=>{const a=r()*7,bus=r()<.2;return {x,z,dx:Math.sin(a),dz:Math.cos(a),half:bus?6.12:2.23,width:bus?1.27:.954,speed:r()*9}}),
      people:some(6,(x,z)=>{const a=r()*7,go=r()<.3?0:r()*4.6;return {x,z,vx:go*Math.sin(a),vz:go*Math.cos(a)}})};
    // An answer well above the present speed slows nobody down.
    const [a,b]=[plain(v),ahead.clear(v)].map(k=>Math.min(k,v+.5,20));
    near(b,a,1e-9,`${v} m/s, scene ${n}`);if(a<v)held++
  }
  assert.ok(held>400,'the scenes hold hardly anyone: '+held)
}
// ---- A frame at 200 mph among 35 cars and 40 people leaves time for everything else.
{
  const r=random(3),all={cars:[],people:[]},[s,p]=rider(-160,409,270,'moto',()=>all);
  for(let i=0;i<75;i++){
    const d=r()*600,o=(i<35?6:9)*(r()<.5?-1:1)*(1+r()),a=s.yaw*RAD,x=s.x+Math.sin(a)*d+Math.cos(a)*o,z=s.z-Math.cos(a)*d+Math.sin(a)*o;
    if(i<35)all.cars.push({x,z,y:s.foot,dx:Math.sin(a),dz:-Math.cos(a),half:2.23,width:.954,speed:8});
    else all.people.push({x,z,y:s.foot,vx:1.3*Math.sin(a),vz:-1.3*Math.cos(a)})
  }
  const at={...s},frame=()=>{Object.assign(s,at);p.forward=top;const t=performance.now();p.tick(1/60);return performance.now()-t};
  for(let i=0;i<60;i++)frame();
  const times=Array.from({length:60},frame).sort((a,b)=>a-b);
  assert.ok(times[30]<3,`a frame at 200 mph takes ${times[30]} ms`)
}
// ---- With an open throttle it still stops by itself where a street ends for good, at a dead end or
// the edge of the map, also round a bend. Its rider reads why.
{
  let ends=0,edges=0,backed=0,fastest=0;
  for(const last of net.pieces)for(const end of [0,1]){
    if(!last.open[end])continue;
    // Back along the street as far as it hardly bends.
    let q=last,way=end?1:-1,far=0;const back=[];
    while(far<620){
      back.push([q,way]);far+=q.length;
      const next=q.ends[way>0?0:1].map(([p,e])=>[p,e?1:-1]).find(([p,k])=>p!==q&&p.name===q.name&&way*k*(q.u*p.u+q.v*p.v)>.9995);
      if(!next)break;[q,way]=next
    }
    if(far<150)continue;
    const [x,z,u,v]=end?[last.c,last.d,last.u,last.v]:[last.a,last.b,-last.u,-last.v];
    const line=[...back.reverse().flatMap(([s,way])=>{
      const off=(s.way?0:s.half/2)*way,n=Math.ceil(s.length/4);
      return Array.from({length:n},(_,i)=>{const f=(way>0?i:n-i)/n*s.length;return [s.a+s.u*f-s.v*off,s.b+s.v*f+s.u*off]})
    }),[x+400*u,z+400*v]];
    for(const {id,performance} of chosen){
      const [s,p]=rider(-160,409,270,'moto',undefined,id),[a,b]=line[1],run={i:1};
      Object.assign(s,{x:a,z:b,yaw:(bearing(line.slice(1))+360)%360,foot:w.floor(a,b)});notes.length=0;
      let v=p.forward=Math.min(performance.top*mph,Math.sqrt(12*(Math.hypot(a-x,b-z)-20))),hit=0,t=0;fastest=Math.max(fastest,v);
      for(;t<40&&(v>.65||t<1);t+=dt){steer(p,line,run,dt,'KeyW ShiftLeft');if(v-p.forward>18*dt&&Math.hypot(s.x-x,s.z-z)<40)hit=Math.max(hit,v);v=p.forward}
      // The last few meters at walking pace.
      p.pad=[0,0];hold(p,'KeyW ShiftLeft',9);
      const gap=Math.hypot(s.x-x,s.z-z),what=`${id} at the end of ${last.name}`;
      assert.ok(gap<last.half+4&&s.speed<.65,`${what} stops ${gap} m away`);
      assert.ok(hit<3.2,`${what} hits it at ${hit} m/s`);assert.ok(notes.length,what+' is not explained');
      // Held there, the engine idles. And the edge of the map is called that.
      const {engine}=p.ride;assert.ok(engine.load<.05&&engine.rpm<p.ride.bike.engine.idle*1.1,`${what} the engine turns at ${engine.rpm}`);
      // Once it stands, the first press of S backs out.
      if(p.speed<.1){
        const [c,d]=[s.x,s.z];hold(p,'KeyS',2);backed++;
        assert.ok(Math.hypot(s.x-c,s.z-d)>.5,what+' it does not back out')
      }
      if(w.collide(x+2*u,z+2*v,.3)==='boundary'){edges++;assert.match(notes[0],/edge of the campus/,what)}
    }
    ends++
  }
  assert.ok(ends>14&&edges>9&&backed>50&&fastest>70,`${ends} ends, ${edges} times the edge of the map, ${fastest/mph} mph`)
}
// ---- At 200 mph on Campus Drive, someone or something in the lane a third of a mile on, round a bend.
// It stops short of them without a jolt, and rides past everyone who is not in its way.
{
  const start=net.pieces.filter(q=>q.name==='Regent Street').sort((a,b)=>Math.hypot(a.a+1049,a.b-1020)-Math.hypot(b.a+1049,b.b-1020))[0];
  const {line,at}=road(start,start.u>0?1:-1,1150);
  const go=(id,all,from=20,seconds=24)=>{
    const [s,p]=rider(-160,409,270,'moto',()=>all,id),a=at(from),run={i:0};
    Object.assign(s,{x:a.x,z:a.z,yaw:(Math.atan2(a.u,-a.v)/RAD+360)%360,foot:w.floor(a.x,a.z)});let v=p.forward=top,jolt=0,least=99;
    for(let t=0;t<seconds;t+=dt){
      steer(p,line,run,dt,'KeyW ShiftLeft');if(Math.hypot(s.x-line.at(-1)[0],s.z-line.at(-1)[1])<30)break;
      const u=Math.sin(s.yaw*RAD),q=-Math.cos(s.yaw*RAD);
      for(const it of [...all.cars,...all.people])least=Math.min(least,spare(p.ride.bike,it,s.x,s.z,u,q));
      // Only near them. Elsewhere it may touch the kerb.
      for(const it of [...all.cars,...all.people]){
        if(it.vx!==undefined){it.x+=it.vx*dt;it.z+=it.vz*dt}
        if(it.speed){it.on+=it.way*it.speed*dt;Object.assign(it,car(it.on,it.side,it.way,it.speed))}
        if(Math.hypot(it.x-s.x,it.z-s.z)<60)jolt=Math.max(jolt,(v-p.forward)/dt)
      }
      v=p.forward
    }
    return {s,p,jolt,least,v}
  };
  const car=(on,side,way=1,speed=0)=>{const a=at(on,side);return {x:a.x,z:a.z,y:w.floor(a.x,a.z),dx:a.u*way,dz:a.v*way,half:2.23,width:.954,speed,on,side,way}};
  const person=(d,side,vx=0,vz=0)=>{const a=at(d,side);return {x:a.x,z:a.z,y:w.floor(a.x,a.z),vx,vz}};
  const free=go('racer',{cars:[],people:[]}).v;assert.ok(free>top*.85,`only ${free} m/s on a free street`);
  for(const {id} of chosen)for(const [what,all] of [['car',{cars:[car(720,0)],people:[]}],['person',{cars:[],people:[person(720,0)]}]]){
    const {v,least,jolt}=go(id,all,20,28);
    assert.ok(v<.2&&least>.3&&least<3,`${id} stops ${least} m from a ${what}, ${v} m/s`);assert.ok(jolt<18,`${id} brakes with ${jolt} for a ${what}`)
  }
  // Behind a car that drives in its lane it slows down to that speed and follows.
  {
    const {v,least,jolt}=go('racer',{cars:[car(700,0,1,9)],people:[]},20,30);
    assert.ok(Math.abs(v-9)<2.5&&least>.3&&jolt<18,`${v} m/s and ${least} m behind a car at 9 m/s, brakes with ${jolt}`)
  }
  // One that comes the other way in its own lane, and people on both sides of the lane.
  const past=go('racer',{cars:[car(900,-3.4,-1,9)],people:[person(500,2.6),person(800,-2.9)]}).v;
  assert.ok(past>free*.9,`${past} m/s past others and ${free} without them`);
  // Someone who walks across, whenever they start. Brakes and wind together take up to 16 m/s2.
  for(let side=-14;side<=14;side+=2){
    const a=at(500),k=-1.4*Math.sign(side),{least,jolt}=go('racer',{cars:[],people:[person(500,side,-a.v*k,a.u*k)]});
    assert.ok(least>-.01&&jolt<18,`${least} m from someone who walks across from ${side} m, brakes with ${jolt}`)
  }
}
// ---- A rider who comes back to the middle of the street sees the car that stands there. One that comes
// the other way is met on its own side, wherever the motorcycle points.
{
  const q=net.pieces.find(q=>q.name==='West Johnson Street'&&q.length>110),v=40,at=(f,o)=>[q.a+q.u*f-q.v*o,q.b+q.v*f+q.u*o];
  const safe=(o,side,way,speed)=>{
    const [x,z]=at(5,o),[X,Z]=at(75,side),[s,p]=rider(x,z,0);
    Object.assign(s,{x,z,yaw:bearing([[x,z],at(75,0)]),foot:w.floor(x,z)});p.forward=v;p.ride.street=q;
    p.ride.around=()=>({cars:[{x:X,z:Z,dx:q.u*way,dz:q.v*way,half:2.23,width:.954,speed}],people:[]});
    p.ride.nearby=p.ride.lookout();return p.ride.clear(v)
  };
  for(const o of [-4,-3,0,3,4])assert.ok(safe(o,0,1,0)<v,`${safe(o,0,1,0)} m/s toward a car in the middle, from ${o} m beside it`);
  assert.ok(safe(0,3.4,1,0)>v&&safe(3,-1.5,-1,9)>v,'it brakes for a car that is not in its way');
  // One that drives off leaves more room to stop, one that comes toward it less.
  const [away,still,closer]=[safe(0,0,1,9),safe(0,0,1,0),safe(0,0,-1,9)];
  assert.ok(away>still+2&&closer<still-2,`${away} m/s behind a car that drives off, ${still} when it stands, ${closer} when it comes closer`)
}
// ---- People beside the street hear a fast motorcycle from beyond a bend. They stay where they are, and
// those in its lane step out of it.
{
  const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.62,.64,.47)},camera=new T.PerspectiveCamera(70,1.8,.07,10500);
  const start=net.pieces.filter(q=>q.name==='Campus Drive').sort((a,b)=>dist(a.a,a.b,-2976,297)-dist(b.a,b.b,-2976,297))[0];
  let most=0,met=0;
  for(const way of [1,-1]){
    const {far,at}=road(start,way,700);
    for(let there=110;there<far.at(-1)-10;there+=15)for(const side of [-4,-2.6,-.3,.3,2.6,4]){
      const people=new People(new T.Scene(),w,light),{x,z,u,v}=at(there,side),walk=there%2?1:-1;
      const agent={ride:false,style:3,scale:1,seed:3,speed:1.2,lane:0,start:20},[s,p]=rider(x,z,0,'moto',undefined,'vfour');
      Object.assign(people,{routes:[{length:40,agents:[agent],line:[-20,20].map(d=>({x:x+u*d*walk,z:z+v*d*walk,s:d+20}))}]});
      people.clearance.blocked=()=>false;
      for(let back=100;back>8;back-=4){
        const a=at(there-back);Object.assign(s,{x:a.x,z:a.z,yaw:(Math.atan2(a.u,-a.v)/RAD+360)%360,foot:w.floor(a.x,a.z)});p.forward=p.speed=60;
        p.ride.street=net.find(a.x,a.z,s.yaw,s.foot,p.ride.street);p.ride.nearby=p.ride.lookout();
        people.lastX=a.x;people.lastZ=a.z;camera.position.set(a.x,p.eye,a.z);people.update(camera,0,1/15,2,p.ride.body);
        most=Math.max(most,Math.abs((a.u*u+a.v*v)<.9998?Math.acos(a.u*u+a.v*v)/RAD:0));
        const now=side+(agent.slide||0)*walk;
        if(Math.abs(side)>2)assert.ok(Math.abs(now)>Math.abs(side)-.5,`${there} m on, someone ${side} m beside the motorcycle steps to ${now} m`);
        else if(back<13){assert.ok(Math.abs(now)>.7,`${there} m on, someone in the lane stays ${now} m beside the line`);met++}
      }
    }
  }
  assert.ok(most>10&&met>50,`bends of ${most} degrees, ${met} times someone in the lane`);
  // More people near the street than the game can show. The one who stands on it far ahead comes first.
  const wide=net.pieces.filter(q=>q.name==='Regent Street').sort((a,b)=>dist(a.a,a.b,-1049,1020)-dist(b.a,b.b,-1049,1020))[0];
  const {at}=road(wide,wide.u>0?1:-1,700),a=at(60),[s,p]=rider(a.x,a.z,0,'moto',undefined,'racer'),people=new People(new T.Scene(),w,light);
  const one=(d,side,idle)=>{const {x,z,u,v}=at(d,side);return {ride:false,style:3,scale:1,seed:3,speed:0,lane:0,start:20,idle,x,z,dx:-u,dz:-v}};
  const far=one(320,0,true),crowd=Array.from({length:240},(_,i)=>one(72+i%60*.8,(i%2?1:-1)*(10+Math.floor(i/60)*1.2),true));
  Object.assign(people,{routes:[{length:40,agents:[...crowd,far],line:[[0,0],[40,0]].map(([x,z])=>({x,z,s:x}))}]});people.clearance.blocked=()=>false;
  Object.assign(s,{x:a.x,z:a.z,yaw:(Math.atan2(a.u,-a.v)/RAD+360)%360,foot:w.floor(a.x,a.z)});p.forward=p.speed=s.speed=70;p.ride.street=net.find(s.x,s.z,s.yaw,s.foot,null);p.ride.nearby=p.ride.lookout();
  p.camera(camera,true);camera.updateMatrixWorld(true);people.lastX=s.x;people.lastZ=s.z;people.update(camera,0,1/60,0,p.ride.body);
  const shown=[...people.active].filter(([,b])=>b.mesh.visible).map(([b])=>b);
  assert.ok(shown.length===9&&shown.includes(far),`${shown.length} people, ${shown.includes(far)?'with':'without'} the one ahead`)
}
// ---- The game puts people and cars on the street as far ahead as a fast rider has to see them. For
// a slow one they come and go where they always did.
{
  const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.62,.64,.47)},camera=new T.PerspectiveCamera(70,1.8,.07,10500);
  const life=Object.assign(Object.create(CampusLife.prototype),{street:{update(){}}}),scene=new T.Scene();
  life.people=new People(scene,w,light);life.traffic=new Traffic(scene,w,light,{uniforms:{wisconsin:{value:null}}});
  life.traffic.buses={update(){},share(){},near:[],solid:()=>[]};   // the buses have tests of their own
  const look=(x,z,yaw,v,q)=>{
    const [s,p]=rider(x,z,yaw,'moto',()=>life.around(),'racer');let people=0,cars=0;p.ride.street=net.find(s.x,s.z,s.yaw,s.foot,null);
    for(let i=0;i<90;i++){
      p.forward=v;p.speed=v;p.ride.nearby=p.ride.lookout();p.camera(camera,true);life.update(camera,300+i/3,1/3,q,p.ride.body);
      const all=life.around(),{ahead}=p.ride,far=it=>{const at=ahead.on(it.x,it.z,8);return at?at[0]:0};
      people=Math.max(people,...all.people.map(far));cars=Math.max(cars,...all.cars.map(far))
    }
    return {people,cars}
  };
  for(const q of [0,1,2])for(const [x,z,yaw,cars] of [[-1040,1021.5,90,0],[625,343,290,300]]){
    const fast=look(x,z,yaw,top,q),slow=look(x,z,yaw,11,q);
    assert.ok(fast.people>300&&fast.cars>=cars,`at 200 mph and quality ${q} it sees ${JSON.stringify(fast)}`);
    assert.ok(slow.people<110&&slow.cars<160,`at 25 mph and quality ${q} there is ${JSON.stringify(slow)}`)
  }
}
// ---- Curbs, signs and lamps stand well ahead of a fast rider, at any quality. A slow one gets as
// many as ever.
{
  const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.62,.64,.47)},surface={uniforms:{campusSignals:{value:new T.Vector4()},time:{value:0}}};
  const start=net.pieces.filter(q=>q.name==='Campus Drive').sort((a,b)=>dist(a.a,a.b,-871,395)-dist(b.a,b.b,-871,395))[0],
    line=course(start,start.u<0?1:-1,900).filter(([x,z],i,all)=>!i||dist(x,z,...all[i-1])>1);
  const [s,p]=rider(...line[1],bearing(line.slice(1)));
  for(const q of [0,1,2]){
    const seen=[20,top].map(v=>{
      const roads=new Roadside(new T.Scene(),w,light),street=new Street(new T.Scene(),w,light,surface);let curbs=999,props=999,most=0;
      for(let i=1,first=true;i<(v>20?160:40);i++){
        // Three frames for the four meters from one point to the next at 200 mph.
        Object.assign(s,{x:line[i][0],z:line[i][1],yaw:bearing(line.slice(i))});p.forward=v;
        const {lead}=p.ride.body;let n=first?999:Math.round(240/v);
        while(n--){roads.update(s.x,s.z,q,lead);street.update(s.x,s.z,q,0,lead);if(first&&!roads.jobs.length&&!street.todo.length)break}
        first=false;most=Math.max(most,roads.active.size);
        const [a,b]=line[i+1],l=dist(s.x,s.z,a,b),way=[(a-s.x)/l,(b-s.z)/l];
        for(let d=0;d<400;d+=8){
          const x=s.x+way[0]*d,z=s.z+way[1]*d,g=street.tiles;
          if(!roads.active.has(Math.floor(x/32)+','+Math.floor(z/32)))curbs=Math.min(curbs,d);
          if(g.get(x,z).length&&!street.visible.has(g.key(x,z)))props=Math.min(props,d)
        }
      }
      return {curbs,props,most}
    });
    const [slow,fast]=seen;
    assert.ok(fast.curbs>=slow.curbs+48&&fast.props>=slow.props+48,`at quality ${q} they stand ${JSON.stringify(seen)} m ahead`);
    assert.ok(slow.most<=[17,27,38][q]&&fast.most<slow.most*1.8,`at quality ${q} there are ${JSON.stringify(seen)}`)
  }
}
// ---- The list and the README tell the same figures of each one.
{
  const readme=readFileSync(new URL('../README.md',import.meta.url),'utf8');
  for(const b of BIKES){
    const {name,performance:{hp,sixty,top}}=b;
    assert.ok(hp>=50&&hp<250&&hp%1===0&&top%1===0&&top>100&&top<=200&&Math.abs(sixty*10-Math.round(sixty*10))<1e-9,name);
    assert.equal(figures(b).replaceAll('\u00a0',' '),`${hp} hp · 0–60 in ${sixty.toFixed(1)} s · ${top} mph`);
    assert.ok(readme.includes(`| ${name} | ${hp} hp | ${sixty.toFixed(1)} s`)&&new RegExp(`\\| ${name} .*\\| ${top} mph(\\\\\\*)? \\|`).test(readme),name+' in the README')
  }
}
// ---- On every dash the speed stands clear of the sign, border and all, and the scale ends beyond the top speed.
for(const b of chosen){
  const {top}=b.performance,{gauge}=await b.load();
  for(const [mph,limit] of [[24,25],[88,25],[100,25],[top,35],[top,0],[199,25]]){
    const {texts,boxes}=await drawn(b,{mph,limit,gear:6,time:'12:41',trip:12.3}),{x,y,size,align}=texts.find(t=>t.text===String(mph));
    // A bold digit is at most .6 of its size wide in the font of the game, and .72 of it high.
    const wide=.6*size*String(mph).length,left=align==='right'?x-wide:x,all=[left,y-.72*size,left+wide,y];
    assert.ok(left>0&&left+wide<b.dash[0],`${mph} does not fit the dash of ${b.name}`);
    for(const [a,c,w,h] of boxes)assert.ok(all[0]>a+w+8||all[2]<a-8||all[1]>c+h+8||all[3]<c-8,`${mph} covers something at ${a},${c} on the dash of ${b.name}`)
  }
  const [,dial]=gauge.match(/clamp\(pace,0\.,(\d+)\./)??[],[,line]=gauge.match(/pace\/(\d+)\./)??[];
  assert.ok(!/\bpace\b/.test(gauge)||+(dial??line)>=top,`the scale of ${b.name} ends at ${dial??line} mph`)
}
// ---- From the seat: up to 45 mph the picture is as ever. Beyond, it gets wider little by little, and
// shakes no faster than at 45 mph. With Reduce motion neither happens.
{
  const [s,p]=rider(-160,409,270),camera=new T.PerspectiveCamera(70,16/9,.07,10500),{ride}=p;ride.tuck=1;
  const shot=(v,still=false)=>{p.speed=v;p.camera(camera,still);return {fov:camera.fov,y:camera.position.y-p.eye}};
  p.bob=1;p.distance=3;
  const wide=v=>64+5+Math.min(22,Math.max(0,v-4))*.45;
  for(const v of [0,4,11.2,20.1,26])near(shot(v).fov,wide(v),1e-6,'the view angle');
  let last=shot(26).fov;
  for(let v=27;v<=89.4;v++){const {fov}=shot(v);assert.ok(fov>last&&fov-last<.2,`${fov} degrees at ${v} m/s`);last=fov}
  assert.ok(last>wide(89)+3&&last<wide(89)+6,'the view angle at 200 mph is '+last);
  near(shot(89,true).fov,69,1e-6,'still');near(shot(89,true).y,0,1e-9,'still');
  near(shot(89).y,-.045,.0031,'behind the screen');near(shot(20).y,0,.0031,'upright in town');
  // The shaking for each moment: at most a quarter of a turn from one frame to the next.
  ride.tuck=0;
  for(const v of [11.2,20.1,45,89.4]){
    let most=0,before=null;p.distance=0;ride.over=0;
    for(let i=0;i<240;i++){
      p.speed=v;p.distance+=v*dt;ride.settleView(dt);const phase=ride.road*Math.PI/.89*.76;
      if(before!==null)most=Math.max(most,phase-before);before=phase
    }
    near(most,Math.min(v,20.2)*dt*Math.PI/.89*.76,1e-6,`shaking at ${v} m/s`);assert.ok(most<Math.PI/2)
  }
}
