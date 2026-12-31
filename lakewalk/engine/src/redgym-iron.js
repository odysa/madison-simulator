// The 1894 hall survives above the low, modern glazed partitions. Model
// the two differently curved chords, narrow web members and clip angles
// individually. Rest the lower shoes on brick, clear of the window heads.
import {C,M,signs,pi,shade,beam,hash,nail} from './redgym-kit.js';
import {east,west,back,bays,rise,hall} from './redgym-plan.js';

export const soffit=10.453;
const spring=1.168,span=13.973;
const iron=C.arch,edge=C.edge;

function chord(m,a,b,upper){
  const w=upper?.151:.174;
  beam(m,a,b,w,.061,iron,M.truss);
  const dx=b[0]-a[0],dy=b[1]-a[1],k=(w*.49)/Math.hypot(dx,dy);
  for(const s of signs){
    const f=p=>[p[0]-dy*s*k,p[1]+dx*s*k,p[2]];
    beam(m,f(a),f(b),.027,upper?.207:.246,s===1?edge:iron,M.truss)
  }
}

function bent(m,z,index){
  const top=t=>[span*Math.sin(t),4.23+5.552*Math.cos(t),z];
  const low=t=>[span*Math.sin(t),spring+7.235*Math.cos(t),z];
  const n=22,clip=.158;
  let a=top(-pi*.5),b=low(-pi*.5);
  for(let i=1;i<=n;i++){
    const t=pi*i/n-pi*.5,u=top(t),v=low(t);
    chord(m,a,u,true);chord(m,b,v,false);
    // Fan the diagonals away from the crown at the centre. The small
    // triangular gussets sit over the web and under the flange.
    if(i>1&&i<n)beam(m,i<=n*.5?a:b,i<=n*.5?v:u,.088,.084,iron,M.truss);
    if(i>1&&i<n-1){
      beam(m,v,u,.089,.102,iron,M.truss);
      for(const s of signs){
        const d=z+s*.061;
        for(const [p,j]of [[u,-1],[v,1]]){
          const x=p[0],y=p[1];
          const p0=[x-clip,y,d],p1=[x+clip,y,d],p2=[x+j*.057,y+j*.246,d];
          if(s*j>0)m.tri(p0,p1,p2,edge,M.truss);else m.tri(p1,p0,p2,edge,M.truss)
        }
      }
    }
    if(i>0&&i<n&&i%2===1){
      const x=u[0],h=soffit-u[1];
      m.box(x,soffit-h*.5,z,.122,h,.115,C.girder,M.truss,48);
      m.box(x,soffit-.159,z,.257,.089,.246,C.girder,M.truss,48);
      if(i<=5||i>=n-5){
        const end=i<6?1:-1;
        const p=[span*Math.sin(t+end*.177),soffit-.109,z];
        beam(m,u,p,.073,.078,C.girder,M.iron)
      }
    }
    a=u;b=v
  }
  // Riveted, gusseted spring shoes and wall channels.
  for(const s of signs)m.at(s*14.218,0,z,s*pi*.5,()=>{
    m.box(0,soffit*.5,.129,.167,soffit,.247,iron,M.truss,48);
    m.box(0,soffit*.5,.018,.362,soffit,.059,iron,M.truss,50);
    m.box(0,soffit*.5,.238,.313,soffit,.037,edge,M.rivet,50);
    m.box(0,.064,.186,.516,.129,.337,iron,M.truss,34);
    m.box(0,.156,.187,.425,.063,.342,edge,M.truss,18);
    for(const h of [.495,1.297,1.528,2.869,4.276]){
      m.box(0,h,.277,.352,.071,.051,iron,M.truss,2);
      if(index===1||index===2){
        for(const j of signs)nail(m,.114*j,h,.298,.017,edge,M.truss,5)
      }
    }
    for(const j of signs){
      m.box(j*.128,1.51,.263,.033,2.766,.039,iron,M.truss,2);
      m.box(j*.156,6.647,.076,.033,7.425,.076,edge,M.truss,50)
    }
    m.box(0,4.292,.329,.297,.148,.194,iron,M.truss);
    m.box(0,5.708,.416,.177,.106,.453,edge,M.truss);
    m.box(0,6.934,.756,.181,.109,1.166,edge,M.truss);
    m.box(0,7.894,1.131,.141,.119,1.816,edge,M.truss);
    m.box(0,8.917,1.544,.151,.128,2.632,edge,M.truss);
    beam(m,[0,4.373,.246],[0,6.915,1.321],.099,.152,iron,M.truss,[1,0,0]);
    beam(m,[0,6.937,.285],[0,7.849,1.97],.086,.131,iron,M.truss,[1,0,0]);
    beam(m,[0,7.927,.24],[0,8.883,2.87],.082,.145,iron,M.truss,[1,0,0])
  })
}

function pipes(m,x,z,y,d){
  const c=shade(C.girder,1.276);
  m.box(x,y,z,.764,.389,d,c,M.enamel,16);
  for(let i=0;i<18;i++){
    const q=z+(i-8.5)*d/18;
    m.box(x,y,q,.792,.409,.036,shade(c,.876),M.iron,16);
    if(i%3)continue;
    const side=x<0?-1:1;
    m.box(x+side*.832,y,q,.933,.24,.57,c,M.enamel);
    m.box(x+side*1.244,y-.126,q,.646,.036,.353,0x4b534f,M.fin,16);
    m.box(x,y-.204,q,.434,.065,.312,0x535951,M.fin,16)
  }
  for(const [u,h,r,tint]of [[.636,.025,.054,0x7d5340],[.766,-.018,.083,0xbbc1b2],[-.648,-.05,.042,0x63695d]]){
    const a=x+u;
    m.rod([a,y+h,z-d*.5],[a,y+h,z+d*.5],r,tint,M.iron,7)
  }
}

export function trusses(m){
  m.stage.deck=1;
  m.batch('Vault');
  m.at(0,rise,0,0,()=>{
    const z=(hall+back)*.5,L=hall-back;
    m.quad([west,soffit,back],[east,soffit,back],[east,soffit,hall],[west,soffit,hall],0x9eaa9e,M.planks);
    for(let i=1;i<31;i++){
      const u=back+L*i/31;
      m.box(0,soffit-.104,u,east-west,.211,.118,shade(C.deck,.942+.138*hash(i)),M.iron,16);
      m.box(0,soffit-.194,u,east-west,.036,.165,shade(C.deck,.947),M.truss,16)
    }
    for(const x of [-12.873,-9.635,-6.201,-2.733,2.733,6.201,9.635,12.873]){
      m.box(x,soffit-.302,z,.121,.237,L,C.deck,M.truss,16);
      m.box(x,soffit-.438,z,.195,.047,L,C.deck,M.truss,16)
    }
    for(const s of signs){
      pipes(m,10.415*s,z,9.446,L);
      m.rod([s*4.064,9.61,back],[s*4.064,9.61,hall],.072,0x8f6355,M.iron,6);
      m.rod([s*4.209,9.57,back],[s*4.209,9.57,hall],.038,0x97998a,M.iron,6)
    }
    // Tension rods and short collar joints beneath the timber floor.
    for(let i=0;i<bays.length-1;i++)for(const s of signs){
      m.rod([s*9.991,9.81,bays[i]],[-s*9.991,9.81,bays[i+1]],.024,C.girder,M.iron,5)
    }
  });
  m.batch('Bents');
  m.at(0,rise,0,0,()=>bays.forEach((z,i)=>bent(m,z,i)));
}
