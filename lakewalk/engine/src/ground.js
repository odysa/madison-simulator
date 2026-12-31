import {weatherSurface} from './weather-surface.js';
import {terrainMaterial} from './terrain-material.js';
import {terrainMorph} from './terrain-lod.js';
import {enableFade} from './lod-fade.js';
import * as T from 'three';
import {mallBase,treeWells,mallFunctions,mallJoints,mallFinish} from './state-street.js';
import {shoulderField} from './trail.js';
import {walkPreamble,walkSample,walkJoints,walkEdges} from './walk-surface.js';
import {turfFade,grassField,grassBase,grassNear,grassFinish} from './grass-field.js';
import {common,material,relief} from './light.js';
import {paverFinish} from './pavers.js';
import {closeSurface} from './closeup.js';
import {physicallyBased} from './surface.js';
import {asphaltBase,asphaltFine,asphaltWear} from './road-surface.js';
import {clamp,bbox} from './geo.js';

const vert=`
attribute float heightDelta;
uniform float levelCoverage;
uniform float morphDirection;
varying vec3 vP,vN;
varying vec2 vUv;
varying float groundLens;
void main(){
  vP=position;vN=normal;vUv=uv;
  if(levelCoverage!=0.&&morphDirection!=0.){
    float t=clamp(abs(levelCoverage)-1.,0.,1.);
    vP.y+=heightDelta*(morphDirection>0.?1.-t:t);
  }
  groundLens=clamp(projectionMatrix[1][1]*.625,1.,8.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const frag=common+turfFade+relief+physicallyBased+closeSurface+weatherSurface+`
uniform sampler2D groundMap;
uniform sampler2D grassMap;
${walkPreamble}
#ifdef TEMIN
  uniform sampler2D shoulders;
  uniform vec2 tileOrigin;
#endif
varying vec3 vP,vN;
varying vec2 vUv;
varying float groundLens;
float seam(vec2 uv,float w){
  vec2 f=abs(fract(uv-.5)-.5);
  vec2 dx=fwidth(uv)*.6;
  vec2 edge=smoothstep(vec2(w)-dx,vec2(w)+dx,f);
  return (1.-edge.x*edge.y);
}
${mallFunctions}
${terrainMaterial}
void main(){
  if(vP.y<.001)discard;
  // A separate continuous mesh owns the Terrace and the hard water's edge.
  if(vP.x>=-24. && vP.x<=144. && vP.z>=-20.){
    float end=vP.x>64.?10.22:40.;
    if(vP.z<end)discard;
  }
  vec4 m=texture2D(groundMap,vUv);
  vec2 p=vP.xz;
  vec3 detail=tex(31.,p*.026).rgb-.5;
  float trail=0.,verge=0.,shoulder=0.;
  #ifdef TEMIN
    float field=texture2D(shoulders,((p-tileOrigin)*4.+2.)/516.).r;
    float offset=(1.-field)*4.46-2.1;
    shoulder=clamp(1.+offset/2.1,0.,1.);
    // Wheel ruts remain straight while the edge crumbles over a few
    // centimetres. Exposed patches run well into the adjoining turf.
    float gravelPatch=tex(31.,p*.319+detail.xy*.071).g-.5;
    float crumbs=tex(37.,p/.941+detail.yx*.018).b-.53;
    float windrow=.221*sin(.62*p.x-.966*p.y)+.18*sin(.821*p.y+1.492*p.x);
    float brink=offset+windrow*.413+detail.r*.748+gravelPatch*.632+crumbs*.368;
    trail=1.-smoothstep(-.174,.368,brink);
    // Keep gravel off the road at paved intersections. The middle of the
    // path still replaces any paved area mapped below the gravel.
    float crossing=mix(1.,1.-smoothstep(.54,.93,m.r+m.g*.77)*(1.-m.b),smoothstep(-1.07,.85,brink));
    trail*=crossing;
    float gust=sin(.823*p.x+.491*p.y+1.52*sin(.75*p.y))*.151+.16*cos(.451*p.x-.672*p.y);
    float pockets=smoothstep(-.158,.217,gust+gravelPatch*.912+detail.y*.726);
    float inside=smoothstep(-.807,.286,brink+.52*windrow+gravelPatch*1.36+.51*(pockets-.524));
    float outside=1.-smoothstep(.084,1.22,brink+windrow+.912*gravelPatch-.74*(pockets-.51));
    verge=inside*outside*crossing*smoothstep(.004,.169,field)*(.379+.621*pockets);
    m.rgb=mix(m.rgb,vec3(0.,0.,1.),trail);
  #endif
  float d=length(vP-cameraPosition);
  ${walkSample}
  // Sharpen nearby surveyed curbs within the footprint of a mask texel.
  m.rgb=mix(m.rgb,smoothstep(vec3(.132),vec3(.868),m.rgb),.69*(1.-smoothstep(7.,34.,d)));
  vec3 base;
  vec2 uv=mat2(.99984,-.018,.018,.99984)*p;
  vec2 stoneUV=uv/1.98;
  float joint=seam(stoneUV,.0038)*.21+seam(stoneUV,.015)*.038;
  ${walkJoints}
  ${mallJoints}
  vec3 fineStone=tex(37.,p/1.94).rgb;
  vec3 pavement=mix(tex(2.,p/4.31).rgb,fineStone,.81)*(1.-joint)*vec3(1.027,1.032,1.064);
  pavement*=.956+.084*hash12(floor(stoneUV));
  ${asphaltBase}
  ${grassBase}
  bool dirt=m.b>.47,hard=m.r>.47,drive=m.g>.47;
  // Loose limestone is scanned separately from pavement. Keep its
  // directional height response through the centre of the riding line.
  float detailId=dirt?(hard?-1.:drive?4.:6.):drive?(hard?-1.:3.):hard?5.:2.;
  vec4 substrates=groundPair(m.rgb,verge);
  float secondary=substrates.z/max(.001,substrates.x+substrates.z);
  float primaryOnly=1.-smoothstep(.08,.5,secondary);
  vec2 closeUV=detailId==2.?stems/1.75:
    (detailId==3.?asphaltUV:detailId==4.?p/1.698+detail.yx*.046:p/1.86);
  vec2 grainUV=mat2(.971,.239,-.239,.971)*p/1.848+detail.rg*.052;
  if(detailId==6.)closeUV=grainUV;
  vec2 smoothUV=closeUV;
  float nearby=primaryOnly*(1.-smoothstep(11.,highQuality>1.5&&detailId==2.?50.:24.,d));
  vec3 gravel=tex(5.,p/2.489).rgb;
  vec3 blocks=tex(4.,uv/1.8).rgb;
  ${paverFinish}
  vec3 forest=tex(38.,p/1.75+detail.yx*.127).rgb*vec3(.87,.899,.864);
  if(nearby>0.&&detailId>1.){
    float depth=detailId==2.?.011:detailId==4.?.012:detailId==3.?.0048:detailId==6.?.0082:.0025;
    vec4 hit=closeSample(detailId,closeUV,vP,normalize(vN),depth);
    vec3 rolled=hit.rgb*(.897+.168*hit.a);
    if(detailId==2.){
      ${grassNear}
    }else if(detailId==4.)forest=mix(forest,rolled,.778*nearby);
    else if(detailId==3.){${asphaltFine}}
    else if(detailId==6.)gravel=mix(gravel,rolled,.884*nearby);
    else if(detailId==5.)pavement=mix(pavement,rolled*(1.-joint)*(.961+.08*hash12(floor(stoneUV))),.44*nearby);
  }
  pavement=matchScan(pavement,vec3(.697,.660,.583),castConcrete,.91,.54);
  ${mallFinish}
  ${grassFinish}
  // Preserve the irregular breaks in the woodland and leaf covering.
  vec3 patchwork=terrainMottle(p,detail.xy);
  vec2 tuftUV=mat2(.677,.736,-.736,.677)*sod*.813;
  vec3 cutEnds=tex(31.,tuftUV+patchwork.xz*.11).rgb-.5;
  float woodland=(1.-smoothstep(.12,.479,m.r))*smoothstep(.483,.703,m.b)*smoothstep(.478,.713,m.g);
  float corridor=step(p.x,-214.)*step(-999.,p.x)*(1.-smoothstep(-40.,65.,p.y));
  float clearing=smoothstep(.73,.998,m.a+patchwork.x*.292+detail.b*.226);
  vec3 understory=mix(forest*vec3(.963,1.041,.947),lawn*vec3(1.078,.964,.911),
    clearing*(.618+corridor*.347));
  gravel=mix(gravel,fineStone,.46-.362*nearby)*vec3(.96,.998,1.03);
  float edgeDrift=verge;
  #ifdef TEMIN
    if(trail>.01){
      float mottling=tex(31.,p*.329+detail.yz*.056).x-.5;
      vec3 fines=gravel*vec3(1.223,1.147,1.026);
      float track=1.-smoothstep(.031,.169,abs(shoulder-.295));
      fines*=1.061-.077*shoulder+.225*mottling+.048*track;
      gravel=mix(gravel,fines,trail);
    }
  #endif
  ${asphaltWear}
  vec3 color0=mix(mix(lawn,pavement,m.r),mix(asphalt,vec3(.928,.902,.83),m.r),m.g);
  vec3 color1=mix(mix(gravel,blocks,m.r),mix(forest,vec3(.98,.69,.23),m.r),m.g);
  base=mix(mix(color0,color1,m.b),understory,woodland);
  float coverage=.5*(m.r+m.b);
  float jointLawn=pavingEdge(m.rgb);
  float erode=clamp(coverage+coverage*(1.-coverage)*.48*(patchwork.g+cutEnds.x),0.,1.);
  base=mix(base,mix(lawn,blocks,erode),jointLawn);
  ${walkEdges}
  base=mix(base,forest*vec3(.98,.876,.786),edgeDrift*.84);
  float leafMask=clamp((1.-m.a)*4.1+detail.z*.72+.061,0.,1.);
  // Dry leaves collect between exposed roots and where foot traffic has
  // pushed them off the stone. Preserve the contrast of the curled edges
  // while blending the colour into the undergrowth at distance.
  float rakeMask=smoothstep(-.057,.18,.577*patchwork.y+.313*cutEnds.z+detail.y*.48+.097*leafMask);
  float piles=clamp((.163+.626*rakeMask)*max(edgeDrift,woodland*(1.-.73*clearing))+
    (.311+.319*rakeMask)*leafMask*(1.-m.r)*(1.-m.g)*(1.-m.b),0.,.946);
  piles=max(piles,verge*(.343+.504*rakeMask));
  piles*=1.-smoothstep(10.,26.,d);
  vec2 fallUV=mat2(.489,-.872,.872,.489)*p/1.534+detail.gb*.075;
  vec2 fallU=fallUV;
  if(piles>.032){
    vec4 fallen=closeSample(7.,fallUV,vP,normalize(vN),.014);
    float slope=clamp(1.+(fallen.a-.612)*1.89,.28,1.843);
    piles=clamp(piles*slope,0.,.964);
    base=mix(base,fallen.rgb*(.619+fallen.a*.634),piles);
  }
  if(d<49.){
    // Wind collects smaller dry leaves into pockets at the edges of a path.
    vec2 litter=mat2(.887,.462,-.462,.887)*p/2.05;
    vec4 leaves=tex(hash12(floor(litter))>.834?71.:70.,litter);
    float pile=leafMask*smoothstep(-.063,.151,detail.b)+woodland*(.24+.18*patchwork.z);
    float cover=max(pile,edgeDrift+.151*trail);
    // The close pass has curled blades with true parallax. Reserve the
    // footprint texture for distances where individual detail is subpixel.
    cover=clamp(cover,0.,1.)*(1.-smoothstep(23.,42.,d))*smoothstep(6.37,14.3,d/groundLens);
    base=mix(base,leaves.rgb/max(.26,leaves.a),smoothstep(.29,.66,leaves.a)*cover*.82);
    float stain=smoothstep(.62,1.,leafMask)*smoothstep(.014,.27,detail.y);
    base=mix(base,forest,stain*.39*(1.-m.r));
  }
  base*=1.+detail.y*.17;
  float bank=1.-smoothstep(.1,.78,vP.y);
  base=mix(base,mix(tex(9.,p*.3).rgb,fineStone,.73)*.738,bank);
  base*=.78+.22*smoothstep(.04,.26,vP.y);
  vec3 N=normalize(vN);
  float sh=visibility(vP,N);
  float ao=m.a;
  // Explicit gradients keep a change of texture layer from being
  // interpreted as a huge UV footprint at a material boundary.
  float channel=substrates.y,second=substrates.w;
  vec2 uvDetail=groundUV(channel,p,uv,asphaltUV,detail.xy);
  float amount=1.-smoothstep(12.,55.,d);
  vec2 dx=dFdx(p),dy=dFdy(p);
  float scale=groundScale(channel);
  vec4 micro=textureGrad(reliefMap,vec3(uvDetail,channel),dx/scale,dy/scale);
  if(secondary>.001){
    float size=groundScale(second);
    vec2 st=groundUV(second,p,uv,asphaltUV,detail.xy);
    vec4 other=textureGrad(reliefMap,vec3(st,second),dx/size,dy/size);
    micro=mix(micro,other,secondary);
  }
  // Do not project the old tile's grout normals onto the new brick faces.
  micro=mix(micro,vec4(.5,.5,.74+.155*brickSand-.16*brickGrain,1.-.21*brickSand),brickMix);
  float gain=mix(mix(1.23,.814,m.r*(1.-m.g)),.773,m.b);
  vec3 bumped=texturedNormal(vP,N,p,micro.xy,gain*amount);
  if(detailId>1.&&nearby>0.){
    vec4 reliefLayer=textureGrad(reliefMap,vec3(closeUV,16.+detailId),dFdx(smoothUV),dFdy(smoothUV));
    float roughGain=detailId==2.?.86:detailId==4.?.714:detailId==3.?.857:detailId==6.?1.19:1.08;
    vec3 accented=texturedNormal(vP,N,smoothUV,reliefLayer.xy,roughGain*amount);
    bumped=normalize(mix(bumped,accented,nearby*.842));
    micro=mix(micro,reliefLayer,nearby*.862);
  }
  if(piles>.032){
    vec4 dryLayer=textureGrad(reliefMap,vec3(fallUV,23.),dFdx(fallU),dFdy(fallU));
    vec3 curl=texturedNormal(vP,N,fallU,dryLayer.xy,.932*amount);
    bumped=normalize(mix(bumped,curl,piles));
    micro=mix(micro,dryLayer,piles);
  }
  float amplitude=mix(mix(mix(.00361,.0052,m.r),.0042,m.g),.0054,m.b);
  float scalar=dot(base,vec3(.29,.59,.12));
  float h=scalar-joint*.99*m.r*(1.-m.g)*(1.-m.b);
  float displacement=mix(h*amplitude,.00242+brickHeight,brickMix);
  vec3 normal=surfaceNormal(vP,bumped,displacement,amount);
  float shine=mix(mix(mix(.087,.52,m.r),.8,m.g),.32,m.b);
  float rough=mix(micro.b,dryGrassRoughness(micro.b,.862*nearby),(1.-m.r)*(1.-m.g)*(1.-m.b));
  rough=mix(rough,castRoughness(micro.b),m.r*(1.-m.g)*(1.-m.b));
  // The aggregate and compact wheel wear pick up broad soft reflections.
  rough=mix(rough,mix(rough*.827+.09*detail.r,.759,castStone)-.109*wheelGloss,m.g*(1.-m.b));
  float occ=mix(.509+micro.a*.491,1.,.74*(1.-amount));
  float paving=m.r+(1.-m.r)*m.g*(1.-m.b);
  // Fine dust settles in joints and at the less-travelled margins.
  // Reuse metre-scale variation so polishing follows the same clay in rain.
  float worn=brickMix*smoothstep(-.18,.22,patchwork.x+.55*detail.y-.15*brickSand);
  base*=1.+.075*worn-.036*brickMix-.075*brickMix*brickSand;
  rough=clamp(rough-.084*worn+.04*brickMix*brickSand,.16,1.);
  surfaceWeather(vP,p,N,paving,wheelGloss,brickMix*brickSand,patchwork.y+.47*detail.x,
    base,normal,rough,shine);
  // The shadow atlas contains trees and buildings, not millimetre-wide
  // lawn blades. Transfer their low-frequency occlusion to the same
  // world-space grass field as the stems shrink. No extra texture fetch.
  float turf=max((1.-m.r)*(1.-m.g)*(1.-m.b),woodland*clearing);
  float remaining=turfLife(d,highQuality,.55);
  float matting=clamp(.081+.13*growth.g+.24*fescue.b+.17*cutEnds.g,.015,.155);
  float coverAO=turf*matting*(1.-smoothstep(.20,.92,remaining))*(1.-precipitation.y);
  occ*=1.-coverAO;
  sh*=1.-coverAO*.84;
  vec3 result=daylight(base,normal,vP,sh,rough,occ,shine)*ao;
  // Lit tips of backlit grass catch the low eastern sky long after the
  // individual mesh blades disappear. Mask out hardscape completely.
  float rake=dot(normalize(vP-cameraPosition),sun);
  float glint=smoothstep(.342,.917,rake)*(.039+.025*faded+.048*roughGrass)*sh;
  result+=vec3(.964,.948,.682)*turf*glint*(1.-smoothstep(54.,110.,d));
  gl_FragColor=vec4(distanceFog(distantPool(lampSurface(result,base*ao,normal,vP,rough,shine),base*ao,vP,N.y),vP),1.-.767*turf);
}`;

const terrainColors=['#000000','#ff0000','#00ff00','#ff00ff','#0000ff','#00f4fe','#00bcb6','#f232db','#1900ee','#fc0a0e'];
const transparent='#0000',white='#ffff00',yellow='#ffffff';
const path=(ctx,pts,s=0)=>{
  if(pts.length<2)return;
  ctx.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);
};
// Only the vehicle surface takes paint. The rest of each crossing is
// a paved approach. Build the union once per marked tile, with the same
// winding for round joints and rectangles, including reversed streets.
export function crossingPaint(ctx,roads,stroke,white){
  if(!roads.some(([k])=>k===5))return;
  ctx.save();
  ctx.beginPath();
  for(const [kind,width,material,,p] of roads){
    if(kind<1||kind>3||material===4||width<=0||width>24)continue;
    const r=width*.5;
    for(let i=0;i<p.length;i+=2){
      const x=p[i],z=p[i+1];
      ctx.moveTo(x+r,z);ctx.arc(x,z,r,0,Math.PI*2);
      if(!i)continue;
      const a=p[i-2],b=p[i-1],u=x-a,v=z-b,d=Math.hypot(u,v);
      if(d<.001)continue;
      const h=-v*r/d,j=u*r/d;
      ctx.moveTo(a-h,b-j);ctx.lineTo(x-h,z-j);
      ctx.lineTo(x+h,z+j);ctx.lineTo(a+h,b+j);ctx.closePath()
    }
  }
  ctx.clip();
  for(const [k,w,,,p] of roads){
    if(k===5&&p.length>2&&Math.hypot(p[0]-p.at(-2),p[1]-p.at(-1))>3.55)
      stroke(p,w,white,'butt',[.46,.54])
  }
  ctx.restore()
}
// Do not bake a pale border under the removed interior curb. The
// ordinary asphalt, pedestrian connections and lane paint are unchanged.
export function clipCourtLip(ctx,areas,x,z){
  if(x> -896||x+128< -1056||z>0||z+128< -128)return false;
  for(const [kind,rings] of areas){
    const p=rings[0];
    if(kind!==2||p.length!==46||p[0]!==-1039.6||p[1]!==-98.9)continue;
    ctx.save();ctx.beginPath();ctx.rect(x-16,z-16,160,160);
    ctx.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);
    ctx.closePath();ctx.clip('evenodd');
    return true
  }
  return false
}
function splat(world,x,z,scale){
  // Cartographic polygons and road centerlines are antialiased directly
  // into a local material mask, keeping crosswalks and markings crisp.
  const c=document.createElement('canvas'),D=128*scale;
  c.width=c.height=D+4;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#000';ctx.fillRect(0,0,c.width,c.height);
  ctx.setTransform(scale,0,0,scale,2-scale*x,2-scale*z);
  const areas=world.areasGrid.get(x,z),roads=world.roadsGrid.get(x,z);
  const shape=(color,rings)=>{
    ctx.beginPath();
    for(const p of rings){path(ctx,p);ctx.closePath()}
    ctx.fillStyle=color;ctx.fill('evenodd')
  };
  function stroke(p,w,k,cap='round',dash=null){
    ctx.beginPath();path(ctx,p);ctx.lineCap=cap;ctx.lineJoin='round';ctx.lineWidth=w;
    ctx.strokeStyle=k;if(dash)ctx.setLineDash(dash);ctx.stroke();if(dash)ctx.setLineDash([])
  }
  for(const n of [6,2,7,0,8,4,9,1,3,5])for(const area of areas){
    if(area[0]!==n)continue;
    shape(terrainColors[n],area[1]);
    if(world.islands.has(area))for(const p of world.islands.get(area))shape(terrainColors[0],p);
  }
  mallBase(ctx,x,z);
  for(const list of [[5],[7],[3],[0,4,6,8],[1,2]]){
    const clipped=list[0]===1&&clipCourtLip(ctx,areas,x,z);
    for(const [k,w,m,,p] of roads)if(list.includes(k)&&m!==4){
      if(k===1||k===2)stroke(p,w+.55,'#eb1500')
    }
    if(clipped)ctx.restore();
    for(const [k,w,m,name,p] of roads)if(list.includes(k)){
      if(m===4&&name==='Howard Temin Lakeshore Path'&&x< -128&&z<128)continue;
      if(k===5){stroke(p,w,terrainColors[1],'butt');continue}
      stroke(p,w,name==='Howard Temin Lakeshore Path'&&x>=-128&&z<128?terrainColors[1]:terrainColors[m]);
      if(k===7&&scale>=1){
        stroke(p,2.62,'#01cffe','butt',[.2,.44]);stroke(p,1.72,'#193000');
        stroke(p,1.45,'#1200ea')
      }
      if(k===6&&scale>=2)stroke(p,w,'#812402','butt',[.05,.33]);
    }
  }
  if(scale>=1)for(const [k,w,m,name,p] of roads){
    const oneWay=name==='West Johnson Street'||(name==='University Avenue'&&x>=-896)||(name==='North Park Street'&&z>=384);
    if(k===1&&w>6&&!oneWay){
      stroke(p,.23,yellow,'butt');stroke(p,.07,'#00ff00','butt');
    }else if(k===4&&m===2&&w>2.7&&name!=='Howard Temin Lakeshore Path'){
      stroke(p,.092,yellow,'butt',[2,3])
    }
  }
  if(scale>=1)crossingPaint(ctx,roads,stroke,white);
  treeWells(ctx,world,x,z);
  // Baked soft contact shadows beneath footprints and the measured canopy.
  ctx.globalCompositeOperation='destination-out';
  for(const b of world.buildingsGrid.get(x,z)){
    for(const p of b.groundRings??b[6]){
      ctx.beginPath();path(ctx,p);ctx.closePath();ctx.lineJoin='round';
      for(const [w,o] of [[5,.056],[2.2,.084],[.88,.14],[.26,.24]]){
        ctx.lineWidth=w;ctx.strokeStyle='rgba(0,0,0,'+o+')';ctx.stroke()
      }
    }
  }
  function spot(a,b,r,o){
    const g=ctx.createRadialGradient(a,b,0,a,b,r);
    g.addColorStop(0,'rgba(0,0,0,'+o+')');g.addColorStop(.36,'rgba(0,0,0,'+o*.65+')');g.addColorStop(1,transparent);
    ctx.fillStyle=g;ctx.fillRect(a-r,b-r,2*r,2*r);
  }
  for(const t of world.treesGrid.near(x+64,z+64,84)){
    const [a,b,h]=t,s=h*.53;
    if(a<x-s||a>x+128+s||b<z-s||b>z+128+s)continue;
    spot(a,b,s,.22);spot(a,b,h*.105,.4);
  }
  if(scale>=1){
    const ps=world.solid.near(x+64,z+64,68);
    for(const o of ps)if(o.r&&o.type!=='tree'&&o.type!=='building'){
      spot(o.x,o.z,o.r*2+.22,.36)
    }
  }
  const t=new T.CanvasTexture(c);
  t.flipY=false;t.anisotropy=scale>=4?8:1;t.needsUpdate=true;
  return t
}

export function terrainGeo(w,x,z,step,scale){
  const n=128/step,m=n+1;
  const positions=[],normals=[],uv=[],indices=[];
  const dto=scale*128+4;
  const vertex=(i,j)=>{
    const X=x+i*step,Z=z+j*step;
    const y=w.altitude(X,Z);
    positions.push(X,y,Z);
    const nx=w.altitude(X-1.5,Z)-w.altitude(X+1.5,Z),
      nz=w.altitude(X,Z-1.5)-w.altitude(X,Z+1.5);
    const d=Math.hypot(nx,3,nz);
    normals.push(nx/d,3/d,nz/d);uv.push((i*step*scale+2)/dto,(j*step*scale+2)/dto);
  };
  let above=false;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    vertex(i,j);
    if(positions[positions.length-2]>0)above=true;
  }
  if(!above)return;
  // A dense perimeter replaces vertical skirts. Split only the outer row
  // of coarse cells. Emit all extra edge samples on the same world lattice.
  for(let j=1;j<=n;j++)for(let i=1;i<=n;i++){
    const k=j*m+i;
    if(step>2&&(i===1||j===1||i===n||j===n)){
      const center=positions.length/3;
      vertex(i-.5,j-.5);
      const edge=(a,b,u,v,du,dv,outer)=>{
        let prev=a;
        if(outer)for(let t=2;t<step;t+=2){
          const next=positions.length/3;
          vertex(u+du*t/step,v+dv*t/step);
          indices.push(center,prev,next);prev=next
        }
        indices.push(center,prev,b)
      };
      edge(k-m-1,k-1,i-1,j-1,0,1,i===1);
      edge(k-1,k,i-1,j,1,0,j===n);
      edge(k,k-m,i,j,0,-1,i===n);
      edge(k-m,k-m-1,i,j-1,-1,0,j===1)
    }else if(Math.max(positions[3*(k-m-1)+1],positions[3*(k-m)+1],positions[3*(k-1)+1],positions[3*k+1])>0)
      indices.push(k-m-1,k-1,k-m,k-1,k,k-m)
  }
  const g=new T.BufferGeometry();
  g.userData.step=step;
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  return g;
}

export function buildGround(w,light,x,z,lod,walk){
  const scale=[8,2,.5,.25][lod],step=[2,4,8,16][lod];
  const g=terrainGeo(w,x,z,step,scale);
  if(!g)return null;
  const t=splat(w,x,z,scale);
  const bank=shoulderField(w.roadsGrid.get(x,z),x,z);
  const extra=bank?{shoulders:{value:bank},tileOrigin:{value:new T.Vector2(x,z)}}:{};
  const defines=bank?{TEMIN:1}:{};
  if((z===128&&x>=128)||(z===256&&x>=768))defines.STATE_MALL=1;
  extra.grassMap={value:grassField()};
  if(!lod&&walk){defines.WALK_FIELD=1;Object.assign(extra,walk.u)}
  const shader=material({...light.u,...extra,groundMap:{value:t}},vert,frag,{defines});
  enableFade(shader);
  shader.defaultAttributeValues={...shader.defaultAttributeValues,heightDelta:[0]};
  shader.uniforms.morphDirection={value:0};
  const m=new T.Mesh(g,shader);m.userData.dispose=()=>{t.dispose();bank?.dispose();shader.dispose()};
  m.userData.morphFrom=old=>{
    const entering=g.userData.step<old.geometry.userData.step;
    const [fine,coarse]=entering?[m,old]:[old,m];
    coarse.material.uniforms.morphDirection.value=0;
    fine.material.uniforms.morphDirection.value=terrainMorph(fine.geometry,coarse.geometry,entering)
  };
  return m
}

