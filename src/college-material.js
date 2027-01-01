import * as T from 'three';
import {origin,angle,floor} from './college-plan.js';
import {mat} from './college-frame.js';
import {hoursGLSL,hourUniforms} from './window-hours.js';

// The ceiling is full of long, bright troffers. They are just a couple
// of pixels in the diffuse reflection probes. Keep their true floor-plan
// locations for a second, sharper reflection on counters and glazing.
const width=1024,height=704,px=32/3;
function stripMap(model){
  const top=model.ceiling-.052;
  const data=new Uint8Array(width*height);
  for(const {finish,xyz} of model.pages){
    for(let i=0,k=0;i<finish.length;i+=4,k+=3){
      if(finish[i+3]!==mat.panel||xyz[k+1]<top)continue;
      const a=(xyz[k]+49)*px,b=(xyz[k+3]+49)*px;
      const c=(xyz[k+2]+1)*px,d=(xyz[k+8]+1)*px;
      for(let z=Math.floor(c);z<d;z++)for(let x=Math.floor(a);x<b;x++){
        const u=Math.min(x+1,b)-Math.max(x,a),v=Math.min(z+1,d)-Math.max(z,c);
        data[z*width+x]=Math.round(255*u*v)
      }
      i+=12;k+=9
    }
  }
  const texture=new T.DataTexture(data,width,height,T.RedFormat);
  texture.name='College Library · ceiling reflectors';
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture
}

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

const common=hoursGLSL+`
uniform vec3 roomOrigin;
uniform vec2 basis;
uniform float late;
uniform sampler2D specimens;
uniform sampler2D probes;
uniform sampler2D strips;
varying vec3 point;
varying vec3 axis;
varying vec2 st;
varying vec4 tint;
varying vec2 chart;
const float TAU=6.28318530718;
#ifdef HCW_UPPER
const float DROP=.402; // how much lower the ceiling is upstairs
#else
const float DROP=0.;
#endif
float sat(float x){return clamp(x,0.,1.);}
// The room's own tone in the afternoon. It goes with the daylight.
float lateDay(){return late*(1.-climate.y);}
float luma(vec3 v){return dot(v,vec3(.23,.71,.06));}
vec3 square(vec3 v){return v*v;}
vec3 insidePoint(vec3 p){
  return vec3(dot(p.xz,basis),p.y,dot(p.xz,vec2(-basis.y,basis.x)));
}
vec3 eye(){return insidePoint(cameraPosition-roomOrigin);}
vec3 displayRGB(vec3 v){
  const float knee=.628,range=1.-knee;
  v=max(vec3(0.),v);
  v=min(vec3(knee),v)+range*(1.-exp(min(vec3(0.),(knee-v)/range)));
  return max(12.92*min(v,.0031308),1.055*pow(v,vec3(.4166667))-.055);
}
vec3 swatch(vec2 u,vec2 k){
  const vec2 cell=vec2(.25,.5);
  vec2 f=(k+.0078125+fract(u)*.984375)*cell;
  return textureGrad(specimens,f,dFdx(u)*cell*.984375,dFdy(u)*cell*.984375).rgb-.59216;
}

// Box projection. Wall and ceiling highlights stay fixed in room space,
// even when the camera moves from one end of a reading room to the other.
vec3 reflected(vec3 p,vec3 r,float level,float gloss){
  float bottom=0.,top=3.181-DROP;
  vec2 grid=vec2(3,2);
  #ifdef HCW_UPPER
  grid=vec2(3,4);
  vec3 origin=vec3(-33.5,1.6,12.4);
  vec2 lo=vec2(-42.42,.39),hi=vec2(-19.65,51.66),cell=vec2(0.);
  if(p.z>23.&&abs(p.x)<15.){
    // The stairs reach from the first floor to the third.
    bottom=-4.16;top=7.06;
    lo=vec2(p.x<0.?-14.55:5.47,23.55);hi=lo+vec2(9.48,8.91);
    origin=vec3(p.x<0.?-9.95:10.35,.1,28.);cell=vec2(p.x<0.?1.:2.,3.);
  }else if(p.x>19.62){
    if(p.z<23.05){
      lo=vec2(19.62,4.51);hi=vec2(32.05,23.1);
      origin=vec3(27.4,1.6,10.2);cell=vec2(2.,2.);
    }else{
      lo=vec2(22.86,23.1);hi=vec2(41.58,41.04);
      origin=vec3(34.9,1.6,31.);cell.y=3.;
    }
  }else if(p.x> -14.04){
    lo=vec2(-14.04,16.7);hi=vec2(14.97,22.94);
    origin=vec3(.4,1.6,19.2);cell.y=2.;
    if(p.z<16.7){lo.y=.39;hi.y=16.7;origin=vec3(0.,1.6,5.);cell.x=1.;}
    if(p.x>14.97)hi.x=19.62;
  }else if(p.x> -24.25&&p.z>16.43){
    lo=vec2(-24.25,16.43);hi=vec2(-14.04,20.56);
    origin=vec3(-20.4,1.6,18.6);cell=vec2(2.,1.);
  }else if(p.x < -42.42){
    if(p.z<12.2){
      lo=vec2(-46.2,4.51);hi=vec2(-42.42,12.2);
      origin=vec3(-44.6,1.6,6.4);cell=vec2(1.);
    }else{
      lo=vec2(-46.2,23.35);hi=vec2(-42.42,40.52);
      origin=vec3(-44.6,1.6,31.9);cell.y=1.;
    }
  }else if(p.z>19.){
    hi.x=-24.25;
    if(p.z>34.){origin=vec3(-32.4,1.6,42.6);cell.x=2.;}
    else{origin=vec3(-33.5,1.6,26.1);cell.x=1.;}
  }
  #else
  vec3 origin=vec3(.183,1.594,20.30);
  vec2 lo=vec2(-14.04,9.64),hi=vec2(15.04,22.94),cell=vec2(0.);
  if(p.x>19.54){
    if(p.z<15.79){
      lo=vec2(19.62,.39);hi=vec2(41.58,15.79);
      origin=vec3(25.167,1.562,9.356);cell.x=2.;
    }else{
      lo=vec2(19.62,15.78);hi=vec2(41.58,41.04);
      origin=vec3(33.728,1.582,26.486);cell=vec2(2.,1.);
    }
  }else if(p.x < -19.56){
    if(p.z<16.47){
      lo=vec2(-33.21,.39);hi=vec2(-19.65,16.43);
      origin=vec3(-27.87,1.589,4.72);cell=vec2(1.);
    }else{
      lo=vec2(-46.72,16.43);hi=vec2(-24.25,62.46);
      origin=vec3(-32.33,1.581,25.313);cell.y=1.;
    }
  }else if(p.z<11.811){
    lo=vec2(-5.05,.39);hi=vec2(14.97,11.81);
    origin=vec3(.041,1.629,4.682);cell.x=1.;
  }else if(p.z>23.){
    lo=vec2(-4.75,17.54);hi=vec2(4.75,32.46);
  }
  #endif
  vec2 span=mix(p.xz-lo,hi-p.xz,step(vec2(0.),r.xz));
  vec2 xz=max(span,vec2(.045))/max(abs(r.xz),vec2(.00001));
  float walls=min(xz.x,xz.y);
  float t=(r.y<0.?p.y-bottom:top-p.y)/max(abs(r.y),.00001);
  vec3 d=normalize(p+r*max(.055,min(walls,t))-origin);
  vec2 face=vec2(.5)+vec2(atan(d.x,d.z),2.*asin(clamp(d.y,-1.,1.)))/TAU;
  vec2 safe=vec2(.012,.024);
  vec3 value=textureLod(probes,(cell+clamp(face,safe,1.-safe))/grid,level).rgb;
  value=hourReflection(square(value)*8.,r.y);
  #ifndef HCW_SMALL
    if(r.y>.105&&t<walls&&t<18.){
      vec2 uv=(p.xz+r.xz*t+vec2(49.,1.))/vec2(96.,66.);
      float lod=min(5.4,.43+log2(1.+t*gloss*.42));
      float strip=textureLod(strips,uv,lod).r;
      float sharp=2.31*strip*min(1.,(18.-t)*.162);
      value+=vec3(1.,.955,.887)*sharp;
    }
  #endif
  return value*mix(vec3(1.),vec3(.997,.909,.844),lateDay());
}
`;

const surfaces=`
uniform sampler2D prints;
uniform sampler2D bindings;
uniform sampler2D illumination;
uniform sampler2D sunlight;

float shaderNoise(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.1499,.0731));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z)-.5;
}
float edge(float x,float halfWidth,float width){
  return 1.-smoothstep(halfWidth-width,halfWidth+width,x);
}
float aaSpan(vec2 p){
  vec2 q=fwidth(p);
  return clamp(.55*max(q.x,q.y),.00045,.14);
}
vec2 toEdge(vec2 t){return .5-abs(fract(t)-.5);}
float nearEdge(vec2 t){return min(t.x,t.y);}
float lineCoverage(float span,float halfWidth){
  return min(1.,halfWidth/max(.0001,span));
}
vec3 signRGB(){
  const vec2 cap=vec2(.00312);
  vec2 u=clamp(dFdx(st),-cap,cap),v=clamp(dFdy(st),-cap,cap);
  return textureGrad(prints,st,u*.912,v*.912).rgb;
}

struct Surface{
  vec3 color;
  float bump;
  float rough;
  float shine;
  float metal;
};

Surface coatAt(int k,vec3 rgb,vec3 p,vec3 n){
  float bump=0.,rough=.736,shine=.012,metal=0.;
  vec2 uv=st;
  if(k==6){
    // Eight by sixteen inch masonry. The lighter joints stack around
    // the windows and continue at the same elevation into the lobby.
    if(abs(n.y)<.73)uv=vec2(dot(p.xz,vec2(n.z,-n.x)),p.y);
    #ifdef HCW_UPPER
    // Upstairs the courses are four inches high and shift by a third.
    vec2 size=vec2(.3048,.1016);
    vec2 t=uv/size;
    t.x+=mod(floor(t.y),3.)/3.;
    #else
    vec2 size=vec2(.4064,.2032);
    vec2 t=uv/size;
    t.x+=.5*mod(floor(t.y),2.);
    #endif
    float aa=aaSpan(uv);
    vec3 sand=swatch(uv*1.841,vec2(1,0));
    #ifdef HCW_UPPER
    sand=.46*sand+.62*swatch(uv*2.73+.37,vec2(3,0));
    #endif
    float id=shaderNoise(floor(t));
    float d=nearEdge(toEdge(t)*size);
    float seam=edge(d,.0041,.00191+aa)*lineCoverage(aa,.0041);
    float rim=edge(d,.0079,.00264+aa)*lineCoverage(aa,.006);
    #ifndef HCW_UPPER
    // These blocks are pale. From a few steps away the dark rim would
    // cancel the light joint and leave a plain wall.
    float away=smoothstep(.0008,.0026,aa);
    seam=mix(seam,edge(d,.0041,.00191+aa)*lineCoverage(aa,.0095),away);
    rim*=1.-away;
    #endif
    rgb*=1.009+.054*id+.61*sand;
    rgb*=1.-.109*rim;
    rgb=mix(rgb,vec3(.88,.835,.742)*(1.+.219*sand),.74*seam);
    bump=.0013*sand.g-.0026*(.56*seam+.44*rim);
    rough=.907;
  }else if(k==5||k==28){
    // The centre floor switches direction at every pair of quarry
    // tiles. A terracotta apron meets muted stone at the café.
    bool brick=k==5;
    vec2 t=p.xz/.3048;
    vec2 id=floor(t);
    vec2 turn=mod(id.x+id.y,2.)<.5?vec2(2.,1.):vec2(1.,2.);
    if(!brick)turn=vec2(1.);
    float d=nearEdge(toEdge(t*turn)*(.3048/turn));
    float aa=aaSpan(p.xz),w=brick?.0023:.00123;
    float joint=edge(d,w,.0011+aa)*lineCoverage(aa,brick?.0041:.0034);
    float rim=edge(d,w+.00188,.0016+aa)*lineCoverage(aa,w+.0018);
    float index=shaderNoise(id*2.+floor(fract(t)*turn));
    vec3 scuff=swatch(p.xz*vec2(.687,.52),vec2(1,0));
    if(brick){
      rgb*=vec3(1.037,1.007,.969)+.094*index;
    }else{
      vec3 tile=mix(vec3(.635,.478,.411),vec3(.53,.546,.496),step(84.,id.x));
      float rim=min(abs(id.x-83.),abs(id.y-49.));
      rgb=mix(rgb,mix(vec3(.456,.478,.417),tile,step(1.,rim)),.782);
      rgb*=1.+.092*index+.492*scuff;
    }
    rgb*=1.+.216*scuff-.116*rim;
    rgb=mix(rgb,vec3(.411,.391,.358),joint*.821);
    bump=.00023*scuff.g-.00154*rim;
    rough=(brick?.467:.396)+scuff.g*.321;
    shine=(brick?.042:.047)*(1.-joint*.929);
  }else if(k==4){
    vec3 pile=swatch(p.xz*2.86,vec2(2,0));
    vec3 coarse=swatch(p.xz*.361,vec2(1,0));
    vec2 band=toEdge(p.xz/.6096);
    float join=edge(nearEdge(band),.0028,aaSpan(p.xz))*lineCoverage(aaSpan(p.xz),.003);
    rgb*=1.02+.118*coarse+1.169*pile-.131*join;
    rgb+=vec3(.047,.041,.009)*smoothstep(.14,.283,pile.g);
    #ifndef HCW_UPPER
    if(p.x>5.29&&p.x<15.03&&p.z<11.8){
      float stripe=fract((p.z+.041)*1.13);
      float weave=smoothstep(.403,.419,stripe)*(1.-smoothstep(.71,.72,stripe));
      rgb=mix(rgb,vec3(.466,.514,.447)+.51*pile,weave*.507);
    }
    #endif
    bump=pile.g*.001132;
    rough=.972;shine=.005;
  }else if(k==11){
    vec2 u=p.xz;
    float d=nearEdge(toEdge(u/.6096)*.6096);
    float aa=aaSpan(u);
    float channel=edge(d,.0081,aa+.0011)*lineCoverage(aa,.011);
    float groove=edge(d,.0033,aa+.0012)*lineCoverage(aa,.0033);
    vec3 pores=swatch(u*1.733,vec2(1,0));
    float tile=shaderNoise(floor(u/.6096));
    rgb*=1.071+.039*tile+.224*pores-.161*channel+.111*groove;
    rgb*=1.-.16*step(pores.r,-.224);
    bump=-.0012*channel+.00086*pores.r;
    rough=.924;shine=.006;
  }else if(k==15){
    // Each jacket has a curved shoulder. At several metres, fade the
    // small lettering to its own average, without sampling adjacent books.
    vec2 du=dFdx(st),dv=dFdy(st);
    float span=max(length(du),length(dv))*2048.;
    vec2 stepMax=vec2(.00327);
    vec3 jacket=textureGrad(bindings,st,clamp(du,-stepMax,stepMax),
                             clamp(dv,-stepMax,stepMax)).rgb;
    vec2 local=fract(st*vec2(32.,8.));
    float curve=(local.x-.5)*2.27;
    vec3 aged=jacket*(.95+.064*rgb);
    rgb=mix(aged,mix(aged,rgb,.63),smoothstep(8.,36.,span));
    rgb*=.862+.138*smoothstep(0.,.086,local.y);
    bump=.00223*(1.-curve*curve);
    rough=.447+.251*smoothstep(.757,.801,local.y);
    shine=.024;
  }else if(k==14){
    rgb=signRGB();
    shine=.019;rough=.531;
  }else if(k==1||k==2||k==37){
    if(k==2)uv=uv.yx;
    bool booth=k==1&&rgb.r>rgb.g*1.674;
    vec2 cut=booth?vec2(0,1):vec2(0,0);
    vec3 tone=swatch(uv*vec2(.821,2.366),cut);
    rgb*=1.+tone*(booth?.441:k==37?.886:1.101);
    if(booth)rgb*=vec3(1.083,.982,.883);
    bump=tone.r*.000612;
    rough=(k==37?.343:.448)+tone.g*.25;
    shine=k==37?.052:booth?.049:.038;
  }else if(k==12||k==16){
    vec3 stone=swatch(uv*(k==12?2.019:1.381),vec2(3,0));
    rgb*=1.+(k==12?.987:.431)*stone;
    bump=stone.g*.000274;
    shine=.054;
    rough=.344+stone.g*.12;
  }else if(k==9||k==19){
    vec3 brush=swatch(uv*vec2(1.36,3.33),vec2(1,1));
    rgb*=1.+.769*brush;
    bump=brush.r*.000583;
    rough=(k==9?.297:.456)+.83*brush.b;
    metal=k==9?.826:.304;
    shine=k==9?.383:.082;
    if(k==19&&abs(n.y)<.04){
      float d=toEdge(vec2(p.y/.0508)).x;
      rgb*=1.-.238*edge(d,.06,fwidth(p.y)*18.)*lineCoverage(fwidth(p.y),.004);
    }
  }else if(k==20||k==29||k==3||k==13){
    vec3 yarn=swatch(uv*2.57,vec2(2,0));
    if(k==20){
      // Two interlocking paisley curls repeat across the dark backrest.
      vec3 printInk=swatch(uv*vec2(1.643,1.734),vec2(3,1));
      rgb=vec3(.127,.242,.316)+printInk*vec3(.872,1.07,.827)+yarn*.159;
    }else{
      rgb*=1.+.826*yarn;
      if(k==29&&rgb.r>rgb.g*1.283&&abs(n.y)<.4){
        vec2 t=vec2(p.z,p.y);
        float u=t.x*21.;
        vec2 wave=t.y*11.7+.398*sin(vec2(u,-u)+vec2(.24,.04));
        float d=nearEdge(toEdge(wave));
        float a=aaSpan(wave);
        rgb*=1.-.292*edge(d,.047,.013+a)*lineCoverage(a,.078);
        rgb+=vec3(.089,.053,.021)*edge(d,.018,.009+a)*lineCoverage(a,.047);
      }
    }
    rough=.962;shine=.011;
    bump=yarn.g*.00112;
  }else if(k==7){
    vec3 hide=swatch(uv*3.711,vec2(2,1));
    rgb*=1.+hide*.51;
    bump=hide.g*.000876;
    shine=.041;rough=.449+hide.b;
  }else if(k==8||k==30||k==35){
    float stepSize=k==30?.0032:k==35?.018:.012;
    float t=uv.x/stepSize;
    float ridge=(1.-smoothstep(.12,.265,abs(fract(t)-.5)))*
                 (1.-smoothstep(.184,.79,fwidth(t)));
    rgb*=1.-ridge*(k==35?.443:.173);
    bump=-ridge*.0007;
    rough=k==35?.366:.881;
    shine=k==35?.087:.013;
  }else if(k==38){
    // Slots and small recessed fasteners in the till's moulded back.
    vec2 panel=vec2(.413,.308);
    vec2 delta=abs(st-.5)*panel;
    float aa=aaSpan(delta);
    float detail=1.-smoothstep(.0018,.008,aa);
    float bay=edge(abs(delta.x-.101),.037,aa)*edge(abs(st.y-.64)*panel.y,.036,aa);
    float bevel=toEdge(st*panel/.006).y*.006;
    float slot=bay*edge(bevel,.0013,aa)*detail;
    float rim=bay*edge(abs(bevel-.0017),.00056,aa)*detail;
    float screw=length(delta-vec2(.192,.138));
    float head=edge(screw,.0038,.0005+aa)*detail;
    float hole=edge(screw,.0015,.0004+aa)*detail;
    rgb*=1.-slot*.719+rim*.314-.389*head-.143*hole;
    rgb*=1.+.151*swatch(st*1.477,vec2(2,1));
    bump=.0011*rim-.0022*slot-.0015*head;
    shine=.026*(1.-slot);rough=.592;
  }else if(k==40){
    // Embossed cup sleeve and a pale circular stamp centred on the seam.
    vec2 q=st-vec2(.11938,.03372);
    vec2 w=abs(fract(vec2(q.x+q.y,q.x-q.y)*107.1)-.5);
    float aa=aaSpan(q);
    float rib=edge(min(w.x,w.y)*.00934,.000713,.00032+aa);
    rib*=1.-smoothstep(.0018,.0064,aa);
    float seal=edge(length(q),.0173,aa+.00072);
    vec2 book=vec2(abs(q.x)-.00527,q.y-.0018+.0011*cos(q.x*266.));
    float mark=edge(abs(book.x),.00472,aa+.00041)*edge(abs(book.y),.00581,aa+.00041);
    vec3 kraft=mix(rgb*vec3(1.017,1.122,1.213),vec3(.939,.884,.766),seal*.864);
    rgb=kraft*(.999-.124*rib-.241*mark)+.183*swatch(st*4.774,vec2(2,0));
    bump=-.00051*rib+.00019*mark;
    rough=.856;shine=.012;
  }else if(k==41){
    // A satin enamel skim over painted round concrete supports.
    vec3 roller=swatch(st*1.812,vec2(1,0));
    rgb*=1.+.163*roller;
    bump=.00047*roller.g;
    shine=.024;rough=.606;
  }else if(k==17||k==31||k==10){
    rough=k==10?.537:.253;shine=k==10?.027:.061;
  }else if(k==39){
    shine=.016;rough=.63;
    rgb*=1.+.288*swatch(st*2.18,vec2(2,1));
  }else if(k==32){
    rgb*=1.+.377*swatch(uv*4.86,vec2(1,1));
  }
  #ifdef HCW_UPPER
  else if(k==42){
    // Carpet planks of a quarter by one metre, laid east to west. Worn
    // streaks run along them and pale teal fades in on some. One dark
    // teal band crosses the room.
    const vec2 size=vec2(1.,.25);
    vec2 t=p.xz/size;
    t.x+=.5*mod(floor(t.y),2.);
    vec2 id=floor(t),f=fract(t);
    float a=shaderNoise(id),b=shaderNoise(id+17.3),aa=aaSpan(p.xz);
    float broad=swatch(vec2(p.x*.12+a*7.,p.z*.137+b*3.),vec2(1,1)).r;
    float fine=swatch(vec2(p.x*.43-b*5.,p.z*.83+a),vec2(1,1)).r;
    vec3 pile=swatch(p.xz*2.86,vec2(2,0));
    broad+=.3*fine+.24*pile.r;
    float soft=min(.11,.02+5.*aa);
    float worn=smoothstep(-soft,soft,broad+.09*a);
    rgb=mix(mix(vec3(.652,.64,.63),vec3(.672,.673,.685),b+.5),vec3(.525,.508,.515),worn);
    float along=a<0.?f.x:1.-f.x;
    float teal=smoothstep(-soft,soft,mix(-.16,.03,along)-broad)*step(.03,b);
    rgb=mix(rgb,vec3(.55,.675,.71),.82*teal);
    rgb=mix(rgb,mix(vec3(.30,.44,.49),vec3(.22,.35,.40),worn),step(abs(p.z-45.),.99)*step(-.36,b));
    rgb*=1.01+.6*fine+.95*pile;
    rgb*=1.-.1*edge(nearEdge(toEdge(t)*size),.0016,aa)*lineCoverage(aa,.0016);
    bump=pile.g*.00112;rough=.972;shine=.005;
  }else if(k==43){
    // Chair back: one moulding, round holes above a plain lower band.
    // The backs at the tall carrels are higher and solid to the middle.
    // The holes close up at a distance, where they would only shimmer.
    float tall=step(1.5,st.x);
    vec2 s=st-vec2(2.*tall,0.),size=mix(vec2(.47,.4),vec2(.45,.545),tall);
    vec2 u=(s-.5)*size,q=u/vec2(.0196,.017);
    float aa=max(fwidth(q.x),fwidth(q.y)),far=smoothstep(.34,.72,aa),low=mix(.2,.47,tall);
    #ifdef HCW_PIERCED
    vec2 rim=abs(u)-.5*size+.045;
    float frame=length(max(rim,0.))-.045;
    if(frame>0.)discard;
    q.x+=.5*mod(floor(q.y),2.);
    if(s.y>low&&frame<-.016&&length((fract(q)-.5)*vec2(1.,.87))<.315*(1.-far))discard;
    #endif
    rgb*=1.+.22*far*step(low,s.y);
    rough=.58;shine=.02;
  }else if(k==44){
    // Plain triangles in five muted colours, drawn for the game. The
    // fabric in the library has a pattern of its own.
    const float side=.098;
    vec2 q=uv/vec2(side,side*.866);
    q.x+=.5*q.y;
    vec2 id=floor(q),f=fract(q);
    float over=step(1.,f.x+f.y);
    f=mix(f,1.-f.yx,over);
    float n=shaderNoise(id+over*7.1)+.5;
    vec3 c=n<.17?vec3(.69,.36,.24):n<.33?vec3(.86,.62,.52):n<.49?vec3(.53,.69,.75):
      n<.62?vec3(.23,.42,.45):n<.75?vec3(.53,.52,.33):vec3(.86,.82,.74);
    vec2 span=fwidth(q);
    float aa=max(span.x,span.y);
    c=mix(c,vec3(.93,.9,.84),edge(min(min(f.x,f.y),1.-f.x-f.y),.025,.012+.55*aa)*lineCoverage(aa,.05));
    c=mix(c,vec3(.655,.597,.53),smoothstep(.35,.95,aa));
    rgb=c*(1.+.6*swatch(uv*2.57,vec2(2,0)));rough=.95;shine=.01;
  }
  #endif
  return Surface(max(rgb,vec3(.015)),bump,rough,shine,metal);
}
`;

const light=`
uniform int handCount,cupCount;
uniform vec4 cupBase[4];
uniform vec4 handBase[8],handAxis[8];
float hands(vec3 p){
  float occlusion=0.;
  for(int i=0;i<8;i++){
    if(i>=handCount)break;
    vec3 r=p-handBase[i].xyz;
    if(abs(r.y)>.0032||dot(r.xz,r.xz)>.222)continue;
    vec2 along=handAxis[i].xy;
    vec2 u=vec2(dot(r.xz,along),dot(r.xz,vec2(along.y,-along.x)));
    vec2 shell=(u-vec2(.067,0.))/(vec2(.124,.079)+handAxis[i].z);
    u.x-=clamp(u.x,.038,.126);
    u/=vec2(.046,.042)+.815*handAxis[i].z;
    float press=exp(-dot(u,u)*.945)/(1.+23.*handAxis[i].z);
    float palm=exp(-dot(shell,shell)*.631);
    occlusion=max(occlusion,handBase[i].w*(.481*press+.219*palm));
  }
  for(int i=0;i<4;i++){
    if(i>=cupCount)break;
    vec3 a=p-cupBase[i].xyz;
    float r=dot(a.xz,a.xz);
    if(abs(a.y)>.007||r>.036)continue;
    float base=1.-smoothstep(.000858,.00261,r);
    float penumbra=exp(-r*201.);
    occlusion=max(occlusion,cupBase[i].w*(.483*base+.276*penumbra));
  }
  return 1.-occlusion;
}
// Transform the small changes in measured height rather than a normal
// texture. This keeps the relief stable on rotated wall and table panels.
vec3 raised(vec3 p,vec3 n,float amplitude){
  vec3 u=dFdx(p),v=dFdy(p);
  vec3 a=cross(v,n),b=cross(n,u);
  float det=dot(u,a);
  vec3 slope=(a*dFdx(amplitude)+b*dFdy(amplitude))*sign(det);
  slope/=max(1.e-9,abs(det));
  return normalize(n-slope/max(1.,length(slope)*3.4));
}
vec3 printedLight(int k){
  vec3 c=tint.rgb;
  if(k>=25){
    c=signRGB();
    if(k==25)return square(c)*1.26+vec3(.014,.017,.022);
    return square(c)*(k==26?1.14:.934);
  }
  if(k==23)return square(c)*1.81;
  if(point.y>3.17-DROP){
    vec2 span=st*vec2(462.,241.);
    vec2 smoothness=fwidth(span);
    float diffuser=.5*sin(span.x)*(1.-smoothstep(.13,1.8,smoothness.x))+
      .5*cos(span.y)*(1.-smoothstep(.13,1.8,smoothness.y));
    // Adjacent fluorescent diffusers have a narrow metal join every
    // two ceiling tiles. Integrate its width as the camera backs away.
    float d=toEdge(point.zz/1.2192).x*1.2192;
    float spread=.0007+fwidth(point.z)*.57;
    float join=edge(d,.0071,spread)*lineCoverage(spread,.0071);
    float lamp=shaderNoise(floor(point.xz/vec2(.6096,1.2192)));
    return square(c)*(1.744+.108*lamp+.104*diffuser)*(1.-.699*join);
  }
  return square(c)*2.652;
}
void main(){
  int k=int(tint.a*255.+.5);
  if(k>=23&&k<=27){
    gl_FragColor=vec4(displayRGB(printedLight(k)),1.);
    return;
  }
  vec3 v=normalize(eye()-point),n=normalize(axis);
  if(dot(n,v)<0.)n=-n;
  Surface finish=coatAt(k,tint.rgb,point,n);
  #ifndef HCW_SMALL
    n=raised(point,n,finish.bump);
  #endif
  vec3 daylight=square(texture2D(sunlight,chart).rgb);
  float direct=dot(daylight.rg,hourPatches());
  float clear=sat(daylight.b*2.42)*(1.-climate.y);
  vec3 sun=mix(vec3(5.48,5.17,4.42),vec3(5.04,3.61,2.04),late);
  vec3 ambient=hourAmbient(square(texture2D(illumination,chart).rgb)*6.5,daylight.b);
  vec3 white=mix(vec3(.955,1.008,1.099),vec3(.974,1.019,1.044),clear);
  white*=mix(vec3(1.),vec3(.867,.755,.643),clear*late);
  vec3 irradiance=ambient*white+direct*sun;
  float exposure=.925-.075*lateDay();
  irradiance*=exposure;
  // The broad backscatter at the edges of a recessed fluorescent
  // fitting is smaller than a cell in the diffuse atlas. Recover it
  // on the acoustic tiles and the pale folded lip of each luminaire.
  if(k==11){
    float v=luma(irradiance);
    irradiance=mix(irradiance,vec3(v),.514)+vec3(.114,.134,.149)*
      (1.-.713*smoothstep(.42,.911,v));
    #ifndef HCW_SMALL
      float glow=textureLod(strips,(point.xz+vec2(49.,1.))/vec2(96.,66.),1.681).r;
      irradiance+=glow*vec3(.342,.333,.324);
    #endif
  }else if(k==0&&point.y>3.171-DROP){
    irradiance=mix(irradiance,vec3(.79,.768,.719),.467);
  }

  vec3 base=square(finish.color)*mix(vec3(1.),finish.color,.143);
  vec3 result=base*max(irradiance,vec3(.014))*(1.-finish.metal*.517);
  float cosA=sat(dot(v,n));
  float grazing=pow(1.-cosA,4.);
  if(finish.shine>.015||grazing>.21){
    vec3 r=reflect(-v,n);
    float rough=clamp(finish.rough,.123,.941);
    float lod=clamp(.442+rough*6.93,1.01,4.18);
    vec3 lightbox=reflected(point,r,lod,rough);
    float weight=finish.shine+grazing*(1.-rough)*.357;
    vec3 f=mix(vec3(1.),finish.color,finish.metal);
    float vis=smoothstep(.028,1.23,luma(irradiance));
    result+=f*weight*lightbox*(.264+.736*vis);
    if(direct>.0065){
      vec3 sunRay=insidePoint(sundir);
      float shine=pow(max(0.,dot(r,sunRay)),15.+211.*(1.-rough));
      result+=sun*f*direct*weight*shine;
    }
  }
  if(k==3||k==20||k==29){
    result+=mix(finish.color,vec3(1.),.224)*sqrt(1.-cosA)*.026*min(irradiance,vec3(1.));
  }
  if((handCount>0||cupCount>0)&&(k==12||k==16||k==37)&&point.y>.71&&point.y<1.103&&n.y>.89){
    result*=hands(point);
  }
  gl_FragColor=vec4(displayRGB(result),1.);
}
`;

const glass=`
#ifdef HCW_UPPER
uniform sampler2D illumination;
uniform sampler2D sunlight;
uniform sampler2D letters;
// Lettering, blinds and frosted glass let a part of the view through.
// Each has its own baked light, like the walls behind them.
vec4 sheer(int k,vec3 n,vec3 v){
  vec3 day=square(texture2D(sunlight,chart).rgb);
  vec3 light=hourAmbient(square(texture2D(illumination,chart).rgb)*6.5,day.b);
  light*=mix(vec3(.955,1.008,1.099),vec3(.974,1.019,1.044),sat(day.b*2.42)*(1.-climate.y));
  light+=dot(day.rg,hourPatches())*mix(vec3(5.48,5.17,4.42),vec3(5.04,3.61,2.04),late);
  vec3 c=square(tint.rgb)*max(light,vec3(.014))*(.925-.075*lateDay());
  if(k==46)return vec4(displayRGB(c*1.4),texture2D(letters,st,-.6).r);
  if(k==47){
    // Reeded glass: upright ribs over a pale, blurred room.
    float rib=.5+.5*cos(st.x*TAU/.0127),near=1.-smoothstep(.2,.7,fwidth(st.x/.0127));
    vec3 room=reflected(point,normalize(reflect(-v,n)+vec3(0.,.001,0.)),4.,.8);
    return vec4(displayRGB(c*.62+.12*room)*(1.-.13*near*rib),.8+.1*near*rib);
  }
  // Slats cover more of the glass the more steeply one looks at them.
  const float pitch=.0215;
  float cover=clamp(.13+.98*abs(v.y)/max(.05,abs(dot(v,n))),0.,1.);
  float x=point.y/pitch,aa=fwidth(x);
  float slat=1.-smoothstep(.5*cover-aa,.5*cover+aa,abs(fract(x)-.5));
  return vec4(displayRGB(c*(1.08-.24*cover)),mix(slat,cover,smoothstep(.25,.6,aa)));
}
#endif
void main(){
  vec3 n=normalize(axis),v=normalize(eye()-point);
  #ifdef HCW_UPPER
  int k=int(tint.a*255.+.5);
  if(k>=45){
    gl_FragColor=sheer(k,n,v);
    return;
  }
  #endif
  bool outer=int(tint.a*255.+.5)==21;
  float fresnel=pow(1.-sat(abs(dot(n,v))),4.);
  vec3 dirt=swatch(st*vec2(.771,.429),vec2(1,0));
  vec3 r=reflect(-v,n);
  vec3 bounce=reflected(point,r,1.041,.081);
  vec3 film=displayRGB(bounce*1.183)+vec3(.024,.047,.054)+.119*dirt;
  float alpha=(outer?.082:.096)+.364*fresnel+.058*dirt.g;
  alpha+=.047*smoothstep(.77,3.2,luma(bounce));
  film=clamp(film,vec3(0.),vec3(1.));
  if(outer){
    // After dark a window is a mirror. What is bright inside covers the view.
    // The glass is gray itself, so colors fade in it.
    vec3 mirror=displayRGB(mix(vec3(luma(bounce)),bounce,.35)*(.075+.7*fresnel));
    float cover=clamp(luma(mirror),.16,.92);
    film=mix(film,min(mirror/cover,vec3(1.)),climate.y);
    alpha=mix(alpha,cover,climate.y);
  }
  gl_FragColor=vec4(film,alpha);
}
`;

export function collegeMaterials(model,maps,compact,afternoon,outdoors){
  const [w,h]=model.size;
  const strips=compact?null:stripMap(model);
  const uniforms={
    roomOrigin:{value:new T.Vector3(origin.x,model.datum,origin.z)},
    basis:{value:new T.Vector2(Math.cos(angle),Math.sin(angle))},
    chartScale:{value:new T.Vector2(1/w,1/h)},
    late:{value:afternoon?1:0},seconds:{value:0},
    illumination:{value:maps.light},sunlight:{value:maps.sun},probes:{value:maps.probes},
    specimens:{value:maps.matter},prints:{value:maps.prints},bindings:{value:maps.volumes},
    strips:{value:strips},...hourUniforms(outdoors)
  };
  const defines=compact?{HCW_SMALL:1}:{},second=model.datum!==floor;
  if(second){defines.HCW_UPPER=1;uniforms.letters={value:maps.letters}}
  const make=(name,body,transparent=false,extra)=>new T.ShaderMaterial({
    name,uniforms,defines:{...defines,...extra},vertexShader:vertex,fragmentShader:common+body,
    side:T.DoubleSide,transparent,depthWrite:!transparent,toneMapped:false,forceSinglePass:true
  });
  return {
    solid:make('College Library · interior finishes',surfaces+light),
    // Only the chair backs discard pixels. Everything else keeps the
    // early depth test.
    pierced:second&&make('College Library · chair backs',surfaces+light,false,{HCW_PIERCED:1}),
    glass:make('College Library · glazing',glass,true),uniforms,strips
  }
}
