// The inn's static light transport is baked independently of the three
// surface sheets. Positions, reflection volumes and UVs are in room space.
// These shaders draw straight to the sRGB canvas, including their own rolloff.
import * as T from 'three';
import {origin,angle,floor} from './rathskeller-plan.js';

const vertex=`
attribute vec4 coat;
attribute vec2 sampleAt;
uniform vec2 chartScale;
varying vec3 point;
varying vec3 axis;
varying vec2 st;
varying vec4 tint;
varying vec2 chart;
void main(){
  point=position;
  axis=normal;
  st=uv;
  tint=coat;
  chart=(sampleAt+.5)*chartScale;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const common=`
uniform vec3 roomOrigin;
uniform vec2 basis;
uniform float late;
uniform float seconds;
uniform sampler2D specimens;
uniform sampler2D probes;
varying vec3 point;
varying vec3 axis;
varying vec2 st;
varying vec4 tint;
varying vec2 chart;
const float TAU=6.28318530718;
float sat(float x){return clamp(x,0.,1.);}
float luma(vec3 v){return dot(v,vec3(.234,.704,.062));}
vec3 square(vec3 v){return v*v;}
vec3 viewEye(){
  vec3 p=cameraPosition-roomOrigin;
  return vec3(dot(basis,p.xz),p.y,dot(vec2(-basis.y,basis.x),p.xz));
}
vec3 film(vec3 c){
  const float knee=.615;
  c=max(vec3(0.),c);
  c=min(vec3(knee),c)+(1.-knee)*(1.-exp(min(vec3(0.),(knee-c)/(1.-knee))));
  return max(12.92*min(c,.0031308),1.055*pow(c,vec3(.41666667))-.055);
}
vec3 sampleSpecimen(vec2 q,vec2 cell){
  vec2 d=vec2(.25,.5);
  vec2 coord=(cell+vec2(.0078125)+fract(q)*.984375)*d;
  return textureGrad(specimens,coord,dFdx(q)*d*.984375,dFdy(q)*d*.984375).rgb;
}
vec3 textile(vec2 q,vec2 cell){return sampleSpecimen(q,cell)*1.68874;}
float hash12(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}

// Trace the reflected sightline to the dominant walls of this room first.
// Using its hit rather than camera direction keeps a bright window or the
// light above a table anchored as the visitor moves around it.
vec3 reflection(vec3 p,vec3 ray,float level){
  vec3 center=vec3(0.,1.52,7.17),lo=vec3(-8.663,0.,0.),hi=vec3(8.663,4.27,14.46);
  vec2 tile=vec2(0.);
  if(p.x>14.23&&p.z< -1.73){
    if(p.z < -14.99){
      lo=vec3(14.2,0.,-25.51);hi=vec3(54.99,3.5,-14.99);
      center=vec3(34.642,1.52,-20.498);
      tile.x=2.;
    }else{
      lo=vec3(14.32,0.,-14.99);hi=vec3(23.696,3.5,-1.73);
      center=vec3(18.959,1.54,-9.923);
      tile=vec2(2.,1.);
    }
  }else if(p.x < -9.02){
    lo=vec3(-17.38,0.,-1.52);hi=vec3(-9.14,3.6,15.97);
    center=vec3(-13.261,1.54,7.352);tile.x=1.;
  }else if(p.z<0.){
    lo=vec3(-9.9,0.,-9.7);hi=vec3(10.89,3.63,.1);
    center=vec3(0.,1.66,-5.142);tile.y=1.;
  }else if(p.x>8.65){
    lo=vec3(8.66,0.,0.);hi=vec3(16.15,3.81,14.14);
    center=vec3(11.405,1.54,7.321);tile=vec2(1.);
  }
  vec3 margin=mix(p-lo,hi-p,step(vec3(0.),ray));
  vec3 t=max(vec3(.06),margin)/max(abs(ray),vec3(.0001));
  vec3 d=normalize(p+min(t.x,min(t.y,t.z))*ray-center);
  vec2 uv=vec2(.5)+vec2(atan(d.x,d.z),2.*asin(clamp(d.y,-1.,1.)))/TAU;
  // The north casements cross the longitude seam. Filter the two
  // extremes of this panorama together, never into the adjacent room.
  vec2 pad=exp2(ceil(level))*vec2(.501/512.,.501/256.);
  vec2 tap=clamp(uv,pad,1.-pad);
  vec3 v=textureLod(probes,(tap+tile)/vec2(3.,2.),level).rgb;
  float edge=min(uv.x,1.-uv.x);
  if(edge<pad.x){
    tap.x=1.-tap.x;
    vec3 west=textureLod(probes,(tap+tile)/vec2(3.,2.),level).rgb;
    v=mix(west,v,.5+.5*edge/pad.x);
  }
  return square(v)*8.;
}
`;

const masonry=`
uniform sampler2D baked;
uniform sampler2D glazing;
uniform sampler2D paintings;

vec2 wall(vec3 p,vec3 n){
  vec3 a=abs(n);
  if(a.x>.666)return p.zy;
  return a.y>a.z?p.xz:p.xy;
}

// Use the screen footprint of a joint, never a hard repeating dark line.
float joint(float u,float halfWidth,float span){
  float f=abs(fract(u+.5)-.5);
  float m=smoothstep(halfWidth,halfWidth+span*.648,f);
  return (1.-m)*min(1.,2.28*halfWidth/(span+.00001));
}
float panel(vec2 u,vec2 units){
  vec2 q=u/units,w=fwidth(q);
  return max(joint(q.x,.004,w.x),joint(q.y,.004,w.y));
}

vec3 stripe(float u){
  float t=fract(u*5.);
  vec3 yellow=vec3(.947,.697,.197),olive=vec3(.565,.553,.226);
  vec3 hot=vec3(.814,.367,.167),sand=vec3(.906,.746,.442);
  vec3 c=t<.2?yellow:t<.309?olive:t<.412?hot:t<.531?sand:
         t<.588?vec3(.968,.832,.526):t<.763?yellow:t<.866?olive:sand;
  float edge=min(abs(t-.5),min(abs(t-.88),abs(t-.223)));
  c=mix(c,vec3(.961,.871,.714),1.-smoothstep(.014,.022,edge));
  return mix(c,sand,smoothstep(.135,.628,fwidth(u)*5.));
}

vec3 stein(vec2 q,vec3 c){
  float k=floor(q.y),v=fract(q.y);
  vec2 t=vec2(fract(q.x*2.5)-.5,v-.5);
  float z=length(t*vec2(1.13,1.21));
  vec3 dye=k>4.?vec3(.323,.229,.122):vec3(.141,.252,.347);
  float bands=abs(abs(t.y)-.36);
  float a=atan(t.y,t.x);
  float d=abs(z-.189-.052*cos(a*7.));
  float paint=max(1.-smoothstep(.013,.031,bands),
    max(1.-smoothstep(.017,.043,d),1.-smoothstep(.013,.036,abs(z-.312))));
  return mix(c,dye,paint*(1.-smoothstep(.08,.27,fwidth(q.y))));
}

struct Surface{
  vec3 base;
  float relief;
  float rough;
  float polish;
  float metal;
};

Surface finish(int code,vec3 c,vec3 n){
  vec2 q=wall(point,n);
  float height=0.,rough=.746,glaze=.012,metal=0.;
  if(code==0||code==15||code==20||code==38){
    // Fine trowel marks stay subordinate to the ochre wash, even below
    // a wall lamp. A broad second pass breaks up the repeated plaster.
    vec3 a=textile(q*vec2(.768,.831),vec2(1,0));
    vec3 b=textile(q.yx*vec2(.171,.143)+.326,vec2(1,0));
    a=mix(vec3(1.),a,code==15?.457:.236);
    if(code==0)c*=vec3(1.054,1.018,.844);
    if(code==20){
      vec4 paint=texture2D(paintings,st/2048.);
      if(c.r<.31)c=vec3(.838,.721,.499);
      c=mix(c,paint.rgb,paint.a);
      a=mix(vec3(1.),a,.766);
      glaze=.018;
    }
    c*=a*mix(vec3(1.),b,code==20?.148:.174);
    height=(a.g-1.)*.00076;
    if(code==38){
      vec2 block=q/vec2(.427,.207),w=fwidth(block);
      block.x+=.5*mod(floor(block.y),2.);
      float j=max(joint(block.x,.0074,w.x),joint(block.y,.016,w.y));
      c*=.88+.201*hash12(floor(block));
      c=mix(c,vec3(.392,.352,.29),.593*j);
      height-=.003*j;
    }else if(code==15){
      c*=.842+.153*textile(q*3.437,vec2(1,0));
      glaze=.046;rough=.322;
      if(abs(point.x)>9.18&&point.y>.83&&point.y<1.216){
        // Polished composite counter with fine, flush mineral flecks.
        vec3 stone=sampleSpecimen(q*1.876,vec2(3,0));
        c*=vec3(.997,1.052,1.096)*(.721+.378*stone);
        height=height*.384+(stone.r-.606)*.000049;
        glaze=.102;rough=.178;
      }
    }
  }else if(code==4){
    vec3 speck=sampleSpecimen(point.xz*1.327,vec2(3,0));
    vec3 field=sampleSpecimen(point.zx*.31,vec2(1,0));
    c=mix(vec3(.639,.636,.533),speck,.843)*vec3(1.089,1.293,1.308)*(.852+.289*field);
    height=.000054*(speck.g-.524)+.000357*(field.g-.51);
    glaze=.126;
    rough=.118;
  }else if(code==5){
    vec3 z=textile(st*.822,vec2(2,0));
    float j=panel(st,vec2(.3048));
    // Square varnished cork tiles retain a subtle difference in sheen.
    float tile=hash12(floor(st/.3048));
    c*=mix(vec3(.947),z,.836)*(1.-.379*j)*(.716+.131*tile)*vec3(.889,.91,.936);
    height=(z.g-1.)*.000876-j*.00143;
    rough=.201+.089*tile;glaze=.055;
  }else if(code==13){
    vec3 a=textile(q*2.76,vec2(1,0));
    float j=panel(q,vec2(.61));
    c*=mix(vec3(1.),a,.163)*(1.-.271*j);
    height=(a.b-1.)*.00051-j*.00106;
  }else if(code==31){
    vec2 u=point.xz;
    float row=floor(u.x/.146);
    vec2 cell=vec2(u.x/.146,u.y*.773+row*.541);
    vec2 w=fwidth(u)*vec2(6.849,.773);
    float j=max(joint(cell.x,.0052,w.x),joint(cell.y,.0008,w.y));
    float seed=hash12(floor(cell));
    vec3 z=textile(u.yx*vec2(.819,1.782)+vec2(.197,.439)*row,vec2(2,1));
    // Darker runners separate the food counter apron from the pale
    // maple at the windows and reconnect to the return by the booths.
    bool bar=abs(u.x-36.89)<5.044&&u.y> -20.844;
    bool aisle=u.x>19.668&&u.x<23.696&&u.y> -14.99;
    vec3 wood=bar||aisle?vec3(.506,.372,.248):vec3(.772,.635,.436);
    c=z*wood*(.901+.164*seed)*(1.-.281*j);
    height=(z.g-1.)*.000731-j*.000916;
    rough=.236;glaze=.065;
  }else if(code==28){
    c=sampleSpecimen(st/vec2(.748),vec2(3,1));
    height=.00239*(c.g-.612);
    rough=.25;glaze=.079;
  }else if(code==1||code==2||code==11||code==12||code==30||code==29){
    vec2 a=(code==2||code==30||code==11)?st.yx:st;
    if(code==29)a=vec2(fract(st.x/576.),(st.y-1536.)/512.)*vec2(1.44,.932);
    vec3 grain=textile(a*vec2(.71,1.42),vec2(0,0));
    vec3 b=textile(a*vec2(1.14,2.822)+.163,vec2(2,1));
    float wood=grain.g-1.;
    c*=grain*(.6+.398*b);
    if(point.x<8.67&&point.z>-.82&&point.y<2.04){
      c*=code==11?vec3(.982,.721,.657):vec3(.914,.907,.902);
    }
    height=wood*.00102;
    rough=.34;glaze=.036;
    if(code==11){
      float j=joint(a.y/.126,.0061,fwidth(a.y)/.126);
      height-=j*.00193;c*=1.-.24*j;
      rough=.565;glaze=.022;
    }
    if(code==12||code==30||code==29){
      c*=vec3(.956,.918,.902);
      rough=.197;glaze=.092;
    }
    if(code==29){
      vec4 mark=texture2D(paintings,st/2048.);
      float j=joint(a.y/.193,.0041,fwidth(a.y)/.193);
      c=mix(c,mark.rgb,mark.a)*(1.-.387*j);
      height-=(mark.a*.83+j)*.00108;
      rough+=.23*mark.a;
    }
  }else if(code==6||code==19||code==32||code==35||code==39||code==7){
    vec3 weave=textile(st*5.172,vec2(1,0));
    if(code==39)c=sampleSpecimen(st*1.023,vec2(0,1));
    if(code==35)c=stripe(st.x);
    if(code==19){
      vec3 nap=textile(st*1.143,vec2(1,0));
      c*=mix(vec3(1.),nap,.265)*vec3(.908,.737,.765);
    }
    if(code==7){
      weave=textile(st*vec2(2.36,2.17),vec2(1,1));
      rough=.417;glaze=.065;
    }
    c*=mix(vec3(1.),weave,code==19?.628:.847);
    height=(weave.b-1.)*.000823;
  }else{
    if(code==37)c=stein(st,c);
    if(code==17||code==8||code==37){
      rough=.169;glaze=.073;
    }else if(code==3||code==9||code==16||code==18||code==34){
      float v=sampleSpecimen(st*vec2(1.97,4.62),vec2(1,1)).r-.59;
      c*=1.+v*.766;
      rough=code==18?.391:code==34?.439:code==3?.236:.156;
      metal=code==34?.3:.817;
      glaze=code==34?.079:code==16?.138:.379;
      if(point.x>14.14&&point.z< -4.84&&(point.x<14.504||point.x>54.712||point.z< -25.28)){
        // The gallery mullions are anodised aluminium. They face the
        // room and should sit below the brightness of white sky.
        c*=vec3(.623,.652,.68);glaze*=.461;
      }
      height=v*.000251;
      // Two propped swing doors at the food line. The narrow rails
      // and the reflective safety panes occupy one inset on each leaf.
      if(code==3&&abs(abs(point.x-12.606)-1.48)<.051&&abs(n.x)>.987&&
         abs(point.z+.55)<.469&&abs(point.y-1.655)<.412){
        vec2 p=point.zy+vec2(.55,-1.655);
        vec2 inset=vec2(.468,.4105)-abs(p);
        float depth=min(inset.x,inset.y);
        float edge=1.-smoothstep(.038,.047,depth);
        float bevel=smoothstep(.018,.025,depth)*(1.-smoothstep(.024,.034,depth));
        vec2 cell=abs(fract(p/vec2(.282,.244))-.5);
        float lead=1.-smoothstep(.022,.046,min(cell.x,cell.y));
        float rail=max(edge,lead);
        float ribs=sin(p.x*438.)*(1.-smoothstep(.003,.016,fwidth(p.x)));
        c=mix(vec3(.267,.312,.282),vec3(.493,.353,.217),rail);
        c*=1.+bevel*.51+.056*ribs;
        height=(rail*.007+bevel*.0031)+ribs*.000073;
        glaze=mix(.207,.119,rail);
        metal=.212+.532*rail;rough=.183+.092*rail;
      }
      // Polished plated tube reads quite differently from the brushed
      // aluminium in the canopy, housings, long stems and chair bases.
      if(code==3&&point.y>.982&&point.y<1.921){
        bool bar=abs(point.x-36.89)<1.21&&abs(point.z+17.128)<.461;
        bool stift=abs(point.x+13.52)<.768&&abs(point.z-1.796)<.334;
        bool pass=abs(point.x-15.014)<.35&&abs(point.z-4.94)<.433;
        if(bar||stift||pass){
          metal=1.;glaze=.771;rough=.146;
          height*=.412;
        }
      }
    }
  }
  return Surface(c,height,rough,glaze,metal);
}
`;


const lighting=`
#ifndef INN_COMPACT
vec3 embossed(vec3 p,vec3 n,float height){
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 u=cross(dy,n),v=cross(n,dx);
  float det=dot(dx,u);
  vec3 slope=(u*dFdx(height)+v*dFdy(height))*sign(det);
  return normalize(n-slope/max(1e-8,abs(det)));
}

// Small light filaments and the bowed bank of casements are narrower
// than a coarsely filtered probe. Project their highlights onto the old
// polished floor and curved cork surfaces in room space.
vec3 glints(int code,vec3 p,vec3 d){
  if((code!=4&&code!=5&&code!=29)||p.x< -8.64||p.x>8.64||p.z< -9.84||p.z>14.21)return vec3(0.);
  float lamp=(3.243-p.y)/(d.y+1e-6);
  vec3 c=vec3(0.);
  if(lamp>0.&&lamp<14.){
    vec2 u=p.xz+d.xz*lamp;
    float x=clamp(floor(u.x/6.364+.5),-1.,1.)*6.364;
    float z=u.y<5.17?2.594:u.y<9.54?7.37:11.734;
    vec2 r=u-vec2(x,z);
    // Resolve the downward light of the diffusers and the softer
    // coloured shine of their outer shades as two concentric lobes.
    float width=(code==5?.189:.127)+lamp*(code==5?.025:.018);
    float t=length(r)/width;
    float inner=exp2(-1.72*t*t);
    float outer=exp2(-.89*(t-.934)*(t-.934));
    vec3 spot=inner*vec3(1.181,1.02,.885)+outer*vec3(.766,.434,.412);
    c+=spot*min(1.,6.5/(1.+.52*lamp));
  }
  if(d.z>-.115)return c;
  float aperture=1.;
  if(p.z>0.){
    vec3 a=p-d*p.z/d.z;
    float u=abs(a.x);
    vec2 A=vec2(u,max(a.y-1.29,0.))/vec2(3.39,2.26);
    vec2 B=vec2(u-6.36,max(a.y-1.21,0.))/vec2(1.71,1.84);
    aperture=1.-smoothstep(.72,1.22,min(dot(A,A),dot(B,B)));
  }
  // Intersection with the nine-window drum, in plan.
  vec2 q=p.xz-vec2(0.,-2.288);
  float D=max(dot(d.xz,d.xz),.001),b=dot(q,d.xz);
  float h=b*b-D*(dot(q,q)-7.8*7.8);
  vec3 hit=p+d*(sqrt(max(0.,h))-b)/D;
  if(h<=0.||hit.z> -6.3)return c;
  float sky=smoothstep(.354,.968,hit.y)*(1.-smoothstep(2.72,3.46,hit.y));
  float f=atan(hit.x,-hit.z-2.288)*4.5;
  float bar=1.-smoothstep(.218,.52,abs(fract(f+.5)-.5));
  c+=vec3(.536,.728,1.072)*sky*(.24+.76*bar)*aperture;
  return c;
}
#endif

vec3 emission(int code){
  vec3 c=tint.rgb;
  if(code==27){
    vec4 signFace=texture2D(paintings,st/2048.);
    return square(mix(c,signFace.rgb,signFace.a))*1.276;
  }
  if(code==24){
    // The translucent red cloth of the small drum shades.
    float rim=.5+.5*dot(normalize(axis),normalize(viewEye()-point));
    vec3 silk=textile(st*vec2(2.1,2.75),vec2(1,0));
    c=mix(vec3(1.,.658,.274),c,.914);
    return square(c)*(1.61+.626*rim)*mix(vec3(1.),silk,.457);
  }
  if(code==25&&point.y>2.4&&point.y<2.66&&point.x>35.5&&point.x<38.3){
    // Bone-white opal glass has a soft shaded shoulder and a white core.
    float rim=sat(abs(dot(normalize(axis),normalize(viewEye()-point))));
    float neck=smoothstep(2.541,2.631,point.y);
    return square(c)*(.527+.886*rim-.237*neck);
  }
  if(code==23&&st.y< -7.99){
    float edge=sat(-8.-st.y);
    float lens=1.-smoothstep(.321,.997,edge);
    return square(c)*(.895+.99*lens);
  }
  return square(c)*(code==23?4.1:2.49);
}

void main(){
  int code=int(tint.a*255.+.5);
  if(code>=23&&code<=27){
    gl_FragColor=vec4(film(emission(code)),1.);
    return;
  }
  vec3 n=normalize(axis);
  vec3 v=normalize(viewEye()-point);
  if(dot(n,v)<0.)n=-n;
  Surface mat=finish(code,tint.rgb,n);
  #ifndef INN_COMPACT
    n=embossed(point,n,mat.relief);
  #endif
  // RGB stores two diffuse bounces and direct lamp energy. The other
  // sheet stores solar visibility at each of the outdoor sun directions
  // and the amount of skylight admitted through the glass.
  vec3 ambient=square(texture2D(baked,chart).rgb)*6.5;
  vec3 daylight=square(texture2D(glazing,chart).rgb);
  float glass=sat(daylight.b*2.69);
  float solar=mix(daylight.r,daylight.g,late);
  vec3 sun=mix(vec3(4.83,4.506,3.87),vec3(4.933,3.289,1.767),late);
  vec3 white=mix(vec3(.896,1.015,1.216),vec3(.978,1.018,1.091),glass);
  white*=mix(vec3(1.),vec3(.794,.704,.58),glass*late);
  vec3 shade=white*ambient+solar*sun;
  float hearth=step(10.4,point.z)*(1.-smoothstep(.32,3.25,length(vec3(abs(point.x)-6.364,point.y-.484,point.z-15.42))));
  float moving=sin(7.612*seconds)+.612*sin(13.412*seconds+.65)+.432*sin(22.672*seconds);
  shade*=1.+hearth*moving*.1162;
  float old=(1.-smoothstep(8.33,9.51,abs(point.x)))*smoothstep(-2.251,.566,point.z);
  float pool=1.-smoothstep(-9.45,-8.69,point.x);
  float lounge=smoothstep(13.74,14.64,point.x)*(1.-smoothstep(-2.272,-.636,point.z));
  // The old room is dark even at mid-day. The long counter sees a
  // much cooler reflection of the Terrace through the glass opposite.
  float service=smoothstep(8.49,10.01,point.x)*smoothstep(-.65,1.21,point.z);
  float exposure=1.04-old*.238+pool*.221-lounge*.338+service*.397;
  shade*=mix(vec3(1.),vec3(1.241,1.143,1.095),pool*smoothstep(3.,7.33,point.z));
  float niche=smoothstep(11.41,15.,point.z)*smoothstep(3.67,5.72,abs(point.x))*(1.-smoothstep(7.71,8.68,abs(point.x)));
  // There is a pronounced pool of cool daylight on the inside faces
  // of the stage arches. Use the baked fraction of visible glass to
  // return some blue skylight in the deepest yellow ochre reveals.
  float bay=1.-smoothstep(8.63,9.236,abs(point.x));
  float apron=1.-smoothstep(.73,1.41,point.z);
  float reveal=1.-smoothstep(.804,.938,abs(point.z));
  float backlight=bay*apron*(1.-.412*late);
  // The casements already supply most of the light directly under
  // their sills. Preserve the feet and the shadows beneath each table.
  float windowBay=bay*(1.-smoothstep(-6.11,-.796,point.z));
  float varnish=code==4?1.:code==29?.764:.104;
  shade+=backlight*vec3(.791,1.062,1.479)*glass*(2.315-1.694*windowBay);
  shade*=1.-windowBay*(.073+.143*varnish);
  if(code==0&&reveal>0.&&point.y>1.079){
    float curve=(1.-smoothstep(.52,.92,abs(n.z)))*smoothstep(1.079,1.47,point.y);
    // Pale reflected light at the top of the reveal softens across
    // the cylinder. The adjoining vertical plaster remains in shade.
    float arc=curve*reveal*backlight*(.61+.392*max(0.,-n.y));
    shade+=vec3(.673,1.297,2.841)*arc*(.608+.956*glass);
  }
  if((code==0||code==5)&&point.y>2.95&&old>.1){
    // Warm light grazes the rib above each W capital. Both shoulders
    // reflect a tighter, brighter strip than the surrounding cork.
    vec2 r=vec2(abs(point.x)-4.064,point.z-(point.z<7.37?5.188:9.552));
    float edge=min(abs(r.x),abs(r.y));
    float bulb=exp2(-2.32*dot(r,r));
    float cap=smoothstep(2.987,3.378,point.y);
    float band=exp2(-56.*edge*edge);
    shade+=vec3(1.,.761,.512)*bulb*cap*(2.233+3.089*band);
  }
  shade*=exposure*(.978-.048*late)*(1.-niche*.369);
  vec3 base=square(mat.base)*mix(vec3(1.),mat.base,.136);
  vec3 color=base*max(shade,vec3(.011))*(1.-mat.metal*.471);
  float vDot=sat(dot(n,v));
  float grazing=pow(1.-vDot,4.1);
  if(mat.polish>.02||grazing>.28){
    vec3 ray=reflect(-v,n);
    float level=clamp(mat.rough*6.721+.302,1.,4.);
    vec3 env=reflection(point,ray,level);
    env*=mix(vec3(1.),vec3(1.,.847,.69),.562*late);
    float fresnel=mat.polish+grazing*(1.-mat.rough)*.317;
    float shadow=smoothstep(.075,1.46,luma(shade));
    vec3 sheen=env*fresnel*mix(vec3(1.),mat.base,mat.metal);
    if(mat.metal>.99){
      // A low diffuse fraction leaves dark stripes below the rail
      // between the bright window strips reflected by the chrome.
      color*=.212;
      sheen/=1.+.346*env;
    }
    #ifndef INN_COMPACT
      sheen+=glints(code,point,ray)*(code==5?.912:code==29?.184:.824);
    #endif
    color+=sheen*(.276+.724*shadow)*(1.-.567*windowBay*varnish);
  }
  color+=vec3(.012,.0021,0.)*hearth*(.5+.25*moving);
  vec3 print=film(color);
  float lum=luma(print);
  float contrast=.152+.278*old+.135*lounge;
  float fade=smoothstep(.09,.579,lum);
  print=mix(vec3(lum),print,1.-old*.068-lounge*.062);
  print*=1.-contrast*(1.-fade);
  gl_FragColor=vec4(print,1.);
}
`;

const windowSurface=`
void main(){
  vec3 n=normalize(axis);
  vec3 v=normalize(viewEye()-point);
  vec3 r=reflect(-v,n);
  float grazing=pow(1.-abs(dot(v,n)),4.);
  vec3 reflected=reflection(point,r,1.17);
  float dust=sampleSpecimen(st*vec2(.72,.53),vec2(1,0)).r;
  vec3 camera=viewEye();
  float hall=smoothstep(-5.1,4.,camera.z)*(1.-smoothstep(-1.32,1.14,point.z));
  float bloom=hall*smoothstep(4.,11.,length(camera-point));
  float alpha=min(.95,.109+.306*grazing+dust*.048+bloom*.635);
  vec3 c=film(reflected*1.31)+vec3(.038,.061,.086)*dust;
  c=mix(c,vec3(.906,.966,1.),bloom*.97);
  gl_FragColor=vec4(c,alpha);
}`;

export function roomMaterials(model,textures,compact,afternoon){
  const [w,h]=model.size;
  const uniforms={
    roomOrigin:{value:new T.Vector3(origin.x,floor,origin.z)},
    basis:{value:new T.Vector2(Math.cos(angle),Math.sin(angle))},
    chartScale:{value:new T.Vector2(1/w,1/h)},
    late:{value:afternoon?1:0},seconds:{value:0},
    baked:{value:textures.light},glazing:{value:textures.sun},probes:{value:textures.probes},
    specimens:{value:textures.tiles},paintings:{value:textures.prints}
  };
  const defines=compact?{INN_COMPACT:1}:{};
  const make=(name,body,transparent=false)=>new T.ShaderMaterial({
    name,uniforms,defines,vertexShader:vertex,fragmentShader:common+body,
    side:T.DoubleSide,transparent,depthWrite:!transparent,toneMapped:false,forceSinglePass:true
  });
  return {solid:make('Union interior',masonry+lighting),windows:make('Union glass',windowSurface,true),uniforms}
}
