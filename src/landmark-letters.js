import {CustomBlending,NoBlending,OneFactor} from 'three';

// Partitions share the vertex streams but each has its own static indices.
// All three vertices of a facade triangle carry the same tile. Inspect the
// first one once per triangle, stopping at the first inscription.
export function letterMode(geometry){
  const data=geometry.userData;
  if(data.letterMode!==undefined)return data.letterMode;
  const tile=geometry.attributes.tile?.array,index=geometry.index?.array;
  let mode=NoBlending;
  if(tile&&index){
    for(let i=0;i<index.length;i+=3){
      if(tile[index[i]]===-12){mode=CustomBlending;break}
    }
  }
  data.letterMode=mode;
  return mode
}

// Three selects the blend state after onBeforeRender. Letters follow their
// backing panels in opaque draw order and all other fragments write alpha 1.
export const letterBlend={
  blending:NoBlending,blendSrcAlpha:OneFactor,
  onBeforeRender(renderer,scene,camera,geometry){this.blending=letterMode(geometry)}
};

// Keep view-space positions local before projection. Combining the two
// matrices first loses enough depth precision on streets a kilometre from
// the origin for the backing panel to cover whole letter quads.
export function letterVertex(shader){
  return shader.replace('projectionMatrix*viewMatrix*p','projectionMatrix*(viewMatrix*p)')
}

export const letterShader=`
vec4 inscription(vec2 uv,vec3 ink,vec3 n,vec3 eye,vec3 p){
  // Retain anisotropy along a receding sign but avoid the washed-out coarser
  // mip. Keep at least four texels per atlas cell and fade subpixel letters.
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  vec2 span=(abs(dx)+abs(dy))*vec2(8.,5.);
  float pixel=max(span.x,span.y);
  float scale=.71/max(1.,pixel*3.);
  vec2 atlas=vec2(1.,.4);
  float mark=textureGrad(letterMask,uv*atlas,dx*scale*atlas,dy*scale*atlas).a;
  float coverage=sat((mark-.025)*1.58)*(1.-smoothstep(.39,.86,pixel));
  if(coverage<.01)discard;
  float glint=sat(.31+dot(normalize(sun+eye),n));
  return vec4(fogged(ink*(.761+.189*glint)*(.911+.089*mark),p),coverage);
}`;
