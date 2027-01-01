// Draws the match on the campus WebGL renderer and hands it back unchanged, or
// on a canvas of its own when the campus runs on WebGPU. Reads the simulation
// and never writes to it.
import * as T from 'three';
import {SERVES,classify,target,clamp,mix} from './badminton-flight.js';
import {SWING} from './badminton-reach.js';
import {Match,charge} from './badminton-sim.js';
import {setDetail,restart} from './badminton-art.js';
import {Floor,paintCourts} from './badminton-floor.js';
import {buildHall,environment} from './badminton-hall.js';
import {Net,Shuttle} from './badminton-gear.js';
import {Roster} from './badminton-athlete.js';
import {Blobs,Swish,hints} from './badminton-hints.js';
import {Camera,courtside} from './badminton-camera.js';

const rivals=['m09','m16'],others=['m17','m20','m06','f04','m11','f09','f07'];
const matrix=new T.Matrix4(),shot=new T.Vector3();
// Bones, racket and body of one player in a recorded frame.
const FIELDS=17*16,CLOCK=FIELDS*2+7;

// The WebGPU activity surface has no skinned players, soft shadows or smoothed
// edges. Lay a WebGL canvas over the paused campus for as long as the game is open.
function overlay(world){
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
  if(!context)throw Error('Badminton needs WebGL 2');
  const renderer=new T.WebGLRenderer({canvas,context});
  renderer.info.autoReset=false;
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  canvas.setAttribute('aria-hidden','true');
  world.after(canvas);
  return renderer
}

export class BadmintonView{
  constructor(game,reduce=()=>false){
    this.game=game;this.reduce=reduce;
    const r=this.renderer=game.native?overlay(game.native.domElement):game.renderer;
    this.original=game.native?null:{size:r.getSize(new T.Vector2()),viewport:r.getViewport(new T.Vector4()),
      clip:r.getScissor(new T.Vector4()),scissor:r.getScissorTest(),target:r.getRenderTarget()};
    const lite=this.lite=!!(game.compact||game.software);
    setDetail(lite?.5:1);restart();
    this.camera=new Camera();
    // Materials see an XR target as the screen, so they apply tone mapping and
    // sRGB themselves. Each sample is then resolved after tone mapping, which
    // keeps the lamps and court lines smooth.
    this.target=new T.WebGLRenderTarget(1,1,{samples:game.software?0:4,internalFormat:'RGBA8'});
    this.target.isXRRenderTarget=true;
    this.target.texture.colorSpace=T.SRGBColorSpace;
    this.copy=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      depthTest:false,depthWrite:false,uniforms:{image:{value:this.target.texture}},
      vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'uniform sampler2D image;varying vec2 p;void main(){gl_FragColor=texture2D(image,p);}'
    }));
    this.copy.frustumCulled=false;
    try{this.build(lite)}
    catch(error){
      this.dispose();
      throw error
    }
    this.scale=1;this.slow=this.steady=this.ticks=0;
    this.film=[];this.mode='behind';this.flash=1;this.time=0
  }
  build(lite){
    const {game}=this,s=this.scene=new T.Scene();
    s.background=new T.Color(0xd9dde2);
    this.probe=environment(this.renderer);
    s.environment=this.probe.texture;s.environmentIntensity=.6;
    // The room turns half way round when the players change ends. The court,
    // the score and the controls stay where they are.
    const room=this.room=new T.Group();
    s.add(room);
    this.floor=new Floor(!lite);paintCourts(this.floor);
    this.hall=buildHall(this.floor.mirror);
    const sky=new T.HemisphereLight(0xffffff,0xe2c39c,.95),window=new T.DirectionalLight(0xdbe8ff,.85);
    window.position.set(16,7,4);
    room.add(this.hall,this.floor.group,window);
    const key=this.key=new T.DirectionalLight(0xfff1dc,1.7),size=lite?1024:2048;
    key.position.set(2.2,14,3.2);key.castShadow=true;
    key.shadow.mapSize.set(size,size);
    Object.assign(key.shadow.camera,{left:-8,right:8,top:9,bottom:-9,near:3,far:22});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.radius=4;key.shadow.bias=-.0004;key.shadow.normalBias=.02;
    s.add(sky,key,key.target);
    this.net=new Net(true);this.shuttle=new Shuttle();
    s.add(this.net.group,this.shuttle.group,this.shuttle.ribbon);

    const roster=this.roster=new Roster(game.light.visitors);
    const you=game.character,rival=rivals.find(id=>id!==you);
    const extras=others.filter(id=>id!==you&&id!==rival);
    this.duo=[roster.add(you,{frame:0x20304e,accent:0xe0b04a}),
      roster.add(rival,{frame:0x7a1420,accent:0xf0ede4})];
    this.duo.forEach((p,i)=>{s.add(p.root);p.step=speed=>this.onStep?.(i,speed)});
    this.swishes=this.duo.map(()=>new Swish());
    s.add(...this.swishes.map(w=>w.mesh));
    const extra=(id,parent,racketed)=>{
      const p=roster.add(id,{racketed});
      p.mesh.castShadow=false;parent.add(p.root);
      return p
    };
    // People on the next courts, on the track upstairs and by the benches.
    this.courts=(game.software?[]:lite?[-9.5]:[-9.5,9.5]).map((x,i)=>{
      const group=new T.Group(),net=new Net(),shuttle=new Shuttle();
      group.position.x=x;s.add(group);
      shuttle.group.scale.setScalar(1.3);
      group.add(net.group,shuttle.group);
      const match=new Match({mode:'watch',level:'medium',target:21,seed:11+18*i});
      match.onEvent=(type,d)=>{if(type==='hit')this.onNeighbor?.(d,Math.sign(x))};
      return {x,group,match,shuttle,duo:[0,1].map(k=>extra(extras[i*2+k],group,true))}
    });
    this.track=(lite?[4]:[4,1,3]).map((k,i)=>
      ({p:extra(extras[k],room,false),x:-14+i*11,speed:i===1?-2.6:3+i*.3,z:-11.75-i*.92}));
    this.fans=[[3,-2.4],[0,2.7]].map(([k,x])=>({p:extra(extras[k],room,false),x,z:-9.35}));
    this.blobs=new Blobs();this.marks=hints();
    const marks=Object.values(this.marks);
    s.add(this.blobs.mesh,...marks);
    this.unreflected=[...marks,this.shuttle.ribbon,this.blobs.mesh,...this.swishes.map(w=>w.mesh)]
  }
  resize(){
    const {game,renderer:r}=this,w=this.width=innerWidth||1,h=this.height=innerHeight||1;
    const pixels=game.software?900000:game.compact?1490000:3300000;
    const scale=Math.min(2,Math.max(1,devicePixelRatio||1),Math.sqrt(pixels/w/h));
    const W=this.W=Math.max(1,Math.round(w*scale)),H=this.H=Math.max(1,Math.round(h*scale));
    const old=r.getSize(new T.Vector2());
    if(old.x!==W||old.y!==H)r.setSize(W,H,false);
    this.camera.lens.aspect=w/h;
    this.fit()
  }
  fit(){
    const w=Math.round(this.W*this.scale),h=Math.round(this.H*this.scale);
    this.target.setSize(w,h);this.floor.resize(w,h,.5)
  }
  setMode(mode){
    this.mode=mode;this.camera.cut=true;
    // The right-hand court would stand in front of the camera.
    for(const c of this.courts)c.group.visible=mode!=='side'
  }
  // side: 1, or -1 after the players change ends.
  setEnds(side){
    this.room.rotation.y=side<0?Math.PI:0;
    this.floor.turn.value=this.ends=side;this.camera.cut=true
  }
  score(home,guest){this.hall.score(home,guest)}
  ripple(x,y,power){this.net.hit(x,y,power)}
  reset(){
    this.replay=null;this.film.length=0;this.camera.cut=true;
    for(const p of this.duo)p.ready=false;
    this.shuttle.reset()
  }
  // To CSS pixels.
  project(x,y,z){
    shot.set(x,y,z).project(this.camera.lens);
    return [(shot.x+1)*this.width/2,(1-shot.y)*this.height/2]
  }
  hit(d,big){
    const {flash}=this.marks,{x,y,z}=d.contact;
    flash.position.set(x,y,z);flash.scale.setScalar(big?.85:d.sweet?.5:.24);
    flash.material.uniforms.heat.value=big?1:d.sweet?.7:0;
    this.flash=0;
    if(big)this.camera.shake(d.by===0?1:.6,d.by===0?1:.4)
  }

  pose(athlete,m,p,dt){
    const t=m.time,facing=p.side>0?Math.PI:0,{load,plan}=p;
    let ready=null,mood=null;
    if(m.phase==='serve'){
      if(p.i===m.score.server)ready={type:load?SERVES[load.kind]:'short',power:load?charge(t-load.at+.08):0,
        C:m.b,due:t+(load?.13:.6)}
    }else if(m.phase==='rally'&&m.turn===p.i&&plan&&!plan.skip&&!m.dead){
      // Turn side-on before arriving, so the swing can start on time.
      const due=m.due(p),{leap}=plan,C=leap&&due===leap.t?leap:{x:plan.sx,y:plan.y,z:plan.sz};
      if(due-t<.85)ready={type:classify(load?.kind||'high',C.y,Math.abs(C.z)),
        power:load?charge(t-load.at+.08):.35,C,due,stand:plan}
    }
    if(!ready&&load&&m.phase==='rally')
      ready={type:'clear',power:.3,C:{x:p.x+p.side*.25,y:2.4,z:p.z-p.side*.3},due:t+.5};
    if((m.phase==='point'||m.phase==='over')&&m.result&&m.mode!=='practice')
      mood={win:m.result.winner===p.i,t:m.clock-.12,big:m.score.winner!==null||m.result.strokes>9};
    athlete.place(p.x,p.z,facing);
    athlete.update(dt,{vx:p.vx,vz:p.vz,swing:p.swing,time:t,load:ready,ball:m.b,split:p.split,mood})
  }
  crowd(m,real){
    for(const c of this.courts){
      if(!c.group.visible)continue;
      const dt=real*.85;
      c.match.step(dt);
      if(c.match.phase==='over')c.match.restart();
      c.match.players.forEach((p,i)=>this.pose(c.duo[i],c.match,p,dt));
      c.shuttle.update(real,c.match.b,this.camera.lens,false)
    }
    // Nobody can see the bench or the track once the camera moves behind them.
    const s=this.ends??1,eye=this.camera.lens.position;
    this.hall.face({x:eye.x*s,z:eye.z*s});
    const seen=eye.z*s>-9;
    const good=m.phase==='point'&&m.clock>.25&&m.clock<2.1&&(m.result.strokes>=6||
      m.result.why==='floor'&&['smash','kill'].includes(m.result.shot.type));
    for(const r of this.track){
      r.p.root.visible=seen;
      if(!seen)continue;
      r.x+=r.speed*real;
      if(Math.abs(r.x)>19)r.x=-Math.sign(r.speed)*19;
      r.p.jog(real,r.x,r.z,Math.sign(r.speed)*Math.PI/2,Math.abs(r.speed));
      r.p.root.position.y=4.62
    }
    const ball={x:m.b.x*s,y:m.b.y,z:m.b.z*s};
    for(const f of this.fans){
      f.p.root.visible=seen;
      if(!seen)continue;
      f.p.place(f.x,f.z,0);f.p.stand(real,ball,this.time,good?1:0)
    }
  }
  shadows(m){
    const {blobs}=this,s=this.ends??1;
    const feet=(p,k=1,ox=0,turn=1)=>{
      const {x,z}=p.root.position;
      for(const f of p.feet)blobs.put(f.x*turn+ox,f.z*turn,.24,.62*k*clamp(1-f.y*3));
      blobs.put(x*turn+ox,z*turn,.62,.34*k*clamp(1-p.air))
    };
    blobs.start();
    for(const p of this.duo){
      if(this.replay)blobs.put(p.root.position.x,p.root.position.z,.6,.4);
      else feet(p)
    }
    for(const c of this.courts)if(c.group.visible)for(const p of c.duo)feet(p,.9,c.x);
    for(const f of this.fans)if(f.p.root.visible)feet(f.p,1,0,s);
    const b=this.shuttle.group.position;
    if(m.phase!=='serve'||this.replay)blobs.put(b.x,b.z,.1+.035*b.y,clamp(.85-b.y*.075,.3,.85));
    blobs.finish()
  }
  guide(m,{rings,you,aim}){
    const {ring,land,aim:goal}=this.marks,{lens}=this.camera;
    ring.visible=land.visible=goal.visible=false;
    if(this.replay||m.phase!=='rally'||m.dead||!m.land)return;
    const p=m.players[m.turn],mine=you.includes(p.i);
    land.visible=rings;
    if(rings){
      land.position.set(m.land.x,.012,m.land.z);land.scale.setScalar(.26+.1*clamp(m.land.at-m.time));
      land.material.uniforms.alpha.value=mine?.85:.3
    }
    if(!mine)return;
    const due=m.due(p),left=due-SWING-m.time;
    if(rings&&due&&!p.hit&&left>-.16&&left<1.1){
      const {plan}=p,u=ring.material.uniforms;
      if(due===plan.leap?.t)ring.position.set(plan.leap.x,plan.leap.y,plan.leap.z);
      else ring.position.set(plan.sx,plan.y,plan.sz);
      ring.visible=true;ring.quaternion.copy(lens.quaternion);
      ring.scale.setScalar(.62*Math.max(.8,lens.position.distanceTo(ring.position)/7));
      u.outer.value=.36+.62*clamp(left/.75);u.glow.value=Math.abs(left)<.05?1:0;
      u.charge.value=p.load?charge(m.time-p.load.at):0;
      u.alpha.value=clamp((1.1-left)*3)*clamp((left+.16)*10)
    }
    if(p.load&&aim){
      const y=p.plan?.y??2.4,z=p.plan?.sz??4;
      const g=target(classify(p.load.kind,y,Math.abs(z)),p.side,aim(p.i));
      goal.visible=true;goal.position.set(g.x,.014,g.z);goal.scale.setScalar(.34);
      goal.material.uniforms.time.value=this.reduce()?0:this.time
    }
  }

  // dt runs with the match and stops for a hit or a pause. real runs with the
  // clock. look moves the camera even while the match waits.
  render(m,{dt=0,real=0,look=real,rings=true,you=[0],aim=null,menu=false}={}){
    this.time+=real;
    if(this.replay)this.play(real);
    if(!this.replay){
      m.players.forEach((p,i)=>this.pose(this.duo[i],m,p,dt));
      this.shuttle.update(dt,m.b,this.camera.lens,
        dt>0&&!m.b.down&&(m.phase==='rally'||m.phase==='point'));
      this.record(m)
    }
    const pace=this.replay?real*this.replay.rate:dt;
    this.duo.forEach((p,i)=>{
      p.root.updateMatrixWorld();
      this.swishes[i].update(pace,matrix.multiplyMatrices(p.root.matrixWorld,p.racket.matrix))
    });
    this.net.dir=Math.sign(m.b.vz)||-1;this.net.update(real);
    this.guide(m,{rings:rings&&!menu,you,aim});
    this.camera.update(m,look,{menu,side:this.mode==='side',replay:this.replay?.view,still:this.reduce()});
    this.crowd(m,real);this.shadows(m);
    const {flash}=this.marks;
    this.flash=Math.min(1,this.flash+real*(this.replay?2:6));
    flash.visible=this.flash<1&&!this.reduce();
    flash.material.uniforms.t.value=this.flash;
    flash.quaternion.copy(this.camera.lens.quaternion);
    this.draw();this.adapt(real)
  }
  draw(){
    const {renderer:r,scene}=this,{lens}=this.camera,{autoClear,toneMapping,toneMappingExposure}=r;
    const {enabled,type}=r.shadowMap;
    r.info.reset();
    try{
      r.autoClear=true;r.toneMapping=T.NeutralToneMapping;r.toneMappingExposure=1;
      r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
      this.floor.reflect(r,scene,lens,this.unreflected);
      r.setRenderTarget(this.target);r.render(scene,lens);
      r.setRenderTarget(null);r.setScissorTest(false);r.setViewport(0,0,this.W,this.H);
      r.render(this.copy,lens)
    }finally{
      Object.assign(r,{autoClear,toneMapping,toneMappingExposure});
      Object.assign(r.shadowMap,{enabled,type});
      r.setRenderTarget(null)
    }
  }
  // Drop some resolution when frames run long and restore it after six steady
  // seconds. If it slips again at once, stay with the lower one.
  adapt(dt){
    if(!dt||dt>.09)return;
    this.slow=mix(this.slow,dt,.04);this.ticks++;
    this.steady=this.slow<1/56?this.steady+dt:0;
    if(this.ticks>90&&this.slow>1/47&&this.scale>.5){
      if(this.time-(this.rose??-99)<9)this.settled=true;
      this.scale=Math.max(.5,this.scale*.84)
    }else if(!this.settled&&this.steady>6&&this.scale<1){
      this.scale=Math.min(1,this.scale/.84);this.rose=this.time
    }else return;
    this.ticks=this.steady=0;this.fit()
  }

  // A replay blends recorded bones. Nothing is simulated twice.
  record(m){
    if(m.phase!=='rally'&&m.phase!=='point'||Math.abs(m.time-(this.filmed??-1))<.008)return;
    this.filmed=m.time;
    const a=new Float32Array(FIELDS*2+8);
    this.duo.forEach((p,i)=>{
      const at=i*FIELDS;
      p.root.updateMatrix();a.set(p.root.matrix.elements,at);
      p.bones.forEach((b,j)=>a.set(b.matrix.elements,at+16+j*16));
      a.set(p.racket.matrix.elements,at+256)
    });
    const {position:p,quaternion:q}=this.shuttle.group;
    a.set([p.x,p.y,p.z,q.x,q.y,q.z,q.w,m.time],FIELDS*2);
    this.film.push(a);
    if(this.film.length>420)this.film.shift()
  }
  start(from,to,d){
    const frames=this.film.filter(a=>a[CLOCK]>=from&&a[CLOCK]<=to);
    if(frames.length<20||frames[0][CLOCK]>d.at-.12)return false;
    this.replay={frames,shot:d,i:0,t:frames[0][CLOCK],side:-Math.sign(d.contact.x)||1,rate:.42};
    this.shuttle.reset();
    return true
  }
  play(dt){
    const r=this.replay,f=r.frames,near=r.t-r.shot.at;
    r.rate=Math.abs(near)<.12?.22:.42;r.t+=dt*r.rate;
    if(r.t>=f.at(-1)[CLOCK])return this.skip();
    while(r.i<f.length-2&&f[r.i+1][CLOCK]<r.t)r.i++;
    const a=f[r.i],b=f[r.i+1],span=Math.max(1e-4,b[CLOCK]-a[CLOCK]),u=clamp((r.t-a[CLOCK])/span);
    const blend=(m,at)=>{for(let k=0;k<16;k++)m.elements[k]=mix(a[at+k],b[at+k],u)};
    this.duo.forEach((p,i)=>{
      const at=i*FIELDS;
      blend(matrix,at);matrix.decompose(p.root.position,p.root.quaternion,p.root.scale);
      p.bones.forEach((bone,k)=>{blend(bone.matrix,at+16+k*16);bone.matrixWorldNeedsUpdate=true});
      blend(p.racket.matrix,at+256);p.racket.matrixWorldNeedsUpdate=true
    });
    const [x,y,z]=[0,1,2].map(k=>mix(a[FIELDS*2+k],b[FIELDS*2+k],u));
    const [vx,vy,vz]=[0,1,2].map(k=>(b[FIELDS*2+k]-a[FIELDS*2+k])/span);
    this.shuttle.update(dt*r.rate,{x,y,z,vx,vy,vz,age:1},this.camera.lens,near>0);
    if(near>=0&&!r.struck){
      r.struck=true;this.hit(r.shot,true);
      this.camera.shake(.35,.3);this.onReplayHit?.(r.shot)
    }
    r.view=courtside(r.shot,new T.Vector3(x,y,z),r.side,near,this.camera.lens.aspect)
  }
  skip(){
    if(!this.replay)return false;
    // The live pose has to replace the last replayed one within this frame.
    this.reset();this.onReplay?.();
    return true
  }

  dispose(){
    const r=this.renderer,old=this.original;
    // Visitor models and their images belong to the campus. Let go of them
    // first, then free everything that was built here.
    this.roster?.dispose();
    const materials=new Set();
    this.scene.traverse(o=>{
      if(!o.geometry)return;
      if(o.isInstancedMesh)o.dispose();
      o.geometry.dispose();
      for(const m of [o.material].flat())materials.add(m)
    });
    for(const m of materials){m.map?.dispose();m.dispose()}
    this.key?.dispose();this.probe?.dispose();
    this.floor?.light.value.dispose();this.floor?.mirror.dispose();
    this.copy.geometry.dispose();this.copy.material.dispose();this.target.dispose();
    if(old){
      r.setSize(old.size.x,old.size.y,false);
      r.setViewport(old.viewport);r.setScissor(old.clip);r.setScissorTest(old.scissor);
      r.setRenderTarget(old.target)
    }else{
      r.dispose();r.forceContextLoss();r.domElement.remove()
    }
    this.game.optics?.temporal?.reset();this.game.optics?.rays?.reset();
    this.game.force=true
  }
}
