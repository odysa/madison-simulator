// Outdoor art direction. Targets are unlit sRGB swatches, not post effects.
// Relative texture variation survives a change of LOD or lighting. Packed
// normal, cavity, aperture, opacity and height channels remain untouched.
export const swatches={
  paving:[149,96,74],redBrick:[158,96,73],armory:[171,111,86],
  concrete:[161,156,145],asphalt:[85,84,82],limestone:[189,182,166],
  turf:[76,103,55],dormant:[120,114,75],bark:[104,87,70]
};
const rgb=key=>'vec3('+swatches[key].map(v=>(v/255).toFixed(6)).join(',')+')';
export const exteriorPalette=`
const vec3 campusPaver=${rgb('paving')},campusBrick=${rgb('redBrick')},armoryBrick=${rgb('armory')};
const vec3 castConcrete=${rgb('concrete')},roadAggregate=${rgb('asphalt')},cutLimestone=${rgb('limestone')};
const vec3 summerTurf=${rgb('turf')},autumnTurf=${rgb('dormant')},mapleBark=${rgb('bark')};
float materialValue(vec3 c){return dot(c,vec3(.25,.65,.10));}
// Use chroma from the sample without multiplying the baked hue by a
// second full-strength colour. 'mean' is specific to the source scan.
vec3 matchScan(vec3 c,vec3 mean,vec3 target,float contrast,float chroma){
  vec3 residual=c-mean;
  return max(vec3(.015),target+contrast*mix(vec3(materialValue(residual)),residual,chroma));
}
vec3 leafPigment(vec3 c){
  float y=materialValue(c);
  float green=smoothstep(-.03,.15,c.g-c.r);
  vec3 muted=mix(vec3(y),c,mix(.86,.74,green));
  return max(vec3(.012),muted*mix(vec3(.98,.997,1.),vec3(.969,.96,1.038),green));
}
float dryGrassRoughness(float r,float closeAmount){
  // Grass004 and grass_ground have different roughness baselines.
  float scanMean=mix(.933,.263,closeAmount);
  return clamp(.80+.39*(r-scanMean),.69,.94);
}
float castRoughness(float r){
  return clamp(.746+.56*(r-.518),.61,.89);
}
`;
