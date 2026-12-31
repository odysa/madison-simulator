// Field paint is narrower than a distant terrain texel. Measure the area
// covered by each stripe in metres, using the footprint of a screen pixel.
// Stay on the terrain itself, including across the seams between tiles.
export const lakeshorePaint=`
#ifdef LAKESHORE_FIELDS
float fieldStroke(float dist,float radius,float aa){
  return clamp(.5+(radius-abs(dist))/aa,0.,min(1.,2.*radius/aa));
}
float fieldFrame(vec2 q,vec2 span,vec2 aa){
  vec2 edge=q-span;
  return max(edge.y<.06?fieldStroke(edge.x,.059,aa.x):0.,
             edge.x<.06?fieldStroke(edge.y,.059,aa.y):0.);
}
vec3 turfAt(vec3 lawn,vec3 tone,vec2 p,vec2 footprint){
  vec2 aa=max(footprint,vec2(.003));
  // Retain the directional grass fibres and close surface detail, with
  // a less straw-coloured base and less local wear than the campus lawn.
  float pile=clamp(1.+1.26*(lawn.g-tone.g)+.41*(lawn.r-tone.r),.55,1.4);
  vec3 white=vec3(.929,.935,.874);
  if(p.y< -128.){
    // 100 yards east-west. The measured long axis turns slightly south.
    vec2 q=abs(mat2(1.,-.00659,.00659,1.)*(p+vec2(1974.12,156.25)));
    if(q.x>45.69||q.y>25.95)return lawn;
    float lines=0.;
    if(q.y<=24.52){
      float step5=abs(mod(q.x+2.278,4.556)-2.278);
      float every=fieldStroke(step5,.058,aa.x);
      float hash=fieldStroke(mod(q.x+.4556,.9112)-.4556,.048,aa.x)
                *fieldStroke(q.y-6.43,.326,aa.y);
      lines=max(max(every,hash),fieldStroke(q.y-24.45,.066,aa.y));
    }
    return mix(vec3(.119,.312,.222),white,lines)*(.23+.77*pile);
  }
  // Bruce has chamfered corners, a stepped north edge below the trail
  // and a narrow extension between the two gates on its east side.
  if(p.x< -2020.8-.00533*(p.y+111.5)||p.y< -118.3||p.x+p.y< -2132.2||
     p.x< -2021.4+.83333*(p.y-1.1)||p.y>7.1+.00094*(p.x+2016.4)||
     p.x> -1798.-.9434*(p.y-2.))return lawn;
  if(p.y< -99.6+.00231*(p.x+1851.3)){
    if(p.x> -1860.2+max(0.,p.y+108.2)*1.035)return lawn;
  }else if(p.y< -85.8+.03704*(p.x+1797.8)){
    if(p.x>min(-1797.8,-1808.+(p.y+99.5)*1.05155))return lawn;
  }else if(p.x>(p.y< -37.8?-1789.7-.0126*(p.y+85.5):-1798.2+.005*(p.y+37.8)))return lawn;
  // Five full flag football grids. Ten-yard end zones plus four
  // twenty-yard sections, with paired short marks along the inside.
  float grid=0.;
  if(p.x> -2016.4&&p.x< -1803.9){
    vec2 f=abs(vec2(mod(p.x+2016.4,42.5)-21.25,p.y+47.63));
    grid=fieldFrame(f,vec2(18.29,45.72),aa);
    if(f.x<18.29&&f.y<40.){
      float line=abs(mod(f.y+9.144,18.288)-9.144);
      grid=max(grid,fieldStroke(line,.055,aa.y));
      grid=max(grid,fieldStroke(f.x-4.57,.052,aa.x)*fieldStroke(line,.24,aa.y));
      grid=max(grid,fieldStroke(f.x,.174,aa.x)*fieldStroke(f.y-23.78,.174,aa.y));
    }
  }
  // The baseball and softball corners use darker turf. Only the
  // placement marks are permanent, not full diamonds or dirt infields.
  vec2 nw=p+vec2(2013.44,111.7),se=-p-vec2(1806.26,1.91);
  bool infield=(min(nw.x,nw.y)>0.&&length(nw-10.)<31.)||
               (min(se.x,se.y)>0.&&length(se-9.)<24.5);
  vec2 bases=nw.x<100.?nw:se;
  float span=nw.x<100.?27.43:18.29;
  vec2 mark=abs(abs(bases-.5*span)-.5*span);
  grid=max(grid,fieldStroke(mark.x,.184,aa.x)*fieldStroke(mark.y,.184,aa.y));
  // Full-size soccer overlay, including both penalty and goal areas.
  vec2 q=abs(p+vec2(1900.,56.74));
  float yellow=fieldFrame(q,vec2(34.2,54.98),aa);
  if(q.x<=34.2&&q.y<=54.98){
    vec2 goal=vec2(q.x,54.98-q.y);
    yellow=max(yellow,fieldStroke(length(vec2(34.2-q.x,goal.y))-.914,.056,max(aa.x,aa.y)));
    yellow=max(yellow,fieldStroke(q.y,.059,aa.y));
    yellow=max(yellow,fieldStroke(length(q)-9.15,.059,max(aa.x,aa.y)));
    yellow=max(yellow,fieldFrame(goal,vec2(20.16,16.46),aa));
    yellow=max(yellow,fieldFrame(goal,vec2(9.16,5.49),aa));
  }
  // The auxiliary markings west of the centre field stop short of
  // the gap. Keep the upper baseline and west sideline white.
  if(nw.x>=-.07&&nw.x<=68.3&&q.y<=55.05){
    yellow=max(yellow,fieldStroke(nw.x-68.23,.059,aa.x));
    yellow=max(yellow,fieldStroke(q.y,.059,aa.y));
    grid=max(grid,fieldStroke(nw.y,.059,aa.y));
    grid=max(grid,fieldStroke(nw.x,.059,aa.x));
  }
  vec3 turf=mix(vec3(.177,.406,.258)*(infield?.843:1.),white,grid);
  return mix(turf,vec3(.996,.767,.248),yellow)*(.23+.77*pile);
}
#endif`;
