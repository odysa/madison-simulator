import {Box3,Frustum,Matrix4,Vector3,Vector4} from 'three';
import {storey,ceiling} from './college-upper-plan.js';
import {stairs,stairAt,east,leaf,line,doorHeight} from './college-stairs-plan.js';
import {mat} from './college-frame.js';

// Which pages of the second floor and the stairs are in sight. Every room
// is entered through a few flat openings. What lies beyond one is drawn
// only inside the part of the picture that the opening takes up. Heights
// count from the second floor, so the first is at -4.16.
const full=[-1,-1,1,1];
// [room before, room behind, axis across the opening, where, from, to, bottom, top]
const openings=[
  ['west','center','x',-14.04,18.06,20.56,0,ceiling],
  ['center','east','x',19.62,18.06,20.56,0,ceiling],
  ...stairs.flatMap(s=>[[s.up,0,2.25,'center'],[s.down,-storey,doorHeight,'hall']].map(([a,y,h,room])=>
    [room,'stairs-'+s.letter,'z',line,east(s,a)-leaf,east(s,a)+leaf,y,y+h]))
].map(([a,b,axis,at,l,r,y,t])=>({a,b,axis,at,l,r,y,t,
  ring:[[l,y],[r,y],[r,t],[l,t]].map(([u,v])=>axis==='x'?[at,v,u]:[u,v,at])}));
export function roomAt(x,y,z){
  const s=stairAt(x,z);
  return s?'stairs-'+s.letter:y< -.5?'hall':x< -14.04?'west':x<19.62?'center':'east'
}

// Magnify one part of the picture until it fills the whole frame.
export function crop(clip,[l,b,r,t]){
  const e=clip.elements,sx=2/(r-l),sy=2/(t-b);
  for(let i=0;i<16;i+=4){
    e[i]=(e[i]-e[i+3]*(l+r)*.5)*sx;
    e[i+1]=(e[i+1]-e[i+3]*(b+t)*.5)*sy
  }
  return clip
}
const p=new Vector4();
// The part of the picture an opening takes up, or nothing.
function windowOf(o,clip,eye,[l,b,r,t]){
  const cross=o.axis==='x',u=cross?eye.z:eye.x,far=Math.abs(eye[o.axis]-o.at);
  if(far<.4&&u>o.l-.4&&u<o.r+.4&&eye.y>o.y&&eye.y<o.t+.4)return [l,b,r,t];
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  const ring=o.ring.map(q=>p.set(...q,1).applyMatrix4(clip).toArray());
  for(let i=0;i<4;i++){
    const a=ring[i],c=ring[(i+1)%4],list=a[3]>.02?[a]:[];
    if(a[3]>.02!==c[3]>.02){const f=(.02-a[3])/(c[3]-a[3]);list.push(a.map((v,k)=>v+(c[k]-v)*f))}
    for(const [x,y,,w] of list){x0=Math.min(x0,x/w);x1=Math.max(x1,x/w);y0=Math.min(y0,y/w);y1=Math.max(y1,y/w)}
  }
  const box=[Math.max(l,x0),Math.max(b,y0),Math.min(r,x1),Math.min(t,y1)];
  if(box[2]-box[0]>.001&&box[3]-box[1]>.001)return box
}

export function look(storeyRoot){
  const pages=[],windows=[],v=new Vector3();
  for(const mesh of storeyRoot.children){
    const {zone,glass}=mesh.userData;
    pages.push([mesh,zone,mesh.geometry.boundingBox.clone().expandByScalar(.162)]);
    if(!glass)continue;
    const {coat,position}=mesh.geometry.attributes;
    for(let i=0;i<position.count;i+=4){
      if(coat.array[i*4+3]!==mat.pane)continue;
      const box=new Box3();
      for(let j=i;j<i+4;j++)box.expandByPoint(v.fromBufferAttribute(position,j));
      windows.push([zone,box.expandByScalar(.224)])
    }
  }
  const clip=new Matrix4(),inverse=new Matrix4(),eye=new Vector3(),actor=new Box3(),seen=new Map();
  let all=false;
  // Without a picture to work with, everything on the visitor's side is
  // drawn: the second floor with its stairs, or the first.
  function everything(up){
    all=true;seen.clear();
    for(const zone of up?['west','center','east',...stairs.map(s=>'stairs-'+s.letter)]:['hall'])seen.set(zone,{rect:full});
    for(const [mesh] of pages)mesh.visible=up;
    return up
  }
  // Returns whether the view from the upper windows is needed. `through`
  // says for each stair whether its door on the first floor is open and in
  // sight. That matters only to somebody in the hall.
  function cull(camera,up,through){
    if(!camera?.isPerspectiveCamera)return everything(up);
    all=false;seen.clear();
    storeyRoot.updateWorldMatrix(true,false);camera.updateWorldMatrix(true,false);
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(storeyRoot.matrixWorld).invert());
    clip.copy(camera.projectionMatrix);clip.elements[0]*=.954;clip.elements[5]*=.954;
    clip.multiply(camera.matrixWorldInverse).multiply(storeyRoot.matrixWorld);
    const start=roomAt(eye.x,eye.y,eye.z),queue=[start];
    seen.set(start,{rect:full});
    while(queue.length){
      const room=queue.shift(),{rect}=seen.get(room);
      for(const o of openings){
        const low=o.a===room;
        if(!low&&o.b!==room)continue;
        if(low?eye[o.axis]>o.at+.3:eye[o.axis]<o.at-.3)continue;
        const next=low?o.b:o.a;
        if(next===start||room==='hall'&&!through(next))continue;
        const view=windowOf(o,clip,eye,rect);
        if(!view)continue;
        const old=seen.get(next)?.rect;
        if(old&&old[0]<=view[0]&&old[1]<=view[1]&&old[2]>=view[2]&&old[3]>=view[3])continue;
        seen.set(next,{rect:old?[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(old[i],view[i])):view});
        queue.push(next)
      }
    }
    for(const view of seen.values())
      view.frame=new Frustum().setFromProjectionMatrix(crop(clip.clone(),view.rect),camera.coordinateSystem,camera.reversedDepth);
    const shows=(zone,box)=>!!seen.get(zone)?.frame.intersectsBox(box);
    for(const [mesh,zone,box] of pages)mesh.visible=shows(zone,box);
    return windows.some(([zone,box])=>shows(zone,box))
  }
  return {cull,seen,
    visibleAt(x,y,z){
      const view=seen.get(roomAt(x,y+.1,z));
      if(!view||all)return !!view;
      actor.min.set(x-.916,y-.1,z-.916);actor.max.set(x+.916,y+2.31,z+.916);
      return view.frame.intersectsBox(actor)
    }}
}
