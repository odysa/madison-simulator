import {PI,TAU} from './geo.js';
import {shade,unit} from './mesh.js';

// A low-floor 40 ft campus coach. Local +z is forward, so the curbside
// entrance, wheelchair ramp and exit are on the negative x side.
const sides=[-1,1],base=3.12,radius=.491,half=1.26,lo=.235,sill=1.153,top=2.476;
const ivory=0xe5e4db,navy=0x20466f,trim=0x181b1e,alloy=0xa3a6a4;
const paint=-2,metal=-3,rubber=-6,sign=-11,swash=-12,glazing=-13,inside=-14;
const marker=-15,head=-16,tire=-17,logo=-18,window=-19;
const blue=0x242f32;
const bar=(m,a,b,r,co=trim,id=rubber,n=5)=>m.tube(a,b,r,r,co,n,id);
function side(m,s,a,b,y,h,color,id,pad=0,uv=[1,1,0,0]){
  const x=(half+pad)*s,A=s>0?b:a,B=s>0?a:b;
  m.quad([x,y,A],[x,y,B],[x,h,B],[x,h,A],color,id,...uv,[s,0,0])
}
function front(m,z,x,w,y,h,color,id,uv=[1,1,0,0]){
  const k=Math.sign(z)*w*.5;
  m.quad([x-k,y,z],[x+k,y,z],[x+k,y+h,z],[x-k,y+h,z],color,id,...uv,[0,0,Math.sign(z)])
}
function wheel(m,axes,s,z,near){
  const start=m.tile.length,n=near?24:12;
  const point=(x,r,a)=>[s*x,radius+r*Math.cos(a),z+r*Math.sin(a)];
  const section=near?[
    [.882,.438,-1,.64],[.92,.491,-.35,.78],[1.152,.491,.31,.93],
    [1.196,.479,.77,1.07],[1.224,.443,2.2,1.12],[1.232,.369,7,1.07],
    [1.217,.306,6,.81]
  ]:[[.899,.459,0,.73],[1.207,.491,.31,1],[1.22,.31,6,.917]];
  for(let i=0;i<section.length;i++){
    const [x,r,k,col]=section[i];
    for(let j=0;j<=n;j++){
      const a=TAU*j/n,t=m.tile.length;
      m.v(point(x,r,a),unit([s*k,Math.cos(a),Math.sin(a)]),shade(0x25262a,col),j/n,r,tire);
      if(i&&j)m.idx.push(t-n-2,t-n-1,t,t-n-2,t,t-1)
    }
  }
  const disc=(x,r,co,id=metal,N=n,a=0,d=0)=>{
    const first=m.tile.length,P=point(x,d,a);
    for(let i=0;i<N;i++){
      const b=TAU*i/N;
      m.v([P[0],P[1]+r*Math.cos(b),P[2]+r*Math.sin(b)],[s,0,0],shade(co,1),i/N,0,id);
      if(i>1)m.idx.push(first,first+i-1,first+i)
    }
  };
  disc(1.215,.32,0x828686);
  if(near){
    bar(m,point(1.208,0,0),point(1.228,0,0),.307,alloy,metal,n);
    disc(1.228,.307,alloy);
    disc(1.231,.281,0x757977);
    disc(1.235,.261,0xa2a59f);
    for(let i=0;i<10;i++){
      const t=i*TAU/10;
      disc(1.237,.037,0x22252a,rubber,7,t,.213);
      disc(1.241,.022,0x33383b,metal,6,t+.314,.127);
      disc(1.244,.014,0xbebdb7,metal,6,t+.314,.127)
    }
    bar(m,point(1.234,0,0),point(1.252,0,0),.098,alloy,metal,12)
  }
  disc(1.253,.097,0x717577,metal,12);
  disc(1.254,.067,0xb9b8b4,metal,10);
  axes.push([start,m.tile.length,z])
}

function skirt(m,s,a,b,near){
  const x=s*half;
  const panel=(a,b,p=lo,q=p)=>{
    m.quad([x,p,a],[x,q,b],[x,sill,b],[x,sill,a],ivory,swash,b-a,sill-p,a,p,[s,0,0]);
    // UV here measures height and longitudinal position on the body.
    m.uv[m.uv.length-5]=q
  };
  for(const axle of [-base,base])if(axle>a&&axle<b){
    const r=.575,N=near?14:6;
    const point=j=>[x,radius+r*Math.sin(j*PI/N),axle-r*Math.cos(j*PI/N)];
    panel(a,axle-r);
    for(let j=0;j<N;j++){
      const p=point(j),q=point(j+1);
      panel(p[2],q[2],p[1],q[1]);
      if(near)bar(m,p,q,.028)
    }
    side(m,s,axle-r,axle+r,lo,1.081,0x101113,rubber,-.4);
    for(const k of sides){
      const z=axle+k*r;
      side(m,s,z-.017,z+.017,lo,radius,trim,rubber,.004);
      m.box(s*1.057,.352,z,.388,.248,.029,trim,rubber)
    }
    a=axle+r
  }
  panel(a,b)
}
function doors(m,axes,z,near,front){
  for(const s of sides){
    const first=m.tile.length;
    const w=.68,a=z+Math.min(0,s*w),b=a+w,c=(a+b)*.5;
    for(const [A,B] of [[a,c],[c,b]]){
      const d=(A+B)*.5;
      side(m,-1,A,B,lo,.399,trim,rubber,.003);
      side(m,-1,A,B,.399,1.15,blue,window);
      side(m,-1,A,B,1.15,1.264,trim,rubber,.003);
      side(m,-1,A,B,1.264,top,blue,window);
      side(m,-1,A,B,2.39,top,trim,rubber,.005);
      if(near){
        bar(m,[-1.196,1.09,d],[-1.196,1.339,d],.018,0xdcb25b,inside);
        side(m,-1,A+.021,B-.021,.332,.361,0xc4c0a6,metal,.008)
      }
    }
    for(const k of [a,b])side(m,-1,k-.022,k+.022,lo,top,trim,rubber,.013);
    if(near)side(m,-1,c-.012,c+.012,lo,top,trim,rubber,.007);
    if(front&&near)axes.push([first,m.tile.length,s*(10+z)])
  }
  for(const k of sides){
    const end=z+k*.704;
    m.box(-1.234,1.35,end,.091,2.27,.057,trim,rubber)
  }
  m.box(-1.102,.24,z,.319,.026,1.381,0xc39940,metal);
  if(near)m.box(-1.103,.279,z,.283,.047,1.36,0x63615a,rubber)
}
function flank(m,axes,s,near){
  const bays=s>0?[[-5.73,5.71]]:[[-5.73,-1.91],[-.55,4.08],[5.44,5.71]];
  for(const [a,b] of bays){
    skirt(m,s,a,b,near);
    side(m,s,a,b,sill,top,blue,window);
    side(m,s,a,b,sill,1.229,trim,rubber,.004);
    side(m,s,a,b,2.395,top,trim,rubber,.004);
    const count=Math.ceil((b-a)/1.7);
    for(let j=0;j<=count;j++){
      const z=a+(b-a)*j/count;
      side(m,s,z-.043,z+.043,sill,top,trim,rubber,.008);
      if(near){
        m.box(s*1.214,1.795,z,.081,1.294,.085,0x343438,inside);
        if(j<count){
          side(m,s,z+.042,z+(b-a)/count-.042,2.074,2.108,trim,rubber,.01);
          if(z<2.1){
            side(m,s,z+.047,z+.267,2.118,2.156,0x36393a,rubber,.009);
            side(m,s,z+.14,z+.18,2.123,2.147,0xd8a05e,rubber,.011)
          }
        }
      }
    }
    if(near)for(const z of [-5.024,-4.155,-2.195,-.124,1.076,2.29,3.993]){
      if(z<a||z>b)continue;
      side(m,s,z-.008,z+.008,lo,sill,0x343b3f,rubber,.008);
      side(m,s,z+.053,z+.18,.925,.946,0x737577,metal,.006)
    }
  }
  if(s<0){
    doors(m,axes,4.76,near,true);
    doors(m,axes,-1.23,near,false);
    side(m,s,2.555,4.031,2.04,2.389,trim,rubber,.018);
    side(m,s,2.613,3.97,2.079,2.35,0xffffff,sign,.023,[1,.244,0,.753])
  }
  side(m,s,-5.735,5.73,top,2.974,ivory,paint);
  side(m,s,-5.735,5.73,2.897,2.948,navy,paint,.005);
  side(m,s,-1.1,1.1,2.536,2.826,0xffffff,logo,.007,[1,.246,0,.502]);
  side(m,s,-.316,1.67,.745,1.104,0xffffff,logo,.006,[1,.244,0,.253]);
  if(near){
    for(const z of [-5.504,-2.243,2.026,5.587]){
      side(m,s,z-.085,z+.085,.42,.497,trim,rubber,.011);
      side(m,s,z-.065,z+.065,.441,.48,z< -4?0xbb2b21:0xf89533,marker,.015)
    }
    // Rolled drip rail, dark return and flush panel joints.
    bar(m,[s*1.271,2.483,-5.71],[s*1.271,2.483,5.695],.015,alloy,metal,5);
    side(m,s,-5.715,5.699,2.452,2.476,trim,rubber,.013);
    for(const z of [-4.38,-1.48,1.49,4.399]){
      side(m,s,z-.008,z+.008,2.5,2.891,0x747577,rubber,.011)
    }
    side(m,s,-5.65,-4.416,.467,.947,0x424546,rubber,.008);
    for(let i=0;i<9;i++)side(m,s,-5.61,-4.46,.494+i*.051,.513+i*.051,0x727274,metal,.011);
    side(m,s,4.6,5.462,2.59,2.778,0xffffff,logo,.006,[1,.246,0,.002])
  }
  for(const z of [-base,base])wheel(m,axes,s,z,near)
}

function ends(m,near){
  const zAt=(u,y)=>5.983-.119*u*u-.087*Math.min(1,Math.max(0,(y-1.07)/1.43));
  // The curved windshield leans back into the destination box, with
  // separately rounded corner posts rather than a square cab.
  const edge=(s,y)=>[s*1.073,y,zAt(1,y)];
  const trimAt=(u,y,pad=0)=>[u*1.073,y,zAt(u,y)+pad];
  const bands=[[lo,.541,navy,paint],[.541,1.044,ivory,paint],
    [1.044,1.106,trim,rubber],[1.106,2.438,blue,glazing],
    [2.438,2.87,trim,rubber],[2.87,2.974,ivory,paint]];
  for(const [a,b,color,id] of bands){
    const n=near?10:4;
    for(let j=0;j<n;j++){
      const u=j*2/n-1,v=u+2/n;
      m.quad(trimAt(u,a),trimAt(v,a),trimAt(v,b),trimAt(u,b),color,id,
        1/n,1,j/n,0,[(u+v)*.115,id===glazing?.061:0,1])
    }
    for(const s of sides){
      const p=edge(s,a),q=edge(s,b);
      const r=y=>[s*half,y,5.709],k=(e,y)=>[s*1.213,y,e[2]-.042];
      const C=id===glazing?trim:color,t=id===glazing?rubber:id;
      m.quad(p,k(p,a),k(q,b),q,C,t,1,1,0,0,[s*.558,.022,.833]);
      m.quad(k(p,a),r(a),r(b),k(q,b),C,t,1,1,0,0,[s*.92,.019,.435])
    }
  }
  for(let j=0;j<8;j++){
    const a=(j/4-1)*.935,b=((j+1)/4-1)*.935;
    m.quad(trimAt(a,2.479,.014),trimAt(b,2.479,.014),trimAt(b,2.833,.014),trimAt(a,2.833,.014),
      0xffffff,sign,.125,.244,j/8,.753,[(a+b)*.115,0,1])
  }
  bar(m,trimAt(0,1.07,.014),trimAt(0,2.458,.014),.019);
  m.box(0,.387,5.986,2.244,.203,.096,0x292d30,rubber);
  m.box(0,.459,6.032,2.131,.024,.026,0x5c6267,metal);
  for(const s of sides){
    const arm=s*.86;
    m.box(arm,.798,5.932,.417,.231,.061,trim,rubber);
    m.box(arm,.803,5.966,.385,.187,.017,0x929997,metal);
    front(m,5.979,arm,.354,.728,.145,0xebebd5,head);
    front(m,5.984,arm+.154*s,.055,.733,.14,0xf48a1a,marker);
    front(m,5.985,arm,.373,.908,.021,0xe5e3cd,marker);
    const back=-5.965;
    for(const [a,b,color,id] of [[lo,.52,navy,paint],[.52,2.432,ivory,paint],[2.432,2.974,navy,paint]]){
      m.quad([s*half,a,-5.733],[s*1.061,a,back],[s*1.061,b,back],[s*half,b,-5.733],color,id,1,1,0,0,[s*.775,.013,-.646]);
      if(s>0)front(m,back,0,2.123,a,b-a,color,id)
    }
    m.box(s*.935,1.184,-5.984,.229,1.272,.061,0x282b2d,rubber);
    for(const j of [0,1,2,3]){
      const center=1.615-j*.277;
      const color=[0xa51e25,0xe2892c,0xaa1022,0xbabbad][j];
      const pos=k=>[s*.935,center,-6.012-k];
      m.tube(pos(0),pos(.02),.093,.097,alloy,near?12:7,metal);
      m.tube(pos(.021),pos(.03),.084,.071,color,near?12:7,marker,0,true)
    }
    for(const k of [1,-1]){
      const z=k>0?5.854:-5.992;
      front(m,z,s*.921,.106,2.885,.046,k>0?0xf79232:0xa22126,marker)
    }
  }
  m.box(0,.386,-6.007,2.237,.213,.109,0x313336,rubber);
  m.box(0,1.532,-5.977,1.524,1.044,.039,0x3c3e3f,rubber);
  for(let i=0;i<(near?16:5);i++){
    const y=1.038+i*(near?.062:.187);
    front(m,-6.002,0,1.461,y,near?.032:.102,0x676a69,metal)
  }
  front(m,-5.992,0,1.856,2.525,.334,0xffffff,sign,[1,.244,0,.753]);
  front(m,-5.988,.426,.645,.636,.171,0xffffff,logo,[1,.246,0,.002]);
  front(m,-6.004,-.42,.351,.635,.17,0xe7e7e7,-7,[1,.25,0,.75]);
  if(!near)return;
  // Thin metal frame with a rubber glazing seal around the curved screen.
  for(let i=0;i<8;i++){
    const u=i*.25-1;
    bar(m,trimAt(u,1.092,.015),trimAt(u+.25,1.092,.015),.014,alloy,metal);
    bar(m,trimAt(u,2.431,.013),trimAt(u+.25,2.431,.013),.016)
  }
  front(m,6.049,.718,.327,.302,.157,0xe7e7e7,-7,[1,.25,0,.75]);
  front(m,6.003,0,.587,.727,.157,0xffffff,logo,[1,.246,0,.002]);
  for(const k of [-1,0,1]){
    front(m,5.912,.227*k,.077,2.902,.041,0xf4a046,marker);
    front(m,-5.993,.227*k,.077,2.892,.046,0xab1825,marker)
  }
  for(const s of sides){
    // Exterior mirrors, parked windshield wipers and a folded bike carrier.
    const x=s*(s<0?1.466:1.431),z=s<0?5.863:5.682;
    bar(m,[s*1.218,2.335,5.746],[x,2.334,z],.032);
    bar(m,[x,2.334,z],[x,1.987,z],.024);
    m.box(x,1.965,z,.171,.352,.084,trim,rubber);
    m.oval(x,1.97,z+.023,.096,.192,.057,0x27292b,8,4,rubber);
    m.box(x,1.966,z-.046,.152,.324,.018,0x8d9291,metal);
    m.box(x,1.877,z-.058,.151,.009,.007,trim,rubber);
    m.box(x,2.045,z+.084,.137,.021,.012,0xefa24c,marker);
    const wipe=(u,y)=>trimAt(u*s,y,.037);
    bar(m,wipe(.609,1.106),wipe(.464,1.443),.012);
    bar(m,wipe(.039,1.248),wipe(.853,1.606),.014);
    bar(m,wipe(.085,1.228),wipe(.839,1.573),.007);
    bar(m,[s*.559,.448,6.076],[s*.559,.986,6.105],.027);
    bar(m,[s*.479,.631,6.09],[s*.479,.966,6.11],.012,alloy,metal)
  }
  for(const y of [.497,.716,.981])bar(m,[-.56,y,6.115],[.56,y,6.115],.025);
  bar(m,[-.085,.981,6.118],[.069,.981,6.118],.031,0xdeb544,rubber)
}

function coachwork(m,near){
  m.box(0,.317,0,1.811,.147,11.656,0x1b1a19,rubber);
  m.box(0,2.727,0,2.472,.496,11.388,0x474a4a,inside);
  for(const s of sides){
    // Roof shoulders are rolled up into a shallow crown.
    const profile=[[1.26,2.97],[1.237,3.019],[1.131,3.068],[.947,3.087],[0,3.107]];
    for(let i=1;i<profile.length;i++){
      const [a,b]=profile[i-1],[c,d]=profile[i];
      const p=(a,b,r)=>[a*s,b,r*(r<0?5.96:5.853)-r*.122*Math.pow(a/half,4)];
      const A=p(a,b,-1),B=p(a,b,1),C=p(c,d,1),D=p(c,d,-1);
      m.quad(A,B,C,D,ivory,paint,1,1,0,0,[s*(d-b),a-c,0]);
      for(const k of sides){
        const p=k>0?B:A,q=k>0?C:D;
        m.quad([p[0],2.967,p[2]],[q[0],2.967,q[2]],q,p,ivory,paint,1,1,0,0,[0,.38,k])
      }
    }
  }
  m.box(0,3.115,-2.811,1.987,.216,4.83,0xcacbc6,paint);
  m.box(0,3.246,-3.136,1.847,.11,3.997,ivory,paint);
  m.box(0,3.112,2.53,1.48,.116,2.772,0xc4c3bd,paint);
  if(!near)return;
  for(const s of sides){
    m.box(s*.999,3.163,-3.08,.022,.115,3.656,0x414446,rubber);
    for(const j of [0,1,2])m.box(s*1.011,3.125+.034*j,-3.08,.007,.014,3.655,0xa5a5a1,metal);
    m.box(s*.568,3.305,-3.718,.606,.022,2.484,0x383c3d,rubber);
    for(let j=0;j<16;j++){
      m.box(s*.568,3.327,-4.905+.152*j,.608,.024,.057,0x969896,metal)
    }
  }
  m.oval(.255,3.137,4.353,.101,.066,.101,ivory,8,4,paint);
  bar(m,[-.234,3.119,4.68],[-.244,3.369,4.576],.011)
}
function saloon(m,driver){
  // Two seating levels straddle the rear wheel housings. Empty space
  // opposite the rear doors keeps the center aisle visible from outside.
  m.box(0,.311,.34,2.46,.055,10.67,0x484743,inside);
  m.box(0,.595,-3.917,2.46,.449,3.554,0x353b3d,inside);
  m.box(0,1.514,-5.34,2.453,1.923,.51,0x4f5351,inside);
  m.box(.468,1.041,5.442,1.206,.309,.527,0x2a3034,inside);
  m.box(-.242,.763,4.904,.297,.918,.279,0x354342,inside);
  m.box(-.242,1.244,4.911,.307,.084,.311,0x68655b,inside);
  for(const s of sides){
    const X=s*.708;
    bar(m,[X,2.359,-4.85],[X,2.359,4.223],.023,0xebb14b,inside);
    for(const z of [-4.34,-2.07,-.38,1.073,2.66,3.898]){
      bar(m,[X,.335,z],[X,2.461,z],.021,0xdaaa52,inside);
      bar(m,[X,2.347,z],[s*1.223,2.347,z],.021,0xbf9b55,inside)
    }
    for(const z of [-4.972,-4.124,-3.271,-2.476,-.483,.354,1.149,1.984,2.828]){
      const y=z< -2?1.276:z>2.4?1.168:.896;
      m.box(s*.797,y+.199,z,.706,.639,.131,0x2b4359,inside);
      m.box(s*.797,y-.117,z+.235,.709,.131,.457,0x233a4a,inside);
      bar(m,[s*.507,y+.503,z],[s*1.107,y+.503,z],.029,0x76736b,inside)
    }
  }
  for(const [x,y,z,coat,hair] of [[-.896,1.944,-3.91,0x594239,0x2a2120],[.787,1.978,-3.08,0x615b44,0x43352c],
    [-.898,1.562,.557,0x733833,0x4d3926],[.609,1.587,1.424,0x515858,0x242424],[.92,1.891,3.067,0x455264,0x6d4e37]]){
    m.oval(x,y-.304,z,.218,.227,.131,coat,7,4,inside);
    m.oval(x,y,z,.091,.118,.099,0xbc8264,7,4,inside);
    m.oval(x,y+.024,z-.022,.097,.104,.094,hair,7,4,inside)
  }
  m.box(.576,1.285,4.302,.556,.938,.147,0x1e2629,inside);
  m.box(.576,.782,4.576,.562,.179,.606,0x282e30,inside);
  driver(m,.575,1.856,4.561,0,true)
}

export function bus(m,axes,near,driver){
  coachwork(m,near);
  for(const s of sides)flank(m,axes,s,near);
  ends(m,near);
  if(near)saloon(m,driver)
}
