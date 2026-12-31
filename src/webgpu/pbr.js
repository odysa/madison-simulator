// Adapt quay.js to the Three physical lighting model. The 512 px RGBA scan
// is the same crop as paving.ktx2, at half the albedo resolution. Normals
// are OpenGL XY, roughness is B and material cavity visibility is A.
// From the repository root with ImageMagick and basisu (npm 1.16.3):
// convert public/art/close-maps.webp -crop 512x512+512+512 +repage PNG32:pbr-concrete.png
// basisu -ktx2 -uastc -linear -mipmap -file pbr-concrete.png
// Place pbr-concrete.ktx2 here. CC0 concrete_floor_02, see public/credits.txt.
import {attribute,cameraPosition,cameraViewMatrix,float,fwidth,mix,normalWorldGeometry,
  positionWorld,texture,uv,vec2,vec3,vec4} from 'three/tsl';

// Estimate coverage of the narrow expansion joint in screen space.
// Swallowing the joint when subpixel would cause flicker while walking.
function joints(grid){
  const span=fwidth(grid).max(.0001);
  const offset=grid.add(.5).fract().sub(.5).abs();
  const radius=span.mul(.5);
  const low=offset.sub(radius),high=offset.add(radius);
  return width=>{
    const coverage=high.min(width).sub(low.max(-width)).max(0).div(span);
    return coverage.x.max(coverage.y)
  }
}

export function terraceSurfaces({stone,paint,solid,map,detail,palette,grid,pigment}){
  const p=positionWorld,n=normalWorldGeometry;
  const id=attribute('tile','float').round();
  const slab=id.equal(3);
  const face=id.equal(1).or(id.equal(4));
  const along=n.z.abs().lessThan(.001).select(p.z,p.xz.dot(vec2(.98116,.19318)));
  const cast=face.select(vec2(along.mul(.475),p.y.mul(.61)),p.xz.div(1.469));
  const scan=texture(detail,cast);
  const sand=texture(palette,slab.select(grid,cast)).depth(37);
  const joint=joints(grid),crack=joint(.0037),bevel=joint(.0118);
  const grain=texture(map,cast).rgb;
  const tileNoise=texture(palette,grid.floor().mul(.271)).depth(31).level(3).r.sub(.5);
  const value=crack.mul(.47).add(bevel.mul(.17)).oneMinus().add(tileNoise.mul(.13));
  const sandLinear=sand.rgb.pow(2.2);
  const paving=mix(grain,sandLinear,.37).mul(vec3(1.12,1.105,1.066)).mul(value);
  const shore=id.lessThanEqual(2);
  const wet=shore.select(p.y.add(sand.g.sub(.5).mul(.36)).smoothstep(.06,.38).oneMinus(),float(0));
  const stoneTone=mix(grain,sandLinear,.49).mul(mix(vec3(.96,.944,.93),vec3(.38,.46,.31),wet));
  const end=uv().x.min(uv().x.oneMinus()).smoothstep(.001,.008);
  const edge=end.mul(.24).add(.76).mul(uv().y.smoothstep(0,.072).mul(.16).add(.84));
  // TSL emits separate WGSL branches for independent selects, duplicating
  // texture reads. Carry the wetness into roughness with the colour result.
  const pavingSample=slab.select(vec4(paving,0),vec4(stoneTone.mul(edge),wet));
  stone.colorNode=pigment.mul(pavingSample.rgb);
  stone.roughnessNode=mix(scan.b.mul(.8).add(.21).clamp(.37,.93),.31,pavingSample.a);
  stone.aoNode=scan.a.mul(.58).add(.42);

  // The world-space projection is independent from the mesh UVs used for
  // edge wear. The KTX2 pair has its first row at the top, so invert green.
  const strength=cameraPosition.sub(p).length().smoothstep(8,34).oneMinus();
  const xy=scan.rg.sub(.5).mul(vec2(2,-2)).mul(strength);
  const alongX=vec3(1,0,0),alongZ=vec3(0,0,1);
  const tangent=n.z.abs().lessThan(.001).select(alongZ,alongX);
  const offset=face.select(tangent.mul(xy.x).add(vec3(0,xy.y,0)),vec3(xy.x,0,xy.y));
  const perturb=offset.sub(n.mul(n.dot(offset)));
  const z=xy.dot(xy).oneMinus().max(.157).sqrt();
  stone.normalNode=n.mul(z).add(perturb).normalize().transformDirection(cameraViewMatrix);

  // Vary the powder coat without treating painted tables as bare metal.
  // Leaves on the tables share the same batch and have an alpha cutout.
  const leaf=id.greaterThan(47);
  const leafTex=texture(palette,uv()).depth(id.clamp(48,50).toInt());
  const mark=p.xz.mul(3.56).add(p.y.mul(vec2(.357,2.88)));
  const dust=texture(palette,mark).depth(37).r;
  const roughness=dust.mul(.146).add(.367),coat=vec3(dust.mul(.105).add(.935));
  paint.metalness=0;
  // The alpha test still reads actual leaf coverage, never roughness.
  const paintSample=leaf.select(vec4(leafTex.rgb.div(leafTex.a.max(.1)).pow(2.2),leafTex.a),
    vec4(coat,roughness));
  paint.roughnessNode=leaf.select(float(.73),paintSample.a);
  paint.colorNode=pigment.mul(paintSample.rgb);
  paint.opacityNode=leaf.select(paintSample.a,float(1));
  paint.alphaTest=.42;

  // Marine material IDs are defined in lake.js. Keep plain geometry
  // untextured, and use the existing cedar scan on the wooden piers.
  const wood=id.equal(-9);
  const steel=id.equal(-5).or(id.equal(-11));
  const cedar=texture(palette,uv().mul(vec2(1,.082))).depth(44).rgb;
  const gap=joints(uv())(.009);
  const plank=wood.select(vec4(cedar.pow(2.2).mul(gap.mul(.57).oneMinus()),cedar.g.mul(.25).add(.48)),
    vec4(1,1,1,.76));
  solid.colorNode=pigment.mul(plank.rgb);
  solid.metalnessNode=steel.select(float(.68),float(0));
  solid.roughnessNode=steel.select(float(.34),plank.a);

  // Keep a single shared shader for each feature set. These aliases share
  // the exact same shading nodes as the mixed batches above.
  return {coat:pigment.mul(coat),roughness,metalness:solid.metalnessNode,
    metalRoughness:steel.select(float(.34),float(.76))}
}

// Restore the garden shader's cutouts. The fractional part of the tag
// encodes one of four flower patterns generated by terrace-botany-florets.
export function gardenSurface(material,palette,florets,{flowers=true,leaves=true}={}){
  const pigment=attribute('tint','vec3').max(0);
  if(!flowers&&!leaves){
    material.colorNode=pigment.pow(2.2);
    return material
  }
  const tag=attribute('tile','float'),id=tag.round();
  const petal=id.equal(72).or(id.equal(73));
  const pattern=texture(florets,uv()).depth(tag.sub(id).mul(16).round().clamp(0,3).toInt());
  const cutout=texture(palette,uv()).depth(id.clamp(0,75).toInt());
  const flower=mix(pigment,vec3(1,.679,.239),pattern.g.smoothstep(.467,.93).mul(.4))
    .mul(pattern.r.mul(.94).add(.128));
  const natural=pigment.mul(cutout.rgb.div(cutout.a.max(.147)));
  const leaf=id.greaterThanEqual(40);
  const tint=vec4(pigment,1);
  const base=leaves?leaf.select(vec4(natural,cutout.a),tint):tint;
  const circle=uv().sub(.5).length().smoothstep(.384,.501).oneMinus();
  const bloom=vec4(flower,pattern.a.mul(id.equal(73).select(circle,float(1))));
  const sample=flowers?petal.select(bloom,base):base;
  material.colorNode=sample.rgb.max(0).pow(2.2);
  material.opacityNode=sample.a;
  material.alphaTest=.35;
  return material
}
