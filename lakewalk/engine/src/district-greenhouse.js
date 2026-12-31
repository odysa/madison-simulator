import {elevations,lobbyDoor} from './district-kit.js';
import {IRON_SASH,ENAMEL,CUT_STONE,LOUVRES} from './landmark-surfaces.js';

// The gabled roofs at Walnut and Botany and the
// curved roofs at Smith have very different cross-sections in 3DEP.
// Build the glazed sides, ends and roof on the same measured frame.
const aluminum=0xc8cbc4,shadow=0x777671,green=[1.249,1.463,1.083],sky=[1.178,1.322,1.374];

function bay(m,lod,L,R,N,S,sill,eave,top,left,right,arched=false){
  const W=R-L,D=S-N;
  const cols=Math.max(2,Math.round(W/.89)),rows=Math.max(2,Math.round(D/.959));
  const steps=arched?(lod===2?4:lod?6:12):2;
  const side=(a,b,n,d,x)=>{
    const p=(u,y,z=0)=>[a[0]+(b[0]-a[0])*u,y,a[1]+(b[1]-a[1])*u]
      .map((t,i)=>t+z*(i===0?(a[1]-b[1])/d:i===2?(b[0]-a[0])/d:0));
    const layer=(lo,hi,out,c,t,w=1,h=1)=>m.quad(p(0,lo,out),p(1,lo,out),p(1,hi,out),p(0,hi,out),c,t,w,h);
    layer(-2.49,sill,0,0xd1b6a0,sill>.7?7:CUT_STONE,d/2.8,1);
    layer(sill,eave,0,green,IRON_SASH,n,Math.max(2,Math.round((eave-sill)/.906)));
    if(lod===2)return;
    layer(eave-.059,eave+.059,.037,aluminum,ENAMEL);
    if(!lod){
      layer(sill-.033,sill+.068,.054,shadow,ENAMEL);
      for(let k=0;k<n;k++){
        const a=k/n-.032/d,b=k/n+.032/d;
        m.quad(p(a,sill,.046),p(b,sill,.046),p(b,eave,.046),p(a,eave,.046),aluminum,ENAMEL)
      }
      const levels=Math.max(2,Math.round((eave-sill)/.906));
      for(let j=1;j<levels;j++){
        const y=sill+(eave-sill)*j/levels;
        layer(y-.024,y+.024,.049,aluminum,ENAMEL)
      }
    }
  };
  side([L,S],[R,S],cols,W,W);
  side([R,N],[L,N],cols,W,W);
  if(left)side([L,N],[L,S],rows,D,D);
  if(right)side([R,S],[R,N],rows,D,D);
  const at=t=>eave+(top-eave)*(arched?1-(2*t-1)**2:1-Math.abs(2*t-1));
  for(let i=0;i<steps;i++){
    const a=L+i*W/steps,b=L+(i+1)*W/steps,h=at(i/steps),H=at((i+1)/steps);
    const region=(z,d,q=0)=>[[a,h+q,z],[b,H+q,z],[b,H+q,z-d],[a,h+q,z-d]];
    m.quad(...region(S,D),sky,IRON_SASH,arched?1:Math.max(2,Math.round(cols/2)),rows);
    for(const s of [-1,1]){
      const z=s===1?S:N;
      const [x0,x1,y0,y1]=s===1?[a,b,h,H]:[b,a,H,h];
      m.quad([x0,eave-.041,z],[x1,eave-.041,z],[x1,y1,z],[x0,y0,z],sky,IRON_SASH,
        arched?1:Math.round(cols/2),1);
      if(!lod)m.quad([x0,y0-.064,z+s*.036],[x1,y1-.064,z+s*.036],
        [x1,y1+.049,z+s*.036],[x0,y0+.049,z+s*.036],aluminum,ENAMEL)
    }
    if(!lod)for(let i=0;i<rows;i+=arched?4:3)m.quad(...region(S-.38-D*i/rows,.065,.03),aluminum,ENAMEL)
  }
  if(lod!==2){
    if(!lod)for(const s of [-1,1]){
      const z=s===1?S+.06:N-.06;
      // Thin truss posts continue the side mullions into each peak.
      for(let i=1;i<cols;i++){
        const x=L+i*W/cols,l=x-s*.029,r=x+s*.029,y=at(i/cols)-.026;
        m.quad([l,eave,z],[r,eave,z],[r,y,z],[l,y,z],aluminum,ENAMEL)
      }
    }
    const mid=(L+R)*.5;
    m.box(mid,top+.022,(S+N)/2,.2,.127,D+.045,aluminum,ENAMEL,0,true);
    if(!lod){
      m.box(L,eave,(N+S)/2,.131,.183,D+.14,shadow,ENAMEL,0,true);
      m.box(mid,top+.113,(N+S)/2,.093,.083,D*.987,shadow,ENAMEL,0,true)
    }
  }
}

function botany(m,b,lod){
  const y=b[3];
  // The shallow Y-shaped connector to Birge. Follow the two diagonal
  // wall segments, leaving the south-facing garden outside its footprint.
  const p=b[6][0].slice(2,26);
  elevations(m,p,y,(a,i)=>{
    if(!i)return;
    m.panel(a/2,.287,0,a,4.246,0xe9d3b9,9);
    m.panel(a/2,3.067,0,a,1.314,sky,IRON_SASH,Math.max(1,Math.round(a)),2);
    if(!lod)m.panel(a/2,3.724,.038,a,.127,aluminum,ENAMEL)
  });
  m.flat([p],y+3.72,0xb7b8b2,10,2.96);
  m.at(-326.738,y,289.401,.1278);
  for(let i=0;i<6;i++){
    const l=.084+6.354*i,r=l+6.354,s=i===0?28.729:i===4?33.612:i===5?32.96:32.536;
    bay(m,lod,l,r,8.934,s,.032,1.891,3.571,i===0||i===1||i===4,i===5||i===4)
  }
}

function walnut(m,b,w,lod){
  m.at(-2014.9,b[3],71.5,.00857);
  for(let i=0;i<8;i++){
    bay(m,lod,9.972*i,9.972*(i+1),.204,26.195,.47,2.739,5.235,i===0,i===7);
    bay(m,lod,61.21+5.897*i,61.21+5.897*(i+1),28.356,74.434,-.081,1.936,3.917,i===0,i===7)
  }
  m.box(62.641,1.094,27.279,3.244,4.157,2.215,aluminum,10);
  if(lod===2)return;
  m.at(-1943.6,w.altitude(-1943.6,72.484)-.05,72.484,Math.PI+.0137);
  m.box(0,1.247,-.155,3.073,3.023,.423,shadow,ENAMEL);
  lobbyDoor(m,0,0,.077,2,lod);
  m.box(0,2.788,.422,3.326,.168,1.336,aluminum,ENAMEL)
}

function smith(m,b,w,lod){
  // One high 20 m span and five 5.88 m ranges. The west service
  // door faces the street, at the northern end of the main range.
  m.at(-1009,b[3],217.86,Math.PI/2+.01349);
  bay(m,lod,0,20.088,0,18.546,1.113,4.62,7.914,true,false,true);
  for(let i=0;i<5;i++){
    const l=20.088+i*5.889;
    bay(m,lod,l,l+5.889,0,18.546,1.11,4.62,6.36,false,i===4,true);
    if(!lod){
      m.box(l+1.26,2.34,18.666,1.359,1.423,.27,shadow,ENAMEL);
      m.panel(l+1.26,2.34,18.811,1.223,1.229,aluminum,LOUVRES);
      m.tube([l,.386,18.613],[l,4.68,18.613],.084,.084,aluminum,5,ENAMEL)
    }
  }
  if(lod===2)return;
  m.at(-1027.627,w.altitude(-1027.627,219.85)-.04,219.85,Math.PI/2+.0122);
  m.box(0,1.439,-.105,2.964,3.552,.405,aluminum,ENAMEL);
  lobbyDoor(m,0,0,.134,2,lod);
  m.box(0,3.253,.526,3.167,.141,1.462,shadow,ENAMEL);
  if(!lod)for(const s of [-1,1])m.tube([s*1.366,2.2,.189],[s*1.366,3.206,1.203],.047,.047,aluminum,5,ENAMEL)
}

export function greenhouse(m,b,w,lod){
  if(b[0]===38856039)smith(m,b,w,lod);
  else if(b[0]===37748615)walnut(m,b,w,lod);
  else botany(m,b,lod);
  m.at()
}
