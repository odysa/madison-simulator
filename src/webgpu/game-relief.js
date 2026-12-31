// World-space relief from surface.js and closeup.js. Shared by terrain,
// bark and architecture, so texture gradients stay consistent across banks.
export const reliefNormal=`
fn tangentMap(n:vec3f,dx:vec3f,dy:vec3f,sx:vec2f,sy:vec2f,rg:vec2f,gain:f32)->vec3f{
  let orientation=sign(sx.x*sy.y-sx.y*sy.x);
  var t=dx*sy.y-dy*sx.y;
  var b=dy*sx.x-dx*sy.x;
  t-=n*dot(n,t);b-=n*dot(n,b);
  t*=orientation*inverseSqrt(max(1e-17,dot(t,t)));
  b*=orientation*inverseSqrt(max(1e-17,dot(b,b)));
  let offset=rg*2.-1.;
  return normalize(n*sqrt(max(.157,1.-dot(offset,offset)))+(t*offset.x+b*offset.y)*gain);
}

fn raised(n:vec3f,dx:vec3f,dy:vec3f,height:f32,strength:f32)->vec3f{
  let a=cross(dy,n);
  let b=cross(n,dx);
  let det=dot(a,dx);
  let displacement=(dpdx(height)*a+dpdy(height)*b)*strength*sign(det);
  return normalize(n-displacement/max(abs(det),.000001));
}
`;
export const scannedRelief=reliefNormal+`
// closeup.js. Return the hit and displaced UV. All taps use the original
// footprint even as the ray advances across the surface.
fn closeHit(scan:texture_2d_array<f32>,filters:sampler,id:i32,start:vec2f,sx:vec2f,sy:vec2f,
  dx:vec3f,dy:vec3f,n:vec3f,eye:vec3f,d:f32,depth:f32,settings:vec2f)->mat2x4f{
  var st=start;
  let fade=1.-smoothstep(2.6,8.5,d);
  if(settings.x>.5&&fade>.01){
    let s=cross(dy,n);
    let t=cross(n,dx);
    let det=dot(dx,s);
    var shift=(sx*dot(s,eye)+sy*dot(t,eye))*sign(det)/max(abs(det),1e-10);
    shift*=depth*fade/max(.29,dot(eye,n));
    shift*=min(1.,.032/max(length(shift),1e-6));
    let dz=1./select(5.,9.,settings.x>1.5);
    var z=1.;
    var diff=0.;
    var prev=0.;
    var probe=st+shift*.47;
    let du=shift*dz;
    for(var j=0;j<10;j++){
      let h=textureSampleGrad(scan,filters,probe,id,sx,sy).a*1.27-.257;
      diff=z-saturate(h);
      if(diff<=0.||z<.0001){break;}
      prev=diff;probe-=du;z-=dz;
    }
    st=probe+du*saturate(-diff/max(.0001,prev-diff));
  }
  var hit=textureSampleGrad(scan,filters,st,id,sx,sy);
  let texels=max(length(sx),length(sy))*f32(textureDimensions(scan,0).x);
  let close=settings.y*(1.-smoothstep(.342,1.174,texels));
  if(close>.002&&id<7){
    var rate=mat2x2f(4.91,2.89,-2.89,4.91);
    if(id<2){rate=mat2x2f(5.,0.,0.,4.);}
    let at=rate*st+vec2f(.548,.217);
    let grain=textureSampleGrad(scan,filters,at,id,rate*sx,rate*sy);
    let soft=textureSampleLevel(scan,filters,at,id,4.17);
    let band=grain-soft;
    let micro=dot(band,vec4f(.329,.57,.101,.327));
    let strength=select(select(select(.186,.349,id==5),.533,id==6),.381,id<2);
    hit=vec4f(hit.rgb*(1.+clamp(micro,-.322,.303)*strength*close),clamp(hit.a+.163*band.a*close,.005,.996));
  }
  return mat2x4f(hit,vec4f(st,0.,0.));
}
`;
