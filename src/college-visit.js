import {indoorBatch} from './indoor-kernel.js';
import * as T from 'three';
import {indoorTexture} from './indoor-texture.js';
import {origin,angle,floor,spawn,exits,counters,staff,areaAt} from './college-plan.js';
import {Library} from './college-frame.js';
import {parts} from './college-model.js';
import {upper,elevators,reflection,areaAt as upperArea} from './college-upper-plan.js';
import {parts as upperParts,UpperLibrary} from './college-upper.js';
import {furnish,directory} from './college-upstairs.js';
import {printSize} from './college-prints.js';
import {collegeMaterials} from './college-material.js';
import {views} from './college-sight.js';
import {sealGround} from './college-seams.js';
import {cutMats} from './indoor-mat.js';
import {contacts} from './college-contact.js';
import {outlook} from './college-outlook.js';

const sheets={light:null,sun:null,probes:[1536,512],matter:[2048,1024],prints:printSize,volumes:[2048,2048]};
const yieldThread=()=>new Promise(done=>setTimeout(done,0));
async function assemble(hall,parts){
  let start=performance.now();
  for(const part of parts){
    part(hall);
    if(performance.now()-start>21){
      await yieldThread();
      start=performance.now()
    }
  }
  return hall.finish()
}

async function pageTexture(loader,name){
  const tex=await indoorTexture(loader,'inside/hcw-'+name+'.webp');
  tex.name='College Library · '+name;
  tex.flipY=false;
  tex.colorSpace=T.NoColorSpace;
  return tex
}
function prepare(name,tex,size,compact,max){
  const [width,height]=sheets[name]||size;
  if(tex.image.width!==width||tex.image.height!==height)
    throw Error('The College Library '+name+' sheet has changed. Refresh to reload the library.');
  if(!sheets[name]){
    // These two maps contain adjacent, independent patches. Their sampling
    // points lie at texel centres. Mipmapping would leak across the joins.
    tex.minFilter=tex.magFilter=T.LinearFilter;
    tex.generateMipmaps=false
  }else if(name!=='probes'){
    tex.anisotropy=max;
    if(compact&&typeof document!=='undefined'){
      const scale=name==='prints'?.75:.5;
      const sheet=document.createElement('canvas');
      sheet.width=Math.round(scale*width);sheet.height=Math.round(scale*height);
      const c=sheet.getContext('2d',{alpha:false});
      if(c){
        c.imageSmoothingQuality='high';
        c.drawImage(tex.image,0,0,sheet.width,sheet.height);
        tex.image=sheet
      }
    }
  }
  tex.needsUpdate=true
}

function piece(page,materials){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(page.xyz,3));
  geometry.setAttribute('normal',new T.BufferAttribute(page.norm,3,true));
  geometry.setAttribute('coat',new T.BufferAttribute(page.finish,4,true));
  geometry.setAttribute('uv',new T.BufferAttribute(page.tex,2));
  geometry.setAttribute('sampleAt',new T.BufferAttribute(page.light,2));
  geometry.setIndex(new T.BufferAttribute(page.idx,1));
  geometry.computeBoundingBox();
  const mesh=new T.Mesh(geometry,page.glass?materials.glass:page.pierced?materials.pierced:materials.solid);
  mesh.name=page.label;
  mesh.userData.zone=page.zone;
  mesh.userData.glass=page.glass;
  // The aperture pass already tests each individual box.
  mesh.frustumCulled=false;
  mesh.renderOrder=page.glass?2:page.pierced?1:0;
  return mesh
}

function release(root,owned){
  root.removeFromParent();
  const unique=new Set(owned);
  root.traverse(o=>{
    if(o.geometry)unique.add(o.geometry);
    if(o.material)unique.add(o.material)
  });
  for(const item of unique)item.dispose();
  root.clear();owned.length=0
}

const copy=o=>({...o}),middle=(floor+upper)*.5;
// Walls, seats and readers of both floors are here from the start, so
// the map and friends never wait. Only the pictures arrive later.
export function storeys({stage,seats},second){
  return {
    upper,elevators:elevators.map(copy),seats:[...seats,...second.seats],
    readers:second.readers.map(([i,style])=>[seats.length+i,style]),
    areaAt:(x,z,foot)=>(foot>middle?upperArea:areaAt)(x,z),
    quietAt:(x,z,foot)=>foot>middle&&reflection(x,z),
    floorAt:(x,z,foot)=>foot>middle?upper:floor,
    blocked:(x,z,r=.34,foot)=>(foot>middle?second.stage:stage).blocked(x,z,r)
  }
}
function interior(root,owned,hall,outdoors,model,u,light,syncPiers,second,board){
  let sight=views(hall,outdoors,model.screens);
  let prior=light?.afternoon;
  let above=null,pending=null,up=false;
  const failed=error=>{
    throw Object.assign(error,{notice:'Could not load the second floor. Try again.'})
  };
  return {
    ...storeys(model,second.model),
    spawn:copy(spawn),exits:exits.map(copy),counters:counters.map(copy),staff:staff.map(copy),
    visibleAt:(x,z,y)=>!!sight&&(y>middle?!!above?.root.visible:hall.visible&&sight.visibleAt(x,z)),
    prepare(y){
      if(above||!(y>middle))return;
      return pending??=second.open(()=>!!sight).then(v=>{above=v},failed).finally(()=>{pending=null})
    },
    tick(time,dt,camera){
      if(!sight)return;
      syncPiers?.();
      if(camera)up=!!above&&camera.position.y>upper-.5;
      hall.visible=board.visible=!up;
      if(above){
        above.root.visible=above.surrounds.visible=up;
        above.u.seconds.value=time
      }
      if(up)above.cull(camera,outdoors);
      else sight.cull(camera);
      u.seconds.value=time;
      if(light?.afternoon!==prior){
        prior=light.afternoon;
        u.late.value=prior?1:0
      }
      if(above)above.u.late.value=u.late.value
    },
    dispose(){
      if(!sight)return;
      sight=null;syncPiers=null;
      release(root,owned)
    }
  }
}

// All geometry uses one metre grid and one registration to the surveyed
// entrance. Nothing in this scene participates in outdoor collision.
export async function createCollege({scene,renderer,compact=false,afternoon,light,world}){
  const root=new T.Group(),hall=new T.Group(),outdoors=new T.Group();
  root.name='Helen C. White Hall';
  hall.name='College Library · first floor';
  outdoors.name='View from College Library';
  hall.position.set(origin.x,floor,origin.z);
  hall.rotation.y=-angle;
  outdoors.renderOrder=10;
  root.add(hall,outdoors);
  const owned=[];
  try{
    const loader=new T.TextureLoader(),names=Object.keys(sheets);
    const max=compact?1:Math.min(4,renderer?.capabilities?.getMaxAnisotropy?.()||1);
    const loads=names.map(name=>pageTexture(loader,name));
    const result=await Promise.allSettled([assemble(indoorBatch(new Library()),parts),...loads]);
    for(const t of result.slice(1))if(t.status==='fulfilled')owned.push(t.value);
    const failed=result.find(r=>r.status==='rejected');
    if(failed)throw failed.reason;
    const model=result[0].value,storey=await assemble(indoorBatch(new UpperLibrary()),upperParts);
    const maps={};
    for(const [i,name] of names.entries()){
      maps[name]=owned[i];
      prepare(name,maps[name],model.size,compact,max)
    }
    const materials=collegeMaterials(model,maps,compact,afternoon??light?.afternoon);
    if(materials.strips)owned.push(materials.strips);
    sealGround(model.pages);
    cutMats(model.pages,printSize);
    contacts(materials.solid,light?.visitors,model.seats,staff,model.cups);
    for(const part of model.pages)hall.add(piece(part,materials));
    await yieldThread();
    const syncPiers=await outlook(outdoors,world,light,materials.uniforms,compact,owned);
    const second={model:storey,open:open=>furnish({root,outdoors,model:storey,maps,piece,compact,light,owned,open,
      load:name=>pageTexture(loader,name),afternoon:!!materials.uniforms.late.value})};
    const board=directory(owned);root.add(board);
    const visit=interior(root,owned,hall,outdoors,model,materials.uniforms,light,syncPiers,second,board);
    scene.add(root);
    return visit
  }catch(error){
    release(root,owned);
    throw error
  }
}
