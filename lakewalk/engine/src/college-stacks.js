import {random} from './geo.js';
import {shade} from './rathskeller-frame.js';
import {C,mat,half,pi,sides} from './college-frame.js';

const papers=[0xd2c59d,0xe0d2b8,0xeee7d1,0xe1d5c4,0xcbbc9b,0xe8dfcc];
const jackets=[0x693e35,0x393f50,0x453e39,0xb2a8a2,0x656849,0x9d6c4b];
const atlas=Array.from({length:256},(_,i)=>[(i%32+.077)/32,(Math.floor(i/32)+.977)/8,.846/32,-.954/8]);

// Volumes have their own binding, shelf mark and projecting fore edge.
// Runs include short matching series, thin journals and the occasional
// leaning volume. Shares of the atlas are deterministic in both builds.
function titles(m,R,x,y,z,width,short=false){
  let left=x-width*.5,end=x+width*.5;
  const used=width*(short?.43+.54*R():R()<.28?.64+.27*R():.962+.036*R());
  const rest=(width-used)*R()*.68;
  left+=rest;end=left+used;
  if(used<.12)return;
  const base=.201+.045*R(),lo=left;
  const stagger=R()<.67;
  const books=[];
  while(end-left>.014){
    const set=R()<.185,number=set?2+Math.floor(R()*4):1;
    const h=Math.min(.276,base+R()*.064-.023);
    const w=.017+.036*R(),key=Math.floor(R()*256);
    const tint=jackets[Math.floor(R()*jackets.length)];
    const d=z-.023*(R()-.23),j=stagger&&end-left<.109?(end-left-w)*.76:0;
    for(let k=0;k<number&&end-left>.014;k++){
      const r=Math.min(end,left+w),lean=Math.min(end-r,Math.max(0,j));
      books.push({l:left,r,h,d:d-.002*R(),key,c:tint,lean});
      left=r+.001+lean
    }
  }
  const last=books.length;
  if(!last)return;
  m.bookCount=(m.bookCount||0)+last;
  // A dark recess prevents gaps behind the bindings. The same recessed
  // face keeps short books from bleeding the sky into the rear shelf.
  const top=Math.min(end,left);
  m.face((lo+top)*.5,y+.089,z-.027,top-lo,.176,0x31282a,mat.stack);
  for(let i=0;i<last;i++){
    const {l,r,h,d,key,c,lean}=books[i],Y=y+h;
    const L=[l,y,d],P=[l+lean,Y,d],U=[r,y,d],Q=[r+lean,Y,d];
    const A=[l+lean,Y,z-.17],B=[r+lean,Y,z-.17];
    m.quad(L,U,Q,P,c,mat.spine,atlas[key]);
    if(y<1.64)m.quad(P,Q,B,A,papers[(key+i)%papers.length],mat.page);
    const prev=books[i-1],next=books[i+1];
    if(!prev||prev.d<d-.003||prev.h<h-.004||lean){
      const u=!prev||lean?z-.17:Math.min(prev.d,d)-.002;
      const lowH=!prev||lean||prev.h<h-.004?z-.17:u;
      m.quad([l,y,u],L,P,[l+lean,Y,lowH],shade(c,.82),mat.canvas)
    }
    if(!next||next.d<d-.003||next.h<h-.004||lean){
      const u=!next||lean?z-.17:Math.min(next.d,d)-.002;
      const highH=!next||lean||next.h<h-.004?z-.17:u;
      m.quad(U,[r,y,u],[r+lean,Y,highH],Q,shade(c,.82),mat.canvas)
    }
  }
}

function label(m,x,z,a,key,y,w=.356){
  m.side(x,z,a,()=>{
    m.box(0,y,0,w+.029,.274,.034,0x665447,mat.poly);
    m.ink(key,0,y,.019,w,.247)
  })
}

// Typical 36-inch bays with two independently filled faces. The tall
// stacks use rolled steel, the low circulating shelves are golden maple.
export function shelf(m,x,z,a,seed,{bays=2,tiers=3,wood=true,one=false,head=null,display=false}={}){
  const randomize=random(45+seed*10813);
  const P=.9144,G=wood?.332:.314,L=P*bays,H=.126+tiers*G,D=one?.314:.556;
  const tint=wood?0xd49c55:0x514c4b,F=wood?mat.ash:mat.gloss;
  const jamb=wood?.029:.037;
  m.side(x,z,a,()=>{
    m.block(0,0,L+.045,D+.019);
    m.box(0,.061,0,L,.121,D-.062,wood?0x9b6c41:0x3b3638,F,32);
    m.box(0,(H+.105)*.5,one?-.142:0,L,H-.103,.021,wood?0xbd8a4a:0x443e3e,F,48);
    for(let i=0;i<=bays;i++){
      const u=i*P-L*.5;
      m.box(u,H*.5,0,jamb,H,D,tint,wood?mat.grain:mat.gloss,48);
      if(!wood){
        for(const s of sides)
          m.box(u,H*.5,s*(D*.5+.002),jamb+.007,H,.013,0x6a7376,mat.stack,48)
      }
    }
    for(let j=0;j<=tiers;j++){
      const v=.108+j*G,thick=wood?.032:.022;
      m.box(0,v,0,L+.024,thick,D-.003,tint,F);
      if(j===tiers)continue;
      for(let b=0;b<bays;b++){
        const u=P*(b+.5)-L*.5;
        for(const side of one?[1]:sides)m.side(u,0,side===1?0:pi,()=>{
          const y=v+thick*.5+.001,z=D*.5-.014;
          if(display&&(j===1||b===bays-1&&j===2)){
            for(let i=-1;i<=1;i++){
              const art=['text','cover','mapbook','novel'][(seed+j+b+i+6)%4];
              m.pitch(i*.268,y+.126,z-.07,.189,.252,.021,-.297,0x824f32,mat.canvas,art,mat.ink)
            }
            m.box(0,y+.016,z,.818,.033,.022,C.wood,mat.ash)
          }else{
            titles(m,randomize,0,y,z,P-jamb-.017,wood?randomize()<.47:randomize()<.05)
          }
        })
      }
    }
    if(head){
      for(const s of sides)label(m,s*(L*.5+.037),0,-s*half,head,H-.279,Math.min(D-.086,.35))
    }
  })
}

// The return cart is parked clear of the double row passages. Its two
// steel decks tilt toward the centre divider.
export function cart(m,x,z,a,seed=54){
  const R=random(seed);
  m.side(x,z,a,()=>{
    m.block(0,0,.975,.464);
    for(const k of sides){
      const p=k*.449;
      for(const s of sides){
        m.box(p,.527,s*.2,.034,.897,.035,0x685a4b,mat.gloss);
        m.rod([p-.021,.065,s*.196],[p+.021,.065,s*.196],.064,C.dark,mat.rubber,10,true)
      }
      m.rod([p,.972,-.207],[p,.972,.207],.019,0x534336,mat.gloss,8,true)
    }
    for(const h of [.176,.583]){
      m.box(0,h,0,.934,.037,.453,0xaf8968,mat.gloss);
      m.box(0,h+.142,0,.887,.27,.019,0xb19579,mat.gloss);
      for(const s of sides)m.side(0,0,s===1?0:pi,()=>titles(m,R,0,h+.023,.213,.812,true))
    }
  })
}
