// Display-referred lacquer and wood. Only the render-target UV changes
// orientation: the camera matrices stay in the shared simulation convention.
const room={
  label:'Eight lanes',inputs:'position normal uv tint finish',maps:'signs',
  uniforms:'score:f32 mirrored:f32',varying:'p:vec3f n:vec3f col:vec3f st:vec2f kind:f32',
  vertex:`
  let w=u.model*vec4f(v.position,1.);
  o.p=w.xyz;o.n=(u.model*vec4f(v.normal,0.)).xyz;
  o.st=v.uv;o.col=v.tint;o.kind=v.finish;
  o.clip=u.projection*u.view*w;`,
  fragment:`
@fragment fn fs(i:Output)->@location(0) vec4f{
  let p=i.p;let n=i.n;let col=i.col;let st=i.st;let kind=i.kind;
  if(u.mirrored>.5&&p.y< -.002){discard;}
  let N=normalize(n);let V=normalize(u.eye.xyz-p);
  let lamp=cos((p.z-1.2)*1.38);
  let cove=pow(max(0.,lamp),5.);
  let floorAO=smoothstep(-.08,.24,p.y);
  let roofAO=smoothstep(.0,.46,2.93-p.y);
  var color=col;
  if(kind< -.5){
    let place=pow(10.,floor(-kind-.5));
    let digit=floor(u.score/place)%10.;
    let uv=vec2f(digit*150.+4.+142.*st.x,4.+184.*st.y)/vec2f(1536.,960.);
    let ink=textureSample(signs,signsSampler,uv).r;
    if(ink<.13){discard;}
    let glow=select(1.,.19,place>max(u.score,1.));
    color=mix(vec3f(.32,.39,.50),vec3f(.96,.98,1.),glow*smoothstep(.13,.94,ink));
  }else if(kind>4.5){
    let r=reflect(-V,N);
    let band=pow(.5+.5*cos(r.x*3.1+r.z*2.7),2.);
    let gloss=.09*band+.031*(1.-abs(dot(N,V)));
    color*=.74+.16*N.z+.051*lamp+.08*N.x;
    color+=gloss*vec3f(1.,.91,.81);
    color*=.7+.3*floorAO;
    color*=.66+.34*roofAO;
  }else if(kind>3.5){
    let r=reflect(-V,N);
    let edge=1.-smoothstep(.13,.86,N.y);
    let line=exp(-22.*abs(N.x-.71))+.65*exp(-26.*abs(N.x+.46));
    let streak=cos(14.*p.z+sin(136.*p.x));
    color*=.43+.36*edge+.18*lamp+.044*streak;
    color+=vec3f(.19,.158,.126)*line*(1.+.7*cove);
    color+=vec3f(.07,.046,.029)*max(0.,r.z);
  }else if(kind>2.5){
    color=textureSample(signs,signsSampler,st).rgb;
    let lens=clamp(1.-V.z,0.,1.);
    color=color*.90+vec3f(.086,.087,.098)+.018*lens;
  }else if(kind<1.5){
    var amb=.84+.12*N.y+.04*N.z+.062*N.x;
    amb+=.136*cove+.045*lamp;
    amb*=.70+.30*floorAO;
    amb*=.82+.18*roofAO;
    amb*=.5+.50*smoothstep(-1.18,-.27,p.z);
    let wall=smoothstep(6.4,8.24,abs(p.x-1.37));
    color*=mix(vec3f(amb),vec3f(amb*.85),wall);
    if(kind>.5){
      let r=reflect(-V,N);
      let flash=pow(max(0.,r.y*.79+r.z*.55+r.x*.27),16.);
      let vertical=.5+.5*cos(r.z*5.71+r.x*3.);
      color+=vec3f(.23,.206,.18)*flash+.113*pow(vertical,7.);
      color+=.055*pow(clamp(1.-abs(dot(N,V)),0.,1.),3.);
      let seam=1.-smoothstep(.0,.024,abs(fract((p.z+.37)*.475)-.5));
      color*=1.-.34*seam*smoothstep(.4,.88,N.y);
    }
    // Indirect amber pools below the pinsetter strips. Gentle falloff
    // by the corner where the machine sits against the kickback.
    let box=smoothstep(-.72,.1,p.z)*(1.-smoothstep(.62,1.17,p.z));
    let bloom=box*exp(-19.*abs(p.y-.759));
    color+=vec3f(.24,.182,.093)*bloom;
    color+=vec3f(.09,.057,.036)*box*max(N.y,0.);
    if(p.y<.06&&N.y>.5){
      let aisle=vec2f(abs(abs(p.x-1.37)-4.10),fract((p.z-3.36+3.25)/6.52)*6.52-3.25);
      color*=.58+.42*smoothstep(.16,.59,length(aisle));
    }
    color+=.017*fract(sin(dot(floor(p*293.),vec3f(13.13,23.87,17.23)))*2195.);
  }
  return vec4f(color,1.);
}`
};

const floor={
  label:'Lacquered maple',inputs:'position uv',maps:'boards reflectionMap',
  uniforms:'mirrorProjection:mat4x4f',varying:'p:vec3f st:vec2f reflection:vec4f',
  vertex:`
  let w=u.model*vec4f(v.position,1.);
  o.p=w.xyz;o.st=v.uv;o.reflection=u.mirrorProjection*w;
  o.clip=u.projection*u.view*w;`,
  fragment:`
fn inlays(b:f32,d:f32)->f32{
  let a=floor((b+2.5)/5.)*5.;
  let diff=abs(a-b)*.02735;
  let dx=fwidth(b)*.012;
  let dz=fwidth(d)*.48;
  let rank=abs(a-20.)*.2;
  // Seven dark wood arrows forming a chevron, then a line of dots
  // close to the release. Front edges fade with the pixel footprint.
  let along=(d-4.94+rank*.302)*6.25;
  let edge=.014*(1.-along);
  var arrow=1.-smoothstep(edge-dx,edge+dx,diff);
  arrow*=smoothstep(-dz,dz,along*.16)*(1.-smoothstep(.16-dz,.16+dz,along*.16));
  let dots=1.-smoothstep(.011-dx,.011+dx,length(vec2f(diff,d-1.95)));
  return select(0.,max(arrow,dots),rank<3.1);
}
@fragment fn fs(i:Output)->@location(0) vec4f{
  let p=i.p;let st=i.st;let reflection=i.reflection;
  let V=normalize(u.eye.xyz-p);
  let x=st.x;let edge=abs(x-.5)*2.;let d=18.288-p.z;
  let lane=step(-.01,st.y);
  let coord=vec2f(x,p.z*.202+st.y*.379);
  let wood=textureSample(boards,boardsSampler,coord).rgb;
  let grain=wood.g-.68;
  var darkness=.94-.036*cos(p.z*1.44+2.)+.075*max(0.,cos((p.z-2.15)*1.38));
  darkness*=1.-.15*smoothstep(4.,8.,abs(p.x-1.37));
  darkness*=1.-.135*smoothstep(.82,1.,edge)*lane;
  darkness*=.61+.39*smoothstep(-.95,.48,p.z);
  let marks=inlays(x*39.+.5,d)*lane;
  var base=wood*vec3f(.99,.989,.955)*darkness;
  base=mix(base,vec3f(.19,.12,.082),marks*.91);
  let foul=1.-smoothstep(.013,.013+fwidth(d),abs(d));
  base=mix(base,vec3f(.094,.066,.06),foul);
  var uv=reflection.xy/reflection.w*.5+.5;
  let q=sin(p.x*278.+sin(p.z*17.))+grain*9.;
  let blur=.002+.004*(1.-V.y);
  uv+=vec2f(q*.00064,grain*.021);
  uv.y=1.-uv.y;
  let dt=vec2f(.00037,-blur);
  var light=textureSampleBias(reflectionMap,reflectionMapSampler,uv,.32).rgb*.52;
  light+=textureSampleBias(reflectionMap,reflectionMapSampler,uv+dt,1.3).rgb*.24;
  light+=textureSampleBias(reflectionMap,reflectionMapSampler,uv-dt,1.3).rgb*.24;
  var gloss=.138+.29*pow(1.-clamp(V.y,0.,1.),3.);
  gloss*=mix(.21,1.,lane);
  var color=mix(base,light,gloss);
  color+=max(vec3f(0.),light-.63)*(.30+.23*grain)*mix(.12,1.,lane);
  if(lane<.5){
    let pair=abs(p.x-1.37);
    let hood=vec2f(min(abs(pair-2.18),abs(pair-6.02)),abs(p.z-21.08));
    let occlusion=length(max(vec2f(0.),hood-vec2f(.151,1.03)));
    color*=.56+.44*smoothstep(.014,.44,occlusion);
  }
  color+=.045*vec3f(1.,.88,.69)*pow(max(0.,cos((p.z-1.95)*1.173)),5.);
  return vec4f(color,1.);
}`
};

function lacquer(tenPin){
  return {
    label:tenPin?'Tenpins':'Delivery',inputs:'position normal instanceMatrix'+(tenPin?'':' instanceColor'),
    uniforms:'mirrored:f32',maps:'flecks',varying:'p:vec3f n:vec3f local:vec3f baseColor:vec3f',
    vertex:`
  let m=u.model*mat4x4f(v.m0,v.m1,v.m2,v.m3);
  let w=m*vec4f(v.position,1.);
  o.p=w.xyz;o.n=(m*vec4f(v.normal,0.)).xyz;
  o.local=v.position;o.baseColor=${tenPin?'vec3f(.77,.048,.135)':'v.instanceColor'};
  o.clip=u.projection*u.view*w;`,
    fragment:`
const tenPin=${tenPin};
fn slot(q:vec3f,bore:vec3f,width:f32)->f32{
  let d=distance(q,normalize(bore))-width;
  return 1.-smoothstep(-.009,.016,d);
}
@fragment fn fs(i:Output)->@location(0) vec4f{
  let p=i.p;let n=i.n;let local=i.local;let baseColor=i.baseColor;
  if(u.mirrored>.5&&p.y< -.001){discard;}
  let N=normalize(n);let V=normalize(u.eye.xyz-p);let H=reflect(-V,N);
  let side=dot(N,V);
  let lit=max(0.,dot(N,normalize(vec3f(-.43,.76,.6))));
  let bounce=.7+.3*smoothstep(-.55,.81,N.y);
  let light=vec3f(1.,.965,.926);
  let soft=pow(max(0.,dot(H,normalize(vec3f(-.43,.76,.52)))),7.);
  let sparkle=pow(max(0.,dot(H,normalize(vec3f(.24,.66,-.72)))),21.);
  // Long warm overhead strips, pinsetter tubes and dark spaces between.
  let strip=(H.z+H.x*.019+H.y*.015);
  var glint=1.-smoothstep(.018,.061,abs(strip-.51));
  glint+=(1.-smoothstep(.012,.04,abs(strip+.23)))*.62;
  glint+=(1.-smoothstep(.008,.027,abs(strip+.81)))*.31;
  glint*=smoothstep(.14,.48,H.y)*(1.-smoothstep(.58,.92,abs(H.x)));
  glint+=.8*pow(max(0.,dot(H,normalize(vec3f(-.72,.24,.64)))),104.);
  var color:vec3f;
  if(tenPin){
    let y=local.y+.145;
    var shade=clamp(.48+.295*bounce+.22*lit-.092*abs(N.x),0.,1.);
    shade*=.76+.24*smoothstep(-1.25,-.53,p.z);
    var glaze=vec3f(.988,.981,.957);
    let joint=min(abs(y-.229),abs(y-.264));
    let border=max(.0005,.46*fwidth(y));
    let stripe=1.-smoothstep(.010-border,.010+border,joint);
    glaze=mix(glaze,vec3f(.75,.046,.111),stripe);
    // Small ink stamp below the rings. Flecks at the widest contact
    // surface break up the white finish without a distracting pattern.
    let a=vec2f(local.x,y-.181);
    let ink=abs(length(a)-.012);
    if(local.z>.012&&abs(a.x)<.017&&abs(a.y)<.016){
      var logo=1.-smoothstep(.001,.0018,ink);
      logo=max(logo,1.-smoothstep(.004,.006,length(a)));
      glaze=mix(glaze,vec3f(.086,.186,.321),logo*.86);
    }
    let marks=textureSample(flecks,flecksSampler,vec2f(y*1.86,(local.x+local.z)*1.7)).rgb;
    glaze*=1.-.17*smoothstep(.805,.99,marks.b)*(1.-smoothstep(.094,.23,y));
    color=glaze*light*shade;
    color+=.088*soft+.134*sparkle+.47*glint;
    color+=vec3f(.038,.034,.045)*pow(1.-clamp(side,0.,1.),2.1);
    color*=.58+.42*smoothstep(.003,.006,y);
    color*=.69+.31*smoothstep(.0,.056,p.y);
    color+=vec3f(.06,.03,.011)*max(0.,-H.y);
  }else{
    let q=normalize(local);
    let uv=vec2f(q.x+q.z*.38,q.y-q.z*.49)*.57+.5;
    let bend=textureSample(flecks,flecksSampler,uv*.78).rg;
    let mica=textureSample(flecks,flecksSampler,uv*.66+1.14*bend).rgb;
    let vein=sin(14.*mica.y+36.*bend.x+3.22*q.x);
    let pearl=smoothstep(.24,.73,.68*mica.r+.32*bend.y+.065*vein);
    let dark=baseColor*.203+vec3f(.024,.015,.054);
    var resin=mix(dark,baseColor,pearl);
    resin+=.24*vec3f(1.,.82,.89)*pow(max(.0,mica.y),4.)*(1.+.65*vein);
    resin+=.12*step(.94,mica.z);
    color=resin*(.37+.36*bounce+.58*lit);
    let rim=pow(1.-clamp(side,0.,1.),2.42);
    color+=light*(.195*soft+.15*sparkle+.11*rim+glint*.81);
    color+=vec3f(.078,.045,.039)*smoothstep(.44,.99,H.y);
    color+=vec3f(.126,.094,.075)*smoothstep(.9,.98,dot(H,normalize(vec3f(.3,.38,.92))));
    color+=vec3f(.069,.046,.021)*max(0.,-.7*H.y);
    var hole=slot(q,vec3f(-.237,.584,1.),.095);
    hole+=slot(q,vec3f(.067,.696,1.),.10);
    hole+=slot(q,vec3f(.119,-.032,1.),.122);
    let lip=slot(q,vec3f(-.237,.584,1.),.115)+slot(q,vec3f(.067,.696,1.),.12)+slot(q,vec3f(.119,-.032,1.),.142);
    color=mix(color,dark+.068,clamp(lip,0.,1.));
    color=mix(color,vec3f(.023,.014,.031)+baseColor*.077*rim,clamp(hole,0.,1.));
    color*=.53+.47*smoothstep(-.01,.07,p.y);
  }
  return vec4f(color,1.);
}`
  }
}

const shadow={
  label:'Pin contact',inputs:'position uv instanceMatrix instanceColor',varying:'st:vec2f alpha:f32',
  vertex:`
  o.st=v.uv*2.-1.;o.alpha=v.instanceColor.r;
  o.clip=u.projection*u.view*u.model*mat4x4f(v.m0,v.m1,v.m2,v.m3)*vec4f(v.position,1.);`,
  fragment:`
@fragment fn fs(i:Output)->@location(0) vec4f{
  let st=i.st;let alpha=i.alpha;
  let d=dot(st,st);
  let mask=exp(-6.*d)*.75+.25*(1.-smoothstep(.04,1.,d));
  return vec4f(.084,.041,.033,alpha*mask);
}`
};

const dots={
  label:'Practice dots',inputs:'position uv instanceMatrix instanceColor',varying:'st:vec2f tip:f32',
  vertex:`
  o.st=v.uv*2.-1.;o.tip=v.instanceColor.r;
  let p=u.view*u.model*v.m3;
  o.clip=u.projection*(p+vec4f(v.position.xy*v.m0.x,0.,0.));`,
  fragment:`
@fragment fn fs(i:Output)->@location(0) vec4f{
  let r=length(i.st);
  var c=mix(vec3f(1.,.984,.88),vec3f(.31,.165,.09),smoothstep(.56,.7,r));
  if(i.tip>.5){
    c=mix(vec3f(.73,.07,.15),vec3f(1.,.964,.88),smoothstep(.5,.68,r));
    if(i.tip>1.5){c=vec3f(.98,.3,.21);}
  }
  return vec4f(c,.96*(1.-smoothstep(.75,1.,r)));
}`
};

export function bindBowling({renderer:r,coats:m,line}){
  r.use(m.room,room);r.use(m.ground,floor);
  r.use(m.pin,lacquer(true));r.use(m.ball,lacquer(false));
  r.use(m.shade,shadow);r.use(line.material,dots)
}
