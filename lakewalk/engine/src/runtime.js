import {createSpray} from './hagenah-water.js';
import {MobileBudget} from './mobile-budget.js';
import {advanceClimate} from './climate.js';
import {ReflectionProbe} from './reflection-probe.js';
import {LampAtlas} from './lamp-shadows.js';
import {updateLampGI} from './lamp-gi.js';
import * as T from 'three';
import {readCampus,unpack,clamp} from './geo.js';
import {loadPalette,loadDetails,Light,getImage} from './light.js';
import {plantMaterials,plantDetails,Drift} from './foliage.js';
import {loadCrowns} from './treeline.js';
import textureURL from './texture-worker.js?worker&url';
import {exposureAt} from './irradiance.js';
import {updateWind} from './wind.js';
import {updateParticles} from './particles.js';
import {updateClockHUD} from './clock-hud.js';
import {updateAtmosphere} from './atmosphere.js';
import {Weather} from './weather.js';
import {breathe,prepareScenery} from './scenery-build.js';
import {WorldStream} from './stream.js';
import {prepareFacades} from './landmark-surfaces.js';
import {DistrictQueue} from './district-client.js';
import districtURL from './district-worker.js?worker&url';
import {Terrace} from './terrace.js';
import {Lake} from './lake.js';
import {Wildlife} from './wildlife.js';
import {drive} from './ramp.js';
import {Woodland,woodlandAssets} from './woodland.js';
import {Landscape} from './landscape.js';
import {Roadside} from './roadside.js';
import {ParkBridge} from './park-bridge.js';
import {Wayfinding} from './wayfinding.js';
import {loadVisitors} from './visitor-library.js';
import {CampusLife} from './life.js';
import {RayWorld} from './ray-world.js';
import {Optics} from './optics.js';
import {Bicycle} from './bicycle.js';
import {Recumbent} from './recumbent.js';
import {Kayak} from './kayak.js';
import {isAfloat} from './sailing-rules.js';
import {updateSailing} from './sailing-scene.js';
import {SailingBoat} from './sailing-boat.js';
import {Player} from './player.js';
import {FrameGate} from './frame-gate.js';

const phone=matchMedia('(pointer:coarse)').matches;
const label=gl=>{
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  return debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'';
};
function softwareRasterizer(){
  // A tiny context can identify a software GPU before committing the game
  // canvas to full-screen multisampling for the entire visit.
  const probe=document.createElement('canvas');
  probe.width=probe.height=1;
  const gl=probe.getContext('webgl2');
  if(!gl)return false;
  const soft=/swiftshader|llvmpipe|software rasterizer/i.test(label(gl));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return soft
}
export class Runtime{
  constructor(canvas,state,settings,audio,toast,native){
    Object.assign(this,{canvas,state,settings,audio,toast});
    this.native=native;
    if(native){
      this.renderer=native;this.frames=native.gate;
      this.software=!!native.adapter?.isFallbackAdapter;
      this.maxWidth=this.maxHeight=native.capabilities.maxTextureSize
    }else{
      this.software=softwareRasterizer();
      this.gpuRequested=new URLSearchParams(location.search).get('renderer')==='hybrid'&&!!navigator.gpu;
      const ctx=canvas.getContext('webgl2',{antialias:false,powerPreference:'high-performance',
        alpha:this.gpuRequested,premultipliedAlpha:!this.gpuRequested});
      if(!ctx)throw new Error('This browser needs WebGL 2. Try enabling hardware acceleration or using a current version of Chrome, Firefox, Edge or Safari.');
      this.software=this.software||/swiftshader|llvmpipe|software rasterizer/i.test(label(ctx));
      this.frames=this.software?new FrameGate(ctx):null;
      const viewport=ctx.getParameter(ctx.MAX_VIEWPORT_DIMS);
      const maxEdge=Math.min(ctx.getParameter(ctx.MAX_RENDERBUFFER_SIZE),ctx.getParameter(ctx.MAX_TEXTURE_SIZE));
      this.maxWidth=Math.min(maxEdge,viewport[0]);
      this.maxHeight=Math.min(maxEdge,viewport[1]);
      this.renderer=new T.WebGLRenderer({canvas,context:ctx,premultipliedAlpha:!this.gpuRequested});
      this.renderer.info.autoReset=false;
    }
    this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(64,innerWidth/innerHeight,.065,11200);
    this.scale=1;this.time=12;this.frame=0;this.average=0;this.handling=0;
    this.q=this.quality();
  }
  async prepare(inside=false){
    try{return await this.initialize(inside)}
    catch(error){
      // A network error can arrive before or after geometry creation.
      // Do not leave a worker waiting for a scene that will never open.
      this.cancelled=true;
      this.releaseDistricts();
      throw error
    }
  }
  releaseDistricts(){
    this.districts?.fallback();
    this.districts=null;this.lakeData=null
  }
  async initialize(inside){
    // Keep WebKit and low-memory phones below their texture budget even
    // when deviceMemory is unavailable. Larger hardware uses full atlases.
    const ram=navigator.deviceMemory||4;
    const compact=this.compact=phone||(ram<=2&&this.q===0);
    this.lampAtlas=new LampAtlas(compact);
    this.probe=new ReflectionProbe(compact);
    this.highClose=compact&&this.q===2&&ram>=4;
    const afternoon=!!this.settings.afternoon;
    const params=new URLSearchParams(location.search);
    this.textureWorker=params.get('textures')==='sync'?null:textureURL;
    const threaded=typeof Worker!=='undefined'&&ram>=3&&params.get('stream')!=='sync';
    // While the texture worker is decoding, the main thread can already
    // build the campus. No material is drawn until both are complete.
    const geometry=Promise.all([readCampus(),unpack(afternoon?'afternoon':'light')])
      .then(([world,bounce])=>this.build(world,bounce,afternoon,threaded,inside));
    const [,palette,visitors,crowns,outside]=await Promise.all([
      geometry,loadPalette(compact,afternoon,this.textureWorker,inside&&!this.native,this.highClose),
      loadVisitors(compact),getImage(afternoon?'treeline-late':'treeline',compact),
      inside?null:this.outdoorAssets()
    ]);
    const {light}=this;
    if(this.software)palette.anisotropy=2;
    light.install(palette);
    light.visitors=visitors;
    light.crowns=loadCrowns(light,crowns);
    if(outside)await this.finishOutside(outside);
    if(this.world.summerPiers!==!!this.settings.summerPiers)this.setPiers(this.settings.summerPiers);
    if(this.native)await this.native.prepare(this);
    this.ready=true;
    return this
  }
  async build(world,bounce,afternoon,threaded,inside){
    this.world=world;this.audio.world=world;world.texturedShore=true;
    if(this.settings.summerPiers)world.setPiers(true);
    await breathe();
    const light=this.light=new Light(this.renderer,null,this.q,world,bounce,{compact:this.compact,afternoon});
    light.software=this.software;
    plantMaterials(light);
    this.spray=createSpray(this.scene,light);
    this.rays=new RayWorld(this);
    if(this.native)this.rays.failed=true;
    this.optics=this.native?.optics??new Optics(this.renderer,light.sun,this.software,this.compact,light);
    if(!this.native&&this.compact&&!this.software&&!new URLSearchParams(location.search).has('scale'))
      this.mobileBudget=new MobileBudget();
    this.optics.game=this;
    if(this.gpuRequested){
      try{
        const {connectGPU}=await import('./webgpu-game.js');
        this.optics.gpu=await connectGPU(this.optics)
      }catch(e){console.warn('Using WebGL 2',e)}
    }
    await breathe();
    this.threaded=threaded;
    if(!inside){
      if(threaded)this.prepareLake(true);
      else this.weather=new Weather(this.scene,world,light);
      await breathe()
    }
    this.terrace=await prepareScenery(Terrace,this.scene,world,light);
    drive(this.scene,world,light);
    await breathe();
    // Piers, seated guests and street furniture are also used in the
    // indoor lake views, map routes and multiplayer meeting points.
    this.lake=await prepareScenery(Lake,this.scene,world,light);
    world.moorings=this.lake.moored;
    world.sailFleet=this.lake.fleet;
    await breathe();
    if(!inside)this.wildlife=new Wildlife(this.scene,world,light);
    this.life=new CampusLife(this.scene,world,light);
    this.player=new Player(world,this.state,this.audio,this.toast);
    await breathe();
    this.signs=new Wayfinding(this.scene,world,light);
    this.roads=new Roadside(this.scene,world,light);
    this.bridge=new ParkBridge(this.scene,world,light);
    if(!inside)await this.vehicles()
  }
  async vehicles(){
    const {light}=this;
    await breathe();
    this.bike=new Bicycle(light);
    await breathe();
    this.recumbent=new Recumbent(light);
    this.kayak=new Kayak(light);
    this.optics.reflections.boat=this.kayak
  }
  prepareLake(predict=false){
    if(this.cancelled||!this.threaded||this.districts)return;
    // Reuse the streaming worker while the main thread builds the piers,
    // Terrace and vehicles. Indoor links wait until the first exit.
    const queue=this.districts=new DistrictQueue(this.world,districtURL);
    const arrival=predict&&!isAfloat(this.state.mode)?this.state:null;
    this.lakeData=queue.prepareLake(this.world,this.compact,arrival)
  }
  outdoorAssets(){
    return Promise.all([getImage('woods',this.compact),woodlandAssets(this.compact)])
  }
  async finishOutside([woods,florets]){
    const {world,light,scene}=this;
    if(this.software)florets.texture.anisotropy=1;
    plantDetails(light,woods);
    await breathe();
    this.weather??=new Weather(scene,world,light,await this.lakeData);
    this.lakeData=null;
    this.wildlife??=new Wildlife(scene,world,light);
    if(!this.kayak)await this.vehicles();
    this.leaves=new Drift(scene,world,light);
    this.landscape=new Landscape(scene,world,light);
    this.woodland=new Woodland(scene,world,light,florets);
    await breathe();
    if(!this.native)await prepareFacades(light,world,this.camera);
    this.stream=new WorldStream(scene,world,light,this.q,this.districts);
    this.outdoors=true
  }
  async prepareOutside(){
    if(this.outdoors)return;
    if(this.opening)return this.opening;
    this.prepareLake();
    this.opening=Promise.all([this.outdoorAssets(),this.native?this.light.u.palette.value.userData:loadDetails(this.compact,this.textureWorker,this.highClose)])
      .then(([plants,details])=>{
        this.light.surfaces(details);
        return this.finishOutside(plants)
      });
    try{await this.opening}
    catch(error){
      this.releaseDistricts();
      throw error
    }finally{this.opening=null}
  }
  createFriendBoat(visitor){
    return new SailingBoat(this.scene,this.light,{remote:true,visitor})
  }
  async setAfternoon(enabled){
    await this.light.setAfternoon(!!enabled);
    this.optics.temporal.reset();this.optics.rays.reset();
    this.force=true
  }
  setPiers(show){
    if(!!show===this.world.summerPiers)return;
    this.fishing?.stow();
    const {x,z}=this.state;
    this.rays.invalidate();
    this.lake.dispose?.();
    this.world.setPiers(show);
    this.lake=new Lake(this.scene,this.world,this.light);
    this.world.moorings=this.lake.moored;
    this.world.sailFleet=this.lake.fleet;
    this.optics.temporal.reset();this.optics.rays.reset();
    if(this.ready&&isAfloat(this.state.mode)){
      this.player.launchWater(true)
    }else if(!this.interior&&this.ready&&this.world.floor(x,z)<.14){
      this.player.relocate({x:49.2,z:6.67,yaw:330,pitch:-12})
    }
    this.force=true
  }
  quality(){
    return this.settings.quality==='auto'?(phone||this.software?0:1):Number(this.settings.quality)
  }
  apply(){
    this.scale=1;this.average=0;this.frame=0;
    const q=this.quality();
    if(q!==this.q){
      this.stream?.setQuality(q);
      this.rays.invalidate();
      this.light.setQuality(q);this.q=q;this.force=true
    }
  }
  relocate(p){
    this.fishing?.stow();
    this.apply();this.player.relocate(p);this.optics.temporal.reset();this.optics.rays.reset();
    this.bike.raising=this.state.mode==='bike'?1:0;
    this.recumbent.raising=this.state.mode==='recumbent'?1:0;
    this.kayak.raising=this.state.mode==='kayak'?1:0;
    this.handling=0
  }
  place(p){
    this.relocate(p);
    this.render(0,{force:true})
  }
  async arrive(p,progress){
    if(!this.outdoors)await this.prepareOutside();
    this.relocate(p);
    this.size(0,false,false,true);
    this.player.camera(this.camera,this.settings.reduce);
    await this.stream.prime(this.state.x,this.state.z,this.camera,progress);
    this.render(0,{force:true,primed:true});
    this.frames?.submit()
  }
  // Adjust pixel count under load while keeping the interface at native resolution.
  size(dt,photo,save,force){
    const w=innerWidth||1,h=innerHeight||1,auto=this.settings.quality==='auto';
    if(auto&&this.frame>4&&!force&&!save&&dt>0&&dt<.2){
      this.average=this.average*.91+dt*.09;
      if(this.frame%32===0&&!this.software){
        if(this.average>.031)this.scale=Math.max(.61,this.scale-.105);
        else if(this.average<.019)this.scale=Math.min(1,this.scale+.047);
      }
    }
    // High and Balanced track the physical viewport, including fractional display
    // scales, orientation changes and external displays. Only explicit
    // lower quality modes opt into a reduced internal resolution.
    let k=devicePixelRatio||1;
    if(auto||this.q===0){
      let pixels=this.q===0?1.12e6:2.44e6,density=this.q===0?1:1.52;
      if(auto&&this.software){
        pixels=this.handling>0&&!photo?440000:1.62e6;
        density=1
      }else if(auto&&phone){pixels=1e6;density=1.8}
      k=Math.min(k,density,Math.sqrt(pixels/(w*h)))*(auto&&!photo?this.scale:1)
    }
    if(save)k=Math.max(k,Math.min(3,2560/Math.max(w,h),Math.sqrt((this.compact?2.23e6:4.2e6)/(w*h))));
    k=Math.min(k,this.maxWidth/w,this.maxHeight/h);
    const W=Math.max(1,Math.round(w*k)),H=Math.max(1,Math.round(h*k));
    if(this.canvas.width!==W||this.canvas.height!==H){
      this.renderer.setSize(W,H,false);
      this.camera.aspect=w/h;
    }
  }
  render(dt,{force=false,photo=false,save=false,zoom=1,primed=false,moveLens=false,settle=false}={}){
    const {x,z}=this.state,{camera,scene,renderer,player,light,q}=this;
    force=force||this.force||save;this.force=false;
    this.time+=dt;this.frame++;
    this.handling=player.speed>.12||player.keys.size?.72:Math.max(0,this.handling-dt);
    if(this.mobileBudget&&!photo&&!save&&!this.interior){
      const adaptive=q>0&&this.settings.quality!=='auto';
      this.optics.primaryScale=adaptive?this.mobileBudget.sample(force?0:dt):.8
    }
    this.size(dt,photo,save,force);
    // On touch hardware, retain fine twigs and sunlit rigging at the
    // Auto resolution budget. Performance remains the low-memory option.
    this.optics.lens=photo?this.focus:null;
    this.optics.capturing=save;this.optics.photo=photo;
    this.optics.autoAA=q===0&&!this.software&&this.settings.quality==='auto';
    renderer.info.reset();
    player.camera(camera,this.settings.reduce||photo,zoom);
    if(this.interior){
      this.interior.tick?.(this.time,dt,camera);
      this.interior.people?.tick(this.time,dt,camera,q);
      light.u.time.value=this.time;
      if(this.friends?.room)this.friends.frame(camera,dt,this.time,q,photo);
      this.optics.gpu?.hide();
      if(this.native){
        renderer.begin();renderer.render(this.interior.scene,camera)
      }else this.optics.renderInterior(this.interior.scene,camera,q);
      this.snack?.render(renderer,camera,dt,{photo,save,indoor:true,seated:!!player.chair,visible:true});
      this.native?.finish();
      return
    }
    const meter=this.optics.u.exposure,target=exposureAt(light,camera.position)*(light.afternoon?1.061:1.);
    const settling=target>meter.value?1.304:2.897;
    meter.value+=((force&&!save)?1:1-Math.exp(-dt*settling))*(target-meter.value);
    this.leaves.update(x,z,this.settings.reduce);
    light.u.time.value=this.time;
    const lighting=[this.settings.clock,this.settings.hour,this.settings.clockOffset,this.settings.lampGI,this.settings.bloom].join('/');
    if(this.lighting!==lighting){
      this.weather.lastMirror=-Infinity;
      this.optics.temporal.reset();this.optics.rays.reset();this.lighting=lighting
    }
    const climate=advanceClimate(this,dt);
    this.weatherTime=(this.weatherTime??this.time-dt)+dt*climate.wind;
    if(player.sail)player.sail.windScale=climate.wind;
    updateWind(this);
    updateAtmosphere(this);
    updateClockHUD(this,light.u.dayHour.value);
    updateParticles(this,dt);
    this.spray(camera,this.time,this.canvas.height*this.optics.primaryScale,this.settings.reduce);
    this.audio.windSpeed=this.wind.speed;
    this.audio.windFrom=this.wind.from;
    this.audio.climate=climate;
    this.audio.hour=light.u.dayHour.value;
    this.audio.night=light.u.twilight.value;
    updateLampGI(this);
    this.optics.bloomEnabled=this.settings.bloom;
    const tables=this.terrace.update(x,z);
    const street=this.life.update(camera,this.time,dt,q);
    this.lake.update(this.time,camera);
    this.wildlife.update(camera,this.time,dt,q);
    const planted=this.landscape.update(x,z,q,force);
    this.woodland.update(x,z,q,force);
    const signs=this.signs.update(x,z,q);
    const curbs=this.roads.update(x,z,q);
    const bridge=this.bridge.update(x,z,q);
    const changed=this.stream.step(x,z,settle||(force&&!primed),camera,dt);
    // Sailing uses the world camera. Never draw an outgoing cockpit
    // overlay across the dinghy, even on an immediate B-key switch.
    if(this.state.mode==='sail')this.kayak.raising=this.recumbent.raising=this.bike.raising=0;
    const showBoat=this.kayak.preparePose(camera,player,dt,photo,this.settings.reduce);
    if(showBoat)this.fishing?.paddle(this.kayak);
    this.weather.wake.update(this.kayak,this.time,this.settings.reduce);
    updateSailing(this,this.settings.reduce||photo);
    if(this.friends?.room)this.friends.frame(camera,dt,this.time,q,photo);
    if(this.native){
      renderer.begin();
      light.updateShadow(scene,camera.position,force||changed||tables||street||planted||signs||curbs||bridge);
      this.lampAtlas.update(light,scene,this.time)
    }else{
      this.rays.update();
      this.optics.rayBudget.update(camera,dt,this.rays.active,this.settings.quality==='auto',this.software);
      light.updateShadow(scene,camera.position,force||changed||tables||street||planted||signs||curbs||bridge);
      this.lampAtlas.update(light,scene,this.time);
      const reflections=save&&!this.software?Math.max(1,q):q;
      this.landscape.view.render(this.landscape.cells,camera,reflections>0&&camera.position.y<15&&camera.position.z<135);
      this.weather.reflect(renderer,scene,camera,this.time,reflections,force||moveLens||settle);
      this.probe.update(this,this.compact&&(this.weather.lastMirror===this.time||this.lampAtlas.passes>1));
    }
    const fishing=this.fishing?.prepare(photo,zoom);
    if(this.native)renderer.world(scene,camera);
    else if(save&&q>0&&!this.software)this.optics.photograph(scene,camera,this.time);
    else this.optics.render(scene,camera,this.time,save&&!this.compact?2:q);
    this.bike.render(renderer,camera,player,dt,photo,this.settings.reduce);
    this.recumbent.render(renderer,camera,player,dt,photo,this.settings.reduce);
    if(showBoat)this.kayak.draw(renderer);
    if(fishing)this.fishing.draw(renderer);
    this.snack?.render(renderer,camera,dt,{photo,save,indoor:false,seated:!!player.chair,
      visible:this.state.mode==='walk'&&!this.fishing?.busy});
    this.native?.finish()
  }
}
