import {sides,pi,turn} from './rathskeller-plan.js';
import {tints as t,unit,plaster,panel,oak,oakY,brass,ceramic,cork,steel,hot,art,paint,terrazzo} from './rathskeller-frame.js';
import {ink} from './rathskeller-print.js';

export function flooring(m,u,v,X,Z,high=0,col=t.floor,f=terrazzo){
  // Share actual edge vertices between the hall and both side rooms.
  // A several-metre T-junction can leave a tiny line of uncovered samples
  // near floor height after clipping against the camera's near plane.
  const across=f===terrazzo?[-9.151,-8.663,-4.153,4.153,8.663,10.891]:[23.696];
  const along=f===terrazzo?[0,5.188,9.552,13.916,14.154,15.429]:[];
  const xx=[u,...across.filter(a=>a>u&&a<X),X];
  const zz=[v,...along.filter(a=>a>v&&a<Z),Z];
  for(let i=1;i<xx.length;i++)for(let j=1;j<zz.length;j++){
    const a=xx[i-1],b=xx[i],c=zz[j-1],d=zz[j];
    m.flat((a+b)*.5,high,(c+d)*.5,b-a,d-c,col,f)
  }
  if(!high)m.stage.area(u,v,X,Z)
}

// The glazed rail sits proud of the oxblood stained tongue-and-groove
// wainscot on the piers, the long walls and the deep arched reveals.
export function dado(m,x,z,w){
  if(w<=.002)return;
  m.face(x,.458,z+.012,w,.917,t.panel,panel);
  m.box(x,.045,z+.019,w,.09,.031,0x57312b,oak,34);
  m.box(x,.926,z+.021,w,.043,.04,0x63442c,oak,2);
  m.box(x,.997,z+.025,w,.122,.05,0xd4c7aa,ceramic,2);
  m.box(x,1.067,z+.043,w,.035,.086,t.cream,ceramic,2);
  m.box(x,1.093,z+.023,w,.018,.046,0x815d3c,ceramic,2)
}

export function wall(m,a,b,z,ceiling=4.39,c=t.wash,wood=true){
  if(b<=a)return;
  m.face((a+b)*.5,ceiling*.5,z,b-a,ceiling,c);
  if(wood)dado(m,(a+b)*.5,z,b-a);
  m.block((a+b)*.5,z,b-a,wood?.145:.066)
}

function decor(m,p,q,w,d,c,f){
  m.quad(p,q,[q[0]+w[0],q[1]+w[1],d],[p[0]+w[0],p[1]+w[1],d],c,f)
}

// Bright aprons converge to a line of tiny dark and gilt painted tiles.
// These are segmental plaster openings through masonry, not arch textures.
export function arch(m,W,opening,rise,depth,opts={}){
  const {spring=1.117,height=4.44,color=t.wash,lining=0xc08a54,
    border=0x643a27,back=true,fret=false,base=true,detail=.062}=opts;
  const h=rise-spring,r=opening*.5,Z=depth*.5,n=opts.steps||Math.max(18,Math.ceil(opening*4.5)),dx=W-opening;
  const A=(i,d=0,z=Z)=>{
    const a=(i/n-.5)*pi;
    return [(r+d)*Math.sin(a),spring+(h+d)*Math.cos(a),z]
  };
  for(let i=0;i<n;i++){
    const a=A(i),b=A(i+1),p=A(i,0,-Z),q=A(i+1,0,-Z);
    const u=[a[0],height,Z],v=[b[0],height,Z];
    m.quad(a,b,v,u,color,plaster,[...a.slice(0,2),...b.slice(0,2),v[0],height,u[0],height]);
    if(back)m.quad(q,p,[p[0],height,-Z],[q[0],height,-Z],color);
    const axis=i=>unit([-Math.sin(pi*(i/n-.5))*h,-Math.cos(pi*(i/n-.5))*r,0]);
    const uv=[0,0,depth,0,depth,pi*r/n,0,pi*r/n];
    m.quad(a,p,q,b,lining,plaster,uv,[axis(i),axis(i),axis(i+1),axis(i+1)]);
    if(!detail)continue;
    const band=(v,w,d,co,f=paint)=>{
      m.quad(A(i,v,Z+d),A(i+1,v,Z+d),A(i+1,w,Z+d),A(i,w,Z+d),co,f)
    };
    band(0,detail,.006,border);
    band(detail,detail+.026,.007,0xd59e5e);
    if(detail>.07)band(detail+.026,detail+.037,.008,border);
    if(fret){
      const j=i+.5;
      m.quad(A(i,.039,Z+.009),A(j,.012,Z+.009),A(i+1,.039,Z+.009),A(j,.067,Z+.009),0xe4b058,ceramic);
      for(const s of sides){
        const a=s<0?.083:depth-.162;
        // A narrow painted bead sits just proud of the intrados.
        // Coincident faces flicker on the curved reveal as the eye moves.
        m.quad(A(i,-.004,Z-a-.086),A(i,-.004,Z-a),A(i+1,-.004,Z-a),A(i+1,-.004,Z-a-.086),
          i%2?0xb34428:0xf0ae51,paint)
      }
    }
  }
  for(const s of sides){
    const u=s*(r+dx*.25);
    if(dx>.001){
      m.box(u,spring*.5,0,dx*.5,spring,depth,color,plaster,48);
      m.box(u,(height+spring)*.5,0,dx*.5,height-spring,depth,color,plaster,48);
      m.block(u,0,dx*.5,depth,.042);
      if(base){
        dado(m,u,Z,dx*.5);
        if(back)m.side(u,-Z,pi,()=>dado(m,0,0,dx*.5))
      }
      // Reveal trim begins at the same joint on either side of the pier.
      m.side(s*r,0,s*pi/2,()=>{
        m.face(0,spring*.5,.003,depth,spring,lining);
        if(base)dado(m,0,0,depth)
      })
    }
    if(detail&&spring>1.104)m.face(s*(r+detail*.5),(spring+1.104)*.5,Z+.008,detail,spring-1.102,border)
  }
}

// The beam saddle and its plaster bands are sampled at common stations.
// The shallow cork-panelled groin vault falls into all four capitals.
const roof=(u,v)=>4.31-1.203*(u*u*v*v);
function rib(m,w,beamWidth=.348){
  const n=18,b=beamWidth*.5;
  const P=(i,y,z)=>{
    const s=2*i/n-1;
    return [s*w*.5,roof(s,1)+y,z]
  };
  const path=[
    [-.2,-b-.019,0x83552c],[-.194,-b-.031,0x6f4126],[-.16,-b-.039,0xb9833d],
    [-.128,-b-.009,0x965922],[-.086,-b-.009,0xad7136],[-.086,-b-.045,0x6b3724],
    [-.056,-b-.045,0x8a532b],[.068,-b-.045,0xb7793a],[.206,-b-.045,0xb7793a]
  ];
  for(let i=0;i<n;i++){
    m.quad(P(i,-.20,-b-.019),P(i+1,-.20,-b-.019),P(i+1,-.20,b+.019),P(i,-.20,b+.019),0xc18446);
    for(const s of sides){
      for(let j=1;j<path.length;j++){
        const [y,z]=path[j-1],[Y,Z,c]=path[j];
        const a=P(i,y,s*z),d=P(i+1,y,s*z),p=P(i,Y,s*Z),q=P(i+1,Y,s*Z);
        if(s<0)m.quad(a,d,q,p,c);else m.quad(d,a,p,q,c)
      }
      const z=s*(b-.024);
      m.quad(P(i,-.202,z-.009),P(i+1,-.202,z-.009),P(i+1,-.202,z+.009),P(i,-.202,z+.009),0x834419,paint)
    }
  }
}
function soffit(m,x,z,H,n){
  const V=(a,r,d=0)=>[x+r*Math.sin(a),H+(n[0]*r*Math.sin(a)+n[2]*r*Math.cos(a))/(-n[1])-.019+d,z+r*Math.cos(a)];
  for(let j=0;j<10;j++){
    const a=j*turn/10,b=(j+1)*turn/10;
    m.tri(V(0,0),V(b,.079),V(a,.079),0xffeed1,hot);
    m.quad(V(b,.079),V(b,.102),V(a,.102),V(a,.079),0x685340,steel)
  }
  m.lamp(x,H-.069,z,1.92,0xffd7a6,.074,1,5.6);
  m.halo(x,H-.096,z,.49,0xffe0ad,.085)
}
export function vault(m,a,b,p,q,beams,lights=true){
  const w=b-a,d=q-p,n=w>6?10:6,k=6;
  const P=(u,v)=>[a+w*(u+1)*.5,roof(u,v),p+d*(v+1)*.5];
  const N=(u,v)=>unit([-4.812*u*v*v/w,-1,-4.812*u*u*v/d]);
  for(let i=0;i<n;i++)for(let j=0;j<k;j++){
    const u=2*i/n-1,U=2*(i+1)/n-1,v=2*j/k-1,V=2*(j+1)/k-1;
    const A=P(u,v),B=P(U,v),C=P(U,V),D=P(u,V);
    m.quad(A,B,C,D,0x573426,cork,[A[0],A[2],w/n,d/k],[N(u,v),N(U,v),N(U,V),N(u,V)])
  }
  for(const z of beams.x)m.side((a+b)*.5,z,0,()=>rib(m,w));
  for(const x of beams.z)m.side(x,(p+q)*.5,pi/2,()=>rib(m,d));
  if(lights){
    for(const s of sides)for(const t of w>6?sides:[0]){
      const u=t*.54,v=s*.53,[x,y,z]=P(u,v);
      soffit(m,x,z,y-.021,N(u,v))
    }
  }
}

export function capital(m,x,z){
  m.side(x,z,0,()=>{
    m.block(0,0,.633,.633,.012);
    m.box(0,1.405,0,.565,2.81,.565,t.wash,plaster,48);
    for(let i=0;i<4;i++)m.side(0,0,i*pi*.5,()=>dado(m,0,.285,.633));
    const bands=[
      [2.753,.299,0x996642],[2.784,.322,t.cream],[2.813,.324,0xb88a57],
      [2.84,.306,0x744227],[3.264,.38,0x6f3124],[3.29,.397,0x452617],
      [3.316,.423,0xc39659],[3.362,.422,0xd99c53],[3.378,.442,0xe2b671]
    ];
    for(let i=0;i<4;i++)m.side(0,0,i*pi*.5,()=>{
      for(let j=1;j<bands.length;j++){
        const [y,r]=bands[j-1],[Y,R,c]=bands[j];
        m.quad([-r,y,r],[r,y,r],[R,Y,R],[-R,Y,R],c,j===4?art:ceramic,j===4?ink('medal'):null)
      }
      for(const s of sides){
        m.rod([s*.286,2.795,.305],[s*.368,3.302,.38],.026,0x4d2b1d,oakY,4)
      }
    });
    // Bowl uplighters hidden by the ribs, aimed into each side of the vault.
    for(const i of [0,1,2,3])m.side(0,0,(i+.5)*pi*.5,()=>{
      m.lamp(0,3.541,.588,1.57,0xffb760,.098,2,2.72,[0,.96,.28]);
      m.halo(0,3.523,.599,.84,0xffbe49,.092)
    });
    m.lathe(0,0,[[3.36,.18],[3.556,.499],[3.593,.483]],0xba874b,paint,12)
  })
}

export function corbel(m,x,y,z,w=.54){
  m.box(x,y,z,w,.078,.194,0xb28a5c,ceramic,2);
  m.box(x,y+.052,z+.017,w+.041,.052,.211,0xe2b979,ceramic,2);
  for(let j=-2;j<=2;j++){
    m.box(x+w*.183*j,y-.102,z+.036,w*.123,.138,.077,0xb88859,ceramic,2);
    m.cyl(x+w*.183*j,y-.178,z+.036,w*.053,.044,t.cream,brass,6)
  }
}
