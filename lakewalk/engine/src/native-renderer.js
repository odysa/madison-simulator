import {packLawn} from './native-lawn.js';
import {Frustum,Matrix4,Vector3} from 'three';
import {gpuTiming} from './native-timing.js';
import {MeshCache} from './native-mesh.js';
import {classify,depthKind} from './native-surface.js';
import {pipelines} from './native-passes.js';
import {ClusterLight} from './cluster-light.js';
import {particleState} from './particles.js';
import {DistrictView} from './district-view.js';
import {ranges} from './cascades.js';

const textureUsage=()=>GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING;
const uniform=(device,size)=>device.createBuffer({size,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
const stride=768,capacity=1024;
const byDistance=(a,b)=>a.order-b.order||a.z-b.z;
const backToFront=(a,b)=>a.order-b.order||b.z-a.z;
const reset=()=>{}; // Stateless spatial AA needs no history invalidation.
export async function openNative(canvas){
  if(!navigator.gpu)return null;
  const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
  if(!adapter)return null;
  const stats=new URLSearchParams(location.search).get('stats')==='1';
  const requiredFeatures=stats&&adapter.features.has('timestamp-query')?['timestamp-query']:[];
  const d=await adapter.requestDevice({requiredFeatures});
  try{return new NativeRenderer(canvas,d,adapter.info)}
  catch(error){d.destroy();throw error}
}

class NativeRenderer{
  constructor(canvas,d,adapter){
    this.domElement=canvas;this.device=d;this.adapter=adapter;this.isNativeGPU=true;
    this.capabilities={maxTextureSize:d.limits.maxTextureDimension2D};
    this.timer=gpuTiming(d);this.matrices=new Map();
    this.frames=0;this.errors=[];this.cache=new MeshCache(d);
    this.frustum=new Frustum();this.matrix=new Matrix4();this.inverse=new Matrix4();
    this.center=new Vector3();this.district=new DistrictView();
    this.pages=[];this.cameraData=new Float32Array(stride*16/4);
    this.skin=new Float32Array(15*16*512);
    this.poses=d.createBuffer({size:this.skin.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
    this.cameras=uniform(d,this.cameraData.byteLength);
    this.format=navigator.gpu.getPreferredCanvasFormat();
    this.optics={primaryScale:1,wide:true,temporal:{reset},rays:{reset},reflections:{},
      clusters:new ClusterLight(),u:{exposure:{value:1}}};
    this.info={render:{calls:0,triangles:0,frame:0},reset:()=>{
      this.info.render.calls=this.info.render.triangles=0;this.info.render.frame++
    }};
    d.addEventListener('uncapturederror',e=>{
      if(this.context&&this.errors.length>=2)this.recover(e.error.message);
      if(this.errors.length<12){this.errors.push(e.error.message);console.error(e.error.message)}
    });
    this.gate={ready:()=>this.pending<2,submit:reset};this.pending=0;
    d.lost.then(info=>{
      this.loss=info.message||info.reason;
      if(this.context&&!this.game?.cancelled)this.recover(this.loss)
    });
  }
  async prepare(game){
    this.game=game;
    this.p=await pipelines(this.device,game,this.format);
    // writeTexture has consumed these CPU staging arrays by now. Keep
    // the palette, which the vegetation generators still read.
    for(const key of ['closeTex','reliefMap']){
      const map=game.light.u[key]?.value;
      map?.onUpdate?.(map)
    }
    if(this.loss)throw Error(this.loss);
    this.context=this.domElement.getContext('webgpu');
    if(!this.context)throw Error('WebGPU canvas unavailable');
    this.context.configure({device:this.device,format:this.format,alphaMode:'opaque'});
    if(this.errors.length)throw Error(this.errors[0]);
    this.domElement.dataset.backend='native'
  }
  recover(reason){
    if(this.restarting)return;
    this.restarting=true;
    console.warn('WebGPU device unavailable',reason);
    const url=new URL(location.href);
    url.searchParams.set('renderer','webgl2');location.replace(url)
  }
  setSize(w,h){this.domElement.width=w;this.domElement.height=h}
  getRenderTarget(){return this.target}
  setRenderTarget(t){
    // Keep all dirty tiles of an atlas inside one render pass. Mobile GPUs
    // can retain the attachment until we move to the next atlas.
    if(this.target!==t&&this.shadowPass){
      this.shadowPass.end();this.shadowPass=null
    }
    this.target=t
  }
  // The cascade scheduler requests a scissored clear. WebGPU loadOp acts
  // on the entire attachment, so clear each dirty rectangle by drawing it.
  clear(){this.clearTile=true}
  clearDepth(){this.overlay=true}
  begin(){
    const {device:d,domElement:{width:w,height:h},game:g,p}=this;
    this.timer?.begin(this.frames);
    this.encoder=d.createCommandEncoder({label:'Campus frame'});
    this.matrices.clear();this.shadowPasses=0;
    this.cache.begin();this.count=0;this.bones=0;this.views=0;this.overlay=false;this.target=null;
    if(!this.color||w!==this.color.width||h!==this.color.height){
      this.color?.destroy();this.depth?.destroy();
      const make=format=>d.createTexture({format,size:[w,h],usage:textureUsage()});
      this.optics.image=this.color=make('rgba16float');this.depth=make('depth24plus');
      this.hdr=this.color.createView();this.z=this.depth.createView()
    }
    const {width,height}=g.light.target;
    if(this.atlas?.width!==width||this.atlas?.height!==height){
      this.atlas?.destroy();
      this.atlas=d.createTexture({size:[width,height],format:'depth24plus',usage:textureUsage()});
      this.maps=this.atlas.createView();this.receiver=p.receivers(this.maps);g.light.last=null
    }
    p.sky.update();
    const c=this.optics.clusters;
    if(g.interior)c.count=0;
    else c.update(g,g.camera,w,h,true);
    p.cluster(this.encoder,g.camera,w,h,c,this.timer)
  }
  view(cam,mode){
    const {game:g,cameraData:data}=this,u=g.light.u;
    const off=this.views++*stride,j=off/4;
    const vp=this.matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(vp);
    vp.toArray(data,j);this.inverse.copy(vp).invert().toArray(data,j+16);
    (mode===3?cam:g.camera).position.toArray(data,j+32);data[j+35]=g.time;
    u.celestialDir.value.toArray(data,j+36);
    const night=u.twilight.value,sun=1-night,cloud=u.cloudCover.value,dusk=u.dusk.value;
    data[j+39]=sun;
    data.set([cloud,u.precipitation.value.x,u.precipitation.value.y,night],j+40);
    data.set([1,1-.33*dusk,1-.55*dusk,this.optics.u.exposure.value],j+44);
    g.light.sun.toArray(data,j+48);data[j+51]=u.dayHour.value;
    data.set([this.color.width,this.color.height,mode?0:this.optics.clusters.count,mode],j+52);
    for(let i=0;i<4;i++){
      u.cascadeVP.value[i].toArray(data,j+56+i*16);
      const t=u.cascadeTile.value[i];
      t.toArray(data,j+120+i*4);
      data[j+123+i*4]=2*Math.ceil(1.012*ranges[i]+[1,2,6,32][i])/t.z
    }
    u.plantWind.value.toArray(data,j+136);
    g.landscape?.grade?.corner.toArray(data,j+140);
    data[j+142]=Math.max(1,Math.min(8,cam.projectionMatrix.elements[5]*.625));
    data[j+143]=g.q;
    return off
  }
  page(id){
    if(this.pages[id])return this.pages[id];
    const d=this.device,buffer=uniform(d,capacity*256);
    const group=d.createBindGroup({layout:this.p.layout,entries:[
      {binding:0,resource:{buffer:this.cameras,size:576}},
      {binding:1,resource:{buffer,size:128}},
      {binding:2,resource:{buffer:this.poses}}
    ]});
    return this.pages[id]={group,buffer,data:new Float32Array(capacity*64)}
  }
  draw(pass,list,scene,cam,view,shadow){
    const {p,cache}=this;
    let pipeline,last;
    for(const item of list){
      const {o,g,m,first,count}=item,a=g.attributes;
      let instances=item.instances,start=0,packed=false;
      if(!shadow&&m.uniforms?.tufts&&o.isInstancedMesh&&o.instanceColor&&
         (o.name==='Lawn'||o.name==='Meadow shoots'||o.name==='Border grass'||o.name==='Hedge leaves')&&
         cache.turfUsed+instances*20<=cache.turf.length){
        start=cache.turfUsed;
        const end=packLawn(o,this.game.camera.position,this.game.q,this.frustum.planes,cache.turf,start);
        if(end===start)continue;
        cache.turfUsed=end;instances=(end-start)/20;packed=true;
        cache.lawnBuffer??=this.device.createBuffer({label:'Visible lawn',size:cache.turf.byteLength,
          usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})
      }
      const fade=m.uniforms?.levelCoverage&&Object.hasOwn(o,'onBeforeRender');
      if(fade)o.onBeforeRender(this,scene,cam,g,m);
      const info=shadow?{kind:depthKind(m,this.game.light)}:classify(m,g,o);
      if(fade)o.onAfterRender(this,scene,cam,g,m);
      if(info.skip&&!shadow)continue;
      const cut=shadow&&info.kind!==0;
      const mesh=cache.mesh(g,shadow,cut);
      const next=shadow?(cut?(mesh.vertex?p.leaves:p.cutLean):mesh.vertex?p.shadow:p.lean):info.transparent?p.transparent:a.jointIds?p.opaque:p.specialized[info.kind]??p.opaque;
      if(next!==pipeline){
        pipeline=next;pass.setPipeline(next);last=null;
        if(!shadow)pass.setBindGroup(2,this.receiver)
      }
      const idx=this.count++,page=this.page(Math.floor(idx/capacity)),data=page.data,k=idx%capacity*64;
      o.matrixWorld.toArray(data,k);
      if(!shadow||cut){
        const c=m.color;
        data.set([c?.r??1,c?.g??1,c?.b??1,m.opacity??1],k+16);
        data.set([info.kind,a.tile||a.coat?1:0,a.tint||a.color||a.coat?1:0,a.normal?1:0],k+20);
        data.set(info.extra||[0,0,0,0],k+24);data[k+28]=info.kind===28||info.kind===7?0:info.extra?.[3]||0;
        const rig=a.jointIds?m.uniforms?.skin?.value:a.joint&&info.kind===14?m.uniforms?.pose?.value:null;
        data[k+31]=o.isInstancedMesh?1:0;
        data[k+29]=0;data[k+30]=o.isInstancedMesh&&a.hinge?1:0;
        if(rig&&this.bones+rig.length<=this.skin.length/16){
          data[k+29]=1+this.bones;
          for(const bone of rig)bone.toArray(this.skin,16*this.bones++)
        }
        const group=p.surface.forMaterial(m);
        if(last!==group){pass.setBindGroup(1,group);last=group}
      }
      pass.setBindGroup(0,page.group,[view,k*4]);
      pass.setVertexBuffer(0,mesh.vertex||mesh.depth);pass.setVertexBuffer(1,packed?cache.lawnBuffer:cache.instance(o),start*4);
      if(g.index){
        pass.setIndexBuffer(mesh.index,mesh.format);pass.drawIndexed(count,instances,first)
      }else pass.draw(count,instances,first);
      this.info.render.triangles+=Math.floor(count/3)*instances;this.info.render.calls++
    }
  }
  render(scene,cam){
    const {game:g,p,encoder}=this;
    const shadow=!!this.target,overlay=this.overlay;
    const outside=!shadow&&!overlay&&!g.interior;
    if(scene.matrixWorldAutoUpdate&&!this.matrices.has(scene)){
      scene.updateMatrixWorld();this.matrices.set(scene,true)
    }
    if(!cam.parent)cam.updateMatrixWorld();
    const view=this.view(cam,overlay?2:g.interior?1:0);
    const opaque=[],alpha=[],leaves=[],lanterns=[],particles=particleState(g);
    scene.traverseVisible(o=>{
      if(!o.isMesh||!cam.layers.test(o.layers)||o===g.weather?.sky||o===g.weather?.water||o===particles?.rain||o===particles?.points)return;
      const geo=o.geometry;
      if(!geo.attributes.position?.count||!geo.drawRange.count)return;
      const instances=o.isInstancedMesh?o.count:1;
      if(!instances||o.frustumCulled&&!this.frustum.intersectsObject(o))return;
      if(outside&&geo.attributes.leafOrigin){leaves.push(o);return}
      if(outside&&geo.attributes.emitter){lanterns.push(o);return}
      const range=geo.drawRange,total=geo.index?.count??geo.attributes.position.count;
      const add=(m,start=0,length=total)=>{
        if(!m?.visible)return;
        const first=Math.max(range.start,start);
        const count=Math.min(range.start+range.count,start+length,total)-first;
        if(count<3)return;
        const sphere=o.boundingSphere||geo.boundingSphere;
        const z=shadow||!sphere?0:this.center.copy(sphere.center).applyMatrix4(o.matrixWorld).distanceToSquared(cam.position);
        (!shadow&&m.transparent?alpha:opaque).push({o,g:geo,m,first,count,instances,z,order:o.renderOrder})
      };
      if(Array.isArray(o.material))for(const group of geo.groups)add(o.material[group.materialIndex],group.start,group.count);
      else add(o.material)
    });
    if(shadow){
      const {x,y,z:w}=this.target.viewport;
      if(!this.shadowPass)this.shadowPasses++;
      const pass=this.shadowPass??=encoder.beginRenderPass({label:'Shadow atlas',colorAttachments:[],
        timestampWrites:this.timer?.pass(this.target===g.light.target?'sun':'lamp'),
        depthStencilAttachment:{view:this.target===g.light.target?this.maps:p.fields.maps,depthLoadOp:'load',depthStoreOp:'store'}});
      pass.setViewport(x,y,w,w,0,1);pass.setScissorRect(x,y,w,w);
      if(this.clearTile){
        pass.setPipeline(p.clear);pass.setBindGroup(0,this.page(0).group,[view,0]);pass.draw(3);this.clearTile=false
      }
      this.draw(pass,opaque,scene,cam,view,true);return
    }
    const color={view:this.hdr,loadOp:overlay?'load':'clear',clearValue:[.18,.22,.27,1],storeOp:'store'};
    const fx=outside&&particleState(g),wet=fx&&(fx.rain?.visible||fx.points.visible);
    const pass=encoder.beginRenderPass({label:overlay?'Cockpit':'Campus',colorAttachments:[color],
      timestampWrites:this.timer?.pass(overlay?'cockpit':'scene'),
      depthStencilAttachment:{view:this.z,depthLoadOp:'clear',depthClearValue:1,depthStoreOp:wet?'store':'discard'}});
    this.draw(pass,opaque.sort(byDistance),scene,cam,view,false);
    if(outside){
      p.lake.draw(pass,this,g,view);
      pass.setPipeline(p.skyPass);pass.setBindGroup(0,this.page(0).group,[view,0]);pass.setBindGroup(1,p.sky.group);pass.draw(3);
      p.details.draw(pass,g,leaves,lanterns,view)
    }
    this.draw(pass,alpha.sort(backToFront),scene,cam,view,false);
    if(outside)p.spray.draw(pass,g);
    pass.end();
    if(!overlay)this.particleInstances=0;
    if(wet){
      color.loadOp='load';
      const drops=encoder.beginRenderPass({label:'Weather',timestampWrites:this.timer?.pass('weather'),colorAttachments:[color]});
      this.particleInstances=p.weather.draw(drops,this.z,cam,this.color.width,this.color.height,fx);
      drops.end()
    }
  }
  world(scene,cam){
    const g=this.game;
    if(g.weather.water){
      g.weather.water.position.set(cam.position.x,0,cam.position.z);
      g.weather.water.updateMatrixWorld()
    }
    // Match WebGL's patch selection after the caster passes. Keep instances
    // visible from the reflected camera as well as from the main view.
    g.landscape.view.render(g.landscape.cells,cam,g.q>0&&cam.position.y<15&&cam.position.z<135);
    this.p.lake.update(this,g,scene,cam);
    this.district.draw(this,scene,cam,g.stream)
  }
  finish(){
    const {encoder,device:d,game:g}=this;
    this.p.fields.update();
    this.p.post.draw(encoder,this.hdr,this.context.getCurrentTexture().createView(),
      this.optics.u.exposure.value,g.settings.bloom!==false,this.color.width,this.color.height,this.timer);
    d.queue.writeBuffer(this.cameras,0,this.cameraData,0,this.views*stride/4);
    for(let i=0;i*capacity<this.count;i++){
      const page=this.pages[i];
      d.queue.writeBuffer(page.buffer,0,page.data,0,Math.min(this.count-i*capacity,capacity)*64)
    }
    if(this.bones)d.queue.writeBuffer(this.poses,0,this.skin,0,16*this.bones);
    this.cache.uploadLawn();
    this.timer?.resolve(encoder);
    d.queue.submit([encoder.finish()]);this.timer?.read();this.cache.flush();this.frames++;this.pending++;
    d.queue.onSubmittedWorkDone().then(()=>this.pending--,()=>this.pending--);
    this.encoder=null
  }
}
