/** Hilldale: the shops along Price Place and The Plaza, the two ramps and the
 * hotel. The district data gives every tenant its stretches of wall, see
 * tests/hilldale-references.md. hilldale-tenants.js says what each shop looks
 * like and hilldale-front.js draws it. Target, McDonald's and Whole Foods are
 * in hilldale-big-stores.js. */
import {shade} from './mesh.js';
import {streetBuilding,survey,part,entrance,lettering} from './street-kit.js';
import {face,blade,belt,glazing,recess,doors} from './landmark-corridor-kit.js';
import {macysHall} from './hilldale-stores.js';
import {front} from './hilldale-front.js';
import {target,mcdonalds,wholeFoods} from './hilldale-big-stores.js';
import {sign} from './hilldale-signs.js';
import {dot,octagon} from './hilldale-marks.js';
import {named,corrections,southEnd,red,brown,tan,buff,cream,grey,limestone,ivory} from './hilldale-tenants.js';
import {STREET_BRICK as B,CUT_STONE as S,ENAMEL,IRON_SASH as I,MILK_GLASS,PANELS as P,PAINTED_SASH} from './landmark-surfaces.js';

// Smooth painted stucco. The siding tile would draw boards.
const SI=ENAMEL,clear=0xccd7d9,tower=0x86a9ad;

// Blank sides and service courts: masonry, a base course and the odd door.
function service(m,e,top,level,foot,[tile,tint]){
  const L=e.len;
  face(m,0,L,foot,top,tint,tile);
  if(m.buildingLod===2||L<3)return;
  const base=Math.max(level(0),level(L))+.75;
  if(base<top-1)belt(m,0,L,base-.12,base,.05,shade(tint,.76),S);
  if(m.buildingLod)return;
  for(let i=1,n=Math.floor(L/9);i<=n;i++)blade(m,L*i/(n+1),.5,foot,top,.1,shade(tint,.92),tile);
  for(let x=5;x<L-4;x+=19){
    const g=level(x);
    face(m,x-.5,x+.5,g,g+2.15,0x6f6c66,ENAMEL,.02);
    m.box(x,g+2.45,.14,.24,.16,.2,0xf7e0b0,MILK_GLASS)
  }
}
function macys(m,e,top,level,foot){
  // A stone portal two storeys high in the brick block.
  const L=e.len,c=L/2,g=level(c),w=Math.min(9.6,L-3),near=!m.buildingLod,d=near?-.7:0;
  face(m,0,c-w/2,foot,top,buff,B);face(m,c+w/2,L,foot,top,buff,B);face(m,c-w/2,c+w/2,g+6.4,top,limestone,S);
  for(const a of [-1,1])blade(m,c+a*(w/2+.35),.9,foot,g+7.5,.24,limestone,S);
  belt(m,c-w/2-.8,c+w/2+.8,g+7.3,g+7.65,.34,shade(limestone,1.05),S);
  recess(m,c-w/2,c+w/2,g,g+6.4,-d,limestone,S);
  face(m,c-w/2,c+w/2,foot,g+.01,limestone,S);
  entrance(m,"Macy's",c,g,d);
  doors(m,c,g,d,2,0x4b4a48,0xe6ebe6);
  for(const [a,b] of [[c-w/2,c-1.92],[c+1.92,c+w/2]])glazing(m,a,b,g,g+2.5,d,2,1,clear,I);
  glazing(m,c-w/2,c+w/2,g+2.55,g+6.4,d,6,2,clear,I);
  sign(m,"macy's",c,g+6.85,.05,4.6,.9,0xb3272d,{face:'light'})
}
// The corner of blue glass over a dark ground floor.
function glassTower(m,e,top,level,foot,s){
  const L=e.len,near=!m.buildingLod;
  const y=Math.min(top,level(L/2)+4.7);
  front(m,e,y,level,foot,s);
  glazing(m,0,L,y,top,near?-.02:0,Math.max(1,Math.round(L/1.5)),3,tower,I);
  belt(m,0,L,y-.06,y+.16,.14,0x8f9699,ENAMEL)
}
function southWall(m,e,top,level,foot){
  // Cream stucco panels between brown piers on a brick base.
  const L=e.len,n=Math.round(L/8.8);
  for(let i=0;i<n;i++){
    const l=L*i/n,r=L*(i+1)/n,c=(l+r)/2,g=level(c),dark=i===1;
    face(m,l,r,foot,g+2.9,dark?0x4f3d44:red,B);
    face(m,l,r,g+2.9,top,dark?0x57444b:cream,dark?B:SI);
    belt(m,l,r,g+2.82,g+3.08,.08,tan,S);belt(m,l,r,top-1.5,top-1.28,.08,tan,S);
    blade(m,l+.35,.7,foot,top,.16,brown,B);
    if(i%3===2&&m.buildingLod<2){
      face(m,c-.95,c+.95,g,g+2.3,0x22304a,ENAMEL,.03);
      entrance(m,'',c,g,0)
    }
  }
  blade(m,L-.35,.7,foot,top,.16,brown,B)
}

/* ---- The mall ----------------------------------------------------------- */
// Brick of each roof piece where no tenant faces a street.
const body=b=>b[0]===37570557?(b[4]>9.5?[B,buff]:b[4]>9?[B,brown]:[B,tan]):b[0]===487083430?[B,tan]:[B,red];
const big=new Set(["Macy's","Metcalfe's Market"]);
const layouts=new WeakMap();
function layout(b,w){
  let plan=layouts.get(b);
  if(plan)return plan;
  const wall=body(b),tall=b[4]>7.5;
  const zones=[[{wall,draw:(m,e,top,level,foot)=>service(m,e,top,level,foot,wall)}]];
  const add=(s,draw)=>zones.push(tall&&!s.whole?[{h:s.low??5.4,wall:s.wall,draw},upper(s)]:[{wall:s.wall,draw}])-1;
  const upper=s=>({wall:s.upper??s.wall,draw:(m,e,top,level,foot)=>{
    const y=s.low??5.4,L=e.len,near=!m.buildingLod;
    face(m,0,L,y,top,s.wall[1],s.wall[0]);
    belt(m,0,L,top-.2,top+.06,.16,shade(s.wall[1],.5),ENAMEL);
    // Square windows in a row over SEPHORA and the unit beside it.
    if(s.slots)for(let i=0,n=Math.round(L/2.3);i<n;i++){
      const x=L*(i+.5)/n;
      recess(m,x-.6,x+.6,y+.9,y+2.5,.12,0x2a2c2f,ENAMEL);
      glazing(m,x-.6,x+.6,y+.9,y+2.5,near?-.12:.01,1,1,0x8797a0,I)
    }
    // Two rows of panes over sweetgreen, with large discs on the lower one.
    if(s.discs){
      const l=L*.1,r=L*.9,a=y+.15,b=y+1.75,n=Math.max(2,Math.round((r-l)/1.15));
      glazing(m,l,r,a,Math.min(top-.6,b+.95),.02,n,1,0x9fc0c4,I);
      if(m.buildingLod<2){
        face(m,l,r,b,b+.1,0x1c2b28,ENAMEL,.06);
        for(let i=0,k=Math.floor((r-l)/1.5);i<k;i++)dot(m,l+(r-l)*(i+.5)/k,(a+b)/2,.04,1.36,[0x2f3f86,0x3f7f72,0xbfe0e0][i%3])
      }
    }
    if(s.tallWindows){
      const n=Math.max(1,Math.round(L/3.4));
      for(let i=0;i<n;i++){
        const c=L*(i+.5)/n,w=L/n*.38,h=Math.min(top-.6,y+3);
        recess(m,c-w,c+w,y+.35,h,.16,0x1f2123,ENAMEL);
        glazing(m,c-w,c+w,y+.35,h,near?-.16:.01,2,2,clear,I)
      }
    }
  }});
  const fronts=(w.west?.shops||[]).filter(s=>s[0]===b[0]),longest=new Map();
  for(const [,name,,x,z,X,Z] of fronts)longest.set(name,Math.max(longest.get(name)||0,Math.hypot(X-x,Z-z)));
  const cache=new Map();
  const once=(key,make)=>{if(!cache.has(key))cache.set(key,make());return cache.get(key)};
  const split=e=>{
    if(e.ring)return null;
    // The low piece beside Kendra Scott is the way in to the department store.
    if(b[0]===37570557&&b[6][0].length===8&&e.mx> -4296){
      const p=part(e,0,e.len,0);p.part=once('portal',()=>add({wall,whole:true},macysHall));return [p]
    }
    const cuts=[];
    for(const [,name,,x,z,X,Z] of fronts){
      const at=(x,z)=>[(x-e.x)*e.dx+(z-e.z)*e.dz,Math.abs((x-e.x)*e.nx+(z-e.z)*e.nz)];
      const [u,p]=at(x,z),[v,q]=at(X,Z);
      if(Math.max(p,q)>.2||Math.min(u,v)<-.2||Math.max(u,v)>e.len+.2)continue;
      cuts.push([Math.max(0,Math.min(u,v)),Math.min(e.len,Math.max(u,v)),name])
    }
    if(!cuts.length)return null;
    cuts.sort((a,b)=>a[0]-b[0]);
    const list=[];
    let from=0;
    for(const [l,r,name] of cuts){
      if(l-from>.15)list.push(part(e,from,l,0));
      const p=part(e,l>from+.15?l:from,r,0);
      p.part=kind(p,name);list.push(p);from=r
    }
    if(e.len-from>.15)list.push(part(e,from,e.len,0));
    return list
  };
  const kind=(e,name)=>{
    const end=b[0]===37570557&&b[4]>9&&b[4]<9.5;
    if(end&&e.mx< -4296&&e.mz>612)return once('south',()=>add({wall,whole:true},southWall));
    const spot=end&&!name&&southEnd.find(([a,c])=>e.mz>a&&e.mz<c)?.[2];
    const other=corrections.find(([id,a,c])=>id===b[0]&&e.mx> -4300&&e.mx< -4250&&Math.abs(e.nx)>.8&&e.mz>a&&e.mz<c)?.[3];
    if(other)name=other.text===''?'':other;
    if(spot?.glass)return once('glass',()=>add({...spot,whole:true},(m,e,top,level,foot)=>glassTower(m,e,top,level,foot,spot)));
    const s=spot||(other?.text===''?other:named(name));
    // Only the corner of sweetgreen turns the south side. Short returns
    // repeat the wall of their shop without a name.
    if(e.len<2.6)return once('return '+s.shop+s.wall,()=>add({...s,whole:true},(m,e,top,level,foot)=>face(m,0,e.len,foot,top,s.wall[1],s.wall[0])));
    // Some shops have a front of their own, see hilldale-stores.js.
    if(s.draw)return once(name+Math.round(e.len),()=>add({...s,whole:true},s.draw(e)));
    if(big.has(name)){
      if(name==="Macy's")return once(name+(e.len>40),()=>add({wall,whole:true},e.len>40?macys:(m,e,top,level,foot)=>service(m,e,top,level,foot,wall)));
      // The market opens on its parking side. Its other walls are brick.
      if(e.mz>300||e.len<40)return 0;
      return once(name,()=>add(s,(m,e,top,level,foot)=>{
        const a=e.len*.3,c=e.len*.7;
        face(m,0,a,foot,top,wall[1],wall[0]);face(m,c,e.len,foot,top,wall[1],wall[0]);
        const {x,y,z,cos,sin}=m,[X,,Z]=m.point(a,0,0);
        m.x=X;m.z=Z;
        front(m,part(e,a,c,0),top,(u,d)=>{
          m.x=x;m.z=z;const g=level(u+a,d);m.x=X;m.z=Z;return g
        },foot,s);
        Object.assign(m,{x,y,z,cos,sin})
      }))
    }
    // A shop that turns a corner has its door and name on the longest side.
    const side=!spot&&e.len<longest.get(name)-.3&&e.len<12,own=side?{...s,text:e.len>6?s.text:'',closed:true}:s;
    return once([name,s.shop,s.wall,own.text,side].join('/'),()=>add(own,(m,e,top,level,foot)=>front(m,e,top,level,foot,own)))
  };
  // The zones of an elevation have to exist before the building starts.
  const parts=new Map(survey(b,w).walls.map(e=>[e,split(e)]));
  plan={split:e=>parts.get(e),zones,pick:e=>e.part??0,crown:{type:'coping',tint:0x77736a,h:.3,d:.12}};
  layouts.set(b,plan);
  return plan
}
const mall=(m,b,w,lod)=>streetBuilding(m,b,w,lod,layout(b,w));

/* ---- Around the mall ---------------------------------------------------- */
const bay=(p,w,h,y,o)=>({p,w,h,y,...o});
// Two parking ramps along Midvale Boulevard: bands of orange brick with
// concrete edges. A glazed stair in green frames rises above the south end.
const ramps={38342990:['NORTH GARAGE',[22,23,24],23],107454800:['SOUTH GARAGE',[25,26,27],26]};
function ramp(m,b,w,lod){
  const [name,stairs,front]=ramps[b[0]],n=b[5],brick=[B,0xb5694a],concrete=0xb9b2a4,green=0x2f5a46,top=b[4],rise=2.6;
  const stair=(m,e,h,level,foot)=>{
    const L=e.len,g=Math.min(level(0),level(L)),edge=L>4?.95:L;
    if(L>4){
      face(m,edge,L-edge,foot,g+.1,concrete,S);
      glazing(m,edge,L-edge,g+.1,h,0,3,n*2,tower,I);
      for(const x of [edge/2,L-edge/2])face(m,x-edge/2,x+edge/2,foot,h,brick[1],B)
    }else face(m,0,L,foot,h,brick[1],B);
    if(m.buildingLod===2)return;
    for(let y=g+1.6;y<h;y+=2)for(const [l,r] of L>4?[[0,edge],[L-edge,L]]:[[0,L]])face(m,l,r,y,y+.16,concrete,S,.015);
    if(L>4)for(let i=0;i<=n;i++)m.box(L/2,g+.1+(h-g-.1)*i/n,.04,L-edge*2,.14,.1,green,ENAMEL)
  };
  streetBuilding(m,b,w,lod,{
    zones:[[{type:'deck',n,wall:brick}],[{wall:brick,draw:stair}]],
    pick:e=>stairs.includes(e.index)?1:0,
    crown:{type:'coping',tint:concrete,tile:S,h:.22,d:.08},
    extra(m,b,plan,lod){
      const walls=plan.walls.filter(e=>!e.ring),e=walls.find(e=>e.index===front);
      m.at(e.x,b[3],e.z,e.angle);
      // Upper part of the stair, with its flat roof.
      const L=e.len,d=5.4,y=top+rise/2;
      m.box(L/2,y,-d/2,L,rise,d,brick[1],B);
      glazing(m,.95,L-.95,top+.1,top+rise-.2,.02,3,2,tower,I);
      if(lod===2)return;
      m.box(L/2,top+rise+.14,-d/2+.3,L+1,.28,d+1.2,0x35393b,ENAMEL);
      for(const x of [.95,L-.95])m.box(x,top+rise/2,.05,.12,rise,.1,green,ENAMEL);
      // The name is over the way in, on the next wall to the west.
      const way=walls.filter(a=>a.index<front&&a.len>9&&Math.abs(a.nz-e.nz)<.1).at(-1)||walls[0];
      const sign=Math.abs(way.nz-e.nz)<.2?way:walls.find(a=>a.len>9);
      m.at(sign.x,b[3],sign.z,sign.angle);
      const wide=Math.min(6.4,sign.len-1.5);
      lettering(m,name,sign.len/2,top/n*1.22,.08,wide,.6,ivory);
      m.box(sign.len/2,top/n*1.22-.38,.06,wide+.2,.1,.12,0xa63a2c,ENAMEL);
      // Concrete edges of the brick bands.
      for(const a of walls)if(!stairs.includes(a.index)&&a.len>4){
        m.at(a.x,b[3],a.z,a.angle);
        for(let k=0;k<n;k++){
          const H=top/n,t=(k+.42)*H;
          belt(m,0,a.len,t-.14,t+.02,.04,concrete,S);belt(m,0,a.len,(k+.9)*H,(k+.9)*H+.14,.04,concrete,S)
        }
      }
    }
  })
}
// Four rows of houses on Midvale Boulevard, from photographs across the
// street: red brick under gables beside pale bays, three floors high. The
// width of a house is a guess.
function rowhouses(m,b,w,lod){
  const red=[B,0x9c5442],pale=[SI,0xd9d2c0],roof=0x5a5450;
  const house=(wall,brick)=>(m,e,top,level,foot)=>{
    const L=e.len,near=!m.buildingLod,H=top/3,g=Math.max(level(0),level(L));
    face(m,0,L,foot,top,wall[1],wall[0]);
    if(brick)belt(m,0,L,H*.98,H*.98+.18,.05,cream,S);
    else belt(m,0,L,top-.35,top+.02,.16,cream,ENAMEL);
    const spots=L>5?[.27,.73]:L>2.4?[.5]:[];
    for(let k=0;k<3;k++)for(const [i,f] of spots.entries()){
      const x=L*f,y=k*H+.85,h=k?1.65:1.5;
      if(!k&&i===0&&L>5){
        const dg=Math.max(0,level(x));
        face(m,x-.5,x+.5,Math.min(dg,foot+.2),dg+2.15,0x4a2f2a,ENAMEL,.03);
        if(near)m.box(x,dg+2.45,.4,1.7,.16,.9,cream,ENAMEL);
        continue
      }
      if(y+h>top-.3||y<g-.2)continue;
      if(near)m.box(x,y+h/2,.02,1.72,h+.24,.06,cream,ENAMEL);
      m.panel(x,y+h/2,near?.056:.03,1.5,h,clear,PAINTED_SASH,2,2)
    }
  };
  const zones=[[{wall:red,draw:house(red,true)}],[{wall:pale,draw:house(pale,false)}]];
  const split=e=>{
    if(e.ring||e.len<11)return null;
    const k=Math.round(e.len/6.6);
    return Array.from({length:k},(_,i)=>part(e,e.len*i/k,e.len*(i+1)/k,i%2))
  };
  streetBuilding(m,b,w,lod,{
    zones,split,pick:e=>e.part??0,crown:{type:'coping',tint:cream,h:.16,d:.14},roof,
    extra(m,b,plan,lod){
      for(const e of plan.walls)if(!e.ring&&e.len>=11){
        const k=Math.round(e.len/6.6),W=e.len/k,h=1.75,y=b[4],d=3.4;
        m.at(e.x,b[3],e.z,e.angle);
        for(let i=0;i<k;i+=2){
          const l=W*i,r=l+W,c=(l+r)/2;
          m.tri([l,y,.02],[r,y,.02],[c,y+h,.02],red[1],B,W/3.25,h/3.25);
          m.quad([l-.15,y-.05,.25],[c,y+h+.06,.25],[c,y+h+.06,-d],[l-.15,y-.05,-d],roof,13,2,2);
          m.quad([c,y+h+.06,.25],[r+.15,y-.05,.25],[r+.15,y-.05,-d],[c,y+h+.06,-d],roof,13,2,2);
          m.tri([r,y,-d],[l,y,-d],[c,y+h,-d],roof,ENAMEL)
        }
      }
    }
  })
}
// SpringHill Suites, from one distant photograph: a pale slab with dark
// stripes between the windows. Its low wing is a guess.
function hotel(m,b,w,lod){
  const pale=[P,0xd9d8d2],dark=[P,0x45484b],tall=b[4]>20;
  const rooms={wall:pale,n:10,bays:[bay(3.7,1.8,1.75,.72,{c:2}),bay(3.7,1.8,1.75,.72,{c:2,strip:dark})]};
  streetBuilding(m,b,w,lod,tall?{
    zones:[{h:4.6,wall:[S,0x8e8a82],n:1,bays:[bay(4.4,3.1,2.9,.6,{c:3})],belt:0x45484b,beltTile:ENAMEL},rooms],
    crown:{type:'coping',tint:0x45484b,h:.7,d:.16},
    signs:[{edge:4,x:.5,y:b[4]-1.3,w:13.5,h:1.5,bg:0x45484b,text:'SPRINGHILL SUITES',size:.55}]
  }:{
    zones:[{h:4.2,wall:[S,0x8e8a82],n:1,bays:[bay(4.6,3.2,2.6,.6,{c:3})],belt:0x45484b,beltTile:ENAMEL},{wall:pale,bays:[bay(4.6,2.6,1.6,.7,{c:3})]}],
    crown:{type:'coping',tint:0x45484b,h:.5,d:.14}
  })
}
// The former brew pub south of Heather Crest. The map calls it vacant.
function brewPub(m,b,w,lod){
  const brick=[B,0x6f4b3a];
  streetBuilding(m,b,w,lod,{
    zones:[{wall:brick,n:1,sash:I,sill:cream,lintel:cream,plinth:0x8f8675,bays:[bay(4.6,2.5,2.5,.8,{c:3})]}],
    crown:{type:'coping',tint:cream,tile:S,h:.3,d:.12},
    extra(m,b,plan,lod){
      if(lod===2)return;
      for(const e of plan.walls)if(!e.ring&&e.len>14){
        m.at(e.x,b[3],e.z,e.angle);
        for(const [f,y] of [[.34,.7],[.2,1.3]]){
          const l=e.len/2-Math.min(7,e.len*f),r=e.len-l;
          m.box((l+r)/2,b[4]+y/2,-.2,r-l,y,.4,brick[1],B);belt(m,l-.05,r+.05,b[4]+y-.1,b[4]+y+.08,.06,cream,S,-.44)
        }
        belt(m,0,e.len,b[4]-1.05,b[4]-.8,.06,cream,S)
      }
    }
  })
}
// A low grey row at the corner of Frey Street. Which side each name is on
// is a guess.
function cornerRow(m,b,w,lod){
  const wall=[P,0xa3a5a4],shop=s=>[{wall,draw:(m,e,top,level,foot)=>front(m,e,top,level,foot,{shop:s.text,wall,ink:ivory,canopy:0x3a3d3f,...s})}];
  streetBuilding(m,b,w,lod,{
    zones:[[{wall,n:1,bays:[bay(4.2,2.6,2.5,.5,{c:3})]}],
      shop({text:'CHASE',type:{face:'bold',track:30},mark:[octagon,0xf6f1e6,'right'],band:0x1d5a8c,show:'frosted'}),
      shop({text:'LaserAway',type:{face:'serif'},band:0x3a3d3f,show:'posters'}),
      shop({text:'CAVA',type:{face:'bold',track:40},band:0x2b2a29,show:'cafe'})],
    pick:e=>({0:1,4:2,2:3}[e.index]??0),crown:{type:'coping',tint:0x55585a,h:.4,d:.14}
  })
}

export const hilldaleModels=new Map([
  ...[37570557,487083430,988226307,988226308,988226310,988226312].map(id=>[id,mall]),
  ...Object.keys(ramps).map(id=>[Number(id),ramp]),
  ...[107454773,107454795,178163697,178163699].map(id=>[id,rowhouses]),
  [119917654,target],[43107511,mcdonalds],[415934753,wholeFoods],[545369207,hotel],[107454783,brewPub],[107456774,cornerRow]
]);
