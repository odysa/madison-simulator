import {granite,treeWell,planter} from './game-quay.js';
import {sky,skybox,water,horizon,marineMaterial} from './game-lake.js';
import {actorMaterial,prepareActorGeometry} from './game-actors.js';
import {infrastructureMaterial} from './game-infrastructure.js';
import {kayakMaterial} from './game-kayak.js';
import {precipitation} from './game-distance.js';
import {terrain,street} from './game-terrain.js';
import {litter,turf} from './game-meadow.js';
import {wildlifeMaterial} from './game-wildlife.js';
import {terraceMaterial} from './game-terrace.js';
import {crownMaterial} from './game-crowns.js';
import {driftMaterial,leafSurface} from './campus-vegetation.js';
import {architecture,hasFlag} from './game-facades.js';
// Adapt the runtime's shared light uniforms and surveyed geometry directly.
// Keep the GLSL materials alive as owners of simulation state and textures.
import {minigameMaterial} from './minigames.js';
import {indoorMaterial} from './indoor-materials.js';
import * as T from 'three/webgpu';
import {attribute,output,cameraProjectionMatrix,cameraViewMatrix,float,mix,
  positionGeometry,positionLocal,texture,uniform,uv,vec2,vec3,vec4} from 'three/tsl';

const live=wrapper=>uniform(wrapper.value).onRenderUpdate(()=>wrapper.value);
const linear=rgb=>rgb.max(0).pow(2.2);

function surface(mesh,src,m,unmatched){
  const attrs=mesh.geometry.attributes,u=src.uniforms;
  let base=attrs.tint?attribute('tint','vec3'):attrs.color?attribute('color','vec3'):vec3(.74);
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
  if(attrs.seed&&u.falling)return precipitation(m,u);
  if(u.trees&&u.palette?.value&&attrs.tile&&attrs.uv)return leafSurface(m,u,base,!!attrs.hinge);
  if(attrs.leafOrigin)return litter(m,u,!!src.defines?.LEAF_CONTACT);
  if(u.tufts?.value)return turf(m,u);
  if(u.groundMap?.value)return terrain(m,u,src.defines);
  for(const name of ['board','inscription']){
    if(u[name]?.value?.isTexture&&attrs.uv){
      const decal=texture(u[name].value,uv());
      m.opacityNode=decal.a;m.alphaTest=.4;
      return base.mul(decal.rgb)
    }
  }
  if(mesh.name==='Terrace tree wells and cast iron grates'&&u.palette?.value?.isDataArrayTexture)return treeWell(m,u,base);
  if(!attrs.tile||!attrs.uv||!u.palette?.value?.isDataArrayTexture){
    unmatched?.(mesh,src,'tint');
    return base
  }
  const tile=attribute('tile','float'),id=tile.round();
  const sample=texture(u.palette.value,uv()).depth(id.clamp(0,75).toInt());
  if(mesh.name==='Madison curbs and streetwork')return street(m,u,id,base);
  if(mesh.name==='Limestone coping and mulched beds')return planter(m,u,id,base);
  if(mesh.name==='Granite seating steps and level promenades')return granite(m,u,id,base);
  const use=id.greaterThan(0).and(id.lessThan(76));
  const alpha=use.select(sample.a,float(1));
  const color=id.greaterThanEqual(48).select(sample.rgb.div(alpha.max(.104)),sample.rgb);
  m.opacityNode=alpha;m.alphaTest=.4;
  if(u.shoots&&u.time){
    const time=live(u.time),phase=positionLocal.x.mul(.77).add(time.mul(1.51)).add(positionLocal.z.mul(.51));
    const sway=phase.sin().add(positionLocal.z.mul(1.41).add(time.mul(1.89)).cos().mul(.62));
    m.positionNode=positionLocal.add(vec3(sway.mul(.042),phase.mul(1.59).sin().mul(.016),sway.mul(.029)).mul(uv().y));
    m.opacityNode=alpha.mul(id.greaterThan(47).and(id.lessThan(70)).select(live(u.foliageYear).x.oneMinus(),float(1)))
  }
  if(!u.shoots&&attrs.normal&&src.vertexShader.includes('vTile=tile;')){
    return architecture(mesh,src,m,u,tile.add(.5).floor(),base,skybox)
  }
  unmatched?.(mesh,src,'palette');
  return base.mul(use.select(color,vec3(1)))
}

function translate(mesh,src,display=false,unmatched){
  const room=minigameMaterial(mesh,src)??indoorMaterial(mesh,src)??infrastructureMaterial(mesh,src)??actorMaterial(mesh,src)??marineMaterial(mesh,src)??kayakMaterial(mesh,src)??wildlifeMaterial(mesh,src)??crownMaterial(mesh,src)??terraceMaterial(mesh,src)??driftMaterial(src);
  if(room)return room;
  const u=src.uniforms,skyOnly=src.vertexShader.includes('p.xyww')&&u.skyDome?.value;
  if(mesh.geometry.attributes.blockN)return horizon(u,src);
  const fallen=mesh.geometry.attributes.leafOrigin;
  const basic=skyOnly||mesh.name==='Terrace table and foot contacts'||u.slopes?.value||(!mesh.geometry.attributes.normal&&!fallen);
  const m=basic?new T.MeshBasicNodeMaterial():new T.MeshStandardNodeMaterial({roughness:.82});
  for(const key of ['name','transparent','opacity','side','depthTest','depthWrite','colorWrite',
    'blendSrcAlpha','blendDstAlpha','blendEquationAlpha','premultipliedAlpha','blending','blendSrc','blendDst','blendEquation','polygonOffset','polygonOffsetFactor','polygonOffsetUnits',
    'forceSinglePass','alphaTest','fog'])m[key]=src[key];
  if(m.blending===T.MultiplyBlending)m.premultipliedAlpha=true;
  if(skyOnly){
    const clip=cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(positionGeometry,0)).xyz,1));
    m.vertexNode=vec4(clip.xy,clip.w,clip.w);
    m.colorNode=sky(u,positionGeometry.normalize());m.fog=false
  }else if(u.slopes?.value&&u.skyDome?.value)m.colorNode=water(u,m,true);
  else{
    const color=surface(mesh,src,m,unmatched);
    // These custom lighting models consume and return display RGB. They
    // have one directional source, no PBR environment contribution from
    // Three, and keep ambient/contact terms in the surveyed color space.
    // Keep Three's linear conversion for actual instance color modulation.
    const plain=!mesh.instanceColor&&!mesh.isBatchedMesh&&!m.vertexColors;
    const shared=fallen||u.groundMap?.value||u.tufts?.value||(!u.shoots&&!u.trees&&mesh.geometry.attributes.tile);
    if(display&&shared&&(plain||u.tufts?.value)&&Object.hasOwn(m,'setupLightingModel')){
      m.campusDisplay=true;
      m.colorNode=color.max(0)
    }else m.colorNode=linear(color)
  }
  return m
}

// Three lighting models work in linear space, but the survey's color
// attachment is display-referred. Convert once, before blending and MSAA
// so coverage at silhouettes and in mirrors is identical. Keep AO alpha.
function displayMaterial(mesh,src,unmatched){
  const m=translate(mesh,src,true,unmatched);
  if(m.campusDisplay)return m;
  const value=m.outputNode??output;
  m.outputNode=vec4(value.rgb.max(0).pow(1/2.2),value.a);
  return m
}

const prepared=new WeakMap();
export function prepareGeometry(g,mesh){
  // Three's WebGPU backend rewrites DynamicDrawUsage attributes on *every*
  // draw, including the lake reflection, even when the version is unchanged.
  // These producers already call uploadInstances for every modified range.
  // The swatch can be shared by many lawns, each with its own instance data.
  // populate() in terrace-botany marks the matrices after each LOD swap.
  // The selected index list in Wayfinding.update() is versioned too.
  if(mesh?.name==='Madison street signs and campus markers'&&g.index?.usage===T.DynamicDrawUsage)
    g.index.setUsage(T.StaticDrawUsage);
  if(mesh?.isInstancedMesh&&(mesh.userData.patch?.kind===2||mesh.material?.uniforms?.florets||
    (mesh.userData.shootRange!==undefined&&g.attributes.hinge))){
    if(mesh.instanceMatrix.usage===T.DynamicDrawUsage)mesh.instanceMatrix.setUsage(T.StaticDrawUsage);
    if(mesh.instanceColor?.usage===T.DynamicDrawUsage)mesh.instanceColor.setUsage(T.StaticDrawUsage)
  }
  let streams=prepared.get(g);
  if(!streams){
    // WebGPU requires a multiple-of-four byte vertex stride. Dynamic
    // producers may retain the packed attribute (e.g. floating leaves).
    // Keep a versioned link instead of freezing it on the first draw.
    prepared.set(g,streams=[]);
    prepareActorGeometry(g,mesh);
    const leaves=g.attributes.leafOrigin?.data;
    if(leaves?.isInstancedInterleavedBuffer&&leaves.stride===16&&leaves.usage===T.DynamicDrawUsage)
      leaves.setUsage(T.StaticDrawUsage);
    for(const [name,a] of Object.entries(g.attributes)){
      if(a.isInterleavedBufferAttribute||!(a.itemSize*a.array.BYTES_PER_ELEMENT%4))continue;
      const values=new Float32Array(a.count*a.itemSize);
      const target=a.isInstancedBufferAttribute?new T.InstancedBufferAttribute(values,a.itemSize,false,a.meshPerAttribute):
        new T.BufferAttribute(values,a.itemSize);
      streams.push({source:a,target,version:-1});
      g.setAttribute(name,target.setUsage(a.usage))
    }
  }
  for(let k=0;k<streams.length;k++){
    const stream=streams[k],{source,target}=stream;
    if(source.version===stream.version)continue;
    if(!source.normalized)target.array.set(source.array);
    else for(let i=0;i<source.count;i++)for(let j=0;j<source.itemSize;j++)
      target.array[i*source.itemSize+j]=source.getComponent(i,j);
    stream.version=source.version;
    target.needsUpdate=true
  }
}

export function gameMaterials(unmatched){
  const cache=new WeakMap(),signatures=new WeakMap();
  return function convert(mesh,src,display=true){
    if(Array.isArray(src))return src.map(material=>convert(mesh,material,display));
    if(!src?.isShaderMaterial||!mesh.geometry)return src;
    const g=mesh.geometry;
    prepareGeometry(g,mesh);
    let entries=cache.get(src);
    if(!entries){
      cache.set(src,entries=new Map());
      src.addEventListener('dispose',()=>{for(const m of entries.values())m.dispose();entries.clear()})
    }
    const u=src.uniforms;
    const sky=u.skyDome?.value,palette=u.palette?.value,crown=u.crowns?.value,detail=u.reliefMap?.value;
    const walls=u.wallGrid?.value,trees=u.treeGrid?.value,close=u.closeTex?.value,field=u.skyField?.value,plants=u.trees?.value,shoots=u.shoots?.value;
    // An indoor start may compile a visitor or a held item before the
    // outdoor shadow cameras or ray images exist.
    const cascades=!!(u.shadows?.value&&u.blockers?.value&&u.outsideMap?.value);
    const rayReady=!!u.rayReflection?.value;
    const last=signatures.get(mesh);
    if(last&&last.cascades===cascades&&last.rayReady===rayReady&&last.display===display&&last.instanceColor===mesh.instanceColor&&last.walls===walls&&last.trees===trees&&last.close===close&&last.field===field&&last.plants===plants&&last.shoots===shoots&&last.src===src&&last.g===g&&last.sky===sky&&last.palette===palette&&last.crown===crown&&last.detail===detail)return last.material;
    const key=[display,cascades,rayReady,hasFlag(mesh,src),!!mesh.isInstancedMesh,!!mesh.instanceColor,Object.keys(g.attributes).join(','),mesh.name==='Granite seating steps and level promenades',mesh.name==='Terrace tree wells and cast iron grates',walls?.id,trees?.id,close?.id,sky?.id,palette?.id,crown?.id,detail?.id,plants?.id,shoots?.id,field?.id].join('|');
    if(!entries.has(key)){
      const material=display?displayMaterial(mesh,src,unmatched):translate(mesh,src,false,unmatched);
      // Culling callbacks read highQuality from the draw material.
      material.uniforms=src.uniforms;
      entries.set(key,material)
    }
    const material=entries.get(key);
    signatures.set(mesh,{display,cascades,rayReady,instanceColor:mesh.instanceColor,src,g,walls,trees,close,field,plants,shoots,sky,palette,crown,detail,material});
    return material
  }
}
