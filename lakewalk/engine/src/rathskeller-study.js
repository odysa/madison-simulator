// A quiet study day. Loose items sit on their actual supporting surfaces
// and share the table or banquette batch. No occupant is baked into a seat.
import {paint,linen,iron,steel,leather,pewter,lightBox,oak,lead} from './rathskeller-frame.js';
import {sides,pi} from './rathskeller-plan.js';

const paper=0xede1c9,graphite=0x303337,wool=0x343944;

export function takeaway(m,x,y,z,a=0,c=0xb02a1d){
  m.at(x,y,z,a,()=>{
    m.lathe(0,0,[[0,.034],[.006,.035],[.077,.042],[.138,.049],[.141,.052,paper,linen],
      [.147,.052],[.151,.048,paper,paint],[.158,.047],[.163,.042],[.163,0]],c,linen,11);
    for(const h of [.021,.113])m.cyl(0,h,0,.036+.103*h,.005,paper,paint,11,false);
    m.flat(0,.164,.031,.017,.006,graphite,iron);
    // Unbranded paper sleeve, with a cut edge at the back.
    m.tube([0,.042,0],[0,.093,0],.041,.047,0xb3814d,linen,11);
    m.box(0,.067,-.045,.006,.048,.005,0x8c643c,linen)
  })
}

export function notes(m,x,y,z,a){
  m.at(x,y+.001,z,a,()=>{
    const p=0x75492e;
    for(let j=0;j<3;j++)m.side(.003*j,0,.086*(j-1),()=>{
      m.flat(0,j*.0009,0,.218,.274,paper,linen)
    });
    m.side(.006,0,.086,()=>{
      m.flat(-.077,.0022,0,.0015,.263,0xb95543,paint);
      for(let j=0;j<13;j++){
        const w=.087+.041*Math.cos(1.9*j);
        m.flat(.002,.0023,.117-j*.018,.195,.001,0x6a93ac,paint);
        if(j%5)m.flat(.073-w*.5,.0026,.114-j*.018,w,.0032,0x454955,paint)
      }
      m.flat(.011,.003,-.102,.105,.013,0xf4c856,paint)
    });
    m.rod([-.07,.008,.091],[.126,.006,.048],.0045,0xe5aa30,oak,5);
    m.tube([.126,.006,.048],[.146,.006,.044],.0045,.001,p,paint,5)
  })
}

export function laptop(m,x,y,z,a,body=0x97968e){
  m.at(x,y,z,a,()=>{
    const t=.316,h=.209,s=Math.sin(t),c=Math.cos(t);
    const P=(u,v,d)=>[u,.015+v*c+d*s,-.114-v*s+d*c];
    const u=.164;
    m.box(0,.007,0,.328,.014,.229,body,steel,32);
    m.box(0,.014,-.036,.291,.001,.108,graphite,paint);
    for(let i=0;i<6;i++){
      const width=i===5?.129:.283;
      m.flat(0,.0154,-.082+.018*i,width,.014,0x555357,paint)
    }
    for(let j=-7;j<=7;j++)m.flat(.018*j,.0159,-.045,.003,.089,graphite,paint);
    m.flat(0,.015,.063,.129,.082,0x716e6a,steel);
    m.flat(0,.016,.063,.124,.079,body,steel);
    m.rod([-u,.015,-.109],[u,.015,-.109],.006,graphite,iron,7);
    const panel=(x,v,w,h,d,tint,finish=paint)=>{
      const l=x-w*.5,r=x+w*.5,b=v-h*.5,t=v+h*.5;
      m.quad(P(l,b,d),P(r,b,d),P(r,t,d),P(l,t,d),tint,finish)
    };
    panel(0,h*.5,2*u,h,-.003,body,steel);
    panel(0,h*.5,2*u,h,.003,0x181d21,lead);
    m.quad(P(-u,h,.003),P(u,h,.003),P(u,h,-.003),P(-u,h,-.003),body,steel);
    for(const k of sides)m.quad(P(k*u,0,-.003),P(k*u,0,.003),P(k*u,h,.003),P(k*u,h,-.003),body,steel);
    // Study notes and a tiny scatterplot, visible only at conversation distance.
    panel(0,.108,.311,.179,.0034,0x798593,lightBox);
    panel(-.126,.108,.056,.179,.0037,0x1e3346,lightBox);
    panel(.017,.172,.198,.007,.0037,0x394956,lightBox);
    for(let i=0;i<6;i++){
      const w=.058+.026*Math.sin(4.3*i);
      panel(-.082+w*.5,.149-.012*i,w,.003,.004,0x303c44,lightBox);
      const h=.022+.005*i+.012*Math.sin(i*3.946);
      panel(.047+i*.014,.088+h*.5,.009,h,.004,0x104858,lightBox);
      panel(-.125,.172-.021*i,.037,.005,.004,0x647994,lightBox)
    }
    panel(-.021,.051,.118,.013,.004,0x5b3332,lightBox)
  })
}

// The day pack occupies a short section of built-in bench upholstery,
// never the chairs used by seated visitors. Its base follows the cushion.
export function satchel(m,x,z,a,color=0x45454d){
  m.at(x,.463,z,a,()=>{
    const profile=[[0,.131],[.044,.164],[.251,.156],[.338,.121],[.366,.044],[.367,0]];
    const p=(t,r,y)=>[Math.sin(t)*r,y,.654*r*Math.cos(t)-y*.063];
    for(let j=1;j<profile.length;j++){
      const [y,r]=profile[j-1],[Y,R]=profile[j];
      for(let i=0;i<12;i++){
        const a=i*pi/6,b=(i+1)*pi/6;
        const A=p(a,r,y),B=p(b,r,y),C=p(b,R,Y),D=p(a,R,Y);
        if(R)m.quad(A,B,C,D,color,linen);
        else m.tri(A,B,C,color,linen)
      }
    }
    m.box(0,.131,.099,.221,.166,.088,color,linen);
    m.box(0,.208,.142,.215,.011,.009,0x362c26,leather);
    m.box(.058,.189,.149,.011,.029,.004,0xaa8f5d,pewter);
    m.box(-.043,.131,.144,.058,.045,.004,0xa56c45,leather);
    for(const s of sides){
      m.rod([s*.082,.289,-.049],[s*.109,.163,-.116],.021,wool,linen,6);
      m.rod([s*.109,.163,-.116],[s*.098,.031,-.091],.018,wool,linen,6);
      m.rod([s*.048,.35,-.015],[s*.043,.391,-.028],.011,wool,linen,6)
    }
    m.rod([-.043,.391,-.028],[.043,.391,-.028],.011,wool,linen,6)
  })
}
