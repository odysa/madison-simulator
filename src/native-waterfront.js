import {frameWGSL,shadowWGSL} from './native-shader.js';
import {illuminationWGSL} from './native-illumination.js';
import {anglingWGSL,writeAngling} from './native-angling.js';
import {vertexBuffers} from './native-mesh.js';

// Separate the animated shore objects from the city's hot terrain and
// facade pipelines. Their vertex layout and frame bindings are identical.
export function waterfrontKind(m,a,o){
  if(a.motion&&a.joint)return 40;
  if(a.flow)return 41;
  if(a.trail)return 42;
  if(o.name==='Floating autumn leaves')return 43;
  if(o.name==='Cockpit water mask')return 44;
  if(m.uniforms?.sailPrint){
    if(m.uniforms.wash)return 45;
    return m.name==='Backlit sailcloth and telltales'?46:47
  }
  if(a.signSide&&a.before&&a.after)return 48;
  if(o.isLine&&m.isLineBasicMaterial)return 49;
  if(m.uniforms?.rig&&m.uniforms?.curve)return 50;
  if(m.uniforms?.motion&&m.uniforms?.onWater)return 51;
  if(a.spray&&a.slot&&m.uniforms?.mark)return 52;
  return 0
}

export function waterfrontPass(p,info){
  if(info.kind===44)return p.seal;
  if(info.kind===49)return p.line;
  if(info.kind>=48)return info.transparent?p.filament:p.gear;
  return info.transparent?p.overlay:p.solid
}

// Reuse the per-model fields occupied by vehicle controls in the city.
// The hull inverse also applies to its articulated rudder, board and boom.
export function writeWaterfront(renderer,kind,u,data,k){
  if(kind>=48)return writeAngling(renderer,kind,u,data,k);
  if(kind===45)u.wash.value.toArray(data,k+24);
  if(kind===46)u.sailNo.value.toArray(data,k+24);
  if(kind===47){
    u.toHull.value.toArray(data,k+32);
    u.trim.value.toArray(data,k+24);
    u.shoes.value?.toArray(data,k+16);
    u.onSheet.value?.toArray(data,k+21);
    u.onTiller.value?.toArray(data,k+28)
  }
}

const source=`
struct Boat {
  model:mat4x4f, base:vec4f, params:vec4f, extra:vec4f,
  state:vec4f, transform:mat4x4f
}
@group(0) @binding(1) var<uniform> boat:Boat;
@group(1) @binding(0) var repeating:sampler;
@group(1) @binding(1) var clamped:sampler;
@group(1) @binding(2) var colors:texture_2d_array<f32>;
@group(1) @binding(5) var printMap:texture_2d<f32>;
@group(1) @binding(6) var swatch:texture_2d<f32>;

struct Vertex {
  @location(0) p:vec3f,@location(1) uv:vec2f,@location(2) n:vec4f,
  @location(3) coat:vec4f,@location(4) hinge:vec4f,
  @location(5) x:vec4f,@location(6) y:vec4f,@location(7) z:vec4f,@location(8) t:vec4f,
  @location(9) motion:vec4f
}
struct Point {
  @builtin(position) pos:vec4f,
  @location(0) world:vec3f, @location(1) n:vec3f,
  @location(2) uv:vec2f, @location(3) coat:vec4f,
  @location(4) local:vec3f, @location(5) aux:vec4f
}
fn clipAt(p:vec3f)->vec4f{
  let c=frame.vp*vec4f(p,1.);
  return vec4f(c.xy,.5*(c.z+c.w),c.w);
}
fn spin(angle:f32)->mat2x2f{
  let c=cos(angle);
  let s=sin(angle);
  return mat2x2f(c,s,-s,c);
}
@vertex fn waterfront(v:Vertex)->Point{
  let kind=i32(boat.params.x);
  var p=v.p;
  var n=v.n.xyz;
  var m=boat.model;
  var aux=v.hinge;
  if(kind==40){
    // Wing elbow and wrist are separate angles. Ducks use the same
    // four instance values for yaw, head pitch, dipping and distance fade.
    let joint=v.hinge.x;
    let a=v.motion.x;
    let b=v.motion.y;
    if(joint>1.5){
      let side=sign(p.x);
      let span=abs(p.x)-.032;
      let wrist=smoothstep(.188,.344,span);
      let elbow=spin(a)*vec2f(span,0.);
      let tip=spin(a)*vec2f(.265,0.)+spin(b)*vec2f(span-.265,0.);
      let tilt=mix(a,b,wrist);
      let arm=mix(elbow,tip,wrist)+spin(tilt)*vec2f(0.,p.y-.026);
      p=vec3f(side*(.032+arm.x),.026+arm.y,p.z);
      n=vec3f(spin(side*tilt)*n.xy,n.z);
    }else if(joint>.5){
      let neck=vec3f(0.,.137,.138);
      p-=neck;
      p=vec3f(p.x,spin(b)*p.yz);
      p=vec3f(spin(a)*p.xz,p.y).xzy+neck+vec3f(0.,-.057,.026)*v.motion.z;
      n=vec3f(n.x,spin(b)*n.yz);
      n=vec3f(spin(a)*n.xz,n.y).xzy;
    }else if(joint>.1){
      p+=vec3f(0.,-.076,.099)*smoothstep(.10,.191,p.y)*v.motion.z;
      n=vec3f(n.x,spin(v.motion.z)*n.yz);
    }
    m=m*mat4x4f(v.x,v.y,v.z,v.t);
    aux.w=v.motion.w;
  }
  var world=(m*vec4f(p,1.)).xyz;
  if(kind==44){
    // Raise only the low edge of the interior seal above the swell.
    let up=m[1].xyz;
    world+=up*max(0.,(.022-world.y)/max(.001,up.y));
  }else if(kind==45){
    let aft=normalize(m[2].xz);
    let q=m[3].xz+vec2f(aft.y,-aft.x)*p.x+aft*p.z;
    world=vec3f(q.x,.0164,q.y);
  }
  let normal=(m*vec4f(n,0.)).xyz;
  var out=Point(clipAt(world),world,normal,v.uv,v.coat,v.p,aux);
  if(kind==41||kind==42){out.pos.z-=.000001*out.pos.w;}
  return out;
}

fn hash(p:vec2f)->f32{
  return fract(52.9829189*fract(dot(p,vec2f(.06711056,.00583715))));
}
fn tex(st:vec2f)->vec3f{return textureSample(colors,repeating,st,31).rgb;}
fn tint(c:vec3f,alpha:f32)->vec4f{
  let sky=mix(vec3f(1.),vec3f(.121,.213,.351),frame.climate.w);
  let rgb=c*sky;
  return vec4f(rgb*rgb,saturate(alpha));
}
fn lit(base:vec3f,p:vec3f,n:vec3f,sh:f32)->vec3f{
  let direct=keyRadiance()*sh*vec3f(1.083,.962,.834)*pow(saturate(dot(n,frame.dir.xyz)),.74);
  let fill=mix(vec3f(.277,.317,.388)*(1.+.46*frame.climate.x),vec3f(.009,.017,.043),frame.climate.w);
  let power=fill*(.72+.33*saturate(n.y))*indirect(p,n)+direct+streetLight(p,n);
  return base*sqrt(max(power,vec3f(0.)));
}
fn murk(c:vec3f,p:vec3f,alpha:f32)->vec4f{
  let air=mix(vec3f(.75,.83,.91),vec3f(.104,.153,.248),frame.climate.w);
  let path=max(0.,distance(p,frame.eyeTime.xyz)-7.)*(.00114+frame.weather.z);
  let rgb=mix(air,c,exp(-path));
  return vec4f(rgb*rgb,saturate(alpha));
}

fn duckRipple(w:vec4f)->vec4f{
  let u=abs(w.x);
  let v=w.y;
  let r=u-.084-.33*v+.009*sin(18.*v+3.1*w.z+4.*u);
  let d=length(vec2f(u*1.52,v*.72));
  let feather=clamp(fwidth(r)*.4,.012,.043);
  let foam=1.-smoothstep(.007,feather+.017,abs(r))+.47*(1.-smoothstep(0.,feather+.029,abs(r+.108)));
  let trailing=smoothstep(-.04,.21,v)*(1.-smoothstep(.29,1.65,v));
  let wave=foam*trailing*(.78+.22*cos(20.*v+2.*w.z))+
    .55*(1.-smoothstep(.003,.026,abs(d-.181)))*(1.-smoothstep(.02,.23,v));
  let dark=.44*(1.-smoothstep(.09,.28,d))+.21*trailing*(1.-smoothstep(.01,.059,abs(r-.027)));
  return tint(mix(vec3f(.013,.078,.116),vec3f(.79,.93,1.),saturate(1.7*wave)),w.w*max(dark,.47*wave));
}
fn keelWake(i:Point)->vec4f{
  let v=i.aux;
  let q=v.xy;
  let t=frame.eyeTime.w;
  let waves=tex(i.world.xz*.58+vec2f(.083,.061)*t);
  let swell=sin(53.*q.x+29.*q.y-3.9*t+waves.r*6.);
  let edge=length((q+vec2f(.051,0.))*vec2f(.279,1.))+.013*swell;
  let contact=1.-smoothstep(.122,.211,edge);
  let rings=smoothstep(.34,.97,sin(edge*209.-t*4.95+waves.b*6.17));
  let rim=(1.-smoothstep(.119,.323,edge))*rings*smoothstep(.31,.586,waves.g);
  let aft=max(0.,.42-q.x);
  let run=max(0.,aft-.72);
  let trail=abs(q.y+.125*run*run+.012*swell);
  let bow=1.-smoothstep(.016,.056,abs(trail-.036-.218*aft));
  let wake=1.-smoothstep(.022,.098,abs(trail-.105-.101*run));
  let churn=smoothstep(.31,.82,.5+.5*sin(run*49.-t*4.15+waves.b*5.));
  let wavy=.41+.34*waves.g+.19*swell;
  let foam=(.38*bow*wavy+.27*wake*churn*smoothstep(.0,.23,run))*
    smoothstep(.0,.39,aft)*(1.-smoothstep(.89,1.96,aft))*smoothstep(.09,1.82,abs(v.z))+.327*rim;
  let weight=.534*contact+foam;
  let white=mix(vec3f(.884,.936,.991),vec3f(.858,.817,.751),saturate((1.-frame.light.b)/.55));
  return tint(mix(vec3f(.024,.106,.153),white,foam/max(.01,weight)),v.w*min(.71,weight));
}
fn visitingWake(i:Point)->vec4f{
  let wash=boat.extra;
  let t=wash.x;
  let uv=i.world.xz;
  let noise=tex(uv*.803+vec2f(-.074,.029)*t).gr-.5;
  let z=i.local.z;
  let stir=.46*sin(42.*z-4.6*t+3.5*noise.x)+noise.x+.47*noise.y;
  let back=z+1.698;
  let lateral=abs(i.local.x-.427*wash.z+.053*stir);
  let edge=lateral-sqrt(max(0.,1.-.309*(z-.13)*(z-.13)))*(.47+.159*smoothstep(-1.33,-.14,z));
  let lengthwise=smoothstep(-1.886,-1.446,z)*(1.-smoothstep(1.46,1.963,z));
  let shade=.623*lengthwise*(1.-smoothstep(-.043,.313,edge));
  let shoulder=lengthwise*(1.-smoothstep(.015,.197,abs(edge-.114)));
  let wave=lateral-(.354*back+.101);
  let cover=smoothstep(.21,1.62,back)*(1.-smoothstep(3.443,7.192,back));
  let crest=(1.-smoothstep(.0,.202,abs(wave)))*cover;
  let jet=smoothstep(1.49,1.981,z)*(1.-smoothstep(1.923,4.982,z));
  let keel=1.-smoothstep(.0,.46,abs(lateral-.13*(z-1.59)));
  let bright=shoulder*(.048+.27*wash.y)+wash.y*(.173*crest+.231*jet*keel);
  let foam=bright*clamp(.594+.614*stir,.12,1.2);
  let weight=foam+shade;
  let white=mix(vec3f(.874,.852,.763),vec3f(.894,.952,.984),smoothstep(.27,.62,frame.dir.y));
  let reach=1.-smoothstep(36.,63.,distance(frame.eyeTime.xz,uv));
  return tint(mix(vec3f(.017,.077,.091),white,foam/max(.001,weight)),min(.684,weight)*reach);
}

fn floatingLeaf(i:Point)->vec4f{
  let st=i.uv;
  let p=i.world;
  let tile=i32(round(i.coat.w));
  let leaf=textureSample(colors,repeating,st,tile);
  let radius=log2(f32(textureDimensions(colors).x)*.029);
  let edge=textureSampleLevel(colors,repeating,st,tile,radius).a;
  let grad=vec2f(dpdx(edge),dpdy(edge));
  var n=normalize(cross(dpdx(p),dpdy(p)));
  if((leaf.a<.036&&edge<.065)||hash(floor(vec2f(f32(tile),p.x*.5)))<frame.foliageYear.w){discard;}
  if(n.y<0.){n=-n;}
  let view=normalize(frame.eyeTime.xyz-p);
  let sh=visibility(p,n);
  let base=leaf.rgb/max(.21,leaf.a)*vec3f(.816,.838,.807);
  var color=lit(base,p,n,sh)*(.72+.28*smoothstep(.38,.87,leaf.a));
  color+=vec3f(.074,.11,.13)*pow(1.-saturate(dot(view,n)),2.);
  color+=vec3f(.135,.115,.086)*sh*pow(saturate(dot(normalize(view+frame.dir.xyz),n)),109.);
  let light=(frame.vp*vec4f(frame.dir.xyz,0.)).xy*vec2f(1.,-1.);
  let face=dot(grad,light)*inverseSqrt(max(.000001,dot(grad,grad)*dot(light,light)));
  let rim=mix(vec3f(.018,.061,.049),vec3f(.84,.885,.914),pow(saturate(face),5.)*sh);
  let margin=min(st,1.-st);
  let lip=.189*smoothstep(.065,.38,edge)*smoothstep(.0,.017,min(margin.x,margin.y));
  let alpha=smoothstep(.11,.77,leaf.a);
  return vec4f(mix(rim*rim,color*color,alpha),mix(lip,1.,alpha));
}

fn sail(i:Point,front:bool,n:vec3f,v:vec3f,sh:f32)->vec4f{
  let st=i.uv;
  let sun=frame.dir.xyz;
  if(st.x< -.5){
    var strand=select(vec3f(.889,.134,.054),vec3f(.067,.692,.374),abs(st.y-1.)<.4);
    if(st.y>1.7&&st.x< -2.86){strand=vec3f(.916,.857,.737);}
    return tint(strand*(.693+.43*abs(dot(sun,n))*(.573+.427*sh)),1.);
  }
  let panel=textureSample(printMap,clamped,st).rgb;
  let cloth=st*vec2f(3.08,4.48);
  let fiber=tex(cloth*vec2f(1.93,1.14))-.5;
  let taffeta=textureSample(swatch,repeating,cloth*19.74).g-.465;
  let bias=vec2f(cloth.x-.427*cloth.y,cloth.x*.427+cloth.y);
  let folds=tex(bias*vec2f(.541,3.68)+.038*fiber.xy).r-.5;
  let face=dot(n,sun);
  let back=max(0.,-face);
  let through=(.71+.29*panel.r)*(.43+.57*sh);
  let late=saturate((1.-frame.light.b)/.55);
  let sky=mix(vec3f(.661,.689,.747),vec3f(.609,.642,.727),late)*sqrt(indirect(i.world,n));
  let heat=mix(vec3f(.462,.431,.371),vec3f(.593,.393,.185),late);
  let sunlit=heat*(max(0.,face)*sh+.839*back*through)*sqrt(keyRadiance());
  let tone=mix(vec3f(.978,.942,.901),vec3f(1.,.969,.932),.641*panel.r);
  let scatter=.052*pow(saturate(dot(sun,-v)),7.)+.046*(1.-abs(dot(n,v)));
  let base=tone*(sky+sunlit+scatter)*(.189+.853*panel.r+.039*fiber.y+.063*folds+.135*taffeta);
  // Port and starboard are offset by one panel. Two pigment channels
  // share a bank of five glyphs drawn by the game's sailPrint().
  let p=cloth-vec2f(.048,.078);
  var marks=panel.gb;
  let dx=dpdx(st);
  let dy=dpdy(st);
  if(p.y>1.436&&p.y<2.356&&abs(p.x-.895)<.321){
    let reverse=p.y>1.891;
    let orient=vec2f(select(1.,-1.,reverse),1.);
    let d=(p-select(vec2f(.889,1.483),vec2f(.901,1.941),reverse))*orient;
    let right=step(0.,d.x);
    let digit=mix(boat.extra.x,boat.extra.y,right);
    let side=step(5.,digit);
    let at=vec2f(1.607+.311*(digit-5.*side),3.061)+d-vec2f(right*.29-.145,0.);
    let ink=textureSampleGrad(printMap,clamped,at/vec2f(3.08,4.48),orient*dx,orient*dy).gb;
    let k=mix(ink.x,ink.y,side)*(1.-smoothstep(.125,.142,abs(d.x-.29*right+.145)));
    marks=select(vec2f(k,0.),vec2f(0.,k),reverse);
  }
  marks=select(marks.yx,marks,front);
  let ink=saturate(marks.x+(.331+.193*back)*marks.y*through);
  return tint(mix(base,base*vec3f(.086,.106,.14),ink),1.);
}

// Project the sail, mast, sailor and upper rim into the moving cockpit.
fn rigShade(p:vec3f,inWell:bool)->f32{
  if(p.y>.94){return 1.;}
  let s=(boat.transform*vec4f(frame.dir.xyz,0.)).xyz;
  let o=p-vec3f(0.,.928,-1.135);
  let fore=boat.extra.xy;
  let crossSail=vec2f(fore.y,-fore.x);
  let across=dot(crossSail,s.xz);
  let t=-dot(crossSail,o.xz)/select(.0001,across,abs(across)>.0001);
  let cut=o+s*t;
  let x=dot(cut.xz,fore);
  let h=cut.y-.218*x;
  let edge=min(min(x,2.882-.622*h-x),min(h,4.316-h));
  let radius=.023+clamp(t*.011,0.,.1);
  var shade=1.-.673*smoothstep(-radius,radius,edge)*step(.0,t)*smoothstep(.008,.06,abs(across));
  let pole=p.xz+vec2f(0.,1.174);
  let a=max(0.,-dot(s.xz,pole)/max(.02,dot(s.xz,s.xz)));
  shade*=1.-.871*(1.-smoothstep(.027,.061,length(pole+s.xz*a)))*step(.42,p.y+a*s.y);
  if(p.y<.52&&s.y>0.){
    let crew=vec2f(.618*boat.extra.z,.603);
    let dy=max(.09,s.y);
    let q=p.xz+s.xz*max(0.,.63-p.y)/dy-crew;
    let d=s.xz*.32/dy;
    shade*=.14+.86*smoothstep(.137,.251,length(q-d*clamp(dot(q,d)/max(.001,dot(d,d)),-1.,0.)));
    if(inWell&&p.y<.409&&abs(p.x)<.49&&p.z> -.932&&p.z<1.475){
      let rim=p.xz+s.xz*(.437-p.y)/dy;
      let extent=.461-.071*pow(max(0.,.212-rim.y),2.)-.045*pow(max(0.,rim.y-.212),2.);
      let gap=min(extent-abs(rim.x),min(rim.y+.924,1.469-rim.y));
      shade*=mix(.23+.77*smoothstep(-.023,.031,gap),1.,smoothstep(.322,.409,p.y));
    }
  }
  return shade;
}

fn hull(i:Point,n:vec3f,v:vec3f,sun:f32)->vec4f{
  let id=i32(round(i.coat.w));
  let p=(boat.transform*vec4f(i.world,1.)).xyz;
  let uv=i.local.xz+vec2f(.813,.342)*i.local.y;
  let wear=tex(uv*vec2f(.73,.38))-.5;
  let inside=id==1||id==2||id==10;
  var sh=select(sun*rigShade(p,inside),sun,id==8);
  var ao=1.;
  var base=i.coat.rgb;
  var mirror=0.;
  if(id==9||inside){
    mirror=select(.047,.113,id==9||id==1);
    base*=.979+.073*wear.r;
    if(id==9){
      let wet=1.-smoothstep(-.011,.111,i.world.y-.023*wear.x);
      base*=1.-.209*wet;
      mirror+=.206*wet;
      let name=vec2f((p.z+1.084)*select(1.323,-1.323,p.x>0.),(p.y-.305)*4.737);
      if(max(abs(name.x),abs(name.y))<.5){
        let pigment=textureSample(printMap,clamped,vec2f(.806,.862)+vec2f(.342,.115)*name).g;
        base=mix(base,vec3f(.056,.079,.146),pigment*.94);
      }
    }else{
      ao*=1.-.237*(1.-smoothstep(.079,.439,p.y))*(1.-smoothstep(.37,.49,abs(p.x)));
      if(id==10){
        let a=(p.xz-boat.base.xy)*vec2f(.625,1.);
        let b=(p.xz-boat.base.zw)*vec2f(.625,1.);
        let footing=.296+.704*smoothstep(.456,.66,abs(boat.extra.z));
        ao*=1.-.688*footing*(1.-smoothstep(.0011,.0168,min(dot(a,a),dot(b,b))));
        ao*=.61+.39*smoothstep(0.,.144,min(p.z+.932,1.474-p.z));
      }
    }
  }else if(id==3||id==11){
    base*=.852+.102*textureSample(swatch,repeating,i.uv*vec2f(3.,.628)).b+.061*wear.r;
    mirror=select(.429,.702,id==11);
  }else if(id==6){
    let braid=.5+.5*sin(6.283*(2.*i.uv.x+26.*i.uv.y));
    base*=.88+.239*braid*(1.-smoothstep(.01,.04,fwidth(i.uv.y)));
  }else if(id==5){
    let g=vec2f(i.local.x+i.local.y,.063*i.local.z);
    base*=.833+.263*tex(g*7.32).r;
    mirror=.133;
  }else if(id==7||id==8){base*=.853+textureSample(swatch,repeating,uv*26.).g*.293;}
  if((id==3||id==4||id==6||id==12)&&p.y>.41&&p.y<.91){
    let grab=smoothstep(.33,.62,abs(boat.extra.z))*(1.-smoothstep(.039,.104,min(distance(p,boat.params.yzw),distance(p,boat.state.xyz))));
    ao*=1.-.562*grab;
    sh*=1.-.779*grab;
  }
  let r=reflect(-v,n);
  let env=mix(vec3f(.083,.201,.262),vec3f(.713,.825,.924),smoothstep(-.187,.133,r.y))*(1.-.85*frame.climate.w);
  let rim=pow(1.-saturate(dot(n,v)),5.);
  let c=mix(lit(base,i.world,n,sh)*ao,env,mirror*(.574+.613*rim)*(.67+.33*sh));
  return murk(c,i.world,1.);
}

@fragment fn waterside(i:Point,@builtin(front_facing) front:bool)->@location(0) vec4f{
  let kind=i32(boat.params.x);
  if(kind==41){return duckRipple(i.aux);}
  if(kind==42){return keelWake(i);}
  if(kind==43){return floatingLeaf(i);}
  if(kind==44){return vec4f(0.);}
  if(kind==45){return visitingWake(i);}
  let v=normalize(frame.eyeTime.xyz-i.world);
  var n=normalize(i.n);
  if(dot(n,v)<0.){n=-n;}
  let sh=visibility(i.world,n);
  if(kind==46){return sail(i,front,n,v,sh);}
  if(kind==47){return hull(i,n,v,sh);}
  if(i.aux.w<.999&&hash(i.pos.xy)>i.aux.w){discard;}
  var base=i.coat.rgb;
  if(i.coat.w>0.){base*=textureSample(colors,repeating,i.uv,i32(round(i.coat.w))).rgb;}
  return murk(lit(base,i.world,n,sh),i.world,1.);
}
`;

export const waterfrontWGSL='diagnostic(off, derivative_uniformity);\n'+frameWGSL+shadowWGSL+illuminationWGSL+source+anglingWGSL;
export async function createWaterfront(device,layout,blend,sampleCount=1){
  const module=device.createShaderModule({label:'Waterfront',code:waterfrontWGSL});
  const info=await module.getCompilationInfo();
  const errors=info.messages.filter(m=>m.type==='error');
  if(errors.length)throw Error(errors.map(m=>'Waterfront '+m.lineNum+' '+m.message).join('\n'));
  const make=(label,depthWriteEnabled,writeMask=15,tackle=false,topology='triangle-list')=>device.createRenderPipelineAsync({
    label,layout,multisample:{count:sampleCount},
    primitive:{topology},
    vertex:{module,entryPoint:tackle?'tackle':'waterfront',buffers:vertexBuffers},
    depthStencil:{format:'depth24plus',depthCompare:'less-equal',depthWriteEnabled},
    fragment:{module,entryPoint:tackle?'catchSurface':'waterside',targets:[{
      format:'rgba16float',writeMask,blend:depthWriteEnabled?undefined:blend
    }]}
  });
  const [solid,overlay,seal,gear,filament,line]=await Promise.all([
    make('Sails and waterfowl',true),make('Lake wakes',false),make('Dinghy water seal',true,0),
    make('Rod, reel and catch',true,15,true),make('Fishing line, net and splash',false,15,true),
    make('Visiting angler line',false,15,true,'line-strip')
  ]);
  return {solid,overlay,seal,gear,filament,line}
}
