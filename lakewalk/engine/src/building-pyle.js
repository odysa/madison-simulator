// Pyle Center, 702 Langdon, from the UW approach photographs and the
// 2026 view above Memorial Library. Dimensions in the façade frame.
// https://pyle.wisc.edu/wp-content/uploads/2016/11/PYLE-CTR-Bv2usm-e1480440001362.png
// https://pyle.wisc.edu/wp-content/uploads/2016/10/pylecenter.png
// https://news.wisc.edu/content/uploads/2026/08/Memorial-Library-Special-Collections-Drone-2026-04-16AD-30.jpg
import {face,shelf,belt,blade,recess,glazing,doors} from './landmark-corridor-kit.js';
import {ENAMEL,GLASS,PAINTED_SASH,BUFF_BRICK,CUT_STONE,MILK_GLASS,
  LOUVRES,capitals} from './landmark-surfaces.js';
import {SPLIT_STONE,CIVIC_STONE} from './building-masonry.js';
import {pyleAxis as axis,pyleSteps,pyleUpper,pyleLower,canopy,wing,pyleSign} from './portico-floor.js';
import {slab,flight,joinWalk,rail} from './portico-steps.js';
import {shrubs} from './landmark-planting.js';

export const WEST_WING=5.289;
const buff=0xd9c5a1,trim=0xded3bc,aluminum=0xe4e1d4,seal=0x655f52;
const glass=[1.147,1.19,1.164],metal=0xb8b1a3;

function parapet(m,l,r,top){
  // The cast panels stand higher than the field of roofing behind them.
  face(m,l,r,top-1.608,top+.685,trim,CIVIC_STONE);
  if(m.buildingLod)return;
  belt(m,l,r,top+.606,top+.711,.046,metal,ENAMEL,-.159);
  face(m,l,r,top-1.618,top-1.561,seal,ENAMEL,.013)
}

function picture(m,l,r,base,h){
  const d=m.buildingLod?0:.135;
  recess(m,l,r,base,h,d,buff,BUFF_BRICK);
  if(m.buildingLod){
    glazing(m,l,r,base,h,0,3,3,glass,PAINTED_SASH);
    return
  }
  // The low west wing has wide single picture lights with small
  // side panes and two horizontal divisions, above and below eye level.
  glazing(m,l,r,base,h,-d,1,1,glass,PAINTED_SASH);
  for(const t of [l+.332,r-.332])face(m,t-.021,t+.021,base,h,aluminum,ENAMEL,-.063);
  for(const y of [base+.597,h-.591])face(m,l,r,y-.026,y+.026,aluminum,ENAMEL,-.078);
  face(m,l-.04,r+.04,base-.111,base+.009,metal,CUT_STONE,.029)
}

function auditorium(m,left,right,y,head){
  const d=m.buildingLod?0:.147;
  recess(m,left,right,y,head,d,buff,BUFF_BRICK);
  const low=8.721,high=10.91;
  for(const [l,r] of [[left,left+1.896],[left+2.38,right-2.38],[right-1.896,right]]){
    glazing(m,l,r,y,low,-d,1,1,glass,GLASS);
    face(m,l,r,low,high,0x657783,ENAMEL,-d);
    glazing(m,l,r,high,head,-d,1,1,glass,GLASS);
    if(!m.buildingLod)for(const at of [low,high])face(m,l,r,at-.032,at+.032,aluminum,ENAMEL,-.066)
  }
  for(const side of [-1,1]){
    blade(m,axis+side*(right-axis-2.138),.488,y,head,.051,aluminum,ENAMEL,-d);
    if(!m.buildingLod)blade(m,axis+side*1.141,.073,y,head,-.062,aluminum,ENAMEL,-d)
  }
}

export function pyleEntry(m,w,len,foot,top){
  const x=axis,g=pyleUpper.top-m.y,h=g+3.167,start=12.522;
  const L=x-4.207,R=x+4.207;
  face(m,0,len,foot,g,buff,BUFF_BRICK);
  let end=0;
  for(let i=0;i<5;i++){
    const q=.326+2.438*i;
    face(m,end,q,g,h,buff,BUFF_BRICK);
    end=q+1.911;
    picture(m,q,end,g,h)
  }
  face(m,end,L,g,h,buff,BUFF_BRICK);
  face(m,R,len,g,h,buff,BUFF_BRICK);
  const depth=m.buildingLod?0:.312;
  recess(m,L,R,g,h,depth,trim,CIVIC_STONE);
  doors(m,x,g,-depth,2,aluminum,glass);
  for(const side of [-1,1]){
    const c=x+side*3.054;
    glazing(m,c-1.158,c+1.158,g,g+2.434,-depth+.009,2,1,glass,PAINTED_SASH)
  }
  glazing(m,L,R,g+(m.buildingLod?2.33:2.434),h,-depth,9,1,glass,PAINTED_SASH);
  if(!m.buildingLod){
    // A full-length door transom covers the operating gear above the
    // four leaves. Narrow side lights continue through to the soffit.
    face(m,L,R,g+2.334,g+2.453,aluminum,ENAMEL,-depth+.079);
    for(const s of [-1,1])for(const u of [1.956,3.054,4.178]){
      const t=x+s*u;
      face(m,t-.034,t+.034,g,h,aluminum,ENAMEL,-depth+.071)
    }
  }
  face(m,0,start,h,WEST_WING,buff,BUFF_BRICK);
  if(m.buildingLod<2){
    belt(m,0,start,WEST_WING-.141,WEST_WING+.113,.069,metal,ENAMEL);
    pyleCanopy(m);
    pyleApproach(m,w)
  }
  const base=WEST_WING+.214,head=top-1.608;
  face(m,start,len,h,base,buff,BUFF_BRICK);
  face(m,start,L,base,head,buff,BUFF_BRICK);
  auditorium(m,L,R,base,head);
  face(m,R,len,base,head,buff,BUFF_BRICK);
  parapet(m,start,len,top);
  // Return the tall south block down to the lower west wing.
  const [X,Y,Z]=m.point(start,0,0);
  m.at(X,Y,Z,Math.atan2(Z-91.5,X-158.7));
  const l=-Math.hypot(Z-91.5,X-158.7);
  face(m,l,0,WEST_WING,top+.685,buff,BUFF_BRICK);
  if(!m.buildingLod)belt(m,l,0,top+.606,top+.711,.046,metal,ENAMEL)
}

// The high stairwell is glazed around the projecting corner. Only the
// middle three bays puncture the long east wall beyond it.
export function pyleEast(m,index,len,foot,top){
  const side=index===1,far=index===21;
  const l=side?1.817:far?.671:0,r=side?len:far?len-.479:1.638;
  const f=.819,base=6.227,head=top-1.608,d=m.buildingLod?0:.163;
  face(m,0,r,foot,f,buff,BUFF_BRICK);
  face(m,0,l,f,head,buff,BUFF_BRICK);
  if(far)face(m,r,len,foot,head,buff,BUFF_BRICK);
  for(const [lo,hi] of [[f,4.893],[base,head]]){
    // The glass folds through the corner, leaving a single steel fin
    // at the joint rather than a pair of heavy masonry piers.
    glazing(m,l,r,lo,hi,0,side?3:2,lo===f?2:3,[1.143,1.166,1.128],PAINTED_SASH);
    if(!m.buildingLod)for(const t of [l,r]){
      face(m,t-.042,t+.042,lo,hi,aluminum,ENAMEL,.051)
    }
  }
  face(m,l,r,4.893,base,buff,BUFF_BRICK);
  parapet(m,0,len,top);
  if(!m.buildingLod){
    belt(m,l,r,4.673,5.079,.078,metal,CUT_STONE);
    belt(m,l,r,6.082,6.236,.066,trim,CUT_STONE);
    const u=(l+r)/2;
    for(const s of [-1,1]){
      m.tri([u-s*.307,5.559,.049],[u+s*.307,5.559,.049],[u,5.559+s*.245,.109],
        s===1?0xc8b99e:0xe7ddc6,CUT_STONE)
    }
  }
  if(index!==0)return;
  const L=9.003,R=16.417;
  face(m,r,L,foot,head,buff,BUFF_BRICK);
  face(m,R,len,foot,head,buff,BUFF_BRICK);
  let lower=foot;
  for(const [y,Y] of [[.067,4.482],[6.268,8.243],[10.612,head]]){
    face(m,L,R,lower,y,buff,BUFF_BRICK);
    for(let i=0;i<3;i++){
      const a=L+i*(R-L)/3,b=L+(i+1)*(R-L)/3;
      face(m,a,a+.502,y,Y,buff,BUFF_BRICK);
      face(m,b-.502,b,y,Y,buff,BUFF_BRICK);
      recess(m,a+.502,b-.502,y,Y,d,trim,BUFF_BRICK);
      glazing(m,a+.502,b-.502,y,Y,-d,1,y<1?3:1,0xb5bdbe,PAINTED_SASH)
    }
    lower=Y
  }
  if(!m.buildingLod){
    for(let i=0;i<=3;i++)blade(m,L+i*(R-L)/3,.221,4.895,head,.243,trim,CIVIC_STONE);
    for(const y of [4.848,9.719])belt(m,r,len,y-.048,y+.103,.078,metal,CUT_STONE)
  }
}

// The roof is flat. Only the soffit and lower edges of its return
// panels arch across the entry. Place the lights on the soffit itself.
function pyleCanopy(m){
  const {half,depth:d,pier,post,radius}=canopy;
  const x=axis,l=x-half,r=x+half,y=8.961-m.y;
  const floor=pyleUpper.top-m.y;
  const rise=u=>7.086-m.y+.592*(1.-((u-x)/half)**2);
  const tint=0xe5d8c1;
  const count=m.buildingLod?5:12,a=-.083;
  for(let i=0;i<count;i++){
    const p=l+i*2*half/count,q=l+(i+1)*2*half/count;
    const g=rise(p),h=rise(q);
    m.quad([p,g,d],[q,h,d],[q,y,d],[p,y,d],tint,CUT_STONE);
    m.quad([p,g,a],[q,h,a],[q,h,d],[p,g,d],0xe1cba8,CUT_STONE);
    if(!m.buildingLod){
      m.quad([p,g,d+.012],[q,h,d+.012],[q,h+.048,d+.012],
        [p,g+.048,d+.012],0x8a8070,ENAMEL)
    }
  }
  shelf(m,l,r,y,a,d,0xaaa596,true,ENAMEL);
  for(const s of [-1,1]){
    const u=x+s*half,b=x+s*pier,z=rise(u);
    const B=s>0?d:a,F=s>0?a:d;
    m.quad([u,z,B],[u,z,F],[u,y,F],[u,y,B],tint,CUT_STONE,2,1);
    const height=rise(b-s*radius)-floor;
    m.box(b,floor+height*.5-.263,post,radius*2,height+.526,radius*2,buff,BUFF_BRICK,0,true);
    if(m.buildingLod)continue;
    // Ribbed luminaires mounted outboard of both piers.
    m.box(u+s*.094,z+.787,post,.192,1.642,.707,metal,ENAMEL);
    const X=u+s*.197;
    m.quad([X,z+.314,post+s*.363],[X,z+.314,post-s*.363],
      [X,z+1.397,post-s*.363],[X,z+1.397,post+s*.363],0x858177,LOUVRES);
    m.panel(u+s*.094,z+.859,post+.361,.193,1.084,0x858177,LOUVRES)
  }
  if(m.buildingLod){
    capitals(m,'THE PYLE CENTER',x,y-.612,d+.024,5.739,.421,0x807b6c);
    return
  }
  belt(m,l-.043,r+.043,y-.096,y+.041,d+.044,metal,ENAMEL,d-.167);
  for(const [u,v] of [[x-2.759,3.697],[x,3.697],[x+2.759,3.697],[x-1.456,1.299],[x+1.456,1.299]]){
    const point=t=>{
      const p=u+.124*Math.cos(t);
      return [p,rise(p)-.022,v+.124*Math.sin(t)]
    };
    for(let i=1;i<7;i++)m.tri(point(0),point(i*Math.PI/4),point((i+1)*Math.PI/4),0xffdd9b,MILK_GLASS)
  }
  nameplate(m,x,y-.892,d)
}

function facingWall(m,x,z,w,d,top){
  const l=x-w*.5,r=x+w*.5,b=z-d*.5,f=z+d*.5;
  const y=-1.356,h=top-m.y-.081;
  for(const [p,q,t] of [[[l,f],[r,f],w],[[r,f],[r,b],d],[[r,b],[l,b],w],[[l,b],[l,f],d]]){
    const pt=([u,v],Y)=>[u,Y,v];
    m.quad(pt(p,y),pt(q,y),pt(q,h),pt(p,h),0xdac9ad,SPLIT_STONE,t/.537,(h-y)/.151)
  }
  m.box(x,h+.041,z,w+.023,.084,d+.023,0xd4c6ac,CUT_STONE,1.267,true)
}

function pyleApproach(m,w){
  const x=axis,{edge,landing}=pyleSteps,stone=0xc1b5a2;
  const upper=pyleUpper,lower=pyleLower;
  slab(m,x,2*landing,-.331,upper.start,upper.top,stone);
  flight(m,x,edge*2,upper,stone,false);
  slab(m,x,2*edge,upper.end,lower.start,upper.bottom,stone);
  flight(m,x,edge*2,lower,stone,false);
  joinWalk(m,w,x,edge*2,lower,stone);
  const original=[m.x,m.y,m.z,Math.atan2(m.sin,m.cos)];
  for(const s of [-1,1]){
    if(s===1){
      m.at(...m.point(x+landing,0,2.184),original[3]-Math.PI*.5);
      joinWalk(m,w,0,4.368,{bottom:upper.top,end:0},stone);
      m.at(...original)
    }
    const u=x+s*(edge+landing)*.5;
    if(m.buildingLod){
      const tint=0xcabca2;
      m.box(u,.477,6.683,landing-edge,1.536,4.592,tint,CUT_STONE,0,true);
      m.box(u,-.296,10.011,landing-edge,1.164,2.048,tint,CUT_STONE,0,true);
      continue
    }
    for(const t of [pyleSteps.side,pyleSteps.rail]){
      rail(m,x+s*t,upper,0xdacfb5);
      rail(m,x+s*t,lower,0xdacfb5)
    }
    const width=landing-edge;
    facingWall(m,u,5.782,width,2.822,4.092);
    facingWall(m,u,8.084,width,1.782,3.581);
    facingWall(m,u,10.14,width,2.33,2.914)
  }
  westWalk(m,w,original,stone);
  if(m.buildingLod)return;
  facingWall(m,x+4.692,4.557,.594,.378,3.836);
  // The small dark identification sign sits within the lower planting
  // strip. Its shallow arched crown and red stripe face Langdon Street.
  const u=x+pyleSign.u,z=pyleSign.v,y=.736;
  shrubs(m,w,u,7.963,3.088,4,.747,702);
  for(const s of [-1,1]){
    const X=u+s*1.182,[a,b,c]=m.point(X,0,z);
    const low=w.altitude(a,c)-b-.098,high=y+.534;
    m.box(X,(low+high)*.5,z,.109,high-low,.084,metal,ENAMEL)
  }
  m.box(u,y,z,2.337,.839,.081,0x323431,ENAMEL);
  m.panel(u,y-.306,z+.054,2.323,.047,0xb3212b,ENAMEL);
  const letter=0xf1eddf;
  capitals(m,'PYLE CENTER',u,y+.053,z+.061,1.526,.157,letter);
  capitals(m,'LANGDON STREET',u+.152,y-.157,z+.061,1.071,.085,letter);
  // 702 is the Langdon Street entrance. The shared inscription mask
  // only contains letters, so form the 7 and 2 with short strokes.
  capitals(m,'O',u-.575,y-.157,z+.061,.057,.085,letter);
  const stroke=(x1,y1,x2,y2)=>{
    const h=.0048/Math.hypot(x2-x1,y2-y1);
    const p=(x,Y,s)=>[u+x+s*h*(y2-y1),y+Y-s*h*(x2-x1),z+.061];
    m.quad(p(x1,y1,1),p(x2,y2,1),p(x2,y2,-1),p(x1,y1,-1),letter)
  };
  stroke(-.673,-.122,-.628,-.122);
  stroke(-.631,-.121,-.668,-.194);
  stroke(-.524,-.136,-.516,-.122);
  stroke(-.519,-.122,-.491,-.122);
  stroke(-.491,-.122,-.483,-.135);
  stroke(-.483,-.133,-.484,-.147);
  stroke(-.483,-.145,-.523,-.191);
  stroke(-.526,-.191,-.479,-.191);
  for(let i=-3;i<3;i++){
    const curve=t=>y+.565-.152*t*t/9;
    const a=u+.391*i,b=a+.391;
    m.quad([a,y+.391,z+.045],[b,y+.391,z+.045],[b,curve(i+1),z+.045],
      [a,curve(i),z+.045],0x323431,ENAMEL)
  }
}

function westWalk(m,w,original,stone){
  const {inner,outer,upper,lower}=wing;
  const x=axis,W=outer-inner,e=pyleSteps.landing;
  slab(m,x-(upper.start+e)*.5,upper.start-e,-.026,outer,upper.top,stone);
  m.at(...m.point(x,0,(inner+outer)*.5),original[3]+Math.PI*.5);
  flight(m,0,W,upper,stone,false);
  slab(m,0,W,upper.end,lower.start,upper.bottom,stone);
  flight(m,0,W,lower,stone,false);
  joinWalk(m,w,0,W,lower,stone);
  for(const u of [-W*.5+.21,W*.5-.21]){
    rail(m,u,upper,0xd2c8b7);
    rail(m,u,lower,0xd2c8b7)
  }
  m.at(...original);
  const end=lower.end+.211;
  if(m.buildingLod){
    m.box(x-10.25,.149,5.916,11.741,1.451,.962,0xcbb79e,CUT_STONE,0,true);
    return
  }
  const wall=(u,v,top)=>facingWall(m,x-(u+v)*.5,5.956,v-u,.971,top);
  wall(e,8.789,4.072);
  wall(8.789,14.604,3.524);
  wall(14.604,end,2.866);
  facingWall(m,x-(end+upper.start)*.5,1.013,end-upper.start,2.031,3.588)
}

function nameplate(m,x,y,d){
  // Traced centerlines for the rounded, mixed-case metal lettering.
  // Each join shares a miter so thin strokes survive oblique approaches.
  const alphabet={
    T:[.711,[0,1,.711,1],[.355,1,.355,0]],
    h:[.607,[0,1,0,0],[0,.588,.107,.711,.438,.711,.551,.618,.551,0]],
    e:[.57,[.5,.084,.423,.008,.124,.008,0,.123,0,.591,.123,.711,.434,.711,
      .548,.586,.548,.379,0,.379]],
    P:[.654,[0,0,0,1,.489,1,.624,.862,.624,.604,.488,.477,0,.477]],
    y:[.59,[0,.711,0,.124,.118,.009,.43,.009,.549,.128],
      [.549,.711,.549,-.167,.428,-.285,.074,-.285]],
    l:[.09,[0,1,0,0]],
    C:[.661,[.635,.832,.518,1,.154,1,0,.833,0,.168,.153,0,.524,0,.635,.155]],
    n:[.585,[0,0,0,.711],[0,.589,.118,.711,.436,.711,.548,.59,.548,0]],
    t:[.399,[.124,.954,.124,.119,.236,0,.398,0],[0,.708,.399,.708]],
    r:[.471,[0,0,0,.711],[0,.577,.145,.711,.443,.711]],
    ' ':[.434]
  };
  const name='The Pyle Center',scale=.527,h=.023;
  const length=Array.from(name).reduce((t,c)=>t+alphabet[c][0]+.211,-.211);
  let left=x-length*scale*.5;
  for(const c of name){
    const [width,...paths]=alphabet[c];
    for(const path of paths){
      const segment=i=>{
        const dx=path[i+2]-path[i],dy=path[i+3]-path[i+1];
        return Math.atan2(dy,dx)
      };
      let p,q;
      for(let i=0;i<path.length;i+=2){
        const a=segment(Math.max(i-2,0)),b=segment(Math.min(i,path.length-4));
        const theta=Math.atan2(Math.sin(a)+Math.sin(b),Math.cos(a)+Math.cos(b));
        const r=h/Math.cos(theta-a),du=r*Math.sin(theta),dv=r*Math.cos(theta);
        const u=left+path[i]*scale,v=y+path[i+1]*scale;
        const A=[u+du,v-dv,d+.038],B=[u-du,v+dv,d+.038];
        if(i>0)m.quad(p,A,B,q,0x756f64,ENAMEL);
        p=A;q=B
      }
    }
    left+=scale*(width+.211)
  }
}
