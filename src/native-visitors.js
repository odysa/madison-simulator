// Per-person facial controls share the model's four vehicle slots. Dye,
// racing stripes, hand grip and seated/cup adjustments follow the bones.
export function writeVisitor(renderer,data,k,m){
  const u=m.uniforms;
  const slot=renderer.bones;
  const records=u.cockpit?4:3;
  if(slot+records>renderer.skin.length/16)return false;
  const skin=renderer.skin,offset=slot*16;
  const dye=u.coat.value.elements;
  skin.fill(0,offset,offset+48);
  if(m.defines?.HERO_VISITOR){
    u.heroUpper?.value.toArray(skin,offset);
    u.heroLower?.value.toArray(skin,offset+4);
    u.heroHair?.value.toArray(skin,offset+8);
    u.heroSkin?.value.toArray(skin,offset+28);
  }else{
    for(let j=0;j<3;j++){
      for(let i=0;i<3;i++)skin[offset+j*4+i]=dye[j*3+i];
    }
  }
  for(let j=0;j<3;j++){
    u.jacket?.value[j]?.toArray(skin,offset+16+j*4)
  }
  // The arm's slant takes the fourth places of the jacket and the skin.
  if(u.jacket&&u.sleeve)u.sleeve.value.toArray().forEach((v,i)=>{skin[offset+19+4*i]=v});
  if(u.sport){
    // Gym clothes use what the dye leaves free, and the slots of the jacket.
    u.sport.value.toArray(skin,offset+12);u.knee.value.toArray(skin,offset+16);u.ankle.value.toArray(skin,offset+20);
    u.calf.value.toArray().forEach((c,i)=>{skin[offset+3+4*i]=c})
  }
  u.knuckle.value.toArray(skin,offset+32);
  u.grasp.value.toArray(skin,offset+36);
  skin[offset+38]=u.seatedScale.value;skin[offset+39]=u.seatHeight.value;
  u.cup.value.toArray(skin,offset+40);
  u.gear.value.toArray(skin,offset+44);
  u.cuff?.value.toArray(skin,offset+46);
  u.cockpit?.value.toArray(skin,offset+48);
  data[k+27]=+!!u.cockpit;
  data[k+24]=slot;data[k+25]=+!!u.jacket;
  data[k+26]=m.defines?.HERO_VISITOR?2:+!!m.defines?.LEGACY_VISITOR;
  u.focus.value.toArray(data,k+32);
  u.eye.value.toArray(data,k+36);data[k+39]=u.hipY.value;
  u.expression.value.toArray(data,k+40);
  data[k+42]=u.alpha.value;data[k+43]=+!!m.defines?.INDOOR_VISITOR;
  data[k+44]=u.coatY.value;data[k+45]=u.apron.value;
  data[k+46]=u.motion.value.y;data[k+47]=u.motion.value.z;
  renderer.bones+=records;
  return true
}

export const visitorWGSL=`
fn visitorTurn(p:vec3f,a:vec3f,angle:f32)->vec3f{
  return cos(angle)*p+sin(angle)*cross(a,p)+(1.-cos(angle))*dot(a,p)*a;
}
fn visitorVertex(v:Vertex,model:mat4x4f)->Vary{
  let pair=vec2u(v.hinge.xy);
  let index=u32(obj.fade.y)-1u;
  let joint=pair.x%16u;
  let rig=poses[index+joint]*v.coat.r+poses[index+pair.x/16u]*v.coat.g+
          poses[index+pair.y%16u]*v.coat.b+poses[index+pair.y/16u]*v.hinge.z;
  let fitting=poses[u32(obj.extra.x)+2u];
  let eye=obj.shape.xyz;
  let hip=obj.shape.w;
  let focus=obj.ride;
  let expression=obj.coach.xy;
  let motion=obj.bend.zw;
  let legacy=obj.extra.z>.5&&obj.extra.z<1.5;
  let hero=obj.extra.z>1.5;
  let distToCam=distance(model[3].xyz,frame.eyeTime.xyz);
  let detail=1.-smoothstep(select(5.81,13.5,hero),select(10.84,19.5,hero),distToCam);
  let packed=vec2f(v.n.w,v.hinge.w);
  let mimic=vec4f(packed.x%32.,floor(packed.x/32.),packed.y%32.,floor(packed.y/32.))/31.;
  var p=v.p;
  var n=v.n.xyz;
  var piece=v.coat.w;
  var tint=vec3f(1.,1.,0.);
  var st=v.uv;
  let sport=poses[u32(obj.extra.x)][3];
  if(joint==13u||joint==14u){
    let grip=select(fitting[1].y,fitting[1].x,joint==13u);
    let bend=grip*max(detail,smoothstep(.42,.78,grip));
    let help=vec3f(-sign(p.x),1.,1.);
    let pivot=fitting[0].xyz;
    var q=p*help-pivot;
    let hinge=normalize(vec3f(.068,.175,.982));
    let along=normalize(vec3f(-.511,-.827,.224));
    let reach=dot(q,along);
    let a=smoothstep(-.004,.019,reach)*bend;
    let b=smoothstep(.031,.051,reach)*bend*.62;
    q=visitorTurn(q-along*.033,hinge,b)+along*.033;
    p=(pivot+visitorTurn(q,hinge,a))*help;
    n=visitorTurn(n*help,hinge,a+b)*help;
  }
  if(piece<-.5){
    tint=mimic.rgb;
    // No scarf in the gym.
    if(dot(sport,vec4f(1.))>0.&&piece>-1.5&&p.y<1.53){var hidden:Vary;hidden.pos=vec4f(2.,2.,2.,1.);return hidden;}
    if(obj.bend.y>1.5){
      if(piece< -4.5){var hidden:Vary;hidden.pos=vec4f(2.,2.,2.,1.);return hidden;}
      p=vec3f(.846*p.x,p.y-.006,.848*p.z-.006);
      piece=-1.;
      tint=vec3f(.662,.609,.526)*(.361+2.26*mimic.g);
    }
  }else if(piece<.5){
    if(!hero){st=vec2f(st.x,(1.+2.*st.y)/3.);}
    var dye=mimic.x;
    tint.z=saturate(mimic.w*2.65625);
    if(legacy){
      let hem=select(fitting[3].w,fitting[3].z,p.x<0.);
      let arm=smoothstep(.273,.342,abs(p.x))*(1.-smoothstep(hem-.012,hem+.012,p.y));
      let neck=smoothstep(eye.y-.246,eye.y-.19,p.y)*(1.-smoothstep(.092,.117,abs(p.x)));
      tint.z=max(max(arm,neck),select(0.,1.,joint==13u||joint==14u));
      dye=1.-tint.z;
    }
    tint.x=dye*smoothstep(-.08,.022,p.y-obj.bend.x);
    if(hero){
      // Encode body sub-material class cleanly inside piece in [0.0, 0.44]:
      // 0.0 = exposed skin, (0.04..0.25) = Charlie cloth sheen, ~0.42 = athletic leather/sneaker.
      piece=select(0.25*mimic.y+0.42*mimic.z,0.,tint.z>.5);
    }else if(dot(sport,vec4f(1.))>0.&&abs(p.x)<.3){
      piece=.25*(1.-dye)*(1.-tint.z);
      let leg=poses[u32(obj.extra.x)+1u];
      if(p.y<sport.w&&p.y>.06){
        let k=(p.y-leg[1].y)/(leg[0].y-leg[1].y);
        let w=smoothstep(leg[1].y+.005,leg[1].y+.075,p.y);
        let d=p.xz-mix(leg[1].xz,leg[0].xz,k)*vec2f(sign(p.x),1.);
        let l=max(.001,length(d));
        let q=p.xz-d*(1.-min(1.,(.041+.017*smoothstep(0.,.6,k)-.003*smoothstep(.7,1.,k))/l))*w;
        p=vec3f(q.x,p.y,q.y);
        n=normalize(mix(n,vec3f(d.x/l,.1*n.y,d.y/l),.75*w));
      }
    }
    let strap=fitting[3].y;
    if(strap>0.&&joint==1u){
      let band=strap+.029*(1.-smoothstep(.26,.401,p.y-hip));
      tint.y-=.219*(1.-smoothstep(.013,.057,abs(abs(p.x)-band)))*smoothstep(.22,.302,p.y-hip)*detail;
    }
  }else{
    if(!hero){
      let tile=clamp(st,vec2f(.001),vec2f(.999));
      st=vec2f((piece-1.+tile.x)*.5,tile.y/3.);
    }
    let iris=sign(p.x);
    let center=vec3f(iris*eye.x,eye.yz);
    let delta=p-center;
    if(piece<1.5&&detail>0.){
      let restLid=select(
        clamp(.122-.315*focus.y+.047*expression.y+.017*motion.y,.052,.253),
        clamp(.015-.09*focus.y+.02*expression.y,0.,.06),
        hero
      );
      let blink=mix(restLid,1.,expression.x)*detail;
      let cornea=select(mimic.z>.99&&mimic.w>.99,v.uv.y<.36&&length(delta)<.022,legacy);
      if(cornea){
        tint.z=1.;
        let angle=(focus.xy*vec2f(.737,.827)+vec2f(-iris*(.012+.012*expression.y),.023))*detail;
        let axis=normalize(vec3f(-angle.y,angle.x,.00001));
        p=center+visitorTurn(delta,axis,length(angle));
        p.z-=.000169+.00117*blink;
        n=visitorTurn(n,axis,length(angle));
      }else if(delta.y>=-.022){
        p.y+=blink*dot(mimic.xy,vec2f(-.0145,.0052));
        p.z+=blink*.00161*mimic.x;
        p.y+=mimic.w*(.00186*focus.z+.00137*motion.y*iris)*detail;
      }else{
        let smile=expression.y*detail;
        let talk=focus.z*detail;
        let wide=mimic.x*(1.+.102*motion.y*iris)*smile;
        p.x+=iris*(.00458*wide+.00152*mimic.w*smile-.00112*mimic.x*talk);
        p.y+=.00814*wide+.00351*mimic.w*smile+(.00117*mimic.y-.00393*mimic.z)*talk;
        p.z+=-.00163*wide+.00254*mimic.w*smile+(.00183*mimic.y-.00114*mimic.z)*talk;
      }
    }
    if(piece>1.5&&!hero){
      let mass=normalize((p-vec3f(0.,eye.y+.022,eye.z-.068))*vec3f(1.,.776,1.));
      let cardKeep=.163;
      n=normalize(mass+v.n.xyz*select(cardKeep,-cardKeep,dot(n,mass)<0.));
      let tip=smoothstep(.05,.16,length((p-vec3f(0.,eye.y+.022,eye.z-.068))*vec3f(.44,1.,.47)));
      p.x+=tip*detail*(motion.x*.0012+motion.y*.00085);
    }
  }
  if(joint==1u&&p.y>hip+.113&&abs(p.x)<.28){
    let breath=smoothstep(.118,.422,p.y-hip)*(1.-smoothstep(.177,.29,abs(p.x)))*motion.x*detail;
    p.y+=.0031*breath;p.z+=.0051*breath*smoothstep(-.061,.082,p.z);
    p.x*=1.+.009*breath;
  }
  var posed=rig*vec4f(p,1.);
  // Half-precision weights add up to a little less than one. Left in w, the
  // rest would pull each vertex toward the map's origin, far more than its share.
  posed/=posed.w;
  let cup=fitting[2].xyz;
  if(cup.y>0.&&joint==13u){
    let d=posed.xz-cup.xz;
    let q=cup.xz+d*max(1.,(.039+.087*(posed.y-cup.y))/max(.001,length(d)));
    posed.x=q.x;posed.z=q.y;
  }
  let scale=fitting[1].z;
  if(scale>0.&&v.p.y>hip-.402&&v.p.y<hip+.112){
    posed.y+=max(0.,(fitting[1].w-.002)/scale-posed.y)*(1.-smoothstep(.183,.266,length(posed.xz)*scale));
  }
  let world=(model*posed).xyz;
  let normal=normalize((model*rig*vec4f(n,0.)).xyz);
  if(obj.extra.w>.5){
    // The cockpit camera positions sleeves relative to the eye. Keep that
    // projection and reconstruct world space for surface light and shade.
    let camera=poses[u32(obj.extra.x)+3u];
    return Vary(project(world),(camera*vec4f(world,1.)).xyz,(camera*vec4f(normal,0.)).xyz,st,tint,piece,v.p);
  }
  return Vary(project(world),world,normal,st,tint,piece,v.p);
}

struct VisitorSample {
  normal: vec3f,
  rough: f32,
  ao: f32,
  strandShift: f32,
}

fn visitorSheetUV(uv:vec2f)->vec2f{
  return select(uv,vec2f(uv.x,1.-uv.y),obj.extra.z>1.5);
}

fn visitorColor(i:Vary)->vec3f{
  let albedo=textureSample(detailSheet,clamped,visitorSheetUV(i.uv));
  let hero=obj.extra.z>1.5;
  let alphaCut=select(.426,.38,hero);
  if((i.tile>1.5&&albedo.a<alphaCut)||(obj.coach.z<.998&&campusHash(floor(i.pos.xy))>obj.coach.z)){discard;}
  let p=i.local;
  var color=albedo.rgb;
  let body=abs(i.tile)<.5;
  let coat=select(select(0.,1.,i.tile>=-3.5),i.tint.x,body);
  if(hero){
    let pal=poses[u32(obj.extra.x)];
    let heroUpper=pal[0].xyz;
    let heroLower=pal[1].xyz;
    let heroHair=pal[2].xyz;
    let heroSkin=poses[u32(obj.extra.x)+1u][3].xyz;
    let headH=step(.5,i.tile);
    let cutH=step(1.5,i.tile);
    let faceH=headH-cutH;
    let corneaH=faceH*i.tint.z;
    let exposedH=select(0.,i.tint.z,body);
    let skinH=max(faceH*(1.-corneaH),exposedH);
    let isShoeH=select(0.,smoothstep(.32,.40,i.tile)*(1.-exposedH),body);
    let sheenH=select(0.,clamp(i.tile/.25,0.,1.)*(1.-isShoeH)*(1.-exposedH),body);
    if(body&&exposedH<.5){
      if(i.tint.x>.5&&(heroUpper.x+heroUpper.y+heroUpper.z)>.001){
        let minC=min(color.r,min(color.g,color.b));
        let maxC=max(color.r,max(color.g,color.b));
        let logo=smoothstep(.46,.68,minC)*(1.-smoothstep(.14,.28,maxC-minC));
        let lum=dot(color,vec3f(.299,.587,.114));
        let dyed=clamp(heroUpper*clamp(lum/.25,.25,1.85),vec3f(0.),vec3f(.96));
        color=mix(color,mix(dyed,color,logo),i.tint.x);
      }else if(isShoeH<.5&&i.tint.x<.5&&sheenH>.02&&sheenH<.66){
        color=clamp(color*heroLower,vec3f(0.),vec3f(.96));
      }
      color*=i.tint.y;
    }else if(cutH>.5){
      color=clamp(color*heroHair,vec3f(0.),vec3f(.94));
    }else if(skinH>.5){
      color=clamp(color*heroSkin,vec3f(0.),vec3f(.96));
    }
  }else if(i.tile<-.5){
    let weave=i.uv.x*714.+.283*sin(i.uv.y*755.);
    color=i.tint*(1.+.068*cos(weave)*(1.-smoothstep(1.782,4.661,fwidth(weave))));
  }else if(body){
    let dye=poses[u32(obj.extra.x)];
    color=mix(color,(dye*vec4f(color,0.)).xyz,i.tint.x)*i.tint.y;
    let sport=dye[3];
    if(dot(sport,vec4f(1.))>0.){
      let calf=vec3f(dye[0].w,dye[1].w,dye[2].w);
      let ankle=poses[u32(obj.extra.x)+1u][1];
      var cloth=sport.rgb*clamp(.62+3.8*dot(albedo.rgb,vec3f(.3,.55,.15)),.62,1.45);
      if(sport.w>.1){
        let hem=p.y-sport.w;
        cloth=mix(cloth*(1.-.3*(1.-smoothstep(.012,.015,hem))),mix(calf,vec3f(.66),1.-smoothstep(.172,.176,p.y)),step(hem,0.));
      }else{
        cloth=mix(cloth,calf,step(.001,dot(calf,calf))*step(abs(p.z-ankle.z-.03*smoothstep(.3,.8,p.y)),.011)*step(ankle.x,abs(p.x)));
      }
      // Plain sneakers instead of leather.
      color=mix(color,vec3f(.05+1.5*dot(albedo.rgb,vec3f(.3,.55,.15))),.85*(1.-smoothstep(.088,.108,p.y)));
      color=mix(color,cloth,saturate(4.*i.tile)*step(abs(p.x),.3)*smoothstep(.088,.108,p.y)*(1.-smoothstep(1.02,1.07,p.y)));
    }
    if(obj.bend.y>.5){
      let x=abs(p.x);
      let y=obj.shape.y-p.y;
      let front=smoothstep(.011,.046,p.z-obj.shape.z+.053)*(1.-smoothstep(.175,.192,x));
      let high=.314+.011*cos(17.*x);
      let edge=.123+.048*smoothstep(.34,.506,y);
      let panel=smoothstep(high-.002,high+.002,y)*(1.-smoothstep(edge-.002,edge+.002,x));
      let strap=abs(x-(.084+.021*smoothstep(.079,.31,y)));
      let strapWeight=(1.-smoothstep(.009,.011,strap))*smoothstep(.095,.147,y)*(1.-smoothstep(.332,.344,y));
      let stock=select(vec3f(.162,.195,.206),vec3f(.252,.148,.132),obj.bend.y>1.5);
      let cloth=mix(stock,vec3f(.381,.241,.146),strapWeight);
      color=mix(color,cloth,front*max(panel,strapWeight));
    }
  }
  if(obj.extra.y>.5&&i.tile<.5){
    let dyes=poses[u32(obj.extra.x)+1u];
    var q=vec2f(abs(p.x),obj.shape.y-p.y);
    var along=dot(q,vec2f(.74,.67));
    var across=dot(q,vec2f(.67,-.74));
    var wrist=1.47*obj.shape.y-1.637;
    var cover=coat;
    // The same rule for hanging arms as in life-visitor-material.js.
    if(hero){
      let way=vec2f(dyes[2].w,dyes[3].w);
      q-=vec2f(dyes[0].w,dyes[1].w);
      along=.30+dot(q,way);
      across=dot(q,normalize(vec2f(way.y,-way.x)))-.057;
      wrist=.737;
      if(body&&i.tint.z<.5&&p.y>obj.shape.w-.15){cover=1.;}
    }
    let arm=select(smoothstep(-.14,-.13,across),step(-.16,across),hero);
    let stripes=select(arm,smoothstep(-.103,-.093,across),hero);
    let hand=select(arm,arm*max(step(.5,i.tint.z),step(-.11,across)),hero);
    let e=clamp((along-vec4f(.405,.45,.458,.468))/max(fwidth(along),.001)+.5,vec4f(0.),vec4f(1.));
    let cloth=dyes[0].xyz+.1*dot(color,vec3f(.30,.55,.15));
    let band=mix(mix(cloth,dyes[1].xyz,stripes*(e.x-e.y)),dyes[2].xyz,stripes*(e.z-e.w));
    color=mix(color,band,max(cover,arm*step(.36,along)*step(along,wrist)));
    if(body&&along>wrist){color=mix(color,vec3f(.036),hand);}
  }
  return color*(.755+.245*smoothstep(-.012,.057,p.y));
}

fn visitorSurface(i:Vary,n:vec3f,range:f32)->VisitorSample{
  let hero=obj.extra.z>1.5;
  let detail=1.-smoothstep(select(1.73,4.5,hero),select(10.813,19.5,hero),range);
  if(detail<=0.||i.tile<-.5){return VisitorSample(n,.81,1.,0.);}
  let info=textureSample(roomLight,clamped,visitorSheetUV(i.uv));
  let a=cross(dpdy(i.world),n);
  let b=cross(n,dpdx(i.world));
  let s=dpdx(i.uv);
  let t=dpdy(i.uv);
  let tangent=a*s.x+b*t.x;
  let bitangent=a*s.y+b*t.y;
  let unit=sign(dot(a,dpdx(i.world)))*inverseSqrt(max(1e-14,max(dot(tangent,tangent),dot(bitangent,bitangent))));
  let isCornea=i.tile>.5&&i.tile<1.5&&i.tint.z>.5;
  let isHair=i.tile>1.5;
  let isHeadSkin=i.tile>.5&&i.tile<1.5&&i.tint.z<.5;
  let baseStrength=mix(.24,.88,detail);
  let strength=baseStrength*select(1.,select(.09,.38,hero),isHair)*select(1.,0.,isCornea)*select(1.,select(1.,.62,hero),isHeadSkin);
  let tilt=strength*(2.*info.xy-1.);
  let mapped=normalize(n+unit*(tilt.x*tangent+tilt.y*bitangent));
  let minRough=select(.316,.032,hero&&isCornea);
  let ao=select(1.,mix(1.,info.a,detail),hero);
  return VisitorSample(mapped,max(minRough,info.b),ao,(info.g-.5)*detail);
}

// Charlie microfiber NDF (Estevez & Kulla 2017) + Neubelt visibility for cloth sheen
fn visitorCharlieD(roughness:f32,ndh:f32)->f32{
  let invR=1./max(.12,roughness);
  let sin2h=max(1.-ndh*ndh,.0078125);
  return (2.+invR)*pow(sin2h,invR*.5)*.15915494;
}

fn visitorDist(nh:f32,a:f32)->f32{
  let a2=a*a;
  let d=nh*nh*(a2-1.)+1.;
  return a2/(3.14159265*d*d+.00001);
}

fn visitorSmith(nv:f32,nl:f32,a:f32)->f32{
  let a2=a*a;
  return .5/max(.00001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
}

fn visitorGGX(ndh:f32,nl:f32,nv:f32,rough:f32)->f32{
  let a=rough*rough;
  return visitorDist(ndh,a)*visitorSmith(nv,nl,a);
}

// Cinema Human PBR Shader (WebGPU) — 1:1 mathematical parity with WebGL 2 life-visitor-material.js:
// Evaluates in linear radiance using identical sunLux/skyIrr/groundLight/indirect terms,
// returning linear radiance ready for sqrt() + climateToneColor() + facadeFog().
fn visitorCinemaShade(
  i:Vary, base:vec3f, lin:vec3f, n:vec3f, geoN:vec3f, view:vec3f, sunDir:vec3f,
  shIn:f32, rough:f32, ao:f32, strandShift:f32, point:vec3f,
  envFillIn:vec3f, keyIn:vec3f, localCol:vec3f, skyBounce:vec3f, day:f32
)->vec3f{
  let hero=obj.extra.z>1.5;
  let body=abs(i.tile)<.5;
  let head=step(.5,i.tile);
  let cutout=step(1.5,i.tile);
  let face=head-cutout;
  let cornea=face*i.tint.z;
  let p=i.local;
  let eye=obj.shape.xyz;
  let exposed=select(0.,i.tint.z,body);

  // Crowd Rocketbox path keeps standard daylightLit parity with gentle portrait warmth
  if(!hero){
    let pigment=smoothstep(.024,.124,base.r-base.b)*smoothstep(-.014,.032,base.g-base.b);
    let crowdCheek=face*(1.-cornea)*smoothstep(eye.z-.108,eye.z-.042,p.z);
    let skinC=max(crowdCheek,exposed)*pigment*smoothstep(.124,.291,base.r);
    let glossC=mix(.062+.064*face,.154,skinC);
    let colD=daylightLit(base,n,point,view,shIn,max(.316,rough),.962,glossC);
    return colD*colD;
  }

  let skin=max(face*(1.-cornea),exposed);
  let hair=cutout;
  let isShoe=select(0.,smoothstep(.32,.40,i.tile)*(1.-exposed),body);
  let clothSheen=select(0.,clamp(i.tile/.25,0.,1.)*(1.-isShoe)*(1.-exposed),body);

  let sh=shIn*frame.sun.w;
  let lateDay=lowSunFactor();
  let sunLux=mix(vec3f(1.66,1.37,.99),vec3f(2.04,1.18,.52),lateDay);
  let skyUp=saturate(n.y*.5+.5);
  let skyIrr=mix(vec3f(.175,.188,.224),vec3f(.295,.368,.498),skyUp)*mix(vec3f(1.),vec3f(.809,.818,.879),lateDay);
  let groundLight=mix(vec3f(.058,.040,.023),vec3f(.072,.042,.020),lateDay)*(1.-skyUp)*(.48+.52*sh);
  let diffProbe=indirect(point,n);
  let envFill=skyIrr*diffProbe+groundLight;

  let nv=max(.033,dot(n,view));
  let ndl=dot(n,sunDir);
  let nl=max(0.,ndl);
  let h=normalize(view+sunDir);
  let ndh=max(0.,dot(n,h));
  let vdh=max(0.,dot(view,h));
  let refl=reflect(-view,n);
  let skyAmt=.23+.77*smoothstep(-.34,.81,refl.y);
  let envHorizon=mix(vec3f(.122,.087,.055),vec3f(.457,.538,.633),skyAmt)*mix(vec3f(1.),vec3f(1.064,.943,.886),lateDay)*mix(vec3f(1.),diffProbe,.55);
  let fresRim=pow(1.-nv,3.);

  let neckline=(1.-smoothstep(.092,.178,abs(p.x)))*(1.-smoothstep(.001,.048,abs(p.y-eye.y+.164)));
  let totalAO=ao*(1.-.081*neckline);

  var lit=vec3f(0.);
  // 1. SKIN: Energy-Conserving Pre-Integrated SSS + Dual-Lobe GGX Specular
  if(skin>.5){
    let nSoft=normalize(mix(geoN,n,.38));
    let ndlS=dot(nSoft,sunDir);
    let wrapRgb=vec3f(saturate((ndlS+.34)/1.34),saturate((ndlS+.16)/1.16),saturate((ndlS+.06)/1.06));
    let sssDiff=mix(vec3f(nl),wrapRgb,.70);
    let termBell=exp(-pow((ndlS-.02)/.28,2.))*sh;
    let sssTerm=vec3f(.20,.048,.018)*termBell;
    let backLobe=pow(saturate(dot(view,-sunDir+geoN*.35)),3.5)*sh;
    let sssBack=vec3f(.26,.065,.022)*backLobe*(.30+.70*fresRim);
    let skinAmb=envFill*totalAO*vec3f(1.02,.99,.97)+vec3f(.012,.005,.003)*(1.-sh)*totalAO;
    lit=lin*(skinAmb+sunLux*(sssDiff*sh*(.86+.14*totalAO)+sssTerm*totalAO+sssBack));
    let r1=clamp(rough,.22,.56);
    let r2=max(.14,r1*.42);
    let f0=mix(.028,.038,1.-smoothstep(.24,.34,r1));
    let fres=f0+(1.-f0)*pow(1.-vdh,5.);
    let sp1=visitorGGX(ndh,nl,nv,r1)*.78;
    let sp2=visitorGGX(ndh,nl,nv,r2)*.22;
    lit+=min(vec3f(.65),sunLux*(sp1+sp2)*fres*nl*sh);
    lit+=envHorizon*fres*(.18+.22*(1.-r1))*totalAO;
    lit+=pow(1.-nv,4.2)*.032*(envFill+sunLux*.30)*vec3f(1.04,.96,.90)*totalAO;
  }else if(cornea>.5){
    // 2. EYES: Wet Cornea Fresnel Catchlight + Concave Iris Caustic + Upper-Lid AO
    let wet=1.-obj.coach.x;
    let lidAO=smoothstep(-.005,.007,p.y-eye.y+obj.ride.y*.012);
    let eyeAO=totalAO*(1.-.26*wet*lidAO);
    let lumE=dot(base,vec3f(.299,.587,.114));
    let isIris=1.-smoothstep(.42,.66,lumE);
    let eC=vec3f(sign(p.x)*eye.x,eye.y,eye.z);
    let lDir=normalize(p-eC);
    let cN=normalize(mix(geoN,normalize(vec3f(-lDir.x,-lDir.y,max(.25,lDir.z))),.55*isIris));
    let irisNL=max(0.,dot(cN,sunDir));
    let scleraNL=saturate((dot(geoN,sunDir)+.18)/1.18);
    let eyeDiff=mix(scleraNL,irisNL*1.18+.10,isIris);
    lit=lin*(envFill*1.04+sunLux*(eyeDiff*sh))*eyeAO;
    lit+=lin*isIris*sunLux*sh*vec3f(.36,.24,.12)*irisNL*eyeAO;
    let ndhE=max(0.,dot(geoN,h));
    let nvE=max(.033,dot(geoN,view));
    let nlE=max(0.,dot(geoN,sunDir));
    let fEye=.025+.975*pow(1.-nvE,5.);
    let catchG=visitorGGX(ndhE,nlE,nvE,.032);
    lit+=min(vec3f(2.8),sunLux*catchG*fEye*nlE*sh*wet);
    let rEye=reflect(-view,geoN);
    let skyE=.25+.75*smoothstep(-.25,.85,rEye.y);
    let envE=mix(vec3f(.14,.11,.08),vec3f(.52,.60,.70),skyE)*mix(vec3f(1.),vec3f(1.06,.94,.88),lateDay);
    let hDot=max(0.,dot(rEye,normalize(vec3f(-.28,.64,.71))));
    lit+=(envE*(.14+.52*fEye)+vec3f(.24,.26,.29)*pow(hDot,52.))*wet*eyeAO;
  }else if(hair>.5){
    // 3. HAIR: Dual-Lobe Marschner / Kajiya-Kay Anisotropic Sheen (R + TRT) + Backlit Rim
    let dp1=dpdx(i.world);
    let dp2=dpdy(i.world);
    let duv1=dpdx(i.uv);
    let duv2=dpdy(i.uv);
    let det=duv1.x*duv2.y-duv1.y*duv2.x;
    let rawT=select(vec3f(0.,-1.,0.),(dp2*duv1.x-dp1*duv2.x)*sign(det),abs(det)>1e-10);
    let tLen=length(rawT);
    let baseT=select(vec3f(0.,-1.,0.),rawT/max(1e-5,tLen),tLen>1e-5);
    let T=normalize(baseT-n*dot(baseT,n));
    let shf=strandShift*.24;
    let T1=normalize(T+n*(-.08+shf));
    let T2=normalize(T+n*(.14+shf*1.2));
    let d1=dot(T1,h);
    let d2=dot(T2,h);
    let s1=sqrt(max(0.,1.-d1*d1));
    let s2=sqrt(max(0.,1.-d2*d2));
    let wrapH=saturate((ndl+.32)/1.32);
    let hAtt=smoothstep(-.15,.26,ndl)*sh;
    let lobeR=vec3f(1.,.97,.93)*pow(s1,96.)*.16*hAtt;
    let lobeTRT=(lin*2.4+vec3f(.04,.022,.012))*pow(s2,22.)*.42*hAtt;
    let bHair=pow(1.-nv,3.)*(.20+.80*pow(saturate(dot(view,-sunDir)*.5+.5),2.))*sh;
    let rimH=(lin*1.5+vec3f(.045,.028,.016))*sunLux*bHair*.38;
    lit=lin*(envFill*totalAO+sunLux*(wrapH*sh*(.82+.18*totalAO)));
    lit+=sunLux*(lobeR+lobeTRT)*totalAO+rimH+envHorizon*(.025+.065*fresRim)*(lin*3.+vec3f(.04))*totalAO;
  }else{
    // 4. CLOTH & FOOTWEAR: Charlie Microfiber Cloth Sheen vs Sneaker Dielectric GGX
    let directC=pow(nl,.82)*sh;
    lit=lin*(envFill*totalAO+sunLux*directC*(.85+.15*totalAO));
    if(clothSheen>.02&&isShoe<.5){
      let sheenRough=mix(.82,.56,clothSheen);
      let D=visitorCharlieD(sheenRough,ndh);
      let V=1./max(.15,4.*(nl+nv-nl*nv));
      let sTint=mix(vec3f(.74),base*1.12,.68);
      lit+=min(vec3f(.45),sunLux*D*V*nl*sh*sTint*(.18*clothSheen));
      lit+=pow(1.-nv,3.2)*sTint*envFill*(.12*clothSheen)*totalAO;
    }else{
      let rS=clamp(rough,.28,.72);
      let fS=.04+.96*pow(1.-vdh,5.);
      let spS=visitorGGX(ndh,nl,nv,rS);
      lit+=min(vec3f(1.2),sunLux*spS*fS*nl*sh)+envHorizon*fS*(.22*(1.-rS))*totalAO;
    }
  }
  let baseCol=sqrt(max(vec3f(0.),lit));
  var col=baseCol*climateToneColor();
  if(frame.climate.w>.004){col+=baseCol*localCol;}
  return col*col;
}

fn portrait(i:Vary,base:vec3f,n:vec3f,v:vec3f,rough:f32,ao:f32)->vec3f{
  let hero=obj.extra.z>1.5;
  let key=normalize(vec3f(.47,.83,.32));
  let fill=normalize(vec3f(-.22,.31,-1.));
  let diffuse=saturate(dot(n,key));
  let reflected=saturate(dot(n,fill));
  let under=.724+.276*smoothstep(-.817,.361,n.y);
  let light=vec3f(.687,.601,.527)*under+vec3f(.427,.344,.266)*diffuse+vec3f(.273,.311,.357)*reflected;
  let highlight=pow(saturate(dot(n,normalize(v+fill))),mix(61.,17.,rough));
  let sheen=pow(saturate(dot(n,normalize(v+key))),36.);
  let face=select(0.,1.,i.tile>.5&&i.tile<1.5);
  let iris=face*i.tint.z;
  let cheek=face*(1.-iris)*smoothstep(obj.shape.z-.108,obj.shape.z-.042,i.local.z);
  let pigment=smoothstep(.024,.124,base.r-base.b)*smoothstep(-.014,.032,base.g-base.b);
  let exposed=select(0.,i.tint.z,abs(i.tile)<.5);
  let skin=select(max(cheek,exposed)*pigment*smoothstep(.124,.291,base.r),max(face*(1.-iris),exposed),hero);
  let hair=select(max(step(1.5,i.tile),face*smoothstep(obj.shape.y+.047,obj.shape.y+.084,i.local.y)),step(1.5,i.tile),hero);
  let rim=pow(1.-saturate(dot(n,v)),3.);
  let gloss=mix(.062+.064*face,.154,skin);
  var color=base*(light+vec3f(.085,.042,.020)*skin)*ao;
  color+=gloss*(.34*highlight+.16*sheen)+vec3f(.075,.048,.032)*rim*hair;
  if(iris>0.){
    let ray=reflect(-v,n);
    let window=saturate(dot(ray,normalize(vec3f(-.28,.317,.793))));
    let sky=smoothstep(.016,.94,ray.y);
    let wet=iris*(1.-obj.coach.x);
    let shade=smoothstep(-.004,.006,i.local.y-obj.shape.y+obj.ride.y*.012);
    color*=1.-.26*wet*shade;
    color+=wet*(vec3f(.48,.43,.36)*pow(window,42.)+.24*highlight+vec3f(.085,.105,.12)*sky);
  }
  return color*color;
}
`;
