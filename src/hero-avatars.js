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
  // Upload both GLB sheets in image order. Visitor shaders convert only
  // texture lookups so the tangent frame and CPU reflections keep mesh UVs.
  map.flipY=false;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=4;
  map.needsUpdate=true;
  return map
}

/**
 * Decode a spec-compliant glTF 2.0 .glb hero avatar built by scripts/blender/pack-meshy-hero.py
 * (or scripts/blender/build-compact-avatars.py for compact tiers).
 * Returns raw mesh attributes + embedded WebP Blobs so decoding works in both Node tests
 * (geometry-only) and browsers (with GPU textures).
 */
export function parseHeroGLB(buffer){
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.byteLength<28||view.getUint32(0,true)!==GLB_MAGIC||view.getUint32(4,true)!==2){
    throw new Error('Invalid hero avatar GLB header')
  }
  if(view.getUint32(8,true)!==bytes.byteLength)throw Error('Incomplete avatar download');
  const jsonLen=view.getUint32(12,true);
  if(view.getUint32(16,true)!==CHUNK_JSON)throw new Error('Missing GLB JSON chunk');
  const gltf=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonLen)));
  const binHeader=20+jsonLen;
  const binLen=view.getUint32(binHeader,true);
  if(view.getUint32(binHeader+4,true)!==CHUNK_BIN)throw new Error('Missing GLB BIN chunk');
  if(binHeader+8+binLen!==bytes.byteLength)throw Error('Invalid avatar binary length');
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

const PROFILE_MODELS={m06:'m06',m17:'m17',m20:'m20',f04:'f04',f05:'f05',f09:'f09',m07:'m07',m09:'m09',m11:'m11',f07:'f07',f14:'hero-f',m04:'m04',m16:'hero-m'};
const revision=path=>path.endsWith('-low')?'?v=hero11':/^(m07|m09|m20)$/.test(path)?'?v=hero10':/^(f04|f05|m06)$/.test(path)?'?v=hero9':/^(f07|m17)$/.test(path)?'?v=hero8':/^(f09|m11)$/.test(path)?'?v=hero7':'?v=hero5';
const readAvatar=(path,expected=path)=>asset(`art/hero-avatars/${path}.glb${revision(path)}`,async r=>{
  const model=await decodeHeroGLB(await r.arrayBuffer());
  if(model.id!==expected)throw Error('Unexpected avatar for '+path);
  return model
});

export async function loadCrowdAvatars(){
  const models=await Promise.all(Object.keys(PROFILE_MODELS).map(async id=>{
    try{
      const model=await readAvatar(id+'-low',PROFILE_MODELS[id]);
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

// Each pair has its own baked colors. Zero upper color selects the
// original fabric, and unit multipliers leave the other regions unchanged.
export const HERO_PALETTES=Object.fromEntries(Object.keys(PROFILE_MODELS).map(id=>[
  id,{upper:[0,0,0],lower:[1,1,1],hair:[1,1,1],skin:[1,1,1]}
]));

export function heroPalette(characterId){
  return Object.hasOwn(HERO_PALETTES,characterId)?HERO_PALETTES[characterId]:HERO_PALETTES.f14
}

export async function loadHeroAvatars(compact=false){
  return new HeroLibrary(compact)
}

// The two original Terrace models retain their filenames. Unknown IDs
// must never download or switch to another person's close model.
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
