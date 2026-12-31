// Two-sided point of sale, card reader and guest-side paper supplies.
// Raised details share the counter's existing draw call and light charts.
import {steel,pewter,lead,paint,linen,iron,printedGlass,lightBox} from './rathskeller-frame.js';
import {ink} from './rathskeller-print.js';
import {sides} from './rathskeller-plan.js';

const shell=0x28292b,rubber=0x202021,lip=0x484747,roll=0xf0e5ca,aluminum=0xb0aca0;

function piece(m,x,y,z,tilt){
  const s=Math.sin(tilt),c=Math.cos(tilt);
  return (u,v,d)=>[x+u,y+c*v-s*d,z+c*d+s*v]
}
function panel(m,p,w,h,d,tint,mat,print){
  const u=w*.5,v=h*.5;
  m.quad(p(-u,-v,d),p(u,-v,d),p(u,v,d),p(-u,v,d),tint,mat,print)
}

// Four clipped corners and a contrasting 2–4 mm lip. Use planar backs
// so the operator sees a continuous face on the far side of the pedestal.
function casework(m,p,w,h,t,r,tint,mat=iron,l=lip){
  const u=w*.5,v=h*.5,z=t*.5;
  const loop=[[-u+r,-v],[u-r,-v],[u,-v+r],[u,v-r],[u-r,v],[-u+r,v],[-u,v-r],[-u,-v+r]];
  const pt=(i,d,k)=>p(loop[i][0]*k,loop[i][1]*k,d);
  const inset=Math.min(z*.36,.0043);
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    m.quad(pt(i,-z,.921),pt(j,-z,.921),pt(j,z-inset,1),pt(i,z-inset,1),tint,mat);
    m.quad(pt(i,z-inset,1),pt(j,z-inset,1),pt(j,z,.975),pt(i,z,.975),l,mat);
    if(i>0&&i<7){
      m.tri(pt(0,z,.975),pt(i,z,.975),pt(j,z,.975),tint,mat);
      m.tri(pt(0,-z,.921),pt(j,-z,.921),pt(i,-z,.921),tint,mat)
    }
  }
}

function cardReader(m){
  const p=piece(m,0,.17,.053,-.725);
  m.cyl(0,.018,0,.065,.034,rubber,iron,8);
  m.rod([0,.033,0],[0,.173,.019],.018,lip,steel,7);
  m.rod([-.049,.173,.015],[.049,.173,.015],.024,shell,iron,6,true);
  casework(m,p,.107,.178,.029,.009,shell);
  panel(m,p,.096,.159,.0148,0x141818,lead);
  // Small illuminated display and separate physical keys. No live data.
  const lcd=(u,v,d)=>p(u,v+.037,d);
  panel(m,lcd,.086,.065,.0154,0x48646d,lightBox);
  panel(m,lcd,.082,.011,.0159,0x1d4154,paint);
  for(let j=0;j<4;j++)for(let i=0;i<3;i++){
    const key=(u,v,d)=>p((i-1)*.025+u,-.009-j*.018+v,d);
    panel(m,key,.021,.013,.016,j===3?[0xac4836,0xd3a752,0x4a7850][i]:0x777673,paint);
    panel(m,key,.004,.004,.0165,roll,linen)
  }
  for(let i=0;i<3;i++){
    const t=i-1;
    const q=(u,v,d)=>p(t*.01+u,v+.076,d);
    panel(m,q,.005,.0026,.016,i?0x59655a:0x348244,lightBox)
  }
}

function cord(m,line,r=.0047){
  for(let j=1;j<line.length;j++)m.rod(line[j-1],line[j],r,rubber,iron,4)
}
export function register(m,x,y,z,a){
  m.at(x,y+.005,z,a,()=>{
    const drawer=piece(m,0,.046,0,0);
    casework(m,drawer,.348,.086,.321,.011,0x373635,iron);
    panel(m,drawer,.323,.053,.162,0x161619,lead);
    panel(m,drawer,.31,.04,.163,0x393b3b,iron);
    m.rod([.048,.046,.164],[.048,.046,.169],.006,aluminum,pewter,7,true);
    m.face(-.127,.052,.164,.023,.004,0xb9b5a4,pewter);
    m.face(-.076,.05,.164,.006,.004,0x539763,lightBox);
    // The cash drawer supports the two displays. Keep the support
    // behind the customer screen even at eye height or when crouched.
    m.cyl(0,.096,-.013,.069,.016,lip,iron,8);
    m.cyl(0,.194,-.016,.024,.195,0x413d3a,steel,8);
    m.cyl(0,.186,-.016,.028,.021,rubber,iron,8,false);
    m.rod([-.072,.295,-.023],[.072,.295,-.023],.029,lip,steel,7);
    const main=piece(m,0,.312,-.076,.209);
    casework(m,main,.331,.231,.04,.012,0x2b2c30,lead);
    for(let i=-3;i<=3;i++){
      const slit=(u,v,d)=>main(i*.029+u,v+.086,d);
      panel(m,slit,.021,.006,.0205,0x151515,paint)
    }
    const screen=piece(m,0,.285,.041,-.201);
    casework(m,screen,.247,.157,.029,.008,0x292827,iron);
    panel(m,screen,.231,.14,.015,0x1a1818,lead);
    panel(m,screen,.219,.133,.0155,0x272b31,printedGlass,ink('badge'));
    cord(m,[[-.088,.215,.027],[-.063,.125,.018],[-.025,.09,-.018],[-.019,.025,-.179]]);
    cord(m,[[.239,.084,.136],[.234,.009,.092],[.216,.006,-.041],[.148,.008,-.178],[.094,.084,-.118]]);
    m.side(.241,.089,-.161,()=>cardReader(m))
  })
}

export function napkins(m,x,y,z,a=0){
  m.at(x,y,z,a,()=>{
    // Rolled stainless top. A folded paper stands proud of the felt slot.
    const p=piece(m,0,.069,0,0);
    casework(m,p,.145,.132,.139,.021,0x948e7e,steel,aluminum);
    panel(m,p,.104,.082,.07,shell,iron);
    panel(m,p,.086,.071,.071,0x786f5d,steel);
    panel(m,p,.073,.023,.072,rubber,iron);
    m.quad([-.032,.069,.072],[.031,.069,.072],[.037,.047,.095],[-.036,.044,.097],roll,linen);
    m.quad([-.036,.044,.097],[.037,.047,.095],[.022,.014,.086],[-.028,.017,.089],roll,linen);
    for(const i of sides)m.cyl(i*.051,.006,.044,.011,.013,0x322622,iron,5,false)
  })
}

export function receipts(m,x,y,z,a){
  m.at(x,y+.003,z,a,()=>{
    for(let i=0;i<4;i++)m.side(.002*i,-.006*i,.048*i,()=>{
      m.flat(0,.0009*i,0,.078,.134,0xe2d9c1,linen)
    });
    for(let i=0;i<8;i++){
      m.flat(-.009,.0034,.027-.009*i,.042-.014*(i%3),.002,0x746c63,paint);
      m.flat(.03,.0034,.027-.009*i,.008,.002,0x746c63,paint)
    }
    m.rod([.054,.002,-.082],[.111,.002,.041],.004,0x293e50,paint,5);
    m.rod([.101,.002,.019],[.105,.002,.027],.0046,aluminum,pewter,5)
  })
}
