import {shade} from './mesh.js';
import {CUT_STONE,ENAMEL,IRON_SASH,LOUVRES,capitals} from './landmark-surfaces.js';
import {elevations,curtain,lobbyDoor,soffit} from './district-kit.js';

// The Bakke replaced the Natatorium after the county laser survey.
// The existing outline traces the entrance court and the woodland arc.
// Separate setbacks for the promenade, pool windows and running track
// follow the UW aerial view of Lakeshore, October 2023. See the audit.
const track=[
  -1708.5,-10.6,-1707.8,-13.1,-1706.3,-15.1,-1703.9,-16.35,
  -1697.3,-17.08,-1690.1,-18.68,-1682.7,-21.09,-1674.5,-24.9,
  -1667.51,-29.71,-1662.5,-34.17,-1657.09,-39.78,-1652.7,-44.43,
  -1649.46,-45.86,-1645.33,-46.03,-1645.29,-50.99,
  -1557.24,-50.09,-1557.63,-10.52,-1623.22,-11.26,
  -1635.25,-10.1,-1644.49,-7.67,-1652.09,-4.09,-1658.52,.46,
  -1663.19,5.43,-1667.39,11.75,-1671.25,19.79,-1674.88,31.38,
  -1708.09,31.09
];
const roof=[
  -1640.05,-9.93,-1565,-9.13,-1565.1,37,-1582.5,38.4,-1600.1,38.5,
  -1618.3,38.1,-1635.7,36.9,-1640,35.2,-1643.2,32.9,-1645,29.8,
  -1646,26.3,-1648.8,13.76
];
const metal=0xac9f93,light=0xc0b3a6,pine=0x7e5c40,dark=0x534943,
  glass=[1.033,1.171,1.203],stone=0xe2d2bd,wall=0x837569;

// Maintain a continuous edge and soffit across the short curved spans.
// The cap projects far enough to cast a shadow down the window stack.
function lip(m,p,y,overhang,h,tint,lod){
  const u=[];
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const k=(i+2)%p.length,x=p[i],z=p[i+1];
    const d=Math.hypot(x-p[j],z-p[j+1]),e=Math.hypot(p[k]-x,p[k+1]-z);
    const a=(x-p[j])/d,b=(z-p[j+1])/d,c=(p[k]-x)/e,f=(p[k+1]-z)/e;
    const t=overhang/Math.max(.68,1+a*c+b*f);
    u.push(x+t*(b+f),z-t*(a+c))
  }
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const X=u[i],Z=u[i+1],x=u[j],z=u[j+1],top=y+h;
    const co=shade(tint,.978+((71*i)%11)*.004);
    m.quad([X,y,Z],[x,y,z],[x,top,z],[X,top,Z],co,ENAMEL);
    if(lod!==2)m.quad([p[i],y,p[i+1]],[p[j],y,p[j+1]],[u[j],y,u[j+1]],[X,y,Z],pine,ENAMEL)
  }
  m.flat([u],y+h,0xa29c95,10,4.6)
}

// Preweathered zinc panels on two nested sweeps. Their widths follow
// the chord so the joints finish consistently at each change in curve.
function panels(m,l,r,b,t,col,lod,unit=.642){
  const w=r-l;
  if(lod||w<.9){
    m.panel((l+r)*.5,(b+t)*.5,0,w,t-b,col,ENAMEL);
    return
  }
  const n=Math.max(1,Math.round(w/unit)),d=w/n;
  m.panel((l+r)*.5,(b+t)*.5,0,w,t-b,shade(col,.645),ENAMEL);
  for(let i=0;i<n;i++){
    const a=.95+.011*((i*7+Math.floor(w*3))%10);
    m.panel(l+(i+.5)*d,(b+t)*.5,.031,d-.026,t-b,shade(col,a),ENAMEL)
  }
}

// Tall stainless mullions on the forest facade, set between the glass
// panels. The gym is lit through double-height clerestory windows.
function promenade(m,l,r,b,t,lod,double=false){
  const w=r-l,n=Math.max(1,Math.round(w/(double?1.662:1.48)));
  curtain(m,l,r,b,t,n,double?3:2,lod,0,glass);
  if(lod!==2){
    m.panel((l+r)/2,b+.066,.087,w,.132,dark,ENAMEL);
    m.panel((l+r)/2,t-.104,.087,w,.208,pine,ENAMEL);
    if(double){
      m.panel((l+r)/2,b+1.31,.073,w,.188,0x728083,ENAMEL);
      if(!lod)for(let i=0;i<n;i++)m.panel(l+i*w/n+.038,(b+t)*.5,.111,.096,t-b,0xbcb7aa,ENAMEL)
    }
  }
}

const deck=5.23,low=11.191,high=21.62;
export const bakkeHeights=[deck,low,12.863,high];

export function bakke(m,b,w,lod){
  const [,,,y,,,[p]]=b;
  // Ground. The lobby doors lie at the back of the concave court on
  // Observatory Drive. The long walls beside it are solid limestone.
  elevations(m,p,y,(a,i)=>{
    const entrance=i>=23&&i<=32,woodland=i<=12||i===35;
    if(entrance){
      m.panel(a/2,-.49,0,a,1.095,stone,CUT_STONE);
      promenade(m,0,a,.057,deck,lod);
      if(i===27)lobbyDoor(m,a/2,-.045,.097,2,lod,'',1.06);
      if(!lod){
        m.panel(a/2,3.427,.103,a,.094,dark,ENAMEL);
        m.panel(a/2,deck-.09,.11,a,.15,pine,ENAMEL)
      }
    }else if(woodland&&i!==1&&i!==10&&i!==35){
      const min=i===12?2.67:.83;
      m.panel(a/2,(min-1.65)/2,0,a,min+1.65,stone,CUT_STONE);
      m.panel(a/2,(min+4.54)*.5,0,a,4.54-min,0xa8b4ae,IRON_SASH,Math.max(1,Math.round(a/2.2)),1);
      m.panel(a/2,(deck+4.54)*.5,0,a,deck-4.54,stone,CUT_STONE);
      if(!lod&&i<=11)m.panel(a/2,min+.023,.064,a,.104,metal,ENAMEL)
    }else{
      m.panel(a/2,(deck-1.67)*.5,0,a,deck+1.67,stone,CUT_STONE);
      if(!lod&&a>5){
        m.panel(a/2,.228,.041,a,.318,0xaea396,CUT_STONE);
        m.panel(a/2,deck-.06,.051,a,.116,wall,ENAMEL);
        if(i===19){
          // The campus capital atlas has no ampersand. Spell it out.
          capitals(m,'BAKKE RECREATION AND WELLBEING CENTER',a*.435,3.845,.033,a*.828,.398,0x292927)
        }
        if(i===18||i===15||i===34){
          const u=a*(i===34?.335:.212),base=i===18?.565:-.112;
          m.panel(u,base+1.164,.038,1.251,2.349,0x716b62,ENAMEL);
          m.panel(u,base+1.133,.053,1.129,2.26,0xc6c9c9,ENAMEL);
          m.box(u+.381,base+1.08,.081,.197,.042,.093,dark,ENAMEL)
        }
      }
    }
  });

  // A waist of dark glass and ribbed metal between the buff stone and
  // the warm zinc edge. The roof beside the track is an outdoor deck.
  elevations(m,p,y,(a,i)=>{
    const l=i===34?5.8:0,r=i===34?a-3.67:a;
    if(i===19||i===20||i===35||i===13||i===14){
      panels(m,0,a,deck,low,metal,lod,1.01);
      if(!lod&&i===19){
        m.panel(a*.306,(deck+low)*.5,.067,a*.612,low-deck-1.767,0x7a7063,LOUVRES)
      }
    }else{
      if(l>0){
        panels(m,0,l,deck,low,wall,lod);
        panels(m,r,a,deck,low,wall,lod)
      }
      panels(m,l,r,deck,deck+.775,metal,lod,1.1);
      if(i===12||i===15||i===16||i===17||i===18){
        m.panel((l+r)*.5,(deck+low)*.5,0,r-l,low-deck-1.55,0xced6dc,IRON_SASH,Math.max(1,Math.round(a/2.5)),1)
      }else promenade(m,l,r,deck+.775,low-.775,lod);
      panels(m,l,r,low-.775,low,light,lod,1.08)
    }
  });
  lip(m,p,y+low,.35,.279,light,lod);
  // Slightly higher shallow roof over the east ice rink.
  elevations(m,roof,y,a=>m.panel(a*.5,12.162,0,a,1.644,metal,ENAMEL));
  m.flat([roof],y+12.984,0xc7bba6,10,4.36);

  // Offset upper skin. The central bend faces the wooded lakeshore.
  soffit(m,track,y+low+.289,pine,ENAMEL);
  elevations(m,track,y,(a,i)=>{
    const bottom=low+.282,top=high-.771;
    if(i===0){
      const start=a*.364;
      promenade(m,0,start,bottom+.381,top,lod,true);
      m.panel(start*.5,bottom+.192,0,start,.384,dark,ENAMEL);
      panels(m,start,a,bottom,top,metal,lod,.87)
    }else if(i>=1&&i<=13||i>=18&&i<=26){
      m.panel(a/2,bottom+.192,0,a,.384,pine,ENAMEL);
      promenade(m,0,a,bottom+.383,top,lod,true)
    }else if(i===15){
      // Substantial vertical fins along the north court wall.
      const edge=a*.075;
      panels(m,0,edge,bottom,top,metal,lod);
      panels(m,a-edge,a,bottom,top,metal,lod);
      m.panel(a/2,(bottom+top)*.5,0,a-edge*2,top-bottom,0x899da3,IRON_SASH,37,3);
      if(!lod)for(let j=1;j<37;j++){
        const x=edge+(a-edge*2)*j/37;
        m.panel(x,(bottom+top)*.5,.192,.257,top-bottom,wall,ENAMEL)
      }
    }else panels(m,0,a,bottom,top,wall,lod,1.17)
  });
  lip(m,track,y+high-.771,1.24,.771,metal,lod);
  if(!lod){
    // Framing and soffit of the sheltered court. Do not fill the
    // opening at eye level. The roof projects in front of both doors.
    m.at(-1655.65,y,22.09,-.045);
    m.box(0,4.1,1.58,12.167,.246,5.12,dark,ENAMEL);
    m.box(0,3.968,1.58,12.06,.071,5.046,pine,ENAMEL);
    m.panel(0,4.109,4.161,12.184,.351,light,ENAMEL);
    for(let k=-5;k<=5;k+=2)m.box(k,3.924,2.13,.18,.029,.18,0xe7ddc9,ENAMEL)
  }
  m.at()
}
