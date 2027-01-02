import {illuminationWGSL} from './native-illumination.js';
import {ranges,fadeStarts} from './cascades.js';
import {emitterWGSL} from './webgpu-clusters.js';

export const cameraBytes=624;
// For a standard perspective camera clip.w = -view.z. Pack the two
// coefficients for WebGPU depth after remapping from [-1, 1] to [0, 1].
// Oblique reflections and orthographic shadows keep the full matrix.
export function writeDepthProjection(data,j,p){
  const perspective=p[11]===-1&&p[15]===0&&p[2]===0&&p[6]===0;
  data[j+152]=perspective?(1-p[10])*.5:0;
  data[j+153]=p[14]*.5
}

export const frameWGSL=`
struct CameraFrame {
  vp:mat4x4f, inv:mat4x4f, eyeTime:vec4f, sun:vec4f, climate:vec4f, light:vec4f,
  dir:vec4f, counts:vec4f, maps:array<mat4x4f,4>, tiles:array<vec4f,4>,
  wind:vec4f, lawnInfo:vec4f, foliageYear:vec4f, weather:vec4f, depthProjection:vec4f,
}
@group(0) @binding(0) var<uniform> frame:CameraFrame;
// sun.w already includes cloud attenuation and the twilight ramp.
// Moonlight illuminates surfaces without overpowering the street lamps.
fn keyRadiance()->vec3f{
  return select(frame.light.rgb,vec3f(.085,.137,.248),frame.weather.w>.5)*frame.sun.w;
}
@vertex fn triangle(@builtin(vertex_index) id:u32)->@builtin(position) vec4f{
  return vec4f(f32(id&1u)*4.-1.,f32(id&2u)*2.-1.,1.,1.);
}
`;
export const backdrop=`
@fragment fn atmosphere(@builtin(position) p:vec4f)->@location(0) vec4f{
  auroraFragXY=vec2f(p.x,frame.counts.y-p.y);
  let clip=vec4f((p.xy/frame.counts.xy-.5)*vec2f(2.,-2.),.5,1.);
  let hit=frame.inv*clip;
  return vec4f(sky(normalize(hit.xyz-hit.w*frame.eyeTime.xyz)),1.);
}
`;
export const shadowWGSL=`
@group(2) @binding(0) var depths:texture_depth_2d;
@group(2) @binding(1) var pcf:sampler_comparison;
@group(2) @binding(10) var foliageCasters:texture_2d<f32>;
fn sliceShadow(k:u32,p:vec3f,n:vec3f)->f32{
  let tile=frame.tiles[k];
  let facing=dot(n,frame.dir.xyz);
  let slope=1.-min(1.,abs(facing));
  let normal=select(n,-n,facing<0.);
  let offset=normal*tile.w*(.09+.36*slope);
  let q=(frame.maps[k]*vec4f(p+offset,1.)).xyz*vec3f(.5,-.5,.5)+.5;
  let px=tile.xy+clamp(q.xy*tile.z,vec2f(2.),vec2f(tile.z-2.));
  let invSize=1./vec2f(textureDimensions(depths));
  let dz=tile.w/(299.+tile.w*tile.z);
  // Y is inverted in the WebGPU viewport, including the receiver plane.
  let gradient=(frame.maps[k]*vec4f(normal,0.)).xy*vec2f(1.,-1.)*(tile.w*tile.z*.5/max(abs(facing),.22));
  let guard=dot(abs(gradient),vec2f(1.));
  if(frame.lawnInfo.w<.5||(k>=2u&&frame.lawnInfo.w<1.5)||frame.counts.w==3.){
    return textureSampleCompareLevel(depths,pcf,px*invSize,q.z-dz*(.13+.92*guard));
  }
  // Smooth 3-tap blocker search + continuous Poisson PCF on the two near
  // cascades (matching WebGL 2's sunReaching() in light.js). Eliminates
  // hard per-texel branch seams on dappled foliage shadows while keeping
  // tight contact shadows when gap is small.
  if(k<2u){
    let lo=vec2i(tile.xy);
    let hi=vec2i(tile.xy+tile.z)-vec2i(1);
    let span=299.+tile.w*tile.z;
    let search=vec2f(1.51,.587);
    let p0=clamp(vec2i(px),lo,hi);
    let p1=clamp(vec2i(px+search),lo,hi);
    let p2=clamp(vec2i(px-search),lo,hi);
    let z0=textureLoad(depths,p0,0);
    let z1=textureLoad(depths,p1,0);
    let z2=textureLoad(depths,p2,0);
    let g0=select(0.,max(0.,(q.z-z0)*span),z0<1.);
    let g1=select(0.,max(0.,(q.z-z1)*span),z1<1.);
    let g2=select(0.,max(0.,(q.z-z2)*span),z2<1.);
    let gap=max(g0,max(g1,g2));
    var sway=vec2f(0.);
    if(gap>.91){
      let l0=textureLoad(foliageCasters,p0,0).r*smoothstep(.91,4.,g0);
      let l1=textureLoad(foliageCasters,p1,0).r*smoothstep(.91,4.,g1);
      let l2=textureLoad(foliageCasters,p2,0).r*smoothstep(.91,4.,g2);
      let leaf=(l0+l1+l2)/3.;
      if(leaf>0.){
        let phase=dot(p.xz,vec2f(.67,.39))+frame.eyeTime.w*1.51;
        let stir=sin(phase)+.54*cos(frame.eyeTime.w*1.89+p.z*1.17);
        sway=vec2f(.0476*stir,-.0242*sin(phase*1.61))*(leaf/tile.w);
      }
    }
    let radius=min(3.8,.00465*max(0.,gap-.106)/tile.w);
    let highQ=frame.lawnInfo.w>1.5;
    let baseR=select(.743,.861,highQ);
    let spread=baseR+radius*select(.827,.631,highQ);
    let ring=array<vec2f,8>(vec2f(.813,.309),vec2f(-.813,-.309),vec2f(.309,-.813),vec2f(-.309,.813),
      vec2f(-.571,1.388),vec2f(.571,-1.388),vec2f(1.388,.571),vec2f(-1.388,-.571));
    let tileMin=tile.xy+.5;
    let tileMax=tile.xy+tile.z-.5;
    let baseDepth=q.z-dz*(.105+.94*guard);
    var soft=0.;
    let taps=select(4,8,highQ);
    for(var i=0;i<taps;i++){
      let tap=ring[i]*spread+sway;
      let samplePx=clamp(px+tap,tileMin,tileMax);
      soft+=textureSampleCompareLevel(depths,pcf,samplePx*invSize,baseDepth+dz*dot(gradient,samplePx-px));
    }
    return soft/f32(taps);
  }
  // Collapse the quadratic 3 x 3 PCF kernel onto four bilinear taps.
  // Bias each tap on the receiver plane, including at cascade seams.
  let f=fract(px)-.5;
  let left=.5*(.5-f)*(.5-f);
  let right=.5*(.5+f)*(.5+f);
  let mass=left+.5*(.75-f*f);
  let low=-left/mass-f;
  let high=right/(1.-mass)-f;
  let depth=q.z-dz*(.105+.94*guard);
  var total=0.;
  for(var y=0;y<2;y++){for(var x=0;x<2;x++){
    let t=vec2f(f32(x),f32(y));
    let tap=mix(low,high,t);
    let w=mix(mass,1.-mass,t);
    total+=w.x*w.y*textureSampleCompareLevel(depths,pcf,(px+tap)*invSize,depth+dz*dot(gradient,tap));
  }}
  return total;
}
fn visibility(world:vec3f,normal:vec3f)->f32{
  if(frame.counts.w==1.||frame.counts.w==2.){return 1.;}
  let origin=select(frame.eyeTime.xyz,vec3f(frame.maps[0][0].w,frame.maps[0][1].w,frame.maps[0][2].w),frame.wind.w>.5);
  let distanceToEye=distance(world,origin);
  let ends=vec4f(${ranges.join(',')});
  let begins=vec4f(${fadeStarts.join(',')});
  if(distanceToEye>=ends.w){return 1.;}
  let k=select(select(3u,2u,distanceToEye<ends.z),select(1u,0u,distanceToEye<ends.x),distanceToEye<ends.y);
  let value=sliceShadow(k,world,normal);
  if(distanceToEye<=begins[k]){return value;}
  var next=1.;
  if(k<3u){next=sliceShadow(k+1u,world,normal);}
  return mix(value,next,smoothstep(begins[k],ends[k],distanceToEye));
}
`;
export const sceneWGSL=`
struct Model { model:mat4x4f,base:vec4f,params:vec4f,extra:vec4f,fade:vec4f,ride:vec4f,shape:vec4f,coach:vec4f,bend:vec4f }
@group(0) @binding(1) var<uniform> obj:Model;
@group(0) @binding(2) var<storage,read> poses:array<mat4x4f>;
struct Vary {
  @builtin(position) pos:vec4f,
  @location(0) world:vec3f, @location(1) normal:vec3f,
  @location(2) uv:vec2f, @location(3) tint:vec3f,
  @location(4) tile:f32, @location(5) local:vec3f
}
struct Light {origin:vec4f, sash:vec4f, kind:vec4f}
${shadowWGSL}
@group(2) @binding(2) var<storage,read> lights:array<Light>;
@group(2) @binding(3) var<storage,read> bins:array<u32>;
${emitterWGSL}
${illuminationWGSL}
fn localLights(world:vec3f,n:vec3f)->vec3f{
  let street=streetLight(world,n);
  if(frame.counts.z==0.){return street;}
  let clip=frame.vp*vec4f(world,1.);
  if(clip.w<=0.||clip.w>122.){return street;}
  let cell=vec2u(clamp((clip.xy/clip.w+.999999)*vec2f(8.,6.),vec2f(0.),vec2f(15.,11.)));
  let z=min(11u,u32(2.*log2(max(3.,clip.w)/3.)));
  let start=6u*(cell.x+16u*(cell.y+12u*z));
  var gain=0.;
  for(var j=0u;j<(u32(frame.counts.z)+31u)/32u;j++){
    var mask=bins[start+j];
    while(mask!=0u){
      let index=j*32u+firstTrailingBit(mask);
      mask&=mask-1u;
      gain+=irradiance(lights[index],world,n);
    }
  }
  return street+vec3f(.29,.18,.094)*min(2.,gain);
}
struct Vertex {
  @location(0) p:vec3f,@location(1) uv:vec2f,@location(2) n:vec4f,
  @location(3) coat:vec4f,@location(4) hinge:vec4f,
  @location(5) x:vec4f,@location(6) y:vec4f,@location(7) z:vec4f,@location(8) t:vec4f,
  @location(9) tint:vec4f
}
fn project(pos:vec3f)->vec4f{
  let c=frame.vp*vec4f(pos,1.);
  // For a perspective view, derive z from the same w used for the divide.
  // Otherwise the large translation in vp rounds independently for z and w,
  // enough to put a wall in front of its windows on South Park Street.
  let depth=frame.depthProjection.xy;
  let z=select(.5*(c.z+c.w),depth.x*c.w+depth.y,depth.x!=0.);
  return vec4f(c.xy,z,c.w);
}
@vertex fn shadow(@location(0) position:vec3f,@location(5) x:vec4f,@location(6) y:vec4f,
                  @location(7) z:vec4f,@location(8) t:vec4f)->@builtin(position) vec4f{
  return project((obj.model*mat4x4f(x,y,z,t)*vec4f(position,1.)).xyz);
}
// Cached cascades use resting silhouettes, independent of camera LOD,
// wind phase and the time at which a given cascade was last rendered.
struct CutVary {
  @builtin(position) pos:vec4f, @location(0) uv:vec2f,
  @location(1) @interpolate(flat) tile:f32
}
@vertex fn cutFull(v:Vertex)->CutVary{
  let world=obj.model*mat4x4f(v.x,v.y,v.z,v.t)*vec4f(v.p,1.);
  return CutVary(project(world.xyz),v.uv,v.coat.w);
}
@vertex fn cutLean(@location(0) p:vec3f,@location(1) tex:vec4f,
                   @location(5) x:vec4f,@location(6) y:vec4f,
                   @location(7) z:vec4f,@location(8) t:vec4f)->CutVary{
  let world=obj.model*mat4x4f(x,y,z,t)*vec4f(p,1.);
  return CutVary(project(world.xyz),tex.xy,tex.z);
}
// The depth test makes this byte describe the winning surface. Clear it
// alongside depth in each scissored tile, including reused atlas regions.
@fragment fn solidCaster()->@location(0) f32{return 0.;}
@fragment fn cut(i:CutVary)->@location(0) f32{
  if(!castsShadow(i.uv,i.tile)){discard;}
  let k=i32(obj.params.x);
  return select(0.,1.,k==3||k==4||k==20||k==21);
}
@group(1) @binding(11) var lawnGrid:texture_2d<f32>;
fn grassWorld(v:Vertex,base:vec3f)->vec3f{
  let tile=v.coat.w;
  let strip=step(.5,tile);
  let d=distance(v.t.xyz,frame.eyeTime.xyz);
  let stagger=.84+.16*fract(dot(v.t.xz,vec2f(.718,.413)));
  let reach=6.27+frame.lawnInfo.w*1.54+strip*1.17;
  let life=1.-select(smoothstep(.29*reach,reach,d/stagger),smoothstep(50.,59.,d),tile< -.5);
  if(life<select(.063,.001,tile< -.5)){return v.t.xyz;}
  let growth=life*v.y.y;
  let phase=1.78*frame.eyeTime.w+base.x*1.62+base.z*2.28;
  let air=sin(phase)+.36*sin(phase*2.613);
  let bend=frame.wind.xy*(.006+.009*air)*v.uv.y*v.uv.y*growth;
  var p=base+vec3f(bend.x,0.,bend.y);
  if(tile< -.5){
    p=mix(v.t.xyz,p,life);
    if(tile> -1.5){p.y=mix(p.y,v.t.y,.58*frame.weather.y);}
    let tip=saturate(v.p.y);
    let sway=frame.wind.xy*(.014+.017*air)*tip*tip*growth;
    return p+vec3f(sway.x,0.,sway.y);
  }
  let st=(p.xz-frame.lawnInfo.xy)*.5;
  let h=textureLoad(lawnGrid,clamp(vec2i(floor(st)),vec2i(0),vec2i(23)),0);
  let f=fract(st);
  let a=1.-f.x-f.y;
  let height=select(dot(vec3f(1.-f.y,1.-f.x,-a),h.yzw),dot(vec3f(a,f),h.xyz),a>=0.);
  let bury=1.-.93*smoothstep(.25,.8,frame.weather.y);
  let foot=mix(-.012,-.026,strip);
  p.y=height+foot+(v.p.y-foot)*growth*bury*smoothstep(.21,.59,height);
  return p;
}
fn twigLife(v:Vertex)->f32{
  let q=frame.lawnInfo.w;
  let d=distance(v.t.xyz,frame.eyeTime.xyz);
  let tile=v.coat.w;
  let paired=tile-floor(tile+.5)>.125;
  let small=fract(tile)>.3125;
  let zoom=min(11.6,(frame.lawnInfo.z-1.)*select(3.32,2.11,small))*select(1.,.38,q<.5);
  var r=select(11.+3.6*q,select(2.+2.66*q,1.41+.744*q,small)+zoom,paired);
  if(v.tint.x<0.&&q>1.5){r=52.;}
  return 1.-select(smoothstep(r-2.,r+2.,d),smoothstep(r-.481,r+1.897,d),paired);
}
@vertex fn vertex(v:Vertex)->Vary{return sceneVertex(v);}
fn sceneVertex(v:Vertex)->Vary{
  let kind=select(obj.params.x,f32(surfaceKind),surfaceKind>=0);
  // Broadleaf cards shed in winter. Trunks, branches and needles are
  // separate geometry and remain in the colour and shadow passes.
  if(kind==3.&&v.coat.w>47.5&&v.coat.w<69.5&&frame.foliageYear.x>.5){
    var absent:Vary;absent.pos=vec4f(2.,2.,2.,1.);return absent;
  }
  if(kind==64.){return snackVertex(v,false);}
  if(kind==65.){return wispVertex(v);}
  var m=obj.model;
  if(obj.fade.w>0.){m=m*mat4x4f(v.x,v.y,v.z,v.t);}
  if(kind==8.&&obj.fade.y>0.){return visitorVertex(v,m);}
  var tint=v.coat.rgb;
  if(obj.fade.y>0.&&(kind==14.||kind==62.)){
    m=m*poses[u32(obj.fade.y)-1u+u32(round(v.hinge.x))];
  }else if(obj.fade.y>0.){
    let index=u32(obj.fade.y)-1u;
    let pair=vec2u(v.hinge.xy);
    let w0=vec4f(tint,v.hinge.z);
    let w=w0/max(1e-6,w0.x+w0.y+w0.z+w0.w);
    var rig=poses[index+pair.x%16u]*w.x+poses[index+pair.x/16u]*w.y+
            poses[index+pair.y%16u]*w.z+poses[index+pair.y/16u]*w.w;
    // Keep the blended joint matrix strictly affine (eliminating f16 weight-sum drift far from origin).
    rig[0].w=0.;rig[1].w=0.;rig[2].w=0.;rig[3].w=1.;
    m=m*rig;
    tint=vec3f(1.);
  }
  var p=deform(v.p,v.n.xyz,v.coat.w,v.uv,v.hinge.xyz);
  var n=v.n.xyz;
  if(kind==7.){
    if(obj.ride.y>.5&&v.coat.w==10.){var hidden:Vary;hidden.pos=vec4f(2.,2.,2.,1.);return hidden;}
    let rider=riderPoint(v.p,n,v.coat.w,v.hinge.x);
    p=rider.p;n=rider.n;
  }
  if(kind==31.&&v.coat.w> -.5){
    let cloth=bannerPoint(p,n,v.coat.xy,v.coat.w,frame.eyeTime.w);
    p=cloth.p;n=cloth.n;
  }
  let coach=kind==9.&&obj.coach.y>0.;
  let axle=v.hinge.x+v.hinge.y;
  if(coach){p=coachPoint(p,axle,v.n.xyz,false);}
  else if(kind==9.){p=carPoint(p,axle,v.n.xyz,false);}
  let tile=v.coat.w;
  var woodGrow=1.;
  let woodLevel=p.y;
  if(kind==20.&&obj.fade.w>0.&&obj.extra.x>0.){
    let instScale=length(m[0].xyz);
    let cap=select(select(min(obj.extra.y,9.+instScale*22.),obj.extra.y+5.,abs(tile-6.)<.5),obj.extra.x,tile<2.5);
    let instDist=length(m[3].xz-frame.eyeTime.xz);
    // Smoothly grow ground plants & stones out of the lawn over the outer 5.5 m
    // of their draw range so vegetation never pops into view in a single frame.
    woodGrow=1.-smoothstep(max(3.,cap-5.5),max(3.001,cap),instDist);
    if(woodGrow<=.001){var absent:Vary;absent.pos=vec4f(2.,2.,2.,1.);return absent;}
    p*=woodGrow;
  }
  var gardenBend=0.;
  if(kind==21.){
    if(obj.fade.w>0.){
      if(obj.extra.x>.5){
        let d=distance(frame.eyeTime.xz,m[3].xz);
        let grow=1.-smoothstep(5.96,8.83,d);
        if(grow<=.001){var absent:Vary;absent.pos=vec4f(2.,2.,2.,1.);return absent;}
        p*=grow;
        gardenBend=.036*max(0.,p.y)*v.y.y;
      }else{
        gardenBend=.014*max(0.,p.y)*v.y.y;
      }
    }else if(tile==2.){
      gardenBend=.011*v.uv.y*v.uv.y;
    }
  }
  let twig=kind==3.&&obj.fade.z>0.;
  if(twig){
    let life=twigLife(v);
    if(life<.012){var absent:Vary;absent.pos=vec4f(2.,2.,2.,1.);return absent;}
    p=mix(v.hinge.xyz,p,life);
  }
  var world=(m*vec4f(p,1.)).xyz;
  if(kind==2.){world=grassWorld(v,world);}
  // The relief of a western district sinks below its streamed ground, as in
  // horizon.js. The fragment shader only clears the campus itself.
  if(kind==5.&&tile<.5&&v.n.x>0.&&world.x<obj.extra.x+1.){
    let reach=select(select(940.,704.,frame.lawnInfo.w<1.5),446.,frame.lawnInfo.w<.5);
    world.y=mix(v.n.x,world.y,smoothstep(reach-107.,reach,distance(world.xz,frame.eyeTime.xz)));
  }
  if(kind==20.&&((tile>=3.&&tile<6.)||tile>6.5)){
    let lean=sin(world.x*.93+world.z*.79+frame.eyeTime.w*1.461)+.54*sin(world.z*1.83-frame.eyeTime.w*2.637);
    let breeze=select(0.,1.,frame.wind.z>.001);
    world.x+=.043*lean*woodLevel*woodLevel*woodGrow*breeze;
    world.z+=.027*lean*woodLevel*woodGrow*breeze;
  }
  if(kind==21.&&gardenBend>0.){
    let phase=world.x*.77+frame.eyeTime.w*1.51+world.z*.51;
    let sway=sin(phase)+.62*cos(world.z*1.41+frame.eyeTime.w*1.89);
    let breeze=select(0.,1.,frame.wind.z>.001);
    world+=vec3f(.894,0.,.447)*sway*gardenBend*breeze;
  }
  if(kind==3.&&(tile<29.5||tile>31.5)){
    let t=frame.eyeTime.w;
    let phase=world.x*.77+t*1.51+world.z*.51;
    let sway=sin(phase)+.62*cos(world.z*1.41+t*1.89);
    let free=tile>47.5&&tile<60.5&&abs(fract(tile)-.125)<.015;
    let tip=select(v.uv.y,.165*max(0.,v.uv.y-.043),free);
    let flex=select(tip,saturate(p.y*select(1.21,1.,tile-floor(tile+.5)>.125)),twig);
    let g1=sin(dot(world.xz,vec2f(.048,.033))-t*.95);
    let g2=sin(dot(world.xz,vec2f(-.027,.061))-t*.58+1.7);
    let wave=.42+.58*smoothstep(-.55,.85,g1*.65+g2*.35);
    let amp=.52+1.28*wave;
    world+=vec3f(.042*sway+.038*wave,.016*sin(phase*1.59),.029*sway+.026*wave)*flex*amp;
  }
  if(coach){n=coachPoint(v.p,axle,n,true);}
  else if(kind==9.){n=carPoint(v.p,axle,n,true);}
  if(kind!=4.&&kind!=5.){
    let norm=mat3x3f(m[0].xyz,m[1].xyz,m[2].xyz);
    let scale=vec3f(dot(norm[0],norm[0]),dot(norm[1],norm[1]),dot(norm[2],norm[2]));
    n=norm*(n/max(scale,vec3f(1e-9)));
    n=select(vec3f(0.,1.,0.),normalize(n),dot(n,n)>1.e-10);
  }
  if((kind==0.||kind==12.||kind==28.)&&(abs(tile-21.)<.2||abs(tile+62.125)<.35||abs(tile-20.)<.2)){
    let cloth=flagClothPoint(world,n,tile,v.uv,frame.eyeTime.w,frame.wind.xyz);
    world=cloth.p;n=cloth.n;
  }
  // A bed shares green foliage between differently coloured flowers.
  if(kind!=21.||abs(tile+2.)<.1||tile==6.||(tile>71.5&&tile<73.5)){
    tint*=abs(v.tint.xyz);
  }
  var local=select(select(v.p,v.hinge.xyz,kind==15.),v.hinge.xyz+.5,kind==11.);
  if(kind==7.){local=p;if(obj.ride.x==2.){local=vec3f(riderContact(world,n,tile),0.);}}
  if(kind==12.||kind==0.){local=vec3f(v.n.w/255.,v.hinge.w/32.,abs(v.hinge.w)/32.);}
  return Vary(project(world),world,n,v.uv,tint,v.coat.w,local);
}
@fragment fn fragment(i:Vary,@builtin(front_facing) front:bool)->@location(0) vec4f{
  // Evaluate the material with an intact pixel quad. Masking lanes first
  // invalidates implicit texture gradients at the changing crown edge.
  let result=surface(i,front);
  if(obj.fade.x!=0.){
    if(obj.params.x==28.||obj.params.x==10.){
      // Street furniture and bus stop signs: fade.x is the streaming edge.
      // Dissolve over the 12 m before it with the same hash as WebGL 2.
      let reach=1.-smoothstep(obj.fade.x-12.,obj.fade.x,distance(frame.eyeTime.xz,i.world.xz));
      if(reach<.998&&campusHash(floor(i.pos.xy))>reach){discard;return vec4f(0.);}
    }else if(obj.params.x==14.){
      // Pedestrian accessories and fallback figures (people.js): fade.x is 1-alpha.
      let alpha=1.-obj.fade.x;
      if(alpha<.998&&campusHash(floor(i.pos.xy))>alpha){discard;return vec4f(0.);}
    }else{
      let threshold=fract(52.9829189*fract(dot(floor(i.pos.xy),vec2f(.06711056,.00583715))));
      if((threshold<abs(obj.fade.x)-1.)!=(obj.fade.x>0.)){discard;return vec4f(0.);}
    }
  }
  return result;
}
`;
