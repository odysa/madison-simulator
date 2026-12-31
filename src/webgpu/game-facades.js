// Campus glazing uses the existing material IDs, opening attributes, and
// glyph atlas. All paint below uses the same display-space RGB as mesh.js.
import {counters,displays,plates} from '../shop-windows.js';
import {facadeFinish} from './game-masonry.js';
import {reflectionMap} from '../landmark-reflections.js';
import {CustomBlending,DataTexture,LinearFilter} from 'three/webgpu';
import {attribute,cameraPosition,dFdx,dFdy,float,fwidth,mix,normalWorldGeometry,
  positionWorld,sampler,texture,uniform,uv,vec2,vec3,vec4,wgslFn} from 'three/tsl';

const live=slot=>uniform(slot.value).onRenderUpdate(()=>slot.value);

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
function inscriptions(m,u,id,base,paint,eye,n){
  const letter=id.equal(-12),mark=id.lessThanEqual(-16).and(id.greaterThanEqual(-29)).and(id.notEqual(-26));
  const cell=id.lessThanEqual(-27).select(vec2(id.negate().sub(23),0),
    id.lessThanEqual(-22).select(vec2(id.negate().sub(22),0),vec2(id.negate().sub(14),1)));
  const unit=vec2(.125,.2),atlas=cell.add(uv().fract().mul(.966)).add(.017).mul(unit);
  const span=fwidth(uv()).mul(vec2(8,5)),pixel=span.x.max(span.y);
  const scale=letter.select(vec2(float(.71).div(pixel.mul(3).max(1))),unit);
  const sign=texture(u.letterMask.value,letter.select(uv(),atlas)).grad(dFdx(uv()).mul(scale),dFdy(uv()).mul(scale));
  const coverage=sign.a.sub(.025).mul(1.58).clamp(0,1).mul(pixel.smoothstep(.39,.86).oneMinus());
  const alpha=m.opacityNode;
  m.maskNode=letter.select(coverage.greaterThanEqual(.01),mark.select(sign.a.greaterThanEqual(.285),alpha.greaterThanEqual(.4)));
  m.opacityNode=letter.select(coverage,float(1));
  m.blending=CustomBlending;
  m.alphaTest=0;
  const sun=live(u.sun);
  const glint=sun.add(eye).normalize().dot(n).add(.31).clamp(0,1);
  const ink=base.mul(glint.mul(.189).add(.761)).mul(sign.a.mul(.089).add(.911));
  // GLSL returns the already-lit ink directly. Route that radiance through
  // the emissive channel so sunlight and the wall's shadow cannot relight it.
  m.emissiveNode=letter.select(ink.mul(climateTone(u)).max(0).pow(2.2),m.emissiveNode);
  return letter.select(vec3(0),mark.select(base.mul(sign.r.mul(.98).add(.196)),paint))
}

// Project the original two texture slots onto the marked tenant panes.
// visitWindows swaps the active image when the player changes districts.
function shopInterior(room,u,id,n,eye){
  if(!u.bayMap||!u.sideMap)return room;
  const k=attribute('tile','float').sub(id).mul(16).round();
  const bay=live(u.bayPlate),bakery=live(u.bakery);
  const side=name=>name==='cookies'||name==='tavern';
  let plane=vec4(0,0,0,1),enabled=float(0),useSide=float(0);
  for(const [entries,sign] of [[counters,1],[displays,-1]]){
    entries.forEach(([,name,x,z,y,depth],i)=>{
      const match=k.equal(sign*(i+1));
      const selected=side(name)?bakery.equal(name==='cookies'?1:0):bay.equal(plates[name]);
      plane=match.select(vec4(x,y,z,depth),plane);
      enabled=match.and(selected).select(live(u[name+'Ready']),enabled);
      if(side(name))useSide=match.select(float(1),useSide)
    })
  }
  const axis=vec2(n.z,n.x.negate()),facing=n.dot(eye).abs(),distance=cameraPosition.sub(positionWorld).length();
  const pos=vec2(positionWorld.xz.sub(plane.xz).dot(axis),positionWorld.y.sub(plane.y));
  const service=k.greaterThan(0),shirts=k.equal(-3),cookies=k.equal(-2),bar=useSide.greaterThan(.5);
  const slope=vec2(eye.xz.dot(axis),eye.y).negate().div(facing.max(service.select(float(.142),float(.153))));
  const hit=pos.add(slope.mul(plane.w));
  const index=pos.x.add(4.3).div(8.6).floor();
  const rack=hit.x.sub(index.mul(8.6)).mul(index.mul(.09).add(.84)).add(index.mul(1.18));
  const displayX=shirts.select(index.greaterThan(.5).select(rack.negate(),rack),hit.x.mul(cookies.select(float(.988),float(.782))));
  const st=vec2(service.select(hit.x,displayX),hit.y).div(vec2(8.5,3.4)).add(vec2(.5,0));
  const plate=slot=>texture(slot.value,st).onRenderUpdate(()=>slot.value).rgb;
  const picture=bar.select(plate(u.sideMap),plate(u.bayMap));
  const display=mix(vec3(.15,.133,.121),mix(picture,vec3(.31,.274,.247),hit.y.smoothstep(3.33,3.42)),hit.y.smoothstep(0,.12));
  const ceiling=hit.y.smoothstep(3.36,3.465),height=float(3.4).sub(pos.y).div(slope.y.max(.002));
  const grid=vec2(pos.x.add(height.mul(slope.x)),height).div(vec2(1.47,1.75));
  const lamp=grid.fract().sub(.5).length().smoothstep(.042,.092).oneMinus().mul(ceiling);
  const paint=bar.select(vec3(.209,.129,.076),vec3(.328,.297,.256)).add(vec3(.86,.714,.468).mul(lamp));
  const wall=mix(vec3(.124,.103,.098),mix(picture,paint,ceiling),hit.y.smoothstep(-.05,.046));
  const front=pos.add(slope.mul(bar.select(float(2.44),float(2.98))));
  const timber=front.x.mul(2.271).fract().greaterThanEqual(.94).select(vec3(.086,.056,.041),vec3(.178,.088,.052));
  const counter=mix(vec3(.388,.246,.139),timber,front.y.sub(1.03).abs().smoothstep(.008,.058));
  const interior=mix(counter,wall,front.y.smoothstep(1.04,1.081)).mul(bar.select(float(.834),float(.761)));
  const goods=display.mul(shirts.select(float(.92),cookies.select(float(.906),float(.849))));
  const fade=service.select(distance.smoothstep(22,46).oneMinus(),
    distance.smoothstep(24,shirts.select(float(36),float(48))).oneMinus().mul(facing.smoothstep(.08,.32)));
  const detail=live(u.highQuality).lessThan(.5).select(distance.smoothstep(12,36).oneMinus().mul(.52),
    distance.smoothstep(42,91).oneMinus());
  const amount=detail.smoothstep(.147,.654).mul(.887).mul(fade);
  return mix(room,service.select(interior,goods),enabled.greaterThan(.5).select(amount,float(0)))
}

function climateTone(u){
  const weather=live(u.climate);
  const tone=mix(vec3(1),vec3(1.21,1.23,1.25),weather.x);
  return tone.mul(mix(vec3(1),mix(vec3(.5,.515,.585),vec3(.565,.52,.485),weather.x),weather.y))
}
function litRoom(seed){
  const lamps=mix(vec3(.98,.67,.34),vec3(.87,.84,.71),seed.mul(23.7).fract());
  return seed.mul(7.31).fract().greaterThanEqual(.34).select(lamps.mul(seed.mul(3.17).fract().mul(.5).add(.62)),vec3(0))
}

// Match landmark-reflections.js and landmark-surfaces.js. Walk the existing
// six-metre survey grid only on glass, never on the surrounding wall.
// Explicit LOD keeps neighbouring cells from bleeding through atlas mips.
const reflectionHash=wgslFn(`
fn windowHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.103,.0973));
  a+=vec3f(dot(a,a.yzx+vec3f(33.33)));
  return fract((a.x+a.y)*a.z);
}`);
const projected=wgslFn(`
fn windowProjection(source:vec3f,id:f32,p:vec3f,ray:vec3f,distanceToEye:f32,quality:f32,
  sun:vec3f,key:vec4f,season:vec4f,tone:vec3f,walls:texture_2d<f32>,trees:texture_2d<f32>,
  crowns:texture_2d<f32>,crownSampler:sampler)->vec3f{
  if(!(id==-1.||id==-13.||id==-14.||id==-26.||id==-56.)){return source;}
  let detail=select(1.-smoothstep(42.,91.,distanceToEye),.52*(1.-smoothstep(12.,36.,distanceToEye)),quality<.5);
  if(detail<=.08||ray.y>=.9||ray.y<=-.53){return source;}
  let origin=vec2f(${reflectionMap.ox}.,${reflectionMap.oz}.);
  let pitch=${reflectionMap.S}.;
  let extent=vec2i(textureDimensions(walls));
  let horizontal=normalize(ray.xz+vec2f(.0001));
  let late=(1.-smoothstep(.275637,.601815,sun.y))*(1.-key.z);
  var outdoor=source;
  if(detail>.21&&ray.y<.867&&ray.y>-.412){
    let slope=ray.y/max(.1,length(ray.xz));
    for(var i=0;i<10;i++){
      if(i>=6&&detail<.42){break;}
      let along=6.4+f32(i)*6.9;
      let cell=vec2i(floor((p.xz+along*horizontal-origin)/pitch));
      if(any(cell<vec2i(0))||any(cell>=extent)){break;}
      let data=floor(textureLoad(walls,cell,0)*255.+.5);
      if(data.a<.5){continue;}
      let turn=data.r*.0245436926;
      let normal=vec2f(cos(turn),sin(turn));
      let forward=dot(normal,horizontal);
      if(abs(forward)<.179){continue;}
      let plane=(vec2f(cell)+.5)*pitch+origin+normal*(data.g-128.)*.05;
      let dist=dot(normal,plane-p.xz)/forward;
      if(abs(dist-along)>6.1||dist<3.2){continue;}
      let y=p.y+slope*dist;
      let bottom=floor(data.b*.5)*.5;
      let top=data.a*.5;
      if(y<bottom-.546||y>top+.151){continue;}
      let u=dot(p.xz+dist*horizontal,vec2f(normal.y,-normal.x));
      let uv=vec2f(u*.342,(y-bottom)*.259);
      let pane=1.-smoothstep(vec2f(.155,.249),vec2f(.204,.311),abs(fract(uv)-.5));
      let sunward=dot(normal*sign(-forward),sun.xz);
      var stone=mix(vec3f(.62,.515,.394),vec3f(.457,.226,.153),data.b%2.);
      stone*=.616+max(0.,sunward)*.39;
      if(late>.01){stone*=mix(vec3f(.916,.927,.962),vec3f(1.184,.982,.819),saturate(sunward));}
      stone*=.826+.096*cos(y*14.)+.058*cos(y*6.58);
      let dark=mix(vec3f(.099,.118,.125),vec3f(.188,.243,.309),windowHash(floor(uv)));
      var face=mix(stone,dark,pane.x*pane.y);
      if(abs(top-y-.27)<.16){face*=1.186;}
      outdoor=mix(outdoor,face,.86*smoothstep(.13,.39,abs(forward))*(1.-.0056*dist));
      break;
    }
  }
  let depths=array<f32,4>(26.,14.,7.,2.6);
  for(var i=0;i<4;i++){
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
  return outdoor;
}`,[reflectionHash]);

// The atlas may still be streaming when architecture is translated.
let placeholder;
function shopReflection(color,u,id,ray){
  if(!u.wallGrid?.value||!u.treeGrid?.value)return color;
  if(!u.canopyAtlas.value&&!placeholder){
    placeholder=new DataTexture(new Uint8Array(4),1,1);
    placeholder.minFilter=placeholder.magFilter=LinearFilter;
    placeholder.needsUpdate=true
  }
  const atlas=texture(u.canopyAtlas.value??placeholder).onRenderUpdate(()=>u.canopyAtlas.value??placeholder);
  atlas.mergeable=false;
  return projected(color,id,positionWorld,ray,cameraPosition.sub(positionWorld).length(),live(u.highQuality),
    live(u.sun),live(u.keyLight),live(u.foliageYear),climateTone(u),texture(u.wallGrid.value),texture(u.treeGrid.value),
    atlas,sampler(atlas))
}

function panes(mesh,m,u,id,base,paint,n,eye,ray,sky){
  const open=mesh.geometry.attributes.opening?attribute('opening','vec4'):vec4(0);
  const registered=open.w.greaterThan(.002),seed=registered.select(open.z,float(.451));
  const local=uv().fract(),d=local.min(local.oneMinus());
  const pixel=fwidth(uv()).mul(.44).clamp(.0001,.123);
  const width=id.equal(-15).select(float(.048),id.equal(-13).select(float(.032),float(.025)));
  const edge=d.smoothstep(width.sub(pixel).max(0),width.add(pixel)).oneMinus();
  const diag=vec2(uv().x.add(uv().y),uv().x.sub(uv().y)).add(.5).fract().sub(.5).abs();
  const lead=diag.x.min(diag.y).smoothstep(.007,pixel.x.max(pixel.y).mul(1.273).add(.034)).oneMinus();
  const bar=edge.x.max(edge.y).max(id.equal(-26).select(lead,float(0)));
  const frame=id.equal(-15).select(vec3(.719,.722,.661),id.equal(-13).select(vec3(.788,.769,.676),vec3(.165,.198,.177)));
  const blind=blindMask(seed,open.y.oneMinus(),fwidth(open.y).max(.004));
  const amount=id.equal(-13).and(registered).select(blind,float(0));
  let pane,glow=litRoom(seed).mul(.55);
  const environment=sky(u,ray).max(.0001).pow(1/2.2);
  if(u.canopyAtlas){
    const back=mix(vec3(.077,.088,.088),vec3(.155,.138,.111),seed)
      .mul(open.y.oneMinus().smoothstep(.012,.31).mul(.185).add(.834));
    const inside=shopInterior(back,u,id,n,eye);
    const room=mix(inside,cloth(seed),amount.mul(.96));
    const grazing=n.dot(eye).abs().clamp(0,1).oneMinus().pow(4);
    const fresnel=mix(seed.mul(.041).add(.115),float(.793),grazing);
    const lake=positionWorld.z.lessThan(101).and(positionWorld.x.greaterThan(-212))
      .and(positionWorld.x.lessThan(149)).and(ray.z.lessThan(-.42));
    const shore=lake.select(vec3(.226,.449,.571),vec3(.328,.352,.253));
    const ground=mix(shore,vec3(.485,.435,.371),ray.y.negate().smoothstep(.038,lake.select(float(.114),float(.317))));
    const outdoor=mix(ground,environment,ray.y.smoothstep(.006,lake.select(float(.043),float(.172))));
    glow=litRoom(seed).mul(room.dot(vec3(.4,.5,.1)).mul(1.7).add(.32)).mul(amount.mul(.35).oneMinus());
    const reflected=shopReflection(outdoor,u,id,ray);
    const late=live(u.sun).y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus());
    const mirror=reflected.mul(mix(vec3(.823,.916,.952),vec3(.886,.909,.937),late));
    pane=mix(room.mul(room),mirror.mul(mirror),fresnel).sqrt()
  }else{
    pane=mix(vec3(.159,.167,.157),vec3(.214,.266,.311),ray.y.smoothstep(-.034,.186)).mul(seed.mul(.381).add(.786));
    pane=mix(pane,cloth(seed),amount.mul(.864))
  }
  const gap=open.xy.min(open.xy.oneMinus());
  const seal=gap.x.min(gap.y).smoothstep(0,.116).mul(.242).add(.758);
  pane=pane.mul(base).mul(registered.select(seal,float(1)));
  pane=id.equal(-15).select(vec3(.486,.562,.521),pane);
  const glass=id.equal(-26).or(id.lessThanEqual(-13).and(id.greaterThanEqual(-15)));
  const pond=mix(base,environment,eye.y.abs().clamp(0,1).oneMinus().pow(3).mul(.462).add(.093));
  // Only the joinery receives the exterior direct light. The pane already
  // contains reflected sky and transmitted room radiance. Re-lighting the
  // entire composite with MeshStandard made shaded shopfronts nearly black.
  const trim=glass.select(bar.mul(.973),float(0));
  const visible=id.equal(-1).or(glass);
  const lit=pane.mul(climateTone(u)).add(glow.mul(live(u.climate).y));
  const light=lit.max(0).pow(2.2).mul(trim.oneMinus());
  m.emissiveNode=visible.select(light,id.equal(-56).select(pond.max(0).pow(2.2),vec3(0)));
  const painted=frame.mul(trim.pow(1/2.2));
  return visible.select(painted,id.equal(-56).select(vec3(0),paint))
}

export function architecture(mesh,m,u,id,base,tinted,sky){
  const n=normalWorldGeometry,eye=cameraPosition.sub(positionWorld).normalize(),ray=eye.negate().reflect(n);
  const strip=id.equal(-53),far=strip.or(id.equal(-51)).or(id.equal(-52));
  const w=fwidth(uv()).max(.0001),c=uv().fract().sub(vec2(.5,.52)).abs();
  const half=vec2(strip.select(float(.6),float(.245)),.26);
  const k=mix(half.sub(c).div(w).add(.5).clamp(0,1),vec2(strip.select(float(1),float(.49)),.52),w.smoothstep(.4,1));
  const bay=mix(vec3(.181,.174,.145),vec3(.216,.303,.349),ray.y.smoothstep(.018,.242)).mul(hash12(uv().floor()).mul(.16).add(.74));
  const finish=facadeFinish(u,id,n,base,tinted,hash12);
  let paint=far.select(mix(finish,bay,k.x.mul(k.y)),finish);
  paint=panes(mesh,m,u,id,base,paint,n,eye,ray,sky);
  return inscriptions(m,u,id,base,paint,eye,n)
}

// The mid-distance material resolves the actual sash tile into iron or
// timber dividers rather than reusing an average window colour at all LODs.
export function sash(win,n){
  const cell=uv().fract(),width=fwidth(uv()).clamp(.0001,2);
  const seed=hash12(uv().floor().add(n.xz.mul(73).floor()).add(n.dot(positionWorld).mul(.46).floor()));
  const eye=cameraPosition.sub(positionWorld).normalize(),ray=eye.negate().reflect(n);
  const row=hash12(vec2(uv().y.floor().add(19),n.z.mul(124).floor()));
  const reflected=mix(vec3(.133,.168,.154),vec3(.482,.575,.64),ray.y.add(row.mul(.026)).smoothstep(-.06,.18));
  const blind=blindMask(seed,float(.864).sub(cell.y).mul(1.52),width.y);
  const room=mix(mix(vec3(.112,.143,.156),vec3(.228,.242,.243),seed),cloth(seed),blind.mul(.874));
  const grazing=eye.dot(n).abs().clamp(0,1).oneMinus().pow(3);
  const pane=mix(room,reflected,grazing.mul(.32).add(.19).add(row.mul(.15))).mul(cell.y.smoothstep(.54,.97).mul(.218).oneMinus());
  const x=cell.x.sub(.5).abs().smoothstep(.003,width.x.mul(.38).add(.019));
  const y=cell.y.sub(.673).abs().smoothstep(.002,width.y.mul(.5).add(.015));
  const bars=mix(pane,vec3(.502,.519,.497),x.min(y).oneMinus().mul(.848));
  const mask=win.g.smoothstep(.38,.64).oneMinus();
  const resolved=width.x.max(width.y).smoothstep(.063,.242).oneMinus();
  const tint=mix(win.rgb.mul(seed.mul(.31).add(.82)),vec3(.31,.365,.393),mask.mul(.174));
  return mix(tint,bars,resolved.mul(mask).mul(.782))
}
