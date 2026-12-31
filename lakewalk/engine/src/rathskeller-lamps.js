import {sides,pi,turn} from './rathskeller-plan.js';
import {brass,pewter,hot,white,lampshade,iron} from './rathskeller-frame.js';

const gold=0x997340,nickel=0x8f887c,chrome=0xc7b18f;

// Small alternating links cut a scalloped silhouette against the bright
// ceiling. The very short wall lights use a cast stem instead.
function chain(m,b,h){
  m.cyl(0,h-.018,0,.076,.042,chrome,brass,8);
  m.cyl(0,h-.049,0,.034,.044,nickel,brass,6);
  const n=Math.max(3,Math.round((h-b-.04)/.063));
  for(let i=0;i<n;i++){
    const y=b+(h-b-.042)*(i+.5)/n;
    m.side(0,0,i*pi/2,()=>{
      let a=[0,y+.043,0];
      for(let j=1;j<=6;j++){
        const v=turn*j/6,p=[.021*Math.sin(v),y+.043*Math.cos(v),0];
        m.rod(a,p,.005,0x81653e,brass,3);
        a=p
      }
    })
  }
}
function shadeLight(m,y,z,r,co){
  const a=r*.805;
  m.lathe(0,z,[[y-a,r],[y+a,r*.674],[y+a+.009,r*.716,gold,brass]],co,lampshade,10);
  m.lathe(0,z,[[y-a,0],[y-a,r]],0xffe7ad,white,10);
  m.lathe(0,z,[[y+a,r*.66],[y+a,0]],0xffd699,hot,8);
  m.cyl(0,y-a-.069,z,.015,.144,0xffefc5,pewter,5,false);
  m.lathe(0,z,[[y-a-.165,.014],[y-a-.139,.031],[y-a-.116,.021],[y-a-.11,.047]],
    chrome,brass,7)
}

export function chandelier(m,x,y,z,ceiling,n=5){
  m.side(x,z,.28,()=>{
    chain(m,y+.128,ceiling);
    m.lathe(0,0,[[y-.345,0],[y-.295,.045],[y-.213,.032],[y-.176,.091],
      [y-.145,.056],[y+.141,.025],[y+.174,.072],[y+.231,.024]],nickel,brass,8);
    for(let i=0;i<n;i++)m.side(0,0,i*turn/n,()=>{
      const r=n>3?.258:.193;
      const line=[[.034,y-.214],[r*.63,y-.264],[r,y-.225],[r,y-.185]];
      const scroll=[[.026,y+.056],[r*.422,y+.168],[r*.756,y+.157],[r,y+.097]];
      for(const p of [line,scroll])for(let j=1;j<p.length;j++){
        m.rod([0,p[j-1][1],p[j-1][0]],[0,p[j][1],p[j][0]],j===1?.013:.01,nickel,pewter,5)
      }
      shadeLight(m,y,r,n>3?.112:.103,0xc6352e);
      m.halo(0,y-.059,r,.56,0xffb777,.178)
    });
    m.lamp(0,y-.068,0,n>3?4.87:2.252,0xffca90,.324,0,7.96);
    m.halo(0,y+.028,0,1.83,0xffb880,.116)
  })
}

export function sconce(m,x,y,z,paired=false,cream=false){
  const color=cream?0xffe3aa:0xc6372e;
  m.side(x,z,0,()=>{
    m.tube([0,y-.154,.008],[0,y-.154,.054],.107,.085,gold,brass,10,0);
    m.tube([0,y-.154,.052],[0,y-.154,.066],.086,.034,nickel,pewter,9,true);
    for(const s of paired?sides:[0])m.side(.149*s,0,0,()=>{
      const p=[[-.126*s,y-.154,.048],[0,y-.219,.122],[0,y-.18,.199],[0,y-.146,.211]];
      for(let i=1;i<p.length;i++)m.rod(p[i-1],p[i],.017,gold,brass,5);
      shadeLight(m,y,.221,.119,color);
      m.halo(0,y-.033,.249,.819,cream?0xffdfa8:0xff8b5b,.208)
    });
    const intensity=paired?1.179:.798;
    m.lamp(0,y-.049,.27,intensity*.54,cream?0xffde9b:0xffb96e,.137,0,4.25);
    for(const s of sides)m.lamp(0,y+s*.083,.214,intensity*.66,0xffd492,.092,2,2.34,[0,s*.8,-.6])
  })
}

export function poolLight(m,x,z,h,a){
  m.side(x,z,a,()=>{
    const bottom=1.935;
    m.cyl(0,(bottom+.278+h)*.5,0,.016,h-bottom-.278,0x70512e,brass,6,false);
    m.cyl(0,h-.021,0,.095,.058,0x907043,brass,8);
    m.rod([-.787,bottom+.278,0],[.787,bottom+.278,0],.02,gold,brass,7);
    for(const s of sides){
      m.rod([s*.667,bottom+.299,0],[0,bottom+.748,0],.013,gold,brass,6)
    }
    for(const s of [-1,0,1])m.side(.706*s,0,0,()=>{
      m.lathe(0,0,[[bottom,.219],[bottom+.017,.229],[bottom+.162,.074],
        [bottom+.169,.033],[bottom+.266,.044],[bottom+.332,.02]],0x876542,brass,12);
      m.lathe(0,0,[[bottom,0],[bottom,.219]],0xfff5d4,white,12);
      m.lamp(0,bottom-.038,0,1.359,0xfffcdf,.163,1,3.08);
      m.halo(0,bottom-.064,0,.7,0xffe6ac,.125)
    })
  })
}

export function lantern(m,x,z,y,top){
  m.side(x,z,0,()=>{
    chain(m,y+.172,top);
    m.lathe(0,0,[[y-.26,.011],[y-.196,.033],[y-.14,.126],[y+.114,.145,0xffc77b,hot],
      [y+.136,.151],[y+.174,.128],[y+.218,.022]],0x413426,iron,8);
    for(let i=0;i<8;i++)m.side(0,0,i*pi/4,()=>{
      m.rod([0,y-.169,.126],[0,y+.202,.152],.011,0x45352a,brass,4)
    });
    m.lamp(0,y-.045,0,2.22,0xffce94,.17,0,5.3);
    m.halo(0,y,0,1.041,0xffdda0,.205)
  })
}

// Drop-in air returns, speaker discs and the long light slot at the
// change from ceiling tile to plaster in the modern north gallery.
export function returnVent(m,x,y,z,shade=0xe6ded1){
  m.flat(x,y-.003,z,.584,.584,shade,pewter);
  m.flat(x,y-.007,z,.499,.499,0x71675a,iron);
  for(let k=0;k<3;k++){
    const width=.466-.082*k,h=y-.015-.008*k;
    for(const s of sides){
      m.box(x,h,z+s*width*.5,width+.034,.017,.034,shade,pewter,16);
      m.box(x+s*width*.5,h,z,.034,.017,width-.034,shade,pewter,16)
    }
  }
  m.flat(x,y-.037,z,.24,.24,shade,pewter)
}
export function speaker(m,x,y,z){
  m.lathe(x,z,[[y-.004,.121],[y-.024,.111],[y-.023,.09],[y-.021,0,0xb7ad9a,iron]],
    0xe9dfc8,pewter,9)
}
export function slot(m,x,z,y,length){
  m.box(x,y-.059,z,length,.119,.108,0xead8bb,pewter,16);
  m.box(x,y-.054,z+.174,length,.107,.021,0xd9d5c4,pewter,16);
  m.flat(x,y-.033,z+.104,length,.096,0xffefc6,hot);
  for(let j=-4;j<=4;j++){
    m.box(x+j*length/10,y-.056,z+.103,.021,.112,.133,0x968a79,pewter,16)
  }
}
