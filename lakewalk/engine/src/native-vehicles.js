// Match the GL cockpit and traffic finishes without a second scene render.
// Reflections follow world heading. Only reflections of the rider use local axes.
export const vehicleWGSL=`
fn riderWorld(p:vec3f,a:vec2f)->vec3f{
  return vec3f(a.x*p.x-a.y*p.z,p.y,a.y*p.x+a.x*p.z);
}
fn roadEnvironment(r:vec3f,origin:vec3f,sh:f32)->vec3f{
  let noise=paletteAt(31,r.xz*1.13+.165*r.y+origin.xz*.0189).rgb;
  let road=mix(vec3f(.191,.159,.124),vec3f(.617,.594,.554),.74*sh+.19*noise.r);
  let band=mix(road,vec3f(.084,.091,.104),smoothstep(-.493,-.072,r.y));
  let trees=mix(vec3f(.108,.101,.08),vec3f(.498,.276,.113),smoothstep(.389,.759,noise.r));
  let land=mix(band,trees,smoothstep(-.034,.061,r.y));
  let top=.18+(noise.g-.51)*.58+.079*sin(14.*r.x)+.12*(1.-sh);
  return mix(land,campusSky(r)*frame.light.rgb,smoothstep(top-.061,top+.061,r.y));
}
fn riderFinish(i:Vary,id:i32,base:vec3f,n:vec3f,view:vec3f)->vec3f{
  let a=vec2f(cos(obj.extra.w),sin(obj.extra.w));
  let normal=riderWorld(n,a);
  let pos=frame.eyeTime.xyz+riderWorld(i.world,a)-vec3f(0.,.206,0.);
  let sh=sliceShadow(0u,pos,normal);
  let q=reflect(-view,n);
  let r=riderWorld(q,a);
  let day=1.-frame.climate.w;
  let key=frame.light.rgb*vec3f(1.32,1.14,.94)*day*sh*(1.-.56*frame.climate.x-.32*max(frame.climate.y,frame.climate.z));
  let fill=mix(vec3f(.119,.102,.093),vec3f(.344,.381,.423),pow(normal.y*.5+.5,2.))*(.06+.94*day);
  let lit=fill+key*saturate(dot(normal,frame.dir.xyz))+localLights(pos,normal);
  let edge=pow(1.-saturate(dot(n,view)),5.);
  let glint=saturate(dot(r,frame.dir.xyz));
  let uv=i.uv;
  var b=base;
  if((id>=1&&id<=4)||id==7||id==8||id==13||id==14||id==26){
    let paint=id==3||id==14||id==26;
    let metal=select(select(1.,.36,id==4),0.,paint);
    let grain=paletteAt(31,uv*vec2f(.973,3.91)).rgb;
    let ridge=select(0.,sin(113.0973*uv.x)*(1.-smoothstep(.01,.04,fwidth(uv.x))),id==8);
    b*=.93+.128*grain.g+.119*ridge;
    let side=abs(q.x);
    let rider=smoothstep(.24,.73,q.z)*(1.-smoothstep(-.22,.51,q.y));
    let sleeves=smoothstep(.152,.411,side)*(1.-smoothstep(.675,.85,side));
    var env=roadEnvironment(r,pos,sh);
    env=mix(env,vec3f(.097,.128,.161),rider*(.169+.713*sleeves));
    let spec=mix(mix(vec3f(.04),b*b,metal),vec3f(1.),.79*edge);
    let power=select(97.,32.,id==7||id==8||id==13);
    return b*b*lit*(1.-metal)+spec*(env*env*(.057+.82*day)+key*1.8*pow(glint,power));
  }
  if(id==5){
    let seam=abs(uv.x-.149);
    let stitch=abs((uv.x-.149)*.134-(abs(fract(uv.y*11.5)-.5)-.25)*.0121);
    b*=paletteAt(47,uv.yx*vec2f(.938,.92)).rgb*(.46+.54*smoothstep(.003,.011,seam));
    b=mix(b,vec3f(.805,.631,.408),.77*(1.-smoothstep(.00046,.00103+fwidth(stitch),stitch)));
  }
  if((id>=9&&id<=11)||(id>=15&&id<=17)){
    let thread=uv.x*114.+uv.y*63.;
    let weave=sin(thread*6.283)*(1.-smoothstep(.16,.64,fwidth(thread)));
    b=mix(b,vec3f(dot(b,vec3f(.28,.57,.15))),.34)*(.781+.23*paletteAt(31,uv*3.).g+.058*weave);
    return b*b*lit+.022*edge*fill;
  }
  return b*b*lit+select(.012,.064,id==5)*key*pow(glint,28.);
}
fn trafficSeal(id:i32,uv:vec2f)->f32{
  if(id== -8){
    let pillar=1.-smoothstep(.046,.061,abs(uv.x+.194+.119*uv.y));
    let rear=1.-smoothstep(.011,.018,abs(uv.x+1.19+.092*uv.y));
    return max(max(pillar,rear),1.-smoothstep(.013,.057,min(uv.y,1.-uv.y)));
  }
  return select(0.,1.-smoothstep(.011,.075,min(uv.y,1.-uv.y)),id== -1);
}
`;
