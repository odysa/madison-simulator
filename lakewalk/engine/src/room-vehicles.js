// Shared external models for other players. The first-person meshes only
// contain what is visible to the local rider, so the hull, seat, wheels
// and folding frame here continue behind the rider as well.
import * as T from 'three';
import {Batch} from './mesh.js';
import {TAU} from './geo.js';

const tyre=0x201f20,hub=0x585452,deck=0xa31e2f;
const bar=(m,a,b,r,c,n=6)=>m.tube(a,b,r,r,c,n);
const chrome=0xc4bfaf;
function wheel(radius,front){
  const m=new Batch(),parts=40;
  const at=(i,r,x=0)=>[x,Math.sin(i*TAU/parts)*r,Math.cos(i*TAU/parts)*r];
  for(let j=0;j<parts;j++){
    bar(m,at(j,radius-.018),at(j+1,radius-.018),.019,tyre,7);
    bar(m,at(j,radius-.043),at(j+1,radius-.043),.009,chrome,5);
    if(j%2===0)bar(m,[j%4?.027:-.027,0,0],at(j+.44,radius-.046),.0017,hub,3)
  }
  m.tube([-.059,0,0],[.059,0,0],.023,.023,chrome,10,0,1,true);
  if(!front){
    for(let i=0;i<4;i++)m.tube([-.043-i*.006,0,0],[-.048-i*.006,0,0],
      .078-i*.011,.078-i*.011,hub,18,0,1,true)
  }
  return m.geometry()
}
export const pedals=.147,spindle=.427,crankHeight=.575;
function frame(){
  const m=new Batch(),wine=0x9c2432;
  const axle=[0,.384,.134];
  bar(m,[0,.373,-.48],axle,.044,wine,12);
  bar(m,axle,[0,.57,.38],.039,wine,10);
  bar(m,[0,.57,.38],[0,crankHeight,spindle],.048,wine,10);
  bar(m,axle,[0,.505,.636],.032,wine,10);
  bar(m,[0,.39,.704],[0,.572,.621],.044,tyre,10);
  // Mesh seat with tubular perimeter and under-seat grips.
  for(const s of [-1,1]){
    bar(m,[.067*s,.333,-.814],[.067*s,.387,-.455],.016,wine);
    bar(m,[.067*s,.333,-.814],[.124*s,.71,-.548],.013,hub);
    bar(m,[.068*s,.248,.819],[.068*s,.437,.681],.017,hub);
    bar(m,[.068*s,.437,.681],[0,.445,.672],.013,chrome);
    bar(m,[.153*s,.445,-.18],[.153*s,.417,-.413],.011,hub);
    bar(m,[.153*s,.417,-.413],[.153*s,.971,-.708],.014,hub);
    bar(m,[.085*s,.38,-.331],[.284*s,.57,-.32],.012,chrome);
    bar(m,[.284*s,.57,-.32],[.283*s,.744,-.177],.014,chrome);
    bar(m,[.283*s,.716,-.205],[.283*s,.83,-.109],.022,tyre);
    bar(m,[.283*s,.787,-.078],[.285*s,.698,-.119],.007,chrome);
  }
  m.box(0,.425,-.281,.301,.063,.29,tyre);
  for(let i=0;i<14;i++)m.box(0,.478+.037*i,-.456-.02*i,.309,.04,.026,i%3===0?0x333338:tyre);
  m.tube([-.092,crankHeight,spindle],[.092,crankHeight,spindle],.032,.032,hub,14,0,1,true);
  bar(m,[-.074,.391,-.814],[-.074,.683,spindle],.005,hub,4);
  bar(m,[-.074,.273,-.814],[-.074,.472,spindle],.005,hub,4);
  m.box(0,.965,-.731,.107,.053,.027,0xe73a22);
  return m.geometry()
}
function drive(){
  const m=new Batch();
  m.tube([-.076,0,0],[-.07,0,0],.103,.103,hub,32,0,1,true);
  for(let i=0;i<28;i++){
    const a=i*TAU/28,t=(a+.045);
    bar(m,[-.078,.096*Math.cos(a),.096*Math.sin(a)],[-.078,.11*Math.cos(t),.11*Math.sin(t)],.004,chrome,4)
  }
  for(const side of [-1,1]){
    bar(m,[side*.091,0,0],[side*.091,0,side*pedals],.014,chrome,7);
    m.box(side*.137,0,side*pedals,.097,.086,.023,tyre)
  }
  return m.geometry()
}

function kayak(){
  const m=new Batch(),n=28;
  // Hull narrows to a fine bow, with the broadest beam just aft of
  // the paddler. The black cockpit opening is bounded by the coaming.
  const section=i=>{
    const t=i/n,span=Math.sin(Math.PI*t),z=t*4.56-2.192;
    const w=.012+.334*span**.79*(1.054-.128*t);
    const h=.254+.098*(1-span)+.092*t**8;
    const opening=z>-.58&&z<.56?.237*Math.sqrt(Math.max(0,1-Math.pow((z+.012)/.57,4))):0;
    return {w,h,z,opening,keel:-.121+.26*(1-span)**3}
  };
  const strip=(i,s)=>{
    const {w,h,z,opening,keel}=section(i);
    return [[0,keel,z],[w*s*.731,keel+.07,z],[w*s,h-.108,z],[w*s*.949,h-.036,z],
      [w*s*.79,h+.012,z],[opening*s,h+.053,z],[opening*s,.107,z]]
  };
  const colors=[0xe4d8bd,0xf0e7d4,0x36312f,deck,0xb61f30,tyre];
  for(let i=0;i<n;i++){
    for(const s of [-1,1]){
      const a=strip(i,s),b=strip(i+1,s);
      for(let j=0;j<colors.length;j++){
        let q=[a[j],a[j+1],b[j+1],b[j]];
        if(s<0)q.reverse();
        m.quad(...q,colors[j])
      }
      if(a[5][0]||b[5][0])bar(m,a[5],b[5],.022,0x302e31);
      bar(m,a[3],b[3],.006,0x212022,4)
    }
  }
  m.box(0,.106,-.056,.455,.052,.89,tyre);
  m.box(0,.304,-.331,.353,.245,.081,0x2b2728);
  for(const z of [-1.127,1.055]){
    m.cyl(0,.313,z,.183,.055,tyre,24,.173);
    m.cyl(0,.344,z,.148,.018,0x494448,20);
    for(const s of [-1,1]){
      bar(m,[-.183*s,.337,z-.29],[.183*s,.385,z+.29],.006,tyre,5);
      bar(m,[.183*s,.385,z+.29],[.201*s,.337,z-.29],.005,tyre,5)
    }
  }
  for(const s of [-1,1])bar(m,[0,.365,s>0?2.28:-2.1],[0,.418,s>0?2.29:-2.14],.017,tyre);
  return m.geometry()
}
function paddle(){
  const m=new Batch();
  m.tube([-.841,0,0],[.841,0,0],.016,.016,tyre,9);
  for(const s of [-1,1]){
    m.tube([s*.621,0,0],[s*.632,0,0],.042,.041,tyre,12,0,1,true);
    const blade=(i,j)=>{
      const t=i/12,w=.015+.084*(Math.sin(t*Math.PI)**.59)*(.71+.62*t);
      return [s*(.77+.49*t),j*w-.027*t,.019*j*j+.033*t*t]
    };
    for(let i=0;i<12;i++){
      for(const j of [-1,0]){
        const q=[blade(i,j),blade(i,j+1),blade(i+1,j+1),blade(i+1,j)];
        m.quad(...q,0xf1a22d);
        m.quad(...q.reverse(),0xd78a22)
      }
      bar(m,blade(i,0),blade(i+1,0),.009,0xc48413,5)
    }
  }
  return m.geometry()
}
// A compact paddling PFD. Keep the flotation foam high on the back so
// it clears the cockpit rim as the shoulders twist with a stroke.
function vest(){
  const m=new Batch(),foam=0xca4326,band=0x232327,piping=0xab3126,glint=0xffd599;
  const ring=(a,y,rx,rz)=>[Math.sin(a)*rx,y,Math.cos(a)*rz+.014];
  const section=(bottom,top,rx,rz,x,z,color)=>{
    for(let i=0;i<28;i++){
      const a=TAU*i/28,b=TAU*(i+1)/28;
      const u=ring(a,bottom,rx,rz),v=ring(b,bottom,rx,rz);
      const p=ring(a,top,x,z),q=ring(b,top,x,z);
      m.quad(u,v,q,p,color)
    }
  };
  section(.111,.132,.19,.161,.209,.181,band);
  section(.132,.188,.209,.181,.213,.19,foam);
  section(.188,.221,.214,.193,.215,.195,band);
  section(.221,.348,.214,.193,.223,.18,foam);
  section(.348,.359,.223,.18,.224,.18,piping);
  section(.359,.45,.224,.18,.196,.155,foam);
  section(.45,.481,.196,.155,.145,.094,band);
  for(const j of [-1,1]){
    const strap=[[.102,.419,.16],[.109,.538,.11],[.124,.6,.044],[.129,.586,-.069],[.124,.475,-.128],[.107,.393,-.148]];
    const point=(i,s,d=0)=>[j*strap[i][0]+s*.038,strap[i][1]+d,strap[i][2]];
    for(let i=0;i<strap.length-1;i++){
      const q=[point(i,-1),point(i,1),point(i+1,1),point(i+1,-1)];
      m.quad(...q,i===1||i===3?glint:foam);
      m.quad(...q.reverse(),band);
      for(const s of [-1,1])bar(m,point(i,s),point(i+1,s),.006,piping,5)
    }
  }
  m.box(0,.287,.202,.014,.283,.014,band);
  m.box(.027,.203,.211,.058,.048,.025,0x424141);
  m.box(.027,.203,.226,.036,.02,.005,band);
  m.box(-.111,.307,.178,.082,.088,.021,0xbf3821);
  m.box(-.111,.349,.193,.09,.012,.015,band);
  return m.geometry()
}
export class Vehicles{
  geometries=new Map();
  constructor(surface){this.surface=surface}
  create(mode){
    const root=new T.Group(),add=(name,make,x=0,y=0,z=0)=>{
      if(!this.geometries.has(name))this.geometries.set(name,make());
      const mesh=new T.Mesh(this.geometries.get(name),this.surface);
      mesh.position.set(x,y,z);mesh.name=name;root.add(mesh);
      return mesh
    };
    const parts={root};
    if(mode==='recumbent'){
      add('Long wheelbase frame',frame);
      parts.front=add('Front wheel',()=>wheel(.248,true),0,.248,.819);
      parts.rear=add('Rear wheel',()=>wheel(.333,false),0,.333,-.814);
      parts.drive=add('Recumbent crank',drive,0,crankHeight,spindle)
    }else if(mode==='kayak'){
      add('Touring kayak',kayak);
      parts.paddle=add('Double paddle',paddle);
      parts.vest=add('Flotation vest',vest);
      parts.vest.matrixAutoUpdate=false
    }
    return parts
  }
  dispose(){for(const g of this.geometries.values())g.dispose();this.geometries.clear()}
}
