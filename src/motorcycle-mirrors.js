// What the motorcycle's mirrors show: the street behind the rider, as far as
// the game has it in memory. Each glass has a small picture, taken in turns by
// a camera that sits in the glass and looks back. The shader finds a point of
// it by the direction of the reflected ray. So left stays left, and a turn of
// the machine shows at once, however old the picture is.
//   const mirrors=new MotorcycleMirrors(game,bike.mirrorsOnBars); // builds nothing yet
//   mirrors.fit(position,isGlass);                          // measures the glass
//   mirrors.turn(y,z);                                      // toward the rider's eyes
//   mirrors.update(seat,renderer,camera,player,dt,reduced); // before the seat is drawn
//   mirrors.look(seat,renderer,camera,player);              // and after it, for the next frame
//   mirrors.rest();  mirrors.dispose();
// On Performance, on a slow computer, before the first picture and after any
// error the glass shows the painted street of motorcycle-cockpit.js.
import * as T from 'three';
import {onGrade} from './life-traffic.js';
import {reachTarget} from './people.js';
import {highlightCurve} from './highlights.js';
import {RAD,clamp,mix} from './geo.js';

// The glass bulges a little, like that of most motorcycles: its radius in metres.
const radius=1.2,range=400,width=256,height=128;
// Frames and seconds between two pictures, so each glass gets every fourth frame.
const frames=2,pause=.024;
// How much farther from the sun a far wall must be to lie in shadow here, 1.4 m
// in the depth of the coarse shadow map.
const deeper=.004;
// Bytes of new geometry sent to the graphics card for one picture.
const load=1e6;
// One gray dot for pictures that the main view has not needed yet.
const blank=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const later=typeof requestIdleCallback==='function'?f=>requestIdleCallback(f,{timeout:200}):f=>setTimeout(f,8);
// Too small to see here, or never on the road.
const tiny=/^(Lawn|Fallen leaves|Table shadows|Mendota far shore|Lake Mendota wildlife)/;

// The rider's own left arm as motorcycle-rider.js holds it: shoulder, elbow and
// wrist, then the glove along the grip. The last number is how thick it is.
// Without an arm in the motorcycle's numbers it follows from the pose. The
// shoulder is where most characters have it.
export function armOf({arm,pose,bar}){
  if(!arm){
    const {hips:[x,y,z],lean,hand,arm:swivel}=pose,c=Math.cos(lean),s=Math.sin(lean),upper=new T.Matrix4(),lower=new T.Matrix4();
    const root=new V(x+.191,y+.492*c+.040*s,z+.492*s-.040*c);
    reachTarget(upper,lower,root,new V(...hand),.31,.279,-1,swivel);
    arm=[[...root,.060],[...new V().setFromMatrixPosition(lower),.052],[...hand,.041]]
  }
  return [...arm,[...bar(-1,[-46.6,12,12.7]),.043],[...bar(-1,[44.75,10,4.2]),.038]].map(p=>new T.Vector4(...p))
}

const V=T.Vector3;
const bulge=`
uniform vec3 glass; // its middle, and one over its radius
uniform vec2 aim;
// Slightly convex, and turned to suit the rider's eyes. The same as normal() below.
vec3 mirrorNormal(vec3 p){
  float s=sign(p.x);
  return vec3(s*aim.x+(p.x-s*glass.x)*glass.z,aim.y+(p.y-glass.y)*glass.z,-1.);
}`;
export const mirrorVertex=bulge;
export const mirrorFragment=highlightCurve+bulge+`
uniform vec3 eyes;
uniform sampler2D rearLeft,rearRight;
uniform mat4 rearView[2];
uniform vec2 rearShown;
uniform vec4 limbs[5]; // the arm, see above
uniform vec3 sleeve;
#ifdef ON_BARS
uniform mat4 bars;
#endif
uniform float meter;
// The colours of the finished picture, see tone() in optics.js.
vec3 developed(vec3 c){
  c*=1.+(meter-1.)*(1.-.938*smoothstep(vec3(.43),vec3(.986),c));
  float y=dot(c,vec3(.25,.67,.08));
  vec3 s=mix(vec3(y),c,.905);
  s*=mix(vec3(.96,.997,1.066),vec3(1.053,1.012,.946),smoothstep(.44,.9,y)*.89+.12);
  s*=mix(vec3(1.),mix(vec3(.984,.994,1.057),vec3(1.057,1.003,.945),smoothstep(.19,.687,y)),lowSun());
  s=shoulder(s);
  return s+.213*s*(1.-s)*(s*2.-.867);
}
vec3 rearward(vec3 ray,bool left){
  vec4 q=(left?rearView[0]:rearView[1])*vec4(ray,0.);
  vec2 at=clamp(q.xy/max(q.w,.001)*.5+.5,.004,.996);
  return developed(left?texture2D(rearLeft,at).rgb:texture2D(rearRight,at).rgb);
}
// One round limb from a to b over what a ray from o along d shows without it.
void limb(inout vec3 c,vec3 o,vec3 d,vec4 a,vec4 b,vec3 dye,float side,float sh){
  vec3 u=b.xyz-a.xyz,w=o-a.xyz;
  float e=dot(u,d),f=dot(w,d),k=clamp((dot(u,w)-e*f)/(dot(u,u)-e*e),0.,1.);
  vec3 gap=w+d*(k*e-f)-k*u;
  float r=mix(a.w,b.w,k),q=length(gap)/r;
  vec3 n=normalize(gap/r-d*sqrt(max(0.,1.-q*q)));
  float fold=tex(31.,vec2(k*.34+a.w*7.,atan(n.y,n.z)*.11)).g;
  vec3 cloth=lit(dye*(.62+.76*fold),toWorld(vec3(-side*n.x,n.y,-n.z)),sh);
  // The soft light at the edge of a sleeve, as on the sleeves in front.
  cloth+=vec3(.671,.757,.837)*(.019+.13*q*q*q*q)*(.63+.37*n.y);
  cloth*=climateTone();
  c=mix(c,cloth,1.-smoothstep(r-.0022,r+.0022,q*r));
}
// The inner corner of each glass shows the rider's own arm in the jacket.
vec3 ownArm(vec3 c,vec3 at,float sh){
  float s=sign(at.x);
  vec3 n=mirrorNormal(at);
#ifdef ON_BARS
  at=(bars*vec4(at,1.)).xyz;n=mat3(bars)*n;
#endif
  vec3 o=vec3(s*at.x,at.yz),d=reflect(normalize(at-eyes),normalize(n));
  d.x*=s;
  // From far to near, so each covers the one behind it.
  limb(c,o,d,limbs[0],limbs[1],sleeve,s,sh);
  limb(c,o,d,limbs[1],limbs[2],sleeve,s,sh);
  limb(c,o,d,limbs[3],limbs[4],vec3(.170,.174,.188),s,sh);
  return c;
}`;

const ball=new T.Sphere(),frustum=new T.Frustum(),spin=new T.Matrix4(),tilt=new T.Euler();
const ray=new V(),spot=new V(),origin=new V(),up=new V(0,1,0),nothing=()=>{};
// From the left glass down the street, with the horizon just above the middle.
const behind=new V(.11,-.01,-1).normalize();
const weigh=g=>(g.index?.array.byteLength||0)+Object.values(g.attributes).reduce((a,b)=>a+(b.array?.byteLength||0),0);

export class MotorcycleMirrors{
  // onBars: the mirrors turn with the bars of the motorcycle.
  constructor(game,onBars=false){
    this.game=game;this.onBars=onBars;this.failed=this.slow=false;
    this.u={glass:{value:new V(0,0,1/radius)},aim:{value:new T.Vector2()},eyes:{value:new V()},rearLeft:{value:null},rearRight:{value:null},
      rearView:{value:[new T.Matrix4(),new T.Matrix4()]},rearShown:{value:new T.Vector2()},limbs:{value:[]},sleeve:{value:new V()},
      meter:game?.optics?.u.exposure??{value:1}};
    this.pose=new T.Matrix4();this.sunward=new T.Matrix4();this.slope=this.lift=this.count=this.wait=this.clock=0;
    this.shots=[1,-1].map((side,i)=>({side,i,name:i?'rearRight':'rearLeft',at:new V(),view:new T.Matrix4(),done:false,age:0}));
    this.forget=()=>{for(const shot of this.shots)shot.done=false;this.u.rearShown.value.set(0,0)}
  }
  // Whose arm it is, and how light the jacket looks in the street.
  wear(bike){
    this.u.limbs.value=armOf(bike);
    this.u.sleeve.value.set(...bike.jacket.cloth).add(spot.set(.045,.047,.050))
  }
  // The left glass. The right one is its mirror image.
  fit(position,isGlass){
    const b=new T.Box3();
    for(let i=0;i<position.count;i++)if(isGlass(i)&&position.getX(i)>0)b.expandByPoint(spot.fromBufferAttribute(position,i));
    this.middle=b.getCenter(new V());this.half=b.getSize(new V()).multiplyScalar(.5);
    this.u.glass.value.set(this.middle.x,this.middle.y,1/radius)
  }
  // Whatever the screen, the middle of each glass shows the street behind to
  // eyes at this height and place along the machine.
  turn(y,z){
    ray.copy(this.u.eyes.value.set(0,y,z)).sub(this.middle).normalize().add(behind);
    this.u.aim.value.set(ray.x,ray.y).divideScalar(-ray.z)
  }
  // Which way the glass faces at a point of it, in the machine's axes.
  normal({x,y},out){
    const {glass:{value:g},aim:{value:a}}=this.u,s=Math.sign(x);
    return out.set(s*a.x+(x-s*g.x)*g.z,a.y+(y-g.y)*g.z,-1)
  }
  // A real picture is worth it only where the game itself runs well.
  wanted(renderer){
    const {game}=this;
    if(!game||this.failed||game.software||!(game.q>0))return false;
    if(!renderer.drawRear&&(!renderer.getContext||renderer.getContext().isContextLost()))return false;
    const pace=game.settings.quality==='auto'?game.average:0;
    this.slow=pace>1/(this.slow?42:30);
    return !this.slow
  }
  update(seat,renderer,cam,p,dt,reduced){
    if(!this.wanted(renderer)){this.rest();return}
    const yaw=p.state.yaw*RAD,shown=this.u.rearShown.value;
    this.slope=dt?mix(this.slope,this.lift,1-Math.exp(-6*dt)):this.lift;
    // From the seat's own axes to the street: heading, slope, and the part of
    // the lean that the picture around the machine takes.
    this.pose.makeRotationFromEuler(tilt.set(this.slope,-yaw,reduced?0:p.tilt||0,'YXZ'));
    seat.tip.updateMatrixWorld(true);seat.cam.updateMatrixWorld();
    // The shader has already turned its rays by the heading.
    spin.makeRotationY(yaw);
    for(const shot of this.shots){
      const {i,at,view}=shot;
      if(at.distanceTo(cam.position)>25)shot.done=false;
      this.u.rearView.value[i].copy(view).multiply(this.pose).multiply(spin);
      shown.setComponent(i,shot.done?Math.min(1,shown.getComponent(i)+4*dt):0)
    }
    this.count+=dt?1:0;this.wait+=dt
  }
  // Two pictures never fall into one frame. The older one goes first.
  look(seat,renderer,cam,p){
    if(this.count<frames||this.wait<pause||!this.wanted(renderer))return;
    const seen=this.shots.filter(shot=>this.onScreen(seat,shot.side));
    if(!seen.length)return;
    this.count=this.wait=0;
    this.take(seen.reduce((a,b)=>b.age<a.age?b:a),seat,renderer,cam,p.state)
  }
  // A point of the glass, turned with the bars if the mirrors are on them.
  place(p,{uniforms}){return this.onBars?p.applyMatrix4(uniforms.bars.value):p}
  onScreen(seat,side){
    const {middle:m,half:h}=this,{solid,cam}=seat;
    for(const a of [-1,1])for(const b of [-1,1]){
      this.place(spot.set(side*(m.x+a*h.x),m.y+b*h.y,m.z),seat).applyMatrix4(solid.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
      if(spot.z<-cam.near&&(spot.applyMatrix4(cam.projectionMatrix),Math.abs(spot.x)<1&&Math.abs(spot.y)<1))return true
    }
    return false
  }
  // The camera takes in just what the glass reflects, and a little more for
  // the turns until the next picture.
  frame(seat,cam,side){
    const {middle:m,half:h}=this,at=seat.solid.matrixWorld,rays=[];
    for(const b of [-1,0,1])for(const a of [-1,0,1]){
      spot.set(side*(m.x+a*h.x),m.y+b*h.y,m.z);this.normal(spot,ray);
      if(this.onBars)ray.transformDirection(seat.uniforms.bars.value);
      ray.transformDirection(at);
      rays.push(this.place(spot,seat).clone().applyMatrix4(at).normalize().reflect(ray))
    }
    const eye=this.eye??=new T.PerspectiveCamera(),turn=new T.Matrix4().lookAt(origin,rays[4],up),back=turn.clone().transpose();
    let l=0,r=0,t=0,b=0;
    for(const v of rays){
      v.applyMatrix4(back);const x=v.x/-v.z,y=v.y/-v.z;
      l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y)
    }
    const n=.25,more=.05;
    eye.near=n;eye.far=range;
    eye.projectionMatrix.makePerspective((l-more)*n,(r+more)*n,(t+more)*n,(b-more)*n,n,range);
    this.place(eye.position.set(side*m.x,m.y,m.z),seat).applyMatrix4(at).applyMatrix4(this.pose).add(cam.position);
    eye.quaternion.setFromRotationMatrix(turn.premultiply(this.pose));
    eye.matrixWorldAutoUpdate=true;eye.updateMatrixWorld(true);eye.matrixWorldAutoUpdate=false;
    // The trees take the scale of a projection for a photographer's zoom and
    // would ask for single leaves. So the scale goes into the view.
    const k=1.6/eye.projectionMatrix.elements[5];
    eye.projectionMatrix.multiply(spin.makeScale(k,k,1));
    eye.matrixWorldInverse.premultiply(spin.makeScale(1/k,1/k,1));
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    frustum.setFromProjectionMatrix(spin.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
    return eye
  }
  take(shot,seat,renderer,cam,{x,z,yaw,foot}){
    const {game}=this,{world,light:{u},weather}=game,undo=[],before=renderer.getRenderTarget?.();
    // Nothing else may notice that a second picture is taken.
    const lend=(o,k,v)=>{const old=o[k];undo.push(()=>{o[k]=old});o[k]=v};
    shot.age=++this.clock;
    try{
      const c=Math.cos(yaw*RAD),s=Math.sin(yaw*RAD),rise=world.floor(x+4*s,z-4*c)-world.floor(x-4*s,z+4*c);
      this.lift=Math.abs(rise)<1.6?Math.atan(rise/8):0;
      // The same kind of picture as the main one. So the graphics card already
      // knows how to draw everything into it and never has to stop and prepare.
      const eye=this.frame(seat,cam,shot.side);
      const native=!!renderer.drawRear;
      const {samples,texture:{type}={}}=game.optics.image;
      if(!native&&this.targets&&(this.targets[0].samples!==samples||this.targets[0].texture.type!==type))this.rest();
      if(!this.targets){
        this.targets=this.shots.map(()=>native?renderer.rearTarget(width,height):new T.WebGLRenderTarget(width,height,{samples,type}));
        this.stage=new T.Scene();this.stage.matrixWorldAutoUpdate=false;
        this.sent=new WeakSet();
        if(!native){
          this.met=new WeakSet();this.asked=new Set();this.pictures=new Set();
          this.canvas=renderer.domElement;this.canvas?.addEventListener('webglcontextlost',this.forget)
        }
      }
      const target=this.targets[shot.i];
      this.cars(lend);this.people(lend);
      let ready;
      if(native){
        ready=this.gather(renderer,eye);
        renderer.drawRear(this.stage,eye,target)
      }else{
        // No reflections, and the softer of the plain shadows.
        lend(u.highQuality,'value',1);lend(u.rayHeader.value,'x',0);
        // Far walls that the sun only grazes carry fine stripes of their own
        // shadow. In a small picture those turn into waves.
        lend(u.outsideVP,'value',this.sunward.makeTranslation(0,0,-deeper).multiply(u.outsideVP.value));
        if(weather?.waterUniforms)lend(weather.waterUniforms.hasMirror,'value',0);
        renderer.setRenderTarget(target);
        ready=this.gather(renderer,eye);
        // Sending a photograph takes long. The main view does it when it needs one.
        for(const u of this.pictures){
          const {value:t}=u,{image}=t??{};
          if(image&&!image.data&&!image.getContext&&renderer.properties.get(t).__version!==t.version)lend(u,'value',blank)
        }
        renderer.render(this.stage,eye)
      }
      // The first one has to be complete. Later a new piece may be a moment late.
      shot.done||=ready;shot.at.copy(cam.position);
      shot.view.copy(eye.projectionMatrix).multiply(spin.copy(eye.matrixWorldInverse).setPosition(0,0,0));
      this.u[shot.name].value=target.texture
    }catch(error){
      this.failed=true;console.warn('The mirrors show a painted street.',error)
    }finally{
      if(this.stage)this.stage.children=[];
      for(const back of undo.reverse())back();
      renderer.setRenderTarget?.(before)
    }
  }
  // Whatever stands behind the rider. Meshes that were never in view arrive a
  // few at a time, once their shaders are ready, so that no frame gets long.
  gather(renderer,eye){
    const {game,stage,sent}=this,list=stage.children=[],{properties}=renderer;
    const native=!!renderer.drawRear;
    let bytes=0,ready=true,fresh=0;
    const add=o=>{
      if(!o.visible)return;
      if(!o.isMesh){for(const child of o.children)add(child);return}
      if(o.frustumCulled&&!frustum.intersectsObject(o))return;
      if(native){
        if(!eye.layers.test(o.layers)||o===game.weather.sky||o===game.weather.water||o===game.weather.horizon)return;
        const g=o.geometry,a=g.attributes;
        if(!a.position?.count||a.leafOrigin||a.emitter||a.rainSeed||a.flow||a.trail)return;
        // Both eyes use the city's cache. Charge only a genuinely new
        // vertex stream, once, even when the same model appears many times.
        if(!sent.has(g)&&!renderer.resident(g)){
          const size=weigh(g);
          if(bytes&&bytes+size>load){ready=false;return}
          bytes+=size;sent.add(g)
        }
      }else if(!sent.has(o)){
        const materials=[].concat(o.material),programs=()=>materials.map(m=>properties.get(m).currentProgram);
        if(!programs().every(p=>this.met.has(p))){
          ready=false;
          if(programs().includes(undefined)&&fresh++<3)this.prepare(o,renderer,eye);
          for(const p of programs())if(p)this.ask(p);
          return
        }
        let size=weigh(o.geometry);
        for(const m of materials)for(const u of Object.values(m.uniforms??{})){
          const {image,isTexture}=u?.value??{};
          if(!isTexture)continue;
          if(image?.getContext)size+=4*image.width*image.height;else this.pictures.add(u)
        }
        if(bytes&&bytes+size>load){ready=false;return}
        bytes+=size;sent.add(o)
      }
      list.push(o)
    };
    for(const node of game.scene.children){
      if(tiny.test(node.name)||node===game.leaves?.node)continue;
      // The single twigs of a near tree are chosen for the view ahead.
      if(/^t-?\d/.test(node.name)&&!node.isMesh){for(const part of node.children)if(!part.isInstancedMesh)add(part)}
      else add(node)
    }
    return ready
  }
  // The first use of a shader waits for the graphics card. Let that happen
  // between two frames. Browsers complain when a shader goes while they work on
  // it, as with someone who walks away. So it counts as used until it is ready,
  // and one that nobody else needs by then stays for the next mesh like it.
  ask(program){
    const {asked,met}=this,idle=!asked.size;
    if(asked.has(program))return;
    asked.add(program);program.usedTimes++;
    const work=()=>{
      const end=performance.now()+2;
      for(const p of asked){
        // Neither yes nor no from a lost graphics card.
        const ready=p.isReady();if(ready===false)continue;
        if(ready&&this.asked===asked){p.getUniforms();met.add(p)}
        asked.delete(p);if(p.usedTimes>1)p.usedTimes--;
        if(performance.now()>end)break
      }
      if(asked.size)later(work)
    };
    if(idle)later(work)
  }
  // The browser goes on with a new shader in the background.
  prepare(mesh,renderer,eye){
    const lone=this.lone??=new T.Scene();
    lone.children=[mesh];renderer.compile(lone,eye);lone.children=[]
  }
  // Traffic moves cars everywhere and poses only those ahead. Pose the others
  // for this one picture, with the same wheels, lights and shadows.
  cars(lend){
    const {life,world}=this.game,{group,flow,shadows}=life?.traffic??{};
    if(!group?.visible||!flow)return;
    const {position:eye}=this.eye;
    for(const v of flow.units){
      if(v.mesh?.visible){shadows.place(world,v,v.ride.z);continue}
      const d=Math.hypot(v.x-eye.x,v.z-eye.z);
      ball.center.set(v.x,world.altitude(v.x,v.z)+1,v.z);ball.radius=v.bus?7:3;
      const fade=clamp(Math.min(120-d,v.s,v.lane.length-v.s)*.064);
      if(fade<=0||!frustum.intersectsSphere(ball))continue;
      if(!v.mesh||v.detail)life.traffic.model(v,false);
      const hub=v.bus?.491:.331,open=clamp(Math.min(4.86-v.dwell,v.dwell)*1.63);
      v.shape.set(hub,0,0,Number(v.bus));v.ride.set(v.distance/hub,v.braking,fade,open*open*(3-2*open));
      onGrade(world,v);v.mesh.updateMatrixWorld();lend(v.mesh,'visible',true);
      shadows.place(world,v,fade)
    }
    shadows.flush()
  }
  // People who have just gone out of view stay in memory for two seconds. They
  // walk on and fade. Their shader keeps the detail that the main view chose.
  people(lend){
    const {life,time}=this.game;
    for(const [agent,actor] of life?.people?.active??[]){
      const {mesh,u,lastSeen}=actor,age=time-lastSeen;
      if(!mesh.visible){
        if(age<0||age>1.8)continue;
        const step=agent.idle||agent.seated?0:agent.speed*(time-Math.max(lastSeen,actor.walked||0));
        actor.walked=time;
        mesh.position.x+=step*Math.sin(mesh.rotation.y);mesh.position.z+=step*Math.cos(mesh.rotation.y);
        u.alpha.value=Math.min(u.alpha.value,clamp((1.8-age)*3));
        mesh.updateMatrixWorld(true);lend(mesh,'visible',true)
      }
      lend(mesh.material,'onBeforeRender',nothing)
    }
  }
  rest(){
    this.forget();
    if(!this.targets)return;
    for(const target of this.targets)target.dispose();
    this.canvas?.removeEventListener('webglcontextlost',this.forget);
    this.u.rearLeft.value=this.u.rearRight.value=null;
    this.targets=this.stage=this.sent=this.met=this.asked=this.pictures=this.canvas=null
  }
  dispose(){this.rest()}
}
