import * as T from 'three/webgpu';
import {slopes} from '../ripples.js';
import {attribute,atan,float,mix,positionLocal,uniform,uv,positionGeometry,vec4,positionWorld,texture,vec2,vec3,cameraPosition} from 'three/tsl';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {terraceSurfaces,gardenSurface} from './pbr.js';
import detailURL from './pbr-concrete.ktx2?url';
import tileURL from './paving.ktx2?url';

// Extracted from the same 1024 px close-up layer used by quay.js.
export async function paving(renderer,enhanced=false){
  const loader=new KTX2Loader().detectSupport(renderer);
  try{
    const [map,detail]=await Promise.all([loader.loadAsync(tileURL),enhanced&&loader.loadAsync(detailURL)]);
    if(detail){
      detail.wrapS=detail.wrapT=T.RepeatWrapping;
      detail.colorSpace=T.NoColorSpace;
      detail.anisotropy=4;
      map.userData.relief=detail;
      map.addEventListener('dispose',()=>detail.dispose())
    }
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    return map
  }finally{loader.dispose()}
}
export function materials(map,sky,palette,enhanced=false){
  sky.wrapS=T.RepeatWrapping;
  const clock=uniform(12);
  const sun=vec3(.654203,.601815,.458079);
  // Daylight environment projection and low-horizon haze from light.js.
  function skybox(ray){
    const drift=clock.mul(.0048).sin().mul(.0043).mul(ray.dot(sun).smoothstep(.48,.941).oneMinus());
    const u=atan(ray.x,ray.z.negate()).mul(.1591549431).add(.247748).add(drift);
    const v=atan(ray.y.max(0).mul(1.469),ray.xz.length().max(.000001)).mul(.63661977);
    const a=texture(sky,vec2(u,v)).level(.02).rgb;
    const vivid=a.r.smoothstep(.54,.89).oneMinus();
    const graded=a.mul(mix(vec3(1,1.013,1),vec3(.879,1.014,1.058),vivid));
    return mix(graded,vec3(.812,.864,.916),v.smoothstep(0,.14).oneMinus().mul(.327)).pow(2.2)
  }
  const dome=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false});
  dome.colorNode=skybox(positionLocal.normalize());
  const pigment=attribute('tint','vec3').max(0).pow(2.2);
  function surface(color,roughness,metalness=0){
    const m=new T.MeshStandardNodeMaterial({roughness,metalness,side:T.DoubleSide});
    m.colorNode=color;
    return m
  }
  const tile=attribute('tile','float').round().clamp(0,75);
  const sample=texture(palette,uv()).depth(tile.toInt());
  const albedo=tile.lessThan(.5).select(vec4(1),sample);
  const textured=surface(pigment.mul(albedo.rgb.pow(2.2)),.8);
  const leaves=surface(pigment.mul(albedo.rgb.div(albedo.a.max(.104)).pow(2.2)),.83);
  leaves.opacityNode=albedo.a;
  leaves.alphaTest=.36;
  const phase=positionGeometry.x.mul(.77).add(clock.mul(1.51)).add(positionGeometry.z.mul(.51));
  const sway=phase.sin().add(positionGeometry.z.mul(1.41).add(clock.mul(1.89)).cos().mul(.62));
  leaves.positionNode=positionGeometry.add(vec3(sway.mul(.042),phase.mul(1.59).sin().mul(.016),sway.mul(.029)).mul(uv().y));
  const p=positionWorld.xz;
  const grid=p.mul(.99982).add(p.yx.mul(vec2(.018,-.018))).div(1.817);
  const d=grid.add(.5).fract().sub(.5).abs();
  const joints=d.x.min(d.y).smoothstep(.002,.008).mul(.37).add(.63);
  const stone=texture(map,p.div(1.469)).rgb.mul(pigment).mul(joints);
  const eye=cameraPosition.sub(positionWorld).normalize();
  // Wind, chop, and cross-wind lookup from weather.js. The lake shader
  // and shoreline geometry share the game's world coordinates in metres.
  const waves=slopes();
  const slope=uv=>texture(waves,uv).rg.sub(.5);
  const wind=slope(p.mul(.0116).add(clock.mul(vec2(-.006,.003))));
  const wave=slope(p.mul(.047).sub(clock.mul(vec2(.013,.016))).add(wind.mul(.014)));
  const rotated=vec2(p.dot(vec2(.743,-.669)),p.dot(vec2(.669,.743)));
  const cross=slope(rotated.mul(.132).sub(clock.mul(vec2(.009,.052))).add(wave.mul(.022)));
  const ripple=slope(p.mul(.337).add(clock.mul(vec2(.053,-.081))).add(cross.mul(.026))).yx;
  const twist=vec2(cross.dot(vec2(.743,.669)),cross.dot(vec2(-.669,.743)));
  const micro=wind.mul(.16).add(wave.mul(.69)).add(twist.mul(.54)).add(ripple.mul(.36)).mul(.418);
  const n=vec3(micro.x,1,micro.y).normalize();
  const reflected=eye.negate().reflect(n);
  const fresnel=n.dot(eye).abs().oneMinus().pow(5);
  const lake=new T.MeshBasicNodeMaterial({side:T.DoubleSide});
  lake.colorNode=mix(vec3(.018,.098,.129),skybox(reflected),fresnel.mul(.65).add(.125))
    .add(reflected.dot(sun).max(0).pow(520).mul(2));
  const terrain=surface(pigment,.91);
  const end=positionWorld.x.greaterThan(64).select(float(10.22),float(40));
  const cut=p.x.greaterThanEqual(-24).and(p.x.lessThanEqual(144))
    .and(p.y.greaterThanEqual(-20)).and(p.y.lessThan(end));
  terrain.opacityNode=cut.or(positionWorld.y.lessThan(.001)).select(float(0),float(1));
  terrain.alphaTest=.5;
  const stoneMaterial=surface(stone,.77),paint=surface(pigment,.35,.22),solid=surface(pigment,.76);
  const variants=enhanced?specialize(surface,pigment,palette,stoneMaterial,paint,solid,map,grid):{
    solidFor:()=>solid,paintFor:()=>paint
  };
  return {
    stone:stoneMaterial,paint,solid,...variants,
    dome,lake,clock,terrain,waves,leaves,textured
  }
}

// Classify each immutable batch once on installation. Do not split draws:
// assemblies mixing cedar, painted steel or petals retain the full shader.
// Tile IDs are constant per triangle in the lab's generated meshes.
function specialize(surface,pigment,palette,stone,paint,plain,map,grid){
  const marine=surface(pigment,.76);
  const nodes=terraceSurfaces({stone,paint,solid:marine,map,detail:map.userData.relief,palette,grid,pigment});
  const metal=surface(pigment,.76);
  metal.metalnessNode=nodes.metalness;
  metal.roughnessNode=nodes.metalRoughness;
  const enamel=surface(nodes.coat,.35);
  enamel.roughnessNode=nodes.roughness;
  const gardens=new WeakMap();
  return {
    solidFor(geometry){
      const tags=geometry.attributes.tile?.array;
      if(!tags)return plain;
      let steel=false;
      for(let i=0;i<tags.length;i++){
        const tag=tags[i];
        if(tag===-9)return marine;
        if(tag===-5||tag===-11)steel=true
      }
      return steel?metal:plain
    },
    paintFor(geometry){
      const tags=geometry.attributes.tile.array;
      for(let i=0;i<tags.length;i++)if(tags[i]>=47.5)return paint;
      return enamel
    },
    gardenFor(geometry,florets){
      const tags=geometry.attributes.tile.array;
      let mask=0;
      for(let i=0;i<tags.length&&mask!==3;i++){
        const tag=Math.round(tags[i]);
        if(tag===72||tag===73)mask|=1;
        else if(tag>=40)mask|=2
      }
      if(!gardens.has(florets))gardens.set(florets,[]);
      const cache=gardens.get(florets);
      return cache[mask]??=gardenSurface(surface(pigment,.78),palette,florets,
        {flowers:!!(mask&1),leaves:!!(mask&2)})
    }
  }
}
