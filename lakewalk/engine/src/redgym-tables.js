import {M,C,pi,signs,unit,shade,hash,beam,cap} from './redgym-kit.js';
import {L,R,localRoom} from './redgym-lounge.js';
import {rise,lounge} from './redgym-plan.js';
import {leaflet} from './redgym-print.js';

const grey=0x464442,edge=0x313232,metal=0x6e7071;
// Standard 30 in work surface, flush with the indoor seated hand pose.
const table=.763,oak=0x96603d;
const leg=M.nickel;

function outline(w,d,r,n){
  const points=[];
  for(let j=0;j<4;j++)for(let i=0;i<=n;i++){
    const a=pi*.5*(j+i/n),s=Math.sin(a),c=Math.cos(a);
    const u=(j===0||j===1?1:-1)*(w*.5-r);
    const v=(j===0||j===3?1:-1)*(d*.5-r);
    points.push([u+s*r,v+c*r,s,c])
  }
  return points
}

// Chamfered and rounded corners. Flat work tops have a visibly separate
// edge band. Upholstery has a soft bevel and a pulled seam below the pad.
function pad(m,x,y,z,w,d,h,c,f,r=.06,b=.016,side=c,soft=true){
  const pts=outline(w,d,r,2);
  const loops=soft?[[0,b,-.63],[b,0,0],[h-b,0,.11],[h-.25*b,.32*b,.69],[h,b,1]]:
    [[0,.001,-.07],[h-b,0,.03],[h,b,.933]];
  const n=pts.length;
  const corners=([u,v,s,t],a,q)=>[x+u-q*s,y-h+a,z+v-q*t];
  const normal=([u,v,s,t],a)=>unit([s*Math.sqrt(1-a*a),a,t*Math.sqrt(1-a*a)]);
  const upper=[x,y,z],lower=[x,y-h,z];
  for(let i=0;i<n;i++){
    const p=pts[i],q=pts[(i+1)%n];
    for(let j=1;j<loops.length;j++){
      const [a,u,s]=loops[j-1],[e,v,t]=loops[j];
      m.quad(corners(p,a,u),corners(q,a,u),corners(q,e,v),corners(p,e,v),
        j===1?shade(side,.924):side,f,undefined,[normal(p,s),normal(q,s),normal(q,t),normal(p,t)])
    }
    const a=corners(p,h,b),b1=corners(q,h,b);
    m.tri(upper,a,b1,c,f,[x,-z,a[0],-a[2],b1[0],-b1[2]]);
    m.tri(lower,corners(q,0,loops[0][1]),corners(p,0,loops[0][1]),shade(side,.82),f)
  }
}
function caster(m,x,z){
  m.cyl(x,.061,z,.012,.061,metal,M.steel,5,false);
  m.tube([x-.016,.032,z],[x+.016,.032,z],.031,.031,edge,M.rubber,6,true)
}

function chair(m,index){
  const h=.459,w=.466;
  m.seat(h,table);
  pad(m,0,h,0,w,.446,.044,shade(0x302f2e,.936+hash(index)*.207),M.fabric,.051,.012,0x292a2c);
  for(const s of signs){
    // The study chairs in the MSC setup have plated sled rails. The
    // front sweep, rear support and floor runner are one bent tube.
    const x=s*.215;
    const run=[
      [.449,-.166],[.435,-.198],[.402,-.211],[.059,-.239],[.031,-.227],
      [.024,-.206],[.024,.247],[.032,.262],[.052,.273],[.421,.199],
      [.553,.229],[.764,.276]
    ];
    for(let j=1;j<run.length;j++){
      const [y,z]=run[j-1],[h,t]=run[j];
      m.rod([x,y,z],[x,h,t],.0098,0xbcbec2,M.nickel,5)
    }
    for(const z of [-.197,.216]){
      m.box(x,.014,z,.025,.025,.051,0x272829,M.rubber,32)
    }
    m.rod([x,.412,.194],[x,.501,.217],.015,C.iron,M.rubber,6);
    m.box(x,.413,-.008,.027,.039,.408,edge,M.rubber,16)
  }
  // The concave back is a fine charcoal web under tension, with a low
  // lumbar band and a small radius at the two upper corners.
  function p(i,t,d=0){
    const s=i*.25;
    const taper=Math.max(0,Math.abs(s)*4-3);
    return [s*.225,.511+t*.364-taper*t*.024,.227-.029*s*s+.069*t+d]
  }
  for(let i=-4;i<4;i++){
    m.meshBack(p(i,.113),p(i+1,.113),p(i+1,.924),p(i,.924));
    for(const [j,k]of [[0,.138],[.917,1]]){
      const a=p(i,j),b=p(i+1,j),c=p(i+1,k),d=p(i,k);
      const A=p(i,j,.021),B=p(i+1,j,.021),D=p(i,k,.021),E=p(i+1,k,.021);
      m.quad(b,a,d,c,0x28292c,M.panel);
      m.quad(A,B,E,D,0x242427,M.panel);
      m.quad(D,E,c,d,edge,M.rubber);
      m.quad(a,b,B,A,edge,M.rubber)
    }
  }
  for(const s of signs){
    beam(m,p(s*3.893,.024,.012),p(s*3.893,.971,.012),.024,.031,0x252628,M.panel,[0,0,1],true)
  }
  m.block(0,.033,.483,.504,.023)
}

function podium(m,x,z,w,d){
  const h=table;
  pad(m,x,h,z,w,d,.036,0xe3dfd3,M.enamel,.049,.005,0xc0b8a4,false);
  for(const s of signs){
    const u=x+s*(w*.5-.136);
    m.box(u,h-.219,z,.056,.379,.096,0xa5a6a2,leg,48);
    m.box(u,.231,z,.063,.381,.099,0x858687,leg,48);
    m.box(u,.084,z,.056,.051,d-.073,0x727374,leg);
    m.box(u,h-.067,z,.084,.063,d-.11,0x787e7e,leg,16);
    for(const j of signs)caster(m,u,z+j*(d*.5-.075))
  }
  m.box(x,h-.091,z,w-.296,.081,.051,0x757778,M.iron);
  m.block(x,z,w,d,.008)
}

export function bottle(m,x,y,z,c=0x3d7770){
  m.at(x,y,z,0,()=>{
    m.lathe(0,0,[[0,.037],[.014,.041],[.178,.041],[.199,.035],[.205,.031],
      [.211,.033,edge,M.rubber],[.249,.032,edge,M.rubber],[.25,0,grey,M.rubber]],c,M.paint,9);
    m.rod([-.021,.239,0],[-.02,.271,0],.006,edge,M.rubber,5);
    m.rod([.021,.239,0],[.02,.271,0],.006,edge,M.rubber,5);
    m.rod([-.023,.27,0],[.023,.27,0],.006,edge,M.rubber,5,true);
    m.face(0,.114,.041,.028,.032,0xe4dabc,M.paint)
  })
}
export function mug(m,x,y,z,band=0x8c4035){
  m.at(x,y,z,0,()=>{
    m.lathe(0,0,[[0,.031],[.014,.032],[.033,.033],[.036,.035,band],[.09,.04,band],
      [.091,.039],[.119,.044],[.124,.047,0x322a27,M.rubber],[.136,.046,0x322a27,M.rubber],
      [.141,.033,0x4a4039,M.rubber],[.141,0,0x403838,M.rubber]],0xe8ded0,M.plaster,9);
    m.face(0,.061,.04,.021,.008,0xf9dcc9,M.paint)
  })
}
export function journal(m,x,y,z,a,cover='notepad',pen=true){
  m.at(x,y,z,a,()=>{
    m.box(0,.015,0,.201,.029,.274,C.lime,M.plaster,48);
    m.flat(0,.002,0,.212,.282,C.red,M.hide);
    m.box(-.101,.014,0,.011,.029,.282,0x6e3c34,M.hide);
    leaflet(m,cover,0,.031,0,.213,.281);
    if(pen){
      m.rod([-.027,.038,.059],[.094,.038,-.019],.005,0x2f4558,M.enamel,6,true);
      m.rod([.065,.038,-.001],[.091,.038,-.017],.006,C.steel,M.steel,6)
    }
  })
}
function laptop(m,x,y,z,a){
  m.at(x,y,z,a,()=>{
    const grey=0x9e9d97;
    cap(m,0,.018,0,.331,.214,.019,grey,M.nickel,.006);
    m.flat(0,.019,.059,.105,.063,0x8d8e89,M.nickel);
    m.flat(0,.019,-.032,.306,.103,edge,M.rubber);
    for(let i=-6;i<=6;i++)m.box(i*.022,.019,-.032,.0015,.001,.101,C.nickel,M.nickel,32);
    for(let i=-2;i<=2;i++)m.box(0,.02,-.032+i*.017,.298,.001,.0015,C.nickel,M.nickel,32);
    beam(m,[0,.011,-.104],[0,.215,-.142],.01,.333,grey,M.nickel,[1,0,0],true);
    const face=(x,h)=>[x,.019+.188*h,-.095-.035*h];
    m.quad(face(-.156,0),face(.156,0),face(.156,1),face(-.156,1),C.paper,M.pixels,
      [1024/2048,2044/2048,356/2048,-240/2048])
  })
}
function tissues(m){
  m.at(-.151,table,-.312,.127,()=>{
    const box=0xd4c8a7;
    m.box(0,.039,0,.223,.078,.116,box,M.fabric,32);
    m.box(0,.076,0,.225,.006,.118,0xedebdd,M.plaster,16);
    m.flat(0,.0794,0,.129,.035,C.pin,M.fabric);
    for(const s of signs){
      for(let i=-2;i<=2;i++){
        const a=i*.042,h=i%2?.016:.041;
        m.side(a,s*.0584,s<0?pi:0,()=>m.face(0,h+.009,0,.026,.016,0x999165,M.panel))
      }
    }
    // A slack sheet pinched at the box slot and folded at the edge.
    function leaf(j,i){
      const n=j/6,top=hash(j,4);
      return [(n-.5)*(.097+.019*i),.079+.038*i+(i?.017*top:0),
        (i===2?.033:0)+.021*(hash(i,j)-.5)]
    }
    for(let j=0;j<6;j++)for(let i=0;i<2;i++){
      m.quad(leaf(j,i),leaf(j+1,i),leaf(j+1,i+1),leaf(j,i+1),C.white,M.plaster)
    }
  })
}
function group(m,x,z,idx){
  m.at(x,0,z,0,()=>{
    for(const s of signs)podium(m,0,.331*s,1.631,.656);
    let j=0;
    for(const s of signs)for(const k of signs){
      const salt=idx*7+j*3;
      m.at(k*.432,.0,s*(1.016+.063*hash(salt)),(s===1?0:pi)+(hash(salt,62)-.5)*.086,()=>{
        chair(m,idx*4+j++)
      })
    }
    for(const s of signs){
      const u=s===1?.17:-.12;
      leaflet(m,idx===0?'meet':idx===3?'sheet':'visit',.079*s,table+.002,.131+u,.163,.201,.315*s)
    }
    if(idx===0){
      bottle(m,-.691,table,.34);
      journal(m,.374,table,-.471,.113,'event')
    }else if(idx===1){
      mug(m,.689,table,-.278);
      laptop(m,-.437,table,.456,.014)
    }else if(idx===2){
      journal(m,-.324,table,-.461,-.304,'notepad');
      bottle(m,.679,table,.15,0x7c3c54)
    }else{
      tissues(m);
      mug(m,-.681,table,.173,0x59695b);
      journal(m,.483,table,.462,.171,'study')
    }
  })
}

// Individual café tables, soft cubes and the wall-length bench from
// the six-place layout along the south partition.
function bench(m){
  const x=R-.44,z=5.622,L=6.942;
  m.box(x,.249,z,.748,.489,L,0x302d2d,M.hide,32);
  m.box(R-.097,.693,z,.163,.696,L,0xddd2b9,M.fabric,2);
  m.box(x,.058,z,.801,.092,L,edge,M.rubber,32);
  m.block(x,z,.822,L+.04);
  for(let i=0;i<6;i++){
    const v=z+(i-2.5)*1.157;
    pad(m,x,.487,v,.768,1.147,.119,0x544a41,M.hide,.064,.019);
    pad(m,R-.158,1.045,v,.181,1.145,.617,0xcbbb9f,M.fabric,.057,.034);
    const a=R-1.109;
    pad(m,a,table,v,.701,.694,.039,0xe6e2d7,M.enamel,.085,.009,0xb8ab95,false);
    m.cyl(a,.043,v,.262,.059,0x4b4944,M.iron,10);
    m.cyl(a,(table+.024)*.5,v,.059,table-.052,0x73716d,M.steel,7,false);
    m.block(a,v,.666,.663,.021);
    const u=a-.707-.05*hash(i);
    m.at(u,0,v+.073*(hash(i,9)-.5),pi*.5,()=>{
      const c=[0x9a3552,0xca8440,0x8a4254,0x806548,0xac415e,0xa12d4d][i];
      m.cyl(0,.036,0,.181,.053,edge,M.rubber,10);
      m.lathe(0,0,[[.05,.198],[.077,.222],[.272,.216],[.391,.219],
        [.415,.221],[.431,.221,shade(c,.895)],[.448,.202],[.449,0]],c,M.fabric,12);
      m.seat(.449,table,'cafe');
      m.post(0,0,.221)
    });
    if(i===1)journal(m,a-.137,table,v,.865,'make');
    if(i===3)mug(m,a,table,v+.144);
    if(i===4)leaflet(m,'light',a,table+.002,v,.178,.249,.254)
  }
}
function lowSeat(m,x,z,a,tone=0x735441,room='reading',height=.591){
  m.at(x,0,z,a,()=>{
    for(const j of signs)for(const k of signs)m.cyl(j*.281,.094,k*.273,.023,.188,metal,M.steel,6);
    pad(m,0,.352,0,.751,.714,.224,shade(tone,.789),M.hide,.095,.029);
    pad(m,0,.447,-.058,.642,.589,.134,tone,M.hide,.065,.023);
    pad(m,0,.932,.293,.737,.163,.716,tone,M.hide,.067,.034);
    for(const j of signs){
      pad(m,j*.337,.647,.003,.091,.647,.419,tone,M.hide,.035,.019)
    }
    // Use the seat rail for circulation. The padded arm caps overhang it.
    m.block(0,0,.627,.634,.012);
    m.seat(.447,height,room)
  })
}
function coffeeTable(m,x,z,w=.587,d=.542,h=.566){
  for(const j of signs)for(const k of signs){
    m.box(x+j*(w*.5-.041),h*.5,z+k*(d*.5-.03),.036,h-.017,.034,metal,M.iron,48)
  }
  cap(m,x,h,z,w,d,.052,oak,M.oak,.012,true);
  m.block(x,z,w,d)
}
function sideReading(m){
  const x=-R+.547;
  for(let i=0;i<4;i++){
    const z=2.614+1.819*i;
    lowSeat(m,x,z,pi*.5+(i%2?.149:-.141),i%2===0?0x987047:0x54514d,'north',.566);
    if(i%2===0){
      coffeeTable(m,x,z+.863);
      if(i===0)mug(m,x,.566,z+.849,0x7d3335);
      else journal(m,x,.566,z+.868,.167)
    }
  }
  // The lounge's long low sofa and two single armchairs sit between
  // the leaves of the two open doors. Keep both approaches navigable.
  for(const s of signs)lowSeat(m,s*1.794,L-1.007,-s*.715,0x844b3c,'sofa');
  m.box(0,.215,L-.543,2.397,.361,.698,0x473732,M.hide,32);
  m.block(0,L-.547,2.469,.759);
  for(let i=-1;i<=1;i++){
    pad(m,.788*i,.461,L-.596,.783,.648,.128,0x804b3b,M.hide,.06,.031);
    pad(m,.788*i,.928,L-.264,.784,.184,.686,0x864e3e,M.hide,.082,.052)
  }
  for(const j of signs)pad(m,1.177*j,.652,L-.546,.11,.695,.427,0x864e3e,M.hide,.046,.028);
  coffeeTable(m,0,L-1.427,1.137,.406,.507);
  journal(m,.254,.507,L-1.424,.079,'visit')
}

export function seating(m){
  m.stage.deck=1;
  m.batch('Study tables');
  localRoom(m,()=>{
    let i=0;
    for(const z of [3.728,7.29])for(const x of [-1.602,1.027])group(m,x,z,i++)
  });
  m.batch('Reading seats');
  localRoom(m,()=>{
    bench(m);
    sideReading(m)
  });
  m.batch('Gallery seating');
  m.at(0,rise,0,0,()=>{
    for(const s of signs){
      const z=lounge.z+s*3.739;
      for(const j of signs){
        const x=-8.803+2.471*j;
        for(const k of signs){
          lowSeat(m,x+k*.834,z,-k*pi*.5-.153*s*k,j<0?0x915445:0x514946,'gallery',.594)
        }
        coffeeTable(m,x,z,.693,.662,.594);
        if(s*j===1)bottle(m,x,.594,z,0x56757a);
        else leaflet(m,'event',x,.596,z,.176,.224,-s*.293)
      }
    }
  })
}
