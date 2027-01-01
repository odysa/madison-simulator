// Stadium, football and field use the authored atlas textures and simulation
// uniforms. The dynamic scoreboard is uploaded only when its revision changes.
const uniforms='sun:vec3f dusk:f32';
const common=`
fn sat(along:f32)->f32{return clamp(along,0.,1.);}
fn grain(p:vec2f)->f32{
  var q=fract(vec3f(p.xyx)*vec3f(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
fn tint(rgb:vec3f,shade:f32)->vec3f{
  let light=mix(vec3f(.955,.984,1.06),vec3f(1.042,1.,.916),shade);
  return rgb*mix(light,mix(vec3f(1.06,.99,.94),vec3f(1.29,1.,.766),shade),u.dusk);
}
fn haze(rgb:vec3f,p:vec3f)->vec3f{
  let d=distance(u.eye.xyz,p);
  return mix(rgb,mix(vec3f(.84,.864,.89),vec3f(1.,.86,.69),u.dusk),min(.235,d*.00115));
}
`;
const turf={
  label:'Turf',maps:'noiseMap markings',inputs:'position',varying:'p:vec3f',
  uniforms:uniforms+' ball:vec3f axis:vec3f',
  vertex:`
  let w=u.model*vec4f(v.position,1.);
  o.p=w.xyz;o.clip=u.projection*u.view*w;`,
  fragment:common+`
// Narrow post and bar shadows are evaluated analytically so they remain
// connected to the tubes at the lowest detail setting.
fn lineShade(q:vec2f,a:vec2f,b:vec2f,width:f32,aa:f32)->f32{
  let ab=b-a;
  let t=sat(dot(q-a,ab)/max(.001,dot(ab,ab)));
  return 1.-smoothstep(width-aa,width+aa,length(q-a-t*ab));
}
@fragment fn fs(i:Output)->@location(0) vec4f{
  let p=i.p;
  let f=p.xz;
  let eye=distance(u.eye.xyz,p);
  let d=vec2f(dpdx(f.x),dpdy(f.y));
  let aa=max(.012,length(d)*.56);
  let base=textureSample(noiseMap,noiseMapSampler,(f+7.)*.017).rgb-.5;
  let mid=textureSample(noiseMap,noiseMapSampler,f*.0024).rgb-.5;
  let fine=textureSample(noiseMap,noiseMapSampler,f*vec2f(.39,.161)).rgb-.5;
  let grass=dot(fine,vec3f(.143,.173,.114));
  let blades=dot(base,vec3f(.067,.031,.05))+.106*mid.b+.079*mid.g;
  let strip=.5+.5*sin(3.14159265*(f.y/4.572+.015*base.x+.009*mid.y));
  let stripes=.032*smoothstep(.36,.69,strip);
  var color=vec3f(.276,.424,.19)+vec3f(stripes+.032*mid.r)+vec3f(.009,.018,.005)*mid.r;
  let wear=1.-smoothstep(.02,.24,abs(fract(f.y/.9144+.5)-.5));
  color+=.011*wear;
  let line=textureSample(markings,markingsSampler,vec2f(.5+f.x/64.,1.-(f.y+8.)/128.)).rgb;
  let warm=max(.0,line.r-line.g);
  color=mix(color,vec3f(.674,.064,.117),warm);
  color=mix(color,vec3f(.923,.914,.829),line.g);
  color+=(blades+grass)*(1.-.47*line.g);
  // The finest strands are sampled only at the tee. Along field-space Z
  // their apparent length quickly contracts to a fraction of a pixel.
  if(eye<5.5){
    let pos=f*vec2f(311.,117.);
    let tuft=textureSample(noiseMap,noiseMapSampler,(pos+base.xy)/512.).rgb;
    let fleck=(tuft.r-.5)*.144+(tuft.b-.5)*.113;
    let luma=1.-smoothstep(1.43,5.5,eye);
    color+=luma*fleck*vec3f(.77,.98,.65);
  }
  var ambient=.89+.09*u.sun.y;
  let shade=1.-smoothstep(22.4,30.,abs(f.x));
  let stand=mix(1.,.65,smoothstep(9.,31.,f.x*sign(u.sun.x)+10.*u.dusk));
  ambient*=stand*(.77+.23*shade);
  color=tint(color,stand)*ambient;
  let beam=-u.sun.xz/max(.19,u.sun.y);
  var posts=0.;
  for(var j=0;j<2;j++){
    let post=vec2f(select(2.8734,-2.8734,j==0),0.);
    posts=max(posts,lineShade(f,post+beam*3.0,post+beam*12.2,.068,aa+.076));
  }
  posts=max(posts,lineShade(f,vec2f(-2.88,0.)+beam*3.,vec2f(2.88,0.)+beam*3.,.06,aa+.045));
  posts=max(posts,lineShade(f,vec2f(0.,-1.9),vec2f(0.,-1.9)+1.9*beam,.19,aa+.018));
  posts=max(posts,lineShade(f,vec2f(0.,-1.9)+beam*1.9,beam*3.,.111,aa+.052));
  color*=1.-posts*.325;
  let h=u.ball.y;
  let q=f-u.ball.xz;
  let contact=length(q/vec2f(.105,.092));
  // Project the spinning ellipsoid onto the turf along the actual sun
  // vector. The long low-sun shadow stays attached at the lower tip.
  let a=u.axis.xz+u.axis.y*beam;
  let r=.085*.085;let delta=.141*.141-r;
  let diag=r*(1.+beam*beam)+delta*a*a;
  let off=r*beam.x*beam.y+delta*a.x*a.y;
  let d0=q-h*beam;
  let d2=dot(diag.yx,d0*d0)-2.*off*d0.x*d0.y;
  let shadow=sqrt(max(0.,d2)/max(.000001,diag.x*diag.y-off*off));
  let blur=.16+.294*h;
  let fade=1.-smoothstep(.946-blur,1.04+blur,shadow);
  color*=1.-fade*(.57-.347*smoothstep(.27,7.,h));
  color*=1.-.695*(1.-smoothstep(.01,2.22,contact))*(1.-smoothstep(.12,.6,h));
  color*=1.-.313*(1.-smoothstep(.02,.41,distance(f,vec2f(0.,-1.9))));
  color+=vec3f(.009)*(grain(i.clip.xy)-.5);
  return vec4f(haze(color,p),1.);
}`
};

const bowl={
  label:'Stadium',maps:'noiseMap crowd frontRows board',uniforms,
  inputs:'position uv normal tintRGB finish',varying:'p:vec3f st:vec2f col:vec3f k:f32 n:vec3f',
  vertex:`
  let w=u.model*vec4f(v.position,1.);
  o.p=w.xyz;o.st=v.uv;o.col=v.tintRGB;o.k=v.finish;o.n=v.normal;
  o.clip=u.projection*u.view*w;`,
  fragment:common+`
@fragment fn fs(i:Output)->@location(0) vec4f{
  let p=i.p;let n=i.n;let st=i.st;let k=i.k;let col=i.col;
  let N=normalize(n);let ray=normalize(u.eye.xyz-p);
  let down=sat(N.y);
  var key=sat(dot(N,u.sun));
  let nearRoof=smoothstep(.3,4.,p.y);
  let stepShadow=.91+.09*nearRoof;
  let luminance=.675+.346*key+.063*down;
  var c=col;
  if(k<.5){
    let noise=textureSample(noiseMap,noiseMapSampler,(p.xy+p.zy)*.017).rgb;
    c*=luminance*(.94+.123*noise.g);
  }else if(k<1.5){
    // Seating bowls are separate from their aisles, exits and railings.
    let grain=textureSample(noiseMap,noiseMapSampler,st*.018).r;
    let people=textureSample(crowd,crowdSampler,vec2f(st.x,st.y)).rgb;
    let ramp=.683+.433*sat(p.y*.094);
    var shadow=.71+.29*smoothstep(-66.,-56.,p.x+p.y*.125);
    if(p.x>33.){shadow*=.61+.39*smoothstep(13.,19.,p.y);}
    c=people*col*(.87+.18*grain)*ramp*shadow;
    c=mix(c,c*vec3f(.8,.801,.93),u.dusk*.56);
    key=.85*shadow;
  }else if(k<2.5){
    let r=length(fract(st*vec2f(945.,256.))-.5);
    let fade=smoothstep(1.7,4.,fwidth(st.x)*940.);
    c=textureSample(board,boardSampler,st).rgb*(1.-.148*(1.-fade)*smoothstep(.37,.49,r));
    key=.5;
  }else if(k<3.5){
    let reflected=reflect(-ray,N);
    let cloud=textureSample(noiseMap,noiseMapSampler,(p.xz+p.yy)*.0007).g;
    var sky=mix(vec3f(.13,.18,.22),vec3f(.54,.72,.87),smoothstep(-.21,.34,reflected.y));
    sky+=vec3f(.08,.04,.04)*cloud;
    c=mix(c,sky,.26+.49*pow(1.-sat(dot(N,ray)),2.));
    c+=vec3f(.074)*pow(sat(dot(reflected,u.sun)),18.);
    c*=.768+.334*textureSample(noiseMap,noiseMapSampler,p.xz*.0008).r;
  }else if(k<4.5){
    c*=.823+.272*key;
    let stripe=fract(st.x*32.);
    c*=1.-.31*(1.-smoothstep(0.,.07,stripe));
    c*=.65+.38*min(1.,st.y*3.);
  }else{
    if(k<5.5){c*=1.093;}
    else{
      let body=textureSample(frontRows,frontRowsSampler,st);
      if(body.a<.65){discard;}
      var shadow=.64+.36*smoothstep(1.35,5.45,p.y);
      if(p.x< -29.){shadow*=.83;}
      if(p.x>29.){shadow*=.68;}
      let local=textureSample(noiseMap,noiseMapSampler,(p.xy+p.zy*.24)*.0004).rgb;
      shadow*=.762+.411*local.y;
      key=.76*shadow;
      c=body.rgb*col*(.81+.19*sat(p.y/10.))*shadow*vec3f(1.,.87,.89);
    }
  }
  c=tint(c,key)*stepShadow;
  c+=vec3f(.019)*(grain(i.clip.xy)-.5);
  return vec4f(haze(c,p),1.);
}`
};

const solid={
  inputs:'position normal uv',uniforms,varying:'p:vec3f st:vec2f n:vec3f',
  vertex:`
  let w=u.model*vec4f(v.position,1.);
  o.p=w.xyz;o.st=v.uv;o.n=(u.model*vec4f(v.normal,0.)).xyz;
  o.clip=u.projection*u.view*w;`
};
const leather={
  ...solid,label:'Pebbled leather',maps:'noiseMap hideMap',
  fragment:common+`
@fragment fn fs(i:Output)->@location(0) vec4f{
  let p=i.p;let n=i.n;let st=i.st;
  let N=normalize(n);let ray=normalize(u.eye.xyz-p);
  var c=textureSample(hideMap,hideMapSampler,st).rgb;
  let bump=(textureSample(noiseMap,noiseMapSampler,st*vec2f(.6,.42)).g-.5);
  let facing=sat(dot(ray,N));
  let diffuse=sat(dot(N,u.sun)+bump*.21);
  let edge=pow(1.-facing,3.);
  let shine=pow(sat(dot(reflect(-u.sun,N),ray)),24.);
  let lobe=pow(sat(dot(reflect(-u.sun,N),ray)),6.);
  let fleck=sat(2.*c.r-.581);
  c*=.57+.196*N.y+.61*diffuse;
  c+=vec3f(.177,.138,.115)*shine*(.19+.9*fleck+bump);
  c+=vec3f(.092,.079,.063)*lobe*(.8+.54*bump);
  c+=vec3f(.107,.086,.068)*edge;
  c*=.76+.24*smoothstep(.03,.18,p.y);
  return vec4f(tint(c,diffuse),1.);
}`
};
function enamel(label,color,shine){
  return {...solid,label,fragment:common+`
@fragment fn fs(i:Output)->@location(0) vec4f{
  let N=normalize(i.n);let view=normalize(u.eye.xyz-i.p);
  var c=vec3f(${color});
  let key=sat(dot(N,u.sun));
  let spec=pow(sat(dot(reflect(-u.sun,N),view)),${shine}.);
  c*=.778+.29*key+.077*N.y;
  c+=vec3f(.19,.18,.132)*spec;
  return vec4f(haze(tint(c,key),i.p),1.);
}`}
}

const flags={
  label:'Wind ribbons',inputs:'position uv',uniforms:'wind:f32 clock:f32',varying:'st:vec2f',
  vertex:`
  o.st=v.uv;
  let s=v.uv.x;let t=u.clock*5.8;
  let k=select(1.,-1.,u.wind<0.);
  var p=vec3f(k*s*.82,v.position.y*(.141-.081*s)-.114*s*s,0.);
  p.z+=.094*s*sin(t-s*8.);
  p.y+=.039*s*cos(t-s*7.65);
  o.clip=u.projection*u.view*u.model*vec4f(p,1.);`,
  fragment:`
@fragment fn fs(i:Output)->@location(0) vec4f{
  return vec4f(vec3f(.987,.221,.094)*(.837+.164*i.st.y),1.);
}`
};
const dots={
  label:'Kick trail',inputs:'position uv instanceMatrix instanceColor',varying:'st:vec2f alpha:f32',
  vertex:`
  o.st=v.uv*2.-1.;o.alpha=v.instanceColor.r;
  let p=u.view*u.model*v.m3;
  o.clip=u.projection*(p+vec4f(v.position.xy*v.m0.x,0.,0.));`,
  fragment:`
@fragment fn fs(i:Output)->@location(0) vec4f{
  let d=length(i.st);
  return vec4f(mix(vec3f(1.,.982,.856),vec3f(.422,.274,.127),
    smoothstep(.46,.72,d)),i.alpha*(1.-smoothstep(.686,.993,d)));
}`
};

function sky(photo){
  return {
    label:'Stadium sky',inputs:'position',maps:photo?'dome':'',uniforms:'late:f32',varying:'dir:vec3f',
    vertex:`
  o.dir=v.position;
  let p=u.projection*vec4f((u.view*vec4f(v.position,0.)).xyz,1.);
  o.clip=p.xyww;`,
    fragment:`
@fragment fn fs(i:Output)->@location(0) vec4f{
  let v=normalize(i.dir);
  var c=mix(vec3f(.92,.938,.985),vec3f(.315,.545,.801),smoothstep(.0,.45,v.y));
  ${photo?`
  let x=mix(.247748,-.0781684,u.late)+atan2(v.x,-v.z)*.1591549;
  let y=atan2(max(.0,v.y)*mix(1.469,.7159,u.late),length(v.xz))*.63661977;
  var a=textureSample(dome,domeSampler,vec2f(x,y)).rgb;
  a*=mix(vec3f(1.),vec3f(.879,1.014,1.058),1.-smoothstep(.54,.89,a.r));
  c=mix(a,c,.16);
  c*=mix(vec3f(1.),vec3f(1.126,1.,.864),u.late*(1.-smoothstep(.1,.83,v.y)));`:''}
  return vec4f(c,1.);
}`
  }
}

export function bindFieldGoal({renderer:r,paint:m,dots:trail,flags:ribbons},dome){
  r.use(m.turf,turf);r.use(m.bowl,bowl);r.use(m.leather,leather);
  r.use(m.laces,enamel('Lacing','.977,.911,.782',10));
  r.use(m.yellow,enamel('Goal','1.,.891,.082',24));r.use(m.red,enamel('Pad','.744,.088,.143',24));
  r.use(dome.material,sky(dome.material.uniforms.dome.value));
  r.use(trail.material,dots);r.use(ribbons.children[0].material,flags)
}
