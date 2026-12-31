import {common,relief} from './light.js';

// Render a visitor's accessories, including the bicycle, in one draw.
// The procedural fallback also blends adjacent knee and elbow segments.
export const skinVertex=`
attribute float joint;
attribute vec3 tint;
attribute float tile;
uniform mat4 pose[17];
uniform vec2 expression;
uniform vec4 focus,anchors,motion;
uniform vec3 sun;
varying vec3 vP,vN,vColor,vLocal,vActor,vSun;
varying vec2 vUv;
varying float vTile,vBone;
void main(){
  int j=int(joint+.5);
  mat4 t=pose[j];
  vec3 p=position;
  vSun=vec3(0.);
  if(j==2)vSun=normalize(transpose(mat3(modelMatrix)*mat3(t))*sun);
  if(j==1){
    // A breath changes the fabric over the ribs, leaving the hem in place.
    float rise=motion.y*smoothstep(.117,.407,p.y);
    p.y+=.0034*rise;
    p.x*=1.+.008*rise;
    p.z+=.0049*rise*smoothstep(-.063,.122,p.z);
    if(t[3].y>.72&&t[1].z<.38){
      // The advancing thigh picks up the coat hem. The bottom of the
      // pack follows the shoulders with a slight lateral swing.
      float lift=max(0.,p.x*(pose[8][1].z-pose[3][1].z));
      lift*=smoothstep(.035,.092,p.z)*(1.-smoothstep(.003,.142,p.y));
      p.yz+=vec2(.081,.11)*lift;
      p.x+=.078*t[0].z*smoothstep(.146,.24,-p.z)*(1.-smoothstep(.155,.49,p.y));
    }
  }
  if(j==2&&p.z>.056){
    float id=floor(-tile+.5);
    if(id==13.||id==18.){
      // The lids close along their own sloping line, retaining the tear
      // duct and the eye's outer corner throughout a blink.
      p.y-=(uv.y*.00582+.00156)*expression.x;
      p.z-=.0019*expression.x;
    }
    if(id==16.)p.y+=(.0014*focus.z+.0012*motion.z*sign(p.x))*(1.-uv.x)+.0012*expression.y;
    if(id==19.)p.y+=.00093*motion.z*sign(p.x)*(1.-smoothstep(.004,.018,abs(p.y-anchors.w-.017)));
    if(id==19.||id==17.){
      float lips=(1.-smoothstep(.022,.037,abs(p.x)))*(1.-smoothstep(.007,.019,abs(p.y-anchors.z)));
      float cheek=(1.-smoothstep(.028,.064,abs(p.x)))*(1.-smoothstep(.006,.022,abs(p.y-.084)));
      p.y+=lips*expression.y*(.00481*smoothstep(.003,.025,abs(p.x))-.0005);
      p.x+=p.x*lips*expression.y*.063;
      p.y+=.0013*expression.y*cheek;
      float jaw=id==17.?1.-smoothstep(.38,.61,uv.y):1.-smoothstep(anchors.z-.007,anchors.z+.005,p.y);
      p.y-=.00312*focus.z*jaw*(1.-smoothstep(.006,.047,abs(p.x)));
    }
  }
  vec4 local=t*vec4(p,1.);
  vec3 normalInRig=mat3(t)*normal;
  if(j==2&&tile==-6.&&p.y<.046){
    // The roots turn with the head. Long ends drape over the collar.
    float weight=.57*(1.-smoothstep(-.167,.046,p.y));
    local.xyz=mix(local.xyz,t[3].xyz+mat3(pose[1])*p,weight);
    normalInRig=mix(normalInRig,mat3(pose[1])*normal,weight);
  }
  if(j>=3&&j<=12&&j!=5&&j!=10){
    if(j==6||j==11){
      // The top of the sleeve meets the shoulder seam. Blend it into
      // the torso to avoid a separate ball on either side of the neck.
      float shoulder=1.-smoothstep(-.084,.068,p.y);
      local.xyz+=pose[1][0].xyz*shoulder*(j==6?.049:-.049);
      local.xyz+=pose[1][1].xyz*.008*shoulder;
      normalInRig=mix(normalInRig,pose[1][1].xyz,.343*shoulder);
    }
    bool knee=j==3||j==4||j==8||j==9;
    bool upper=j==3||j==6||j==8||j==11;
    float len=knee?.459:.31;
    float u=position.y-(upper?len:0.);
    float width=knee?.073:.066;
    if(abs(u)<width){
      mat4 a=pose[upper?j:j-1],b=pose[upper?j+1:j];
      float weight=smoothstep(-width,width,u);
      local=mix(a*vec4(position.x,u+len,position.z,1.),b*vec4(position.x,u,position.z,1.),weight);
      normalInRig=mix(mat3(a)*normal,mat3(b)*normal,weight);
    }
    if((j==3||j==8)&&position.y<.16&&pose[1][3].y>.7){
      vec3 hip=local.xyz-pose[1][3].xyz;
      float k=length(hip.xz/vec2(.165,.114));
      float cover=1.-smoothstep(.038,.132,-hip.y);
      local.xz-=hip.xz*cover*max(0.,1.-1./max(.001,k));
    }
  }
  vActor=local.xyz-pose[1][3].xyz;
  vP=(modelMatrix*local).xyz;vN=mat3(modelMatrix)*normalInRig;
  vColor=tint;vTile=tile;vUv=uv;vLocal=position;vBone=joint;
  if(tile==-13.)vUv.y=mix(uv.y,-.268,expression.x);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;

export const skinFragment=common+relief+`
uniform float alpha;
uniform vec2 expression;
uniform vec4 focus,anchors,motion;
varying vec3 vP,vN,vColor,vLocal,vActor,vSun;
varying vec2 vUv;
varying float vTile,vBone;
float ellipse(vec2 p,vec2 ctr,vec2 r){
  vec2 q=(p-ctr)/r;
  return exp(-dot(q,q));
}

// The shaders share the world light direction and shadow map. On skin,
// a broad diffuse lobe simulates light passing through soft tissue. A
// narrower lobe catches skylight on the brow, cheeks and bridge.
vec3 skinColor(vec3 tone,vec3 n,vec3 v,vec3 h,float sh,float cavity,float shine){
  float up=.5+.5*n.y,late=lowSun();
  float litSide=dot(n,sun);
  vec3 fill=mix(vec3(.181,.146,.127),vec3(.483,.572,.691),up)*indirectLight(vP,n);
  fill+=vec3(.126,.074,.046)*(.38+.62*sh)*(1.-up);
  vec3 wrap=max(vec3(0.),(vec3(.36,.258,.214)+litSide)/vec3(1.36,1.258,1.214));
  // Keep the skin's softer lighting in step with the shared fill and
  // direct sunlight. Red shifts most where the low sun reaches skin.
  fill*=mix(vec3(1.),vec3(.927,.888,.853),late);
  vec3 direct=mix(vec3(1.033,.896,.794),vec3(1.234,.883,.549),late)*wrap*sh;
  float halfAngle=sat(dot(n,h));
  float fres=pow(1.-sat(dot(n,v)),4.);
  float gloss=.076*pow(halfAngle,21.)+.113*pow(halfAngle,71.);
  float ambient=.0019+.0128*pow(sat(reflect(-v,n).y),2.);
  vec3 reflectance=mix(vec3(1.,.89,.769),vec3(1.041,.812,.577),late)*gloss*sh;
  reflectance+=vec3(.776,.854,1.)*(ambient+.034*fres);
  float through=pow(max(0.,dot(-v,sun)),3.)*fres*sh;
  vec3 diffusion=vec3(.187,.041,.014)*through;
  vec3 c=tone*tone*(fill+direct+diffusion)*cavity*cavity;
  c+=reflectance*shine*cavity;
  return sqrt(max(c,vec3(0.)));
}
vec3 eyeball(vec2 p,vec3 iris,float sh){
  vec2 q=p-focus.xy;
  float radius=length(q),angle=atan(q.y,q.x);
  float width=clamp(fwidth(radius),.031,.72);
  float irisMask=1.-smoothstep(.973-.47*width,1.073+.61*width,radius);
  float pupil=1.-smoothstep(.458-.54*width,.531+.48*width,radius);
  float fibers=.061*sin(37.*angle+3.*radius)+.099*cos(57.*angle+1.1*sin(3.*angle));
  float depth=.831+.302*radius-.443*smoothstep(.753,.938,radius)-.153*p.y;
  vec3 pigment=iris*(depth+fibers*(1.-smoothstep(.03,.116,width)));
  pigment=mix(pigment,vec3(.068,.056,.047),pupil);
  vec3 sclera=vec3(.804,.767,.739)*(.845-.308*smoothstep(.793,2.141,abs(p.x)));
  vec3 c=mix(sclera,pigment,irisMask);
  c*=.672+.247*sh;
  c*=1.-.38*smoothstep(-.171,.633,p.y);
  float spark=length(q-vec2(.29*vSun.x,.194+.28*vSun.y));
  c+=vec3(.75,.795,.848)*(.661+.339*sh)*(1.-smoothstep(.077,.217+.32*width,spark));
  c+=vec3(.131,.168,.189)*ellipse(q,vec2(.331,.371),vec2(.339,.124));
  return c;
}
void main(){
  exposedSurface=0.;
  if(alpha<.998&&hash12(gl_FragCoord.xy)>alpha)discard;
  vec3 n=normalize(vN),base=vColor,p=vLocal;
  vec3 view=normalize(cameraPosition-vP),h=normalize(view+sun);
  float id=floor(-vTile+.5),d=distance(cameraPosition,vP);
  float bone=floor(vBone+.5);
  float fade=1.-smoothstep(3.,15.,d);
  float fres=pow(1.-clamp(dot(view,n),0.,1.),3.);
  float spec=0.,gloss=18.,ao=1.,soft=0.;
  float sh=visibility(vP,n);
  if(id<-.5){
    vec4 label=tex(-id,vUv);
    if(label.a<.5)discard;
    base*=label.rgb;
  }
  if(id==20.){
    // At mobile viewing distance a face can be only twelve pixels high.
    // Keep the eye sockets and mouth readable as the detailed mesh retires.
    vec2 q=vec2(abs(p.x),p.y);
    float front=smoothstep(.035,.084,p.z);
    float clarity=1.-smoothstep(12.,31.,d);
    float eyes=ellipse(q,vec2(.032,anchors.w),vec2(.017,.008));
    float brow=ellipse(q,vec2(.033,anchors.w+.013),vec2(.022,.008));
    float nose=ellipse(q,vec2(.006,anchors.x-.005),vec2(.014,.006));
    float lips=ellipse(q,vec2(.008,anchors.z),vec2(.019,.006));
    float lines=.56*eyes+.39*brow+.197*nose+.339*lips;
    base*=1.-front*(.088+clarity*lines);
    sh*=1.-.41*focus.w*front*smoothstep(.093,.149,p.y);
  }else if(id>0.){
    vec2 clothUV=p.xy+vec2(p.z*.73,p.z*.41);
    vec3 fiber=tex(31.,clothUV*3.73).rgb-.5;
    vec3 grain=tex(31.,clothUV*16.5).rgb-.5;
    if(id<=4.||id==11.){
      bool denim=id==2.,woven=id==3.,shell=id==4.;
      bool fore=bone==7.||bone==12.;
      bool arm=bone==6.||bone==11.;
      bool torso=bone==1.;
      // Seam placement follows the tailored pieces. Folds curve around
      // the elbow, collar and ribs and diminish over the shoulder cap.
      float u=6.283185*vUv.x,seed=motion.x;
      float y=p.y;
      float shoulder=arm?1.-smoothstep(-.05,.068,y):0.;
      float cuff=fore?smoothstep(.12,.24,y):0.;
      float elbow=fore?1.-smoothstep(.012,.092,y):arm?smoothstep(.176,.31,y):0.;
      float tension=torso?.47+.38*cos(y*13.-.9):.31+.79*elbow+.42*cuff;
      float hem=.006*cos(u*2.+y*16.+seed)+.012*cos(u+4.*y+.51*seed);
      float span=y+hem;
      // Vary the angle of folds across each sleeve, concentrating the
      // short creases under a bent elbow and around the ribbed cuff.
      float pull=1.23*sin(4.*u+17.1*y+seed*.527)+.61*sin(9.*u-11.*y);
      float tuck=sin(span*(torso?73.:117.)+seed*.811+pull);
      float valley=pow(max(0.,-tuck),4.)*tension;
      float lint=fiber.r+.573*grain.g;
      float fine=cos(u*31.+fiber.g*3.46);
      float lengthwise=abs(sin(u+1.57+.097*sin(y*22.)));
      float stitch=1.-smoothstep(.009,.05+min(.183,fwidth(lengthwise)),lengthwise);
      float seam=stitch*(denim?.117:arm||fore?.064:.052);
      float baffle=0.;
      if(shell&&mod(seed,4.)<.5&&(torso||arm||fore)){
        float band=(span-(torso?.08:.025))/(torso?.094:.088);
        float stitchY=abs(fract(band+.5)-.5);
        baffle=(1.-smoothstep(.004,.036+min(.18,fwidth(band)*.531),stitchY));
        if(torso)baffle*=smoothstep(.03,.09,p.z)*(1.-smoothstep(.442,.54,y));
      }
      float frequency=woven?189.:291.;
      float rib=sin(u*frequency+fiber.b*3.16)*(1.-smoothstep(1.92,4.04,fwidth(u)*frequency));
      float fleece=id==11.?1.:0.;
      float nap=.091*lint+.153*grain.b+.018*fine+.048*rib;
      float creases=(.29*tuck* tension-.576*valley)*(1.-shoulder);
      float clothHeight=creases+nap-.211*baffle-seam;
      n=surfaceNormal(vP,n,clothHeight,fade*(shell?.000885:.000813));
      base*=1.+fade*(.267*nap+.034*creases-.097*valley-seam-.172*baffle);
      soft=(shell?.019:.062)+.014*fiber.r+.022*fleece;
      spec=shell?.114:denim?.019:.035;
      gloss=shell?38.:14.;
      ao*=1.-.183*elbow-.084*cuff;
      // Occlusion under backpack straps, jacket hem, chin and sleeves.
      if(abs(vBone-1.)<.2){
        vec3 a=abs(vActor);
        ao-=.21*smoothstep(.131,.197,a.x)*smoothstep(.23,.46,a.y);
        ao-=.24*smoothstep(.53,.619,vActor.y)*(1.-smoothstep(.069,.137,a.x));
      }
      if(bone==3.||bone==8.)ao-=.35*(1.-smoothstep(.052,.163,p.y));
      if(bone==6.||bone==11.)ao-=.23*(1.-smoothstep(.16,.231,abs(vActor.x)));
      if(bone==4.||bone==9.)ao-=.117*exp(-abs(p.y)*19.);
    }else if(id==19.||id==5.||id==17.||id==18.){
      bool face=id==19.;
      // Grain is attached to local anatomy and antialiased at distance.
      vec2 st=vec2(p.x+.63*p.z,p.y-.43*p.z);
      vec3 pores=tex(31.,st*22.268).rgb-.5;
      vec3 hue=tex(31.,st*3.41).rgb-.5;
      float rough=.8*pores.b+.5*pores.g+.412*grain.r;
      float warmth=(.123*hue.g+.16*hue.r+.07*pores.r)*fade;
      base*=1.+vec3(.45,.862,.94)*warmth+.119*fade*rough;
      float shine=.209;
      if(bone==7.||bone==12.||bone==13.||bone==14.){
        float cuff=1.-smoothstep(.277,.327,p.y);
        ao*=.915-.296*cuff;
        base*=vec3(.964,.919,.883);
        shine=.093;
      }
      float scatter=1.;
      if(bone==2.){
        vec2 q=vec2(abs(p.x),p.y);
        float front=smoothstep(.021,.071,p.z);
        float orbit=ellipse(q,vec2(.033,anchors.w),vec2(.022,.014));
        float cheek=ellipse(q,vec2(.047,.096),vec2(.023,.027));
        float bridge=ellipse(q,vec2(0.,.103),vec2(.014,.025));
        float temple=ellipse(q,vec2(.068,.129),vec2(.012,.025));
        float forehead=ellipse(q,vec2(.011,.164),vec2(.049,.022));
        // Soft cap shadow, orbital rim and reflected warmth from the chin.
        float visor=focus.w*smoothstep(.084,.145,p.y);
        sh*=1.-.84*visor*front;
        ao*=1.-.137*visor*front;
        ao*=1.-.23*(1.-smoothstep(-.004,.057,p.y))*(1.-smoothstep(.024,.086,p.z));
        ao*=.856+.144*smoothstep(-.009,.045,p.y);
        if(id==5.){
          float throat=(1.-smoothstep(.044,.085,p.y))*(1.-smoothstep(.054,.083,q.x));
          sh*=1.-.69*throat;
          ao*=1.-.171*throat;
        }
        if(face){
          // Project the nose over the upper lip in oblique light. Feature
          // coordinates follow each face's own bridge, mouth and eye level.
          vec2 nose=vec2(q.x/anchors.y,q.y-anchors.x);
          float underNose=ellipse(nose,vec2(.0078,-.008),vec2(.012,.00432));
          vec2 nasal=vec2(nose.x-.00892,nose.y+.0074);
          nasal.y-=.23*nasal.x;
          float nostril=ellipse(nasal,vec2(0.),vec2(.00363,.00188));
          float groove=ellipse(q,vec2(.0006,anchors.z+.012),vec2(.00272,.006));
          float side=ellipse(nose,vec2(.017,-.005),vec2(.0038,.0079));
          float belowLip=ellipse(q,vec2(.001,anchors.z-.0102),vec2(.017,.0043));
          float smile=ellipse(q,vec2(.026,anchors.z+.001),vec2(.005,.005));
          float socket=ellipse(q,vec2(.031,anchors.w-.0086),vec2(.017,.0041));
          float creaseX=.0186*anchors.y-nose.y*.369;
          float crease=ellipse(q,vec2(creaseX,anchors.z+.01),vec2(.00234,.017));
          float lidY=anchors.w-.011+65.*(q.x-.032)*(q.x-.032);
          float lowerLid=ellipse(q,vec2(.036,lidY),vec2(.014,.0016));
          float wrinkled=(.073+.065*expression.y)*crease+.082*lowerLid;
          vec2 shadeUV=p.xy-vec2(0.,anchors.x)+vSun.xy*.0147;
          float castShade=ellipse(shadeUV,vec2(0.),vec2(.013,.009));
          float browShade=ellipse(q,vec2(.031,anchors.w+.002),vec2(.021,.0092));
          sh*=1.-front*min(.93,.84*castShade+.45*browShade)*smoothstep(-.14,.396,vSun.z);
          float furrow=.5+.5*cos(882.*p.y+4.3*cos(32.*p.x)+1.467*hue.g);
          wrinkled+=.033*forehead*furrow*furrow;
          ao*=1.+front*(.021*cheek-.127*orbit-.262*underNose-.112*groove-.156*side-
            .128*belowLip-.139*smile-.071*socket-.071*temple-wrinkled);
          ao*=1.-.683*nostril*front;
          base*=1.-vec3(.0,.052,.034)*(cheek+.49*bridge)*front;
          base*=1.-vec3(.076,.022,.017)*temple;
          base*=1.-vec3(.01,.044,.032)*socket;
          vec2 dust=(p.xy+vec2(.41,.37)*p.z)*313.;
          float speck=hash12(floor(dust));
          float grainWidth=length(fwidth(dust));
          vec2 center=vec2(.18+.48*speck,.25+.48*fract(11.2*speck));
          float fleck=1.-smoothstep(.111,.284+.061*grainWidth,length(fract(dust)-center));
          float freckles=.246*fleck*smoothstep(.633,.733,speck)*(.17+.83*vUv.y);
          base*=1.-freckles*front*(1.-smoothstep(.59,1.42,grainWidth))*(cheek+.299*bridge);
          vec2 hairXY=(p.xy-vec2(.8,.391)*p.z)*903.;
          float follicle=hash12(floor(hairXY));
          float beardNoise=(follicle-.5)*(1.-smoothstep(1.1,2.4,length(fwidth(hairXY))));
          float stubble=vUv.x*(.742+.775*beardNoise+1.128*pores.b);
          base*=1.-.513*stubble*fade;
          rough+=.037*(speck-.5)+.054*(follicle-.5);
          shine=.214+.322*cheek+.299*forehead+.388*bridge-.154*orbit;
          shine*=.944+1.91*pores.r+.76*hue.g;
          shine*=1.-.792*stubble;
          rough-=.35*wrinkled+.098*stubble;
          scatter=.981+.038*cheek;
        }
        if(id==17.){
          float line=sin(1879.*p.x+6.03*hue.g);
          float valley=smoothstep(.54,1.,line)*(1.-smoothstep(.00088,.0036,fwidth(p.x)));
          ao*=.963-.049*valley;
          shine=.263+.307*(1.-smoothstep(.16,.43,vUv.y));
          rough+=.171*cos(2077.*p.x+1.35*hue.g);
        }
        if(id==18.)shine=.093;
      }
      n=surfaceNormal(vP,n,rough,.000195*fade);
      vec3 c=skinColor(base,n,view,h,sh,ao,shine)*scatter;
      gl_FragColor=vec4(fogged(c,vP),1.);
      return;
    }else if(id==13.){
      if(expression.x>.88)discard;
      gl_FragColor=vec4(fogged(eyeball(vUv,base,sh),vP),1.);
      return;
    }else if(id==6.||id==14.||id==16.){
      float flow=vUv.x*596.+cos(7.3*vUv.y+p.z*11.)*4.3+1.73*fiber.r;
      float strand=sin(flow)+.58*sin(flow*2.141+grain.r*4.);
      float shaft=.29*strand+.239*cos(flow*.241+fiber.g*3.1);
      float fuzz=sin(617.*p.x+253.*p.y)*cos(539.*p.z-523.*p.y);
      float curl=sin(397.*p.x+149.*p.z+4.7*cos(p.y*539.+293.*p.z));
      float wave=id==14.?.701*curl+.618*fuzz:shaft;
      float feather=1.-smoothstep(.26,1.32,length(fwidth(p))*211.);
      wave*=.44+.56*feather;
      float lock=(.718+.292*wave+.537*grain.b+.187*fiber.g);
      base*=.514+.614*lock;
      n=surfaceNormal(vP,n,lock,.00084*fade);
      vec3 tangent=normalize(dFdy(vP)*dFdx(vUv.x)-dFdx(vP)*dFdy(vUv.x)+.00000001);
      float k=dot(tangent,h);
      float streak=pow(max(.0,1.-k*k),21.);
      float rim=sqrt(sat(1.-dot(n,view)));
      float coat=id==16.?.011:id==14.?.125:.261;
      if(id==16.)base*=.854+.198*smoothstep(.46,.916,vUv.x);
      base+=mix(vec3(.36,.319,.286),vec3(.413,.314,.207),lowSun())*coat*lock*(.15+streak*sat(dot(n,sun)))*sh;
      base+=vec3(.117,.127,.156)*rim*rim*coat;
      spec=.018;gloss=22.;soft=.014;
    }else if(id==15.){
      float rib=cos(vUv.x*527.+2.*fiber.r)*(1.-smoothstep(2.31,4.91,fwidth(vUv.x)*527.));
      base*=.979+fade*(.109*rib+.064*grain.b+.092*fiber.b);
      n=surfaceNormal(vP,n,rib*.6+grain.b,.0005*fade);
      soft=.046;spec=.029;
    }else if(id==9.){
      vec3 r=reflect(-view,n);
      vec3 env=mix(vec3(.112,.107,.092),skybox(r),smoothstep(-.22,.34,r.y+.118*fiber.g));
      base=mix(base,env*(.614+.432*base),.513+.246*fres);
      spec=.446;gloss=91.;
    }else if(id==7.||id==12.){
      vec3 ref=reflect(-view,n);
      float sky=smoothstep(-.29,.34,ref.y+fiber.r*.3);
      vec3 glint=mix(vec3(.116,.105,.088),skybox(ref)*.773,sky);
      base=mix(base,glint,id==7.?.479+.391*fres:.039+.23*fres);
      spec=id==7.?.69:.32;gloss=88.;
      if(id==12.&&bone==2.){
        float x=abs(p.x),z=p.z+.011;
        float vent=ellipse(vec2(x-.034+.664*z*z,z),vec2(0.),vec2(.0082,.067));
        vent+=ellipse(vec2(x-.076+.858*z*z,z),vec2(0.),vec2(.0094,.055));
        vent+=ellipse(vec2(x-.104+1.73*z*z,z+.034),vec2(0.),vec2(.0053,.061));
        float cut=smoothstep(.26,.49,vent)*smoothstep(.181,.242,p.y);
        base=mix(base,vec3(.059,.064,.069),cut);
        n=surfaceNormal(vP,n,-cut,.003);
        spec*=1.-cut;
      }
    }else{
      base*=1.+fade*(.15*grain.b+.18*fiber.b);
      spec=id==8.?.081:.019;gloss=23.;
    }
  }
  vec3 col=litAt(base,n,sh,vP)*ao;
  vec3 sheen=mix(vec3(1.,.911,.791),vec3(1.064,.839,.585),lowSun())*spec*pow(max(0.,dot(n,h)),gloss)*sh;
  col+=sheen+soft*fres*vec3(.927,.973,1.)*(.45+sh*.55);
  gl_FragColor=vec4(fogged(col,vP),1.);
}`;
