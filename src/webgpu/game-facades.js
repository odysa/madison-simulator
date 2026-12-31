// Campus glazing uses the existing material IDs, opening attributes, and
// glyph atlas. All paint below uses the same display-space RGB as mesh.js.
import {counters,displays,plates} from '../shop-windows.js';
import {CustomBlending} from 'three/webgpu';
import {attribute,cameraPosition,dFdx,dFdy,float,fwidth,mix,normalWorldGeometry,
  positionWorld,texture,uniform,uv,vec2,vec3,vec4} from 'three/tsl';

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
  const sun=uniform(u.sun.value).onRenderUpdate(()=>u.sun.value);
  const glint=sun.add(eye).normalize().dot(n).add(.31).clamp(0,1);
  const ink=base.mul(glint.mul(.189).add(.761)).mul(sign.a.mul(.089).add(.911));
  return letter.select(ink,mark.select(base.mul(sign.r.mul(.98).add(.196)),paint))
}

// Project the original two texture slots onto the marked tenant panes.
// visitWindows swaps the active image when the player changes districts.
function shopInterior(room,u,id,n,eye){
  if(!u.bayMap||!u.sideMap)return room;
  const live=slot=>uniform(slot.value).onRenderUpdate(()=>slot.value);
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

function panes(mesh,u,id,base,paint,n,eye,ray,sky){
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
  let pane;
  if(u.canopyAtlas){
    const inside=shopInterior(mix(vec3(.077,.088,.088),vec3(.155,.138,.111),seed),u,id,n,eye);
    const room=mix(inside,cloth(seed),amount.mul(.96));
    const grazing=n.dot(eye).abs().clamp(0,1).oneMinus().pow(4);
    const fresnel=mix(seed.mul(.041).add(.115),float(.793),grazing);
    const outdoor=mix(vec3(.328,.352,.253),sky(u,ray).max(.0001).pow(1/2.2),ray.y.smoothstep(.006,.172));
    const mirror=outdoor.mul(vec3(.823,.916,.952));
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
  const pond=mix(base,sky(u,ray).max(.0001).pow(1/2.2),eye.y.abs().oneMinus().pow(3).mul(.462).add(.093));
  return id.equal(-56).select(pond,id.equal(-1).select(pane,glass.select(mix(pane,frame,bar.mul(.973)),paint)))
}

export function architecture(mesh,m,u,id,base,tinted,sky){
  const n=normalWorldGeometry,eye=cameraPosition.sub(positionWorld).normalize(),ray=eye.negate().reflect(n);
  const strip=id.equal(-53),far=strip.or(id.equal(-51)).or(id.equal(-52));
  const w=fwidth(uv()).max(.0001),c=uv().fract().sub(vec2(.5,.52)).abs();
  const half=vec2(strip.select(float(.6),float(.245)),.26);
  const k=mix(half.sub(c).div(w).add(.5).clamp(0,1),vec2(strip.select(float(1),float(.49)),.52),w.smoothstep(.4,1));
  const bay=mix(vec3(.181,.174,.145),vec3(.216,.303,.349),ray.y.smoothstep(.018,.242)).mul(hash12(uv().floor()).mul(.16).add(.74));
  let paint=far.select(mix(base,bay,k.x.mul(k.y)),tinted);
  paint=panes(mesh,u,id,base,paint,n,eye,ray,sky);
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
