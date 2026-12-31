import {hardware} from './hardware.js';
import {clothFragment} from './flag.js';
import * as T from 'three';
import {common,material,objVert,relief} from './light.js';
import {signalPixels} from './signals.js';

// Small plates are packed together so a row of cars adds no draw calls.
function plates(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=1024;
  const c=canvas.getContext('2d');
  c.textAlign='center';c.textBaseline='middle';
  for(const code of ['WIS•1848','UWM•1912','LKE•1928','MAD•1856']){
    c.fillStyle='#dddcd3';c.fillRect(0,0,512,256);
    c.strokeStyle='#888884';c.lineWidth=4;c.strokeRect(7,8,498,239);
    c.fillStyle='#a12d27';c.font='700 44px sans-serif';c.fillText('WISCONSIN',256,42);
    c.fillStyle='#191b1f';c.font='700 107px sans-serif';c.fillText(code,256,142,426);
    c.fillStyle='#8a2624';c.font='italic 600 26px serif';c.fillText("America's Dairyland",256,224);
    c.fillStyle='#726b64';
    for(const x of [56,456])for(const y of [41,221]){
      c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.fill()
    }
    c.translate(0,256)
  }
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=4;return map
}
const frag=common+hardware+relief+clothFragment+`
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
uniform sampler2D wisconsin;
${signalPixels}
vec3 clearcoat(vec3 ref,float sunlit,float rough){
  // A moving reflection of the same sky as the rest of the scene.
  // Mottled foliage breaks up the lower edge of the reflection.
  float theta=atan(ref.z,ref.x)*.63662;
  vec2 uv=vec2(theta,ref.y)*.784+.014*vP.xz;
  vec3 leaves=tex(31.,uv).rgb;
  float canopy=(leaves.g-.53)*.53+.087*sin(14.*theta)+.17;
  vec3 soil=mix(vec3(.13,.114,.096),vec3(.532,.541,.522),.36+leaves.r*.35);
  vec3 land=mix(soil,vec3(.135,.129,.121),smoothstep(-.343,-.038,ref.y));
  land+=vec3(.116,.077,.023)*leaves.b*smoothstep(-.12,.021,ref.y);
  land*=.391+.515*sunlit;
  vec3 sky=filteredSky(ref,rough*(5.8-1.2*rough))*(.68+.26*sunlit);
  return mix(land,sky,smoothstep(-.093,.069,ref.y-canopy));
}
void main(){
  float id=floor(-vTile+.5);
  if(id==-21.){gl_FragColor=vec4(wovenFlag(vP,normalize(vN),vUv),1.);return;}
  if(id>=20.&&id<=25.){
    gl_FragColor=vec4(fogged(signalFace(id,vUv),vP),1.);return;
  }
  vec3 n=normalize(vN),base=vColor;
  vec3 view=normalize(cameraPosition-vP),ref=reflect(-view,n);
  float d=distance(cameraPosition,vP);
  float near=1.-smoothstep(11.,38.,d);
  float F=pow(1.-clamp(abs(dot(n,view)),0.,1.),3.);
  float sh=visibility(vP,n),sunlight=max(0.,dot(ref,sun));
  float trim=0.;
  float clear=.0,spec=.0,power=44.,ambient=.0;
  vec2 uv=vUv;
  float wet=precipitation.x*(.4+.6*max(n.y,0.));
  float frost=precipitation.y*smoothstep(.58,.94,n.y);
  float roughness=.53;
  if(id==-12.||id==13.){
    // Metric board coordinates. Distort the fibre field around sparse knots
    // and sample the existing mipped noise instead of painting periodic lines.
    if(near>0.){
      vec2 q=uv*vec2(1.13,4.6);
      vec2 cell=floor(q);
      vec2 center=.26+.48*vec2(hash12(cell),hash12(cell+7.3));
      vec2 delta=(fract(q)-center)*vec2(2.4,1.);
      float knot=length(delta);
      float bend=(1.-smoothstep(.015,.245,knot))*step(.52,hash12(cell+2.5));
      float warp=tex(31.,uv*vec2(.48,1.2)).b;
      vec2 grain=vec2(uv.x*.37,uv.y*3.8+delta.y*bend*.98+.18*warp);
      if(id==13.){
        grain=vec2(uv.x*2.,length(uv+vec2(.023,.083))*5.+.036*warp);
        bend=0.;
      }
      vec3 fibres=tex(31.,grain).rgb;
      float pore=tex(37.,grain*vec2(2.8,3.3)).g;
      float fleck=fibres.g-.52+.47*(pore-.6);
      float mark=bend*(1.-smoothstep(.032,.096,knot));
      // Broad annual rings wander with the fibres and narrow on the cut.
      // Fade well before Nyquist so oblique views do not shimmer.
      float ring=grain.y*10.5+fibres.r*.29;
      float ringWeight=1.-smoothstep(.15,.49,fwidth(ring));
      float latewood=smoothstep(.32,.98,cos(6.283185*ring));
      float height=.72*fleck-.31*mark+.145*ringWeight*(.26-latewood);
      base*=1.+near*(height+.23*(warp-.5));
      base=mix(base,vec3(dot(base,vec3(.32,.55,.13))),near*.16*warp);
      n=surfaceNormal(vP,n,height,.00128*near);
      roughness+=near*(.071-.18*fleck);
    }
    base*=1.-.20*wet;
    roughness=mix(roughness,.29,wet);
    spec=.11;power=25.;
  }else if(id==11.){
    // The lamp proxy handles the halo. The fixture itself is frosted glass.
    float ribs=uv.x*32.;
    float rib=cos(6.283185*ribs)*(1.-smoothstep(.13,.49,fwidth(ribs)));
    vec3 glass=litAt(base,n,sh,vP)*(.86+.042*rib)+vec3(.09*F);
    vec3 tungsten=vec3(1.24,1.018,.682)*(1.-.19*F+.043*rib)*(1.-.55*smoothstep(42.,67.,d));
    gl_FragColor=vec4(distanceFog(mix(airTint(glass),tungsten,twilight),vP),1.);return;
  }else if(id==14.||id==15.){
    vec2 p=vP.xy+vP.z*vec2(.28,.741);
    float grit=tex(37.,p*1.54).g-.6;
    base*=1.+.37*grit-.17*wet;
    if(id==14.)n=surfaceNormal(vP,n,grit,.0018*near);
    spec=.04+.11*wet;
  }else if(id<0.){
    vec4 texelColor=tex(-id,uv);
    if(texelColor.a<.41)discard;
    base*=texelColor.rgb;
    if(id==-20.){
      float wrinkle=sin(uv.x*17.+1.71*uv.y+1.37*sin(uv.x*5.3+uv.y*6.7));
      n=normalize(n+vec3(wrinkle*.093,.039*sin(uv.y*17.),wrinkle*.042));
      base*=.95+.055*wrinkle+.096*tex(31.,uv*vec2(3.,5.)).b;
      spec=.076;power=13.;
    }
  }else if(id==0.){
    // Powder-coated steel, painted timber, and galvanized tubing.
    vec2 p=vP.xy+vP.z*vec2(.28,.741);
    float worn=tex(31.,p*1.11).g;
    base*=.898+.19*worn-.08*wet;
    roughness=mix(.58-.12*worn,.32,wet);
    spec=(.107+.076*worn)*near;power=34.;
    base+=F*vec3(.027,.031,.039);
  }else if(id==1.||id==8.){
    float rubber=.0;
    if(id==8.){
      float pillar=abs(uv.x+.194+.119*uv.y);
      float divider=abs(uv.x+1.19+.092*uv.y);
      rubber=1.-smoothstep(.053,.067,pillar);
      rubber=max(rubber,1.-smoothstep(.009,.018,divider));
      rubber=max(rubber,1.-smoothstep(.014,.061,min(uv.y,1.-uv.y)));
    }else{
      rubber=1.-smoothstep(.008,.067,min(uv.y,1.-uv.y));
    }
    base*=.71+.16*uv.y;
    base=mix(base,vec3(.082,.085,.092),rubber);
    base+=vec3(.016,.026,.032)*smoothstep(.09,.27,uv.y);
    clear=(.49+.38*F)*(.91-.635*rubber);
    spec=.612;power=204.;ambient=.23;
  }else if(id==2.||id==9.||id==10.){
    // Clearcoat over the base color with a broad secondary lobe.
    clear=.117+.423*F;
    spec=.439;power=141.;
    if(id>8.){
      float x=abs(uv.x),y=uv.y;
      float front=id==9.?1.:0.;
      float grille=front*(1.-smoothstep(.003,.011,max(abs(y-.614)-.091,x-.366-(y-.594)*.683)));
      float inlet=1.-smoothstep(.002,.01,max(abs(y-.348)-.073,x-.513+(y-.387)*.332));
      float low=1.-smoothstep(.246,.273,y);
      float slats=smoothstep(.6,.873,cos(y*179.));
      float masking=max(grille,max(inlet,low));
      trim=masking;
      float mesh=(.027+.069*slats+.021*sin(x*151.))*inlet;
      mesh+=grille*(.019+.249*slats)+low*.091;
      base=mix(base,vec3(.062,.067,.072)+mesh,masking);
      clear=mix(clear,.021+.141*grille*slats,masking);
      spec*=1.-.684*masking;
      if(id==10.){
        base*=1.-.37*(1.-smoothstep(.009,.023,abs(y-.536)));
        base*=1.-.21*(1.-smoothstep(.327,.376,x))*smoothstep(.531,.619,y)*(1.-smoothstep(.756,.827,y));
      }
    }
  }else if(id==3.){
    clear=.342+.33*F;
    spec=.532;power=88.;
  }else if(id==4.){
    float r=uv.y;
    if(r>.315)base*=.67+.31*smoothstep(-.66,-.46,sin(uv.x*502.65+uv.y*469.));
    else{
      base*=.92+.21*smoothstep(.632,.973,cos(r*347.));
      float letters=smoothstep(.253,.262,r)*(1.-smoothstep(.273,.279,r));
      base+=.024*letters*step(.5,fract(uv.x*132.));
    }
    spec=.071;power=12.;
  }else if(id==5.){
    bool front=base.g>.32;
    float bar=smoothstep(.786,.85,uv.y);
    float ring=1.-smoothstep(.047,.075,abs(length((uv-vec2(.394,.44))*vec2(4.9,1.))-.315));
    float lens=1.-smoothstep(.103,.249,abs(uv.x-.317));
    float amber=smoothstep(.788,.943,uv.x);
    if(front){
      base*=.33+.43*lens+.49*ring+.031*sin(266.*uv.x);
      base=mix(base,vec3(.976,.67,.24),amber);
      base=mix(base,vec3(.928,.957,1.),bar);
      ambient=.17*(1.-twilight);
    }else{
      base*=.77+.13*sin(uv.y*38.)+.147*step(.42,uv.x);
      base+=vec3(.378,.079,.042)*bar+vec3(.39,.475,.49)*smoothstep(.36,.475,uv.y)*(1.-smoothstep(.536,.603,uv.y));
      ambient=.11*(1.-twilight);
    }
    clear=.131+.17*F;spec=.701;power=94.;
  }else if(id==7.){
    base*=texture2D(wisconsin,uv).rgb;
    spec=.176;power=29.;
  }else{
    base*=.94+.13*tex(31.,uv).r;
    spec=.039;power=21.;
  }
  // Cast enamel, timber, painted body panels and exposed metal share the
  // hardware BRDF. Restrict the full reflection and local-light loop to
  // close fragments, keeping the distance path for the rest of the block.
  bool timber=id==-12.||id==13.;
  bool painted=id==2.||id==9.||id==10.;
  bool coated=painted||id==3.;
  if(painted)roughness=mix(.32,.205,wet)+.33*trim;
  if(id==3.)roughness=mix(.39,.245,wet);
  if(coated||timber||id==0.||id==14.||id==15.){
    base=mix(base,vec3(.807,.832,.866),.78*frost);
    roughness=mix(roughness,.81,frost);
  }
  float blend=highQuality<.5?0.:coated?near:(timber||id==0.)?1.-smoothstep(6.,18.,d):0.;
  vec3 coat=vec3(0.);
  if(blend>0.){
    float metal=id==3.?1.-frost:0.;
    float rough=mix(roughness,.58,1.-blend);
    coat=finishHardware(base,n,view,vP,sh,metal,rough,clearcoat(reflect(-view,n),sh,rough));
    if(blend>=1.){
      gl_FragColor=vec4(distanceFog(coat,vP),1.);return;
    }
  }
  vec3 result=mix(litAt(base,n,sh,vP),base,ambient);
  if(clear>.0){
    vec3 env=clearcoat(ref,sh,coated?.58:.24);
    if((id==1.||id==8.)&&highQuality>.5&&near>0.)
      env=mix(env,nearEnvironment(env,vP,ref,.18),near);
    result=mix(result,env,clear*(1.-frost));
  }
  result+=spec*pow(sunlight,power)*sh*keyStrength()*mix(vec3(1.,.932,.82),vec3(1.077,.827,.587),lowSun());
  gl_FragColor=vec4(distanceFog(mix(afterDark(result,vP),coat,blend),vP),1.);
}`;

export function finish(light){
  return material({...light.u,wisconsin:{value:plates()},campusSignals:{value:new T.Vector4()}},objVert,frag)
}
