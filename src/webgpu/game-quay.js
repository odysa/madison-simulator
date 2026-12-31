// Surveyed local metres and packed attributes from terrace-wells.js,
// terrace-botany-stone.js and quay.js. Never display packed radii as RGB.
import {atan,cameraPosition,float,fwidth,mix,normalWorldGeometry,positionWorld,texture,uv,vec2,vec3} from 'three/tsl';
import {daylight} from './campus-daylight.js';

const world=positionWorld.xz;
const near=positionWorld.sub(cameraPosition).length().smoothstep(8,31).oneMinus();
function hash(p){
  const a=p.xyx.mul(vec3(.1031,.103,.0973)).fract(),b=a.add(a.dot(a.yzx.add(33.33)));
  return b.x.add(b.y).mul(b.z).fract()
}
export function treeWell(m,u,sizes,relief){
  const p=uv(),q=p.abs(),root=sizes.x,width=sizes.y,age=sizes.z;
  const edge=width.sub(q.x.max(q.y)),px=fwidth(p).length().mul(.42).max(.00045);
  const filled=d=>d.smoothstep(px.negate(),px).oneMinus();
  const st=world.mul(1.28),soil=u.closeTex?.value?.isDataArrayTexture?texture(u.closeTex.value,st).depth(4):texture(u.palette.value,st).depth(38);
  const grain=texture(u.palette.value,world.mul(1.961).add(positionWorld.y.mul(.458))).depth(31);
  const rust=grain.r.mul(.64).add(soil.a.mul(.38)).add(age.mul(.34)).smoothstep(.17,.86);
  const patina=mix(vec3(.267,.245,.212),vec3(.514,.328,.217),rust).mul(grain.g.mul(.536).add(.724));
  const r=p.length(),cut=r.sub(root),corner=q.sub(width.sub(.074)).length();
  const seam=edge.sub(.032).abs().sub(.004).min(cut.sub(.026).abs().sub(.003)).min(q.x.min(q.y).sub(.0036));
  const spoke=atan(p.y,p.x.add(.00001)).mul(12.732395).fract().sub(.5).abs().mul(.07854).mul(r);
  const row=cut.sub(width.sub(root).mul(.5)).abs();
  const opening=float(.051).sub(cut).max(float(.067).sub(edge)).max(float(.018).sub(row)).max(float(.076).sub(corner));
  const slot=vec2(spoke,opening).max(0).length().sub(.0107),detail=px.smoothstep(.008,.033).oneMinus();
  const vent=mix(filled(opening).mul(.233),filled(slot),detail);
  const bolt=filled(corner.sub(.017)),socket=filled(corner.sub(.025)).sub(bolt);
  const wear=filled(slot.abs().sub(.005)).mul(detail).mul(.57).add(filled(cut.sub(.012).abs().sub(.007)).mul(.423)).add(bolt.mul(.76));
  const shadow=vent.max(filled(seam).mul(detail)).max(socket).max(filled(edge.sub(.013)));
  const iron=mix(mix(patina,vec3(.526,.479,.403),wear),vec3(.083,.062,.045),shadow);
  const dirt=filled(cut);
  const ao=r.smoothstep(.306,root).mul(.386).add(.614).mul(cut.negate().smoothstep(0,.059).mul(.464).add(.536));
  relief(m,u,float(20),st,dirt.mul(near).mul(.926));
  m.roughnessNode=mix(rust.mul(.247).add(.591).sub(wear.mul(.217)),float(.96),dirt);
  m.aoNode=mix(shadow.mul(.697).oneMinus().mul(.93),m.aoNode??float(1),dirt);
  daylight(m,u,mix(shadow.oneMinus().mul(.721),float(.162),dirt));
  return mix(iron,soil.rgb.mul(vec3(.868,.761,.656)).mul(ao),dirt)
}

export function granite(m,u,id,base,relief){
  const tex=(i,p)=>texture(u.palette.value,p).depth(i).rgb;
  const grid=world.mul(.99982).add(world.yx.mul(vec2(.018,-.018))).div(1.817);
  const cast=world.div(1.469),d=grid.add(.5).fract().sub(.5).abs();
  const span=fwidth(grid).mul(.63).add(.0001);
  const crack=w=>{
    const a=d.smoothstep(vec2(w).sub(span),span.add(w)).oneMinus();
    return a.x.max(a.y)
  };
  const ripple=tex(31,world.mul(.159).add(positionWorld.y.mul(.077))).r.sub(.5);
  const slab=u.closeTex?.value?.isDataArrayTexture?texture(u.closeTex.value,cast).depth(5).rgb:tex(37,grid);
  const fine=mix(tex(2,world.mul(.726)),slab,.841);
  const paved=mix(vec3(.73,.718,.663),mix(tex(37,grid),fine,.483),.885).mul(vec3(1.047,1.039,1.021))
    .mul(hash(grid.floor()).mul(.068).add(.962).add(ripple.mul(.08)))
    .mul(crack(.0037).mul(.32).add(crack(.0118).mul(.082)).oneMinus());
  const face=id.equal(1).or(id.equal(4)),shore=id.lessThanEqual(2),walk=id.equal(3);
  const tile=id.equal(4).and(normalWorldGeometry.z.abs().lessThan(.0001)).select(world.y,world.dot(vec2(.98116,.19318)));
  const at=face.select(vec2(tile.mul(.475),positionWorld.y.mul(.61)),world.mul(.514)),st=at.mul(.87).add(.181);
  const worn=tex(37,at.add(ripple.mul(.019))),rough=tex(5,st);
  const stone=mix(worn,mix(rough,tex(10,at.mul(.469)),.53),shore.select(float(.52),float(.33)))
    .mul(shore.select(vec3(.918,.913,.893),vec3(1.048,1.044,1.028)));
  const crest=uv().x.min(uv().x.oneMinus()),grain=worn.g.add(rough.r.mul(.62));
  const edge=crest.smoothstep(.0007,fwidth(uv().x).mul(.53).add(.0037));
  const value=edge.mul(.32).add(.68).mul(uv().y.smoothstep(-.015,.072).mul(.16).add(.84))
    .mul(face.select(float(1),uv().y.oneMinus().smoothstep(0,.148).mul(.179).add(.821)));
  const line=float(.38).sub(stone.g).mul(.427).add(.238).add(ripple.mul(.133));
  const wet=shore.select(positionWorld.y.smoothstep(line.sub(.198),line.add(.125)).oneMinus(),float(0));
  const stain=stone.g.add(ripple.mul(.18)).smoothstep(.45,.675).oneMinus().mul(.57).add(.08);
  const aged=mix(stone,vec3(.31,.305,.29).mul(grain.mul(.418).add(.731)),stain.mul(face.select(float(.82),float(.43))));
  const lichen=grain.mul(.617).add(ripple.mul(.99)).smoothstep(.52,.785).mul(wet.mul(.65).add(.15));
  const bank=mix(aged.mul(mix(vec3(1),vec3(.571,.694,.487),wet)),vec3(.264,.337,.094),lichen);
  relief(m,u,walk.select(float(21),float(5)),walk.select(cast,st),near.mul(walk.select(float(.839),float(.65))));
  m.roughnessNode=mix((m.roughnessNode??float(.86)).min(.86),float(.313),wet);
  daylight(m,u,wet.mul(.496).add(.481));
  return base.mul(walk.select(paved,shore.select(bank,stone).mul(value)))
}

// Tile IDs are local to terrace-botany-stone.js, not palette layers.
export function planter(m,u,id,base,relief,sky){
  const n=normalWorldGeometry,face=id.equal(2),cap=id.equal(1),soil=id.equal(4),rail=id.equal(5);
  const run=vec2(world.dot(vec2(n.z,n.x.negate())),positionWorld.y);
  const st=n.y.abs().greaterThan(.53).select(world,run).mul(cap.select(float(1.012),float(.708)));
  const at=world.mul(.91).add(world.yx.mul(vec2(.34,-.34))).mul(1.411);
  const grain=(i,p)=>texture(u.palette.value,p).depth(i).g;
  const scan=(i,p)=>u.closeTex?.value?.isDataArrayTexture?texture(u.closeTex.value,p).depth(i):
    texture(u.palette.value,p).depth(i===4?38:37);
  const bark=scan(4,at),block=scan(5,st);
  const mulch=mix(bark.rgb,scan(4,at.mul(1.588).add(.139)).rgb,.287)
    .mul(vec3(.956,.909,.846)).mul(bark.a.mul(.753).add(.532));
  const dust=grain(37,st.mul(2.418)),fleck=grain(2,st.mul(1.747).add(.352)),grit=block.a.sub(.612);
  const mineral=mix(block.rgb,vec3(.634,.621,.556),.124).mul(dust.sub(.59).mul(.353).add(.914)
    .add(fleck.sub(.62).mul(.405)).add(grit.clamp(-.23,.23).mul(.774)));
  const row=uv().add(vec2(uv().y.floor().mul(.5).fract().mul(1.068),0));
  const edge=row.add(.5).add(fleck.sub(.63).mul(.0026)).fract().sub(.5).abs();
  const px=fwidth(uv()).mul(.596).min(.273);
  const joint=edge.smoothstep(px.negate(),px.add(vec2(.0057,.029))).oneMinus();
  const mortar=joint.x.max(joint.y),stain=grain(11,run.mul(vec2(.731,.208)));
  const lip=uv().y.negate().smoothstep(0,.418).oneMinus();
  const wall=mineral.mul(hash(row.floor()).mul(.151).add(.941).add(stain.sub(.41).mul(.146)).sub(mortar.mul(.349)))
    .mul(lip.mul(stain.mul(.256).add(.214)).oneMinus());
  const quartz=grain(45,st.mul(.618).add(st.yx.mul(vec2(-.292,.292))).add(.281));
  const pocket=quartz.add(fleck.sub(.714).mul(.612)).add(grit.mul(.941)).add(dust.sub(.592).mul(.166))
    .smoothstep(.213,.442).oneMinus();
  const top=mix(mineral,vec3(.658,.647,.636),.485).mul(mix(vec3(1.03,1.024,1.016),vec3(.461,.476,.49),pocket));
  const stone=id.greaterThanEqual(1).and(id.lessThan(4));
  relief(m,u,soil.select(float(20),float(21)),soil.select(at,st),near.mul(soil.select(float(1.17),
    stone.select(cap.select(float(1.47),float(1.23)),float(0)))));
  const cavity=face.select(mortar.mul(.33),cap.select(pocket.mul(.411),float(0))).oneMinus();
  m.aoNode=rail.select(float(.927),soil.select(float(.683),cavity.mul(.938).mul((m.aoNode??float(1)).mul(.71).add(.309))));
  m.roughnessNode=rail.select(float(.341),soil.select(float(.92),(m.roughnessNode??float(.826)).add(cap.select(pocket.mul(.158),float(0)))));
  daylight(m,u,rail.select(float(.884),float(.317)));
  const view=cameraPosition.sub(positionWorld).normalize(),env=view.negate().reflect(n);
  const reflected=mix(vec3(.489,.411,.308),sky(u,env).max(0).pow(1/2.2),env.y.smoothstep(-.47,.268));
  const weight=view.dot(n).abs().oneMinus().pow(5).mul(.294).add(.231);
  m.emissiveNode=rail.select(reflected.mul(weight).max(0).pow(2.2),vec3(0));
  const brushed=grain(45,positionWorld.zy.mul(vec2(.86,5.73)).add(positionWorld.x)).mul(.188).add(.853);
  return base.mul(rail.select(vec3(brushed.mul(weight.oneMinus())),soil.select(mulch,
    stone.select(face.select(wall,cap.select(top,mineral)),vec3(1)))))
}
