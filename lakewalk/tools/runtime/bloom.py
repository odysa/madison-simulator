from pathlib import Path as P
def bloom(s):
 key='fn bright(uv:vec2f)->vec3f{\n  let c=sampleScene(uv);'
 guard="""// Reject invalid HDR components before downsampling spreads them to adjacent pixels.
fn bloomInput(value:vec3f)->vec3f{
  let bits=bitcast<vec3u>(value);
  return select(vec3f(0.),value,bits<vec3u(0x7f800000u));
}
fn bright(uv:vec2f)->vec3f{
  let c=bloomInput(sampleScene(uv));"""
 glow='textureSampleLevel(glow,linearClamp,uv,0.).rgb'
 assert s.count(key)==1 and s.count('config.w*'+glow)==1
 return s.replace(key,guard).replace('config.w*'+glow,'config.w*bloomInput('+glow+')')
