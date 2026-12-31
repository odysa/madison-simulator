import * as T from 'three';
import {material} from './light.js';
import {facadeMaterial} from './landmark-surfaces.js';
import {distantFacade} from './landmark-distance.js';
import {buildGround} from './ground.js';
import {skinVertex} from './life-surface.js';
import {visitorMaterial} from './life-visitor-material.js';
import {roadEnvironment,trafficFinish} from './life-traffic-surface.js';
import {roadShadowMaterial} from './life-traffic-shadow.js';
import {railMaterial} from './railroad.js';
import {coachFinish,coachShadowMaterial} from './bus-paint.js';
import {stopSignMaterial} from './bus-stops.js';

const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// Ground tiles only differ in their preprocessor defines; cloning one
// lightweight probe material per combination lets Three.js cache every
// WebGLProgram without rasterizing per-tile splat canvases up front.
const groundVariants=[
  {},
  {WALK_FIELD:1},
  {GROUND_CLIP:1},
  {GROUND_CLIP:1,WALK_FIELD:1},
  {TEMIN:1},
  {TEMIN:1,WALK_FIELD:1},
  {GROUND_CLIP:1,TEMIN:1},
  {GROUND_CLIP:1,TEMIN:1,WALK_FIELD:1},
  {STATE_MALL:1},
  {STATE_MALL:1,WALK_FIELD:1},
  {REC_COURTS:1},
  {REC_COURTS:1,WALK_FIELD:1},
  {NIELSEN_COURTS:1},
  {NIELSEN_COURTS:1,WALK_FIELD:1},
  {GROUND_CLIP:1,NIELSEN_COURTS:1},
  {GROUND_CLIP:1,NIELSEN_COURTS:1,WALK_FIELD:1},
  {LAKESHORE_FIELDS:1},
  {LAKESHORE_FIELDS:1,WALK_FIELD:1},
  {GROUND_CLIP:1,LAKESHORE_FIELDS:1},
  {GROUND_CLIP:1,LAKESHORE_FIELDS:1,WALK_FIELD:1},
  {TEMIN:1,LAKESHORE_FIELDS:1},
  {TEMIN:1,LAKESHORE_FIELDS:1,WALK_FIELD:1},
  {GROUND_CLIP:1,TEMIN:1,LAKESHORE_FIELDS:1},
  {GROUND_CLIP:1,TEMIN:1,LAKESHORE_FIELDS:1,WALK_FIELD:1}
];

function groundShaders(world,light){
  if(!world?.bounds)return [];
  // A missing sample should fall back to normal lazy compilation.
  const sample=buildGround(world,light,0,128,3,null);
  if(!sample)return [];
  const {vertexShader,fragmentShader}=sample.material;
  sample.geometry.dispose();
  sample.userData.dispose?.();
  return groundVariants.map(defines=>
    material(light.u,vertexShader,fragmentShader,{defines})
  )
}

function visitorShaders(light){
  const asset=light.visitors?.values().next().value;
  if(!asset?.joints?.REye)return [];
  const rig=Array.from({length:15},()=>new T.Matrix4());
  const actor={
    style:0,
    u:{
      ...light.u,
      alpha:{value:1},
      expression:{value:new T.Vector2()},
      focus:{value:new T.Vector4()},
      motion:{value:new T.Vector4()}
    }
  };
  const coat=new T.Matrix3();
  const close=visitorMaterial(asset,rig,actor,coat,{});
  const far=visitorMaterial(asset,rig,actor,coat,{});
  far.defines.FAR_VISITOR=1;
  const cockpit=visitorMaterial(asset,rig,actor,coat,{});
  cockpit.defines.COCKPIT_VISITOR=1;
  cockpit.uniforms.cockpit={value:new T.Matrix4()};
  return [close,far,cockpit]
}

function trafficShaders(light,world){
  const uniforms={
    ...light.u,
    ...roadEnvironment(light,world),
    signs:{value:null},
    bodyColor:{value:[1,1,1]},
    wisconsin:{value:null},
    ride:{value:new T.Vector4()},
    shape:{value:new T.Vector4()}
  };
  return trafficFinish(uniforms)
}

function coachShaders(light,world){
  const uniforms={
    ...light.u,
    ...roadEnvironment(light,world),
    signs:{value:null},
    bodyColor:{value:[1,1,1]},
    wisconsin:{value:null},
    ride:{value:new T.Vector4()},
    shape:{value:new T.Vector4()},
    coach:{value:new T.Vector4()},
    bend:{value:new T.Vector4()}
  };
  return coachFinish(uniforms)
}

function probeGeometry(withNormal){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));
  if(withNormal){
    // Three.js adds #define HAS_NORMAL to the program cache key whenever
    // geometry.attributes.normal exists; match 3D meshes vs flat passes.
    geo.setAttribute('normal',new T.Float32BufferAttribute([0,1,0],3));
    geo.setAttribute('uv',new T.Float32BufferAttribute([0,0],2))
  }
  return geo
}

function makeProbe(geometry,mat,instanced,colored){
  if(!instanced)return new T.Mesh(geometry,mat);
  const mesh=new T.InstancedMesh(geometry,mat,1);
  if(colored)mesh.setColorAt(0,new T.Color());
  return mesh
}

// A rider can turn toward a nearby visitor just outside the frustum.
// Queue only the active actors' missing maps after an outdoor draw. The
// first frame may arrive long after shader compilation on the title screen.
function warmVisitors(runtime,gl){
  const {renderer}=runtime;
  if(runtime.compact||!renderer.initTexture||
    typeof requestIdleCallback!=='function'||typeof requestAnimationFrame!=='function')return;
  runtime.warmVisitors=()=>{
    runtime.warmVisitors=null;
    const pending=new Set();
    for(const {visitor} of runtime.life.people.active.values()){
      if(!visitor?.asset)continue;
      for(const tex of [visitor.asset.map,visitor.asset.detail]){
        if(tex?.image&&!renderer.properties.has(tex))pending.add(tex)
      }
    }
    // One upload per idle frame at most. Let draws load the rest on
    // demand if there is no spare time or the player moves elsewhere.
    function next(){
      if(!pending.size)return;
      requestAnimationFrame(()=>requestIdleCallback(deadline=>{
        if(runtime.cancelled||gl.isContextLost()||deadline.timeRemaining()<6)return;
        for(const tex of pending){
          pending.delete(tex);
          if(renderer.properties.has(tex))continue;
          try{renderer.initTexture(tex)}catch{return}
          next();
          break
        }
      }))
    }
    next()
  }
}

// Precompile deferred outdoor shaders asynchronously on background driver
// threads so first-time frustum entries, ray-tracing activation, shadow
// passes and ground-tile transitions do not stall live frames.
export async function warmupShaders(runtime){
  const {renderer,light}=runtime;
  if(!renderer||runtime.software||runtime.cancelled||!light?.target)return;
  if(!renderer.extensions.has('KHR_parallel_shader_compile'))return;

  const gl=renderer.getContext();
  await pause(0);
  if(runtime.cancelled||gl.isContextLost()||runtime._warmupMaterials)return;
  const meshGeo=probeGeometry(true);
  const quadGeo=probeGeometry(false);
  const seen=new Set();
  const offscreen=[],screen=[];
  // Three.js deletes a cached WebGLProgram when its refcount drops to 0.
  // Keep lightweight probe materials alive for per-tile / per-actor shaders
  // whose compiled programs are shared via Three's program cache.
  const retained=runtime._warmupMaterials=[];

  const queue=(mat,{instanced=false,colored=false,toScreen=false,geometry=meshGeo}={})=>{
    if(!mat)return;
    const hasN=geometry?.attributes?.normal?1:0;
    const hasC=geometry?.attributes?.color?1:0;
    const key=`${toScreen?'s':'o'}:${instanced?(colored?'ic':'i'):'m'}:${hasN}${hasC}:${mat.id}`;
    if(seen.has(key))return;
    seen.add(key);
    (toScreen?screen:offscreen).push(makeProbe(geometry,mat,instanced,colored))
  };

  const keep=(mat,opts)=>{
    if(!mat)return;
    retained.push(mat);
    queue(mat,opts)
  };

  const compileList=async (probes,toScreen)=>{
    let i=0;
    while(i<probes.length){
      if(runtime.cancelled||gl.isContextLost())return false;
      const target=toScreen?null:light.target;
      if(!toScreen&&!target)return false;
      const batchSize=runtime.frame>0?4:8;
      const group=new T.Group();
      for(let j=i;j<Math.min(i+batchSize,probes.length);j++)group.add(probes[j]);
      i+=batchSize;
      const previous=renderer.getRenderTarget();
      let ready;
      try{
        renderer.setRenderTarget(target);
        ready=renderer.compileAsync(group,runtime.camera)
      }finally{
        renderer.setRenderTarget(previous)
      }
      if(ready)await ready;
      if(runtime.cancelled||gl.isContextLost())return false;
      // Yield longer once interactive frames are running so background
      // compilation never crowds active rendering.
      await pause(runtime.frame>0?16:0)
    }
    return true
  };

  let complete=false;
  try{
    const {optics,weather,terrace,woodland,landscape,roads,world,bike,recumbent,kayak,life,scene}=runtime;
    const rays=runtime.rays?.enabled;
    const reflections=rays?optics?.reflections:null;
    const facade=facadeMaterial(light,world);

    // 1. Post-processing, ray-traced indirect light and ray reflections.
    if(optics){
      const flat={geometry:optics.layer?.geometry||quadGeo};
      queue(optics.filter,flat);
      queue(optics.final,flat);
      if(!runtime.compact){
        queue(optics.localFilter,flat);
        queue(optics.localFinish,flat)
      }
      queue(optics.roomFinish,flat);
      if(rays){
        queue(optics.rays?.trace,flat);
        queue(optics.rays?.filter,flat)
      }
      queue(optics.present,{...flat,toScreen:true});
      queue(optics.focused,{...flat,toScreen:true});
      queue(optics.final,{...flat,toScreen:true})
    }
    if(reflections){
      // lakeSurface() carries position only (no normal attribute).
      if(weather?.water?.material){
        const waterGeo={geometry:weather.water.geometry||quadGeo};
        queue(reflections.shader(weather.water.material,'water'),waterGeo);
        queue(reflections.depthShader(weather.water.material,'water'),waterGeo)
      }
      if(facade){
        queue(reflections.shader(facade,'glass'));
        queue(reflections.depthShader(facade,'glass'))
      }
      if(terrace?.paint){
        queue(reflections.shader(terrace.paint,'enamel'));
        queue(reflections.depthShader(terrace.paint,'enamel'))
      }
      if(kayak?.mat)queue(reflections.shader(kayak.mat,'gear'));
      queue(reflections.wallDepthMat);
      queue(reflections.solidDepthMat);
      queue(reflections.groundClipDepthMat);
      queue(reflections.erodeMat,{geometry:quadGeo})
    }

    // 2. Core world, shadow depth, foliage, distant facades, roads and vehicles.
    queue(light.solid);
    queue(light.depth);
    queue(light.depth,{instanced:true});
    queue(light.depth,{instanced:true,colored:true});
    queue(light.plants);
    queue(light.plants,{instanced:true,colored:true});
    queue(light.plantDepth);
    queue(light.plantDepth,{instanced:true,colored:true});
    queue(light.crowns);
    queue(terrace?.paint);
    queue(terrace?.depth);
    queue(woodland?.surface,{instanced:true,colored:true});
    queue(woodland?.depth,{instanced:true,colored:true});
    queue(landscape?.turf,{instanced:true,colored:true});
    queue(landscape?.fall?.blade,{geometry:quadGeo});
    queue(landscape?.fall?.shadow,{geometry:quadGeo});
    queue(roads?.street);
    if(roads?.rails?.material)queue(roads.rails.material);
    else keep(railMaterial(light));
    if(facade)queue(distantFacade(light,true,facade.uniforms?.letterMask?.value));
    queue(distantFacade(light,false,null));
    // Cockpits are drawn over the finished image on the sRGB canvas.
    // The offscreen linear-color variant has a different program key.
    queue(bike?.bars?.material,{toScreen:true});
    queue(recumbent?.mat,{toScreen:true});
    queue(kayak?.mat,{toScreen:true});

    // 3. Per-actor and per-tile shaders (visitors, traffic, buses, ground variants).
    for(const m of visitorShaders(light))keep(m,{toScreen:!!m.defines.COCKPIT_VISITOR});
    if(life?.people?.fragment)keep(material(light.u,skinVertex,life.people.fragment));
    const traffic=trafficShaders(light,world);
    for(const m of traffic)keep(m);
    if(life?.traffic?.shadows?.mesh?.material)queue(life.traffic.shadows.mesh.material,{geometry:quadGeo});
    else keep(roadShadowMaterial(light),{geometry:quadGeo});
    const coaches=coachShaders(light,world);
    for(const m of coaches)keep(m);
    keep(coachShadowMaterial(light),{geometry:quadGeo});
    keep(stopSignMaterial(light));
    // RayReflections ties the reflection's lifetime to the body material.
    if(reflections){
      queue(reflections.shader(traffic[0],'traffic'));
      queue(reflections.depthShader(traffic[0],'traffic'));
      queue(reflections.shader(coaches[0],'traffic'));
      queue(reflections.depthShader(coaches[0],'traffic'))
    }
    for(const m of groundShaders(world,light))keep(m);

    // 4. Every scenery mesh and custom shadow-depth shader already in scene.
    // Reuse each mesh's geometry directly so HAS_NORMAL / USE_COLOR match.
    scene?.traverse(o=>{
      if(!o.isMesh||!o.geometry)return;
      const opts={instanced:!!o.isInstancedMesh,colored:!!(o.isInstancedMesh&&o.instanceColor),geometry:o.geometry};
      const mats=Array.isArray(o.material)?o.material:[o.material];
      for(const m of mats)queue(m,opts);
      if(o.userData?.depth)queue(o.userData.depth,opts)
    });

    complete=await compileList(offscreen,false)&&await compileList(screen,true);
    if(complete)warmVisitors(runtime,gl)
  }catch{
    // Optional warmup failed. The normal draw path can compile on demand.
  }finally{
    meshGeo.dispose();
    quadGeo.dispose();
    if(!complete||runtime.cancelled||gl.isContextLost()){
      for(const m of retained)m.dispose();
      delete runtime._warmupMaterials
    }
  }
}
