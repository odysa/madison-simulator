import {PI,TAU} from './geo.js';
import {rgb,shade} from './mesh.js';
import {TOWER_BOND,SPLIT_STONE} from './building-masonry.js';
import {CORBEL,CUT_STONE,IRON_SASH,TERRACOTTA,ENAMEL} from './landmark-surfaces.js';
import {angle,floor,roomPoint} from './redgym-plan.js';
import {brick,stone,course,fan,signs,paneTint} from './armory-openings.js';

const circuit=r=>Math.round(TAU*r/.211)*.211;
const radial=(a,r,y)=>[r*Math.sin(a),y,r*Math.cos(a)];

// Exterior faces follow the circumference, including the UV distance
// along each course. The fractional sector at the back closes the bond.
function sleeve(m,n,b,t,r,R,c=brick,f=TOWER_BOND,turn=circuit(r),v=b+floor,h=t-b,a=0,B=TAU){
  const start=m.tile.length,color=rgb(c);
  const size=1/Math.hypot(t-b,R-r),y=(r-R)*size,d=(t-b)*size;
  for(let i=0;i<=n;i++){
    const u=a+(B-a)*i/n;
    const k=radial(u,d,y),s=turn*u/TAU;
    m.v(radial(u,r,b),k,color,s,v,f);
    m.v(radial(u,R,t),k,color,s,v+h,f);
    const j=start+i*2;
    if(i)m.idx.push(j-2,j,j+1,j-2,j+1,j-1)
  }
}

function cover(m,n,y,r,c,f=0){
  const k=m.tile.length,color=rgb(c),up=[0,1,0];
  for(let j=0;j<n;j++){
    const a=j*TAU/n;
    m.v(radial(a,r,y),up,color,.5+.5*Math.sin(a),.5+.5*Math.cos(a),f);
    if(j>1)m.idx.push(k,k+j-1,k+j)
  }
}

// The four corner drums and west towers have flat roofs below a slotted
// parapet. The six narrow turrets have blind slots and a metal cap. See
// UW's 2023 view from the east and 2025 terrace flight from the north.
function crown(m,n,top,r,R,small,stair,slots){
  const lod=m.buildingLod,h=small?.831:stair?.892:1.044;
  const start=top-(small?1.943:stair?2.609:3.02);
  const depth=small?.331:.555,lower=top-depth;
  const teeth=Math.round(TAU*r/(small?.377:.514));
  const lip=small?.073:.097;
  // Close the change of section from the irregular window chords to
  // the circular corbel table. The small turrets already share the rim.
  if(!lod&&!small)sleeve(m,n,start-.086,start,r-.221,r,0x80462e,TERRACOTTA);
  // The mask carries the dark recesses between the brick corbels.
  // Keep their exposed noses close to the surrounding fired clay.
  sleeve(m,n,start,start+h,r,R,lod?0xae6047:0xe79471,lod?TERRACOTTA:CORBEL,teeth,0,1);
  sleeve(m,n,start+h,lod?top:lower,R,R);
  if(lod){
    cover(m,n,top,R,0x453731);
    return start
  }
  const inside=R-(small?.344:stair?.731:.892);
  if(small)cover(m,n,top,R+.038,0xaa978e,ENAMEL);
  else{
    const roof=stair?13.31:19.21;
    const wall=inside-.196;
    // The sloping return closes the rim around the recessed roof.
    sleeve(m,n,lower,roof,R,wall,0x65493b,TERRACOTTA);
    cover(m,n,roof,wall,0x4f4844)
  }
  const step=TAU/slots,gap=(small?.224:.143)*.5/R;
  // A pale folded edge catches the light along the large parapets.
  const finish=small?0x975637:0xb5a99d;
  for(let j=0;j<slots;j++){
    const a=j*step+gap,b=(j+1)*step-gap;
    const left=radial(a,R,lower),right=radial(b,R,lower);
    const L=radial(a,R,top-lip),Q=radial(b,R,top-lip);
    const l=radial(a,R+.038,top),q=radial(b,R+.038,top);
    // Flush the outer skin with an uninterrupted bed joint at the base.
    const width=circuit(R)*(b-a)/TAU;
    m.quad(left,right,Q,L,brick,TOWER_BOND,width,depth-lip,a*circuit(R)/TAU,lower+floor);
    m.quad(L,Q,q,l,finish,small?CUT_STONE:ENAMEL);
    if(small){
      const g=a-2*gap;
      const p=(v,y,d=inside)=>radial(v,d,y);
      m.quad(p(g,lower),p(a,lower),p(a,top),p(g,top),0x422e27,ENAMEL);
      m.quad(p(g,lower,R+.035),p(a,lower,R+.035),
        p(a,lower+.052),p(g,lower+.052),0xc08974,CUT_STONE)
    }else m.quad(l,q,radial(b,inside,top),radial(a,inside,top),0xb1a498,ENAMEL);
    m.quad(radial(a,inside,lower),left,l,radial(a,inside,top),0x653e30,TERRACOTTA);
    m.quad(right,radial(b,inside,lower),radial(b,inside,top),q,0x693b2a,TERRACOTTA)
  }
  return start
}

// Concentric courses beneath the suspended bartizans of the two gables.
// The front half is exposed and the other half is bonded to the wall.
function pendant(m,r,top,rear){
  // Preserve all 23 horizontal courses against the sky. Spend fewer
  // segments on the hidden half of the rear elevation.
  const count=m.buildingLod?1:23,k=m.buildingLod?8:rear?5:8;
  const step=2.146/count;
  const point=(u,d,y)=>radial(PI*(u/k-.5),d,y);
  for(let i=0;i<count;i++){
    const a=.204+(r-.204)*i/count,R=.204+(r-.204)*(i+1)/count;
    const y=top-(count-i)*step;
    const tone=shade(0xb16c50,.974+.048*Math.sin(4.3*i));
    if(count===1){
      sleeve(m,k,y,top,a,R,0xa66248,TERRACOTTA,1,0,1,-PI*.5,PI*.5);
      return
    }
    for(const lower of [false,true]){
      const base=m.tile.length;
      // A slight bevel under each course softens the edge at street scale.
      for(let j=0;j<=k;j++){
        const n=point(j,lower?.8:.96,lower?-.6:-.28);
        const color=lower?rgb(0x915340):tone;
        m.v(point(j,lower?a:R,y),n,color,j/k,0,TERRACOTTA);
        m.v(point(j,R,lower?y:y+step),n,color,j/k,1,TERRACOTTA);
        const p=base+j*2;
        if(j)m.idx.push(p-2,p,p+1,p-2,p+1,p-1)
      }
    }
  }
}

function column(phi,lights){
  const w=2*Math.max(...lights.map(a=>Math.abs(a.x)+a.w*.5))+.019;
  return {phi,lights,w}
}
function windowLight(y,h,w,round=false,x=0){
  return {x,y,h,w,round,kind:'tower',depth:.168,rows:h>3?4:2}
}

// A flat sash in a curved wall lies on a chord. Cut to that chord before
// forming the jambs. One window shaft can serve three or four storeys.
function drum(m,x,z,r,n,b,t,columns){
  const lod=m.buildingLod;
  const parts=columns.sort((a,b)=>a.phi-b.phi);
  const count=circuit(r);
  if(lod)sleeve(m,n,b,t,r,r);
  const last=parts[parts.length-1];
  const first=last.phi+Math.asin(last.w*.5/r)-TAU;
  let edge;
  function sectorWall(a,u){
    m.at(x,floor,z,angle);
    const sides=Math.max(1,Math.ceil(n*(u-a)/TAU));
    sleeve(m,sides,b,t,r,r,brick,TOWER_BOND,count,b+floor,t-b,a,u)
  }
  for(const {phi,lights,w} of parts){
    const sector=Math.asin(w*.5/r);
    if(!lod&&edge!==undefined)sectorWall(edge,phi-sector);
    edge=phi+sector;
    m.at(x,floor,z,angle-phi);
    const d=lod?r+.061:r*Math.cos(sector);
    for(let j=0;j<lights.length;){
      const next=j+1<lights.length&&lights[j+1].y===lights[j].y?j+2:j+1;
      const high=next===lights.length?t:lights[next].y-.157;
      const low=j===0?b:lights[j].y-.157;
      if(lod===2&&!lights[j].round){j=next;continue}
      const segment=lights.slice(j,next);
      if(lod)for(const a of segment){
        const tint=paneTint(a.x,a.y);
        m.panel(a.x,a.y+a.h*.5,d,a.w,a.h,tint,IRON_SASH,1,a.rows);
        if(a.round)fan(m,lod===1?6:4,a.x,a.y+a.h,a.w*.5,d,tint,IRON_SASH,1,1);
        if(lod===1)m.panel(a.x,a.y-.075,d+.041,a.w+.171,.15,0xa97d64,CUT_STONE)
      }
      else course(m,-w*.5,w*.5,low,high,d,segment,brick,TOWER_BOND,count*phi/TAU);
      j=next
    }
  }
  // The long blank arc returns into the hall, behind the exposed face.
  if(lod)m.at(x,floor,z,angle);
  else sectorWall(first,parts[0].phi-Math.asin(parts[0].w*.5/r))
}

function openings(kind,s){
  if(kind==='north'){
    const lights=[];
    for(let j=0;j<9;j++){
      const slot=windowLight(13.661,1.295,.448);
      const stack=j===1||j===6?
        [windowLight(1.071,2.448,.843),windowLight(7.447,3.959,1.195,true),slot]:[slot];
      lights.push(column(PI-s*(j-1)*.323,stack))
    }
    return lights
  }
  if(kind==='stair')return [
    column(-PI*.5+s*.864,[windowLight(.801,2.678,.878),
      windowLight(5.016,1.931,.841),windowLight(7.933,2.004,.867,true)])
  ];
  const shoulder=[windowLight(6.466,2.077,.861),windowLight(10.018,2.027,.884),
    windowLight(13.766,1.786,.893,true)];
  return [
    column(-s*.777,[windowLight(13.766,1.786,.893,true)]),
    column(s*.577,shoulder),
    column(s*1.853,[windowLight(1.643,1.947,.714,false,-.573),
      windowLight(1.643,1.947,.714,false,.573),...shoulder])
  ]
}

function tower(m,u,v,r,top,kind){
  const {x,z}=roomPoint(u,v);
  const near=!m.buildingLod,small=r<1.56,stair=kind==='stair';
  const s=stair?(v> -34?1:-1):Math.sign(u);
  const slots=small?10:stair?12:kind==='north'?18:22;
  const n=[2*slots,small?10:stair?12:16,small?7:stair?8:11][m.buildingLod];
  m.at(x,floor,z,angle+(kind==='back'?PI:0));
  const start=crown(m,n,top,r,r+(small?.216:stair?.225:kind==='north'?.391:.279),small,stair,slots);
  if(small){
    const finial=kind==='front'||kind==='back';
    const low=finial?21.961:v> -20?12.17:-1.215;
    if(finial)pendant(m,r,low,kind==='back');
    sleeve(m,n,low,start,r,r);
    if(near&&!finial){
      sleeve(m,n,19.718,19.878,r+.051,r+.051,stone,CUT_STONE);
      if(v< -20)sleeve(m,n,5.277,5.43,r+.053,r+.053,stone,CUT_STONE)
    }
    return
  }
  const plinth=stair?.635:kind==='north'?.849:1.582;
  const bottom=m.buildingLod===2?-1.379:plinth;
  // The window chords and the circular corbel frieze are tessellated
  // differently. Lap the top course into the flared base of the crown.
  drum(m,x,z,r,n,bottom,near?start+.09:start,openings(kind,s));
  if(m.buildingLod===2)return;
  sleeve(m,n,-1.379,plinth-.136,r+.061,r+.061,0x957363,SPLIT_STONE,Math.round(TAU*r/1.18),0,(plinth+1.243)/.403);
  sleeve(m,n,plinth-.136,plinth,r+.061,r+.107,0x987866,CUT_STONE);
  cover(m,n,plinth,r+.107,stone);
  if(!stair){
    const belt=kind==='north'?13.535:6.332;
    sleeve(m,n,belt-.097,belt+.061,r+.042,r+.068,stone,CUT_STONE)
  }
}

export function towers(m){
  for(const s of signs){
    tower(m,s*12.561,-4.528,4.272,20.167,'south');
    // Fit the walk-level drums to the chords of the collision ring.
    // Only the crowns project over the walk along the north wall.
    tower(m,s*13.666,-56.732,3.088,20.088,'north');
    tower(m,-21.413,-34.56+s*5.978,1.978,14.086,'stair');
    tower(m,s*8.862,-6.599,1.084,26.985,'pinnacle');
    tower(m,s*8.834,-58.13,1.045,26.985,'pinnacle');
    tower(m,0,s<0?-6.599:-58.251,1.129,s<0?30.656:30.773,s<0?'front':'back')
  }
}
