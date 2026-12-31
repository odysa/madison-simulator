import * as T from 'three/webgpu';
import {shadowMaterials} from './campus-shadow.js';
import {installBundles} from './game-bundles.js';
import {CampusOcclusion} from './game-occlusion.js';
import {gameMaterials} from './game-materials.js';
import {screenRoomMaterial} from './indoor-materials.js';
import {isolatedVehicleMaterial} from './game-actors.js';

export async function openCampus(canvas){
  const status=window.__madverseRenderer={requested:'webgpu',active:null,frames:0,ready:false};
  let closing=false;
  function fallback(reason){
    if(closing)return;
    closing=true;
    console.error('Campus WebGPU fallback',String(reason));
    const url=new URL(location.href);
    url.searchParams.set('renderer','webgl');
    location.replace(url)
  }
  try{
    const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
    if(!adapter)throw Error('No adapter');
    status.accelerator=[adapter.info?.vendor,adapter.info?.architecture,adapter.info?.description].join(' ');
    const software=/swiftshader|llvmpipe|software/i.test(status.accelerator);
    const requiredFeatures=['float32-filterable','texture-compression-bc','texture-compression-etc2','texture-compression-astc'].filter(f=>adapter.features.has(f));
    // Timer queries are restricted to explicit benchmark builds and runs.
    if(import.meta.env?.VITE_RENDER_BENCH==='1'&&new URLSearchParams(location.search).has('benchmark')
      &&adapter.features.has('timestamp-query'))requiredFeatures.push('timestamp-query');
    const device=await adapter.requestDevice({requiredFeatures});
    const renderer=new T.WebGPURenderer({canvas,device,alpha:false,antialias:false});
    renderer.onDeviceLost=info=>fallback(info.message);
    device.addEventListener('uncapturederror',e=>fallback(e.error.message));
    await renderer.init();
    if(!renderer.backend.isWebGPUBackend)throw Error('No WebGPU backend');
    // Room texture factories use the WebGL capabilities shape. Expose
    // Three's actual device limit so both paths request the same filtering.
    renderer.capabilities??=renderer.backend.capabilities;
    status.active='webgpu';
    // The campus pass already encoded the swap chain. A second
    // Three color-conversion framebuffer would overwrite it with black
    // when a cockpit clears depth and loads the existing color.
    renderer.outputColorSpace=T.LinearSRGBColorSpace;
    const overlays=new WeakSet();
    addEventListener('pagehide',e=>{if(!e.persisted){closing=true;device.destroy()}},{once:true});
    // Only on renderer validation builds. Record real generic draws so
    // missing ports don't silently pass a game-start or screenshot test.
    let unmatched;
    if(import.meta.env?.VITE_RENDER_BENCH==='1'&&new URLSearchParams(location.search).has('benchmark')){
      const seen=new Set();
      status.unmatched=[];
      unmatched=(mesh,source,kind)=>{
        const key=kind+source.vertexShader+'\0'+source.fragmentShader;
        if(seen.has(key))return;
        seen.add(key);
        status.unmatched.push({kind,material:source.name,mesh:mesh.name||mesh.parent?.name,
          attributes:Object.keys(mesh.geometry.attributes),vertex:source.vertexShader.slice(-240),
          fragment:source.fragmentShader.slice(-180)})
      }
    }
    const translate=gameMaterials(unmatched),render=renderer.render.bind(renderer);
    // Keep the source materials on their objects, including while Three
    // builds the draw lists. Adapt only the actual draws, including nested
    // shadow passes. The current draw keeps its selected material if a
    // facade switches to a different LOD in its onBeforeRender callback.
    const draw=renderer.renderObject.bind(renderer),caster=shadowMaterials(translate);
    renderer.renderObject=(object,scene,camera,geometry,source,group,lights,clip,id)=>{
      if(!camera.userData.campusSun&&!camera.userData.campusWarmup&&source.isShaderMaterial&&!scene.overrideMaterial&&source.onBeforeRender!==T.Material.prototype.onBeforeRender){
        source.onBeforeRender(renderer,scene,camera,geometry,object,group)
      }
      if(occlusion?.reject(object,scene,camera,geometry,source))return;
      let material;
      if(camera.userData.campusSun)material=caster(object,source);
      else{
        const pass=renderer.getRenderTarget()?.texture.userData;
        if(source.isShaderMaterial)material=translate(object,source,!!pass?.campusColor);
        else if(source.isMeshStandardMaterial&&source.userData.campusLights===false)material=isolatedVehicleMaterial(source);
        else material=pass?.campusRoomDirect?screenRoomMaterial(source):source
      }
      if(material.blending===T.MultiplyBlending)material.premultipliedAlpha=true;
      draw(object,scene,camera,geometry,material,group,lights,clip,id)
    };
    renderer.render=(scene,camera)=>{
      if(!renderer.getRenderTarget()&&!renderer.autoClear&&scene.isScene&&!overlays.has(scene)){
        scene.add(new T.HemisphereLight(0xfff5e9,0xb6bec7,2.85));
        overlays.add(scene)
      }
      try{
        render(scene,camera)
      }catch(error){fallback(error);throw error}
    };
    // A bundle replay bypasses per-object visibility. Test each path in
    // isolation until visibility can invalidate previously recorded draws.
    const bundles=installBundles(renderer,status);
    const occlusion=!bundles&&new URLSearchParams(location.search).get('occlusion')==='1'?
      new CampusOcclusion():null;
    renderer.campusOcclusion=occlusion;
    status.occlusion=!!occlusion;
    let busy=false;
    const frames=software?{ready:()=>!busy,submit(){
      busy=true;
      device.queue.onSubmittedWorkDone().then(()=>{busy=false},fallback)
    }}:null;
    return {renderer,software,frames}
  }catch(error){fallback(error);return null}
}
