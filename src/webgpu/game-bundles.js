// r188's public BundleGroup suppresses frustum culling for its children and
// WebGPUBackend defers execution until *after* transparent objects. Neither
// is correct for the campus. Reuse contiguous runs from the already culled,
// sorted list and execute them in place. Leave the scene graph untouched.
import {BundleGroup,Material,Object3D,REVISION,StaticDrawUsage,NormalBlending} from 'three/webgpu';
import {objVert} from '../light.js';

const minimum=6,maximum=12;
const empty=Object.freeze([]);

// Draw callbacks select facade LODs, update leaf ranges and switch alpha
// coverage for the sun and mirrors. Never skip one on a bundle replay.
function eligible(item){
  const {object:o,material:m,geometry:g}=item;
  if(!o.isMesh||o.isInstancedMesh||o.isBatchedMesh||o.isSkinnedMesh||o.count!==1||
    o.occlusionTest||o.morphTargetInfluences||g.isInstancedBufferGeometry||g.indirect||
    o.onBeforeRender!==Object3D.prototype.onBeforeRender||o.onAfterRender!==Object3D.prototype.onAfterRender||
    !m.isShaderMaterial||m.onBeforeRender!==Material.prototype.onBeforeRender||item.group||
    m.transparent||m.stencilWrite||m.wireframe||m.alphaToCoverage||!m.depthTest||!m.depthWrite||
    m.blending!==NormalBlending||!m.uniforms.palette?.value?.isDataArrayTexture)return false;
  return m.vertexShader===objVert||m.name==='Distant masonry'||!!m.uniforms.groundMap?.value||
    m.userData.raySurface==='enamel'
}

// A day change replaces several textures and disposes the old GPU copies.
// Track resource identity and upload versions, not dynamic scalar values.
// Three updates those and all camera/light uniforms on every replay.
function materialRevision(states,m,frame){
  let state=states.get(m);
  if(!state){
    state={revision:0,slots:[]};
    states.set(m,state);
    m.addEventListener('dispose',()=>{state.revision++;state.slots.length=0})
  }
  if(state.frame===frame)return state.revision;
  state.frame=frame;
  let i=0,changed=state.version!==m.version;
  for(const name in m.uniforms){
    const value=m.uniforms[name]?.value;
    // Acceleration data feeds the independent ray compute pass.
    if(!value?.isTexture||name==='rayAtlas')continue;
    const slots=state.slots;
    if(slots[i]!==name||slots[i+1]!==value||slots[i+2]!==value.version){
      slots[i]=name;slots[i+1]=value;slots[i+2]=value.version;
      changed=true
    }
    i+=3
  }
  if(state.slots.length!==i){state.slots.length=i;changed=true}
  if(changed){state.version=m.version;state.revision++}
  return state.revision
}

function geometryMatches(record,g){
  if(record.index!==g.index||record.start!==g.drawRange.start||record.count!==g.drawRange.count)return false;
  const attrs=record.attributes;
  let i=0;
  for(const key in g.attributes){
    if(attrs[i++]!==g.attributes[key])return false
  }
  return i===attrs.length
}
function snapshot(item,revision){
  const {object,material,geometry:g}=item;
  const attributes=Object.values(g.attributes);
  if(attributes.some(a=>(a.data??a).usage!==StaticDrawUsage)||g.index&&g.index.usage!==StaticDrawUsage)return null;
  return {material,revision,geometry:g,index:g.index,attributes,start:g.drawRange.start,
    count:g.drawRange.count,mirrored:object.matrixWorld.determinantAffine()<0}
}

// Bind groups are immutable in a GPURenderBundle. A texture can be
// reallocated behind the same JS reference (for example after a resize).
// Catch this *after* Three has refreshed the render objects, before replay.
function bindingsMatch(bindings){
  for(let i=0;i<bindings.length;i+=2){
    if(bindings[i].group!==bindings[i+1])return false
  }
  return true
}

// Tile partitions can share attributes. A shadow or mirror pass may have
// already rebuilt the buffers of a disposed neighbor, so the existence of
// an attribute alone does not prove that its recorded GPUBuffer survived.
function buffersMatch(backend,span,generation){
  if(span.generation===generation)return true;
  const buffers=span.buffers;
  for(let i=0;i<buffers.length;i+=2){
    if(backend.get(buffers[i]).buffer!==buffers[i+1])return false
  }
  span.generation=generation;
  return true
}

function run(renderer,span,camera,scene,lights,pass,stats){
  const {backend,_currentRenderContext:context}=renderer;
  const group=span.bundleGroup;
  const bundle=renderer._bundles.get(group,camera,context),data=backend.get(bundle);
  const generation=renderer._attributes.disposeVersion;
  if(data.bundleGPU&&!buffersMatch(backend,span,generation))group.needsUpdate=true;
  let recording=renderer._bundleNeedsUpdate(group,data);
  if(!recording){
    // r188 shares RenderObjects across perspective cameras with matching
    // attachments. A lake/vehicle mirror can be the most recent writer.
    for(const object of data.renderObjects){
      object.camera=camera
    }
  }
  if(recording){
    if(!data.renderObjects)data.renderObjects=[];
    else data.renderObjects.length=0
  }
  renderer._renderBundle(span,scene,lights);
  if(!recording&&!bindingsMatch(span.bindings)){
    // The old bundle is still queued, it has not touched the color target.
    pass.renderBundles.length=0;
    group.needsUpdate=true;
    data.renderObjects.length=0;
    renderer._renderBundle(span,scene,lights);
    recording=true
  }
  if(recording){
    const values=span.bindings,buffers=span.buffers;
    values.length=buffers.length=0;
    span.generation=generation;
    for(const object of data.renderObjects){
      for(const binding of object.getBindings()){
        const gpu=backend.get(binding);
        values.push(gpu,gpu.group)
      }
      const index=object.getIndex();
      if(index)buffers.push(index,backend.get(index).buffer);
      for(const vertex of object.getVertexBuffers())buffers.push(vertex,backend.get(vertex).buffer);
      // A streamed object can outlive its run. r188 only needs this back
      // reference to skip updates for static=true, never used here.
      if(object.bundle===group)object.bundle=null
    }
    stats.recordings++;
    stats.recordedDraws+=span.items.length
  }else{
    stats.replays++;
    stats.replayedDraws+=span.items.length
  }
  pass.currentPass.executeBundles(pass.renderBundles);
  pass.renderBundles.length=0;
  // WebGPU clears pipeline, vertex/index and bind group state on execute.
  pass.currentSets={attributes:{},bindingGroups:[],pipeline:null,index:null}
}

function spanFor(items,camera){
  const group=new BundleGroup();
  group.static=false;
  return {items,camera,bundleGroup:group,bindings:[],buffers:[],
    renderList:{opaque:[],transparent:empty,transparentDoublePass:empty}}
}

const installed=new WeakSet();
export function installBundles(renderer,status){
  if(installed.has(renderer))return true;
  if(new URLSearchParams(globalThis.location?.search).get('bundles')!=='1')return false;
  const stats=status.bundles={active:false,frames:0,eligible:0,recordings:0,replays:0,recordedDraws:0,replayedDraws:0};
  const {backend,_renderObjects:draw}=renderer;
  if(REVISION!=='188'||!backend?.isWebGPUBackend||typeof draw!=='function'||
    typeof renderer._attributes?.disposeVersion!=='number'||typeof backend.get!=='function'||
    typeof renderer.getRenderObjectFunction!=='function'||typeof renderer._bundles?.get!=='function'||typeof renderer._bundleNeedsUpdate!=='function'||
    typeof renderer._renderBundle!=='function'||typeof backend.beginBundle!=='function'||
    typeof backend.finishBundle!=='function'||typeof backend.addBundle!=='function')return false;
  const states=new WeakMap();
  let prior=new Map(),next=new Map(),lastCamera,lastTarget,lastScene,lastLights,lastContext;
  let priorLights=[];
  function release(){
    lastTarget?.removeEventListener('dispose',release);
    lastTarget=lastCamera=lastScene=lastLights=lastContext=null;
    prior.clear();next.clear();priorLights.length=0
  }
  renderer._renderObjects=function(list,camera,scene,lights,id=null){
    const target=renderer.getRenderTarget(),flags=target?.texture.userData;
    if(!flags?.campusExterior||!flags.campusColor||id!==null||camera.userData.campusSun||camera.userData.campusWarmup||
      camera.isArrayCamera||scene.overrideMaterial||renderer.getRenderObjectFunction()||
      renderer._currentRenderBundle||!list.length||list[0].material.transparent||
      list[0].material.transmission>0)return draw.call(this,list,camera,scene,lights,id);
    const context=renderer._currentRenderContext;
    const pass=context&&backend.get(context);
    if(!pass?.currentPass?.executeBundles||!pass.currentSets||pass.renderBundles?.length!==0||
      context.camera!==camera||context.occlusionQueryCount||context.renderTarget!==target||
      context.stencil||!lights?.getLights||!renderer._currentRenderObjectFunction)
      return draw.call(this,list,camera,scene,lights,id);

    const active=lights.getLights();
    if(camera!==lastCamera||scene!==lastScene||target!==lastTarget||context!==lastContext||
      lights!==lastLights||priorLights.length!==active.length||active.some((l,i)=>priorLights[i]!==l)){
      release();
      target.addEventListener('dispose',release);
      lastCamera=camera;lastScene=scene;lastTarget=target;lastContext=context;lastLights=lights;
      priorLights=active.slice()
    }
    const frame=++stats.frames;
    function direct(item){
      renderer._currentRenderObjectFunction(item.object,scene,camera,item.geometry,item.material,
        item.group,lights,item.clippingContext,id)
    }
    for(let i=0;i<list.length;){
      const first=i;
      while(i<list.length&&i-first<maximum&&list[i].clippingContext===context.clippingContext&&eligible(list[i]))i++;
      const size=i-first;
      stats.eligible+=size;
      if(!size){direct(list[i++]);continue}
      if(size<minimum){
        for(let j=first;j<i;j++)direct(list[j]);
        continue
      }
      // Sort order can change every frame in a turn. A first sighting
      // stores only the draw order. Do not allocate GPU bundle state for
      // short-lived combinations, and never reorder depth-equal surfaces.
      const key=list[first].object;
      let span=prior.get(key);
      if(span?.order.length!==size)span=null;
      for(let j=first;span&&j<i;j++){
        if(span.order[j-first]!==list[j].object)span=null
      }
      if(span?.items){
        for(let j=first;j<i;j++){
          const old=span.items[j-first],item=list[j];
          if(old.material!==item.material||old.geometry!==item.geometry||
            old.revision!==materialRevision(states,item.material,frame)||!geometryMatches(old,item.geometry)||
            old.mirrored!==(item.object.matrixWorld.determinantAffine()<0)){
            span=null;break
          }
        }
      }
      if(!span){
        const order=[];
        for(let j=first;j<i;j++){direct(list[j]);order.push(list[j].object)}
        span={order,items:null}
      }else if(!span.items){
        const items=[];
        for(let j=first;j<i;j++){
          const item=list[j];
          direct(item);
          const record=snapshot(item,materialRevision(states,item.material,frame));
          if(record)items.push(record)
        }
        if(items.length===size)span.items=items;
        else continue
      }else{
        if(!span.bundleGroup)Object.assign(span,spanFor(span.items,camera));
        const opaque=span.renderList.opaque;
        for(let j=first;j<i;j++)opaque.push(list[j]);
        run(renderer,span,camera,scene,lights,pass,stats);
        opaque.length=0
      }
      next.set(key,span)
    }
    // Drop all references to departed tiles and their GPU bindings.
    prior.clear();const temp=prior;prior=next;next=temp
  };
  installed.add(renderer);
  stats.active=true;
  return true
}
