import {Box3,Frustum,Matrix4,Vector3} from 'three';
import {floor,half,rise,inside,stair,portal,head,hall,lounge} from './redgym-plan.js';

// Two overlapping floor plans. From the stairwell the drill hall is only
// visible through the upper double door. From the gallery its tall opening
// into the lounge includes the clear glass above each door and table.
const box=(x,y,z,u,v,w)=>new Box3(new Vector3(x,y,z),new Vector3(u,v,w));
const up=box(portal-1.55,rise-.16,hall-.11,portal+1.55,rise+3.02,head+.12);
const down=box(portal-1.47,-.07,hall-.15,portal+1.47,3.61,head+.13);
const east=box(3.09,rise-.13,lounge.far-.28,3.72,rise+3.41,lounge.near+.29);
const west=box(-3.83,rise-.13,lounge.far-.28,-3.17,rise+3.67,lounge.near+.29);
const ground=1,lower=2,upper=4,msc=8,gallery=16,any=31;
const rooms={
  Lobby:ground,Passage:lower,Landing:ground|upper,Stair:ground,
  'Study tables':msc,'Reading seats':msc,'Gallery seating':gallery,Fan:upper,
  Glass:any,'Opal light':any
};
export function sightlines(group){
  const clip=new Matrix4(),view=new Frustum(),eye=new Vector3();
  const meshes=group.children.map(mesh=>{
    const name=mesh.userData.zone||mesh.name;
    const padding=name==='Opal light'?1.24:name==='Fan'?1.04:.125;
    const g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    return [mesh,rooms[name]||upper,g.boundingBox.clone().expandByScalar(padding)]
  });
  const looks=q=>view.intersectsBox(q);
  let seen=any;

  function cull(camera){
    if(!camera?.isPerspectiveCamera){
      seen=any;
      for(const [mesh]of meshes)mesh.visible=true;
      return
    }
    camera.updateWorldMatrix(true,false);
    group.updateWorldMatrix(true,false);
    clip.copy(camera.projectionMatrix);
    // Include the edges of slightly jittered photographic samples.
    clip.elements[0]*=.948;
    clip.elements[5]*=.948;
    clip.multiply(camera.matrixWorldInverse).multiply(group.matrixWorld);
    view.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
    eye.setFromMatrixPosition(camera.matrixWorld);
    const [x,z]=inside(eye.x,eye.z);
    const y=eye.y-floor;
    const rear=z<hall-.1;
    const high=y>rise-.164;
    const inHall=rear&&high;
    const inPassage=rear&&!high;
    const atStep=x>stair.start-.12||high;
    const headhouse=(!rear)||(inHall?looks(up):looks(down));
    seen=headhouse?ground:0;
    if(inPassage||(!inHall&&headhouse&&looks(down)))seen|=lower;
    if(inHall||(atStep&&looks(up)))seen|=upper;
    if(seen&upper){
      if(x>east.min.x||looks(east))seen|=msc;
      if(x<west.max.x||looks(west))seen|=gallery
    }
    for(const [mesh,mask,b]of meshes)mesh.visible=!!(mask&seen)&&looks(b)
  }
  // Actors keep their own frustum and distance checks. The room only
  // answers whether the corresponding side of the building is visible.
  function visibleAt(x,z,foot){
    const [u,v]=inside(x,z);
    if(v>hall)return !!(seen&ground);
    if(foot<half)return !!(seen&lower);
    if(v>lounge.far&&v<lounge.near){
      if(u>lounge.x)return !!(seen&msc);
      if(u< -3.458)return !!(seen&gallery)
    }
    return !!(seen&(Number.isFinite(foot)?upper:upper|lower))
  }
  return {cull,visibleAt}
}
