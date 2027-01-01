// Match the authored Terrace stamp profile in both color and shadow passes.
// Material-local tile numbers are not global palette indices.
export const enamelWGSL=`
fn enamelMask(tile:f32,uv:vec2f)->f32 {
  if(tile>47.5){return paletteAt(i32(tile+.5),uv).a+.08;}
  if(tile<=29.5){return 1.;}
  let q=uv-.5;
  let radius=length(q);
  if(tile>31.5){
    let net=abs(fract(vec2f(q.x+q.y,q.x-q.y)*34.)-.5);
    let footprint=max(length(dpdx(uv)),length(dpdy(uv)));
    let mesh=max(net.x,net.y)-.357+smoothstep(.0032,.0088,footprint)*.373;
    return step(0.,min(select(mesh,1.,radius>.454),.5-radius));
  }
  let count=select(22.,16.,tile>30.5);
  let rays=atan2(q.y,q.x+.000001)*.15915494*count;
  let d=abs(fract(rays+.5)-.5)*6.28318531/count*radius;
  let lo=select(.151,.164,tile>30.5);
  let hi=select(.463,.427,tile>30.5);
  let t=saturate((radius-lo)/(hi-lo));
  let cut=(.016+.009*t)*pow(max(0.,4.*t*(1.-t)),.708);
  return step(0.,min(min(.499-radius,radius-.006),max(d-cut,max(lo-radius,radius-hi))));
}
`;
export const architectureWGSL=`${enamelWGSL}
fn cedarDeck(uv:vec2f)->vec3f {
  let row=floor(uv.y);
  let f=campusHash(vec2f(row,23.));
  let section=floor(uv.x+f);
  let k=campusHash(vec2f(139.4+section,row));
  let plankY=(23.9+49.91*floor(k*9.)+42.*fract(uv.y))/512.;
  let q=vec2f(uv.x+f+campusHash(vec2f(row,section)),plankY);
  let freq=vec2f(1.,42./512.);
  let wood=textureSampleGrad(colors,repeating,q,44,dpdx(uv)*freq,dpdy(uv)*freq).rgb;
  let h=fwidth(uv.y);
  let edge=abs(fract(uv.y+.5)-.5);
  let seam=(1.-smoothstep(.006,.021+h*.79,edge))*(1.-smoothstep(.04,.65,h));
  let dotUV=vec2f((fract(uv.x*5.61+.004*f)-.5)*4.,abs(fract(uv.y)-.5)-.283);
  let nail=(1.-smoothstep(.018,.038+.4*min(.2,h),length(dotUV)))*(1.-smoothstep(.026,.14,h));
  let cut=abs(fract(uv.x+f+.5)-.5);
  let join=(1.-smoothstep(.0005,.0018+.76*fwidth(uv.x),cut))*(1.-smoothstep(.002,.021,fwidth(uv.x)));
  return wood*(.879+.104*f+.165*paletteAt(31,uv*vec2f(.471,.039)).g-.562*max(seam,join)-.414*nail);
}
// The same four apertures as window-lod.js. Return negative alpha for
// masonry outside the opening, otherwise the fraction occupied by glass.
fn aperture(style:i32,uv:vec2f)->vec4f{
  var rect=vec4f(127.,90.,258.,312.);
  if(style==1){rect=vec4f(95.,72.,322.,337.);}
  if(style==2){rect=vec4f(17.,54.,478.,360.);}
  if(style==3){rect=vec4f(110.,48.,292.,381.);}
  let cell=fract(uv);
  let q=(vec2f(cell.x,1.-cell.y)*512.-rect.xy)/rect.zw;
  let delta=min(q,1.-q)*rect.zw;
  var rim=min(delta.x,delta.y);
  if(style==3&&q.y*rect.w<rect.z*.5){
    rim=rect.z*.5-length(vec2f((q.x-.5)*rect.z,q.y*rect.w-rect.z*.5));
  }
  if(rim<0.){return vec4f(-1.);}
  let pixel=length(fwidth(uv))*173.;
  let aa=clamp(pixel,.5,7.);
  let flange=select(10.18,8.147,style>=2);
  let trim=select(vec3f(.793,.759,.691),vec3f(.166,.184,.182),style>=2);
  let divisions=select(select(2.,4.,style==2),3.,style==1||style==3);
  let x=abs(fract(q.x*divisions+.5)-.5)/divisions;
  var y=min(min(abs(q.y-.26),abs(q.y-.73)),abs(q.y-.5)*.64);
  if(style==1){y=min(abs(q.y-.33),abs(q.y-.64));}
  if(style==2){y=abs(q.y-.66);}
  if(style==3){y=min(min(abs(q.y-.4),abs(q.y-.62)),abs(q.y-.8));}
  let w=select(2.41,3.018,style>=2);
  let bars=smoothstep(w-aa,w+aa,min(x*rect.z,y*rect.w));
  let field=smoothstep(flange-aa,flange+aa,rim)*mix(bars,.922,smoothstep(6.,24.,pixel));
  return vec4f(mix(vec3f(.095),trim,smoothstep(2.,4.+aa*.46,rim)),field);
}
`;

export const streetWGSL=`
fn signalStrip(p:vec2f,a:vec2f,b:vec2f)->f32{
  let ba=b-a;
  return length(p-a-ba*saturate(dot(p-a,ba)/dot(ba,ba)));
}
fn countdown(p:vec2f,d:i32,aa:f32)->f32{
  let q=abs(p);
  let top=p.y>0.;
  let left=select(d==0||d==2||d==6||d==8,d!=1&&d!=2&&d!=3&&d!=7,top);
  let side=select(left,select(d!=2,d!=5&&d!=6,top),p.x>0.);
  let horizontal=select(d!=1&&d!=4&&(top||d!=7),d!=0&&d!=1&&d!=7,q.y<.057);
  let a=select(1.,max(abs(q.x-.047),abs(q.y-.058)-.044),side);
  let b=select(1.,max(abs(q.y-select(.115,0.,q.y<.057)),q.x-.037),horizontal);
  return 1.-smoothstep(.007-aa,.011+aa,min(a,b));
}
fn walkFace(uv:vec2f,phase:f32,seconds:f32)->vec3f{
  let p=(uv-.5)*vec2f(.568,.439);
  let aa=clamp(.175*length(fwidth(uv)),.001,.042);
  let walk=phase>1.5&&seconds>12.;
  let flash=phase>1.5&&!walk;
  let stop=vec3f(1.15,.232,.052);
  var lit=vec3f(.053,.061,.063);
  if(p.x<0.){
    let a=p+vec2f(.135,0.);
    var d=1.;
    if(walk){
      d=length(a-vec2f(-.027,.126))-.028;
      d=min(d,signalStrip(a,vec2f(-.016,.068),vec2f(.003,-.018))-.029);
      d=min(d,signalStrip(a,vec2f(-.088,.008),vec2f(-.022,.074))-.014);
      d=min(d,signalStrip(a,vec2f(-.013,.074),vec2f(.061,.05))-.015);
      d=min(d,signalStrip(a,vec2f(.061,.05),vec2f(.079,-.004))-.014);
      d=min(d,signalStrip(a,vec2f(-.003,-.014),vec2f(-.078,-.14))-.019);
      d=min(d,signalStrip(a,vec2f(.002,-.019),vec2f(.072,-.139))-.02);
    }else if(!flash||fract(seconds)>.4){
      d=max(abs(a.x-.012)-.072,abs(a.y+.035)-.076);
      d=min(d,signalStrip(a,vec2f(-.09,.011),vec2f(-.043,-.075))-.023);
      d=min(d,max(abs(a.x-.011)-.053,abs(a.y+.119)-.023));
      let i=clamp(floor((a.x+.065)*26.),0.,3.);
      d=min(d,signalStrip(a,vec2f(i*.038-.046,.023),vec2f(i*.038-.048,.144-abs(i-1.4)*.022))-.014);
    }
    lit+=select(stop,vec3f(1.16,1.17,1.13),walk)*(1.-smoothstep(-aa,aa,d));
  }else if(flash){
    let digit=i32(ceil(seconds));
    if(p.x>.133){lit+=stop*countdown(p-vec2f(.198,0.),digit%10,aa);}
    else if(digit>=10){lit+=stop*countdown(p-vec2f(.068,0.),1,aa);}
  }
  return lit;
}
fn signalFace(id:i32,uv:vec2f,phase:f32)->vec3f{
  let p=uv-.5;
  let q=select(p,vec2f(-p.y,p.x),id>=22)*vec2f(1.49,.703);
  let aa=clamp(.175*length(fwidth(uv)),.001,.042);
  let edge=length(max(abs(q)-vec2f(.648,.255),vec2f(0.)));
  let border=smoothstep(.028-aa,.04+aa,edge);
  let slot=clamp(floor(q.x/.393+1.5),0.,2.);
  let r=length(q-vec2f(.393*(slot-1.),0.));
  let light=select(select(vec3f(1.37,.209,.055),vec3f(1.35,.724,.036),slot>.5),vec3f(.019,1.072,.814),slot>1.5);
  let plate=mix(vec3f(.078),vec3f(1.03,.767,.093),border);
  let face=select(light*.134,light+.12*(1.-smoothstep(0.,.163,r)),abs(slot-phase)<.5);
  return mix(plate,face,1.-smoothstep(.144-aa,.15+aa,r));
}
fn benchGrain(uv:vec2f,end:bool)->f32{
  let q=uv*vec2f(1.13,4.6);
  let cell=floor(q);
  let center=.26+.48*vec2f(campusHash(cell),campusHash(cell+7.3));
  let delta=(fract(q)-center)*vec2f(2.4,1.);
  let knot=length(delta);
  let bend=select((1.-smoothstep(.015,.245,knot))*step(.52,campusHash(cell+2.5)),0.,end);
  let warp=paletteAt(31,uv*vec2f(.48,1.2)).b;
  let grain=select(vec2f(uv.x*.37,uv.y*3.8+delta.y*bend*.98+.18*warp),
    vec2f(uv.x*2.,length(uv+vec2f(.023,.083))*5.+.036*warp),end);
  let fibres=paletteAt(31,grain).rgb;
  let pore=paletteAt(37,grain*vec2f(2.8,3.3)).g;
  let ring=grain.y*10.5+fibres.r*.29;
  let latewood=smoothstep(.32,.98,cos(6.283185*ring))*(1.-smoothstep(.15,.49,fwidth(ring)));
  return .72*(fibres.g-.52+.47*(pore-.6))-.31*bend*(1.-smoothstep(.032,.096,knot))+.145*latewood+.23*(warp-.5);
}
`;
