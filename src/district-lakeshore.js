import {CUT_STONE,ENAMEL,OAK,IRON_SASH,MILK_GLASS,LOUVRES,capitals} from './landmark-surfaces.js';
import {blade,curtain,lobbyDoor} from './district-kit.js';

// Dejope Residence Hall (2012, Mackey Mitchell Architects) & Four Lakes Market.
// Warm golden-buff Madison limestone podium, expansive glass dining pavilion
// with cedar soffits and raking struts, landscaped sedum green roof atop the
// dining wing, and layered buff-brick / russet-brick / dark-bronze residential
// wings with glazed corner study lounges and overhanging cedar-soffit cornices.
const stone=0xe6d6b8,bronze=0x463d35,shade=0x39322c,cedar=0xb98249;
const buffBrick=0xf0dcb9,russetBrick=0xc88c74,sedum=0x637950,gravel=0x7c766c;

function diningWing(m,l,r,n,lod){
  const bay=(r-l)/n,g=lod?0:-.437;
  const x=(l+r)/2,w=r-l;
  m.panel(x,-.559,0,w,1.963,stone,CUT_STONE);
  m.panel(x,5.963,0,w,1.334,bronze,ENAMEL);
  curtain(m,l,r,.421,5.296,n*3,3,lod,g,[1.12,1.20,1.18]);
  if(lod===2)return;
  m.box(x,6.267,1.165,w+.11,.732,3.294,0x7c6a55,ENAMEL);
  m.panel(x,6.113,2.825,w,.05,shade,ENAMEL);
  m.panel(x,6.459,2.824,w,.054,shade,ENAMEL);
  m.panel(x,5.93,2.846,w,.147,0xdacaa7,ENAMEL);
  if(!lod){
    m.box(x,5.859,1.21,w,.094,3.11,cedar,OAK);
    m.panel(x,5.805,1.35,w-.8,.12,0xffe4b0,MILK_GLASS)
  }
  for(let i=0;i<=n;i++){
    const u=l+bay*i,edge=i===0||i===n;
    if(lod){
      m.panel(u,2.908,.058,edge?.58:.494,5.82,stone,CUT_STONE)
    }else{
      blade(m,u,-.31,5.816,edge?.881:.531,.519,stone,CUT_STONE,g-.022);
      m.box(u,5.638,1.057,.419,.413,2.823,bronze,ENAMEL);
      if(edge)continue;
      m.box(u,.355,-.112,.632,.229,.68,0xa4998a,CUT_STONE);
      m.tube([u,.46,-.22],[u,5.51,1.445],.131,.131,0xbcbfbc,7,ENAMEL);
      m.box(u,5.423,1.411,.197,.232,.219,0x514839,ENAMEL);
      m.box(u,.56,-.218,.314,.19,.323,shade,ENAMEL);
      for(const h of [1.347,4.326])m.panel(u+bay*.5,h,g+.071,bay,.042,0x80745b,ENAMEL)
    }
  }
}

// Landscaped sedum green roof & parapet trim over Four Lakes Market dining pavilion.
function diningGreenRoof(m,y,lod){
  // Sits cleanly on the dining pavilion roof plate at y+6.63 (+0.04m lift, zero z-fighting)
  const roofY=y+6.67;
  // Main green-roof sedum beds in front of the curved residential wing
  m.flat([[-1467.8,-105.6,-1458.2,-121.8,-1403.0,-89.4,-1410.8,-76.0]],roofY,sedum,10,3.6);
  if(lod===2)return;
  // Subtle gravel walkway & dark-bronze raised parapet coping along the lake/courtyard rim
  m.flat([[-1464.5,-106.0,-1457.4,-118.4,-1406.5,-88.4,-1412.2,-78.4]],roofY+.03,0x738a5c,10,3.2);
  // Low bronze parapet edge strip along the three dining pavilion fronts
  if(!lod){
    const rim=[[-1470.4,-107.0],[-1458.6,-126.1],[-1398.3,-90.7],[-1406.2,-77.4]];
    for(let k=0;k<rim.length-1;k++){
      const [ax,az]=rim[k],[bx,bz]=rim[k+1];
      m.quad([ax,y+6.63,az],[bx,y+6.63,bz],[bx,y+7.08,bz],[ax,y+7.08,az],bronze,ENAMEL)
    }
  }
}

export function dejopeFront(m,b,i,lod){
  if(i!==14&&i!==15&&i!==16)return false;
  const p=b[6][0],x=p[2*i],z=p[2*i+1],dx=p[i*2-2]-x,dz=p[i*2-1]-z;
  const d=Math.hypot(dx,dz);
  m.at(x,b[3],z,Math.atan2(dz,dx));
  if(i===15){
    diningWing(m,0,27.546,5,lod);
    diningWing(m,35.941,d,6,lod);
    const cx=31.7435,w=8.395;
    m.panel(cx,-.59,0,w,1.206,stone,CUT_STONE);
    curtain(m,27.546,35.941,0,6.36,6,3,lod,0,[1.16,1.22,1.20]);
    m.panel(cx,6.494,0,w,.272,bronze,ENAMEL);
    lobbyDoor(m,cx,.016,.068,4,lod,'',.995);
    m.box(cx,7.077,.898,w+1.74,1.071,5.169,0x6e5f4d,ENAMEL);
    if(lod!==2){
      m.box(cx,6.521,.998,w+1.64,.128,4.931,cedar,OAK);
      for(const yy of [6.772,7.119,7.466])m.panel(cx,yy,3.492,w+1.742,.065,shade,ENAMEL);
      m.panel(cx,3.787,.127,w,.074,bronze,ENAMEL);
      if(!lod)capitals(m,'FOUR LAKES MARKET',cx,7.12,3.52,6.4,.20,0xf5ebd7);
      for(const j of [-1,1]){
        const u=cx+j*3.92;
        m.box(u,3.16,.044,.713,6.628,.358,stone,CUT_STONE);
        m.box(u,6.253,1.76,.523,.407,2.731,bronze,ENAMEL)
      }
    }
    m.at();
    diningGreenRoof(m,b[3],lod);
    return true
  }else{
    m.panel(d/2,-.432,0,d,1.735,stone,CUT_STONE);
    const n=Math.max(4,Math.round(d/1.638));
    curtain(m,0,d,.431,5.251,n,3,lod);
    m.panel(d/2,5.938,0,d,1.385,stone,CUT_STONE);
    if(lod!==2){
      m.panel(d/2,6.449,.139,d,.359,bronze,ENAMEL);
      for(let j=0;j<=n;j+=3)blade(m,j*d/n,.368,5.627,.63,.215,stone,CUT_STONE);
      if(i===16)lobbyDoor(m,d*.515,.066,.06,2,lod)
    }
  }
  m.at();
  return true
}

// Ground-floor curved Madison limestone podium around the residential wings.
export function dejopePodium(m,b,w,i,lod){
  if(i===14||i===15||i===16)return false;
  const p=b[6][0],x=p[2*i],z=p[2*i+1],j=(i?i*2:p.length)-2;
  const dx=p[j]-x,dz=p[j+1]-z,a=Math.hypot(dx,dz);
  if(a<.012)return true;
  const y=b[3],h=6.63;
  const low=Math.min(w.altitude(x,z),w.altitude(p[j],p[j+1]),w.altitude((x+p[j])*.5,(z+p[j+1])*.5),y)-y-1.1;
  m.at(x,y,z,Math.atan2(dz,dx));
  m.panel(a*.5,(low+.85)*.5,0,a,.85-low,0xd2c3a8,9);
  if(lod||a<3.2){
    m.panel(a*.5,(h+.85)*.5,0,a,h-.85,stone,a<3.2?9:137,Math.max(1,Math.round(a/3.3)),2);
    if(lod===1&&a>6)m.panel(a*.5,h-.20,.085,a,.40,stone,CUT_STONE);
    m.at();
    return true
  }
  const cols=Math.max(1,Math.round(a/3.4));
  m.panel(a*.5,(h+.85)*.5,0,a,h-.85,stone,137,cols,2);
  // Warm dressed limestone stringcourse + dark-bronze podium brow at 6.63m
  m.panel(a*.5,3.55,.045,a,.28,stone,CUT_STONE);
  m.panel(a*.5,h-.20,.085,a,.40,stone,CUT_STONE);
  m.panel(a*.5,h-.44,.06,a,.10,bronze,ENAMEL);
  if(!lod&&a>7){
    for(let k=0;k<=cols;k+=2){
      blade(m,k*a/cols,.85,h-.38,k===0||k===cols?.55:.36,.15,stone,CUT_STONE)
    }
  }
  m.at();
  return true
}

// Upper 4 residential storeys of Dejope (y+6.63 to y+20.18):
// Layered warm buff brick, russet-walnut brick accent bays, glazed corner/bend
// study-lounge bays, continuous limestone stringcourses & cedar-soffit roof brow.
export function dejopeUpper(m,a,h,n,edge,lod){
  const unit=3.28,count=Math.max(1,Math.round(a/unit));
  if(lod){
    const accent=lod===1&&edge%3===0&&a>8;
    m.panel(a*.5,h*.5,0,a,h,accent?russetBrick:buffBrick,accent?128:132,count,n);
    if(lod===1)m.panel(a*.5,h-.22,.14,a+.12,.44,bronze,ENAMEL);
    return
  }
  const step=h/n;
  // Glazed vertical study-lounge bay on key projecting corner/bend walls (8-12.5m)
  const isLounge=a>=7.8&&a<=13.0&&(edge%5===0||edge===1||edge===2||edge===14);
  if(isLounge){
    const gw=a-2.2;
    m.panel(.55,h*.5,0,1.1,h,russetBrick,7);
    m.panel(a-.55,h*.5,0,1.1,h,russetBrick,7);
    curtain(m,1.1,a-1.1,.25,h-.42,Math.max(3,Math.round(gw/1.45)),n*2,lod,-.06,[1.02,1.10,1.12]);
    for(let k=1;k<n;k++)m.panel(a*.5,k*step,.04,gw+.1,.42,bronze,ENAMEL);
  }else if(a>18){
    // Long residential facades: alternate warm buff brick with recessed russet-brick bays
    const thirds=Math.max(3,Math.round(a/16));
    const seg=a/thirds;
    for(let t=0;t<thirds;t++){
      const l=t*seg,r=(t+1)*seg,w0=r-l,accent=t%2===1;
      const cols=Math.max(2,Math.round(w0/unit));
      m.panel((l+r)*.5,h*.5,accent?-.04:0,w0,h,accent?russetBrick:buffBrick,accent?128:132,cols,n)
    }
  }else{
    const accent=(edge%2===0)&&a>7;
    m.panel(a*.5,h*.5,0,a,h,accent?russetBrick:buffBrick,accent?128:132,count,n)
  }
  // Horizontal limestone floor stringcourses & dark bronze shadow trim
  m.panel(a*.5,.18,.06,a,.36,stone,CUT_STONE);
  for(let k=1;k<n;k++){
    m.panel(a*.5,k*step,.05,a,.24,stone,CUT_STONE);
    if(!lod)m.panel(a*.5,k*step-.14,.04,a,.06,bronze,ENAMEL)
  }
  // Deep overhanging bronze roof cornice + warm cedar underside soffit
  m.panel(a*.5,h-.22,.14,a+.12,.44,bronze,ENAMEL);
  if(!lod){
    m.box(a*.5,h+.04,.42,a+.24,.20,.96,bronze,ENAMEL);
    m.quad([-.1,h-.06,0],[a+.1,h-.06,0],[a+.1,h-.06,.86],[-.1,h-.06,.86],cedar,OAK);
    if(!isLounge&&a>6){
      const piers=Math.max(2,Math.round(count/3));
      for(let j=0;j<=piers;j++){
        const px=.26+(a-.52)*j/piers,pw=j===0||j===piers?.56:.34;
        blade(m,px,.34,h-.44,pw,.16,stone,CUT_STONE)
      }
    }
  }
}

// Dark-bronze parapet coping & subtle sedum/ballast roof finish for Dejope's main roof.
export function dejopeRoof(m,rings,top,lod){
  m.flat(rings,top,gravel,10,4.2);
  if(lod<2){
    // Raised penthouse louver screen detail sits on rises[173709889][3] automatically.
    // Add subtle sedum green-roof inset strip along the east residential wing roof.
    m.flat([[-1464,-69,-1379,-65,-1379,-56,-1464,-57]],top+.04,sedum,10,3.8)
  }
}
