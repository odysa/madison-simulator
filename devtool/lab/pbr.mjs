// A conservative project triage rule, not a universal PBR validity test.
// Compare luminance with neutral sRGB swatches in the shader's linear space.
const linear=code=>((code/255+.055)/1.055)**2.4;
const lo=linear(30).toFixed(9),hi=linear(240).toFixed(9);
export const wgslPBR=`
fn labY(c:vec3f)->f32{return dot(c,vec3f(.2126,.7152,.0722));}
fn labRange(c:vec3f,special:bool)->vec3f{
  if(special){return vec3f(.55,.35,.75);}
  let y=labY(c);
  if(y<${lo}){return vec3f(0.,.8,1.);}
  if(y>${hi}){return vec3f(1.,.2,.1);}
  return vec3f(.16+.64*sqrt(max(0.,y)));
}`;
export const glslPBR=`
highp float lmY(highp vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
highp vec3 lmRange(highp vec3 c,bool special){
  if(special)return vec3(.55,.35,.75);
  highp float y=lmY(c);
  if(y<${lo})return vec3(0.,.8,1.);
  if(y>${hi})return vec3(1.,.2,.1);
  return vec3(.16+.64*sqrt(max(0.,y)));
}`;
