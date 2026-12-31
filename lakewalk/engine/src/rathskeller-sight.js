// The side bars, lake gallery and servery are often entirely behind a
// visitor or behind a solid masonry wall. Test the connecting openings,
// including the chance of seeing another room through two sets of glass.
// All bounds are local metres, padded beyond the mouldings.
import {Box3,Vector3,Frustum,Matrix4} from 'three';
import {inside} from './rathskeller-plan.js';

const hall=1,bay=2,pool=4,cafe=8,lake=16,terrace=32;
const area={
  'Der Rathskeller':hall,'Oak tables':hall,'Rathskeller steins':hall,'Hearths':hall,
  Rotunda:bay,'Bayside tables':bay,
  'Der Stiftskeller':pool,'Stiftskeller seating':pool,'Stiftskeller steins':pool,'Stiftskeller service':pool,
  Servery:cafe,'Rathskeller service':cafe,
  'Lakeview Lounge':lake,'Lakeview seating':lake,'Lakeview service':lake,
  windows:terrace
};

function opening(x,z,u,v,h=3.82){
  return new Box3(new Vector3(x,-.08,z),new Vector3(u,h,v))
}
const arch=opening(-8.78,-1.03,8.78,1.04,4.54);
const pass=opening(-9.34,5.72,-8.04,9.02,3.38);
const rear=opening(-9.36,-.12,-7.97,14.12,4.54);
const queue=opening(8.03,-.12,9.39,14.21,4.54);
const partyWall=opening(-10.06,-2.18,-8.54,-1.21);
const stage=opening(-3.892,-.01,3.892,1.99,4.33);
const entrance=opening(10.73,-1.82,14.54,.31,3.94);
const lounge=opening(13.93,-5.08,14.59,-1.48);

function here(x,z){
  let rooms=0;
  if(x> -9.35&&x<9.38&&z>=-1.16)rooms|=hall;
  if(x> -10.37&&x<14.68&&z<.97)rooms|=bay;
  if(x< -8.01&&z> -1.96)rooms|=pool;
  if(x>8.03&&z>-.37)rooms|=cafe;
  if(x>13.89&&z< -1.29)rooms|=lake;
  return rooms||63
}

// Detect glass from the generated panes, once. This also handles both
// angled return doors and all nine sections of the curved north wall.
function glazing(mesh){
  const coords=mesh.geometry.attributes.position,list=[];
  const v=new Vector3();
  for(let i=0;i<coords.count;i+=4){
    const box=new Box3();
    for(let j=i;j<i+4;j++)box.expandByPoint(v.fromBufferAttribute(coords,j));
    const room=box.min.x>14?lake:box.min.z> -2?pool:bay;
    list.push([room,box.expandByScalar(.14)])
  }
  return list
}

export function sightlines(interior,outside){
  const panes=glazing(interior.getObjectByName('windows'));
  const meshes=[];
  for(const item of interior.children){
    const room=area[item.name];
    if(!room)continue;
    const g=item.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    meshes.push([item,room,g.boundingBox.clone().expandByScalar(.12)])
  }
  const clip=new Matrix4(),f=new Frustum(),point=new Vector3();
  const looks=b=>f.intersectsBox(b);
  let visible=63;
  const visibleAt=(x,z)=>Boolean(visible&here(...inside(x,z)));
  function cull(camera){
    if(!camera?.isPerspectiveCamera){
      visible=63;
      outside.visible=true;
      for(const [mesh] of meshes)mesh.visible=true;
      return
    }
    camera.updateWorldMatrix(true,false);
    interior.updateWorldMatrix(true,false);
    clip.copy(camera.projectionMatrix);
    // Leave room for post-projection jitter on multisampled photographs.
    clip.elements[0]*=.94;
    clip.elements[5]*=.94;
    clip.multiply(camera.matrixWorldInverse).multiply(interior.matrixWorld);
    f.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
    point.setFromMatrixPosition(camera.matrixWorld);
    const [x,z]=inside(point.x,point.z);
    let seen=here(x,z),windows=0;
    for(const [room,box] of panes)if(looks(box))windows|=room;
    const a=looks(arch),b=looks(pass),c=looks(queue),d=looks(entrance),e=looks(lounge);
    // Propagate until no new opening can lead to another room.
    let prev;
    do{
      prev=seen;
      if(a&&(seen&(hall|bay)))seen|=hall|bay;
      if(b&&(seen&(hall|pool)))seen|=hall|pool;
      if(c&&(seen&(hall|cafe)))seen|=hall|cafe;
      if(d&&(seen&(bay|cafe)))seen|=bay|cafe;
      if(e&&(seen&(bay|lake)))seen|=bay|lake;
      if(windows&seen)seen|=terrace|windows
    }while(seen!==prev);
    // The arch backs and the projecting stage still face the adjoining
    // rooms even when the opening itself falls just out of view.
    const backs=(seen&pool)&&looks(rear);
    const join=(seen&(pool|bay))&&looks(partyWall);
    const apron=(seen&hall)&&looks(stage);
    for(const [mesh,room,bounds] of meshes){
      mesh.visible=Boolean(((seen&room)||(backs&&mesh.name==='Der Rathskeller')||
        (join&&mesh.name==='Der Stiftskeller')||((join||apron)&&mesh.name==='Rotunda'))&&looks(bounds))
    }
    outside.visible=Boolean(seen&terrace);
    visible=seen
  }
  return {cull,visibleAt}
}
