// Camp Randall's separate canvas pass uses display RGB. These functions
// consume FieldGoalView's own art, player pose, score and time of day.
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {atan,float,mix,attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,modelWorldMatrix,
  positionGeometry,positionWorld,sampler,screenCoordinate,screenSize,texture,uv,varying,
  vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {live} from './campus-uniforms.js';

const fieldLight=`
fn fieldTint(c:vec3f,shade:f32,dusk:f32)->vec3f{
  let day=mix(vec3f(.955,.984,1.06),vec3f(1.042,1.,.916),shade);
  let late=mix(vec3f(1.06,.99,.94),vec3f(1.29,1.,.766),shade);
  return c*mix(day,late,dusk);
}
fn fieldHaze(c:vec3f,d:f32,dusk:f32)->vec3f{
  return mix(c,mix(vec3f(.84,.864,.89),vec3f(1.,.86,.69),dusk),min(.235,d*.00115));
}
fn fieldGrain(p:vec2f)->f32{
  var q=fract(p.xyx*vec3f(.1031,.103,.0973));
  q+=vec3f(dot(q,q.yzx+33.33));
  return fract((q.x+q.y)*q.z);
}`;

const turf=wgslFn(`
fn fieldTurf(p:vec3f,eye:vec3f,pixel:vec2f,sun:vec3f,dusk:f32,ball:vec3f,axis:vec3f,
    noise:texture_2d<f32>,ns:sampler,markings:texture_2d<f32>,ms:sampler)->vec3f{
  let f=p.xz;
  let dist=distance(eye,p);
  let aa=max(.012,length(vec2f(dpdx(f.x),dpdy(f.y)))*.56);
  let base=textureSample(noise,ns,(f+7.)*.017).rgb-.5;
  let mid=textureSample(noise,ns,f*.0024).rgb-.5;
  let fine=textureSample(noise,ns,f*vec2f(.39,.161)).rgb-.5;
  let grass=dot(fine,vec3f(.143,.173,.114));
  let blades=dot(base,vec3f(.067,.031,.05))+.106*mid.b+.079*mid.g;
  let strip=.5+.5*sin(3.14159265*(f.y/4.572+.015*base.x+.009*mid.y));
  let stripes=.032*smoothstep(.36,.69,strip);
  var c=vec3f(.276,.424,.19)+vec3f(stripes+.032*mid.r)+vec3f(.009,.018,.005)*mid.r;
  let wear=1.-smoothstep(.02,.24,abs(fract(f.y/.9144+.5)-.5));
  c+=vec3f(.011*wear);
  let line=textureSample(markings,ms,vec2f(.5+f.x/64.,1.-(f.y+8.)/128.)).rgb;
  c=mix(c,vec3f(.674,.064,.117),max(0.,line.r-line.g));
  c=mix(c,vec3f(.923,.914,.829),line.g);
  c+=vec3f((blades+grass)*(1.-.47*line.g));
  let tuftUV=(f*vec2f(311.,117.)+base.xy)/512.;
  let dx=dpdx(tuftUV);
  let dy=dpdy(tuftUV);
  if(dist<5.5){
    let tuft=textureSampleGrad(noise,ns,tuftUV,dx,dy).rgb;
    let fleck=(tuft.r-.5)*.144+(tuft.b-.5)*.113;
    c+=(1.-smoothstep(1.43,5.5,dist))*fleck*vec3f(.77,.98,.65);
  }
  let shade=1.-smoothstep(22.4,30.,abs(f.x));
  let stand=mix(1.,.65,smoothstep(9.,31.,f.x*sign(sun.x)+10.*dusk));
  let ambient=(.89+.09*sun.y)*stand*(.77+.23*shade);
  c=fieldTint(c,stand,dusk)*ambient;
  // Five tubes cast analytic shadows at every graphics setting.
  let beam=-sun.xz/max(.19,sun.y);
  var posts=0.;
  for(var j=0;j<2;j++){
    let post=vec2f(select(-2.8734,2.8734,j==1),0.);
    posts=max(posts,lineShade(f,post+beam*3.,post+beam*12.2,.068,aa+.076));
  }
  posts=max(posts,lineShade(f,vec2f(-2.88,0.)+beam*3.,vec2f(2.88,0.)+beam*3.,.06,aa+.045));
  posts=max(posts,lineShade(f,vec2f(0.,-1.9),vec2f(0.,-1.9)+1.9*beam,.19,aa+.018));
  posts=max(posts,lineShade(f,vec2f(0.,-1.9)+beam*1.9,beam*3.,.111,aa+.052));
  c*=1.-posts*.325;
  // Project the oriented football ellipsoid along the sun as it spins.
  let h=ball.y;
  let q=f-ball.xz;
  let contact=length(q/vec2f(.105,.092));
  let a=axis.xz+axis.y*beam;
  let r=.085*.085;
  let delta=.141*.141-r;
  let diag=r*(1.+beam*beam)+delta*a*a;
  let off=r*beam.x*beam.y+delta*a.x*a.y;
  let d0=q-h*beam;
  let d2=dot(diag.yx,d0*d0)-2.*off*d0.x*d0.y;
  let shadow=sqrt(max(0.,d2)/max(.000001,diag.x*diag.y-off*off));
  let blur=.16+.294*h;
  let fade=1.-smoothstep(.946-blur,1.04+blur,shadow);
  c*=1.-fade*(.57-.347*smoothstep(.27,7.,h));
  c*=1.-.695*(1.-smoothstep(.01,2.22,contact))*(1.-smoothstep(.12,.6,h));
  c*=1.-.313*(1.-smoothstep(.02,.41,distance(f,vec2f(0.,-1.9))));
  return fieldHaze(c+vec3f(.009)*(fieldGrain(pixel)-.5),dist,dusk);
}
fn lineShade(q:vec2f,a:vec2f,b:vec2f,width:f32,aa:f32)->f32{
  let ab=b-a;
  let t=saturate(dot(q-a,ab)/max(.001,dot(ab,ab)));
  return 1.-smoothstep(width-aa,width+aa,length(q-a-t*ab));
}
${fieldLight}`);

const bowl=wgslFn(`
fn stadiumFinish(p:vec3f,n:vec3f,eye:vec3f,pixel:vec2f,st:vec2f,col:vec3f,k:f32,sun:vec3f,dusk:f32,
    noise:texture_2d<f32>,ns:sampler,crowd:texture_2d<f32>,cs:sampler,
    board:texture_2d<f32>,bs:sampler,front:texture_2d<f32>,fs:sampler)->vec3f{
  let normal=normalize(n);
  let ray=normalize(eye-p);
  var key=saturate(dot(normal,sun));
  let stepShadow=.91+.09*smoothstep(.3,4.,p.y);
  let light=.675+.346*key+.063*saturate(normal.y);
  let dx=dpdx(st);
  let dy=dpdy(st);
  let x=dpdx(p);
  let y=dpdy(p);
  var c=col;
  if(k<.5){
    let grain=textureSampleGrad(noise,ns,(p.xy+p.zy)*.017,(x.xy+x.zy)*.017,(y.xy+y.zy)*.017).g;
    c*=light*(.94+.123*grain);
  }else if(k<1.5){
    let grain=textureSampleGrad(noise,ns,st*.018,dx*.018,dy*.018).r;
    let people=textureSampleGrad(crowd,cs,st,dx,dy).rgb;
    let ramp=.683+.433*saturate(p.y*.094);
    var shadow=.71+.29*smoothstep(-66.,-56.,p.x+p.y*.125);
    if(p.x>33.){shadow*=.61+.39*smoothstep(13.,19.,p.y);}
    c=people*col*(.87+.18*grain)*ramp*shadow;
    c=mix(c,c*vec3f(.8,.801,.93),dusk*.56);
    key=.85*shadow;
  }else if(k<2.5){
    let r=length(fract(st*vec2f(945.,256.))-.5);
    let fade=smoothstep(1.7,4.,(abs(dx.x)+abs(dy.x))*940.);
    c=textureSampleGrad(board,bs,st,dx,dy).rgb*(1.-.148*(1.-fade)*smoothstep(.37,.49,r));
    key=.5;
  }else if(k<3.5){
    let skyRay=reflect(-ray,normal);
    let cloud=textureSampleGrad(noise,ns,(p.xz+p.yy)*.0007,(x.xz+x.yy)*.0007,(y.xz+y.yy)*.0007).g;
    var sky=mix(vec3f(.13,.18,.22),vec3f(.54,.72,.87),smoothstep(-.21,.34,skyRay.y));
    sky+=vec3f(.08,.04,.04)*cloud;
    c=mix(c,sky,.26+.49*pow(1.-saturate(dot(normal,ray)),2.));
    c+=vec3f(.074)*pow(saturate(dot(skyRay,sun)),18.);
    c*=.768+.334*textureSampleGrad(noise,ns,p.xz*.0008,x.xz*.0008,y.xz*.0008).r;
  }else if(k<4.5){
    c*=.823+.272*key;
    c*=1.-.31*(1.-smoothstep(0.,.07,fract(st.x*32.)));
    c*=.65+.38*min(1.,st.y*3.);
  }else if(k<5.5){
    c*=1.093;
  }else{
    let body=textureSampleGrad(front,fs,st,dx,dy);
    if(body.a<.65){discard;}
    var shadow=.64+.36*smoothstep(1.35,5.45,p.y);
    if(p.x< -29.){shadow*=.83;}
    if(p.x>29.){shadow*=.68;}
    let local=textureSampleGrad(noise,ns,(p.xy+p.zy*.24)*.0004,(x.xy+x.zy*.24)*.0004,(y.xy+y.zy*.24)*.0004).rgb;
    shadow*=.762+.411*local.y;
    key=.76*shadow;
    c=body.rgb*col*(.81+.19*saturate(p.y/10.))*shadow*vec3f(1.,.87,.89);
  }
  c=fieldTint(c,key,dusk)*stepShadow;
  return fieldHaze(c+vec3f(.019)*(fieldGrain(pixel)-.5),distance(eye,p),dusk);
}
${fieldLight}`);

const leather=wgslFn(`
fn fieldLeather(p:vec3f,n:vec3f,eye:vec3f,sun:vec3f,dusk:f32,color:vec3f,noise:f32)->vec3f{
  let normal=normalize(n);
  let ray=normalize(eye-p);
  let bump=noise-.5;
  let facing=saturate(dot(ray,normal));
  let diffuse=saturate(dot(normal,sun)+bump*.21);
  let edge=pow(1.-facing,3.);
  let highlight=saturate(dot(reflect(-sun,normal),ray));
  let fleck=saturate(2.*color.r-.581);
  var c=color*(.57+.196*normal.y+.61*diffuse);
  c+=vec3f(.177,.138,.115)*pow(highlight,24.)*(.19+.9*fleck+bump);
  c+=vec3f(.092,.079,.063)*pow(highlight,6.)*(.8+.54*bump);
  c+=vec3f(.107,.086,.068)*edge;
  c*=.76+.24*smoothstep(.03,.18,p.y);
  return fieldTint(c,diffuse,dusk);
}
${fieldLight}`);
const painted=wgslFn(`
fn fieldPaint(p:vec3f,n:vec3f,eye:vec3f,sun:vec3f,dusk:f32,color:vec3f,shine:f32)->vec3f{
  let normal=normalize(n);
  let view=normalize(eye-p);
  let key=saturate(dot(normal,sun));
  let spec=pow(saturate(dot(reflect(-sun,normal),view)),shine);
  let c=color*(.778+.29*key+.077*normal.y)+vec3f(.19,.18,.132)*spec;
  return fieldHaze(fieldTint(c,key,dusk),distance(eye,p),dusk);
}
${fieldLight}`);

function sky(m,u){
  // The original panorama always draws at the far plane, including for
  // portrait cameras and when the board camera moves under the stands.
  const clip=cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(positionGeometry,0)).xyz,1));
  m.vertexNode=vec4(clip.xy,clip.w,clip.w);
  const v=positionGeometry.normalize();
  let color=mix(vec3(.92,.938,.985),vec3(.315,.545,.801),v.y.smoothstep(0,.45));
  if(u.dome.value){
    const late=live(u.late);
    const x=mix(float(.247748),float(-.0781684),late).add(atan(v.x,v.z.negate()).mul(.1591549));
    const y=atan(v.y.max(0).mul(mix(float(1.469),float(.7159),late)),v.xz.length()).mul(.63661977);
    const photo=texture(u.dome.value,vec2(x,y)).rgb;
    const adjusted=photo.mul(mix(vec3(1),vec3(.879,1.014,1.058),photo.r.smoothstep(.54,.89).oneMinus()));
    color=mix(adjusted,color,.16).mul(mix(vec3(1),vec3(1.126,1,.864),late.mul(v.y.smoothstep(.1,.83).oneMinus())))
  }
  m.colorNode=color;
  return m
}
function pair(slot){
  const image=texture(slot.value);
  return [image,sampler(image)]
}
export function fieldGoalMaterial(mesh,src){
  const u=src.uniforms;
  const m=new MeshBasicNodeMaterial({side:src.side,depthWrite:src.depthWrite,fog:false,toneMapped:false});
  if(u.dome&&u.late)return sky(m,u);
  const p=positionWorld,st=uv(),eye=cameraPosition,sun=live(u.sun),dusk=live(u.dusk);
  const pixel=vec2(screenCoordinate.x,screenSize.y.sub(screenCoordinate.y));
  const n=attribute('normal','vec3');
  m.vertexNode=cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(p,1));
  if(mesh.geometry.attributes.tintRGB){
    m.colorNode=bowl(p,n,eye,pixel,st,attribute('tintRGB','vec3'),attribute('finish','float'),sun,dusk,
      ...pair(u.noiseMap),...pair(u.crowd),...pair(u.board),...pair(u.frontRows));
  }else if(src.fragmentShader.includes('lineShade')){
    m.colorNode=turf(p,eye,pixel,sun,dusk,live(u.ball),live(u.axis),...pair(u.noiseMap),...pair(u.markings));
  }else{
    const normal=varying(modelWorldMatrix.mul(vec4(n,0)).xyz);
    const shader=src.fragmentShader;
    if(shader.includes('hideMap')){
      m.colorNode=leather(p,normal,eye,sun,dusk,texture(u.hideMap.value,st).rgb,
        texture(u.noiseMap.value,st.mul(vec2(.6,.42))).g)
    }else{
      const yellow=shader.includes('.891,.082'),red=shader.includes('.744,.088');
      const paint=yellow?vec3(1,.891,.082):red?vec3(.744,.088,.143):vec3(.977,.911,.782);
      m.colorNode=painted(p,normal,eye,sun,dusk,paint,yellow||red?24:10)
    }
  }
  return m
}
