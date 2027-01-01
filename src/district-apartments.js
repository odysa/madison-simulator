import {CUT_STONE,ENAMEL,IRON_SASH,LOUVRES} from './landmark-surfaces.js';
import {closest} from './geo.js';
import {hipRoof} from './landmark-kit.js';
import {elevations} from './district-kit.js';

const trim=0xe0d3b8,dark=0x463a31,red=[1.302,.751,.518];
const painted=0xe8d9c1;

// Y-shaped Eagle Heights groups have three eaves meeting around each
// junction. The centre of the bend lies on the inward bisector at the
// reentrant corner. Cluster the three estimates before joining the
// ridge lines, including the double and triple groups.
function branchingRoof(m,p,y){
  const nodes=[],groups=[];
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const k=(i+2)%p.length,x=p[i],z=p[i+1];
    const a=p[j]-x,b=p[j+1]-z,c=p[k]-x,d=p[k+1]-z;
    const t=Math.hypot(a,b),u=Math.hypot(c,d);
    let ridge;
    if(a*d-b*c>0){
      const X=x-6.254*(a/t+c/u),Z=z-6.254*(b/t+d/u);
      ridge=groups.find(q=>Math.hypot(X-q.x,Z-q.z)<3.23);
      if(ridge){
        const f=1/++ridge.n;
        ridge.x+=(X-ridge.x)*f;ridge.z+=(Z-ridge.z)*f
      }else{
        ridge={x:X,z:Z,n:1};groups.push(ridge)
      }
    }
    nodes.push({x,z,ridge})
  }
  if(!groups.length||groups.some(g=>g.n!==3))return false;
  // The two corners of an end wall share the same hip ridge point.
  for(let i=0,j=nodes.length-1;i<nodes.length;j=i++){
    const A=nodes[i],B=nodes[j];
    if(A.ridge||B.ridge)continue;
    const dx=B.x-A.x,dz=B.z-A.z,f=3.44/Math.hypot(dx,dz);
    A.ridge=B.ridge={x:(A.x+B.x)/2+dz*f,z:(A.z+B.z)/2-dx*f}
  }
  if(nodes.some(a=>!a.ridge))return false;
  for(let i=0,j=nodes.length-1;i<nodes.length;j=i++){
    const {x,z,ridge}=nodes[i],B=nodes[j];
    const a=[x,y,z],b=[B.x,y,B.z],c=[B.ridge.x,y+1.478,B.ridge.z];
    if(ridge===B.ridge)m.tri(a,b,c,red,13,3,1.64);
    else m.quad(a,b,c,[ridge.x,y+1.478,ridge.z],red,13,3,1.64)
  }
  return true
}

function caps(m,p,y,village,eagle){
  if(!village&&!eagle&&p.length>8&&branchingRoof(m,p,y))return;
  let d=0,side=0;
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const a=Math.hypot(p[j]-p[i],p[j+1]-p[i+1]);
    if(a>d){d=a;side=i}
  }
  const end=(side-2+p.length)%p.length;
  const x=p[side],z=p[side+1],c=(p[end]-x)/d,s=(p[end+1]-z)/d;
  const X=[],Z=[];
  for(let i=0;i<p.length;i+=2){
    X.push((p[i]-x)*c+(p[i+1]-z)*s);Z.push((p[i+1]-z)*c-(p[i]-x)*s)
  }
  const l=Math.min(...X),r=Math.max(...X),b=Math.min(...Z),t=Math.max(...Z);
  m.at(x,y,z,Math.atan2(s,c));
  if(!village){
    hipRoof(m,(l+r)/2,0,(b+t)/2,r-l+1.06,t-b+1.124,1.652,eagle?0xc6a191:red,13,.91)
  }else{
    // University Houses. The early two-storey red-brick buildings
    // have either one central projecting bay or two short side wings.
    const wing=p.length>=32;
    const height=2.976,tint=0xd0b39b;
    const gable=(x,z,width,d,rise,side)=>{
      const a=x-width*.5,k=x+width*.5,back=z-side*d,top=[x,rise,z],ridge=[x,rise,back];
      const A=[a,0,z],B=[k,0,z],C=[k,0,back],D=[a,0,back];
      if(side>0){
        m.tri(A,B,top,0xf4ebdc,ENAMEL);
        m.quad(A,top,ridge,D,tint,13,2,d/3);m.quad(top,B,C,ridge,tint,13,2,d/3)
      }else{
        m.tri(B,A,top,0xf4ebdc,ENAMEL);
        m.quad(D,ridge,top,A,tint,13,2,d/3);m.quad(ridge,C,B,top,tint,13,2,d/3)
      }
    };
    if(wing){
      const south=t>4,sign=south?1:-1;
      // The local Z axis always points out of the reference wall. The wing
      // sign selects the gables, not the direction of the main ridge.
      const mid=(l+r)/2;
      let depth=0;
      for(let j=0,k=X.length-1;j<X.length;k=j++){
        if((X[j]<mid)!==(X[k]<mid)){
          const at=Z[j]+(mid-X[j])*(Z[k]-Z[j])/(X[k]-X[j]);
          depth=Math.max(depth,-at);
        }
      }
      if(south||depth<6||depth>11)hipRoof(m,mid,0,-3.415,r-l-.364,7.824,height,tint,13,.894);
      else hipRoof(m,mid,0,-depth/2,r-l-.364,depth+.76,height,tint,13,.894);
      for(const u of [l+4.227,r-4.227])gable(u,south?t+.119:b-.119,8.456,10.694,height*.889,sign)
    }else{
      const depth=Math.min(-b,7.827);
      hipRoof(m,d/2,0,-depth/2,d+.512,depth+.658,height,tint,13,.989);
      if(p.length>=16)gable(d*.504,b-.128,Math.min(8.585,d*.312),5.755,2.611,-1)
    }
  }
  m.at()
}

function vault(m,t,y,village,high,lod){
  const w=high?3.214:village?2.818:3.506;
  const col=village?0xe1d1b4:0xf8d9bb;
  if(high){
    m.panel(t,y+2.739,.022,w,5.54,0x655445,ENAMEL);
    m.panel(t,y+2.878,.084,w,.204,trim,CUT_STONE)
  }else m.panel(t,y+2.627,.022,w,5.842,col,village?9:7);
  if(lod){
    m.panel(t,y+1.12,.064,1.13,2.235,0x645649,IRON_SASH,1,1);
    return
  }
  m.panel(t,y+1.138,.052,1.293,2.318,dark,ENAMEL);
  m.panel(t,y+1.144,.073,1.047,2.196,0x825e45,ENAMEL);
  m.panel(t,y+1.722,.086,.753,.725,0xa2a8a5,IRON_SASH,2,1);
  m.box(t+.375,y+1.083,.114,.141,.046,.071,trim);
  if(high){
    m.panel(t,y+3.442,.064,w,.863,0x99978e,LOUVRES);
    m.panel(t,y+3.922,.098,w,.088,trim,ENAMEL)
  }else{
    m.box(t,y+2.585,.451,w+.109,.153,1.272,village?0xf4e9da:0x8c745d,ENAMEL);
    m.panel(t,y+2.492,1.094,w+.136,.069,village?painted:dark,ENAMEL)
  }
}

// Ground tiles triangulate the same survey at 2, 4, 8 and 16 m
// intervals. Between crossings of x, z or x+z grid lines a wall edge
// lies on one plane. Keep its footing if exposed at any crossing.
// Ground in a neighbouring tile can still be at a different LOD.
function exposedFooting(w,x,z,X,Z,top){
  const limit=top+.01;
  const dx=X-x,dz=Z-z;
  for(let step=16;step>=2;step*=.5){
    const below=t=>{
      const a=x+t*dx,b=z+t*dz;
      const u=Math.floor(a/step)*step,v=Math.floor(b/step)*step;
      const f=(a-u)/step,g=(b-v)/step;
      const h=w.altitude(u+step,v),k=w.altitude(u,v+step);
      const ground=f+g<=1?w.altitude(u,v)*(1-f-g)+h*f+k*g:
        w.altitude(u+step,v+step)*(f+g-1)+h*(1-g)+k*(1-f);
      return !(ground>limit)
    };
    if(below(0)||below(1))return true;
    const crosses=(a,b)=>{
      const end=Math.max(a,b);
      for(let v=(Math.floor(Math.min(a,b)/step)+1)*step;v<end;v+=step)
        if(below((v-a)/(b-a)))return true;
      return false
    };
    if(crosses(x,X)||crosses(z,Z)||crosses(x+z,X+Z))return true
  }
  return false
}

export function apartments(m,b,w,lod,name){
  const [id,,,y,h,f,[p]]=b;
  const village=name==='village',eagle=name==='eagle',high=!village&&!eagle;
  const eave=Math.max(f*2.601,h-(village?1.052:eagle?.876:.562));
  let selected=-1,best=-Infinity;
  for(let i=0,j=p.length-2;lod!==2&&i<p.length;j=i,i+=2){
    const x=p[i],z=p[i+1],dx=p[j]-x,dz=p[j+1]-z,a=Math.hypot(dx,dz);
    if(a<(eagle?21:6.44))continue;
    const u=x+dx*.5,v=z+dz*.5;
    let value=Math.min(17,a)*.478;
    for(const r of w.street.get(u,v)){
      const near=closest(r[4],u,v);
      if((near.z-v)*dx-(near.x-u)*dz>0)value=Math.max(value,15+a*.161-near.dist*.594)
    }
    if(value>best){selected=i/2;best=value}
  }
  elevations(m,p,y,(a,i)=>{
    const [x,,z]=m.point(a/2,0,0);
    const floor=Math.min(-1.319,w.altitude(x,z)-y-1.267);
    const n=Math.max(1,Math.round(a/(village?3.119:eagle?4.161:3.972)));
    const co=village?0xffeee2:high?0xffe7cb:0xffebd0;
    if(a<2.607||eagle&&a<13.337){
      m.panel(a/2,(eave+floor)/2,0,a,eave-floor,0xfde3d4,village||eagle?7:8)
    }else{
      const left=lod===2?floor:-.046;
      const tile=village?128:eagle?141:133;
      const j=i*2,k=(j||p.length)-2;
      if(left>floor&&exposedFooting(w,p[j],p[j+1],p[k],p[k+1],y+left))
        m.panel(a/2,(floor+left)/2,0,a,left-floor,0xb5aaa1,10);
      m.panel(a/2,(left+eave)/2,0,a,eave-left,co,tile,n,f)
    }
    if(lod===2)return;
    m.panel(a/2,eave-.081,.106,a,.207,village?0xf6ead8:dark,ENAMEL);
    if(i===selected){
      const entry=t=>{
        const [u,,v]=m.point(t,0,.2);vault(m,t,w.altitude(u,v)-y,village,high,lod)
      };
      if(eagle&&a>31){entry(a*.285);entry(a*.715)}
      else entry(a*.5)
    }
    if(!lod&&a>7.24){
      m.panel(a/2,.049,.113,a,.152,0xc2aa8d,CUT_STONE);
      if(!village&&(!eagle||a>13.3)){
        // Small through-wall ventilation units below the glazing.
        for(let k=1;k<n;k+=3){
          const t=(k+.5)*a/n;
          if(i===selected&&Math.abs(a*.5-t)<2.204)continue;
          m.panel(t,2.961,.121,.912,.451,0x847a6d,LOUVRES);
          m.panel(t,3.203,.137,.956,.052,0xaba59a,ENAMEL)
        }
      }
    }
  });
  // All outbuildings stay in the same batch and use their real rings.
  // A narrow cap closes the junction between an addition and the hips.
  if(p.length>8&&village)m.flat([p],y+eave-.176,0x907969,13,3.036);
  caps(m,p,y+eave,village,eagle)
}
