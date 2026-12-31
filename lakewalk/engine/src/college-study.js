import {random} from './geo.js';
import {lid,shade} from './rathskeller-frame.js';
import {C,mat,pi,sides,turn} from './college-frame.js';

export function drink(m,x,y,z,hot=true){
  m.cups.push(m.point(x,y,z));
  if(hot){
    // Rolled lid, tapered cup and corrugated kraft sleeve.
    m.lathe(x,z,[[y,.033],[y+.112,.046,0xf5e7d1,mat.page],[y+.116,.049],
      [y+.121,.049],[y+.124,.043],[y+.132,.042],[y+.135,.037],[y+.135,0]],C.dark,mat.poly,12);
    m.tube([x,y+.025,z],[x,y+.091,z],.038,.046,0xb87e48,mat.kraft,12);
    m.box(x,y+.134,z+.031,.021,.006,.009,0x171616,mat.poly)
  }else{
    m.lathe(x,z,[[y,.034],[y+.016,.042],[y+.18,.042],[y+.191,.031],[y+.21,.028],
      [y+.212,.033,C.iron],[y+.237,.033,C.iron],[y+.24,0,C.iron]],0x426a73,mat.poly,10);
    m.box(x+.001,y+.238,z,.033,.014,.011,C.band,mat.poly)
  }
}

export function laptop(m,x,y,z,a,screen='chart'){
  m.at(x,y,z,a,()=>{
    m.oblong(0,.009,0,.344,.017,.236,.01,0xb7babe,mat.nickel,1,.002);
    m.card('keyboard',0,.018,0,.329,.214);
    m.pitch(0,.122,-.139,.343,.221,.009,-.227,0x63676c,mat.nickel,screen,mat.screen);
    m.box(-.17,.01,-.061,.003,.006,.031,0x4f4d50,mat.poly)
  })
}

export function monitor(m,x,y,z,a,screen='catalogue',keyboard=true){
  m.at(x,y,z,a,()=>{
    m.box(0,.015,.032,.277,.031,.196,C.steel,mat.nickel);
    m.pitch(0,.138,.002,.097,.287,.031,-.13,C.satin,mat.nickel);
    m.pitch(0,.303,-.021,.54,.341,.042,-.131,0x303338,mat.poly,screen,mat.screen);
    m.pitch(0,.308,-.053,.392,.227,.08,-.131,0x303338,mat.poly);
    m.box(.209,.158,.019,.018,.006,.007,0x5fbb80,mat.bulb);
    m.rod([0,.179,-.068],[.005,.007,-.131],.006,0x171a21,mat.rubber,5);
    if(!keyboard)return;
    m.box(0,.008,.276,.415,.019,.137,C.band,mat.poly);
    m.card('keypad',0,.019,.276,.406,.128);
    m.oblong(.286,.015,.254,.063,.031,.102,.03,C.band,mat.poly,2,.013)
  })
}

export function stackBook(m,x,y,z,a,c,print='text',w=.173){
  const d=w*1.386;
  m.at(x,y,z,a,()=>{
    m.box(0,.017,0,w-.007,.021,d-.009,0xe7dabc,mat.page);
    for(const y of [.005,.029])m.box(0,y,0,w,.005,d,c,mat.canvas);
    m.box(-w*.486,.017,0,.009,.026,d,c,mat.canvas);
    if(print)m.card(print,0,.032,0,w-.001,d-.001)
  })
}

function scribble(m,x,y,z,a){
  m.at(x,y,z,a,()=>{
    const w=.171,d=.237;
    m.box(0,.006,0,w,.011,d,0x455f7a,mat.poly);
    m.card('notes',0,.012,0,w-.004,d-.002);
    for(let i=0;i<9;i++)m.box(-w*.509,.016,(i-4)*.026,.018,.008,.005,C.steel,mat.nickel);
    m.rod([-.032,.019,.101],[.031,.02,-.065],.005,0x294677,mat.poly,6,true);
    m.rod([-.035,.02,.109],[-.046,.021,.125],.004,C.steel,mat.nickel,5)
  })
}

function studyLamp(m,x,y,z,c){
  m.at(x,y,z,0,()=>{
    m.cyl(0,.017,0,.093,.033,0x4c4a45,mat.nickel,12);
    m.rod([0,.027,0],[0,.329,.014],.013,0x908272,mat.nickel);
    m.rod([0,.329,.014],[.073,.513,-.154],.012,0xb5aca1,mat.nickel);
    m.lathe(.073,-.154,[[.407,.112],[.477,.078],[.509,.039],[.519,.021],[.521,0]],c,mat.gloss,13);
    m.cyl(.073,.406,-.154,.091,.004,0xffd893,mat.panel,10);
    m.lamp(.073,.388,-.154,.182,0xffca85,.073,1,1.812)
  })
}

// Smaller objects gather in clusters rather than one object per desk.
// Keep a clear rectangle on both sides at the marked conversation places.
export function studySet(m,id,y,w,d,occupied=false){
  const a=id%8,x=w*.5,z=d*.5;
  if(occupied){
    if(w>1.415){
      drink(m,x-.211,y,z-.204);
      scribble(m,-x+.219,y,-z+.227,-.213)
    }else m.card('note',-.091,y+.002,.009,.159,.112);
    return
  }
  if(a===1||a===5||a===7){
    laptop(m,-x+.384,y,z-.286,-.058,['paper','chart','notesUI'][id%3]);
    if(w>1.26)drink(m,-x+.706,y,z-.182,a!==7)
  }else if(a===2||a===6){
    stackBook(m,-x+.371,y,z-.265,.06,0x744736,'text');
    stackBook(m,-x+.365,y+.034,z-.265,-.157,0x384e69,'mapbook',.159);
    if(w>1.404){
      scribble(m,x-.457,y,-z+.329,pi-.181);
      drink(m,x-.153,y,-z+.143,false)
    }
  }
  if(a===3||a===4){
    scribble(m,-x+.309,y,z-.223,.045);
    if(w>1.207)m.card('page',-x+.589,y+.003,z-.239,.224,.296)
  }
  if(id%7===5&&w>1.7)studyLamp(m,x-.17,y,-.063,id%2?0x7d352c:0x44504c);
  if(id%5===3&&w>1.47){
    m.oblong(x-.303,y+.007,-z+.261,.084,.013,.161,.012,C.dark,mat.poly,1);
    m.card('mobile',x-.303,y+.014,-z+.261,.079,.151,mat.screen)
  }
}

export function pinup(m,x,z,a,key,w=.776,h=1.084,y=1.777){
  m.side(x,z,a,()=>{
    m.box(0,y,0,w+.034,h+.038,.027,0x484744,mat.gloss);
    m.ink(key,0,y,.016,w,h);
    m.box(0,y-h*.5-.016,.007,w+.048,.025,.056,C.band,mat.nickel)
  })
}

export function whiteboard(m,x,z,a,key='math'){
  m.side(x,z,a,()=>{
    const w=1.623;
    m.block(0,0,w+.033,.398);
    for(const s of sides){
      const p=s*w*.5;
      m.box(p,.079,0,.073,.049,.493,C.steel,mat.nickel);
      m.box(p,1.011,0,.036,1.845,.052,C.steel,mat.nickel);
      for(const v of sides)m.box(p,.033,v*.18,.057,.061,.07,C.dark,mat.rubber)
    }
    m.box(0,1.293,0,w,1.241,.05,0xf1f0ea,mat.gloss);
    m.ink(key,0,1.295,.027,w-.05,1.194,mat.ink);
    for(const h of [.669,1.929])m.box(0,h,0,w+.049,.031,.064,C.satin,mat.nickel);
    m.box(0,.656,.065,w*.704,.027,.102,C.satin,mat.nickel);
    for(let i=0;i<3;i++)
      m.rod([-.101+.178*i,.68,.082],[.032+.178*i,.68,.082],.01,[0xb32123,0x1956a2,0x142313][i],mat.gloss,6,true)
  })
}

export function greenery(m,x,z,seed=0,table=0){
  const r=random(1631+seed*217),k=table?.374:1;
  if(!table)m.post(x,z,.421);
  const c=seed%2?0x65787a:0x775448,h=k*.421;
  m.at(x,table,z,0,()=>{
    m.lathe(0,0,[[0,.14*k],[h*.091,.174*k],[h*.858,.211*k],[h*.915,.229*k],[h,.229*k],
      [h,.196*k],[h*.935,.196*k],[h*.931,0,0x342b20]],c,mat.porcelain,12);
    // Broad arched blades, with a crease along each midrib.
    for(let i=0;i<15;i++){
      const j=Math.floor(i/6),a=i*2.39996+r()*.384,dx=Math.sin(a),dz=Math.cos(a);
      const l=k*(.438+r()*.108-j*.145),Y=k*(.396+.241*r()+j*.328),width=k*(.043+.036*r());
      const green=shade([0x53723b,0x2b5a2c,0x498033][i%3],.78+r()*.368);
      const point=(t,s)=>[dx*(.08*k+l*t)+s*dz*width*Math.sin(pi*t),
        h-.019*k+Y*(1.44*t-.481*t*t)-l*.38*t*t+Math.abs(s)*k*.021,
        dz*(.08*k+l*t)-s*dx*width*Math.sin(pi*t)];
      for(const side of sides){
        const u=point(0,0),p=point(.34,0),q=point(.71,0),v=point(1,0);
        const b=point(.34,side),d=point(.71,side);
        const hue=shade(green,side===1?1:.81);
        const front=side===1?[p,b,d,q]:[b,p,q,d];
        m.tri(u,front[0],front[1],hue,mat.frond);
        m.quad(...front,hue,mat.frond);
        m.tri(front[3],front[2],v,hue,mat.frond)
      }
    }
  })
}

const swatches=[0x2f436d,0x7b3840,0x265985,0x544449,0x344e63];
const seatHeight=.452;
export function chair(m,room,tableY=.75,c=swatches[0],cafe=false){
  const maple=0xd49a48;
  m.seat(seatHeight,tableY,room);
  m.block(0,.026,.408,.467,.059);
  // The four slender maple rails stay visible beneath the inset cushion.
  for(const s of sides){
    const x=s*.216;
    m.box(x,.209,-.172,.034,.415,.035,maple,mat.grain,32);
    m.box(x,.211,.179,.037,.42,.039,maple,mat.grain,32);
    m.box(x,.387,.009,.036,.044,.388,0x9f643c,mat.ash);
    m.pitch(x,.631,.211,.037,.527,.044,.129,maple,mat.grain)
  }
  m.box(0,.395,-.18,.402,.052,.041,maple,mat.ash);
  m.oblong(0,.421,-.002,.401,.062,.402,.034,c,cafe?mat.vinyl:mat.plush,1,.012);
  m.pitch(0,.723,.211,.41,.279,.053,.133,c,cafe?mat.vinyl:mat.plush);
  m.pitch(0,.862,.24,.441,.05,.039,.119,maple,mat.ash);
  m.pitch(0,.584,.216,.422,.035,.035,.119,maple,mat.ash)
}

function mains(m,x,h,z){
  m.box(x,h,z,.227,.009,.063,C.band,mat.poly);
  m.card('plug',x,h+.0055,z,.213,.056,mat.ink)
}

// The four-seat maple tables have a stone-look insert, wood apron and
// cable tray. Space along the centres remains open for seated knees.
export function top(m,w,d,surface='maple',h=.749){
  const grey=surface==='stone',low=surface==='dark';
  const tone=grey?0xc29462:0xd4a059;
  m.block(0,0,w-.066,d-.066,.033);
  for(const i of sides){
    for(const j of sides){
      const x=i*(w*.5-.087),z=j*(d*.5-.084);
      if(grey||low){
        m.cyl(x,(h-.058)*.5,z,.037,h-.058,0x727375,mat.nickel,7,false)
      }else{
        m.box(x,(h-.058)*.5,z,.078,h-.058,.078,tone,mat.grain,32);
        m.box(x,.018,z,.08,.031,.08,C.iron,mat.rubber)
      }
    }
    m.box(0,h-.102,i*(d*.5-.14),w-.152,.086,.046,tone,mat.ash);
    m.box(i*(w*.5-.112),h-.102,0,.046,.087,d-.173,tone,mat.ash)
  }
  m.oblong(0,h-.03,0,w,.06,d,.024,tone,mat.desk,1,.007);
  m.flat(0,h+.001,0,w-.098,d-.098,grey?0xb9af9e:low?0x684d49:0xe1b573,
    grey||low?mat.speckle:mat.desk);
  if(w>1.3)mains(m,0,h+.002,-.038)
}

export function study(m,x,z,a,room,id,{surface='maple',w=1.83,d=1.02,n=2,h=.749,pair=false,props=true}={}){
  m.side(x,z,a,()=>{
    top(m,w,d,surface,h);
    const r=random(791+99*id);
    for(let j=0;j<n;j++){
      const u=(j-(n-1)*.5)*(w-.13)/n;
      if(!j&&pair)m.guestPairs.push([m.seats.length,m.seats.length+1]);
      for(const k of [1,-1]){
        const taken=pair&&!j;
        const v=d*.5+(taken?.317:.206+.091*r());
        const co=surface==='dark'?0x3b3535:room==='student-services'?0x3d6266:swatches[(id+j+1+(k===1?0:2))%swatches.length];
        m.side(u,k*v,(k===1?0:pi)+(taken?0:.205*(r()-.5)),()=>chair(m,room,h,co,surface==='dark'))
      }
    }
    if(props)studySet(m,id,h+.002,w,d,pair)
  })
}

export function bistro(m,x,z,id,{r=.527,chairs=3,a=0,cafe=false,pair=false,room=cafe?'open-book':'ethnic-studies'}={}){
  const R=random(101+142*id),h=.752;
  m.side(x,z,a,()=>{
    const c=cafe?0x4c4643:0xdeac66;
    m.post(0,0,r);
    m.lathe(0,0,[[.011,.294],[.034,.256],[.059,.071],[h-.082,.049],[h-.063,.226]],C.band,mat.gloss,14);
    m.lathe(0,0,[[h-.069,r-.034],[h-.054,r],[h-.009,r],[h,r-.008]],c,cafe?mat.poly:mat.ash,18);
    lid(m,0,h,0,r-.008,c,cafe?mat.laminate:mat.desk,18);
    if(pair&&chairs!==2)throw Error('A paired bistro table seats two');
    for(let j=0;j<chairs;j++){
      if(!j&&pair)m.guestPairs.push([m.seats.length,m.seats.length+1]);
      const b=j*turn/chairs+(pair?0:.173*(R()-.5));
      const D=r+(pair?.308:.213+R()*.108);
      const color=cafe?0x322f2e:swatches[(id+j)%swatches.length];
      m.side(D*Math.sin(b),D*Math.cos(b),-b,()=>chair(m,room,h,color,cafe))
    }
    if(id%3)drink(m,-.257,h,.016,id%2);
    if(!pair&&id%2)scribble(m,.116,h,0,.134);
    if(!pair&&id%4===2)stackBook(m,.105,h,0,.177,0x7b4647,'cover')
  })
}

// Modular lounge units. The maple plinth ties together seat pads,
// return tables and the loose matching footstools.
export function lounge(m,x,z,a,n,side=1,bare=false){
  const step=.778;
  m.side(x,z,a,()=>{
    const w=n*step;
    m.block(0,0,w-.028,.674,.047);
    m.box(0,.19,0,w,.061,.687,0xd1b579,mat.ash);
    for(const k of sides)for(const j of sides)
      m.box(k*(w*.5-.083),.091,j*.285,.04,.181,.04,C.steel,mat.nickel,32);
    for(let i=0;i<n;i++){
      const u=(i-(n-1)*.5)*step;
      if(!bare&&i===n-1&&n>2){
        m.box(u,.325,0,.766,.209,.689,0xe0cc9f,mat.ash);
        mains(m,u,.432,-.135)
      }else{
        m.oblong(u,.328,0,.762,.209,.683,.074,bare?0x69969e:0x55443c,bare?mat.cloth:mat.vinyl,2,.029);
        if(!bare){
          const c=side===1?0x395959:0x93a276;
          m.pitch(u,.628,.26,.766,.484,.154,.126,c,side===1?mat.serge:mat.cloth)
        }
      }
    }
  })
}
