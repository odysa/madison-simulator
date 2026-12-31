import * as T from 'three';

// One local, orthographic height map for particles and wet surfaces. Campus
// batches contain world-space positions, including overhangs and open courts.
// Their roof heights are independent of the sun, camera direction and time.
// CPU rasterization keeps the CPU splash test in sync without GPU readback.
const span=32,side=256,scale=side/span,empty=-1024;
const maps=new WeakMap();

export function coverUniforms(){
  return {rainCeiling:{value:null},rainBounds:{value:new T.Vector3()}}
}
export const coverShader=`
uniform highp sampler2D rainCeiling;
uniform vec3 rainBounds;
float skyExposure(vec3 p){
  vec2 uv=(p.xz-rainBounds.xy)*rainBounds.z;
  if(rainBounds.z==0.||any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return 1.;
  float top=textureLod(rainCeiling,uv,0.).r;
  return smoothstep(top-.13,top-.025,p.y);
}
`;

function project(g,left,back,heights){
  const p=g.attributes.position.array,indices=g.index?.array;
  const count=indices?.length??p.length/3;
  for(let i=0;i<count;i+=3){
    const a=3*(indices?indices[i]:i),b=3*(indices?indices[i+1]:i+1),c=3*(indices?indices[i+2]:i+2);
    const ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx=p[c],cz=p[c+2];
    if(Math.max(ax,bx,cx)<left||Math.min(ax,bx,cx)>left+span||
      Math.max(az,bz,cz)<back||Math.min(az,bz,cz)>back+span)continue;
    const ux=bx-ax,uz=bz-az,vx=cx-ax,vz=cz-az,det=ux*vz-uz*vx;
    if(Math.abs(det)<.0001)continue;
    const x0=Math.max(0,Math.ceil((Math.min(ax,bx,cx)-left)*scale-.5));
    const x1=Math.min(side-1,Math.floor((Math.max(ax,bx,cx)-left)*scale-.5));
    const z0=Math.max(0,Math.ceil((Math.min(az,bz,cz)-back)*scale-.5));
    const z1=Math.min(side-1,Math.floor((Math.max(az,bz,cz)-back)*scale-.5));
    const y=p[a+1],dy=p[b+1]-y,ey=p[c+1]-y;
    for(let j=z0;j<=z1;j++){
      const dz=back+(j+.5)/scale-az;
      for(let k=x0;k<=x1;k++){
        const dx=left+(k+.5)/scale-ax;
        const u=(dx*vz-dz*vx)/det,v=(dz*ux-dx*uz)/det;
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const index=j*side+k;
        heights[index]=Math.max(heights[index],y+dy*u+ey*v)
      }
    }
  }
}

export function updateCover(game){
  const u=game.light.u;
  if(!u.rainCeiling)Object.assign(u,coverUniforms());
  const active=game.stream?.active;
  if(!active)return;
  const {x,z}=game.camera.position;
  let cache=maps.get(u);
  if(!cache){
    const height=new Float32Array(side*side);
    const tex=u.rainCeiling.value=new T.DataTexture(height,side,side,T.RedFormat,T.FloatType);
    tex.minFilter=tex.magFilter=T.NearestFilter;
    maps.set(u,cache={height,parts:[],left:Infinity,back:Infinity,check:0})
  }
  // A four-metre guard band covers all visible drops. Snap the new origin
  // to the same texel lattice so an unmoving eave doesn't crawl.
  const shifted=Math.abs(x-cache.left-span*.5)>4||Math.abs(z-cache.back-span*.5)>4;
  if(!shifted&&cache.check-->0)return;
  cache.check=9;
  const left=shifted?Math.round(x)-span*.5:cache.left;
  const back=shifted?Math.round(z)-span*.5:cache.back;
  const parts=[];
  const visit=object=>{
    if(!object.isMesh)return;
    const g=object.geometry;
    const b=g.boundingSphere;
    if(b&&(b.center.x+b.radius<left||b.center.x-b.radius>left+span||
      b.center.z+b.radius<back||b.center.z-b.radius>back+span))return;
    if(!g.boundingBox)g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    if(max.x>=left&&min.x<=left+span&&max.z>=back&&min.z<=back+span)parts.push(g)
  };
  for(const [id,item] of active){
    if(id[0]==='b'&&item.lod===0)item.node?.traverse(visit)
  }
  if(!shifted&&parts.length===cache.parts.length&&parts.every((g,i)=>g.id===cache.parts[i]))return;
  cache.parts=parts.map(g=>g.id);cache.left=left;cache.back=back;
  cache.height.fill(empty);
  for(const g of parts)project(g,left,back,cache.height);
  u.rainBounds.value.set(left,back,1/span);
  u.rainCeiling.value.needsUpdate=true
}

export function covered(u,x,y,z){
  const m=maps.get(u);
  if(!m)return false;
  const i=Math.floor((x-m.left)*scale),j=Math.floor((z-m.back)*scale);
  return i>=0&&i<side&&j>=0&&j<side&&m.height[j*side+i]>y+.13
}
