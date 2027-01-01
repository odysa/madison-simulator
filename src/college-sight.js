import {Box3,Frustum,Matrix4,Vector3} from 'three';
import {local} from './college-plan.js';
import {mat} from './college-frame.js';
import {crop} from './college-upper-sight.js';

// Propagate visibility through the glass doorways, including the clear
// spaces on either side of each door. A deliberately generous overlap
// keeps the trim and hanging signs visible on entry.
const center=1,lobby=2,west=4,north=8,east=16,all=31;
function location(x,z){
  let bits=0;
  if(x>=-20.31&&x<=20.32)bits|=center;
  if(x<=-18.92&&x>=-25.31&&z>=15.73&&z<=21.22)bits|=lobby;
  if(x<=-23.51&&z>=15.72)bits|=west;
  if(x<=-18.94&&z<=17.11)bits|=north;
  if(x>=18.91)bits|=east;
  return bits||all
}
function room(zone,name){
  if(zone==='east')return east;
  if(zone==='center')return name==='College Library · main doors'?center|lobby:center;
  if(name.startsWith('1193'))return north;
  if(name.startsWith('1191')||name.startsWith('Stacks · '))return west;
  return west|lobby|north
}
const portals=[
  [center,lobby,-20.37,16.16,-18.89,21.21],
  [lobby,north,-24.96,15.69,-18.91,17.11],
  [lobby,west,-25.14,15.73,-23.48,21.18],
  [center,east,18.91,16.56,20.37,21.24]
].map(([a,b,x,z,u,v])=>[a|b,new Box3(new Vector3(x,-.12,z),new Vector3(u,3.35,v))]);

// Project a box onto the plane separating it from the eye. The resulting
// interval must overlap a doorway, or fit completely behind a solid back
// panel for the corresponding stack to be hidden. Empty shelves count as
// opaque only through the full height steel spine inside a range.
function across(u,v,wall,lo,hi,a,b,c,d,solid){
  const far=wall-u;
  if(far>0?a<wall+.19:b>wall-.19)return true;
  if(Math.abs(far)<.17)return true;
  const s=far/(a-u),t=far/(b-u);
  const m=v+Math.min((c-v)*s,(c-v)*t);
  const n=v+Math.max((d-v)*s,(d-v)*t);
  return solid?m<lo||n>hi:m<=hi&&n>=lo
}
function through(x,z,a,b){
  return across(x,z,-19.65,16.1,21.23,a.x,b.x,a.z,b.z,false)&&
         across(x,z,19.62,16.48,21.24,a.x,b.x,a.z,b.z,false)
}
function hidden(rows,box,x,z){
  const a=box.min,b=box.max;
  for(const {cross,at,lo,hi} of rows){
    const open=cross?
      across(x,z,at,lo,hi,a.x,b.x,a.z,b.z,true):
      across(z,x,at,lo,hi,a.z,b.z,a.x,b.x,true);
    if(!open)return true
  }
  return false
}

export function views(hall,outside,screens=[]){
  const rows=[],walls=[],windows=[];
  const tmp=new Vector3();
  for(const mesh of hall.children){
    const g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    const raw=g.boundingBox;
    const area=room(mesh.userData.zone,mesh.name);
    const shelf=mesh.name.startsWith('Stacks · ');
    walls.push({mesh,area,shelf,raw,box:raw.clone().expandByScalar(.162)});
    if(shelf){
      const a=raw.min,b=raw.max,cross=b.z-a.z>b.x-a.x;
      const cut=cross?'x':'z',along=cross?'z':'x';
      rows.push({cross,at:(a[cut]+b[cut])*.5,lo:a[along]+.16,hi:b[along]-.16})
    }
    if(mesh.userData.glass){
      const co=g.attributes.coat.array,points=g.attributes.position;
      for(let i=0;i<points.count;i+=4){
        if(co[i*4+3]!==mat.pane)continue;
        const box=new Box3();
        for(let j=i;j<i+4;j++)box.expandByPoint(tmp.fromBufferAttribute(points,j));
        const id=area===(west|lobby|north)?box.max.z<16.43?north:west:area;
        windows.push([id,box.expandByScalar(.224)])
      }
    }
  }
  const frame=new Frustum(),clip=new Matrix4();
  let active=all,eye;
  // From the stairs the hall is seen through a door, which takes up only
  // the part `view` of the picture.
  function cull(camera,view){
    if(!camera?.isPerspectiveCamera){
      active=all;eye=null;outside.visible=true;
      for(const {mesh} of walls)mesh.visible=true;
      return
    }
    hall.updateWorldMatrix(true,false);
    camera.updateWorldMatrix(true,false);
    clip.copy(camera.projectionMatrix);
    clip.elements[0]*=.954;clip.elements[5]*=.954;
    clip.multiply(camera.matrixWorldInverse).multiply(hall.matrixWorld);
    if(view)crop(clip,view);
    frame.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
    tmp.setFromMatrixPosition(camera.matrixWorld);
    eye=local(tmp.x,tmp.z);
    const [x,z]=eye;
    active=location(x,z);
    let last;
    do{
      last=active;
      for(const [join,opening] of portals){
        if((active&join)&&frame.intersectsBox(opening))active|=join
      }
    }while(last!==active);
    for(const {mesh,area,shelf,raw,box} of walls){
      mesh.visible=!!(active&area)&&frame.intersectsBox(box)&&through(x,z,box.min,box.max);
      if(mesh.visible&&(hidden(screens,raw,x,z)||shelf&&hidden(rows,raw,x,z)))mesh.visible=false
    }
    outside.visible=windows.some(([id,box])=>(active&id)&&frame.intersectsBox(box)&&
      through(x,z,box.min,box.max)&&!hidden(screens,box,x,z))
  }
  const actor={min:new Vector3(),max:new Vector3()};
  function visibleAt(x,z){
    if(!eye)return true;
    const [u,v]=local(x,z);
    if(!(active&location(u,v)))return false;
    actor.min.set(u-.916,0,v-.916);
    actor.max.set(u+.916,2.31,v+.916);
    return !hidden(screens,actor,eye[0],eye[1])
  }
  return {cull,visibleAt}
}
