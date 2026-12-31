// Keep the surveyed lawn and alpha-cut foliage tied to the same fields as
// grass-field.js and foliage.js. Input and output colors are display referred.
import {attribute,cameraPosition,dFdx,dFdy,float,mix,normalWorldGeometry,positionWorld,texture,uv,vec2,vec3,vec4} from 'three/tsl';
import {DoubleSide} from 'three/webgpu';

export function leafSurface(m,u,base){
  const tile=attribute('tile','float'),id=tile.round();
  const distant=tile.greaterThan(29.5).and(tile.lessThan(31.5));
  const needle=tile.greaterThan(35.15).and(tile.lessThan(35.4));
  const tree=tile.greaterThan(47.5),spray=tile.greaterThan(60.5).and(tile.lessThan(69.5));
  const raw=texture(u.palette.value,uv()).depth(id.clamp(0,75).toInt());
  const solid=tile.lessThan(.5).or(needle);
  const near=solid.select(vec4(1),raw);
  const distance=positionWorld.sub(cameraPosition).length();
  let sample=near;
  if(u.trees.value){
    const col=uv().x.mul(4),index=col.floor(),sub=vec2(col.fract(),uv().y);
    const cell=vec2(index.mod(2),index.mul(.5).floor().oneMinus());
    const atlas=texture(u.trees.value,cell.add(sub).mul(.5));
    const edge=sub.sub(.5).abs().mul(2);
    const fade=edge.x.max(edge.y).smoothstep(.942,1).oneMinus();
    sample=distant.select(vec4(atlas.rgb,atlas.a.mul(fade)),near)
  }
  const cut=distant.select(float(.33),tree.select(float(.446).sub(distance.smoothstep(5,56).mul(.212)),float(.42)));
  let shadowAlpha=near.a;
  if(u.shoots?.value){
    const hole=texture(u.shoots.value,uv()).depth(id.sub(61).clamp(0,8).toInt()).a;
    const sparse=spray.and(tile.mul(4).add(.0625).fract().greaterThan(.3125));
    shadowAlpha=sparse.select(near.a.mul(hole.mul(.93).add(.07)),near.a)
  }
  m.shadowSide=DoubleSide;
  m.maskShadowNode=shadowAlpha.greaterThanEqual(tile.greaterThan(60).select(float(.31),float(.48)));
  m.maskNode=sample.a.greaterThanEqual(cut);
  const ramp=mix(vec3(.68,.75,.81),vec3(1.125,1.134,.998),uv().y);
  return base.mul(sample.rgb).mul(distant.select(ramp,vec3(sample.a.max(.104).reciprocal())))
}

// Grazing-angle profile of turf after the instanced blades recede.
export function lawnProfile(lawn,p,mask,growth,fescue,faded,map){
  const along=p.dot(vec2(.9877,.1564)),across=p.dot(vec2(-.1564,.9877));
  const nap=across.mul(1.82).add(growth.r.mul(.931)).add(along.mul(.186).sin().mul(.057)).sin();
  const resolved=dFdx(across).abs().add(dFdy(across).abs()).smoothstep(.31,1.61).oneMinus();
  const stripe=nap.smoothstep(-.36,.36).sub(.5).mul(.031).mul(faded.mul(.56).oneMinus()).mul(resolved);
  const rough=growth.gba.dot(vec3(.018,.069,.082)).add(fescue.dot(vec4(.064,.148,.197,.238)));
  const grass=lawn.mul(rough.add(stripe).add(1));
  const delta=cameraPosition.sub(positionWorld),d=delta.length(),eye=delta.normalize();
  const pitch=eye.dot(normalWorldGeometry).div(normalWorldGeometry.y.max(.4)).max(.025);
  const width=d.mul(dFdx(eye).length().max(dFdy(eye).length()));
  const amount=d.smoothstep(3.16,6.12).mul(width.smoothstep(.042,.094).oneMinus())
    .mul(mask.r.max(mask.g).max(mask.b).smoothstep(.014,.17).oneMinus()).mul(pitch.smoothstep(.296,.521).oneMinus());
  const axes=v=>vec2(v.dot(vec2(.9483,-.3174)),v.dot(vec2(.3174,.9483)));
  const beam=axes(eye.xz),face=beam.abs(),crown=axes(p.add(eye.xz.mul(float(.029).div(pitch))));
  const stride=vec2(.218,.244),strip=crown.div(stride),row=strip.floor(),t=strip.fract();
  const inv=face.max(.38).reciprocal(),w=face.smoothstep(.38,.81);
  const weight=w.div(w.length().max(.031623)).mul(face.mul(width).div(stride.mul(pitch)).smoothstep(.412,2.482).oneMinus())
    .div(t.mul(t.oneMinus()).mul(2).oneMinus().sqrt());
  const lean=fescue.gr.mul(.107).add(growth.rg.mul(.065));
  const acrossRow=lean.add(stride.mul(beam.yx).mul(beam.sign()).mul(inv));
  const anchor=crown.yx.add(fescue.rg.mul(.056)).add(fescue.ba.mul(.027));
  const shift=vec2(.07237,.03178),rake=vec2(.4578,.1463);
  function fiber(k){
    const lod=width.mul(48).mul(inv[k]).max(1).log2();
    const coord=shift.mul(row[k]).add(rake.mul(anchor[k])),offset=rake.mul(acrossRow[k]);
    const a=texture(map,coord.sub(offset.mul(t[k]))).level(lod).ba;
    const b=texture(map,coord.add(offset.mul(t[k].oneMinus())).add(shift)).level(lod).ba;
    return mix(a,b,t[k]).sub(.5).mul(weight[k])
  }
  const curl=fiber('x').add(fiber('y')).dot(vec2(.149,.474));
  return grass.mul(amount.mul(curl.clamp(-.26,.37)).add(1)).add(vec3(.064,.037,.013).mul(amount).mul(curl.smoothstep(.061,.196)))
}
