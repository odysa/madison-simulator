// Campus glazing uses the existing material IDs, opening attributes, and
// glyph atlas. All paint below uses the same display-space RGB as mesh.js.
import {live} from './campus-uniforms.js';
import {counters,displays,plates} from '../shop-windows.js';
import {wallFinish,distantLight} from './game-masonry.js';
import {reflectionHash,wallProbe} from './actor-reflections.js';
import {reflectionMap} from '../landmark-reflections.js';
import {SurfaceLighting,litAt,surfaceLight} from './campus-daylight.js';
import {climateTone,fogged} from './campus-climate.js';
import {outsideShadow} from './campus-shadow.js';
import {windowPane} from './game-pane.js';
import {rayInfluence,traceReflection} from './game-rays.js';
import {behindGlass} from './game-interiors.js';
import {CustomBlending,OneFactor,DataTexture,LinearFilter} from 'three/webgpu';
import {Fn,If,attribute,cameraPosition,dFdx,dFdy,float,fwidth,mix,normalWorldGeometry,
  modelWorldMatrixInverse,output,positionGeometry,positionWorld,sampler,texture,uv,vec2,vec3,vec4,wgslFn} from 'three/tsl';


function hash12(p){
  const a=p.xyx.mul(vec3(.1031,.103,.0973)).fract();
  const b=a.add(a.dot(a.yzx.add(33.33)));
  return b.x.add(b.y).mul(b.z).fract()
}

function blindMask(seed,y,pixel){
  const roll=seed.mul(9.173).fract(),drop=roll.mul(roll).mul(.789).add(.124);
  return seed.lessThan(.433).select(float(0),y.smoothstep(drop.sub(pixel),drop.add(pixel)).oneMinus())
}
function cloth(seed){
  return mix(vec3(.334,.357,.369),vec3(.592,.562,.496),seed.mul(16.831).fract())
}

// Match landmark-letters.js. Regular implicit mip selection for tiny atlas
// cells turns the whole glyph into a uniform translucent rectangle.
function inscriptions(m,u,id,base,wall,eye,n,near){
  const letter=id.equal(-12),mark=id.lessThanEqual(-16).and(id.greaterThanEqual(-29)).and(id.notEqual(-26));
  const cell=id.lessThanEqual(-27).select(vec2(id.negate().sub(23),0),
    id.lessThanEqual(-22).select(vec2(id.negate().sub(22),0),vec2(id.negate().sub(14),1)));
  const unit=vec2(.125,.2),atlas=cell.add(uv().fract().mul(.966)).add(.017).mul(unit);
  const span=fwidth(uv()).mul(vec2(8,5)),pixel=span.x.max(span.y);
  const scale=letter.select(vec2(float(.71).div(pixel.mul(3).max(1))),unit);
  const sign=texture(u.letterMask.value,letter.select(uv(),atlas)).grad(dFdx(uv()).mul(scale),dFdy(uv()).mul(scale));
  const coverage=sign.a.sub(.025).mul(1.58).clamp(0,1).mul(pixel.smoothstep(.39,.86).oneMinus());
  // Material masks are the first reference to the masonry calculation.
  // Hoist it above any select so all branches reuse the same WGSL value.
  m.maskNode=wall.mask.and(letter.not()).and(mark.not())
    .or(letter.and(coverage.greaterThanEqual(.01))).or(mark.and(sign.a.greaterThanEqual(.285)));
  m.outputNode=vec4(output.rgb,letter.select(coverage,float(1)));
  m.blending=CustomBlending;
  m.blendSrcAlpha=OneFactor;
  const glint=live(u.sun).add(eye).normalize().dot(n).add(.31).clamp(0,1);
  const ink=base.mul(glint.mul(.189).add(.761)).mul(sign.a.mul(.089).add(.911));
  const grain=near?texture(u.palette.value,plane(n).mul(.721)).depth(37).g:float(0);
  const relief=base.mul(near?sign.r.mul(.98).add(.196).mul(grain.mul(.236).add(.842)):sign.r.mul(.941).add(.188));
  return {letter,ink,mark,relief}
}
function plane(n){
  const x=n.x.abs().greaterThan(n.z.abs()).select(positionWorld.z,positionWorld.x);
  return n.y.abs().greaterThan(.75).select(positionWorld.xz,vec2(x,positionWorld.y))
}

// One dispatch table for retail elevations. The material stores a signed
// bay index in 1/16 increments. Unmarked panes return before touching either
// sampler. Keep the coordinates in sync with the campus survey.
const tenants=[...counters.map((entry,i)=>[i+1,entry]),...displays.map((entry,i)=>[-i-1,entry])];
const names=['tavern','cookies','cream','outfitter','galley','kitchen','library'];
const shopCases=tenants.map(([tag,[,name,x,z,y,d]])=>{
  const side=name==='cookies'||name==='tavern';
  const ready=(names.indexOf(name)<4?'openA.':'openB.')+'xyzw'[names.indexOf(name)%4];
  const selected=side?'bakery=='+(name==='cookies'?'1.':'0.'):'bay=='+plates[name]+'.';
  return `    case ${tag}: {
      if(!(${selected})||${ready}<.5){return room;}
      plane=vec4f(${[x,y,z,d].map(f=>f.toFixed(3)).join(',')});
      side=${side};
    }`
}).join('\n');
const windowDisplay=wgslFn(`
fn windowDisplay(room:vec3f, tile:f32, n:vec3f, eye:vec3f, p:vec3f, distanceToEye:f32,
    bay:f32, bakery:f32, openA:vec4f, openB:vec3f,
    mainMap:texture_2d<f32>, mainSampler:sampler, sideMap:texture_2d<f32>, sideSampler:sampler)->vec3f{
  let id=floor(tile+.5);
  if(id>=0.){return room;}
  let k=i32(round(16.*(tile-id)));
  let axis=vec2f(n.z,-n.x);
  let facing=abs(dot(n,eye));
  let slope0=-vec2f(dot(eye.xz,axis),eye.y);
  if(k==0){
    let offset=p-vec3f(-104.405,9.47,39.47);
    if(id!=-1.||bay!=${plates.library}.||openB.z<.5||abs(offset.x)>4.778||abs(offset.z)>.14||
       offset.y<.055||offset.y>3.279||n.z<.986){return room;}
    let originUV=vec2f(dot(offset.xz,axis),offset.y-1.65);
    let dir=slope0/max(.128,facing);
    let limit=(vec2f(4.75,1.611)-sign(dir)*(originUV+vec2f(0.,.039)))/max(vec2f(.0001),abs(dir));
    let depth=clamp(min(limit.x,limit.y),.243,3.58);
    let st=clamp((originUV+dir*depth)/(vec2f(4.013,1.605)*max(2.13,depth))+.5,vec2f(.002),vec2f(.998));
    return mix(room,textureSample(mainMap,mainSampler,st).rgb*.78,1.-smoothstep(29.,49.,distanceToEye));
  }
  if(k<0&&id!=-14.&&id!=-1.){return room;}
  var plane=vec4f(0.);
  var side=false;
  switch k {
${shopCases}
    default: {return room;}
  }
  let pos=vec2f(dot(p.xz-plane.xz,axis),p.y-plane.y);
  let slope=slope0/max(select(.153,.142,k>0),facing);
  var hit=pos+slope*plane.w;
  if(k==-3){
    let index=floor((pos.x+4.3)/8.6);
    hit.x=(hit.x-index*8.6)*(.84+.09*index)+1.18*index;
    if(index>.5){hit.x=-hit.x;}
  }else if(k<0){hit.x*=select(.782,.988,k==-2);}
  let st=hit/vec2f(8.5,3.4)+vec2f(.5,0.);
  var pic:vec3f;
  if(side){pic=textureSample(sideMap,sideSampler,st).rgb;}
  else{pic=textureSample(mainMap,mainSampler,st).rgb;}
  if(k<0){
    pic=mix(pic,vec3f(.31,.274,.247),smoothstep(3.33,3.42,hit.y));
    pic=mix(vec3f(.15,.133,.121),pic,smoothstep(0.,.12,hit.y));
    let fade=(1.-smoothstep(24.,select(48.,36.,k==-3),distanceToEye))*smoothstep(.08,.32,facing);
    return mix(room,pic*select(select(.849,.906,k==-2),.92,k==-3),fade);
  }
  let ceiling=smoothstep(3.36,3.465,hit.y);
  let h=(3.4-pos.y)/max(.002,slope.y);
  let grid=vec2f(pos.x+h*slope.x,h)/vec2f(1.47,1.75);
  let glow=(1.-smoothstep(.042,.092,length(fract(grid)-.5)))*ceiling;
  let paint=select(vec3f(.328,.297,.256),vec3f(.209,.129,.076),side)+vec3f(.86,.714,.468)*glow;
  let wall=mix(vec3f(.124,.103,.098),mix(pic,paint,ceiling),smoothstep(-.05,.046,hit.y));
  let front=pos+slope*select(2.98,2.44,side);
  let timber=select(vec3f(.178,.088,.052),vec3f(.086,.056,.041),fract(front.x*2.271)>=.94);
  let counter=mix(vec3f(.388,.246,.139),timber,smoothstep(.008,.058,abs(front.y-1.03)));
  let interior=mix(counter,wall,smoothstep(1.04,1.081,front.y))*select(.761,.834,side);
  return mix(room,interior,1.-smoothstep(22.,46.,distanceToEye));
}`);

function shopInterior(room,u,n,eye,distance){
  if(!u.bayMap||!u.sideMap)return room;
  const plate=slot=>{
    const image=texture(slot.value).onRenderUpdate(()=>slot.value);
    image.mergeable=false;
    return [image,sampler(image)]
  };
  const ready=names.map(name=>live(u[name+'Ready']));
  return windowDisplay(room,attribute('tile','float'),n,eye,positionWorld,distance,live(u.bayPlate),
    live(u.bakery),vec4(...ready.slice(0,4)),vec3(...ready.slice(4)),...plate(u.bayMap),...plate(u.sideMap))
}

function litRoom(seed){
  const lamps=mix(vec3(.98,.67,.34),vec3(.87,.84,.71),seed.mul(23.7).fract());
  return seed.mul(7.31).fract().greaterThanEqual(.34).select(lamps.mul(seed.mul(3.17).fract().mul(.5).add(.62)),vec3(0))
}

// Match landmark-reflections.js and landmark-surfaces.js. Walk the existing
// six-metre survey grid only on glass, never on the surrounding wall.
// Explicit LOD keeps neighbouring cells from bleeding through atlas mips.
const projected=wgslFn(`
fn windowProjection(source:vec3f,trace:f32,p:vec3f,ray:vec3f,distanceToEye:f32,quality:f32,
  sun:vec3f,key:vec4f,season:vec4f,tone:vec3f,walls:texture_2d<f32>,trees:texture_2d<f32>,
  crowns:texture_2d<f32>,crownSampler:sampler)->vec3f{
  if(trace<0.){return source;}
  let detail=select(1.-smoothstep(42.,91.,distanceToEye),.52*(1.-smoothstep(12.,36.,distanceToEye)),quality<.5);
  if(detail<=.08||ray.y>=.9||ray.y<=-.53){return source;}
  let origin=vec2f(${reflectionMap.ox}.,${reflectionMap.oz}.);
  let pitch=${reflectionMap.S}.;
  let extent=vec2i(textureDimensions(walls));
  let horizontal=normalize(ray.xz+vec2f(.0001));
  let late=(1.-smoothstep(.275637,.601815,sun.y))*(1.-key.z);
  var outdoor=source;
  if(detail>.21&&ray.y<.867&&ray.y>-.412){
    outdoor=reflectedWall(source,p,ray,horizontal,detail,sun,late,origin,pitch,walls);
  }
  var distant=outdoor;
  let depths=array<f32,4>(26.,14.,7.,2.6);
  for(var i=0;i<4;i++){
    if(i==1){distant=mix(distant,outdoor,.542);}
    if((i==0||i==3)&&detail<=.55){continue;}
    let cell=vec2i(floor((p.xz+horizontal*depths[i]-origin)/pitch));
    if(any(cell<vec2i(0))||any(cell>=extent)){continue;}
    let tree=textureLoad(trees,cell,0);
    let h=abs(tree.w);
    if(h<1.){continue;}
    let centre=tree.xz+(vec2f(cell)+.5)*pitch+origin;
    let delta=centre-p.xz;
    let along=dot(delta,horizontal);
    if(along<=.5){continue;}
    let x=dot(delta,vec2f(-horizontal.y,horizontal.x));
    let y=p.y+along*ray.y/max(.05,length(ray.xz))-tree.y;
    if(y<.07&&y> -1.74&&abs(x)<h*.38){
      outdoor*=1.-.496*(1.-smoothstep(.12,h*.373,abs(x)))*smoothstep(-1.747,.019,y);
    }
    let uv=vec2f(x/(h*select(.89,.61,tree.w<0.))+.5,y/h);
    let edge=min(uv,1.-uv);
    if(min(edge.x,edge.y)<.006){continue;}
    let seed=windowHash(floor(centre*31.));
    let cellX=select(floor(seed*2.99),3.,tree.w<0.);
    let level=clamp(log2(max(.01,along*1.27/h)),.44,3.7);
    let atlas=(vec2f(cellX%2.,1.-floor(cellX*.5))+uv)*.5;
    let crown=textureSampleLevel(crowns,crownSampler,atlas,level);
    let pigment=mix(vec3f(.65,.218,.045),vec3f(.93,.66,.15),seed);
    let green=mix(vec3f(.52,.86,.27),vec3f(.78,1.08,.34),season.z)*dot(pigment,vec3f(.38,.52,.1));
    var color=select(mix(pigment,green,season.y),vec3f(.135,.216,.17),tree.w<0.);
    color*=crown.rgb*(.48+uv.y*.73);
    if(late>.01){
      let through=saturate(dot(ray,sun));
      color*=mix(vec3f(.932,.883,.842),vec3f(1.264,1.072,.678),through*through);
    }
    if(uv.y<.29&&crown.r<.52){color=vec3f(.115,.093,.075);}
    let bare=select(season.x,0.,tree.w<0.||uv.y<.29);
    let twigs=vec3f(.46,.41,.37)*(.45+.75*dot(color,vec3f(.33,.55,.12)));
    color=mix(color,twigs,bare*bare)*tone;
    outdoor=mix(outdoor,color,smoothstep(.006,.036,min(edge.x,edge.y))*smoothstep(.052,.59,crown.a)*(1.-.72*bare));
  }
  return mix(outdoor,distant,trace*.976);
}`,[reflectionHash,wallProbe]);

// The atlas may still be streaming when architecture is translated.
let placeholder;
function shopReflection(color,u,trace,ray){
  if(!u.wallGrid?.value||!u.treeGrid?.value)return color;
  if(!u.canopyAtlas.value&&!placeholder){
    placeholder=new DataTexture(new Uint8Array(4),1,1);
    placeholder.minFilter=placeholder.magFilter=LinearFilter;
    placeholder.needsUpdate=true
  }
  const atlas=texture(u.canopyAtlas.value??placeholder).onRenderUpdate(()=>u.canopyAtlas.value??placeholder);
  atlas.mergeable=false;
  return projected(color,trace,positionWorld,ray,cameraPosition.sub(positionWorld).length(),live(u.highQuality),
    live(u.sun),live(u.keyLight),live(u.foliageYear),climateTone(u),texture(u.wallGrid.value),texture(u.treeGrid.value),
    atlas,sampler(atlas))
}

function lowSun(u){
  return live(u.sun).y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus())
}
function lateReflection(u,ray,n,shadow){
  const forward=ray.dot(live(u.sun)).saturate(),sky=ray.y.smoothstep(-.02,.127);
  const horizon=sky.mul(ray.y.smoothstep(.11,.477).oneMinus());
  const shine=forward.smoothstep(.83,.997).mul(.133).add(forward.smoothstep(.99,.99972).mul(.105))
    .add(forward.smoothstep(.99938,.99996).mul(.546));
  const mask=mix(float(1),shadow.sub(.13).div(.87).saturate(),forward.smoothstep(.979,.995));
  const light=n.dot(live(u.sun)).greaterThan(.013).select(shine.mul(mask),float(0));
  const bounce=vec3(.046,.005,-.028).mul(horizon).mul(forward.mul(.47).add(.53))
    .add(vec3(.112,.051,.012).mul(sky).mul(forward.pow(3)));
  return lowSun(u).greaterThanEqual(.01).select(bounce.add(vec3(1,.81,.544).mul(light)),vec3(0))
}

function frameLight(u,n,coverage,ordinary){
  const use=lowSun(u).greaterThanEqual(.01).and(live(u.sun).dot(n).greaterThanEqual(.015))
    .and(coverage.greaterThanEqual(.052)).and(live(u.shadeOn).greaterThanEqual(.5));
  return use.select(outsideShadow(u,n,positionWorld.add(n.mul(.166))),float(ordinary))
}

function reflected(u,n,V,detail,shade,sky,mask){
  const ray=V.negate().reflect(n);
  const forward=ray.dot(live(u.sun)).max(0),late=lowSun(u),environment=sky(u,ray).max(0).pow(1/2.2);
  const shadow=shade.oneMinus().mul(forward.smoothstep(.979,.995));
  const glow=forward.pow(12),shine=forward.pow(793);
  const glint=shine.mul(.428).add(forward.smoothstep(.99948,.99996).mul(1.06));
  const dusk=mix(environment,environment.min(vec3(.768,.689,.605)),shadow)
    .add(vec3(1,.744,.409).mul(glow.mul(.116).add(glint)).mul(shadow.oneMinus()));
  const day=environment.add(vec3(.96,.762,.55).mul(glow.mul(.254).add(shine.mul(1.48))));
  const lake=positionWorld.z.lessThan(101).and(positionWorld.x.greaterThan(-212))
    .and(positionWorld.x.lessThan(149)).and(ray.z.lessThan(-.42));
  const shore=lake.select(vec3(.226,.449,.571),vec3(.328,.352,.253));
  const grain=texture(u.palette.value,ray.xz.mul(vec2(1.3,1.6)).div(ray.y.abs().add(.148))).depth(31);
  const ground=mix(shore,vec3(.485,.435,.371),ray.y.negate().smoothstep(.038,lake.select(float(.114),float(.317))))
    .mul(mix(vec3(1),lake.select(vec3(1.113,.966,.944),vec3(1.067,.927,.834)),late))
    .mul(grain.g.mul(.27).add(.86));
  const outdoor=mix(ground,late.greaterThan(.01).select(dusk,day),ray.y.smoothstep(.006,lake.select(float(.043),float(.172))));
  const trace=mask.select(rayInfluence(u,positionWorld,detail),float(-1));
  const projected=shopReflection(outdoor,u,trace,ray);
  return traceReflection(u,projected,positionWorld,n.mul(n.dot(V).sign()),ray,trace)
}

// The slat spacing, blind and hem follow the same room behind all sashes.
// Keep the room and reflected sky in squared radiance until the final mix.
const glazing=wgslFn(`
fn paneGlass(room:vec3f,outside:vec3f,pane:vec2f,seed:f32,h:f32,blinds:f32,facing:f32,
    slope:vec2f,worldY:f32,smudge:vec3f,late:f32)->vec4f{
  let registered=step(.051,h);
  let depth=.109+.045*seed;
  let behind=pane-vec2f(slope.x,-slope.y)*depth/max(.48,h);
  let span=clamp(.56*fwidthFine(behind.y),.0013,.096);
  let roll=fract(seed*9.173);
  let drop=step(.433,seed)*(.124+.789*roll*roll);
  let blind=blinds*select(0.,1.-smoothstep(drop-span,drop+span,behind.y),drop>=.02)*registered;
  let slat=(worldY-slope.y*depth)*39.13;
  let resolved=1.-smoothstep(.194,.633,fwidth(slat));
  var inside=room;
  if(blind>.001){
    let lip=.048-.21*(1.-smoothstep(.0,.402,fract(slat)));
    let hem=1.-smoothstep(.006,.014+span,abs(drop-behind.y));
    let strings=1.-smoothstep(.001,.004+span*.37,abs(abs(behind.x-.5)-.298));
    var cloth=mix(vec3f(.334,.357,.369),vec3f(.592,.562,.496),fract(seed*16.831));
    cloth*=(.91+.081*smudge.b+.084*pane.y)*(1.+resolved*lip-.156*hem-.156*strings*resolved);
    inside=mix(room,cloth,blind*.96);
  }
  let light=(.32+1.7*dot(inside,vec3f(.4,.5,.1)))*(1.-.35*blind);
  let fresnel=mix(.115+.041*seed,.793,pow(1.-facing,4.));
  let mirror=outside*mix(vec3f(.823,.916,.952),vec3f(.886,.909,.937),late);
  var color=sqrt(max(vec3f(.0),mix(inside*inside,mirror*mirror,fresnel)));
  let edge=min(min(pane.x,pane.y),1.-max(pane.x,pane.y));
  let trapped=(1.-smoothstep(.0,.071,edge))*registered;
  let seal=(1.-smoothstep(.004,.019,edge))*registered;
  color*=1.-.164*trapped-.216*seal;
  color+=clamp((smudge.y+.17)*.084,0.,.045)*(.2+trapped)*vec3f(1.,.925,.847);
  return vec4f(color*(1.+.043*smudge.b),light);
}`);

function sashFrame(u,id,n,near){
  const pixel=near?fwidth(uv()).clamp(.0003,.28):fwidth(uv()).mul(.44).clamp(.0001,.123);
  const d=uv().fract().min(uv().fract().oneMinus()),gap=d.x.min(d.y);
  const width=id.equal(-15).select(float(.048),id.equal(-13).select(float(.032),float(.025)));
  const w=near?pixel.mul(.44):pixel;
  const edge=d.smoothstep(w.negate().add(width).max(0),w.add(width)).oneMinus();
  let bar=edge.x.max(edge.y);
  let paint=id.equal(-15).select(vec3(.719,.722,.661),id.equal(-13).select(vec3(.788,.769,.676),vec3(.165,.198,.177)));
  let gain=float(1);
  if(near){
    const diag=vec2(uv().x.add(uv().y),uv().x.sub(uv().y)).add(.5).fract().sub(.5).abs();
    const lead=diag.x.min(diag.y).smoothstep(.007,pixel.x.max(pixel.y).mul(.56).add(.034)).oneMinus();
    bar=bar.max(id.equal(-26).select(lead,float(0)));
    const fringe=d.smoothstep(vec2(width),pixel.mul(.53).add(width.mul(1.79))).oneMinus();
    gain=fringe.x.max(fringe.y).mul(.194).oneMinus();
    paint=paint.mul(gap.smoothstep(0,width).mul(.117).add(.949))
  }
  const frame=litAt(u,paint,n,frameLight(u,n,bar,.88));
  return {gap,apply:color=>mix(color.mul(gain),frame,bar.mul(.973))}
}

function nearWindows(mesh,u,id,base,n,V,shade,sky){
  const glass=windowPane(mesh,u,id,n,V);
  const {pane,seed,height,axis,blinds,smudge,paint,frame}=glass;
  const distance=cameraPosition.sub(positionWorld).length();
  const detail=live(u.highQuality).lessThan(.5).select(distance.smoothstep(12,36).oneMinus().mul(.52),
    distance.smoothstep(42,91).oneMinus());
  const pond=id.equal(-56),xz=positionWorld.xz.add(vec2(1112,28)),t=live(u.time);
  const wave=texture(u.palette.value,xz.mul(vec2(.517,1.24)).add(vec2(.012,.037).mul(t))).depth(31).rg
    .add(texture(u.palette.value,xz.yx.mul(vec2(1.4,.448)).sub(vec2(.025,.008).mul(t))).depth(31).gb).sub(1);
  const normal=pond.select(vec3(wave.x.mul(.073),1,wave.y.mul(.119)).normalize(),glass.normal);
  const enabled=isPane(id).or(id.greaterThanEqual(100))
    .or(id.greaterThanEqual(16).and(id.lessThanEqual(19)).and(distance.lessThan(103))).and(glass.inside);
  // Preserve the GLSL branch boundary. Build reflection and office once
  // for a transparent pane and share RGBA between all sash types and the
  // night pass. Opaque joints and masonry never need these texture reads.
  const field=Fn(()=>{
    const result=vec4(0).toVar();
    If(enabled.and(glass.mask).and(id.notEqual(-15)),()=>{
      const outside=reflected(u,normal,V,detail,shade,sky,glass.mask).toVar();
      If(pond,()=>{
        const bottom=litAt(u,base,n,shade),grazing=V.dot(normal).saturate().oneMinus().pow(3);
        result.assign(vec4(mix(bottom,outside.mul(vec3(.78,.854,.754)),grazing.mul(.754).add(.141)),0))
      }).Else(()=>{
        const facing=n.dot(V).abs().saturate(),slope=vec2(V.xz.dot(axis),V.y).div(facing.max(.122));
        const back=mix(vec3(.077,.088,.088),vec3(.155,.138,.111),seed).mul(pane.y.smoothstep(.012,.31).mul(.185).add(.834));
        const office=behindGlass(n,V,positionWorld,back,seed,pane,height,lowSun(u));
        const room=n.y.abs().lessThan(.267).and(detail.greaterThan(.147)).select(
          mix(back,shopInterior(office,u,n,V,distance),detail.smoothstep(.147,.654).mul(.887)),back);
        result.assign(glazing(room,outside,pane,seed,height,blinds,facing,slope,positionWorld.y,smudge,lowSun(u)))
      })
    });
    return result
  })().toVar();
  const frameShade=frame.w.lessThan(0).select(frame.w.negate(),frameLight(u,n,glass.bar,frame.w));
  const joinery=litAt(u,paint.rgb,frame.xyz,frameShade).mul(paint.a);
  const positive=mix(field.rgb.mul(glass.shade),joinery,glass.bar);
  const sash=sashFrame(u,id,n,true),grain=texture(u.palette.value,plane(n).mul(1.724)).depth(37);
  const block=vec3(.57,.637,.594).mul(grain.r.mul(.34).add(.66).add(hash12(uv().floor()).mul(.11)))
    .mul(sash.gap.smoothstep(.056,.223).mul(.19).add(.83));
  const milk=litAt(u,block,n,float(.89)).add(vec3(.056,.086,.11).mul(grain.g.smoothstep(.09,.27)));
  const tinted=field.rgb.mul(base);
  const negative=id.equal(-1).select(tinted,sash.apply(id.equal(-15).select(milk,tinted)));
  const color=pond.select(field.rgb,id.greaterThanEqual(0).select(positive,negative));
  const glow=glass.mask.and(id.notEqual(-15)).and(pond.not()).select(litRoom(seed).mul(field.a),vec3(0));
  return {enabled,color,glow}
}
function isPane(id){
  return id.equal(-56).or(id.equal(-1)).or(id.equal(-26)).or(id.lessThanEqual(-13).and(id.greaterThanEqual(-15)))
}

function farWindows(mesh,u,id,base,n,ray,late){
  const open=mesh.geometry.attributes.opening?attribute('opening','vec4'):vec4(0);
  const registered=open.w.greaterThan(.002),seed=registered.select(open.z,float(.45));
  const blind=blindMask(seed,open.y.oneMinus(),fwidth(open.y).max(.004));
  const amount=id.equal(-13).and(registered).select(blind,float(0));
  const color=mix(vec3(.159,.167,.157),vec3(.214,.266,.311),ray.y.smoothstep(-.034,.186)).mul(seed.mul(.381).add(.786));
  const d=open.xy.min(open.xy.oneMinus());
  const seal=d.x.min(d.y).smoothstep(0,.116).mul(.242).add(.758);
  const pane=mix(color,cloth(seed),amount.mul(.864)).add(late).mul(base).mul(registered.select(seal,float(1)));
  const frame=sashFrame(u,id,n,false);
  const sash=frame.apply(id.equal(-15).select(vec3(.486,.562,.521),pane));
  const v=cameraPosition.sub(positionWorld).normalize();
  const pond=mix(base,vec3(.34,.45,.544).add(late),v.y.saturate().oneMinus().pow(3).mul(.462).add(.093));
  return {enabled:isPane(id),color:id.equal(-56).select(pond,id.equal(-1).select(pane,sash)),
    glow:id.equal(-56).select(vec3(0),litRoom(seed).mul(.55))}
}

function distantBays(u,id,base,n,V,ray,late){
  const facade=id.greaterThanEqual(100),cell=uv().fract(),width=fwidth(uv()).clamp(.0001,2);
  const win=texture(u.palette.value,uv()).depth(id.sub(100).max(0).mod(4).add(16).toInt());
  const seed=hash12(uv().floor().add(n.xz.mul(73).floor()).add(n.dot(positionWorld).mul(.46).floor()));
  const row=hash12(vec2(uv().y.floor().add(19),n.z.mul(124).floor()));
  const reflected=mix(vec3(.133,.168,.154),vec3(.482,.575,.64),ray.y.add(row.mul(.026)).smoothstep(-.06,.18));
  const blind=blindMask(seed,float(.864).sub(cell.y).mul(1.52),width.y);
  const room=mix(mix(vec3(.112,.143,.156),vec3(.228,.242,.243),seed),cloth(seed),blind.mul(.874));
  const grazing=V.dot(n).abs().saturate().oneMinus().pow(3);
  const pane=mix(room,reflected,grazing.mul(.32).add(.19).add(row.mul(.15))).add(late)
    .mul(cell.y.smoothstep(.54,.97).mul(.218).oneMinus());
  const x=cell.x.sub(.5).abs().smoothstep(.003,width.x.mul(.38).add(.019));
  const y=cell.y.sub(.673).abs().smoothstep(.002,width.y.mul(.5).add(.015));
  const bars=mix(pane,vec3(.502,.519,.497),x.min(y).oneMinus().mul(.848));
  const mask=win.g.smoothstep(.38,.64).oneMinus();
  const resolved=width.x.max(width.y).smoothstep(.063,.242).oneMinus();
  const tint=mix(win.rgb.mul(seed.mul(.31).add(.82)),vec3(.31,.365,.393),mask.mul(.174));
  const sash=mix(tint,bars,resolved.mul(mask).mul(.782));
  const ledge=cell.y.sub(.119).abs().smoothstep(0,width.y.add(.029)).oneMinus();
  const relief=ledge.mul(.101).sub(cell.y.smoothstep(.823,.997).mul(.133)).mul(resolved).add(1);
  const color=mix(base.mul(relief),sash,win.a);
  const strip=id.equal(-53),far=id.lessThanEqual(-51).and(id.greaterThanEqual(-53));
  const w=fwidth(uv()).max(.0001),c=cell.sub(vec2(.5,.52)).abs();
  const half=vec2(strip.select(float(.6),float(.245)),.26);
  const k=mix(half.sub(c).div(w).add(.5).saturate(),vec2(strip.select(float(1),float(.49)),.52),w.smoothstep(.4,1));
  const r=hash12(uv().floor());
  const bay=mix(vec3(.181,.174,.145),vec3(.216,.303,.349),ray.y.smoothstep(.018,.242)).add(late).mul(r.mul(.16).add(.74));
  const glow=litRoom(hash12(uv().floor().add(n.xz.mul(6).floor()))).mul(win.a).mul(.62);
  const glass=far.select(k.x.mul(k.y),float(0));
  return {color:facade.select(color,mix(base,bay,glass)),glass:facade.select(mask.mul(win.a),glass),
    glow:facade.select(glow,litRoom(r).mul(glass).mul(.7))}
}

function solidBays(u,id,base,n,V,ray,sky){
  const win=texture(u.palette.value,uv()).depth(id.sub(100).max(0).mod(4).add(16).toInt());
  const r=hash12(uv().floor().add(n.xz.mul(6).floor()));
  const rv=vec2(ray.xz.dot(vec2(n.z,n.x.negate())),ray.y);
  const panes=win.g.smoothstep(.38,.64).oneMinus().mul(win.g.smoothstep(.08,.18));
  const tree=texture(u.palette.value,rv.mul(.44).add(uv().mul(.05))).depth(31).r;
  const field=mix(vec3(.221,.194,.124),sky(u,ray).max(0).pow(1/2.2).mul(.82),
    ray.y.add(tree.mul(.59)).sub(.434).smoothstep(-.27,.33));
  const glass=mix(win.rgb.mul(r.mul(.31).add(.82)),field,panes.mul(V.dot(n).abs().saturate().oneMinus().mul(.39).add(.18)));
  const band=r.greaterThan(.91).and(uv().y.fract().greaterThan(.33)).and(uv().y.fract().lessThan(.73));
  const view=mix(glass,vec3(.95,.76,.48),band.select(panes.mul(.26),float(0)));
  const color=mix(base,view,win.a).mul(uv().y.smoothstep(0,.21).mul(.1).add(.9));
  const facade=id.greaterThanEqual(100),amount=facade.select(win.a.mul(panes),float(0));
  return {color:facade.select(color,base),glass:amount,glow:litRoom(r).mul(amount)}
}

// Bascom's flag is packed into an ordinary building batch. Only tiles
// using objVert and containing cloth need world-space displacement. A
// district's static partitions share attributes, so scan each tile buffer
// once even when it is used by multiple material and mirror variants.
const flags=new WeakMap();
export function hasFlag(mesh,src){
  const tile=mesh.geometry?.attributes.tile;
  if(!tile||!src.vertexShader.includes('abs(tile-21.)'))return false;
  const buffer=tile.isInterleavedBufferAttribute?tile.data:tile;
  const saved=flags.get(tile);
  if(saved&&saved.version===buffer.version)return saved.found;
  let found=false;
  for(let i=0;i<tile.count;i++){
    if(Math.abs(tile.getX(i)-21)<.2){found=true;break}
  }
  flags.set(tile,{version:buffer.version,found});
  return found
}

export function flagPosition(time){
  const st=uv(),x=st.x;
  const lift=x.mul(.091).mul(time.mul(4).sub(x.mul(6)).add(st.y).sin());
  const sway=time.mul(3).sub(x.mul(8)).sin().mul(.16).mul(x);
  const cloth=attribute('tile','float').sub(21).abs().lessThan(.2);
  const wind=modelWorldMatrixInverse.mul(vec4(0,lift,sway,0)).xyz;
  return positionGeometry.add(cloth.select(wind,vec3(0)))
}

export function architecture(mesh,src,m,u,id,base,sky){
  if(hasFlag(mesh,src))m.positionNode=flagPosition(live(u.time));
  const n=normalWorldGeometry,V=cameraPosition.sub(positionWorld).normalize(),ray=V.negate().reflect(n);
  const near=!!u.canopyAtlas,distant=!near&&src.vertexShader.includes('vOpening');
  const wall=wallFinish(u,id,n,base,near?'near':distant?'distant':'solid');
  const shadow=distant?outsideShadow(u,n).toVar():undefined;
  const late=distant?lateReflection(u,ray,n,shadow):null;
  const bays=distant?distantBays(u,id,wall.color,n,V,ray,late):
    near?{color:wall.color,glass:float(0),glow:vec3(0)}:solidBays(u,id,wall.color,n,V,ray,sky);
  m.alphaTest=0;m.opacityNode=null;m.maskNode=wall.mask;
  const signs=u.letterMask?.value?inscriptions(m,u,id,base,wall,V,n,near):null;
  m.setupLightingModel=()=>new SurfaceLighting(u,n,(_,shade)=>{
    shade=shade.toVar();
    const c=bays.color;
    const lit=distant?distantLight(u,c,n,shade,bays.glass):
      surfaceLight(u,c,wall.normal,shade,wall.roughness,wall.cavity,wall.gloss)
        .add(wall.shadedGlow(shade).mul(shade.mul(.33).add(.482)));
    let color=wall.litAt.select(litAt(u,c,n,shade),lit),glow=bays.glow;
    if(!distant&&!near)color=mix(color,c,bays.glass.mul(.52));
    if(signs){
      const pane=near?nearWindows(mesh,u,id,base,n,V,shade,sky):farWindows(mesh,u,id,base,n,ray,late);
      color=signs.letter.select(signs.ink,signs.mark.select(litAt(u,signs.relief,n,shade),pane.enabled.select(pane.color,color)));
      glow=pane.enabled.select(pane.glow,glow)
    }
    return fogged(u,color,n,glow).mul(wall.postTint)
  },shadow);
  return vec3(1)
}
