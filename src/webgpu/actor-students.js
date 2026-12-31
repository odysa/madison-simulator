// The accessory mesh uses the same 17-matrix rig as the procedural
// fallback student. It carries cups, shoulder straps, helmets and bicycles
// even when the imported skin supplies the rest of the avatar.
import {Fn,If,attribute,cameraPosition,float,mix,modelWorldMatrix,positionGeometry,positionWorld,
  sampler,texture,uniformArray,uv,varying,vec2,vec3,wgslFn} from 'three/tsl';
import {actorSurface,linear,litActor,live,lowSun,visible} from './actor-lighting.js';
import {actorNormal,reflectionHash} from './actor-reflections.js';
import {litAt,probe} from './campus-daylight.js';
import {fogged} from './campus-climate.js';
import {environment,skyAt} from './game-lake.js';

const pose=wgslFn(`
fn studentPose(j:i32,t:mat4x4f,torso:mat4x4f,left:mat4x4f,right:mat4x4f,
    before:mat4x4f,after:mat4x4f,model:mat4x4f,sun:vec3f,
    position:vec3f,normal:vec3f,uv:vec2f,tile:f32,expression:vec2f,focus:vec4f,
    anchors:vec4f,motion:vec4f)->mat4x4f{
  var p=position;
  var vSun=vec3f(0.);
  if(j==2){
    let rotation=model*t;
    vSun=normalize(transpose(mat3x3f(rotation[0].xyz,rotation[1].xyz,rotation[2].xyz))*sun);
  }
  if(j==1){
    // Breathing, the advancing thigh lifting the hem and the pack swinging.
    let rise=motion.y*smoothstep(.117,.407,p.y);
    p.y+=.0034*rise;
    p.x*=1.+.008*rise;
    p.z+=.0049*rise*smoothstep(-.063,.122,p.z);
    if(t[3].y>.72&&t[1].z<.38){
      var lift=max(0.,p.x*(right[1].z-left[1].z));
      lift*=smoothstep(.035,.092,p.z)*(1.-smoothstep(.003,.142,p.y));
      p+=vec3f(0.,.081,.11)*lift;
      p.x+=.078*t[0].z*smoothstep(.146,.24,-p.z)*(1.-smoothstep(.155,.49,p.y));
    }
  }
  if(j==2&&p.z>.056){
    let id=floor(-tile+.5);
    if(id==13.||id==18.){
      p.y-=(uv.y*.00582+.00156)*expression.x;
      p.z-=.0019*expression.x;
    }
    if(id==16.){p.y+=(.0014*focus.z+.0012*motion.z*sign(p.x))*(1.-uv.x)+.0012*expression.y;}
    if(id==19.){p.y+=.00093*motion.z*sign(p.x)*(1.-smoothstep(.004,.018,abs(p.y-anchors.w-.017)));}
    if(id==19.||id==17.){
      let lips=(1.-smoothstep(.022,.037,abs(p.x)))*(1.-smoothstep(.007,.019,abs(p.y-anchors.z)));
      let cheek=(1.-smoothstep(.028,.064,abs(p.x)))*(1.-smoothstep(.006,.022,abs(p.y-.084)));
      p.y+=lips*expression.y*(.00481*smoothstep(.003,.025,abs(p.x))-.0005);
      p.x+=p.x*lips*expression.y*.063;
      p.y+=.0013*expression.y*cheek;
      let jaw=select(1.-smoothstep(anchors.z-.007,anchors.z+.005,p.y),1.-smoothstep(.38,.61,uv.y),id==17.);
      p.y-=.00312*focus.z*jaw*(1.-smoothstep(.006,.047,abs(p.x)));
    }
  }
  var local=(t*vec4f(p,1.)).xyz;
  var normalInRig=(t*vec4f(normal,0.)).xyz;
  if(j==2&&tile==-6.&&p.y<.046){
    let weight=.57*(1.-smoothstep(-.167,.046,p.y));
    local=mix(local,t[3].xyz+(torso*vec4f(p,0.)).xyz,weight);
    normalInRig=mix(normalInRig,(torso*vec4f(normal,0.)).xyz,weight);
  }
  if(j>=3&&j<=12&&j!=5&&j!=10){
    if(j==6||j==11){
      let shoulder=1.-smoothstep(-.084,.068,p.y);
      local+=torso[0].xyz*shoulder*select(-.049,.049,j==6);
      local+=torso[1].xyz*.008*shoulder;
      normalInRig=mix(normalInRig,torso[1].xyz,.343*shoulder);
    }
    let knee=j==3||j==4||j==8||j==9;
    let upper=j==3||j==6||j==8||j==11;
    let len=select(.31,.459,knee);
    let u=position.y-select(0.,len,upper);
    let width=select(.066,.073,knee);
    if(abs(u)<width){
      var a=before;
      var b=t;
      if(upper){a=t;b=after;}
      let weight=smoothstep(-width,width,u);
      local=mix(a*vec4f(position.x,u+len,position.z,1.),b*vec4f(position.x,u,position.z,1.),weight).xyz;
      normalInRig=mix(a*vec4f(normal,0.),b*vec4f(normal,0.),weight).xyz;
    }
    if((j==3||j==8)&&position.y<.16&&torso[3].y>.7){
      let hip=local-torso[3].xyz;
      let k=length(hip.xz/vec2f(.165,.114));
      let cover=1.-smoothstep(.038,.132,-hip.y);
      local-=vec3f(hip.x,0.,hip.z)*cover*max(0.,1.-1./max(.001,k));
    }
  }
  let st=vec2f(uv.x,select(uv.y,mix(uv.y,-.268,expression.x),tile==-13.));
  return mat4x4f(vec4f(local,st.x),vec4f((model*vec4f(normalInRig,0.)).xyz,st.y),
    vec4f(local-torso[3].xyz,0.),vec4f(vSun,0.));
}`);

const skin=wgslFn(`
fn skinColor(tone:vec3f,n:vec3f,v:vec3f,h:vec3f,sh:f32,cavity:f32,shine:f32,sun:vec3f,late:f32,irradiance:vec3f)->vec3f{
  let up=.5+.5*n.y;
  let litSide=dot(n,sun);
  var fill=mix(vec3f(.181,.146,.127),vec3f(.483,.572,.691),up)*irradiance;
  fill+=vec3f(.126,.074,.046)*(.38+.62*sh)*(1.-up);
  let wrap=max(vec3f(0.),(vec3f(.36,.258,.214)+litSide)/vec3f(1.36,1.258,1.214));
  // Keep the skin's softer lighting in step with the shared fill and
  // direct sunlight. Red shifts most where the low sun reaches skin.
  fill*=mix(vec3f(1.),vec3f(.927,.888,.853),late);
  let direct=mix(vec3f(1.033,.896,.794),vec3f(1.234,.883,.549),late)*wrap*sh;
  let halfAngle=saturate(dot(n,h));
  let fres=pow(1.-saturate(dot(n,v)),4.);
  let gloss=.076*pow(halfAngle,21.)+.113*pow(halfAngle,71.);
  let ambient=.0019+.0128*pow(saturate(reflect(-v,n).y),2.);
  var reflectance=mix(vec3f(1.,.89,.769),vec3f(1.041,.812,.577),late)*gloss*sh;
  reflectance+=vec3f(.776,.854,1.)*(ambient+.034*fres);
  let through=pow(max(0.,dot(-v,sun)),3.)*fres*sh;
  let diffusion=vec3f(.187,.041,.014)*through;
  var c=tone*tone*(fill+direct+diffusion)*cavity*cavity;
  c+=reflectance*shine*cavity;
  return sqrt(max(c,vec3f(0.)));
}`);

// Columns store the albedo and shader ID, surface normal and visibility,
// fabric AO/gloss/specular/sheen, and skin shine/scattering or fabric rim.
const detail=wgslFn(`
fn studentDetail(vP:vec3f,vN:vec3f,vColor:vec3f,vLocal:vec3f,vActor:vec3f,vSun:vec3f,vUv:vec2f,
    vTile:f32,vBone:f32,expression:vec2f,focus:vec4f,anchors:vec4f,motion:vec4f,shadow:f32,
    cameraPosition:vec3f,late:f32,palette:texture_2d_array<f32>,tiles:sampler,sun:vec3f,turn:vec2f,t:f32,
    weather:vec4f,key:vec4f,dusk:vec4f,dome:texture_2d<f32>,skyS:sampler)->mat4x4f{
  var n=normalize(vN);var base=vColor;let p=vLocal;
  let view=normalize(cameraPosition-vP);let h=normalize(view+sun);
  let id=floor(-vTile+.5);let d=distance(cameraPosition,vP);
  var bone=floor(vBone+.5);
  let fade=1.-smoothstep(3.,15.,d);
  let fres=pow(1.-clamp(dot(view,n),0.,1.),3.);
  var spec=0.;var gloss=18.;var ao=1.;var soft=0.;
  var sh=shadow;
  if(id<-.5){
    let label=textureSample(palette,tiles,vUv,i32(-id));
    if(label.a<.5){discard;}
    base*=label.rgb;
  }
  if(id==20.){
    // At mobile viewing distance a face can be only twelve pixels high.
    // Keep the eye sockets and mouth readable as the detailed mesh retires.
    var q=vec2f(abs(p.x),p.y);
    var front=smoothstep(.035,.084,p.z);
    let clarity=1.-smoothstep(12.,31.,d);
    let eyes=ellipse(q,vec2f(.032,anchors.w),vec2f(.017,.008));
    let brow=ellipse(q,vec2f(.033,anchors.w+.013),vec2f(.022,.008));
    var nose=ellipse(q,vec2f(.006,anchors.x-.005),vec2f(.014,.006));
    let lips=ellipse(q,vec2f(.008,anchors.z),vec2f(.019,.006));
    let lines=.56*eyes+.39*brow+.197*nose+.339*lips;
    base*=1.-front*(.088+clarity*lines);
    sh*=1.-.41*focus.w*front*smoothstep(.093,.149,p.y);
  }else if(id>0.){
    let clothUV=p.xy+vec2f(p.z*.73,p.z*.41);
    let fiber=textureSample(palette,tiles,clothUV*3.73,31).rgb-.5;
    let grain=textureSample(palette,tiles,clothUV*16.5,31).rgb-.5;
    if(id<=4.||id==11.){
      let denim=id==2.;let woven=id==3.;let shell=id==4.;
      let fore=bone==7.||bone==12.;
      let arm=bone==6.||bone==11.;
      let torso=bone==1.;
      // Seam placement follows the tailored pieces. Folds curve around
      // the elbow, collar and ribs and diminish over the shoulder cap.
      let u=6.283185*vUv.x;let seed=motion.x;
      var y=p.y;
      let shoulder=select(0.,1.-smoothstep(-.05,.068,y),arm);
      var cuff=select(0.,smoothstep(.12,.24,y),fore);
      let elbow=select(select(0.,smoothstep(.176,.31,y),arm),1.-smoothstep(.012,.092,y),fore);
      let tension=select(.31+.79*elbow+.42*cuff,.47+.38*cos(y*13.-.9),torso);
      let hem=.006*cos(u*2.+y*16.+seed)+.012*cos(u+4.*y+.51*seed);
      let span=y+hem;
      // Vary the angle of folds across each sleeve, concentrating the
      // short creases under a bent elbow and around the ribbed cuff.
      let pull=1.23*sin(4.*u+17.1*y+seed*.527)+.61*sin(9.*u-11.*y);
      let tuck=sin(span*(select(117.,73.,torso))+seed*.811+pull);
      var valley=pow(max(0.,-tuck),4.)*tension;
      let lint=fiber.r+.573*grain.g;
      let fine=cos(u*31.+fiber.g*3.46);
      let lengthwise=abs(sin(u+1.57+.097*sin(y*22.)));
      let stitch=1.-smoothstep(.009,.05+min(.183,fwidth(lengthwise)),lengthwise);
      let seam=stitch*(select(select(.052,.064,arm||fore),.117,denim));
      var baffle=0.;
      if(shell&&4.*fract(seed*.25)<.5&&(torso||arm||fore)){
        let band=(span-(select(.025,.08,torso)))/(select(.088,.094,torso));
        let stitchY=abs(fract(band+.5)-.5);
        baffle=(1.-smoothstep(.004,.036+min(.18,fwidth(band)*.531),stitchY));
        if(torso){baffle*=smoothstep(.03,.09,p.z)*(1.-smoothstep(.442,.54,y));}
      }
      let frequency=select(291.,189.,woven);
      var rib=sin(u*frequency+fiber.b*3.16)*(1.-smoothstep(1.92,4.04,fwidth(u)*frequency));
      let fleece=select(0.,1.,id==11.);
      let nap=.091*lint+.153*grain.b+.018*fine+.048*rib;
      let creases=(.29*tuck* tension-.576*valley)*(1.-shoulder);
      let clothHeight=creases+nap-.211*baffle-seam;
      n=actorNormal(vP,n,clothHeight,fade*(select(.000813,.000885,shell)));
      base*=1.+fade*(.267*nap+.034*creases-.097*valley-seam-.172*baffle);
      soft=(select(.062,.019,shell))+.014*fiber.r+.022*fleece;
      spec=select(select(.035,.019,denim),.114,shell);
      gloss=select(14.,38.,shell);
      ao*=1.-.183*elbow-.084*cuff;
      // Occlusion under backpack straps, jacket hem, chin and sleeves.
      if(abs(vBone-1.)<.2){
        let a=abs(vActor);
        ao-=.21*smoothstep(.131,.197,a.x)*smoothstep(.23,.46,a.y);
        ao-=.24*smoothstep(.53,.619,vActor.y)*(1.-smoothstep(.069,.137,a.x));
      }
      if(bone==3.||bone==8.){ao-=.35*(1.-smoothstep(.052,.163,p.y));}
      if(bone==6.||bone==11.){ao-=.23*(1.-smoothstep(.16,.231,abs(vActor.x)));}
      if(bone==4.||bone==9.){ao-=.117*exp(-abs(p.y)*19.);}
    }else if(id==19.||id==5.||id==17.||id==18.){
      let face=id==19.;
      // Grain is attached to local anatomy and antialiased at distance.
      let st=vec2f(p.x+.63*p.z,p.y-.43*p.z);
      let pores=textureSample(palette,tiles,st*22.268,31).rgb-.5;
      let hue=textureSample(palette,tiles,st*3.41,31).rgb-.5;
      var rough=.8*pores.b+.5*pores.g+.412*grain.r;
      let warmth=(.123*hue.g+.16*hue.r+.07*pores.r)*fade;
      base*=1.+vec3f(.45,.862,.94)*warmth+.119*fade*rough;
      var shine=.209;
      if(bone==7.||bone==12.||bone==13.||bone==14.){
        let cuff=1.-smoothstep(.277,.327,p.y);
        ao*=.915-.296*cuff;
        base*=vec3f(.964,.919,.883);
        shine=.093;
      }
      var scatter=1.;
      if(bone==2.){
        let q=vec2f(abs(p.x),p.y);
        let front=smoothstep(.021,.071,p.z);
        let orbit=ellipse(q,vec2f(.033,anchors.w),vec2f(.022,.014));
        let cheek=ellipse(q,vec2f(.047,.096),vec2f(.023,.027));
        let bridge=ellipse(q,vec2f(0.,.103),vec2f(.014,.025));
        let temple=ellipse(q,vec2f(.068,.129),vec2f(.012,.025));
        let forehead=ellipse(q,vec2f(.011,.164),vec2f(.049,.022));
        // Soft cap shadow, orbital rim and reflected warmth from the chin.
        let visor=focus.w*smoothstep(.084,.145,p.y);
        sh*=1.-.84*visor*front;
        ao*=1.-.137*visor*front;
        ao*=1.-.23*(1.-smoothstep(-.004,.057,p.y))*(1.-smoothstep(.024,.086,p.z));
        ao*=.856+.144*smoothstep(-.009,.045,p.y);
        if(id==5.){
          let throat=(1.-smoothstep(.044,.085,p.y))*(1.-smoothstep(.054,.083,q.x));
          sh*=1.-.69*throat;
          ao*=1.-.171*throat;
        }
        if(face){
          // Project the nose over the upper lip in oblique light. Feature
          // coordinates follow each face's own bridge, mouth and eye level.
          let nose=vec2f(q.x/anchors.y,q.y-anchors.x);
          let underNose=ellipse(nose,vec2f(.0078,-.008),vec2f(.012,.00432));
          var nasal=vec2f(nose.x-.00892,nose.y+.0074);
          nasal.y-=.23*nasal.x;
          let nostril=ellipse(nasal,vec2f(0.),vec2f(.00363,.00188));
          let groove=ellipse(q,vec2f(.0006,anchors.z+.012),vec2f(.00272,.006));
          let side=ellipse(nose,vec2f(.017,-.005),vec2f(.0038,.0079));
          let belowLip=ellipse(q,vec2f(.001,anchors.z-.0102),vec2f(.017,.0043));
          let smile=ellipse(q,vec2f(.026,anchors.z+.001),vec2f(.005,.005));
          let socket=ellipse(q,vec2f(.031,anchors.w-.0086),vec2f(.017,.0041));
          let creaseX=.0186*anchors.y-nose.y*.369;
          let crease=ellipse(q,vec2f(creaseX,anchors.z+.01),vec2f(.00234,.017));
          let lidY=anchors.w-.011+65.*(q.x-.032)*(q.x-.032);
          let lowerLid=ellipse(q,vec2f(.036,lidY),vec2f(.014,.0016));
          var wrinkled=(.073+.065*expression.y)*crease+.082*lowerLid;
          let shadeUV=p.xy-vec2f(0.,anchors.x)+vSun.xy*.0147;
          let castShade=ellipse(shadeUV,vec2f(0.),vec2f(.013,.009));
          let browShade=ellipse(q,vec2f(.031,anchors.w+.002),vec2f(.021,.0092));
          sh*=1.-front*min(.93,.84*castShade+.45*browShade)*smoothstep(-.14,.396,vSun.z);
          let furrow=.5+.5*cos(882.*p.y+4.3*cos(32.*p.x)+1.467*hue.g);
          wrinkled+=.033*forehead*furrow*furrow;
          ao*=1.+front*(.021*cheek-.127*orbit-.262*underNose-.112*groove-.156*side-
            .128*belowLip-.139*smile-.071*socket-.071*temple-wrinkled);
          ao*=1.-.683*nostril*front;
          base*=1.-vec3f(.0,.052,.034)*(cheek+.49*bridge)*front;
          base*=1.-vec3f(.076,.022,.017)*temple;
          base*=1.-vec3f(.01,.044,.032)*socket;
          let dust=(p.xy+vec2f(.41,.37)*p.z)*313.;
          let speck=windowHash(floor(dust));
          let grainWidth=length(fwidth(dust));
          let center=vec2f(.18+.48*speck,.25+.48*fract(11.2*speck));
          let fleck=1.-smoothstep(.111,.284+.061*grainWidth,length(fract(dust)-center));
          let freckles=.246*fleck*smoothstep(.633,.733,speck)*(.17+.83*vUv.y);
          base*=1.-freckles*front*(1.-smoothstep(.59,1.42,grainWidth))*(cheek+.299*bridge);
          let hairXY=(p.xy-vec2f(.8,.391)*p.z)*903.;
          let follicle=windowHash(floor(hairXY));
          let beardNoise=(follicle-.5)*(1.-smoothstep(1.1,2.4,length(fwidth(hairXY))));
          let stubble=vUv.x*(.742+.775*beardNoise+1.128*pores.b);
          base*=1.-.513*stubble*fade;
          rough+=.037*(speck-.5)+.054*(follicle-.5);
          shine=.214+.322*cheek+.299*forehead+.388*bridge-.154*orbit;
          shine*=.944+1.91*pores.r+.76*hue.g;
          shine*=1.-.792*stubble;
          rough-=.35*wrinkled+.098*stubble;
          scatter=.981+.038*cheek;
        }
        if(id==17.){
          let line=sin(1879.*p.x+6.03*hue.g);
          let valley=smoothstep(.54,1.,line)*(1.-smoothstep(.00088,.0036,fwidth(p.x)));
          ao*=.963-.049*valley;
          shine=.263+.307*(1.-smoothstep(.16,.43,vUv.y));
          rough+=.171*cos(2077.*p.x+1.35*hue.g);
        }
        if(id==18.){shine=.093;}
      }
      n=actorNormal(vP,n,rough,.000195*fade);
      return mat4x4f(vec4f(base,1.),vec4f(n,sh),vec4f(ao,0.,0.,0.),vec4f(shine,scatter,0.,0.));
    }else if(id==13.){
      if(expression.x>.88){discard;}
      return mat4x4f(vec4f(eyeball(vUv,base,sh,focus,vSun),2.),vec4f(n,sh),vec4f(0.),vec4f(0.));
    }else if(id==6.||id==14.||id==16.){
      let flow=vUv.x*596.+cos(7.3*vUv.y+p.z*11.)*4.3+1.73*fiber.r;
      let strand=sin(flow)+.58*sin(flow*2.141+grain.r*4.);
      let shaft=.29*strand+.239*cos(flow*.241+fiber.g*3.1);
      let fuzz=sin(617.*p.x+253.*p.y)*cos(539.*p.z-523.*p.y);
      let curl=sin(397.*p.x+149.*p.z+4.7*cos(p.y*539.+293.*p.z));
      var wave=select(shaft,.701*curl+.618*fuzz,id==14.);
      let feather=1.-smoothstep(.26,1.32,length(fwidth(p))*211.);
      wave*=.44+.56*feather;
      let lock=(.718+.292*wave+.537*grain.b+.187*fiber.g);
      base*=.514+.614*lock;
      n=actorNormal(vP,n,lock,.00084*fade);
      let tangent=normalize(dpdy(vP)*dpdx(vUv.x)-dpdx(vP)*dpdy(vUv.x)+.00000001);
      let k=dot(tangent,h);
      let streak=pow(max(.0,1.-k*k),21.);
      let rim=sqrt(saturate(1.-dot(n,view)));
      let coat=select(select(.261,.125,id==14.),.011,id==16.);
      if(id==16.){base*=.854+.198*smoothstep(.46,.916,vUv.x);}
      base+=mix(vec3f(.36,.319,.286),vec3f(.413,.314,.207),late)*coat*lock*(.15+streak*saturate(dot(n,sun)))*sh;
      base+=vec3f(.117,.127,.156)*rim*rim*coat;
      spec=.018;gloss=22.;soft=.014;
    }else if(id==15.){
      let rib=cos(vUv.x*527.+2.*fiber.r)*(1.-smoothstep(2.31,4.91,fwidth(vUv.x)*527.));
      base*=.979+fade*(.109*rib+.064*grain.b+.092*fiber.b);
      n=actorNormal(vP,n,rib*.6+grain.b,.0005*fade);
      soft=.046;spec=.029;
    }else if(id==9.){
      let r=reflect(-view,n);
      let env=mix(vec3f(.112,.107,.092),lakeSkybox(r,sun,turn,t,weather,key,dusk,dome,skyS),smoothstep(-.22,.34,r.y+.118*fiber.g));
      base=mix(base,env*(.614+.432*base),.513+.246*fres);
      spec=.446;gloss=91.;
    }else if(id==7.||id==12.){
      let mirrorRay=reflect(-view,n);
      let sky=smoothstep(-.29,.34,mirrorRay.y+fiber.r*.3);
      let glint=mix(vec3f(.116,.105,.088),lakeSkybox(mirrorRay,sun,turn,t,weather,key,dusk,dome,skyS)*.773,sky);
      base=mix(base,glint,select(.039+.23*fres,.479+.391*fres,id==7.));
      spec=select(.32,.69,id==7.);gloss=88.;
      if(id==12.&&bone==2.){
        let x=abs(p.x);let z=p.z+.011;
        var vent=ellipse(vec2f(x-.034+.664*z*z,z),vec2f(0.),vec2f(.0082,.067));
        vent+=ellipse(vec2f(x-.076+.858*z*z,z),vec2f(0.),vec2f(.0094,.055));
        vent+=ellipse(vec2f(x-.104+1.73*z*z,z+.034),vec2f(0.),vec2f(.0053,.061));
        let cut=smoothstep(.26,.49,vent)*smoothstep(.181,.242,p.y);
        base=mix(base,vec3f(.059,.064,.069),cut);
        n=actorNormal(vP,n,-cut,.003);
        spec*=1.-cut;
      }
    }else{
      base*=1.+fade*(.15*grain.b+.18*fiber.b);
      spec=select(.019,.081,id==8.);gloss=23.;
    }
  }
  return mat4x4f(vec4f(base,0.),vec4f(n,sh),vec4f(ao,gloss,spec,soft),vec4f(0.,0.,fres,0.));
}
fn ellipse(p:vec2f,ctr:vec2f,r:vec2f)->f32{
  let q=(p-ctr)/r;
  return exp(-dot(q,q));
}

fn eyeball(p:vec2f,iris:vec3f,sh:f32,focus:vec4f,vSun:vec3f)->vec3f{
  let q=p-focus.xy;
  let radius=length(q);let angle=atan2(q.y,q.x);
  let width=clamp(fwidth(radius),.031,.72);
  let irisMask=1.-smoothstep(.973-.47*width,1.073+.61*width,radius);
  let pupil=1.-smoothstep(.458-.54*width,.531+.48*width,radius);
  let fibers=.061*sin(37.*angle+3.*radius)+.099*cos(57.*angle+1.1*sin(3.*angle));
  let depth=.831+.302*radius-.443*smoothstep(.753,.938,radius)-.153*p.y;
  var pigment=iris*(depth+fibers*(1.-smoothstep(.03,.116,width)));
  pigment=mix(pigment,vec3f(.068,.056,.047),pupil);
  let sclera=vec3f(.804,.767,.739)*(.845-.308*smoothstep(.793,2.141,abs(p.x)));
  var c=mix(sclera,pigment,irisMask);
  c*=.672+.247*sh;
  c*=1.-.38*smoothstep(-.171,.633,p.y);
  let spark=length(q-vec2f(.29*vSun.x,.194+.28*vSun.y));
  c+=vec3f(.75,.795,.848)*(.661+.339*sh)*(1.-smoothstep(.077,.217+.32*width,spark));
  c+=vec3f(.131,.168,.189)*ellipse(q,vec2f(.331,.371),vec2f(.339,.124));
  return c;
}`,[actorNormal,reflectionHash,skyAt]);

export function studentMaterial(src){
  const m=actorSurface(src),u=src.uniforms;
  const bones=uniformArray(u.pose.value,'mat4'),joint=attribute('joint','float');
  const j=joint.round().toInt(),tile=attribute('tile','float'),tint=attribute('tint','vec3');
  const sun=live(u.sun),motion=live(u.motion),expression=live(u.expression);
  const anchors=live(u.anchors),focus=live(u.focus);
  const rig=pose(j,bones.element(j),bones.element(1),bones.element(3),bones.element(8),
    bones.element(j.sub(1).max(0)),bones.element(j.add(1).min(u.pose.value.length-1)),
    modelWorldMatrix,sun,positionGeometry,attribute('normal','vec3'),uv(),tile,expression,focus,anchors,motion).toVar();
  m.positionNode=rig.element(0).xyz;
  m.maskNode=visible(live(u.alpha));
  const n=varying(rig.element(1).xyz),actor=varying(rig.element(2).xyz),atSun=varying(rig.element(3).xyz);
  const st=varying(vec2(rig.element(0).w,rig.element(1).w));
  const view=cameraPosition.sub(positionWorld).normalize(),half=view.add(sun).normalize();
  const late=lowSun(u),palette=texture(u.palette.value);
  return litActor(m,u,n.normalize(),shadow=>Fn(()=>{
    const surface=detail(positionWorld,n,tint,positionGeometry,actor,atSun,st,tile,joint,
      expression,focus,anchors,motion,shadow,cameraPosition,late,palette,sampler(palette),...environment(u)).toVar();
    const base=surface.element(0),face=surface.element(1),props=surface.element(2),extra=surface.element(3);
    const normal=face.xyz,sh=face.w,ao=props.x;
    const color=base.rgb.toVar();
    If(base.a.equal(1),()=>{
      color.assign(skin(base.rgb,normal,view,half,sh,ao,extra.x,sun,late,probe(u,normal)).mul(extra.y))
    }).ElseIf(base.a.equal(0),()=>{
      const sheen=mix(vec3(1,.911,.791),vec3(1.064,.839,.585),late)
        .mul(props.z).mul(normal.dot(half).max(0).pow(props.y)).mul(sh);
      const rim=vec3(.927,.973,1).mul(props.w).mul(extra.z).mul(sh.mul(.55).add(.45));
      color.assign(litAt(u,base.rgb,normal,sh,positionWorld,float(0)).mul(ao).add(sheen).add(rim))
    });
    // The eyeball and skin branches return before litAt sets lampSide.
    return linear(fogged(u,color,base.a.equal(0).select(normal,vec3(0))))
  })())
}
