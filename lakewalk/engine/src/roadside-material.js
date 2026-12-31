import {weatherSurface} from './weather-surface.js';
import {common,relief,objVert,material} from './light.js';
import {physicallyBased} from './surface.js';
import {closeSurface} from './closeup.js';
import {asphaltBase,asphaltFine,asphaltWear} from './road-surface.js';

// All of the castings, paint, leaves and cut stone share the curb mesh.
// Positive numbers remain the world palette. The signed codes select a
// finish and interpret the existing UVs as local dimensions in metres.
export const finish={
  ink:-1,stripe:-2,curb:-3,ochre:-4,joint:-5,inlet:-6,iron:-7,grate:-8,
  lid:-9,dome:-10,mend:-11,threshold:-12,square:-13
};

const streetFinish=common+physicallyBased+relief+closeSurface+weatherSurface+`
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
struct Surface {
  vec3 color;
  vec3 normal;
  float roughness;
  float cavity;
  float gloss;
};
float border(float width,float aa,float x){
  return 1.-smoothstep(width-aa,width+aa,x);
}
float rectangle(vec2 p,vec2 radius,float curve){
  vec2 b=abs(p)-radius+curve;
  return length(max(b,vec2(0.)))+min(0.,max(b.x,b.y))-curve;
}

// Erase the low-resolution cartographic center stripe under a dashed
// line or a crossing. Use the identical road finish on both sides of it.
Surface roadMask(vec2 p,float d,vec3 n,out float wear){
  vec3 detail=tex(31.,p*.026).rgb-.5;
  vec3 fineStone=tex(37.,p/1.94).rgb;
  float detailId=3.;
  ${asphaltBase}
  float nearby=1.-smoothstep(11.,24.,d);
  vec2 closeUV=asphaltUV;
  if(nearby>0.){
    vec4 hit=closeSample(3.,closeUV,vP,n,.0048);
    vec3 rolled=hit.rgb*(.897+.168*hit.a);
    ${asphaltFine}
  }
  ${asphaltWear}
  wear=wheelGloss;
  asphalt*=1.+detail.y*.17;
  float amount=1.-smoothstep(12.,55.,d);
  vec4 data=properties(3.,asphaltUV);
  vec3 bump=texturedNormal(vP,n,asphaltUV,data.xy,1.22*amount);
  if(nearby>0.){
    vec4 layer=textureGrad(reliefMap,vec3(closeUV,19.),dFdx(asphaltUV),dFdy(asphaltUV));
    vec3 accented=texturedNormal(vP,n,asphaltUV,layer.xy,.857*amount);
    bump=normalize(mix(bump,accented,.842*nearby));
    data=mix(data,layer,nearby*.862);
  }
  float height=dot(asphalt,vec3(.29,.59,.12));
  vec3 reliefN=surfaceNormal(vP,bump,height,.0042*amount);
  float rough=mix(data.b*.827+.09*detail.r,.759,castStone)-.109*wheelGloss;
  return Surface(asphalt,reliefN,rough,mix(.509+.491*data.a,1.,.74*(1.-amount)),.8);
}

Surface marking(vec3 n,vec2 p,float d,bool narrow){
  vec3 stone=tex(45.,p/1.93).rgb-.425;
  vec3 grains=tex(37.,p*.916).rgb-.627;
  float close=1.-smoothstep(7.,24.,d);
  vec2 area=tex(31.,p*.32).rg-.581;
  vec2 grit=tex(31.,p*2.916).rg-.581;
  // Abrasion starts at the edge. When small chips become subpixel,
  // retain their average tint without stippling the road at distance.
  float edge=narrow?smoothstep(.43,1.02,abs(vUv.y)):0.;
  float holes=.188*area.g+.426*grit.r+.736*stone.r+.207*grains.g-.019;
  holes+=edge*(.099+.343*grit.g+.142*area.r);
  float scar=smoothstep(.084,.273,holes)*close;
  if(holes*close>.247)discard;
  float dirt=.049+max(0.,.096*area.x+.154*area.y+.113*grit.r);
  vec3 base=min(vec3(.862,.855,.836),vColor*vec3(.748,.734,.705));
  if(vColor.g<.54||vColor.r<.61)base=mix(base,vColor,.61);
  base*=(1.-dirt-.337*scar-.091*edge)*(1.+.214*grains.y+.156*stone.x);
  vec3 bump=surfaceNormal(vP,n,stone.g+.56*grains.z-scar*.275,.002*close);
  return Surface(base,bump,.745,.902,.382);
}

Surface castCurb(float kind,vec3 n,vec2 p,float d){
  float s=vUv.y;
  vec2 uv=abs(n.y)>.7?p:abs(n.x)>.66?vP.zy:vP.xy;
  vec3 rock=tex(37.,uv/1.38).rgb;
  vec2 grit=tex(31.,uv*3.867).gb-.557;
  vec3 age=tex(31.,p*.697).rgb-.572;
  float close=1.-smoothstep(8.,27.,d);
  vec3 base=rock*vColor*vec3(.987,1.014,1.051);
  float pits=clamp((.561-rock.r)*4.16+.491*grit.x,0.,1.);
  float height=rock.r+.49*grit.x-.213*pits;
  if(kind==5.){
    // A narrow joint exposes the cut edge under a strip of bitumen.
    float gap=border(.314,.177,abs(vUv.x-.5)+.23*grit.y);
    base*=mix(vec3(.81,.821,.82),vec3(.348,.343,.346),gap);
    height-=gap*1.09;
  }else{
    float silt=1.-smoothstep(-.053,.178,abs(s+.043)+.049*grit.x);
    float abrasion=smoothstep(.03,.271,age.x+.443*grit.y+.072);
    base*=1.+.239*age.g+.142*age.b-.101*pits-.092*abrasion;
    base*=1.-(.229+.24*age.x)*silt;
    // Repeated tire contact wears through the amber paint along Langdon.
    if(kind==4.){
      float wheel=border(.04,.034,abs(s-.041+.031*grit.x));
      float damage=smoothstep(.206,.346,.34*age.x+.51*grit.y+.257*pits+.228*wheel);
      base=mix(mix(base,vec3(.942,.638,.119),.57),rock*.893,damage);
      base*=1.-.44*wheel*abrasion;
      height-=damage*.27;
    }
    if(s<0.){
      // Fines, pieces of bark and flattened leaves accumulate where
      // runoff meets the curb. Keep the center of the street clean.
      float pocket=smoothstep(-.159,.066,age.b+.49*age.g+.37*age.r);
      float edge=smoothstep(-.378,-.064,s+.043*grit.x);
      float dark=clamp((.29+.66*pocket)*edge+.454*silt,0.,1.);
      vec3 fines=tex(38.,uv/.794).rgb;
      base=mix(base,fines*vec3(.798,.725,.689),.394*dark);
      height+=dark*(fines.x-.46)*.68;
      if(d<32.&&pocket>.037){
        vec2 leafUV=mat2(.683,.73,-.73,.683)*p/1.41;
        vec4 fall=tex(71.,leafUV);
        float cover=smoothstep(.23,.716,fall.a)*(.67+.3*edge)*pocket;
        vec3 leaves=fall.rgb/max(.36,fall.a)*vec3(.814,.778,.731);
        base=mix(base,leaves,cover*close);
        height+=cover;
      }
    }
  }
  if(s>.091&&s<.128&&abs(n.y-.713)<.136){
    // A small cast radius rounds the nose. Raking light picks out the
    // change in slope without subdividing every curb in the world.
    float turn=smoothstep(.086,.132,s+.0021*grit.x);
    n=normalize(vec3(n.x*(1.-turn),.176+.661*turn,n.z*(1.-turn)));
  }
  vec3 bump=surfaceNormal(vP,n,height,.00264*close);
  return Surface(base,bump,.769,.881,.411);
}

// Slots, rims, rust and the shallow relief on a cast-iron cover. The
// patterns use measured local dimensions, including for a rotated lid.
Surface foundry(float kind,vec3 n,vec2 p,float d){
  vec3 age=tex(31.,p*3.97).rgb-.551;
  vec3 fleck=tex(37.,p*2.938).rgb-.629;
  vec2 a=abs(vUv);
  float pixel=max(.00035,length(fwidth(vUv))*.416);
  float close=1.-smoothstep(7.,19.,d);
  float hollow=0.,ridge=0.,groove=0.,rim=0.;
  if(kind==8.||kind==13.){
    // Short, staggered openings and a transverse center stiffener.
    float x=vUv.x+.017*step(.0,vUv.y);
    vec2 cell=vec2(.051,.073);
    vec2 q=mod(vec2(x,a.y),cell)-cell*.5;
    float slot=rectangle(q,vec2(.014,.026),.008);
    // The intersection carries a square grate next to the yellow nose.
    float recess=kind==13.?.348:.164;
    float area=border(0.,pixel,rectangle(a,vec2(.325,recess-.022),.011));
    float joint=rectangle(a,vec2(.351,recess),.007);
    rim=border(.006,pixel,abs(joint-.012));
    groove=border(.004,pixel,abs(joint));
    float apertures=border(0.,pixel,slot);
    hollow=mix(.327,apertures,1.-smoothstep(.011,.034,pixel))*area;
    ridge=border(.004,pixel,abs(slot-.0036))*area*(1.-smoothstep(.009,.029,pixel));
    float bolt=length(a-vec2(.331,recess-.016));
    ridge=max(ridge,border(.009,pixel,bolt));
    groove=max(groove,border(.003,pixel,abs(bolt-.009)));
  }else if(kind==9.){
    float r=length(vUv);
    if(r>.417+.013*age.y)discard;
    float grooves=min(abs(r-.283),abs(r-.365));
    float w=border(.222,pixel,r);
    vec2 diamond=mat2(.7071,.7071,-.7071,.7071)*vUv;
    vec2 q=abs(mod(diamond,.041)-.0205);
    float bars=border(.0045,pixel,min(q.x,q.y));
    ridge=w*mix(.277,bars,1.-smoothstep(.007,.024,pixel));
    float rings=min(abs(r-.233),min(abs(r-.261),abs(r-.305)));
    ridge=max(ridge,border(.0038,pixel,rings));
    float key=rectangle(a-vec2(.242,0.),vec2(.018,.012),.008);
    hollow=border(0.,pixel,key);
    groove=max(border(.006,pixel,grooves),.72*smoothstep(.368,.411,r));
    float bolt=abs(length(a-vec2(.234))-.01);
    rim=border(.004,pixel,bolt)+.47*border(.007,pixel,abs(r-.351));
  }else if(kind==6.){
    float w=rectangle(vUv-vec2(0.,.022),vec2(.31,.038),.009);
    hollow=border(0.,pixel,w);
    ridge=border(.008,pixel,abs(w-.012));
  }
  float oxide=smoothstep(.004,.273,age.r+.592*fleck.b+.046-.143*ridge);
  vec3 base=mix(vec3(.281,.279,.271),vec3(.348,.246,.179),oxide)*vColor;
  base*=1.+.157*age.r+.371*fleck.g+.278*ridge+.294*rim;
  base*=1.-.721*groove;
  base=mix(base,vec3(.038,.032,.026),hollow);
  float height=.582*ridge+.456*rim-groove-hollow+.171*fleck.y;
  vec3 bump=surfaceNormal(vP,n,height,.00376*close);
  float reflectance=(.794+.87*ridge+.645*rim)*(1.-.924*hollow-.04*groove);
  return Surface(base,bump,.639-.117*ridge+.19*hollow+.087*oxide,.913,reflectance);
}
// Detectable warning pavers have regular, rounded truncated domes. The
// chamfer is resolved as a height gradient, then integrated at distance.
Surface warning(vec3 n,vec2 p,float d){
  vec2 a=abs(vUv),q=mod(vUv+.0255,.051)-.0255;
  vec2 bound=vec2(.47,.3125);
  float pixel=length(fwidth(vUv))*.41;
  float edge=min(bound.x-a.x,bound.y-a.y);
  float frame=1.-smoothstep(.003,.011,edge);
  float bolt=length(bound-a-.026);
  float fastener=border(.0085,pixel,bolt);
  float inside=step(.021,edge)*smoothstep(.014,.021,bolt);
  float lump=inside*border(.01,pixel+.0017,length(q));
  float detail=1.-smoothstep(.007,.016,pixel);
  float strength=detail*(1.-smoothstep(6.,18.,d));
  vec3 grain=tex(37.,p*1.271).rgb-.624;
  vec3 grit=tex(31.,p*.719).rgb-.535;
  float faded=smoothstep(-.067,.197,grain.r+.274*grit.r);
  vec3 base=vColor*vec3(.711,.789,.824)*(.81+.26*faded+.181*grit.g);
  base*=1.+.129*lump-.23*frame;
  base=mix(base,vec3(.182,.177,.151),fastener);
  float height=lump-.44*frame-.318*fastener+.277*grain.x;
  vec3 bump=surfaceNormal(vP,n,height,.00517*strength);
  return Surface(base,bump,.677,.848,.467);
}

Surface repair(vec3 n,vec2 p,float d){
  vec2 q=abs(vUv);
  vec3 age=tex(31.,p*.911).rgb-.561;
  vec3 grit=tex(45.,p/.92).rgb-.421;
  float pixel=max(.001,length(fwidth(vUv))*.473);
  float r=rectangle(q,vec2(.93),.053)+.037*age.y+.079*grit.b;
  if(r>.011)discard;
  float line=border(.026,pixel,abs(r+.032));
  float seal=border(.054,pixel,abs(r+.038));
  vec3 rolled=tex(3.,mat2(.892,.452,-.452,.892)*p/1.953).rgb;
  vec3 base=mix(rolled,.363+grit,.572)*vColor;
  base*=1.+.235*age.x-.278*line-.123*seal;
  float height=.556*grit.y+.741*rolled.r-.192*line;
  vec3 bump=surfaceNormal(vP,n,height,.0048*(1.-smoothstep(5.,17.,d)));
  return Surface(base,bump,.793-.187*line,.928,.684);
}

Surface fallen(float kind,vec3 n,float d){
  vec4 t=tex(kind,vUv);
  if(t.a<.405)discard;
  vec3 base=vColor*t.rgb/max(t.a,.406);
  base=mix(base,vec3(dot(base,vec3(.317,.551,.132))),.131);
  base*=.704+.283*abs(vUv.x-.5)+.16*vUv.y;
  vec3 bump=surfaceNormal(vP,n,dot(base,vec3(.32,.58,.1)),.00143);
  return Surface(base,bump,.661,.798,.216);
}

void main(){
  float id=floor(vTile+.5);
  vec2 p=vP.xz;
  vec3 n=normalize(vN);
  float d=distance(cameraPosition,vP);
  bool solid=id>=0.&&id<48.&&id!=3.;
  Surface s;
  float wear=0.;
  if(id==3.)s=roadMask(p,d,n,wear);
  else if(id>=48.)s=fallen(id,n,d);
  else if(solid){
    vec3 color=id>0.?vColor*tex(id,vUv).rgb:vColor;
    s=Surface(color,n,.8,1.,0.);
  }else if(id>=-2.)s=marking(n,p,d,id==-2.);
  else if(id>=-5.)s=castCurb(-id,n,p,d);
  else if(id>=-9.||id==-13.)s=foundry(-id,n,p,d);
  else if(id==-10.)s=warning(n,p,d);
  else if(id==-11.)s=repair(n,p,d);
  else {
    vec3 stone=tex(37.,p/1.923).rgb*vColor;
    float seam=abs(fract(vUv.x+.5)-.5);
    float width=clamp(fwidth(vUv.x),.001,.047);
    float cut=border(.005,width,seam)*min(1.,.007/width);
    s=Surface(stone*(1.-.221*cut),n,.782,.938,.313);
  }
  // A single visibility query and BRDF serve every finish. This also
  // skips shadow filtering on discarded leaf and worn-paint fragments.
  if(max(precipitation.x,precipitation.y)>0.&&!solid){
    vec2 coarse=tex(31.,p*.026).rg-.5;
    float mottling=terrainMottle(p,coarse).y+.47*coarse.x;
    surfaceWeather(vP,p,n,id>=48.?0.:1.,wear,0.,mottling,s.color,s.normal,s.roughness,s.gloss);
  }
  float sh=visibility(vP,n);
  vec3 c=solid?litAt(s.color,n,sh,vP):daylight(s.color,s.normal,vP,sh,s.roughness,s.cavity,s.gloss);
  gl_FragColor=vec4(fogged(c,vP),1.);
}`;

export function streetMaterial(light){
  return material(light.u||{},objVert,streetFinish)
}
