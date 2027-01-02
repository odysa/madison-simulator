import {lastFoliageEdit} from './foliage-upload.js';

// Extend the campus module so litter sees the same ground probes, lights and
// cascade blend as the material below it. The extra group holds the current
// 48 m survey and the lens parameters for the distant lamp billboards.
export const detailsWGSL=`
@group(3) @binding(0) var lawn:texture_2d<f32>;
struct DetailFrame { ground:vec4f, lens:vec4f, wake:array<vec4f,6> }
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
  else{
    // Loose scatter: grow in before the 19 / 31 m cell edge (leaf-fall.js).
    let reach=select(28.5,16.5,frame.lawnInfo.w<.5);
    size*=1.-smoothstep(reach-7.,reach,d);
  }
  var o:Leaf;
  if(size<.001 || (shade && d>17.28) || fract(a.axis.z*7.137)<frame.foliageYear.w){
    o.clip=vec4f(2.,2.,2.,1.);return o;
  }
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
  var rise=size*(rim+mix(spine,.028,smoothstep(5.16,9.23,d)));
  var xy=a.origin.xz+(.5*size)*(side*u*a.form.w+along*v);
  let grad=2.*fold*(u*(1.41+fine*.57)+tilt+twist*v)/a.form.w;
  let slope=a.axis.xy+grad*side+2.*(fold*u*twist+.132*v+.03)*along;
  var normal=normalize(vec3f(-slope.x,1.,-slope.y));
  // Apply the same gust to the leaf and its contact footprint. The six
  // trail samples are stamped in game time, so a paused photo stays still.
  if(d<24.){
    let vel=detailFrame.lens.zw;
    let lateral=vec2f(-vel.y,vel.x);
    let phase=a.axis.z;
    var amount=0.;
    var flank=0.;
    var push=vec2f(0.);
    for(var index=0;index<6;index++){
      let w=detailFrame.wake[index];
      let age=frame.eyeTime.w-w.z;
      if(age<0.||age>2.2||w.w<.5){continue;}
      let rel=a.origin.xz-w.xy;
      let r2=dot(rel,rel);
      let reach=1.35+min(2.1,w.w*.15);
      if(r2>reach*reach*2.6){continue;}
      let env=smoothstep(0.,.08,age)*(1.-smoothstep(.36,2.15,age))*
        exp(-r2/(reach*reach*.48))*clamp(w.w*.16,0.,1.25);
      let lat=dot(rel,lateral);
      let s=select(select(-1.,1.,fract(phase*3.17)>.5),sign(lat),abs(lat)>.06);
      let outwards=smoothstep(.12,.85,abs(lat));
      amount+=env;flank+=env*outwards;
      push+=(lateral*(s*(1.8-.65*outwards))+rel*inverseSqrt(max(.002,r2))*.32-vel*.38)*env;
    }
    if(amount>.002){
      let cap=min(.78,max(.85,frame.eyeTime.y-leafHeight(a.origin.xz,a))*.54)*mix(.58,1.,saturate(flank/amount));
      let lift=min(cap,amount*(.36+.56*fract(phase*1.732)));
      let spin=phase+frame.eyeTime.w*(10.+7.5*fract(phase*.83));
      let drift=push*.78+vec2f(cos(spin),sin(spin))*lift*.34;
      let roll=sin(spin)*min(1.65,lift*3.8);
      let pitch=cos(spin*.79+phase)*min(1.35,lift*3.);
      let cr=cos(roll);let sr=sin(roll);let cp=cos(pitch);let sp=sin(pitch);
      xy=a.origin.xz+drift+.5*size*(side*u*a.form.w*cr+along*v*cp);
      rise+=lift+max(0.,.275*size*(u*a.form.w*sr+v*sp));
      normal=normalize(normal+vec3f(side.x*sr+along.x*sp,cr*cp-1.,side.y*sr+along.y*sp));
    }
  }
  let uv=a.q*.5+.5;
  var under=uv;
  if(shade){
    let sun=frame.dir.xyz;
    let thrown=-sun.xz*(rise*.77/max(.27,sun.y-dot(sun.xz,a.axis.xy)));
    under+=vec2f(dot(thrown,side)/a.form.w,dot(thrown,along))/size;
    xy+=thrown;
  }
  let point=vec3f(xy.x,leafHeight(xy,a)+select(rise,.00118,shade),xy.y);
  return Leaf(project(point),point,normal,vec4f(uv,under),a.dye,vec3f(a.form.z,d,rise));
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
  let dye=dryDye*(1.-dyeExcess*dyeExcess/((.148+dyeExcess)*max(.001,dyePeak)))*(1.-.183*frame.weather.x);
  let c=mix(dye,vec3f(.889,.913,.95),.71*frame.weather.y*smoothstep(.5,.93,n.y));
  let sh=visibility(i.world,n);
  let light=dot(n,frame.dir.xyz);
  let sun=keyRadiance()*sh;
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
  let sun=visibility(i.world,vec3f(0.,1.,0.))*frame.sun.w;
  return vec4f(0.,0.,0.,min(.74,(.413*thrownMask*sun+.35*contact)*weight));
}

struct Lantern {
  @builtin(position) clip:vec4f, @location(0) st:vec2f, @location(1) color:vec3f, @location(2) gain:f32
}
@vertex fn glowVS(@builtin(vertex_index) id:u32,@location(0) source:vec4f,@location(1) tint:vec3f)->Lantern{
  let st=vec2f(f32(id&1u),f32(id>>1u))*2.-1.;
  let toEye=frame.eyeTime.xyz-source.xyz;
  let d=length(toEye);
  // Clear the glass and housing the light comes from.
  let point=source.xyz+toEye/max(d,.01)*min(.45,.3*d);
  let size=max(source.w*(1.+min(1.5,frame.weather.z*130.)),d*.007);
  var clip=project(point);
  clip=vec4f(clip.xy+st*size*detailFrame.lens.xy,clip.zw);
  if(frame.eyeTime.y<0.||source.w<=0.){clip=vec4f(2.,2.,2.,1.);}
  let color=tint*smoothstep(.5,2.4,d);
  let air=exp(-max(0.,distance(frame.eyeTime.xyz,point)-7.)*(detailFrame.ground.z+frame.weather.z)*.62);
  return Lantern(clip,st,color,air*frame.climate.w);
}
@fragment fn glowFS(i:Lantern)->@location(0) vec4f{
  let r=length(i.st);
  if(r>1.){discard;}
  let edge=1.-r;
  let core=exp(-r*r*68.)*1.25;
  let halo=edge*edge*edge*(.24+min(.15,frame.weather.z*11.));
  let peak=min(1.,max(i.color.r,max(i.color.g,i.color.b)));
  let rgb=max(vec3f(0.),(i.color*halo+mix(i.color,vec3f(peak,peak*.94,peak*.82),.48)*core)*i.gain);
  return vec4f(rgb*rgb,0.);
}
`;

export async function createDetails(d,game,surface,layout,lighting,module,count=1){
  const detailLayout=d.createBindGroupLayout({entries:[
    {binding:0,visibility:GPUShaderStage.VERTEX,texture:{sampleType:'unfilterable-float'}},
    {binding:1,visibility:GPUShaderStage.VERTEX,buffer:{type:'uniform'}}
  ]});
  const combined=d.createPipelineLayout({bindGroupLayouts:[layout,surface.layout,lighting,detailLayout]});
  const blade=[
    {arrayStride:12,attributes:[{shaderLocation:0,format:'float32x2',offset:0}]},
    {arrayStride:64,stepMode:'instance',attributes:[0,1,2,3].map(i=>({shaderLocation:i+1,format:'float32x4',offset:16*i}))}
  ];
  const lantern=[4,3].map((n,i)=>({arrayStride:n*4,stepMode:'instance',
    attributes:[{shaderLocation:i,format:'float32x'+n,offset:0}]}));
  const pipeline=(vs,fs,buffers,add=false)=>d.createRenderPipelineAsync({
    label:fs,layout:combined,multisample:{count},vertex:{module,entryPoint:vs,buffers},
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
  // Glow shares the litter uniform. Submit it only when the packed
  // camera, survey, haze or wake bits actually change.
  const data=new Float32Array(32);
  const bits=new Uint32Array(data.buffer),sent=new Uint32Array(bits.length);
  function syncDetail(){
    for(let i=0;i<bits.length;i++)if(bits[i]!==sent[i]){
      d.queue.writeBuffer(constant,0,data);
      sent.set(bits);
      break
    }
  }
  const constant=d.createBuffer({size:data.byteLength,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.UNIFORM});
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
    uploadDetailInstances(d.queue,entry,a,g.instanceCount);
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
    const light=game.light.u;
    light.leafVel.value.toArray(data,6);
    const wakes=light.leafWake.value;
    for(let i=0;i<wakes.length;i++)wakes[i].toArray(data,8+4*i);
    syncDetail();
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
    if(lanterns.length)drawGlow(pass,game,lanterns,view)
  }
  function drawGlow(pass,game,glows,view){
    if(!glows.length)return;
    const renderer=game.renderer;
    const projection=game.camera.projectionMatrix.elements;
    data[2]=game.light.u.haze.value;data[4]=projection[0];data[5]=projection[5];
    syncDetail();
    pass.setBindGroup(0,renderer.page(0).group,[view,0]);
    pass.setBindGroup(1,surface.group);pass.setBindGroup(2,renderer.receiver);pass.setBindGroup(3,group);
    pass.setPipeline(halo);
    for(const {geometry:g} of glows){
      if(!g.instanceCount||!g.attributes.source||!g.attributes.tint)continue;
      pass.setVertexBuffer(0,instance(g,g.attributes.source));
      pass.setVertexBuffer(1,instance(g,g.attributes.tint));
      pass.draw(4,g.instanceCount);
      renderer.info.render.calls++
    }
  }
  return {draw,drawGlow,destroy(){
    for(const cell of cells.values())cell.dispose();
    heights.destroy();constant.destroy();domain?.destroy();index?.destroy()
  }}
}

export function uploadDetailInstances(queue,entry,a,count){
  // Keep any untouched prefix and tail on the GPU even when patchView
  // reorders part of a visible patch. A skipped edit or a non-foliage
  // revision (e.g. a lantern) still needs the whole visible prefix.
  const end=count*(a.stride||a.itemSize);
  let start=entry.uploaded||0,stop=end;
  if(a.version!==entry.version){
    const edit=entry.version>=0&&entry.version+1===a.version&&lastFoliageEdit(a);
    if(edit&&edit.version===a.version){
      if(end<=start)stop=Math.min(end,edit.stop);
      start=Math.min(start,edit.start);
      // A hidden dirty slot cannot be assumed current on re-expansion.
      if(end<edit.stop)entry.uploaded=start
    }else entry.uploaded=start=0;
    entry.version=a.version
  }
  if(stop>start){
    queue.writeBuffer(entry.buffer,start*a.array.BYTES_PER_ELEMENT,a.array,start,stop-start);
    entry.uploaded=Math.max(entry.uploaded||0,stop)
  }
}
