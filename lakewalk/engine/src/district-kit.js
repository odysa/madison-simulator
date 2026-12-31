import {shade} from './mesh.js';
import {GLASS,ENAMEL,CUT_STONE,IRON_SASH,LOUVRES,capitals} from './landmark-surfaces.js';

// Traverse the same clockwise edge order as the main facade builder.
// The positive local z direction always points away from the interior.
export function elevations(m,p,y,wall){
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const x=p[i],z=p[i+1],dx=p[j]-x,dz=p[j+1]-z;
    const a=Math.hypot(dx,dz);
    if(a<.01)continue;
    m.at(x,y,z,Math.atan2(dz,dx));wall(a,i/2)
  }
  m.at()
}

export function soffit(m,p,y,color,mat=CUT_STONE){
  const first=m.idx.length,v=m.ns.length;
  m.flat([p],y,color,mat,4.1);
  for(let i=first;i<m.idx.length;i+=3){
    const a=m.idx[i];m.idx[i]=m.idx[i+2];m.idx[i+2]=a
  }
  for(let i=v+1;i<m.ns.length;i+=3)m.ns[i]=-1
}

export function shell(m,p,lo,hi,color,mat,top=0xbab8ad){
  elevations(m,p,lo,a=>m.panel(a/2,(hi-lo)/2,0,a,hi-lo,color,mat,a/3.37,(hi-lo)/3.37));
  m.flat([p],hi,top,10,4.35)
}

export function plantRoom(m,p,lo,hi,lod,tint=0x9c9b96,visible=null){
  const h=hi-lo;
  elevations(m,p,lo,(a,j)=>{
    if(visible&&!visible(j))return;
    if(lod===2)return m.panel(a/2,h/2,0,a,h,tint,10,a/3.37,h/3.37);
    const lower=Math.min(2.4,h*.6);
    m.panel(a/2,lower/2,0,a,lower,shade(tint,.808),LOUVRES);
    m.panel(a/2,(h+lower)*.5,0,a,h-lower,tint,ENAMEL);
    m.panel(a/2,h-.061,.041,a,.123,0xcdccc8,ENAMEL);
    if(!lod&&a>5){
      const n=Math.max(1,Math.round(a/3.07));
      for(let i=1;i<n;i++)m.panel(a*i/n,h*.5,.027,.074,h,0x726f69,ENAMEL)
    }
  });
  m.flat([p],hi,lod===2?0xbab8ad:0xcbc9be,10,lod===2?4.35:3.41)
}

// Continuous curtainwall. At close range divide the sheet into real
// panes so that each piece gets its own reflection and interior depth.
const frame=0x424440,glass=[.973,1.051,1.078];
export function curtain(m,l,r,b,t,cols,rows,lod,z=0,tint=glass){
  const w=r-l,h=t-b;
  if(w<.025||h<.05)return;
  if(lod||cols<=1){
    m.panel((l+r)/2,(b+t)/2,z,w,h,tint,IRON_SASH,cols,rows);
    return
  }
  const step=w/cols;
  for(let j=0;j<cols;j++){
    const x=l+(j+.5)*step;
    m.panel(x,(b+t)/2,z,step,h,shade(tint,.958+.042*((j*7)%5)/4),IRON_SASH,1,rows);
    if(j&&h>2.9)m.panel(x-step*.5,(b+t)/2,z+.051,.069,h,frame,ENAMEL)
  }
  if(rows>1)for(let i=1;i<rows;i++)m.panel((l+r)/2,b+i*h/rows,z+.038,w,.061,frame,ENAMEL)
}

export function lobbyDoor(m,x,b,z,n,lod,name='',d=.997){
  const w=n*d,h=2.47;
  if(lod){
    m.panel(x,b+h/2,z+.031,w,h,0x9eb0b1,IRON_SASH,n,1);
    return
  }
  m.panel(x,b+h/2,z,w+.138,h+.154,0x222323);
  m.box(x,b+.048,z+.065,w+.114,.096,.249,0x787572,ENAMEL);
  m.box(x,b+h+.027,z+.045,w+.124,.116,.146,0x50524e,ENAMEL);
  for(let i=0;i<n;i++){
    const a=x-w/2+(i+.5)*d,u=a+(i%2?-1:1)*d*.388;
    m.panel(a,b+h/2,z+.055,d-.021,h-.01,0x565957,ENAMEL);
    m.panel(a,b+1.302,z+.06,d-.218,h-.382,0x262a27);
    m.panel(a,b+1.302,z+.068,d-.264,h-.421,0xd0e4e6,GLASS);
    m.box(a,b+1.029,z+.092,d-.221,.045,.041,0x9d9e9a,ENAMEL);
    m.box(u,b+1.074,z+.149,.033,.497,.038,0xcacac4,ENAMEL);
    for(const y of [.871,1.29])m.panel(u,b+y,z+.123,.082,.044,0x2a2e2d,ENAMEL);
    m.panel(a,b+1.463,z+.088,.135,.03,0xc6b253,ENAMEL)
  }
  if(name){
    capitals(m,name,x,b+2.958,z+.084,w*.846,.298,0x252621);
    capitals(m,name,x,b+2.982,z+.097,w*.846,.298,0xf7f4e7)
  }
}

// Pairs of actual return faces for deep sunshades. Leave their rear
// open against the glass instead of filling it with a second wall.
export function blade(m,x,b,t,w,depth,co,mat,z=0){
  const l=x-w*.5,r=x+w*.5,f=z+depth;
  m.panel(x,(b+t)*.5,f,w,t-b,co,mat);
  const edge=shade(co,.898);
  m.quad([l,b,z],[l,b,f],[l,t,f],[l,t,z],edge,mat);
  m.quad([r,b,f],[r,b,z],[r,t,z],[r,t,f],edge,mat)
}

// Two accessible entrances coincide with joins in the mapped outline, so
// the single-edge frontage selector cannot inset them. These dimensions
// describe the two-panel entry sets, not the much wider main entrances.
// OSM nodes 5448561143 (White Hall) and 2993377984 (Van Hise).
export function sideLobby(m,w,lod){
  if(lod===2)return;
  const x=-521.3,z=157.3,a=-1.5645,d=.064;
  m.at(x,w.altitude(x,z)-.049,z,a);
  m.box(0,1.436,d-.169,3.072,3.179,.431,0xcac2b3,CUT_STONE);
  m.panel(0,1.358,d+.057,2.435,2.923,0x33342f,ENAMEL);
  lobbyDoor(m,0,0,d+.067,2,lod,'',1.073);
  if(!lod){
    m.panel(0,2.671,d+.078,2.161,.213,0x99adbc,GLASS);
    m.box(0,3.021,d+.119,3.484,.204,.846,0xbab1a0,CUT_STONE);
    m.panel(0,2.958,d+.552,3.491,.053,0x545246,ENAMEL);
    m.box(1.279,1.096,d+.082,.13,.186,.051,0x81817a,ENAMEL);
    m.panel(1.279,1.09,d+.114,.078,.073,0x264069,ENAMEL)
  }
  m.at()
}
