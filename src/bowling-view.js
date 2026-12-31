import * as T from 'three';
import {materials} from './bowling-materials.js';
import {makeRoom,backgroundPins,pinShape} from './bowling-room.js';
import {RACK,HALF,LENGTH,R,center,sweepTime,clamp,track} from './bowling-sim.js';

const mix=(a,b,t)=>a+(b-a)*t;
function fade(x,lo,hi){
  const t=clamp((x-lo)/(hi-lo));
  return t*t*(3-2*t)
}
function glow(){
  const geometry=new T.PlaneGeometry(1,1);
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      varying float tip;
      void main(){
        tip=instanceColor.r;
        st=uv*2.-1.;
        vec4 p=viewMatrix*modelMatrix*instanceMatrix[3];
        p.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float tip;
      void main(){
        float r=length(st);
        vec3 c=mix(vec3(1.,.984,.88),vec3(.31,.165,.09),smoothstep(.56,.7,r));
        if(tip>.5){
          c=mix(vec3(.73,.07,.15),vec3(1.,.964,.88),smoothstep(.5,.68,r));
          if(tip>1.5)c=vec3(.98,.3,.21);
        }
        gl_FragColor=vec4(c,.96*(1.-smoothstep(.75,1.,r)));
      }`});
  const line=new T.InstancedMesh(geometry,material,26);
  line.frustumCulled=false;line.renderOrder=2;
  line.name='Practice dots';
  return line
}

const temp=new T.Vector3(),matrix=new T.Matrix4(),colour=new T.Color();
const one=new T.Vector3(1,1,1);
const smoothMax=(a,b,k)=>Math.max(a,b)+Math.pow(Math.max(0,k-Math.abs(a-b)),2)*.25/k;

export class BowlingView{
  constructor(game){
    this.game=game;
    const r=this.renderer=game.renderer;
    this.original={
      size:r.getSize(new T.Vector2()),viewport:r.getViewport(new T.Vector4()),
      clip:r.getScissor(new T.Vector4()),scissor:r.getScissorTest(),target:r.getRenderTarget()
    };
    this.camera=new T.PerspectiveCamera(26,1,.04,44);
    this.reflector=this.camera.clone();
    // The reflector borrows the active lens, including its current FOV.
    // Keep WebGPU from regenerating the original 26° projection on first use.
    if(r.backend?.isWebGPUBackend)this.camera.coordinateSystem=this.reflector.coordinateSystem=T.WebGPUCoordinateSystem;
    this.aim=new T.Vector3();
    this.target=new T.WebGLRenderTarget(1,1,{
      generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:true
    });
    this.coats=materials(this.target);
    const m=this.coats,s=this.scene=new T.Scene();
    s.background=new T.Color(.118,.074,.065);
    // The GL canvas encodes its clear color as sRGB. Our direct WebGPU
    // canvas expects display values, while the lane mirror stays linear.
    if(r.backend?.isWebGPUBackend)this.displayClear=s.background.clone().convertLinearToSRGB();
    const {deck,guard,spare}=makeRoom(s,m);
    this.ground=deck;this.guard=guard;this.spare=spare;
    this.neighbors=backgroundPins(s,m.pin);
    this.pins=new T.InstancedMesh(pinShape(26),m.pin,10);
    this.ball=new T.InstancedMesh(new T.SphereGeometry(R,48,32),m.ball,1);
    this.shades=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),m.shade,104);
    this.line=glow();
    this.pins.name='Tenpins';this.ball.name='Delivery';this.shades.name='Contact shadows';
    for(const mesh of [this.pins,this.ball,this.shades,this.line]){
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      s.add(mesh)
    }
    this.viewport=new T.Vector4(0,0,1,1);
    this.width=this.height=1
  }
  resize(el){
    const f=el.getBoundingClientRect();
    const r=this.renderer;
    const w=innerWidth||1,h=innerHeight||1;
    const device=Math.max(1,devicePixelRatio||1);
    const pixels=this.game.software?1150000:this.game.compact?1490000:2620000;
    const scale=Math.min(2.1,Math.max(this.game.software?1:1.4,device),Math.sqrt(pixels/w/h));
    const W=Math.round(w*scale),H=Math.round(h*scale);
    const old=r.getSize(new T.Vector2());
    if(old.x!==W||old.y!==H)r.setSize(W,H,false);
    this.width=Math.max(f.width,1);this.height=Math.max(f.height,1);
    this.rect=f;
    const height=Math.max(1,Math.round(f.height*scale)),y=Math.round((h-f.bottom)*scale);
    this.viewport.set(Math.round(f.left*scale),r.backend?.isWebGPUBackend?H-y-height:y,
      Math.max(1,Math.round(f.width*scale)),height);
    this.camera.aspect=this.width/this.height;
    const ratio=this.game.software?.46:this.game.compact?.54:.66;
    this.readyPins=null;
    this.target.setSize(Math.max(1,Math.round(this.viewport.z*ratio)),Math.max(1,Math.round(this.viewport.w*ratio)))
  }
  pose(sim,reduced){
    const cam=this.camera;
    const thin=clamp((1.57-cam.aspect)*1.21);
    const distance=mix(2.88,2.89,thin);
    const release=LENGTH+distance;
    const t=sim.phase==='sweep'?sim.time/sweepTime:0;
    const back=sim.phase==='ready'?1:sim.card.finished?0:fade(t,.55,1);
    const lock=3.08+thin*.54;
    const advance=sim.phase==='rolling'?sim.ball.p.z+distance:0;
    const travel=sim.phase==='ready'?release:smoothMax(advance,lock,2.15);
    const base=reduced?back===1?release:sim.ball.p.z>8?release:lock:mix(travel,release,back);
    // Widen from the same sight line, then ease into the ordinary
    // follow camera. Both modes use the same ray for aiming.
    const wide=this.wide?fade(base,10.6,release):0;
    const z=base+3.69*wide;
    const close=1-fade(z,lock,lock+6);
    const follow=sim.phase==='rolling'?sim.ball.p.x:.115;
    const x=mix(.094+.32*(follow-.115),-.106,close)+.206*wide;
    const y=mix(mix(.959,.946,thin),.746,close)+.142*wide;
    const down=mix(mix(5.45,6.54,thin),mix(8.18,7.36,thin),close);
    const laneFov=mix(mix(29.8,29.1,thin),mix(25.2,30.3,thin),close);
    cam.fov=mix(laneFov,41+12*thin,wide);
    if(cam.aspect<.61)cam.fov=Math.min(43+14*wide,cam.fov*.61/cam.aspect);
    cam.position.set(x,y,z);
    this.aim.set(0,y-Math.tan(down*Math.PI/180)*z,0);
    cam.lookAt(this.aim);cam.updateProjectionMatrix();cam.updateMatrixWorld();
    this.neighbors(cam);
    this.spare.visible=z>21.65
  }
  // Tap near the rack for a direct sight line. A tap lower on the
  // lane maps to the same board at the delivery's point of arrival.
  pick(x,y){
    const f=this.rect;
    temp.set((x-f.left)/f.width*2-1,1-(y-f.top)/f.height*2,.5)
      .unproject(this.camera).sub(this.camera.position).normalize();
    const p=this.camera.position;
    const scale=Math.min(-p.y/Math.min(-.0001,temp.y),-p.z/temp.z);
    return clamp(p.x+temp.x*scale,-.78,.78)
  }
  path(shot){
    const line=this.line;
    // Distribute the sight dots uniformly down the screen. Linear
    // spacing in metres collapses into a thin line near the far pins.
    const {camera,height}=this,d=camera.position.z;
    const start=d-LENGTH+2.8,end=d-.38;
    const metresPerPixel=2*Math.tan(camera.fov*Math.PI/360)/height;
    const span=camera.position.y*(1/start-1/end)/metresPerPixel;
    const steps=clamp(Math.floor(span/10.5),4,25);
    line.count=0;
    for(let i=0;i<=steps;i++){
      const u=i/steps,last=i===steps;
      const depth=1/mix(1/start,1/end,u),z=d-depth;
      const x=track(shot,1-z/LENGTH);
      const size=(last?10.5:6.6-u*1.6)*metresPerPixel*depth;
      matrix.makeScale(size,1,1).setPosition(x,size*.55,z);
      line.setMatrixAt(i,matrix);
      line.setColorAt(i,colour.setRGB(Math.abs(x)>HALF?2:last?1:0,0,0));
      line.count++
    }
    line.instanceMatrix.needsUpdate=line.instanceColor.needsUpdate=true
  }
  shadow(x,z,w,d,a){
    if(z<-.96||Math.abs(x)>.57)return;
    const i=this.shades.count++;
    matrix.makeScale(w,1,d).setPosition(x,.0007,z);
    this.shades.setMatrixAt(i,matrix);
    this.shades.setColorAt(i,colour.setRGB(a,0,0))
  }
  objects(sim,shot){
    const {guard,pins,ball,shades}=this;
    if(sim.card!==this.projectedCard||sim.result!==this.projectedResult){
      this.projectedCard=sim.card;this.projectedResult=sim.result;
      this.coats.room.uniforms.score.value=sim.card.total(sim.turn)
    }
    const reset=sim.phase==='sweep'||sim.finished;
    const t=reset?clamp(sim.time/sweepTime):0;
    const down=fade(t,.012,.16)*(1-fade(t,.57,.7));
    const push=fade(t,.25,.56)*(1-fade(t,.75,.95));
    const lift=fade(t,.138,.26)*(1-fade(t,.65,.91));
    guard.position.set(0,.648-.58*down,.514-1.757*push);
    pins.count=shades.count=0;
    const fresh=reset&&sim.result.fresh;
    for(const p of sim.pins){
      const {id}=p,home=RACK[id];
      if(fresh&&t>.57&&!sim.finished){
        temp.set(home.x,center+lift*.292,home.z);
        matrix.makeTranslation(temp.x,temp.y,temp.z)
      }else{
        if(!p.live||reset&&p.out&&t>.57)continue;
        temp.copy(p.p);
        if(reset&&p.out){
          temp.z=Math.min(temp.z,guard.position.z-.095);
          temp.y-=.23*(1-fade(temp.z,-1.2,-.89))
        }else if(reset)temp.y+=lift*.292;
        matrix.compose(temp,p.q,one)
      }
      pins.setMatrixAt(pins.count++,matrix);
      if(temp.y>.238||temp.y<.023)continue;
      const a=1.-fade(temp.y,.146,.235);
      this.shadow(temp.x,temp.z,.31,.43,a*.38);
      this.shadow(temp.x,temp.z,.126,.135,a*.83);
      if(!fresh&&p.up.y<.72){
        this.shadow(temp.x+p.up.x*.154,temp.z+p.up.z*.154,.24,.26,.54)
      }
    }
    pins.instanceMatrix.needsUpdate=true;
    ball.visible=sim.ball.live&&!reset;
    if(ball.visible){
      const p=sim.ball.p;
      matrix.compose(p,sim.ball.q,one);
      ball.setMatrixAt(0,matrix);
      ball.setColorAt(0,colour.setHex(sim.turn?0x146b9f:0xcf1131).convertLinearToSRGB());
      ball.instanceMatrix.needsUpdate=ball.instanceColor.needsUpdate=true;
      this.shadow(p.x,p.z,.51,.62,.47);
      this.shadow(p.x,p.z,.236,.271,.9)
    }
    shades.visible=shades.count>0;
    if(shades.visible)shades.instanceMatrix.needsUpdate=shades.instanceColor.needsUpdate=true;
    this.line.visible=sim.phase==='ready';
    if(this.line.visible)this.path(shot)
  }
  draw(reflect=true){
    const {renderer:r,camera:c,reflector:m,coats,scene,ground,shades,line}=this;
    const lineOn=line.visible,shadeOn=shades.visible;
    // Mirror only geometry above the lacquer. Projecting from the
    // reflected camera gives the ball and pins accurate moving reflections.
    m.position.copy(c.position);m.position.y*=-1;
    temp.copy(this.aim);temp.y*=-1;
    m.lookAt(temp);m.projectionMatrix.copy(c.projectionMatrix);
    m.projectionMatrixInverse.copy(c.projectionMatrixInverse);m.updateMatrixWorld();
    coats.mirrorProjection.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse);
    const auto=r.autoClear,background=scene.background;
    r.info.reset();
    try{
      r.autoClear=true;
      if(reflect){
        ground.visible=shades.visible=line.visible=false;
        coats.mirrored.value=1;
        r.setRenderTarget(this.target);r.render(scene,m)
      }
      r.setRenderTarget(null);r.setScissorTest(false);
      r.setViewport(this.viewport);
      ground.visible=true;line.visible=lineOn;shades.visible=shadeOn;
      coats.mirrored.value=0;
      if(this.displayClear)scene.background=this.displayClear;
      r.render(scene,c)
    }finally{
      scene.background=background;
      ground.visible=true;line.visible=lineOn;shades.visible=shadeOn;coats.mirrored.value=0;
      r.autoClear=auto;r.setRenderTarget(null)
    }
  }
  render(sim,shot,reduced=false){
    this.pose(sim,reduced);this.objects(sim,shot);
    // The dots sit above the boards. Dragging them alone does not
    // move the camera or anything that appears in the mirror.
    const rack=sim.phase==='ready'?(sim.result||sim.card):null;
    this.draw(!rack||rack!==this.readyPins);
    this.readyPins=rack
  }
  dispose(){
    const r=this.renderer,old=this.original;
    this.scene.traverse(o=>{
      if(!o.isMesh)return;
      if(o.isInstancedMesh)o.dispose();
      o.geometry.dispose()
    });
    this.line.material.dispose();this.coats.dispose();this.target.dispose();
    r.setSize(old.size.x,old.size.y,false);
    r.setViewport(old.viewport);r.setScissor(old.clip);r.setScissorTest(old.scissor);
    r.setRenderTarget(old.target);
    this.game.optics?.temporal?.reset();this.game.optics?.rays?.reset();
    this.game.force=true
  }
}
