import {indoorBatch} from './indoor-kernel.js';
import * as T from 'three';
import {indoorTexture} from './indoor-texture.js';
import {spawn,exits,counters,staff,origin,angle,floor} from './rathskeller-plan.js';
import {Workshop} from './rathskeller-frame.js';
import {parts} from './rathskeller-room.js';
import {roomMaterials} from './rathskeller-material.js';
import {firelight} from './rathskeller-fire.js';
import {sightlines} from './rathskeller-sight.js';
import {windowView} from './rathskeller-window.js';

const sheets=['light','sun','probes','tiles','prints'];
const yieldFrame=()=>new Promise(resolve=>setTimeout(resolve,0));

async function furnish(){
  const room=indoorBatch(new Workshop());
  let start=performance.now();
  for(const part of parts){
    part(room);
    if(performance.now()-start>28){
      await yieldFrame();
      start=performance.now()
    }
  }
  return room.end()
}

async function loadSheet(loader,name,anisotropy){
  const texture=await indoorTexture(loader,'inside/rath-'+name+'.webp');
  texture.name='Memorial Union '+name;
  texture.flipY=false;
  texture.colorSpace=T.NoColorSpace;
  if(name==='light'||name==='sun'){
    texture.minFilter=texture.magFilter=T.LinearFilter;
    texture.generateMipmaps=false
  }else if(name!=='probes')texture.anisotropy=anisotropy;
  texture.needsUpdate=true;
  return texture
}

function checkSheets(model,textures){
  for(const key of sheets){
    const {width,height}=textures[key].image;
    const [W,H]=key==='probes'?[1536,512]:key==='tiles'?[2048,1024]:key==='prints'?[2048,2048]:model.size;
    if(width!==W||height!==H)throw Error('Interior surface sheet is out of date: '+key)
  }
}

function pageMesh(page,materials){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(page.xyz,3));
  geometry.setAttribute('normal',new T.BufferAttribute(page.norm,3,true));
  geometry.setAttribute('coat',new T.BufferAttribute(page.finish,4,true));
  geometry.setAttribute('uv',new T.BufferAttribute(page.tex,2));
  geometry.setAttribute('sampleAt',new T.BufferAttribute(page.light,2));
  geometry.setIndex(new T.BufferAttribute(page.idx,1));
  // The room culler also needs the box. Derive both bounds in one
  // pass rather than rescanning hundreds of thousands of positions.
  geometry.computeBoundingBox();
  geometry.boundingSphere=geometry.boundingBox.getBoundingSphere(new T.Sphere());
  const glass=page.label==='windows';
  const mesh=new T.Mesh(geometry,glass?materials.windows:materials.solid);
  mesh.name=page.label;
  if(glass)mesh.renderOrder=2;
  return mesh
}

// This visit owns its buffers, indoor maps and shaders. It only reads the
// shared outdoor sky, tree and plant textures. Never dispose those uniforms.
function release(root,owned){
  root.removeFromParent();
  const shaders=new Set();
  root.traverse(node=>{
    if(node.geometry)node.geometry.dispose();
    if(node.material)shaders.add(node.material)
  });
  for(const shader of shaders)shader.dispose();
  for(const texture of owned)texture.dispose();
  root.clear();
  owned.length=0
}

function visit(root,owned,{stage,seats},uniforms,light,syncPiers){
  const {cull,visibleAt}=sightlines(root.children[0],root.children[1]);
  let active=true;
  let prior=light?.afternoon;
  return {
    staff:staff.map(p=>({...p})),seats,
    spawn:{...spawn},exits:exits.map(p=>({...p})),counters:counters.map(p=>({...p})),
    visibleAt:(x,z)=>active&&visibleAt(x,z),
    blocked:(x,z,r=.34)=>stage.blocked(x,z,r),
    tick(time,dt,camera){
      if(!active)return;
      syncPiers();
      cull(camera);
      uniforms.seconds.value=time;
      if(light?.afternoon!==prior){
        prior=light.afternoon;
        uniforms.late.value=prior?1:0
      }
    },
    dispose(){
      if(!active)return;
      active=false;
      release(root,owned)
    }
  }
}

/** Construct one continuous first-floor visit, in outdoor world coordinates. */
export async function createRathskeller({scene,renderer,compact=false,afternoon,light,world}){
  const root=new T.Group(),hall=new T.Group();
  root.name='Memorial Union';
  hall.name='Der Rathskeller, Der Stiftskeller and Lakeview Lounge';
  hall.position.set(origin.x,floor,origin.z);
  hall.rotation.y=-angle;
  root.add(hall);
  const loader=new T.TextureLoader(),owned=[];
  const anisotropy=compact?1:Math.min(4,renderer?.capabilities?.getMaxAnisotropy?.()||1);
  try{
    // Decode the maps concurrently with laying out chairs and cabinetry.
    // Settle every load so a failed transfer cannot retain a later texture.
    const work=sheets.map(name=>loadSheet(loader,name,anisotropy));
    const [assembled,...images]=await Promise.allSettled([furnish(),...work]);
    for(const item of images)if(item.status==='fulfilled')owned.push(item.value);
    const failed=[assembled,...images].find(item=>item.status==='rejected');
    if(failed)throw failed.reason;
    const room=assembled.value;
    const textures=Object.fromEntries(sheets.map((key,i)=>[key,images[i].value]));
    checkSheets(room,textures);
    const materials=roomMaterials(room,textures,compact,afternoon??light?.afternoon);
    for(const p of room.pages)hall.add(pageMesh(p,materials));
    firelight(hall,room,materials.uniforms);
    await yieldFrame();
    const view=windowView(root,world,light,materials.uniforms,compact);
    owned.push(...view.maps);
    scene.add(root);
    return visit(root,owned,room,materials.uniforms,light,view.syncPiers)
  }catch(error){
    release(root,owned);
    throw error
  }
}
