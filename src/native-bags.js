// One frozen lakefront view, using the same off-axis crop as BagsView.pick.
const backdrop={
  label:'Lakefront',inputs:'position uv',varying:'q:vec2f',maps:'image',
  uniforms:'windowRect:vec4f pixel:vec2f',
  vertex:`
  o.q=u.windowRect.xy+v.uv*u.windowRect.zw;
  o.clip=vec4f(v.position.xy,0.,1.);`,
  fragment:`
fn shore(q:vec2f)->vec3f{
  return textureSample(image,imageSampler,q).rgb;
}
@fragment fn fs(i:Output)->@location(0) vec4f{
  let q=i.q;
  let a=u.pixel*(.51+.87*smoothstep(.274,.489,q.y));
  let s=shore(q)*.30+.175*(shore(q+a*vec2f(.87,.41))+shore(q-a*vec2f(.87,.41))+
    shore(q+a*vec2f(.41,-.87))+shore(q-a*vec2f(.41,-.87)));
  return vec4f(s,1.);
}`
};
const kit={
  inputs:'position normal',uniforms:'sun:vec3f warm:f32 load:array<vec4f,8> count:f32',
  varying:'point:vec3f sight:vec3f n:vec3f',
  vertex:`
  let world=u.model*vec4f(v.position,1.);
  o.point=world.xyz;o.sight=u.eye.xyz-world.xyz;
  o.n=u.normal*v.normal;
  o.clip=u.projection*u.view*world;`
};
const surface=`
var<private> point:vec3f;
var<private> sight:vec3f;
fn sat(x:f32)->f32{return clamp(x,0.,1.);}
fn hash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.1237,.1271));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
fn noise(p:vec2f)->f32{
  var i=floor(p);var f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2f(1.,0.)),f.x),
  mix(hash(i+vec2f(0.,1.)),hash(i+vec2f(1.)),f.x),f.y);
}
fn pencil(r:f32,d:f32)->f32{
  let w=max(.0001,.68*fwidth(d));
  return 1.-smoothstep(r-w,r+w,d);
}
// Integrate both edges of a thin stroke. A single transition on abs(d)
// would draw a half-bright line even far below a pixel.
fn stroke(r:f32,d:f32)->f32{
  let w=max(.0001,.62*fwidth(d));
  return smoothstep(-r-w,-r+w,d)-smoothstep(r-w,r+w,d);
}
fn box(v:vec2f,b:vec2f,r:f32)->f32{
  let d=abs(v)-b+r;
  return length(max(d,vec2f(0.)))+min(max(d.x,d.y),0.)-r;
}
fn bags(beam:f32)->f32{
  var shadow=0.;
  for(var i=0;i<8;i++){
    if(i>=i32(u.count)){break;}
    let b=u.load[i];
    let h=b.y-point.y;
    if(h< -.023){continue;}
    let d=b.xz-point.xz;
    let s=sin(b.w);let c=cos(b.w);
    let rot=mat2x2f(c,s,-s,c);
    let near=box(rot*d,vec2f(.065),.027);
    let occ=(1.-smoothstep(-.016,.025,near))*exp(-16.*max(0.,h-.023));
    let across=rot*(d-u.sun.xz*max(.0,h)/u.sun.y);
    var f=box(across,vec2f(.073),.02);
    let w=.011+.052*h;
    let projShade=(1.-smoothstep(-w,w,f))*(1.-.47*sat(h));
    shadow=max(shadow,(.79-.13*beam)*occ+.46*projShade*beam);
  }
  return shadow;
}
fn lit(albedo:vec3f,N:vec3f,gloss:f32,beam:f32)->vec3f{
  let V=normalize(sight);
  let H=normalize(u.sun+V);
  let light=max(dot(N,u.sun),0.);
  let sky=.41+.19*N.y+.165*(1.-beam)*(.73+.27*N.y);
  let tint=mix(vec3f(1.,.968,.91),vec3f(1.,.826,.61),u.warm);
  let hemi=mix(vec3f(1.,.971,.944),vec3f(.962,.996,1.069),N.y*.5+.5);
  let base=albedo*(sky*hemi+(.74+.22*u.warm)*tint*sqrt(light)*beam);
  var f=pow(1.-max(0.,dot(N,V)),3.);
  let sheen=gloss*(.086*f+.32*pow(max(0.,dot(H,N)),32.)*beam);
  return base+sheen*mix(vec3f(.74,.844,1.),tint,.37);
}
`;
const board={
  ...kit,label:'Maple',uniforms:kit.uniforms+' face:f32',
  fragment:surface+`
@fragment fn fs(i:Output)->@location(0) vec4f{
  point=i.point;sight=i.sight;let n=i.n;let face=u.face>.5;
  let N=normalize(n);
  let st0=vec2f(point.x,(point.y-.0762)*.1875-point.z*.982265);
  var p=st0;
  if(!face){
    if(abs(N.z)>.6){p=vec2f(point.y,point.x);}
    else if(abs(N.x)>.6){p=point.yz;}
  }
  // Directional grain bending around long flecks of latewood.
  let span=fwidth(p);
  let pore=(noise(p*vec2f(628.,74.))-.5)*sat(1.28-span.x*309.);
  let fleck=(hash(floor(p*807.))-.5)*sat(1.26-length(span)*116.);
  let curl=noise(p*vec2f(17.,2.7));
  var ring=p.x*42.+.259*curl+.165*noise(p*vec2f(37.,3.));
  ring+=.23*sin(8.*p.y+4.7*p.x);
  let density=sat(1.28-1.76*fwidth(ring));
  let ray=sin(6.283*ring)*density;
  var grain=.129*(curl-.45)+.111*pore+.035*ray;
  grain-=.069*smoothstep(.77,1.,ray);
  grain=mix(-.003,grain,sat(1.4-18.*span.x-3.4*span.y));
  let maple=vec3f(.865,.694,.464)+grain*vec3f(.63,.95,1.11);
  let faceLight=dot(N,vec3f(0.,.982265,.1875));
  let dist=length(st0-vec2f(0.,.9906));
  var lacquer=0.;
  var paint=maple;
  if(face&&faceLight>.23){
    // The UW Family Weekend board has pale yard lines on green, a red
    // end zone and two colors of bags. Give this one its own sunburst.
    let red=vec3f(.763,.083,.137);
    let linen=vec3f(.967,.946,.837);
    var field=vec3f(.075,.608,.445);
    let edge=min(.3048-abs(p.x),min(p.y,1.2192-p.y));
    let yard=(p.y-.0196)*10.;
    let transition=.56*fwidth(yard);
    let lines=mix(.076,1.-smoothstep(.038-transition,.038+transition,
    abs(fract(yard+.5)-.5)),sat(1.26-1.7*transition));
    let axis=abs(p.x);
    let hashmarks=max(stroke(.009,axis-.093),stroke(.011,axis-.268));
    let ticks=.5+.5*cos(yard*31.41593);
    let dash=mix(.205,smoothstep(.69,.93,ticks),sat(1.2-5.3*fwidth(yard)));
    field*=1.+.043*sin(3.14159*yard)*sat(1.18-fwidth(yard));
    field=mix(field,red,1.-pencil(1.1196,p.y));
    let stripe=stroke(.0056,edge-.0185);
    var chalk=max(stripe,pencil(.018,edge));
    chalk=max(chalk,pencil(1.12,p.y)*max(lines,hashmarks*dash));
    paint=mix(field,linen,.935*chalk);
    let badge=p-vec2f(0.,.5196);
    let r=length(badge);
    let a=14.*atan2(badge.x,badge.y);
    let rays=mix(.53,pencil(.32,cos(a)),sat(1.23-.325*fwidth(a)));
    let burst=mix(linen,red,mix(rays,1.,pencil(.025,r)));
    paint=mix(paint,linen,pencil(.081,r));
    paint=mix(paint,burst,pencil(.067,r));
    paint=mix(paint,linen,stroke(.0053,dist-.087));
    paint=mix(paint,maple,.69*pencil(.0031,edge));
    lacquer=.944;
    paint+=grain*.26;
    paint*=1.-.27*pencil(.0773,dist);
    let screw=abs(p-vec2f(0.,.6096))-vec2f(.291,.558);
    paint=mix(paint,mix(vec3f(.19),vec3f(.862,.75,.574),pencil(.0032,length(screw))),pencil(.005,length(screw)));
  }else{
    let ply=dot(point,vec3f(15.,1276.,203.));
    let endgrain=.075*sin(ply)*sat(1.3-.24*fwidth(ply));
    paint=mix(maple*.76+endgrain,maple,.35);
    // The sawn interior of the hole sees very little direct sun.
    if(face&&dist<.081){paint*=.37;}
    if(!face){
      paint*=.614+.37*smoothstep(.004,.062,point.y);
      if(N.z>.72){
        // Dark seam at the joint under the top and countersunk fixings.
        paint*=.79+.21*smoothstep(.0,.008,.061-point.y);
        let pin=vec2f(abs(point.x)-.253,point.y-.03);
        paint=mix(paint,vec3f(.18,.15,.11),pencil(.005,length(pin)));
        paint+=.49*vec3f(1.,.89,.71)*pencil(.0035,length(pin-vec2f(.0,.0008)));
      }
    }
  }
  paint+=.059*fleck;
  let beam=daylight();
  var finish=lit(paint,N,.68+.19*lacquer,beam);
  finish*=1.-bags(beam)*vec3f(.61,.564,.535);
  return vec4f(finish,1.);
}`
};
const shadows={
  ...kit,label:'Court shadows',
  fragment:surface+`
@fragment fn fs(i:Output)->@location(0) vec4f{
  point=i.point;sight=i.sight;
  let t=(.0762-.190887*point.z)/max(.023,u.sun.y+.190887*u.sun.z);
  let d=point.xz+u.sun.xz*t;
  let penumbra=.013+.039*max(0.,t);
  let fall=box(d+vec2f(0.,.599),vec2f(.305,.599),.006);
  let aperture=length((d+vec2f(0.,.973))*vec2f(1.,1.018));
  let projShade=(1.-smoothstep(-penumbra,penumbra,fall))*smoothstep(.076-penumbra,.076+penumbra,aperture);
  let base=box(point.xz+vec2f(0.,.599),vec2f(.298,.598),.02);
  let contact=1.-smoothstep(-.09,.104,base);
  let joint=box(point.xz+vec2f(.0,.025),vec2f(.288,.014),.003);
  let leg=length(vec2f(abs(point.x)-.27,point.z+1.14));
  let dirt=1.-smoothstep(.02,.092,leg);
  let beam=daylight();
  var cover=.46*projShade*beam;
  // Only the active game has bags moving above the grass.
  cover=max(cover,.548*bags(beam));
  let a=cover+.55*contact+.22*dirt+.33*(1.-smoothstep(.0,.027,joint));
  if(a<.007){discard;}
  return vec4f(.046,.041,.037,min(.931,a));
}`
};
const cloth={
  ...kit,label:'Sewn canvas',uniforms:kit.uniforms+' team:f32 fade:f32',
  inputs:kit.inputs+' uv',varying:kit.varying+' st:vec2f',vertex:kit.vertex+'o.st=v.uv;',
  fragment:surface+`
@fragment fn fs(i:Output)->@location(0) vec4f{
  point=i.point;sight=i.sight;let n=i.n;let st=i.st;
  let N=normalize(n);
  // The two teams also carry distinct sewn marks and edge piping, so
  // the loose bags remain identifiable without relying on red vs blue.
  let p=st;
  let r=pow(pow(abs(p.x),6.)+pow(abs(p.y),6.),.1666667);
  var yarn=mix(vec3f(.889,.074,.123),vec3f(.042,.336,.483),u.team);
  let thread=vec3f(1.,.931,.757);
  let along=p*vec2f(.87,-.87);
  let stripe=select(stroke(.074,length(along)-.302),stroke(.091,along.y+.70*abs(along.x)-.192)*pencil(.385,abs(along.x)),u.team<.5);
  yarn=mix(yarn,thread,stripe*.93);
  let border=stroke(.024,r-.829);
  let tuft=stroke(.027,r-.942);
  let span=fwidth(p);
  let seam=cos(62.*atan2(p.x,p.y));
  yarn*=1.-.22*border+.12*tuft;
  yarn=mix(yarn,thread,border*.77*pencil(.04,seam));
  let fine=sat(1.18-length(span)*15.);
  let weave=sin(p.x*127.)*sin(p.y*101.)*fine;
  let stitch=(noise(p*22.)-.5)*sat(1.28-13.*length(span));
  yarn*=1.+.189*stitch+.101*weave+.155*(hash(floor(p*79.))-.5)*fine;
  yarn*=1.-.176*smoothstep(.56,.988,r);
  var result=lit(yarn,N,.47,daylight());
  result+=.05*(1.-max(0.,dot(N,normalize(sight))));
  result*=.709+.291*smoothstep(.024,.062,point.y);
  return vec4f(result,u.fade);
}`
};

// The board model is local to the court. Move its samples into the
// sun's first tile, reversing Y exactly once for the WebGPU viewport.
const daylight=`
@group(0) @binding(1) var campusDepth:texture_depth_2d;
@group(0) @binding(2) var shadowFilter:sampler_comparison;
fn daylight()->f32{
  let p=u.courtVP*vec4f(point+vec3f(0.,.023,0.),1.);
  let q=p.xyz*vec3f(.5,-.5,.5)+.5;
  let tile=u.courtTile;
  let pixel=tile.xy+clamp(q.xy*tile.z,vec2f(1.),vec2f(tile.z-1.));
  let sample=textureSampleCompareLevel(campusDepth,shadowFilter,pixel/vec2f(textureDimensions(campusDepth)),q.z-.00031);
  return mix(sample,1.,smoothstep(.446,.494,max(abs(q.x-.5),abs(q.y-.5))));
}`;

export function bindBags({renderer:r,kit:k,back,game},world){
  r.use(back.material,backdrop);
  const u=game.light.u;
  const court=u.cascadeVP&&u.cascadeTile&&world?{
    courtVP:{value:u.cascadeVP.value[0].clone().multiply(world)},
    courtTile:u.cascadeTile.value[0]
  }:null;
  function bind(material,spec){
    if(!court){
      // Isolated activities without a campus (e.g. the materials test).
      r.use(material,{...spec,fragment:spec.fragment+'\nfn daylight()->f32{return 1.;}'});
      return
    }
    material.uniforms.courtVP=court.courtVP;
    material.uniforms.courtTile={value:court.courtTile};
    r.use(material,{...spec,shadow:()=>game.native.maps,
      uniforms:spec.uniforms+' courtVP:mat4x4f courtTile:vec3f',
      fragment:spec.fragment+daylight})
  }
  bind(k.plane.material,shadows);
  bind(k.deck.material,board);bind(k.frame.material,board);
  for(const bag of k.items)bind(bag.material,cloth)
}
