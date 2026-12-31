import {mat,C,pi,sides} from './college-frame.js';
import {height} from './college-plan.js';
import {greenery,monitor,chair,pinup,stackBook} from './college-study.js';

export function overhead(m,x,z,a,w,name,h=.357,y=2.57){
  m.side(x,z,a,()=>{
    const d=height-y-h*.5;
    for(const s of sides){
      m.box(s*w*.393,height-d*.5,0,.01,d,.011,C.iron,mat.nickel);
      m.box(s*w*.393,height-.019,0,.082,.037,.094,C.steel,mat.gloss)
    }
    m.box(0,y,0,w+.022,h+.018,.045,0x353939,mat.gloss);
    for(const b of [0,pi])
      m.side(0,0,b,()=>m.ink(Array.isArray(name)?name[b?1:0]:name,0,y,.025,w,h))
  })
}

export function outlet(m,x,y,z,a=0){
  m.side(x,z,a,()=>{
    m.box(0,y,0,.104,.158,.023,C.sheet,mat.poly);
    for(const v of [-.034,.028]){
      m.box(0,y+v,.012,.044,.042,.012,C.ivory,mat.poly);
      m.box(0,y+v,.02,.023,.012,.006,C.dark,mat.poly)
    }
  })
}

export function dropPoint(m,x,z,a){
  m.side(x,z,a,()=>{
    m.block(0,0,1.39,.605);
    for(let i=-1;i<=1;i++){
      const x=i*.449,c=[0x325367,0x436549,0x4e4850][i+1];
      m.box(x,.426,0,.437,.848,.571,0x777369,mat.gloss,32);
      m.box(x,.901,0,.436,.104,.57,c,mat.poly);
      m.flat(x,.956,0,.243,.277,0x231f22,mat.rubber);
      m.ink(['paperBin','cans','trash'][i+1],x,.702,.291,.327,.162)
    }
  })
}

export function gateDesk(m,x,z,a,key){
  m.side(x,z,a,()=>{
    m.block(0,0,1.633,.697);
    m.box(0,.411,0,1.49,.822,.612,0xad7146,mat.grain,32);
    m.box(0,.871,0,1.621,.099,.684,0xbcaa99,mat.speckle);
    for(const s of sides)m.box(s*.693,.512,.317,.025,.663,.04,C.iron,mat.nickel);
    m.ink(key,0,.628,.31,.931,.216);
    m.box(0,.227,.317,1.314,.238,.026,0x53493d,mat.rubber)
  })
}

// Full height movable glass screens north of the waiting benches. The
// low dividers at the counters have an opaque maple toe below the glass.
export function divider(m,x,z,X,Z,short=false){
  m.along(x,z,X,Z,w=>{
    const c=short?0xb7b5ab:C.wood,f=short?mat.nickel:mat.grain;
    const h=short?1.316:2.181,feet=short?.746:.096;
    m.block(0,0,w,.076);
    if(short)m.box(0,feet*.5,0,w,feet,.077,0xb77742,mat.ash,32);
    const n=Math.ceil(w/(short?1.386:1.064));
    const D=w/n;
    for(let i=0;i<=n;i++){
      const x=w*-.5+i*D;
      m.box(x,(h+feet)*.5,0,.047,h-feet,.072,c,f);
      if(i)m.pane(x-D*.5,(h+feet)*.5,0,D-.039,h-feet)
    }
    m.box(0,h,0,w+.052,.062,.072,c,short?mat.nickel:mat.ash);
    m.box(0,feet,0,w+.052,.112,.082,c,f);
    if(!short)for(const s of sides)m.box(s*(w*.5-.089),.026,0,.15,.053,.189,C.band,mat.rubber)
  })
}

export function computers(m,x,z,a,n,room,offset=0){
  const pitch=1.134,w=n*pitch;
  m.side(x,z,a,()=>{
    m.block(0,0,w,.804);
    m.box(0,.728,0,w,.059,.784,0xc89759,mat.desk);
    m.box(0,.448,-.304,w-.019,.509,.058,0xb47f43,mat.ash);
    for(let i=0;i<=n;i++)m.box((i-n*.5)*pitch,.346,0,.039,.693,.658,C.wood,mat.grain,32);
    for(let i=0;i<n;i++){
      const u=(i-(n-1)*.5)*pitch;
      monitor(m,u,.758,-.116,.064*(i%2?1:-1),i%2?'chart':'catalogue');
      m.box(u-.418,.914,-.188,.124,.314,.223,C.iron,mat.gloss);
      m.box(u-.418,.987,-.073,.094,.021,.016,C.steel,mat.nickel);
      if(i!==offset)m.side(u,.636,i===1?.13:-.09,()=>chair(m,room,.758,0x304772))
    }
  })
}

export function copier(m,x,z,a=0){
  m.side(x,z,a,()=>{
    m.block(0,0,.94,.752);
    m.box(0,.427,0,.713,.826,.683,C.sheet,mat.poly,32);
    m.box(0,.81,0,.737,.181,.697,C.dark,mat.poly);
    m.box(.148,.944,-.133,.432,.142,.411,0x4a4949,mat.poly);
    m.box(-.291,.95,0,.086,.154,.543,C.ink,mat.poly);
    m.box(0,1.077,0,.801,.112,.657,0xd5d6cb,mat.poly);
    m.box(-.164,1.18,.006,.341,.144,.511,C.band,mat.poly);
    m.box(.061,1.198,0,.489,.017,.383,0x414242,mat.poly);
    m.pitch(.175,1.089,.367,.247,.154,.041,-.56,C.band,mat.poly,'catalogue',mat.screen);
    for(const y of [.198,.419,.639]){
      m.box(0,y,.343,.631,.205,.028,0xc8c5ba,mat.poly);
      m.box(0,y+.057,.366,.263,.039,.042,0x656158,mat.rubber)
    }
    m.box(-.43,.821,0,.253,.091,.371,C.iron,mat.poly);
    m.box(-.436,.884,0,.173,.016,.313,C.ivory,mat.page)
  })
}

export function studyNook(m,x,z,a,room){
  m.side(x,z,a,()=>{
    m.block(0,0,2.41,.718);
    m.box(0,.724,0,2.414,.06,.69,C.honey,mat.desk);
    for(const x of [-1.169,0,1.169]){
      m.box(x,.351,0,.043,.699,.664,C.wood,mat.grain,32);
      m.box(x,.916,-.125,.036,.332,.42,C.wood,mat.grain)
    }
    for(let i=0;i<2;i++){
      const u=(i-.5)*1.167;
      m.box(u,.832,-.297,1.114,.177,.021,0xae753b,mat.ash);
      outlet(m,u,.84,-.27);
      m.side(u,.607,-.113+i*.16,()=>chair(m,room,.755,i?0x843a43:0x294c7a))
    }
    stackBook(m,.837,.759,-.047,-.26,0x605341,'cover');
    greenery(m,-.974,-.121,1,.759)
  })
}

export function stacksEnd(m,x,z,a,art='literature'){
  m.side(x,z,a,()=>{
    pinup(m,0,0,0,art,.847,1.272);
    outlet(m,-.61,.387,0)
  })
}

// Narrow rolling pedestals near the returns. Brushed panels, inlaid
// maps and low toe kicks distinguish them from a plain wood cabinet.
export function register(m,x,y,z,a=0){
  m.at(x,y,z,a,()=>{
    m.box(0,.028,0,.149,.056,.148,C.ink,mat.rubber);
    m.pitch(0,.117,0,.134,.236,.05,-.73,0x3e4248,mat.poly,'pay',mat.screen);
    m.box(0,.032,.091,.084,.023,.013,0x17171b,mat.poly)
  })
}
