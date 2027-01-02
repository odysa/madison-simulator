import {nativeKernels} from './walk-bridge.js';
import {BEAMS} from './climate-shader.js';
import {RAD,clamp,inPolygon} from './geo.js';
import {HEAD} from './road-lamps.js';
import {lampTexture,paintLamps} from './lamp-field.js';
import {NightGlow} from './night-glow.js';
import {litLenses} from './signals.js';
import {alumniParkSpots,alumniPoleLights} from './alumni-park-site.js';
import {WINTER_LAKE_LIGHTS} from './winter-lake-site.js';

const STRIDE=9,GLOW_RANGE=230,SIGNAL_RANGE=170,BEAM_RANGE=95;
const WARM=[1,.67,.28],WHITE=[1,.94,.82],TAIL=[1,.1,.05];
const LENSES=[[1,.13,.05],[1,.55,.06],[.08,1,.72]];
// Where the light sits on each post: over the road, and above ground.
const LAMPS={
  'road-lamp':{reach:HEAD.reach,height:HEAD.height,power:1.18,glow:2.9},
  street_lamp:{reach:0,height:4.64,power:1.02,glow:1.95},
  'mall-light':{reach:1.107,height:4.34,power:1.05,glow:2.0}
};
const BIKE_LAMP={height:.96,ahead:.62,drop:-.13,power:.8};
const OWN_LAMPS={bike:BIKE_LAMP,recumbent:BIKE_LAMP,moto:{height:.81,ahead:1.05,drop:-.05,power:1.1}};
const CAR_LAMP={height:.68,across:.68,drop:-.045,power:1.1},BUS_LAMP={...CAR_LAMP,height:.86,across:.8,tail:1.36};

// The fixtures over the Terrace stage, in the frame of bandstand.js.
const STAGE={x:26.54,z:10.483,turn:.129,front:3.1,height:4.05,spots:[-2.9,0,2.9],power:.62,glow:1.1};
// Light from windows and doors reaches a few meters past the walls. An estimate.
const SPILL={spacing:9,out:2.4,height:3.6,power:.54};
const HOMES=new Set(['house','detached','semidetached_house','allotment_house','garage','garages','shed','parking']);

function stageSpots(world){
  const c=Math.cos(STAGE.turn),s=Math.sin(STAGE.turn),{front,height,power,glow}=STAGE;
  return STAGE.spots.map(u=>{
    const x=STAGE.x+u*c-front*s,z=STAGE.z+u*s+front*c;
    return {x,y:world.altitude(x,z)+.6,z,height,power,glow}
  })
}
export function windowSpill(world){
  const spill=[];
  for(const [,,kind,,,,rings] of world.buildings){
    const ring=rings?.[0];
    if(!ring||HOMES.has(kind))continue;
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      const [a,b]=[ring[j],ring[j+1]],dx=ring[i]-a,dz=ring[i+1]-b,length=Math.hypot(dx,dz);
      const count=Math.floor(length/SPILL.spacing);
      for(let k=0;k<count;k++){
        const t=(k+.5)/count,u=-dz/length,v=dx/length;
        const side=inPolygon([ring],a+dx*t+u*.5,b+dz*t+v*.5)?-1:1;
        spill.push({x:a+dx*t+u*side*SPILL.out,z:b+dz*t+v*side*SPILL.out,height:SPILL.height,power:SPILL.power})
      }
    }
  }
  return spill
}
export function lampHeads(tiles){
  const heads=[];
  for(const items of tiles.cells.values())for(const o of items){
    const shared=o.lamp!=null,lamp=LAMPS[shared?'road-lamp':o.kind];
    if(!lamp)continue;
    const turn=shared?o.lamp:o.a;
    heads.push({x:o.x-lamp.reach*Math.sin(turn),z:o.z+lamp.reach*Math.cos(turn),y:o.y,
      height:lamp.height,power:lamp.power,glow:lamp.glow})
  }
  return heads
}
export function campusHeads(tiles,world){
  return [...lampHeads(tiles),...stageSpots(world),...alumniPoleLights(world),
    ...(world?.lakeFrozen?WINTER_LAKE_LIGHTS:[])]
}
export function campusField(heads,world){
  return [...heads,...windowSpill(world),...alumniParkSpots(world)]
}
export class NightLights{
  constructor(scene,world,light,life,cars){
    Object.assign(this,{world,life,cars,u:light.u});
    this.glow=new NightGlow(scene,light);
    this.x=this.z=Infinity;this.still=[];this.signals=[]
  }
  begin(){
    this.frozenState=!!this.world?.lakeFrozen;
    this.heads=campusHeads(this.life.street.tiles,this.world);
    const field=paintLamps(campusField(this.heads,this.world),this.world.bounds,(x,z)=>this.world.altitude(x,z),nativeKernels('lamps'));
    const prev=this.u.lampMap.value;
    this.u.lampMap.value=lampTexture(field);this.u.lampRect.value.set(...field.rect);
    prev?.dispose?.();
    this.x=this.z=Infinity
  }
  invalidate(){
    if(this.heads)this.begin()
  }
  gather(x,z){
    this.x=x;this.z=z;
    const away=o=>Math.hypot(o.x-x,o.z-z);
    // Nearest first, in case there are more lights than can be shown.
    this.still=this.heads.filter(o=>away(o)<GLOW_RANGE).sort((a,b)=>away(a)-away(b))
      .map(o=>[o.x,o.y+o.height,o.z,o.glow,o.color||WARM,clamp((GLOW_RANGE-away(o))/40)]);
    this.signals=[...this.life.street.tiles.near(x,z,SIGNAL_RANGE)].filter(o=>o.kind==='traffic_signals'&&away(o)<SIGNAL_RANGE)
  }
  // Traffic, and the cars the player took. A car left at the curb is dark.
  running(){
    const traffic=this.life.traffic.group.visible?this.life.traffic.flow?.units??[]:[];
    return [...[...traffic,...this.cars.list.filter(c=>!c.solid)].filter(v=>v.mesh?.visible),
      ...this.life.traffic.buses?.lamps()??[]]
  }
  // `inside` is true while the player looks out of the car they drive.
  update(camera,state,inside){
    if(this.u.climate.value.y<.004){this.glow.mesh.visible=false;return}
    if(!this.heads||this.frozenState!==!!this.world?.lakeFrozen)this.begin();
    const eye=camera.position;
    if(Math.hypot(eye.x-this.x,eye.z-this.z)>STRIDE)this.gather(eye.x,eye.z);
    const cars=this.running();
    this.aim(eye,state,cars);
    // Moving lights first: they matter most when there are too many to show.
    const t=this.u.time?.value??0;
    const flicker=1+.12*Math.sin(t*7.3)+.06*Math.sin(t*13.7);
    const lakeGlows=this.world?.lakeFrozen?WINTER_LAKE_LIGHTS.filter(o=>o.flicker).map(o=>{
      const d=Math.hypot(o.x-eye.x,o.z-eye.z);
      return d<380?[o.x,o.y+o.height,o.z,o.glow*(.95+.07*flicker),o.color||WARM,clamp((380-d)/45)*(1+.25*o.flicker*flicker)]:null
    }).filter(Boolean):[];
    this.glow.show([...lakeGlows,...this.carGlows(eye,inside?cars.filter(v=>v!==this.cars.current):cars),...this.signalGlows(eye),...this.still])
  }
  aim(eye,state,cars){
    const beams=cars.map(v=>({v,d:Math.hypot(v.x-eye.x,v.z-eye.z)})).filter(o=>o.d<BEAM_RANGE)
      .sort((a,b)=>a.d-b.d).map(({v,d})=>{
        const lamp=v.bus?BUS_LAMP:CAR_LAMP,{slope=0}=v;   // metres up per metre, of a bus
        return {x:v.x+v.dx*(v.half+.15),y:(v.mesh?.position.y??v.y)+lamp.height+slope*v.half,z:v.z+v.dz*(v.half+.15),
          dx:v.dx,dz:v.dz,drop:lamp.drop+slope,power:lamp.power*clamp((BEAM_RANGE-d)/20)}
      });
    const own=OWN_LAMPS[state.mode];
    if(own){
      const dx=Math.sin(state.yaw*RAD),dz=-Math.cos(state.yaw*RAD),{ahead,height,drop,power}=own;
      const x=state.x+dx*ahead,z=state.z+dz*ahead;
      beams.unshift({x,y:this.world.floor(x,z)+height,z,dx,dz,drop,power})
    }
    for(let i=0;i<BEAMS;i++){
      const at=this.u.beamAt.value[i],to=this.u.beamTo.value[i],b=beams[i];
      if(!b){at.w=0;continue}
      at.set(b.x,b.y,b.z,b.power);to.set(b.dx,b.drop,b.dz).normalize()
    }
  }
  carGlows(eye,cars){
    const glows=[];
    for(const v of cars){
      // The tail of a long bus is on another body. Its riders see no glow around it.
      if(v.ridden)continue;
      const facing=(eye.x-v.x)*v.dx+(eye.z-v.z)*v.dz,front=facing>0,o=front?v:v.back??v,end=front?v.half:-o.half;
      const {height,across,tail=height+.12}=v.bus?BUS_LAMP:CAR_LAMP,y=(v.mesh?.position.y??o.y)+(front?height:tail)+(o.slope??0)*end;
      const seen=clamp(Math.abs(facing)/Math.max(1,Math.hypot(eye.x-v.x,eye.z-v.z))*1.7-.2)*(v.ride?.z??1);
      for(const side of [-across*v.width,across*v.width])
        glows.push([o.x+o.dx*end-o.dz*side,y,o.z+o.dz*end+o.dx*side,
          front?1.15:.62,front?WHITE:TAIL,seen*(front?1.1:.55+.5*(v.braking||0))])
    }
    return glows
  }
  signalGlows(eye){
    const {x:east,z:north}=this.life.street.surface.uniforms.campusSignals.value,glows=[];
    for(const o of this.signals){
      const c=Math.cos(o.a),s=Math.sin(o.a),facing=(eye.z-o.z)*c-(eye.x-o.x)*s;
      if(facing<=0)continue;
      const seen=clamp(facing/Math.hypot(eye.x-o.x,eye.z-o.z)*2.4);
      for(const {x,y,z,stage} of litLenses(o,east,north))
        glows.push([o.x+x*c-z*s,o.y+y,o.z+x*s+z*c,.85,LENSES[stage],seen])
    }
    return glows
  }
}
