import * as T from 'three';
import {Batch,vec,cross,unit,plus,shade,rgb} from './mesh.js';
import {TAU,PI,mix} from './geo.js';
import {paddlerHand} from './cockpit-gloves.js';

// Metres in a grip-centred frame, with -Z pointing along the blank.
// A two-piece 7 ft medium-light rod and a left-wind spinning reel.
const chrome=1,alloy=2,cork=3,carbon=4,rubber=5,braid=6,enamel=7,wrap=8;
const wood=12,mesh=13;
const gun=0x414748,black=0x18191b,pewter=0x969699,silver=0xdcdcdc;
const bronze=0xc6924b,amber=0xe6bc68,thread=0x963926;
const {cos,sin}=Math;
const tube=(m,a,b,r,k,t=chrome,n=8)=>m.tube(a,b,r,r,k,n,t);
const axis=(m,y,z0,z1,r0,r1,k,t=chrome,n=24,caps=false)=>
  m.tube([0,y,z0],[0,y,z1],r0,r1,k,n,t,0,caps);

function wire(m,points,r,color,id=chrome,n=6){
  // Parallel-transport a circular section along bail wires, eyes and hooks.
  const k=rgb(color);
  let last;
  const first=m.tile.length;
  for(let i=0;i<points.length;i++){
    const p=points[i],axis=unit(vec(points[i-1]||p,points[i+1]||p));
    const a=unit(cross(axis,last||(Math.abs(axis[1])<.98?[0,1,0]:[0,0,1])));
    const b=last=cross(a,axis);
    for(let j=0;j<=n;j++){
      const t=TAU*j/n;
      const normal=plus(a.map(q=>cos(t)*q),b,sin(t));
      m.v(plus(p,normal,r),normal,k,j/n,i/(points.length-1),id);
      if(i&&j){
        const k=first+i*(n+1)+j;
        m.idx.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
      }
    }
  }
}
function ring(m,x,y,z,r,w,k,id=chrome,plane='xy',segments=16,n=6){
  const offset=m.tile.length;
  m.ring(x,y,z,r,w,k,segments,n,plane);
  m.tile.fill(id,offset)
}

export const tip=1.834;
export const guides=[
  [.485,.043,.0162],[.821,.031,.0116],[1.108,.022,.0081],
  [1.338,.016,.0057],[1.529,.012,.004],[1.686,.0098,.0033],
  [1.799,.0085,.0026],[tip,.0054,.00225]
];
const radius=t=>.00746-.00566*(t/tip)**.93;

function rod(m){
  // Shaped cork butt, locking seat, trim rings and foregrip.
  const profile=[
    [.313,.013,.307,.0186,black,rubber],[.307,.0186,.298,.0192,black,rubber],
    [.298,.0192,.295,.0192,bronze,chrome],[.295,.0192,.287,.019,gun,cork],
    [.287,.019,.262,.0166,0xbb8c54,cork],[.262,.0166,.217,.0154,0xce9d64,cork],
    [.217,.0154,.108,.0158,0xd8ac79,cork],[.108,.0158,.101,.0159,0x80532c,cork],
    [.101,.0159,.098,.0162,bronze,chrome],[.098,.0162,.075,.0157,gun,carbon],
    [.075,.0159,.068,.0172,0x55514e,alloy],[.068,.0172,.036,.0172,0xdbc299,cork],
    [.036,.0172,-.047,.0169,gun,alloy],[-.047,.0169,-.054,.0174,pewter,chrome],
    [-.054,.0174,-.083,.0174,gun,wrap],[-.083,.0174,-.086,.0171,bronze,chrome],
    [-.086,.0171,-.131,.015,0xdbb17d,cork],[-.131,.015,-.14,.012,0xd2a775,cork],
    [-.14,.012,-.146,.011,black,rubber],[-.146,.011,-.149,.0108,amber,chrome],
    [-.149,.0108,-.155,.0074,gun,chrome]
  ];
  for(const [z0,r0,z1,r1,color,id] of profile)axis(m,0,z0,z1,r0,r1,color,id);
  axis(m,0,.311,.315,.0129,.0117,gun,rubber,24,true);
  axis(m,0,-.062,-.068,.0177,.0177,black,rubber);
  for(const z of [-.075,-.058])ring(m,0,0,z,.01734,.00073,pewter,chrome);
  // Nickel-silver hook keeper.
  wire(m,[[0,-.007,-.172],[0,-.012,-.176],[0,-.012,-.189],[0,-.006,-.193]],.00074,silver)
}
function blank(m){
  let a=.154;
  for(let i=1;i<=43;i++){
    const b=mix(.154,tip,i/43);
    axis(m,0,-a,-b,radius(a),radius(b),0x214645,carbon,i<12?14:10);
    a=b
  }
  for(const [d,length] of [[.196,.012],[.261,.012],[.384,.007],[.875,.017]]){
    const r=radius(d);
    axis(m,0,-d,-d-length,r*1.07,r*1.05,black,wrap,14);
    for(const z of [d,d+length])axis(m,0,-z,-z-.00189,r*1.08,r*1.08,amber,chrome,14)
  }
  for(const [d,h,r] of guides){
    const rr=radius(d);
    const wireRad=.00065+r*.046,arch=r*1.01,mark=.015+r;
    const end=d===tip;
    ring(m,0,-h,-d,arch,wireRad*1.42,0x181d21,alloy,'xy',16,6);
    ring(m,0,-h,-d,arch+wireRad*1.62,wireRad,pewter,chrome,'xy',16,5);
    const f=rr*1.06;
    for(const side of [-1,1]){
      wire(m,[[0,-f,-d+mark],[side*r*.48,-h*.61,-d+r*.57],
        [side*r*.94,-h+r*.29,-d]],wireRad*.86,silver,chrome,5)
    }
    if(d<1.23)wire(m,[[0,-f,-d-mark*.62],[0,-h+r,-d]],wireRad,gun,chrome);
    const z=-d+mark;
    axis(m,0,z,z+mark*.67,f*1.17,f*1.21,end?gun:thread,wrap,12);
    axis(m,0,z-.00062,z+.00158,f*1.2,f*1.2,amber,chrome,12);
    axis(m,0,z+mark*.6,z+mark*.71,f*1.22,f*1.22,bronze,chrome,12)
  }
}
export const gripA=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),.129)
  .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.857));

// The reel hand has the thumb over the blank and the stem between the
// middle and ring fingers. The other hand closes around the winding knob.
function reelHand(m){
  const base=new Batch(),ids=new Map();
  paddlerHand(base,1);
  // Retain the articulated sleeve and strap in their original bind frame.
  for(let i=0;i<base.tile.length;i++){
    const k=base.tile[i];
    if(k!==17&&k!==10&&k!==11)continue;
    ids.set(i,m.tile.length);
    m.v(base.pos.slice(3*i,3*i+3),base.ns.slice(3*i,3*i+3),
      base.col.slice(3*i,3*i+3),base.uv[2*i],base.uv[2*i+1],k)
  }
  for(const i of base.idx)if(ids.has(i))m.idx.push(ids.get(i));
  const c=cos(.857),s=sin(.857);
  const neutral=([x,y,z])=>[x*c-z*s,y,x*s+z*c];
  function loft(rows,n,id,k,r){
    const start=m.tile.length;
    for(let i=0;i<rows.length;i++){
      const {center,A,B,tone,length}=rows[i];
      for(let j=0;j<=n;j++){
        const a=TAU*j/n-PI;
        const q=plus(A.map(v=>v*sin(a)),B,cos(a));
        const point=neutral(plus(center,q)).map(x=>x*.001);point[0]+=.29;
        const N=unit(neutral(q));
        const dye=shade(k,tone*(.94+.06*cos(a)));
        m.v(point,N,dye,a*r,length,id);
        if(i&&j){
          const v=start+i*(n+1)+j;
          m.idx.push(v-n-2,v,v-n-1,v-n-2,v-1,v)
        }
      }
    }
  }
  const palm=[
    [20,5,0,1.57,32,8,.67],[23,7,0,1.565,41,14,.89],
    [28,8,2,1.53,45,17],[34,9,7,1.426,46,21],
    [41,7,14,1.216,47,24],[45,4,23,1.067,46,26],
    [48,-1,33,.963,43,27],[51,-6,41,.90,41,27],
    [55,-10,49,.857,39,27,.83],[59,-15,53,.857,37,26,.71]
  ].map(([x,y,z,a,r,d,tone=1],i)=>({
    center:[x,y,z],A:[cos(a)*r,0,-sin(a)*r],B:[0,d,0],tone,length:-8+i*9
  }));
  loft(palm,22,15,0x53575c,43);
  function finger(list,thumb=false){
    let length=0,across=[0,0,1];
    const rings=list.map(([x,y,z,r,tone=1],i)=>{
      const center=[x,y,z],prev=list[i-1],next=list[i+1];
      const tangent=unit(vec(prev||center,next||center));
      if(prev)length+=Math.hypot(...vec(prev,center));
      const side=unit(cross(tangent,across));
      across=cross(side,tangent);
      return {center,A:across.map(t=>t*r),B:side.map(t=>t*r),tone,length}
    });
    loft(rings,10,thumb?16:9,thumb?0x43464a:0x51565b,thumb?12:10)
  }
  for(let i=0;i<4;i++){
    const z=[-34,-12.5,12.4,32.7][i],r=[10.7,11.2,10.6,9.65][i];
    const t=[-.5,0,1.3,4.4][i],l=[-1,-1.6,0,2.1][i];
    finger([
      [34,9,z,r*.85,.73],[30,5,z,r*1.05],[28,-4,z,r],
      [26,-12,z,r*.985],[21,-19,z,r*.95,.89],[15,-24,z,r*.932],
      [6+t,-26,z,r*.909],[l-3+t,-25,z,r*.872,.86],
      [l-11+t,-22,z,r*.831],[l-16+t,-18,z,r*.77],
      [l-19+t,-13-t,z,r*.65,.93],[l-21+t,-10-t,z,r*.37,.86],
      [l-22+t,-8-t,z,.73,.69]
    ])
  }
  finger([
    [49,6,23,16,.76],[44,12,17,19],[38,16,10,18],
    [29,19,4,16],[19,24,-3,14.9],[9,27,-11,13.6,.92],
    [0,28,-22,12.7],[-6,27,-33,12.2],[-10,25,-44,11.8,.93],
    [-13,23,-53,10.5],[-15,21,-60,8],[-15,20,-64,4.7],
    [-15,20,-65,.83,.79]
  ],true)
}
export const reelY=-.106,crankZ=-.006,crankRadius=.054;
export const knob=[-.148,reelY,crankZ];
function reel(m){
  // Narrow foot between the middle and ring fingers, tapered neck and
  // a rounded gearbox. The rotor and spool revolve around the -Z axis.
  m.box(0,-.016,0,.013,.004,.081,gun,alloy);
  const neck=[[0,-.018,.001],[0,-.047,.003],[0,-.069,.018],[0,-.087,.011]];
  wire(m,neck,.0064,0x838485,chrome,12);
  wire(m,neck.map(([x,y,z])=>[x,y,z-.0051]),.0051,gun,alloy,12);
  const y=reelY,z=crankZ;
  m.oval(0,y,0,.027,.032,.049,gun,18,12,enamel);
  m.oval(0,y-.009,.021,.021,.026,.031,0x313438,14,9,alloy);
  axis(m,y-.007,.041,.05,.017,.012,pewter,chrome,20,true);
  axis(m,y-.007,.05,.052,.012,.0107,gun,enamel,20,true);
  axis(m,y-.007,.052,.053,.009,.0084,bronze,chrome,18,true);
  for(const s of [-1,1]){
    const barrel=(a,b,r0,r1,k,t)=>m.tube([a*s,y,z],[b*s,y,z],r0,r1,k,24,t,0,true);
    barrel(.018,.024,.026,.024,0x2c3132,alloy);
    barrel(.024,.026,.024,.022,bronze,chrome);
    barrel(.026,.031,.0215,.0176,0x3c4042,enamel);
    barrel(.031,.034,.0157,.0148,pewter,chrome);
    barrel(.034,.035,.0138,.0123,black,alloy);
    for(let i=0;i<3;i++){
      const a=TAU*i/3+.43;
      m.oval(s*.0305,y+cos(a)*.018,z+sin(a)*.018,.0011,.00185,.00185,pewter,8,5,chrome)
    }
  }
  axis(m,y,-.023,-.04,.028,.035,0x545a58,chrome,24,true);
  axis(m,y,-.034,-.038,.034,.0351,amber,chrome);
  axis(m,y,-.036,-.049,.031,.032,black,alloy,24,true);
  axis(m,y,-.04,-.078,.014,.013,pewter,chrome);
  // Thin rim over the rubber drive seal.
  ring(m,0,y,-.046,.032,.0014,silver)
}
function rotor(m){
  const y=reelY;
  axis(m,y,-.048,-.06,.034,.039,gun,alloy,24,true);
  for(const side of [-1,1]){
    const mount=[side*.045,y,-.111];
    const arch=[[side*.028,y,-.051],[side*.039,y,-.069],[side*.043,y,-.091],mount];
    wire(m,arch,.0067,gun,enamel,12);
    wire(m,arch.map(([x,y,z])=>[x+side*.0054,y,z]),.00167,bronze,chrome,8);
    m.oval(...mount,.0068,.011,.011,0x3c3e42,12,8,alloy);
    m.tube([side*.05,y,-.111],[side*.053,y,-.111],.006,.0045,silver,14,chrome,0,true)
  }
}
// The bail pivots on a spindle between the two rotor mounts.
function bailWire(m){
  const y=reelY;
  wire(m,[[.045,y,-.109],[.046,y+.007,-.121],[.041,y+.013,-.133]],.0049,silver,chrome,9);
  m.tube([.04,y+.011,-.126],[.039,y+.014,-.135],.005,.005,bronze,14,chrome);
  const bail=[];
  for(let i=0;i<=18;i++){
    const a=PI*i/18;
    bail.push([.045*cos(a),y+.013*(1-i/18)+.047*sin(a),-.111-.021*(1-i/18)-.019*sin(a)])
  }
  wire(m,bail,.00121,silver,chrome,8)
}
function spool(m){
  const y=reelY;
  axis(m,y,-.057,-.075,.033,.034,0x757776,chrome,32);
  axis(m,y,-.075,-.081,.035,.034,bronze,chrome,32,true);
  axis(m,y,-.081,-.089,.034,.0293,black,enamel,32);
  axis(m,y,-.089,-.122,.0293,.0298,0xb1bba6,braid,40);
  axis(m,y,-.122,-.125,.033,.034,amber,chrome,32,true);
  axis(m,y,-.125,-.127,.034,.032,0xa97442,chrome,32,true);
  axis(m,y,-.127,-.129,.032,.027,pewter,chrome,32,true);
  axis(m,y,-.129,-.135,.021,.019,gun,wrap,24,true);
  axis(m,y,-.135,-.137,.018,.014,black,enamel,24,true);
  m.oval(0,y,-.138,.0058,.015,.003,pewter,8,6,chrome);
  for(let i=0;i<18;i++){
    const a=TAU*i/18;
    m.oval(.0335*cos(a),y+.0335*sin(a),-.066,.00194,.00194,.0058,black,7,4,rubber)
  }
  for(const z of [-.073,-.06])ring(m,0,y,z,.0338,.00086,amber)
}
function crank(m){
  const y=reelY,z=crankZ,r=crankRadius;
  const bar=(x1,x2,dy,w,s,k,t)=>
    m.tube([x1,y+dy,z],[x2,y+dy,z],w,s,k,20,t,0,true);
  bar(-.031,-.046,0,.012,.009,gun,alloy);
  bar(-.046,-.052,0,.009,.008,bronze,chrome);
  bar(-.052,-.064,0,.008,.007,pewter,chrome);
  wire(m,[[-.062,y,z],[-.07,y+.008,z],[-.08,y+.036,z],[-.084,y+r,z]],.00497,silver,chrome,10);
  wire(m,[[-.063,y,z+.004],[-.07,y+.008,z+.004],[-.08,y+.036,z+.004],[-.084,y+r,z+.004]],.0016,gun,alloy);
  bar(-.08,-.093,r,.007,.007,gun,enamel);
  bar(-.093,-.104,r,.006,.008,bronze,chrome);
  bar(-.104,-.114,r,.013,.0178,black,rubber);
  bar(-.114,-.187,r,.0178,.0178,0x312f29,rubber);
  bar(-.187,-.194,r,.0178,.014,black,rubber);
  bar(-.194,-.195,r,.009,.0082,bronze,chrome)
}

function finish(m,bindings){
  const geometry=m.geometry();
  geometry.setAttribute('joint',new T.Uint8BufferAttribute(bindings||new Uint8Array(m.tile.length).fill(6),1));
  return geometry
}
export function rodGeometry(){
  const m=new Batch(),bindings=[];
  const bind=id=>{while(bindings.length<m.tile.length)bindings.push(id)};
  rod(m);reel(m);bind(0);
  rotor(m);bind(1);bailWire(m);bind(8);spool(m);bind(2);crank(m);bind(3);
  paddlerHand(m,-1);bind(4);
  reelHand(m);bind(5);
  blank(m);bind(0);
  return finish(m,bindings)
}
function treble(m,y,r){
  tube(m,[0,y+.001,0],[0,y-r*1.45,0],r*.063,gun,chrome,6);
  for(let i=0;i<3;i++){
    const a=TAU*i/3;
    const sp=(x,h)=>[r*cos(a)*x,y+h*r,r*sin(a)*x];
    wire(m,[sp(0,-1.36),sp(.24,-1.83),sp(.67,-1.92),sp(.95,-1.58),sp(.91,-1.05)],r*.061,gun,chrome,5);
    m.tube(sp(.91,-1.05),sp(.78,-.62),r*.069,.0001,silver,5,chrome)
  }
}
export function lureGeometry(id){
  const m=new Batch();
  ring(m,0,-.002,0,.0017,.00052,silver);
  if(id==='blade'){
    tube(m,[0,0,0],[0,-.063,0],.00053,silver);
    m.oval(0,-.014,0,.0026,.0026,.0026,amber,9,6,chrome);
    m.oval(.008,-.027,.003,.008,.0184,.00138,0xf19b55,14,12,chrome);
    m.oval(0,-.048,0,.0057,.013,.0057,0x9c311d,12,8,enamel);
    for(const h of [.042,.047,.052])ring(m,0,-h,0,.0052,.0011,amber,chrome,'xz');
    treble(m,-.062,.0074)
  }else if(id==='jig'){
    m.oval(0,-.009,0,.007,.0069,.007,0xc78d19,12,8,enamel);
    for(const s of [-1,1])m.oval(0,-.008,.0066*s,.0023,.0023,.0011,black,8,5,enamel);
    for(let i=0;i<7;i++){
      m.oval(0,-.015-i*.00347,0,.0049,.0033,.0049,0xd5ed34,9,5,enamel)
    }
    const tail=Array.from({length:20},(_,i)=>{
      const t=i/19*PI*1.64;
      return [-.011+.011*cos(t),-.039-.015*sin(t)-t*.0026,0]
    });
    wire(m,tail,.0029,0xf3f356,enamel,6);
    wire(m,[[0,-.03,0],[0,-.039,0],[.004,-.042,0],[.009,-.042,0],[.013,-.037,0],[.012,-.029,0]],.00059,silver)
  }else if(id==='spoon'){
    m.oval(0,-.039,0,.0115,.036,.0028,0xf2f0db,14,13,alloy);
    for(const s of [-1,1])m.quad([-.009,-.019,s*.0028],[.011,-.037,s*.0028],
      [.009,-.058,s*.0028],[-.011,-.04,s*.0028],0xbd3424,enamel);
    treble(m,-.075,.0092)
  }else{
    const crank=id==='crank',pop=id==='popper';
    const k=crank?0xc7cb47:pop?0xfbecbd:0xd7e4e7,w=crank?.013:pop?.0095:.008;
    const a=crank?.026:pop?.031:.044;
    m.oval(0,-a-.002,0,w,a,w*.85,k,16,12,enamel);
    m.oval(-w*.66,-a-.002,0,w*.46,a*.89,w*.59,crank?0x466831:pop?0xeee5d1:0x315367,14,12,enamel);
    for(const s of [-1,1]){
      m.oval(0,-a*.5,w*.68*s,.003,.003,.0024,0xc99b46,9,6,chrome);
      m.oval(0,-a*.49,w*.83*s,.0018,.0018,.0016,black,8,6,enamel)
    }
    if(pop)m.cyl(0,-.004,0,.008,.004,0xa3341e,16,.009,enamel);
    else m.quad([.004,-.01,-.008],[.004,-.01,.008],[.019,.005,.007],[.019,.005,-.007],0xb4bbc3,alloy);
    if(crank)for(const h of [.017,.026,.035])ring(m,0,-h,0,w*.88,.00137,0x1d3929,enamel,'xz');
    treble(m,-2*a-.002,.0077)
  }
  return finish(m)
}

// A laminated rim with a knotless, loose rubber bag. The rim is one
// local unit across. The handle projects towards the forearm.
export const netSocket=[-.204,-.262,.02],netAxis=unit([-.42,-.81,.35]);
export const netNeck=plus(netSocket,netAxis,.044);
export const netGripDistance=.19;
export function netGeometry(){
  const m=new Batch(),bag=new Batch();
  const ringPoint=(a,r,t)=>[.5*r*cos(a),.283*r*sin(a),t+.011*r*r*cos(2*a)];
  for(const [r,dz,w,k,id] of [[1,.007,.014,0x9f5c2e,wood],[1,.016,.0064,0xe6b679,wood],
    [.983,.013,.003,0x4c3320,wood],[1.017,.015,.0038,0x71391b,wood],[.98,-.005,.005,0x222628,rubber]]){
    wire(m,Array.from({length:85},(_,i)=>ringPoint(TAU*i/84,r,dz)),w,k,id,8)
  }
  for(let i=0;i<54;i++){
    const a=TAU*i/54;
    wire(m,[ringPoint(a,.956,-.025),ringPoint(a,.976,.017),ringPoint(a,.997,.026),
      ringPoint(a,1.022,.016),ringPoint(a,1.019,-.009)],.00183,black,rubber,5)
  }
  const stem=d=>plus(netSocket,netAxis,d);
  const grip=(a,b,r0,r1,k,t)=>m.tube(stem(a),stem(b),r0,r1,k,18,t,0,true);
  grip(.003,.047,.032,.028,0xae7237,wood);
  m.oval(...stem(.012),.035,.031,.031,0xa76736,16,9,wood);
  m.oval(-.209,-.275,.055,.009,.009,.003,pewter,12,7,chrome);
  for(const s of [-1,1]){
    const a=-1.999+s*.19;
    m.tube(stem(.047),ringPoint(a,1,.005),.027,.0148,0xab6631,14,wood)
  }
  // A telescopic alloy shaft between the socket and the cork. The
  // joint follows the hoop while the glove stays within arm's reach.
  const shaft=m.tile.length;
  grip(.028,.048,.028,.028,black,rubber);
  grip(.048,.052,.029,.029,bronze,chrome);
  grip(.052,.067,.022,.022,pewter,alloy);
  grip(.067,.071,.029,.029,gun,rubber);
  grip(.071,.074,.028,.028,bronze,chrome);
  grip(.074,.367,.026,.028,0xd6a775,cork);
  grip(.367,.378,.029,.029,black,rubber);
  // Regular diamond webbing across a concave bag, tensioned at the rim.
  for(let i=0;i<=22;i++){
    const r=i/22;
    for(let j=0;j<=72;j++){
      const a=TAU*j/72;
      const z=-.221+.214*r**3.7+.017*r*(1-r)*sin(3*a)-.011*r*(1-r)*cos(8*a);
      const p=ringPoint(a,r,z);
      const n=unit([-1.65*cos(a)*r**2.7,-2.94*sin(a)*r**2.7,1]);
      const x=p[0]+.086*cos(a)*r**3.1+.004*sin(12*p[1]+3*a)*r;
      const y=p[1]+.117*sin(a)*r**3.1+.0018*cos(18*p[0]-3*a)*r;
      bag.v(p,n,rgb(0x2c3030),x-y,x+y,mesh);
      if(i&&j){
        const k=i*73+j;
        bag.idx.push(k-74,k-1,k,k-74,k,k-73)
      }
    }
  }
  const bindings=new Uint8Array(m.tile.length).fill(6);
  bindings.fill(7,shaft);
  return {rim:finish(m,bindings),bag:finish(bag)}
}
