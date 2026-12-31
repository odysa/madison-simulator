import {granite,treeWell,planter} from './game-quay.js';
import {daylight} from './campus-daylight.js';
import {sky,water,horizon} from './game-lake.js';
import {lawnProfile,leafSurface} from './campus-vegetation.js';
import {architecture,sash} from './game-facades.js';
// Adapt the runtime's shared light uniforms and surveyed geometry directly.
// Keep the GLSL materials alive as owners of simulation state and textures.
import {minigameMaterial} from './minigames.js';
import {indoorMaterial} from './indoor-materials.js';
import * as T from 'three/webgpu';
import {attribute,atan,cameraFar,cameraPosition,cameraViewMatrix,dFdx,dFdy,float,fwidth,mix,normalWorldGeometry,
  positionGeometry,positionLocal,positionWorld,textureLoad,texture,uniform,uniformArray,uv,varying,vec2,vec3,vec4} from 'three/tsl';

const live=wrapper=>uniform(wrapper.value).onRenderUpdate(()=>wrapper.value);
const linear=rgb=>rgb.max(0).pow(2.2);
const world=positionWorld.xz;

// One RGBA array lookup supplies the tangent normal, roughness and
// occlusion. Derive the tangent frame in world metres, as in surface.js.
function relief(m,u,id,st,strength){
  if(!m.isMeshStandardNodeMaterial||!u.reliefMap?.value?.isDataArrayTexture)return;
  const n=normalWorldGeometry,scan=texture(u.reliefMap.value,st).depth(id.clamp(0,23).toInt());
  const dx=dFdx(positionWorld),dy=dFdy(positionWorld),sx=dFdx(st),sy=dFdy(st);
  const sign=sx.x.mul(sy.y).sub(sx.y.mul(sy.x)).sign();
  const basis=v=>{
    const ortho=v.sub(n.mul(v.dot(n)));
    return ortho.mul(sign).div(ortho.dot(ortho).max(1e-17).sqrt())
  };
  const tangent=basis(dx.mul(sy.y).sub(dy.mul(sx.y)));
  const bitangent=basis(dy.mul(sx.x).sub(dx.mul(sy.x)));
  const xy=scan.rg.mul(2).sub(1);
  const z=xy.dot(xy).oneMinus().max(.157).sqrt();
  const amount=positionWorld.sub(cameraPosition).length().smoothstep(13,84).oneMinus().mul(strength);
  const bump=tangent.mul(xy.x).add(bitangent.mul(xy.y)).mul(amount);
  m.normalNode=n.mul(z).add(bump).normalize().transformDirection(cameraViewMatrix);
  m.roughnessNode=mix(float(.82),scan.b,strength.min(1));
  m.aoNode=mix(float(1),scan.a.mul(.6).add(.4),strength.min(1))
}

function terrain(m,u,defines){
  const p=world;
  let mask=texture(u.groundMap.value,uv());
  if(defines?.TEMIN&&u.shoulders?.value){
    // Match ground.js's surveyed Temin trail, including paved crossings.
    const field=texture(u.shoulders.value,p.sub(live(u.tileOrigin)).mul(4).add(2).div(516)).r;
    const detail=texture(u.palette.value,p.mul(.026)).depth(31).rgb.sub(.5);
    const patch=texture(u.palette.value,p.mul(.319).add(detail.xy.mul(.071))).depth(31).g.sub(.5);
    const crumbs=texture(u.palette.value,p.div(.941).add(detail.yx.mul(.018))).depth(37).b.sub(.53);
    const wind=p.x.mul(.62).sub(p.y.mul(.966)).sin().mul(.221)
      .add(p.y.mul(.821).add(p.x.mul(1.492)).sin().mul(.18));
    const brink=field.oneMinus().mul(4.46).sub(2.1).add(wind.mul(.413)).add(detail.r.mul(.748))
      .add(patch.mul(.632)).add(crumbs.mul(.368));
    const crossing=mask.r.add(mask.g.mul(.77)).smoothstep(.54,.93).mul(mask.b.oneMinus())
      .mul(brink.smoothstep(-1.07,.85)).oneMinus();
    mask=vec4(mix(mask.rgb,vec3(0,0,1),brink.smoothstep(-.174,.368).oneMinus().mul(crossing)),mask.a)
  }
  const layer=(id,scale)=>texture(u.palette.value,p.div(scale)).depth(id).rgb;
  let grass=mix(layer(1,2.863),layer(36,2.27),.48);
  if(u.grassMap?.value){
    // Same growth and thatch fields and coordinate scales as grass-field.js.
    const a=p.dot(vec2(.019078,-.011358)),b=p.dot(vec2(.011358,.019078));
    const growth=texture(u.grassMap.value,vec2(a,b)).sub(.5);
    const fine=vec2(p.dot(vec2(.147231,.085612)),p.dot(vec2(-.085612,.147231)));
    const fescue=texture(u.grassMap.value,fine.add(growth.rg.mul(.107))).sub(.5);
    const laid=p.add(layer(31,1/.026).yx.sub(.5).mul(.137)).add(growth.rg.mul(.174)).add(fescue.rg.mul(.023));
    const stems=vec2(laid.dot(vec2(.833,-.553)),laid.dot(vec2(.553,.833)));
    const short=texture(u.palette.value,stems.div(2.27)).depth(36).rgb.sub(vec3(.322,.379,.1));
    const lawn=short.mul(.671).add(layer(1,2.863).sub(vec3(.514,.529,.238)).mul(.43));
    const stress=growth.rgb.dot(vec3(.765,.478,.227)).add(fescue.r.mul(.413)).add(positionWorld.y.smoothstep(2,14).mul(.052)).sub(.039);
    const straw=growth.g.mul(.134).add(fescue.g.mul(.497)).add(fescue.b.mul(.911));
    const faded=stress.smoothstep(-.165,.374).mul(.639).add(straw.smoothstep(.013,.29).mul(.27)).add(.091);
    const tone=mix(vec3(.248,.418,.162),vec3(.477,.48,.293),faded);
    grass=lawnProfile(tone.add(lawn).max(.023),p,mask,growth,fescue,faded,u.grassMap.value)
  }
  const concrete=mix(layer(2,4.31),layer(37,1.94),.81).mul(vec3(1.027,1.032,1.064));
  const road=mix(layer(3,3.62),layer(45,1.93),.471).mul(vec3(.954,.966,.981));
  const forest=layer(38,1.75).mul(vec3(.87,.899,.864));
  const dry=mix(mix(grass,concrete,mask.r),mix(road,vec3(.928,.902,.83),mask.r),mask.g);
  const dirt=mix(mix(layer(5,2.489),layer(4,1.8),mask.r),mix(forest,vec3(.98,.69,.23),mask.r),mask.g);
  const trail=mask.b.greaterThan(.47),drive=mask.g.greaterThan(.47),hard=mask.r.greaterThan(.47);
  const id=trail.select(hard.select(float(4),drive.select(float(6),float(5))),
    drive.select(float(3),hard.select(float(0),float(1))));
  const scale=trail.select(hard.select(float(1.8),drive.select(float(1.75),float(2.489))),
    drive.select(float(3.62),hard.select(float(1.94),float(2.863))));
  relief(m,u,id,p.div(scale),trail.select(float(.773),hard.select(float(.814),drive.select(float(1.22),float(1.23)))));
  const gloss=trail.select(float(.32),drive.select(float(.8),hard.select(float(.52),float(.087))));
  daylight(m,u,gloss,mask);
  if(defines?.GROUND_CLIP!==undefined){
    const end=p.x.greaterThan(64).select(float(10.22),float(40));
    const cut=p.x.greaterThanEqual(-24).and(p.x.lessThanEqual(144))
      .and(p.y.greaterThanEqual(-20)).and(p.y.lessThan(end));
    m.maskNode=cut.or(positionWorld.y.lessThan(.001)).not()
  }
  return mix(dry,dirt,mask.b)
}

function crowns(m,u){
  const p=positionGeometry,delta=cameraPosition.xz.sub(p.xz);
  const front=delta.div(delta.length().max(.0001)),right=vec2(front.y,front.x.negate());
  const shape=attribute('normal','vec3'),tint=attribute('tint','vec4');
  const offset=right.mul(shape.x).mul(uv().x.mul(2).sub(1));
  m.positionNode=p.add(vec3(offset.x,0,offset.y));
  const angle=atan(front.x,front.y).add(tint.a.mul(255/127).sub(1).mul(.42));
  const view=varying(vec3(angle.mul(4/Math.PI).add(8),shape.y.mod(2).mul(8),shape.y.mul(.5).floor()));
  const local=uv().clamp(vec2(.009,.005),vec2(.991,.995));
  const sample=i=>{
    const cell=vec2(view.y.add(view.x.floor().add(i).mod(8)),view.z.negate().add(7));
    return texture(u.crowns.value,cell.add(local).mul(vec2(1/16,1/8)))
  };
  const tree=mix(sample(0),sample(1),view.x.fract().smoothstep(0,1));
  m.opacityNode=tree.a;m.alphaTest=.39;
  return linear(tree.rgb.div(tree.a.max(.089)).mul(tint.rgb).mul(255/192))
}

// Preserve the characteristic stamped Terrace chairs and expanded mesh.
// Same signed distances and aperture counts as stamp.js.
function stamp(id){
  const q=uv().sub(.5),r=q.length();
  const net=vec2(q.x.add(q.y),q.x.sub(q.y)).mul(34).fract().sub(.5).abs();
  const footprint=dFdx(uv()).length().max(dFdy(uv()).length());
  const gap=net.x.max(net.y).sub(.357).add(footprint.smoothstep(.0032,.0088).mul(.373));
  const wire=r.greaterThan(.454).select(float(1),gap).min(float(.5).sub(r));
  const small=id.greaterThan(30.5),count=small.select(float(16),float(22));
  const rays=atan(q.y,q.x.add(.000001)).mul(.15915494).mul(count);
  const d=rays.add(.5).fract().sub(.5).abs().mul(6.28318531).div(count).mul(r);
  const lo=small.select(float(.164),float(.151)),hi=small.select(float(.427),float(.463));
  const t=r.sub(lo).div(hi.sub(lo)).clamp(0,1);
  const cut=t.mul(.009).add(.016).mul(t.mul(4).mul(t.oneMinus()).max(0).pow(.708));
  const mask=d.sub(cut).max(lo.sub(r)).max(r.sub(hi));
  return id.greaterThan(31.5).select(wire,float(.499).sub(r).min(r.sub(.006)).min(mask))
}

// Match the two triangles used by the surveyed lawn elevation texture.
function sod(u,p){
  const t=p.sub(live(u.sodCorner)).mul(.5),f=t.fract();
  const h=textureLoad(u.sodHeights.value,t.floor().toInt());
  const a=float(1).sub(f.x).sub(f.y);
  return a.greaterThanEqual(0).select(vec3(a,f).dot(h.xyz),vec3(f.yx.oneMinus(),a.negate()).dot(h.yzw))
}
function litter(m,u,shadow){
  const root=attribute('leafOrigin','vec4'),form=attribute('form','vec4');
  const axis=attribute('axis','vec4'),tint=attribute('leafColor','vec4');
  const q=positionGeometry.xy,len=root.w,right=form.xy,along=vec2(right.y.negate(),right.x);
  const offset=right.mul(q.x.mul(form.w)).add(along.mul(q.y)).mul(len.mul(.5));
  const p=root.xz.add(offset),base=root.y.add(offset.dot(axis.xy)),ground=sod(u,p);
  const inside=p.sub(live(u.sodCorner).add(24)).abs();
  const shore=p.x.greaterThan(-24).and(p.x.lessThan(144)).and(p.y.lessThan(40)).and(p.y.greaterThan(-20));
  const y=inside.x.max(inside.y).lessThan(23.97).and(shore.not()).and(ground.sub(base).abs().lessThan(.058)).select(ground,base);
  const rise=axis.w.mul(q.x.abs()).add(.018).add(q.y.mul(q.y).mul(.058)).mul(len);
  m.positionNode=vec3(p.x,y.add(shadow?float(.00118):rise),p.y);
  const leaf=texture(u.palette.value,q.mul(.5).add(.5)).depth(form.z.round().toInt());
  m.maskNode=axis.z.mul(7.137).fract().greaterThanEqual(live(u.foliageYear).w);
  m.opacityNode=leaf.a;m.alphaTest=shadow?.1:.4;
  if(shadow)return vec3(1).sub(leaf.a.mul(.35));
  const phase=axis.z,tilt=phase.sin().mul(.45),twist=phase.mul(2.683).cos().mul(.37);
  const distance=cameraPosition.sub(root.xyz).length(),fine=distance.smoothstep(2.76,5.12).oneMinus();
  const grad=q.x.mul(fine.mul(.57).add(1.41)).add(tilt).add(twist.mul(q.y)).mul(axis.w).mul(2).div(form.w);
  const slope=axis.w.mul(q.x).mul(twist).add(q.y.mul(.132)).add(.03).mul(2);
  const g=axis.xy.add(right.mul(grad)).add(along.mul(slope));
  m.normalNode=vec3(g.x.negate(),1,g.y.negate()).normalize().transformDirection(cameraViewMatrix);
  const age=tint.w.fract(),albedo=leaf.rgb.div(leaf.a.max(.167)).mul(tint.rgb);
  const dry=vec3(1.113,.787,.492).mul(albedo.dot(vec3(.314,.584,.102)));
  m.roughnessNode=age.mul(.237).add(.49);
  m.aoNode=rise.smoothstep(.0009,.021).mul(.11).add(.89);
  daylight(m,u,float(.36).sub(age.mul(.153)));
  return mix(albedo,dry,age.mul(.344))
}
function turf(m,u){
  const id=attribute('tile','float'),strip=id.greaterThan(.5);
  const p=positionLocal,delta=p.sub(cameraPosition).length();
  const reach=live(u.highQuality).mul(1.54).add(6.27).add(strip.select(float(1.17),float(0)));
  const life=delta.smoothstep(reach.mul(.393),reach).oneMinus();
  const phase=live(u.time).mul(1.78).add(p.x.mul(1.62)).add(p.z.mul(2.28));
  const air=phase.sin().add(phase.mul(2.613).sin().mul(.36));
  const growth=life.mul(live(u.climate).z.smoothstep(.25,.8).mul(.93).oneMinus());
  const point=p.xz.add(vec2(.009,.004).mul(air).mul(uv().y.pow(2)).mul(growth));
  const ground=sod(u,point);
  const foot=strip.select(float(-.026),float(-.012));
  const height=foot.add(positionGeometry.y.sub(foot).mul(growth).mul(ground.smoothstep(.21,.59)));
  m.positionNode=vec3(point.x,ground.add(height),point.y);
  const sample=texture(u.tufts.value,vec2(uv().x,uv().y.mul(.887).add(4.054).sub(id).mul(.25)));
  m.maskNode=varying(life).greaterThan(.063).and(strip.not().or(varying(height).greaterThanEqual(-.003).and(sample.a.greaterThanEqual(varying(life).mul(.061).add(.533)))));
  const fiber=mix(vec3(.366,.468,.193),sample.rgb.div(sample.a.max(.1)),sample.a.smoothstep(.288,.741));
  const tip=uv().y.smoothstep(.139,.888);
  const bright=mix(float(1.184),tip.mul(.114).add(1.02).mul(1.105),varying(life));
  const n=normalWorldGeometry.xz.mul(varying(life).mul(.57));
  m.normalNode=vec3(n.x,1,n.y).normalize().transformDirection(cameraViewMatrix);
  daylight(m,u,float(0));
  let color=attribute('tint','vec3').mul(strip.select(fiber,vec3(1)));
  if(u.foliageYear){
    const year=live(u.foliageYear),value=color.dot(vec3(.33,.56,.11));
    const lush=mix(vec3(.62,1.12,.36),vec3(.7,1.19,.37),year.z).mul(value);
    color=mix(mix(color,lush,year.y.mul(.62)),vec3(1.12,1,.7).mul(value),year.x.mul(.85))
  }
  return mix(color,vec3(.86,.89,.93),live(u.climate).z.smoothstep(.35,.85)).mul(bright)
}

function surface(mesh,src,m){
  const attrs=mesh.geometry.attributes,u=src.uniforms;
  let base=attrs.tint?attribute('tint','vec3'):attrs.color?attribute('color','vec3'):vec3(.74);
  if(attrs.lever&&u.dressed){
    const id=attribute('tile','float');
    m.maskNode=id.notEqual(10).or(live(u.dressed).lessThan(.5));
    return base
  }
  if(mesh.name==='Terrace table and foot contacts'){
    const p=uv().mul(2).sub(1),a=p.dot(p).oneMinus().max(0);
    m.opacityNode=a.mul(a).mul(attribute('tile','float'));
    return vec3(.077,.042,.017)
  }
  if(attrs.spot&&src.transparent){
    const v=attribute('spot','vec4'),p=v.xy.abs();
    const d=v.z.lessThan(0).select(p.length(),p.sub(.58).max(0).length().add(.58));
    m.opacityNode=d.smoothstep(v.z.abs(),1).oneMinus().mul(v.w);
    return vec3(.029,.027,.033)
  }
  if(attrs.footprint&&src.transparent){
    const size=attribute('footprint','vec4');
    m.opacityNode=uv().abs().sub(size.xy).add(.35).max(0).length().smoothstep(.09,.67).oneMinus().mul(.68).mul(size.w);
    return vec3(.032,.031,.04)
  }
  if((attrs.actor||attrs.who)&&u.bodies?.value){
    const row=attribute(attrs.actor?'actor':'who','float').round().toInt();
    const get=i=>textureLoad(u.bodies.value,vec2(i,row).toInt());
    const gap=i=>{
      const edge=get(i),ab=edge.zw.sub(edge.xy),ap=world.sub(edge.xy);
      return ap.sub(ab.mul(ap.dot(ab).div(ab.dot(ab).max(.000001)).clamp(0,1))).length()
    };
    let d=gap(0).sub(.203).min(gap(1).sub(.109));
    if(attrs.actor)for(let i=2;i<10;i++)d=d.min(gap(i).sub(i===2||i===4?.086:.064));
    else d=d.min(gap(13).sub(.05)).min(gap(14).sub(.05));
    m.opacityNode=d.smoothstep(-.065,.072).oneMinus().mul(.51).mul(get(12).w);
    return vec3(.039,.042,.059)
  }
  if(attrs.seed&&u.falling){
    const seed=attribute('seed','vec4'),snow=live(u.falling).greaterThan(.5),time=live(u.time);
    const wind=snow.select(vec3(.62,seed.w.mul(-.5).sub(1.25),.31),vec3(1.15,seed.w.mul(-1.7).sub(8.6),.52));
    const room=vec3(26,15,26),st=positionGeometry.xy.mul(2);
    const drift=vec3(time.mul(1.3).add(seed.w.mul(41)).sin(),0,time.mul(1.07).add(seed.w.mul(67)).cos());
    const pos=seed.xyz.mul(room).add(wind.mul(time)).add(snow.select(drift.mul(.27),vec3(0)));
    const p=pos.sub(cameraPosition).div(room).fract().sub(.5).mul(room).add(cameraPosition);
    const eye=cameraPosition.sub(p),d=eye.length();
    const axis=snow.select(vec3(0,1,0),wind.normalize()),across=axis.cross(eye).normalize();
    const size=snow.select(vec2(seed.w.mul(.019).add(.017)),vec2(d.mul(.0007).add(.0031),seed.w.mul(.2).add(.3)));
    m.positionNode=p.add(across.mul(st.x.mul(size.x))).add(axis.mul(st.y.mul(size.y)));
    const fade=d.smoothstep(.5,1.6).mul(d.smoothstep(8.5,12.8).oneMinus());
    const shape=snow.select(st.length().smoothstep(.25,1).oneMinus(),st.x.abs().oneMinus().mul(st.y.mul(st.y).oneMinus()));
    m.opacityNode=shape.mul(varying(fade)).mul(snow.select(float(.93),float(.44)));
    m.maskNode=positionWorld.y.greaterThan(0);
    return snow.select(vec3(.8,.82,.85),vec3(.66,.71,.76))
  }
  if(u.trees&&u.palette?.value&&attrs.tile&&attrs.uv)return leafSurface(m,u,base,!!attrs.hinge);
  if(attrs.leafOrigin)return litter(m,u,!!src.defines?.LEAF_CONTACT);
  if(u.tufts?.value)return turf(m,u);
  if(attrs.blockN){
    const d=positionGeometry.xz.sub(cameraPosition.xz).length();
    const q=live(u.highQuality),limit=q.lessThan(.5).select(float(446),q.lessThan(1.5).select(float(704),float(940)));
    const reveal=d.smoothstep(limit.sub(107),limit);
    const p=positionGeometry;
    m.positionNode=vec3(p.x,mix(float(-3),p.y,reveal),p.z);
    m.maskNode=positionWorld.y.greaterThanEqual(0);
    return mix(base,vec3(.61,.717,.808),positionWorld.sub(cameraPosition).length().mul(.00052).clamp(.18,.92))
  }
  if(u.groundMap?.value)return terrain(m,u,src.defines);
  if(attrs.joint&&u.pose?.value?.length){
    const pose=uniformArray(u.pose.value,'mat4');
    m.positionNode=pose.element(attribute('joint','float').round().toInt()).mul(vec4(positionGeometry,1)).xyz
  }
  if(attrs.jointIds&&attrs.weights&&u.skin?.value?.length){
    const bones=uniformArray(u.skin.value,'mat4'),ids=attribute('jointIds','vec4'),w=attribute('weights','vec4');
    const joint=k=>bones.element(ids[k].toInt()).mul(vec4(positionGeometry,1)).xyz.mul(w[k]);
    m.positionNode=joint('x').add(joint('y')).add(joint('z')).add(joint('w'));
    if(u.wardrobe?.value&&attrs.uv)base=texture(u.wardrobe.value,uv()).rgb
  }
  for(const name of ['board','signs','inscription']){
    if(u[name]?.value?.isTexture&&attrs.uv){
      const decal=texture(u[name].value,uv());
      if(name==='signs'&&attrs.tile){
        const sign=attribute('tile','float').greaterThan(.5);
        m.opacityNode=sign.select(decal.a,float(1));m.alphaTest=.46;
        return base.mul(sign.select(decal.rgb,vec3(1)))
      }
      m.opacityNode=decal.a;m.alphaTest=.4;
      return base.mul(decal.rgb)
    }
  }
  if(mesh.name==='Terrace tree wells and cast iron grates'&&u.palette?.value?.isDataArrayTexture)return treeWell(m,u,base,relief);
  if(!attrs.tile||!attrs.uv||!u.palette?.value?.isDataArrayTexture)return base;
  const tile=attribute('tile','float'),id=tile.round();
  const sample=texture(u.palette.value,uv()).depth(id.clamp(0,75).toInt());
  if(src.fragmentShader.includes('float sunburst(')){
    const leaf=id.greaterThan(47),perforated=id.greaterThan(29).and(leaf.not());
    const rim=stamp(id);
    m.maskNode=perforated.not().or(rim.greaterThanEqual(0));
    m.alphaTest=.42;m.opacityNode=leaf.select(sample.a,float(1));
    const dust=texture(u.palette.value,world.mul(3.56).add(positionWorld.y.mul(vec2(.357,2.88)))).depth(37).r;
    m.roughnessNode=leaf.select(float(.73),dust.mul(.146).add(.367));
    m.aoNode=leaf.select(float(.962),float(.965));
    daylight(m,u,leaf.select(float(.344),float(.743)));
    return base.mul(leaf.select(sample.rgb,vec3(1)))
  }
  if(mesh.name==='Limestone coping and mulched beds')return planter(m,u,id,base,relief,sky);
  if(mesh.name==='Granite seating steps and level promenades')return granite(m,u,id,base,relief);
  const use=id.greaterThan(0).and(id.lessThan(76));
  const alpha=use.select(sample.a,float(1));
  const color=id.greaterThanEqual(48).select(sample.rgb.div(alpha.max(.104)),sample.rgb);
  m.opacityNode=alpha;m.alphaTest=.4;
  if(u.notices?.value){
    const steel=id.equal(-5).or(id.equal(-11)),wood=id.equal(-9),deck=id.equal(-6);
    const st=uv(),edge=st.y.add(.5).fract().sub(.5).abs(),span=fwidth(st.y);
    const groove=edge.smoothstep(.008,span.mul(.737).add(.024)).oneMinus().mul(span.smoothstep(.134,.68).oneMinus());
    const cedar=texture(u.palette.value,st.mul(vec2(1,.082))).depth(44).rgb;
    const grain=texture(u.palette.value,st.mul(vec2(.645,.126))).depth(31).g;
    const plank=wood.select(vec4(cedar.mul(groove.mul(.57).oneMinus()),cedar.g.mul(.25).add(.48)),
      vec4(deck.select(vec3(grain.mul(.125).add(.924).sub(groove.mul(.49))),vec3(1)),.76));
    m.metalnessNode=steel.select(float(.68),float(0));
    m.roughnessNode=steel.select(float(.34),plank.a);
    return base.mul(id.equal(-10).select(texture(u.notices.value,st).rgb,use.select(sample.rgb,plank.rgb)))
  }
  if(u.shoots&&u.time){
    const time=live(u.time),phase=positionLocal.x.mul(.77).add(time.mul(1.51)).add(positionLocal.z.mul(.51));
    const sway=phase.sin().add(positionLocal.z.mul(1.41).add(time.mul(1.89)).cos().mul(.62));
    m.positionNode=positionLocal.add(vec3(sway.mul(.042),phase.mul(1.59).sin().mul(.016),sway.mul(.029)).mul(uv().y));
    m.opacityNode=alpha.mul(id.greaterThan(47).and(id.lessThan(70)).select(live(u.foliageYear).x.oneMinus(),float(1)))
  }
  let tinted=base.mul(use.select(color,vec3(1)));
  if(u.letterMask?.value)tinted=architecture(mesh,m,u,id,base,tinted,sky);
  if(!u.shoots&&mesh.geometry.attributes.normal&&src.vertexShader.includes('vTile=tile;')){
    const facade=id.greaterThanEqual(100),wall=id.sub(100).div(4).floor();
    const n=normalWorldGeometry;
    const planar=vec2(world.dot(vec2(n.z,n.x.negate())),positionWorld.y);
    const st=planar.div(wall.equal(7).select(float(1.04),float(3.3)));
    const layer=facade.select(wall,id);
    const masonry=texture(u.palette.value,st).depth(wall.clamp(0,75).toInt()).rgb;
    const win=texture(u.palette.value,uv()).depth(id.sub(100).mod(4).add(16).toInt());
    const strength=facade.select(win.a.oneMinus(),id.greaterThan(0).and(id.lessThan(16)).select(float(1),float(0)));
    relief(m,u,layer,facade.select(st,uv()),strength.mul(.864));
    daylight(m,u,float(.216));
    return facade.select(mix(masonry.mul(base),src.vertexShader.includes("vOpening")?sash(win,n):win.rgb,win.a),tinted)
  }
  return tinted
}

function translate(mesh,src){
  const room=minigameMaterial(mesh,src)??indoorMaterial(mesh,src);
  if(room)return room;
  const u=src.uniforms,skyOnly=src.vertexShader.includes('p.xyww')&&u.skyDome?.value;
  if(u.woods&&mesh.geometry.attributes.blockN)return horizon(u,src);
  const fallen=mesh.geometry.attributes.leafOrigin&&!src.defines?.LEAF_CONTACT;
  const basic=skyOnly||u.slopes?.value||u.crowns?.value||(!mesh.geometry.attributes.normal&&!fallen);
  const m=basic?new T.MeshBasicNodeMaterial():new T.MeshStandardNodeMaterial({roughness:.82});
  for(const key of ['name','transparent','opacity','side','depthTest','depthWrite','colorWrite',
    'blendSrcAlpha','blendDstAlpha','blendEquationAlpha','premultipliedAlpha','blending','blendSrc','blendDst','blendEquation','polygonOffset','polygonOffsetFactor','polygonOffsetUnits',
    'forceSinglePass','alphaTest','fog'])m[key]=src[key];
  if(m.blending===T.MultiplyBlending)m.premultipliedAlpha=true;
  if(skyOnly){
    m.positionNode=positionGeometry.mul(cameraFar.mul(.8)).add(cameraPosition);
    m.colorNode=sky(u,positionGeometry.normalize());m.fog=false
  }else if(u.slopes?.value&&u.skyDome?.value)m.colorNode=water(u,m);
  else if(u.crowns?.value)m.colorNode=crowns(m,u);
  else m.colorNode=linear(surface(mesh,src,m));
  return m
}

export function gameMaterials(){
  const cache=new WeakMap(),prepared=new WeakSet(),signatures=new WeakMap();
  return function convert(mesh,src){
    if(Array.isArray(src))return src.map(material=>convert(mesh,material));
    if(!src?.isShaderMaterial||!mesh.geometry)return src;
    const g=mesh.geometry;
    if(!prepared.has(g)){
      // WebGPU requires a multiple-of-four byte vertex stride.
      for(const [name,a] of Object.entries(g.attributes)){
        if(a.isInterleavedBufferAttribute||!(a.itemSize*a.array.BYTES_PER_ELEMENT%4))continue;
        const values=new Float32Array(a.count*a.itemSize);
        for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++){
          values[i*a.itemSize+j]=a.getComponent(i,j)
        }
        g.setAttribute(name,a.isInstancedBufferAttribute?new T.InstancedBufferAttribute(values,a.itemSize,false,a.meshPerAttribute):
          new T.BufferAttribute(values,a.itemSize))
      }
      prepared.add(g)
    }
    let entries=cache.get(src);
    if(!entries){
      cache.set(src,entries=new Map());
      src.addEventListener('dispose',()=>{for(const m of entries.values())m.dispose();entries.clear()})
    }
    const u=src.uniforms;
    const sky=u.skyDome?.value,palette=u.palette?.value,crown=u.crowns?.value,detail=u.reliefMap?.value;
    const walls=u.wallGrid?.value,trees=u.treeGrid?.value,close=u.closeTex?.value,field=u.skyField?.value,plants=u.trees?.value,shoots=u.shoots?.value;
    const last=signatures.get(mesh);
    if(last&&last.walls===walls&&last.trees===trees&&last.close===close&&last.field===field&&last.plants===plants&&last.shoots===shoots&&last.src===src&&last.g===g&&last.sky===sky&&last.palette===palette&&last.crown===crown&&last.detail===detail)return last.material;
    const key=[Object.keys(g.attributes).join(','),mesh.name==='Granite seating steps and level promenades',mesh.name==='Terrace tree wells and cast iron grates',walls?.id,trees?.id,close?.id,sky?.id,palette?.id,crown?.id,detail?.id,plants?.id,shoots?.id,field?.id].join('|');
    if(!entries.has(key))entries.set(key,translate(mesh,src));
    const material=entries.get(key);
    signatures.set(mesh,{src,g,walls,trees,close,field,plants,shoots,sky,palette,crown,detail,material});
    return material
  }
}
