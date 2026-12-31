// Extend the campus module so litter sees the same ground probes, lights and
// cascade blend as the material below it. The extra group holds the current
// 48 m survey and the lens parameters for the distant lamp billboards.
export const detailsWGSL=`
@group(3) @binding(0) var lawn:texture_2d<f32>;
struct DetailFrame { ground:vec4f, lens:vec4f }
@group(3) @binding(1) var<uniform> detailFrame:DetailFrame;

struct LeafInput {
  @location(0) q:vec2f, @location(1) origin:vec4f, @location(2) form:vec4f,
  @location(3) axis:vec4f, @location(4) dye:vec4f
}
struct Leaf {
  @builtin(position) clip:vec4f, @location(0) world:vec3f, @location(1) normal:vec3f,
  @location(2) uv:vec4f, @location(3) tint:vec4f, @location(4) style:vec3f
}
fn leafHeight(p:vec2f,a:LeafInput)->f32{
  let h=a.origin.y+dot(p-a.origin.xz,a.axis.xy);
  let st=(p-detailFrame.ground.xy)*.5;
  if(any(st<vec2f(.015)) || any(st>=vec2f(23.985)) ||
     (p.x> -24. && p.x<144. && p.y> -20. && p.y<40.)){return h;}
  let g=textureLoad(lawn,vec2i(st),0);
  let f=fract(st);
  let k=1.-f.x-f.y;
  let z=select(dot(vec3f(1.-f.y,1.-f.x,-k),g.yzw),dot(vec3f(k,f),g.xyz),k>=0.);
  return select(h,z,abs(z-h)<.058);
}
fn folded(a:LeafInput,shade:bool)->Leaf{
  let d=distance(frame.eyeTime.xyz,a.origin.xyz);
  var size=a.origin.w;
  if(a.dye.w>1.){size*=1.-smoothstep(5.31,9.53,d);}
  var o:Leaf;
  if(size<.001 || (shade && d>17.28)){o.clip=vec4f(2.,2.,2.,1.);return o;}
  let u=a.q.x;
  let v=a.q.y;
  let side=a.form.xy;
  let along=vec2f(-side.y,side.x);
  let tilt=.45*sin(a.axis.z);
  let twist=.37*cos(a.axis.z*2.683);
  let fine=1.-smoothstep(2.76,5.12,d);
  let wing=mix(abs(u),u*u*.76+abs(u)*.24,fine);
  let fold=a.axis.w;
  let rim=fold*wing*(1.+sign(u)*(tilt+twist*v))*(1.+.043*sin(2.237*frame.eyeTime.w+a.axis.z));
  let spine=.018+(.023+.062*abs(tilt)+.071*step(0.,v))*v*v;
  let rise=size*(rim+mix(spine,.028,smoothstep(5.16,9.23,d)));
  var xy=a.origin.xz+(.5*size)*(side*u*a.form.w+along*v);
  let grad=2.*fold*(u*(1.41+fine*.57)+tilt+twist*v)/a.form.w;
  let slope=a.axis.xy+grad*side+2.*(fold*u*twist+.132*v+.03)*along;
  let uv=a.q*.5+.5;
  var under=uv;
  if(shade){
    let sun=frame.dir.xyz;
    let thrown=-sun.xz*(rise*.77/max(.27,sun.y-dot(sun.xz,a.axis.xy)));
    under+=vec2f(dot(thrown,side)/a.form.w,dot(thrown,along))/size;
    xy+=thrown;
  }
  let point=vec3f(xy.x,leafHeight(xy,a)+select(rise,.00118,shade),xy.y);
  return Leaf(project(point),point,normalize(vec3f(-slope.x,1.,-slope.y)),vec4f(uv,under),a.dye,vec3f(a.form.z,d,rise));
}
@vertex fn foliageVS(a:LeafInput)->Leaf{return folded(a,false);}
@vertex fn underVS(a:LeafInput)->Leaf{return folded(a,true);}
@fragment fn litterFS(i:Leaf)->@location(0) vec4f{
  let leaf=textureSample(colors,clamped,i.uv.xy,i32(round(i.style.x)));
  let limit=.418-.106*smoothstep(5.,25.,i.style.y);
  let edge=max(.036,fwidth(leaf.a)*.5);
  let alpha=smoothstep(limit-edge,limit+edge,leaf.a);
  if(alpha<.035){discard;}
  let pigment=leaf.rgb*i.tint.rgb/max(.167,leaf.a);
  let dry=vec3f(1.113,.787,.492)*dot(pigment,vec3f(.314,.584,.102));
  let n=normalize(i.normal);
  let dryDye=mix(pigment,dry,.344*fract(i.tint.w));
  let dyePeak=max(dryDye.r,max(dryDye.g,dryDye.b));
  let dyeExcess=max(0.,dyePeak-.818);
  let dye=dryDye*(1.-dyeExcess*dyeExcess/((.148+dyeExcess)*max(.001,dyePeak)))*(1.-.183*frame.climate.y);
  let c=mix(dye,vec3f(.889,.913,.95),.71*frame.climate.z*smoothstep(.5,.93,n.y));
  let sh=visibility(i.world,n);
  let light=dot(n,frame.dir.xyz);
  let sun=frame.light.rgb*(1.-frame.climate.w)*(1.-.75*frame.climate.x)*sh;
  let fill=mix(vec3f(.277,.317,.388),vec3f(.009,.017,.043),frame.climate.w)*indirect(i.world,n);
  let through=max(0.,-light)*smoothstep(.003,.023,i.style.z);
  let direct=sun*(vec3f(1.083,.962,.834)*max(.0,light)+vec3f(.34,.215,.091)*through);
  return vec4f(c*c*(fill+direct+localLights(i.world,n))*(.89+.11*smoothstep(.001,.021,i.style.z)),alpha);
}
@fragment fn underFS(i:Leaf)->@location(0) vec4f{
  let lod=select(2.81,3.81,textureDimensions(colors).x>256u)+.962*smoothstep(.002,.021,i.style.z);
  let k=i32(round(i.style.x));
  let thrownMask=textureSampleLevel(colors,clamped,i.uv.xy,k,lod).a;
  let contact=textureSampleLevel(colors,clamped,i.uv.zw,k,lod+.615).a;
  let weight=(1.-smoothstep(9.41,17.28,i.style.y));
  if((thrownMask+contact)*weight<.014){discard;}
  let sun=visibility(i.world,vec3f(0.,1.,0.))*(1.-frame.climate.w)*(1.-.75*frame.climate.x);
  return vec4f(0.,0.,0.,min(.74,(.413*thrownMask*sun+.35*contact)*weight));
}

struct Lantern {
  @builtin(position) clip:vec4f, @location(0) q:vec2f, @location(1) gain:vec2f
}
@vertex fn glowVS(@builtin(vertex_index) id:u32,@location(0) center:vec3f,@location(1) emitter:vec2f)->Lantern{
  let delta=center-frame.eyeTime.xyz;
  let dist=max(.01,length(delta));
  let fade=(1.-smoothstep(375.,500.,dist))*exp(-dist*detailFrame.ground.z);
  let w=max(.206,dist*.00185/max(.75,detailFrame.lens.y));
  let q=vec2f(f32(id&1u),f32(id>>1u))*10.-5.;
  var clip=project(center-delta*min(.35,.272/dist));
  let offset=q*w*detailFrame.lens.xy*vec2f(1.,1.-.28*emitter.y);
  clip=vec4f(clip.xy+offset,clip.zw);
  return Lantern(clip,q,vec2f(frame.climate.w*fade,1.-emitter.x));
}
@fragment fn glowFS(i:Lantern)->@location(0) vec4f{
  let d=dot(i.q,i.q);
  let core=exp(-1.35*d)*i.gain.y;
  let halo=.139*exp(-.156*d)+.032*exp(-.051*d);
  let rgb=vec3f(1.,.615,.242)*core+vec3f(1.,.42,.12)*halo;
  return vec4f(rgb*i.gain.x*(1.-smoothstep(15.,25.,d)),1.);
}
`;

export async function createDetails(d,game,surface,layout,lighting,module){
  const detailLayout=d.createBindGroupLayout({entries:[
    {binding:0,visibility:GPUShaderStage.VERTEX,texture:{sampleType:'unfilterable-float'}},
    {binding:1,visibility:GPUShaderStage.VERTEX,buffer:{type:'uniform'}}
  ]});
  const combined=d.createPipelineLayout({bindGroupLayouts:[layout,surface.layout,lighting,detailLayout]});
  const blade=[
    {arrayStride:12,attributes:[{shaderLocation:0,format:'float32x2',offset:0}]},
    {arrayStride:64,stepMode:'instance',attributes:[0,1,2,3].map(i=>({shaderLocation:i+1,format:'float32x4',offset:16*i}))}
  ];
  const lantern=[3,2].map((n,i)=>({arrayStride:n*4,stepMode:'instance',
    attributes:[{shaderLocation:i,format:'float32x'+n,offset:0}]}));
  const pipeline=(vs,fs,buffers,add=false)=>d.createRenderPipelineAsync({
    label:fs,layout:combined,vertex:{module,entryPoint:vs,buffers},
    primitive:{topology:add?'triangle-strip':'triangle-list'},
    fragment:{module,entryPoint:fs,targets:[{format:'rgba16float',blend:{
      color:add?{srcFactor:'one',dstFactor:'one'}:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
      alpha:{srcFactor:'zero',dstFactor:'one'}
    }}]},
    depthStencil:{format:'depth24plus',depthCompare:'less-equal',depthWriteEnabled:fs==='litterFS'}
  });
  const [leaf,shade,halo]=await Promise.all([pipeline('foliageVS','litterFS',blade),
    pipeline('underVS','underFS',blade),pipeline('glowVS','glowFS',lantern,true)]);
  const heights=d.createTexture({size:[24,24],format:'rgba32float',
    usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING});
  const data=new Float32Array(8);
  const constant=d.createBuffer({size:32,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.UNIFORM});
  const group=d.createBindGroup({layout:detailLayout,entries:[
    {binding:0,resource:heights.createView()},{binding:1,resource:{buffer:constant}}
  ]});
  const cells=new Map();
  let grid,revision,domain,index;
  const allocate=(array,type=GPUBufferUsage.VERTEX)=>d.createBuffer({
    size:(array.byteLength+3)&~3,usage:GPUBufferUsage.COPY_DST|type
  });
  // Each litter cell owns one interleaved buffer shared by both passes.
  // GroundView only changes its visible prefix when the frustum changes.
  function instance(g,a){
    let cell=cells.get(g);
    if(!cell){
      const dispose=()=>{
        for(const entry of cell.values())entry.buffer.destroy();
        cells.delete(g);g.removeEventListener('dispose',dispose)
      };
      cell=new Map();cell.dispose=dispose;cells.set(g,cell);g.addEventListener('dispose',dispose)
    }
    let entry=cell.get(a);
    if(!entry){
      entry={buffer:allocate(a.array),version:-1};cell.set(a,entry)
    }
    if(a.version!==entry.version){
      d.queue.writeBuffer(entry.buffer,0,a.array,0,g.instanceCount*(a.stride||a.itemSize));
      entry.version=a.version
    }
    return entry.buffer
  }
  function draw(pass,game,leaves,lanterns,view){
    if(!leaves.length&&!lanterns.length)return;
    const renderer=game.renderer;
    const u=leaves[0]?.material.uniforms;
    if(u){
      const tex=u.sodHeights.value;
      if(tex!==grid||revision!==tex.version){
        d.queue.writeTexture({texture:heights},tex.image.data,{bytesPerRow:24*16},[24,24]);
        grid=tex;revision=tex.version
      }
      u.sodCorner.value.toArray(data);
      if(!domain){
        const g=leaves[0].geometry;
        domain=allocate(g.attributes.position.array);
        d.queue.writeBuffer(domain,0,g.attributes.position.array);
        index=allocate(g.index.array,GPUBufferUsage.INDEX);
        d.queue.writeBuffer(index,0,g.index.array)
      }
    }
    const projection=game.camera.projectionMatrix.elements;
    data[2]=game.light.u.haze.value;data[4]=projection[0];data[5]=projection[5];
    d.queue.writeBuffer(constant,0,data);
    pass.setBindGroup(0,renderer.page(0).group,[view,0]);
    pass.setBindGroup(1,surface.group);pass.setBindGroup(2,renderer.receiver);pass.setBindGroup(3,group);
    if(u){
      pass.setIndexBuffer(index,'uint16');pass.setVertexBuffer(0,domain);
      for(const contact of [false,true]){
        pass.setPipeline(contact?shade:leaf);
        for(const o of leaves){
          const g=o.geometry;
          if(!g.instanceCount||!!o.material.defines?.LEAF_CONTACT!==contact)continue;
          if(contact)o.onBeforeRender();
          const {start,count}=g.drawRange;
          if(contact)o.onAfterRender();
          pass.setVertexBuffer(1,instance(g,g.attributes.leafOrigin.data));
          pass.drawIndexed(Math.min(count,g.index.count-start),g.instanceCount,start);
          renderer.info.render.calls++
        }
      }
    }
    if(lanterns.length){
      pass.setPipeline(halo);
      for(const {geometry:g} of lanterns){
        if(!g.instanceCount)continue;
        pass.setVertexBuffer(0,instance(g,g.attributes.center));
        pass.setVertexBuffer(1,instance(g,g.attributes.emitter));
        pass.draw(4,g.instanceCount);
        renderer.info.render.calls++
      }
    }
  }
  return {draw,destroy(){
    for(const cell of cells.values())cell.dispose();
    heights.destroy();constant.destroy();domain?.destroy();index?.destroy()
  }}
}
