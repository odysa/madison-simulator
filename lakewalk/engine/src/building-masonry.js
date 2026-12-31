// Metric finishes unique to the architecture batches. The Red Gym nomination
// (NRIS 93001618) describes red mortar over coursed sandstone. NRIS 15000255
// documents the Union's rock-faced upper walls and green tiled hips.
export const ARMORY=-33,TOWER_BOND=-34,BASCOM_STONE=-35,UNION_STONE=-36,
  SEAM_ROOF=-37,TILE_ROOF=-38,SPLIT_STONE=-39,CIVIC_STONE=-40,GAUGED_BRICK=-41;

// The long and short lenses share the same albedo and weathering field. A
// building can be split into several visibility tiles at any storey. Keep
// mortar courses and rain streaks independent of all those mesh boundaries.
export const wallField=`
vec2 wallPlane(vec3 p,vec3 n){
  if(abs(n.y)>.875)return p.xz;
  return vec2(dot(p.xz,normalize(vec2(n.z,-n.x))),p.y);
}
bool isMasonry(float id,vec3 n){
  return (id>=7.&&id<=10.||id==-31.)&&abs(n.y)<.76||id==-9.&&abs(n.y)<.051||
    id<=-33.&&id>=-36.||id==-40.||id==-41.;
}
bool isRoof(float id,vec3 n){
  return id==-37.||id==-38.||id==13.&&n.y>.17;
}
vec2 slopePlane(vec3 p,vec3 n){
  if(n.y>.99997)return p.xz;
  // Cross-slope, then up-slope. Trapezoidal hip planes cannot use bilinear
  // UVs without a change in shingle spacing along the triangle diagonal.
  vec3 axis=normalize(vec3(n.z,0.,-n.x));
  return vec2(dot(p,axis),dot(p,cross(n,axis)));
}
vec3 dryWall(float id,vec2 p,out vec3 weather){
  bool armory=id==-33.||id==-34.||id==-41.;
  vec3 base=id==-9.?vec3(.927):id==-40.||id==-31.?vec3(.974):armory?armoryBrick:id==7.?campusBrick:
    id==-35.?cutLimestone:id==-36.?cutLimestone*vec3(1.034,1.045,1.065):
    id==8.?cutLimestone*vec3(.98,.938,.874):id==9.?cutLimestone*1.032:castConcrete*1.048;
  vec3 body=tex(31.,p*vec2(.051,.061)).rgb-.5;
  float streak=tex(31.,p*vec2(.339,.029)+body.rb*.025).b-.5;
  weather=vec3(body.r,body.g,streak);
  // Intermittent streaking from water collecting on parapets and lintels.
  float wash=.204*body.g+.089*streak-.157*max(0.,-streak-.073);
  if(armory||id==7.||id==-31.){
    // Shift the broader fired variation as individual mortar joints
    // shrink below a pixel. This also keeps a fine course visible beyond
    // the near-material cutover on the long face of the drill hall.
    vec2 uv=p*vec2(.217,.357)+body.rb*vec2(.196,.104);
    vec3 firing=tex(7.,uv).rgb-vec3(.624,.337,.251);
    float distant=smoothstep(.012,.057,fwidth(p.y));
    float kiln=(.577*firing.r+.312*firing.g+.273*firing.b);
    wash+=(.161+.929*distant)*kiln;
    wash+=.111*body.r-.033*distant;
    if(armory)wash-=.133*max(0.,-streak-.076);
  }
  // Red Gym's colour attribute already carries a red brick tint.
  // Offset its cast equally on the planar and curved parts of the facade.
  if(armory){
    // Oxide-rich red clay. Preserve a muted violet undertone in the
    // harder-fired bricks and keep the coarse variation across LODs.
    float fired=smoothstep(-.17,.18,body.g+.58*body.r);
    base*=mix(vec3(.797,.807,.938),vec3(.899,.942,1.046),fired);
    wash+=.145*body.r+.097*streak;
    base*=1.-.115*precipitation.x;
  }
  return base*(1.+wash)+body.r*vec3(.061,.032,.014);
}
vec3 roofTone(float id,vec2 p){
  vec3 cloud=tex(31.,p*vec2(.29,.049)).rgb-.5;
  if(id==-37.)return vec3(.682,.699,.704)*(1.+.148*cloud.g+.06*cloud.r);
  if(id==-38.)return vec3(.609,.681,.624)*(1.+.212*cloud.r+.164*cloud.g);
  return tex(13.,p/vec2(2.814,2.163)).rgb*(1.+.148*cloud.g);
}
`;

// A brick course is usually 68–76 mm high. Computing the bed and head
// joints separately keeps a diagonal view sharp without creating a screen
// of subpixel mortar lines. The two-texel edge integrates to the covered
// fraction of a pixel, then rolls into the full-course mean at distance.
export const bondedSurface=wallField+`
float jointLine(float d,float halfWidth,float pixel){
  float a=max(.00032,.5*pixel);
  return clamp((halfWidth+a-d)/(2.*a),0.,min(1.,halfWidth/a));
}
// Extract isolated faces from the existing clay and sandstone textures,
// excluding their baked mortar. Gradients come from the unbroken wall
// projection, so a change of stone does not trigger the coarsest mip.
float stoneFace(vec2 local,float seed,float salt,vec2 dx,vec2 dy){
  float row=floor(5.995*seed);
  float x=.607-.163*mod(row,2.);
  vec2 st=vec2(x+.043*(salt-.5),.085+row*.1661);
  vec2 pitch=vec2(.295,.111);
  st+=(local-.5)*pitch;
  return textureGrad(palette,vec3(st,46.),dx*pitch,dy*pitch).g-.73;
}
float clayFace(vec2 local,float seed,float salt,vec2 dx,vec2 dy){
  float row=floor(9.995*seed);
  float x=.541-.021*step(3.5,row)-mod(row,2.)*.137;
  x+=(floor(salt*2.99)-1.)*.253;
  vec2 pitch=vec2(.178,.058);
  vec2 st=vec2(x,.956-.098*row)+(local-.5)*pitch;
  return textureGrad(palette,vec3(st,39.),dx*pitch,dy*pitch).g-.327;
}
vec3 masonryLight(float id,vec2 p,vec3 n,vec3 tint){
  vec3 weather;
  vec3 albedo=dryWall(id,p,weather);
  bool radial=id==-41.;
  bool armory=id==-33.||id==-34.||radial;
  bool brick=armory||id==7.||id==-31.;
  bool concrete=id==10.;
  bool plain=concrete||id==-40.||id==-36.&&vP.y<8.61;
  bool historic=id==-35.||id==-36.;
  // Smaller courses in the Lakeshore residence halls. Keep the upper
  // quarter-tile bit free for the physical window recesses.
  float bond=fract(vTile*4.+.0625);
  bool rubble=id==9.&&abs(bond-.3125)<.072;
  bool mosaic=id==9.&&abs(bond-.5625)<.072;
  vec2 dx=dFdx(p),dy=dFdy(p);
  vec2 d=clamp(abs(dx)+abs(dy),vec2(.000001),vec2(6.));
  float pixel=max(d.x,d.y);
  float h=id==-9.?.423:id==-40.?.691:armory?.0687:brick?.0758:concrete?1.21:id==-35.?.386:id==-36.?.431:id==8.?.361:.512;
  float width=id==-9.?.916:id==-40.?1.27:brick?.211:concrete?2.43:id==-35.?.773:id==-36.?.933:id==8.?.884:1.134;
  if(rubble){h=.203;width=.463;}
  // McArdle's broad grey fields span a third of a window bay.
  // Small dark flecks sit in aligned courses on the white panels.
  bool matrixPanel=mosaic&&hash12(floor(vUv)+vec2(331.37,24.513))>.738;
  if(mosaic){h=.138;width=.294;albedo*=matrixPanel?.75:1.01;}
  float resolved=1.-smoothstep(.28*h,1.34*h,d.y);
  float height=0.,cavity=.984,roughness=concrete?.766:.854;
  float detail=1.-smoothstep(.016,.106,pixel);
  vec3 grit=tex(37.,p*vec2(1.104,1.251)).rgb;
  // This texture carries real mineral inclusions. Read a second, broad
  // band for bleached veins, rather than repeating the same chipped edges.
  vec3 salt=tex(31.,p*vec2(.729,.554)).rgb-.5;
  float pore=grit.g-.612;
  float crystal=0.;
  if(resolved>.002){
    vec2 q=p+vec2(0.,.071);
    q+=(salt.rg+.45*pore)*(armory?.009:brick?.011:plain?.0038:.021)*detail;
    float row=floor(q.y/h);
    float course=hash12(vec2(row,32.73));
    // Common bond has a through header course. These half-width units
    // occur only on the Armory. Bascom's interrupted joints have no fixed
    // vertical rhythm and follow the varying stone lengths of its walls.
    if(armory&&!radial&&mod(row,6.)==0.)width*=.5;
    if(!brick&&!plain&&!mosaic)width*=.773+.46*course;
    float shift=plain||radial?0.:brick||mosaic?.5*mod(row,2.):fract(course*8.639);
    vec2 cell=vec2(q.x/width+shift,q.y/h);
    vec2 local=fract(cell),gap=min(local,1.-local)*vec2(width,h);
    float radius=armory?.0066:brick?.008:plain?.0038:.018;
    vec2 corner=max(vec2(radius)-gap,0.);
    gap-=length(corner)-max(corner.x,corner.y);
    float block=hash12(floor(cell)+vec2(68.9,91.2))-.5;
    float age=hash12(floor(cell).yx+vec2(91.8,19.7))-.5;
    float grainScale=brick?.631:plain?.323:1.;
    float count=1.-smoothstep(.32*width,1.28*width,d.x);
    float varyingTone=(block*(brick?.164:plain?.048:.148)+age*.043)*count;
    if(armory)varyingTone+=count*(.093*block+.046*age);
    float band=(course-.5)*(brick?.021:plain?.014:.039);
    vec3 fired=albedo*(1.+varyingTone+band);
    fired+=age*count*grainScale*(brick?vec3(.039,.091,.071):vec3(.012,.033,.074));
    if(rubble){
      // Paired beds with occasional longer pale or dark blocks. A
      // broader stain ties multiple blocks together beneath a sill.
      float stained=smoothstep(-.149,.112,weather.x+.68*weather.z);
      float dark=1.-smoothstep(-.21,.062,block+.166*age+.31*stained);
      vec3 tone=mix(vec3(1.14,1.102,1.048),vec3(.604,.643,.689),dark);
      fired*=mix(vec3(1.),tone*(.878+.24*stained),count);
    }
    if(mosaic){
      float flake=1.-smoothstep(-.423,-.308,block);
      fired*=matrixPanel?1.:1.1-.62*flake*count;
    }
    if(detail>.007&&!plain&&!mosaic&&(highQuality>.5||pixel<.017)){
      vec2 scale=vec2(width,h);
      float variant=fract((age+.5)*1.717),off=fract((block+.5)*3.147);
      vec2 field=mix(local,1.-local,step(vec2(0.),vec2(age,block)));
      if(brick){
        float fire=clayFace(field,variant,off,dx/scale,dy/scale)*detail;
        fired+=fire*vec3(.239,.297,.252)*(armory?.862:.917);
        height+=(armory?.0081:.0052)*fire;
        roughness-=.19*fire;
      }else{
        float chip=stoneFace(field,variant,off,dx/scale,dy/scale);
        vec2 pitch=vec2(.21,.119)/scale;
        vec2 sampleAt=vec2(.615,.834)+vec2(.106*(off-.5),.028*(variant-.5));
        sampleAt+=(field-.5)*vec2(.21,.119);
        float saltpan=textureGrad(palette,vec3(sampleAt,9.),dx*pitch,dy*pitch).g-.76;
        crystal=.337*chip+.176*saltpan;
      }
    }
    // The open joints around rusticated sandstone are paler than the
    // scored, recessed seams in dressed limestone.
    float seam=mosaic?.0029:armory?.0027:brick?.0041:plain?.0047:rubble?.0092:id==-35.?.0079:.0064;
    seam*=1.+detail*(plain?.361:1.237)*(salt.b+.181*pore);
    float edge=armory?.0019:brick?.0028:plain?.0043:.011;
    float bed=jointLine(gap.y,seam,d.y);
    float head=jointLine(gap.x,seam,d.x)*count;
    float mortar=max(bed,head);
    float rim=max(jointLine(gap.x,seam+edge,d.x)*count,jointLine(gap.y,seam+edge,d.y));
    float face=1.-rim;
    vec3 cement=id==-31.?vec3(.876):armory?albedo*vec3(.89,.98,1.083):
      brick?vec3(.705,.602,.501):rubble?vec3(.932,.919,.891):id==-35.?vec3(.871,.848,.79):
      albedo*(plain?.546:historic?.767:.72);
    fired*=1.-(rim-mortar)*(brick?.116:plain?.161:.103);
    if(brick){
      float chalk=smoothstep(.096,.256,salt.b+salt.g*.241+.218*pore);
      cement+=detail*chalk*vec3(.146,.194,.203);
      fired+=detail*chalk*(1.-.77*face)*vec3(.064,.078,.083);
    }
    fired=mix(fired,cement,mortar);
    float crown=face*min(1.,min(gap.x,gap.y)/(edge*4.));
    // Limit the joint displacement to resolved edges. When a facet is
    // only a few pixels wide, finite differences otherwise produce an
    // alternating pattern of black dots along sharply foreshortened beds.
    float edgeDetail=1.-smoothstep(.16*edge,7.68*edge,pixel);
    height+=resolved*edgeDetail*(crown*(plain?.0019:brick?.00168:.0061)-mortar*(brick?.00126:.0033));
    // Mortar is porous and recessed. Vitrified clay returns a broader
    // range of specular highlights than quarried stone.
    roughness+=resolved*mix((brick?-.162:-.073)+.121*age,.085,mortar);
    cavity-=resolved*(mortar*.243+rim*.106);
    albedo=mix(albedo,fired,resolved);
  }
  if(detail>.001){
    float mineral=salt.r*.138+salt.g*.196+pore*.334+crystal;
    // Keep pore-scale features independent of the larger stone inclusions.
    // Use the measured footprint instead of a distance cutoff, so the same
    // detail resolves in photo mode and fades at oblique viewing angles.
    float closeFace=1.-smoothstep(.0019,.0095,pixel);
    if(closeFace>.001&&highQuality>.5){
      mat2 frequency=mat2(3.87,2.21,-2.21,3.87);
      vec2 fine=frequency*p;
      float aggregate=textureGrad(palette,vec3(fine,37.),frequency*dx,frequency*dy).g;
      float pits=(aggregate-.61)*closeFace;
      mineral+=pits*(brick?.54:.43);
      height+=.00064*pits;
      roughness-=.24*pits;
    }
    float bloom=smoothstep(.126,.33,salt.b+weather.y*.316+.073*pore);
    albedo*=1.+detail*mineral*(plain?.446:brick?.733:.892);
    albedo+=detail*bloom*(brick?vec3(.025,.034,.033):vec3(.022));
    height+=detail*(.0019*pore+.0023*salt.r+.051*crystal);
    roughness-=detail*.134*mineral;
  }
  // A shallow return at the bottom of the older facades traps dirt under
  // the string courses. All heights here are elevations above Mendota.
  if(armory)albedo*=.872+.128*smoothstep(4.16,5.516,vP.y+.264*weather.z);
  if(historic){
    float under=id==-35.?min(abs(vP.y-45.928),abs(vP.y-37.018)):abs(vP.y-19.932);
    albedo*=.897+.103*smoothstep(.05,.434,under+weather.z*.146);
  }
  vec3 relief=surfaceNormal(vP,n,height,detail*(radial?.587:1.));
  relief=normalize(n+clamp(relief-n,vec3(-.327),vec3(.327)));
  float shine=brick?.48:plain?.32:.376;
  vec3 transfer=vec3(1.);
  if(armory){
    transfer=armoryIrradiance(vP,n);
    // Water follows the windward outer skin. Reduce wetting below the
    // projecting courses and inside deeply covered openings.
    float streak=smoothstep(-.22,.17,weather.z+weather.g*.42);
    float damp=precipitation.x*mix(.48,1.,streak)*transfer.g;
    float runoff=(1.-transfer.g)*(.55+.45*streak);
    albedo*=1.-.13*runoff-.09*damp;
    roughness-=.21*damp;
    shine=.33+.42*damp;
  }
  roughness=clamp(roughness,armory?.37:brick?.59:.64,.934);
  vec3 day=transferredDaylight(albedo*tint,relief,vP,visibility(vP,n),roughness,cavity,shine,transfer);
  return lampSurface(day,albedo*tint,relief,vP,roughness,shine);
}
vec3 roofLight(float id,vec3 n,vec3 tint){
  vec2 p=slopePlane(vP,n);
  vec3 base=roofTone(id,p)*tint;
  float sh=visibility(vP,n);
  if(id==13.){
    if(abs(vP.x-127.)<17.&&abs(vP.z-73.)<27.&&vP.y>17.9){
      // The two pitches of the drill hall roof share measured, staggered
      // slate courses. Integrate the overlap as the roof recedes.
      vec2 slate=p/vec2(.339,.191);
      vec2 footprint=fwidth(slate);
      slate.x+=.5*mod(floor(slate.y),2.);
      vec2 edge=abs(fract(slate+.5)-.5);
      float joint=jointLine(edge.y,.039,footprint.y);
      float cut=jointLine(edge.x,.018,footprint.x);
      float resolved=1.-smoothstep(.43,1.52,max(footprint.x,footprint.y));
      float tone=hash12(floor(slate))-.5;
      base*=1.+resolved*(.28*tone-.33*joint-.17*cut);
      base*=1.-.21*precipitation.x;
      base=mix(base,vec3(.79,.84,.93),.5*precipitation.y*smoothstep(.57,.86,n.y));
    }
    return surfaceShading(base,n,vP,sh,p/vec2(2.814,2.163),13.,.871,.391);
  }
  bool seam=id==-37.;
  vec2 pixel=fwidth(p);
  float pitch=seam?.512:.226;
  float width=1.-smoothstep(.21*pitch,.962*pitch,pixel.x);
  float direction=p.x/pitch;
  vec2 grain=tex(31.,p*vec2(1.33,.173)).gb-.5;
  float panel=(hash12(vec2(floor(direction),.63))-.5)*width;
  float x=fract(direction),ridge=jointLine(min(x,1.-x)*pitch,.015,pixel.x);
  float y=fract(p.y/.331);
  float lap=(1.-smoothstep(.018,.141,y))*(1.-smoothstep(.039,.234,pixel.y));
  vec3 tangent=normalize(vec3(n.z,0.,-n.x)+vec3(.000001));
  float curve=seam?(.53*ridge*sign(.5-x)+.065*grain.x):.416*sin(6.2831853*x);
  vec3 bumped=normalize(n+tangent*curve*width);
  float rough=seam?.481:.633;
  base*=1.+.128*panel+.075*grain.y-width*ridge*(seam?.219:.129)-lap*(seam?.036:.269);
  return daylight(base,bumped,vP,sh,rough+.071*grain.x,.96-.117*lap,seam?.757:.507);
}
`;
