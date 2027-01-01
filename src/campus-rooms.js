// Street-scale rooms. Intersect a bounded vertical slab, back wall and
// two furnishing planes. X and elevation are shared by adjacent panes,
// including transoms. Only private rooms key furniture off an opening.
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
  bool retail=s>=11.,coffee=s==11.,scoop=s==12.,store=s==13.,tea=s==14.;
  bool books=s==3.||s==4.||s==5.,dorm=s==8.,lounge=s==1.||s==7.||s==10.;
  float base=s==1.?4.26:coffee?4.56:scoop?7.78:store?3.46:tea?7.45:s==7.?8.02:0.;
  float rise=max(3.12,height+.88);
  if(base>0.){
    p.y-=base;
    rise=s==1.?3.504:s==7.?4.76:3.58;
  }else{
    p.y=(1.-pane.y)*height+(height>2.5?.19:.81);
  }
  if(dorm)p.x+=seed*6.;
  float rear=retail?4.65:dorm?3.72:s==2.?7.7:6.16;
  float up=clamp(p.y,.001,rise-.001);
  float stop=min(rear,(slope.y>0.?up:rise-up)/max(.00001,abs(slope.y)));
  vec2 back=p-slope*stop;
  float aa=clamp(.0011*(range+stop)*(1.+length(slope)),.004,.103);
  float pitch=retail?3.15:books?3.46:4.18;
  vec2 q=vec2(bayX(back.x,pitch),back.y);
  float bay=floor(back.x/pitch+.5);
  float var=hash12(vec2(bay,s));
  vec3 timber=vec3(.346,.237,.161),iron=vec3(.102,.113,.115);
  vec3 glow=vec3(1.08,.953,.74);
  vec3 plaster=vec3(.49,.451,.392);
  vec3 c=plaster;
  if(stop<rear){
    vec2 cell=abs(vec2(bayX(back.x,1.38),bayX(stop,1.22)));
    if(slope.y<0.){
      float grid=1.-smoothstep(.043-aa,.043+aa,min(cell.x,cell.y));
      c=mix(plaster*1.03,s==1.||s==2.?timber:plaster*.71,grid);
      float strip=deskMask(cell-vec2(.345,.305),vec2(.24,.045),aa);
      float coffer=s==1.?0.:retail?.22:.062;
      c+=glow*coffer*(.66*strip+.14*exp(-5.*length(cell-vec2(.345,.305))))*(1.-smoothstep(12.,30.,range));
    }else{
      c=mix(timber*.88,plaster*.62,retail||s==6.?1.:.25);
      c*=.56+.48*smoothstep(.02,1.1,abs(stop-1.71)+.27*abs(q.x));
      c+=.14*exp(-stop*.83);
    }
  }else if(books){
    // Book stacks and pale limestone piers behind the reading tables.
    float row=q.y*2.95;
    vec2 slot=vec2(q.x*13.+floor(row)*.3,row);
    float book=hash12(floor(slot)+bay);
    vec3 spine=mix(vec3(.153,.19,.193),vec3(.523,.343,.215),book);
    float cover=deskMask(fract(slot)-vec2(.5,.44),vec2(.43,.286+.096*book),min(.25,aa*4.));
    vec3 stack=mix(timber*.52,spine,cover);
    stack+=.082*smoothstep(.85,.99,fract(row));
    c=mix(plaster,stack,furnishing(q,0.,1.25,1.53,1.25,aa));
    if(s==5.)c=mix(c,vec3(.253,.354,.39),furnishing(q,0.,2.38,1.28,.48,aa));
  }else if(retail||s==1.){
    c=coffee?vec3(.085,.32,.287):tea?vec3(.644,.534,.46):scoop?vec3(.34,.534,.437):plaster;
    if(store){
      c=mix(c,vec3(.52,.074,.074),furnishing(q,0.,2.38,1.54,.24,aa));
    }else{
      vec2 board=vec2(bayX(q.x,.89),q.y-2.17);
      c=mix(c,timber,furnishing(q,0.,1.12,1.54,.51,aa));
      float menu=deskMask(board,vec2(.39,.46),aa);
      if((s==1.&&mod(bay,3.)!=0.)||(retail&&mod(bay,2.)==0.)){
        menu=0.;
        c=mix(c,timber,furnishing(q,0.,2.04,1.31,.51,aa));
        c=mix(c,mix(vec3(.165,.254,.31),vec3(.347,.425,.446),smoothstep(1.68,2.57,q.y)),furnishing(q,0.,2.04,1.25,.463,aa));
      }
      float line=deskMask(vec2(board.x,bayX(board.y,.105)),vec2(.28,.012),aa);
      c=mix(c,iron+line*vec3(.46,.398,.31),menu);
      c+=glow*.29*furnishing(q,0.,1.58,1.51,.026,aa);
    }
  }else{
    // Red Gym ironwork, campus display cases and wood-panelled offices.
    c=mix(c,timber*.81,1.-smoothstep(.96,1.01,q.y));
    vec2 frame=q-vec2(.26,1.85);
    c=mix(c,iron,deskMask(frame,vec2(.94,.603),aa));
    vec3 art=mix(vec3(.29,.38,.41),vec3(.53,.263,.16),var);
    c=mix(c,art*(.83+.23*smoothstep(-.21,.23,frame.y+.16*sin(frame.x*7.))),deskMask(frame,vec2(.865,.53),aa));
    if(s==2.){
      float brace=abs(abs(q.x)-1.98+.67*max(0.,q.y-1.22));
      c=mix(c,iron,1.-smoothstep(.06-aa,.06+aa,brace));
    }
  }
  c*=.69+.38*smoothstep(0.,1.76,back.y);
  if(stop>3.04){
    // A second layer sits well in front of the wall.
    vec2 f=p-slope*3.04;
    float x=bayX(f.x,pitch);
    vec2 v=vec2(x,f.y);
    if(store){
      float rail=furnishing(v,0.,1.96,1.52,.019,aa);
      c=mix(c,iron,rail);
      vec2 shirt=vec2(bayX(f.x,.63),f.y-1.44);
      float code=hash12(vec2(floor(f.x/.63+.5),7.));
      vec3 cotton=code>.64?vec3(.65,.63,.6):code<.2?iron:vec3(.684,.084,.097);
      float cloth=max(deskMask(shirt,vec2(.193,.385),aa),furnishing(shirt,0.,.24,.295,.112,aa));
      c=mix(c,cotton*(.9+.105*sin(shirt.x*54.)),cloth);
      c+=.28*furnishing(shirt,0.,.133,.127,.042,aa);
    }else if(retail||s==1.){
      float top=scoop||tea?1.28:1.04;
      float panel=abs(bayX(f.x,.28));
      vec3 front=scoop?vec3(.69,.649,.534):timber*(.85+.24*smoothstep(.012,.04,panel));
      if(scoop){
          vec2 dotUV=vec2(bayX(f.x+.42*floor(f.y*2.9),.78),bayX(f.y,.345));
          front*=.75+.25*smoothstep(.073,.114,length(dotUV));
        }
      if(scoop||tea){
        float bin=hash12(vec2(floor(f.x*3.),s));
        vec3 pastry=mix(vec3(.68,.414,.216),vec3(.91,.794,.599),bin);
        front=mix(front,pastry,smoothstep(.72,.78,f.y));
        front=mix(front,vec3(.318,.434,.447)+.32*smoothstep(.84,1.29,f.y),smoothstep(.91,.96,f.y));
        front+=glow*(.42*smoothstep(1.21,1.28,f.y)+.24*exp(-43.*abs(f.y-.94)));
        front*=.48+.52*smoothstep(.012,.035,abs(bayX(f.x,1.76)));
        if(tea&&f.y>.58){
          vec2 tray=vec2(bayX(f.x,.197),bayX(f.y-.73,.22));
          float bun=1.-smoothstep(.061-aa,.083+aa,length(tray*vec2(.87,1.29)));
          front=mix(vec3(.183,.121,.09),pastry,bun)*(.86+.17*bin);
          front+=glow*.34*smoothstep(.077,.108,abs(tray.y));
        }
      }else{
        float machine=step(.5,mod(floor(f.x/pitch+.5),2.));
        c=mix(c,coffee?vec3(.786,.372,.086):iron,machine*furnishing(v,.61,1.27,.442,.212,aa));
        c+=.37*machine*furnishing(v,.61,1.43,.411,.031,aa);
        c=mix(c,iron,furnishing(v,-.54,1.35,.126,.31,aa));
      }
      c=mix(c,front,1.-smoothstep(top-aa,top+aa,f.y));
      c+=glow*.36*(1.-smoothstep(.012,.044,abs(f.y-top)));
    }else if(dorm){
      float post=furnishing(abs(v),1.02,1.031,.045,1.03,aa);
      c=mix(c,timber*1.27,max(post,furnishing(v,0.,1.39,1.06,.105,aa)));
      c=mix(c,mix(vec3(.192,.298,.349),vec3(.597,.334,.213),seed),furnishing(v,0.,1.6,1.,.127,aa));
      c=mix(c,plaster*1.44,furnishing(v,-.71,1.785,.272,.077,aa));
    }else{
      vec3 fabric=lounge?vec3(.411,.143,.113):s==6.?vec3(.56,.122,.134):vec3(.142,.229,.247);
      c=mix(c,fabric,furnishing(v,0.,.59,lounge?1.269:.753,.443,aa));
      c=mix(c,iron,furnishing(v,0.,.164,1.19,.068,aa));
    }
  }
  if(stop>1.71){
    vec2 f=p-slope*1.71;
    vec2 v=vec2(bayX(f.x,books?2.78:2.42),f.y);
    if(!scoop&&!tea&&s!=7.){
      float w=books?.993:store?.842:coffee?.372:.582;
      float legs=furnishing(abs(v),w*.81,.371,.039,.37,aa);
      c=mix(c,iron,legs);
      c=mix(c,timber*1.53,furnishing(v,0.,.774,w,.048,aa));
      c+=.134*furnishing(v,0.,.808,w,.012,aa);
      if(books||s==9.){
        c=mix(c,vec3(.651,.478,.201),furnishing(v,0.,1.038,.019,.235,aa));
        c=mix(c,s==3.?vec3(.083,.413,.242):plaster*1.27,furnishing(v,0.,1.29,.212,.073,aa));
        c+=glow*.58*furnishing(v,0.,1.219,.206,.018,aa);
      }else if(store){
        for(int i=0;i<3;i++){
          float y=.89+float(i)*.116;
          c=mix(c,i==1?plaster*1.25:vec3(.63,.085,.089),furnishing(abs(v),.34,y,.26,.05,aa));
        }
      }else{
        vec2 chair=vec2(abs(v.x)-.713,v.y);
        c=mix(c,iron,furnishing(chair,0.,.444,.18,.039,aa));
        c=mix(c,lounge?vec3(.52,.177,.109):timber,furnishing(chair,.148,.733,.048,.282,aa));
        c=mix(c,iron,furnishing(chair,.12,.226,.024,.215,aa));
      }
    }
    vec2 bulb=v-vec2(0.,rise-.94);
    float radius=length(bulb);
    c=mix(c,iron,furnishing(bulb,0.,.54,.013,.48,aa));
    c+=glow*(.18*exp(-radius*5.7)+.69*(1.-smoothstep(.114-aa,.114+aa,radius)))*(1.-smoothstep(15.,35.,range));
  }
  return c*(.965+.111*exp(-stop*.55))*(s==1.?.82:1.);
}
`;
