import {CUT_STONE,ENAMEL,IRON_SASH,PAINTED_SASH,GLASS,BRONZE,MILK_GLASS,LOUVRES,GRANITE,PAVING,OAK,capitals} from './landmark-surfaces.js';
import {TILE_ROOF,SEAM_ROOF,SPLIT_STONE} from './building-masonry.js';
import {hipRoof,arch} from './landmark-kit.js';
import {blade,lobbyDoor} from './district-kit.js';
import {lakeStone} from './district-houses.js';
import {crest} from './landmark-corridor-kit.js';
import {front,banks,watersPoint,mail,planters,sign,landing,branches,rampY} from './district-waters-site.js';

// Elizabeth Waters Residence Hall (1940). Sits across four stepped roof
// levels cascading down the Observatory Hill bluff to Lake Mendota.
// Preserve every outside edge and Observatory Drive entrance / ramp geometry.
const wall=0xf0ddc1,stone=0xe3d4b9,trim=0xd9c3a4,bronze=0x554e41;
const cream=0xf2e4cc,soffit=0xd0b48a,copper=0x5e8f7b,plinth=0xc9b89c;
const red=[1.12,.51,.38],angle=.08301,c=Math.cos(angle),s=Math.sin(angle);
const east=(x,z)=>[-651.045+c*x-s*z,-26.374+s*x+c*z];

// Pairs of wood casements sit deep within the stone lintels. The end
// room has a circular light just above its taller, vertical window.
function paired(m,x,b,w,h,lod){
  const step=h+.568;
  const g=lod?.049:.033;
  m.panel(x,b+h/2,g,w,h,0xd8cbbb,PAINTED_SASH,2,1);
  if(lod)return;
  for(const k of [-2,-1,1,2])m.panel(x+w*k/6,b+.633*h,.095,.034,.732*h,trim,ENAMEL);
  for(let k=1;k<4;k++)m.panel(x,b+h*(1-.239*k),.098,w,.034,trim,ENAMEL);
  m.panel(x,b+h/2,.081,.071,h,trim,CUT_STONE);
  for(let side of [-1,1]){
    const u=x+side*(w*.5+.062);
    blade(m,u,b-.088,b+h+.109,.128,.151,stone,CUT_STONE);
    m.panel(u-side*.068,b+.528*step,.167,.018,h,0x716355)
  }
  m.box(x,b-.039,.092,w+.406,.161,.282,trim,CUT_STONE);
  m.box(x,b+h+.127,.079,w+.436,.224,.226,stone,CUT_STONE);
  m.panel(x,b+h-.059,.115,w,.128,0x534835)
}
function side(m,a,eastSide,lod){
  const h=15.691,b=1.366;
  m.panel(a/2,(h+b)/2,0,a,h-b,wall,SPLIT_STONE,a/.775,(h-b)/.29);
  for(let y of [5.152,8.437,14.577])m.panel(a/2,y,.084,a,.214,stone,CUT_STONE);
  m.panel(a/2,h-.105,.141,a,.212,trim,CUT_STONE);
  const end=eastSide?a-1.845:1.845;
  // Five bays flank the entrance on either side.
  for(let i=0;i<5;i++){
    const x=2.037+i*3.692,u=eastSide?x:a-x;
    for(let k=0;k<3;k++){
      if(i===0&&eastSide&&k===1){
        lobbyDoor(m,1.533,8.51,.088,1,lod,'',1.097);
        m.panel(1.533,11.205,.095,1.397,.571,0x746552,IRON_SASH);
        m.panel(1.533,11.581,.131,1.606,.224,stone,CUT_STONE);
        if(!lod){
          const paint=0xa49678;
          m.panel(1.533,9.028,.174,.937,.863,paint,ENAMEL);
          for(const d of [-1,1])m.panel(1.533+d*.507,9.744,.18,.113,2.428,paint,ENAMEL);
          m.panel(.792,9.642,.105,.123,.227,bronze,ENAMEL);
          m.panel(1.533,10.489,.267,.325,.223,0x326296,ENAMEL);
          for(const y of [10.514,10.466])m.panel(1.533,y,.28,.247,.016,0xfff9ee)
        }
      }else paired(m,u,5.713+k*3.226,2.132,1.609,lod)
    }
  }
  m.panel(end,8.667,.059,2.551,8.321,trim,CUT_STONE);
  m.panel(end,8.479,.095,1.467,7.939,0xcdbca5,PAINTED_SASH,1,2);
  if(lod)return;
  m.tube([end,13.698,.102],[end,13.698,.027],.469,.469,0x4c4843,12,GLASS,0,true);
  m.ring(end,13.698,.133,.521,.115,trim,14,4);
  m.panel(end,13.698,.134,.076,.889,bronze,ENAMEL)
}

// The public Observatory Drive elevation has two doors, one on each
// side of the central group of three windows. The approach is nearly
// level with the second storey of the downhill side.
function portal(m,a,lod){
  const top=18.552,h=8.546;
  m.panel(a/2,(top+4)/2,0,a,top-4,wall,SPLIT_STONE,a/.775,(top-4)/.29);
  for(let k=0;k<3;k++){
    m.panel(a/2,h+1.558+3.282*k,.063,2.811,1.938,0xc2b5a2,PAINTED_SASH,3,1);
    m.panel(a/2,h+.527+k*3.282,.144,3.043,.175,trim,CUT_STONE)
  }
  for(const side of [-1,1]){
    const x=a/2+side*3.857;
    if(lod)m.panel(x,h+1.446,.113,1.36,2.765,0x937562,IRON_SASH,1,2);
    else{
      lobbyDoor(m,x,h-.036,.071,1,lod,'',1.225);
      m.panel(x,h+.484,.148,1.018,.774,0x4c3c34,ENAMEL);
      for(const u of [-.167,.167])m.panel(x+u,h+1.418,.149,.023,.807,bronze);
      for(const v of [1.298,1.544,1.794])m.panel(x,h+v,.15,.977,.028,bronze);
      m.panel(x,h+1.072,.201,.174,.097,0xdddccf);
      m.box(x,h+2.714,.149,1.961,.232,.425,trim,CUT_STONE);
      m.box(x,h+2.553,.268,1.812,.153,.359,bronze,ENAMEL)
    }
    for(let k=1;k<=2;k++)paired(m,x,h+.579+k*3.279,1.269,1.793,lod);
    blade(m,a/2+side*1.619,h,15.225,.356,.203,trim,CUT_STONE);
    for(const d of [-1,1]){
      blade(m,x+d*.884,h,15.176,.484,.218,stone,CUT_STONE);
      m.panel(x+d*.884,15.006,.245,.676,.244,trim,CUT_STONE)
    }
  }
  central(m,a/2,h,lod);
  m.panel(a/2,15.161,.247,a,.215,stone,CUT_STONE);
  m.panel(a/2,18.421,.23,a,.261,trim,CUT_STONE)
}

// Lightweight pitched roof dormer facing north (-z in Waters local space) toward Lake Mendota.
function northDormer(m,x,z,h,w,rise,lod){
  if(lod)return;
  const hw=w*.5,over=.32,d=3.1,R=h+rise,low=h-.16;
  // Front limestone gable + cream casement window (facing -z)
  m.tri([x+hw,h,z],[x-hw,h,z],[x,R,z],wall,9);
  m.quad([x+hw,h-1.15,z],[x-hw,h-1.15,z],[x-hw,h,z],[x+hw,h,z],stone,CUT_STONE);
  m.quad([x+hw*.48,h-1.02,z-.05],[x-hw*.48,h-1.02,z-.05],[x-hw*.48,h-.06,z-.05],[x+hw*.48,h-.06,z-.05],0xd8cbbb,PAINTED_SASH,2,1);
  // Two sloped copper-trimmed terracotta cheek planes
  for(const side of [-1,1]){
    const a=x+side*(hw+over);
    const f=z-over,bk=z+d;
    if(side>0)m.quad([a,low,bk],[x,R,bk],[x,R,f],[a,low,f],copper,SEAM_ROOF,w/2,d/2);
    else m.quad([a,low,f],[x,R,f],[x,R,bk],[a,low,bk],copper,SEAM_ROOF,w/2,d/2);
    if(!lod){
      const p=side>0?a:x,q=side>0?x:a,yp=side>0?low:R,yq=side>0?R:low;
      m.quad([p,yp-.14,f],[q,yq-.14,f],[q,yq,f],[p,yp,f],cream)
    }
  }
}

// Terracotta hipped wing roof with cream fascia, timber soffit, copper ridge and dormers.
function wingHip(m,x,z,w,d,h,r,taper,dormerXs,lod){
  const over=.56,W=w+over*2,D=d+over*2,drop=over*r*2/Math.min(w,d);
  hipRoof(m,x,h-drop,z,W,D,r+drop,red,TILE_ROOF,taper);
  if(!lod){
    const eaveY=h-drop;
    const a=x-W*.5,b=x+W*.5,t=z-D*.5,f=z+D*.5;
    m.quad([a,eaveY-.16,f],[b,eaveY-.16,f],[b,eaveY+.02,f],[a,eaveY+.02,f],cream);
    m.quad([b,eaveY-.16,t],[a,eaveY-.16,t],[a,eaveY+.02,t],[b,eaveY+.02,t],cream);
    m.quad([a,eaveY-.16,t],[a,eaveY-.16,f],[a,eaveY+.02,f],[a,eaveY+.02,t],cream);
    m.quad([b,eaveY-.16,f],[b,eaveY-.16,t],[b,eaveY+.02,t],[b,eaveY+.02,f],cream);
    m.quad([a,eaveY-.16,t],[b,eaveY-.16,t],[b,eaveY-.16,f],[a,eaveY-.16,f],soffit,OAK);
    const ridgeLen=Math.max(1,W-D*taper);
    m.box(x,h+r+.04,z,ridgeLen,.14,.22,copper,SEAM_ROOF);
    if(dormerXs)for(const dx of dormerXs)northDormer(m,dx,z-d*.5+.7,h+1.05,2.55,1.25,lod)
  }
}

// Limestone arched dining arcade along the north courtyard pavilion (tier Court, h=6.023).
function courtyardArcade(m,a,low,h,lod,centerBay){
  m.panel(a*.5,(h+low)*.5,0,a,h-low,wall,9);
  m.panel(a*.5,h-.20,.08,a,.38,stone,CUT_STONE);
  m.panel(a*.5,h+.04,.13,a,.11,trim,CUT_STONE);
  const bays=Math.max(2,Math.round(a/3.35)),step=a/bays;
  const springY=h-1.62,rad=Math.min(1.05,step*.36);
  for(let k=0;k<bays;k++){
    const cx=(k+.5)*step,isDoor=centerBay&&k===Math.floor(bays*.5);
    const openingW=rad*2,openingLo=Math.max(low+.35,2.15);
    // Recessed stone bay backing + arched glazing or courtyard double doors
    if(isDoor&&!lod){
      lobbyDoor(m,cx,openingLo+.04,.04,2,lod,'',.94);
      m.box(cx,openingLo+.04,.26,openingW+.55,.16,.55,stone,CUT_STONE);
      m.box(cx,openingLo-.10,.50,openingW+.82,.14,.42,trim,CUT_STONE)
    }else{
      m.panel(cx,(openingLo+springY)*.5,.035,openingW,springY-openingLo,0xd2c4ae,PAINTED_SASH,2,2);
      m.panel(cx,openingLo-.05,.09,openingW+.26,.14,trim,CUT_STONE)
    }
    if(!lod){
      arch(m,cx,springY,.065,rad,.24,stone,10);
      for(let j=0;j<6;j++){
        const p=t=>[cx+rad*Math.cos(t),springY+rad*Math.sin(t),.045];
        m.tri([cx,springY,.045],p(j*Math.PI/6),p((j+1)*Math.PI/6),0xc8b9a3,PAINTED_SASH)
      }
    }
    if(!lod&&k>0)blade(m,k*step,openingLo-.1,h-.38,.36,.16,stone,CUT_STONE)
  }
  if(!lod){
    blade(m,.22,low,h-.38,.44,.16,stone,CUT_STONE);
    blade(m,a-.22,low,h-.38,.44,.16,stone,CUT_STONE)
  }
}

// Lean lakeside limestone wing elevation with paired casements, belt courses and stone trim.
function lakesideWing(m,a,low,h,levels,pairedSide,lod){
  const count=Math.max(1,Math.round(a/3.45));
  m.panel(a*.5,(h+low)*.5,0,a,h-low,wall,137,count,levels);
  if(lod)return;
  const step=(h-low)/levels;
  // Horizontal dressed limestone floor belt courses and shadow line.
  for(let k=1;k<levels;k++){
    const fy=low+k*step;
    m.panel(a*.5,fy,.055,a,.22,stone,CUT_STONE);
    if(!lod)m.panel(a*.5,fy-.13,.04,a,.06,0x6e6353)
  }
  if(!lod&&!pairedSide&&a>12){
    // Projecting stone quoins / corner pilasters and rhythmic vertical stone piers.
    blade(m,.26,low,h-.25,.52,.13,stone,CUT_STONE);
    blade(m,a-.26,low,h-.25,.52,.13,stone,CUT_STONE);
    const bay=a/count;
    for(let j=3;j<count;j+=3)blade(m,j*bay,low,h-.25,.30,.12,stone,CUT_STONE);
    for(let k=0;k<levels;k++){
      const wy=low+(k+.52)*step;
      m.panel(a*.5,wy-.84,.072,a-.6,.10,trim,CUT_STONE)
    }
  }
}

// Courtyard sun-terrace stone parapet & bronze railing atop the 1-storey dining pavilion (h=6.023).
function courtTerrace(m,y,lod){
  if(lod)return;
  m.at(-651.045,y+6.023,-26.374,angle);
  const railH=.98;
  // North terrace rim segments following vertices 21(67.9,30.4)->22(81.7,30.5)->23(81.7,28.7)->24(94.0,28.8)->25(93.9,30.5)->26(107.6,30.5)
  const segs=[
    [[68.1,30.55],[81.55,30.65]],
    [[81.85,30.55],[81.85,28.95]],
    [[81.85,28.95],[93.85,29.05]],
    [[93.85,29.05],[93.85,30.65]],
    [[94.05,30.65],[107.4,30.65]]
  ];
  for(const [a,b] of segs){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    const cx=(a[0]+b[0])*.5,cz=(a[1]+b[1])*.5,ang=Math.atan2(dz,dx);
    // Low stone curb wall + bronze top rail + intermediate stone piers
    const nx=-dz/len,nz=dx/len;
    const p0=[a[0]+nx*.14,0,a[1]+nz*.14],p1=[b[0]+nx*.14,0,b[1]+nz*.14];
    const q0=[a[0]-nx*.14,0,a[1]-nz*.14],q1=[b[0]-nx*.14,0,b[1]-nz*.14];
    m.quad(p0,p1,[p1[0],.46,p1[2]],[p0[0],.46,p0[2]],stone,CUT_STONE);
    m.quad(q1,q0,[q0[0],.46,q0[2]],[q1[0],.46,q1[2]],stone,CUT_STONE);
    m.quad([p0[0],.46,p0[2]],[p1[0],.46,p1[2]],[q1[0],.46,q1[2]],[q0[0],.46,q0[2]],trim,CUT_STONE);
    m.tube([a[0],railH,a[1]],[b[0],railH,b[1]],.042,.042,bronze,lod?3:5);
    m.tube([a[0],.72,a[1]],[b[0],.72,b[1]],.026,.026,bronze,lod?3:4);
    if(!lod){
      const n=Math.max(1,Math.round(len/3.5));
      for(let k=0;k<=n;k++){
        const u=a[0]+dx*k/n,v=a[1]+dz*k/n;
        if(k===0||k===n){
          m.box(u,.58,v,.44,1.16,.44,stone,CUT_STONE);
          m.box(u,1.20,v,.54,.10,.54,trim,CUT_STONE)
        }else{
          m.tube([u,.46,v],[u,railH,v],.032,.032,bronze,4)
        }
      }
    }
  }
  // Warm bronze carriage lantern bollards at the central projecting terrace corners
  if(!lod)for(const [lx,lz] of [[81.85,28.95],[93.85,29.05]]){
    m.box(lx,1.42,lz,.24,.34,.24,bronze,ENAMEL);
    m.box(lx,1.42,lz,.18,.24,.26,0xffe0a4,MILK_GLASS);
    m.box(lx,1.62,lz,.30,.08,.30,copper,SEAM_ROOF)
  }
  m.at()
}

function roofs(m,y,lod){
  m.at(-651.045,y,-26.374,angle);
  // Central ridge terracotta hip roof + north lakefront dormers
  wingHip(m,87.694,42.416,57.053,15.656,15.656,2.975,.958,
    [65.5,74.8,100.6,110.0],lod);
  // Central stone attic + refined copper-capped service turrets
  m.box(87.791,17.018,47.064,12.498,3.093,8.557,wall,9,3.7,true);
  m.box(87.795,18.538,47.091,12.656,.189,8.818,stone,CUT_STONE);
  for(const x of [79.256,96.357]){
    m.box(x,18.18,37.974,4.952,3.20,6.285,wall,9,3.9,true);
    m.box(x,19.82,37.974,5.24,.22,6.56,stone,CUT_STONE);
    if(!lod)m.panel(x,18.65,34.81,2.6,1.25,0x645b4f,LOUVRES);
    hipRoof(m,x,19.91,37.974,5.32,6.64,1.38,copper,SEAM_ROOF,.82)
  }
  // Stepped cascading terracotta hip roofs on all four flanking residential wings
  wingHip(m,51.0,24.85,33.2,13.5,12.317,2.38,.90,[42.2,51.0,59.8],lod);
  wingHip(m,124.65,25.35,33.5,13.1,12.317,2.38,.90,[115.8,124.6,133.5],lod);
  wingHip(m,20.0,6.9,33.6,13.2,8.155,2.28,.90,[11.2,20.0,28.8],lod);
  wingHip(m,155.75,7.25,33.7,13.3,8.155,2.28,.90,[146.9,155.8,164.6],lod);
  // Oxidized copper standing-seam pavilion caps on the stepped mid-level knuckles & end bays
  hipRoof(m,34.5,10.871,16.6,8.8,8.2,1.65,copper,SEAM_ROOF,.76);
  hipRoof(m,141.2,10.871,17.2,8.6,8.2,1.65,copper,SEAM_ROOF,.76);
  if(lod<2){
    hipRoof(m,1.5,8.155,6.75,3.4,7.6,1.15,copper,SEAM_ROOF,.72);
    hipRoof(m,174.4,8.155,7.3,3.4,7.8,1.15,copper,SEAM_ROOF,.72)
  }
  // Stone chimneys punctuating the stepped lakeside wings
  if(!lod)for(const [cx,cz,ch] of [[44.5,27.2,15.6],[131.2,27.6,15.6],[14.0,9.4,11.4],[161.8,9.8,11.4]]){
    m.box(cx,ch-1.6,cz,1.15,3.2,.92,wall,9,2.2,true);
    m.box(cx,ch+.05,cz,1.32,.16,1.08,stone,CUT_STONE);
    if(!lod)for(const d of [-.24,.24])m.box(cx+d,ch+.24,cz,.26,.24,.28,0x594538)
  }
  // The pale louvered rooftop screen stands above the east door.
  m.box(98.79,17.858,45.65,3.151,4.316,3.173,0xe0d0af,LOUVRES);
  m.box(98.79,20.054,45.65,3.244,.092,3.266,stone,ENAMEL);
  if(lod!==2)for(const x of [65.276,74.796,100.646,110.147]){
    const b=16.265,z=48.551;
    m.panel(x,b+.121,z,1.254,.235,0x6d645a,ENAMEL);
    for(let j=0;j<8;j++){
      const point=(i,d)=>[x+.632*Math.cos(i*Math.PI/8),b+.152+.421*Math.sin(i*Math.PI/8),d];
      m.tri([x,b+.145,z],point(j,z),point(j+1,z),0x4b4942);
      m.quad(point(j,z),point(j,z-1.3),point(j+1,z-1.3),point(j+1,z),0xc5bca5,CUT_STONE)
    }
    if(!lod)arch(m,x,b+.098,z,.574,.116,trim,9)
  }
  m.at()
}

// Street-level study of the porch, lanterns, mailbox and planters.
// https://www.housing.wisc.edu/wp-content/uploads/sites/168/2026/05/2024-10-02-waters-exterior-2-1600x1067.jpg
// The mapped centre path ends at the rail under the window between the
// two front doors. The other entrance is on the bridge around the corner.
function lantern(m,x,y){
  const iron=0x47443c;
  m.box(x,y+.353,.204,.103,.278,.136,iron,BRONZE);
  m.tube([x,y+.453,.24],[x,y+.353,.613],.027,.027,iron,6);
  for(const d of [-1,1])
    m.tube([x+d*.592,y+.417,.037],[x+d*.204,y+.115,.533],.021,.019,iron,5);
  m.cyl(x,y,.534,.218,.386,0xffd893,4,.287,MILK_GLASS);
  m.cyl(x,y-.212,.534,.214,.064,iron,4,.241,BRONZE);
  m.cyl(x,y+.289,.534,.365,.221,iron,4,.094,BRONZE);
  m.cyl(x,y+.431,.534,.048,.108,iron,5,.016,BRONZE);
  for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]])
    m.tube([x+.218*u,y-.191,.534+.218*v],[x+.296*u,y+.19,.534+.296*v],.018,.018,iron,4)
}

function central(m,x,y,lod){
  m.panel(x,y+3.89,.286,2.678,1.298,trim,CUT_STONE);
  m.panel(x,y+7.056,.286,2.678,.861,stone,LOUVRES);
  if(lod)return;
  for(const [line,label] of ['ELIZABETH','WATERS','HALL'].entries())
    capitals(m,label,x,y+4.077-.202*line,.301,1.47-.33*line,.159,0x8d7760);
  m.panel(x,y+1.766,.178,2.697,2.646,0xcbbda8,PAINTED_SASH,3,1);
  for(let level=0;level<3;level++){
    const h=y+1.567+level*3.282,depth=level?.089:.213;
    const tint=level?trim:bronze;
    for(const k of [-3,-2,-1,1,2,3])m.panel(x+k*.336,h,depth,.036,1.923,tint);
    for(const k of [-1,0,1])m.panel(x,h+k*.474,depth+.012,2.715,.044,tint)
  }
  for(const d of [-1,1]){
    m.box(x+1.421*d,y+1.352,.178,.124,2.681,.223,trim,CUT_STONE);
    m.box(x+.602*d,y+1.769,.242,.062,2.573,.081,bronze,ENAMEL)
  }
  balustrade(m,[x-1.42,y,.359],[x+1.42,y,.359],.099,.952,lod,0xcab58b);
  for(const d of [-1,1])m.tube([x+d*.433,y+.096,.421],[x-d*.433,y+.945,.421],.018,.018,bronze,4);
  for(const i of [-1,1])lantern(m,x+3.857*i,y+2.994)
}

// The bronze pickets are narrow strips between round rails, in the same
// static building batch. Keep only their silhouette in distant views.
function balustrade(m,p,q,y,Y,lod,tint){
  const dx=q[0]-p[0],dz=q[2]-p[2],length=Math.hypot(dx,dz);
  const n=Math.ceil(length/.134),w=.014/length;
  const at=(t,h)=>[p[0]+dx*t,p[1]+(q[1]-p[1])*t+h,p[2]+dz*t];
  if(!lod)for(let k=0;k<n;k++){
    const t=(k+.5)/n;
    m.quad(at(t-w,y),at(t+w,y),at(t+w,Y),at(t-w,Y),tint,ENAMEL)
  }
  for(const h of [y,Y])m.tube(at(0,h),at(1,h),.035,.035,tint,lod?3:5)
}

function ramp(m,lod){
  const rail=0xd5bd91,deck=0xc8bca8;
  for(let k=1;k<branches.length;k++){
    const [v,u,w]=branches[k-1],[V,U,W]=branches[k];
    const h=rampY(v)-front.level,H=rampY(V)-front.level;
    const L=[u-w,h,v],R=[u+w,h,v],A=[U-W,H,V],B=[U+W,H,V];
    const low=([x,y,z])=>[x,y-.223,z];
    m.quad(A,B,R,L,deck,PAVING,1,(V-v)/1.717);
    m.quad(low(L),low(R),low(B),low(A),0x918a79);
    for(const [p,q] of [[L,A],[B,R]])m.quad(p,q,low(q),low(p),trim,CUT_STONE);
    for(const i of [-1,1]){
      const x=u+w*i,X=U+W*i,length=Math.hypot(X-x,V-v);
      const point=(t,y)=>[x+(X-x)*t,h+(H-h)*t+y,v+(V-v)*t];
      balustrade(m,point(0,0),point(1,0),.154,1.102,lod,rail);
      if(lod)continue;
      const n=Math.ceil(length/2.02);
      if(k===branches.length-1)m.tube(point(1,0),point(1,1.151),.043,.043,rail,5);
      for(let j=0;j<n;j++)m.tube(point(j/n,0),point(j/n,1.151),.043,.043,rail,5);
      m.tube(point(0,-.171),point(1,-.171),.086,.086,0x8b7c66,4)
    }
  }
}

function mailbox(m,lod){
  const [x,z]=mail,y=landing(z)-front.level,blue=0x2a5283;
  m.box(x,y+.786,z,.527,.766,.571,blue,ENAMEL);
  m.tube([x-.2635,y+1.143,z],[x+.2635,y+1.143,z],.288,.288,blue,12,ENAMEL,0,true);
  for(const i of [-1,1])for(const j of [-1,1])
    m.box(x+.233*i,y+.189,z+.244*j,.057,.481,.071,blue,ENAMEL);
  if(lod)return;
  m.box(x,y+1.12,z+.305,.491,.089,.099,0x143251,ENAMEL);
  m.panel(x,y+.871,z+.303,.277,.192,0xedece9);
  m.panel(x,y+.87,z+.309,.224,.139,0x22446d);
  m.tri([x-.095,y+.917,z+.315],[x+.094,y+.885,z+.315],[x-.026,y+.84,z+.315],0xe3e7eb);
  m.box(x+.268,y+1.06,z,.008,.215,.226,0xd9dbd8)
}

function terrace(m,w,lod){
  m.at(front.x,front.level,front.z,front.a);
  ramp(m,lod);
  for(const x of banks){
    m.box(x,-1.81,5.192,.425,3.86,10.448,stone,CUT_STONE);
    m.box(x,.058,5.166,.532,.138,10.415,trim,CUT_STONE);
    m.panel(x,.547,10.472,.567,.932,stone,CUT_STONE);
    for(const v of [.277,5.103,10.173]){
      const y=landing(v)-front.level;
      m.box(x,y+.519,v,.556,1.083,.554,stone,CUT_STONE);
      m.box(x,y+1.096,v,.673,.132,.666,trim,CUT_STONE)
    }
    for(const v of [.555,5.391]){
      const a=landing(v)-front.level,b=landing(v+4.503)-front.level;
      balustrade(m,[x,a,v],[x,b,v+4.503],.228,1.024,lod,0xc7af80)
    }
  }
  if(lod>1){m.at();return}
  mailbox(m,lod);
  for(const [x,z,width] of planters){
    const y=landing(z)-front.level;
    m.box(x,y+.192,z,width,.464,.823,0xab9f88,GRANITE);
    m.box(x,y+.449,z,width+.089,.076,.871,stone,GRANITE);
    if(x<0||x>1){
      m.box(x,y+.663,z,.822,.369,.655,trim,CUT_STONE);
      m.box(x,y+.867,z,.906,.081,.732,stone,CUT_STONE);
      m.panel(x,y+.913,z+.202,.438,.022,bronze,ENAMEL)
    }else if(!lod){
      for(let j=0;j<7;j++)m.oval(x+Math.cos(j)*.246,y+.541+(j%3)*.047,z+.204*Math.sin(j),
        .162,.15,.152,[0x7f4432,0x5d6531,0xe3a936][j%3],6,3)
    }
  }
  const [u,v]=sign,h=w.altitude(...watersPoint(u,v))-front.level;
  const y=landing(v)-front.level;
  m.box(u,y+.792,v,2.782,.968,.091,0x463d36,ENAMEL);
  m.box(u,y+.335,v+.051,2.782,.037,.013,0x9e2028);
  for(const d of [-1,1])m.box(u+1.42*d,(h+y+1.031)*.5,v,.077,1.759+y-h,.109,0x636568,ENAMEL);
  if(!lod){
    crest(m,u,y+1.136,v+.01,.116);
    for(const [i,text] of ['WATERS RESIDENCE HALL',"LIZ'S MARKET"].entries())
      capitals(m,text,u,y+.88-i*.173,v+.061,2.493-i*1.433,.123-i*.032,0xfff1cf)
  }
  m.at()
}

export function waters(m,b,w,lod){
  const y=b[3],p=b[6][0],start=m.tile.length;
  const extra=[...east(67.89,35.483),...east(107.556,35.483)];
  const outline=p.concat(extra);
  // Split into closed plates at the transitions marked by the survey.
  // Draw only the exposed part of a wall at a shared plate boundary.
  const tiers=[
    [8.155,-4.464,4,[9,10,11,12,13,14,15,16,17]],
    [8.155,-4.464,4,[30,31,32,33,34,35,36,37,38,39]],
    [10.871,-1.873,4,[5,6,7,8,9,17,18,19]],
    [10.871,-1.873,4,[28,29,30,39,40,41,42]],
    [12.317,-.311,4,[3,4,5,19,20,21]],
    [12.317,-.311,4,[26,27,28,42,43,44]],
    [6.023,2.122,1,[21,22,23,24,25,26,51,50]],
    [15.691,2.195,4,[44,45,46,47,48,49,0,1,2,3,21,50,51,26]]
  ];
  const other=new Map();
  for(const [h,,,ring] of tiers){
    for(let j=0;j<ring.length;j++)other.set(ring[j]*64+ring[(j+1)%ring.length],h)
  }
  for(const [h,bottom,n,ring] of tiers){
    const isCourt=h===6.023;
    const points=ring.flatMap(i=>[outline[i*2],outline[i*2+1]]);
    m.flat([points],y+h,isCourt?0xd9ccb4:0xada497,isCourt?PAVING:10,isCourt?1.65:3.63);
    for(let j=0,k=ring.length-1;j<ring.length;k=j,j++){
      const i=ring[j],x=outline[i*2],z=outline[i*2+1];
      const dx=outline[ring[k]*2]-x,dz=outline[ring[k]*2+1]-z;
      const length=Math.hypot(dx,dz),a=Math.atan2(dz,dx),mid=length*.5;
      const pairedSide=other.get(i*64+ring[k]);
      if(pairedSide>=h)continue;
      m.at(x,y,z,a);
      if(i===48&&lod!==2){portal(m,length,lod);continue}
      if((i===46||i===0)&&lod!==2){side(m,length,i===46,lod);continue}
      const floor=pairedSide??Math.min(bottom-1,w.altitude(x,z)-y-.791,w.altitude(x+dx,z+dz)-y-.791);
      const low=pairedSide??bottom;
      if(isCourt&&length>5.5){
        courtyardArcade(m,length,floor,h,lod,i===24);
        continue
      }
      if(length<2.769||h-low<2.85){
        m.panel(mid,(h+floor)/2,0,length,h-floor,wall,9)
      }else{
        if(low>floor+.01)m.panel(mid,(low+floor)/2,0,length,low-floor,plinth,9);
        const levels=pairedSide?Math.max(1,Math.round((h-low)/3.252)):n;
        lakesideWing(m,length,low,h,levels,pairedSide,lod)
      }
      if(lod!==2){
        m.panel(mid,h-.188,.094,length,.341,stone,CUT_STONE);
        m.panel(mid,h+.032,.142,length,.097,trim,CUT_STONE)
      }
    }
    m.at()
  }
  lakeStone(m,start);
  courtTerrace(m,y,lod);
  roofs(m,y,lod);
  terrace(m,w,lod)
}
