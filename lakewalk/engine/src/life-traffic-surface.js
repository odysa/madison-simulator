import * as T from 'three';
import {facadeMaterial} from './landmark-surfaces.js';
import {reflectedFacadeShader} from './landmark-reflections.js';
import {specular} from './ray-shader.js';
import {hardware} from './hardware.js';
import {common,material} from './light.js';

// Local route board and painted name panels share one small atlas. The
// lettering is drawn here, with no external font or downloaded vehicle art.
export function coachSigns(){
  if(typeof document==='undefined')return null;
  const image=document.createElement('canvas');
  image.width=1024;image.height=512;
  const c=image.getContext('2d');
  const text=(s,x,y,font,color,max)=>{
    c.font=font;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,max)
  };
  c.fillStyle='#e7e7df';c.fillRect(0,0,1024,512);
  c.fillStyle='#101211';c.fillRect(0,0,1024,128);
  text('UW CAMPUS',512,70,'bold 133px monospace','#ffba43',902);
  c.fillStyle='rgba(8,10,12,.27)';
  for(let x=0;x<1024;x+=7)c.fillRect(x,0,1.5,128);
  for(let y=0;y<128;y+=7)c.fillRect(0,y,1024,1.5);
  text('MADISON   •   WISCONSIN',512,196,'700 70px sans-serif','#1d446d',933);
  text('metro',591,329,'italic 800 139px sans-serif','#16476b',664);
  for(let j=0;j<3;j++){
    c.fillStyle=['#1e7193','#249da1','#69ae42'][j];c.beginPath();
    const y=285+29*j;
    c.moveTo(88,y+22);c.quadraticCurveTo(172,y-41,259,y);c.quadraticCurveTo(151,y-6,88,y+22);c.fill()
  }
  text('8517',512,460,'700 124px sans-serif','#263746',791);
  const map=new T.CanvasTexture(image);map.anisotropy=4;
  return map
}

export const trafficMotion=`
uniform vec4 ride; // wheel rotation, brake strength, opacity, door opening
uniform vec4 shape; // wheel radius, detail level, mapped reflections, is bus
varying vec3 vP,normalWS,base,shell;
varying vec2 st;
varying float code;`;
const vertex=trafficMotion+`
attribute float axis;
attribute float tile;
attribute vec3 tint;
void main(){
  vec3 p=position,n=normal;
  if(abs(axis)>5.){
    // Paired inward folding leaves. The entrance is closed in motion.
    float center=abs(axis)-10.,side=sign(axis),u=clamp(side*(p.z-center),0.,.68);
    float a=ride.w*1.423,s=sin(a),c=cos(a);
    p.x+=s*min(u,.68-u);
    p.z=center+side*(.68-(.68-u)*c);
    float h=s*side*sign(.34-u);
    n.xz=mat2(c,-h,h,c)*n.xz;
  }else if(axis!=0.){
    vec2 hub=vec2(shape.x,axis);
    float a=ride.x,s=sin(a),c=cos(a);
    mat2 wheel=mat2(c,s,-s,c);
    p.yz=hub+wheel*(p.yz-hub);n.yz=wheel*n.yz;
  }
  vec4 v=modelMatrix*vec4(p,1.);
  vP=v.xyz;normalWS=mat3(modelMatrix)*n;
  shell=position;base=tint;st=uv;code=-tile;
  gl_Position=projectionMatrix*viewMatrix*v;
}`;

// Reuse the campus facade material's two world grids and canopy atlas.
// A nearby coach reflects the actual neighboring buildings and trees,
// without a second scene draw or per-car environment texture.
export function roadEnvironment(light,w){
  const shared=typeof document!=='undefined'&&light.solid?facadeMaterial(light,w).uniforms:{};
  const {wallGrid={value:null},treeGrid={value:null},canopyAtlas={value:null}}=shared;
  return {wallGrid,treeGrid,canopyAtlas}
}
const reflectedTrees=`
uniform sampler2D treeGrid,canopyAtlas;
vec3 roadTree(vec3 backdrop,vec3 ray,vec2 heading,float depth){
  vec2 samplePoint=vP.xz+heading*depth;
  ivec2 cell=ivec2(floor((samplePoint+vec2(1728.,432.))/6.));
  if(cell.x<0||cell.x>=384||cell.y<0||cell.y>=288)return backdrop;
  vec4 tree=texelFetch(treeGrid,cell,0);
  float height=abs(tree.w);
  if(height<1.)return backdrop;
  vec2 delta=tree.xz-vP.xz;
  float along=dot(delta,heading);
  if(along<.644)return backdrop;
  float side=dot(delta,vec2(-heading.y,heading.x));
  float y=vP.y+along*ray.y/max(.106,length(ray.xz))-tree.y;
  vec2 uv=vec2(.5+side/(height*(tree.w<0.?.616:.891)),y/height);
  vec2 edge=min(uv,1.-uv);
  if(min(edge.x,edge.y)<.019)return backdrop;
  float variation=hash12(floor(tree.xz*31.));
  float tileIndex=tree.w<0.?3.:floor(variation*2.99);
  vec2 offset=vec2(mod(tileIndex,2.),1.-floor(tileIndex*.5));
  vec4 texel=textureLod(canopyAtlas,(offset+uv)*.5,clamp(log2(2.34*along/height),1.,4.));
  vec3 tint=tree.w<0.?vec3(.142,.229,.156):mix(vec3(.696,.241,.061),vec3(.943,.679,.165),variation);
  vec3 canopy=texel.rgb*mix(vec3(.303,.266,.212),tint,smoothstep(.189,.328,uv.y));
  return mix(backdrop,canopy*(.458+uv.y*.643),.867*smoothstep(.071,.649,texel.a));
}
`;
const fragment=common+hardware+trafficMotion+specular+reflectedFacadeShader+reflectedTrees+`
uniform sampler2D wisconsin;
uniform vec3 bodyColor;
uniform sampler2D signs;
vec3 reflections(vec3 ref,float sh,float rough){
  float a=atan(ref.z,ref.x)*.63662;
  vec2 uv=vec2(a,ref.y)*.88+.0189*vP.xz;
  vec3 leaves=tex(31.,uv).rgb;
  float skyLine=.18+(leaves.g-.51)*.58+.083*sin(14.*a);
  vec3 soil=mix(vec3(.126,.115,.105),vec3(.536,.538,.507),.376+leaves.r*.316);
  vec3 trees=vec3(.117,.121,.115)+vec3(.179,.131,.05)*leaves.b;
  vec3 land=mix(soil,trees,smoothstep(-.274,-.015,ref.y))*(.44+.53*sh);
  vec3 sky=filteredSky(ref,.32+rough*3.)*(.676+.27*sh);
  vec3 reflected=mix(land,sky,smoothstep(-.086,.072,ref.y-skyLine));
  if(shape.y>.5&&shape.z>.5&&ref.y>-.31&&ref.y<.83){
    vec2 direction=normalize(ref.xz);
    float detail=highQuality>.5?1.:.28;
    vec3 pavement=mix(soil,sky,smoothstep(-.047,.189,ref.y));
    vec3 outdoor=facingWall(pavement,ref,direction,detail);
    if(highQuality>.5)outdoor=roadTree(outdoor,ref,direction,17.6);
    outdoor=roadTree(outdoor,ref,direction,8.47);
    reflected=mix(reflected,outdoor,.869);
  }
  return reflected;
}
void main(){
  if(ride.z<.998&&hash12(floor(gl_FragCoord.xy))>ride.z)discard;
  vec3 n=normalize(normalWS),p=vP,b=base;
  vec3 V=normalize(cameraPosition-p),R=reflect(-V,n);
  float sh=visibility(p,n),F=pow(1.-sat(abs(dot(n,V))),3.);
  float glint=max(0.,dot(R,sun));
  float id=floor(code+.5);
  float clearcoat=.0,power=72.,spec=.065,emission=.0,opacity=1.;
  float d=distance(p,cameraPosition);
  float detail=shape.y*step(.5,highQuality)*(1.-smoothstep(12.,20.,d/(1.+.8*shape.w)));
  float wet=precipitation.x,metal=.0,rough=.0,glow=.0;
  vec2 uv=st;
  if(id==1.||id==8.||id==13.||id==19.){
    // The close pass lets the driver, window posts and cabin show through.
    float rubber=.0;
    if(id==8.){
      float pillar=abs(uv.x+.194+.119*uv.y);
      rubber=1.-smoothstep(.046,.061,pillar);
      rubber=max(rubber,1.-smoothstep(.011,.018,abs(uv.x+1.19+.092*uv.y)));
      rubber=max(rubber,1.-smoothstep(.013,.057,min(uv.y,1.-uv.y)));
    }else if(id==1.)rubber=1.-smoothstep(.011,.075,min(uv.y,1.-uv.y));
    b*=vec3(.51,.65,.72)+.18*uv.y;
    b=mix(b,vec3(.068,.071,.074),rubber);
    clearcoat=(.34+.62*F+.045*wet)*(1.-.94*rubber);
    emission=.16;spec=.71*(1.-.9*rubber);power=183.;
    if(id==13.||id==19.){
      float sunshade=smoothstep(.819,.94,uv.y);
      clearcoat=min(.976,clearcoat+.149-.127*sunshade);
      b=mix(b,vec3(.03,.046,.067),sunshade);
    }
    if(shape.y>.5){
      float tint=id==13.?.413+.321*smoothstep(.86,.96,uv.y):id==19.?.547:.424;
      opacity=mix(tint+(1.-tint)*F,.996,rubber);
      if(dot(n,V)<0.){
        clearcoat=.04;
        opacity=max(.759,opacity);spec=.0;
      }
    }
  }else if(id==2.||id==9.||id==10.||id==12.){
    clearcoat=.135+.448*F;spec=.445;power=166.;
    b*=bodyColor;
    if(shape.w>.5)emission=.065;
    else clearcoat*=.881;
    // Follow the moving shell rather than world or screen coordinates.
    // A film of road dust collects on lower panels and dulls the coat.
    rough=mix(.32,.205,wet);
    if(detail>0.){
      float grain=tex(31.,shell.xz*.77+shell.y*vec2(.63,-.68)).r;
      float dirt=detail*(1.-smoothstep(.21,.76+.25*shape.w,shell.y))*(.3+.7*grain);
      b=mix(b,vec3(.32,.28,.235),dirt*.27*(1.-wet));
      rough+=.18*dirt+.079*detail*(grain-.5);
    }
    if(id==12.){
      // Broad lower stripe and a double sweeping line in the enamel.
      float line=.683-.169*smoothstep(-2.64,2.029,uv.x)+.195*smoothstep(1.,5.,uv.x);
      float y=uv.y-line;
      b=mix(vec3(.089,.256,.437),b,smoothstep(-.004,.004,y));
      b=mix(b,vec3(.194,.591,.605),1.-smoothstep(.042,.05,abs(y+.009)));
      b=mix(b,vec3(.562,.718,.243),1.-smoothstep(.022,.031,abs(y-.087)));
      b=mix(vec3(.074,.096,.107),b,smoothstep(.249,.274,uv.y));
      b*=.91+.09*smoothstep(.265,.628,uv.y);
    }else if(id>8.){
      float x=abs(uv.x),y=uv.y;
      float grille=id==9.?1.-smoothstep(.003,.011,max(abs(y-.614)-.091,x-.366-(y-.594)*.683)):.0;
      float inlet=1.-smoothstep(.002,.01,max(abs(y-.348)-.073,x-.513+(y-.387)*.332));
      float low=1.-smoothstep(.246,.273,y);
      float slats=smoothstep(.6,.873,cos(y*179.));
      float masking=max(grille,max(inlet,low));
      float fins=(.027+.069*slats+.021*sin(x*151.))*inlet;
      fins+=grille*(.019+.249*slats)+low*.091;
      b=mix(b,vec3(.062,.067,.072)+fins,masking);
      clearcoat=mix(clearcoat,.021+.141*grille*slats,masking);
      spec*=1.-.684*masking;
      rough=mix(rough,.69,masking);
      if(id==10.)b*=1.-.351*(1.-smoothstep(.009,.023,abs(y-.536)));
    }
  }else if(id==3.){
    clearcoat=.34+.339*F;spec=.517;power=97.;
    rough=mix(.366,.245,wet);metal=.91;
  }else if(id==4.||id==17.){
    b*=1.-.19*wet;
    float r=uv.y*(id==17.?.678:1.);
    vec3 rubber=b;
    if(r>.311)b*=.702+.289*smoothstep(-.66,-.46,sin(uv.x*502.65+r*469.));
    else{
      b*=.92+.21*smoothstep(.632,.973,cos(r*347.));
      float lettering=smoothstep(.253,.262,r)*(1.-smoothstep(.273,.279,r));
      b+=.024*lettering*step(.5,fract(uv.x*132.));
    }
    // Suppress unresolved sidewall letters and tread on rotating wheels.
    b=mix(b,rubber,smoothstep(.003,.008,fwidth(uv.x)));
    spec=.048+.083*wet;power=18.+26.*wet;
  }else if(id==5.||id==16.){
    float bar=smoothstep(.79,.86,uv.y);
    if(b.g>.32){
      float ring=1.-smoothstep(.034,.087,abs(length((uv-vec2(.394,.44))*vec2(id==5.?4.9:2.4,1.))-.315));
      float lens=1.-smoothstep(.106,.239,abs(uv.x-.317));
      b*=.398+.412*lens+.49*ring+.039*sin(163.*uv.x);
      b=mix(b,vec3(.987,.688,.247),smoothstep(.841,.943,uv.x));
      b=mix(b,vec3(.928,.957,1.),bar);
      emission=.09+.26*bar;
      glow=bar*.26+(.47+.43*lens)*max(twilight,.7*wet);
    }else{
      b*=.72+.17*sin(uv.y*46.)+.147*step(.42,uv.x);
      b+=vec3(.334,.06,.019)*bar+vec3(.39,.475,.49)*smoothstep(.36,.475,uv.y)*(1.-smoothstep(.536,.603,uv.y));
      b+=vec3(.489,.072,.011)*ride.y;
      emission=.17;
      glow=.34*max(twilight,.7*wet)+.71*ride.y;
    }
    clearcoat=.13+.17*F;spec=.617;power=97.;
  }else if(id==15.){
    float brake=(b.g<.26?1.:0.)*ride.y;
    b+=vec3(.503,.064,.026)*brake;
    emission=.14;glow=.57*twilight+.65*brake;spec=.489;
  }else if(id==7.){
    b*=texture2D(wisconsin,uv).rgb;spec=.167;
  }else if(id==11.||id==18.){
    b*=texture2D(signs,uv).rgb;
    if(id==11.){glow=.93;spec=.058;}
    else{spec=.279;clearcoat=.116+.28*F;}
  }else if(id==14.){
    sh*=.216;
    b*=.76;spec=.029;
  }else{
    b*=.918+.13*tex(31.,uv).r;
  }
  vec3 surroundings=vec3(0.);
  if(clearcoat>.001){
    surroundings=reflections(R,sh,rough);
    if(shape.y>.5){
      float radius=1.-smoothstep(12.,20.,d);
      float weight=rayInfluence(p,1.)*radius*smoothstep(.038,.211,clearcoat);
      surroundings=traceReflection(surroundings,p,faceforward(n,-V,n),R,weight,.109,30.);
    }
  }
  // Spend the shared vehicle/hardware GGX and lamp evaluation on near
  // painted panels and exposed alloy only. Reuse the reflection above.
  vec3 coat=vec3(0.);
  float blend=rough>0.?detail:0.;
  if(blend>0.)coat=finishHardware(b,n,V,p,sh,metal,rough,surroundings);
  vec3 color=coat;
  if(blend<1.){
    color=mix(litAt(b,n,sh,p),b,emission);
    color=mix(color,surroundings,clearcoat);
    color+=spec*pow(glint,power)*sh*keyStrength()*mix(vec3(1.,.932,.82),vec3(1.077,.827,.587),lowSun());
    color=mix(afterDark(color,p),coat,blend);
  }
  // Route LEDs and working lamps emit after atmospheric grading.
  gl_FragColor=vec4(distanceFog(color+b*glow,p),opacity);
}`;

export function trafficFinish(uniforms){
  const body=material(uniforms,vertex,fragment);
  body.userData.raySurface='traffic';
  return [
    body,
    material(uniforms,vertex,fragment,{transparent:true,depthWrite:false,forceSinglePass:true})
  ]
}

