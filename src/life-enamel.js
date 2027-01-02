import * as T from 'three';
import {common,material,objVert} from './light.js';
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
// Single filtered face for all the stop signs in the street batch.
// Keep ink and border in one mip chain to preserve narrow strokes in
// motion. Leave red bleed outside the octagon for the coarser levels.
export const STOP=-26;
function stopFace(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#c6141e';ctx.fillRect(0,0,256,256);
  ctx.translate(128,128);
  ctx.strokeStyle=ctx.fillStyle='#fff9ed';
  const a=121.75,b=a*(Math.SQRT2-1);
  ctx.lineWidth=8;ctx.lineJoin='round';ctx.beginPath();
  for(const [x,y] of [[a,b],[b,a],[-b,a],[-a,b],[-a,-b],[-b,-a],[b,-a],[a,-b]])ctx.lineTo(x,y);
  ctx.closePath();ctx.stroke();
  ctx.font='bold 88px sans-serif';ctx.textAlign='center';
  ctx.fillText('STOP',0,31,203);
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=4;return map
}
const frag=common+`
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
uniform sampler2D wisconsin;
uniform sampler2D stopPlate;
uniform sampler2D cartPrint;
uniform float propFade;
${signalPixels}
vec3 clearcoat(vec3 ref,float sunlit){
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
  vec3 sky=skybox(ref)*(.68+.26*sunlit);
  return mix(land,sky,smoothstep(-.093,.069,ref.y-canopy));
}
void main(){
  // Street furniture streams in 52 m cells. Dissolve each fragment over
  // the 12 m before the cell edge so props ease in instead of popping.
  if(propFade>0.){
    float reach=1.-smoothstep(propFade-12.,propFade,distance(cameraPosition.xz,vP.xz));
    if(reach<.998&&hash12(floor(gl_FragCoord.xy))>reach)discard;
  }
  float id=floor(-vTile+.5);
  if(id>=20.&&id<=25.){
    vec3 face=signalFace(id,vUv);
    nightGlow=face*smoothstep(.6,.95,max(face.r,face.g))*(1.-step(.5,min(face.r,face.g)))*.7;
    gl_FragColor=vec4(fogged(face,vP),1.);return;
  }
  vec3 n=normalize(vN),base=vColor;
  if((id==${-STOP}.||id==-21.)&&!gl_FrontFacing)n=-n;
  vec3 view=normalize(cameraPosition-vP),ref=reflect(-view,n);
  float d=distance(cameraPosition,vP);
  float near=1.-smoothstep(11.,38.,d);
  float F=pow(1.-clamp(abs(dot(n,view)),0.,1.),3.);
  float sh=visibility(id==-21.?vP+n*.08:vP,n),sunlight=max(0.,dot(ref,sun));
  float clear=.0,spec=.0,power=44.,ambient=.0;
  vec2 uv=vUv;
  if(id<0.){
    vec4 texelColor=tex(-id,uv);
    if(texelColor.a<.41)discard;
    base*=texelColor.rgb;
    if(id==-20.){
      float wrinkle=sin(uv.x*17.+1.71*uv.y+1.37*sin(uv.x*5.3+uv.y*6.7));
      n=normalize(n+vec3(wrinkle*.093,.039*sin(uv.y*17.),wrinkle*.042));
      base*=.95+.055*wrinkle+.096*tex(31.,uv*vec2(3.,5.)).b;
      spec=.076;power=13.;
    }else if(id==-12.){
      vec2 fiber=vec2(uv.x*.34,uv.y*7.2+.036*sin(uv.x*4.5)+vP.y*.04);
      vec3 grain=tex(31.,fiber).rgb;
      float slat=sin(uv.y*331.+2.*sin(uv.x*3.31+uv.y*47.)+grain.b*3.11);
      base=mix(base,vColor*vec3(.807,.543,.33),.71);
      base*=.879+slat*.052+.247*grain.g;
      spec=.176;power=27.;
    }
  }else if(id==0.){
    // Powder-coated steel, painted timber, and galvanized tubing.
    vec2 p=vP.xy+vP.z*vec2(.28,.741);
    float worn=tex(31.,p*1.11).g;
    base*=.924+.145*worn;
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
    base+=.053*pow(sunlight,12.)*sh;
    if(id>8.){
      float x=abs(uv.x),y=uv.y;
      float front=id==9.?1.:0.;
      float grille=front*(1.-smoothstep(.003,.011,max(abs(y-.614)-.091,x-.366-(y-.594)*.683)));
      float inlet=1.-smoothstep(.002,.01,max(abs(y-.348)-.073,x-.513+(y-.387)*.332));
      float low=1.-smoothstep(.246,.273,y);
      float slats=smoothstep(.6,.873,cos(y*179.));
      float masking=max(grille,max(inlet,low));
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
    base+=.151*pow(sunlight,16.)*sh;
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
      ambient=.28+.51*bar;
    }else{
      base*=.77+.13*sin(uv.y*38.)+.147*step(.42,uv.x);
      base+=vec3(.378,.079,.042)*bar+vec3(.39,.475,.49)*smoothstep(.36,.475,uv.y)*(1.-smoothstep(.536,.603,uv.y));
      ambient=.31;
    }
    clear=.131+.17*F;spec=.701;power=94.;
  }else if(id==${-STOP}.){
    base=gl_FrontFacing?texture2D(stopPlate,uv).rgb:vec3(.568,.589,.598);
    spec=.13;power=29.;ambient=gl_FrontFacing?.19:0.;
  }else if(id==27.){
    base*=texture2D(cartPrint,uv).rgb;
    spec=.087;power=34.;clear=.022+.092*F;
  }else if(id==7.){
    base*=texture2D(wisconsin,uv).rgb;
    spec=.176;power=29.;
  }else{
    base*=.94+.13*tex(31.,uv).r;
    spec=.039;power=21.;
  }
  vec3 result=id==-21.?mix(litAt(base,n,sh,vP),litAt(base,-n,visibility(vP-n*.08,-n),vP),.18):mix(litAt(base,n,sh,vP),base,ambient);
  if(clear>.0)result=mix(result,clearcoat(ref,sh),clear);
  result+=spec*pow(sunlight,power)*sh*mix(vec3(1.,.932,.82),vec3(1.077,.827,.587),lowSun());
  gl_FragColor=vec4(fogged(result,vP),1.);
}`;

// World to view first. In the other order, depths far from the middle of the map are
// centimeters off, and the white of a stop sign shows through its red face.
const vert=objVert.replace('projectionMatrix*viewMatrix*p','projectionMatrix*(viewMatrix*p)');
export function finish(light){
  return material({...light.u,cartPrint:{value:null},wisconsin:{value:plates()},stopPlate:{value:stopFace()},campusSignals:{value:new T.Vector4()},propFade:{value:0}},vert,frag)
}
// The same program and uniforms as the street finish with its own fade
// radius. Identical sources share one compiled program and pipeline.
export function fadingFinish(surface){
  return material({...surface.uniforms,propFade:{value:0}},vert,frag)
}
