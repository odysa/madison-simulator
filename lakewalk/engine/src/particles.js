import * as T from 'three';
import {coverShader,coverUniforms,updateCover,covered} from './rain-cover.js';

// One point batch for flakes, splashes, footsteps and bows. Rain adds a
// single instanced draw only when wet. Streaks have no per-frame uploads.
const effects=new WeakMap();
const transientCount=64;

// Hide only in the main colour pass. Photograph, probe and fallback draws
// keep their original visibility even when the scene draw throws.
export function particleState(game){return effects.get(game)}
export function drawWithoutParticles(game,draw){
  const fx=particleState(game);
  if(!fx)return draw();
  const {points,rain}=fx,show=points.visible,wet=rain?.visible;
  points.visible=false;
  if(rain)rain.visible=false;
  try{return draw()}
  finally{points.visible=show;if(rain)rain.visible=wet}
}
function createRain(game,random){
  const count=game.compact||game.software?1200:2880;
  const geometry=new T.InstancedBufferGeometry();
  // One instance seeds five independent streaks. Low intensities submit
  // fewer instances, sharing a single static attribute and draw call.
  const vertices=[],indices=[];
  for(let j=0;j<5;j++){
    vertices.push(-1,-1,j,1,-1,j,1,1,j,-1,1,j);
    const k=j*4;
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  const drops=Float32Array.from({length:4*count},random);
  geometry.setAttribute('drop',new T.InstancedBufferAttribute(drops,4));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{rainCeiling:game.light.u.rainCeiling,rainBounds:game.light.u.rainBounds,
      travel:{value:new T.Vector3()},scale:{value:1},rain:{value:0},
      wind:{value:new T.Vector2()},night:game.light.u.twilight,limit:{value:0}},
    vertexShader:coverShader+`
      attribute vec4 drop;
      uniform float scale,night,rain,limit;
      uniform vec3 travel;
      uniform vec2 wind;
      varying vec2 uvDrop;
      varying vec4 tint;
      void main(){
        // Integer fall speeds keep the wrap continuous when travel.y resets.
        vec3 span=vec3(16.,11.,16.);
        vec4 seed=fract(drop+position.z*(vec4(.413,.727,.293,.637)+.18*drop.wxyz));
        float speed=8.+floor(seed.w*6.);
        vec3 motion=travel*vec3(1.,speed,1.);
        vec3 offset=mod(seed.xyz*span+motion-cameraPosition,span)-.5*span;
        vec3 eye=mat3(viewMatrix)*offset;
        if(eye.z>-.48||skyExposure(cameraPosition+offset-vec3(0.,.15,0.))<.5){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        vec3 vel=mat3(viewMatrix)*vec3(wind.x,-speed,wind.y);
        float depth=max(.1,-eye.z);
        vec2 projected=vel.xy+vel.z*eye.xy/depth;
        float len=length(projected);
        vec2 dir=len>.001?projected/len:vec2(0.,-1.);
        vec2 across=vec2(dir.y,-dir.x);
        // Short shutter in drizzle, longer trails for large, fast drops.
        float width=max(.0023+.0018*seed.w,1.34*depth/scale);
        float trail=clamp(len*(.0036+.005*rain+.002*seed.w),width,.17);
        eye.xy+=dir*position.y*trail+across*position.x*width;
        gl_Position=projectionMatrix*vec4(eye,1.);
        uvDrop=position.xy;
        float fade=smoothstep(.6,1.8,depth)*(1.-smoothstep(5.5,8.,length(offset)));
        fade*=1.-smoothstep(4.5,5.5,abs(offset.y));
        fade*=smoothstep(0.,.12,limit-float(gl_InstanceID)/${count}.);
        vec3 color=mix(vec3(.78,.87,.96),vec3(.45,.57,.76),night);
        tint=vec4(color,fade*(.31+.37*seed.w)*(.25+.75*rain));
      }`,
    fragmentShader:`
      varying vec2 uvDrop;
      varying vec4 tint;
      void main(){
        float crossSection=1.-smoothstep(.0,1.,abs(uvDrop.x));
        float streak=smoothstep(-1.,.68,uvDrop.y)*(1.-smoothstep(.68,1.,uvDrop.y));
        gl_FragColor=vec4(tint.rgb,tint.a*crossSection*streak);
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Rain streaks';mesh.frustumCulled=false;mesh.renderOrder=109;
  game.scene.add(mesh);
  return mesh
}

function create(game){
  const count=game.compact||game.software?360:960;
  const geometry=new T.InstancedBufferGeometry();
  const attribute=(name,n)=>{
    const a=new T.BufferAttribute(new Float32Array((count+transientCount)*n),n);
    geometry.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
    return a
  };
  const position=attribute('position',3),style=attribute('styleData',3);
  const material=new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    uniforms:{night:{value:0},scale:{value:1},density:{value:0},breeze:{value:new T.Vector2()},clock:{value:0},
      rainCeiling:game.light.u.rainCeiling,rainBounds:game.light.u.rainBounds},
    vertexShader:coverShader+`
      attribute vec3 styleData;
      varying vec3 vColor;
      varying float vOpacity;
      varying vec3 flakeAxis;
      uniform float night,scale,density,clock;
      uniform vec2 breeze;
      void main(){
        vec3 world=position;
        float layer=float(gl_InstanceID);
        bool flake=styleData.x<.5;
        if(layer>0.&&!flake){
          gl_PointSize=1.;
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        // Recycle the simulated trajectories with independent, wrapped
        // phase offsets. Replication happens only for snow, never spray.
        float alpha=styleData.z;
        flakeAxis=vec3(0.);
        float seed=fract(float(gl_VertexID)*.754878+layer*.54927);
        if(flake){
          vec3 span=vec3(24.,14.,24.);
          vec3 phase=fract(layer*(vec3(.727,.491,.377)+float(gl_VertexID)*vec3(.3913,.7737,.1971)));
          vec3 local=mod(position-cameraPosition+span*(.5+phase),span)-span*.5;
          float spin=clock*(.73+.97*seed)+seed*39.7;
          local.xz+=vec2(.128*sin(spin),.092*cos(spin*1.17));
          world=cameraPosition+local;
          alpha*=skyExposure(world)*smoothstep(0.,1.,7.-abs(local.y))
            *smoothstep(0.,1.,density-layer);
        }
        vec4 eye=modelViewMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*eye;
        float distance=max(.01,-eye.z);
        gl_PointSize=clamp(styleData.y*scale/distance,1.,16.);
        if(flake){
          // Integrate a short exposure along the apparent fall direction.
          // Very close aggregates defocus and lose contrast. Distant ice
          // keeps a filtered footprint instead of popping on one pixel.
          float flutter=sin(clock*(1.1+seed)+seed*57.);
          vec3 vel=mat3(viewMatrix)*vec3(breeze.x+.42*flutter,-.98-30.*styleData.y,breeze.y);
          vec2 motion=vel.xy+vel.z*eye.xy/distance;
          float speed=length(motion);
          float soft=1.-smoothstep(.7,3.4,distance);
          float width=styleData.y*(.65+.52*seed)*scale/distance;
          float trail=min(1.25,speed*.0045/styleData.y);
          gl_PointSize=clamp(width*(1.+trail+.74*soft),2.1,19.);
          flakeAxis=vec3(motion*vec2(1.,-1.)/max(.001,speed),1.+trail*(1.-soft)+.18*flutter);
          alpha*=(.67+.30*seed)*(.94+.06*flutter)*(1.-.53*soft)*smoothstep(.08,1.32,width);
        }
        vec3 color=styleData.x<.5?mix(vec3(.72,.79,.86),vec3(.96,.97,.98),seed):
          styleData.x<1.5?vec3(.69,.54,.36):
          styleData.x<2.5?vec3(.85,.43,.094):vec3(.79,.91,.99);
        vColor=color*mix(vec3(1.),vec3(.37,.46,.61),night);
        vOpacity=alpha*smoothstep(.35,1.45,distance)*(1.-smoothstep(8.,12.,length(eye.xyz)));
      }`,
    fragmentShader:`
      varying vec3 vColor;
      varying float vOpacity;
      varying vec3 flakeAxis;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        if(flakeAxis.z>0.){
          float across=dot(q,vec2(flakeAxis.y,-flakeAxis.x));
          float r2=dot(q,q)+across*across*(flakeAxis.z*flakeAxis.z-1.);
          gl_FragColor=vec4(vColor,vOpacity*exp2(-3.8*r2)*(1.-smoothstep(.64,1.,r2)));
        }else gl_FragColor=vec4(vColor,vOpacity*(1.-smoothstep(.06,1.,dot(q,q))));
      }`
  });
  const points=new T.Points(geometry,material);
  points.name='Outdoor particles';points.frustumCulled=false;points.renderOrder=110;
  game.scene.add(points);
  // Keep the pattern independent of other scenery and gameplay random streams.
  let seed=8191;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const flakes=Array.from({length:count},()=>[24*random(),14*random(),24*random(),random()]);
  return {flakes,position,style,points,random,credit:0,impacts:0,next:0,
    bursts:Array.from({length:transientCount},()=>({life:0})),last:new T.Vector3()}
}

export function updateParticles(game,dt){
  const {camera,settings,state:s,world}=game;
  let fx=effects.get(game);
  if(!game.light.u.rainCeiling)Object.assign(game.light.u,coverUniforms());
  const snow=game.climate?.snow??(settings.weather==='snow'?1:0);
  const rain=game.climate?.rain??(settings.weather==='rain'?1:0);
  const speed=s.speed||0,boat=s.mode==='kayak'||s.mode==='sail';
  if((rain||snow)&&!game.interior)updateCover(game);
  if(settings.reduce||game.interior){
    if(fx){
      fx.points.visible=false;
      if(fx.rain)fx.rain.visible=false;
      fx.credit=fx.impacts=0;
      for(const p of fx.bursts)p.life=0
    }
    return
  }
  if(!fx){
    if(!snow&&!rain&&speed<.5)return;
    effects.set(game,fx=create(game))
  }
  const {flakes,position,style,points,random,bursts,last}=fx;
  const eye=camera.position;
  if(last.distanceToSquared(eye)>64||s.mode!==fx.mode){
    fx.credit=fx.impacts=0;for(const p of bursts)p.life=0
  }
  last.copy(eye);fx.mode=s.mode;
  const step=Math.min(.1,Math.max(0,dt));
  const wx=game.wind?.x??1.3,wz=game.wind?.z??.35;
  const scale=game.canvas.height*.5*camera.projectionMatrix.elements[5];
  if(rain){
    const mesh=fx.rain??=createRain(game,random);
    const u=mesh.material.uniforms,t=u.travel.value;
    u.wind.value.set(wx*.62,wz*.62);
    t.set((t.x+step*u.wind.value.x)%16,(t.y-step)%11,(t.z+step*u.wind.value.y)%16);
    u.scale.value=scale;u.rain.value=rain;
    u.limit.value=rain*1.12;
    mesh.visible=true;
    mesh.geometry.instanceCount=Math.ceil(Math.min(1,u.limit.value)*mesh.geometry.attributes.drop.count);
    // Only new impacts query local ground height, independently of the
    // number of falling streaks. Spray shares the existing burst pool.
    fx.impacts+=step*rain*rain*(game.compact||game.software?46:82);
    while(fx.impacts>=1){
      fx.impacts--;
      const a=random()*2*Math.PI,r=1+random()*5;
      const p=bursts[fx.next++%transientCount];
      p.x=eye.x+r*Math.cos(a);p.z=eye.z+r*Math.sin(a);
      p.floor=Math.max(0,world.floor?.(p.x,p.z)??s.foot);
      if(covered(game.light.u,p.x,p.floor,p.z)){p.life=0;continue}
      p.y=p.floor+.024;p.type=4;
      p.vx=random()-.5+wx*.035;p.vz=random()-.5+wz*.035;
      p.vy=.65+random()*.68;p.life=p.duration=.24;
      if(rain>.55){
        const q=bursts[fx.next++%transientCount];
        Object.assign(q,p);
        q.vx=wx*.07-p.vx;q.vz=wz*.07-p.vz;q.vy*=.75
      }
    }
  }else if(fx.rain)fx.rain.visible=false;
  let i=0;
  if(snow){
    const wrap=T.MathUtils.euclideanModulo;
    for(const f of flakes){
      f[0]+=step*(wx*.5+.24*Math.sin(game.time+f[3]*15));
      f[1]-=step*(1.1+f[3]);
      f[2]+=step*wz*.5;
      const x=wrap(f[0]-eye.x,24)-12,y=wrap(f[1]-eye.y,14)-7,z=wrap(f[2]-eye.z,24)-12;
      position.setXYZ(i,eye.x+x,eye.y+y,eye.z+z);
      const fade=T.MathUtils.smoothstep(snow*1.2-i/flakes.length,0,.2);
      style.setXYZ(i++,0,.009+.021*f[3]*f[3]+.007*snow,.93*fade)
    }
  }
  if(speed>.5&&!game.player.chair&&(boat||Math.max(snow,rain)<.02)){
    fx.credit+=step*Math.min(65,speed*(boat?10:2.4));
    const a=s.yaw*Math.PI/180,dx=Math.sin(a),dz=-Math.cos(a);
    while(fx.credit>=1){
      fx.credit--;
      const p=bursts[fx.next++%transientCount],sign=random()<.5?-1:1;
      const side=sign*(boat?(s.mode==='sail'?.59:.34):.15);
      const along=boat?(s.mode==='sail'?1.41:1.19):.23;
      p.x=s.x+dx*along-dz*side;p.z=s.z+dz*along+dx*side;
      p.floor=boat?0:s.foot;p.y=p.floor+.055;
      p.type=boat?3:world.onLawn(p.x,p.z)?2:1;
      const kick=sign*(boat?1.1+random():.32+random()*.43);
      p.vx=-dz*kick+wx*.1;p.vz=dx*kick+wz*.1;
      p.vy=boat?1.1+random()*1.25:.5+random()*.67;
      p.life=p.duration=boat?.54:.71;
    }
  }
  for(const p of bursts){
    if(p.life<=0)continue;
    if(p.type===4&&!rain){p.life=0;continue}
    p.life-=step;p.x+=p.vx*step;p.z+=p.vz*step;
    p.vy-=step*(p.type>=3?9.81:3.6);p.y+=step*p.vy;
    if(p.life<=0||p.y<p.floor){p.life=0;continue}
    const fade=p.life/p.duration;
    position.setXYZ(i,p.x,p.y,p.z);
    if(p.type===4)style.setXYZ(i++,4,.042,fade*.83*rain);
    else style.setXYZ(i++,p.type,p.type===1?.11-.064*fade:.048,fade*(p.type===1?.19:.77))
  }
  points.visible=i>0;
  if(!i)return;
  const density=1+snow*(game.compact||game.software?21:12);
  points.geometry.instanceCount=Math.ceil(density);
  points.material.uniforms.breeze.value.set(.5*wx,.5*wz);
  points.material.uniforms.clock.value=game.time;
  points.material.uniforms.density.value=density;
  points.geometry.setDrawRange(0,i);
  points.material.uniforms.night.value=game.light.u.twilight.value;
  points.material.uniforms.scale.value=scale;
  position.needsUpdate=style.needsUpdate=true
}
