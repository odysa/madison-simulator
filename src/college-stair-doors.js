import * as T from 'three';
import {origin,angle,floor} from './college-plan.js';
import {stairs,east,leaf,doorHeight,line} from './college-stairs-plan.js';

// The first floor and its baked light were finished with two shut doors to
// the stairs. Cut the openings out of the finished pages, so the light of
// everything else stays as it is, and keep the leaves to swing on hinges.
const middles=stairs.map(s=>east(s,s.down)),parts=[['xyz',3],['norm',3],['tex',2],['light',2],['finish',4]];

// A point is a list of numbers, all five channels in a row.
function clip(ring,axis,at,sign){
  const out=[];
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],u=sign*(a[axis]-at),v=sign*(b[axis]-at);
    if(u>=0)out.push(a);
    if(u*v<0)out.push(a.map((x,k)=>x+(b[k]-x)*u/(u-v)))
  }
  return out
}
function cut(page){
  const {idx,xyz}=page,keep=[],extra=[],taken=middles.map(()=>[[],[],[]]);
  for(let i=0;i<idx.length;i+=3){
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;
    for(let j=0;j<3;j++){
      const k=3*idx[i+j],x=xyz[k],y=xyz[k+1],z=xyz[k+2];
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);z0=Math.min(z0,z);z1=Math.max(z1,z)
    }
    const side=z0<line-.34||z1>line+.18||y0>doorHeight-.001?-1:middles.findIndex(x=>x1>x-leaf&&x0<x+leaf);
    if(side<0){keep.push(idx[i],idx[i+1],idx[i+2]);continue}
    const x=middles[side];
    if(x0>x-1.1&&x1<x+1.1){
      if(y1>2.3)keep.push(idx[i],idx[i+1],idx[i+2]);
      // The wide dark plate behind the leaves, then the left and right leaf.
      else taken[side][x1-x0>1.5||x0<x-leaf-.02||x1>x+leaf+.02?0:(x0+x1)*.5<x?1:2].push(idx[i],idx[i+1],idx[i+2]);
      continue
    }
    // A long wall. Keep what is beside the opening and above it.
    const ring=[0,1,2].map(j=>parts.flatMap(([key,n])=>Array.from(page[key].subarray(idx[i+j]*n,idx[i+j]*n+n))));
    const over=clip(clip(clip(ring,0,x-leaf,1),0,x+leaf,-1),1,doorHeight,1);
    for(const piece of [clip(ring,0,x-leaf,-1),clip(ring,0,x+leaf,1),over])for(let k=2;k<piece.length;k++)
      for(const p of [piece[0],piece[k-1],piece[k]]){keep.push(page.vertices+extra.length);extra.push(p)}
  }
  if(keep.length===idx.length&&!extra.length)return null;
  const solids=taken.map(groups=>groups.map(list=>{
    const out={};
    for(const [key,n] of parts){
      out[key]=new page[key].constructor(list.length*n);
      list.forEach((v,i)=>out[key].set(page[key].subarray(v*n,v*n+n),i*n))
    }
    return out
  }));
  let first=0;
  for(const [key,n] of parts){
    const Type=key==='light'?Float32Array:page[key].constructor,all=new Type(page[key].length+extra.length*n),from=first;
    all.set(page[key]);
    extra.forEach((p,i)=>{for(let k=0;k<n;k++)all[page[key].length+i*n+k]=p[from+k]});
    page[key]=all;first+=n
  }
  page.vertices+=extra.length;
  page.idx=page.vertices<65536?new Uint16Array(keep):new Uint32Array(keep);
  page.indices=keep.length;
  return solids
}

// Once per model, after its light charts are packed. Returns the plate and
// the two leaves of each door.
export function openDoors(model){
  if(model.doors)return model.doors;
  const found=middles.map(()=>[[],[],[]]);
  for(const page of model.pages)if(!page.glass)
    cut(page)?.forEach((groups,i)=>groups.forEach((g,j)=>{if(g.xyz.length)found[i][j].push(g)}));
  const merge=list=>Object.fromEntries(parts.map(([key])=>{
    const all=new list[0][key].constructor(list.reduce((n,g)=>n+g[key].length,0));
    let t=0;
    for(const g of list){all.set(g[key],t);t+=g[key].length}
    return [key,all]
  }));
  const {stage,screens}=model;
  for(const x of middles){
    // The same two openings in the walls a visitor bumps into, and in
    // those that hide one part of the hall from another.
    for(const b of stage.fixed.filter(b=>Math.abs(b.z-line)<.2&&Math.abs(b.s)<1e-6&&b.x-b.u<x&&b.x+b.u>x)){
      stage.fixed.splice(stage.fixed.indexOf(b),1);
      for(const row of stage.grid.values())if(row.includes(b))row.splice(row.indexOf(b),1);
      for(const [l,r] of [[b.x-b.u,x-leaf],[x+leaf,b.x+b.u]])if(r-l>.1)stage.obstacle((l+r)*.5,b.z,r-l,b.v*2)
    }
    const i=screens.findIndex(s=>!s.cross&&Math.abs(s.at-line)<.1&&s.lo<x&&s.hi>x),{lo,hi,...rest}=screens[i];
    screens.splice(i,1,{...rest,lo,hi:x-leaf-.05},{...rest,lo:x+leaf+.05,hi})
  }
  return model.doors=found.map(groups=>groups.map(merge))
}

const wide=Math.PI*.494,swing=.75;
// The leaves swing into the stairs, and only when there is something to
// see behind them. They take their light with them, as the walls do.
export class StairDoors{
  constructor(model,material,sign,numbers){
    this.root=new T.Group();this.root.name='College Library · stair doors';
    this.root.position.set(origin.x,floor,origin.z);this.root.rotation.y=-angle;
    this.doors=openDoors(model).map((groups,i)=>{
      const x=middles[i],door={open:0,to:0,x,leaves:[]};
      for(const [j,g] of groups.entries()){
        const way=j===1?1:-1,hinge=j?x-way*leaf:0,z=j?line-.15:0;
        const mesh=new T.Mesh(solid(g,hinge,z,j>0),material);
        mesh.name=j?'Leaf':'Plate';mesh.position.set(hinge,0,z);this.root.add(mesh);
        if(!j){door.plate=mesh;continue}
        mesh.userData.way=way;door.leaves.push(mesh);
        if(j>1)continue;
        // Between the hinge and the narrow pane, on the right leaf only.
        const board=new T.Mesh(sign.geometry,sign.material);
        board.name='Stairs sign';board.position.set(way*.225,1.62,-.028);board.rotation.y=Math.PI;mesh.add(board)
      }
      const plate=new T.Mesh(numbers[i].geometry,numbers[i].material);
      plate.name='Stairs number';plate.position.set(x,doorHeight+.17,line-.235);plate.rotation.y=Math.PI;plate.scale.setScalar(.72);
      this.root.add(plate);
      return door
    });
  }
  // `near` tells for each door whether somebody is close to it.
  tick(dt,near,ready,still){
    for(const [i,door] of this.doors.entries()){
      door.to=ready&&near[i]?1:0;
      door.open=still?door.to:Math.max(0,Math.min(1,door.open+Math.sign(door.to-door.open)*Math.min(Math.abs(door.to-door.open),dt/swing)));
      const t=door.open*door.open*(3-2*door.open);
      for(const l of door.leaves)l.rotation.y=-l.userData.way*t*wide;
      door.plate.visible=!door.open
    }
  }
}
// The leaves had no lit back. Mirror their front, with the same light. The
// edges, which reach across the middle, stay as they are.
function solid(g,x,z,both){
  const geometry=new T.BufferGeometry(),n=g.xyz.length/3,own=[],back=[];
  for(let i=0;i<n;i+=3){
    const depth=[0,1,2].map(k=>g.xyz[3*(i+k)+2]-z),tri=[i,i+1,i+2];
    if(!both||Math.min(...depth)<-.001)own.push(...tri);
    if(both&&Math.max(...depth)<-.001)back.push(i,i+2,i+1)
  }
  const from=own.concat(back),total=from.length;
  const fill=(key,size,norm)=>{
    const Type=key==='light'?Float32Array:g[key].constructor,all=new Type(total*size);
    from.forEach((v,i)=>{for(let k=0;k<size;k++)all[i*size+k]=g[key][v*size+k]});
    return [all,new T.BufferAttribute(all,size,norm)]
  };
  const [xyz,position]=fill('xyz',3),[norm,normal]=fill('norm',3,true);
  for(let i=0;i<total;i++){
    xyz[3*i]-=x;xyz[3*i+2]-=z;
    if(i>=own.length){xyz[3*i+2]*=-1;norm[3*i+2]*=-1}
  }
  geometry.setAttribute('position',position);geometry.setAttribute('normal',normal);
  geometry.setAttribute('coat',fill('finish',4,true)[1]);geometry.setAttribute('uv',fill('tex',2)[1]);
  geometry.setAttribute('sampleAt',fill('light',2)[1]);
  geometry.setIndex(new T.BufferAttribute(Uint16Array.from(from,(_,i)=>i),1));
  return geometry
}
