import {pi,sides} from './rathskeller-plan.js';
import {tints as t,shade,lid,art,oak,oakY,paint,pewter,lead,brass,steel,stone,iron,ceramic,plaster,printedGlass,hot,white,glass,brick,linen} from './rathskeller-frame.js';
import {ink} from './rathskeller-print.js';
import {register,napkins,receipts} from './rathskeller-desk.js';
import {loungeBar} from './rathskeller-lake.js';

const espresso=0x493126,ironwork=0x38332e,alu=0xbab6ac;
const countertop=0x625048,walnut=0x78502a;

// Continuous top, rolled edge and individual recessed oak panels.
// The Rathskeller counter bows gently into the queue on the east side.
function front(m,w,H,bow,n){
  const curve=x=>-bow*(2*x/w)**2;
  for(let j=0;j<n;j++){
    const a=(j/n-.5)*w,b=((j+1)/n-.5)*w;
    m.along(a,curve(a),b,curve(b),W=>{
      const h=H-.259;
      m.face(0,.106,-.08,W+.013,.212,0x62402c,oak);
      m.box(0,H-.026,-.369,W+.023,.062,.828,countertop,stone,2);
      m.box(0,H-.075,-.059,W+.017,.061,.134,espresso,oak,2);
      m.box(0,.167,-.071,W+.01,.105,.064,walnut,oak,2);
      m.box(0,h*.5+.173,-.061,W+.011,h,.084,0x8d5629,oakY,50);
      m.face(0,h*.5+.175,-.015,W-.096,h-.136,0x976234,oakY);
      for(const s of sides){
        m.box(s*(W*.5-.026),h*.5+.175,.008,.056,h,.053,0x844c2a,oakY,2);
        m.box(0,h*.5+.175+s*(h*.5-.054),.013,W,.087,.048,0x8f5529,oak,2);
        m.box(0,h*.5+.175+s*(h*.5-.111),.018,W-.096,.019,.042,0xb0824c,oak,2)
      }
      if(j%2===0)m.box(0,H-.169,-.01,.088,.234,.102,0x683d25,oakY,2)
    })
  }
  for(const s of sides){
    const z=curve(w*.5);
    m.box(s*(w*.5-.029),H*.45,z-.366,.058,H*.901,.701,0x704326,oakY)
  }
}
function tent(m,x,h,z,w,H,key='note'){
  m.box(x,h+.015,z,w+.037,.028,.124,0x644e3d,pewter);
  m.box(x,h+H*.5+.018,z,w+.021,H+.019,.019,0x46392d,lead);
  m.face(x,h+H*.5+.018,z+.012,w,H,0xe8d6b2,art,ink(key))
}
function cupStack(m,x,y,z,n=6){
  for(let j=0;j<n;j++){
    const h=y+.119+j*.021;
    m.tube([x,j===0?y:h-.03,z],[x,h,z],.035,.044,0xf3e6c9,linen,7);
    m.cyl(x,h+.003,z,.047,.008,0xeee6d3,ceramic,7,false)
  }
  lid(m,x,y+.123+(n-1)*.021,z,.046,0xb5a589,paint,7)
}
function bottles(m,x,y,z,n){
  for(let i=0;i<n;i++){
    const a=x+(i-(n-1)*.5)*.091;
    const h=.218+.062*Math.cos(i*3.57);
    // Coloured glass, a paper belly band and a rolled metallic crown.
    // The neighbouring bottles have different shoulders and fills.
    const label=[0xe9d8a3,0xc79f68,0x9f3427,0xddd5af,0x416971][i%5];
    m.lathe(a,z,[[y,.032],[y+h*.185,.033],[y+h*.51,.033,label,linen],
      [y+h*(.616+(i%3)*.021),.033],[y+h*.844,.014],[y+h,.014],
      [y+h+.006,.0165,alu,pewter],[y+h+.009,0,i%2?0x926139:0xaf3422,paint]],
      i%3?0x4b271a:0x2e4736,ceramic,6);
    m.face(a,y+h*.378,z+.034,.027,.021,i%3===2?0xf7edcb:0x4c3428,paint);
    m.face(a,y+h*.306,z+.034,.032,.005,i%3===2?0xdeaa53:0x402920,paint)
  }
}
function tapRail(m,x,y,z,count,compact=false){
  const step=compact?.092:.122,span=(count-1)*step,h=compact?.348:.421;
  m.at(x,y,z,0,()=>{
    for(const s of sides){
      const u=s*(span*.5+.042);
      m.lathe(u,0,[[.012,.064],[.022,.071],[.032,.071],[.041,.048],[h-.098,.048],
        [h-.091,.052],[h-.072,.052],[h-.068,.048],[h,.048]],alu,pewter,9);
    }
    m.rod([-span*.5-.08,h,0],[span*.5+.08,h,0],.061,alu,pewter,14,true);
    for(const s of sides){
      const a=s*(span*.5+.081);
      m.rod([a,h,0],[a+s*.016,h,0],.062,alu,pewter,10,true)
    }
    m.box(0,.008,-.037,span+.218,.024,.344,0x797a74,steel);
    m.flat(0,.021,-.033,span+.136,.28,0x403933,steel);
    for(let k=0;k<10;k++)m.box(0,.024,-.148+k*.026,span+.132,.01,.012,0xb4ad99,pewter,32);
    for(let j=0;j<count;j++){
      const p=(j-(count-1)*.5)*step;
      const k=(j+(x>0?2:0))%7;
      const H=.236+.058*Math.sin(2.54*j+x)+.022*Math.sin(j*6.99);
      const co=[0x73281f,0xe1b775,0x8c3b26,0x4d604a,0x345864,0x542820,0xb38b4d][k];
      m.rod([p,h,-.018],[p,h,-.134],.014,alu,pewter,6);
      m.cyl(p,h-.036,-.125,.011,.076,alu,pewter,6,false);
      const top=h+H,ring=k%2?alu:0xc69a4e,crown=k===2||k===4||k===5;
      m.lathe(p,-.127,[[h,.014],[h+.042,.019,alu,pewter],[h+.061,.013],
        [top-.093,k%3?.023:.014],[top-.08,.028,ring,pewter],[top-.072,crown?.016:.026],
        [top-.033,crown?.035:.024],[top-.007,crown?.028:.024],[top,.014,ring,pewter],[top,0]],
        co,oakY,6);
      const tag=crown?.035:.025;
      m.face(p,top-.039,-.127+tag,.03,.037,0xe6c58e,paint);
      m.face(p,top-.035,-.126+tag,.022,.014,co,paint);
      m.face(p,top-.049,-.126+tag,.019,.003,0x462a20,paint)
    }
  })
}
function kiosk(m,x,y,z,key){
  m.at(x,y,z,0,()=>{
    m.box(0,.392,-.069,.594,.791,.462,0x474641,steel);
    m.box(0,.538,.179,.647,.492,.169,0x292829,lead);
    m.face(0,.665,.269,.581,.171,0x533b26,printedGlass,ink(key));
    m.box(0,.037,.149,.573,.061,.284,0x41413f,steel);
    m.box(0,.194,.176,.544,.222,.039,0x312d29,iron);
    for(let j=-2;j<=2;j++){
      const x=j*.101;
      m.box(x,.445,.273,.082,.151,.071,0x434642,steel);
      m.face(x,.478,.312,.074,.061,j%2?0xbe3122:0x214854,paint);
      m.box(x,.342,.297,.043,.094,.058,0xc5ccc2,pewter)
    }
  })
}

function link(m,x,y,z,h=3.562){
  m.cyl(x,(y+h)*.5,z,.009,h-y,ironwork,steel,5,false);
  m.lathe(x,z,[[y,.17],[y+.022,.178],[y+.141,.079],[y+.175,.04],[y+.247,.01]],0x382e29,steel,12);
  m.lathe(x,z,[[y,0],[y,.159]],0xfff8db,white,9);
  m.lamp(x,y-.058,z,1.226,0xfff0ca,.131,1,3.113);
  m.halo(x,y-.024,z,.73,0xffdda9,.126)
}

function queue(m,a,b,z,n,poster=false){
  for(let j=0;j<=n;j++){
    const x=a+(b-a)*j/n;
    m.cyl(x,.023,z,.157,.044,0x262322,steel,10);
    m.cyl(x,.464,z,.031,.892,0x332f2f,lead,6,false);
    m.cyl(x,.926,z,.043,.133,0x393438,lead,7);
    m.post(x,z,.113)
  }
  m.block((a+b)*.5,z,b-a,.079);
  m.box((a+b)*.5,.903,z,b-a,.072,.015,0x252324,linen);
  if(poster){
    const x=a+.052;
    m.cyl(x,1.048,z,.016,.161,0x383430,steel,6,false);
    tent(m,x,1.076,z,.291,.344,'note')
  }
}

function kitchen(m){
  // The wide enamelled pass is recessed into the plaster wall. Show
  // the warm task light on its trays, not a large luminous white panel.
  m.side(-1.712,-1.466,0,()=>{
    m.box(0,1.739,0,3.118,1.788,.099,0x795738,plaster,2);
    m.face(0,1.573,.057,2.993,.525,0xb79f84,steel);
    m.face(0,1.607,.062,2.892,.338,0x675344,iron);
    for(let j=0;j<3;j++)m.box(0,1.705-.073*j,.092,2.934,.019,.052,0x9e927d,steel);
    for(const t of sides){
      m.box(t*1.48,1.561,.199,.088,.701,.334,0x6c685d,steel);
      m.box(t*1.486,1.56,.376,.019,.69,.019,0xe1d2ad,pewter);
      m.lamp(t*.858,1.697,.313,.74,0xffde9b,.192,2,2.125,[0,-.748,-.666])
    }
    m.box(0,1.239,.181,3.136,.09,.427,alu,pewter,2);
    m.box(0,1.898,.16,3.137,.19,.41,0x645947,steel);
    m.box(0,1.789,.201,3.042,.016,.105,0xffda9d,white);
    m.box(0,1.961,.371,3.131,.023,.019,0x896648,brass);
    for(let i=0;i<8;i++)m.box(-.701+i*.199,1.901,.367,.137,.011,.009,ironwork,iron);
    // Ticket clips and the order slips waiting above the stainless pass.
    for(const x of [-1.058,-.927,.519]){
      m.box(x,1.867,.369,.077,.067,.013,0xb2b19d,pewter);
      m.face(x,1.786,.38,.072,.142,0xf1dfbd,linen);
      for(let i=0;i<5;i++)m.face(x-.008,1.817-i*.012,.381,.04,.004,0x735745,paint)
    }
    for(const [j,x] of [-1.19,-.731,-.232,.247,.711,1.164].entries()){
      m.box(x,1.321,.193,.387,.068,.269,0x8a8275,pewter);
      m.box(x,1.36,.207,.403,.014,.306,0xe7daba,pewter);
      if(j%3){
        m.box(x,1.368,.208,.364,.005,.272,0x5e4839,paint);
        for(let i=0;i<4;i++){
          const p=x-.14+i*.091;
          m.lathe(p,.259,[[1.365,.05],[1.396,.051],[1.422,.039],[1.427,0]],
            i===1?0x98431f:0xc18c3d,paint,6)
        }
      }else{
        m.box(x,1.377,.21,.384,.023,.278,0x9e9383,pewter);
        m.box(x,1.397,.203,.098,.022,.039,0x756652,steel)
      }
    }
  });
  m.box(1.707,2.436,-1.411,3.211,1.519,.123,espresso,oak);
  m.box(1.707,3.163,-1.316,3.344,.105,.332,espresso,oak);
  m.face(1.707,2.389,-1.342,3.049,1.355,0xf1d49a,printedGlass,ink('menu'));
  const arch=[1.707,3.179,-1.321];
  m.tri([.117,3.163,-1.336],[3.297,3.163,-1.336],[1.707,3.694,-1.336],0x73432c,oak);
  m.box(1.707,3.35,-1.32,1.964,.422,.088,0x563a26,oak);
  m.face(1.707,3.35,-1.267,1.888,.348,0xcca365,art,ink('der'));
  for(const s of sides){
    for(let i=0;i<5;i++){
      const at=j=>[arch[0]+s*1.626*j/5,3.681-.518*(j/5)**1.714,-1.219];
      m.rod(at(i),at(i+1),.036,0x805331,oak,6)
    }
    m.box(1.707+s*1.566,2.427,-1.309,.066,1.468,.142,0x8b532a,oakY);
    m.lamp(1.707+s*.801,3.059,-1.129,.451,0xffdf96,.18,2,1.733,[0,-.921,-.391])
  }
}

function rath(m){
  const H=1.084;
  m.batch('Rathskeller service');
  m.side(14.615,7.273,pi/2,()=>{
    m.block(0,-.754,9.556,1.589);
    front(m,9.54,H,.478,15);
    kitchen(m);
    // The pendant pair either side of the menu clears both the name
    // rail and the first line of the board from the counter approach.
    for(const x of [-3.521,-1.907,-.244,2.006,3.511]){
      link(m,x,2.389,.099,3.808)
    }
    kiosk(m,-3.982,H,-.706,'mark');
    tapRail(m,-2.333,H,-.399,5);
    register(m,-.107,H,-.234,.028);
    register(m,1.373,H,-.305,-.066);
    for(const x of [-.863,2.074])tent(m,x,H,-.2,.149,.217);
    for(const x of [2.624,2.763,2.902])cupStack(m,x,H,-.417,5);
    for(let i=0;i<9;i++)m.box(3.943,H+.022*i,-.587,.455,.021,.309,i%2?0x754733:0x5d3024,linen);
    napkins(m,.548,H+.005,-.241,-.215);
    receipts(m,.901,H+.005,-.173,.287);
    receipts(m,-.514,H+.005,-.293,-.178);
    for(const [x,w,key] of [[-.898,.934,'order'],[3.871,.921,'pickup']]){
      m.box(x,2.246,-.638,w,.301,.047,0x62371f,oak);
      m.face(x,2.246,-.612,w-.033,.268,0xe3c285,art,ink(key));
      for(const s of sides)m.cyl(x+s*w*.414,3.096,-.649,.006,1.422,ironwork,iron,4,false)
    }
    queue(m,-4.088,-1.027,1.452,2,false);
    queue(m,1.793,4.317,1.369,2,false);
    queue(m,-2.206,-.939,2.765,1,true)
  })
}
function stifts(m){
  const H=1.091;
  m.batch('Stiftskeller service');
  m.side(-13.077,3.884,0,()=>{
    m.block(-.207,-2.719,8.244,5.58);
    m.side(-.952,0,0,()=>front(m,6.734,H,0,6));
    m.side(3.165,0,0,()=>front(m,1.493,.877,0,2));
    m.box(-.202,.497,-2.118,8.124,.946,.701,0x755132,oak);
    m.box(-.202,.979,-2.108,8.169,.04,.744,0x817568,steel);
    tapRail(m,-.439,1.001,-2.091,13,true);
    bottles(m,1.094,1.001,-2.078,7);
    kiosk(m,-2.468,1.003,-2.157,'label');
    register(m,-1.349,H,-.319,-.029);
    register(m,.521,H,-.282,-.025);
    register(m,2.86,.877,-.399,0);
    for(const x of [-2.554,-.541,.057,1.257])tent(m,x,H,-.094,.154,.219);
    for(let j=0;j<3;j++)cupStack(m,1.738+j*.118,H,-.391,9-j*2);
    napkins(m,-.252,H+.005,-.293,-.154);
    receipts(m,.111,H+.005,-.414,.102);
    receipts(m,1.092,H+.005,-.152,-.337);
    // The three hanging boards are distinct from the order signs.
    for(const [x,w,key] of [[-1.967,.907,'tapsLeft'],[-.162,2.619,'taps'],[1.648,.889,'tapsRight']]){
      m.box(x,2.403,-.844,w,.914,.068,0x563525,oak);
      m.face(x,2.403,-.805,w-.051,.856,0xdbc394,art,ink(key));
      for(const s of sides)m.cyl(x+s*w*.393,3.242,-.838,.007,.798,0x3c3430,iron,4,false)
    }
    m.lamp(-.067,2.747,-.129,1.498,0xffddaa,.332,2,2.755,[0,-.445,-.891])
  })
}

// Four small opal globes hang below the timber grid at Lakeview. The
// longer espresso joists sit on 1.117 m centres. Anchor the canopies
// to the timberwork so the short cords read clearly in silhouette.
function milkGlass(m,x){
  const z=-.498;
  m.cyl(x,2.855,z,.005,.426,0x312d29,iron,4,false);
  m.cyl(x,3.044,z,.055,.02,0x393431,iron,8);
  m.lathe(x,z,[[2.423,0],[2.437,.046],[2.486,.087],[2.559,.092],
    [2.599,.068],[2.627,.039],[2.657,.025,0x605546,brass],[2.66,0,0x433c36,iron]],0xffedd0,hot,9);
  m.halo(x,2.514,z,.597,0xffda9c,.159);
  m.lamp(x,2.392,z,.627,0xffebc9,.136,0,2.784)
}

function lake(m){
  m.batch('Lakeview service');
  m.side(loungeBar.x,loungeBar.z,pi,()=>{
    m.block(0,-1.222,6.901,2.604);
    m.box(0,.548,-.393,6.584,1.096,.813,0xb6a891,brick,34);
    m.box(0,1.089,-.367,6.692,.079,.982,0x7c6759,stone);
    m.box(0,1.051,.092,6.692,.015,.07,0xb19c88,pewter,18);
    m.box(0,1.032,.066,6.636,.031,.072,0x4e372a,oak,18);
    m.box(0,.089,.021,6.59,.154,.071,0x765e4b,oak,2);
    for(const s of sides){
      const x=2.744*s;
      m.block(x,.036,1.229,.739);
      m.box(x,1.542,-.016,1.186,3.079,.608,0xaf5938,plaster);
      m.box(x,1.077,-.021,1.221,.081,.679,0x957963,stone);
      m.box(x,2.113,.293,1.127,1.794,.059,0x58422e,oak);
      m.face(x,2.113,.327,1.079,1.749,0x6a7978,art,ink('drink'));
      m.box(x,2.955,.011,1.254,.142,.848,0x895731,oak);
      register(m,s*1.666,1.128,-.219,s*.041);
      tapRail(m,s*.695,1.126,-.346,7,true);
      milkGlass(m,1.117*s);
      // The outer forelights wash the orange divider and order posters.
      for(const i of [2,3]){
        const x=1.117*s*i;
        m.cyl(x,3.039,.918,.051,.021,0xffedc7,hot,8);
        m.lamp(x,2.989,.918,.337,0xffe9c7,.061,2,2.583,[0,-.848,-.53])
      }
    }
    // The opal pendants straddle the middle two hand pulls. Their
    // junction cap sits beneath a short crosspiece between the joists.
    for(const s of sides){
      m.box(.5585*s,3.135,-.498,1.021,.178,.093,0x70452c,oak,16);
      milkGlass(m,.5585*s)
    }
    m.box(0,1.518,-2.295,4.611,3.043,.306,0x704733,oak);
    for(let j=0;j<10;j++){
      const y=1.193+j*.199;
      const split=.987*Math.cos(j*5.127);
      for(const s of sides){
        const w=2.303-split*s-.009;
        const c=shade(0xa6744d,.887+.109*Math.sin(j*3.72+s*.759));
        m.box(split+s*(w*.5+.005),y,-2.113,w,.193,.07,c,oak,2)
      }
    }
    m.box(0,2.023,-2.089,3.773,1.079,.077,0x805331,oak);
    m.face(0,2.023,-2.043,3.721,1.029,0x353b37,art,ink('lake'));
    for(const s of sides){
      m.box(0,2.023+.53*s,-2.031,3.808,.024,.033,0xc3bcab,pewter,2);
      for(const j of [1,3])m.box(.628*s*j,2.023,-2.031,.022,1.052,.033,0xb6b5a6,pewter,2)
    }
    bottles(m,.062,1.137,-1.892,13);
    receipts(m,.081,1.129,-.481,.209);
    napkins(m,-1.298,1.129,-.227,-.186);
    cupStack(m,1.341,1.129,-.411,5);
    m.box(0,1.062,-1.911,4.408,.143,.464,0xb8a599,stone);
    m.lamp(0,2.629,-1.366,1.298,0xffe7b5,.167,2,2.59,[0,-.683,-.73])
  })
}

export function countersAndKitchen(m){
  rath(m);
  stifts(m);
  lake(m)
}
