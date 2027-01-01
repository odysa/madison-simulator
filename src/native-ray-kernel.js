// Same threaded BVH and 24-bit material packing as ray-shader.js. Offsets
// count vec4 records in the storage buffer, including the moving tail.
export const rayKernel=`
struct RayHit {
  range:f32,
  normal:vec3f,
  diffuse:vec3f,
  layer:f32,
}
fn rayCoord(f:f32)->vec2f{
  let bits=u32(f);
  return vec2f(vec2u(bits>>12u,bits&4095u))/4095.;
}
fn rayColor(f:f32)->vec3f{
  let bits=u32(f);
  return vec3f(vec3u(bits>>16u,(bits>>8u)&255u,bits&255u))/255.;
}
// The Terrace's punched metal needs the same holes on a reflected ray as
// in stamp.js. Ray travel substitutes for the raster pass's UV derivatives.
fn rayStamp(tile:f32,uv:vec2f,footprint:f32)->bool{
  let q=uv-.5;
  let radius=length(q);
  if(tile>31.5){
    let net=abs(fract(vec2f(q.x+q.y,q.x-q.y)*34.)-.5);
    let mesh=max(net.x,net.y)-.357+smoothstep(.0032,.0088,footprint)*.373;
    return radius<=.5&&(radius>.454||mesh>=0.);
  }
  let count=select(22.,16.,tile>30.5);
  let rays=atan2(q.y,q.x+.000001)*.15915494*count;
  let d=abs(fract(rays+.5)-.5)*6.28318531/count*radius;
  let lo=select(.151,.164,tile>30.5);
  let hi=select(.463,.427,tile>30.5);
  let t=saturate((radius-lo)/(hi-lo));
  let cut=(.016+.009*t)*pow(max(0.,4.*t*(1.-t)),.708);
  return radius<=.499&&radius>=.006&&max(d-cut,max(lo-radius,radius-hi))>=0.;
}
fn rayWall(col:vec3f,p:vec3f,n:vec3f,sub:vec2f,id:i32,mip:f32)->vec3f{
  let layer=select(id,(id-100)/4,id>=100);
  if(layer<1||layer>15){return col;}
  let m=select(vec2f(dot(p.xz,vec2f(n.z,-n.x)),p.y),p.xz,abs(n.y)>.82);
  let uv=m/select(3.3,1.04,layer==7);
  var base=textureSampleLevel(palette,repeating,uv,layer,mip).rgb;
  if(layer==7){base*=vec3f(.971,.86,.82);}
  if(layer==8||layer==9){
    base=mix(base,textureSampleLevel(palette,repeating,uv,46,mip).rgb,.451);
  }
  if(id>=100){
    let bay=textureSampleLevel(palette,repeating,(sub-.5)*48.,16+(id-100)%4,mip);
    base=mix(base,bay.rgb,bay.a);
  }
  return col*base;
}
fn rayMip(t:f32)->f32{
  return clamp(log2(max(1.,t*1.05)),.81,3.48);
}
fn rayTrace(origin:vec3f,dir:vec3f,start:f32,farLimit:f32,shadow:bool)->RayHit{
  var closest=RayHit(farLimit,vec3f(0.,1.,0.),vec3f(0.),0.);
  let recip=select(vec3f(-1.),vec3f(1.),dir>=vec3f(0.))/max(abs(dir),vec3f(1.e-8));
  let stationary=u32(params.header.x);
  var node=u32(params.moving.x);
  var end=select(stationary,u32(params.moving.y),params.moving.y>.5);
  var wall=-1;
  var wallUV=vec2f(0.);
  // Start with the refitted actors, then test the static tree against
  // the same closest distance. Skip links avoid a stack per invocation.
  for(var visit=0;visit<384;visit++){
    if(node>=end){
      if(end==stationary||stationary==0u){break;}
      node=0u;
      end=stationary;
    }
    let lo=rayAtlas[node];
    let hi=rayAtlas[node+1u];
    let a=(lo.xyz-origin)*recip;
    let b=(hi.xyz-origin)*recip;
    let t0=min(a,b);
    let t1=max(a,b);
    let enter=max(start,max(t0.x,max(t0.y,t0.z)));
    let leave=min(closest.range,min(t1.x,min(t1.y,t1.z)));
    if(enter>leave){node=u32(lo.w);continue;}
    if(hi.w==0.){node+=2u;continue;}
    node=u32(lo.w);
    let f=u32(hi.w);
    let first=end+4u*(f>>3u);
    let count=f&7u;
    for(var k=0u;k<count;k++){
      let o=first+4u*k;
      let v0=rayAtlas[o];
      let e1=rayAtlas[o+1u];
      let e2=rayAtlas[o+2u];
      // Two-sided intersection. Reject holes before updating closest.
      let pv=cross(dir,e2.xyz);
      let det=dot(e1.xyz,pv);
      if(abs(det)<.00000016){continue;}
      let delta=origin-v0.xyz;
      let u=dot(delta,pv)/det;
      if(u<0.||u>1.){continue;}
      let qv=cross(delta,e1.xyz);
      let v=dot(dir,qv)/det;
      if(v<0.||u+v>1.){continue;}
      let t=dot(e2.xyz,qv)/det;
      if(t<start||t>=closest.range){continue;}
      if(shadow&&e1.w==0.){
        closest.range=t;
        closest.layer=0.;
        continue;
      }
      let info=rayAtlas[o+3u];
      var col=rayColor(v0.w);
      if(info.z==1.&&info.y>0.){
        let ground=(1.-u-v)*col+u*rayColor(e2.w)+v*rayColor(info.x);
        col=mix(ground,rayColor(info.y),2.456*min(1.-u-v,min(u,v)));
      }else if(abs(e1.w)>.5||info.z==2.){
        let uv=(1.-u-v)*rayCoord(e2.w)+u*rayCoord(info.x)+v*rayCoord(info.y);
        if(e1.w< -.5){
          if(!rayStamp(-e1.w,uv,t*.00056)){continue;}
        }else if(e1.w>.5){
          let sprig=textureSampleLevel(palette,repeating,uv,i32(e1.w),rayMip(t));
          if(sprig.a<.37){continue;}
          let premul=e1.w>=48.||(e1.w>=32.&&e1.w<=35.)||(e1.w>=40.&&e1.w<=43.);
          col*=sprig.rgb/select(1.,sprig.a,premul);
        }else{wallUV=uv;}
      }
      wall=select(-1,i32(info.w),info.z==2.);
      closest=RayHit(t,normalize(cross(e1.xyz,e2.xyz))*sign(det),min(col,vec3f(1.)),e1.w);
    }
  }
  if(!shadow&&wall>=1){
    let p=origin+dir*closest.range;
    closest.diffuse=rayWall(closest.diffuse,p,closest.normal,wallUV,wall,rayMip(closest.range));
  }
  return closest;
}
`;
