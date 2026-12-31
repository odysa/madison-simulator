// The negative material IDs are painted landmark surfaces, not texture
// array indices. These coordinates are in metres, including across batches.
import {float,fwidth,mix,positionWorld,texture,uv,vec2,vec3} from 'three/tsl';

export function facadeFinish(u,id,n,base,tinted,hash12){
  const near=!!u.canopyAtlas,world=positionWorld;
  const p=n.y.abs().greaterThan(.75).select(world.xz,
    vec2(n.x.abs().greaterThan(n.z.abs()).select(world.z,world.x),world.y));
  const tex=(layer,at)=>texture(u.palette.value,at).depth(layer).rgb;
  const speckle=tex(31,p.mul(vec2(.532,.177)));
  const fired=mix(vec3(base.dot(vec3(.299,.587,.114))),base,.8);
  const mortar=mix(vec3(.62,.59,.54),fired,.35);
  let brick=mix(fired,mortar,.1).mul(.98);
  let oak=base.mul(tex(12,uv().mul(vec2(1.54,.17))).mul(.614).add(.63));
  if(near){
    // Street brick from landmark-surfaces.js. Use fract for the parity of
    // rows below lake level so WGSL's signed remainder cannot flip the bond.
    const pitch=vec2(.2032,.0677),raw=p.div(pitch);
    const q=raw.add(vec2(raw.y.floor().mul(.5).fract(),0)),f=q.fract();
    const e=f.min(f.oneMinus()).mul(pitch);
    const w=fwidth(p),pixel=w.x.max(w.y);
    const sharp=pixel.smoothstep(.012,.05).oneMinus();
    const joint=e.x.min(e.y).smoothstep(.0035,pixel.mul(.8).add(.0065)).oneMinus();
    const fire=hash12(q.floor().add(n.xz.mul(7).floor()));
    const patch=tex(31,p.mul(vec2(.089,.054))).g;
    const tone=fired.mul(fire.mul(.34).sub(.2).mul(sharp).add(1));
    brick=mix(tone,mortar,mix(float(.1),joint.mul(.8),sharp)).mul(speckle.b.mul(.09).add(.86).add(patch.mul(.15)));
    const cut=tex(44,p.yx.div(vec2(1.823,.811)));
    const grain=tex(12,p.mul(vec2(1.57,.18)));
    oak=base.mul(cut.mul(.426).add(.616).add(grain.mul(.293))).mul(speckle.g.mul(.083).add(.971))
  }
  const wall=id.equal(-54).or(id.equal(-51)).select(brick,id.equal(-4).select(oak,tinted));
  const bascom=id.equal(-35),union=id.equal(-36);
  const armory=id.equal(-33).or(id.equal(-34)).or(id.equal(-41));
  const axis=vec2(n.z,n.x.negate());
  const across=world.xz.dot(axis).div(axis.length().max(.0001));
  const point=id.equal(-34).or(id.equal(-41)).select(uv(),n.y.abs().greaterThan(.875).select(world.xz,vec2(across,world.y)));
  const body=tex(31,point.mul(vec2(.051,.061))).sub(.5);
  const streak=tex(31,point.mul(vec2(.339,.029)).add(body.rb.mul(.025))).b.sub(.5);
  const wash=body.g.mul(.204).add(streak.mul(.089)).sub(streak.negate().sub(.073).max(0).mul(.157));
  const stone=bascom.select(vec3(.786,.739,.668),union.select(vec3(.844,.812,.769),vec3(.704,.430,.333)));
  let albedo=stone.mul(wash.add(1)).add(body.r.mul(vec3(.061,.032,.014)));
  // Preserve the irregular ashlar courses across the hill, even after
  // the smaller bevels have fallen below the pixel footprint.
  const height=bascom.select(float(.386),float(.431)),width=bascom.select(float(.773),float(.933));
  const y=point.y.add(.071).div(height),course=hash12(vec2(y.floor(),32.73));
  const x=point.x.div(width.mul(course.mul(.46).add(.773))).add(course.mul(8.639).fract());
  const block=hash12(vec2(x,y).floor().add(vec2(68.9,91.2))).sub(.5);
  const variation=block.mul(.133).add(course.sub(.5).mul(.039));
  const amount=fwidth(point.y).smoothstep(.17,.582).oneMinus();
  albedo=albedo.mul(armory.select(float(1),variation.mul(amount).add(1)));
  const stoneWall=armory.or(bascom).or(union);
  return stoneWall.select(base.mul(albedo),wall)
}
