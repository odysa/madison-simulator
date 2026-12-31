import {random} from './geo.js';
import {shade} from './rathskeller-frame.js';
import {C,mat,half,pi,sides} from './college-frame.js';
import {drink,laptop,pinup,stackBook,greenery,bistro} from './college-study.js';
import {register} from './college-fixtures.js';

const steel=0xabaaa4,black=0x312b2b;
function bent(m,points,r,c,f=mat.nickel){
  for(let i=1;i<points.length;i++)m.rod(points[i-1],points[i],r,c,f,6)
}

function insulated(m,x,y,z,c,id){
  m.at(x,y,z,0,()=>{
    m.lathe(0,0,[[0,.115],[.033,.12],[.044,.113],[.064,.111,steel,mat.nickel],
      [.404,.111,c,mat.gloss],[.452,.111,steel,mat.nickel],[.474,.114],
      [.512,.083],[.519,0]],black,mat.poly,16);
    bent(m,[[-.082,.469,0],[-.067,.553,0],[-.041,.574,0],[.057,.574,0],[.084,.546,0],[.089,.477,0]],.012,black,mat.poly);
    m.box(0,.12,.116,.057,.062,.059,0x343335,mat.poly);
    m.cyl(0,.098,.155,.015,.064,C.satin,mat.nickel,8);
    m.pitch(0,.179,.16,.038,.085,.018,.426,id===1?0xaa2024:C.dark,mat.gloss);
    m.box(0,.327,.114,.08,.093,.014,C.ivory,mat.poly);
    m.ink(id===1?'decaf':'coffee',0,.327,.122,.073,.081);
    m.box(-.066,.245,.095,.013,.224,.012,steel,mat.nickel)
  })
}

function registerScreen(m,x,y,z,a=.145){
  m.at(x,y,z,a,()=>{
    m.box(0,.024,0,.293,.046,.211,C.dark,mat.rubber);
    m.pitch(0,.156,0,.115,.274,.101,-.305,C.iron,mat.poly);
    m.pitch(0,.32,.013,.413,.308,.062,.188,black,mat.vent);
    m.pitch(0,.297,-.032,.337,.231,.047,.188,C.iron,mat.poly);
    m.box(-.193,.316,.042,.04,.284,.059,C.iron,mat.poly);
    m.side(0,0,pi,()=>m.pitch(0,.327,.073,.326,.224,.014,-.188,black,mat.poly,'pay',mat.screen));
    m.pitch(0,.372,.06,.132,.018,.003,.188,0x535357,mat.rubber)
  })
}
function cups(m,x,y,z){
  m.at(x,y,z,0,()=>{
    m.box(0,.274,0,.228,.548,.348,steel,mat.nickel);
    for(let i=0;i<3;i++){
      const y=.104+.17*i;
      m.rod([0,y,.172],[0,y,.19],.071,0x817d7c,mat.nickel,16);
      m.rod([0,y,.19],[0,y,.2],.057,0x282829,mat.gloss,16,true);
      m.tube([0,y,.194],[0,y,.285],.048,.036,C.ivory,mat.page,16,true);
      for(let j=0;j<4;j++){
        const v=.203+j*.006;
        m.rod([0,y,v],[0,y,v+.004],.0475,C.ivory,mat.poly,12)
      }
    }
  })
}
function syrup(m,x,y,z,c,id){
  m.at(x,y,z,0,()=>{
    m.lathe(0,0,[[0,.036],[.018,.042],[.197,.042],[.221,.027],[.247,.017],
      [.278,.016,0xd0b795],[.281,.019,C.ivory],[.297,.019,C.ivory],[.297,0,C.ivory]],c,mat.gloss,11);
    m.cyl(0,.321,0,.006,.052,C.ivory,mat.poly,6,false);
    m.pitch(.021,.346,.001,.063,.01,.016,0,C.ivory,mat.poly);
    m.box(.004,.11,.041,.052,.108,.012,C.ivory,mat.page);
    m.ink(['vanilla','maple','hazel'][id%3],.004,.11,.048,.051,.107)
  })
}

// Double-group brewer. The dark inset, warming tray and portafilters are
// all geometry so they pick up the light from the strip above the counter.
function espresso(m,x,y,z){
  m.at(x,y,z,0,()=>{
    m.box(0,.049,0,.868,.079,.517,0x3b3532,mat.poly);
    m.box(0,.245,-.156,.811,.364,.181,0xa2a09e,mat.nickel);
    for(const s of sides){
      m.pitch(s*.404,.266,-.054,.056,.39,.388,.281,C.sheet,mat.gloss);
      m.box(s*.204,.433,.031,.343,.129,.392,C.satin,mat.nickel);
      m.box(s*.206,.329,.127,.158,.08,.09,C.steel,mat.nickel);
      m.cyl(s*.206,.294,.132,.063,.028,C.iron,mat.nickel,12);
      m.rod([s*.206,.285,.149],[s*.228,.293,.353],.022,C.iron,mat.poly,8,true);
      m.cyl(s*.206,.153,.129,.046,.113,C.ivory,mat.porcelain,12);
      m.box(s*.202,.434,.23,.288,.055,.022,C.dark,mat.gloss);
      for(let i=-2;i<=2;i++)m.box(s*.203+i*.045,.436,.245,.029,.022,.011,
        i?0xa5a7ac:0xa0c9c8,i?mat.nickel:mat.bulb)
    }
    bent(m,[[-.298,.387,.187],[-.358,.31,.216],[-.392,.269,.31],[-.391,.16,.305]],.011,C.satin);
    m.box(0,.087,.021,.754,.021,.402,0x7f8081,mat.cap);
    m.box(0,.511,.012,.812,.043,.512,C.dark,mat.gloss);
    for(let i=-2;i<=2;i++)m.cyl(i*.138,.582,.011,.056,.102,C.ivory,mat.porcelain,10)
  })
}
function grinder(m,x,y,z){
  m.at(x,y,z,0,()=>{
    m.box(0,.027,.031,.25,.054,.388,C.band,mat.gloss);
    m.cyl(0,.178,-.044,.099,.301,0x373237,mat.poly,12);
    m.box(0,.278,.072,.176,.089,.14,steel,mat.nickel);
    m.box(0,.246,.13,.057,.107,.058,black,mat.gloss);
    m.lathe(0,-.044,[[.308,.089],[.355,.085],[.471,.133,0x5d422f],
      [.61,.131,0x574238],[.614,.144],[.636,.141],[.641,0]],black,mat.gloss,13)
  })
}

function cabinet(m,x,y,z,w,h,d,n,back){
  m.at(x,y,z,0,()=>{
    const c=back?0x83837e:0x8d8584;
    m.box(0,h*.5,0,w-.063,h,d-.102,0x5c514e,mat.poly,32);
    m.box(0,h*.529,0,w,h-.167,d-.043,c,back?mat.nickel:mat.laminate);
    const width=(w-.042)/n;
    for(let i=0;i<n;i++){
      const u=(i+.5-n*.5)*width;
      m.box(u,h*.507,d*.5-.007,width-.008,h-.251,.031,c,back?mat.nickel:mat.laminate);
      if(back)m.box(u,h-.226,d*.5+.029,.241,.028,.036,C.satin,mat.nickel)
    }
    m.box(0,h-.042,0,w+.022,.064,d+.027,back?steel:0x514e4c,back?mat.nickel:mat.gloss);
    m.box(0,h-.009,0,w+.041,.019,d+.044,back?steel:0x483d36,back?mat.nickel:mat.speckle)
  })
}

function bread(m,x,y,z,R,pastry){
  const c=pastry?0xa05832:0xd39449;
  m.at(x,y,z,(R()-.5)*.3,()=>{
    if(pastry){
      m.lathe(0,0,[[0,.034],[.043,.038,0xb49570,mat.shade],[.055,.048],
        [.076,.043],[.089,.028],[.097,0]],shade(c,.874+.25*R()),mat.paint,8);
      m.cyl(.016,.088,.005,.007,.009,0x4a2719,mat.paint,5)
    }else{
      m.oblong(0,.027,0,.144,.048,.091,.032,c,mat.canvas,1,.017);
      m.oblong(0,.056,0,.135,.019,.093,.019,0x69402c,mat.canvas,1);
      m.oblong(0,.073,.003,.141,.013,.104,.016,0x709833,mat.plush,1);
      m.oblong(0,.094,0,.144,.041,.088,.029,0xe2aa5d,mat.paint,1,.021)
    }
  })
}

function pastryCase(m,x,z){
  m.at(x,0,z,0,()=>{
    const w=2.72;
    m.box(0,.242,0,w,.484,.712,0x9f9891,mat.nickel,32);
    m.box(0,.194,.368,w-.17,.234,.014,C.iron,mat.cap);
    m.box(0,.998,-.309,w,1.129,.083,steel,mat.nickel);
    m.box(0,1.57,0,w,.083,.724,0xe2d9c1,mat.nickel);
    const r=random(48);
    for(const s of sides){
      const u=s*(w*.5-.019);
      m.box(u,1.018,.315,.041,1.039,.069,C.satin,mat.nickel);
      m.side(u,0,half,()=>m.pane(0,1.015,0,.669,1.113))
    }
    m.pane(0,1.012,.36,w,1.092);
    m.box(0,1.017,.361,.026,1.036,.024,C.satin,mat.nickel);
    for(let j=0;j<3;j++){
      const y=.526+j*.336;
      m.box(0,y,-.004,w-.061,.033,.656,0xa5a298,mat.nickel);
      m.box(0,y,.329,w-.012,.041,.036,0x776453,mat.gloss);
      m.box(0,y+.297,.253,w-.091,.024,.029,0xffdfaf,mat.panel);
      for(const s of sides)m.lamp(s*.686,y+.252,.205,.28,0xffd691,.164,2,1.245,[0,-.851,-.525]);
      for(let i=-2;i<=2;i++){
        const x=i*.495;
        m.box(x,y+.032,.062,.433,.031,.38,C.sheet,mat.porcelain);
        m.ink(['cardSnack','cardCoffee','cardRoll'][(i+j+2)%3],x+.103,y+.014,.354,.129,.071);
        for(const k of sides){
          bread(m,x+k*.096,y+.047,.151,r,j>0);
          if(r()>.431)bread(m,x+k*.079,y+.047,-.019,r,j>0)
        }
      }
    }
  })
}

function menu(m){
  // Boards have their own drawn lettering and graphics. The three small
  // highlighted drinks are the same items the player can actually order.
  for(const [i,key] of ['coffeeBoard','cafe','teaBoard','drinks','bakes'].entries()){
    const x=(i-1)*1.253-.06;
    m.box(x,2.165,.122,1.241,1.247,.038,0x6d5546,mat.poly);
    m.ink(key,x,2.165,.146,1.194,1.193)
  }
  pinup(m,-2.682,.126,0,'hours',.794,1.163,2.134);
  pinup(m,-3.721,.126,0,'lake',.812,1.195,2.138);
  m.box(0,2.963,4.14,4.706,.397,.058,0x4d322a,mat.ash);
  m.ink('barSign',0,2.966,4.174,4.621,.338,mat.lit);
  m.box(0,2.755,4.135,4.748,.028,.155,0x8e6240,mat.nickel);
  for(let i=-3;i<=3;i++){
    m.cyl(i*1.626,2.733,3.951,.087,.026,C.steel,mat.nickel,14);
    m.cyl(i*1.626,2.716,3.951,.071,.013,0xffe4ad,mat.panel,14);
    m.lamp(i*1.626,2.672,3.921,.629,0xffca91,.217,2,4.134,[0,-.814,-.581])
  }
}

function counter(m){
  m.section('east','Open Book Café · espresso line');
  m.side(19.62,9.145,-half,()=>{
    // Leave the clear order point on the public side. Adjacent public
    // glazing and the hood wrap around the two existing round columns.
    m.block(0,1.967,13.601,3.637);
    m.block(-6.827,1.218,.678,2.429);
    menu(m);
    cabinet(m,0,0,.523,11.62,.969,.764,10,true);
    m.box(.086,1.143,.149,10.378,.363,.056,steel,mat.nickel);
    // A line of flavoured syrups and two graduated pumps at the tap.
    for(let i=0;i<11;i++)syrup(m,-.231+i*.105,.971,.645,
      [0xc58031,0x623222,0x854533,0xc2a368,0x966032][i%5],i);
    espresso(m,2.074,.97,.556);
    grinder(m,1.28,.97,.61);
    grinder(m,2.871,.97,.649);
    cabinet(m,-1.719,0,3.359,6.764,1.04,.826,9,false);
    cabinet(m,-6.073,0,3.336,1.288,.993,.819,2,false);
    // Continue the stainless counter around the structural posts.
    m.box(2.163,1.009,3.21,.978,.059,.606,0x4d433c,mat.gloss);
    m.box(-5.272,.959,3.18,.488,.081,.573,0x524539,mat.gloss);
    registerScreen(m,-.728,1.042,3.43);
    register(m,-.389,1.042,3.568,-.231);
    drink(m,.411,1.041,3.582);
    cups(m,-1.283,1.041,3.326);
    cups(m,1.333,1.041,3.36);
    // Small vertical queue signs, receipt printer, takeaway supplies.
    m.pitch(-.076,1.226,3.583,.201,.347,.041,-.061,C.band,mat.poly,'order',mat.ink);
    m.box(-.076,1.053,3.581,.228,.024,.108,C.iron,mat.gloss);
    m.box(-1.018,1.104,3.51,.171,.123,.217,C.band,mat.poly);
    m.rod([-1.084,1.167,3.575],[-.951,1.167,3.575],.011,C.dark,mat.poly,6);
    m.pitch(-1.018,1.205,3.584,.089,.083,.005,-.411,0xe7e9db,mat.page);
    // Stainless insulated coffee servers, their taps and black spill tray.
    m.box(-3.411,1.126,3.369,2.144,.172,.631,steel,mat.nickel);
    m.box(-3.422,1.208,3.452,2.148,.038,.466,0x302b28,mat.cap);
    for(let i=0;i<7;i++)
      insulated(m,-4.274+i*.276,1.227,3.351,[0xb23328,0x28282a,0x383431,0xa72b22][i%4],i%3);
    // Two commercial brewers and a brushed cooler case behind the line.
    for(const x of [-4.663,-4.055]){
      m.box(x,1.383,.415,.569,.832,.349,steel,mat.nickel);
      m.box(x,1.716,.656,.541,.206,.355,C.iron,mat.poly);
      m.box(x,1.731,.835,.129,.059,.011,0xc0a371,mat.bulb);
      m.cyl(x,1.192,.704,.146,.39,steel,mat.nickel,11);
      m.box(x,1.101,.839,.035,.071,.129,C.dark,mat.gloss)
    }
    m.box(-1.751,1.461,.497,.963,.981,.685,0x423e3b,mat.gloss);
    m.ink('cooler',-1.751,1.461,.846,.883,.903,mat.lit);
    m.box(-1.774,1.465,.861,.03,.914,.045,C.satin,mat.nickel);
    m.box(-1.701,1.496,.878,.022,.284,.028,C.band,mat.poly);
    for(const x of [3.96,4.697]){
      m.box(x,1.31,.502,.693,.664,.588,C.sheet,mat.nickel);
      m.ink('brew',x,1.38,.799,.613,.293,mat.ink);
      m.box(x,1.121,.817,.633,.191,.095,C.iron,mat.gloss)
    }
    m.box(-6.184,1.003,1.131,.529,1.978,1.812,0x73716a,mat.nickel,32);
    m.box(-5.882,1.29,1.272,.077,.317,.069,0x363433,mat.poly);
    pastryCase(m,4.089,3.442);
    cabinet(m,6.071,0,3.378,1.122,.931,.799,2,false);
    greenery(m,6.096,3.273,2,.933)
  })
}

const boothPitch=2.096;
const cherry=0x9b4425;
function division(m,x){
  // At the stairs, these quarter-ellipse dividers taper all the way
  // down to the first step. Face grain follows the full curved profile.
  const w=.016;
  const arc=t=>[-.832+2.267*Math.cos(t*half),.21+1.649*Math.sin(t*half)];
  for(let j=0;j<15;j++){
    const [z,h]=arc(j/15),[v,k]=arc((j+1)/15);
    m.quad([x-w,h,z],[x+w,h,z],[x+w,k,v],[x-w,k,v],0xbf6a44,mat.ash);
    for(const side of sides){
      const l=x+side*w;
      const L=[l,.036,z],R=[l,.036,v],A=[l,h,z],B=[l,k,v];
      if(side===1)m.quad(L,R,B,A,cherry,mat.ash,[z,.036,v,.036,v,k,z,h]);
      else m.quad(R,L,A,B,cherry,mat.ash,[v,.036,z,.036,z,h,v,k])
    }
  }
}

// The distinctive two-step cherry booths are furniture. Their platforms
// do not affect player elevation or provide a path to an upper floor.
function booths(m){
  m.section('east','Open Book Café · stepped booths');
  m.side(30.35,12.79,pi,()=>{
    const W=4*boothPitch;
    m.block(0,.292,W+.07,2.38);
    m.box(0,.093,.307,W,.182,2.211,0x524744,mat.speckle,32);
    m.box(0,.253,.123,W,.155,1.911,0x403634,mat.speckle);
    for(let j=0;j<2;j++)m.box(0,.165+.152*j,1.411-.33*j,W,.034,.065,0x87776b,mat.nickel);
    m.box(0,1.003,-.824,W+.063,1.727,.094,cherry,mat.ash);
    for(let j=0;j<=4;j++){
      const x=(j-2)*boothPitch;
      division(m,x);
      if(j===4)break;
      m.side(x+boothPitch*.5,.028,0,()=>{
        const t=0x8d4629;
        for(const s of sides){
          m.box(s*.753,.481,.003,.518,.358,1.454,0x352c28,mat.vinyl);
          m.box(s*.747,.599,.003,.546,.184,1.463,t,mat.vinyl);
          m.oblong(s*.746,.752,.003,.579,.177,1.453,.052,0xae5938,mat.vinyl,2,.029);
          m.side(s*.922,0,-s*half,()=>{
            m.oblong(0,1.006,0,1.456,.536,.161,.069,0xd99455,mat.cloth,3,.031)
          })
        }
        m.cyl(0,.712,-.131,.069,.747,0x302a2c,mat.gloss,14);
        m.oblong(0,1.054,0,.824,.063,1.202,.033,0x3a3433,mat.laminate,2,.009);
        if(!j){laptop(m,-.072,1.087,.273,half+.036);drink(m,.074,1.087,-.358)}
        else if(j===1)stackBook(m,.123,1.087,.188,-.611,C.wood,'cover');
        else if(j===3)drink(m,-.244,1.087,-.21,false)
      })
    }
  });
  // North counter-height casements allow views over the moored boats.
  bistro(m,27.323,3.236,5,{a:.183,r:.616,chairs:3,cafe:true});
  bistro(m,29.261,8.382,1,{a:.317,chairs:2,pair:true,cafe:true});
  bistro(m,34.881,7.394,3,{a:.049,cafe:true});
  bistro(m,38.196,7.212,2,{a:.149,cafe:true});
  bistro(m,37.879,11.42,9,{a:.583,cafe:true,chairs:2});
  greenery(m,30.213,1.234,81);
  greenery(m,33.895,5.557,75);
  greenery(m,40.713,5.392,76);
  pinup(m,35.141,4.641,0,'gallery',1.614,1.052);
  pinup(m,37.031,4.641,0,'hours',.807,1.063)
}

export const cafe=[counter,booths];
