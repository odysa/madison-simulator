import {CUT_STONE,ENAMEL,OAK,IRON_SASH} from './landmark-surfaces.js';
import {blade,curtain,lobbyDoor} from './district-kit.js';

const stone=0xe0d5bf,bronze=0x655447,shade=0x4c443b,cedar=0xb6824b;

// Dejope Four Lakes Market. A sheltered entrance on axis with the
// access walk divides two floor-to-ceiling galleried dining rooms.
// Raking props start behind the mapped building line, leaving the
// adjacent walk clear up to standing height. Dimensions in metres.
function diningWing(m,l,r,n,lod){
  const bay=(r-l)/n,g=lod?0:-.437;
  const x=(l+r)/2,w=r-l;
  m.panel(x,-.559,0,w,1.963,stone,CUT_STONE);
  m.panel(x,5.963,0,w,1.334,bronze,ENAMEL);
  curtain(m,l,r,.421,5.296,n*3,3,lod,g,[1.207,1.279,1.18]);
  if(lod===2)return;
  m.box(x,6.267,1.165,w+.11,.732,3.294,0xa48f74,ENAMEL);
  m.panel(x,6.113,2.825,w,.05,shade,ENAMEL);
  m.panel(x,6.459,2.824,w,.054,shade,ENAMEL);
  m.panel(x,5.93,2.846,w,.147,0xdacaa7,ENAMEL);
  if(!lod)m.box(x,5.859,1.21,w,.094,3.11,cedar,OAK);
  for(let i=0;i<=n;i++){
    const u=l+bay*i,edge=i===0||i===n;
    if(lod){
      m.panel(u,2.908,.058,edge?.58:.494,5.82,stone,CUT_STONE)
    }else{
      blade(m,u,-.31,5.816,edge?.881:.531,.519,stone,CUT_STONE,g-.022);
      m.box(u,5.638,1.057,.419,.413,2.823,bronze,ENAMEL);
      if(edge)continue;
      m.box(u,.355,-.112,.632,.229,.68,0xa09688,CUT_STONE);
      m.tube([u,.46,-.22],[u,5.51,1.445],.131,.131,0xbcbfbc,7,ENAMEL);
      m.box(u,5.423,1.411,.197,.232,.219,0x514839,ENAMEL);
      m.box(u,.56,-.218,.314,.19,.323,shade,ENAMEL);
      for(let h of [1.347,4.326])m.panel(u+bay*.5,h,g+.071,bay,.042,0x80745b,ENAMEL)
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
    const x=31.7435,w=8.395;
    m.panel(x,-.59,0,w,1.206,stone,CUT_STONE);
    curtain(m,27.546,35.941,0,6.36,6,3,lod,0,[1.254,1.309,1.229]);
    m.panel(x,6.494,0,w,.272,bronze,ENAMEL);
    lobbyDoor(m,x,.016,.068,4,lod,'',.995);
    m.box(x,7.077,.898,w+1.74,1.071,5.169,0xa6987d,ENAMEL);
    if(lod!==2){
      m.box(x,6.521,.998,w+1.64,.128,4.931,cedar,OAK);
      for(const y of [6.772,7.119,7.466])m.panel(x,y,3.492,w+1.742,.065,shade,ENAMEL);
      m.panel(x,3.787,.127,w,.074,bronze,ENAMEL);
      for(const j of [-1,1]){
        const u=x+j*3.92;
        m.box(u,3.16,.044,.713,6.628,.358,stone,CUT_STONE);
        m.box(u,6.253,1.76,.523,.407,2.731,bronze,ENAMEL)
      }
    }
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
