// Pool-room annex. The west wall has painted scrollwork, the south
// wall a landscape. All illustrations are original to this visit.
import {pi,sides,row} from './rathskeller-plan.js';
import {tints as t,art,printedGlass,oak,oakY,paint,pewter,lead,steel,iron,ceramic,ceiling,hot,felt,linen,white} from './rathskeller-frame.js';
import {ink} from './rathskeller-print.js';
import {flooring,wall,dado,corbel} from './rathskeller-stone.js';
import {lantern,poolLight,sconce,returnVent,speaker} from './rathskeller-lamps.js';

const L=-17.383,R=-9.151,M=(L+R)*.5,span=R-L,T=-1.523,F=15.971,H=3.639;

function vaultBeam(m,z){
  const P=(i,a,d)=>{
    const u=(i/6-1);
    return [M+u*span*.5,H-.045-.399*u**4+a,z+d]
  };
  for(let i=0;i<12;i++){
    m.quad(P(i,-.184,-.148),P(i+1,-.184,-.148),P(i+1,-.184,.148),P(i,-.184,.148),0xc38b52);
    for(const s of sides){
      const a=s>0?i:i+1,b=s>0?i+1:i;
      m.quad(P(a,-.184,s*.148),P(b,-.184,s*.148),P(b,.454,s*.148),P(a,.454,s*.148),0xb78345);
      m.quad(P(a,-.185,s*.124),P(b,-.185,s*.124),P(b,-.185,s*.108),P(a,-.185,s*.108),0x8f462c)
    }
  }
  for(const s of sides)m.side(M+s*span*.5,z,s*pi*.5,()=>corbel(m,0,3.017,.038,.484))
}
function backWindow(m,x){
  m.side(x,0,0,()=>{
    const w=1.37;
    m.window(0,1.898,0,w,2.29);
    m.box(0,.373,0,w,.746,.166,0x8a542e,oakY);
    m.box(0,3.373,0,w,.674,.166,t.wash);
    for(const s of sides){
      m.box(s*.677,1.923,.074,.096,2.344,.154,0x75482b,oakY);
      m.box(s*.64*.333,1.83,.042,.033,2.33,.064,0x624425,steel)
    }
    for(let j=0;j<=5;j++)m.box(0,.747+j*.463,.081,w,j===0||j===5?.107:.027,.14,0x6a4b34,oak);
    m.box(0,.706,.102,w+.101,.081,.211,0x805028,oak)
  })
}

function annex(m){
  m.batch('Der Stiftskeller');
  flooring(m,L,T,R,F);
  flooring(m,R,row[1],-8.663,row[2]);
  m.flat(M,H,(T+F)*.5-.124,span+.044,T-F-.327,0xeee7d8,ceiling);
  m.along(L,-1.345,R,-1.773,w=>{
    let a=-w*.5;
    for(const x of [-2.424,-.122,2.152]){
      wall(m,a,x-.684,0,H+.036,t.wash,false);
      backWindow(m,x);
      a=x+.684
    }
    wall(m,a,w*.5,0,H+.026,t.wash,false);
    m.box(0,3.183,.033,w,.038,.069,0xa34325,paint)
  });
  m.side(L,0,-pi/2,()=>{
    wall(m,-F,-T,0,H+.033);
    m.face(-7.711,2.041,.01,8.91,1.838,t.wash,art,ink('vine'));
    for(const x of [13.005,14.935]){
      m.face(-x,1.99,.015,1.483,1.757,t.wash,art,ink(x>14?'bard':'skipper'))
    }
    m.box(-(T+F)*.5,3.211,.034,F-T,.029,.066,0xb24625,paint,2);
    for(const z of [3.832,6.651,10.342,13.331])sconce(m,-z,2.361,.012);
    for(const z of [4.827,7.416,10.811,13.607]){
      m.box(-z,2.81,.107,2.044,.053,.198,0x7b4e2d,oak,2);
      m.lamp(-z,2.799,.181,.612,0xffdf9c,.18,2,1.48,[0,.817,-.576])
    }
    m.box(-14.746,3.019,.147,1.331,.777,.136,0x342820,lead);
    m.face(-14.746,3.019,.223,1.278,.719,0x384632,printedGlass,ink('pool'))
  });
  m.side(M,F,pi,()=>{
    wall(m,-span*.5,span*.5,0,H+.027);
    m.box(.274,2.143,.029,7.192,2.528,.06,0x6f4126,oak);
    m.face(.274,2.143,.065,7.048,2.419,0xf1cf8d,art,ink('fields'));
    m.box(.276,3.407,.152,7.329,.088,.297,0x89542f,oak);
    for(let i=-2;i<=2;i++){
      const x=i*1.358+.24;
      m.lamp(x,3.281,.417,.509,0xffddaa,.102,1,2.6,[0,-.81,-.586]);
      m.cyl(x,3.32,.269,.054,.065,0xffdc9f,hot,7)
    }
  });
  // Only close the two blind arches. The open middle bay is the
  // connection to Der Rathskeller, including its chair rail and jambs.
  m.side(R,0,pi/2,()=>{
    for(const [a,b] of [[-1.484,0],[13.916,F]])wall(m,a,b,.001,H+.086);
    for(const [a,b] of [[0,5.188],[9.552,13.916]]){
      const x=(a+b)*.5;
      m.face(x,1.479,.007,b-a-.991,2.957,t.wash);
      dado(m,x,.01,b-a-.991)
    }
    for(const z of [4.701,9.956,13.416])sconce(m,z,2.156,.018,true);
    for(const x of [11.542,14.77]){
      m.face(x,1.983,.022,1.521,1.886,t.wash,art,ink(x>13?'skipper':'bard'))
    }
    for(const z of [1.57,11.754]){
      m.box(z,2.618,.139,2.557,.072,.262,0xa46437,oak,2);
      m.lamp(z,2.772,.194,.352,0xffdc96,.111,0,1.5)
    }
  });
  for(const z of [.569,5.188,9.552,13.916])vaultBeam(m,z);
  for(const x of [L+1.45,M,R-1.304])for(const z of [2.605,7.515,12.285,14.892]){
    m.cyl(x,H-.014,z,.122,.026,0xfff4d0,hot,8);
    m.lamp(x,H-.075,z,1.991,0xffefd4,.106,1,6.24);
    m.halo(x,H-.097,z,.571,0xffe9bb,.075)
  }
  for(const x of [L+1.318,R-1.356])lantern(m,x,3.887,2.763,H);
  for(const [x,z] of [[-15.555,3.355],[-11.285,8.235],[-13.725,11.285]])returnVent(m,x,H,z);
  for(const [x,z] of [[-14.335,2.135],[-12.505,4.575],[-15.555,6.405],[-11.285,13.115]])speaker(m,x,H,z);
  for(let j=-4;j<=4;j++){
    const u=j*.195,x=M+u*span*.5;
    const y=H-.237-.399*u**4;
    m.cyl(x,y,5.188,.043,.011,0xffecc8,hot,7);
    if(!(j%2))m.lamp(x,y-.053,5.128,.384,0xffedbe,.076,2,3.311,[0,-.764,-.647])
  }
}

function ball(m,x,z,c,stripe=false){
  const h=.781+.029;
  m.lathe(x,z,[[h-.029,0],[h-.019,.021,stripe?0xfff2d3:c],[h-.009,.027],
    [h+.009,.027],[h+.019,.021],[h+.029,0,stripe?0xfff2d3:c]],c,ceramic,7)
}

// Full-size coin-op tables with dark return slots, steel pocket castings,
// the slender cushion bevel, white sights and green-blue baize.
function billiards(m,x,z,a,k){
  const jacket=0x41413e,edge=0x784024,rubber=0x1d7671,aluminum=0xbab9b5;
  m.side(x,z,a,()=>{
    const l=1.307,d=.735;
    m.block(0,0,l*2,2*d,.012);
    for(const s of sides)for(const j of sides){
      const u=s*1.01,v=j*.449;
      m.box(u,.247,v,.163,.493,.179,0x38302a,iron,32);
      m.box(u,.063,v,.19,.074,.208,0x261d18,lead,32)
    }
    m.box(0,.57,0,2.508,.387,1.354,jacket,steel);
    m.box(0,.417,0,2.539,.065,1.402,aluminum,pewter);
    m.flat(0,.781,0,2.45,1.291,0x118c94,felt);
    for(const s of sides){
      m.box(0,.779,.628*s,2.338,.052,.086,rubber,felt);
      m.box(1.17*s,.779,0,.079,.052,1.124,rubber,felt);
      m.box(s*1.243,.788,0,.131,.081,1.248,edge,oak);
      m.box(s*1.309,.748,0,.024,.094,1.171,aluminum,pewter);
      m.box(0,.748,s*.719,2.517,.096,.032,aluminum,pewter);
      m.box(0,.79,s*.676,2.451,.071,.112,edge,oak);
      m.box(.45*s,.615,.696*s,.391,.037,.031,0x1f201c,lead);
      m.box(1.262*s,.577,0,.021,.152,.389,0x171517,lead);
      for(const u of [-.911,-.602,-.304,.304,.602,.911])m.flat(u,.827,s*.688,.021,.016,0xf4e7ce,ceramic);
      for(const j of [-1,0,1]){
        const u=j*1.194,v=s*.633;
        m.box(u,.791,.683*s,.173,.082,.117,aluminum,pewter);
        m.cyl(u,.819,v,.074,.031,0x202226,iron,9);
        m.cyl(u,.837,v,.056,.005,0x141817,lead,9);
        m.flat(s*1.241,.83,j*.296,.016,.022,0xe3d9ce,ceramic)
      }
      for(const j of sides)m.box(1.252*j,.587,s*.659,.116,.342,.104,aluminum,pewter)
    }
    // Chrome trim follows the angled box sides. Coin slot, return
    // aperture, corner buttons and cubes of cue chalk sit at actual size.
    for(const s of sides){
      for(const j of sides){
        const p=(u,y,d)=>[j*u,y,s*d];
        m.quad(p(1.161,.414,.678),p(1.252,.414,.587),p(1.287,.723,.616),p(1.18,.723,.72),aluminum,pewter)
      }
      m.box(.29*s,.547,.688*s,.232,.127,.023,0x787978,pewter);
      m.box(.236*s,.552,.704*s,.079,.009,.024,0x191c1d,lead);
      m.rod([.354*s,.554,.695*s],[.354*s,.554,.718*s],.024,0x363737,iron,7,true);
      m.rod([-.825*s,.567,.67*s],[-.825*s,.567,.688*s],.035,0x1a1c1e,lead,7,true)
    }
    const q=k===1?.803:-.343;
    m.box(q,.839,.679,.029,.028,.028,0x286d85,paint);
    m.flat(q,.854,.679,.02,.021,0x8aa795,linen);
    if(k===0){
      ball(m,-.681,-.227,0xf8f3dc);
      const colors=[0xd19b28,0x374887,0xad3721,0x933a35,0x1c2022,0x693f7d,0xc26717,0x2c563a];
      let i=0;
      for(let j=0;j<5;j++)for(let g=0;g<=j;g++,i++){
        ball(m,.471+j*.053,(g-j*.5)*.062,colors[i%8],i>=8)
      }
      for(const s of sides)m.rod([.421,.809,0],[.722,.809,.186*s],.011,0xb27649,oak,5);
      m.rod([.722,.809,-.186],[.722,.809,.186],.011,0xb27649,oak,5)
    }else if(k===1){
      ball(m,.153,-.227,0xf8f3dc);
      ball(m,-.661,.479,0x244582);
      ball(m,-.313,-.351,0xb3451e,true);
      ball(m,.726,.181,0x3b2926);
      ball(m,.573,-.416,0xc88c25,true)
    }else{
      m.tube([-.858,.798,.491],[.598,.798,.416],.017,.006,0xd8ae62,oak,6,true);
      m.rod([-.862,.799,.492],[-.379,.799,.466],.018,0x884024,oak,6);
      ball(m,.021,-.244,0xffffe4)
    }
  });
  poolLight(m,x,z,H,a)
}

function rack(m){
  m.side(L+.264,9.039,-pi/2,()=>{
    m.box(0,.071,0,.581,.142,.318,0x613a23,oak,32);
    m.block(0,0,.582,.322);
    m.box(0,1.047,-.022,.572,.063,.229,0x824727,oak);
    for(let i=0;i<6;i++){
      const x=(i-2.5)*.072,y=1.486+.063*Math.sin(i*3.877);
      m.tube([x,.14,.044],[x,y,.038],.019,.007,0xe2b271,oakY,6);
      m.cyl(x,.405,.044,.019,.553,i%2?0x6b3d23:0x463929,oakY,6,false)
    }
  })
}

export function stift(m){
  annex(m);
  billiards(m,-15.145,7.174,pi/2,1);
  billiards(m,-11.875,7.184,pi/2,0);
  billiards(m,-14.599,10.511,0,2);
  rack(m)
}
