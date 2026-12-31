// Drawing helpers and colors of the red touring motorcycle. The general ones
// are in motorcycle-shape.js. Axes: meters, +z forward, +y up, +x the rider's left.
import {shell,net,whole,loft,flow,bend,both,paint} from './motorcycle-shape.js';
import {rgb} from './mesh.js';
import {clamp} from './geo.js';

export const candy=0x6e0a18,silver=0x989590,polished=0xe4e7ea,strip=0xd4d6d6,coal=0x2b2c2e,shadow=0x131416,
  gray=0x2e2e30,ash=0x4a4b4f,hide=0x232324,dark=0x0c0c0d;

const cross=(a,b,c)=>{
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
  return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
};
// Candy paint: clear red over silver. Seen from the side the light crosses more
// of the red, so faces that look up are brighter, those that look down nearly
// black. Call it with the first corner of the part.
const base=rgb(candy),lit=rgb(0x921125).map((c,i)=>c/base[i]-1),deep=rgb(0x42050d).map((c,i)=>c/base[i]-1);
export function flop(m,first){
  for(let i=first;i<m.tile.length;i++)if(m.tile[i]===paint&&m.col[3*i]>.3){
    const up=m.ns[3*i+1],k=clamp(Math.abs(up)*1.25),way=up>0?lit:deep;
    for(let j=0;j<3;j++)m.col[3*i+j]*=1+way[j]*k
  }
}
// A bent plate that remembers its depths: the second side asks for the same ones.
export function curved(marks){
  const depth=bend(marks),rows=new Map();
  return (z,y)=>{
    let row=rows.get(z);if(!row)rows.set(z,row=new Map());
    let x=row.get(y);if(x===undefined)row.set(y,x=depth(z,y));
    return x
  }
}
// Rows of points become one panel, on both sides or, with `mid`, across the
// middle from half a row. Columns run from the middle outward. `about` is a
// point behind it. With `uv`, u runs along the rows and v along the columns,
// or it is a function of both.
export function skin(m,rows,color,id,{across=1,along=1,crease=.55,mid=false,only=0,about=[0,.62,0],uv=false,tone}={}){
  if(mid){rows=whole(rows);if(Array.isArray(across))across=[...across].reverse().concat(across)}
  const [first,faces]=net(rows,across,along);
  let side=0;
  for(const [a,b,c] of faces){
    const p=first[a],n=cross(p,first[b],first[c]);
    side+=n[0]*(p[0]-about[0])+n[1]*(p[1]-about[1])+n[2]*(p[2]-about[2])
  }
  for(const s of mid?[1]:only?[only]:[1,-1]){
    const points=s>0?first:first.map(([x,y,z])=>[-x,y,z]),out=s*side;
    const wide=faces[0][3],long=points.length/wide;
    shell(m,points,out<0?faces.map(f=>[...f].reverse()):faces,color,id,{crease,tone,
      uv:uv?(p,i)=>{const a=Math.floor(i/wide)/(long-1),b=i%wide/(wide-1);return uv===true?[a,b]:uv(a,b)}:undefined})
  }
}
// Closed rings of points, drawn on both sides, rounded between them.
export function hull(m,rings,color,id,{along=1,crease=.5,caps=true,only=0,tone}={}){
  const lines=along>1?rings[0].map((_,j)=>flow(rings.map(r=>r[j]),along)):null;
  const dense=lines?lines[0].map((_,i)=>lines.map(l=>l[i])):rings;
  for(const s of only?[only]:[1,-1])loft(m,dense.map(r=>r.map(([x,y,z])=>[s*x,y,z])),color,id,{crease,caps,tone})
}
// The same from open rings, for a box whose inner side nobody sees.
export function crate(m,rings,color,id,{crease=.42,caps=true}={}){
  const n=rings[0].length,last=n*(rings.length-1);
  for(const s of [1,-1]){
    const [points,faces]=net(rings.map(r=>r.map(([x,y,z])=>[s*x,y,z])));
    if(caps){const end=k=>Array.from({length:n},(_,i)=>k+i);faces.push(end(0),end(last))}
    const inside=[0,1,2].map(k=>points.reduce((t,p)=>t+p[k],0)/points.length);
    shell(m,points,faces,color,id,{crease,about:[inside[0]-s*.05,inside[1],inside[2]]})
  }
}
// Leave out rows or columns far away.
export const thin=(list,keep)=>keep.map(i=>list.at(i));
// A flat face with corners given in order, turned toward `way`.
export function face(m,points,way,color,id,uv){
  const [x,y,z]=points[0];
  shell(m,points,[points.map((_,i)=>i)],color,id,{about:[x-way[0],y-way[1],z-way[2]],uv})
}
export {both};
