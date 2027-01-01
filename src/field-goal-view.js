import {ActivitySurface} from './native-activity.js';
import {bindFieldGoal} from './native-field-goal.js';
import * as T from 'three';
import {materials} from './field-goal-materials.js';
import {stadium} from './field-goal-stadium.js';
import {release,start,at,target,clamp,mix,smooth,UPRIGHT,CLEAR,POST,BAR} from './field-goal-sim.js';

const point=new T.Vector3();
const direction=new T.Vector3();
const X=new T.Vector3(1,0,0);
const turn=new T.Quaternion();

function ribbons(){
  const geometry=new T.PlaneGeometry(1,1,11,2);
  const mat=new T.ShaderMaterial({
    vertexShader:`
      uniform float wind,clock;
      varying vec2 st;
      void main(){
        st=uv;
        float s=uv.x,t=clock*5.8;
        float k=wind<0.?-1.:1.;
        vec3 p=vec3(k*s*.82,position.y*(.141-.081*s)-.114*s*s,.0);
        p.z+=.094*s*sin(t-s*8.);
        p.y+=.039*s*cos(t-s*7.65);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      void main(){
        gl_FragColor=vec4(vec3(.987,.221,.094)*(.837+.164*st.y),1.);
      }`,
    side:T.DoubleSide,uniforms:{wind:{value:1},clock:{value:0}}
  });
  const group=new T.Group();
  for(const d of [-1,1]){
    const mesh=new T.Mesh(geometry,mat);
    mesh.position.set(d*(CLEAR+POST),UPRIGHT-.105,0);
    group.add(mesh)
  }
  return group
}
function sky(game){
  // Borrow the same licensed UW sky map and sun direction as campus.
  // The texture belongs to the world and is never disposed here.
  const dome=game.light?.u?.skyDome?.value;
  const shader=new T.ShaderMaterial({
    uniforms:{dome:{value:dome},late:{value:+!!game.light?.afternoon}},
    defines:dome?{PHOTO:1}:{},
    depthWrite:false,side:T.BackSide,
    vertexShader:`
      varying vec3 dir;
      void main(){
        dir=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,fragmentShader:`
      varying vec3 dir;
      uniform sampler2D dome;
      uniform float late;
      void main(){
        vec3 v=normalize(dir);
        vec3 c=mix(vec3(.92,.938,.985),vec3(.315,.545,.801),smoothstep(.0,.45,v.y));
        #ifdef PHOTO
          float x=mix(.247748,-.0781684,late)+atan(v.x,-v.z)*.1591549;
          float y=atan(max(.0,v.y)*mix(1.469,.7159,late),length(v.xz))*.63661977;
          vec3 a=texture2D(dome,vec2(x,y)).rgb;
          a*=mix(vec3(1.,1.,1.),vec3(.879,1.014,1.058),1.-smoothstep(.54,.89,a.r));
          c=mix(a,c,.16);
          c*=mix(vec3(1.),vec3(1.126,1.,.864),late*(1.-smoothstep(.1,.83,v.y)));
        #endif
        gl_FragColor=vec4(c,1.);
      }`
  });
  const mesh=new T.Mesh(new T.SphereGeometry(1,24,13),shader);
  mesh.frustumCulled=false;mesh.renderOrder=55;return mesh
}

// An uncompensated dotted sight only shows the departure angle, never
// the final landing point. The player must read the two goal ribbons.
function sight(){
  const geo=new T.PlaneGeometry(1,1);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 st;varying float alpha;
      void main(){
        st=uv*2.-1.;alpha=instanceColor.r;
        vec4 p=viewMatrix*modelMatrix*instanceMatrix[3];
        p.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st;varying float alpha;
      void main(){
        float d=length(st);
        gl_FragColor=vec4(mix(vec3(1.,.982,.856),vec3(.422,.274,.127),
          smoothstep(.46,.72,d)),alpha*(1.-smoothstep(.686,.993,d)));
      }`
  });
  const mesh=new T.InstancedMesh(geo,mat,16);
  mesh.frustumCulled=false;mesh.renderOrder=3;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh
}
const mat=new T.Matrix4(),rgb=new T.Color();
function dot(mesh,i,x,y,z,w,a){
  mat.makeScale(w,w,1);
  mat.setPosition(x,y,z);
  mesh.setMatrixAt(i,mat);mesh.setColorAt(i,rgb.setRGB(a,0,0))
}
function position(camera,x,y,z){
  const p=point.set(x,y,z).project(camera);
  return {x:.5+.5*p.x,y:.5-.5*p.y}
}
function circle(view,sim,b,reduced){
  const {dots,camera}=view;
  const blast=sim.airing&&!reduced;
  dots.visible=blast||sim.phase==='ready';
  if(!dots.visible)return;
  dots.count=0;
  if(blast){
    // Keep the ball legible when viewed from the higher replay camera.
    const d=camera.position.distanceTo(point.set(b.x,b.y,b.z));
    if(d>4.2)dot(dots,dots.count++,b.x,b.y,b.z,.028*d,.41);
    for(let j=0;j<11;j++){
      const t=sim.time-.021-j*.023;
      if(t<0)break;
      const a=at(sim.path,t);
      dot(dots,dots.count++,a.x,a.y,a.z,Math.max(.122,d*.013)*(1-.064*j),.76-j*.067)
    }
  }else{
    const x=target(sim.round,sim.shot.aim);
    for(let i=0;i<9;i++){
      const t=(i+1)/10;
      const f=1/(1-t+t*1.4/(b.z+1.4));
      const k=clamp((f-1)*1.43/b.z);
      const gx=mix(b.x,x,k),gz=b.z*(1-k);
      const y=mix(b.y,6.425,k);
      const d=camera.position.distanceTo(point.set(gx,y,gz));
      if(t<.225)continue;
      dot(dots,dots.count++,gx,y,gz,.0146*d,.98-.27*t)
    }
  }
  dots.instanceMatrix.needsUpdate=true;
  if(dots.instanceColor)dots.instanceColor.needsUpdate=true
}

export class FieldGoalView{
  constructor(game){
    this.game=game;
    const r=this.renderer=game.native?new ActivitySurface(game.native):game.renderer;
    this.original=game.native?null:{size:r.getSize(new T.Vector2()),viewport:r.getViewport(new T.Vector4()),
      clip:r.getScissor(new T.Vector4()),scissor:r.getScissorTest(),target:r.getRenderTarget(),auto:r.autoClear};
    this.camera=new T.PerspectiveCamera(52,1,.035,230);
    this.scene=new T.Scene();
    this.viewport=new T.Vector4();
    this.dots=sight();this.flags=ribbons();
    const dome=sky(game);
    this.scene.add(dome,this.dots,this.flags);
    this.paint=materials(game);
    this.meshes=stadium(this.scene,this.paint);
    if(game.native)bindFieldGoal(this,dome);
    this.width=this.height=1
  }
  resize(field){
    const box=this.rect=field.getBoundingClientRect();
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
    const dpr=Math.max(1,devicePixelRatio||1);
    const cap=this.game.software?1320000:this.game.compact?1650000:3160000;
    const scale=Math.min(Math.max(dpr,this.game.software?1.14:1.72),2.6,Math.sqrt(cap/(w*h)));
    const r=this.renderer,W=Math.max(1,Math.round(w*scale)),H=Math.max(1,Math.round(h*scale));
    const old=r.getSize(new T.Vector2());
    if(old.x!==W||old.y!==H)r.setSize(W,H,false);
    this.width=Math.max(1,box.width);this.height=Math.max(1,box.height);
    this.viewport.set(Math.round(box.left*scale),Math.round((h-box.bottom)*scale),
      Math.max(1,Math.round(box.width*scale)),Math.max(1,Math.round(box.height*scale)));
    this.camera.aspect=this.width/this.height
  }
  pose(sim,b,reduced){
    const {camera:c}=this;
    const p=start(sim.round);
    const thin=clamp((1.44-c.aspect)*1.24);
    if(sim.replay&&!reduced){
      // View the same path from the east sideline. Follow downfield and
      // settle into a steady, elevated view of the goal for the decision.
      const travel=clamp(sim.time/sim.path.result.at);
      const pan=smooth(travel),z=Math.max(0,b.z);
      const near=smooth((z-1.25)/10);
      const tx=mix(0,b.x,near*.912+(1-near)*(.66+.25*thin));
      const tz=near*z;
      c.position.set(19.7-9.4*pan,14.2-5.22*pan,21.1+z*.842-5.1*pan);
      c.fov=mix(54.3,59,thin)-10.1*pan;
      c.lookAt(tx,mix(4.1,b.y,.451),tz-1.378);
      c.updateProjectionMatrix();c.updateMatrixWorld();return
    }
    const lens=mix(54.4,68.83,thin);
    const attached=sim.phase==='ready'||reduced;
    const t=attached?0:smooth(sim.time/.54);
    const distant=attached?0:smooth((sim.path.result.at-sim.time+.084)/.78);
    const high=attached?0:smooth((sim.time-.1)/.81);
    const x=mix(p.x,b.x,high*(.39+.25*thin));
    const z=mix(p.z+1.455,Math.max(8.16,b.z+5.4),t);
    const y=.567+t*(1.47+.38*Math.min(13.28,b.y)*high);
    const fromBall=p.x*(1+1.455/p.z);
    c.position.set(mix(fromBall,x,t),y,z);
    c.fov=mix(lens,64.6+thin*6,t);
    const ray=direction.set(0,.567+(.039+.013*thin)*(p.z+1.455),0);
    const blend=t*(.317+.683*distant);
    if(!attached){
      const goal=clamp(b.x,-3.428,3.428),cy=clamp(b.y,2.3,9.3);
      // Bias toward the ball for kicks that will land short, especially
      // on portrait screens. Near the goal, keep both uprights in view.
      const follow=Math.max(blend*.73,t*smooth((b.z-4)/5)*(.73+.24*thin));
      ray.set(mix(0,mix(goal,b.x,Math.max(.803+.18*thin,blend)),t*.974),
        mix(ray.y,mix(cy,b.y,blend),t*.94),mix(0,b.z,follow))
    }
    c.lookAt(ray);c.updateProjectionMatrix();c.updateMatrixWorld()
  }
  aim(x){
    const v=(x-this.rect.left)/this.width*2-1;
    const t=point.set(clamp(v,-1,1),0,.5).unproject(this.camera);
    const e=this.camera.position;
    return e.x+(t.x-e.x)*e.z/Math.max(.0001,e.z-t.z)
  }
  render(sim,reduced){
    const b=sim.path?at(sim.path,sim.time):release(sim.round,sim.shot);
    const {ball}=this.meshes,r=this.renderer;
    this.pose(sim,b,reduced);
    ball.position.set(b.x,b.y,b.z);
    ball.quaternion.setFromAxisAngle(direction.set(0,1,0),-b.bearing)
      .multiply(turn.setFromAxisAngle(X,b.angle));
    this.paint.u.ball.value.copy(ball.position);
    this.paint.u.axis.value.set(0,1,0).applyQuaternion(ball.quaternion);
    const landed=sim.path&&sim.time>=sim.path.result.at?sim.path.result:null;
    this.paint.update(sim,landed);
    const u=this.flags.children[0].material.uniforms;
    u.wind.value=sim.round.wind;u.clock.value=reduced?0:sim.time;
    circle(this,sim,b,reduced);
    this.origin=position(this.camera,b.x,b.y,b.z);
    this.reticle=position(this.camera,target(sim.round,sim.shot.aim),6.425,0);
    this.base=position(this.camera,0,BAR,0);
    if(this.game.native)return r.render(this.scene,this.camera,this.viewport);
    r.info.reset();
    try{
      r.autoClear=true;r.setRenderTarget(null);r.setScissorTest(false);
      r.setViewport(this.viewport);r.render(this.scene,this.camera)
    }finally{r.autoClear=this.original.auto}
  }
  dispose(){
    const r=this.renderer,old=this.original;
    const geometry=new Set();
    this.scene.traverse(o=>{
      if(!o.isMesh)return;
      geometry.add(o.geometry);
      if(o.isInstancedMesh)o.dispose();
      if(o.material.uniforms!==this.paint.u)o.material.dispose()
    });
    for(const g of geometry)g.dispose();
    this.paint.dispose();
    if(this.game.native)r.dispose();
    else{
      r.setSize(old.size.x,old.size.y,false);
      r.setViewport(old.viewport);r.setScissor(old.clip);r.setScissorTest(old.scissor);
      r.setRenderTarget(old.target);
    }
    this.game.optics?.temporal?.reset();this.game.optics?.rays?.reset();
    this.game.force=true
  }
}
