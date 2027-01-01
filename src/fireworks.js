import * as T from 'three';
import {clamp} from './geo.js';
import {FireworksAudio} from './fireworks-audio.js';

export const INSTANCE_FLOATS=12;
export const MAX_INSTANCES=2400;
export const NIGHT_THRESHOLD=.35;

// Launch barges out over open Lake Mendota north of Memorial Union Terrace.
// Terrace stands at (41.15, ~4, 30.75) facing north (yaw 359, -Z).
export const LAUNCH_ZONE={
  centerX:40,
  spanX:156,
  centerZ:-255,
  spanZ:68,
  surfaceY:1.6,
  minApexY:54,
  maxApexY:106,
  waterClipZ:-16
};

const MAX_SHELLS=14;
const MAX_SPARKS_PER_SHELL=136;
const ROCKET_TRAIL_STEPS=6;
const FINALE_INTERVAL=34;
const GOLDEN_ANGLE=Math.PI*(3-Math.sqrt(5));

// Curated festive palettes (display-space RGB pigments in [0, 1]).
const PALETTES=[
  [[1.0,.14,.22],[1.0,.96,.94]], // Badger Crimson & Snow White
  [[1.0,.78,.28],[1.0,.93,.64]], // Champagne Gold Willow
  [[.18,.86,1.0],[.38,.52,1.0]], // Electric Cyan & Sapphire
  [[.78,.32,1.0],[1.0,.28,.74]], // Royal Violet & Magenta
  [[.18,1.0,.56],[1.0,.82,.32]], // Emerald & Gold
  [[1.0,.46,.16],[1.0,.18,.28]], // Tangerine & Ruby
  [[1.0,.16,.24],[1.0,.80,.30],[.20,.88,1.0]] // New Year's Tri-color
];

const SHELL_TYPES=['chrysanthemum','willow','ring','brocade','palm'];

function mulberry32(seed){
  let a=seed>>>0;
  return ()=>{
    a=(a+0x6d2b79f5)>>>0;
    let t=Math.imul(a^(a>>>15),1|a);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296
  }
}

const smoothstep=(a,b,x)=>{
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t)
};

function makeShellSlot(){
  return {
    active:false,
    type:0,
    age:0,
    fuse:1.5,
    burstDuration:2.4,
    burstFired:false,
    x0:0,z0:0,
    apexX:0,apexY:75,apexZ:-250,
    vxLaunch:0,vyLaunch:0,vzLaunch:0,
    drag:1.45,
    gravity:6.8,
    tailSec:.17,
    sparkCount:0,
    flashColor:[1,.92,.75],
    crackle:false,
    seed:0,
    // Flat pre-allocated spark state arrays (zero per-frame allocations)
    vx:new Float32Array(MAX_SPARKS_PER_SHELL),
    vy:new Float32Array(MAX_SPARKS_PER_SHELL),
    vz:new Float32Array(MAX_SPARKS_PER_SHELL),
    r:new Float32Array(MAX_SPARKS_PER_SHELL),
    g:new Float32Array(MAX_SPARKS_PER_SHELL),
    b:new Float32Array(MAX_SPARKS_PER_SHELL),
    life:new Float32Array(MAX_SPARKS_PER_SHELL),
    size:new Float32Array(MAX_SPARKS_PER_SHELL),
    phase:new Float32Array(MAX_SPARKS_PER_SHELL)
  }
}

const vertexShader=`
attribute vec4 aPosSize;
attribute vec4 aTailMode;
attribute vec4 aColor;
uniform vec4 uViewport; // invHalfW, invHalfH, projScale, time
varying vec2 vUv;
varying vec4 vColor;
varying float vMode;
varying float vPhase;
void main(){
  vec4 headClip=projectionMatrix*viewMatrix*vec4(aPosSize.xyz,1.);
  if(headClip.w<=.1){
    gl_Position=vec4(2.,2.,2.,1.);
    vUv=vec2(0.);vColor=vec4(0.);vMode=0.;vPhase=0.;
    return;
  }
  vec2 corner=position.xy*2.;
  float pxPerM=uViewport.z/headClip.w;
  float mode=aTailMode.w;
  vMode=mode;
  vColor=aColor;
  vPhase=0.;
  vec2 offsetPx=vec2(0.);
  if(mode<-.5){
    float wPx=clamp(aTailMode.x*pxPerM,4.,260.);
    float hPx=clamp(aTailMode.y*pxPerM,2.,86.);
    offsetPx=vec2(corner.x*wPx,corner.y*hPx);
    vUv=corner;
    vPhase=aTailMode.z;
  }else if(mode>.5){
    float rPx=clamp(aPosSize.w*pxPerM,6.,240.);
    offsetPx=corner*rPx;
    vUv=corner;
  }else{
    float rPx=clamp(aPosSize.w*pxPerM,1.4,24.);
    vec4 tailClip=projectionMatrix*viewMatrix*vec4(aPosSize.xyz-aTailMode.xyz,1.);
    vec2 halfVP=1./uViewport.xy;
    vec2 headPx=(headClip.xy/headClip.w)*halfVP;
    vec2 axis=vec2(0.,1.);
    float capLen=0.;
    if(tailClip.w>.1){
      vec2 tailPx=(tailClip.xy/tailClip.w)*halfVP;
      vec2 delta=headPx-tailPx;
      float dLen=length(delta);
      if(dLen>.25){
        axis=delta/dLen;
        capLen=min(dLen,140.);
      }
    }
    vec2 perp=vec2(-axis.y,axis.x);
    float along=corner.x>0.?rPx:-(capLen+rPx);
    offsetPx=axis*along+perp*(corner.y*rPx);
    vUv=vec2(.5-.5*corner.x,corner.y);
  }
  vec2 xy=headClip.xy+offsetPx*uViewport.xy*headClip.w;
  gl_Position=vec4(xy,headClip.z,headClip.w);
}`;

const fragmentShader=`
uniform vec4 uViewport;
varying vec2 vUv;
varying vec4 vColor;
varying float vMode;
varying float vPhase;
void main(){
  if(vColor.a<=.001)discard;
  if(vMode<-.5){
    float r2=dot(vUv,vUv);
    if(r2>1.)discard;
    float t=uViewport.w;
    float ripple1=.42+.58*sin(vUv.y*28.+t*5.4+vPhase);
    float ripple2=.50+.50*sin(vUv.x*16.-t*3.6+vPhase*1.7+sin(vUv.y*12.)*1.4);
    float glitter=smoothstep(.12,.92,ripple1*ripple2);
    float shape=pow(1.-r2,2.1)*(.28+.72*glitter);
    vec3 col=vColor.rgb*(vColor.a*shape*.62);
    gl_FragColor=vec4(col,0.);
    return;
  }
  if(vMode>.5){
    float r2=dot(vUv,vUv);
    if(r2>1.)discard;
    float halo=pow(1.-r2,2.4);
    float core=exp(-r2*11.);
    vec3 col=mix(vColor.rgb,vec3(1.),core*.65)*(vColor.a*(halo*.55+core*.85));
    gl_FragColor=vec4(col,0.);
    return;
  }
  // Comet streak: vUv.x = 0 at glowing head, 1 at tapered tail; vUv.y in [-1, 1]
  float u=vUv.x;
  float v=vUv.y;
  float alongHead=max(0.,u-.06);
  float headDist2=alongHead*alongHead*9.+v*v;
  float core=exp(-headDist2*7.5);
  float headHalo=exp(-headDist2*2.2);
  float tailTaper=pow(max(0.,1.-u),1.55)*exp(-v*v*4.8);
  float glow=max(headHalo*.85,tailTaper*.68)+core*1.15;
  if(glow<.008)discard;
  vec3 col=mix(vColor.rgb,vec3(1.),core*.62)*(vColor.a*glow);
  gl_FragColor=vec4(col,0.);
}`;

export class FireworksShow{
  constructor({seed=20260101,audio=null}={}){
    this.rng=mulberry32(seed);
    this.audio=audio?new FireworksAudio(audio):null;
    this.shells=Array.from({length:MAX_SHELLS},makeShellSlot);
    this.instances=new Float32Array(MAX_INSTANCES*INSTANCE_FLOATS);
    this.activeCount=0;
    this.simTime=0;
    this.nextLaunch=0;
    this.nextFinale=FINALE_INTERVAL;
    this.pendingQueue=[];
    this.wasActive=false;
    this.lastNight=0;
    this.launchCounter=0;
    this.reduce=false;
  }
  reset(){
    for(const s of this.shells)s.active=false;
    this.activeCount=0;
    this.pendingQueue.length=0;
    this.wasActive=false;
  }
  acquireShell(){
    for(const s of this.shells)if(!s.active)return s;
    return null
  }
  spawnShell(override={}){
    const s=this.acquireShell();
    if(!s)return null;
    const r=this.rng;
    const typeIndex=override.type??(this.launchCounter%SHELL_TYPES.length);
    const palette=PALETTES[override.palette??Math.floor(r()*PALETTES.length)];
    const primary=palette[0],secondary=palette[1]||primary,tertiary=palette[2]||secondary;
    const x0=override.x??(LAUNCH_ZONE.centerX+(r()-.5)*LAUNCH_ZONE.spanX);
    const z0=override.z??(LAUNCH_ZONE.centerZ+(r()-.5)*LAUNCH_ZONE.spanZ);
    const apexY=override.apexY??(LAUNCH_ZONE.minApexY+r()*(LAUNCH_ZONE.maxApexY-LAUNCH_ZONE.minApexY));
    const driftX=(r()-.5)*14,driftZ=(r()-.5)*10;
    const fuse=1.25+r()*.45;
    const launchG=16;

    s.active=true;
    s.type=typeIndex;
    s.age=0;
    s.fuse=fuse;
    s.burstFired=false;
    s.x0=x0;s.z0=z0;
    s.apexX=x0+driftX;s.apexY=apexY;s.apexZ=z0+driftZ;
    s.vxLaunch=driftX/fuse;
    s.vzLaunch=driftZ/fuse;
    s.vyLaunch=(apexY-LAUNCH_ZONE.surfaceY+.5*launchG*fuse*fuse)/fuse;
    s.flashColor=[primary[0]*.7+.3,primary[1]*.7+.3,primary[2]*.7+.3];
    s.seed=r()*100;
    s.crackle=typeIndex===4&&!this.reduce;

    // Configure per-type physics & spark distribution
    let count=118,baseSpeed=33,drag=1.45,gravity=6.8,duration=2.35,tailSec=.24,sparkSize=.84;
    if(typeIndex===1){ // Gold Willow
      count=110;baseSpeed=27;drag=1.82;gravity=8.6;duration=3.15;tailSec=.34;sparkSize=.86;
      s.flashColor=[1,.88,.55]
    }else if(typeIndex===2){ // Tilted Ring + Inner Core
      count=92;baseSpeed=31;drag=1.55;gravity=5.6;duration=2.25;tailSec=.22;sparkSize=.90
    }else if(typeIndex===3){ // Dual-Color Brocade / Peony
      count=128;baseSpeed=35;drag=1.42;gravity=6.6;duration=2.45;tailSec=.24;sparkSize=.84
    }else if(typeIndex===4){ // Crackling Palm / Strobe
      count=96;baseSpeed=36;drag=1.35;gravity=6.2;duration=2.55;tailSec=.28;sparkSize=.94
    }
    s.drag=drag;s.gravity=gravity;s.burstDuration=duration;s.tailSec=tailSec;
    s.sparkCount=Math.min(count,MAX_SPARKS_PER_SHELL);

    // Random orientation for ring plane (biased to face south toward Terrace!)
    const ringYaw=(r()-.5)*.7;
    const ringTilt=.32+(r()-.5)*.45;
    const cy=Math.cos(ringYaw),sy=Math.sin(ringYaw),ct=Math.cos(ringTilt),st=Math.sin(ringTilt);

    for(let i=0;i<s.sparkCount;i++){
      let dx=0,dy=0,dz=0,spd=baseSpeed;
      let col=primary;
      if(typeIndex===2){
        if(i<56){
          // Crisp equatorial ring tilted to face Terrace
          const a=(i/56)*Math.PI*2+(r()-.5)*.03;
          const lx=Math.cos(a),ly=Math.sin(a),lz=0;
          const ty=ly*ct-lz*st,tz=ly*st+lz*ct;
          dx=lx*cy+tz*sy;dy=ty;dz=-lx*sy+tz*cy;
          spd=baseSpeed*(.96+r()*.08);
          col=i%2===0?primary:secondary
        }else{
          // Contrasting inner pistil sphere
          const k=i-56,n=s.sparkCount-56;
          const y=1-2*((k+.5)/n),rad=Math.sqrt(Math.max(0,1-y*y)),th=GOLDEN_ANGLE*k;
          dx=Math.cos(th)*rad;dy=y;dz=Math.sin(th)*rad;
          spd=baseSpeed*(.46+r()*.14);
          col=secondary
        }
      }else if(typeIndex===3){
        // Outer shell + inner contrasting pistil
        const inner=i>=82;
        const k=inner?i-82:i,n=inner?s.sparkCount-82:82;
        const y=1-2*((k+.5)/n),rad=Math.sqrt(Math.max(0,1-y*y)),th=GOLDEN_ANGLE*k+r()*.22;
        dx=Math.cos(th)*rad;dy=y;dz=Math.sin(th)*rad;
        spd=baseSpeed*(inner?.48+r()*.12:.9+r()*.22);
        col=inner?secondary:i%3===0&&palette.length>2?tertiary:primary
      }else{
        // Fibonacci sphere with organic variance
        const y=1-2*((i+.5)/s.sparkCount);
        const rad=Math.sqrt(Math.max(0,1-y*y));
        const th=GOLDEN_ANGLE*i+(r()-.5)*.28;
        dx=Math.cos(th)*rad;dy=y;dz=Math.sin(th)*rad;
        spd=baseSpeed*(.76+r()*.42);
        if(typeIndex===1)col=i%3===0?PALETTES[1][1]:PALETTES[1][0];
        else col=i%4===0?secondary:i%7===0?tertiary:primary
      }
      s.vx[i]=dx*spd;s.vy[i]=dy*spd;s.vz[i]=dz*spd;
      s.r[i]=col[0];s.g[i]=col[1];s.b[i]=col[2];
      s.life[i]=duration*(.78+r()*.3);
      s.size[i]=sparkSize*(.82+r()*.42);
      s.phase[i]=r()*6.283185
    }
    this.launchCounter++;
    return s
  }
  scheduleNext(reduce){
    const r=this.rng;
    if(reduce){
      this.nextLaunch=this.simTime+2.8+r()*1.4;
      return
    }
    if(this.simTime>=this.nextFinale){
      // Grand synchronized 5-shell finale ripple across Lake Mendota!
      this.nextFinale=this.simTime+FINALE_INTERVAL+r()*8;
      for(let i=0;i<5;i++){
        const u=(i/4)-.5;
        this.pendingQueue.push({
          at:this.simTime+i*.26,
          x:LAUNCH_ZONE.centerX+u*140+(r()-.5)*12,
          z:LAUNCH_ZONE.centerZ+(r()-.5)*40,
          apexY:68+i%2*26+r()*12,
          type:i===2?2:i%SHELL_TYPES.length
        })
      }
      this.nextLaunch=this.simTime+3.6;
      return
    }
    // Regular staggered launch with ~30% chance of twin/triple synchronized salvo
    const roll=r();
    if(roll<.22){
      const side=r()<.5?1:-1;
      const pal=Math.floor(r()*PALETTES.length);
      this.pendingQueue.push({at:this.simTime,x:LAUNCH_ZONE.centerX-46*side,apexY:66+r()*24,palette:pal});
      this.pendingQueue.push({at:this.simTime+.18,x:LAUNCH_ZONE.centerX+46*side,apexY:72+r()*24,palette:(pal+1)%PALETTES.length});
      this.nextLaunch=this.simTime+2.1+r()*.9
    }else if(roll<.32){
      const pal=Math.floor(r()*PALETTES.length);
      for(let k=-1;k<=1;k++){
        this.pendingQueue.push({
          at:this.simTime+(k+1)*.16,
          x:LAUNCH_ZONE.centerX+k*56,
          apexY:k===0?96:70+r()*14,
          type:k===0?2:0,
          palette:(pal+k+1)%PALETTES.length
        })
      }
      this.nextLaunch=this.simTime+2.6+r()*.9
    }else{
      this.pendingQueue.push({at:this.simTime});
      this.nextLaunch=this.simTime+1.15+r()*.95
    }
  }
  primeNightShow(){
    // Pre-populate the sky so entering Night mode reveals an immediate vivid show.
    this.reset();
    const s1=this.spawnShell({x:LAUNCH_ZONE.centerX-42,z:-248,apexY:76,type:0,palette:0});
    if(s1){s1.age=s1.fuse+.55;s1.burstFired=true}
    const s2=this.spawnShell({x:LAUNCH_ZONE.centerX+38,z:-262,apexY:92,type:1,palette:1});
    if(s2){s2.age=s2.fuse+.28;s2.burstFired=true}
    const s3=this.spawnShell({x:LAUNCH_ZONE.centerX-2,z:-240,apexY:84,type:2,palette:2});
    if(s3){s3.age=s3.fuse*.58}
    this.nextLaunch=this.simTime+1.1;
    this.nextFinale=this.simTime+26;
    this.wasActive=true
  }
  step(dt,night,camPos,reduce=false,outside=true){
    this.reduce=!!reduce;
    this.lastNight=night;
    if(!outside||night<NIGHT_THRESHOLD){
      if(this.wasActive)this.reset();
      return 0
    }
    if(!this.wasActive)this.primeNightShow();
    const stepDt=clamp(dt,0,.1);
    const fade=smoothstep(NIGHT_THRESHOLD,.72,night);
    const cx=camPos?.x??41,cy=camPos?.y??4,cz=camPos?.z??31;

    if(stepDt>0){
      this.simTime+=stepDt;
      if(this.simTime>=this.nextLaunch)this.scheduleNext(this.reduce);
      // Flush due queued launches
      for(let i=this.pendingQueue.length-1;i>=0;i--){
        const item=this.pendingQueue[i];
        if(this.simTime>=item.at){
          this.pendingQueue.splice(i,1);
          const launched=this.spawnShell(item);
          if(launched&&this.audio){
            const d=Math.hypot(launched.x0-cx,launched.z0-cz);
            this.audio.launch(d,fade)
          }
        }
      }
      // Advance active shells
      for(const s of this.shells){
        if(!s.active)continue;
        s.age+=stepDt;
        if(!s.burstFired&&s.age>=s.fuse){
          s.burstFired=true;
          if(this.audio){
            const d=Math.hypot(s.apexX-cx,s.apexY-cy,s.apexZ-cz);
            this.audio.burst(d,fade,s.type===1?1.15:1,s.crackle)
          }
        }
        if(s.age>s.fuse+s.burstDuration+.85)s.active=false
      }
    }

    // Pack visible instances into flat Float32Array (zero heap allocations)
    const out=this.instances;
    let count=0;
    const push=(x,y,z,size,tx,ty,tz,mode,r,g,b,alpha)=>{
      if(count>=MAX_INSTANCES||alpha<=.002)return;
      const o=count*INSTANCE_FLOATS;
      out[o]=x;out[o+1]=y;out[o+2]=z;out[o+3]=size;
      out[o+4]=tx;out[o+5]=ty;out[o+6]=tz;out[o+7]=mode;
      out[o+8]=r;out[o+9]=g;out[o+10]=b;out[o+11]=alpha;
      count++
    };

    const launchG=16;
    const showReflections=cy>.4;
    for(const s of this.shells){
      if(!s.active)continue;
      if(s.age<s.fuse){
        // Rising rocket + golden spark tail
        const t=s.age;
        const rx=s.x0+s.vxLaunch*t;
        const ry=LAUNCH_ZONE.surfaceY+s.vyLaunch*t-.5*launchG*t*t;
        const rz=s.z0+s.vzLaunch*t;
        const vy=s.vyLaunch-launchG*t;
        push(rx,ry,rz,1.15,s.vxLaunch*.14,vy*.14,s.vzLaunch*.14,0,1,.88,.55,1.55*fade);
        for(let k=1;k<=ROCKET_TRAIL_STEPS;k++){
          const tk=t-k*.052;
          if(tk<0)break;
          const frac=1-k/(ROCKET_TRAIL_STEPS+1);
          const ex=s.x0+s.vxLaunch*tk+Math.sin(s.seed+k*3.7)*.35;
          const ey=LAUNCH_ZONE.surfaceY+s.vyLaunch*tk-.5*launchG*tk*tk;
          const ez=s.z0+s.vzLaunch*tk;
          const evy=s.vyLaunch-launchG*tk;
          push(ex,ey,ez,.78*frac,s.vxLaunch*.09,evy*.09,s.vzLaunch*.09,0,1,.68,.28,frac*frac*.95*fade)
        }
        if(showReflections&&ry<45){
          const wz=Math.min(LAUNCH_ZONE.waterClipZ,rz);
          push(rx,.24,wz,0,9,2.2,s.seed,-1,1,.74,.32,.26*fade*(1-ry/50))
        }
        continue
      }

      // Burst phase
      const bt=s.age-s.fuse;
      const k=s.drag,invK=1/k,gOverK=s.gravity*invK;
      const expKt=Math.exp(-k*bt);
      const dragPos=(1-expKt)*invK;
      const dropY=-gOverK*bt;

      // Brief luminous apex detonation flash
      if(bt<.34){
        const fAlpha=Math.exp(-bt*12.5)*1.45*fade;
        const fRad=16+bt*56;
        push(s.apexX,s.apexY,s.apexZ,fRad,0,0,0,1,s.flashColor[0],s.flashColor[1],s.flashColor[2],fAlpha)
      }

      // Individual ballistic sparks with exponential air drag & comet tails
      let liveEnergy=0;
      for(let i=0;i<s.sparkCount;i++){
        const life=s.life[i];
        if(bt>=life)continue;
        const u=bt/life;
        const px=s.apexX+s.vx[i]*dragPos;
        const py=s.apexY+(s.vy[i]+gOverK)*dragPos+dropY;
        const pz=s.apexZ+s.vz[i]*dragPos;
        if(py<1.5)continue;
        const curVx=s.vx[i]*expKt;
        const curVy=(s.vy[i]+gOverK)*expKt-gOverK;
        const curVz=s.vz[i]*expKt;
        const tailScale=s.tailSec*(.55+.45*(1-u));
        let intensity=(1-u*u)*smoothstep(0,.05,u)*1.75*fade;
        let r=s.r[i],g=s.g[i],b=s.b[i];
        if(s.crackle&&u>.56){
          const tw=.5+.5*Math.sin(bt*34+s.phase[i]*5.3);
          const pop=tw>.78?1.75:.22;
          intensity*=pop;
          if(tw>.78){r=1;g=.96;b=.88}
        }else if(s.type===1&&u>.45&&!this.reduce){
          intensity*=.72+.36*Math.sin(bt*14+s.phase[i]*3)
        }
        liveEnergy+=intensity;
        push(
          px,py,pz,
          s.size[i]*(.65+.45*(1-u)),
          curVx*tailScale,curVy*tailScale,curVz*tailScale,
          0,r,g,b,intensity
        )
      }

      // Shimmering water reflection column across Lake Mendota surface (y = 0.24)
      if(showReflections&&liveEnergy>.5){
        const refStrength=clamp(liveEnergy/110,0,1.25)*fade;
        const bands=4;
        for(let b=0;b<bands;b++){
          const frac=b/(bands-1); // 0 = under firework, 1 = closer toward shoreline
          const rz=s.apexZ+(Math.min(cz-55,LAUNCH_ZONE.waterClipZ)-s.apexZ)*(frac*.62);
          if(rz>LAUNCH_ZONE.waterClipZ)continue;
          const rx=s.apexX+(cx-s.apexX)*(frac*.18);
          const spread=24+bt*12-frac*7;
          const bandAlpha=refStrength*(.46-.22*frac);
          push(
            rx,.24,rz,0,
            spread,3.2+frac*2.1,s.seed+b*2.1,-1,
            s.flashColor[0],s.flashColor[1],s.flashColor[2],bandAlpha
          )
        }
      }
    }

    this.activeCount=count;
    return count
  }
}

export function createFireworks(scene,light,audio=null,options={}){
  const show=new FireworksShow({seed:options.seed??20260101,audio});
  const quad=new T.PlaneGeometry(1,1);
  const geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute('position',quad.attributes.position);
  geometry.setIndex(quad.index);
  const interleaved=new T.InstancedInterleavedBuffer(show.instances,INSTANCE_FLOATS,1).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('aPosSize',new T.InterleavedBufferAttribute(interleaved,4,0));
  geometry.setAttribute('aTailMode',new T.InterleavedBufferAttribute(interleaved,4,4));
  geometry.setAttribute('aColor',new T.InterleavedBufferAttribute(interleaved,4,8));
  geometry.instanceCount=0;

  const uniforms={
    uViewport:{value:new T.Vector4(2/1280,2/720,576,0)}
  };
  const mat=new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent:true,
    depthWrite:false,
    depthTest:true,
    blending:T.CustomBlending,
    blendSrc:T.OneFactor,
    blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,
    blendDstAlpha:T.OneFactor
  });
  const mesh=new T.Mesh(geometry,mat);
  mesh.name='Lake Mendota fireworks';
  mesh.frustumCulled=false;
  mesh.renderOrder=98;
  mesh.visible=false;
  scene?.add(mesh);

  function update(camera,time,dt,height,reduce=false,outside=true,width=height*(camera?.aspect||16/9)){
    const night=light?.u?.climate?.value?.y??0;
    const count=show.step(dt,night,camera?.position,reduce,outside);
    geometry.instanceCount=count;
    mesh.visible=count>0;
    if(count>0){
      const w=Math.max(1,width||1280),h=Math.max(1,height||720);
      const projY=camera?.projectionMatrix?.elements?.[5]||1.6;
      uniforms.uViewport.value.set(2/w,2/h,.5*h*projY,time);
      interleaved.needsUpdate=true
    }
    return count
  }

  return {
    mesh,
    show,
    instances:show.instances,
    get activeCount(){return show.activeCount},
    update,
    dispose(){
      show.audio?.stop();
      geometry.dispose();
      mat.dispose()
    }
  }
}
