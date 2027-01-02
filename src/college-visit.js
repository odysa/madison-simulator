import {indoorBatch} from './indoor-kernel.js';
import * as T from 'three';
import {college} from '#madison/world/levels/campus/interiors/interiors.js';
import {origin,angle,floor,local,pose,spawn,exits,counters,staff,areaAt} from './college-plan.js';
import {Library} from './college-frame.js';
import {parts} from './college-model.js';
import {upper,elevators,reflection,areaAt as upperArea} from './college-upper-plan.js';
import {Stairwells,stairs,east,line,stairAt,rise,stairways} from './college-stairs-plan.js';
import {helper} from './college-upper-east.js';
import {parts as upperParts,UpperLibrary} from './college-upper.js';
import {furnish,directory,stairSign,stairNumber} from './college-upstairs.js';
import {StairDoors,openDoors} from './college-stair-doors.js';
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
  const tex=await college[name].load(loader);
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
// Walls, stairs, seats and readers of both floors are here from the start,
// so the map and friends never wait. Only the pictures arrive later.
const attendant={room:'media-lab',...pose(helper.x,helper.z,helper.yaw),y:upper,tableY:upper+helper.table,reach:helper.reach};
export function storeys({stage,seats},second,wells=new Stairwells()){
  const high=foot=>foot>middle;
  return {
    upper,stairways,elevators:elevators.map(copy),seats:[...seats,...second.seats],
    staff:[...staff,attendant].map(copy),
    readers:second.readers.map(([i,style])=>[seats.length+i,style]),
    areaAt(x,z,foot){
      const s=stairAt(...local(x,z));
      return s?s.name:(high(foot)?upperArea:areaAt)(x,z)
    },
    quietAt:(x,z,foot)=>high(foot)&&reflection(x,z),
    floorAt(x,z,foot){
      const [u,v]=local(x,z),s=stairAt(u,v);
      return s?floor+rise(s,u,v,high(foot)):high(foot)?upper:floor
    },
    blocked(x,z,r=.34,foot){
      const [u,v]=local(x,z);
      return wells.blocked(u,v,r,foot)||!stairAt(u,v)&&(high(foot)?second.stage:stage).blocked(x,z,r)
    }
  }
}
const foot=stairs.map(s=>{const {x,z}=pose(east(s,s.down),line);return {x,z}});
function interior(root,owned,hall,outdoors,model,u,light,syncPiers,second,board,doors,still){
  let sight=views(hall,outdoors,model.screens);
  let prior=light?.afternoon;
  let above=null,pending=null,up=false,waited=0,failures=0;
  const wells=new Stairwells(),plan=storeys(model,second.model,wells);
  wells.open=false;
  const failed=error=>{
    throw Object.assign(error,{notice:'Could not load the second floor. Try again.'})
  };
  const fetch=()=>pending??=second.open(()=>!!sight).then(v=>{above=v;wells.open=true;failures=0},failed).finally(()=>{pending=null});
  // The rest of the building arrives when somebody comes close to a stair
  // door, so nobody climbs to an empty floor. The door opens after that.
  function approach(dt,camera){
    const near=foot.map(p=>camera.position.y<upper-.5?Math.hypot(camera.position.x-p.x,camera.position.z-p.z):Infinity);
    if(!above&&!pending&&Math.min(...near)<6){
      waited+=dt;
      if(waited>(failures?5:.2)){waited=0;fetch().catch(()=>{failures++})}
    }
    return near.map((d,i)=>{
      const {u:x,v:z}=at(camera),s=stairAt(x,z);
      return d<3.4||s===stairs[i]||doors.doors[i].open>0&&d<7
    })
  }
  const at=({position:p})=>{const [u,v]=local(p.x,p.z);return {u,v}};
  return {
    ...plan,
    areaAt(x,z,y){
      if(!above&&!(y>middle)&&foot.some(p=>Math.hypot(p.x-x,p.z-z)<2.6))
        return failures&&!pending?'Could not load the second floor. Trying again':'Stairs · opening the door';
      return plan.areaAt(x,z,y)
    },
    spawn:copy(spawn),exits:exits.map(copy),counters:counters.map(copy),
    visibleAt(x,z,y){
      if(!sight)return false;
      const [u,v]=local(x,z),stair=stairAt(u,v);
      if(stair||y>middle)return !!above&&above.sight.visibleAt(u,(y??floor)-upper,v);
      return hall.visible&&sight.visibleAt(x,z)
    },
    prepare(y,p){
      if(above||!(y>middle)&&!(p&&stairAt(...local(p.x,p.z))))return;
      return fetch()
    },
    tick(time,dt,camera){
      if(!sight)return;
      syncPiers?.();
      if(camera){
        up=!!above&&camera.position.y>upper-.5;
        doors.tick(dt,approach(dt,camera),!!above,still?.())
      }
      let hallView=null,within=!up;
      if(above){
        // From the hall one sees the stairs, and from the stairs both floors.
        const p=camera&&at(camera),inside=p&&stairAt(p.u,p.v),low=!up&&!inside;
        if(low)sight.cull(camera);
        const view=low&&outdoors.visible;
        const panes=above.sight.cull(camera,up,zone=>{
          const i=stairs.findIndex(s=>'stairs-'+s.letter===zone);
          return doors.doors[i].open>0&&sight.visibleAt(foot[i].x,foot[i].z)
        });
        within=above.sight.seen.has('hall');hallView=above.sight.seen.get('hall')?.rect;
        hall.visible=within;
        if(within&&!low)sight.cull(camera,hallView);
        const beyond=low?view:within&&outdoors.visible;
        above.surrounds.visible=panes;
        outdoors.visible=panes||beyond;
        above.root.visible=above.root.children.some(o=>o.visible);
        above.u.seconds.value=time
      }else{hall.visible=true;sight.cull(camera)}
      board.visible=hall.visible;
      doors.root.visible=hall.visible||!!above&&stairs.some(s=>above.sight.seen.has('stairs-'+s.letter));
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
export async function createCollege({scene,renderer,compact=false,afternoon,light,world,still}){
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
    const materials=collegeMaterials(model,maps,compact,afternoon??light?.afternoon,light);
    if(materials.strips)owned.push(materials.strips);
    openDoors(model);
    sealGround(model.pages);
    cutMats(model.pages,printSize);
    contacts(materials.solid,light?.visitors,model.seats,staff,model.cups);
    for(const part of model.pages)hall.add(piece(part,materials));
    await yieldThread();
    const syncPiers=await outlook(outdoors,world,light,materials.uniforms,compact,owned);
    const second={model:storey,open:open=>furnish({root,outdoors,model:storey,maps,piece,compact,light,owned,open,staff:[attendant],
      load:name=>pageTexture(loader,name),afternoon:!!materials.uniforms.late.value})};
    const board=directory(owned),doors=new StairDoors(model,materials.solid,stairSign(owned),stairs.map(s=>stairNumber(s.letter,owned)));root.add(board,doors.root);
    const visit=interior(root,owned,hall,outdoors,model,materials.uniforms,light,syncPiers,second,board,doors,still);
    scene.add(root);
    return visit
  }catch(error){
    release(root,owned);
    throw error
  }
}
