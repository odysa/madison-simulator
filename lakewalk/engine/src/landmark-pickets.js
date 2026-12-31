// Balcony and porch railings are a single quad with the gaps cut out. Past
// the distance where individual bars resolve, the quad closes and takes the
// average of the bars and the shaded recess behind them, so it never sparkles.
export const picketShader=`
float cutPickets(vec2 st){
  float footprint=fwidth(st.x);
  if(footprint>.4)return .58;
  if(st.y>.055&&st.y<.945&&abs(fract(st.x)-.5)>.15+footprint*.26)discard;
  return mix(1.,.8,smoothstep(.2,.4,footprint));
}`;
