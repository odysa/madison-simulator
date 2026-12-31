import * as T from 'three';

// A tile of radial normal directions, distances and onset times. Waves
// evolve in the material, so a dry camera needs no render target or pass.
export function rippleMap(){
  const size=256,pixels=new Uint8Array(size*size*4);
  let seed=17431;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const u=11+10*random(),v=11+10*random(),time=255*random();
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){
      const a=x+.5-u,b=y+.5-v,r=Math.hypot(a,b);
      const k=4*((32*j+y)*size+32*i+x);
      pixels[k]=Math.round(127.5+127*a/r);pixels[k+1]=Math.round(127.5+127*b/r);
      pixels[k+2]=Math.min(255,Math.round(r*23));pixels[k+3]=time
    }
  }
  const t=new T.DataTexture(pixels,size,size);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t
}

export const rippleShader=`
uniform sampler2D rippleMap;
vec3 rainRing(vec2 uv,float t){
  vec4 hit=textureLod(rippleMap,uv,0.);
  float age=fract(t+hit.a);
  float d=(hit.b-.9*age)*7.;
  float crest=max(0.,1.-abs(d));
  float wake=max(0.,1.-abs(d+1.65));
  float energy=smoothstep(0.,.09,age)*(1.-smoothstep(.39,.98,age));
  return vec3((hit.rg*2.-1.)*(crest-.67*wake),crest)*energy;
}`;
