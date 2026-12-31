import {granite,treeWell,planter} from './game-quay.js';
import {sky,skybox,water,horizon,marineMaterial} from './game-lake.js';
import {actorMaterial} from './game-actors.js';
import {infrastructureMaterial} from './game-infrastructure.js';
import {kayakMaterial} from './game-kayak.js';
import {climateLit} from './campus-climate.js';
import {terrain,street} from './game-terrain.js';
import {litter,turf} from './game-meadow.js';
import {wildlifeMaterial} from './game-wildlife.js';
import {terraceMaterial} from './game-terrace.js';
import {crownMaterial} from './game-crowns.js';
import {leafSurface} from './campus-vegetation.js';
import {architecture} from './game-facades.js';
// Adapt the runtime's shared light uniforms and surveyed geometry directly.
// Keep the GLSL materials alive as owners of simulation state and textures.
import {minigameMaterial} from './minigames.js';
import {indoorMaterial} from './indoor-materials.js';
import * as T from 'three/webgpu';
import {attribute,output,cameraProjectionMatrix,cameraPosition,cameraViewMatrix,float,mix,
  positionGeometry,positionLocal,positionWorld,texture,uniform,uv,varying,vec2,vec3,vec4} from 'three/tsl';

const live=wrapper=>uniform(wrapper.value).onRenderUpdate(()=>wrapper.value);
const linear=rgb=>rgb.max(0).pow(2.2);

function surface(mesh,src,m){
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
  if(attrs.seed&&u.falling){
    const seed=attribute('seed','vec4'),snow=live(u.falling).greaterThan(.5),time=live(u.time);
    const wind=snow.select(vec3(.62,seed.w.mul(-.5).sub(1.25),.31),vec3(1.15,seed.w.mul(-1.7).sub(8.6),.52));
    const room=vec3(26,15,26),st=positionGeometry.xy.mul(2);
    const drift=vec3(time.mul(1.3).add(seed.w.mul(41)).sin(),0,time.mul(1.07).add(seed.w.mul(67)).cos());
    const pos=seed.xyz.mul(room).add(wind.mul(time)).add(snow.select(drift.mul(.27),vec3(0)));
    const p=pos.sub(cameraPosition).div(room).fract().sub(.5).mul(room).add(cameraPosition);
    const eye=cameraPosition.sub(p),d=eye.length();
    const up=vec3(cameraViewMatrix.element(0).y,cameraViewMatrix.element(1).y,cameraViewMatrix.element(2).y);
    const axis=snow.select(up.normalize(),wind.normalize()),across=axis.cross(eye).normalize();
    const size=snow.select(vec2(seed.w.mul(.019).add(.017)),vec2(d.mul(.0007).add(.0031),seed.w.mul(.2).add(.3)));
    m.positionNode=p.add(across.mul(st.x.mul(size.x))).add(axis.mul(st.y.mul(size.y)));
    const fade=d.smoothstep(.5,1.6).mul(d.smoothstep(8.5,12.8).oneMinus());
    const shape=snow.select(st.length().smoothstep(.25,1).oneMinus(),st.x.abs().oneMinus().mul(st.y.mul(st.y).oneMinus()));
    m.opacityNode=shape.mul(varying(fade)).mul(snow.select(float(.93),float(.44)));
    m.maskNode=positionWorld.y.greaterThanEqual(0).and(cameraPosition.y.greaterThanEqual(0));
    return climateLit(u,snow.select(vec3(.8,.82,.85),vec3(.66,.71,.76)),vec3(0))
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
  for(const name of ['board','inscription']){
    if(u[name]?.value?.isTexture&&attrs.uv){
      const decal=texture(u[name].value,uv());
      m.opacityNode=decal.a;m.alphaTest=.4;
      return base.mul(decal.rgb)
    }
  }
  if(mesh.name==='Terrace tree wells and cast iron grates'&&u.palette?.value?.isDataArrayTexture)return treeWell(m,u,base);
  if(!attrs.tile||!attrs.uv||!u.palette?.value?.isDataArrayTexture)return base;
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
  return base.mul(use.select(color,vec3(1)))
}

function translate(mesh,src){
  const room=minigameMaterial(mesh,src)??indoorMaterial(mesh,src)??infrastructureMaterial(mesh,src)??actorMaterial(mesh,src)??marineMaterial(mesh,src)??kayakMaterial(mesh,src)??wildlifeMaterial(mesh,src)??crownMaterial(mesh,src)??terraceMaterial(mesh,src);
  if(room)return room;
  const u=src.uniforms,skyOnly=src.vertexShader.includes('p.xyww')&&u.skyDome?.value;
  if(u.woods&&mesh.geometry.attributes.blockN)return horizon(u,src);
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
  else m.colorNode=linear(surface(mesh,src,m));
  return m
}

// Three lighting models work in linear space, but the survey's color
// attachment is display-referred. Convert once, before blending and MSAA
// so coverage at silhouettes and in mirrors is identical. Keep AO alpha.
function displayMaterial(mesh,src){
  const m=translate(mesh,src);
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
  if(mesh?.isInstancedMesh&&(mesh.userData.patch?.kind===2||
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

export function gameMaterials(){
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
    const last=signatures.get(mesh);
    if(last&&last.display===display&&last.instanceColor===mesh.instanceColor&&last.walls===walls&&last.trees===trees&&last.close===close&&last.field===field&&last.plants===plants&&last.shoots===shoots&&last.src===src&&last.g===g&&last.sky===sky&&last.palette===palette&&last.crown===crown&&last.detail===detail)return last.material;
    const key=[display,!!mesh.isInstancedMesh,!!mesh.instanceColor,Object.keys(g.attributes).join(','),mesh.name==='Granite seating steps and level promenades',mesh.name==='Terrace tree wells and cast iron grates',walls?.id,trees?.id,close?.id,sky?.id,palette?.id,crown?.id,detail?.id,plants?.id,shoots?.id,field?.id].join('|');
    if(!entries.has(key)){
      const material=display?displayMaterial(mesh,src):translate(mesh,src);
      // Culling callbacks read highQuality from the draw material.
      material.uniforms=src.uniforms;
      entries.set(key,material)
    }
    const material=entries.get(key);
    signatures.set(mesh,{display,instanceColor:mesh.instanceColor,src,g,walls,trees,close,field,plants,shoots,sky,palette,crown,detail,material});
    return material
  }
}
