// treeline.js distantStand packs four species into sixteen profiles. Align
// both neighbouring views to this tree's measured fork and canopy instead
// of rotating a single image about the trunk. All fitting runs per vertex.
import {MeshBasicNodeMaterial,Vector2,Vector3,Vector4} from 'three/webgpu';
import {attribute,cameraPosition,float,mix,output,positionGeometry,positionWorld,
  sampler,sharedUniformGroup,texture,uniformArray,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {fogged} from './campus-climate.js';
import {probe} from './campus-daylight.js';
import {marineLight,noise} from './game-lake.js';
import {live} from './campus-uniforms.js';

const fit=wgslFn(`
fn crownRegistration(p:vec3f,front:vec2f,spin:f32,normal:vec3f,tile:f32,flanks:vec4f,span:vec4f,
    shape:vec3f,center:vec4f,axes:vec2f)->mat4x4f{
  let right=vec2f(front.y,-front.x);
  let side=(atan2(front.x,front.y)+.42*(spin*255./127.-1.))*1.27323954+8.;
  let base=floor(side);
  let a=base*.78539816;
  let along=vec2f(cos(a),-sin(a));
  let next=vec2f(along.x+along.y,along.y-along.x)*.70710678;
  let actual=dot(vec2f(normal.z,tile),right);
  let lean=vec2f(dot(shape.xy,along),dot(shape.xy,next))-vec2f(actual);
  let centers=vec2f(dot(flanks.xy,right),dot(flanks.zw,right))*.25;
  var registration=vec4f(dot(center.xy,along),dot(center.xy,next),
                         dot(center.zw,along),dot(center.zw,next))-centers.xxyy;
  let overhang=.168*(registration.xy+registration.zw)-.42*lean;
  registration+=overhang.xyxy;
  let change=vec2f(crownWidth(axes,along),crownWidth(axes,next))-vec2f(crownWidth(span.xy,right));
  let stretch=clamp(.379*change,vec2f(-.178),vec2f(.199))+vec2f(.049*span.w-.053);
  var opening=vec4f(clamp(stretch,vec2f(-.249),vec2f(.233)),span.z*.125,span.w);
  var parallax=vec4f(lean,shape.z,sin(p.x*.837+p.z*1.734));
  var skirt=0.;
  if(normal.y>=14.){
    parallax.z=clamp(shape.z-span.z*.5,.124,.717);
    let low=max(.076,shape.z-.104);
    skirt=max(.064,1.-(1.-low)*(1.-parallax.z)/(1.-shape.z));
    opening.z=low-skirt;
  }
  let bearing=vec4f((normal.y%2.)*8.+base%8.,7.-floor(normal.y*.5),fract(side),skirt);
  return mat4x4f(bearing,parallax,registration,opening);
}
fn crownWidth(shape:vec2f,axis:vec2f)->f32{
  return shape.x*(axis.x*axis.x-axis.y*axis.y)+shape.y*(2.*axis.x*axis.y);
}`);
const balance=wgslFn(`
fn crownTint(id:f32,elevation:f32)->vec4f{
  let am=smoothstep(.275637,.601815,elevation);
  var light=vec3f(1.);var density=0.;
  if(id<5.){
    light=mix(vec3f(1.057,1.013,.951),vec3f(1.132,1.084,.985),am);
    density=-.024;
  }else if(id<10.){
    light=mix(vec3f(.991,.973,.951),vec3f(1.131,1.061,.991),am);
    density=-.112;
  }else if(id<14.){
    light=mix(vec3f(1.018,1.006,.948),vec3f(1.091,1.076,.982),am);
    density=-.087;
  }else{
    light=mix(vec3f(1.068,1.096,1.079),vec3f(1.267,1.294,1.224),am);
    density=.027;
  }
  return vec4f(light-vec3f(1.),density);
}`);
const sampleTree=wgslFn(`
fn crownView(st:vec2f,tint:vec3f,d:f32,season:vec4f,coverage:f32,
   bearing:vec4f,parallax:vec4f,registration:vec4f,opening:vec4f,transfer:vec4f,
   atlas:texture_2d<f32>,s:sampler)->vec4f{
  let t=bearing.z;
  let cell=floor(bearing.xy+vec2f(.5));
  let next=cell+vec2f(select(1.,-7.,cell.x%8.>6.5),0.);
  let junction=smoothstep(.01,parallax.z,st.y);
  let canopy=smoothstep(parallax.z-.01,parallax.z+.33,st.y);
  let bound=1.-abs(st.x*2.-1.);
  let depth=canopy*bound*(.029+.012*parallax.w);
  let upper=smoothstep(.404,.817,st.y);
  let base=clamp(parallax.xy,vec2f(-.057),vec2f(.057))*junction;
  let head=mix(registration.xy,registration.zw,upper)+opening.xy*(st.x-.5);
  let bend=mix(base,clamp(head,vec2f(-.124),vec2f(.124)),canopy)*smoothstep(.014,.237,bound);
  let dx=bend+depth*vec2f(t,t-1.);
  var dy=opening.z*canopy*(1.-smoothstep(.754,.983,st.y));
  if(bearing.w>.01){
    let slope=min((st.y-.05)/(bearing.w-.05),(1.-st.y)/(1.-bearing.w));
    dy=opening.z*max(0.,slope);
  }
  let fade=smoothstep(98.,431.,d);
  let bias=mix(-.852,-.214,fade);
  let a=textureSampleBias(atlas,s,crownCell(cell,st+vec2f(dx.x,dy)),bias);
  let b=textureSampleBias(atlas,s,crownCell(next,st+vec2f(dx.y,dy)),bias);
  let region=sin(dot(st,vec2f(31.,14.))+parallax.w*4.)*sin(st.y*27.-parallax.w);
  let blend=mix(t,smoothstep(0.,1.,t),.311)+.641*region*canopy*t*(1.-t);
  let tree=mix(a,b,blend)*smoothstep(0.,.033,min(bound,2.-2.*st.y));
  let spread=clamp(.194*opening.w-.03,-.134,.161);
  let density=spread*(1.-3.85*blend*(1.-blend))+.119*opening.w-.056+transfer.w;
  var cutoff=mix(.531,.309,fade)+canopy*density*(1.-fade);
  cutoff+=(.016+.034*fade)*(1.-abs(blend*2.-1.))*abs(a.a-b.a);
  cutoff*=mix(.519,1.,canopy);
  var color=tree.rgb/max(tree.a,.089);
  let y=dot(color,vec3f(.242,.67,.088));
  let chroma=max(color.r,max(color.g,color.b))-min(color.r,min(color.g,color.b));
  let wood=(1.-smoothstep(.091,.211,chroma))*(1.-smoothstep(.192,.363,y));
  cutoff*=1.-.682*wood*canopy*(1.-.8*fade);
  let broadleaf=floor(bearing.x/8.+.01)+2.*(7.-floor(bearing.y+.5))<14.;
  let bare=select(0.,season.x,broadleaf);
  if(bare>.01){
    let noise=lakeNoise(st*vec2f(118.,96.)+vec2f(parallax.w*9.));
    cutoff+=bare*canopy*(1.-.8*wood)*(.05+.62*smoothstep(.28,.6,noise));
  }
  let w=clamp(fwidth(tree.a)*.461,.055,.32);
  let alpha=select(step(cutoff,tree.a),smoothstep(max(.018,cutoff-w),cutoff+w,tree.a),coverage>.5);
  let saturation=mix(.952,1.031,smoothstep(.189,.702,y));
  color=mix(vec3f(y),color,saturation);
  color*=mix(vec3f(.936,.945,.959),tint,.65+.35*canopy);
  if(broadleaf){
    if(season.y>=.004){
      let value=dot(color,vec3f(.38,.52,.1));
      color=mix(color,mix(vec3f(.52,.86,.27),vec3f(.78,1.08,.34),season.z)*value,season.y);
    }
    color=mix(color,vec3f(.46,.41,.37)*(.45+.75*dot(color,vec3f(.33,.55,.12))),season.x);
  }
  color*=vec3f(1.)+transfer.rgb*canopy*(1.-.817*fade);
  let sky=.875+.169*smoothstep(.14,.814,st.y);
  let tips=canopy*smoothstep(.32,.711,y);
  return vec4f(color*(sky+.078*tips*(1.-.731*fade)),alpha);
}
fn crownCell(cell:vec2f,st:vec2f)->vec2f{
  return (cell+clamp(st,vec2f(.009,.005),vec2f(.991,.995)))*vec2f(.0625,.125);
}`,[noise]);

// Normalize the GLSL packed arrays once, not once per crown or frame.
// All district meshes read the same 16 baked profiles. r188 interprets
// an ungrouped UniformArrayNode as object-local and uploads it per draw.
// These three tables are immutable for the lifetime of a crown material.
function table(group,buffer,Type,width){
  return uniformArray(Array.from({length:buffer.length/width},(_,i)=>new Type().fromArray(buffer,i*width))).setGroup(group)
}
export function crownMaterial(mesh,src){
  const u=src.uniforms,a=mesh.geometry.attributes;
  if(!u.crowns?.value||!u.modelAxes||!a.flanks||!a.span)return null;
  const m=new MeshBasicNodeMaterial({side:src.side,fog:false,alphaToCoverage:true});
  const root=positionGeometry,st=uv(),axis=attribute('normal','vec3'),tint=attribute('tint','vec4');
  const delta=cameraPosition.xz.sub(root.xz),front=delta.div(delta.length().max(.0001));
  const right=vec2(front.y,front.x.negate());
  const phase=root.x.mul(.378).add(root.z.mul(.529)).add(live(u.time).mul(.787));
  const wind=vec2(.029,.017).mul(phase.sin()).mul(st.y);
  const offset=right.mul(axis.x).mul(st.x.mul(2).sub(1)).add(wind);
  m.positionNode=root.add(vec3(offset.x,0,offset.y));
  const up=vec3(0,1,0),id=axis.y.add(.5).toInt();
  const fill=probe(u,up,root).max(.01).sqrt().clamp(.62,1.094);
  const color=varying(tint.rgb.mul(255/192).mul(mix(vec3(1),fill,float(.57).sub(st.y.mul(.21)))));
  const profiles=sharedUniformGroup('treeProfiles');
  const shape=table(profiles,u.modelInfo.value,Vector3,3).element(id);
  const centers=table(profiles,u.modelCenter.value,Vector4,4).element(id);
  const axes=table(profiles,u.modelAxes.value,Vector2,2).element(id);
  const data=fit(root,front,tint.a,axis,attribute('tile','float'),attribute('flanks','vec4'),
    attribute('span','vec4'),shape,centers,axes);
  const transfer=varying(balance(axis.y,live(u.sun).y));
  const atlas=texture(u.crowns.value);
  const distance=positionWorld.sub(cameraPosition).length();
  const leaf=sampleTree(st,color,distance,live(u.foliageYear),live(u.coverageOn),
    varying(data.element(0)),varying(data.element(1)),varying(data.element(2)),varying(data.element(3)),
    transfer,atlas,sampler(atlas));
  m.maskNode=leaf.a.greaterThanEqual(.018);
  m.outputNode=vec4(output.rgb,leaf.a);
  marineLight(m,u,up,visibility=>{
    const shade=visibility.oneMinus().mul(.236).mul(distance.smoothstep(143,188).oneMinus());
    return fogged(u,leaf.rgb.mul(shade.oneMinus()),vec3(0))
  });
  return m
}
