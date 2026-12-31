// Only the actual outdoor panes use this program. The campus is culled
// while indoors. Intersect the view ray with the major surrounding planes
// rather than drawing a second copy of every building and every tree.
export const outlook=`
#ifdef REDGYM_SKY
  uniform sampler2D skyDome;
#endif
#ifdef REDGYM_TREES
  uniform sampler2D canopy;
#endif
#ifdef REDGYM_TWIGS
  uniform highp sampler2DArray sprays;
#endif

vec3 beyond(vec3 direction,vec3 sun){
  vec3 d=vec3(dot(direction.xz,vec2(basis.x,-basis.y)),direction.y,
              dot(direction.xz,basis.yx));
  float bright=sat(dot(d,sun));
  float halo=pow(bright,27.);
  float up=max(0.,d.y);
  #ifdef REDGYM_SKY
    float u=mix(.247748,-.0781684,late)+atan(d.x,-d.z)/TAU;
    float v=atan(up*mix(1.469,.7159,late),max(.0001,length(d.xz)))*.63661977;
    float drift=.0043*sin(seconds*.0048)*(1.-smoothstep(.48,.941,bright));
    vec3 sky=textureLod(skyDome,vec2(u+drift,v),.71).rgb;
  #else
    vec3 sky=mix(vec3(.832,.863,.89),vec3(.325,.603,.857),smoothstep(.04,.72,up));
  #endif
  float rim=1.-smoothstep(.0,.348,up);
  sky*=mix(vec3(.943,1.,1.04),vec3(1.04,1.012,.938),late);
  sky=mix(sky,vec3(.991,.799,.611),rim*.345*late);
  sky+=halo*mix(vec3(.214,.163,.113),vec3(.346,.192,.141),late);
  if(d.y<0.){
    sky=mix(vec3(.329,.475,.542),sky,smoothstep(-.044,.011,d.y));
  }
  return square(sky)*mix(2.38,1.938,late);
}

// The six broad groups of conference rooms across the Pyle Center court.
// The paired windows are set into the buff patterned masonry. The painted
// glazing bars are kept distinct from the cream masonry around each group.
vec3 conference(vec2 p,float pixel){
  float y=p.y+.18;
  float w=(61.48-14.47)/6.;
  float unit=(-p.x-14.47)/w;
  float u=fract(unit)-.5;
  float x=(u-floor(u/.281+.5)*.281)*w;
  vec3 buff=vec3(.798,.743,.616);
  vec3 lintel=vec3(.895,.855,.764);
  float sky=smoothstep(2.,13.,y);
  float lit=late*smoothstep(4.7,5.3,y);
  vec3 daylight=mix(vec3(.923,1.047,1.182),vec3(1.283,.937,.662),lit);
  vec3 c=buff;
  if(p.x< -14.47&&(y>13.675||(y>5.431&&y<6.301)))c=lintel;
  if(y>14.44)c=vec3(.554,.562,.51);
  float band=smoothstep(5.882,5.914,y)*(1.-smoothstep(6.125,6.16,y));
  c*=1.-.183*band;
  float low=y<5.987?1.071:6.301;
  float high=low<2.?5.431:13.675;
  float edge=min(.112*w-abs(x),.393*w-abs(u*w));
  edge=min(edge,min(y-low,high-y));
  if(edge>0.&&p.x< -14.47){
    vec2 cell=vec2(unit*3.,(y-low)*3./(high-low));
    float split=min(min(abs(x),abs(fract(cell.y+.5)-.5)*(high-low)/3.),abs(y-12.378));
    float variation=hash12(floor(cell));
    float shadow=1.-smoothstep(.019,.237,high-y);
    float fret=1.-smoothstep(.013,.038+pixel*.428,split);
    vec3 glass=mix(vec3(.264,.328,.364),vec3(.573,.686,.764),sky);
    glass*=.811+.296*variation;
    glass*=1.-.161*shadow;
    c=mix(glass,vec3(.224,.212,.198),fret);
    c=mix(lintel*.791,c,smoothstep(.027,.094+pixel*.428,edge));
  }
  // The west-facing bays are in shadow before noon.
  return square(c*daylight)*(.824+.758*sky+lit*.652);
}

vec3 south(vec2 p){
  // The Langdon elevation of Memorial Library and the western return
  // glimpse just beyond the stair tower. Narrow pale stone fins and a
  // parapet interrupt the banding above the street level.
  float strip=fract((p.x-2.654)/2.319);
  float row=fract((p.y-3.112)/3.521);
  vec3 c=vec3(.783,.759,.674);
  if(p.y>3.1&&p.y<24.7){
    float left=max(.0,strip-.153);
    float fin=.5-abs(strip-.5);
    float glass=smoothstep(.201,.247,fin)*smoothstep(.181,.232,row)*(1.-smoothstep(.837,.883,row));
    vec3 pane=mix(vec3(.262,.367,.414),vec3(.579,.683,.748),smoothstep(.7,20.,p.y));
    pane*=.796+.253*hash12(floor(p*vec2(.431,.284)));
    c=mix(c,pane,glass);
    c*=1.-.191*(1.-smoothstep(.0,.087,left));
  }
  return square(c)*mix(vec3(1.323,1.485,1.642),vec3(1.176,.999,.879),late);
}
vec3 unionEast(vec2 p){
  // Memorial Union beyond the west windows. Only the upper floors and
  // cornice are visible from the floor of the drill hall.
  vec2 cell=(p-vec2(-53.178,3.697))/vec2(3.816,4.103);
  vec2 center=abs(fract(cell)-.5);
  vec2 edge=vec2(.171,.344)-center;
  float recess=smoothstep(.016,.046,min(edge.x,edge.y));
  float inner=smoothstep(.002,.018,center.x)*smoothstep(.002,.015,center.y);
  vec3 cut=mix(vec3(.729,.618,.529),vec3(.867,.799,.695),smoothstep(15.7,16.,p.y));
  vec3 glass=vec3(.277,.331,.371)*(.938+.325*hash12(floor(cell)));
  vec3 c=mix(cut,mix(cut*.693,glass,inner),recess);
  if(p.y>18.19)c=cut*(.864+.111*cos(p.y*17.2));
  return square(c)*mix(vec3(2.161,2.131,1.991),vec3(.932,.829,.847),late);
}

#ifdef REDGYM_TWIGS
// At the east windows the nearest tree is only a metre beyond the glass.
// Resolve individual sprays with the same authored leaves as the outdoor
// model. Two intersecting layers share the crown outline but their finer
// detail moves at different depths. The distant trees only use the atlas.
vec4 spray(vec2 p,float family,float lod,float lean){
  vec2 cell=floor(p);
  vec2 v=fract(p)-.5;
  float variety=hash12(cell+family);
  float dx=(variety-.5)*1.81+lean;
  vec2 x=normalize(vec2(1.,dx));
  vec2 q=vec2(dot(v,x),dot(v,vec2(-x.y,x.x)));
  float clip=1.-smoothstep(.437,.5,max(abs(v.x),abs(v.y)));
  clip*=1.-smoothstep(.446,.488,max(abs(q.x),abs(q.y)));
  float id=family+floor(variety*3.);
  return textureLod(sprays,vec3(q+.5,id),lod)*clip;
}
vec4 leafEdge(vec2 p,vec2 tangent,float pixel,vec3 atlas){
  float family=atlas.y<2.5?67.:atlas.y<4.5?64.:61.;
  float sharp=float(textureSize(sprays,0).x)*pixel;
  float lod=clamp(log2(max(.81,sharp*.69))-.33,0.,6.);
  float lean=clamp(-.086*p.x,-.46,.46);
  vec4 a=spray(p*.688,family,lod,lean);
  vec2 q=(p-.69*tangent)*.567;
  q=vec2(.816*q.x+.578*q.y,.816*q.y-.578*q.x);
  vec4 b=spray(q+.517,family,max(0.,lod-.271),lean);
  return a+(1.-a.a)*b;
}
#endif

#ifdef REDGYM_TREES
// Recover the premultiplied colour of a single crown at the measured tree.
// Each sightline has its own intersection, so a building and the branches
// in front of it move apart when walking past a window.
vec3 tree(vec3 c,vec3 eye,vec3 ray,float footprint,vec4 column,vec3 atlas){
  vec2 delta=column.xy-eye.xz;
  float dist=length(delta);
  vec2 right=vec2(-delta.y,delta.x)/max(.01,dist);
  float t=dist*dist/max(.0001,dot(ray.xz,delta));
  if(t>96.)return c;
  vec2 q=vec2(.5+t*dot(ray.xz,right)/(2.*atlas.z),(eye.y+t*ray.y-column.z)/(column.w-column.z));
  float margin=.5-max(abs(q.x-.5),abs(q.y-.5));
  if(margin<.001)return c;
  float move=.0029*sin(seconds*.891+column.y+q.y*5.721);
  q.x+=move*q.y;
  float pad=smoothstep(.001,.026,margin);
  float texels=float(textureSize(canopy,0).y)/8.;
  float lod=clamp(log2(max(.783,texels*footprint*t/(column.w-column.z)))-.496,0.,2.67);
  vec2 uv=(clamp(q,vec2(.012,.008),vec2(.988,.992))+atlas.xy)*vec2(.0625,.125);
  vec4 image=textureLod(canopy,uv,lod);
  vec3 tone=image.rgb/max(image.a,.041);
  float coverage=image.a;
  #ifdef REDGYM_TWIGS
    float pixel=footprint*t;
    if(pixel<.123&&coverage>.033){
      float crown=smoothstep(.028,.217,max(tone.r,tone.g)-tone.b);
      float seed=hash12(column.xy);
      vec2 space=(q-.5)*vec2(2.*atlas.z,column.w-column.z);
      vec2 tangent=vec2(dot(right,ray.xz),ray.y);
      vec4 sprig=leafEdge(space+seed,tangent,pixel,atlas);
      float feature=(1.-smoothstep(.057,.123,pixel))*crown;
      float holes=smoothstep(.036,.759,sprig.a);
      float shape=coverage*(.416+.647*holes)+.289*(holes-.433);
      coverage=mix(coverage,shape,feature);
      vec3 leaf=sprig.rgb/max(sprig.a,.048);
      float illumination=clamp((luma(tone)+.093)*1.812,.4,1.24);
      vec3 local=mix(tone*.775,leaf*illumination,holes*.794);
      tone=mix(tone,local,feature);
    }
  #endif
  tone=mix(tone,vec3(luma(tone)),.073);
  tone*=.968+q.y*.229;
  vec3 sun=square(tone)*mix(2.678,2.134,late);
  sun+=mix(vec3(.079,.096,.107),vec3(.091,.061,.038),late);
  return mix(c,sun,pad*smoothstep(.143,.649,coverage));
}
#endif

vec3 campus(vec3 eye,vec3 ray,float footprint,vec3 sun){
  vec3 c=beyond(ray,sun);
  if(point.x>14.22&&point.z< -7.78){
    float x=max(ray.x,.0001);
    vec3 roof=point+ray*((43.-point.x)/x);
    if(roof.y<18.14&&roof.z> -58.&&roof.z< -5.87){
      float join=1.-smoothstep(.023,.076,abs(fract(roof.z/.934)-.5));
      c=vec3(.739,.708,.596)*(.914-.143*join);
      if(roof.y>18.012)c*=.71;
    }
    vec3 p=point+ray*((31.55-.00745*(point.z+14.47)-point.x)/max(.0001,x+.00745*ray.z));
    if(p.y<14.42&&p.z> -61.48&&p.z<2.91){
      c=conference(p.zy,footprint*length(eye-p));
    }
    #ifdef REDGYM_TREES
      c=tree(c,eye,ray,footprint,vec4(24.41,-35.56,-.54,7.97),vec3(6.,1.,5.62));
      c=tree(c,eye,ray,footprint,vec4(24.96,-26.56,-.43,10.16),vec3(6.,5.,6.07));
      c=tree(c,eye,ray,footprint,vec4(15.37,-44.71,-1.01,17.52),vec3(6.,4.,9.48));
      c=tree(c,eye,ray,footprint,vec4(15.75,-20.71,-.72,16.84),vec3(14.,4.,9.81));
    #endif
  }else if(point.x< -14.22){
    vec3 u=point+ray*((-59.93-point.x)/min(-.0001,ray.x));
    if(u.y<20.54&&u.z> -62.8&&u.z< -9.2)c=unionEast(u.zy);
    vec3 stair=point+ray*((-21.-point.x)/min(-.0001,ray.x));
    if(stair.y<9.48&&stair.z> -41.2&&stair.z< -27.1)c=vec3(.536,.241,.142);
  }else if(point.z> -7.08){
    vec3 p=point+ray*((38.88-point.z)/max(.0001,ray.z));
    if(p.y<25.913&&p.x> -2.22&&p.x<80.)c=south(p.xy);
    else if(p.y<.2)c=vec3(.646,.682,.623);
    #ifdef REDGYM_TREES
      c=tree(c,eye,ray,footprint,vec4(-6.46,28.65,-1.5,10.6),vec3(12.,2.,6.49));
      c=tree(c,eye,ray,footprint,vec4(29.05,16.58,-1.57,12.77),vec3(12.,2.,6.26));
      c=tree(c,eye,ray,footprint,vec4(7.55,16.72,-1.63,14.19),vec3(4.,4.,8.09));
      c=tree(c,eye,ray,footprint,vec4(-6.38,9.04,-1.25,8.2),vec3(4.,6.,4.89));
    #endif
  }else{
    #ifdef REDGYM_TREES
      c=tree(c,eye,ray,footprint,vec4(7.8,-73.79,-1.67,14.61),vec3(8.,1.,9.24));
      c=tree(c,eye,ray,footprint,vec4(0.,-74.57,-1.25,13.98),vec3(8.,3.,6.73));
      c=tree(c,eye,ray,footprint,vec4(-11.74,-63.68,-.17,22.55),vec3(0.,6.,11.02));
    #endif
  }
  return c;
}
void main(){
  vec3 eye=viewEye();
  vec3 n=normalize(axis);
  vec3 d=normalize(point-eye);
  vec3 sun=mix(vec3(.654203,.601815,.458079),vec3(-.863976,.275637,.421389),late);
  float footprint=max(length(dFdx(d)),length(dFdy(d)));
  vec3 c=campus(eye,d,footprint,sun);
  float edge=pow(1.-abs(dot(d,n)),4.);
  vec3 r=reflection(point,reflect(d,n),1.09);
  // The old sash diffuses the very bright window edges. The thin grime
  // lies on the glass itself and stays fixed when the visitor turns.
  float scratch=sampleSpecimen((point.yz+point.xy)*.67,vec2(1,0)).r-.592;
  vec3 scatter=vec3(.074,.092,.117)*(.834+.529*scratch);
  c=mix(c,r,.076+.284*edge)+scatter;
  gl_FragColor=vec4(film(c),1.);
}
`;
