// High only. One set of shared, opaque geometry per species. Geometry is
// independent of the garden PRNG so adding or dropping detail never moves
// a surveyed bed, its shadow proxy, or a neighbouring instance.
import * as T from 'three';
import {Batch,rgb,shade,unit} from './mesh.js';
import {random,TAU} from './geo.js';
import {lawnEdges} from './lawn-ground.js';
import {nativeBed} from './bed-kernel.js';
import {colorGrass,shadeShoots} from './grass-field.js';

const shapes=[];
function shape(kind){
  if(shapes[kind])return shapes[kind];
  const b=new Batch(),r=random(9842+kind),hedge=kind===2;
  const count=[7,13,6][kind];
  for(let i=0;i<count;i++){
    const a=i*2.39996+r()*.43,c=Math.cos(a),s=Math.sin(a);
    const radius=Math.sqrt((i+.4)/count);
    const h=(1.-radius*radius*.23)*(.85+r()*.33);
    const spread=radius*(hedge?.47:kind?.51:.21);
    const x=c*spread,z=s*spread;
    const co=shade(hedge?0x729240:kind?0x91a355:0x688836,.74+r()*.47);
    if(hedge){
      b.tube([0,0,0],[x,h,z],.013,.004,0x615238,3,-3);
      // Fold each blade about its own midrib, with alternating petioles
      // up the branch and an outward droop at the end of each leaf.
      for(let j=0;j<4;j++){
        const f=.48+.16*j,phi=a+(j%2?1.06:-1.06)+.45*r();
        const u=Math.cos(phi),v=Math.sin(phi),k=b.tile.length;
        const length=.145+.076*r();
        const add=(t,side,rise)=>{
          const l=length*t,w=length*.293*side;
          const n=unit([u*.45-v*side*.62,.85,v*.45+u*side*.62]);
          b.v([x*f+u*l-v*w,h*f+rise*length,z*f+v*l+w*u],n,shade(co,.57+.52*f+.12*t),.5+.5*side,f,-3);
        };
        add(0,0,0);add(.46,-1,.25);add(.46,0,.37);add(.46,1,.25);add(1,0,.18);
        b.idx.push(k,k+1,k+2,k,k+2,k+3,k+2,k+1,k+4,k+3,k+2,k+4)
      }
    }else{
      const k=b.tile.length,width=(.7+.6*r())*(kind?.026:.009);
      const foot=kind?.154:.74;
      const normal=unit([c,.78,s]);
      const add=(t,side)=>{
        const d=foot+(1-foot)*t*t,w=width*side*(1.-t*.43);
        b.v([x*d-s*w,h*t-.11,z*d+c*w],normal,shade(co,.72+.34*t),.5+.5*side,t,-1-kind)
      };
      add(0,-1);add(0,1);add(.63,-1);add(.63,1);add(1,0);
      b.idx.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
    }
  }
  // Bake a short soil-coloured contact gradient into the shared shape.
  // Both renderers receive it without an extra texture read per blade.
  for(let i=0;i<b.pos.length;i+=3){
    const contact=Math.max(0,1-Math.max(0,b.pos[i+1])/(hedge?.22:.39));
    b.col[i]*=1-.19*contact;
    b.col[i+1]*=1-.29*contact;
    b.col[i+2]*=1-.25*contact
  }
  return shapes[kind]=b.geometry()
}

// Compact boundary cells in place. The shader retracts all instances by
// 59 m. Keep another 2 m for camera motion between streaming updates.
// The original full bounding sphere remains conservative for every subset.
function trim(m,x,z){
  const roots=m.instanceMatrix.array,tints=m.instanceColor.array;
  const count=roots.length/16;
  const sphere=m.boundingSphere;
  if(Math.hypot(x-sphere.center.x,z-sphere.center.z)+sphere.radius<61){
    m.count=count;return
  }
  let active=0,changed=false;
  for(let i=0;i<count;i++){
    const dx=roots[16*i+12]-x,dz=roots[16*i+14]-z;
    if(dx*dx+dz*dz>61*61)continue;
    if(active!==i){
      for(let k=0;k<16;k++){
        const a=active*16+k,b=i*16+k,tmp=roots[a];
        roots[a]=roots[b];roots[b]=tmp
      }
      for(let k=0;k<3;k++){
        const a=active*3+k,b=i*3+k,tmp=tints[a];
        tints[a]=tints[b];tints[b]=tmp
      }
      changed=true
    }
    active++
  }
  m.count=active;
  if(changed)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
}

// The same diagonal as terrainGeo and LawnGround. Keep a surveyed
// planting depth relative to that triangle, even on a sloped verge.
function bedPlane(w,x,z){
  const a=2*Math.floor(x/2),b=2*Math.floor(z/2);
  const upper=x-a+z-b>2,step=upper?-2:2;
  const u=upper?a+2:a,v=upper?b+2:b,y=w.altitude(u,v);
  const dx=(w.altitude(u+step,v)-y)/step,dz=(w.altitude(u,v+step)-y)/step;
  return [y+dx*(x-u)+dz*(z-v),dx,dz]
}
const transform=new T.Matrix4(),color=new T.Color();
export function groundcover(group,plants,w,X,Z,size,material,seed,wasm){
  const rows=[[],[],[]];
  for(const [x,y,z,h,width,tile,tint] of plants){
    const kind=tile===41?2:1;
    const tone=tile===43?[1.25,1.04,.87]:tile===74?[1.12,1.01,.85]:rgb(tint);
    const [ground]=bedPlane(w,x,z);
    rows[kind].push([x,ground+(y-w.altitude(x,z)),z,width,1.13*h,tone])
  }
  const bed=nativeBed(wasm,w,X,Z,size,seed+3191);
  const r=random(bed?.next??(seed+3191));
  // Keep the dense centimetre-scale turf close. A sparse overlapping
  // population of larger curved shoots persists out past fifty metres.
  if(!bed)for(let i=X;i<X+size;i+=4)for(let j=Z;j<Z+size;j+=4){
    let bounds;
    for(let k=0;k<9;k++){
      const x=i+(k%3+r())*4/3,z=j+(Math.floor(k/3)+r())*4/3;
      if(!w.onLawn(x,z))continue;
      bounds??=lawnEdges(w,i,j,4);
      if(bounds.space(x,z)<.235)continue;
      // Each tuft is small enough for a single tangent plane; align it
      // with the rendered 2 m triangle instead of the heightfield curve.
      const [y,dx,dz]=bedPlane(w,x,z);
      if(Math.abs(dx)+Math.abs(dz)>.47)continue;
      rows[0].push([x,y,z,.67+.33*r(),.084+.057*r(),[1,1,1],dx,dz])
    }
  }
  const meshes=[];
  rows.forEach((plants,kind)=>{
    const count=kind===0&&bed?bed.count:plants.length;
    if(!count)return;
    const m=new T.InstancedMesh(shape(kind),material,count);
    if(kind===0&&bed){
      m.instanceMatrix.array.set(bed.roots);
      m.instanceColor=new T.InstancedBufferAttribute(bed.colors.slice(),3);
      shadeShoots(m.geometry)
    }else plants.forEach(([x,y,z,width,h,tint,dx=0,dz=0],i)=>{
      const a=r()*TAU,c=width*Math.cos(a),s=width*Math.sin(a);
      transform.set(c,0,-s,x,dx*c+dz*s,h,-dx*s+dz*c,y,s,0,c,z,0,0,0,1);
      m.setMatrixAt(i,transform);
      m.setColorAt(i,color.fromArray(tint))
    });
    if(!kind&&!bed)colorGrass(m);
    m.name=['Meadow shoots','Border grass','Hedge leaves'][kind];
    m.userData.shared=true;m.userData.dispose=()=>m.dispose();
    m.computeBoundingSphere();m.boundingSphere.radius+=.12;
    meshes.push(m);group.add(m)
  });
  group.userData.detail=(x,z)=>{
    const visible=Math.hypot(Math.max(0,X-x,x-X-size),Math.max(0,Z-z,z-Z-size))<63;
    for(const m of meshes){
      m.visible=visible;
      if(visible)trim(m,x,z)
    }
  }
}
