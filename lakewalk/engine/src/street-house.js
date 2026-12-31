/** The wood-frame houses and flats between the campus and downtown. Walls
 * come from the street composer. This file adds the parts that make them
 * houses: a pitched roof square to the lot, dormers, a chimney, a porch. */
import {closest,inPolygon,random} from './geo.js';
import {shade} from './mesh.js';
import {ENAMEL,CUT_STONE,PAINTED_SASH,SIDING,PANELS,STREET_BRICK} from './landmark-surfaces.js';
import {offset,railing,survey} from './street-kit.js';

const white=0xece9e0,stone=0xa9a499;
// Clapboard colors seen on Dayton, Gorham, Johnson and Bassett streets.
const boards=[0xe8e5dc,0xe2d9bd,0xe5dcc6,0xb4c4cf,0xa9b39a,0xd9c48d,0x8f4b3e,0xb6a993,0x9aa3a8,0xe8e5dc,0xcfc6b2,0x6f8190];
const roofs=[0xd6d2cc,0xbdb5ab,0xd2bfac,0xb4b9bf,0xe6ddd1];
const choose=(r,list)=>list[Math.floor(r()*list.length)];

/** Smallest rectangle around a footprint, with d along its longer side. */
export function lot(p){
  let best=null,area=0;
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    area+=(p[j]*p[i+1]-p[i]*p[j+1])/2;
    const len=Math.hypot(p[j]-p[i],p[j+1]-p[i+1]);
    if(len<1.2)continue;
    const c=(p[j]-p[i])/len,s=(p[j+1]-p[i+1])/len;
    let a=Infinity,A=-Infinity,b=Infinity,B=-Infinity;
    for(let k=0;k<p.length;k+=2){
      const u=p[k]*c+p[k+1]*s,v=-p[k]*s+p[k+1]*c;
      a=Math.min(a,u);A=Math.max(A,u);b=Math.min(b,v);B=Math.max(B,v)
    }
    if(best&&(A-a)*(B-b)>best.size-.01)continue;
    const u=(a+A)/2,v=(b+B)/2,x=u*c-v*s,z=u*s+v*c;
    best=A-a>B-b?{x,z,w:B-b,d:A-a,angle:Math.atan2(-c,s)}:{x,z,w:A-a,d:B-b,angle:Math.atan2(s,c)};
    best.size=(A-a)*(B-b)
  }
  if(best)best.fill=Math.abs(area)/best.size;
  return best
}

function pitched(m,q,y,rise,hip,wall,tint){
  const e=.42,a=q.w/2,d=q.d/2,A=a+e,D=d+e,low=y-e*rise/a,top=y+rise,k=Math.hypot(A,rise)/3;
  const h=hip?Math.min(d*.92,a*1.05):-e;
  m.at(q.x,0,q.z,q.angle);
  m.quad([-A,low,D],[0,top,d-h],[0,top,-d+h],[-A,low,-D],tint,13,k,2*D/3);
  m.quad([A,low,-D],[0,top,-d+h],[0,top,d-h],[A,low,D],tint,13,k,2*D/3);
  if(hip){
    m.tri([-A,low,D],[A,low,D],[0,top,d-h],tint,13,2*A/3,k);
    m.tri([A,low,-D],[-A,low,-D],[0,top,-d+h],tint,13,2*A/3,k)
  }else{
    m.tri([-a,y,d],[a,y,d],[0,top,d],...wall);
    m.tri([a,y,-d],[-a,y,-d],[0,top,-d],...wall)
  }
  if(m.buildingLod===2)return;
  // Soffit, then white fascia and rake boards.
  if(hip)m.quad([-A,low,-D],[A,low,-D],[A,low,D],[-A,low,D],0xb9b5aa);
  else for(const s of [-1,1]){
    const p=[s*A,low-.02,D],t=[0,top-.02,D],T=[0,top-.02,-D],P=[s*A,low-.02,-D];
    if(s<0)m.quad(P,T,t,p,0xaaa69b);else m.quad(p,t,T,P,0xaaa69b)
  }
  for(const s of [-1,1]){
    m.quad([s*A,low-.17,s*D],[s*A,low-.17,-s*D],[s*A,low+.07,-s*D],[s*A,low+.07,s*D],white,ENAMEL);
    if(hip){
      m.quad([-s*A,low-.17,s*D],[s*A,low-.17,s*D],[s*A,low+.07,s*D],[-s*A,low+.07,s*D],white,ENAMEL);
      continue
    }
    for(const t of [-1,1]){
      const l=[t*A,low-.2,s*D],r=[0,top-.24,s*D],R=[0,top+.03,s*D],L=[t*A,low+.07,s*D];
      if(s*t<0)m.quad(l,r,R,L,white,ENAMEL);else m.quad(r,l,L,R,white,ENAMEL)
    }
    const c=q.w>8?2:1,H=Math.min(1.25,rise*.4);
    if(rise>2){
      m.panel(0,y+rise*.36,s*(d+.05)*1,(c*.85+.2)*s,H+.2,white,ENAMEL);
      m.panel(0,y+rise*.36,s*(d+.07),c*.85*s,H,0xcfd6da,PAINTED_SASH,c,2)
    }
  }
}
function dormer(m,q,y,rise,side,wall,tint,small){
  // A shed dormer breaking through one slope, as long as its windows need.
  // Hipped roofs get a small one, low enough to stay below the peak.
  const n=q.d>13&&!small?3:2,gap=small?.85:1.45,L=n*gap+(small?.3:.5),a=q.w/2,out=small?.7:.62;
  const x=side*a*out,h=small?Math.min(rise*.42,1.15):Math.min(rise*.62,1.75);
  const base=y+rise*(1-out)-.1,top=base+h,z=0;
  const back=small?side*a*Math.max(.05,1-(top+.25-y)/rise):side*a*.1;
  m.at(q.x,0,q.z,q.angle);
  const l=z-side*L/2,r=z+side*L/2,sill=small?.24:.34;
  m.quad([x,base,r],[x,base,l],[x,top,l],[x,top,r],...wall);
  for(let i=0;i<n;i++){
    const c=z+(i-(n-1)/2)*gap,g=side*(small?.33:.44),X=x+side*.04;
    m.quad([X,base+sill,c+g],[X,base+sill,c-g],[X,top-.2,c-g],[X,top-.2,c+g],0xcfd6da,PAINTED_SASH,1,2)
  }
  const X=x+side*.3,t=top+.03,R=Math.min(y+rise-.05,top+(small?.25:.5));
  m.quad([X,t,r+side*.2],[X,t,l-side*.2],[back,R,l-side*.2],[back,R,r+side*.2],tint,13,L/3,1);
  m.quad([X,t-.2,r+side*.2],[X,t-.2,l-side*.2],[X,t,l-side*.2],[X,t,r+side*.2],white,ENAMEL);
  for(const s of [-1,1]){
    const v=s<0?l:r,p=[x,base,v],o=[x,top,v],k=[back,R,v];
    if(s>0)m.tri(p,o,k,...wall);else m.tri(o,p,k,...wall)
  }
}
// Look only at building outlines. Trees and lamps are added while the game
// runs, so a porch that depended on them could differ between builds.
function builtUp(w,x,z,r){
  for(const o of w.solid.get(x,z)){
    if(o.type!=='building')continue;
    if(inPolygon(o.rings,x,z)||o.rings.some(p=>closest(p,x,z,true).dist<r))return true
  }
  return false
}
/** Front porch, one or two storeys, on the street side. */
function porch(m,b,w,plan,two,tint,floor){
  const e=plan.front;
  if(!e||e.len<4.6||e.street>26)return;
  // Leave the sidewalk clear, even where the lot is shallow.
  const d=Math.min(1.85,e.path-.55);
  if(d<1.15)return;
  const W=Math.min(e.len-.3,7.4),x=e.len/2,l=x-W/2,r=x+W/2;
  m.at(e.x,b[3],e.z,e.angle);
  for(const u of [l,x,r]){
    const [X,,Z]=m.point(u,0,d+.7);
    if(builtUp(w,X,Z,.25))return
  }
  const [X,,Z]=m.point(x,0,d),ground=w.floor(X,Z)-b[3],deck=Math.max(.45,ground+.3);
  if(deck>1.7||ground<-2.4)return;
  const levels=two?2:1,H=floor-.12,top=deck+H*levels,near=m.buildingLod===0;
  const slope=(y,out)=>{
    m.quad([l-.25,y,out],[r+.25,y,out],[r+.25,y+.62,0],[l-.25,y+.62,0],tint,13,W/3,.7);
    m.quad([l-.25,y-.24,out],[r+.25,y-.24,out],[r+.25,y,out],[l-.25,y,out],white,ENAMEL)
  };
  slope(top,d+.28);
  if(m.buildingLod===2)return;
  m.quad([l-.25,top-.2,0],[r+.25,top-.2,0],[r+.25,top-.2,d+.28],[l-.25,top-.2,d+.28],0xc5c1b4);
  for(const s of [-1,1]){
    const u=s<0?l-.25:r+.25,p=[u,top-.24,0],q=[u,top-.24,d+.28],o=[u,top,d+.28],k=[u,top+.62,0];
    if(s<0)m.quad(p,q,o,k,white,ENAMEL);else m.quad(q,p,k,o,white,ENAMEL)
  }
  const step=W/Math.max(2,Math.round(W/2.3)),gate=x+W/2-step;
  for(let k=0;k<levels;k++){
    const y=deck+k*H;
    // Seat the concealed rear face inside the facade. Keep the outer edge
    // fixed, embed the post feet, and stop the top tread at that edge.
    m.box(x,k?y-.1:(y+ground)/2-.2,(d-.018)/2,W,k?.22:y-ground+.4,d+.018,k?white:0xb3aea2,k?ENAMEL:CUT_STONE,3);
    for(let u=l+.09;u<r+.01;u+=step)m.box(Math.min(u,r-.09),y+H/2-.006,d-.1,.15,H+.012,.15,white,ENAMEL);
    // Terminate the front railing at the stair opening. The side rail
    // belongs on the deck edge so the landing connects to the doorway.
    railing(m,l,k?r:gate,y+.02,d-.08,0,'picket',white,r)
  }
  if(!near)return;
  const n=Math.max(1,Math.round((deck-ground)/.18));
  for(let i=0;i<n;i++)m.box((gate+r)/2,ground+(i+.5)*(deck-ground)/n-.05,d+.14+(n-1-i)*.27,step-.3,(deck-ground)/n+.1,i===n-1?.28:.29,0xa8a397,CUT_STONE)
}

// At a narrow return an inward mitre can turn an edge backwards or
// cross another wing. A self-crossing crown leaves a hole when triangulated.
// Keep the footprint and reduce the run of the slope until every edge fits.
function roofRing(p,run){
  retry: for(let step=0;step<7;step++,run*=.5){
    const q=offset(p,run);
    for(let i=0,j=q.length-2;i<q.length;j=i,i+=2){
      const x=q[j],z=q[j+1],u=q[i]-x,v=q[i+1]-z;
      if(u*(p[i]-p[j])+v*(p[i+1]-p[j+1])<=0)continue retry;
      for(let a=i+2,b=i+4;b<q.length&&b!==j;a=b,b+=2){
        const X=q[a],Z=q[a+1],U=q[b]-X,V=q[b+1]-Z;
        if(Math.max(X,q[b])<Math.min(x,q[i])||Math.min(X,q[b])>Math.max(x,q[i])||
           Math.max(Z,q[b+1])<Math.min(z,q[i+1])||Math.min(Z,q[b+1])>Math.max(z,q[i+1]))continue;
        const s=(X-x)*v-(Z-z)*u,t=(x-X)*V-(z-Z)*U,d=U*v-V*u;
        if(s*(s+d)<=0&&t*(t-d)<=0)continue retry
      }
    }
    return q
  }
  return p
}

/** Description for the street composer, or null when a house will not fit.
 * Houses seen in photographs pass their own color, roof and porch in o. */
export function houseSpec(b,w,o={}){
  const [id,,kind,y,h,n,rings,mat,roof]=b,q=lot(rings[0]),r=random(id^0x3a91);
  for(let i=0;i<3;i++)r();
  if(!q||q.w<2.2||rings.length>1)return null;
  const shed=/garage|shed/.test(kind)||q.size<50||h<3.4;
  const brick=o.brick??(mat==='brick'||!shed&&r()<.13);
  const tint=o.tint??(brick?choose(r,[0x8a5a45,0x9c5a45,0xb18d66]):choose(r,boards)),skin=[brick?STREET_BRICK:SIDING,tint];
  // The deep recess on North Prospect leaves a rectangular eave over
  // three metres from the wall. Follow the surveyed outline here.
  const box=q.fill>.7&&id!==439630183,flat=roof==='flat'||!box&&q.w>15;
  const hip=o.hip??(!shed&&r()<.3),cover=choose(r,roofs);
  let rise=flat?0:Math.min(q.w*(hip?.36:.44),h*.45,4.6);
  if(!box)rise=Math.min(rise,2.1);
  const irregular=!flat&&!box;
  const outer=irregular&&roofRing(rings[0],.35),inner=irregular&&roofRing(rings[0],-Math.min(1.7,q.w*.17));
  const eave=flat?h:Math.max(h*.68,Math.min(h*.94,h*1.08-rise)),storeys=shed?1:Math.max(1,Math.min(n,3,Math.round((eave-.5)/2.65)));
  const floor=(eave-.5)/storeys,frame=brick?0:white,two=storeys>1&&(o.two??r()<.38);
  const pane={sash:PAINTED_SASH,frame,r:2,trim:white},H=Math.min(1.5,floor*.56),Y=floor*.27;
  const single={p:2.9+r()*.7,w:.92,h:H,y:Y,c:1,...pane},pair={p:3.6,w:1.75,h:H,y:Y,c:2,...pane};
  const base={h:.5,wall:[CUT_STONE,stone]},door=choose(r,[0x5b3329,0x2f4a3c,0x7c2f2a,0x38485a,0xd9d4c6]);
  const side=shed?[base,{wall:skin,n:1}]:[base,{wall:skin,n:storeys,bays:r()<.5?[single]:[single,single,pair]}];
  let front;
  if(shed)front=[base,{wall:skin,n:1,margin:.3,bays:[{p:3.1,w:2.5,h:2.15,y:-.35,c:1,sash:PANELS,glass:0xd8d5cb,frame:white}]}];
  else{
    const entry={p:1.9,w:.95,h:2.1,y:.04,c:1,sash:ENAMEL,glass:door,frame:white,step:true};
    // On a bank the ground would cover half the door. Show a window instead.
    const e=survey(b,w).front,buried=e&&w.floor(e.mx+e.nx*.4,e.mz+e.nz*.4)-y>.8;
    const ground={h:floor,wall:skin,n:1,bays:[pair,buried?single:entry]};
    front=storeys>1?[base,ground,{wall:skin,n:storeys-1,bays:[pair,single]}]:[base,{...ground,h:0}]
  }
  const dormers=!shed&&box&&(!hip&&rise>2.6&&q.d>8&&(o.dormer??r()<.5)||hip&&o.dormer),stack=!shed&&r()<.55,at=r()<.5?-1:1;
  return {
    eave,covered:!flat,zones:[side,front],pick:e=>e.main?1:0,
    crown:flat?{type:'coping',tint:white}:{type:'none'},roof:0x8f8a83,
    extra(m,b,plan,lod,w){
      const Y=b[3]+eave,wall=[skin[1],skin[0]];
      if(!flat&&box){
        pitched(m,q,Y,rise,hip,wall,cover);
        if(lod<2&&dormers){dormer(m,q,Y,rise,at,wall,cover,hip);if(q.d>11||hip)dormer(m,q,Y,rise,-at,wall,cover,hip)}
      }else if(!flat){
        // Irregular plans keep their outline: a low hip with a flat crown.
        const p=rings[0],o=outer,i=inner,t=Y+rise*.62;m.at();
        for(let k=0,j=p.length-2;k<p.length;j=k,k+=2){
          const len=Math.hypot(p[j]-p[k],p[j+1]-p[k+1]);
          if(len<.05)continue;
          m.quad([o[k],Y-.2,o[k+1]],[o[j],Y-.2,o[j+1]],[i[j],t,i[j+1]],[i[k],t,i[k+1]],cover,13,len/3,.8);
          if(lod<2)m.quad([o[k],Y-.4,o[k+1]],[o[j],Y-.4,o[j+1]],[o[j],Y-.16,o[j+1]],[o[k],Y-.16,o[k+1]],white,ENAMEL)
        }
        m.flat([i],t,cover,13,4)
        // Retain the original North Prospect chimney on the flat crown
        // through all three LODs. The lower 46 cm are inside the roof.
        if(id===439630183){
          m.at(q.x,0,q.z,q.angle);
          m.box(q.w*.17,t+.77,q.d*.2,.72,2.46,.72,0x8a5a49,STREET_BRICK,0,true)
        }
      }
      if(stack&&lod<2&&!flat&&box){
        m.at(q.x,0,q.z,q.angle);
        m.box(-at*q.w*.17,Y+rise*.88,q.d*.2,.72,rise*.24+1.7,.72,0x8a5a49,STREET_BRICK)
      }
      if(!shed)porch(m,b,w,plan,two,cover,floor)
    }
  }
}
