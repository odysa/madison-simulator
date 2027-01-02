import {lampField} from './lamp-field.js';

// The player's own light and the nearest cars.
export const BEAMS=6;
// Every uniform here is zero for the clear fall day the campus was built
// for, so a material that knows nothing about the weather still looks right.
//   climate: cloud, night, snow on the ground, wet ground
//   foliageYear: bare trees, green leaves, spring leaves, fallen leaves gone
//   keyLight: lost direct light, moonlight, lost warmth, fog per meter
//   dusk: direction of the sun (x, z), strength of its afterglow, and winter-night aurora strength
export const climateUniforms=`
uniform vec4 climate,foliageYear,keyLight,dusk;
uniform vec4 beamAt[${BEAMS}];
uniform vec3 beamTo[${BEAMS}];
`;
export const climateField=lampField+`
#define HAS_CLIMATE_FIELD 1
// Light a material gives off by itself. It shows after dark.
vec3 nightGlow=vec3(0.);
// How well snow and rain stay on this surface. People and cars shed them.
float exposedSurface=1.;
float softNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f*=f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1.,0.)),f.x),
    mix(hash12(i+vec2(0.,1.)),hash12(i+1.),f.x),f.y);
}
float directPower(){return 1.-keyLight.x;}
// Overcast light comes from the whole sky, so shade is brighter than on a
// clear day. City light keeps the night soft, and warmer under cloud.
vec3 climateTone(){
  vec3 tone=mix(vec3(1.),vec3(1.21,1.23,1.25),climate.x);
  return tone*mix(vec3(1.),mix(vec3(.295,.328,.425),vec3(.385,.358,.365),climate.x),climate.y);
}
vec3 atmosphere(vec3 clear,vec3 ray){
  vec3 air=mix(clear,vec3(.702,.735,.768),climate.x);
  air=mix(air,mix(vec3(.056,.076,.145),vec3(.172,.152,.146),climate.x),climate.y);
  if(dusk.z>.001){
    float side=dot(normalize(ray.xz+vec2(.00001)),dusk.xy)*.5+.5;
    float low=exp(-max(0.,ray.y)*4.6);
    vec3 glow=mix(vec3(.61,.36,.42),vec3(1.,.56,.27),side*side);
    air=mix(air,glow,dusk.z*low*(.18+.62*side*side)*(1.-.45*climate.y));
  }
  return air;
}
// Two thirds of the rooms on campus are lit after dark.
vec3 litRoom(float seed){
  return step(.34,fract(seed*7.31))*mix(vec3(1.12,.68,.26),vec3(.96,.84,.58),fract(seed*23.7))*(.72+.56*fract(seed*3.17));
}
// Headlights. Low beams fall on the road ahead and fade within a block.
// night-lights.js packs active beams from slot 0, so slot 0 == 0 means none are active.
vec3 beamLight(vec3 p){
  if(beamAt[0].w<=0.)return vec3(0.);
  float sum=0.;
  for(int i=0;i<${BEAMS};i++){
    vec3 ray=p-beamAt[i].xyz;
    float d=length(ray)+.05;
    ray/=d;
    float cone=sat(dot(ray,beamTo[i])*6.9-5.8)*(1.-.8*sat(ray.y*7.7));
    float face=.7-.3*dot(lampSide,ray);
    sum+=beamAt[i].w*cone*cone*face*sat(1.44-d*.0313)/(1.+.0045*d*d);
  }
  return sum*vec3(1.05,.98,.84);
}
// A long shader works its headlights out first. A loop at its end takes
// some compilers seconds longer.
#ifdef HEADLIGHTS_FIRST
vec3 headlights=vec3(0.);
#else
#define headlights beamLight(p)
#endif
vec3 climateLit(vec3 c,vec3 p){
  vec3 result=c*climateTone();
  if(climate.y>.004)result+=climate.y*(nightGlow+c*(lampLight(p)+headlights));
  return result;
}
float snowOn(vec3 n,vec3 p){
  if(climate.z<.004||n.y<=.299)return 0.;
  float drift=softNoise(p.xz*.73)*.62+softNoise(p.xz*3.9+p.y)*.38;
  float level=smoothstep(.42,.77,n.y+.24*(drift-.5));
  float depth=smoothstep(.0,.3,climate.z*exposedSurface*1.32-drift);
  // Nothing settles on what the player holds in front of the camera.
  return level*depth*smoothstep(1.05,1.62,distance(VIEW_EYE,p));
}
vec3 snowed(vec3 base,vec3 n,vec3 p){
  float cover=snowOn(n,p);
  return cover>0.?mix(base,vec3(.902,.921,.951),cover):base;
}
float dampness(vec3 n){return climate.w*exposedSurface*smoothstep(-.1,.75,n.y);}
// Turn fall pigment into the same leaf earlier in the year. The brightness
// of each leaf and twig stays, so the crowns keep their depth.
vec3 seasonLeaf(vec3 pigment){
  if(foliageYear.y<.004)return pigment;
  float value=dot(pigment,vec3(.38,.52,.1));
  vec3 mature=vec3(.52,.86,.27)*value,young=vec3(.78,1.08,.34)*value;
  return mix(pigment,mix(mature,young,foliageYear.z),foliageYear.y);
}
vec3 bareTwigs(vec3 pigment){
  float value=dot(pigment,vec3(.33,.55,.12));
  return mix(pigment,vec3(.46,.41,.37)*(.45+.75*value),foliageYear.x);
}
// Dormant turf is straw-colored, May turf is fresh and lush.
vec3 seasonTurf(vec3 turf){
  float value=dot(turf,vec3(.33,.56,.11));
  vec3 lush=mix(vec3(.62,1.12,.36),vec3(.7,1.19,.37),foliageYear.z)*value;
  turf=mix(turf,lush,.62*foliageYear.y);
  return mix(turf,vec3(1.12,1.,.7)*value,.85*foliageYear.x);
}
`;
// The sky in windows, paint and metal. Reflections are too soft for stars or
// the folds of a cloud, and every glossy shader has to compile this.
export const climateSky=`
vec3 nightAir(vec3 ray){
  float up=sat(ray.y);
  // Madison lights the haze low over the isthmus against a deep midnight sky.
  return mix(vec3(.095,.134,.238),vec3(.022,.040,.098),smoothstep(0.,.58,up))+vec3(.195,.118,.056)*exp(-up*6.5);
}
vec3 cityCloud(vec3 ray){return mix(vec3(.212,.19,.178),vec3(.125,.117,.128),smoothstep(.02,.6,ray.y));}
vec3 throughFog(vec3 sky,vec3 ray){
  if(dusk.z>.001)sky=mix(sky,atmosphere(sky,ray),dusk.z);
  // Fog has no horizon.
  float thick=1.-exp(-keyLight.w*420./(max(0.,ray.y)*2.4+.35));
  return mix(sky,atmosphere(vec3(.79,.83,.86),ray),thick);
}
vec3 climateSkyAt(vec3 clear,vec3 ray){
  vec3 sky=climate.y>=1.?vec3(0.):mix(clear,mix(vec3(.702,.735,.768),vec3(.67,.696,.727),smoothstep(.01,.35,ray.y)),smoothstep(0.,.85,climate.x));
  if(climate.y>.004)sky=mix(sky,mix(nightAir(ray),cityCloud(ray),climate.x*.94),climate.y);
  return throughFog(sky,ray);
}
`;
// The sky itself, for the dome and the lake. Goes after `common`.
export const openSky=`
float starField(vec3 ray){
  vec3 q=ray*104.,cell=floor(q);
  float seed=hash12(cell.xy+cell.z*vec2(17.13,41.71));
  if(seed<.93)return 0.;
  vec3 at=cell+.25+.5*vec3(hash12(cell.yz+3.1),hash12(cell.zx+7.7),hash12(cell.xy+11.3));
  return (1.-smoothstep(.05,.21,distance(q,at)))*(.3+.7*fract(seed*61.7));
}
vec3 auroraBorealis(vec3 ray){
  if(dusk.w<=.004||ray.y<=.008)return vec3(0.);
  // North is -Z in Madison campus coordinates, looking out across Lake Mendota.
  float north=smoothstep(-.22,.48,-ray.z);
  float elev=smoothstep(.016,.13,ray.y)*(1.-smoothstep(.66,.96,ray.y));
  float mask=dusk.w*north*elev;
  if(mask<=.002)return vec3(0.);
  float t=time*.052;
  vec3 glow=vec3(0.);
  for(int i=0;i<10;i++){
    float h=(float(i)+.5)*.1;
    vec2 p=ray.xz/(ray.y+.34-.24*h);
    // Two-octave domain warp for delicate folded arcs and hairpin curls.
    float w1=softNoise(vec2(p.x*.36+t*.45,p.y*.32-t*.22));
    float w2=softNoise(vec2(p.x*.95-t*.38+w1*2.4,p.y*.85+t*.28));
    float fold=sin(p.x*.85+t*1.1+w1*3.8)*.48+cos(p.x*1.85-t*.75+w2*2.9)*.22+(w2-.5)*.38;
    // Three sharp, gossamer curtain ribbons at staggered depths across the northern sky.
    float d1=abs(p.y+1.32+fold);
    float r1=exp(-d1*d1*24.)+exp(-d1*d1*4.5)*.28;
    float fold2=sin(p.x*.64-t*.9+w1*3.2+1.8)*.58+cos(p.x*1.42+t*.62+w2*2.1)*.18;
    float d2=abs(p.y+2.28+fold2);
    float r2=(exp(-d2*d2*18.)+exp(-d2*d2*3.8)*.25)*.82;
    float fold3=sin(p.x*1.12+t*.78-w2*3.4+3.7)*.42;
    float d3=abs(p.y+3.35+fold3);
    float r3=(exp(-d3*d3*12.)+exp(-d3*d3*3.2)*.22)*.58;
    float ribbon=r1+r2+r3;
    // High-frequency vertical magnetic ray filaments ("piano-key" pillars).
    float u=p.x+fold*.55;
    float fine=softNoise(vec2(u*11.5+t*.4,p.y*1.2-t*.5));
    float micro=softNoise(vec2(u*24.-t*.7,p.y*1.9+t*.35));
    float shimmer=.55+.45*sin(u*18.+t*3.6+w2*4.5+h*2.2);
    float rays=.24+.76*(fine*.62+micro*.38)*shimmer;
    float profile=smoothstep(0.,.11,h)*exp(-h*1.75);
    float sheet=ribbon*rays*profile;
    // Multi-hue geomagnetic spectrum varying across height, azimuth and time:
    // pink-magenta nitrogen fringe at sharp bottom folds -> emerald/teal/ice-blue mid -> violet/crimson upper plumes.
    float hue=.5+.5*sin(p.x*.68+w1*3.1-t*.85);
    float hue2=.5+.5*cos(p.x*.46-w2*2.6+t*.62);
    vec3 rim=vec3(.96,.22,.64);
    vec3 lowA=mix(vec3(.14,.98,.42),vec3(.05,.92,.76),hue);
    vec3 mid=mix(lowA,vec3(.08,.68,.98),hue2*.55);
    vec3 high=mix(vec3(.54,.18,.94),vec3(.92,.14,.46),hue);
    vec3 tint=mix(mid,high,smoothstep(.26,.78,h));
    tint=mix(rim,tint,smoothstep(.02,.15,h+.06*(1.-hue2)));
    glow+=tint*sheet;
  }
  return glow*(mask*.62);
}
vec3 nightSky(vec3 ray){
  vec3 c=nightAir(ray)+vec3(.8,.86,1.)*starField(ray)*smoothstep(.03,.24,sat(ray.y));
  c+=auroraBorealis(ray);
  float facing=dot(ray,sun)*step(.001,keyLight.y);
  float disc=smoothstep(.99992,.99996,facing);
  c+=keyLight.y*(vec3(.92,.93,.89)*disc*(.8+.2*softNoise(ray.xy*230.))
    +vec3(.16,.19,.25)*pow(sat(facing),900.)+vec3(.03,.037,.055)*pow(sat(facing),24.));
  return c;
}
vec3 cloudDeck(vec3 ray){
  vec2 p=ray.xz/(max(0.,ray.y)+.19)+time*vec2(.0021,.0009);
  float folds=softNoise(p*1.3)*.58+softNoise(p*3.1+4.7)*.28+softNoise(p*7.3)*.14;
  vec3 deck=mix(vec3(.55,.585,.63),vec3(.79,.807,.823),folds);
  vec3 level=vec3(.702,.735,.768);
  return mix(level,deck,smoothstep(.01,.35,ray.y));
}
vec3 openSky(vec3 ray){
  vec3 sky=vec3(0.);
  if(climate.y<1.){
    if(climate.x>=.85)sky=cloudDeck(ray);
    else{
      sky=clearSky(ray);
      if(climate.x>.004)sky=mix(sky,cloudDeck(ray),smoothstep(0.,.85,climate.x));
    }
  }
  if(climate.y>.004){
    vec3 night=nightSky(ray);
    if(climate.x>0.){
      float folds=.86+.28*softNoise(ray.xz/(max(0.,ray.y)+.3)*2.1);
      night=mix(night,cityCloud(ray)*folds,climate.x*.94);
    }
    sky=climate.y>=1.?night:mix(sky,night,climate.y);
  }
  return throughFog(sky,ray);
}
`;
