import * as T from 'three';
import {Kit} from './bags-art.js';
import {aim,BOARD,COURT,clamp,top} from './bags-sim.js';

const {sin,cos,front}=BOARD;
const eye=1.02,distance=5.42,field=.372;
const viewAngle=2*Math.atan(field)*180/Math.PI;
const yaw=COURT.yaw*Math.PI/180;
const turn=new T.Quaternion().setFromEuler(new T.Euler(COURT.tilt,-yaw,COURT.bank,'YXZ'));
const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
const mix=(a,b,k)=>a+(b-a)*k;

function backdropMaterial(plate){
  return new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{image:{value:plate},windowRect:{value:new T.Vector4()},pixel:{value:new T.Vector2()}},
    vertexShader:`
      varying vec2 q;
      uniform vec4 windowRect;
      void main(){
        q=windowRect.xy+uv*windowRect.zw;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D image;
      uniform vec2 pixel;
      varying vec2 q;
      void main(){
        // Gentle defocus on the far shoreline. Keep grass and
        // autumn leaves sharp around the landing zone.
        vec2 a=pixel*(.51+.87*smoothstep(.274,.489,q.y));
        vec3 s=texture2D(image,q).rgb*.30;
        s+=.175*(texture2D(image,q+a*vec2(.87,.41)).rgb+texture2D(image,q-a*vec2(.87,.41)).rgb+
          texture2D(image,q+a*vec2(.41,-.87)).rgb+texture2D(image,q-a*vec2(.41,-.87)).rgb);
        gl_FragColor=vec4(s,1.);
      }`
  })
}
function backdrop(plate){
  const m=new T.Mesh(new T.PlaneGeometry(2,2),backdropMaterial(plate));
  m.frustumCulled=false;m.renderOrder=-100;
  return m
}

// Both views pivot about one lens centre. Render the lakefront once
// per size, then crop the same rays as the live target camera. No second
// canvas, second GL context or per-toss rerendering of the whole campus.
export class BagsView{
  constructor(game){
    this.game=game;
    this.renderer=game.renderer;
    this.original=this.renderer.getSize(new T.Vector2());
    this.scene=new T.Scene();
    this.cam=new T.PerspectiveCamera(viewAngle,1,.05,21);
    if(this.renderer.backend?.isWebGPUBackend)this.cam.coordinateSystem=T.WebGPUCoordinateSystem;
    this.cam.position.set(0,eye,distance);
    this.cam.updateMatrixWorld();
    const world=new T.Matrix4().makeRotationFromQuaternion(turn).setPosition(COURT.x,COURT.y,COURT.z);
    const light=game.light.u;
    const shadow=light?.shadows?.value&&{
      campusDepth:light.shadows,courtVP:{value:light.sunVP.value.clone().multiply(world)}
    };
    this.kit=new Kit(this.scene,game.light.sun.clone().applyQuaternion(turn.clone().invert()),shadow);
    this.plate=new T.FramebufferTexture();
    this.back=backdrop(this.plate);
    this.scene.add(this.back);
    // Never photograph the walk-up display under a live throw.
    game.bagsCourt?.suspend(true)
  }
  resize(panel,footer){
    const {game,renderer}=this;
    const w=innerWidth||1,h=innerHeight||1;
    const top=panel.getBoundingClientRect().bottom/h,bottom=footer.getBoundingClientRect().top/h;
    this.aspect=w/h;
    this.focus=clamp(mix(top,bottom,.617),.426,.612);
    this.ceiling=top+.043;this.floor=bottom-.046;
    const room=Math.max(.26,bottom-top);
    this.normal=Math.min(.267,Math.max(.128,.078/this.aspect,.06/room));
    this.close=Math.min(this.normal,Math.max(.088,.063/this.aspect,.055/room));
    if(w===this.width&&h===this.height)return;
    this.width=w;this.height=h;
    const cap=game.compact?1320000:game.software?1540000:2260000;
    const scale=Math.min(Math.max(1.33,devicePixelRatio||1),2.5,Math.sqrt(cap/(w*h)));
    const W=Math.round(w*scale),H=Math.round(h*scale);
    renderer.setSize(W,H,false);
    const cam=new T.PerspectiveCamera(viewAngle,this.aspect,.065,game.camera.far);
    cam.position.copy(this.cam.position).applyQuaternion(turn);
    cam.position.add(new T.Vector3(COURT.x,COURT.y,COURT.z));
    cam.quaternion.copy(turn);cam.updateMatrixWorld();
    const {scene,optics,time,q}=game;
    this.plate.dispose();
    this.plate=new T.FramebufferTexture(W,H);
    // Runtime's opaque WebGL2 back buffer is RGB. WebGL rejects copying
    // from this framebuffer to the four-channel default on some drivers.
    if(!renderer.backend?.isWebGPUBackend){this.plate.format=T.RGBFormat;this.plate.internalFormat='RGB8'}
    this.plate.minFilter=this.plate.magFilter=T.LinearFilter;
    if(renderer.backend?.isWebGPUBackend){
      // The adapter caches translated materials. A resized canvas owns a
      // new plate, so retire its old bindings with the old material.
      const old=this.back.material;
      this.back.material=backdropMaterial(this.plate);
      old.dispose()
    }
    const u=this.back.material.uniforms;
    u.image.value=this.plate;u.pixel.value.set(1/W,1/H);
    optics.temporal.reset();optics.rays.reset();
    try{
      game.landscape.view.render(game.landscape.cells,cam,q>0);
      game.weather.reflect(renderer,scene,cam,time,q,true);
      optics.render(scene,cam,time,q);
      if(renderer.backend?.isWebGPUBackend){
        // The compute presenter writes the swap chain directly. There is no
        // active Three render pass for copyFramebufferToTexture here.
        renderer.initTexture(this.plate);
        const {device}=renderer.backend,encoder=device.createCommandEncoder();
        encoder.copyTextureToTexture({texture:renderer.getContext().getCurrentTexture()},
          {texture:renderer.backend.get(this.plate).texture},[W,H]);
        device.queue.submit([encoder.finish()])
      }else renderer.copyFramebufferToTexture(this.plate)
    }finally{
      renderer.setRenderTarget(null);
      optics.temporal.reset();optics.rays.reset();
      game.force=true
    }
  }
  // The calm-air reticle represents the intended resting place. Picking
  // intersects the actual inclined plywood plane, including on a phone.
  pick(x,y,loft){
    const u=this.cx+(2*x/this.width-1)*this.half*this.aspect;
    const v=this.cy+(1-2*y/this.height)*this.half;
    const range=(eye-front+distance*sin/cos)/(sin/cos-Math.min(.115,v));
    return aim(u*range,(range-distance)/cos,loft)
  }
  project(x,p,y=top(p)){
    const w=distance+p*cos;
    return {x:(.5+(x/w-this.cx)/(2*this.half*this.aspect))*this.width,
      y:(.5-((y-eye)/w-this.cy)/(2*this.half))*this.height}
  }
  render(sim,after,reduce){
    const {cam,aspect,normal,close}=this;
    const b=sim.bags.at(-1),smooth=b&&!reduce;
    let lift=0,zoom=0,follow=0;
    if(smooth){
      const k=b.time/b.t;
      lift=ease(k/.198)*(1-ease((k-.407)/.551));
      zoom=ease((k-.736)/.54)*(1-ease((after-.37)/.53));
      follow=lift*(b.side?-1:1)*.082*(1-ease(k/.642))
    }
    const max=b?.loft?.224:.211;
    this.half=mix(mix(normal,close,zoom),Math.max(normal,max),lift);
    const cy=mix(-.138+2*normal*(this.focus-.5),-.139+2*close*(this.focus-.547),zoom);
    const reach=Math.max(0,field-this.half);
    let center=mix(cy,b?.loft?.121:.038,lift);
    if(smooth&&b.phase==='air'){
      // A short landscape display leaves less space below the horizon.
      // Ease the descending bag clear of the throw controls.
      const d=distance+b.p*cos,u=b.x/d,v=(b.y-eye)/d;
      const lock=ease((b.time-.06)/.12);
      const gap=.816*this.half*aspect;
      follow=mix(follow,clamp(follow,u-gap,u+gap),lock);
      center=mix(center,clamp(center,v+(this.ceiling-.5)*2*this.half,v+(this.floor-.5)*2*this.half),lock)
    }
    this.cx=clamp(follow,-reach*aspect,reach*aspect);
    this.cy=clamp(center,-reach,reach);
    cam.aspect=aspect;
    cam.fov=2*Math.atan(this.half)*180/Math.PI;
    cam.updateProjectionMatrix();
    const e=cam.projectionMatrix.elements;
    e[8]=this.cx/(this.half*aspect);e[9]=this.cy/this.half;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const crop=this.half/field;
    this.back.material.uniforms.windowRect.value.set(
      (.5-.5*crop)+this.cx/(2*field*aspect),(.5-.5*crop)+this.cy/(2*field),crop,crop);
    this.kit.update(sim.bags);
    this.renderer.info.reset();
    this.renderer.render(this.scene,cam)
  }
  dispose(){
    this.scene.traverse(o=>{
      if(!o.isMesh)return;
      o.geometry.dispose();o.material.dispose()
    });
    this.plate.dispose();
    this.renderer.setSize(this.original.x,this.original.y,false);
    this.game.bagsCourt?.suspend(false);
    this.game.optics.temporal.reset();this.game.optics.rays.reset();
    this.game.force=true
  }
}
