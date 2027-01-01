// Analytic 3D parallax interiors and architectural precast spandrel finishes
// for campus multi-level parking decks (WebGL 2 GLSL). Mirrors parkingWGSL
// in src/native-architecture.js for WebGPU parity with zero extra samplers.

export const PARKING_BAY=-42;
export const PARKING_RIB=-43;
export const PARKING_PRECAST=-44;
export const PARKING_PANEL=-45;

export const parkingShader=`
vec3 parkingSpandrel(float id,vec2 p,vec2 uv,vec3 tint,vec3 speckle,out float bump){
  vec2 dx=dFdx(p),dy=dFdy(p);
  vec2 px=max(abs(dx)+abs(dy),vec2(.0002));
  vec3 grain=tex(37.,p*vec2(1.08,1.18)).rgb;
  vec3 weather=tex(31.,p*vec2(.38,.055)+speckle.gb*.025).rgb-.5;
  float streak=smoothstep(-.06,.24,weather.b);
  vec3 c=tint*(.82+.24*grain.g+.09*speckle.b);
  bump=(grain.g-.56)*.0018;
  if(id==-43.){
    // Horizontal ribbed precast concrete (Lot 36, Lot 75, Lot 41).
    float pitch=.26;
    float ph=fract(p.y/pitch);
    float res=1.-smoothstep(.16,.62,px.y/pitch);
    float groove=1.-smoothstep(.04,.25,ph);
    float lip=smoothstep(.74,.88,ph)*(1.-smoothstep(.88,.98,ph));
    float seam=1.-smoothstep(.008,.024+px.x*.6,abs(fract(p.x/3.95+.5)-.5)*3.95);
    float panelVar=(hash12(vec2(floor(p.x/3.95),floor(p.y/3.1))) -.5)*.065;
    c*=1.+res*(-.32*groove+.085*lip)+panelVar-.20*seam*(1.-smoothstep(.06,.28,px.x));
    c*=1.-.10*streak+.05*weather.g;
    bump+=res*(.0048*(smoothstep(.12,.30,ph)-smoothstep(.88,.98,ph)));
  }else if(id==-44.){
    // Vertical-scored warm buff precast concrete (Lot 17).
    float bayW=2.65;
    float jDist=abs(fract(p.x/bayW+.5)-.5)*bayW;
    float joint=1.-smoothstep(.010,.026+px.x*.6,jDist);
    float fineRes=1.-smoothstep(.14,.52,px.x/.33);
    float flute=.5+.5*cos(p.x*(6.2831853/.33));
    float panelVar=(hash12(vec2(floor(p.x/bayW),floor(p.y/3.2))) -.5)*.085;
    float botLip=1.-smoothstep(.02,.13,uv.y);
    float topLip=smoothstep(.87,.96,uv.y);
    c*=1.+panelVar+fineRes*(.048*flute-.024)-.24*joint*(1.-smoothstep(.08,.36,px.x));
    c*=1.-.13*botLip+.05*topLip-.065*streak;
    bump+=fineRes*.0016*flute-.003*joint;
  }else{
    // Smooth bright architectural precast panels (Lot 46).
    float bayW=3.95;
    float jDist=abs(fract(p.x/bayW+.5)-.5)*bayW;
    float joint=1.-smoothstep(.008,.022+px.x*.6,jDist);
    float rev1=1.-smoothstep(.012,.038,abs(uv.y-.16));
    float rev2=1.-smoothstep(.010,.032,abs(uv.y-.86));
    float panelVar=(hash12(vec2(floor(p.x/bayW),floor(p.y/3.1))) -.5)*.042;
    c*=1.+panelVar-.16*joint*(1.-smoothstep(.08,.36,px.x))-.13*max(rev1,rev2*.8);
    c*=1.-.045*streak+.03*weather.r;
    bump-=.0025*max(joint,rev1);
  }
  return c;
}

vec3 parkingBay(vec3 pos,vec3 n,vec3 V,vec2 uv,vec3 params,float dist,float sh,out vec3 nightEmit){
  float openFrac=clamp(params.r,.45,.75);
  float warmth=clamp(params.g,0.,1.);
  float style=clamp(params.b,0.,1.);
  float H=1.32/max(.25,1.-openFrac);
  float sillH=1.02;
  float ceilH=H-.30;
  float f=fract(uv.y);
  float level=floor(uv.y);
  if(f>openFrac+.08){f=0.;level+=1.;}
  f=clamp(f,0.,openFrac);
  float upperLevel=smoothstep(.25,.75,level);
  float y0=sillH+f*H;
  float u0=uv.x;

  vec3 tAxis=normalize(vec3(n.z,0.,-n.x)+vec3(1e-5,0.,0.));
  float intoZ=max(.12,abs(dot(V,n)));
  float slopeU=-dot(V,tAxis)/intoZ;
  float slopeY=-V.y/intoZ;

  float deckDepth=15.5;
  float zCeil=slopeY>.002?(ceilH-y0)/slopeY:1e4;
  float zFloor=slopeY<-.002?(0.-y0)/slopeY:1e4;
  float zSlab=min(deckDepth,min(zCeil,zFloor));
  bool hitCeil=zCeil<deckDepth&&zCeil<=zFloor;
  bool hitFloor=zFloor<deckDepth&&zFloor<zCeil;

  float night=climate.y;
  float cloud=climate.x;
  float day=1.-night;
  float late=lowSun();
  float sunFront=max(0.,dot(n,sun));
  float sunBack=max(0.,dot(-n,sun));
  float frontLight=(.38+.62*sh*sunFront)*mix(1.,1.14,cloud);
  vec3 sunTint=mix(vec3(1.,.96,.90),vec3(1.08,.82,.56),late);
  vec3 skyFill=mix(vec3(.66,.76,.88),vec3(.78,.80,.82),cloud);
  vec3 lampCol=mix(vec3(.86,.94,1.),vec3(1.,.82,.54),warmth);
  float brightDeck=smoothstep(.55,.80,style);

  float uHit=u0+slopeU*zSlab;
  float yHit=y0+slopeY*zSlab;
  float aa=clamp(.0022*(dist+zSlab)*(1.+abs(slopeU)),.008,.24);
  float bayPitch=7.85;

  vec3 dayCol=vec3(.07);
  vec3 nightBase=vec3(.022,.024,.029);
  nightEmit=vec3(0.);

  // Overhead fixture coordinates on the ceiling grid (2 interior rows).
  float luHit=abs((fract((uHit+.5*bayPitch)/bayPitch)-.5)*bayPitch);
  float lzHit=min(abs(zSlab-2.9),abs(zSlab-9.2));
  float lampPool=exp(-(luHit*luHit*.16+lzHit*lzHit*.26));

  if(hitCeil){
    // Visible concrete ceiling soffit with double-T precast ribs.
    float ribPitch=1.65;
    float ribPh=fract(uHit/ribPitch);
    float ribRes=1.-smoothstep(.16,.62,aa/ribPitch);
    float stem=1.-smoothstep(.06,.11,abs(ribPh-.5));
    float groove=smoothstep(.09,.15,abs(ribPh-.5))*(1.-smoothstep(.15,.25,abs(ribPh-.5)));
    vec3 soffit=mix(vec3(.56,.54,.50),vec3(.70,.68,.63),brightDeck);
    soffit*=1.+ribRes*(.10*stem-.24*groove);
    float frontBounce=exp(-zSlab*.26)*(.34+.52*frontLight);
    float farBounce=exp(-(deckDepth-zSlab)*.25)*(.20+.26*sunBack)*(.45+.55*upperLevel);
    float amb=.12+.06*brightDeck;
    vec3 litDay=soffit*(amb*skyFill+frontBounce*mix(skyFill,sunTint,.55*sunFront)+farBounce*mix(skyFill,sunTint,.45*sunBack));
    // Recessed ceiling troffer luminaires.
    float lampBar=(1.-smoothstep(.88-aa,.94+aa,luHit))*(1.-smoothstep(.10-aa*.4,.17+aa*.4,lzHit));
    float dayLamp=(.26+.30*smoothstep(1.4,5.2,zSlab));
    dayCol=litDay+lampCol*(.14*lampPool+dayLamp*lampBar);
    nightBase=soffit*.045;
    nightEmit=lampCol*(.68*lampPool*soffit+1.42*lampBar+.16*soffit);
  }else if(hitFloor){
    // Interior concrete floor deck with painted parking stalls & light pools.
    vec3 deck=mix(vec3(.34,.33,.31),vec3(.42,.41,.38),brightDeck);
    float stallZone=smoothstep(1.0,1.5,zSlab)*(1.-smoothstep(5.2,5.8,zSlab));
    float stripe=1.-smoothstep(.04,.07+aa*.6,abs((fract(uHit/2.75+.5)-.5)*2.75));
    float stripeRes=1.-smoothstep(.14,.55,aa/2.75);
    deck=mix(deck,vec3(.74,.72,.64),stallZone*stripe*stripeRes*.42);
    float frontWash=exp(-zSlab*.32)*(.26+.48*frontLight)*smoothstep(0.,.85,zSlab);
    float farWash=exp(-(deckDepth-zSlab)*.28)*(.16+.22*sunBack)*(.4+.6*upperLevel);
    dayCol=deck*(.09*skyFill+frontWash*mix(skyFill,sunTint,.5*sunFront)+farWash*skyFill)+lampCol*.08*lampPool;
    nightBase=deck*.035;
    nightEmit=lampCol*(.46*lampPool*deck+.09*deck);
  }else{
    // Ray crosses the full deck to the far perimeter.
    // Far perimeter piers divide the backlit strip into real structural bays.
    float farPier=1.-smoothstep(.36,.42+aa*.5,abs((fract(uHit/bayPitch+.5)-.5)*bayPitch));
    if(yHit>sillH&&farPier<.5){
      // Open backlit sky/horizon gap on upper decks; shadowed street/interior backdrop on Level 0.
      float gapMask=smoothstep(sillH,sillH+.14,yHit)*smoothstep(ceilH,ceilH-.12,yHit);
      float elev=sat((yHit-sillH)/max(.3,ceilH-sillH));
      vec3 horizonSky=mix(vec3(.62,.69,.76),vec3(.50,.66,.86),smoothstep(.25,1.,elev));
      horizonSky=mix(horizonSky,vec3(.74,.76,.78),cloud*.75);
      horizonSky=mix(horizonSky,vec3(1.,.78,.54),late*(.38+.35*sunBack));
      // Lower portion of upper-level gaps glimpses distant treeline/buildings before clear sky.
      vec3 distContext=mix(vec3(.24,.26,.24),vec3(.34,.36,.35),brightDeck)*(.7+.3*sunBack);
      vec3 upperGap=mix(distContext,horizonSky*(.74+.24*sunBack),smoothstep(.12,.52,elev));
      // Ground floor looks across dark interior drive aisle & street-level shade, not open zenith sky.
      vec3 groundBack=mix(vec3(.11,.11,.11),vec3(.28,.29,.29)*(.75+.35*sunBack),smoothstep(.32,.92,elev));
      vec3 backLight=mix(groundBack,upperGap,upperLevel);
      vec3 farDark=vec3(.12,.12,.11);
      dayCol=mix(farDark,backLight,gapMask*(.62+.22*brightDeck))+lampCol*.05*lampPool;
      nightBase=mix(vec3(.02,.022,.026),vec3(.042,.054,.088),gapMask*upperLevel);
      nightEmit=lampCol*(.22*lampPool*(1.-.45*upperLevel*gapMask)+.07);
    }else{
      // Opposite spandrel parapet or far-perimeter pier in silhouette.
      vec3 wall=mix(vec3(.21,.20,.19),vec3(.29,.28,.26),brightDeck);
      dayCol=wall*(.14*skyFill+.16*exp(-abs(yHit-sillH)*2.5)*skyFill)+lampCol*.04*lampPool;
      nightBase=wall*.03;
      nightEmit=lampCol*(.24*lampPool*wall+.06*wall);
    }
  }

  // Intersect 2 rows of 3D shadowed interior concrete columns & drop-beams
  // from back to front so foreground columns cleanly occlude background rows.
  float zBest=zSlab;
  for(int row=0;row<2;row++){
    float zRow=row==0?10.4:4.7;
    float uOff=row==0?5.75:2.05;
    float zFront=zRow-.28,zBack=zRow+.28;
    if(zFront>=zBest)continue;

    // Overhead transverse concrete drop-beam spanning between columns.
    float yBeam=y0+slopeY*zFront;
    if(yBeam>ceilH-.44&&yBeam<=ceilH+.02){
      float beamLight=exp(-zFront*.25)*(.20+.35*frontLight);
      vec3 beamTint=mix(vec3(.38,.37,.35),vec3(.48,.46,.43),brightDeck);
      float beamPool=exp(-pow(abs(zFront-2.9),2.)*.32);
      dayCol=beamTint*(.14*skyFill+beamLight*mix(skyFill,sunTint,.4*sunFront))+lampCol*.06*beamPool;
      nightBase=beamTint*.035;
      nightEmit=lampCol*(.38*beamPool*beamTint+.09*beamTint);
    }

    // Exact 2D ray-box intersection against the nearest interior column in (u, z).
    float uMid=u0+slopeU*zRow+uOff;
    float cU=floor(uMid/bayPitch+.5)*bayPitch;
    float du0=u0+uOff-cU;
    float hw=.31;
    float invS=abs(slopeU)>.001?1./slopeU:1e5;
    float t1=(-hw-du0)*invS;
    float t2=( hw-du0)*invS;
    float zUmin=min(t1,t2),zUmax=max(t1,t2);
    float zEnter=max(zFront,zUmin);
    float zExit=min(zBack,zUmax);
    if(zEnter<zExit&&zEnter>0.&&zEnter<zBest){
      float yCol=y0+slopeY*zEnter;
      if(yCol>=0.&&yCol<=ceilH){
        bool sideFace=zUmin>zFront;
        float colAO=.76+.24*smoothstep(0.,.65,yCol)*smoothstep(ceilH,ceilH-.55,yCol);
        vec3 colMat=mix(vec3(.44,.43,.40),vec3(.54,.52,.48),brightDeck)*colAO;
        // Subtle safety bumper band near the base of interior columns.
        if(yCol<.92&&yCol>.58)colMat=mix(colMat,vec3(.58,.46,.22),.35);
        float cFront=exp(-zEnter*.26)*(.22+.44*frontLight);
        float cBack=exp(-(deckDepth-zEnter)*.24)*(.22+.26*sunBack);
        float sideShade=sideFace?(.62+.38*smoothstep(zFront,zBack,zEnter)):1.;
        float colLamp=exp(-pow(abs(zEnter-2.9),2.)*.24);
        vec3 colDay=colMat*(.11*skyFill+(sideFace?(.45*cFront+.75*cBack):cFront)*mix(skyFill,sunTint,.45*sunFront))*sideShade+lampCol*.05*colLamp;
        vec3 colNight=colMat*.032;
        vec3 colEmit=lampCol*(.38*colLamp*colMat+.08*colMat)*sideShade;
        float edgeCov=smoothstep(0.,clamp(.0022*(dist+zEnter),.008,.07),zExit-zEnter);
        dayCol=mix(dayCol,colDay,edgeCov);
        nightBase=mix(nightBase,colNight,edgeCov);
        nightEmit=mix(nightEmit,colEmit,edgeCov);
        if(edgeCov>.92)zBest=zEnter;
      }
    }
  }

  // Ground the recessed opening into the physical sill & lintel reveals.
  float rimAO=.72+.28*smoothstep(0.,.14,y0-sillH)*smoothstep(0.,.18,ceilH-y0);
  dayCol*=rimAO;
  nightEmit*=mix(.65,1.,rimAO);

  // Subtle exterior tensioned safety cables (classic/deep decks) or upper
  // architectural slatted screen (Lot 67 Linden), strictly pixel-filtered.
  if(style<.65){
    float cablePitch=.24;
    float py=max(fwidth(y0),.001);
    float cableZone=step(sillH+.06,y0)*step(y0,sillH+.82);
    float cDist=abs(fract((y0-sillH)/cablePitch)-.5)*cablePitch;
    float cable=(1.-smoothstep(.007,.014+py*.7,cDist))*(1.-smoothstep(.018,.075,py))*cableZone;
    vec3 wireDay=vec3(.52,.53,.54)*(.55+.45*frontLight);
    dayCol=mix(dayCol,wireDay,cable*.55);
    nightBase=mix(nightBase,vec3(.04),cable*.45);
    nightEmit*=1.-cable*.4;
  }else if(style>.85){
    // Upper architectural vertical bronze-slat screen near soffit (Lot 67).
    float pxU=max(fwidth(u0),.001);
    float screenZone=smoothstep(ceilH-.58,ceilH-.50,y0);
    float slat=1.-smoothstep(.032,.048+pxU*.6,abs(fract(u0/.18)-.5)*.18);
    float slatCov=mix(.36,slat,1.-smoothstep(.04,.16,pxU))*screenZone;
    vec3 slatDay=vec3(.32,.30,.27)*(.55+.55*frontLight);
    dayCol=mix(dayCol,slatDay,slatCov*.78);
    nightBase=mix(nightBase,vec3(.03),slatCov*.7);
    nightEmit*=1.-slatCov*.65;
  }

  return mix(dayCol,nightBase,night);
}
`;
