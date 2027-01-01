import * as T from 'three';
import {origin,angle,floor,pose} from './college-plan.js';
import {upper} from './college-upper-plan.js';
import {look} from './college-upper-sight.js';
import {collegeMaterials} from './college-material.js';
import {contacts} from './college-contact.js';
import {sealGround} from './college-seams.js';
import {upperReveals} from './college-courtyard.js';
import {drawSigns,drawBoard,signSize} from './college-upper-signs.js';
import {Batch} from './mesh.js';

// Letters are drawn on this device, so there is no picture to load.
function lettering(draw,name){
  const canvas=typeof document!=='undefined'&&document.createElement('canvas');
  const sheet=canvas?new T.CanvasTexture(draw(canvas,name)):new T.DataTexture(new Uint8Array(4),1,1);
  sheet.name='College Library · '+(name||'lettering');
  sheet.flipY=false;sheet.colorSpace=T.NoColorSpace;
  sheet.generateMipmaps=true;sheet.minFilter=T.LinearMipmapLinearFilter;
  sheet.anisotropy=4;sheet.needsUpdate=true;
  return sheet
}

// A plain picture on a board. Both renderers know this material, and both
// read the sheet from the top down.
function picture(w,h,draw,name,owned){
  const map=lettering(draw,name),geometry=new T.PlaneGeometry(w,h),{uv}=geometry.attributes;
  for(let i=0;i<4;i++)uv.setY(i,1-uv.getY(i));
  // Rooms are drawn in display colors, so the sheet is not converted.
  map.colorSpace=T.NoColorSpace;owned.push(map);
  return {geometry,material:new T.MeshBasicMaterial({name:'College Library · '+name,map,color:0xf5f5f5,toneMapped:false})}
}
// Tells visitors on the first floor what is upstairs. It hangs beside the
// elevator doors.
export function directory(owned){
  const {geometry,material}=picture(...signSize('up'),drawBoard,'directory',owned),board=new T.Mesh(geometry,material);
  const at=pose(-18.95,20.56-.112);
  board.name='College Library · directory';
  board.position.set(at.x,floor+1.62,at.z);board.rotation.y=Math.PI-angle;
  return board
}
// The sign on the doors to the stairs, one picture for both.
export const stairSign=owned=>picture(...signSize('stairDoor'),drawBoard,'stairDoor',owned);
export const stairNumber=(letter,owned)=>picture(...signSize('1200'+letter),drawBoard,'1200'+letter,owned);

// The second floor has three light sheets of its own. All other surfaces
// come from the first floor, which is already here.
const names=['light','sun','probes'];
export async function furnish({root,outdoors,model,maps,load,piece,compact,afternoon,light,owned,open,staff}){
  const loads=await Promise.allSettled(names.map(name=>load('2f-'+name)));
  const fresh=loads.flatMap(r=>r.value??[]),own={};
  try{
    const failed=loads.find(r=>r.status==='rejected');
    if(failed)throw failed.reason;
    if(!open())throw Error('The library was closed during the ride.');
    for(const [i,name] of names.entries()){
      const tex=own[name]=fresh[i],[w,h]=name==='probes'?[1536,1024]:model.size;
      if(tex.image.width!==w||tex.image.height!==h)
        throw Error('The second floor '+name+' sheet has changed. Refresh to reload the library.');
      if(name!=='probes'){
        tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false
      }
      tex.needsUpdate=true
    }
  }catch(error){
    for(const tex of fresh)tex.dispose();
    throw error
  }
  own.letters=lettering(drawSigns);
  const materials=collegeMaterials(model,{...maps,...own},compact,afternoon,light);
  owned.push(...fresh,own.letters);
  if(materials.strips)owned.push(materials.strips);
  sealGround(model.pages);
  contacts(materials.solid,light?.visitors,model.seats,staff.filter(p=>p.y>=upper),model.cups,upper);
  const storey=new T.Group();
  storey.name='College Library · second floor';
  storey.position.set(origin.x,upper,origin.z);storey.rotation.y=-angle;
  storey.visible=false;
  for(const page of model.pages)storey.add(piece(page,materials));
  root.add(storey);
  const b=new Batch();upperReveals(b);
  const surrounds=b.mesh(outdoors.getObjectByName('College Library · court').material,false);
  surrounds.name='College Library · upper windows';
  surrounds.frustumCulled=false;surrounds.visible=false;
  outdoors.add(surrounds);
  return {root:storey,surrounds,u:materials.uniforms,sight:look(storey)}
}
