// Profiles for the longer approaches visible from the central campus.
// Survey coordinates are metres. Each pair is [station, centerline].
// Positive offsets point to the right of the designated travel direction.
// The same function shades both the ground and the strip underneath paint.
export const roads={
  university:[[-819,398.9],[-803.6,400.5],[-789.4,401.1],[-732.7,401.4],[-592.2,403.7],
    [-480.6,404.6],[-342.5,406.2],[-64.2,411.8],[28.8,414.1],[196.7,417.6],
    [217.2,417.4],[339.1,420.4]],
  johnson:[[-579,529],[-558.6,532.7],[-538.1,534.9],[-523.5,535.7],[-481.3,536.2],
    [-467.3,536],[-332.7,539.9],[-272.8,540.5],[-209.9,542.6],[-79.1,545.3],
    [-46.1,545.4],[142.2,549.4],[206.1,550.6],[217.5,550.6],[370.4,554.5],[432.6,555.8]],
  langdon:[[-49.4,125.9],[96.3,128.7],[226,132],[260.5,133.2],[370.1,135.3]],
  park:[[9,-50.6],[23.1,-48],[28.2,-48],[114.3,-49.2],[233.2,-51.3],[260.7,-51.1],
    [302.8,-52],[315.9,-53.2],[372.5,-53.1],[379.4,-52.8],[398,-51.1],[412.1,-51.2]],
  southbound:[[412.1,-51.2],[423.2,-55.1],[433.6,-57.4],[487.6,-58.3],[495.9,-58.9],
    [508.6,-60.5],[534.1,-65.3],[555.8,-70.9],[582.5,-74],[590.6,-74.4],
    [661,-75.4],[670.7,-76.3]],
  northbound:[[412.1,-51.2],[423.4,-46.3],[427,-45.7],[431.7,-45.5],[485.8,-46.6],
    [493.9,-47],[507.1,-48.3],[534.6,-52.9],[556.2,-56.1],[569.9,-57.7],
    [661.2,-61.2],[670.9,-62.3]]
};

// Piecewise linear offsets avoid road seams running off the edge at bends.
// Emit constants instead of querying a second map per fragment.
function offset(name,axis='x'){
  const n=v=>v.toFixed(7);
  const line=roads[name];
  let code=n(line[0][1]),prev=0;
  for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[X,Z]=line[i],k=(Z-z)/(X-x);
    const f='p.'+axis+'-('+n(x)+')';
    code+='+('+n(k-prev)+')*'+(i===1?'('+f+')':'max(0.,'+f+')');
    prev=k
  }
  return '('+code+')'
}

// The survey's bootstrapped road mask has one code for both concrete and
// asphalt. Retain that mask for routing and recover the finish at shading
// time. The color values refer to dry aggregate in display space.
export const asphaltBase=`
  vec2 asphaltUV=(p+.277*detail.rg)/3.62;
  vec3 grit=tex(45.,mat2(.862,.507,-.507,.862)*p/1.93+detail.rg*.036).rgb;
  vec3 asphalt=mix(tex(3.,asphaltUV).rgb,grit,.471);
  asphalt=matchScan(asphalt,vec3(.388,.38,.362),roadAggregate,.89,.62);
  asphalt*=(.995+.211*detail.y+.129*detail.x);
  float wheelGloss=0.,castStone=0.;`;

export const asphaltFine=`
  asphalt=mix(asphalt,matchScan(rolled,vec3(.345,.345,.353),roadAggregate,.87,.65)*(.983+.179*detail.y+.127*detail.r),.674*nearby);`;

export const asphaltWear=`
  if(detailId==3.&&d<135.){
    float range=1.-smoothstep(47.,135.,d);
    float run=p.x,off=0.,radius=0.,period=0.,leftEdge=0.,slab=0.;
    float age=.67,bus=0.,braking=0.,bleached=0.;
    float bicycle=100.,rightOnly=0.;
    // University between Park and East Campus Mall is poured concrete.
    // The segment west of Park is asphalt, with a newer inset bus lane.
    if(p.y>390.&&p.y<428.&&p.x> -819.&&p.x<339.1){
      float narrow=step(76.9,p.x)*(1.-step(207.,p.x));
      off=${offset('university')}-p.y;
      radius=6.55-1.6*narrow;
      run+=.02*(p.y-412.);
      leftEdge=.33-radius;
      period=(2.*radius-4.859)/(3.-narrow);
      bus=step(radius-3.05,off);
      bicycle=radius-3.79;
      slab=(p.x>=-495.8&&p.x< -334.6)||(p.x>=-57.&&p.x<76.9)||p.x>=207.?1.:0.;
      braking=max(1.-smoothstep(2.,17.,abs(run+30.52)),1.-smoothstep(1.,16.,abs(run-92.1)));
      // In the UW aerial the dry auto lanes west of Park are only
      // about 8% darker than the concrete east of the crosswalk.
      bleached=mix(.264,.616,smoothstep(-342.,-243.,p.x));
      age=.81-.18*bus+.12*braking;
    }else if(p.y>520.&&p.y<563.&&p.x> -579.&&p.x<432.6){
      float narrow=step(-54.5,p.x);
      off=p.y-${offset('johnson')};
      run+=.021*(p.y-543.);
      radius=6.55-1.6*narrow;
      leftEdge=.33-radius;
      period=(radius-.33)*2./(4.-narrow);
      braking=1.-smoothstep(2.,14.,abs(run+86.61));
      slab=1.;
    }else if(p.y>121.&&p.y<140.&&p.x> -49.4&&p.x<370.){
      off=${offset('langdon')}-p.y;
      radius=4.;run+=.022*(p.y-128.);
      leftEdge=0.;period=3.46;
      // The concrete traffic table on the Library Mall alignment.
      slab=1.-smoothstep(3.62,3.82,abs(run-51.82));
      age=.53;bleached=.112;
      braking=1.-smoothstep(1.,11.,abs(run+32.));
    }
    if(abs(off)>radius||radius==0.){
      radius=0.;slab=0.;bus=0.;braking=0.;bleached=0.;bicycle=100.;
      if(p.x> -83.&&p.x< -39.&&p.y>9.&&p.y<671.){
        run=p.y-.017*(p.x+51.);
        if(p.y<412.1){
          off=p.x-${offset('park','y')};
          radius=p.y<226.35?4.:p.y<309.3?4.95:6.55;
          period=p.y<126.?3.45:p.y<226.4?2.53:p.y<309.3?3.23:2.54;
          leftEdge=p.y<309.3?0.:2.44;
          if(p.y>125.9){
            bicycle=sign(off)*(radius-min(.99,.224*radius));
            if(p.y>=309.3&&off<0.){
              bicycle=-3.26;
              rightOnly=1.-step(-3.95,off);
            }
          }
          age=.78;
          bleached=.443*smoothstep(133.,182.,p.y);
          braking=1.-smoothstep(2.,13.,abs(run-395.));
        }else{
          float south=${offset('southbound','y')}-p.x;
          float north=p.x-${offset('northbound','y')};
          bool west=abs(south)<abs(north);
          off=west?south:north;
          radius=(west?p.y>629.3:p.y>670.9)?4.95:4.;
          period=(2.*radius-1.99)*.5;
          bicycle=radius-min(.99,.224*radius);
          leftEdge=.33-radius;
          slab=1.;age=.65;
          braking=1.-smoothstep(2.,14.,abs(run-433.));
        }
      }
    }
    // Larger areas of mismatched binder interrupt the repeated fissures
    // in the scanned asphalt. Do this before adding lane-specific wear.
    vec3 binder=tex(31.,mat2(.795,.607,-.607,.795)*p*.168+detail.gr*.078).rgb-.579;
    float resurfaced=smoothstep(-.097,.097,binder.y+.43*detail.x);
    asphalt+=max(.342-asphalt.g,0.)*(.241+.602*resurfaced);
    asphalt*=1.+(.264*binder.x+.187*binder.z)*range;
    if(radius>0.&&abs(off)<radius+.08){
      float edge=radius-abs(off);
      float side=off+.056*binder.z+.04*detail.g;
      float lane=mod(side-leftEdge,period)-.5*period;
      if(bus>.5)lane=side-(radius-1.54);
      if(rightOnly>.5)lane=side+5.09;
      // Auto wear ends at the bicycle edge. There is a single softer
      // polished line down the middle of each marked bicycle lane.
      float cycleGap=abs(side-bicycle);
      float cycle=1.-smoothstep(.675,.82,cycleGap);
      vec2 frame=vec2(run,off);
      vec2 drift=tex(31.,frame*vec2(.141,1.066)+.093*binder.xz).gb-.557;
      float distWheel=abs(abs(lane)-(.766+bus*.152+drift.x*.182));
      float track=1.-smoothstep(.037,.456,distWheel);
      float tread=1.-smoothstep(.015,.146,distWheel);
      float center=1.-smoothstep(.13,.732,abs(lane));
      float strength=age*smoothstep(.33,.91,edge)*range;
      // Tread polishes aggregate. Oily deposits and dirt darken the
      // space between both wheels. Broad bands remain legible at speed.
      float bikePath=1.-smoothstep(.019,.266,cycleGap);
      wheelGloss=strength*mix(track,.35*bikePath,cycle);
      float rubber=track*(.081+.159*drift.x)+tread*(.027+.134*drift.y);
      float oil=center*(.112+.192*binder.g+.127*drift.x);
      if(braking>.02&&d<28.){
        // Short scuffs and broken lines of old drips near stop bars.
        vec2 scrub=tex(31.,frame*vec2(.486,4.176)).rb-.533;
        float drops=smoothstep(.163,.284,scrub.g+.44*drift.r+.52*grit.g-.249);
        float local=braking*(1.-smoothstep(11.,28.,d));
        oil+=center*local*(.064+.43*drops);
        rubber+=local*tread*(.09+.18*scrub.r);
      }
      float line=1.-smoothstep(.18,.87,edge+.144*binder.r);
      float grime=1.-strength*mix(oil+rubber,.052*bikePath,cycle)-line*(.122+.139*binder.z);
      vec3 tone=mix(asphalt,fineStone*vec3(.905,.944,1.031),bleached);
      castStone=slab*range;
      vec2 seamUV=vec2(run+.121,off+radius);
      vec2 pitch=vec2(4.572,2.*radius/max(2.,floor(.5+radius*.61)));
      vec2 panel=floor(seamUV/pitch);
      vec2 width=max(vec2(.003),fwidth(seamUV)*.613);
      vec2 gap=seamUV-pitch*floor(seamUV/pitch+.5);
      float scuff=hash12(panel);
      // Saw cuts through concrete and the less regular, tar-filled
      // construction joints of older blacktop have very different edges.
      if(slab>.5){
        vec3 stone=fineStone*vec3(.877,.909,.974);
        tone=mix(mix(stone,grit*1.21,.214),vec3(.633,.615,.59),.319);
        tone*=.946+.089*scuff+.105*detail.y+.108*binder.r;
        gap+=.0123*(grit.r-.447)+.009*binder.r;
      }else{
        gap+=.071*(grit.r-.432)+.235*binder.r+.039*drift.x;
        gap.x+=.114*sin(run*.714+off*.77);
      }
      // Disturb a signed joint before taking its magnitude. Doing this
      // in reverse would mirror the fissure on the other side of a cut.
      gap=abs(gap);
      float seal=slab>.5?.0091:.0158;
      vec2 joints=clamp(.5+(seal-gap)/(2.*width),0.,1.)*min(vec2(1.),2.*seal/width);
      float nick=1.-smoothstep(.007,.047+width.x,min(gap.x,gap.y));
      float weight=slab>.5?.74:.591*smoothstep(.023,.197,binder.g+.047*drift.y);
      tone*=1.-weight*(.661*max(joints.x,joints.y)+.151*nick)*(1.-smoothstep(9.,44.,d));
      asphalt=mix(asphalt,tone*grime*(1.-.11*bus),range);
    }
  }`;
