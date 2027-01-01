// The table is rendered once per size, then the balls, shadows, cue and
// placement/aim guides are composited in the same order as the GL artwork.
const table={
  label:'Pool table',inputs:'position normal',varying:'p:vec3f n:vec3f',
  maps:'tooth',uniforms:'finish:f32 bed:vec2f corner:vec3f side:vec3f',
  vertex:`
  o.p=v.position;o.n=v.normal;
  o.clip=u.projection*u.view*u.model*vec4f(v.position,1.);`,
  fragment:`
var<private> p:vec3f;
var<private> n:vec3f;
fn edge(a:f32, b:f32, x:f32)->f32{
  return smoothstep(a,b,x);
}
fn rounded(v:vec2f, dims:vec2f, r:f32)->f32{
  let q=abs(v)-dims+r;
  return length(max(q,vec2f(0.)))+min(max(q.x,q.y),0.)-r;
}
fn gauss(v:vec2f)->f32{return exp(-dot(v,v));}
fn lightPool(pos:vec2f)->f32{
  let d=pos*vec2f(1.8,1.44);
  return gauss(d)+gauss(d+vec2f(1.27,0.))+gauss(d-vec2f(1.27,0.));
}
fn hollow(pos:vec2f)->f32{
  var v=abs(pos);
  return min(length(v-u.corner.xy)-u.corner.z,length(v-u.side.xy)-u.side.z);
}
fn floorFinish(pos:vec2f)->vec3f{
  // Dim, warm aggregate floor next to the lamps. Broad offset penumbrae
  // under the apron let the edges read against the surrounding room.
  let q=pos+vec2f(.21,.13);
  let gap=rounded(pos,vec2f(1.30,.735),.127);
  let shade=.42+.58*edge(-.05,.37,gap);
  let warm=.47+.25*gauss((pos+vec2f(.55,-.25))*vec2f(.68,.72));
  var stone=vec3f(.677,.555,.418);
  let a=textureSample(tooth,toothSampler,q*.22).gba;
  let b=textureSample(tooth,toothSampler,q*.53).gba;
  var grain=textureSample(tooth,toothSampler,q*.96).g;
  stone*=.91+.067*grain+.08*b.r+.069*a.g;
  stone+=vec3f(.163,.14,.11)*edge(.65,.88,b.g);
  stone*=1.-.31*edge(.71,.92,a.b)-.22*edge(.71,.94,b.b);
  stone+=vec3f(.16,.122,.079)*exp(-gap*gap*25.)*(.13+.81*grain);
  let grid=abs(fract(q*1.6)-.5);
  stone*=.84+.16*edge(.001,.005,min(grid.x,grid.y));
  let corner=abs(pos)-vec2f(1.446,.625);
  var spill=vec3f(.083,.065,.04)*gauss(corner*vec2f(3.,5.3));
  spill+=vec3f(.112,.063,.022)*gauss((pos-vec2f(-1.78,-.16))*vec2f(3.,2.2));
  spill+=vec3f(.083,.058,.036)*gauss((pos-vec2f(1.71,.09))*vec2f(3.5,2.1));
  return (stone*warm+spill)*shade*(1.-.59*edge(.16,1.26,gap));
}
fn baize(pos:vec2f,lip:f32,cut:f32,rail:bool)->vec3f{
  let q=abs(pos);
  let uv=pos*vec2f(.765,1.025);
  let fuzz=textureSample(tooth,toothSampler,uv).gba;
  let nap=textureSample(tooth,toothSampler,uv*.47).gba;
  let mottle=textureSample(tooth,toothSampler,uv*.025).gba;
  let lamp=lightPool(pos);
  var wear=.017*nap.r+.018*mottle.g+.012*mottle.b;
  var grain=(fuzz.r-.5)*.067+(fuzz.b-.5)*.042+(nap.b-.5)*.032;
  var glow=.618+.305*lamp+.067*gauss(pos+vec2f(.65,.33));
  var teal=vec3f(.043,.534,.543);
  if(rail) {
    let N=normalize(n);
    let along=clamp(-lip/.061,0.,1.);
    let lighting=.85+.09*N.y-.18*dot(N.xz,vec2f(.42,.86));
    teal=vec3f(.053,.471,.463)*(.97+.245*gauss(vec2f(6.*(along-.19),0.))-.34*pow(along,3.));
    teal*=lighting*max(.56,.95+.12*N.y);
    teal+=vec3f(.15,.17,.151)*pow(max(dot(N,normalize(vec3f(-.185,.88,-.5))),0.),15.);
    teal*=.72+.28*edge(.0002,.0025,abs(along-.88)*.062);
    teal*=.55+.45*edge(.002,.017,cut);
  } else {
    // The upper cushion cuts light from three lamps over the playfield.
    let inset=max(lip,0.);
    let opening=edge(-.005,.026,cut);
    glow*=1.-(.56*exp(-inset*114.)+.19*exp(-inset*30.))*opening;
    glow*=.26+.74*edge(-.003,.016,cut);
    let spot=length(pos-vec2f(.565,0.));
    teal=mix(vec3f(.028,.153,.15),teal,edge(.009,.0105,spot));
    // Very light rubbed areas around the break line and rack point.
    wear+=.019*gauss(vec2f((q.x-.565)*8.,pos.y*12.));
    wear+=.016*gauss(vec2f((pos.x+.6)*3.,(pos.y+.036)*115.));
    let chalk=textureSample(tooth,toothSampler,pos*vec2f(.019,.044)).g;
    wear+=.052*edge(.746,.916,chalk)*nap.r;
    teal+=vec3f(.046,.037,.021)*gauss(pos*vec2f(2.,2.41));
    let thread=sin(2310.*pos.x+2110.*pos.y);
    grain+=thread*.009*(1.-edge(.0011,.0018,fwidth(pos.x)));
  }
  return teal*(glow+.72*grain)+vec3f(.65,.75,.68)*(wear-.024)+vec3f(.38,.52,.49)*grain;
}
// Curved nickel castings reflect the overhead lights, oak walls, dark
// apron and the green bed. Broad soft reflections survive downsampling.
fn nickel(pos:vec2f,N:vec3f,border:f32,joint:f32)->vec3f{
  let q=abs(pos);
  var v=vec2f(pos.x,pos.y);
  if(q.x-q.y>.54){v=v.yx;}
  let brush=textureSample(tooth,toothSampler,v*vec2f(.62,1.1)).r;
  let turn=atan2(q.y-.598,max(.002,q.x-1.149));
  let wave=sin(v.x*24.+v.y*8.4);
  var s=.24*sin(pos.x*7.+pos.y*5.)+.11*cos(pos.y*19.+pos.x*8.);
  s+=.14*wave+.11*cos(95.*border);
  s+=.40*cos(3.*turn)*edge(1.132,1.23,q.x);
  s+=.41*dot(N.xz,vec2f(-.56,-.61))-.39*(1.-N.y);
  s+=.24*sin(border*307.)*(1.-edge(.003,.023,border));
  var metal=mix(vec3f(.201,.182,.162),vec3f(.866,.833,.774),edge(-.68,.64,s));
  metal=mix(metal,vec3f(.18,.236,.218),.43*exp(-abs(s+.13)*15.));
  metal+=vec3f(.196,.20,.218)*exp(-abs(s-.05)*19.);
  metal+=vec3f(.208,.183,.157)*exp(-abs(s-.31)*10.);
  metal+=(brush-.50)*.127;
  metal+=.21*exp(-abs(border-.0055)*435.)-.27*exp(-abs(border-.012)*910.);
  metal*=.29+.71*edge(0.,.004,joint);
  // Recessed machine screws on the castings.
  let slot=q-select(select(vec2f(1.095,.705),vec2f(1.267,.529),q.x>1.225),vec2f(.066,.708),q.x<.38);
  let r=length(slot);
  let bar=dot(slot,vec2f(.832,.555));
  let head=.53+39.*bar-.42*(1.-edge(.00032,.0015,abs(bar)));
  metal*=.19+.81*edge(.0055,.008,r);
  metal+=vec3f(.94,.919,.846)*head*(1.-edge(.0045,.0057,r));
  return metal;
}
fn wood(pos:vec2f,gap:f32, bore:f32)->vec3f{
  let q=abs(pos);
  let N=normalize(n);
  let seam=max(min(q.x-1.071,q.y-.505),.087-q.x);
  let joint=max(seam,.012-gap);
  if(joint>0.){return nickel(pos,N,gap,joint)*(.30+.7*edge(.009,.021,bore));}
  let uv=select(pos,pos.yx,q.x>1.155);
  var grain=textureSample(tooth,toothSampler,uv*vec2f(.758,2.05)).r;
  let ring=textureSample(tooth,toothSampler,uv*vec2f(.19,.962)).r;
  var mahogany=mix(vec3f(.208,.081,.035),vec3f(.642,.333,.147),.68*grain+.32*ring);
  mahogany*=.827+.18*lightPool(pos);
  let l=pow(max(0.,dot(N,normalize(vec3f(-.15,.914,-.27)))),24.);
  mahogany+=l*vec3f(.156,.11,.075)*(.6+.31*cos((uv.x+uv.y)*8.));
  var glaze=gauss(vec2f((gap-.078)*132.,sin(pos.x*5.+pos.y*9.)));
  glaze+=.57*gauss(vec2f((gap-.031)*379.,cos(pos.x*8.+pos.y*7.)));
  mahogany+=glaze*vec3f(.158,.096,.046);
  // Inlaid dark hairlines and narrow brass bead.
  let edgeLine=min(abs(gap-.022),abs(gap-.082));
  mahogany*=.64+.36*edge(.00025,.0016,edgeLine);
  mahogany=mix(vec3f(.83,.64,.36),mahogany,edge(.00022,.00135,abs(gap-.025)));
  mahogany*=.42+.58*edge(.0004,.005,-joint);
  mahogany*=.32+.68*edge(.006,.020,bore);
  let powder=gauss((pos-vec2f(-.343,.679))*29.);
  let dust=edge(.67,.876,textureSample(tooth,toothSampler,pos*.81).g);
  mahogany=mix(mahogany,vec3f(.18,.494,.55),powder*dust*.8);
  mahogany*=1.-.84*gauss((pos-vec2f(-.351,.692))*49.);
  return mahogany;
}
fn leather(pos:vec2f)->vec3f{
  var v=abs(pos);
  let c=select(u.corner,u.side,v.x<.5);
  let q=v-c.xy;
  let d=length(q)-c.z;
  let N=normalize(n);
  let radiance=.063+.19*pow(max(0.,dot(N,normalize(vec3f(-.34,.89,-.26)))),9.);
  let wall=clamp(.71+p.y*12.,0.,1.);
  let studs=.7+.3*edge(.19,.46,abs(fract(atan2(q.y,q.x)*41.)-.5));
  var leather=mix(vec3f(.026,.018,.014),vec3f(.124,.102,.092),wall);
  leather+=radiance*wall*vec3f(.88,.93,.94);
  leather*=1.-.73*exp(-abs(d-.009)*590.)*studs;
  leather+=vec3f(.131,.113,.094)*exp(-abs(d-.013)*631.)*studs;
  return leather*(.76+.3*textureSample(tooth,toothSampler,pos*.86).g);
}
@fragment fn fs(i:Output)->@location(0) vec4f{
  p=i.p;n=i.n;
  var col:vec3f;
  let pos=p.xz;
  let bore=hollow(pos);
  let lip=min(u.bed.x-abs(pos.x),u.bed.y-abs(pos.y));
  if(u.finish<.5){col=floorFinish(pos);}
  else if(u.finish<2.5) {
    if(bore<0. && u.finish<1.5){discard;}
    col=baize(pos,lip,bore,u.finish>1.5);
  } else if(u.finish<3.5) {
    if(bore<.008){discard;}
    col=wood(pos,-rounded(pos,vec2f(1.307,.735),.114),bore);
  } else if(u.finish<4.5){col=leather(pos);}
  else if(u.finish<5.5) {
    var v=pos-vec2f(-.343,.679);
    let q=mat2x2f(.955,-.296,.296,.955)*v;
    let r=length(q);
    var grain=textureSample(tooth,toothSampler,pos*.875).g;
    col=mix(vec3f(.079,.20,.34),vec3f(.211,.669,.758),edge(.006,.009,r));
    col*=.75+.22*grain+.36*edge(-.006,.007,q.y);
    col+=vec3f(.23,.173,.13)*edge(.01,.013,max(abs(q.x),abs(q.y)));
    col*=.61+.39*normalize(n).y;
  } else {
    // Pearl sights let players judge angles against the rail.
    col=select(vec3f(.254,.147,.079),vec3f(.94,.914,.784)+.107*sin(pos.x*460.+pos.y*30.),u.finish>6.5);
  }
  return vec4f(col,1.);
}`
};

const plate={
  label:'Cached table',inputs:'position uv',varying:'uv:vec2f',maps:'plate',
  vertex:`
  o.clip=u.model*vec4f(v.position.xy,0.,1.);
  o.uv=vec2f(v.uv.x,1.-v.uv.y);`,
  fragment:`
@fragment fn fs(i:Output)->@location(0) vec4f{
  return textureSample(plate,plateSampler,i.uv);
}`
};

const ballLayer={
  inputs:'position instanceMatrix data',uniforms:'bed:vec2f',
  varying:'uvBall:vec2f centre:vec2f info:vec4f',
  vertex:`
  o.centre=v.m3.xz;o.info=v.data;
  o.uvBall=vec2f(v.position.x,-v.position.y);
  `,
  fragment:`
var<private> uvBall:vec2f;
var<private> centre:vec2f;
`
};
const projectBall=`
  let p=v.m3.xyz+v.data.y*vec3f(o.uvBall.x,0.,o.uvBall.y);
  o.clip=u.projection*u.view*vec4f(p,1.);`;
const shadow={
  ...ballLayer,label:'Pool shadows',
  vertex:ballLayer.vertex+'o.uvBall*=2.65;'+projectBall,
  fragment:ballLayer.fragment+`
fn penumbra(lightX:f32)->f32{
  let q=uvBall-(centre-vec2f(lightX,-.22))*.78;
  return 1.-smoothstep(.49,1.56,dot(q,q));
}
@fragment fn fs(i:Output)->@location(0) vec4f{
  uvBall=i.uvBall;centre=i.centre;let info=i.info;
  let d=dot(uvBall,uvBall);
  var opacity=.82*exp(-d*.91)+.204*(penumbra(-.706)+penumbra(.706)+penumbra(0.));
  let lip=u.bed-abs(centre+info.y*uvBall);
  opacity*=.28+.72*smoothstep(-.008,.005,min(lip.x,lip.y));
  return vec4f(.002,.025,.022,opacity*info.z*info.w);
}`
};

const balls={
  ...ballLayer,label:'Pool balls',maps:'digits',
  inputs:ballLayer.inputs+' closeBy',
  varying:ballLayer.varying+' neighbours:vec4f a:vec3f b:vec3f c:vec3f',
  vertex:ballLayer.vertex+`o.uvBall*=1.16;
  o.neighbours=v.closeBy;o.a=v.m0.xyz;o.b=v.m1.xyz;o.c=v.m2.xyz;`+projectBall,
  fragment:ballLayer.fragment+`
fn enamel(id:f32)->vec3f{
  var i=fract((id-1.)/8.)*8.;
  if(i<.5){return vec3f(1.,.702,.027);}
  if(i<1.5){return vec3f(.055,.204,.679);}
  if(i<2.5){return vec3f(.865,.061,.063);}
  if(i<3.5){return vec3f(.353,.093,.568);}
  if(i<4.5){return vec3f(1.,.337,.036);}
  if(i<5.5){return vec3f(.035,.455,.218);}
  if(i<6.5){return vec3f(.542,.061,.133);}
  return vec3f(.044,.035,.045);
}
fn disk(r:f32, centre:f32)->f32{
  let w=clamp(fwidth(r)*.53,.003,.12);
  return 1.-smoothstep(centre-w,centre+w,r);
}
fn paint(local:vec3f,id:f32)->vec3f{
  let ivory=vec3f(.99,.965,.885);
  if(id<.5) {
    // Regulation-size cue with small red witness spots for observing spin.
    let q=abs(local);
    let r=min(length(q.xy),min(length(q.xz),length(q.yz)));
    return mix(ivory,vec3f(.69,.033,.062),disk(r,.104));
  }
  var dye=enamel(id);
  let band=disk(abs(local.z),.638);
  if(id>8.){dye=mix(ivory,dye,band);}
  let mark=vec2f(local.x*sign(local.y),local.z)/1.154;
  let panel=disk(length(mark),.5);
  var uv=clamp(mark+.5,vec2f(.012),vec2f(.988));
  uv=(uv+vec2f(fract(id/4.)*4.,floor(id/4.)))*.25;
  let ink=textureSample(digits,digitsSampler,uv).r;
  return mix(dye,mix(vec3f(.05,.035,.041),ivory,ink),panel);
}
// Brass pendants, warm windows and the green reflected horizon. Simulate
// all three Stiftskeller lamps in world space, even through a spin.
fn lamp(ray:vec3f,x:f32)->vec3f{
  let axis=normalize(vec3f(x-centre.x,1.14,-.19-centre.y));
  let d=length(ray-axis);
  let w=clamp(fwidth(d)*.5,.009,.14);
  let body=1.-smoothstep(.115-w,.115+w,d);
  let rim=1.-smoothstep(.016,.016+w,abs(d-.195));
  return vec3f(1.,.93,.735)*(.54*body+.23*exp(-d*d*16.)+.24*rim);
}
fn contact(offset:vec2f)->f32{
  let s=length(offset-uvBall);
  return .56+.44*smoothstep(.87,1.54,s);
}
@fragment fn fs(i:Output)->@location(0) vec4f{
  uvBall=i.uvBall;centre=i.centre;
  let info=i.info;let neighbours=i.neighbours;let basis=mat3x3f(i.a,i.b,i.c);
  let r=length(uvBall);
  let coverage=disk(r,1.);
  if(coverage<.003){discard;}
  let N=vec3f(uvBall.x,sqrt(max(0.,1.-r*r)),uvBall.y);
  let paintColor=paint(N*basis,info.x);
  let ray=reflect(vec3f(0.,-1.,0.),N);
  let key=normalize(vec3f(-.36*centre.x-.27,1.,-.64*centre.y-.49));
  let light=.296+.547*max(dot(key,N),0.)+.303*N.y;
  var coat=paintColor*light;
  let fresnel=pow(1.-N.y,2.);
  let horiz=exp(-pow(abs(ray.y+.24)*8.,2.));
  coat+=vec3f(.099,.065,.043)*horiz;
  coat+=vec3f(.031,.20,.19)*(.24+fresnel)*smoothstep(.35,.92,-ray.y);
  // Glancing light from the annex windows at the edge of the clear coat.
  var window=exp(-16.*abs(ray.z+.831))*smoothstep(-.17,.05,ray.y);
  window*=.62+.38*sin(ray.x*24.);
  coat+=vec3f(.68,.706,.66)*window;
  let glint=distance(ray,normalize(vec3f(-.56,.38,-.83)));
  coat+=vec3f(1.,.98,.94)*(.76*exp(-68.*glint*glint)+.15*exp(-7.*glint*glint));
  let lip=u.bed-abs(centre+info.y*uvBall);
  var shade=.52+.48*smoothstep(0.,.026,min(lip.x,lip.y));
  shade*=contact(neighbours.xy)*contact(neighbours.zw);
  coat*=shade;
  var spec=lamp(ray,-.706)+lamp(ray,0.)+lamp(ray,.706);
  // Keep the numerals legible under a light directly above a ball.
  spec*=mix(.36,1.,smoothstep(.17,.41,r));
  coat+=spec*shade*(.32+.68*smoothstep(.12,.34,max(max(paintColor.r,paintColor.g),paintColor.b)));
  return vec4f(coat*info.z,coverage*info.w);
}`
};

const cue={
  label:'House cue',inputs:'position normal',uniforms:'opacity:f32',
  varying:'p:vec3f n:vec3f table:vec2f',
  vertex:`
  o.p=v.position;o.n=v.normal;
  let world=u.model*vec4f(v.position,1.);
  o.table=world.xz;
  o.clip=u.projection*u.view*world;`,
  fragment:`
@fragment fn fs(i:Output)->@location(0) vec4f{
  let p=i.p;let n=i.n;
  let s=-p.x;
  let N=normalize(n);
  let side=N.z;let grain=sin(s*22.+p.z*1610.+.83*cos(7.*s+side));
  let pore=.4*cos(grain*11.+36.*s)+.6*sin(s*28.+side*37.);
  let shine=exp(-17.*abs(side+.39));
  let silk=.56+.48*max(0.,dot(N,normalize(vec3f(0.,1.,-.38))));
  var body=vec3f(.966,.772,.484)*(.998+.055*grain+.03*pore);
  if(s<.007){body=select(vec3f(.097,.168,.168),vec3f(.094,.60,.687),s<.003);}
  else if(s<.037){body=vec3f(.986,.95,.824);}
  else if(s<.043){body=vec3f(.366,.168,.063);}
  else if(s>.716) {
    let phase=atan2(N.z,N.y);
    let dart=abs(sin(2.*phase+.35));
    let line=abs(s-.799-.157*dart);
    if(s>.799+.157*dart){body=vec3f(.18,.052,.024)*(.87+.19*pore);}
    if(line<.006){body=vec3f(.084,.047,.039);}
    if(line<.0022){body=vec3f(.92,.696,.36);}
    if(s>1.018 && s<1.305){body=vec3f(.084,.112,.147)*(.88+.19*cos(s*1388.+phase));}
    if(s<.752||abs(s-1.013)<.009||abs(s-1.311)<.009||abs(s-1.411)<.008){body=mix(vec3f(.326,.216,.087),vec3f(.985,.902,.71),.43+.38*sin(side*9.)+.125*grain);}
    if(s>1.424){body=vec3f(.06);}
  }
  body=body*silk+vec3f(1.,.93,.84)*shine*(select(.22,.41,s>.715));
  let rim=1.-abs(N.z);
  return vec4f(body,u.opacity*smoothstep(0.,max(.02,fwidth(rim)*.71),rim));
}`
};
const penumbra={
  ...cue,label:'Cue shadow',
  fragment:`
@fragment fn fs(i:Output)->@location(0) vec4f{
  let p=i.p;let table=i.table;
  let s=clamp(-p.x,0.,1.44);
  let r=.010+.021*s;
  let t=(p.z-.012-.024*s)/r;
  let d=(p.z-.008)/r;
  var shade=.23*exp(-t*t*.82)+.15*exp(-d*d*.46);
  shade*=smoothstep(-.005,.015,-p.x)*(1.-smoothstep(1.42,1.49,-p.x));
  let q=abs(table)-vec2f(1.307,.735)+.114;
  shade*=1.-.93*smoothstep(.112,.12,length(max(q,vec2f(0.))));
  return vec4f(.032,.022,.021,shade*u.opacity);
}`
};
const guide={
  label:'Pool guide',inputs:'position ends style',varying:'coord:vec2f attr:vec4f len:f32',
  uniforms:'stroke:f32',
  vertex:`
  let delta=v.ends.zw-v.ends.xy;
  o.len=length(delta);
  let dir=select(vec2f(1.,0.),delta/max(o.len,.0001),o.len>.0001);
  let extent=select(5.*u.stroke,v.style.w+8.*u.stroke,v.style.w>0.);
  o.coord=vec2f(.5*o.len,0.)+vec2f(v.position.x,-v.position.y)*vec2f(.5*o.len+extent,extent);
  let p=v.ends.xy+dir*o.coord.x+vec2f(-dir.y,dir.x)*o.coord.y;
  o.attr=v.style;
  o.clip=u.projection*u.view*vec4f(p.x,.06,p.y,1.);`,
  fragment:`
@fragment fn fs(i:Output)->@location(0) vec4f{
  let attr=i.attr;let coord=i.coord;let len=i.len;
  let k=attr.w;
  let ink=attr.rgb;
  var d:f32;var fade=.87;
  if(k>0.) {
    let r=length(coord);
    d=abs(r-k);
    if(k>.031) {
      let q=abs(coord);
      d=min(d,max(abs(max(q.x,q.y)-k-3.*u.stroke)-2.*u.stroke,min(q.x,q.y)));
    } else {
      d=min(d,r-.001);
    }
  } else {
    let a=coord.x;let b=abs(coord.y);
    d=max(b,max(-a,a-len));
    if(k< -.5 && k>-1.5) {
      let period=.023+u.stroke*4.;
      let dots=length(vec2f(fract(a/period)*period-period*.5,coord.y));
      fade=.74+.24*(1.-smoothstep(.84*u.stroke,1.91*u.stroke,dots));
      d=max(min(b,dots-u.stroke*.83),max(-a,a-len));
    } else if(k< -1.5) {
      fade=.49;
      d=max(d,fract(a/.044)*.044-.022);
    } else {
      let tip=abs((len-a)*.5-b);
      let arrow=max(tip,(len-a)-u.stroke*6.);
      d=max(min(b,arrow),max(-a,a-len));
    }
  }
  let t=d/u.stroke;
  let halo=.41*(1.-smoothstep(.66,1.94,t));
  let body=1.-smoothstep(.22,1.17,t);
  return vec4f(mix(vec3f(.013,.06,.065),ink,body),fade*max(halo,body));
}`
};

export function bindPool({renderer:r,table:bed,back,balls:rack,shot}){
  for(const mesh of bed.scene.children)r.use(mesh.material,table);
  r.use(back.material,plate);
  r.use(rack.balls.material,balls);r.use(rack.shadows.material,shadow);
  r.use(shot.mesh.material,guide);
  r.use(shot.cue.wood.material,cue);r.use(shot.cue.penumbra.material,penumbra)
}
