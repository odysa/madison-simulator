// Architectural 3D interior-mapped rooms behind campus and street glazing.
// Analytically intersects ceiling, floor, 3D side return walls or structural
// columns, and a deeply recessed rear wall with depth falloff, corner AO, and
// warm architectural fixtures. Kept in lockstep with campusRoomWGSL in
// src/native-surface.js for WebGPU <-> WebGL 2 parity.
export const campusRooms=`
float deskMask(vec2 uv,vec2 halfSize,float aa){
  vec2 d=abs(uv)-halfSize;
  return 1.-smoothstep(-aa,aa,max(d.x,d.y));
}
float bayX(float x,float pitch){return (fract(x/pitch+.5)-.5)*pitch;}
float furnishing(vec2 q,float x,float y,float w,float h,float aa){
  return deskMask(q-vec2(x,y),vec2(w,h),aa);
}
vec3 campusRoom(float s,vec2 p,vec2 slope,float height,vec2 pane,float seed,float range){
  bool lakeview=s==1.,armory=s==2.;
  bool books=s==3.||s==4.||s==5.;
  bool grainger=s==6.,commons=s==7.,dorm=s==8.,bascom=s==9.,usouth=s==10.;
  bool retail=s>=11.,coffee=s==11.,scoop=s==12.,store=s==13.,tea=s==14.;
  bool openHall=lakeview||armory||commons||usouth||grainger;

  // Derive local floor height from the surveyed elevation on Memorial Union
  // Lakeview (so transoms stay continuous across rails) and from each opening
  // elsewhere so hillside buildings (The Nick, University Ave, etc.) never
  // project below floor level.
  float rise=max(3.25,height+.82);
  if(lakeview&&p.y>3.9&&p.y<8.1){
    p.y-=4.26;
    rise=3.504;
  }else if(retail&&height<1.35){
    // Storefront transom above a ground-floor door/window bay.
    p.y=max(2.25,3.52-pane.y*height);
    rise=3.62;
  }else{
    p.y=(1.-pane.y)*height+(height>2.35?.14:.76);
    rise=max(3.35,height+(height>2.35?.72:1.05));
  }
  if(dorm)p.x+=seed*5.7;

  float bayW=openHall?4.8:books?3.9:dorm?3.3:retail?3.6:4.1;
  float halfW=bayW*.5;
  float rear=lakeview?7.2:openHall?6.6:books?5.8:dorm?3.8:retail?4.9:5.6;
  float up=clamp(p.y,.01,rise-.01);

  // Intersect floor/ceiling and 3D bay side planes (solid partition walls for
  // enclosed rooms/shops; recurring 3D structural columns for open halls).
  float tVert=abs(slope.y)>.0001?(slope.y>0.?up:rise-up)/abs(slope.y):rear+1.;
  float lx=bayX(p.x,bayW);
  float tSide=rear+1.;
  bool hitPier=false;
  if(abs(slope.x)>.0002){
    float dirX=-slope.x;
    float t0=(halfW-sign(dirX)*lx)/abs(dirX);
    if(t0>.04&&t0<rear){
      if(!openHall){
        tSide=t0;hitPier=true;
      }else{
        // Open halls use deep architectural columns every 2.85 m instead of
        // opaque walls so sightlines stay spacious with crisp 3D parallax.
        float stepT=bayW/abs(dirX);
        for(int k=0;k<3;k++){
          float tc=t0+float(k)*stepT;
          if(tc>=rear)break;
          float colCell=fract(tc/2.85);
          if(colCell<.24){tSide=tc;hitPier=true;break;}
        }
      }
    }
  }

  float tHit=min(rear,min(tVert,tSide));
  bool isVert=tVert<=tSide&&tVert<rear;
  bool isCeil=isVert&&slope.y<0.;
  bool isFloor=isVert&&slope.y>=0.;
  bool isSide=!isVert&&hitPier&&tSide<rear;

  vec2 hit=p-slope*tHit;
  float hx=bayX(hit.x,bayW);
  float bay=floor(hit.x/bayW+.5);
  float vSeed=hash12(vec2(bay,s));
  float aa=clamp(.0011*(range+tHit)*(1.+length(slope)),.004,.095);

  // Architectural palette (calibrated for physical glass transmission; never
  // chalky white or saturated cartoon primaries).
  vec3 oak=vec3(.235,.156,.098);
  vec3 darkOak=vec3(.138,.092,.061);
  vec3 stone=vec3(.285,.264,.234);
  vec3 warmWall=vec3(.315,.282,.236);
  vec3 slate=vec3(.165,.176,.186);
  vec3 iron=vec3(.078,.084,.088);
  vec3 lampWarm=vec3(1.05,.86,.58);
  vec3 lampClean=vec3(.96,.92,.82);
  vec3 lampTint=commons||grainger||books?mix(lampWarm,lampClean,.48):lampWarm;

  // Overhead fixture grid used both on the ceiling and for soft light pools
  // cast across walls, piers and floors.
  float lPitchX=openHall?2.4:1.9;
  float lPitchZ=openHall?2.35:1.85;
  vec2 lCell=vec2(bayX(hit.x,lPitchX),bayX(tHit-1.15,lPitchZ));
  float lDist=length(lCell);
  float pool=exp(-lDist*lDist*.82)*(1.-smoothstep(18.,44.,range));

  vec3 c=warmWall;
  if(isCeil){
    // Coffered timber ceiling grid (Lakeview, Armory, Union South, Bascom) or
    // sleek dark architectural acoustic/slat ceiling (The Nick, libraries, retail).
    vec2 grid=abs(vec2(bayX(hit.x,1.42),bayX(tHit,1.34)));
    float beamW=lakeview||armory?.068:.036;
    float beam=1.-smoothstep(beamW-aa,beamW+aa,min(grid.x,grid.y));
    vec3 deck=lakeview?vec3(.215,.184,.145):commons||retail?vec3(.145,.148,.152):
      armory?vec3(.185,.145,.112):vec3(.245,.236,.218);
    vec3 rib=lakeview||armory||usouth?darkOak:slate*.78;
    c=mix(deck,rib,beam);
    // Crisp recessed architectural downlights or linear troffers.
    float can=1.-smoothstep(.072-aa,.115+aa,lDist);
    float strip=deskMask(lCell,vec2(.42,.042),aa);
    float linearStyle=commons||grainger||books?1.:0.;
    float fixture=mix(can,strip,linearStyle)*smoothstep(.35,.95,tHit);
    float halo=exp(-lDist*3.8)*.16*smoothstep(.35,.95,tHit);
    c+=lampTint*(fixture*.88+halo)*(1.-smoothstep(18.,46.,range));
  }else if(isFloor){
    // Hardwood plank flooring or architectural terrazzo with realistic depth
    // shading and soft overhead light pools.
    float plank=hash12(vec2(floor(hit.x*4.2),floor(tHit*.65)));
    float seam=1.-smoothstep(.01,.04+aa,abs(fract(hit.x*4.2)-.5));
    vec3 woodFloor=vec3(.175,.124,.082)*(.86+.22*plank)*(1.-.18*seam);
    vec3 stoneFloor=vec3(.155,.152,.148)*(.92+.14*hash12(floor(vec2(hit.x,tHit)*.9)));
    c=mix(woodFloor,stoneFloor,commons||books||grainger||usouth?.82:.15);
    c*=.72+.36*pool;
  }else if(isSide){
    // 3D side return walls and structural piers/columns.
    float wainscot=1.-smoothstep(1.12-aa,1.18+aa,hit.y);
    float rail=1.-smoothstep(.02,.048+aa,abs(hit.y-1.17));
    if(openHall){
      // Oak-clad columns (Lakeview/Union South) or poured concrete/steel piers (Nick/Armory).
      vec3 pierCol=lakeview||usouth?oak:armory?vec3(.205,.125,.092):vec3(.225,.222,.215);
      float band=1.-smoothstep(.018,.045+aa,min(abs(hit.y-1.17),abs(hit.y-(rise-.32))));
      c=mix(pierCol,darkOak*.75,band*.65);
    }else{
      vec3 sideWall=books?stone:retail?mix(warmWall,oak,.28):warmWall*.9;
      c=mix(sideWall,darkOak,wainscot*(lakeview||bascom||coffee?.85:.35));
      c=mix(c,iron,rail*.35);
    }
    c*=.68+.34*exp(-abs(hit.y-1.65)*.38)*(.75+.25*pool);
  }else{
    // Deep recessed architectural back wall.
    float colPilaster=1.-smoothstep(.16-aa,.21+aa,halfW-abs(hx));
    float wainscot=1.-smoothstep(1.14-aa,1.20+aa,hit.y);
    float rail=1.-smoothstep(.018,.048+aa,abs(hit.y-1.19));
    float crown=smoothstep(rise-.26,rise-.16,hit.y);
    if(books){
      // Deep architectural library stacks: finely varied muted cloth & leather
      // book spines set into dark oak shelving between limestone piers.
      float shelfY=hit.y*2.85;
      float shelfRow=floor(shelfY);
      float bookX=hx*14.5+shelfRow*.37;
      float bHash=hash12(vec2(floor(bookX)+bay*19.,shelfRow+s*7.));
      float bTone=hash12(vec2(floor(bookX)*1.7,shelfRow*3.1));
      vec3 spine=mix(vec3(.11,.13,.15),vec3(.31,.21,.14),bHash);
      spine=mix(spine,vec3(.24,.11,.10),step(.78,bTone)*.65);
      spine=mix(spine,vec3(.16,.21,.16),step(.88,fract(bHash*5.3))*.65);
      float shelfBoard=1.-smoothstep(.04,.11,fract(shelfY));
      float gap=smoothstep(.04,.14,abs(fract(bookX)-.5));
      float bookH=step(fract(shelfY),.72+.16*bTone);
      vec3 stack=mix(darkOak*.65,spine*(.78+.28*gap),bookH*(1.-shelfBoard));
      stack=mix(stack,darkOak*.9,shelfBoard);
      float caseMask=furnishing(vec2(hx,hit.y),0.,1.24,halfW-.28,1.22,aa);
      c=mix(stone*.92,stack,caseMask);
      c=mix(c,stone*.85,colPilaster);
    }else if(lakeview){
      // Memorial Union Lakeview Lounge (matches src/rathskeller-lake.js):
      // warm oak wainscoting, dark oak trim rail, warm cream-stone upper wall,
      // recessed oak-framed architectural niches and warm indirect cove wash.
      c=mix(warmWall*.94,oak,wainscot);
      c=mix(c,darkOak,rail);
      // Warm architectural cove strip near ceiling & subtle framed timber panels.
      float niche=furnishing(vec2(hx,hit.y),0.,2.06,halfW-.72,.58,aa);
      float frameOut=furnishing(vec2(hx,hit.y),0.,2.06,halfW-.64,.65,aa)-niche;
      vec3 artGrad=mix(vec3(.185,.155,.122),vec3(.265,.225,.175),smoothstep(1.5,2.6,hit.y));
      artGrad*=.88+.16*sin(hx*1.8+bay*2.3);
      c=mix(c,artGrad,niche*.72);
      c=mix(c,darkOak,frameOut*.85);
      c=mix(c,oak*.82,colPilaster);
      // Warm indirect cove uplight & backlit counter depth in center bays.
      float cove=exp(-abs(hit.y-(rise-.34))*6.5)*.22;
      c+=lampWarm*cove;
    }else if(commons||grainger||usouth){
      // Modern collegiate athletics/commons (The Nick, Grainger, Union South):
      // clean muted stone/concrete wall, warm wood acoustic accent band, dark
      // structural mullions & linear cove lighting (zero cartoon red sofas!).
      vec3 wallBase=commons?vec3(.215,.222,.228):stone;
      float woodBand=smoothstep(.88,.96,hit.y)*(1.-smoothstep(2.25,2.34,hit.y));
      float slat=.88+.12*sin(hx*28.);
      vec3 accentWood=oak*slat;
      c=mix(wallBase,accentWood,woodBand*(commons?.75:.55));
      c=mix(c,slate*.72,1.-smoothstep(.82,.88,hit.y));
      c=mix(c,slate*.85,colPilaster);
      float cove=exp(-abs(hit.y-2.34)*9.)*.24+exp(-abs(hit.y-(rise-.28))*7.)*.18;
      c+=lampTint*cove;
    }else if(armory){
      // Red Gym / Armory: deep heritage masonry, dark timber wainscot, dark
      // structural iron cross-bracing.
      vec3 brickWall=vec3(.245,.142,.105)*(.9+.12*hash12(floor(vec2(hx*3.,hit.y*6.))));
      c=mix(brickWall,darkOak,wainscot);
      float brace=abs(abs(hx)-halfW+.62*max(0.,hit.y-1.1));
      c=mix(c,iron,1.-smoothstep(.055-aa,.075+aa,brace));
      c=mix(c,darkOak*.85,colPilaster);
    }else if(retail){
      // State Street & University Ave storefronts: recessed architectural
      // shelving/counters and warm wall washes (no flat MS-Paint sprites).
      vec3 tintWall=coffee?vec3(.205,.188,.168):scoop?vec3(.245,.268,.258):
        store?vec3(.255,.225,.192):vec3(.268,.224,.182);
      c=mix(tintWall,darkOak,wainscot*.92);
      c=mix(c,darkOak*.75,rail);
      // Recessed warm-lit shelving bays (books, mugs, bottles, goods).
      float shelfY=hit.y*2.4;
      float shelfLine=1.-smoothstep(.04,.11,fract(shelfY));
      float itemHash=hash12(vec2(floor(hx*7.5+bay*11.),floor(shelfY)));
      float itemOcc=step(.28,itemHash)*step(fract(shelfY),.66)*smoothstep(1.22,1.3,hit.y)*(1.-smoothstep(2.45,2.55,hit.y));
      vec3 itemCol=mix(vec3(.19,.16,.13),vec3(.34,.26,.19),fract(itemHash*4.7));
      float bayRecess=furnishing(vec2(hx,hit.y),0.,1.9,halfW-.38,.66,aa);
      c=mix(c,mix(tintWall*.76,itemCol,itemOcc),bayRecess*.85);
      c=mix(c,darkOak*.82,shelfLine*bayRecess);
      c=mix(c,darkOak*.85,colPilaster);
      float underShelf=exp(-abs(hit.y-1.26)*8.)*.24+exp(-abs(hit.y-2.55)*7.)*.22;
      c+=lampWarm*underShelf*bayRecess;
    }else{
      // Bascom Hall & dorm rooms: classic muted plaster, dark walnut wainscot,
      // subtle architectural molding and soft interior depth.
      c=mix(warmWall*(.88+.12*vSeed),darkOak,wainscot*(bascom?.9:.45));
      c=mix(c,darkOak*.75,rail*(bascom?1.:.4));
      c=mix(c,stone*.78,colPilaster*(bascom?.9:.45));
    }
    c=mix(c,darkOak*.72,crown*.65);
    // Soft warm wall-wash from overhead recessed lights.
    float wash=exp(-lCell.x*lCell.x*1.1)*exp(-abs(hit.y-(rise-.75))*.95);
    c+=lampTint*wash*.18;
  }

  // Subtle recessed dark-wood service counter silhouette (only for cafes/retail
  // and Lakeview center bays, with soft shading—never cardboard stick figures).
  if((retail||lakeview)&&tHit>3.15){
    vec2 mid=p-slope*3.15;
    float counterH=1.02;
    if(mid.y<counterH+.04){
      float mask=1.-smoothstep(counterH-aa,counterH+aa,mid.y);
      float slat=.9+.1*sin(mid.x*18.);
      vec3 die=darkOak*slat*(.68+.32*smoothstep(0.,counterH,mid.y));
      float topEdge=1.-smoothstep(.008,.038+aa,abs(mid.y-counterH));
      vec3 counterCol=mix(die,oak*1.18+lampWarm*.08,topEdge);
      c=mix(c,counterCol,mask*(lakeview?.72:.88));
    }
  }

  // Subtle soft suspended pendant glow (Lakeview & cafes only — delicate warm
  // orb & thin rod at z=1.9m, properly depth-tested against ceiling/columns).
  if((lakeview||coffee||tea)&&tHit>1.95){
    vec2 pend=p-slope*1.95;
    float px=bayX(pend.x,lakeview?3.4:2.8);
    float py=pend.y-(rise-.78);
    float rad=length(vec2(px,py));
    float rod=deskMask(vec2(px,pend.y-(rise-.38)),vec2(.009,.38),aa);
    float shadeCap=deskMask(vec2(px,py-.055),vec2(.075,.024),aa);
    float orb=1.-smoothstep(.042-aa,.062+aa,rad);
    float softGlow=exp(-rad*8.5)*.22;
    float nearFade=1.-smoothstep(16.,38.,range);
    c=mix(c,iron,max(rod*.65,shadeCap*.8)*nearFade);
    c+=lampWarm*(orb*.72+softGlow)*nearFade;
  }

  // True 3D box ambient occlusion (floor/ceiling/wall seams) + natural
  // window-to-depth daylight falloff so rooms read as deep 3D volumes.
  float aoY=smoothstep(0.,.38,hit.y)*smoothstep(0.,.38,rise-hit.y);
  float aoZ=isVert||isSide?smoothstep(0.,.55,rear-tHit):1.;
  float aoX=isSide?1.:smoothstep(0.,.36,halfW-abs(hx));
  float ao=(.64+.36*aoY)*(.76+.24*aoZ)*(.82+.18*aoX);
  float depthFalloff=.38+.62*exp(-tHit*.21);
  return c*ao*depthFalloff;
}
`;
