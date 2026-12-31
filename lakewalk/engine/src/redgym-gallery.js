import {C,M,pi,signs,shade,hash,frame,cap} from './redgym-kit.js';
import {art,posters,hang,plaque,exitSign} from './redgym-print.js';
import {left,right,front,rear} from './redgym-hall.js';
import {rise,hall,lounge,west} from './redgym-plan.js';
import {spot,batten,clock,wallLight} from './redgym-fixtures.js';
import {door} from './redgym-doors.js';

const timber=0x8a5030;
const pin=0xb3a795;
const full=3.287;

// The oak transoms are low compared with the original volume of the room.
// Opaque reeded upper panes keep the view out of the closed suites, with
// clear panes reserved for the student lounge and the public gallery.
export function screen(m,length,height=full,paint=pin,open=false,capHeight=.698){
  const n=Math.max(1,Math.round(length/1.132));
  const step=length/n;
  const belt=height-capHeight;
  for(let i=0;i<n;i++){
    const x=(i+.5-n*.5)*step;
    if(open){
      m.pane(x,belt*.5+.054,.002,step-.034,belt-.106,0xb7aaa0)
    }else{
      m.face(x,belt*.5,0,step,belt,shade(paint,.984+.041*hash(i,length)),M.panel)
    }
    m.face(x,belt+capHeight*.5,0,step,capHeight,shade(0x665e50,.877+.166*hash(i,1.711)),M.reeding);
    if(i<n-1){
      m.box(x+step*.5,height*.5,.018,.06,height,.093,timber,M.oakY,48);
    }
  }
  for(const s of signs)m.box(s*(length*.5-.016),height*.5,.016,.087,height,.129,timber,M.oakY,48);
  for(const [y,h,d,c]of [[.076,.152,.082,C.rail],[belt,.083,.097,C.oak],[height-.053,.106,.119,C.panel]]){
    m.box(0,y,.023,length,h,d,c,M.oak,2)
  }
  m.box(0,height,.024,length,.026,.178,shade(timber,1.035),M.walnut,32)
}

function shortCase(m,x,y,z,width,height,name){
  m.box(x,y,z+.107,width,height,.235,C.panel,M.oakY,2);
  m.face(x,y,z+.232,width-.059,height-.058,C.lime,M.panel);
  frame(m,x,y,z+.267,width,height,.068,.086,C.rail,M.walnut,M.walnutY);
  frame(m,x,y,z+.262,width-.135,height-.137,.017,.068,C.brass,M.brass,M.brass);
  for(const i of signs)m.box(x+i*width*.228,y,z+.248,.038,height-.134,.029,timber,M.oakY,2);
  m.pane(x,y,z+.299,width-.174,height-.162,0xa69d84);
  art(m,name,x,y+.044,z+.242,width*.387,height*.691);
  for(const i of signs){
    const u=x+i*width*.347;
    art(m,i===1?'autumn':'spring',u,y+.081,z+.24,width*.183,height*.574);
    plaque(m,'small',u,y-.285,z+.238,.196,.121,C.lime)
  }
  m.box(x,y+height*.47,z+.307,width+.081,.046,.059,0x9e632c,M.brass);
  m.box(x,y-height*.49,z+.275,width+.059,.063,.169,C.oak,M.oak);
  m.block(x,z+.133,width+.112,.336)
}

export function notices(m,x,y,z,w,h,salt=0){
  m.box(x,y,z+.023,w,h,.054,0xb99059,M.panel,2);
  frame(m,x,y,z+.054,w,h,.047,.058,C.rail);
  const cols=Math.round((w-.103)/.272);
  const rows=Math.max(1,Math.round((h-.073)/.367));
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const idx=i*7+j+salt;
    const dx=(i+.5-cols*.5)*(w-.133)/cols,dy=(j+.5-rows*.5)*(h-.173)/rows;
    const width=.178+.064*hash(idx),height=width*(1.191+.184*hash(idx,4));
    const u=x+dx+.028*hash(idx,3),v=y+dy+.029*hash(idx,8);
    const key=posters[(idx+Math.floor(hash(idx,3)*6))%posters.length];
    art(m,key,u,v,z+.059+.002*j,width,height,M.paper,shade(C.paper,.903+.094*hash(idx,1.117)));
    m.box(u+.01,v+height*.424,z+.066,.009,.01,.013,idx%2?C.red:C.brass,M.enamel,2)
  }
}

// Two accessible fountains under the oak wall rail, a recognizable detail
// in UW's photograph of the entry during the April 2024 spring gathering.
function fountains(m,x,z){
  m.box(x,.864,z+.034,1.452,1.692,.091,0xa9b3ae,M.nickel,2);
  for(const i of signs){
    const u=x+.325*i,h=i<0?.78:.978;
    m.box(u,.406,z+.149,.583,.811,.242,0xa1aba8,M.steel,2);
    m.box(u,.419,z+.276,.503,.399,.023,0x73796e,M.fin,2);
    m.box(u,h-.093,z+.287,.606,.16,.571,0xa7adaa,M.nickel,2);
    m.box(u,h-.111,z+.565,.473,.106,.071,0x4d554f,M.rubber,2);
    cap(m,u,h,z+.302,.617,.564,.045,0xbec4be,M.steel,.014);
    m.flat(u,h+.001,z+.322,.491,.419,0x7b8987,M.steel);
    m.cyl(u,h+.002,z+.316,.044,.003,C.iron,M.rubber,10);
    m.cyl(u+.196,h+.041,z+.429,.024,.084,C.steel,M.steel,8);
    m.rod([u+.196,h+.079,z+.429],[u+.141,h+.074,z+.429],.02,C.steel,M.steel,7,true)
  }
  m.box(x+.324,1.391,z+.127,.582,.568,.112,0x3b463d,M.enamel,2);
  m.box(x+.324,1.306,z+.191,.477,.382,.029,0xbac1ba,M.steel,2);
  m.box(x+.324,1.553,z+.226,.551,.146,.178,C.iron,M.enamel,2);
  art(m,'open',x+.324,1.569,z+.317,.246,.082,M.paper);
  m.block(x,z+.326,1.354,.657)
}

function approach(m){
  m.batch('Art gallery');
  for(const side of signs){
    const x=side<0?left:right,L=hall-lounge.near;
    m.at(x,0,(hall+lounge.near)*.5,side*pi*.5,()=>{
      const a=side*(L*.5-1.92);
      m.face(0,1.938,0,L,3.876,side<0?C.brick:C.lime,side<0?M.bond:M.wash);
      m.box(0,.088,.028,L,.189,.091,C.panel,M.walnut,2);
      m.box(0,2.651,.056,L,.136,.118,timber,M.oak,2);
      m.box(0,2.747,.032,L,.069,.137,C.oak,M.oak,2);
      m.block(0,0,L,.196);
      if(side<0){
        door(m,a,0,1.931,2.32,true);
        m.block(a,.109,2.154,.187);
        shortCase(m,1.082,1.548,.025,3.48,1.255,'exhibit');
        wallLight(m,1.082,2.303,.054,3.071,1.042);
        plaque(m,'gallery',1.082,2.517,.053,1.21,.326);
        hang(m,'lantern',3.957,1.613,.014,.785,.906,C.rail,.069)
      }else{
        for(let i=0;i<3;i++){
          const u=a-i*1.69;
          hang(m,['oak','current','autumn'][i],u,1.629,.04,.981,1.237,timber,.073);
          plaque(m,'small',u+.477,.824,.046,.157,.137,C.sill);
          spot(m,u,3.186,1.288,[u,1.47,.057],1.47)
        }
        fountains(m,-3.284,.026);
        m.box(a-1.692,3.194,1.288,4.573,.081,.088,C.girder,M.iron);
        for(const s of signs)m.box(a-1.692+s*2.081,3.527,1.288,.013,.667,.013,C.girder,M.iron)
      }
    })
  }
  // A directional marker on the red iron carrying member.
  m.side(2.435,front+.211,0,()=>{
    for(const i of signs)m.box(.711*i,3.469,0,.013,.639,.013,C.iron,M.iron);
    plaque(m,'lounge',0,3.109,-.032,1.857,.519,C.iron)
  })
}

function north(m){
  const a=rear,b=lounge.far,L=b-a;
  m.batch('Far gallery');
  for(const side of signs){
    const x=side<0?left:right;
    m.at(x,0,(a+b)*.5,side*pi*.5,()=>{
      const h=side<0?3.349:3.139;
      screen(m,L,h,side<0?0xbdb29d:0xbcae9a);
      m.block(0,0,L,.194);
      for(const q of [-5.223,2.698]){
        const u=q*side;
        door(m,u,.054,1.784,2.243,true);
        m.block(u,.162,1.987,.181)
      }
      for(let i=0;i<2;i++){
        const q=-3.062+i*6.635;
        m.box(q,h-.845,.087,.126,1.763,.157,C.panel,M.walnutY,2);
        m.cyl(q,h+.189,.086,.034,.48,0xb6ac93,M.nickel,6)
      }
      if(side<0){
        notices(m,-4.878,1.545,.093,2.268,1.412,2);
        hang(m,'current',-6.765,1.618,.083,1.026,1.297,C.rail);
        hang(m,'armory',1.602,1.713,.091,2.013,1.324,C.panel,.071);
        plaque(m,'history',-.011,1.568,.092,.706,.406)
      }else{
        notices(m,-1.333,1.605,.091,3.338,1.314,43);
        hang(m,'spring',4.736,1.671,.078,1.032,1.302,C.rail);
        hang(m,'dance',6.316,1.671,.078,1.032,1.302,C.rail);
        plaque(m,'room',1.336,1.561,.097,.451,.144)
      }
      for(let j=0;j<7;j++){
        const q=(j-3)*2.05;
        m.box(q,1.131,.107,.237,.126,.061,C.sill,M.enamel,2)
      }
      for(const u of [-1.62,5.21]){
        m.lamp(u,2.711,.864,1.437,0xffcf8e,.197,2,4.795,[0,-.78,-.616]);
        m.box(u,2.74,.432,.182,.169,.886,C.panel,M.oak,2);
        m.box(u,2.632,.827,.351,.17,.237,0xffe0ae,M.shade)
      }
    })
  }
  m.side(0,rear,0,()=>{
    const len=right-left;
    m.face((left+right)*.5,1.974,0,len,3.951,C.lime,M.wash);
    door(m,-2.094,.013,1.813,2.445,true);
    m.block(-2.094,.101,1.956,.239);
    m.box(1.101,.107,.049,4.559,.213,.084,timber,M.walnut,2);
    hang(m,'lake',1.193,1.954,.022,2.81,1.85,C.rail,.156);
    m.block(1.263,.082,3.44,.13);
    plaque(m,'small',3.017,1.361,.048,.398,.362,C.panel);
    clock(m,-2.098,3.001,.042);
    batten(m,1.047,3.362,1.543,0,3.689,4.103,1.427,true)
  })
}

function westGallery(m){
  m.batch('West gallery');
  const half=(left-west)*.5;
  // Open central cross-aisle in front of the westerly pair of windows.
  // Pull the lounge chairs to the side walls to preserve the long view.
  for(const side of signs){
    const z=side<0?lounge.near:lounge.far;
    m.side(west+half,z,side>0?0:pi,()=>{
      screen(m,2*half,side<0?3.281:3.116,side<0?0xc6b8a3:0xb7a995);
      m.block(0,0,2*half,.202);
      const u=side*3.853;
      door(m,u,.049,1.766,2.349,true);
      m.block(u,.129,2.01,.242);
      if(side>0){
        exitSign(m,u,2.718,.219);
        notices(m,-3.313,1.584,.106,2.849,1.348,16);
        hang(m,'iron',.47,1.635,.086,2.436,1.605,C.rail,.104);
        plaque(m,'history',2.307,1.662,.109,.561,.329)
      }else{
        for(let i=0;i<4;i++){
          const x=-1.471+i*1.575;
          hang(m,['dance','current','lantern','oak'][i],x,1.671,.114,.939,1.212,C.rail,.084);
          plaque(m,'small',x+.407,.856,.097,.201,.182,C.sill)
        }
      }
      for(let i=-1;i<=1;i++)spot(m,i*2.156,3.343,1.187,[i*2.11,1.487,.036],1.51);
      m.box(0,3.364,1.187,5.16,.051,.053,C.iron,M.iron);
      for(const s of signs)m.cyl(s*2.4,6.595,1.187,.007,6.47,C.iron,M.iron,5,false)
    })
  }
  m.side(west,lounge.z,-pi*.5,()=>{
    const length=lounge.near-lounge.far;
    m.block(0,.118,length,.226);
    for(const s of signs){
      const x=2.113*s;
      m.box(x,.496,.223,2.776,.969,.293,0xbcb6a3,M.paint,34);
      m.box(x,.48,.386,2.585,.688,.061,0x989783,M.fin,2);
      m.box(x,.991,.222,2.92,.047,.407,0xc6bfa7,M.enamel,2);
      m.block(x,.267,2.959,.354);
      wallLight(m,x,2.34,.059,2.108,.811)
    }
    plaque(m,'gallery',0,1.441,.018,1.188,.349);
    m.box(0,1.157,.048,1.01,.052,.123,C.panel,M.walnut,2)
  })
}

export function gallery(m){
  m.stage.deck=1;
  m.at(0,rise,0,0,()=>{
    approach(m);
    westGallery(m);
    north(m)
  })
}
