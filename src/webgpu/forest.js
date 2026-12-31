// Distant foliage for the Terrace renderer study. Keep the same surveyed roots,
// matched tree profiles and eight baked directions as treeline.js.
import * as T from 'three/webgpu';
import {attribute,atan,cameraPosition,mix,positionGeometry,texture,uv,varying,vec2,vec3} from 'three/tsl';
import {imageFromBlob} from '../game-assets.js';
import {identity,stand} from '../foliage.js';
import {distantStand} from '../treeline.js';

function crowns(atlas){
  const material=new T.MeshBasicNodeMaterial({side:T.DoubleSide,alphaTest:.39});
  const p=positionGeometry;
  const delta=cameraPosition.xz.sub(p.xz);
  const front=delta.div(delta.length().max(.0001));
  const right=vec2(front.y,front.x.negate());
  const shape=attribute('profile','vec3'),tint=attribute('tint','vec4');
  const offset=right.mul(shape.x).mul(uv().x.mul(2).sub(1));
  material.positionNode=p.add(vec3(offset.x,0,offset.y));

  // Two neighboring views in the same half-row, including the 7 -> 0 seam.
  const angle=atan(front.x,front.y).add(tint.a.mul(255/127).sub(1).mul(.42));
  const sector=angle.mul(4/Math.PI).add(8);
  const row=shape.y.mul(.5).floor();
  const view=varying(vec3(sector,shape.y.mod(2).mul(8),row));
  const local=uv().clamp(vec2(.009,.005),vec2(.991,.995));
  const sample=i=>{
    const cell=vec2(view.y.add(view.x.floor().add(i).mod(8)),view.z.negate().add(7));
    return texture(atlas,cell.add(local).mul(vec2(1/16,1/8)))
  };
  const tree=mix(sample(0),sample(1),view.x.fract().smoothstep(0,1));
  // Atlas RGB is display-referred and premultiplied for clean mip edges.
  material.colorNode=tree.rgb.div(tree.a.max(.089)).mul(tint.rgb).mul(255/192).pow(2.2);
  material.opacityNode=tree.a;
  return material
}

export async function loadAtlas(){
  const response=await fetch(new URL('./treeline.webp',import.meta.url));
  if(!response.ok)throw Error('Cannot load WebGPU tree atlas');
  return imageFromBlob(await response.blob())
}

export async function forest(w,image,nearby=[]){
  const trees=w.trees.filter(t=>(t[0]-41)**2+(t[1]-30)**2<=500**2&&!nearby.includes(t));
  const atlas=new T.Texture(image??await loadAtlas());
  atlas.premultiplyAlpha=true;
  atlas.needsUpdate=true;
  const group=distantStand(trees,w,{crowns:crowns(atlas)},identity);
  group.name='Terrace canopy';
  group.userData.treeCount=trees.length;
  for(const {geometry:g} of group.children){
    // Width and profile index are data, not normals. WebGPU requires a
    // four-byte vertex stride, so expand the original byte-pair UVs.
    g.setAttribute('profile',g.attributes.normal);
    g.setAttribute('uv',new T.Float32BufferAttribute(g.attributes.uv.array,2));
    for(const attr of ['normal','tile','span','flanks'])g.deleteAttribute(attr)
  }
  return group
}

// The first raster warmup allocates Three's index and indirect buffers.
// Compact quads into that same index allocation before subsequent draws.
export function prepareForest(group){
  const mesh=group.children[0],g=mesh.geometry;
  mesh.frustumCulled=false;
  g.setIndex(new T.StorageBufferAttribute(new Uint32Array(g.index.array),1));
  g.setIndirect(new T.IndirectStorageBufferAttribute(new Uint32Array([g.index.count,1,0,0,0]),1))
}

export function forestCuller(renderer,group){
  const backend=renderer.backend,device=backend.device;
  const g=group.children[0].geometry,count=group.userData.treeCount;
  const args=backend.get(g.indirect).buffer,index=backend.get(g.index).buffer;
  const data=new Float32Array(count*4),p=g.attributes.position;
  for(let i=0;i<count;i++){
    const k=i*4,lo=p.getY(k),hi=p.getY(k+2);
    data.set([p.getX(k),(lo+hi)*.5,p.getZ(k),Math.hypot((hi-lo)*.5,g.attributes.profile.getX(k))+.01],k)
  }
  const bounds=device.createBuffer({size:data.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
  device.queue.writeBuffer(bounds,0,data);
  const planes=new Float32Array(24),matrix=new T.Matrix4(),frustum=new T.Frustum();
  const view=device.createBuffer({size:96,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const module=device.createShaderModule({code:`
    @group(0) @binding(0) var<uniform> planes:array<vec4f,6>;
    @group(0) @binding(1) var<storage,read> trees:array<vec4f>;
    @group(0) @binding(2) var<storage,read_write> args:array<atomic<u32>>;
    @group(0) @binding(3) var<storage,read_write> indices:array<u32>;
    @compute @workgroup_size(64)
    fn main(@builtin(global_invocation_id) id:vec3u){
      if(id.x>=arrayLength(&trees)){return;}
      let sphere=trees[id.x];
      for(var i=0;i<6;i++){
        if(dot(planes[i],vec4f(sphere.xyz,1.)) < -sphere.w){return;}
      }
      let base=atomicAdd(&args[0],6u);
      let v=id.x*4u;
      indices[base]=v;indices[base+1]=v+1;indices[base+2]=v+2;
      indices[base+3]=v;indices[base+4]=v+2;indices[base+5]=v+3;
    }`});
  const pipeline=device.createComputePipeline({layout:'auto',compute:{module,entryPoint:'main'}});
  const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:[view,bounds,args,index].map((buffer,binding)=>({binding,resource:{buffer}}))});
  return {
    update(camera){
      matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(matrix,T.WebGPUCoordinateSystem);
      frustum.planes.forEach((p,i)=>{p.normal.toArray(planes,4*i);planes[4*i+3]=p.constant});
      device.queue.writeBuffer(view,0,planes);
      const e=device.createCommandEncoder();
      e.clearBuffer(args,0,4);
      const pass=e.beginComputePass({label:'Compact visible canopy indices'});
      pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(count/64));pass.end();
      device.queue.submit([e.finish()])
    },
    dispose(){view.destroy();bounds.destroy();g.dispose()}
  }
}

export function grove(w,trees,shaders){
  const group=stand(trees,w,{plants:shaders.leaves,solid:shaders.textured,u:{highQuality:{value:2}}},1);
  for(const m of group.children){
    const g=m.geometry,n=g.attributes.normal;
    // Expand packed short triples for WebGPU vertex alignment.
    g.setAttribute('normal',new T.Float32BufferAttribute(Float32Array.from(n.array,v=>Math.max(-1,v/32767)),3));
    m.onBeforeRender=m.onAfterRender=()=>{};
    m.castShadow=m.receiveShadow=true
  }
  return group
}
