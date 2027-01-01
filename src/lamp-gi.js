import * as T from 'three';
import {inPolygon} from './geo.js';

// 80 m across, 2 m pitch. Three vertically stacked slices at 0, 4 and 8 m
// above local terrain. Alpha stores the terrain height in quarter metres.
const N=41,area=N*N;
export function lampUniforms(){
  const map=new T.DataTexture(new Uint8Array(area*12),N,N*3);
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return {lampField:{value:map},lampOrigin:{value:new T.Vector2()},giIntensity:{value:0}}
}
function wall(w,x,z){
  return w.solid.get(x,z).some(o=>o.type==='building'&&inPolygon(o.rings,x,z))
}

// Trace horizontal spokes to the first facade. Ground patches along a
// spoke stop at that facade. Albedos approximate the campus materials.
export function patches(w,lamp){
  const out=[];
  for(let k=0;k<12;k++){
    const a=k*Math.PI/6,dx=Math.cos(a),dz=Math.sin(a);
    for(let r=1;r<12;r+=2){
      const x=lamp.x+dx*r,z=lamp.z+dz*r;
      if(wall(w,x,z)){
        out.push({x:x-dx,y:lamp.y-2,z:z-dz,nx:-dx,ny:0,nz:-dz,
          energy:9*(1-r/12),albedo:[.85,.48,.31]});
        break
      }
      const y=w.altitude(x,z),h=lamp.y-y,r2=r*r+h*h;
      if(h<0||r2>=144||y<.1)continue;
      const energy=(1-r2/144)**2*Math.min(1,32/(r2+6))*h/Math.sqrt(r2)*r*Math.PI/3;
      out.push({x,y,z,nx:0,ny:1,nz:0,energy,
        albedo:w.onLawn(x,z)?[.32,.63,.21]:[.78,.74,.66]})
    }
  }
  return out
}

function terrain(w,origin){
  const rgb=new Float32Array(area*9),height=new Float32Array(area);
  const blocked=new Uint8Array(area);
  for(let j=0;j<area;j++){
    const x=origin.x+2*(j%N),z=origin.y+2*Math.floor(j/N);
    height[j]=w.altitude(x,z);
    blocked[j]=wall(w,x,z)?1:0
  }
  return {height,blocked,rgb}
}

// Cache each lamp separately so fading at the selection boundary only
// mixes existing buffers. The grid and live lamps bound the cache size.
function contribution({height,blocked},origin,samples){
  const rgb=new Float32Array(area*9);
  for(const p of samples){
    const cx=Math.round((p.x-origin.x)/2),cz=Math.round((p.z-origin.y)/2);
    for(let z=Math.max(0,cz-7);z<=Math.min(N-1,cz+7);z++){
      for(let x=Math.max(0,cx-7);x<=Math.min(N-1,cx+7);x++){
        const j=z*N+x;
        if(blocked[j])continue;
        const dx=origin.x+2*x-p.x,dz=origin.y+2*z-p.z,h2=dx*dx+dz*dz;
        if(h2>=196)continue;
        for(let layer=0;layer<3;layer++){
          const dy=height[j]+.9+4*layer-p.y,r2=h2+dy*dy;
          const cosine=Math.max(0,dx*p.nx+dy*p.ny+dz*p.nz)/Math.sqrt(r2+.25);
          const f=p.energy*cosine*Math.max(0,1-r2/225)/(Math.PI*(r2+3));
          const i=(j+area*layer)*3;
          for(let c=0;c<3;c++)rgb[i+c]+=p.albedo[c]*f
        }
      }
    }
  }
  return rgb
}

function mixField(field,{height,rgb},sources){
  rgb.fill(0);
  for(const {flux,weight} of sources){
    for(let i=0;i<rgb.length;i++)rgb[i]+=flux[i]*weight
  }
  const bytes=field.image.data;
  for(let i=0;i<area*3;i++){
    for(let c=0;c<3;c++)bytes[4*i+c]=Math.min(255,Math.round(rgb[i*3+c]*255));
    bytes[4*i+3]=Math.max(0,Math.min(255,Math.round(height[i%area]*4)))
  }
  field.needsUpdate=true
}

export function updateLampGI(game){
  const {light,world,settings,camera}=game,u=light.u;
  u.giIntensity.value=0;
  if(!u.lampCount.value||!u.twilight.value||settings.lampGI===false)return;
  const x=8*Math.round(camera.position.x/8)-40,z=8*Math.round(camera.position.z/8)-40;
  const lights=u.pathLights.value.slice(0,u.lampCount.value)
    .filter(p=>Math.abs(p.x-x-40)<54&&Math.abs(p.z-z-40)<54)
    .sort((a,b)=>a.x-b.x||a.z-b.z);
  if(!lights.length)return;
  const key=[x,z,...lights.flatMap(p=>[p.x,p.y,p.z,Math.round(p.w*16)])].join(',');
  if(light.lampKey!==key){
    const origin=u.lampOrigin.value;
    const moved=!light.lampGrid||origin.x!==x||origin.y!==z;
    if(moved)light.lampGrid=terrain(world,origin.set(x,z));
    const cache=new Map(),sources=lights.map(p=>{
      const id=[p.x,p.y,p.z].join(',');
      const previous=light.lampCache?.get(id);
      const samples=previous?.samples??patches(world,p);
      const flux=moved||!previous?contribution(light.lampGrid,origin,samples):previous.flux;
      cache.set(id,{samples,flux});
      return {flux,weight:p.w}
    });
    mixField(u.lampField.value,light.lampGrid,sources);
    light.lampCache=cache;light.lampKey=key
  }
  u.giIntensity.value=u.twilight.value
}

export const lampShader=`
uniform sampler2D lampField;
uniform vec2 lampOrigin;
uniform float giIntensity;
vec3 lampBounce(vec3 p){
  vec2 q=(p.xz-lampOrigin)*.5;
  float edge=max(abs(q.x-20.),abs(q.y-20.));
  if(giIntensity<=0.||edge>=20.)return vec3(0.);
  vec2 uv=(q+.5)/vec2(41.,123.);
  vec4 a=texture2D(lampField,uv);
  float level=clamp((p.y-a.a*63.75)*.25,0.,3.);
  vec3 b=texture2D(lampField,uv+vec2(0.,1./3.)).rgb;
  vec3 c=texture2D(lampField,uv+vec2(0.,2./3.)).rgb;
  vec3 flux=mix(mix(a.rgb,b,min(level,1.)),c,clamp(level-1.,0.,1.));
  return giIntensity*vec3(.44,.31,.17)*flux*(1.-smoothstep(16.,20.,edge))*(1.-smoothstep(2.,3.,level));
}
`;
