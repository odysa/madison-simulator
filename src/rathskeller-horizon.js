// Condense the existing 64 m 3DEP height field into a ring of bearings.
// A window only exposes a few pixels of the far bank. The visitor moves
// less than 55 m against a shore several kilometres across the lake.
import * as T from 'three';
import {TAU,clamp} from './geo.js';
import {hoursGLSL} from './window-hours.js';
import {deckLevel} from './waterfront.js';

function bankProfile(w){
  const N=1536,data=new Uint8Array(N*4);
  const dem=w?.backdrop;
  for(let i=0;i<N;i++){
    const a=((i+.5)/N-.5)*TAU,dx=Math.sin(a),dz=-Math.cos(a);
    let horizon=.0024,nearest=Infinity;
    if(dem)for(let r=355;r<9600;r+=Math.max(29,r*.011)){
      const x=Math.round((8960+34+dx*r)/64),z=Math.round((10112+46+dz*r)/64);
      if(x<0||x>=213||z<0||z>=225)break;
      const h=dem[z*213+x];
      if(h===255)continue;
      nearest=Math.min(nearest,r);
      horizon=Math.max(horizon,(h+7.12)/r)
    }
    if(nearest===Infinity){
      nearest=6210;
      horizon=.0084+.0031*Math.sin(a*8.13)
    }
    data[i*4]=Math.round(255*clamp(horizon*11.3));
    data[i*4+1]=Math.round(255*clamp(nearest/8250));
    data[i*4+2]=Math.round(255*clamp(221/nearest));
    data[i*4+3]=255
  }
  const map=new T.DataTexture(data,N,1);
  map.wrapS=T.RepeatWrapping;
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map
}

const vertex=`
varying vec3 along;
void main(){
  along=position;
  vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=q.xyww;
}`;

const sky=hoursGLSL+`
uniform sampler2D bank;
uniform sampler2D specimens;
#ifdef SKY_DOME
  uniform sampler2D panorama;
#endif
uniform float late;
uniform float seconds;
varying vec3 along;
float sat(float f){return clamp(f,0.,1.);}
vec3 daylight(vec3 d){
  float a=atan(d.x,-d.z)*.1591549431;
  float h=atan(max(0.,d.y)*mix(1.469,.7159,late),max(.00001,length(d.xz)))*.63661977;
  #ifdef SKY_DOME
    float u=a+mix(.247748,-.07816840,late);
    float drift=.0043*sin(seconds*.0048)*(1.-smoothstep(.48,.941,dot(d,sundir)));
    vec3 c=textureLod(panorama,vec2(u+drift,h),.47).rgb;
    c*=mix(vec3(1.,1.012,1.),vec3(.887,1.013,1.058),1.-smoothstep(.52,.91,c.r));
  #else
    vec3 c=mix(vec3(.753,.829,.923),vec3(.27,.561,.809),smoothstep(.03,.61,h));
  #endif
  vec3 haze=mix(vec3(.821,.892,.967),vec3(.996,.84,.681),late);
  c=mix(c,haze,.381*(1.-smoothstep(0.,.131,h)));
  float side=sat(dot(d,sundir));
  c+=vec3(.297,.229,.137)*pow(side,51.)*hourSun();
  c+=vec3(.963,.813,.528)*pow(side,819.)*hourSun();
  return hourAir(c,d);
}
float ripple(vec2 uv){
  return texture2D(specimens,(vec2(1.008,.008)+fract(uv)*.984)*vec2(.25,.5)).g-.592;
}
void main(){
  vec3 d=normalize(along);
  float bearing=.5+atan(d.x,-d.z)*.1591549431;
  vec3 field=texture2D(bank,vec2(bearing,.5)).rgb;
  float coarse=sin(1367.*bearing)+.716*cos(4865.*bearing)+.441*sin(8149.*bearing);
  float top=field.r*.088496+coarse*.00109;
  float bottom=-field.b*.02672;
  vec3 air=daylight(d);
  vec3 view=air+hourStars(d);
  if(d.y<bottom+.002){
    float path=min(7200.,cameraPosition.y/max(.0007,-d.y));
    vec2 p=d.xz*path+cameraPosition.xz;
    float frozen=smoothstep(.5,.95,foliageYear.x);
    vec3 water;
    if(frozen>.5){
      float drift=ripple(p*vec2(.012,.038))*.55+ripple(p*vec2(.055,.14))*.45+.5;
      float snowPatch=smoothstep(.18,.78,drift+climate.z*.38-.15);
      vec3 ice=mix(vec3(.28,.44,.58),vec3(.84,.89,.95),snowPatch);
      vec3 sky=daylight(normalize(vec3(d.x,-d.y+.08,d.z)));
      water=mix(hourTint(ice),sky*.85,(.12+.32*sat(1.+d.y*3.))*(1.-.82*snowPatch));
      water=mix(water,air,.32*smoothstep(140.,1450.,path));
    }else{
      vec2 phase=seconds*vec2(.072,.145);
      float f=ripple(p*vec2(.017,.062)-phase*.134);
      float g=ripple(p*vec2(.047,.138)+phase*.16);
      float n=.74*f+.56*g+.039*sin(p.y*3.4+f*41.+seconds);
      vec3 sky=daylight(normalize(vec3(d.x,-d.y+n*.553+.142,d.z)));
      float fresnel=sat(.387-.84*d.y+n*1.27);
      vec3 deep=hourTint(mix(vec3(.105,.303,.369),vec3(.206,.332,.344),late));
      water=mix(sky*.767,deep,fresnel);
      water+=vec3(.651,.722,.69)*pow(sat(n*3.28),3.)*(1.-.93*climate.y);
      water=mix(water,air,.25*smoothstep(117.,1321.,path));
    }
    view=mix(view,water,1.-smoothstep(bottom-.0009,bottom+.0001,d.y));
  }
  if(d.y<top+.0017&&d.y>bottom-.0016){
    float wood=1.-smoothstep(bottom,top,d.y);
    float chroma=.012*coarse;
    vec3 color=mix(vec3(.284,.344,.364),vec3(.215,.282,.254),wood)+chroma;
    color=mix(hourTint(color),air,.232+.471*field.g);
    float edge=smoothstep(bottom-.0013,bottom,d.y)*(1.-smoothstep(top,top+.0017,d.y));
    view=mix(view,color,edge);
  }
  gl_FragColor=vec4(min(vec3(1.),view*mix(1.114,1.,climate.y)+vec3(.042,.057,.076)*(1.-climate.y)),1.);
}`;

export function lakeSky(group,w,u){
  const field=bankProfile(w);
  const zero=()=>({value:new T.Vector4(0,0,0,0)});
  const material=new T.ShaderMaterial({
    name:'Mendota through glass',vertexShader:vertex,fragmentShader:sky,
    uniforms:{climate:zero(),foliageYear:zero(),keyLight:zero(),dusk:zero(),...u,bank:{value:field}},defines:u.panorama?.value?{SKY_DOME:1}:{},
    side:T.BackSide,depthWrite:false,toneMapped:false
  });
  const view=new T.Mesh(new T.SphereGeometry(1,24,12),material);
  view.frustumCulled=false;view.renderOrder=18;
  group.add(view);
  return field
}

// A few silhouettes from the outdoor fleet, with the same nominal berths,
// dimensions and sail colours. Keep the whole distant fleet in one draw.
function canvas(b,x,z,L,a,color,open=true){
  b.at(x,0,z,-a);
  const mast=L*.09,h=L*(open?1.497:1.237);
  b.box(0,.299,0,L*.87,.586,L*.184,0xced3cb);
  for(const s of [-1,1]){
    const r=L*.093*s;
    b.quad([L*.431,.026,r],[L*.52,.441,0],[L*.516,.697,0],[L*.431,.511,r],0xd7d6c7);
    b.quad([-L*.419,.172,r],[L*.446,.172,r],[L*.443,.253,r],[-L*.427,.253,r],color)
  }
  b.cyl(mast,h*.504,0,.047,h,0x7b7770,4,.031,0,false);
  if(open){
    b.tri([mast-.078,h-.209,0],[mast-.071,1.193,0],[-L*.46,1.224,.31],0xf2e7ca);
    b.tri([mast+.101,h*.912,0],[mast+.104,1.117,.06],[L*.46,.774,.262],0xf8f5ea);
    b.quad([mast-.049,h*.821,0],[mast-.049,h*.765,0],[mast-.82,h*.757,.067],[mast-.71,h*.821,.056],color);
    b.tri([mast,h,0],[mast,h-.279,0],[mast-.706,h-.253,0],color)
  }else{
    b.box(-.626,1.396,0,L*.4,.184,.221,color)
  }
  b.at()
}
export function docks(b,piers){
  for(const p of piers){
    if(p?.[0]?.length<6||Math.abs(p[0][0]-31)>148||p[0][1]>8)continue;
    const ring=p[0];
    b.flat(p,deckLevel,0xb59971);
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      const x=ring[i],z=ring[i+1],X=ring[j],Z=ring[j+1];
      b.quad([x,.431,z],[x,deckLevel,z],[X,deckLevel,Z],[X,.431,Z],0x997f5e);
      b.cyl(x,.511,z,.068,1.19,0x6d624d,4,.061,0,false)
    }
  }
}
export function sailing(b,w){
  docks(b,w?.piers||[]);
  for(const sail of [
    [-12,-89,7.8,.15,0xc2452c],[96,-146,8.45,2.98,0x2c7bbc],[29,-127,6.8,-.6,0xe1b452],
    [-104,-254,9.6,3.53,0xf0f4ff],[136,-74,6.6,4,0x215aa5],[-177,-106,6.5,.36,0xe9bd39],
    [5,-53,6.7,.49,0x174779,false],[-44,-105,6.5,-.29,0x326668,false],[-82,-99,6.1,-.54,0x254a71,false],
    [21,-193,8.7,1.31,0xe35d47]
  ])canvas(b,...sail)
}
