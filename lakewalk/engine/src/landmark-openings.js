import {PI} from './geo.js';
import {shade} from './mesh.js';
import {GLASS,ENAMEL,CUT_STONE,OAK,BRONZE,TERRACOTTA,MILK_GLASS} from './landmark-surfaces.js';

const aged=0xb8a68a,dark=0x2d302f,limestone=0xd6c5a9;
// Opening widths, sill and crown, measured directly on the window atlas.
const sashShape=[
  [258/512,110/512,422/512],[322/512,103/512,440/512],
  [478/512,98/512,458/512],[292/512,83/512,464/512]
];

export function sash(m,x,y,z,w,h,co,kind,cols=1,rows=1){
  m.panel(x,y,z,w,h,co,kind,cols,rows);
  if(m.buildingLod||kind===18)return;
  reveals(m,x,y-h/2,z,w,h,kind,cols,rows)
}

export function reveals(m,x,y,z,w,h,kind,cols,rows,light=false){
  const type=kind-16,arched=kind===19;
  const shape=sashShape[type],W=w/cols,H=h/rows;
  if(W<1.632||H<2.016||kind===18)return;
  const masonry=m.warmMasonry,material=masonry?TERRACOTTA:CUT_STONE;
  const stone=masonry?0xa85d42:limestone,sill=masonry?0xae805f:aged;
  const r=shape[0]*W*.5,low=shape[1]*H,top=shape[2]*H;
  const u=Math.min(.184,W*.054),depth=masonry?.149:.131;
  for(let j=0;j<rows;j++){
    const base=y+H*j+low,crown=y+j*H+top;
    const spring=arched?crown-shape[0]*H*.5:crown;
    // At the third story the silhouette and sill shadow do most of the
    // work. Let the textured frame carry the fine relief up there.
    const simple=light||base>7.68;
    for(let k=0;k<cols;k++){
      const c=x+w*((k+.5)/cols-.5),a=c-r,b=c+r;
      // Sloping sills, inner reveal and a recessed, darker drip edge.
      if(simple){
        m.quad([a-u,base-.207,z+.131],[b+u,base-.207,z+.131],
          [b+u,base-.044,z+.131],[a-u,base-.044,z+.131],sill,material);
        m.quad([a-u,base-.044,z+.131],[b+u,base-.044,z+.131],
          [b+u,base+.007,z],[a-u,base+.007,z],limestone,material);
        continue
      }
      m.box(c,base-.077,z+.043,2*r+u*2.44,.16,depth*2.21,sill,CUT_STONE);
      m.panel(c,base-.161,z+.191,2*r+u*2.37,.023,0x6c594a);
      for(const side of [-1,1]){
        const left=side<0;
        const X=c+r*side,Y=X+u*side;
        const P=[X,base,z+.017],Q=[X,spring,z+.017],U=[X+side*.018,base,z+depth],V=[X+side*.018,spring,z+depth];
        if(left)m.quad(U,P,Q,V,shade(stone,.639),material);
        else m.quad(P,U,V,Q,shade(stone,.718),material);
        m.panel((X+Y)*.5,(base+spring)*.5,z+depth,u,spring-base,stone,material);
        if(left)m.quad([Y,base,z+.003],[Y,base,z+depth],[Y,spring,z+depth],[Y,spring,z+.003],stone,material);
        else m.quad([Y,base,z+depth],[Y,base,z+.003],[Y,spring,z+.003],[Y,spring,z+depth],stone,material)
      }
      if(!arched){
        m.box(c,crown+.063,z+.059,2*r+2.486*u,.159,depth*1.973,stone,material);
        m.panel(c,crown-.02,z+.049,2*r,.049,0x52443b);
        continue
      }
      const n=r>1.18?15:11,ry=crown-spring;
      const P=(a,s,d)=>[c+Math.cos(a)*(r+s),spring+Math.sin(a)*(ry+s),z+d];
      for(let i=0;i<n;i++){
        const q=i*PI/n,v=(i+1)*PI/n,keystone=i*2===n-1;
        const out=keystone?u*1.416:u,dist=depth+(keystone?.042:0);
        const tint=keystone?shade(stone,1.115):shade(stone,1-.084*(i%2));
        m.quad(P(q,0,dist),P(q,out,dist),P(v,out,dist),P(v,0,dist),tint,material);
        m.quad(P(q,0,.005),P(q,0,dist),P(v,0,dist),P(v,0,.005),shade(stone,.614),material);
        m.quad(P(q,out,dist),P(q,out,0),P(v,out,0),P(v,out,dist),shade(tint,.893),material)
      }
    }
  }
}

// Fixed storefront glazing interspersed with the operable pairs of doors.
export function storefront(m,x,y,z,w,h,n=3,frame=dark){
  m.box(x,y+.5*h,z,w+.079,h+.077,.093,0x262c29,ENAMEL);
  m.panel(x,y+.545*h,z+.062,w-.133,h*.836,0xe4ebe6,GLASS);
  m.panel(x,y+.075*h,z+.092,w-.05,h*.116,0x4d4e43,OAK);
  for(let i=0;i<=n;i++)m.box(x+w*(i/n-.5),y+h*.524,z+.097,.107,h*.97,.142,frame,ENAMEL);
  for(let f of [.137,.708,.978])m.box(x,y+f*h,z+.104,w+.146,.112,.128,frame,ENAMEL);
  m.box(x,y+.085,z+.104,w+.116,.134,.211,0x7b7764,ENAMEL);
  if(!m.buildingLod){
    for(let i=0;i<n;i++){
      m.panel(x+w*((i+.5)/n-.5),y+h*.854,z+.099,.034,h*.249,frame,ENAMEL);
      m.panel(x+w*((i+.5)/n-.5),y+.241,z+.136,w/n-.147,.172,0x414941,ENAMEL)
    }
  }
}

export function sconce(m,x,y,z,size=1){
  const s=size;
  m.box(x,y,z,.232*s,.562*s,.103*s,dark,ENAMEL);
  m.box(x,y-.146*s,z+.148*s,.087*s,.098*s,.34*s,dark,ENAMEL);
  m.box(x,y-.185*s,z+.372*s,.344*s,.102*s,.348*s,0x473f34,BRONZE);
  m.box(x,y+.082*s,z+.374*s,.267*s,.429*s,.259*s,0xffedca,MILK_GLASS);
  for(let i of [-1,1])for(let j of [-1,1]){
    const u=x+i*.141*s,v=z+(.369+j*.139)*s;
    m.box(u,y+.076*s,v,.026*s,.475*s,.026*s,dark,ENAMEL)
  }
  m.box(x,y+.329*s,z+.374*s,.41*s,.061*s,.41*s,dark,ENAMEL);
  for(let i=0;i<4;i++){
    const p=k=>[x+.286*s*Math.cos((k+.5)*PI/2),y+.354*s,z+.374*s+.286*s*Math.sin((k+.5)*PI/2)];
    m.tri(p(i+1),p(i),[x,y+.512*s,z+.374*s],0x4a443a,BRONZE)
  }
  m.cyl(x,y+.535*s,z+.374*s,.044*s,.117*s,0x544437,6,.031*s,BRONZE)
}

export function leader(m,x,y,z,h,metal=0x655846){
  m.cyl(x,y+h*.5,z,.068,h,metal,8,.068,BRONZE,false);
  const spacing=h/Math.ceil(h/2.821);
  for(let i=.303;i<h;i+=spacing){
    m.cyl(x,y+i,z,.082,.066,0x766c53,8,.082,BRONZE,false);
    m.box(x,y+i,z-.082,.23,.059,.127,metal,BRONZE)
  }
  m.tube([x,y+.04,z],[x,y-.133,z+.311],.073,.079,metal,8,BRONZE);
  m.box(x,y+h-.081,z-.083,.32,.297,.388,metal,BRONZE);
  m.box(x,y+h+.016,z-.057,.358,.088,.439,0x807259,BRONZE)
}

