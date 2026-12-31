// The Alumni Park display and the throwing view share the kit in
// bags-art.js. Their shadow coordinates, sun and view are in different
// spaces: the display instances face each other across the same lawn.
import {Fn,Loop,attribute,cameraPosition,float,instanceIndex,mat3,modelNormalMatrix,modelWorldMatrix,
  normalGeometry,positionGeometry,positionWorld,samplerComparison,texture,transpose,uv,varying,vec3,vec4,wgslFn} from 'three/tsl';
import {actorSurface,live,liveArray} from './actor-lighting.js';

const sunlight=wgslFn(`
fn courtDaylight(clip:vec3f,depth:texture_depth_2d,cmp:sampler_comparison)->f32{
  let q=clip*vec3f(.5,-.5,1.)+vec3f(.5,.5,-.00031);
  let fade=smoothstep(.446,.494,max(abs(q.x-.5),abs(q.y-.5)));
  return mix(textureSampleCompareLevel(depth,cmp,q.xy,q.z),1.,fade);
}`);

const box=wgslFn(`
fn bagBox(v:vec2f,b:vec2f,r:f32)->f32{
  let d=abs(v)-b+r;
  return length(max(d,vec2f(0.)))+min(max(d.x,d.y),0.)-r;
}`);

const cast=wgslFn(`
fn bagShadow(b:vec4f,point:vec3f,sun:vec3f,beam:f32)->f32{
  let h=b.y-point.y;
  if(h<-.023){return 0.;}
  let d=b.xz-point.xz;
  let s=sin(b.w);
  let c=cos(b.w);
  let rot=mat2x2f(c,s,-s,c);
  let near=bagBox(rot*d,vec2f(.065),.027);
  let occ=(1.-smoothstep(-.016,.025,near))*exp(-16.*max(0.,h-.023));
  let across=rot*(d-sun.xz*max(0.,h)/sun.y);
  let f=bagBox(across,vec2f(.073),.02);
  let w=.011+.052*h;
  let projected=(1.-smoothstep(-w,w,f))*(1.-.47*saturate(h));
  return (.79-.13*beam)*occ+.46*projected*beam;
}`,[box]);

function covering(u,p,sun,beam){
  const poses=liveArray(u.load,'vec4');
  return Fn(()=>{
    const shadow=float(0).toVar();
    Loop(live(u.count).toInt(),({i})=>{
      shadow.assign(shadow.max(cast(poses.element(i),p,sun,beam)))
    });
    return shadow
  })()
}

const clothAndWood=wgslFn(`
fn bagFinish(albedo:vec3f,N:vec3f,V:vec3f,gloss:f32,sun:vec3f,warm:f32,beam:f32)->vec3f{
  let H=normalize(sun+V);
  let light=max(dot(N,sun),0.);
  let sky=.41+.19*N.y+.165*(1.-beam)*(.73+.27*N.y);
  let tint=mix(vec3f(1.,.968,.91),vec3f(1.,.826,.61),warm);
  let hemi=mix(vec3f(1.,.971,.944),vec3f(.962,.996,1.069),N.y*.5+.5);
  let base=albedo*(sky*hemi+(.74+.22*warm)*tint*sqrt(light)*beam);
  let f=pow(1.-saturate(dot(N,V)),3.);
  let sheen=gloss*(.086*f+.32*pow(max(0.,dot(H,N)),32.)*beam);
  return base+sheen*mix(vec3f(.74,.844,1.),tint,.37);
}
fn bagHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.1237,.1271));
  a+=vec3f(dot(a,a.yzx+33.33));
  return fract((a.x+a.y)*a.z);
}
fn bagNoise(p:vec2f)->f32{
  let i=floor(p);
  var f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(bagHash(i),bagHash(i+vec2f(1.,0.)),f.x),
    mix(bagHash(i+vec2f(0.,1.)),bagHash(i+vec2f(1.)),f.x),f.y);
}
fn pencil(r:f32,d:f32)->f32{
  let w=max(.0001,.68*fwidth(d));
  return 1.-smoothstep(r-w,r+w,d);
}
fn stroke(r:f32,d:f32)->f32{
  let w=max(.0001,.62*fwidth(d));
  return smoothstep(-r-w,-r+w,d)-smoothstep(r-w,r+w,d);
}`);

const cloth=wgslFn(`
fn clothBag(point:vec3f,N:vec3f,V:vec3f,sun:vec3f,warm:f32,beam:f32,p:vec2f,team:f32,fade:f32)->vec4f{
  let r=pow(pow(abs(p.x),6.)+pow(abs(p.y),6.),.1666667);
  var yarn=mix(vec3f(.889,.074,.123),vec3f(.042,.336,.483),team);
  let thread=vec3f(1.,.931,.757);
  let u=p*vec2f(.87,-.87);
  let stripe=select(stroke(.074,length(u)-.302),stroke(.091,u.y+.70*abs(u.x)-.192)*pencil(.385,abs(u.x)),team<.5);
  yarn=mix(yarn,thread,stripe*.93);
  let border=stroke(.024,r-.829);
  let tuft=stroke(.027,r-.942);
  let span=fwidth(p);
  let seam=cos(62.*atan2(p.x,p.y));
  yarn*=1.-.22*border+.12*tuft;
  yarn=mix(yarn,thread,border*.77*pencil(.04,seam));
  let fine=saturate(1.18-length(span)*15.);
  let weave=sin(p.x*127.)*sin(p.y*101.)*fine;
  let stitch=(bagNoise(p*22.)-.5)*saturate(1.28-13.*length(span));
  yarn*=1.+.189*stitch+.101*weave+.155*(bagHash(floor(p*79.))-.5)*fine;
  yarn*=1.-.176*smoothstep(.56,.988,r);
  var result=bagFinish(yarn,N,V,.47,sun,warm,beam);
  result+=vec3f(.05*(1.-max(0.,dot(N,V))));
  result*=.709+.291*smoothstep(.024,.062,point.y);
  return vec4f(result,fade);
}`,[clothAndWood]);

const lawn=wgslFn(`
fn boardShadow(point:vec3f,sun:vec3f,beam:f32,nearby:f32)->vec4f{
  let t=(.0762-.190887*point.z)/max(.023,sun.y+.190887*sun.z);
  let d=point.xz+sun.xz*t;
  let penumbra=.013+.039*max(0.,t);
  let fall=bagBox(d+vec2f(0.,.599),vec2f(.305,.599),.006);
  let aperture=length((d+vec2f(0.,.973))*vec2f(1.,1.018));
  let projShade=(1.-smoothstep(-penumbra,penumbra,fall))*smoothstep(.076-penumbra,.076+penumbra,aperture);
  let base=bagBox(point.xz+vec2f(0.,.599),vec2f(.298,.598),.02);
  let contact=1.-smoothstep(-.09,.104,base);
  let joint=bagBox(point.xz+vec2f(0.,.025),vec2f(.288,.014),.003);
  let leg=length(vec2f(abs(point.x)-.27,point.z+1.14));
  let dirt=1.-smoothstep(.02,.092,leg);
  let cover=max(.46*projShade*beam,.548*nearby);
  let a=cover+.55*contact+.22*dirt+.33*(1.-smoothstep(0.,.027,joint));
  if(a<.007){discard;}
  return vec4f(.046,.041,.037,min(.931,a));
}`,[box]);

const wood=wgslFn(`
fn boardFinish(point:vec3f,N:vec3f,V:vec3f,sun:vec3f,warm:f32,beam:f32,face:bool,shadow:f32)->vec4f{
  let st0=vec2f(point.x,(point.y-.0762)*.1875-point.z*.982265);
  var p=st0;
  if(!face){
    if(abs(N.z)>.6){p=point.yx;}
    else if(abs(N.x)>.6){p=point.yz;}
  }
  let span=fwidth(p);
  let pore=(bagNoise(p*vec2f(628.,74.))-.5)*saturate(1.28-span.x*309.);
  let fleck=(bagHash(floor(p*807.))-.5)*saturate(1.26-length(span)*116.);
  let curl=bagNoise(p*vec2f(17.,2.7));
  var ring=p.x*42.+.259*curl+.165*bagNoise(p*vec2f(37.,3.));
  ring+=.23*sin(8.*p.y+4.7*p.x);
  let density=saturate(1.28-1.76*fwidth(ring));
  let ray=sin(6.283*ring)*density;
  var grain=.129*(curl-.45)+.111*pore+.035*ray;
  grain-=.069*smoothstep(.77,1.,ray);
  grain=mix(-.003,grain,saturate(1.4-18.*span.x-3.4*span.y));
  let maple=vec3f(.865,.694,.464)+grain*vec3f(.63,.95,1.11);
  let faceLight=dot(N,vec3f(0.,.982265,.1875));
  let dist=length(st0-vec2f(0.,.9906));
  var lacquer=0.;
  var paint=maple;
  if(face&&faceLight>.23){
    let red=vec3f(.763,.083,.137);
    let linen=vec3f(.967,.946,.837);
    var field=vec3f(.075,.608,.445);
    let edge=min(.3048-abs(p.x),min(p.y,1.2192-p.y));
    let yard=(p.y-.0196)*10.;
    let transition=.56*fwidth(yard);
    let lines=mix(.076,1.-smoothstep(.038-transition,.038+transition,
      abs(fract(yard+.5)-.5)),saturate(1.26-1.7*transition));
    let axis=abs(p.x);
    let hashmarks=max(stroke(.009,axis-.093),stroke(.011,axis-.268));
    let ticks=.5+.5*cos(yard*31.41593);
    let dash=mix(.205,smoothstep(.69,.93,ticks),saturate(1.2-5.3*fwidth(yard)));
    field*=1.+.043*sin(3.14159*yard)*saturate(1.18-fwidth(yard));
    field=mix(field,red,1.-pencil(1.1196,p.y));
    let stripe=stroke(.0056,edge-.0185);
    var chalk=max(stripe,pencil(.018,edge));
    chalk=max(chalk,pencil(1.12,p.y)*max(lines,hashmarks*dash));
    paint=mix(field,linen,.935*chalk);
    let badge=p-vec2f(0.,.5196);
    let r=length(badge);
    let a=14.*atan2(badge.x,badge.y);
    let rays=mix(.53,pencil(.32,cos(a)),saturate(1.23-.325*fwidth(a)));
    let burst=mix(linen,red,mix(rays,1.,pencil(.025,r)));
    paint=mix(paint,linen,pencil(.081,r));
    paint=mix(paint,burst,pencil(.067,r));
    paint=mix(paint,linen,stroke(.0053,dist-.087));
    paint=mix(paint,maple,.69*pencil(.0031,edge));
    lacquer=.944;
    paint+=vec3f(grain*.26);
    paint*=1.-.27*pencil(.0773,dist);
    let screw=abs(p-vec2f(0.,.6096))-vec2f(.291,.558);
    paint=mix(paint,mix(vec3f(.19),vec3f(.862,.75,.574),pencil(.0032,length(screw))),pencil(.005,length(screw)));
  }else{
    let ply=dot(point,vec3f(15.,1276.,203.));
    let endgrain=.075*sin(ply)*saturate(1.3-.24*fwidth(ply));
    paint=mix(maple*.76+endgrain,maple,.35);
    if(face&&dist<.081){paint*=.37;}
    if(!face){
      paint*=.614+.37*smoothstep(.004,.062,point.y);
      if(N.z>.72){
        paint*=.79+.21*smoothstep(0.,.008,.061-point.y);
        let pin=vec2f(abs(point.x)-.253,point.y-.03);
        paint=mix(paint,vec3f(.18,.15,.11),pencil(.005,length(pin)));
        paint+=.49*vec3f(1.,.89,.71)*pencil(.0035,length(pin-vec2f(0.,.0008)));
      }
    }
  }
  paint+=vec3f(.059*fleck);
  let finish=bagFinish(paint,N,V,.68+.19*lacquer,sun,warm,beam);
  return vec4f(finish*(1.-shadow*vec3f(.61,.564,.535)),1.);
}`,[clothAndWood]);

export function bagsMaterial(mesh,src){
  const m=actorSurface(src),u=src.uniforms,walk=!!src.defines.WALK_UP;
  m.campusDisplay=true;
  const point=walk?positionGeometry:positionWorld;
  const sight=cameraPosition.sub(positionWorld);
  // bags-court packs the two opposing instances with identity and a
  // half-turn about Y. Express light and eye in each board's local frame
  // without binding a second copy of the instance matrices.
  const orient=transpose(mat3(modelWorldMatrix));
  const facing=instanceIndex.equal(0).select(vec3(1),vec3(-1,1,-1));
  const local=v=>walk?varying(orient.mul(v).mul(facing)):v;
  const sun=local(live(u.sun));
  const part=attribute('courtPart','float');
  let beam=float(1);
  if(src.defines.COURT_SHADE&&u.campusDepth?.value?.isDepthTexture){
    const depth=texture(u.campusDepth.value).onRenderUpdate(()=>u.campusDepth.value);
    const clip=live(u.courtVP).mul(vec4(positionWorld.add(vec3(0,.023,0)),1)).xyz;
    beam=sunlight(walk?varying(clip):clip,depth,samplerComparison(depth))
  }
  if(!u.face&&!u.team){
    m.fragmentNode=lawn(point,sun,beam,walk?float(0):covering(u,point,sun,beam))
  }else{
    const n=walk?normalGeometry:varying(modelNormalMatrix.mul(normalGeometry));
    const args=[point,n.normalize(),local(sight).normalize(),sun,live(u.warm),beam];
    m.fragmentNode=u.face?
      wood(...args,walk?part.greaterThan(.5):u.face.value,covering(u,point,sun,beam)):
      cloth(...args,uv(),walk?part:live(u.team),live(u.fade))
  }
  return m
}
