import {elevations,curtain,blade} from './district-kit.js';
import {crest} from './landmark-corridor-kit.js';
import {banners} from './district-ground.js';
import {capitals,IRON_SASH,GLASS,ENAMEL,CUT_STONE,LOUVRES} from './landmark-surfaces.js';
import {hangingBanner,CLOTH_HANGING_TILE} from './flag-cloth.js';
import {rgb} from './mesh.js';

// The photographed north approach is a lower fan of glazing, not a
// continuation of the big rectangular arena roof. Dimensions and steps
// from USGS Dane Co 2017, entry details from UW map object 411.
const ivory=0xeeeae0,edge=0xc9c6bd,trim=0xc7cac5,red=0xb6142c,dark=0x544e4a;

function door(m,x){
  // Narrow paired red doors with kick plates and a glazed transom.
  m.panel(x,1.613,.064,2.293,3.284,dark,ENAMEL);
  m.panel(x,2.884,.081,2.204,.682,0xc5d2d8,IRON_SASH,2,1);
  m.box(x,.032,.137,2.238,.123,.362,0x898b89,ENAMEL);
  for(const s of [-1,1]){
    const u=x+s*.538;
    m.panel(u,1.291,.096,1.058,2.481,red,ENAMEL);
    m.panel(u,1.531,.106,.851,1.786,0x5a3035,ENAMEL);
    m.panel(u,1.531,.114,.811,1.732,0x9db0ba,GLASS);
    m.box(u,1.021,.167,.828,.063,.079,trim,ENAMEL);
    m.box(u-s*.423,1.083,.209,.036,.445,.042,0xd5cec0,ENAMEL);
    m.panel(u,.183,.107,.985,.154,0x962233,ENAMEL)
  }
}

function atrium(m,a,i,lod){
  const c=a/2,n=Math.round(a/1.13);
  const gates=i>=12&&i<=16;
  m.panel(c,-1.017,0,a,2.37,edge,CUT_STONE);
  if(lod===2){
    m.panel(c,5.386,0,a,10.57,0xb6c5cb,IRON_SASH,n,5)
  }else{
    curtain(m,0,a,.166,3.294,n,2,lod);
    if(gates){
      const count=i===14?4:a>7.23?3:2;
      for(let k=0;k<count;k++){
        const x=a*(k+.5)/count;
        if(!lod)door(m,x);
        else{
          m.panel(x,1.326,.098,2.182,2.632,red,ENAMEL);
          m.panel(x,1.655,.121,1.94,1.768,0xb19f95,IRON_SASH,2,1)
        }
      }
    }
    m.panel(c,3.463,.051,a,.483,trim,ENAMEL);
    curtain(m,0,a,3.664,6.454,n,2,lod);
    m.panel(c,6.803,.051,a,.862,ivory,CUT_STONE);
    curtain(m,0,a,7.19,10.757,n,2,lod);
    if(gates){
      m.box(c,3.567,.977,a+.327,.233,2.169,0xcac7c0,ENAMEL);
      m.panel(c,3.553,2.078,a+.34,.141,0x454640,ENAMEL);
      if(!lod)for(const s of [-1,1]){
        m.tube([c+s*a*.312,3.687,1.831],[c+s*a*.312,4.985,0],.027,.027,dark,5,ENAMEL)
      }
    }
    if(!lod){
      // Heavy verticals at two adjacent bays, lighter sight lines between.
      for(let k=0;k<n;k+=3)blade(m,a*k/n,3.648,10.78,.131,.123,ivory,ENAMEL);
      for(const y of [3.983,5.72,7.886,9.52])m.panel(c,y,.067,a,.061,trim,ENAMEL)
    }
  }
  m.panel(c,11.534,.059,a+.034,1.743,ivory,CUT_STONE);
  if(lod<2){
    blade(m,0,.046,10.776,.341,.198,ivory,CUT_STONE);
    m.panel(c,12.387,.098,a+.069,.085,dark,ENAMEL);
    if(i===14){
      capitals(m,'KOHL CENTER',c,11.484,.107,13.338,1.068,0x826462);
      capitals(m,'KOHL CENTER',c,11.55,.16,13.338,1.068,red)
    }
  }
}

function flags(m,w,lod){
  const cols=lod?2:4,rows=lod?4:8;
  for(const [j,[x,z]] of banners.entries()){
    m.at(x,w.altitude(x,z),z,Math.PI+(x-265.9)*.0089);
    m.tube([0,-.11,0],[0,6.093,0],.097,.056,dark,lod?4:7,ENAMEL);
    if(!lod){
      m.tube([0,-.119,0],[0,.161,0],.178,.159,0x4b4943,8,ENAMEL,0,true);
      m.oval(0,6.097,0,.114,.124,.114,trim,6,3,ENAMEL)
    }
    const [back,front]=j%2?[red,ivory]:[ivory,red];
    m.box(.371,5.981,0,.889,.049,.061,dark,ENAMEL);
    const cx=.4675,topY=5.924,h=2.254,bw=.593;
    hangingBanner(m,{
      cx,topY,height:h,z:0,width:bw,cols,rows,normalZ:1,
      color:(v,u)=>u>.334+(1-v)*.666?front:back
    });
    if(!lod){
      // Co-moving bold geometric "W" on both faces sharing the cloth (u,v) phase.
      const colW=rgb(front);
      const strokes=[
        [[-.24,.21],[-.16,.21],[-.09,-.21],[-.17,-.21]],
        [[-.13,-.21],[-.05,-.21],[.02,.10],[-.04,.10]],
        [[-.02,.10],[.04,.10],[.11,-.21],[.03,-.21]],
        [[.07,-.21],[.15,-.21],[.24,.21],[.16,.21]]
      ];
      for(const face of [1,-1]){
        const zz=face*.012;
        for(const s of strokes){
          const start=m.tile.length;
          for(const [dx,dy] of s){
            const px=cx+dx*face,py=5.47+dy;
            const u=Math.max(0,Math.min(1,(topY-py)/h));
            const v=Math.max(0,Math.min(1,(px-(cx-bw*.5))/bw));
            m.v([px,py,zz],[0,0,1],colW,u,v,CLOTH_HANGING_TILE)
          }
          m.idx.push(start,start+1,start+2,start,start+2,start+3)
        }
      }
    }
  }
  m.at()
}

export function kohl(m,b,w,lod){
  const y=b[3],p=b[6][0];
  elevations(m,p,y,(a,i)=>{
    if(i>=9&&i<=17)return atrium(m,a,i,lod);
    const flanks=(i>=2&&i<=6)||(i>=27&&i<=34);
    const h=flanks?12.46:14.37;
    const face=i===18||i===19;
    m.panel(a/2,(h-6.23)/2,0,a,h+6.23,ivory,9,a/3.8,(h+6.23)/3.8);
    if(lod===2||a<2.4)return;
    m.panel(a/2,.014,.055,a,.362,edge,CUT_STONE);
    m.panel(a/2,h-.066,.051,a,.129,dark,ENAMEL);
    if(flanks||i===8||i===20){
      const n=Math.max(2,Math.round(a/1.254));
      m.panel(a/2,5.802,.055,a-.558,9.921,0xc6ced2,IRON_SASH,n,5);
      m.panel(a/2,6.806,.081,a,.765,ivory,CUT_STONE)
    }
    if(i===18)crest(m,a*.753,7.016,.104,1.964);
    if(!lod&&(face||!flanks&&a>6)){
      const count=Math.max(1,Math.round(a/(face?2.314:4.412)));
      for(let j=1;j<count;j++)m.panel(a*j/count,h/2,.041,.016,h-.159,0x9c9d95);
      for(let j=1;j<=4;j++)m.panel(a/2,2.892*j,.041,a,.016,0xabaca3)
    }
  });
  m.flat([p],y+12.38,0x9b9d99,10,4.73);
  // Inside the perimeter wall the roof rises first to a ring at
  // ~14 m, then to the large, nearly flat long-span roof.
  m.at(193.551,y,769.995,.03711);
  m.box(71.849,13.345,70.834,103.973,2.05,108.382,ivory,9,4.28,true);
  m.box(73.244,17.88,71.074,81.579,7.07,105.373,0xd4d5cf,10,5.61,true);
  m.box(73.244,21.478,71.074,81.971,.139,105.684,0xb1b4b1,ENAMEL,0,true);
  if(lod<2){
    m.box(73.244,21.776,71.074,80.792,.557,104.117,0xe5e6e0,10,5.73,true);
    for(const z of [20.698,122.716])m.box(73.244,22.662,z,79.631,1.61,1.599,edge,LOUVRES,3.068,true);
    for(let j=0;j<4;j++)m.box(65.24+j*7.884,22.745,71.418,5.378,1.587,12.93,edge,LOUVRES,3.03,true);
    flags(m,w,lod)
  }
  m.at()
}
