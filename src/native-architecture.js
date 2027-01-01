// Match the authored Terrace stamp profile in both color and shadow passes.
// Material-local tile numbers are not global palette indices.
export const enamelWGSL=`
fn enamelMask(tile:f32,uv:vec2f)->f32 {
  if(tile>47.5){return paletteAt(i32(tile+.5),uv).a+.08;}
  if(tile<=29.5){return 1.;}
  let q=uv-.5;
  let radius=length(q);
  if(tile>31.5){
    let net=abs(fract(vec2f(q.x+q.y,q.x-q.y)*34.)-.5);
    let footprint=max(length(dpdx(uv)),length(dpdy(uv)));
    let mesh=max(net.x,net.y)-.357+smoothstep(.0032,.0088,footprint)*.373;
    return step(0.,min(select(mesh,1.,radius>.454),.5-radius));
  }
  let count=select(22.,16.,tile>30.5);
  let rays=atan2(q.y,q.x+.000001)*.15915494*count;
  let d=abs(fract(rays+.5)-.5)*6.28318531/count*radius;
  let lo=select(.151,.164,tile>30.5);
  let hi=select(.463,.427,tile>30.5);
  let t=saturate((radius-lo)/(hi-lo));
  let cut=(.016+.009*t)*pow(max(0.,4.*t*(1.-t)),.708);
  return step(0.,min(min(.499-radius,radius-.006),max(d-cut,max(lo-radius,radius-hi))));
}
`;
export const architectureWGSL=`${enamelWGSL}
fn cedarDeck(uv:vec2f)->vec3f {
  let row=floor(uv.y);
  let f=campusHash(vec2f(row,23.));
  let section=floor(uv.x+f);
  let k=campusHash(vec2f(139.4+section,row));
  let plankY=(23.9+49.91*floor(k*9.)+42.*fract(uv.y))/512.;
  let q=vec2f(uv.x+f+campusHash(vec2f(row,section)),plankY);
  let freq=vec2f(1.,42./512.);
  let wood=textureSampleGrad(colors,repeating,q,44,dpdx(uv)*freq,dpdy(uv)*freq).rgb;
  let h=fwidth(uv.y);
  let edge=abs(fract(uv.y+.5)-.5);
  let seam=(1.-smoothstep(.006,.021+h*.79,edge))*(1.-smoothstep(.04,.65,h));
  let dotUV=vec2f((fract(uv.x*5.61+.004*f)-.5)*4.,abs(fract(uv.y)-.5)-.283);
  let nail=(1.-smoothstep(.018,.038+.4*min(.2,h),length(dotUV)))*(1.-smoothstep(.026,.14,h));
  let cut=abs(fract(uv.x+f+.5)-.5);
  let join=(1.-smoothstep(.0005,.0018+.76*fwidth(uv.x),cut))*(1.-smoothstep(.002,.021,fwidth(uv.x)));
  return wood*(.879+.104*f+.165*paletteAt(31,uv*vec2f(.471,.039)).g-.562*max(seam,join)-.414*nail);
}
// The same four apertures as window-lod.js. Return negative alpha for
// masonry outside the opening, otherwise the fraction occupied by glass.
fn aperture(style:i32,uv:vec2f)->vec4f{
  var rect=vec4f(127.,90.,258.,312.);
  if(style==1){rect=vec4f(95.,72.,322.,337.);}
  if(style==2){rect=vec4f(17.,54.,478.,360.);}
  if(style==3){rect=vec4f(110.,48.,292.,381.);}
  let cell=fract(uv);
  let q=(vec2f(cell.x,1.-cell.y)*512.-rect.xy)/rect.zw;
  let delta=min(q,1.-q)*rect.zw;
  var rim=min(delta.x,delta.y);
  if(style==3&&q.y*rect.w<rect.z*.5){
    rim=rect.z*.5-length(vec2f((q.x-.5)*rect.z,q.y*rect.w-rect.z*.5));
  }
  if(rim<0.){return vec4f(-1.);}
  let pixel=length(fwidth(uv))*173.;
  let aa=clamp(pixel,.5,7.);
  let flange=select(10.18,8.147,style>=2);
  let trim=select(vec3f(.793,.759,.691),vec3f(.166,.184,.182),style>=2);
  let divisions=select(select(2.,4.,style==2),3.,style==1||style==3);
  let x=abs(fract(q.x*divisions+.5)-.5)/divisions;
  var y=min(min(abs(q.y-.26),abs(q.y-.73)),abs(q.y-.5)*.64);
  if(style==1){y=min(abs(q.y-.33),abs(q.y-.64));}
  if(style==2){y=abs(q.y-.66);}
  if(style==3){y=min(min(abs(q.y-.4),abs(q.y-.62)),abs(q.y-.8));}
  let w=select(2.41,3.018,style>=2);
  let bars=smoothstep(w-aa,w+aa,min(x*rect.z,y*rect.w));
  let field=smoothstep(flange-aa,flange+aa,rim)*mix(bars,.922,smoothstep(6.,24.,pixel));
  return vec4f(mix(vec3f(.095),trim,smoothstep(2.,4.+aa*.46,rim)),field);
}
fn parkingSpandrel(id:i32,p:vec2f,uv:vec2f,tint:vec3f)->vec3f{
  let px=max(abs(dpdx(p))+abs(dpdy(p)),vec2f(.0002));
  let speckle=paletteAt(31,p*vec2f(.532,.177)).rgb;
  let grain=paletteAt(37,p*vec2f(1.08,1.18)).rgb;
  let weather=paletteAt(31,p*vec2f(.38,.055)+speckle.gb*.025).rgb-.5;
  let streak=smoothstep(-.06,.24,weather.b);
  var c=tint*(.82+.24*grain.g+.09*speckle.b);
  if(id== -43){
    let pitch=.26;
    let ph=fract(p.y/pitch);
    let res=1.-smoothstep(.16,.62,px.y/pitch);
    let groove=1.-smoothstep(.04,.25,ph);
    let lip=smoothstep(.74,.88,ph)*(1.-smoothstep(.88,.98,ph));
    let seam=1.-smoothstep(.008,.024+px.x*.6,abs(fract(p.x/3.95+.5)-.5)*3.95);
    let panelVar=(campusHash(vec2f(floor(p.x/3.95),floor(p.y/3.1)))-.5)*.065;
    c*=1.+res*(-.32*groove+.085*lip)+panelVar-.20*seam*(1.-smoothstep(.06,.28,px.x));
    c*=1.-.10*streak+.05*weather.g;
  }else if(id== -44){
    let bayW=2.65;
    let jDist=abs(fract(p.x/bayW+.5)-.5)*bayW;
    let joint=1.-smoothstep(.010,.026+px.x*.6,jDist);
    let fineRes=1.-smoothstep(.14,.52,px.x/.33);
    let flute=.5+.5*cos(p.x*(6.2831853/.33));
    let panelVar=(campusHash(vec2f(floor(p.x/bayW),floor(p.y/3.2)))-.5)*.085;
    let botLip=1.-smoothstep(.02,.13,uv.y);
    let topLip=smoothstep(.87,.96,uv.y);
    c*=1.+panelVar+fineRes*(.048*flute-.024)-.24*joint*(1.-smoothstep(.08,.36,px.x));
    c*=1.-.13*botLip+.05*topLip-.065*streak;
  }else{
    let bayW=3.95;
    let jDist=abs(fract(p.x/bayW+.5)-.5)*bayW;
    let joint=1.-smoothstep(.008,.022+px.x*.6,jDist);
    let rev1=1.-smoothstep(.012,.038,abs(uv.y-.16));
    let rev2=1.-smoothstep(.010,.032,abs(uv.y-.86));
    let panelVar=(campusHash(vec2f(floor(p.x/bayW),floor(p.y/3.1)))-.5)*.042;
    c*=1.+panelVar-.16*joint*(1.-smoothstep(.08,.36,px.x))-.13*max(rev1,rev2*.8);
    c*=1.-.045*streak+.03*weather.r;
  }
  return c;
}
fn parkingBay(n:vec3f,view:vec3f,uv:vec2f,params:vec3f,dist:f32,sunDir:vec3f,cloud:f32,night:f32,sh:f32)->vec3f{
  let openFrac=clamp(params.r,.45,.75);
  let warmth=clamp(params.g,0.,1.);
  let style=clamp(params.b,0.,1.);
  let H=1.32/max(.25,1.-openFrac);
  let sillH=1.02;
  let ceilH=H-.30;
  var f=fract(uv.y);
  var level=floor(uv.y);
  if(f>openFrac+.08){f=0.;level+=1.;}
  f=clamp(f,0.,openFrac);
  let upperLevel=smoothstep(.25,.75,level);
  let y0=sillH+f*H;
  let u0=uv.x;

  let tAxis=normalize(vec3f(n.z,0.,-n.x)+vec3f(1e-5,0.,0.));
  let intoZ=max(.12,abs(dot(view,n)));
  let slopeU=-dot(view,tAxis)/intoZ;
  let slopeY=-view.y/intoZ;

  let deckDepth=15.5;
  let zCeil=select(1e4,(ceilH-y0)/slopeY,slopeY>.002);
  let zFloor=select(1e4,(0.-y0)/slopeY,slopeY< -.002);
  let zSlab=min(deckDepth,min(zCeil,zFloor));
  let hitCeil=zCeil<deckDepth&&zCeil<=zFloor;
  let hitFloor=zFloor<deckDepth&&zFloor<zCeil;

  let late=1.-smoothstep(.275637,.601815,sunDir.y);
  let sunFront=max(0.,dot(n,sunDir));
  let sunBack=max(0.,dot(-n,sunDir));
  let frontLight=(.38+.62*sh*sunFront)*mix(1.,1.14,cloud);
  let sunTint=mix(vec3f(1.,.96,.90),vec3f(1.08,.82,.56),late);
  let skyFill=mix(vec3f(.66,.76,.88),vec3f(.78,.80,.82),cloud);
  let lampCol=mix(vec3f(.86,.94,1.),vec3f(1.,.82,.54),warmth);
  let brightDeck=smoothstep(.55,.80,style);

  let uHit=u0+slopeU*zSlab;
  let yHit=y0+slopeY*zSlab;
  let aa=clamp(.0022*(dist+zSlab)*(1.+abs(slopeU)),.008,.24);
  let bayPitch=7.85;

  var dayCol=vec3f(.07);
  var nightBase=vec3f(.022,.024,.029);
  var nightEmit=vec3f(0.);

  let luHit=abs((fract((uHit+.5*bayPitch)/bayPitch)-.5)*bayPitch);
  let lzHit=min(abs(zSlab-2.9),abs(zSlab-9.2));
  let lampPool=exp(-(luHit*luHit*.16+lzHit*lzHit*.26));

  if(hitCeil){
    let ribPitch=1.65;
    let ribPh=fract(uHit/ribPitch);
    let ribRes=1.-smoothstep(.16,.62,aa/ribPitch);
    let stem=1.-smoothstep(.06,.11,abs(ribPh-.5));
    let groove=smoothstep(.09,.15,abs(ribPh-.5))*(1.-smoothstep(.15,.25,abs(ribPh-.5)));
    var soffit=mix(vec3f(.56,.54,.50),vec3f(.70,.68,.63),brightDeck);
    soffit*=1.+ribRes*(.10*stem-.24*groove);
    let frontBounce=exp(-zSlab*.26)*(.34+.52*frontLight);
    let farBounce=exp(-(deckDepth-zSlab)*.25)*(.20+.26*sunBack)*(.45+.55*upperLevel);
    let amb=.12+.06*brightDeck;
    let litDay=soffit*(amb*skyFill+frontBounce*mix(skyFill,sunTint,.55*sunFront)+farBounce*mix(skyFill,sunTint,.45*sunBack));
    let lampBar=(1.-smoothstep(.88-aa,.94+aa,luHit))*(1.-smoothstep(.10-aa*.4,.17+aa*.4,lzHit));
    let dayLamp=.26+.30*smoothstep(1.4,5.2,zSlab);
    dayCol=litDay+lampCol*(.14*lampPool+dayLamp*lampBar);
    nightBase=soffit*.045;
    nightEmit=lampCol*(.68*lampPool*soffit+1.42*lampBar+.16*soffit);
  }else if(hitFloor){
    var deck=mix(vec3f(.34,.33,.31),vec3f(.42,.41,.38),brightDeck);
    let stallZone=smoothstep(1.0,1.5,zSlab)*(1.-smoothstep(5.2,5.8,zSlab));
    let stripe=1.-smoothstep(.04,.07+aa*.6,abs((fract(uHit/2.75+.5)-.5)*2.75));
    let stripeRes=1.-smoothstep(.14,.55,aa/2.75);
    deck=mix(deck,vec3f(.74,.72,.64),stallZone*stripe*stripeRes*.42);
    let frontWash=exp(-zSlab*.32)*(.26+.48*frontLight)*smoothstep(0.,.85,zSlab);
    let farWash=exp(-(deckDepth-zSlab)*.28)*(.16+.22*sunBack)*(.4+.6*upperLevel);
    dayCol=deck*(.09*skyFill+frontWash*mix(skyFill,sunTint,.5*sunFront)+farWash*skyFill)+lampCol*.08*lampPool;
    nightBase=deck*.035;
    nightEmit=lampCol*(.46*lampPool*deck+.09*deck);
  }else{
    let farPier=1.-smoothstep(.36,.42+aa*.5,abs((fract(uHit/bayPitch+.5)-.5)*bayPitch));
    if(yHit>sillH&&farPier<.5){
      let gapMask=smoothstep(sillH,sillH+.14,yHit)*smoothstep(ceilH,ceilH-.12,yHit);
      let elev=saturate((yHit-sillH)/max(.3,ceilH-sillH));
      var horizonSky=mix(vec3f(.62,.69,.76),vec3f(.50,.66,.86),smoothstep(.25,1.,elev));
      horizonSky=mix(horizonSky,vec3f(.74,.76,.78),cloud*.75);
      horizonSky=mix(horizonSky,vec3f(1.,.78,.54),late*(.38+.35*sunBack));
      let distContext=mix(vec3f(.24,.26,.24),vec3f(.34,.36,.35),brightDeck)*(.7+.3*sunBack);
      let upperGap=mix(distContext,horizonSky*(.74+.24*sunBack),smoothstep(.12,.52,elev));
      let groundBack=mix(vec3f(.11,.11,.11),vec3f(.28,.29,.29)*(.75+.35*sunBack),smoothstep(.32,.92,elev));
      let backLight=mix(groundBack,upperGap,upperLevel);
      dayCol=mix(vec3f(.12,.12,.11),backLight,gapMask*(.62+.22*brightDeck))+lampCol*.05*lampPool;
      nightBase=mix(vec3f(.02,.022,.026),vec3f(.042,.054,.088),gapMask*upperLevel);
      nightEmit=lampCol*(.22*lampPool*(1.-.45*upperLevel*gapMask)+.07);
    }else{
      let wall=mix(vec3f(.21,.20,.19),vec3f(.29,.28,.26),brightDeck);
      dayCol=wall*(.14*skyFill+.16*exp(-abs(yHit-sillH)*2.5)*skyFill)+lampCol*.04*lampPool;
      nightBase=wall*.03;
      nightEmit=lampCol*(.24*lampPool*wall+.06*wall);
    }
  }

  var zBest=zSlab;
  for(var row=0;row<2;row++){
    let zRow=select(4.7,10.4,row==0);
    let uOff=select(2.05,5.75,row==0);
    let zFront=zRow-.28;
    let zBack=zRow+.28;
    if(zFront>=zBest){continue;}

    let yBeam=y0+slopeY*zFront;
    if(yBeam>ceilH-.44&&yBeam<=ceilH+.02){
      let beamLight=exp(-zFront*.25)*(.20+.35*frontLight);
      let beamTint=mix(vec3f(.38,.37,.35),vec3f(.48,.46,.43),brightDeck);
      let beamPool=exp(-pow(abs(zFront-2.9),2.)*.32);
      dayCol=beamTint*(.14*skyFill+beamLight*mix(skyFill,sunTint,.4*sunFront))+lampCol*.06*beamPool;
      nightBase=beamTint*.035;
      nightEmit=lampCol*(.38*beamPool*beamTint+.09*beamTint);
    }

    let uMid=u0+slopeU*zRow+uOff;
    let cU=floor(uMid/bayPitch+.5)*bayPitch;
    let du0=u0+uOff-cU;
    let hw=.31;
    let invS=select(1e5,1./slopeU,abs(slopeU)>.001);
    let t1=(-hw-du0)*invS;
    let t2=( hw-du0)*invS;
    let zUmin=min(t1,t2);
    let zUmax=max(t1,t2);
    let zEnter=max(zFront,zUmin);
    let zExit=min(zBack,zUmax);
    if(zEnter<zExit&&zEnter>0.&&zEnter<zBest){
      let yCol=y0+slopeY*zEnter;
      if(yCol>=0.&&yCol<=ceilH){
        let sideFace=zUmin>zFront;
        let colAO=.76+.24*smoothstep(0.,.65,yCol)*smoothstep(ceilH,ceilH-.55,yCol);
        var colMat=mix(vec3f(.44,.43,.40),vec3f(.54,.52,.48),brightDeck)*colAO;
        if(yCol<.92&&yCol>.58){colMat=mix(colMat,vec3f(.58,.46,.22),.35);}
        let cFront=exp(-zEnter*.26)*(.22+.44*frontLight);
        let cBack=exp(-(deckDepth-zEnter)*.24)*(.22+.26*sunBack);
        let sideShade=select(1.,.62+.38*smoothstep(zFront,zBack,zEnter),sideFace);
        let colLamp=exp(-pow(abs(zEnter-2.9),2.)*.24);
        let cDir=select(cFront,.45*cFront+.75*cBack,sideFace);
        let colDay=colMat*(.11*skyFill+cDir*mix(skyFill,sunTint,.45*sunFront))*sideShade+lampCol*.05*colLamp;
        let colNight=colMat*.032;
        let colEmit=lampCol*(.38*colLamp*colMat+.08*colMat)*sideShade;
        let edgeCov=smoothstep(0.,clamp(.0022*(dist+zEnter),.008,.07),zExit-zEnter);
        dayCol=mix(dayCol,colDay,edgeCov);
        nightBase=mix(nightBase,colNight,edgeCov);
        nightEmit=mix(nightEmit,colEmit,edgeCov);
        if(edgeCov>.92){zBest=zEnter;}
      }
    }
  }

  let rimAO=.72+.28*smoothstep(0.,.14,y0-sillH)*smoothstep(0.,.18,ceilH-y0);
  dayCol*=rimAO;
  nightEmit*=mix(.65,1.,rimAO);

  let py=max(fwidth(y0),.001);
  let pxU=max(fwidth(u0),.001);
  if(style<.65){
    let cablePitch=.24;
    let cableZone=step(sillH+.06,y0)*step(y0,sillH+.82);
    let cDist=abs(fract((y0-sillH)/cablePitch)-.5)*cablePitch;
    let cable=(1.-smoothstep(.007,.014+py*.7,cDist))*(1.-smoothstep(.018,.075,py))*cableZone;
    let wireDay=vec3f(.52,.53,.54)*(.55+.45*frontLight);
    dayCol=mix(dayCol,wireDay,cable*.55);
    nightBase=mix(nightBase,vec3f(.04),cable*.45);
    nightEmit*=1.-cable*.4;
  }else if(style>.85){
    let screenZone=smoothstep(ceilH-.58,ceilH-.50,y0);
    let slat=1.-smoothstep(.032,.048+pxU*.6,abs(fract(u0/.18)-.5)*.18);
    let slatCov=mix(.36,slat,1.-smoothstep(.04,.16,pxU))*screenZone;
    let slatDay=vec3f(.32,.30,.27)*(.55+.55*frontLight);
    dayCol=mix(dayCol,slatDay,slatCov*.78);
    nightBase=mix(nightBase,vec3f(.03),slatCov*.7);
    nightEmit*=1.-slatCov*.65;
  }

  let dayTone=mix(vec3f(1.),vec3f(1.16,1.18,1.20),cloud);
  let nightFinal=nightBase*.5+nightEmit;
  return mix(dayCol*dayTone,nightFinal,night);
}
`;

export const streetWGSL=`
fn signalStrip(p:vec2f,a:vec2f,b:vec2f)->f32{
  let ba=b-a;
  return length(p-a-ba*saturate(dot(p-a,ba)/dot(ba,ba)));
}
fn countdown(p:vec2f,d:i32,aa:f32)->f32{
  let q=abs(p);
  let top=p.y>0.;
  let left=select(d==0||d==2||d==6||d==8,d!=1&&d!=2&&d!=3&&d!=7,top);
  let side=select(left,select(d!=2,d!=5&&d!=6,top),p.x>0.);
  let horizontal=select(d!=1&&d!=4&&(top||d!=7),d!=0&&d!=1&&d!=7,q.y<.057);
  let a=select(1.,max(abs(q.x-.047),abs(q.y-.058)-.044),side);
  let b=select(1.,max(abs(q.y-select(.115,0.,q.y<.057)),q.x-.037),horizontal);
  return 1.-smoothstep(.007-aa,.011+aa,min(a,b));
}
fn walkFace(uv:vec2f,phase:f32,seconds:f32)->vec3f{
  let p=(uv-.5)*vec2f(.568,.439);
  let aa=clamp(.175*length(fwidth(uv)),.001,.042);
  let walk=phase>1.5&&seconds>12.;
  let flash=phase>1.5&&!walk;
  let stop=vec3f(1.15,.232,.052);
  var lit=vec3f(.053,.061,.063);
  if(p.x<0.){
    let a=p+vec2f(.135,0.);
    var d=1.;
    if(walk){
      d=length(a-vec2f(-.027,.126))-.028;
      d=min(d,signalStrip(a,vec2f(-.016,.068),vec2f(.003,-.018))-.029);
      d=min(d,signalStrip(a,vec2f(-.088,.008),vec2f(-.022,.074))-.014);
      d=min(d,signalStrip(a,vec2f(-.013,.074),vec2f(.061,.05))-.015);
      d=min(d,signalStrip(a,vec2f(.061,.05),vec2f(.079,-.004))-.014);
      d=min(d,signalStrip(a,vec2f(-.003,-.014),vec2f(-.078,-.14))-.019);
      d=min(d,signalStrip(a,vec2f(.002,-.019),vec2f(.072,-.139))-.02);
    }else if(!flash||fract(seconds)>.4){
      d=max(abs(a.x-.012)-.072,abs(a.y+.035)-.076);
      d=min(d,signalStrip(a,vec2f(-.09,.011),vec2f(-.043,-.075))-.023);
      d=min(d,max(abs(a.x-.011)-.053,abs(a.y+.119)-.023));
      let i=clamp(floor((a.x+.065)*26.),0.,3.);
      d=min(d,signalStrip(a,vec2f(i*.038-.046,.023),vec2f(i*.038-.048,.144-abs(i-1.4)*.022))-.014);
    }
    lit+=select(stop,vec3f(1.16,1.17,1.13),walk)*(1.-smoothstep(-aa,aa,d));
  }else if(flash){
    let digit=i32(ceil(seconds));
    if(p.x>.133){lit+=stop*countdown(p-vec2f(.198,0.),digit%10,aa);}
    else if(digit>=10){lit+=stop*countdown(p-vec2f(.068,0.),1,aa);}
  }
  return lit;
}
fn signalFace(id:i32,uv:vec2f,phase:f32)->vec3f{
  let p=uv-.5;
  let q=select(p,vec2f(-p.y,p.x),id>=22)*vec2f(1.49,.703);
  let aa=clamp(.175*length(fwidth(uv)),.001,.042);
  let edge=length(max(abs(q)-vec2f(.648,.255),vec2f(0.)));
  let border=smoothstep(.028-aa,.04+aa,edge);
  let slot=clamp(floor(q.x/.393+1.5),0.,2.);
  let r=length(q-vec2f(.393*(slot-1.),0.));
  let light=select(select(vec3f(1.37,.209,.055),vec3f(1.35,.724,.036),slot>.5),vec3f(.019,1.072,.814),slot>1.5);
  let plate=mix(vec3f(.078),vec3f(1.03,.767,.093),border);
  let face=select(light*.134,light+.12*(1.-smoothstep(0.,.163,r)),abs(slot-phase)<.5);
  return mix(plate,face,1.-smoothstep(.144-aa,.15+aa,r));
}
fn benchGrain(uv:vec2f,end:bool)->f32{
  let q=uv*vec2f(1.13,4.6);
  let cell=floor(q);
  let center=.26+.48*vec2f(campusHash(cell),campusHash(cell+7.3));
  let delta=(fract(q)-center)*vec2f(2.4,1.);
  let knot=length(delta);
  let bend=select((1.-smoothstep(.015,.245,knot))*step(.52,campusHash(cell+2.5)),0.,end);
  let warp=paletteAt(31,uv*vec2f(.48,1.2)).b;
  let grain=select(vec2f(uv.x*.37,uv.y*3.8+delta.y*bend*.98+.18*warp),
    vec2f(uv.x*2.,length(uv+vec2f(.023,.083))*5.+.036*warp),end);
  let fibres=paletteAt(31,grain).rgb;
  let pore=paletteAt(37,grain*vec2f(2.8,3.3)).g;
  let ring=grain.y*10.5+fibres.r*.29;
  let latewood=smoothstep(.32,.98,cos(6.283185*ring))*(1.-smoothstep(.15,.49,fwidth(ring)));
  return .72*(fibres.g-.52+.47*(pore-.6))-.31*bend*(1.-smoothstep(.032,.096,knot))+.145*latewood+.23*(warp-.5);
}
`;
