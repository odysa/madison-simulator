// node tests/landmark-shadow.mjs. CPU comparison of each landmark's own
// shadows, isolated from passing people, trees and neighbouring buildings.
// The reference is the full walking-distance mesh from architecture.js.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,inPolygon,bbox} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {Light} from '../src/light.js';
import {followSun} from '../src/light-grid.js';
import {DistantShadow} from '../src/distant-shadow.js';
import {roofVolumes} from '../src/library-roof.js';
import {origin,floor,angle} from '../src/redgym-plan.js';
import {PLACES} from '../src/places.js';
import {libraryId} from '../src/library-site.js';

const load=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const oldModel=b=>{
  const m=new Batch();
  roofVolumes(b,(rings,lo,hi)=>{
    m.flat(rings,hi,0xffffff);
    for(const p of rings)for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      m.quad([p[i],lo,p[i+1]],[p[j],lo,p[j+1]],[p[j],hi,p[j+1]],[p[i],hi,p[i+1]])
    }
  });
  return m.geometry()
};
function farModel(...sites){
  const map=new DistantShadow({altitude:w.altitude.bind(w),buildingsGrid:{near:()=>sites},treesGrid:{near:()=>[]}},{}),b=sites[0];
  map.rebuild(b.x,b.z,new T.Vector3(1,1,1),null);
  assert.equal(map.scene.children.length,1,'extra shadow draw');
  return map.scene.children[0].geometry
}

// Snapping in followSun puts the origin on a texel boundary. This lets us
// query a stationary grid for each cascade independent of camera motion.
// Heights increase towards the sun. The nearest intersection wins.
function depthGrid(geometry,basis,pitch,area){
  const x0=Math.floor(area.min.x/pitch)-8,y0=Math.floor(area.min.y/pitch)-8;
  const W=Math.ceil(area.max.x/pitch)-x0+8,H=Math.ceil(area.max.y/pitch)-y0+8;
  const data=new Float32Array(W*H).fill(-Infinity);
  const p=new T.Vector3(),src=geometry.attributes.position,ix=geometry.index.array;
  const u=new Float64Array(src.count),v=u.slice(),h=u.slice();
  for(let i=0;i<src.count;i++){
    p.fromBufferAttribute(src,i).applyMatrix4(basis);
    u[i]=p.x/pitch-x0-.5;v[i]=p.y/pitch-y0-.5;h[i]=p.z
  }
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2];
    const l=Math.max(0,Math.ceil(Math.min(u[a],u[b],u[c]))),r=Math.min(W-1,Math.floor(Math.max(u[a],u[b],u[c])));
    const j=Math.max(0,Math.ceil(Math.min(v[a],v[b],v[c]))),k=Math.min(H-1,Math.floor(Math.max(v[a],v[b],v[c])));
    if(l>r||j>k)continue;
    const A=u[b]-u[a],B=u[c]-u[a],C=v[b]-v[a],D=v[c]-v[a],det=A*D-B*C;
    if(Math.abs(det)<1e-9)continue;
    for(let y=j;y<=k;y++)for(let x=l;x<=r;x++){
      const s=((x-u[a])*D-(y-v[a])*B)/det,t=((y-v[a])*A-(x-u[a])*C)/det;
      if(s< -1e-9||t< -1e-9||s+t>1+1e-9)continue;
      data[y*W+x]=Math.max(data[y*W+x],h[a]+(h[b]-h[a])*s+(h[c]-h[a])*t)
    }
  }
  // Static geometry only. Match the physical bias, bilinear depth
  // comparisons, rotated taps and two cascade widths in light.js.
  function cover(point,n,q,near){
    const offset=near?.023:.154,incidence=Math.max(0,n.z);
    const x=(point.x+offset*n.x)/pitch-x0-.5,y=(point.y+offset*n.y)/pitch-y0-.5;
    const depth=point.z+offset*n.z+(near?269*(.000109+.000241*(1-incidence)):700*(.00029+.00052*(1-incidence)));
    const pcf=(dx,dy)=>{
      const a=x+dx,b=y+dy,i=Math.floor(a),j=Math.floor(b),s=a-i,t=b-j,k=j*W+i;
      return (1-t)*((data[k]<=depth)*(1-s)+(data[k+1]<=depth)*s)+t*((data[k+W]<=depth)*(1-s)+(data[k+W+1]<=depth)*s)
    };
    if(!near)return q?(pcf(0,0)+pcf(.95,.34)+pcf(-.95,-.34))/3:pcf(0,0);
    if(!q)return pcf(0,0);
    const gap=(dx,dy)=>data[Math.round(y+dy)*W+Math.round(x+dx)]-depth;
    const spread=.00465*Math.max(0,Math.min(19,Math.max(gap(0,0),gap(1.51,.587),gap(-1.51,-.587)))-.106)/pitch;
    const R=q===2?.861+.631*spread:.743+.827*spread;
    const taps=(x,y)=>(pcf(x*R,y*R)+pcf(-x*R,-y*R)+pcf(y*R,-x*R)+pcf(-y*R,x*R))*.25;
    return q===2?.5*(taps(.813,.309)+taps(-.571,1.388)):taps(.813,.309)
  }
  function blocked(point){
    const x=Math.floor(point.x/pitch)-x0,y=Math.floor(point.y/pitch)-y0;
    return x>=0&&x<W&&y>=0&&y<H&&data[y*W+x]>point.z
  }
  return {data,cover,blocked}
}

// Compare both the outline against the sun and the nearest-blocker depth.
// The depth check distinguishes parallel walls with identical outlines.
function silhouette(meshes,basis,sun,b){
  const area=new T.Box3(),p=new T.Vector3();
  for(const g of meshes){
    const pos=g.attributes.position;
    for(let j=0;j<pos.count;j++)area.expandByPoint(p.fromBufferAttribute(pos,j).applyMatrix4(basis))
  }
  const [reference,...others]=meshes.map(m=>depthGrid(m,basis,.12,area));
  const real=reference.data;
  // Compare physical ground overlap around the footprint, including the
  // courtyard and the long afternoon cast. Do not count underground faces.
  const [x,z,X,Z]=bbox(b[6][0]),dx=-sun.x*39/sun.y,dz=-sun.z*39/sun.y;
  const ground=others.map(()=>({union:0,match:0}));
  for(let a=Math.floor(x+Math.min(0,dx))-4;a<=X+Math.max(0,dx)+4;a+=.5){
    for(let v=Math.floor(z+Math.min(0,dz))-4;v<=Z+Math.max(0,dz)+4;v+=.5){
      if(inPolygon(b[6],a,v))continue;
      p.set(a,w.altitude(a,v)+.03,v).applyMatrix4(basis);
      const shadow=reference.blocked(p);
      for(let j=0;j<others.length;j++){
        const other=others[j].blocked(p);
        if(shadow||other)ground[j].union++;
        if(shadow&&other)ground[j].match++
      }
    }
  }
  return others.map(({data:grid},j)=>{
    let union=0,matching=0,error=0;
    for(let i=0;i<real.length;i++){
      const a=real[i],b=grid[i];
      if(!isFinite(a)&&!isFinite(b))continue;
      union++;if(isFinite(a)&&isFinite(b))matching++;
      if(Math.abs(a-b)>.55)error++
    }
    return {outline:matching/union,error:error/union,ground:ground[j].match/ground[j].union}
  })
}

const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const pct=x=>(100*x).toFixed(2);
function traverse(meshes,basis,sun,site,points,q){
  const farPitch=390/[1024,1536,2048][q],size=[1536,2048,3072][q];
  const rays=points.map(({p})=>p.clone().applyMatrix4(basis));
  const normals=points.map(({n})=>n.clone().applyMatrix4(basis));
  const area=new T.Box3().setFromPoints(rays);
  const [ref,...proxy]=meshes.map((m,i)=>depthGrid(m,basis,i?farPitch:72/size,area));
  const detailed=rays.map((p,i)=>ref.cover(p,normals[i],q,true));
  const camera=new T.OrthographicCamera(-36,36,36,-36,1,270);
  // The 9 m shadow anchor can change on any frame. Scan the entire
  // approach in half-metre steps, including quantized height changes.
  const {x,z}=PLACES.find(p=>p.id===site.id),[X,Z]=site.close;
  const count=Math.ceil(2*Math.hypot(X-x,Z-z)),frames=[];
  for(let j=0;j<=count;j++){
    const u=x+(X-x)*j/count,v=z+(Z-z)*j/count,h=w.floor(u,v)+1.71;
    assert.equal(w.collide(u,v),null,'blocked approach');
    const snap=(v,step)=>step*Math.round(v/step);
    const key=[snap(u,9),snap(h,6),snap(v,9)];
    if(frames.at(-1)?.key===String(key))continue;
    followSun(camera,{width:size,height:size},sun,...key,140);
    const fade=points.map(({p,n})=>{
      const a=p.clone().addScaledVector(n,.023).project(camera);
      return smooth(.338,.483,.5*Math.max(Math.abs(a.x),Math.abs(a.y)))
    });
    frames.push({key:String(key),fade,x:u,z:v})
  }
  return proxy.map(map=>{
    // Ground and facade receivers are all safely inside the far field.
    // Measure the mean absolute jump at each change of the near anchor.
    // Opposite lighting changes on adjacent points must not cancel out.
    const delta=rays.map((p,i)=>.13+.87*map.cover(p,normals[i],q,false)-detailed[i]);
    const first=avg(detailed.map((d,i)=>d+delta[i]*frames[0].fade[i]));
    const error=avg(delta.map((d,i)=>Math.abs(d)*frames[0].fade[i]));
    let jump=0,location='none';
    for(let j=1;j<frames.length;j++){
      const {fade,x,z}=frames[j],previous=frames[j-1].fade;
      const d=avg(delta.map((v,i)=>Math.abs(v*(fade[i]-previous[i]))));
      if(d>jump){jump=d;location=[x,z].map(v=>v.toFixed(1)).join(',')}
    }
    return {first,error,jump,location}
  })
}

// Same batches include ordinary buildings and the stepped Memorial Library.
// A leaked local transform would move the next building's shadow.
function checkBatch(b,mesh,id){
  const other=w.buildings.find(s=>s[0]===id),adjacent=oldModel(other);
  const g=farModel(b,other),tail=adjacent.attributes.position.array;
  assert.equal(g.index.count,mesh.index.count+adjacent.index.count);
  assert.deepEqual(g.attributes.position.array.slice(-tail.length),tail);
  assert.deepEqual(g.index.array.slice(mesh.index.count).map(i=>i-mesh.attributes.position.count),adjacent.index.array);
  assert(mesh.attributes.position.array.every(Number.isFinite));
  assert(mesh.index.count/3<600,'unexpected complexity in far field')
}

for(const site of [
  {id:'bascom',osm:-17672451,x:-317.33,z:184.48,a:-1.423,close:[-307,196]},
  {id:'redgym',osm:37804098,x:origin.x,z:origin.z,a:angle,close:[121.3,116.8]}
]){
  const b=w.buildings.find(b=>b[0]===site.osm),survey=JSON.stringify(b[6]);
  const model=new Batch();building(model,b,w,0);
  const meshes=[model.geometry(),oldModel(b),farModel(b)];
  checkBatch(b,meshes[2],site.id==='bascom'?37723611:libraryId);
  assert.equal(JSON.stringify(b[6]),survey);
  const c=Math.cos(site.a),s=Math.sin(site.a),points=[];
  const normal=new T.Vector3(-s,0,c),base=site.id==='bascom'?b[3]:floor;
  const sample=(u,y,v)=>points.push({p:new T.Vector3(site.x+u*c-v*s,base+y,site.z+u*s+v*c),n:normal});
  if(site.id==='bascom'){
    // Stone between and above the two windows over each shallow porch.
    for(const center of [-21.452,21.742])for(let j=-7;j<=7;j++)
      for(const y of [10.12,10.27,10.48,10.69,13.88,14.07,14.26,14.42])sample(center+j*.134,y,-11.031)
  }else{
    // Brick beside the five slit windows set behind the headhouse roof.
    for(let i=-26;i<=26;i++)if(Math.abs(i*.21-Math.round(i*.21/2.159)*2.159)>.46)
      for(let j=0;j<15;j++)sample(i*.21,14.48+j*.204,-6.63)
  }
  console.log(site.id,'triangles',meshes.map(m=>m.index.count/3),'samples',points.length);
  for(const late of [false,true]){
    const sun=new T.Vector3();
    Light.prototype.orient.call({sun},late);
    const right=new T.Vector3(sun.z,0,-sun.x).normalize();
    const basis=new T.Matrix4().makeBasis(right,new T.Vector3().crossVectors(sun,right),sun).transpose();
    const [old,now]=silhouette(meshes,basis,sun,b);
    const label=late?'afternoon':'morning';
    const pair=k=>pct(old[k])+' -> '+pct(now[k]);
    console.log(label,'outline IoU',pair('outline'),'depth error',pair('error'),'ground IoU',pair('ground'));
    assert(now.outline>.92&&now.outline>old.outline+.01,'sun silhouette mismatch');
    assert(now.ground>.92&&now.ground>old.ground,'projected ground shadow');
    assert(now.error<old.error*.6,'blockers more than 55 cm from the detailed model');
    // The afternoon sun is behind Bascom's facade. Test its cast on the
    // hillside instead, using terrain vertices and normals from ground.js.
    const lawn=normal.dot(sun)<0,patch=lawn?[]:points;
    if(lawn)for(let x=-292;x<=-258;x+=2)for(let z=176;z<=210;z+=2){
      const nx=w.altitude(x-1.5,z)-w.altitude(x+1.5,z),nz=w.altitude(x,z-1.5)-w.altitude(x,z+1.5);
      patch.push({p:new T.Vector3(x,w.altitude(x,z),z),n:new T.Vector3(nx,3,nz).normalize()})
    }
    for(const q of [0,1,2]){
      const [prev,next]=traverse(meshes,basis,sun,site,patch,q);
      const pair=k=>pct(prev[k])+' -> '+pct(next[k]);
      console.log('Q'+q,lawn?'lawn':'wall','initial sun',pair('first'),'initial error',pair('error'),
        'peak jump',pair('jump'),'at',prev.location);
      assert(next.error<prev.error&&next.error<.12,'initial mismatch with detailed cascade');
      assert(next.jump<prev.jump&&next.jump<(late?.15:.06),'visible near/far jump');
      if(!late)assert(next.first>.73&&prev.first<.2,'morning masonry was incorrectly shaded')
    }
  }
}
