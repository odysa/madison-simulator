import {presenter} from './present.js';
import * as T from 'three/webgpu';
import {gameMaterials} from './game-materials.js';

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
    const device=await adapter.requestDevice({requiredFeatures});
    const renderer=new T.WebGPURenderer({canvas,device,alpha:false,antialias:false});
    renderer.onDeviceLost=info=>fallback(info.message);
    device.addEventListener('uncapturederror',e=>fallback(e.error.message));
    await renderer.init();
    if(!renderer.backend.isWebGPUBackend)throw Error('No WebGPU backend');
    status.active='webgpu';
    // The compute presenter already encoded the swap chain. A second
    // Three color-conversion framebuffer would overwrite it with black
    // when a cockpit clears depth and loads the existing color.
    renderer.outputColorSpace=T.LinearSRGBColorSpace;
    const overlays=new WeakSet();
    renderer.campusPresent=await presenter(device,false,true);
    addEventListener('pagehide',e=>{if(!e.persisted){closing=true;device.destroy()}},{once:true});
    const translate=gameMaterials(),render=renderer.render.bind(renderer);
    // The game owns its materials. Simulation and streaming must keep seeing
    // their original uniforms, even when a driver rejects a pipeline.
    renderer.render=(scene,camera)=>{
      if(!renderer.getRenderTarget()&&!renderer.autoClear&&scene.isScene&&!overlays.has(scene)){
        scene.add(new T.HemisphereLight(0xfff5e9,0xb6bec7,2.85));
        overlays.add(scene)
      }
      const restore=[];
      try{
        scene.traverseVisible(mesh=>{
          if(!mesh.material)return;
          if(mesh.material.blending===T.MultiplyBlending)mesh.material.premultipliedAlpha=true;
          if(mesh.isMesh){
            mesh.castShadow=mesh.layers.isEnabled(1);
            mesh.receiveShadow=true
          }
          const material=translate(mesh,mesh.material);
          if(material===mesh.material)return;
          restore.push(mesh,mesh.material);
          mesh.material=material
        });
        render(scene,camera)
      }catch(error){fallback(error);throw error}
      finally{for(let i=0;i<restore.length;i+=2)restore[i].material=restore[i+1]}
    };
    let busy=false;
    const frames=software?{ready:()=>!busy,submit(){
      busy=true;
      device.queue.onSubmittedWorkDone().then(()=>{busy=false},fallback)
    }}:null;
    return {renderer,software,frames}
  }catch(error){fallback(error);return null}
}
