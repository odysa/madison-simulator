import * as T from 'three';
import {clamp} from './geo.js';
import {nativeKernels} from './walk-bridge.js';
import {sparkTrails} from './spark-kernel.js';
import {FireworksAudio} from './fireworks-audio.js';

export const INSTANCE_FLOATS=12;
export const MAX_INSTANCES=5600;
export const NIGHT_THRESHOLD=.35;

// Wide Lake Mendota launch zone framed north of Memorial Union Terrace.
// Terrace stands at (41.15, ~4, 30.75) facing north (yaw 359, -Z).
export const LAUNCH_ZONE={
  centerX:40,
  spanX:230,
  centerZ:-248,
  spanZ:95,
  surfaceY:1.6,
  minApexY:52,
  maxApexY:126,
  waterClipZ:-16
};

const MAX_SHELLS=18;
const MAX_SPARKS_PER_SHELL=144;
const MAX_CROSSETTE_PARENTS=26;
const CROSSETTE_SPLIT_TIME=.64;
const ROCKET_TRAIL_STEPS=8;
const FINALE_INTERVAL=32;
const GOLDEN_ANGLE=Math.PI*(3-Math.sqrt(5));

// Curated festive HDR palettes (display-space RGB pigments in [0, 1]).
const PALETTES=[
  [[1.0,.14,.22],[1.0,.96,.92],[1.0,.76,.26]], // Badger Crimson, Snow White & Gold
  [[1.0,.78,.28],[1.0,.94,.66],[1.0,.56,.16]], // Kamuro Champagne Gold Willow
  [[.18,.88,1.0],[.42,.54,1.0],[.92,.98,1.0]], // Electric Cyan & Sapphire
  [[.80,.30,1.0],[1.0,.28,.72],[1.0,.86,.98]], // Royal Violet & Magenta
  [[.16,1.0,.54],[1.0,.84,.30],[.88,1.0,.92]], // Emerald & Gold
  [[1.0,.46,.14],[1.0,.18,.28],[1.0,.88,.48]], // Sunset Tangerine & Ruby
  [[1.0,.16,.24],[1.0,.82,.30],[.20,.88,1.0]]  // New Year's Tri-color
];

// 0: Double-Break Pistil Chrysanthemum
// 1: Kamuro / Weeping Gold Willow (long multi-segment golden curtain)
// 2: Badger Double Halo Ring + Contrasting Core
// 3: Crossette Split-Star (bright comets splitting into 4-way mini-bursts)
// 4: Crackling Brocade Palm / Strobe
export const SHELL_TYPES=['pistil','willow','ring','crossette','palm'];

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
    burstDuration:2.6,
    burstFired:false,
    splitFired:false,
    x0:0,z0:0,
    apexX:0,apexY:80,apexZ:-250,
    vxLaunch:0,vyLaunch:0,vzLaunch:0,
    drag:1.42,
    gravity:6.8,
    trailSteps:3,
    trailDt:.095,
    sparkCount:0,
    flashColor:[1,.92,.75],
    secondaryColor:[1,.82,.36],
    crackle:false,
    seed:0,
    // Pre-allocated flat spark state arrays (zero per-frame heap allocations)
    vx:new Float32Array(MAX_SPARKS_PER_SHELL),
    vy:new Float32Array(MAX_SPARKS_PER_SHELL),
    vz:new Float32Array(MAX_SPARKS_PER_SHELL),
    r:new Float32Array(MAX_SPARKS_PER_SHELL),
    g:new Float32Array(MAX_SPARKS_PER_SHELL),
    b:new Float32Array(MAX_SPARKS_PER_SHELL),
    life:new Float32Array(MAX_SPARKS_PER_SHELL),
    size:new Float32Array(MAX_SPARKS_PER_SHELL),
    phase:new Float32Array(MAX_SPARKS_PER_SHELL),
    // Secondary crossette split directions (4 orthogonal mini-stars per parent)
    splitAxisX:new Float32Array(MAX_CROSSETTE_PARENTS),
    splitAxisY:new Float32Array(MAX_CROSSETTE_PARENTS),
    splitAxisZ:new Float32Array(MAX_CROSSETTE_PARENTS)
  }
}

const vertexShader=`
attribute vec4 aPosSize;
attribute vec4 aTailMode;
attribute vec4 aColor;
uniform vec4 uViewport; // invHalfW, invHalfH, projScale, time
varying vec2 vUv;
varying vec4 vColor;
varying vec2 vModePhase;
varying vec2 vWorldXZ;
void main(){
  vec4 headClip=projectionMatrix*viewMatrix*vec4(aPosSize.xyz,1.);
  if(headClip.w<=.1){
    gl_Position=vec4(2.,2.,2.,1.);
    vUv=vec2(0.);vColor=vec4(0.);vModePhase=vec2(0.);vWorldXZ=vec2(0.);
    return;
  }
  vec2 corner=position.xy*2.;
  float pxPerM=uViewport.z/headClip.w;
  float mode=aTailMode.w;
  vColor=aColor;
  vModePhase=vec2(mode,0.);
  vWorldXZ=aPosSize.xz;
  vec2 offsetPx=vec2(0.);
  if(mode<-.5){
    // Wave-rippled Lake Mendota reflection ribbon
    float wPx=clamp(aTailMode.x*pxPerM,4.,290.);
    float hPx=clamp(aTailMode.y*pxPerM,2.,96.);
    offsetPx=vec2(corner.x*wPx,corner.y*hPx);
    vUv=corner;
    vModePhase.y=aTailMode.z;
    vWorldXZ=aPosSize.xz+vec2(corner.x*aTailMode.x,corner.y*aTailMode.y*4.5);
  }else if(mode>1.5){
    // Illuminated volumetric-style burst smoke puff
    float rPx=clamp(aPosSize.w*pxPerM,10.,340.);
    offsetPx=corner*rPx;
    vUv=corner;
    vModePhase.y=aTailMode.x;
  }else if(mode>.5){
    // Detonation flash / wide atmospheric sky halo
    float rPx=clamp(aPosSize.w*pxPerM,6.,360.);
    offsetPx=corner*rPx;
    vUv=corner;
    vModePhase.y=aTailMode.x;
  }else{
    // Oriented comet streak / cascading trail segment
    float rPx=clamp(aPosSize.w*pxPerM,1.25,22.);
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
        capLen=min(dLen,165.);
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
varying vec2 vModePhase;
varying vec2 vWorldXZ;
void main(){
  if(vColor.a<=.001)discard;
  float mode=vModePhase.x;
  float phase=vModePhase.y;
  float t=uViewport.w;
  if(mode<-.5){
    // Multi-frequency wave-rippled specular reflection glints on Lake Mendota
    float r2=dot(vUv,vUv);
    if(r2>1.)discard;
    float env=exp(-vUv.x*vUv.x*2.4-vUv.y*vUv.y*2.1)*(1.-r2);
    float wx=vWorldXZ.x,wz=vWorldXZ.y;
    float swell=sin(wz*1.25+vUv.y*22.+t*4.1+sin(wx*.24+t*1.2)*2.2);
    float chop=sin(wz*2.9-vUv.y*36.-t*6.2+wx*.42+phase);
    float crossWave=sin(wx*1.05+wz*2.1+t*3.5+phase*1.7);
    float crest=smoothstep(.16,.92,.5+.30*swell+.26*chop+.18*crossWave);
    float glint=pow(crest,2.1);
    float sparkle=pow(max(0.,swell*chop*crossWave),3.)*1.7;
    float sheen=.14*(.5+.5*swell);
    vec3 col=(vColor.rgb*(sheen+glint*.88)+mix(vColor.rgb,vec3(1.),.58)*sparkle)*(vColor.a*env);
    gl_FragColor=vec4(col,0.);
    return;
  }
  if(mode>1.5){
    // Soft billowy illuminated burst smoke plume (procedural domain-warped turbulence)
    float r2=dot(vUv,vUv);
    if(r2>1.)discard;
    vec2 p=vUv*2.3+vec2(sin(phase)*1.7,cos(phase*1.3)*1.7);
    float n1=.5+.5*sin(p.x*2.1+t*.45+sin(p.y*2.3-t*.35+phase));
    float n2=.5+.5*cos(p.y*3.4-t*.52+cos(p.x*3.1+phase*1.9));
    float n3=.5+.5*sin((p.x+p.y)*4.6+phase*2.7);
    float wisp=.42+.58*(n1*.5+n2*.32+n3*.18);
    float edge=pow(1.-r2,2.45);
    vec3 col=vColor.rgb*(vColor.a*edge*wisp);
    gl_FragColor=vec4(col,0.);
    return;
  }
  if(mode>.5){
    // Core detonation flash (phase < 0.5) or wide atmospheric sky scatter halo (phase >= 0.5)
    float r2=dot(vUv,vUv);
    if(r2>1.)discard;
    if(phase>.5){
      float scatter=pow(1.-r2,3.1);
      gl_FragColor=vec4(vColor.rgb*(vColor.a*scatter),0.);
      return;
    }
    float halo=pow(1.-r2,2.4);
    float core=exp(-r2*12.);
    vec3 col=mix(vColor.rgb,vec3(1.),core*.72)*(vColor.a*(halo*.52+core*.95));
    gl_FragColor=vec4(col,0.);
    return;
  }
  // Comet streak: vUv.x = 0 at glowing head, 1 at tapered tail; vUv.y in [-1, 1]
  float u=vUv.x;
  float v=vUv.y;
  float alongHead=max(0.,u-.05);
  float headDist2=alongHead*alongHead*9.+v*v;
  float core=exp(-headDist2*8.2);
  float headHalo=exp(-headDist2*2.3);
  float tailTaper=pow(max(0.,1.-u),1.45)*exp(-v*v*5.2);
  float glow=max(headHalo*.84,tailTaper*.72)+core*1.15;
  if(glow<.007)discard;
  vec3 col=mix(vColor.rgb,vec3(1.),core*.64)*(vColor.a*glow);
  gl_FragColor=vec4(col,0.);
}`;

export class FireworksShow{
  constructor({seed=20260101,audio=null,sparks}={}){
    this.sparks=sparks;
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
    this.actIndex=0;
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
    const driftX=override.driftX??(r()-.5)*18;
    const driftZ=override.driftZ??(r()-.5)*12;
    const fuse=override.fuse??(1.3+r()*.48);
    const launchG=16;

    s.active=true;
    s.type=typeIndex;
    s.age=0;
    s.fuse=fuse;
    s.burstFired=false;
    s.splitFired=false;
    s.x0=x0;s.z0=z0;
    s.apexX=x0+driftX;s.apexY=apexY;s.apexZ=z0+driftZ;
    s.vxLaunch=driftX/fuse;
    s.vzLaunch=driftZ/fuse;
    s.vyLaunch=(apexY-LAUNCH_ZONE.surfaceY+.5*launchG*fuse*fuse)/fuse;
    s.flashColor=[primary[0]*.72+.28,primary[1]*.72+.28,primary[2]*.72+.28];
    s.secondaryColor=[secondary[0],secondary[1],secondary[2]];
    s.seed=r()*100;
    s.crackle=(typeIndex===4||typeIndex===1||typeIndex===3)&&!this.reduce;

    // Per-type physics, burst scale, and multi-segment trail density
    let count=132,baseSpeed=38,drag=1.40,gravity=6.8,duration=2.55,trailSteps=3,trailDt=.09,sparkSize=.84;
    if(typeIndex===1){ // Kamuro / Weeping Gold Willow
      count=96;baseSpeed=32;drag=1.76;gravity=9.2;duration=3.55;trailSteps=5;trailDt=.115;sparkSize=.86;
      s.flashColor=[1,.88,.54];
      s.secondaryColor=[1,.72,.24]
    }else if(typeIndex===2){ // Badger Double Halo Ring + Core
      count=102;baseSpeed=36;drag=1.52;gravity=5.6;duration=2.45;trailSteps=2;trailDt=.095;sparkSize=.90
    }else if(typeIndex===3){ // Crossette Split-Star (primary comets -> 4-way mini-bursts)
      count=MAX_CROSSETTE_PARENTS;baseSpeed=37;drag=1.22;gravity=6.0;duration=2.35;trailSteps=4;trailDt=.085;sparkSize=1.08
    }else if(typeIndex===4){ // Crackling Brocade Palm
      count=88;baseSpeed=41;drag=1.34;gravity=6.9;duration=2.75;trailSteps=4;trailDt=.105;sparkSize=.92
    }
    if(this.reduce)trailSteps=Math.min(trailSteps,2);
    s.drag=drag;s.gravity=gravity;s.burstDuration=duration;
    s.trailSteps=trailSteps;s.trailDt=trailDt;
    s.sparkCount=Math.min(count,MAX_SPARKS_PER_SHELL);

    // Ring plane tilted slightly toward Terrace viewer
    const ringYaw=(r()-.5)*.65;
    const ringTilt=.30+(r()-.5)*.40;
    const cy=Math.cos(ringYaw),sy=Math.sin(ringYaw),ct=Math.cos(ringTilt),st=Math.sin(ringTilt);

    for(let i=0;i<s.sparkCount;i++){
      let dx=0,dy=0,dz=0,spd=baseSpeed;
      let col=primary;
      if(typeIndex===0){
        // Double-Break Pistil Chrysanthemum: outer petals + bright contrasting inner core
        const inner=i>=92;
        const k=inner?i-92:i,n=inner?s.sparkCount-92:92;
        const y=1-2*((k+.5)/n),rad=Math.sqrt(Math.max(0,1-y*y)),th=GOLDEN_ANGLE*k+(r()-.5)*.18;
        dx=Math.cos(th)*rad;dy=y;dz=Math.sin(th)*rad;
        spd=baseSpeed*(inner?.46+r()*.10:.92+r()*.18);
        col=inner?secondary:i%5===0?tertiary:primary
      }else if(typeIndex===2){
        if(i<64){
          const a=(i/64)*Math.PI*2+(r()-.5)*.025;
          const lx=Math.cos(a),ly=Math.sin(a),lz=0;
          const ty=ly*ct-lz*st,tz=ly*st+lz*ct;
          dx=lx*cy+tz*sy;dy=ty;dz=-lx*sy+tz*cy;
          spd=baseSpeed*(.96+r()*.08);
          col=i%2===0?primary:secondary
        }else{
          const k=i-64,n=s.sparkCount-64;
          const y=1-2*((k+.5)/n),rad=Math.sqrt(Math.max(0,1-y*y)),th=GOLDEN_ANGLE*k;
          dx=Math.cos(th)*rad;dy=y;dz=Math.sin(th)*rad;
          spd=baseSpeed*(.44+r()*.14);
          col=secondary
        }
      }else if(typeIndex===3){
        // Crossette parent comets uniformly distributed on sphere
        const y=1-2*((i+.5)/s.sparkCount);
        const rad=Math.sqrt(Math.max(0,1-y*y));
        const th=GOLDEN_ANGLE*i+(r()-.5)*.22;
        dx=Math.cos(th)*rad;dy=y;dz=Math.sin(th)*rad;
        spd=baseSpeed*(.88+r()*.24);
        col=i%3===0?secondary:primary;
        // Pre-compute random tangent axis for clean 4-way cross split
        const ax=r()-.5,ay=r()-.5,az=r()-.5;
        let tx=dy*az-dz*ay,ty=dz*ax-dx*az,tz=dx*ay-dy*ax;
        const tl=Math.hypot(tx,ty,tz)||1;
        s.splitAxisX[i]=tx/tl;s.splitAxisY[i]=ty/tl;s.splitAxisZ[i]=tz/tl
      }else{
        // Willow & Brocade Palm
        const y=1-2*((i+.5)/s.sparkCount);
        const rad=Math.sqrt(Math.max(0,1-y*y));
        const th=GOLDEN_ANGLE*i+(r()-.5)*.26;
        dx=Math.cos(th)*rad;dy=y;dz=Math.sin(th)*rad;
        spd=baseSpeed*(.76+r()*.40);
        if(typeIndex===1)col=i%3===0?PALETTES[1][1]:PALETTES[1][0];
        else col=i%4===0?secondary:i%6===0?tertiary:primary
      }
      s.vx[i]=dx*spd;s.vy[i]=dy*spd;s.vz[i]=dz*spd;
      s.r[i]=col[0];s.g[i]=col[1];s.b[i]=col[2];
      s.life[i]=duration*(.80+r()*.28);
      s.size[i]=sparkSize*(.84+r()*.36);
      s.phase[i]=r()*6.283185
    }
    this.launchCounter++;
    return s
  }
  scheduleNext(reduce){
    const r=this.rng;
    if(reduce){
      this.pendingQueue.push({at:this.simTime,type:this.launchCounter%3});
      this.nextLaunch=this.simTime+3.0+r()*1.4;
      return
    }
    if(this.simTime>=this.nextFinale){
      // Multi-tier Grand Finale: lower 5-shell sweeping V-fan + upper crown of Kamuro Willows & Crossettes
      this.nextFinale=this.simTime+FINALE_INTERVAL+r()*8;
      for(let i=0;i<5;i++){
        const u=(i/4)-.5;
        this.pendingQueue.push({
          at:this.simTime+i*.20,
          x:LAUNCH_ZONE.centerX+u*60,
          driftX:u*110,
          z:LAUNCH_ZONE.centerZ+18+(r()-.5)*22,
          apexY:64+Math.abs(u)*18+r()*10,
          type:i===2?2:0,
          palette:i%2===0?0:2
        })
      }
      for(let j=0;j<3;j++){
        const u=j-1;
        this.pendingQueue.push({
          at:this.simTime+1.15+j*.22,
          x:LAUNCH_ZONE.centerX+u*72,
          driftX:u*22,
          z:LAUNCH_ZONE.centerZ-20,
          apexY:108+Math.abs(u===0?14:0),
          type:j===1?1:3,
          palette:j===1?1:6
        })
      }
      this.nextLaunch=this.simTime+4.2;
      return
    }

    // Rhythmic show acts: solo hero -> mirrored twin -> sweeping 3-shell fan -> willow curtain -> crossette pair
    const act=this.actIndex++%5;
    if(act===0){
      // Hero double-break pistil or crossette
      this.pendingQueue.push({
        at:this.simTime,
        x:LAUNCH_ZONE.centerX+(r()-.5)*90,
        apexY:84+r()*28,
        type:r()<.5?0:3
      });
      this.nextLaunch=this.simTime+1.35+r()*.75
    }else if(act===1){
      // Mirrored twin bursts
      const pal=Math.floor(r()*PALETTES.length);
      const span=54+r()*24;
      const y=78+r()*24;
      this.pendingQueue.push({at:this.simTime,x:LAUNCH_ZONE.centerX-span,driftX:-14,apexY:y,type:0,palette:pal});
      this.pendingQueue.push({at:this.simTime+.14,x:LAUNCH_ZONE.centerX+span,driftX:14,apexY:y+6,type:2,palette:(pal+1)%PALETTES.length});
      this.nextLaunch=this.simTime+2.2+r()*.8
    }else if(act===2){
      // Sweeping 3-shell angled V-fan from central barge
      const pal=Math.floor(r()*PALETTES.length);
      for(let k=-1;k<=1;k++){
        this.pendingQueue.push({
          at:this.simTime+(k+1)*.18,
          x:LAUNCH_ZONE.centerX+k*18,
          driftX:k*68,
          z:LAUNCH_ZONE.centerZ+(r()-.5)*25,
          apexY:k===0?106:74+r()*12,
          type:k===0?3:4,
          palette:(pal+k+1)%PALETTES.length
        })
      }
      this.nextLaunch=this.simTime+2.7+r()*.8
    }else if(act===3){
      // Weeping Gold Willow curtain (staggered pair of lush golden cascades)
      this.pendingQueue.push({at:this.simTime,x:LAUNCH_ZONE.centerX-46,apexY:98+r()*18,type:1,palette:1});
      this.pendingQueue.push({at:this.simTime+.42,x:LAUNCH_ZONE.centerX+48,apexY:90+r()*18,type:1,palette:1});
      this.nextLaunch=this.simTime+2.6+r()*.8
    }else{
      // Crisp Crossette + Badger Ring combo
      this.pendingQueue.push({at:this.simTime,x:LAUNCH_ZONE.centerX+(r()-.5)*70,apexY:86+r()*24,type:3,palette:2});
      this.pendingQueue.push({at:this.simTime+.35,x:LAUNCH_ZONE.centerX+(r()-.5)*110,apexY:72+r()*22,type:2,palette:0});
      this.nextLaunch=this.simTime+2.1+r()*.7
    }
  }
  primeNightShow(){
    // Pre-populate an unmistakable cinematic opening vista over Lake Mendota.
    this.reset();
    const s1=this.spawnShell({x:LAUNCH_ZONE.centerX-62,driftX:-8,z:-245,apexY:82,type:0,palette:0});
    if(s1){s1.age=s1.fuse+.62;s1.burstFired=true}
    const s2=this.spawnShell({x:LAUNCH_ZONE.centerX+58,driftX:8,z:-260,apexY:102,type:1,palette:1});
    if(s2){s2.age=s2.fuse+.78;s2.burstFired=true}
    const s3=this.spawnShell({x:LAUNCH_ZONE.centerX-4,driftX:0,z:-235,apexY:92,type:3,palette:2});
    if(s3){s3.age=s3.fuse+.88;s3.burstFired=true;s3.splitFired=true}
    // Two climbing V-fan rockets rising off Lake Mendota
    const s4=this.spawnShell({x:LAUNCH_ZONE.centerX-24,driftX:-44,z:-222,apexY:78,type:2,palette:3});
    if(s4){s4.age=s4.fuse*.56}
    const s5=this.spawnShell({x:LAUNCH_ZONE.centerX+24,driftX:44,z:-222,apexY:84,type:4,palette:4});
    if(s5){s5.age=s5.fuse*.42}
    this.nextLaunch=this.simTime+1.25;
    this.nextFinale=this.simTime+24;
    this.actIndex=1;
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
      for(const s of this.shells){
        if(!s.active)continue;
        s.age+=stepDt;
        if(!s.burstFired&&s.age>=s.fuse){
          s.burstFired=true;
          if(this.audio){
            const d=Math.hypot(s.apexX-cx,s.apexY-cy,s.apexZ-cz);
            this.audio.burst(d,fade,s.type===1?1.2:1.05,s.crackle)
          }
        }
        if(s.type===3&&!s.splitFired&&s.age>=s.fuse+CROSSETTE_SPLIT_TIME){
          s.splitFired=true;
          if(this.audio){
            const d=Math.hypot(s.apexX-cx,s.apexY-cy,s.apexZ-cz);
            this.audio.split(d,fade)
          }
        }
        if(s.age>s.fuse+s.burstDuration+1.15)s.active=false
      }
    }

    // Pack instances into shared Float32Array (zero heap allocations)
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
    const wasm=this.sparks===undefined?nativeKernels('sparks'):this.sparks;
    const showReflections=cy>.4;

    for(const s of this.shells){
      if(!s.active)continue;

      // 1. Rising rocket + curved ember tail + shimmering lake launch glint
      if(s.age<s.fuse){
        const t=s.age;
        const rx=s.x0+s.vxLaunch*t;
        const ry=LAUNCH_ZONE.surfaceY+s.vyLaunch*t-.5*launchG*t*t;
        const rz=s.z0+s.vzLaunch*t;
        const vy=s.vyLaunch-launchG*t;
        push(rx,ry,rz,1.15,s.vxLaunch*.15,vy*.15,s.vzLaunch*.15,0,1,.92,.62,1.65*fade);
        for(let k=1;k<=ROCKET_TRAIL_STEPS;k++){
          const tk=t-k*.046;
          if(tk<0)break;
          const frac=1-k/(ROCKET_TRAIL_STEPS+1);
          const wobble=Math.sin(s.seed+k*4.1)*.42*(1-frac);
          const ex=s.x0+s.vxLaunch*tk+wobble;
          const ey=LAUNCH_ZONE.surfaceY+s.vyLaunch*tk-.5*launchG*tk*tk;
          const ez=s.z0+s.vzLaunch*tk;
          const evy=s.vyLaunch-launchG*tk;
          push(ex,ey,ez,.76*frac,s.vxLaunch*.09,evy*.09,s.vzLaunch*.09,0,1,.70,.28,frac*frac*1.05*fade)
        }
        if(showReflections&&ry<58){
          const rocketGlow=.36*fade*(1-ry/64);
          for(let b=0;b<3;b++){
            const frac=b/2;
            const wz=s.z0+(Math.min(cz-50,LAUNCH_ZONE.waterClipZ)-s.z0)*(frac*.42);
            if(wz>LAUNCH_ZONE.waterClipZ)continue;
            const wx=rx+(cx-rx)*(frac*.12);
            push(wx,.24,wz,0,9.5-frac*3.5,2.2+frac*.8,s.seed+b*2.9,-1,1,.76,.34,rocketGlow*(1-.35*frac))
          }
        }
        continue
      }

      // 2. Detonation flash, atmospheric sky scatter halo, and illuminated smoke plumes
      const bt=s.age-s.fuse;
      const k=s.drag,invK=1/k,gOverK=s.gravity*invK;

      if(bt<.42){
        // White-hot brief core flash
        const coreA=Math.exp(-bt*13.5)*1.55*fade;
        push(s.apexX,s.apexY,s.apexZ,14+bt*44,0,0,0,1,s.flashColor[0],s.flashColor[1],s.flashColor[2],coreA);
        // Wide soft atmospheric night sky halo
        const skyA=Math.exp(-bt*4.8)*.34*fade;
        push(s.apexX,s.apexY,s.apexZ,52+bt*48,1,0,0,1,s.flashColor[0],s.flashColor[1],s.flashColor[2],skyA)
      }

      if(bt>.04&&bt<3.4){
        // 5 gently expanding, lit volumetric-style smoke puffs around burst center
        const smokeEnv=smoothstep(.04,.32,bt)*(1-smoothstep(1.2,3.4,bt));
        const coolMix=smoothstep(.28,1.75,bt);
        const sr=s.flashColor[0]*(1-coolMix)+.26*coolMix;
        const sg=s.flashColor[1]*(1-coolMix)+.32*coolMix;
        const sb=s.flashColor[2]*(1-coolMix)+.46*coolMix;
        const puffAlpha=smokeEnv*(.135-.075*coolMix)*fade;
        const puffs=this.reduce?3:5;
        for(let p=0;p<puffs;p++){
          const ang=s.seed+p*1.256637;
          const spread=6+bt*5.2;
          const px=s.apexX+Math.cos(ang)*spread+bt*1.8;
          const py=s.apexY+Math.sin(ang*1.7)*(4+bt*2.2)+bt*1.6;
          const pz=s.apexZ+Math.sin(ang)*spread;
          const pRad=16+bt*6.8+(p%2)*4;
          push(px,py,pz,pRad,s.seed+p*3.17,1,0,2,sr,sg,sb,puffAlpha)
        }
      }

      // 3. Ballistic stars with multi-segment curved glowing trails
      let liveEnergy=0;
      const steps=s.trailSteps,segDt=s.trailDt;

      const native=wasm&&sparkTrails(wasm,s,bt,fade,this.reduce,CROSSETTE_SPLIT_TIME,out,count);
      if(native){
        count=native.count;
        liveEnergy=native.energy
      }else if(s.type===3){
        // Crossette Split-Star shell: bright parent comets -> 4-way crossing mini-stars!
        const splitAt=CROSSETTE_SPLIT_TIME;
        for(let i=0;i<s.sparkCount;i++){
          const life=s.life[i];
          if(bt>=life)continue;
          const parentT=Math.min(bt,splitAt);
          const expP=Math.exp(-k*parentT);
          const dragP=(1-expP)*invK;
          const px0=s.apexX+s.vx[i]*dragP;
          const py0=s.apexY+(s.vy[i]+gOverK)*dragP-gOverK*parentT;
          const pz0=s.apexZ+s.vz[i]*dragP;
          if(py0<2)continue;

          if(bt<splitAt){
            // Parent comet with multi-segment curved tail
            const u=bt/splitAt;
            let prevX=px0,prevY=py0,prevZ=pz0;
            for(let seg=0;seg<steps;seg++){
              const tBack=bt-(seg+1)*segDt;
              if(tBack<0)break;
              const expB=Math.exp(-k*tBack),dragB=(1-expB)*invK;
              const bx=s.apexX+s.vx[i]*dragB;
              const by=s.apexY+(s.vy[i]+gOverK)*dragB-gOverK*tBack;
              const bz=s.apexZ+s.vz[i]*dragB;
              const decay=Math.pow(1-seg/steps,1.45);
              const gain=decay*(1.85-.25*u)*smoothstep(0,.06,u)*fade;
              if(seg===0)liveEnergy+=gain*2.2;
              push(prevX,prevY,prevZ,s.size[i]*(1-.22*seg),prevX-bx,prevY-by,prevZ-bz,0,
                seg===0?s.r[i]:s.r[i]*.75+.25,seg===0?s.g[i]:s.g[i]*.65+.22,seg===0?s.b[i]:s.b[i]*.55+.12,gain);
              prevX=bx;prevY=by;prevZ=bz
            }
          }else{
            // Secondary 4-way crossette mini-burst!
            const st=bt-splitAt;
            const subLife=Math.max(.55,life-splitAt);
            if(st>=subLife)continue;
            const su=st/subLife;
            // Brief mini-flash right at split point
            if(st<.16){
              push(px0,py0,pz0,5.5+st*20,0,0,0,1,s.r[i],s.g[i],s.b[i],Math.exp(-st*18)*1.1*fade)
            }
            const sk=1.95,sInvK=1/sk,sgOverK=7.4*sInvK;
            const expS=Math.exp(-sk*st),dragS=(1-expS)*sInvK;
            const expSPrev=Math.exp(-sk*Math.max(0,st-.085)),dragSPrev=(1-expSPrev)*sInvK;
            const baseVx=s.vx[i]*expP*.35,baseVy=((s.vy[i]+gOverK)*expP-gOverK)*.35,baseVz=s.vz[i]*expP*.35;
            // Orthogonal cross vectors around parent direction
            const ax=s.splitAxisX[i],ay=s.splitAxisY[i],az=s.splitAxisZ[i];
            const pl=Math.hypot(s.vx[i],s.vy[i],s.vz[i])||1;
            const nx=s.vx[i]/pl,ny=s.vy[i]/pl,nz=s.vz[i]/pl;
            const bx=ny*az-nz*ay,by=nz*ax-nx*az,bz=nx*ay-ny*ax;
            const subSpd=18;
            for(let c=0;c<4;c++){
              const dirX=c<2?(c===0?ax:-ax):(c===2?bx:-bx);
              const dirY=c<2?(c===0?ay:-ay):(c===2?by:-by);
              const dirZ=c<2?(c===0?az:-az):(c===2?bz:-bz);
              const svx=baseVx+dirX*subSpd,svy=baseVy+dirY*subSpd,svz=baseVz+dirZ*subSpd;
              const cxPos=px0+svx*dragS;
              const cyPos=py0+(svy+sgOverK)*dragS-sgOverK*st;
              const czPos=pz0+svz*dragS;
              if(cyPos<1.5)continue;
              const tPrev=Math.max(0,st-.085);
              const txPos=px0+svx*dragSPrev;
              const tyPos=py0+(svy+sgOverK)*dragSPrev-sgOverK*tPrev;
              const tzPos=pz0+svz*dragSPrev;
              let gain=(1-su*su)*smoothstep(0,.06,su)*1.75*fade;
              if(s.crackle&&su>.55){
                const tw=.5+.5*Math.sin(st*36+s.phase[i]*4+c*1.9);
                gain*=tw>.74?1.65:.28
              }
              liveEnergy+=gain*.7;
              push(cxPos,cyPos,czPos,.76*(1-.28*su),cxPos-txPos,cyPos-tyPos,czPos-tzPos,0,
                c%2===0?s.r[i]:s.secondaryColor[0],c%2===0?s.g[i]:s.secondaryColor[1],c%2===0?s.b[i]:s.secondaryColor[2],gain)
            }
          }
        }
      }else{
        // Standard multi-segment curved trajectories (Pistil, Kamuro Gold Willow, Halo Ring, Brocade Palm)
        const exp0=Math.exp(-k*bt),drag0=(1-exp0)*invK,drop0=-gOverK*bt;
        // Pre-compute segment decay tables per frame per shell (zero alloc, stack scalars)
        for(let i=0;i<s.sparkCount;i++){
          const life=s.life[i];
          if(bt>=life)continue;
          const u=bt/life;
          let headX=s.apexX+s.vx[i]*drag0;
          let headY=s.apexY+(s.vy[i]+gOverK)*drag0+drop0;
          let headZ=s.apexZ+s.vz[i]*drag0;
          if(headY<1.5)continue;

          let baseGain=(1-u*u)*smoothstep(0,.05,u)*1.82*fade;
          let r=s.r[i],g=s.g[i],b=s.b[i];
          if(s.type===4&&s.crackle&&u>.54){
            const tw=.5+.5*Math.sin(bt*34+s.phase[i]*5.3);
            baseGain*=tw>.78?1.8:.24;
            if(tw>.78){r=1;g=.96;b=.88}
          }else if(s.type===1&&u>.38&&!this.reduce){
            baseGain*=.68+.42*Math.sin(bt*16+s.phase[i]*3.3)
          }
          liveEnergy+=baseGain;

          // Emit connected curved trail segments stepping backward along analytic ballistic curve
          let prevX=headX,prevY=headY,prevZ=headZ;
          for(let seg=0;seg<steps;seg++){
            const tBack=bt-(seg+1)*segDt;
            if(tBack<=0){
              if(seg===0){
                const tailT=Math.min(bt,.08);
                const curVx=s.vx[i]*exp0,curVy=(s.vy[i]+gOverK)*exp0-gOverK,curVz=s.vz[i]*exp0;
                push(prevX,prevY,prevZ,s.size[i]*(.7+.35*(1-u)),curVx*tailT,curVy*tailT,curVz*tailT,0,r,g,b,baseGain)
              }
              break
            }
            const expB=Math.exp(-k*tBack),dragB=(1-expB)*invK;
            const bx=s.apexX+s.vx[i]*dragB;
            const by=s.apexY+(s.vy[i]+gOverK)*dragB-gOverK*tBack;
            const bz=s.apexZ+s.vz[i]*dragB;
            const segFrac=seg/steps;
            const segDecay=Math.pow(1-segFrac,s.type===1?1.15:1.55);
            const segGain=baseGain*segDecay*(seg===0?1:.78);
            // Warm ember shift along willow & brocade tails
            const ember=segFrac*(s.type===1?.55:.32);
            const sr=r*(1-ember)+1.0*ember;
            const sg=g*(1-ember)+.62*ember;
            const sb=b*(1-ember)+.18*ember;
            const sz=s.size[i]*(.68+.38*(1-u))*(1-.32*segFrac);
            push(prevX,prevY,prevZ,sz,prevX-bx,prevY-by,prevZ-bz,0,sr,sg,sb,segGain);
            prevX=bx;prevY=by;prevZ=bz
          }
        }
      }

      // 4. Photorealistic vertical wave-rippled Lake Mendota reflection column (y = 0.24)
      if(showReflections&&liveEnergy>.6){
        const refStrength=clamp(liveEnergy/125,0,1.35)*fade;
        const bands=this.reduce?4:8;
        const nearZ=Math.min(cz-44,LAUNCH_ZONE.waterClipZ);
        for(let b=0;b<bands;b++){
          const frac=b/(bands-1); // 0 = directly under burst, 1 = shimmering column toward shoreline
          const rz=s.apexZ+(nearZ-s.apexZ)*(frac*.78);
          if(rz>LAUNCH_ZONE.waterClipZ)continue;
          const rx=s.apexX+(cx-s.apexX)*(frac*.24);
          const width=(26+bt*10)*(1-.62*frac);
          const height=3.8-frac*1.3;
          const bandAlpha=refStrength*(.56-.34*frac);
          push(
            rx,.24,rz,0,
            width,height,s.seed+b*2.37,-1,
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
