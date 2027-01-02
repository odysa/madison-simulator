import {filmModels} from './film-models.js';
import * as T from 'three';
import {asset,imageFromBlob} from './game-assets.js';

// Two-tier avatar LOD thresholds (metres) with hysteresis to avoid boundary popping:
// High-detail meshes render within ~18 m. A smaller mesh of the same
// character takes over when one is available.
export const HERO_LOD_RANGE=18;
export const HERO_LOD_ENTER=17.4;
export const HERO_LOD_EXIT=18.6;

const GLB_MAGIC=0x46546c67;
const CHUNK_JSON=0x4e4f534a;
const CHUNK_BIN=0x004e4942;

const COMPONENT_ARRAYS={
  5120:Int8Array,
  5121:Uint8Array,
  5122:Int16Array,
  5123:Uint16Array,
  5125:Uint32Array,
  5126:Float32Array
};
const TYPE_COUNTS={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};

function paintTexture(image){
  const map=new T.Texture(image);
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=4;
  map.needsUpdate=true;
  return map
}

/**
 * Decode a spec-compliant glTF 2.0 .glb hero avatar built by scripts/build-hero-avatars.py.
 * Returns raw mesh attributes + embedded WebP Blobs so decoding works in both Node tests
 * (geometry-only) and browsers (with GPU textures).
 */
export function parseHeroGLB(buffer){
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.byteLength<28||view.getUint32(0,true)!==GLB_MAGIC||view.getUint32(4,true)!==2){
    throw new Error('Invalid hero avatar GLB header')
  }
  const jsonLen=view.getUint32(12,true);
  if(view.getUint32(16,true)!==CHUNK_JSON)throw new Error('Missing GLB JSON chunk');
  const gltf=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonLen)));
  const binHeader=20+jsonLen;
  const binLen=view.getUint32(binHeader,true);
  if(view.getUint32(binHeader+4,true)!==CHUNK_BIN)throw new Error('Missing GLB BIN chunk');
  const binStart=bytes.byteOffset+binHeader+8;
  const binBuf=bytes.buffer;

  const meshDef=gltf.meshes?.[0];
  const prim=meshDef?.primitives?.[0];
  const meta=meshDef?.extras?.madverse;
  if(!prim||!meta?.joints)throw new Error('Missing Madverse hero metadata in GLB');

  const accessor=idx=>{
    const acc=gltf.accessors[idx];
    const bv=gltf.bufferViews[acc.bufferView];
    const Ctor=COMPONENT_ARRAYS[acc.componentType];
    const size=TYPE_COUNTS[acc.type];
    const byteOffset=binStart+(bv.byteOffset||0)+(acc.byteOffset||0);
    const array=new Ctor(binBuf,byteOffset,acc.count*size);
    return {array,size,normalized:!!acc.normalized}
  };
  const attr=name=>{
    const {array,size,normalized}=accessor(prim.attributes[name]);
    return new T.BufferAttribute(array,size,normalized)
  };

  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',attr('POSITION'));
  geometry.setAttribute('normal',attr('NORMAL'));
  geometry.setAttribute('uv',attr('TEXCOORD_0'));
  geometry.setAttribute('region',attr('_REGION'));
  geometry.setAttribute('jointIds',attr('JOINTS_0'));
  geometry.setAttribute('weights',attr('WEIGHTS_0'));
  geometry.setAttribute('mimic',attr('_MIMIC'));
  const idxAcc=accessor(prim.indices);
  geometry.setIndex(new T.BufferAttribute(idxAcc.array,1));
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.94,0),1.45);
  geometry.name='Hero avatar '+meta.id;

  // Optional CPU-only ray indices reuse the visible crowd's attributes.
  const rayIndices=meta.rayIndices===undefined?null:accessor(meta.rayIndices).array;
  const imageSlice=i=>{
    const img=gltf.images?.[i];
    if(!img||img.bufferView==null)return null;
    const bv=gltf.bufferViews[img.bufferView];
    const start=binHeader+8+(bv.byteOffset||0);
    return {
      bytes:bytes.subarray(start,start+bv.byteLength),
      mimeType:img.mimeType||'image/webp'
    }
  };

  return {
    id:meta.id,
    hero:true,
    geometry,rayIndices,
    joints:meta.joints,
    opacity:!!meta.opacity,
    vertices:meta.vertices??geometry.attributes.position.count,
    triangles:meta.triangles??geometry.index.count/3,
    albedoSlice:imageSlice(0),
    surfaceSlice:imageSlice(1),
    byteLength:bytes.byteLength
  }
}

export async function decodeHeroGLB(buffer){
  const parsed=parseHeroGLB(buffer);
  const [albedoImg,surfaceImg]=await Promise.all([
    imageFromBlob(new Blob([parsed.albedoSlice.bytes],{type:parsed.albedoSlice.mimeType})),
    imageFromBlob(new Blob([parsed.surfaceSlice.bytes],{type:parsed.surfaceSlice.mimeType}))
  ]);
  return {
    id:parsed.id,
    hero:true,
    geometry:parsed.geometry,
    rayIndices:parsed.rayIndices,
    joints:parsed.joints,
    opacity:parsed.opacity,
    vertices:parsed.vertices,
    triangles:parsed.triangles,
    byteLength:parsed.byteLength,
    map:paintTexture(albedoImg),
    detail:paintTexture(surfaceImg)
  }
}

const PROFILE_MODELS={f14:'hero-f',m04:'m04',m16:'hero-m'};
const revision='?v=hero4';
const readAvatar=path=>asset(`art/hero-avatars/${path}.glb${revision}`,async r=>decodeHeroGLB(await r.arrayBuffer()));

export async function loadCrowdAvatars(){
  const models=await Promise.all(Object.keys(PROFILE_MODELS).map(async id=>{
    try{
      const model=await readAvatar(id+'-low');
      return {...model,id,low:true}
    }catch(e){
      console.warn('Could not load crowd avatar',id,e?.message||e);
      return null
    }
  }));
  return models.filter(Boolean)
}

export async function warmFilmAvatars(library){
  if(library)await Promise.all(Object.values(PROFILE_MODELS).map(key=>library.request(key)));
  return library
}

class HeroLibrary extends Map{
  constructor(compact){
    super();
    this.compact=compact;
    this.requested=new Set()
  }
  request(key){
    if(this.compact||this.requested.has(key))return;
    this.requested.add(key);
    return readAvatar(key).then(model=>this.set(key,model)).catch(e=>{
      console.warn('Could not load detailed avatar',key,e?.message||e);
    })
  }
}

// Per-character visual palettes for the two hero silhouettes so friends with
// different profiles remain immediately distinguishable side by side while
// preserving baked Cycles cloth folds, fabric weave, UW crest and skin/eye detail.
// `upper`: target sRGB garment color (or [0,0,0] to keep the native UW baked albedo).
// `lower`: denim/trouser tint multiplier. `hair`: strand tint multiplier. `skin`: complexion multiplier.
export const HERO_PALETTES={
  f14:{upper:[0,0,0],lower:[1,1,1],hair:[1,1,1],skin:[1,1,1]},
  f09:{upper:[0.16,0.34,0.58],lower:[0.76,0.78,0.84],hair:[1.15,0.92,0.72],skin:[1.02,1.00,0.99]},
  f04:{upper:[0.60,0.25,0.14],lower:[0.92,0.95,1.02],hair:[1.35,0.90,0.60],skin:[1.03,1.00,0.97]},
  f05:{upper:[0.70,0.12,0.16],lower:[0.72,0.74,0.78],hair:[0.62,0.52,0.46],skin:[0.94,0.86,0.78]},
  f07:{upper:[0.16,0.40,0.27],lower:[0.82,0.84,0.88],hair:[0.84,0.66,0.52],skin:[0.86,0.75,0.66]},
  m04:{upper:[0,0,0],lower:[1,1,1],hair:[1,1,1],skin:[1,1,1]},
  m11:{upper:[0.18,0.38,0.24],lower:[1.06,1.06,1.04],hair:[1.24,0.98,0.72],skin:[1.02,0.99,0.96]},
  m07:{upper:[0.58,0.13,0.17],lower:[0.72,0.74,0.78],hair:[0.68,0.56,0.48],skin:[0.92,0.84,0.76]},
  m16:{upper:[0,0,0],lower:[1,1,1],hair:[1,1,1],skin:[1,1,1]},
  m06:{upper:[0.54,0.19,0.15],lower:[0.68,0.70,0.74],hair:[0.78,0.62,0.50],skin:[0.82,0.70,0.60]},
  m09:{upper:[0.20,0.39,0.62],lower:[1.12,1.12,1.10],hair:[1.48,1.22,0.88],skin:[1.04,1.01,0.98]},
  m17:{upper:[0.24,0.26,0.30],lower:[0.66,0.68,0.72],hair:[0.52,0.44,0.40],skin:[0.68,0.55,0.46]},
  m20:{upper:[0.15,0.42,0.48],lower:[0.94,0.96,1.00],hair:[0.92,0.74,0.58],skin:[0.94,0.87,0.80]}
};

export function heroPalette(characterId){
  const p=characterId&&HERO_PALETTES[characterId];
  if(p)return p;
  return String(characterId).startsWith('m')?HERO_PALETTES.m04:HERO_PALETTES.f14
}

export async function loadHeroAvatars(compact=false){
  return new HeroLibrary(compact)
}

// Only profiles with their own matched close/distant pair are promoted. The two
// featured Terrace students (f14, m16) map to the original hero bodies; every
// other profile keeps its current near and distant assets until its pair ships,
// so nobody turns into a different person when crossing the detail threshold.
export function heroKeyForCharacter(characterId){
  return Object.hasOwn(PROFILE_MODELS,characterId)?PROFILE_MODELS[characterId]:null
}

export function selectHeroAsset(light,characterId,distance,currentlyHero=false){
  const heroes=light?.heroVisitors;
  const threshold=light?.film?filmModels.hero+(currentlyHero?4:0):currentlyHero?HERO_LOD_EXIT:HERO_LOD_ENTER;
  if(!heroes||!(distance<threshold))return null;
  const key=heroKeyForCharacter(characterId);
  if(!key)return null;
  const model=heroes.get(key);
  if(!model)heroes.request?.(key);
  return model||null
}
