import * as T from 'three';
import {inflate} from './geo.js';
import {asset,imageFromBlob} from './game-assets.js';
import {CHARACTERS} from './characters.js';
import {loadCrowdAvatars} from './hero-avatars.js';

// Aligned streams are kept in one immutable array buffer. Per-visitor
// pose palettes live on the actor. This prevents a tessellated head or
// jacket from being duplicated for every instance of the same model.
export function decodeVisitors(bytes){
  const header=new DataView(bytes).getUint32(0,true);
  const list=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,header)));
  const models=new Map();
  let offset=4+header;
  const stream=(type,n,size,normalized=false)=>{
    const array=new type(bytes,offset,n*size);
    offset=(offset+array.byteLength+3)&~3;
    return new T.BufferAttribute(array,size,normalized)
  };
  for(const {id,joints,vertices:n,indices,opacity} of list){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',stream(Float32Array,n,3));
    geometry.setAttribute('normal',stream(Int8Array,n,3,true));
    geometry.setAttribute('uv',stream(Float32Array,n,2));
    geometry.setAttribute('region',stream(Uint8Array,n,1));
    geometry.setAttribute('jointIds',stream(Uint8Array,n,4));
    geometry.setAttribute('weights',stream(Uint8Array,n,4,true));
    geometry.setAttribute('mimic',stream(Uint8Array,n,4,true));
    geometry.setIndex(stream(Uint16Array,indices,1));
    geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.94,0),1.43);
    geometry.name='Campus visitor '+id;
    models.set(id,{id,geometry,joints,opacity})
  }
  // Far and near refer to exactly the same vertices, UV seams and joint
  // influences. Upload only a second element buffer for the distant mesh.
  for(const {id,farIndices} of list)if(farIndices){
    const model=models.get(id),{geometry}=model;
    const distant=new T.BufferGeometry();
    for(const [name,attr] of Object.entries(geometry.attributes))distant.setAttribute(name,attr);
    distant.setIndex(stream(Uint16Array,farIndices,1));
    distant.boundingSphere=geometry.boundingSphere;
    distant.name=geometry.name+' distant';
    model.distant=distant
  }
  if(offset!==bytes.byteLength)throw new Error('Unexpected character library length');
  return models
}

function paint(image,compact){
  const map=new T.Texture(image);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=compact?1:2;
  map.needsUpdate=true;
  return map
}
// Each WebP atlas is shared by all matching visitors. In UV coordinates
// the upper two thirds hold the body. The bottom row contains head and
// opacity, in that order. Detail maps include a corresponding roughness.
export function visitorTextures(buffer){
  const length=new DataView(buffer).getUint32(0,true);
  const index=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)));
  const files=new Map();
  let start=4+length;
  for(const [key,size] of index){
    if(files.has(key)||!Number.isSafeInteger(size)||size<12)throw Error('Invalid visitor texture index');
    const data=new Uint8Array(buffer,start,size);
    files.set(key,new Blob([data],{type:'image/webp'}));
    start+=size
  }
  if(start!==buffer.byteLength)throw Error('Unexpected visitor texture length');
  return files
}
// A partial transfer can still have HTTP status 200. Decode each stream
// inside its own retry boundary. Keep a successfully loaded rig or set of
// images while the other download recovers.
async function maps(response){
  const images=visitorTextures(await response.arrayBuffer());
  await Promise.all(Array.from(images,async ([id,blob])=>{
    images.set(id,await imageFromBlob(blob))
  }));
  return images
}

export async function loadVisitors(compact=false){
  // Avoid downloading and decoding two fallback archives when every profile
  // has a usable compact mesh. Preserve the original library's key order.
  const avatars=await loadCrowdAvatars();
  const ready=new Map(avatars.map(model=>[model.id,model]));
  if(CHARACTERS.every(({id})=>ready.has(id))){
    return new Map([...ready].sort(([a],[b])=>a<b?-1:a>b?1:0))
  }
  // Change both hosted cache keys together when garment masks or UVs change.
  const revision='?v=fall2';
  const [models,files]=await Promise.all([
    asset('world/visitors.gz'+revision,async r=>decodeVisitors(await inflate(r))),
    asset((compact?'art/compact/':'art/')+'visitors.bin'+revision,maps)
  ]);
  for(const [id,actor] of models){
    const color=files.get(id),surface=files.get(id+'-surface');
    if(!color||!surface)throw Error('Missing textures for '+id);
    actor.map=paint(color,compact);
    actor.detail=paint(surface,compact)
  }
  for(const avatar of avatars)models.set(avatar.id,avatar);
  return models
}
