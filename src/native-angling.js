import {netAxis,netNeck} from './fishing-gear.js';

// Rig transforms and short-lived disturbance marks share the existing
// pose buffer. Each draw gets its own range until the encoder is submitted.
function reserve(renderer,data,k,count){
  const start=renderer.bones;
  if(16*(start+count)>renderer.skin.length)throw Error('No space for fishing pose');
  renderer.bones+=count;
  data[k+29]=start;
  return start*16
}
export function writeAngling(r,kind,u,data,k){
  if(kind===49)return;
  if(kind===52){
    data[k+24]=u.clock.value;
    data[k+25]=u.pxScale.value;
    u.mirrorCenter.value.toArray(data,k+32);
    u.mirrorAxis.value.toArray(data,k+36);
    const marks=u.mark.value;
    const start=reserve(r,data,k,Math.ceil(marks.length/4));
    for(let j=0;j<marks.length;j++)marks[j].toArray(r.skin,start+j*4);
    return
  }
  u.eyePose.value.toArray(data,k+32);
  if(kind===50){
    u.curve.value.toArray(data,k+16);
    data[k+18]=u.dressed.value;data[k+19]=u.shaftTravel.value;
    data[k+24]=u.captured.value;data[k+25]=u.floating.value;data[k+26]=u.immersion.value;
    let offset=reserve(r,data,k,13);
    for(const m of u.rig.value){m.toArray(r.skin,offset);offset+=16}
    for(const m of u.joints.value){m.toArray(r.skin,offset);offset+=16}
    u.shaft.value.toArray(r.skin,offset);
    u.bail.value.toArray(r.skin,offset+16);
    r.skin.set(netAxis,offset+32);r.skin.set(netNeck,offset+36);
    u.hands.value[0].toArray(r.skin,offset+40);
    u.hands.value[1].toArray(r.skin,offset+44)
  }else if(kind===51){
    u.motion.value.toArray(data,k+24);
    u.flecks.value.toArray(data,k+16);
    data[k+18]=u.rows.value;data[k+19]=u.shoulder.value;
    data[k+21]=u.species.value;data[k+22]=u.onWater.value;data[k+23]=u.immersion.value
  }
}

export const anglingWGSL=`
@group(0) @binding(2) var<storage,read> rigs:array<mat4x4f>;

fn lineVertex(v:Vertex)->Point{
  let screen=frame.counts.xy;
  let tangent=v.uv*screen*vec2f(frame.vp[0].x,frame.vp[1].y);
  let axis=tangent/max(.001,length(tangent));
  let side=v.n.w;
  let breadth=mix(1.12,.807,smoothstep(.74,5.,-v.p.z));
  var clip=clipAt(v.p);
  clip+=vec4f(vec2f(-axis.y,axis.x)*breadth*2.*side*clip.w/screen,0.,0.);
  let h=(boat.transform*vec4f(v.p,1.)).y;
  let glint=.54+.32*axis.x+.13*axis.y;
  return Point(clip,v.p,v.n.xyz,v.uv,v.coat,v.p,vec4f(side,h,glint,smoothstep(1.2,9.,-v.p.z)));
}

fn rodVertex(v:Vertex)->Point{
  let b=u32(boat.state.y);
  let joint=u32(round(v.hinge.x));
  var p=v.p;
  var n=v.n.xyz;
  let tile=v.coat.w;
  let dressed=boat.base.z>.5;
  var out:Point;
  if(tile==10.&&dressed){out.pos=vec4f(2.,2.,2.,1.);return out;}
  if(tile==10.||tile==11.){
    let arm=b+select(8u,6u,p.x<0.);
    var rest=p-vec3f(sign(p.x)*.29,0.,0.);
    if(dressed){rest.z+=.7*max(0.,rest.z-.008);}
    let t=smoothstep(.207,.348,rest.z);
    let elbow=rigs[arm]*(1.-t)+rigs[arm+1u]*t;
    let f=smoothstep(.006,select(.104,.036,dressed),rest.z);
    let cuff=mat3x3f(1.,0.,0.,0.,.913,.408,0.,-.408,.913);
    p=mix(rigs[arm][3].xyz+cuff*rest,(elbow*vec4f(rest,1.)).xyz,f);
    n=normalize(mix(cuff*n,(elbow*vec4f(n,0.)).xyz,f));
  }
  // Bend the upper blank and every guide together, compensating the
  // chord so that the tip and the line stay at the same point.
  if(joint==0u&&p.z< -.154){
    let t=saturate((-.154-p.z)/1.68);
    let curve=boat.base.xy;
    let tangent=curve*t*(.74+1.89*t)/1.68;
    let advance=.432*dot(curve,curve)*t*t*t;
    p+=vec3f(curve*t*t*(.37+.63*t),advance+dot(tangent,p.xy));
    n.z+=dot(tangent,n.xy);
  }
  var local=boat.model;
  let anchors=rigs[b+12u];
  if(joint<6u){local=rigs[b+joint];}
  if(joint==8u){local=rigs[b+11u];}
  if(joint==7u){
    let axis=anchors[0].xyz;
    let gap=dot(p-anchors[1].xyz,axis);
    p+=axis*boat.base.w*smoothstep(.008,.023,gap);
    local=rigs[b+10u];
  }
  let eye=local*vec4f(p,1.);
  let world=(boat.transform*eye).xyz;
  let normal=normalize((boat.transform*local*vec4f(n,0.)).xyz);
  let a=anchors[2].xyz-eye.xyz;
  let c=anchors[3].xyz-eye.xyz;
  let ray=(transpose(boat.transform)*vec4f(frame.dir.xyz,0.)).xyz;
  let da=dot(a,ray);
  let dc=dot(c,ray);
  let grab=max(smoothstep(0.,.059,da)*(1.-smoothstep(.037,.063+.048*max(da,0.),length(a-da*ray))),
    smoothstep(0.,.059,dc)*(1.-smoothstep(.037,.063+.048*max(dc,0.),length(c-dc*ray))));
  let shade=.49+.51*smoothstep(.003,.083,min(length(a),length(c))-.031);
  return Point(clipAt(eye.xyz),world,normal,v.uv,v.coat,v.p,vec4f(grab,shade,0.,0.));
}

fn fishVertex(v:Vertex)->Point{
  let x=v.p.x+.5;
  let tail=smoothstep(.19,1.,x);
  let motion=boat.extra;
  let phase=motion.x-4.7*x;
  let wave=sin(phase);
  let bend=motion.y*tail;
  var p=v.p;
  var n=v.n.xyz;
  let tile=v.coat.w;
  let r=2.*abs(p.x);
  let arch=.186*motion.w;
  p.z+=bend*wave+.026*motion.w*tail+arch*pow(r,3.37);
  n.x-=6.74*arch*sign(p.x)*pow(r,2.37)*n.z;
  p.y+=bend*.24*cos(phase-.56);
  p.x-=bend*bend*1.86;
  n.x-=bend*(1.82*wave-4.7*cos(phase))*n.z;
  if(tile==1.||tile==2.){p.z+=sign(p.z)*.00164*motion.z;}
  if(tile==3.){p.y-=.00268*motion.z*(1.-smoothstep(.02,.16,x));}
  if(tile==8.){p.z+=sign(p.z)*.0081*v.uv.y*motion.z;}
  let q=boat.model*vec4f(p,1.);
  var world=q.xyz;
  n=normalize((boat.model*vec4f(n,0.)).xyz);
  if(boat.params.z<.5){
    world=(boat.transform*q).xyz;
    n=(boat.transform*vec4f(n,0.)).xyz;
  }
  return Point(clipAt(q.xyz),world,n,v.uv,v.coat,v.p,vec4f(0.));
}

fn swell(p:vec2f)->f32{
  let phase=p.x*vec3f(1.33,-1.91,-1.76)+p.y*vec3f(2.04,1.1,-2.84)-frame.eyeTime.w*vec3f(4.89,4.65,5.72);
  let d=distance(p,frame.eyeTime.xz);
  return dot(vec3f(.0081,.0043,.0029),sin(phase))*(1.-smoothstep(5.1,13.8,d));
}
fn mirror(p:vec3f)->vec2f{
  let h=max(0.,p.y);
  return mix(p.xz,frame.eyeTime.xz,h/(max(.1,frame.eyeTime.y)+h));
}
fn billboard(p:vec3f,offset:vec2f)->vec4f{
  let m=frame.vp;
  let scale=vec2f(length(vec3f(m[0].x,m[1].x,m[2].x)),length(vec3f(m[0].y,m[1].y,m[2].y)));
  return clipAt(p)+vec4f(offset*scale,0.,0.);
}
fn splashVertex(v:Vertex)->Point{
  var o:Point;
  o.pos=vec4f(-2.,-2.,0.,1.);
  let clock=boat.extra.x;
  let px=boat.extra.y;
  let q=v.p.xy;
  o.uv=q;
  if(v.n.w< -.5){
    let center=boat.transform[0].xyz;
    let axis=boat.transform[1];
    if(axis.w<.001){return o;}
    let head=mirror(center-axis.xyz);
    let tail=mirror(center+axis.xyz);
    let chord=tail-head;
    let across=vec2f(-chord.y,chord.x)/max(.001,length(chord));
    let h=center.y+axis.y*1.21*q.x;
    let w=axis.w*.288+.029+.16*max(h,0.);
    let at=.5*(head+tail)+.653*chord*q.x+w*across*q.y;
    let d=distance(at,frame.eyeTime.xz);
    let power=smoothstep(-.107*axis.w,.15*axis.w,h)*(1.-smoothstep(8.,16.,d));
    o.aux=vec4f(clock,power,-1.,0.);
    o.pos=clipAt(vec3f(at.x,swell(at)+.007+.00026*d,at.y));
    return o;
  }
  let slot=u32(v.n.w);
  let mark=rigs[u32(boat.state.y)+slot/4u][slot%4u];
  let age=clock-mark.z;
  let power=abs(mark.w);
  let spray=v.hinge;
  if(power<.001||age<0.||age>2.31){return o;}
  o.aux=vec4f(age,power,spray.z,spray.w);
  if(spray.z< -1.5){
    if(mark.w>=0.||age>.229){return o;}
    let t=age/.229;
    let arc=sin(3.14159*t);
    let at=mark.xy+spray.xy*(.077*q.x+.28*(t-.5));
    let p=vec3f(at.x,swell(at)+.009+.039*arc+.024*(1.-2.*t)*q.x,at.y);
    let pixel=clipAt(p).w*px;
    o.pos=billboard(p,vec2f(0.,q.y*(.013+.48*pixel)));
    o.aux.y=arc*clamp(.033/max(.001,pixel),.35,1.);
  }else if(spray.z<.01){
    o.uv=q*(.289+.164*power+.81*age);
    let at=mark.xy+o.uv;
    o.pos=clipAt(vec3f(at.x,swell(at)+.009+.00026*distance(at,frame.eyeTime.xz),at.y));
  }else{
    let t=age-.024*spray.w;
    let speed=power*(1.46+1.97*spray.z);
    let y=t*(speed-4.905*t);
    if(t<0.||y<0.||power<.32){return o;}
    let at=mark.xy+t*power*(1.32-.64*spray.z)*spray.xy;
    let p=vec3f(at.x,y,at.y);
    let w=.003+.006*spray.w+.827*clipAt(p).w*px;
    o.pos=billboard(p,w*vec2f(q.x+.31*spray.x*q.y,(1.+.636*abs(speed-9.81*t))*q.y));
  }
  return o;
}

@vertex fn tackle(v:Vertex)->Point{
  let kind=i32(boat.params.x);
  if(kind==48){return lineVertex(v);}
  if(kind==49){
    var o:Point;
    o.pos=clipAt((boat.model*vec4f(v.p,1.)).xyz);
    return o;
  }
  if(kind==50){return rodVertex(v);}
  if(kind==51){return fishVertex(v);}
  return splashVertex(v);
}

fn splash(i:Point)->vec4f{
  let q=i.uv;
  let age=i.aux.x;
  let power=i.aux.y;
  let mode=i.aux.z;
  let variation=i.aux.w;
  let light=vec3f(.853,.921,.929);
  let dark=vec3f(.098,.225,.244);
  if(mode< -1.5){
    let body=1.-smoothstep(.43,1.,dot(q,q));
    return tint(mix(light,dark,smoothstep(-.13,.43,q.y)),power*body);
  }
  if(mode< -.5){
    let chop=sin(11.*q.x+6.*q.y+age*7.)*cos(21.*q.y-5.*age-5.*q.x);
    let noise=sin(43.*q.x+28.*q.y-age*6.)*cos(36.*q.y+4.*age);
    let p=q+vec2f(.082*chop,.14*chop+.077*noise);
    let edge=length((p+vec2f(.058,0.))*vec2f(1.23,1.94));
    let ghost=(1.-smoothstep(.48,1.27,edge))*(.54+.284*chop+.217*noise);
    let belly=smoothstep(.014,.34,-p.y+.185*chop);
    return tint(mix(vec3f(.086,.121,.093),vec3f(.433,.438,.342),.68*belly),.714*ghost*power);
  }
  if(mode>.01){
    return tint(mix(light,vec3f(1.,.973,.881),variation),(1.-smoothstep(.21,1.,dot(q,q)))*(.56+.44*variation));
  }
  let d=length(q);
  let chop=sin(q.x*15.-age*4.)*cos(q.y*24.-age*2.3);
  let wake=sin(q.x*26.+q.y*39.+age*3.7)*cos(q.x*13.-q.y*11.-age*3.23);
  let noise=sin(q.x*53.-q.y*44.+age*4.4)*cos(q.y*56.+age*3.);
  let a=d-.803*age-.051+.024*chop+.012*wake+.007*noise;
  let crest=cos(52.*a)*mix(.91,.11,smoothstep(.05,.159,clamp(fwidth(d),.008,.16)))+.169;
  let pad=1.-smoothstep(.02,.15+.2*age,d);
  let dust=pow(.5+.5*sin(q.x*134.+q.y*81.+chop*4.),3.);
  let foam=pad*(1.-smoothstep(.05,.54,age))*(.56+.68*dust);
  let patches=smoothstep(-.328,.532,wake+.46*chop+.27*noise);
  let ring=exp(-10.7*abs(a))*abs(crest)*(.165+.724*patches);
  let alpha=(ring+foam)*power*(1.-smoothstep(.16,1.819,age));
  if(alpha<.018){discard;}
  return tint(mix(dark,light,smoothstep(-.07,.17,crest+foam*2.3)),min(.892,alpha));
}

// Surface gradient in metres. WebGPU reverses screen y, so both the
// cross products and the slope samples change orientation together.
fn surfaceNormal(p:vec3f,n:vec3f,h:f32,strength:f32)->vec3f{
  let dx=dpdx(p);
  let dy=dpdy(p);
  let a=cross(dy,n);
  let b=cross(n,dx);
  let det=dot(a,dx);
  let displacement=(dpdx(h)*a+dpdy(h)*b)*strength*sign(det);
  return normalize(n-displacement/max(abs(det),.000001));
}
fn grainHash(p:vec2f)->f32{
  let a=fract(vec3f(p.xyx)*.1031);
  let b=a+dot(a,a.yzx+33.33);
  return fract((b.x+b.y)*b.z);
}
fn lowSun()->f32{return saturate((1.-frame.light.b)/.55);}
fn skybox(r:vec3f)->vec3f{
  let clear=mix(vec3f(.82,.86,.92),vec3f(.27,.54,.78),sqrt(saturate(r.y)));
  return mix(clear,vec3f(.72,.739,.754),frame.climate.x)*(1.-.85*frame.climate.w);
}
fn cloudNoise(p:vec2f)->f32{
  let i=floor(p);var s=fract(p);
  s=s*s*(3.-2.*s);
  return mix(mix(grainHash(i),grainHash(i+vec2f(1.,0.)),s.x),
    mix(grainHash(i+vec2f(0.,1.)),grainHash(i+vec2f(1.)),s.x),s.y);
}
fn dab(x:f32,width:f32,blur:f32)->f32{
  return 1.-smoothstep(width-blur,width+blur,abs(x));
}
fn spots(p:vec2f)->f32{
  var k=floor(p);
  var q=fract(p)-.5;
  let r=length(q+.35*(vec2f(grainHash(k),grainHash(k+1.612))-.5));
  return 1.-smoothstep(.12,.23+.114*grainHash(k-3.3),r);
}
// Irregular dashes follow the flank. Near the narrow tail they turn
// across it. Fine markings continue forward over the gill plates.
fn pikeDash(raw:vec2f,tall:f32)->f32{
  var p=raw;
  let aa=clamp(length(fwidth(p)),.01,.86);
  let row=floor(p.y);
  p.x+=.427*row+grainHash(vec2f(31.2,row))*.58;
  let cell=floor(p);let q=fract(p)-.5;
  let k=grainHash(cell+3.961);
  let jitter=vec2f(grainHash(cell),grainHash(cell+1.924))-.5;
  var d=q-.314*jitter;
  d.y+=d.x*(.733*jitter.x+.086);
  var radius=mix(vec2f(.291,.199),vec2f(.187,.31),tall);
  radius*=vec2f(.792+.432*k,.726+.443*grainHash(cell-2.11));
  let gap=length(d/radius);
  let chalk=(1.-smoothstep(.586-aa,1.191+aa,gap))*(.31+.69*smoothstep(.026,.37,k));
  let fade=1.-smoothstep(.373,.5,max(abs(q.x),abs(q.y)));
  return chalk*fade*(1.-smoothstep(.343,.86,aa));
}
fn markings(base:vec3f,x:f32,h:f32,y:f32,pos:vec2f,grain:vec3f)->vec3f{
  let species=boat.params.y;
  let flecks=boat.base.xy;
  let rows=boat.base.z;
  let shoulder=boat.base.w;
  var c=base;
  let low=cloudNoise(pos*vec2f(18.,29.));
  let high=cloudNoise(pos*vec2f(69.,92.));
  let distal=smoothstep(shoulder-.019,shoulder+.023,x);
  let upper=smoothstep(-.69,.13,h);
  let nose=1.-distal;
  let warp=(low-.5)*.014+(high-.5)*.009;
  let t=x+warp;
  if(species<5.){
    // Let the gold base show through sparse, irregular bronze pigment.
    // A second seam catches the light on the front of the gill cover.
    let dark=cloudNoise(pos*vec2f(111.,176.));
    let seam=x-shoulder+.072+.045*h*h-.016*h;
    let flap=nose*smoothstep(.086,.191,x)*(1.-smoothstep(.26,.62,h));
    let jaw=dab(h+.772-.087*sin(x*37.),.086,.081);
    c*=.867+.228*(high*.69+dark*.49);
    c*=1.-.153*smoothstep(.561,.824,dark)*upper;
    c*=1.-.367*dab(seam,.0028,.005)*flap;
    c+=vec3f(.11,.104,.103)*dab(seam+.006,.004,.005)*flap;
    c+=vec3f(.056,.072,.077)*flap*jaw;
    let collar=dab(x-shoulder+.097*h*h,.014,.017);
    c*=1.-.37*collar*(1.-smoothstep(-.49,-.03,h));
  }
  let wave=cos(6.28318*(t*10.77-.185-.746*y));
  if(species==0.){
    // Yellow perch, irregular bars tapering toward the white belly.
    let base=cos(6.28318*(t*10.96+.03-y*.67)+.27*low);
    var band=smoothstep(-.366+.519*low,.579,base)*distal;
    band*=.667+.393*high;
    let extent=smoothstep(-.63,-.08,h+.44*low-.20*high+.13*base);
    c*=1.-vec3f(.694,.581,.38)*band*extent;
    c+=vec3f(.086,.054,-.035)*upper*(1.-band);
  }else if(species==1.){
    let bars=smoothstep(.087,.864,wave);
    c*=1.-.391*bars*upper*distal;
    let pearl=spots(pos*vec2f(47.,76.));
    c+=vec3f(.04,.09,.138)*pearl*nose;
    let teal=dab(h+.13+.088*cos(t*83.)+.133*high,.037,.036);
    c=mix(c,vec3f(.35,.724,.769),.516*nose*teal);
    c*=1.-.197*smoothstep(.42,.72,high)*upper;
  }else if(species==2.){
    // Bronze bars and the three cheek stripes of the smallmouth.
    let broken=smoothstep(.24,.94,cos(t*83.-.86*sin(18.*y)+.79*low));
    c*=1.-.594*distal*broken*smoothstep(-.855,-.24,h)*(.47+.58*high);
    let d=vec2f(x-.112,y-.017);
    let stripes=smoothstep(.27,.898,cos(8.1*atan2(d.y,d.x)+2.66*low));
    c*=1.-.512*nose*stripes*smoothstep(.019,.062,length(d))*smoothstep(.104,.138,x);
    c*=1.-.177*smoothstep(.468,.737,high)*distal*(1.-smoothstep(-.94,-.226,-h));
  }else if(species==3.){
    var dash=smoothstep(.319,.686,high*.41+low*.74+.245*wave);
    let cheek=dab(h-.199+.874*(x-.146),.055,.107)+dab(h+.126+3.21*(x-.142),.075,.12);
    c*=1.-.436*cheek*nose*smoothstep(.104,.157,x);
    let core=dab(h-.029+.084*low,.114+.118*high,.105);
    c*=1.-vec3f(.72,.682,.55)*distal*core*(.493+.721*dash);
    c+=vec3f(.078,.075,.022)*distal*dab(h-.286,.038,.112);
    c*=1.-.36*upper*smoothstep(.254,.715,.49*low+.61*high);
  }else if(species==4.){
    let brass=cloudNoise(pos*vec2f(37.,63.));
    c*=1.-.609*upper*smoothstep(.314,.736,high*.38+brass*.546+low*.214);
    c*=1.-.258*upper*smoothstep(.316,.689,wave*.31+low*.68);
    c+=vec3f(.154,.137,.086)*dab(h+.768,.18,.12);
    c+=vec3f(.103,.057,.016)*(1.-abs(h));
  }else if(species==5.){
    let tail=smoothstep(.623,.808,x);
    let path=vec2f(x+.235*y+warp*.59,y-.005*cos(x*14.31));
    let p=path*vec2f(35.6,49.4)+vec2f(.194*high,.371*low)+flecks*.487;
    let dash=pikeDash(p,tail);
    let flank=smoothstep(-.96,-.681,h)*(1.-smoothstep(.489,.921,h));
    let back=cloudNoise(pos*vec2f(32.,93.));
    let marble=.6*low+.4*back;
    c*=mix(.823,1.177,marble);
    c+=vec3f(.038,.031,-.013)*upper;
    let ivory=mix(vec3f(.795,.721,.37),vec3f(.982,.923,.673),.21+.74*high);
    let mouth=smoothstep(.126,.192,x);
    let gill=pikeDash(1.319*p+vec2f(.17,.51),.42);
    let pattern=mix(gill*.66*mouth,dash,smoothstep(.228,.31,x));
    c=mix(c,ivory,pattern*flank*(.72+.22*marble));
    c*=1.-.138*back*smoothstep(.56,.919,h);
    // A slim dark seam and irregular silver edge follow the front
    // of the overlapping cheek plate, above the pale throat.
    let edge=x-.197+.065*h*h-.026*h;
    let mask=smoothstep(-.79,-.46,h)*(1.-smoothstep(.219,.641,h));
    c*=1.-.314*dab(edge-.002,.0028,.0024)*mask;
    c+=vec3f(.147,.126,.101)*dab(edge+.005,.003,.004)*mask;
    c+=vec3f(.153,.139,.123)*dab(h+.708-.096*cos(t*39.),.064,.078)*mouth*nose;
    let orbit=length(vec2f((x-.122)/.024,(h-.188)/.592));
    c*=1.-.314*dab(orbit-.782,.137,.204);
    c+=vec3f(.104,.102,.078)*dab(orbit-1.02,.09,.156)*(1.-smoothstep(-.12,.31,h));
    let fold=dab(h+.83-.046*sin(x*129.),.025,.047);
    c+=vec3f(.153,.142,.091)*fold*mouth*nose;
    let under=vec2f((x-.304)/.078,(h+.751)/.262);
    c*=1.-.236*(1.-smoothstep(.405,1.267,length(under)));
  }else{
    let band=cos(6.283*(t*17.-.73*abs(y)+.32*high));
    c*=1.-.523*distal*smoothstep(.2,.86,band)*upper;
    c+=vec3f(.025,.039,.049)*low;
  }
  let mottled=.61*high+.42*low;
  c*=.858+.246*mottled+.093*grain.g;
  c*=1.-.18*upper*smoothstep(.78,.935,high);
  // A pale chain of scales follows the lateral line.
  let lateral=dab(h-.063-.017*sin(x*12.),.011,.021);
  c+=vec3f(.112,.098,.062)*lateral*distal;
  let pores=smoothstep(.17,.86,cos(6.283185*x*rows));
  c*=1.-pores*.297*lateral*distal;
  return c;
}

fn fishSurface(i:Point)->vec4f{
  let world=i.world;
  let sun=frame.dir.xyz;
  let species=boat.params.y;
  let onWater=boat.params.z;
  let immersion=boat.params.w;
  let flecks=boat.base.xy;
  let rows=boat.base.z;
  let shoulder=boat.base.w;
  let st=i.uv;
  let rest=i.local;
  let id=round(i.coat.w);
  let V=normalize(frame.eyeTime.xyz-world);
  var base=i.coat.rgb;
  var n=normalize(i.n);
  if(dot(n,V)<0.){n=-n;}
  var x=rest.x+.5;
  let p=vec2f(x,rest.y);
  let spot=p+flecks;
  let grain=tex(spot*vec2f(2.,3.71)).rgb-vec3f(.59,.59,.55);
  let grit=cloudNoise(spot*vec2f(231.,322.))-.5;
  var coat=.079;var specular=.51;var shine=101.;var highlight=0.;var height=0.;
  var through=0.;var gleam=0.;
  if(id<1.5){
    let h=st.y;
    base=markings(base,x,h,p.y,spot,grain);
    // Curved overlapping scale margins in staggered rows. The relief
    // and the tiny highlights fade to zero at the edge of every plate.
    // Never vary a whole rectangular texel by one random colour.
    var body=smoothstep(shoulder-.045,shoulder+.07,x);
    let ridge=cloudNoise(spot*vec2f(13.4,42.8));
    let curve=sin(x*13.6+.24*ridge)*.0038;
    var q=vec2f(x-.011*h*h+.216*p.y,(p.y+curve)*1.37)*rows;
    q+=vec2f(.361*ridge,.218*cloudNoise(spot*vec2f(35.3,23.4)));
    let pixel=clamp(length(fwidth(q)),.003,1.);
    let amount=(1.-smoothstep(.311,.825,pixel))*(.123+.877*body);
    let row=floor(q.y+.5);
    q.x+=fract(row*.5)+.067*sin(row*17.2);
    let index=floor(q+.5);
    let local=q-index;
    let cell=grainHash(index+flecks);
    let arc=local.x+.823*local.y*local.y;
    let taper=(1.-smoothstep(.318,.506,abs(local.y)))
      *(1.-smoothstep(.281,.505,abs(local.x)));
    let seam=dab(arc-.23,.039,.036+pixel*.277)*taper;
    let litEdge=dab(arc-.112,.071,.043+pixel*.288)*taper;
    let bevel=dab(arc,.175,.117)*taper;
    let spark=pow(cell,3.5)*litEdge;
    height+=amount*(.31*bevel-.26*seam+.24*litEdge+.17*cell*taper);
    base*=1.+amount*(.087*taper*(cell-.51)-.154*seam+.055*litEdge);
    base+=amount*spark*vec3f(.067,.077,.048);
    highlight+=amount*spark*.197;
    let cheek=1.-body;
    let streaks=.5+.5*cos(x*224.+h*6.77+grain.r*2.72+.82*ridge);
    let sheen=cheek*streaks*smoothstep(-.82,.26,h);
    base+=vec3f(.034,.052,.047)*sheen;
    height+=.136*sheen+.347*grain.r+.103*grit;
    let wet=spots((spot+grain.xy*.002)*72.)*smoothstep(.061,.32,grit);
    height+=.399*wet;coat+=wet*.127;
    n=surfaceNormal(world,n,height,select(.000476,.000384,species<5.));
    let glossBand=dot(reflect(-V,n),vec3f(-.072,.989,.126));
    let glint=smoothstep(.272,.772,glossBand)*(1.-smoothstep(.862,.991,glossBand));
    highlight+=glint*(.112+.467*amount*spark+.29*wet+.061*ridge);
    if(species<5.){highlight*=.836;}
    coat+=.069*glint+.033*body;
    specular=.748;shine=139.;
  }else if(id==4.){
    // The pupil is slightly forward of the iris centre. A dark limbus,
    // sparse radial amber striations and the hood over the eye break up
    // the ring. Catchlights follow the curvature of the clear cornea.
    let angle=6.283185*st.y;
    let iris=vec2f(cos(angle),sin(angle))*st.x;
    let offset=iris+vec2f(.063,.027);
    var r=length(offset*vec2f(.948,1.036));
    let radial=cloudNoise(vec2f(76.3*st.y,1.749*st.x));
    let pupil=1.-smoothstep(.478,.594,r);
    let globe=1.-smoothstep(.861,1.042,st.x);
    let rim=dab(r-.593,.036,.061);
    let body=base;
    var lens=base*(.682+.417*radial+.156*cos(11.*angle+radial*1.83));
    lens*=.634+.51*(1.-smoothstep(-.732,.67,iris.y));
    lens+=vec3f(.432,.373,.185)*rim;
    let inside=mix(vec3f(.023,.04,.038),vec3f(.125,.174,.124),select(0.,1.,species==4.));
    lens=mix(lens,inside,pupil);
    lens*=1.-.53*smoothstep(.691,1.043,st.x);
    base=mix(body,lens,globe);
    let glimmer=(iris-vec2f(-.257,.232))*vec2f(.834,1.37);
    let pin=exp(-58.*dot(glimmer,glimmer));
    let soft=exp(-8.77*dot(glimmer,glimmer));
    let horizon=iris.y+.17*iris.x+.133*iris.x*iris.x;
    let blue=smoothstep(.064,.173,horizon)*(1.-smoothstep(.19,.634,horizon));
    gleam=globe*(.654*pin+.162*soft+.113*blue);
    coat=.045+.083*globe;
    specular=.396+1.372*globe;shine=249.;
  }else if(id>=6.){
    // The membrane is thinner near the scalloped trailing edge. A fin
    // ray splits near its tip and transmits warm light between branches.
    let progress=st.y;
    let vein=st.x-.046*sin(st.x*1.73+.14)*sin(progress*3.14);
    let split=.249*smoothstep(.54,.867,progress);
    let edge=abs(abs(fract(vein+.5)-.5)-split);
    let aa=clamp(fwidth(vein),.009,.861);
    let ray=(1.-smoothstep(.037,.122+.37*aa,edge))*(1.-smoothstep(.36,.773,aa));
    let flick=cos(18.85*st.x)*(1.-smoothstep(.134,.564,aa));
    let veil=smoothstep(.18,.972,progress);
    let fringe=smoothstep(.914,.995,progress);
    let strain=cloudNoise(vec2f(vein*.79+flecks.x,progress*3.81+flecks.y));
    base*=.746+.217*progress+.201*ray+.056*flick+.078*grit+.059*grain.r;
    height=.397*ray+.08*flick+.136*grain.g;
    n=surfaceNormal(world,n,height,.000604);
    if(species<5.){
      // Narrow rays fan through translucent fins. Speckles darken the
      // tail and second dorsal of a walleye. The bluegill has a dark
      // patch at the trailing end of the dorsal fin.
      let v=vec2f(vein*.74,progress*6.81);
      let blot=cloudNoise(v+flecks);
      let dots=cloudNoise(v*vec2f(1.28,2.11));
      let fibrils=.77+.29*ray+.11*flick+.142*strain;
      base*=fibrils;
      if(species==4.){
        var fan=smoothstep(.513,.581,x);
        let streak=sin(progress*37.+strain*4.43+vein*.34);
        base*=1.-(.681-.27*ray)*fan*smoothstep(.389,.741,.364*blot+.663*dots+.25*streak);
        if(p.y>.09&&x<.546){base=mix(base,vec3f(.28,.345,.365),.49+.237*blot-.35*ray);}
      }else if(species==1.){
        let patchTail=length((p-vec2f(.681,.14))*vec2f(.79,1.));
        base*=1.-.742*(1.-smoothstep(.023,.063,patchTail+.018*(blot-.45)));
      }else if(species==2.||species==3.){
        base*=1.-(.373-.12*ray)*smoothstep(.352,.74,.493*blot+.613*dots);
        base*=1.-.178*smoothstep(.816,.979,progress);
      }
      if(id==8.){base*=1.+.231*ray;}
    }
    if(species==4.&&id==7.){base=mix(base,vec3f(.936,.937,.857),
      (1.-smoothstep(-.08,-.051,p.y))*smoothstep(.53,.88,progress));}
    if(species>=5.){
      // Broken streaks in the caudal fan follow the bones. The paired
      // fins are paler, especially the pectorals folded along the side.
      let tilt=.179*sin(progress*4.8+.753*vein)+.43*strain;
      let fan=vec2f(vein*1.247+tilt,progress*(select(5.32,2.44,id==7.)))+flecks;
      let pigment=cloudNoise(fan);
      let tear=cloudNoise(fan*vec2f(1.72,2.49));
      let mark=smoothstep(.473,.683,.69*pigment+.319*tear+.139*strain);
      var inky=select(select(.653,.226,id==8.),.817,id==7.);
      if(p.x<.615){inky*=.486;}
      base=mix(base,vec3f(.138,.108,.076),mark*inky*(1.-.426*ray));
      base+=vec3f(.083,.037,.014)*veil*(1.-mark);
      if(id==7.){
        let root=1.-smoothstep(.867,.932,p.x+.016*tear+.004*cos(4.*vein));
        let hinge=mix(vec3f(.267,.297,.148),vec3f(.681,.617,.346),pigment);
        base=mix(base,hinge,root*.782);
      }
    }
    let black=length((p-vec2f(.448,.155))*vec2f(1.,1.25));
    if(species==0.||species==4.){base*=.37+.63*smoothstep(.009,.043,black);}
    base=mix(base,vec3f(.607,.62,.546),.208*veil*(1.-ray)+.256*fringe);
    through=veil*(1.-.57*ray)*(.32+.74*strain);
    if(species<5.){through*=.689;}
    coat=.057+.073*fringe;specular=select(select(.309,.143,id==7.),.117,species<5.);shine=77.;
  }else{
    n=surfaceNormal(world,n,grit,.000373);
    base*=.963+.131*grit;coat=.077;
  }
  let sh=visibility(world,n);
  let facing=saturate(dot(n,V));let F=pow(1.-facing,3.7);
  let r=reflect(-V,n);
  let env=mix(vec3f(.178,.303,.359),skybox(r),smoothstep(-.049,.084,r.y));
  var c=lit(base,world,n,sh);
  let warm=mix(vec3f(1.,.932,.793),vec3f(1.,.812,.542),lowSun());
  let fill=mix(vec3f(.181,.136,.092),vec3f(.107,.152,.164),saturate(.5+.5*n.y));
  c+=base*fill*(.86+.21*sh)*(1.-.84*frame.climate.w);
  let reflected=saturate(dot(r,sun));
  let sunGlint=(pow(reflected,shine)+.167*pow(reflected,18.37))*specular;
  let cool=mix(vec3f(.73,.864,.917),vec3f(.958,.843,.709),lowSun());
  c=mix(c,env,coat+F*.256);
  c+=cool*highlight+vec3f(.89,.948,1.)*gleam;
  let transmitted=saturate(.31-.53*dot(n,sun)+.33*dot(-V,sun));
  c+=warm*base*through*(.123+.36*transmitted);
  c+=sh*warm*sunGlint*keyRadiance();
  if(onWater>.5||immersion>.0){
    if(world.y< -.046&&immersion>.792){discard;}
    let lip=1.-smoothstep(.0,.023,abs(world.y));
    c=mix(vec3f(.112,.24,.29),c,1.-immersion*(1.-smoothstep(-.03,.033,world.y)));
    c+=vec3f(.198,.197,.172)*lip;
  }
  c/=1.+.87*max(vec3f(0.),c-.873);
  return murk(c,world,1.);
}
fn traceLine(d:f32,halfWidth:f32,pixel:f32)->f32{
  let coverage=clamp(.5+(halfWidth-abs(d))*.862/pixel,.0,1.);
  return coverage*min(1.,2.07*halfWidth/pixel);
}
fn sewn(d:f32,along:f32,pixel:f32)->f32{
  let dash=1.-smoothstep(.24,.426,abs(fract(along*.228)-.5));
  return traceLine(d,.454,pixel)*mix(dash,.667,smoothstep(1.4,3.2,pixel));
}

fn rodSurface(i:Point,front:bool)->vec4f{
  let world=i.world;
  let sun=frame.dir.xyz;
  let id=round(i.coat.w);
  var albedo=i.coat.rgb;
  var n=normalize(i.n);
  let local=i.local;
  let uv=i.uv;
  if(boat.extra.y>.5&&world.y< -.006){discard;}
  let captured=boat.extra.x;
  let immersion=boat.extra.z;
  var ao=1.;
  var wear=0.;
  var alpha=1.;
  var rough=.49;
  var reflectivity=.09;
  var metal=0.;
  let cloth=(id>=9.&&id<=11.)||(id>=15.&&id<=17.);
  if(cloth){
    let p=uv;
    let du=fwidth(p);
    let pixel=clamp(.47*du.x+.53*du.y,.12,3.4);
    let dye=tex(p*.0091).rgb-vec3f(.593,.589,.562);
    let st=textureSample(printMap,repeating,(p+1.17*dye.xy)*(select(.039,.03125,(id!=15.))));
    let brushed=st.b-.5;
    let wool=st.r-.486-.184*(st.a-.21);
    let weave=st.g-.454;
    var height=.387*brushed+.286*dye.b;
    var crease=0.;var stitch=0.;var piping=0.;
    wear=.239;
    if(id==10.){
      // Weatherproof nylon with a double-stitched inset and a folded hem.
      let panel=abs(p.x+8.3*sin(.0162*p.y+.22)+.016*p.y+2.44*dye.b)-40.7;
      let hem=p.y-13.1+.041*p.x;
      var side=smoothstep(-.7,.7,panel);
      let join=traceLine(panel,1.24,pixel);
      let lip=traceLine(hem,.919,pixel);
      let seam=sewn(panel-2.8,p.y,pixel);
      crease=max(join,lip);
      stitch=max(seam,sewn(hem+2.41,p.x,pixel));
      piping=traceLine(panel+1.68,.661,pixel);
      let fold=cos(p.y*.149+.67*sin(p.x*.121)+1.47*dye.g);
      let puckers=(.5+.5*cos(p.x*.421-.031*p.y))*(1.-smoothstep(.0,39.,p.y));
      height+=.416*weave+.194*fold+.278*puckers;
      height+=.572*traceLine(hem+3.8,2.61,pixel);
      albedo*=vec3f(1.)-vec3f(.187,.176,.154)*side;
      albedo*=.976+.387*weave+.125*brushed+.098*puckers+.049*fold;
      albedo+=vec3f(.11,.122,.137)*piping;
      wear=.347;
    }else if(id==11.){
      let ridge=cos(p.x*1.182)*(1.-smoothstep(.84,4.14,du.x));
      height+=.757*wool+.33*ridge;
      albedo*=.991+.783*wool+.21*ridge;
      ao*=.73+.27*smoothstep(1.,7.,min(p.y-92.,117.-p.y));
    }else if(id==15.){
      // Warm stretch fabric over the knuckles, shaped leather gussets
      // toward the thumb and little finger, with bound and sewn edges.
      let side=abs(p.x+.113*p.y)+.117*p.y-38.6;
      let arc=p.y-16.4-.0048*p.x*p.x-.081*p.x;
      let inset=max(side,-arc)+max(.0,6.2-abs(side+arc))*.28;
      let pad=1.-smoothstep(-.46,.67,inset);
      let channel=abs(fract((p.x-.032*p.y+.15)/23.5+.5)-.5)*23.5;
      let slot=traceLine(channel,1.32,pixel)*(1.-smoothstep(4.,22.,p.y));
      var joint=smoothstep(32.,51.,p.y)*(1.-smoothstep(-44.,-23.,p.x));
      let pipingEnd=1.-smoothstep(54.,66.,p.y);
      crease=max(traceLine(inset,.896,pixel),.91*slot);
      stitch=sewn(inset-2.16,p.x+p.y,pixel);
      piping=traceLine(side+1.88,.643,pixel)*smoothstep(.3,3.1,arc)*pipingEnd;
      let ribs=cos(.517*p.y+.0019*p.x*p.x)*(1.-smoothstep(-.5,2.6,arc));
      height+=.569*wool*pad-.551*slot+.149*ribs;
      albedo*=.817+.173*pad+.411*(pad*wool+(1.-pad)*brushed)+.07*ribs;
      albedo+=vec3f(.173,.177,.184)*piping;
      albedo*=1.-.204*joint;
      wear=.316-.16*pad;
      ao*=.891+.109*smoothstep(-12.,19.,p.y);
    }else if(id==17.){
      // Overlapping adjustable cuff tab and the seam around its rounded end.
      let v=p.y-80.62;
      let edge=length(vec2f(max(0.,p.x-15.),v))-8.2;
      let tab=1.-smoothstep(-.24,.87,edge);
      crease=traceLine(edge,1.23,pixel);
      stitch=sewn(edge+2.5,p.x+p.y,pixel);
      let grip=cos(.991*p.x-.429*v)*(1.-smoothstep(1.15,3.28,pixel));
      let tip=tab*smoothstep(1.,4.,p.x);
      height+=.492*tab+.243*grip*tip+.427*weave;
      albedo*=.872+.367*tab+.169*grip*tip+.498*weave;
      wear=.294;
    }else{
      // Flexion pleats across the proximal joints, suede at the thumb.
      let d=abs(p.x)-(select(10.8,14.2,(id!=9.)));
      let joint=abs(p.y-(select(56.,40.,(id!=9.))))-.087*p.x;
      let welt=traceLine(joint-3.2,1.14,pixel);
      let onset=smoothstep(16.,43.,p.y);
      crease=max(traceLine(d,.96,pixel)*onset,welt*.616);
      stitch=sewn(d+2.09,p.y,pixel)*onset;
      height+=.297*brushed;
      albedo*=.951+.43*brushed-.151*smoothstep(-.26,.72,d);
      ao*=.756+.244*smoothstep(-.205,-.14,local.y);
      if(id==16.){albedo=mix(vec3f(.154,.162,.173),albedo,onset);}
      wear=.342;
    }
    height+=.25*stitch-.53*crease+.28*piping;
    n=surfaceNormal(world,n,height,.00094);
    albedo*=1.+.199*dye.r+.117*dye.g-.436*crease;
    albedo+=vec3f(.131,.139,.147)*stitch;
    rough=.754;reflectivity=.022;
  }else if(id==1.||id==2.){
    // Anodized aluminium, stamped stainless and fine turning marks.
    var grit=tex(vec2f(uv.x*.66,uv.y*1.31)).g-.5;
    let spun=sin(9136.*local.z)*(1.-smoothstep(.00016,.00074,fwidth(local.z)));
    n=surfaceNormal(world,n,.008*spun+grit,.000081);
    rough=select(.105,.41,(id!=1.));
    reflectivity=select(.887,.61,(id!=1.));metal=1.;
    albedo*=1.+.064*spun+.07*grit;
  }else if(id==3.){
    // Turned discs of cork with darker lenticels and compressed seams.
    var grain=vec2f(uv.x*.112,local.z);
    if(local.y< -.19){grain.y=dot(local,vec3f(-.428,-.823,.354));}
    let fleck=tex(grain*vec2f(13.,44.)).rgb;
    let burl=tex(grain*vec2f(6.,14.)).rgb;
    let seam=abs(fract(grain.y*83.4+.07*fleck.g)-.5)*.01199;
    let groove=traceLine(seam,.00023,clamp(fwidth(grain.y),.00011,.003));
    let pit=smoothstep(.025,.268,.568-fleck.g);
    let grainHeight=.31*fleck.r-.47*pit-.32*groove;
    albedo*=.82+.19*burl.g+.16*fleck.r-.47*pit-.21*groove;
    n=surfaceNormal(world,n,grainHeight,.0018);
    rough=.82;reflectivity=.034;
  }else if(id==4.||id==8.||id==6.){
    let cord=vec2f(uv.x*17.,local.z*442.);
    var twist=sin(cord.y*6.2832);
    if(id==4.){twist=sin(6.283*(cord.x+cord.y*.62))*cos(6.283*(cord.x-cord.y*.62));}
    if(id==6.){twist=sin(6.283*(1.48*cord.y+sin(uv.x*12.56)*1.74));}
    twist*=1.-smoothstep(.17,1.25,length(fwidth(cord)));
    albedo*=.968+.193*twist;
    n=surfaceNormal(world,n,twist,.000091);
    rough=select(.59,.216,(id!=6.));
    reflectivity=select(.042,.166,(id!=6.));
  }else if(id==12.){
    let grain=vec2f(uv.x*.18,uv.y*3.);
    let fiber=tex(grain*vec2f(18.,.63)).r;
    albedo*=.78+.43*fiber;
    n=surfaceNormal(world,n,fiber,.00046);
    reflectivity=.139;rough=.244;
  }else if(id==13.){
    // Soft PVC landing net. Analytic mesh openings retain subpixel
    // coverage instead of flickering when the hoop tilts into the lake.
    let knots=uv*29.;
    let grid=abs(fract(knots+.5)-.5);
    let coverage=saturate(.5+(.075-grid)/max(fwidth(knots),vec2f(.01)));
    alpha=max(coverage.x,coverage.y)*.87;
    if(alpha<.003){discard;}
    if(!front){n=-n;}
    let h=max(coverage.x,coverage.y)+.6*min(coverage.x,coverage.y);
    n=surfaceNormal(world,n,h,.00112);
    let contact=length((local.xy+vec2f(.024,.021))*vec2f(1.,2.88))/max(.27,captured);
    ao*=.19+.81*smoothstep(.13,.61,contact);
    albedo*=.83+.17*cos(knots.x*9.42)*cos(knots.y*9.42);
    rough=.38;reflectivity=.119;
  }else{
    let grit=tex(uv*vec2f(.61,1.7)).r;
    rough=select(.224,.71,(id!=7.));
    reflectivity=select(.18,.041,(id!=7.));
    n=surfaceNormal(world,n,grit,select(.000065,.00021,(id!=7.)));
    albedo*=.932+grit*.133;
  }

  let view=normalize(frame.eyeTime.xyz-world);
  let r=reflect(-view,n);
  var sh=visibility(world,n);
  if(!cloth){
    sh*=1.-.89*i.aux.x;
    ao*=i.aux.y;
  }
  let direct=lit(albedo,world,n,sh);
  let ripple=tex(r.xz*.69+vec2f(.4,-.6)*r.y).r-.53;
  let water=mix(vec3f(.084,.143,.16),vec3f(.29,.456,.538),.49+.54*ripple);
  let trees=mix(vec3f(.135,.161,.106),vec3f(.63,.318,.097),.5+.71*ripple);
  let h=r.y+.126*ripple;
  let blur=.009+.172*rough;
  let field=mix(water,trees,smoothstep(-.027-blur,-.024+blur,h))*(1.-.87*frame.climate.w);
  let environment=mix(field,skybox(r),smoothstep(.054-blur,.056+blur,h));
  let F=pow(1.-saturate(dot(n,view)),4.);
  let spec=pow(saturate(dot(sun,r)),mix(308.,16.,rough));
  let warm=mix(vec3f(1.,.924,.785),vec3f(1.038,.81,.569),lowSun());
  let reflected=mix(environment,albedo*(.085+environment*1.14),metal);
  let edge=select(.312,.073,cloth);
  var c=mix(direct,reflected,reflectivity+(1.-reflectivity)*edge*F);
  c+=keyRadiance()*warm*spec*sh*mix(.094,1.37,1.-rough)*select(1.,.21*wear,cloth);
  c*=ao;
  if(immersion>0.&&(id==12.||id==13.)){
    let dip=immersion*(1.-smoothstep(-.023,.014,world.y));
    if(world.y< -.058&&immersion>.749){discard;}
    c=mix(c,.21*c+vec3f(.103,.239,.28),dip);
    if(id==13.){alpha*=1.-dip*.84;}
  }
  c/=1.+.84*max(vec3f(0.),c-.88);
  return vec4f(c*c,alpha);
}

@fragment fn catchSurface(i:Point,@builtin(front_facing) front:bool)->@location(0) vec4f{
  let kind=i32(boat.params.x);
  if(kind==48){
    let a=i.aux;
    let line=(1.-smoothstep(.096,.99,abs(a.x)))*smoothstep(-.008,.023,a.y);
    if(line<.005){discard;}
    let c=mix(vec3f(.159,.207,.205),vec3f(.945,.986,.919),smoothstep(-.37,.43,a.x+a.z-.49));
    return tint(c,line*(.79-.27*a.w));
  }
  if(kind==49){return boat.base;}
  if(kind==50){return rodSurface(i,front);}
  if(kind==51){return fishSurface(i);}
  return splash(i);
}
`;
