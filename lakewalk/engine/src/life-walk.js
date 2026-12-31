import {clamp,mix,PI,random,wrap} from './geo.js';

// Each student has an individual cadence at the route's prescribed speed.
// Work in rig meters throughout, except for the cached world-space steps.
export function gait(agent){
  const rnd=random((agent.seed??agent.style*1327)^0x5de92b);
  const speed=agent.speed/agent.scale;
  const stride=clamp(1.34+.49*(speed-1.27)+.092*(rnd()-.5),1.245,1.47);
  const phase=rnd(),width=.057+.016*rnd(),toeOut=.049+.092*rnd();
  const leg=side=>({stride,width,toeOut,side,offset:phase+(side>0?.5:0)});
  return {
    stride,phase,width,bearing:0,
    heel:.154+.048*rnd(),toe:.464+.091*rnd(),lead:.033+.012*rnd(),
    sway:.024+.011*rnd(),arm:.183+.135*rnd(),bend:.252+.172*rnd(),
    lag:.11+.233*rnd(),bias:.047*(rnd()-.5),lean:.028+.061*rnd(),
    elbow:.04+.017*rnd(),grip:agent.style%7&&rnd()<.293?(rnd()<.5?-1:1):0,
    left:leg(-1),right:leg(1)
  }
}

const duty=.591,heel=-.069,toe=.193,sole=.082,trail=.05;
function anchor(entry,lanePoint,w,foot,leg,step){
  const {agent,path}=entry,{scale}=agent;
  const {offset,side,stride,width,toeOut}=leg;
  // Pick the sole center at mid-stance. Sampling the same position on the
  // mapped track throughout a step prevents skating around curved paths.
  const s=((step+.5*duty-offset)*stride-trail)*scale;
  const period=(path.length+PI*agent.lane)*2;
  const p=lanePoint(path,agent,s<0?s+period:s);
  foot.step=step;foot.travel=entry.travel;foot.shift=agent.slide||0;foot.steer=entry.steer||0;
  foot.x=p.x+p.dz*side*width*scale;
  foot.z=p.z-p.dx*side*width*scale;
  foot.yaw=Math.atan2(p.dx,p.dz)+side*toeOut;
  const u=Math.sin(foot.yaw)*scale,v=Math.cos(foot.yaw)*scale;
  // Estimate pitch along this shoe's axis. On Bascom Hill the slope can
  // differ from the grade under the center of the body.
  const rear=w.floor(foot.x+heel*u,foot.z+heel*v);
  const front=w.floor(foot.x+toe*u,foot.z+toe*v);
  foot.y=mix(rear,front,-heel/(toe-heel));
  const grade=clamp((front-rear)/(scale*(toe-heel)),-.39,.39);
  foot.pitch=-Math.atan(grade);
  // Bring the leading foot slightly closer on a descent.
  const correction=.2*clamp(grade,-.118,.118);
  foot.x+=u*correction;foot.z+=v*correction;foot.y+=scale*grade*correction;
  return foot
}
function contact(entry,lanePoint,w,leg,step,moving){
  if(leg.here?.step!==step){
    if(leg.next?.step===step){
      const last=leg.here;leg.here=leg.next;leg.next=last
    }else leg.here=anchor(entry,lanePoint,w,leg.here||{},leg,step)
  }
  if(moving&&leg.next?.step!==step+1)
    leg.next=anchor(entry,lanePoint,w,leg.next||{},leg,step+1)
}

function rotation(g,f,t){
  if(f<.112)return -g.heel*(1-f/.112)**2;
  if(f<.396)return 0;
  if(f<=duty)return g.toe*((f-.396)/(duty-.396))**2;
  // Plantar flexion peaks shortly after toe-off. The shoe levels while
  // passing the standing leg, then exposes its heel before landing.
  if(t<.22){
    const k=t/.22;
    return g.toe+.244*k*(2-k)
  }
  if(t<.852){
    const k=(t-.22)/.632;
    return mix(g.toe+.244,-g.heel-.061,k*k*(3-2*k))
  }
  const k=(t-.852)/.148;
  const end=2*g.heel/.112*(1-duty)*.148;
  return -g.heel-.061+k*k*(.183-end+(end-.122)*k)
}

// Return the ankle to the rig's frame and roll the shoe about whichever
// end of the sole is planted. The shin can pivot independently.
export function placeFoot(actor,entry,w,lanePoint,side,ankle,shoe){
  const {mesh,scale,walk:g}=actor;
  const leg=side<0?g.left:g.right;
  const cycle=entry.travel/(scale*g.stride)+leg.offset;
  const step=Math.floor(cycle),f=cycle-step;
  const t=clamp((f-duty)/(1-duty)),blend=t*t*(3-2*t);
  contact(entry,lanePoint,w,leg,step,t>0);
  const a=leg.here,b=t>0?leg.next:a;
  const slide=entry.agent.slide||0;
  if(t>0&&(slide||b.shift||b.steer)){
    // During a pass aim the swinging foot for the next mid-stance. A
    // planted foot retains the landing position until its heel lifts.
    const dir=entry.agent.passSide||Math.sign(slide);
    const lateral=entry.lateralSpeed||0;
    const target=slide+clamp(lateral*(.394+.161*(1-t)),-.264,.264);
    const dt=Math.abs(entry.travel-b.travel)/entry.agent.speed;
    const response=dt/(.058+dt);
    const goal=dir*clamp(dir*target,0,1.095);
    b.shift+=clamp((goal-b.shift)*response,-1.67*dt,1.67*dt);
    b.steer=mix(b.steer,g.bearing,response);
  }
  if(t>0)b.travel=entry.travel;
  const delta=clamp((mix(a.shift,b.shift,blend)-slide)/scale,-.211,.211);
  const shift=slide+scale*delta;
  const yaw=a.yaw+wrap(b.yaw-a.yaw)*blend-mix(a.steer,b.steer,blend);
  const pitch=mix(a.pitch,b.pitch,blend),angle=pitch+rotation(g,f,t);
  const pivot=f<.28?heel:f<=duty?toe:mix(toe,heel,blend);
  const roll=sole*Math.sin(angle)+pivot*(Math.cos(pitch)-Math.cos(angle));
  const rise=sole*Math.cos(angle)+pivot*(Math.sin(angle)-Math.sin(pitch));
  const clearance=Math.sin(PI*t);
  const {position:p,rotation:r}=mesh;
  const turn=clamp(wrap(yaw-r.y),-.71,.71);
  const c=Math.cos(r.y),s=Math.sin(r.y);
  const dx=(mix(a.x,b.x,blend)-p.x-entry.dz*shift)/scale;
  const dz=(mix(a.z,b.z,blend)-p.z+entry.dx*shift)/scale;
  // Shorten the reach during a tight U turn at a path endpoint.
  const lateral=side*g.width-delta,along=(duty*.5-f+blend)*g.stride-trail;
  const x0=lateral*Math.cos(g.bearing)+along*Math.sin(g.bearing);
  const z0=along*Math.cos(g.bearing)-lateral*Math.sin(g.bearing);
  const x=clamp(clamp(dx*c-dz*s,x0-.077,x0+.077),-.264,.264);
  const z=clamp(dx*s+dz*c,z0-.093,z0+.093);
  let ground=mix(a.y,b.y,blend);
  if(shift||slide)ground=w.floor(p.x+scale*(c*x+s*z),p.z+scale*(c*z-s*x));
  const lift=clearance*(.048+.05*(1-t)**2);
  ankle.set(x+Math.sin(turn)*roll+side*.016*clearance,
    clamp((ground-p.y)/scale,-.213,.213)+rise+lift,
    z+Math.cos(turn)*roll);
  shoe.makeRotationFromEuler(actor.euler.set(angle,turn,0,'YXZ')).setPosition(ankle);
  // Anticipate the change in support near heel strike and toe-off.
  return lift*(t**5+(1-t)**4)
}

// Smoothly transfer weight between the two supporting legs instead of
// snapping the head down the instant one knee reaches its extension limit.
export function support(hip,pivot,ankle,landing){
  const x=pivot.x-ankle.x,z=pivot.z-ankle.z;
  const limit=ankle.y-landing+Math.sqrt(Math.max(.35,.902**2-x*x-z*z))-pivot.y;
  const amount=Math.max(0,.023-Math.abs(hip-limit));
  return Math.min(hip,limit)-amount*amount/.092
}


