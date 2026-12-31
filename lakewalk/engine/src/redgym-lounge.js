// The lounge is laid out in the orientation of the MSC's published
// default arrangement. The TV and the lectern face down the short axis.
// Local -z looks east into the paired windows, +x is the banquette side.
import {M,C,pi,signs,shade,hash,cap,frame,beam,hinge} from './redgym-kit.js';
import {rise,east,lounge} from './redgym-plan.js';
import {art,badge,plaque,exitSign,hang} from './redgym-print.js';
import {batten,wallLight} from './redgym-fixtures.js';
import {notices} from './redgym-gallery.js';

export const L=east-lounge.x,R=(lounge.near-lounge.far)*.5;
export const localRoom=(m,make)=>m.at(east,rise,lounge.z,pi*.5,()=>make(m));
const wood=0x985934,face=0x733f27,stain=0x81472b,wine=0x803832;
const trim=0x9e6539;

function board(m,x,z,a){
  m.side(x,z,a,()=>{
    m.box(0,1.136,0,1.168,1.323,.049,0xe4e4da,M.enamel);
    frame(m,0,1.136,.024,1.194,1.36,.024,.04,0xa7a496,M.nickel,M.nickel);
    m.box(0,.477,.039,1.112,.025,.098,C.nickel,M.nickel);
    for(let i=0;i<3;i++){
      const u=-.36+i*.145;
      m.rod([u,.503,.05],[u+.111,.503,.05],.011,C.white,M.paint,6);
      m.rod([u+.082,.503,.05],[u+.11,.503,.05],.013,[C.red,C.iron,0x315080][i],M.paint,6,true)
    }
    for(const j of signs){
      const u=j*.56;
      m.box(u,.677,-.028,.035,1.147,.047,C.nickel,M.steel);
      m.box(u,.112,-.031,.047,.036,.526,C.nickel,M.steel);
      for(const sign of signs)m.cyl(u,.066,sign*.215-.031,.037,.086,C.iron,M.rubber,6)
    }
    m.block(0,-.048,1.23,.489)
  })
}

function television(m){
  const wood=0x674637;
  const shift=.859;
  m.at(shift,0,0,0,()=>{
  m.box(0,.455,.371,2.82,.799,.646,wood,M.walnutY,2);
  m.box(0,.043,.356,2.703,.09,.596,C.iron,M.rubber,32);
  for(let j=0;j<6;j++){
    const x=(j-2.5)*.459;
    m.box(x,.447,.715,.448,.765,.039,shade(wood,.907+.134*hash(j)),M.walnutY,2);
    const u=x+(j%2?-.164:.164);
    m.rod([u,.462,.771],[u,.561,.771],.007,C.steel,M.steel,6);
    for(const y of [.466,.56])m.box(u,y,.75,.014,.012,.041,C.steel,M.steel,2)
  }
  cap(m,0,.884,.394,2.91,.764,.056,C.panel,M.walnut);
  m.block(0,.411,2.977,.831);
  for(const s of signs){
    m.box(.517*s,.936,.301,.109,.106,.124,C.iron,M.iron,16);
    m.box(.517*s,.903,.329,.263,.034,.318,C.iron,M.enamel,32)
  }
  const y=1.513;
  m.box(0,y,.28,2.025,1.139,.114,0x252728,M.enamel);
  // The monitor is dormant in the room-setup photo. Dim glass picks
  // up the LEDs of the media unit and the reflected window opposite.
  m.face(0,y,.339,1.976,1.079,0x111419,M.enamel);
  m.box(0,.95,.344,.119,.014,.018,0x787573,M.nickel,2);
  m.face(.949,.966,.341,.009,.006,0xf63913,M.red);
  m.box(1.19,.927,.364,.298,.085,.267,0x302e2c,M.enamel,32);
  m.box(1.16,.93,.492,.186,.034,.019,0x101312,M.rubber);
  m.face(1.248,.934,.503,.009,.008,0xf2be4a,M.shade);
  for(const i of signs){
    const x=i*1.943;
    art(m,i>0?'dance':'light',x,1.551,.031,.392,.527);
    m.box(x,1.804,.037,.053,.014,.017,C.steel,M.nickel,2);
  }
  });
  for(const s of signs)wallLight(m,s*2.102,2.721,.139,2.479,1.258);
  badge(m,0,3.539,.014);
  board(m,-2.897,.425,.112);
  m.box(-4.164,.552,.349,.416,1.104,.391,0x322f2e,M.iron,32);
  m.box(-4.164,.592,.549,.368,.895,.019,0x282729,M.fabric,2);
  m.block(-4.164,.328,.482,.59);
  m.at(-1.183,0,1.147,-.124,()=>{
    // Portable oak lectern with a sloping rest and exposed paper lip.
    m.box(0,.077,0,.658,.097,.563,face,M.oak);
    m.box(0,.562,-.07,.351,.94,.264,trim,M.oakY);
    m.box(0,.521,.073,.303,.817,.047,face,M.walnutY,2);
    const y=1.097;
    beam(m,[0,y-.078,-.254],[0,y+.078,.239],.063,.659,wood,M.oak,[1,0,0],true);
    m.box(0,y-.024,-.244,.657,.056,.023,C.panel,M.oak);
    m.box(0,y+.04,.197,.679,.218,.091,wood,M.oak);
    plaque(m,'letters',0,y+.047,.241,.314,.121);
    m.block(0,0,.702,.621)
  })
}

function classroom(m){
  // North classroom partition. Clear upper panes keep a line of sight
  // to the roof and the same riveted arch on either side of the glass.
  m.side(-R,L*.5,-pi*.5,()=>{
    const n=12,w=L/n;
    const top=x=>3.79+x*.164;
    // Local x runs toward the windows on this return.
    const T=x=>top(-x);
    for(let j=0;j<n;j++){
      const a=-L*.5+j*w,b=a+w,x=(a+b)*.5;
      m.box(a,T(a)*.5,.009,.068,T(a),.116,timberShade(j),M.oakY,48);
      m.face(x,.379,.011,w,.584,0x645c49,M.reeding);
      m.face(x,1.225,.012,w,1.122,0xdcd4ca,M.panel);
      m.pane(x,2.233,.019,w-.032,.929,0xafa189);
      m.face(x,2.668,.018,w,.109,stain,M.oak);
      beam(m,[a,T(a),0],[b,T(b),0],.087,.142,stain,M.oak);
      // A sloped transom above the standard frame. The windowed band
      // follows the top rail all the way down to the iron column.
      m.transom([a,2.671,.006],[b,2.671,.006],T(a),T(b),
        shade(0x635c53,.947+.09*hash(j)))
    }
    m.box(L*.5,T(L*.5)*.5,.014,.065,T(L*.5),.114,stain,M.oakY,48);
    for(const y of [.095,.647,1.767,2.671]){
      m.box(0,y,.021,L,y<.261?.177:.062,.133,y<.261?face:wood,M.oak,2)
    }
    m.block(0,.027,L,.148);
    for(const i of [1,6,10]){
      const u=i*w-L*.5;
      art(m,'small',u,1.612,.099,.171,.153)
    }
    m.at(0,0,-1.786,pi,()=>{
      m.face(0,1.354,0,L,2.711,0xd8d6cb,M.panel);
      m.box(0,1.619,.024,L-.633,1.249,.041,0xdddcd4,M.enamel);
      batten(m,0,2.849,.737,0,L-.822,3.847,.536)
    })
  })
}
function timberShade(i){return shade(wood,.901+.183*hash(i,14))}

function rowWall(m){
  // South side. Upholstered seat and banquette are drawn with the furniture.
  m.side(R,L*.5,pi*.5,()=>{
    const n=10;
    m.face(0,1.017,0,L,2.034,0xdbd1ba,M.panel);
    for(let j=0;j<n;j++){
      const x=(j+.5-n*.5)*L/n;
      const v=x-L/n*.5;
      m.box(v,2.327,.013,.066,.741,.093,wine,M.oakY,48);
      m.face(x,2.343,0,L/n,.701,0x6a5f51,M.reeding);
      if(j>1&&j<9){
        const name=['oak','armory','dance','current','autumn','spring','lake'][j-2];
        hang(m,name,x,2.355,.026,j%2?.664:.391,.455,0x6c4636,.037)
      }
    }
    for(const y of [.075,1.127,1.978,2.719]){
      m.box(0,y,.037,L,y===.075?.144:.091,.137,y<1.978?stain:wine,M.oak,2)
    }
    m.block(0,.017,L,.188);
    // One slack run of the little string lights along the south return,
    // as in the daytime setup. Short leads hang below the guardrail.
    const lights=31;
    const line=i=>{
      const t=i/lights;
      return [-2.677+t*7.684,2.679-.046*Math.abs(Math.sin(t*pi*4)),.126]
    };
    for(let j=0;j<lights;j++){
      const [a,b,c]=line(j);
      m.rod([a,b,c],line(j+1),.0041,0xe8e2cb,M.paint,4);
      const z=.156,h=b-.045-.079*hash(j,11);
      m.rod([a,b,c],[a,h,z],.0045,0xdacfbe,M.paint,4);
      m.tube([a,h,z],[a,h-.032,z],.012,.008,0xf6ebc0,M.shade,4,true)
    }
    // Low community game cabinet and the punched maple fascia.
    const x=-L*.5+1.145,w=1.577;
    m.box(x,1.114,.136,w,2.224,.102,wood,M.oakY,2);
    for(const s of signs)m.box(x+s*(w*.5-.027),1.071,.32,.051,2.14,.469,trim,M.oakY,32);
    for(let i=0;i<5;i++){
      const y=.091+i*.376;
      m.box(x,y,.313,w-.086,.039,.486,trim,M.oak,2);
      if(i===4)continue;
      // Bright horizontal boxes of board games with individual lid
      // seams and small spine labels. Keep the game artwork original.
      const colors=[0x607156,0x384772,0xe3cd93,0x4d402b,0xab4b31,0xc1823b,0x306766];
      for(let j=0;j<4;j++){
        const u=x+(j-1.5)*.348;
        let v=y+.019;
        const count=1+Math.floor(hash(j,i)*3.01);
        for(let k=0;k<count;k++){
          const h=.064+.023*hash(i,j+7*k);
          const len=.322-.063*k*hash(i+j,k);
          const col=colors[(i+j*3+k*8)%colors.length];
          m.box(u,v+h*.5,.337,len,h,.284,col,M.fabric,32);
          m.box(u,v+h*.794,.337,len+.01,h*.409,.293,shade(col,1.126),M.paint,48);
          m.face(u,v+h*.49,.481,len*.504,h*.328,0xf5e7bc,M.plaster);
          v+=h
        }
      }
    }
    m.box(x+.388,1.384,.492,.206,.292,.019,C.iron,M.paint,32);
    m.box(x+.388,1.248,.503,.211,.018,.069,C.iron,M.iron,32);
    art(m,'meet',x+.388,1.398,.504,.189,.268,M.paper);
    m.box(x,1.888,.467,w-.074,.546,.067,0xd8a45a,M.maple,2);
    for(let j=-5;j<=5;j++)for(let i=0;i<4;i++){
      m.tube([x+j*.126,1.703+i*.119,.501],[x+j*.126,1.703+i*.119,.509],.041,.044,0x735436,M.wood,7,true)
    }
    m.block(x,.291,w,.613)
  });
  m.side(R-.261,.153,0,()=>{
    art(m,'current',-.457,4.974,.025,1.165,2.945,M.art)
  })
}

function glassDoor(m,u,w){
  // The open-circle plan shows the leaf pairs swinging out towards
  // the public gallery. Leave 1.74 m clear between the outer stiles.
  for(const s of signs){
    m.at(u+s*(w*.5-.049),0,-.052,-pi*.5,()=>{
      const d=w*.5-.084,h=2.266;
      frame(m,d*.5,h*.5,0,d,h,.069,.098,wood);
      m.box(d*.5,.11,0,d-.113,.122,.093,C.panel,M.walnut,48);
      m.box(d*.5,1.015,0,d-.115,.101,.094,wood,M.oak,48);
      m.pane(d*.5,.578,0,d-.133,.813,0xabbbc2);
      m.pane(d*.5,1.652,0,d-.133,1.211,0xb0b4ba);
      m.box(d*.5,.086,-.058,d-.009,.142,.013,C.brass,M.brass);
      m.box(d*.5,1.019,-.086,d-.192,.063,.108,C.nickel,M.steel);
      m.rod([d-.115,.839,.104],[d-.115,1.211,.104],.014,C.steel,M.steel,7,true);
      for(const y of [.85,1.202])m.box(d-.115,y,.067,.023,.022,.081,C.nickel,M.steel);
      for(const y of [.224,1.164,2.068])hinge(m,.032,y,.043);
      m.block(d*.5,0,d+.103,.185)
    })
  }
}
function entryScreen(m){
  const width=1.921,doorX=3.39;
  const top=3.161,h=2.331;
  m.side(0,L,pi,()=>{
    for(const j of signs){
      const x=j*doorX;
      for(const s of signs)m.box(x+s*width*.5,h*.5,.007,.087,h,.161,wood,M.oakY,48);
      m.box(x,h,.01,width+.083,.096,.158,wood,M.oak,2);
      m.pane(x,(top+h)*.5,0,width-.063,top-h,0xc8b8a1);
      m.box(x,.007,.066,width,.017,.269,C.brass,M.brass,32);
      glassDoor(m,x,width);
      exitSign(m,x,h+.218,.127)
    }
    for(const [a,b]of [[-R,-doorX-width*.5],[-doorX+width*.5,doorX-width*.5],[doorX+width*.5,R]]){
      const step=(b-a)/(b-a>2?5:1);
      const n=Math.round((b-a)/step);
      for(let i=0;i<n;i++){
        const x=a+(i+.5)*step;
        m.box(a+i*step,top*.5,.01,.061,top,.139,wood,M.oakY,48);
        m.pane(x,1.713,0,step-.029,1.182,0x9eaaaf);
        m.pane(x,2.768,0,step-.029,.758,0xa39e8f)
      }
      m.box((a+b)*.5,.557,0,b-a,1.11,.104,0xb69679,M.panel,32);
      for(const y of [.108,1.114,h])m.box((a+b)*.5,y,0,b-a,.096,.171,wood,M.oak,48);
      m.block((a+b)*.5,.017,b-a+.093,.207)
    }
    m.box(0,top,0,2*R,.167,.181,face,M.oak);
    m.box(0,2.271,.058,2.37,.181,.181,stain,M.oak);
    m.box(0,1.833,.087,1.624,.621,.089,face,M.oak);
    art(m,'screen',0,1.83,.137,1.568,.589,M.art)
  });
  m.side(0,L,0,()=>{
    m.box(0,1.841,.108,1.719,.722,.153,face,M.oak,2);
    plaque(m,'lounge',0,1.849,.184,1.642,.528,stain);
    notices(m,-1.651,1.533,.082,1.253,1.519,59);
    notices(m,1.672,1.533,.082,1.214,1.519,38);
    plaque(m,'room',0,1.174,.089,.558,.183);
    wallLight(m,0,2.414,.096,1.818,.576);
    m.block(0,.157,4.58,.18)
  })
}

export function studentCenter(m){
  m.batch('MSC');
  m.stage.deck=1;
  localRoom(m,()=>{
    classroom(m);rowWall(m);television(m);entryScreen(m)
  })
}
