import {clamp,RAD} from './geo.js';
import {bend} from './sailing-rules.js';

// The other helmsmen see our approach and give way. Lake.update restores
// each original track on every frame. Keep small world-space corrections
// here only and leave the chart, waypoints and moored fleet untouched.
const passing=new WeakMap();
export function makeRoom(lake,state,time,camera){
  let changed=false;
  for(const vessel of lake.fleet){
    const {boat,open,L,speed}=vessel;
    if(!open||!boat.visible)continue;
    const p=boat.position,dx=p.x-state.x,dz=p.z-state.z;
    let r=passing.get(vessel);
    if(dx*dx+dz*dz>40*40&&(!r||Math.abs(r.u)+Math.abs(r.v)+Math.abs(r.heading)<.001||dx*dx+dz*dz>124*124)){
      if(r)passing.delete(vessel);
      continue
    }
    const a=boat.rotation.y,ax=Math.cos(a),az=-Math.sin(a);
    const dt=r?time-r.t:0;
    const start=!r||dt<0||dt>.76||Math.hypot(dx-r.x,dz-r.z)>dt*9+.37;
    if(start){
      const yaw=state.yaw*RAD,s=state.speed||0;
      r={vx:ax*speed-Math.sin(yaw)*s,vz:az*speed+Math.cos(yaw)*s,
        x:dx,z:dz,t:time,u:0,v:0,heading:0};
      passing.set(vessel,r)
    }else if(dt>.0001){
      const gain=1-Math.exp(-5.27*dt);
      r.vx+=gain*((dx-r.x)/dt-r.vx);
      r.vz+=gain*((dz-r.z)/dt-r.vz)
    }

    // Pass to one side of the projected crossing point, not whichever
    // side of the bow the player occupies at this instant. A course change
    // must never send a keelboat jumping sideways across the dinghy.
    const rate=Math.hypot(r.vx,r.vz);
    const x=rate>.17?r.vx/rate:ax,z=rate>.17?r.vz/rate:az;
    const across=x*dz-z*dx,along=Math.abs(dx*x+dz*z);
    const length=.405*L,beam=.171*L+2.36;
    const width=beam+length*Math.abs(x*az-z*ax);
    const reach=beam+length*Math.abs(x*ax+z*az);
    const bias=x*r.v-z*r.u;
    const pass=Math.abs(across)<.58?Math.sign(x*az-z*ax)||1:Math.sign(across);
    const side=Math.abs(across)<2.52&&Math.abs(bias)>.024?Math.sign(bias):pass;
    const lead=1-bend(reach,reach+23,along);
    const shift=side*lead*Math.max(0,width+.78-side*across);
    const u=-z*shift-r.u,v=x*shift-r.v;
    const slow=dt*Math.max(.28,speed*.823)/Math.max(.001,-u*ax-v*az);
    const pace=start?1:Math.min(slow,1-Math.exp(-2.15*dt),1.99*dt/Math.max(.001,Math.hypot(u,v)));
    if(dt>0&&!start){
      const rudder=Math.atan2(.63*pace*(az*u-ax*v)/dt,Math.max(.81,speed+.42*pace*(ax*u+az*v)/dt));
      r.heading+=(clamp(rudder,-.517,.517)-r.heading)*(1-Math.exp(-1.83*dt));
    }
    r.u+=pace*u;r.v+=pace*v;r.x=dx;r.z=dz;r.t=time;

    // A sudden reversal right alongside may defeat prediction. Resolve
    // the remaining clearance against the full swept waterline capsule.
    const angle=a+r.heading,c=Math.cos(angle),s=-Math.sin(angle);
    const X=dx+r.u,Z=dz+r.v,y=clamp(c*X+s*Z,-length,length);
    const hx=X-y*c,hz=Z-y*s,h=Math.hypot(hx,hz);
    if(h<beam){
      if(h<.0001){r.u-=s*beam*side;r.v+=c*beam*side}
      else{r.u+=hx*(beam/h-1);r.v+=hz*(beam/h-1)}
    }
    if(Math.abs(r.u)+Math.abs(r.v)+Math.abs(r.heading)<.0001)continue;
    p.x+=r.u;p.z+=r.v;boat.rotation.y=angle;
    changed=true
  }
  if(changed)lake.wake.update(time,camera.position.x,camera.position.z)
}
