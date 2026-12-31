import {CUT_STONE,ENAMEL,IRON_SASH,PAINTED_SASH,GLASS} from './landmark-surfaces.js';
import {TILE_ROOF} from './building-masonry.js';
import {hipRoof,arch} from './landmark-kit.js';
import {streetWindows} from './building-reveals.js';
import {blade,lobbyDoor} from './district-kit.js';

// Waters sits across four different roof levels on the bluff. The
// lowest bedroom wings facing Lake Mendota are a full ten metres
// below the ridge on Observatory Drive. Preserve every outside edge.
const wall=0xfff1dc,stone=0xe3d4b9,trim=0xd9c3a4,bronze=0x554e41;
const red=[1.29,.623,.481],angle=.08301,c=Math.cos(angle),s=Math.sin(angle);
const east=(x,z)=>[-651.045+c*x-s*z,-26.374+s*x+c*z];

// Pairs of wood casements sit deep within the stone lintels. The end
// room has a circular light just above its taller, vertical window.
function paired(m,x,b,w,h,lod){
  const step=h+.568;
  const g=lod?.049:.033;
  m.panel(x,b+h/2,g,w,h,0xd8cbbb,PAINTED_SASH,2,1);
  if(lod)return;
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
  m.panel(a/2,(h+b)/2,0,a,h-b,wall,9);
  for(let y of [5.152,8.437,14.577])m.panel(a/2,y,.084,a,.214,stone,CUT_STONE);
  m.panel(a/2,h-.105,.141,a,.212,trim,CUT_STONE);
  const end=eastSide?a-1.845:1.845;
  // Five bays flank the entrance on either side.
  for(let i=0;i<5;i++){
    const x=2.037+i*3.692,u=eastSide?x:a-x;
    for(let k=0;k<3;k++)paired(m,u,5.713+k*3.226,2.132,1.609,lod)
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
  m.panel(a/2,(top+4)/2,0,a,top-4,wall,9);
  for(let k=0;k<3;k++){
    m.panel(a/2,h+1.558+3.282*k,.063,2.811,1.938,0xc2b5a2,PAINTED_SASH,3,1);
    m.panel(a/2,h+.527+k*3.282,.144,3.043,.175,trim,CUT_STONE)
  }
  for(const side of [-1,1]){
    const x=a/2+side*3.857;
    if(lod)m.panel(x,h+1.446,.113,1.36,2.765,0x937562,IRON_SASH,1,2);
    else{
      lobbyDoor(m,x,h-.036,.071,1,lod,'',1.225);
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
  m.panel(a/2,15.161,.247,a,.215,stone,CUT_STONE);
  m.panel(a/2,18.421,.23,a,.261,trim,CUT_STONE)
}

function roofs(m,y,lod){
  m.at(-651.045,y,-26.374,angle);
  hipRoof(m,87.694,15.56,42.416,57.053,15.656,2.975,red,TILE_ROOF,.958);
  // Central stone attic, flanked by the two taller service enclosures.
  m.box(87.791,17.018,47.064,12.498,3.093,8.557,wall,9,3.7,true);
  m.box(87.795,18.538,47.091,12.656,.189,8.818,stone,CUT_STONE);
  for(const x of [79.256,96.357]){
    m.box(x,18.218,37.974,4.952,3.287,6.285,wall,9,3.9,true);
    hipRoof(m,x,19.812,37.974,5.19,6.522,.838,red,TILE_ROOF,.91)
  }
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

export function waters(m,b,w,lod){
  const y=b[3],p=b[6][0];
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
    const points=ring.flatMap(i=>[outline[i*2],outline[i*2+1]]);
    m.flat([points],y+h,0xada497,10,3.63);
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
      if(length<2.769||h-low<2.85){
        m.panel(mid,(h+floor)/2,0,length,h-floor,wall,9)
      }else{
        if(low>floor+.01)m.panel(mid,(low+floor)/2,0,length,low-floor,0xbcaa91,9);
        const count=Math.max(1,Math.round(length/3.454)),levels=pairedSide?Math.max(1,Math.round((h-low)/3.252)):n;
        if(!lod&&!pairedSide&&length>10){
          streetWindows(m,x,z,a,length,y+low,y+h,wall,9,1,count,levels,1,null);
          m.at(x,y,z,a)
        }else m.panel(mid,(h+low)/2,0,length,h-low,wall,137,count,levels)
      }
      if(lod!==2){
        m.panel(mid,h-.188,.094,length,.341,stone,CUT_STONE);
        m.panel(mid,h+.032,.142,length,.097,trim,CUT_STONE)
      }
    }
    m.at()
  }
  roofs(m,y,lod)
}
