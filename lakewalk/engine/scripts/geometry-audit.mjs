// node scripts/geometry-audit.mjs [--gap=.002] [--area=.01] [--json]
// node scripts/geometry-audit.mjs --id=107463295,175079855 --check-glass
// Run on each building independently. Counts are triangle pairs, not pixels
// or unique square metres. This is a shortlist for visual inspection, not a
// verdict on double-sided decals, adjacent buildings or visibility in play.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Box3,Plane,Ray,Vector3} from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {GLASS,PAINTED_SASH,IRON_SASH,LEADED} from '../src/landmark-surfaces.js';

const args=process.argv.slice(2);
function number(key,fallback){
  const flag=args.find(x=>x.startsWith('--'+key+'='));
  if(!flag)return fallback;
  const value=Number(flag.split('=')[1]);
  if(!Number.isFinite(value))throw Error('Bad '+key);
  return value
}
const ids=new Set(args.filter(x=>x.startsWith('--id=')).flatMap(x=>x.slice(5).split(',').map(Number)));
const missing=new Set(ids);
const gap=number('gap',.002),minArea=number('area',.01);
if(gap<0||minArea<=0)throw Error('Expected non-negative gap and positive area');
const glass=new Set([GLASS,PAINTED_SASH,IRON_SASH,LEADED]);
const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2));
const round=x=>+x.toFixed(5);
const v=new Vector3(),u=new Vector3(),ray=new Ray(),hit=new Vector3();

// Clip one triangle to the three inward edge planes of the other. Bounding
// rectangles alone also flag neighbouring panels and every quad's diagonal.
function overlap(a,b){
  let poly=a.points;
  for(let i=0;i<3;i++){
    const p=b.points[i],q=b.points[(i+1)%3];
    const inside=v.subVectors(q,p).cross(b.plane.normal);
    const next=[];
    for(let j=0;j<poly.length;j++){
      const x=poly[j],y=poly[(j+1)%poly.length];
      const dx=inside.dot(u.subVectors(x,p)),dy=inside.dot(u.subVectors(y,p));
      if(dx<=0)next.push(x);
      if((dx<=0)!==(dy<=0))next.push(x.clone().lerp(y,dx/(dx-dy)))
    }
    if(next.length<3)return;
    poly=next
  }
  let area=0;
  const center=new Vector3();
  for(const p of poly){
    if(Math.abs(b.plane.distanceToPoint(p))>gap+1e-8)return;
    center.add(p)
  }
  for(let i=2;i<poly.length;i++)
    area+=v.subVectors(poly[i-1],poly[0]).cross(u.subVectors(poly[i],poly[0])).length()*.5;
  if(area>=minArea)return {center:center.divideScalar(poly.length),area}
}

// Probe the overlap in the face-normal direction. Reject faces below the
// terrain and those immediately behind a layer of the same model. A single
// sample can miss a partly obstructed overlap or an oblique line of sight.
function exposed(center,n,faces){
  const start=gap+.0001;
  ray.origin.copy(center).addScaledVector(n,start);
  ray.direction.copy(n);
  for(const f of faces){
    if(!ray.intersectBox(f.box,hit))continue;
    if(ray.intersectTriangle(...f.points,false,hit)&&hit.distanceToSquared(center)<4)return false
  }
  return true
}
function scan(m){
  const faces=[];
  for(let i=0;i<m.idx.length;i+=3){
    const index=m.idx[i];
    const points=[index,m.idx[i+1],m.idx[i+2]].map(k=>new Vector3().fromArray(m.pos,k*3));
    if(v.subVectors(points[1],points[0]).cross(u.subVectors(points[2],points[0])).lengthSq()<4*minArea*minArea)continue;
    const plane=new Plane().setFromCoplanarPoints(...points);
    const tile=m.tile[index],tint=new Vector3().fromArray(m.col,3*index);
    faces.push({points,plane,tile,tint,triangle:i/3,box:new Box3().setFromPoints(points)})
  }
  const conflicts=[];
  let candidates=0;
  faces.sort((a,b)=>a.box.min.x-b.box.min.x);
  for(let i=0;i<faces.length;i++){
    const a=faces[i],n=a.plane.normal,lo=a.box.min,hi=a.box.max;
    for(let j=i+1;j<faces.length;j++){
      const b=faces[j],l=b.box.min,h=b.box.max;
      if(l.x>hi.x+gap)break;
      if(l.y>hi.y+gap||h.y<lo.y-gap||l.z>hi.z+gap||h.z<lo.z-gap)continue;
      if(a.tile===b.tile&&a.tint.distanceToSquared(b.tint)<.0001)continue;
      const dot=n.dot(b.plane.normal);
      if(Math.abs(dot)<.9999999)continue;
      const result=overlap(a,b);
      if(!result)continue;
      candidates++;
      const {center:p,area}=result;
      if(p.y<world.floor(p.x,p.z)-.05)continue;
      let normal=n;
      if(!exposed(p,n,faces)){
        if(dot>=0||!exposed(p,b.plane.normal,faces))continue;
        normal=b.plane.normal
      }
      const vertical=Math.abs(n.y)<.1;
      const category=!vertical?'other':glass.has(a.tile)!==glass.has(b.tile)?'glassSolid':'wall';
      conflicts.push({category,area:round(area),gap:round(Math.abs(b.plane.distanceToPoint(p))),
        at:p.toArray().map(round),normal:normal.toArray().map(round),opposed:dot<0,tiles:[a.tile,b.tile],triangles:[a.triangle,b.triangle]})
    }
  }
  return {candidates,conflicts}
}

const levels=[0,1,2].map(lod=>({lod,buildings:0,triangles:0,candidates:0,exposed:0,glassSolid:0,wall:0,other:0}));
const rows=[];
for(const b of world.buildings){
  if(ids.size&&!ids.has(b[0]))continue;
  missing.delete(b[0]);
  for(const data of levels){
    const m=new Batch();
    building(m,b,world,data.lod);
    const {candidates,conflicts}=scan(m);
    data.buildings++;data.triangles+=m.idx.length/3;
    data.candidates+=candidates;data.exposed+=conflicts.length;
    for(const hit of conflicts)data[hit.category]++;
    if(!conflicts.length)continue;
    const priority={glassSolid:0,wall:1,other:2};
    conflicts.sort((a,b)=>priority[a.category]-priority[b.category]||b.area-a.area);
    const total=category=>round(conflicts.reduce((sum,c)=>sum+(c.category===category?c.area:0),0));
    rows.push({id:b[0],name:b[1],lod:data.lod,glassSolid:total('glassSolid'),wall:total('wall'),other:total('other'),conflicts})
  }
}
if(missing.size)throw Error('Unknown building IDs '+[...missing]);
rows.sort((a,b)=>b.glassSolid-a.glassSolid||b.wall-a.wall||b.other-a.other);
if(args.includes('--json'))console.log(JSON.stringify({gap,minArea,levels,rows}));
else{
  console.table(levels);
  console.log('Top overlap area sums (m²), ordered by vertical glass/solid, other walls, then remaining faces.');
  console.table(rows.slice(0,20).map(({conflicts,...row})=>({...row,count:conflicts.length,at:conflicts[0].at.join(', '),tiles:conflicts[0].tiles.join('/')})))
}
if(args.includes('--check-glass')&&levels.some(x=>x.glassSolid))process.exitCode=1;
