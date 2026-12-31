import {sides,pi,post,row} from './rathskeller-plan.js';
import {tints as t,oak,oakY,art,brass,ceramic,ceiling,linen,terrazzo,pewter,hot} from './rathskeller-frame.js';
import {flooring,wall,dado,arch,corbel,capital,vault} from './rathskeller-stone.js';
import {chandelier,sconce,lantern,returnVent,speaker} from './rathskeller-lamps.js';
import {hearth} from './rathskeller-hearth.js';
import {ink} from './rathskeller-print.js';
import {wayOut} from './rathskeller-sash.js';

const side=8.663;

export function scroll(m,x,y,z,w,h,key,color=0xe3b875){
  m.side(x,z,0,()=>{
    m.box(0,y,0,w,h,.083,0x6f4929,oak);
    for(const a of [0,pi])m.side(0,0,a,()=>{
      m.face(0,y,.044,w-.026,h-.028,color,art,ink(key));
      for(const s of sides){
        m.box(s*w*.5,y,.019,.054,h+.052,.077,0x744228,oakY);
        m.box(0,y+s*h*.5,.026,w,.039,.077,0x82532e,oak);
        m.cyl(s*w*.342,y+.51,0,.009,.721,0x695039,brass,4,false)
      }
    })
  })
}

function fresco(m,x,z,key,dual=false,w=1.32,y=2.267,h=1.807){
  m.face(x,y,z+.014,w,h,t.wash,art,ink(key));
  sconce(m,x,y-.133,z+.023,dual,dual)
}

function archways(m){
  // Three openings give sightlines from the stage into the lake bay.
  const span=side-post;
  m.side(0,0,0,()=>arch(m,post*2,6.755,3.549,1.856,{spring:1.292,lining:0xc59866,detail:.042}));
  for(const s of sides){
    m.side(s*(post+span*.5),0,0,()=>arch(m,span,3.413,3.054,1.856,
      {spring:1.209,lining:0xc3915b,detail:.041}));
    m.side(s*post,0,0,()=>{
      fresco(m,0,.929,s<0?'lute':'press',false,1.188,2.222,1.723);
      corbel(m,0,3.37,.964,.667);
      for(const i of [0,pi])m.side(0,0,i,()=>m.box(0,1.035,.953,.366,.094,.106,t.cream,ceramic,2))
    })
  }

  // Three arches along the serving side. Only the central west arch
  // connects to the Stiftskeller. The flanking ones are blind recesses.
  for(const s of sides)m.side(s*side,0,s*pi/2,()=>{
    for(let i=0;i<3;i++){
      const d=row[i+1]-row[i],u=s*(row[i]+row[i+1])*.5;
      const west=s<0,pass=west&&i===1;
      const opening=pass?2.826:Math.min(d-1.09,3.659);
      m.side(u,0,0,()=>{
        arch(m,d,opening,pass?3.122:3.042,.979,{detail:.084,spring:1.294,lining:0xc49666,fret:pass});
        if(west&&!pass){
          wall(m,-opening*.5,opening*.5,-.451,3.108);
          m.face(0,2.028,-.444,1.503,1.624,t.wash,art,ink(i?'owl':'book'));
          sconce(m,0,2.427,-.429)
        }
        if(pass){
          scroll(m,0,2.517,-.23,1.918,.42,'stift');
          for(const j of sides){
            m.box(j*1.374,1.098,0,.144,2.196,1.071,0x65432c,oakY);
            m.block(j*1.374,0,.152,1.079);
            m.box(j*1.303,.826,.213,.044,.202,.073,0x94652e,brass)
          }
        }
      })
    }
    for(let i=1;i<=2;i++){
      const x=s*row[i];
      fresco(m,x,.492,s<0?i===1?'horn':'book':i===1?'crew':'owl',true,1.181,2.186,1.768);
      corbel(m,x,3.489,.574,.594)
    }
    const l=row[3]-.23;
    m.box(s*(row[3]*.5),3.205,.558,l,.103,.339,0x684328,oak);
    m.box(s*(row[3]*.5),3.269,.606,l,.031,.319,0xa8743d,oak);
    for(let i=1;i<=6;i++){
      m.box(s*(.188+l*i/7),3.127,.534,.105,.196,.213,0x5d3527,oak)
    }
  })
}

function rear(m){
  // The paired niches and the central passage are on the south wall.
  const span=side-post;
  m.side(0,14.672,pi,()=>{
    arch(m,post*2,3.384,3.173,1.512,{fret:true,detail:.112});
    for(const s of sides){
      m.side(s*(post+span*.5),0,0,()=>arch(m,span,3.162,3.08,1.512,{
        spring:1.114,fret:true,detail:.081,border:0x334530,back:false
      }));
      m.face(s*2.421,2.976,.776,.439,.504,t.wash,art,ink(s>0?'shield':'shield2'));
      fresco(m,s*3.526,.762,s<0?'book':'horn',false,1.317,2.196,1.844)
    }
    scroll(m,0,2.577,.219,2.176,.439,'banner');
    for(const s of sides)m.side(0,0,pi,()=>{
      m.face(s*2.27,2.726,.777,.584,.623,t.wash,art,ink(s>0?'shield':'shield2'))
    })
  });
  for(const s of sides){
    hearth(m,s*(post+span*.5),s>0?'toast':'lecture');
    m.side(s*side,14.567,s*pi/2,()=>wall(m,-.885,.885,0,4.43));
    m.box(s*post,1.877,13.781,.553,3.754,.288,t.wash);
    m.block(s*post,13.781,.553,.288);
    dadoRear(m,s*post)
  }
  // The short vestibule ends at the hall doors, outside this visit.
  flooring(m,-4.153,15.429,4.153,18.304);
  m.flat(0,3.488,16.868,8.314,-2.926,t.cream,ceiling);
  for(const s of sides)m.side(4.084*s,16.867,s*pi/2,()=>wall(m,-1.48,1.48,0,3.526));
  m.side(0,18.271,pi,()=>{
    wall(m,-4.162,4.162,0,3.517,0xb18250,false);
    for(const s of sides){
      m.box(s*.559,1.385,.021,1.114,2.778,.127,0x734630,oakY);
      m.box(s*.536,1.544,.099,.878,1.816,.046,0x574739,pewter);
      for(let j=1;j<5;j++)m.box(s*.536,.635+j*.364,.126,.878,.033,.028,0x906b4a,oak);
      for(let j=1;j<3;j++)m.box(s*.536+(j-1.5)*.288,1.544,.134,.032,1.825,.028,0x986c46,oakY);
      m.cyl(s*.133,1.113,.164,.014,.541,0x987540,brass,7);
      sconce(m,s*2.622,2.08,.052,true);
      dado(m,s*2.626,0,2.832)
    }
    m.box(0,2.812,.086,2.411,.145,.188,0x64402d,oak)
  });
  lantern(m,0,16.9,2.814,3.49)
}
function dadoRear(m,x){
  m.side(x,13.632,pi,()=>dado(m,0,0,.61))
}

function east(m){
  m.batch('Servery');
  flooring(m,side,0,16.184,14.154);
  m.flat(12.408,3.814,7.052,7.574,-14.21,0x60402a,ceiling);
  for(const z of [1.525,8.845,12.505])returnVent(m,10.675,3.814,z,0x685342);
  for(const z of [4.575,8.235,11.895])speaker(m,13.725,3.814,z);
  wall(m,side,10.891,0,3.831);
  wall(m,14.321,16.24,0,3.831);
  for(const s of sides){
    m.block(12.606+s*1.541,0,.345,.181);
    m.box(12.606+s*1.541,1.247,0,.345,2.494,.181,0x88522b,oakY)
  }
  m.box(12.606,3.141,0,3.472,1.373,.186,t.wash);
  m.face(12.606,3.051,.098,2.984,.403,t.wash,art,ink('kitchen'));
  wayOut(m,12.606,2.607,.139);
  m.flat(12.606,.004,.377,2.894,.697,0x843429,linen);
  m.side(16.153,7.071,pi/2,()=>wall(m,-7.126,7.126,0,3.89,t.wash,false));
  m.side(12.404,14.141,pi,()=>wall(m,-3.811,3.811,0,3.833));
  for(let i=0;i<3;i++){
    const z=(row[i]+row[i+1])*.5;
    m.cyl(11.684,3.797,z,.099,.037,0xffdfb0,hot,9);
    m.lamp(12.998,3.535,z,2.846,0xffe8b9,.116,1,5.5);
    m.cyl(12.998,3.794,z,.119,.04,0xffca76,hot,8)
  }
  for(const z of [row[1],row[2]]){
    m.box(12.37,3.732,z,7.534,.166,.249,0x79512c,oak);
    m.box(12.37,3.602,z,7.526,.116,.188,0xb88647,oak)
  }
  m.side(12.786,13.842,pi,()=>{
    m.face(0,2.116,-.211,1.31,1.776,t.wash,art,ink('skipper'));
    sconce(m,-1.455,2.32,-.209)
  })
}

export function hall(m){
  m.batch('Der Rathskeller');
  flooring(m,-side,0,side,15.429);
  // Continue the terrazzo into each blind western recess. The middle
  // opening has its own threshold in the pool hall.
  for(const i of [0,2])flooring(m,-9.151,row[i],-side,row[i+1]);
  const X=[-side,-post,post,side];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const a=X[i],b=X[i+1],p=row[j],q=row[j+1];
    vault(m,a,b,p,q,{x:j>0?[p]:[],z:i>0?[a]:[]});
    const main=i===1;
    chandelier(m,(a+b)*.5,main?3.29:3.253,(p+q)*.5,4.31,5)
  }
  for(const z of [row[1],row[2]])for(const s of sides)capital(m,s*post,z);
  archways(m);
  rear(m);
  east(m)
}
