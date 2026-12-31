import {C,M,signs,pi,field,hinge,frame,shade} from './redgym-kit.js';
import {plaque} from './redgym-print.js';
import {rise,head,hall,portal} from './redgym-plan.js';

const oak=0x85502d;
function hardware(m,x,y,z,s,long){
  m.box(x,y,z,.105,.347,.013,0x926742,M.brass,2);
  m.tube([x,y,z],[x,y,z+.034],.043,.039,C.brass,M.brass,9,true);
  m.face(x,y-.109,z+.009,.016,.047,0x312117,M.iron);
  if(long){
    m.box(x,y+.246,z,.089,.113,.016,C.brass,M.brass,2);
    m.rod([x,y,z+.041],[x,y+.239,z+.041],.019,C.brass,M.brass,7);
    m.rod([x,y+.239,z],[x,y+.239,z+.045],.018,C.brass,M.brass,7,true)
  }else m.rod([x,y,z+.055],[x-s*.142,y-.014,z+.055],.015,C.brass,M.brass,7,true)
}
function leaf(m,w,h,d,s){
  m.box(w*s*.5,h*.5,0,w,h,d,oak,M.oakY);
  for(const face of signs){
    m.at(w*s*.5,0,face*d*.5,face===1?0:pi,()=>{
      const c=face===1?C.panel:oak;
      for(const j of signs){
        const u=j*(w*.5-.061);
        m.box(u,h*.5,.027,.12,h,.058,c,M.oakY,2);
      }
      for(const [y,b]of [[.128,.237],[.965,.18],[h-.106,.196]]){
        m.box(0,y,.026,w-.22,b,.069,c,M.oak,2)
      }
      for(const j of signs){
        field(m,j*(w-.218)*.25,.547,.025,(w-.226)*.5,.566,shade(c,1.071));
        field(m,j*(w-.218)*.25,(h+.857)*.5,.025,(w-.226)*.5,h-1.28,shade(c,1.069))
      }
      hardware(m,face*s*(w*.5-.154),1.001,.063,s*face,face<0);
      if(face>0){
        for(const y of [.242,h*.53,h-.263])hinge(m,-s*(w*.5-.037),y,.067);
        m.box(-s*.058,h-.227,.088,.292,.079,.088,C.bronze,M.brass)
      }
    })
  }
}

// Fire doors, public gallery side. The two surviving paneled doors are
// 9½ feet high. Leave both fully open clear of the stair and through path.
export function openPair(m,half){
  m.stage.deck=1;
  const h=2.896,depth=head-hall;
  for(const j of signs){
    m.side(portal+j*half,(head+hall)*.5,pi*.5*j,()=>{
      m.face(0,rise+h*.5,0,depth,h,C.oak,M.oakY)
    });
    m.at(portal+j*(half-.076),rise+.011,hall+j*.001,-pi*.5,()=>{
      leaf(m,half-.108,h-.057,.076,1);
      m.block((half-.108)*.5,0,half-.092,.224)
    })
  }
  for(const [z,a]of [[head,0],[hall,pi]]){
    m.side(portal,z,a,()=>{
      for(const j of signs){
        const x=j*(half+.033);
        m.box(x,rise+h*.5,.048,.195,h+.048,.13,oak,M.oakY,2);
        m.box(x-.063*j,rise+h*.5,.113,.041,h+.057,.042,C.panel,M.walnutY,2);
        m.box(x+.087*j,rise+h*.5,.113,.049,h+.063,.066,C.oak,M.walnutY,2);
        m.box(x,rise+.121,.094,.231,.242,.116,C.oak,M.oak,2);
        m.box(x,rise+h+.093,.098,.252,.199,.116,C.rail,M.oak,2)
      }
      for(const [dy,w,b,d,c]of [[.078,.31,.193,.171,C.panel],[.18,.462,.036,.228,oak],[.222,.55,.061,.278,C.oak]]){
        m.box(0,rise+h+dy,.069,half*2+w,b,d,c,M.oak,2)
      }
    })
  }
  m.box(portal,rise+h+.028,(head+hall)*.5,half*2+.12,.059,depth+.07,oak,M.oak);
  m.box(portal,rise+.003,(head+hall)*.5,half*2+.12,.009,depth+.091,C.brass,M.brass,32)
}

// Closed doors define the limit of public circulation. The high textured
// glass and opaque lower panels intentionally reveal no office interiors.
export function door(m,x,z,w,h=2.366,paired=false,sign=null,blind=false){
  const k=paired?2:1,d=w/k;
  m.side(x,z,0,()=>{
    for(let i=0;i<k;i++){
      const u=(i+.5-k*.5)*d;
      const a=k===1||i===0?1:-1,t=u+a*(d*.5-.102);
      m.box(u,h*.5,.041,d-.014,h-.007,.084,oak,M.oakY,2);
      field(m,u,.441,.098,d-.192,.569,C.panel);
      if(blind)field(m,u,(h+.64)*.5,.098,d-.202,h-.912,oak);
      else{
        m.face(u,(h+.691)*.5,.087,d-.19,h-.965,0x4c4b40,M.reeding);
        frame(m,u,(h+.691)*.5,.113,d-.16,h-.938,.039,.067,0xba7747);
        m.box(u,h-.453,.111,d-.179,.023,.047,0x864623,M.oak,2)
      }
      m.box(u,.104,.1,d-.022,.174,.027,0x896d43,M.brass,2);
      hardware(m,t,.936,.124,a,false)
    }
    for(const j of signs)m.box(j*(w*.5+.051),h*.5,.069,.112,h+.104,.149,C.oak,M.oakY,2);
    m.box(0,h+.043,.069,w+.253,.108,.167,C.oak,M.oak,2);
    m.box(0,h+.115,.084,w+.293,.052,.184,C.panel,M.oak,2);
    m.box(0,.024,.115,w+.23,.054,.179,C.nickel,M.nickel,2);
    if(sign)plaque(m,sign,0,1.559,.119,.651,.196)
  })
}
