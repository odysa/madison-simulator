// WebGPU counterpart of life-visitor-material.js. Pose, wardrobe and
// expressions are the very same objects used by pedestrians, room avatars,
// service staff and the first-person sleeves and trousers.
import {Vector2,Vector3} from 'three/webgpu';
import {Fn,If,attribute,cameraPosition,float,ivec4,mix,modelWorldMatrix,positionGeometry,positionWorld,
  samplerComparison,texture,uniform,uv,varying,vec3,vec4,wgslFn} from 'three/tsl';
import {actorSurface,liveArray,linear,litActor,live,visible} from './actor-lighting.js';
import {probe,surfaceLight} from './campus-daylight.js';
import {fogged,climateLit} from './campus-climate.js';

const turn=wgslFn(`
fn visitorTurn(p:vec3f,axis:vec3f,a:f32)->vec3f{
  let c=cos(a);
  return c*p+sin(a)*cross(axis,p)+(1.-c)*dot(axis,p)*axis;
}`);

// Pack four vertex outputs so the same skinning operation moves both
// the position and the shading frame. Cornea and exposed skin are mutually
// exclusive. An eye uses negative exposure.
const pose=wgslFn(`
fn visitorPose(pos:vec3f,norm:vec3f,tex:vec2f,region:f32,mimic:vec4f,
  model:mat4x4f,b0:mat4x4f,b1:mat4x4f,b2:mat4x4f,b3:mat4x4f,j:i32,w:vec4f,
  gear:vec2f,grasp:vec2f,cup:vec3f,knuckle:vec3f,eye:vec3f,expr:vec2f,
  focus:vec4f,motion:vec4f,sun:vec3f,range:f32,hipY:f32,scale:f32,
  height:f32,legacy:bool,cuff:vec2f,apron:f32)->mat4x4f{
  var bones=b0*w.x;
  if(w.y>0.){bones+=b1*w.y;}
  if(w.z>0.){bones+=b2*w.z;}
  if(w.w>0.){bones+=b3*w.w;}
  let rotation=mat3x3f(model[0].xyz,model[1].xyz,model[2].xyz)*mat3x3f(bones[0].xyz,bones[1].xyz,bones[2].xyz);
  let detail=1.-smoothstep(5.81,10.84,range);
  var p=pos;
  var nn=norm;
  var piece=region;
  var trim=vec4f(0.);
  var st=tex;
  var skin=0.;
  var contact=vec2f(1.);
  if(j==13||j==14){
    skin=1.;
    let curl=select(grasp.y,grasp.x,j==13);
    let bend=curl*max(detail,smoothstep(.42,.78,curl));
    if(bend>0.){
      let mirror=vec3f(-sign(p.x),1.,1.);
      var q=p*mirror-knuckle;
      let hinge=normalize(vec3f(.068,.175,.982));
      let along=normalize(vec3f(-.511,-.827,.224));
      let reach=dot(q,along);
      let a=smoothstep(-.004,.019,reach)*bend;
      let b=smoothstep(.031,.051,reach)*bend*.62;
      q=visitorTurn(q-along*.033,hinge,b)+along*.033;
      p=(knuckle+visitorTurn(q,hinge,a))*mirror;
      nn=visitorTurn(norm*mirror,hinge,a+b)*mirror;
    }
  }
  if(region<.5){
    if(mimic.w>.5){
      piece=-floor(mimic.w*255.-127.5);
      trim=vec4f(mimic.rgb,0.);
      if(apron>1.5){
        if(piece< -4.5){return mat4x4f(vec4f(0.,0.,0.,-100.),vec4f(0.),vec4f(0.),vec4f(0.));}
        p=vec3f(p.x*.846,p.y-.006,p.z*.848-.006);
        trim=vec4f(vec3f(.662,.609,.526)*(.361+2.26*mimic.g),0.);
        piece=-1.;
      }
    }else{
      st=vec2f(tex.x,(1.+2.*tex.y)/3.);
      if(legacy){
        let hem=select(cuff.y,cuff.x,p.x<0.);
        let arm=smoothstep(.273,.342,abs(p.x))*(1.-smoothstep(hem-.012,hem+.012,p.y));
        let neck=smoothstep(eye.y-.246,eye.y-.19,p.y)*(1.-smoothstep(.092,.117,abs(p.x)));
        skin=max(skin,max(arm,neck));
        trim.a=1.-skin;
      }else{
        trim.a=mimic.x;
        skin=min(1.,mimic.w*2.65625);
      }
    }
    if(detail>0.&&p.y>hipY+.113&&abs(p.x)<.28&&j!=2&&gear.y>0.){
      let y=p.y-hipY;
      let strap=gear.y+.029*(1.-smoothstep(.26,.401,y));
      let fit=1.-smoothstep(.013,.057,abs(abs(p.x)-strap));
      contact.y-=.219*fit*smoothstep(.22,.302,y)*detail;
    }
  }else{
    if(gear.x>0.&&p.y>eye.y-.098){
      let lightDir=normalize(transpose(rotation)*sun);
      let rise=max(0.,eye.y+gear.x-p.y);
      let lip=vec2f(p.x,p.z-eye.z+.067)+lightDir.xz*rise/max(.057,lightDir.y);
      contact.x=.108+.892*smoothstep(.846,1.136,length(lip/vec2f(.107,.143)));
      contact.y-=.181*(1.-smoothstep(.003,.082,rise));
    }
    let tile=clamp(tex,vec2f(.001),vec2f(.999));
    st=vec2f((region-1.+tile.x)*.5,tile.y/3.);
    if(detail>0.&&region<1.5){
      let side=sign(p.x);
      let pivot=vec3f(side*eye.x,eye.yz);
      let delta=p-pivot;
      let lid=clamp(.122-.315*focus.y+.047*expr.y+.017*motion.z,.052,.253);
      let blink=mix(lid,1.,expr.x)*detail;
      let iris=select(mimic.z>.99&&mimic.w>.99,tex.y<.36&&dot(delta,delta)<.022*.022,legacy);
      if(iris){
        skin=-1.;
        let angle=(focus.xy*vec2f(.737,.827)+vec2f(-side*(.012+.012*expr.y),.023))*detail;
        let axis=normalize(vec3f(-angle.y,angle.x,.00001));
        p=pivot+visitorTurn(delta,axis,length(angle));
        p.z-=.000169+.00117*blink;
        nn=visitorTurn(norm,axis,length(angle));
      }else if(delta.y>=-.022){
        p.y+=blink*dot(mimic.xy,vec2f(-.0145,.0052));
        p.z+=blink*.00161*mimic.x;
        p.y+=mimic.w*(.00186*focus.z+.00137*motion.z*side)*detail;
      }else{
        let smile=expr.y*detail;
        let talk=focus.z*detail;
        let wide=mimic.x*(1.+.102*motion.z*side)*smile;
        p.x+=side*(.00458*wide+.00152*mimic.w*smile-.00112*mimic.x*talk);
        p.y+=.00814*wide+.00351*mimic.w*smile+(.00117*mimic.y-.00393*mimic.z)*talk;
        p.z+=-.00163*wide+.00254*mimic.w*smile+(.00183*mimic.y-.00114*mimic.z)*talk;
      }
    }
    if(region>1.5){
      let crown=vec3f(0.,eye.y+.022,eye.z-.068);
      let mass=normalize((p-crown)*vec3f(1.,.776,1.));
      nn=normalize(mass+norm*select(.163,-.163,dot(norm,mass)<0.));
      let tip=smoothstep(.064,.142,length((p-crown)*vec3f(.44,1.,.47)));
      p.x+=tip*detail*(motion.y*.00107+motion.z*.00079);
    }
  }
  if(detail>0.&&p.y>hipY+.113&&abs(p.x)<.28&&j==1){
    let breath=smoothstep(.118,.422,p.y-hipY)*(1.-smoothstep(.177,.29,abs(p.x)))*motion.y*detail;
    p.y+=.0031*breath;
    p.z+=.0051*breath*smoothstep(-.061,.082,p.z);
    p.x*=1.+.009*breath;
  }
  var point=(bones*vec4f(p,1.)).xyz;
  if(cup.y>0.&&j==13){
    let radial=point.xz-cup.xz;
    let r=.039+.087*(point.y-cup.y);
    let xz=cup.xz+radial*max(1.,r/max(.001,length(radial)));
    point=vec3f(xz.x,point.y,xz.y);
  }
  if(scale>0.&&pos.y>hipY-.402&&pos.y<hipY+.112){
    let r=length(point.xz)*scale;
    point.y+=max(0.,(height-.002)/scale-point.y)*(1.-smoothstep(.183,.266,r));
  }
  return mat4x4f(vec4f(point,piece),vec4f(normalize(rotation*nn),skin),trim,vec4f(st,contact));
}`,[turn]);

// Separate atlas decoding from the lighting calculation. Compute derivatives
// before any fragment-dependent branch so cloth, eyes and hair may share a draw.
const clothing=wgslFn(`
fn visitorClothing(piece:f32,rest:vec3f,trim:vec4f,faceNormal:vec3f,skinMask:f32,
  p:vec3f,st:vec2f,albedo:vec4f,detail:vec3f,coat:mat3x3f,coatY:f32,eye:vec3f,
  scale:f32,ground:f32,apron:f32,racing:bool,jacket:vec3f,band:vec3f,stripe:vec3f)->mat4x4f{
  let head=step(.5,piece);
  let cutout=step(1.5,piece);
  let face=head-cutout;
  let cornea=max(0.,-skinMask);
  let weight=trim.a*smoothstep(-.08,.022,rest.y-coatY);
  var base=select(mix(albedo.rgb,coat*albedo.rgb,weight),trim.rgb,piece<-.5);
  let q=vec2f(abs(rest.x),eye.y-rest.y);
  let along=dot(q,vec2f(.74,.67));
  let across=dot(q,vec2f(.67,-.74));
  let gradient=max(fwidth(vec2f(along,across)),vec2f(.001));
  if(racing){
    let body=step(abs(piece),.5);
    let arm=step(-.16,across);
    let wrist=1.47*eye.y-1.637;
    var cover=select(weight,step(-3.5,piece),piece<-.5);
    base=mix(base,vec3f(.030,.030,.033)+.07*dot(base,vec3f(.30,.55,.15)),body*arm*step(wrist,along));
    cover=max(cover,body*arm*step(.36,along)*step(along,wrist));
    let edges=saturate((along-vec4f(.405,.450,.458,.468))/gradient.x+.5);
    let seam=saturate((across+.135)/gradient.y+.5);
    var dyed=jacket+.10*dot(base,vec3f(.30,.55,.15));
    dyed=mix(dyed,band,seam*(edges.x-edges.y));
    dyed=mix(dyed,stripe,seam*(edges.z-edges.w));
    base=mix(base,dyed,cover);
  }
  var shade=(.755+.245*smoothstep(-.012,.057,rest.y))*ground;
  var bib=0.;
  if(apron>.5&&abs(piece)<.5){
    if(apron>1.5){
      let thread=.977+.023*cos(935.*rest.x);
      base=mix(base,vec3f(.581,.561,.532)*(.651+.874*albedo.g)*thread,trim.a);
    }
    let x=q.x;
    let y=q.y;
    let front=smoothstep(.011,.046,rest.z-eye.z+.053)*(1.-smoothstep(.175,.192,x));
    let top=.314+.011*cos(17.*x);
    let edge=.123+.048*smoothstep(.34,.506,y);
    let panel=smoothstep(top-.002,top+.002,y)*(1.-smoothstep(edge-.002,edge+.002,x));
    let strap=abs(x-(.084+.021*smoothstep(.079,.31,y)));
    let collar=(1.-smoothstep(.009,.011,strap))*smoothstep(.095,.147,y)*(1.-smoothstep(.332,.344,y));
    var stock=mix(vec3f(.162,.195,.206),vec3f(.252,.148,.132),step(1.5,apron));
    stock*=1.+.093*dot(albedo.rgb-.32,vec3f(.31,.67,.02));
    let seam=min(abs(y-top-.009),abs(edge-x-.008));
    let pocket=max(abs(rest.x-.027)-.073,abs(y-.432)-.062);
    let cord=max(1.-smoothstep(.0012,.0027,seam),1.-smoothstep(.001,.002,abs(pocket)));
    let rivet=1.-smoothstep(.004,.0056,length(vec2f(x-.105,y-.339)));
    let grain=.012*sin(rest.y*1142.)*sin(973.*rest.x+2.);
    stock+=vec3f(.089,.073,.064)*cord+grain;
    stock*=1.-.147*step(pocket,0.);
    let cloth=mix(mix(stock,vec3f(.381,.241,.146),collar),vec3f(.713,.519,.248),rivet);
    bib=front*max(panel,collar);
    base=mix(base,cloth,bib);
  }
  let n=normalize(faceNormal);
  if(scale>10.84){
    return mat4x4f(vec4f(base,shade),vec4f(n,.8),vec4f(0.),vec4f(head,0.,0.,0.));
  }
  let fade=1.-smoothstep(1.73,10.813,scale);
  let pigment=smoothstep(.024,.124,base.r-base.b)*smoothstep(-.014,.032,base.g-base.b);
  let cheek=face*(1.-cornea)*smoothstep(eye.z-.108,eye.z-.042,rest.z);
  let skin=max(cheek,max(0.,skinMask))*pigment*smoothstep(.124,.291,base.r);
  let fringe=smoothstep(eye.y+.047,eye.y+.084,rest.y);
  let hair=max(cutout,face*max(fringe,(1.-pigment)*(1.-cheek)*(1.-cornea)));
  var gloss=mix(.062+.064*face,.154,skin);
  var info=detail;
  let kind=-piece;
  let knit=kind<1.5;
  let textile=select(select(1.16,1.731,kind<2.5),.714,knit);
  let tooth=select(0.,1.,kind>4.5);
  let line=mix(st.x,st.y,tooth)*1000.*textile;
  let resolve=fade*(1.-smoothstep(1.782,4.661,fwidth(line)));
  if(kind>.5){
    if(kind>3.5&&kind<4.5&&rest.y>eye.y-.032){
      info=vec3f(.5,.5,.408);
      gloss=.446;
    }else if(kind>5.5){
      info=vec3f(.5,.5,.284);
      gloss=.857;
    }else{
      let weave=cos(line+.283*sin(st.y*755.));
      let pull=sin(line*.50+.263);
      let fleck=cos(line*1.89+st.y*1080.);
      let ridge=weave*select(.026,.093,knit)+.033*pull+.043*fleck;
      base*=1.+resolve*(ridge+.221*tooth*weave);
      info=vec3f(.5+vec2f(sin(line),pull)*resolve*select(.063,.211,knit),mix(.846,.362,tooth));
      gloss=.052+.671*tooth;
    }
  }
  info=mix(info,vec3f(.5,.5,.837),bib*.814);
  let stx=dpdx(st);
  let sty=dpdy(st);
  let dx=dpdx(p);
  let dy=dpdy(p);
  var t=dx*sty.y-dy*stx.y;
  var b=dy*stx.x-dx*sty.x;
  let orientation=sign(stx.x*sty.y-stx.y*sty.x);
  t-=n*dot(t,n);
  b-=n*dot(b,n);
  t*=orientation*inverseSqrt(max(1.e-17,dot(t,t)));
  b*=orientation*inverseSqrt(max(1.e-17,dot(b,b)));
  let offset=(info.rg-.5)*2.;
  let z=sqrt(max(.157,1.-dot(offset,offset)));
  let strength=mix(.241,.839,fade)*(1.-.91*cutout)*(1.-cornea);
  let bumped=normalize(n*z+(t*offset.x+b*offset.y)*strength);
  let neckline=(1.-smoothstep(.092,.178,abs(rest.x)))*(1.-smoothstep(.001,.048,abs(rest.y-eye.y+.164)));
  shade*=1.-.081*neckline;
  return mat4x4f(vec4f(base,shade),vec4f(bumped,info.b),vec4f(gloss,skin,hair,weight),vec4f(head,face,cornea,0.));
}`);

const lightFigure=wgslFn(`
fn visitorLight(s:mat4x4f,lit:vec3f,view:vec3f,sun:vec3f,sh:f32,late:f32,field:vec3f,
  indoors:bool,range:f32,blink:f32,iris:f32)->vec3f{
  let base=s[0].rgb;
  let shadow=s[0].a;
  let n=s[1].xyz;
  let rough=s[1].w;
  let gloss=s[2].x;
  let skin=s[2].y;
  let hair=s[2].z;
  let weight=s[2].w;
  let head=s[3].x;
  let face=s[3].y;
  let eyeWet=face*s[3].z*(1.-blink);
  let key=normalize(vec3f(.47,.83,.32));
  let fill=normalize(vec3f(-.22,.31,-1.));
  let diffuse=max(0.,dot(n,key));
  let reflected=max(0.,dot(n,fill));
  if(range>10.84){
    if(indoors){
      let color=base*(vec3f(.713,.621,.529)*(.917+.141*n.y)+
        vec3f(.433,.344,.284)*diffuse+vec3f(.258,.283,.315)*reflected);
      return color*shadow;
    }
    let up=.5+.5*n.y;
    let nl=max(0.,dot(n,sun));
    let lamp=mix(vec3f(1.47,1.274,.989),vec3f(1.887,1.143,.54),late);
    var ambient=mix(vec3f(.207,.211,.224),vec3f(.347,.416,.539),up);
    ambient*=mix(vec3f(1.),vec3f(.809,.818,.879),late)*field;
    ambient+=vec3f(.073,.047,.024)*(1.-up)*(.48+.52*sh);
    let color=base*sqrt(.962*ambient+nl*(sh*lamp+vec3f(.056,.039,.023)))*shadow;
    return color+head*base*vec3f(.107,.084,.068)*(1.-nl*sh);
  }
  let rim=pow(max(0.,1.-max(0.,dot(n,view))),3.);
  let reflection=reflect(-view,n);
  let skylight=smoothstep(.016,.94,reflection.y);
  let faceLight=face*(1.-hair);
  let irisShade=smoothstep(-.004,.006,iris);
  let window=max(0.,dot(reflection,normalize(vec3f(-.28,.317,.793))));
  if(indoors){
    let under=.724+.276*smoothstep(-.817,.361,n.y);
    let light=vec3f(.687,.601,.527)*under+vec3f(.427,.344,.266)*diffuse+
      vec3f(.273,.311,.357)*reflected;
    let highlight=pow(max(0.,dot(n,normalize(view+fill))),mix(61.,17.,rough));
    let sheen=pow(max(0.,dot(n,normalize(view+key))),36.);
    var color=base*(light+vec3f(.064,.036,.018)*skin);
    color+=vec3f(gloss*(.34*highlight+.16*sheen));
    color+=vec3f(.066,.043,.03)*rim*hair;
    color*=shadow*(1.-.213*eyeWet*irisShade);
    color+=eyeWet*(vec3f(.43,.394,.326)*pow(window,38.)+.219*highlight+vec3f(.077,.096,.108)*skylight);
    return color;
  }
  var color=lit*shadow;
  let facing=dot(n,sun);
  let front=max(0.,facing);
  let opposite=max(0.,-facing);
  let soft=1.-sh*smoothstep(-.203,.597,facing);
  let bounce=mix(vec3f(.159,.139,.121),vec3f(.09,.074,.063),head);
  color+=skin*soft*(base*bounce*(.928-.122*n.y)+vec3f(.005+.011*skylight));
  color+=base*vec3f(.161,.136,.111)*faceLight*(1.-sh)*(.46+.54*rim);
  color+=base*vec3f(.159,.091,.061)*faceLight*sh*(1.-front)*(.526+.474*rim);
  color+=vec3f(.061,.023,.012)*skin*opposite*sh*rim;
  let edge=(.017*weight+.068*hair)*rim;
  color+=vec3f(1.,.817,.61)*edge*(.44+.51*sh);
  if(head>.5){
    let sheen=pow(max(0.,dot(reflection,sun)),13.);
    color+=base*hair*(.131*sheen*sh+.053*skylight);
    if(eyeWet>0.){
      let horizon=max(0.,dot(reflection,normalize(vec3f(-.26,.69,-.54))));
      color*=1.-.251*eyeWet*irisShade;
      color+=eyeWet*(vec3f(.597,.539,.467)*pow(sheen,4.)*sh+
        vec3f(.124,.153,.186)*pow(horizon,36.)+vec3f(.082,.103,.12)*skylight+
        vec3f(.223,.236,.239)*pow(window,44.)*soft);
    }
  }
  return color;
}`);

// Compute the hair edge in a single coverage evaluation, sharing the
// albedo lookup with clothing. Avoid nonuniform derivatives on cutouts.
const coverage=wgslFn(`
fn visitorCoverage(piece:f32,alpha:f32,msaa:f32)->f32{
  var covered=step(.426,alpha);
  if(msaa>.5){
    let width=clamp(.461*fwidth(alpha),.055,.32);
    covered=smoothstep(max(.018,.426-width),.426+width,alpha);
  }
  return select(1.,covered,piece>=1.5);
}`);

const black=new Vector3();
// Distant walkers only need one filtered sample per cascade. For a near
// face, keep the four extra taps at a stable radius as the camera moves.
const walk=wgslFn(`
fn walkingVisibility(p:vec3f,n:vec3f,sun:vec3f,range:f32,on:f32,quality:f32,
    nearMatrix:mat4x4f,farMatrix:mat4x4f,local:texture_depth_2d,cmp:sampler_comparison,
    distant:texture_depth_2d,farCmp:sampler_comparison)->f32{
  if(on<.5){return 1.;}
  let slope=1.-max(0.,dot(n,sun));
  let q=(nearMatrix*vec4f(p+n*.028,1.)).xyz*vec3f(.5,-.5,1.)+vec3f(.5,.5,0.);
  let fade=smoothstep(.337,.486,max(abs(q.x-.5),abs(q.y-.5)));
  var nearLight=1.;
  if(fade<1.){
    let z=q.z-.00018-.00023*slope;
    nearLight=textureSampleCompareLevel(local,cmp,q.xy,z);
    if(quality>.5&&range<10.84){
      let wide=1.-smoothstep(6.39,10.84,range);
      let a=vec2f(.854,-.522)*(.72/f32(textureDimensions(local).x)+.000372*wide);
      let b=vec2f(-a.y,a.x);
      let sides=textureSampleCompareLevel(local,cmp,q.xy+a,z)+textureSampleCompareLevel(local,cmp,q.xy-a,z)
        +textureSampleCompareLevel(local,cmp,q.xy+b,z)+textureSampleCompareLevel(local,cmp,q.xy-b,z);
      nearLight=mix(nearLight,sides*.25,.785*wide);
    }
  }
  if(fade<.001){return nearLight;}
  let v=(farMatrix*vec4f(p+n*.168,1.)).xyz*vec3f(.5,-.5,1.)+vec3f(.5,.5,0.);
  let edge=smoothstep(.379,.497,max(abs(v.x-.5),abs(v.y-.5)));
  if(edge>=1.){return mix(nearLight,1.,fade);}
  let farLight=textureSampleCompareLevel(distant,farCmp,v.xy,v.z-.00031-.00051*slope);
  return mix(nearLight,mix(.131+.869*farLight,1.,edge),fade);
}`);
function depth(w){
  const map=texture(w.value).onRenderUpdate(()=>w.value);
  map.mergeable=false;
  return map
}

// The live renderer runs the source callback for the current camera.
// Simpler standalone previews may not install the projected-size uniform.
function viewRange({object,camera}){
  const m=object.matrixWorld.elements,c=camera.matrixWorld.elements;
  const x=m[12]-c[12],y=m[13]-c[13],z=m[14]-c[14];
  return Math.sqrt(x*x+y*y+z*z)*Math.max(.113,Math.min(1.24,1.52/camera.projectionMatrix.elements[5]))
}

export function visitorMaterial(src){
  const m=actorSurface(src),u=src.uniforms;
  const cockpit=u.cockpit&&live(u.cockpit),inside=!cockpit&&!!src.defines?.INDOOR_VISITOR;
  const eye=live(u.eye),expression=live(u.expression),focus=live(u.focus),sun=live(u.sun);
  const apron=inside?live(u.apron):float(0);
  const range=u.range?live(u.range):uniform(0).onObjectUpdate(viewRange);
  const bones=liveArray(u.skin,'mat4'),j=ivec4(attribute('jointIds','vec4').round());
  const posed=pose(positionGeometry,attribute('normal','vec3'),uv(),attribute('region','float'),
    attribute('mimic','vec4'),modelWorldMatrix,bones.element(j.x),bones.element(j.y),
    bones.element(j.z),bones.element(j.w),j.x,attribute('weights','vec4'),live(u.gear),
    live(u.grasp),live(u.cup),live(u.knuckle),eye,expression,focus,live(u.motion),sun,
    range,live(u.hipY),live(u.seatedScale),live(u.seatHeight),!!u.cuff,
    u.cuff?live(u.cuff):uniform(new Vector2()),apron).toVar();
  m.positionNode=posed.element(0).xyz;
  const piece=varying(posed.element(0).w),frame=varying(posed.element(1));
  const trim=varying(posed.element(2)),atlas=varying(posed.element(3));
  const p=cockpit?cockpit.mul(vec4(positionWorld,1)).xyz:positionWorld;
  const observer=cockpit?cockpit.element(3).xyz:cameraPosition;
  const normal=cockpit?cockpit.mul(vec4(frame.xyz,0)).xyz:frame.xyz;
  const base=texture(u.wardrobe.value,atlas.xy).toVar();
  // Match FAR_VISITOR without compiling a new pipeline at the range
  // threshold. Range is uniform across each draw, so derivative-based
  // mip selection stays valid inside the near-only branch.
  const close=range.lessThanEqual(10.84);
  const detail=Fn(()=>{
    const data=vec3(0).toVar();
    If(close,()=>{data.assign(texture(u.detailMap.value,atlas.xy).rgb)});
    return data
  })();
  const cut=base.a.greaterThanEqual(.426),solid=piece.lessThan(1.5);
  const shown=piece.greaterThan(-99).and(visible(live(u.alpha)));
  m.maskShadowNode=shown.and(solid.or(cut));
  if(u.coverageOn){
    m.alphaToCoverage=true;
    m.opacityNode=coverage(piece,base.a,live(u.coverageOn)).toVar();
    m.maskNode=shown.and(m.opacityNode.greaterThanEqual(.012))
  }else m.maskNode=m.maskShadowNode;
  const racer=uniform(0).onRenderUpdate(()=>u.jacket?1:0);
  const dye=i=>uniform(black).onRenderUpdate(()=>u.jacket?.value[i]??black);
  const outfit=clothing(piece,positionGeometry,trim,normal,frame.w,p,atlas.xy,base,detail.rgb,
    live(u.coat),live(u.coatY),eye,range,atlas.w,apron,racer.greaterThan(.5),dye(0),dye(1),dye(2)).toVar();
  const n=outfit.element(1).xyz,view=observer.sub(p).normalize();
  const iris=positionGeometry.y.sub(eye.y).add(focus.y.mul(.012));
  const room=()=>lightFigure(outfit,vec3(0),view,sun,0,0,vec3(1),true,range,expression.x,iris);
  if(inside){
    m.colorNode=linear(room());
    return m
  }
  const late=sun.y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus());
  const shade=shadow=>Fn(()=>{
    const sh=shadow.mul(atlas.z).toVar();
    const color=vec3(0).toVar(),field=vec3(1).toVar();
    If(close,()=>{
      color.assign(surfaceLight(u,outfit.element(0).rgb,n,sh,outfit.element(1).w.max(.316),
        float(.962),outfit.element(2).x,p,observer,float(0)))
    }).Else(()=>{field.assign(probe(u,n,p))});
    const shaded=lightFigure(outfit,color,view,sun,sh,late,field,false,range,expression.x,iris);
    const lamp=close.select(n,vec3(0));
    if(cockpit){
      const indoor=uniform(0).onRenderUpdate(()=>src.defines.INDOOR_VISITOR?1:0);
      return mix(climateLit(u,shaded,lamp,vec3(0),p),room(),indoor)
    }
    return linear(fogged(u,shaded,lamp))
  })();
  if(u.shadows?.value?.isDepthTexture&&u.outsideMap?.value?.isDepthTexture&&u.sunVP&&u.outsideVP){
    const near=depth(u.shadows),far=depth(u.outsideMap);
    const visibility=walk(p,n,sun,range,live(u.shadeOn),live(u.highQuality),live(u.sunVP),live(u.outsideVP),
      near,samplerComparison(near),far,samplerComparison(far));
    m.colorNode=shade(visibility.mul(live(u.keyLight).x.oneMinus()));
    return m
  }
  return litActor(m,u,n,shade,false,p,observer)
}
