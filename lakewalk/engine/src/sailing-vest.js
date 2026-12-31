import {Batch,shade} from './mesh.js';
import {TAU} from './geo.js';
import {board,foam,graphite,line,loft,rubber,sides,weave} from './sailing-forms.js';

const trim=0x1d252b,tape=0x313942,hiVis=0xf4b627,retro=0xd4ddd4;
const square=q=>Math.sign(q)*Math.abs(q)**.774;
const shell=(x,y,z,f,b,stops)=>{
  const row=[];
  for(let i=0;i<stops;i++){
    const theta=TAU*i/stops,c=square(Math.cos(theta));
    row.push([x*square(Math.sin(theta)),y,z+c*(c>0?f:b)])
  }
  return row
};
const edge=(m,path,r,color=trim)=>{
  for(let j=1;j<path.length;j++)line(m,path[j-1],path[j],r,color,weave,5)
};
function shoulder(m,sign,start,front,back,remote){
  // The two shared skeletons have different clavicle locations. Wrap the
  // foam against the chest, then ease back over the shoulder and lining.
  const x=.105*sign,wide=front>.18;
  const path=[[.367,.772*front],[.412,.731*front],
    [.454,(wide?.676:.458)*front],[start-.077,(wide?.517:.258)*front],
    [start-.031,(wide?.401:.124)*front],[start-.009,wide?.031:-.027],
    [start-.008,wide?-.041:-.072],[start-.026,-back*(wide?.568:.694)],
    [start-.079,-back*(wide?.797:.885)],[.446,-back*.907],
    [.413,-back*.872],[.373,-back*.865]];
  const section=path.map(([y,z],i)=>{
    const next=path[Math.min(path.length-1,i+1)],last=path[Math.max(0,i-1)];
    const h=next[0]-last[0],d=next[1]-last[1],mag=Math.hypot(h,d);
    const p=(w,b)=>[x+w,y-d*b/mag,z+h*b/mag];
    return [p(-.041,-.018),p(-.043,.009),p(-.032,.018),p(.032,.018),p(.043,.009),p(.041,-.018)]
  });
  loft(m,section,(i,j)=>i===3&&j>0&&j<5?retro:j===2||j===3?hiVis:trim,foam,true);
  if(!remote)for(const j of [1,4])edge(m,section.map(r=>r[j]),.0047)
}

export function vestGeometry(visitor,remote=false){
  const m=new Batch(),id=visitor.asset.id,wide=id[0]==='m';
  const f=wide?.192:id==='f14'?.163:.149;
  const b=id==='f04'?.228:wide?.174:.177;
  const w=wide?.203:.189,stops=remote?14:24;
  const top=visitor.shoulder[0].y+.095;
  const body=(y,x,front,back)=>shell(x,y,0,f*front,b*back,stops);
  const rows=[body(.094,w*.842,.853,.862),body(.106,w*.961,.937,.964),body(.167,w,.968,1),
    body(.276,w*1.014,1,1.021),body(.353,w*.942,1,1.036),
    body(.395,w*.842,.96,1.02),body(.432,w*.776,.905,.963),body(.446,w*.698,.746,.812)];
  loft(m,rows,(i,j)=>{
    const core=Math.abs(Math.cos(TAU*j/stops));
    const c=core<.39?trim:hiVis;
    return shade(c,[.517,.746,.971,.951,.993,.943,.914,.724][i])
  },foam,true);
  const ring=(y,h,width,F,B,c)=>{
    const at=(dy,g)=>body(y+dy*h,width*g,F*g,B*g);
    loft(m,[at(0,.98),at(.15,1),at(.83,1),at(1,.98)],c,weave,true)
  };
  ring(.1,.019,w*.985,.972,.985,trim);
  ring(.153,.041,w*1.043,1.026,1.032,tape);
  ring(.245,.034,w*1.047,1.053,1.058,tape);
  // Center zipper and the two fastened side-release buckles.
  const zipper=rows.map((r,i)=>{
    const [,y,z]=r[0],lo=i===0?.018:.012;
    return [[-lo,y,z-.003],[0,y,z+.004],[lo,y,z-.003]]
  });
  loft(m,zipper,graphite,weave);
  for(const [y,z] of [[.174,1.034*f],[.263,1.061*f]]){
    m.box(0,y,z,.077,.047,.019,trim,rubber);
    m.box(.004,y,z+.012,.018,.031,.005,0x586262,rubber);
    if(!remote)for(const s of sides){
      m.box(.022*s,y,z+.011,.009,.026,.004,0x333b3e,weave);
      m.box(.033*s,y,z+.011,.005,.029,.004,0x68717a,rubber)
    }
  }
  for(const side of sides){
    shoulder(m,side,top,f,b,remote);
    if(!remote){
      const j=side===1?3:stops-3;
      edge(m,rows.slice(2,7).map(r=>r[j]),.0027,0x9f651e);
      const back=side===1?stops/2-3:stops/2+3;
      edge(m,rows.slice(2,7).map(r=>r[back]),.0027,0xbc7d19)
    }
  }
  // Small reflective tab across the back and a dark handle at the neck.
  const patch=[];
  const center=stops/2;
  for(const y of [.333,.366]){
    const a=rows[4].slice(center-1,center+2).map(([x,,z])=>[x,y,z-.005]);
    patch.push(a)
  }
  loft(m,patch,retro,weave);
  if(!remote){
    edge(m,[[-.043,.425,-b*.967],[-.028,.471,-b*.874],[.028,.471,-b*.874],[.043,.425,-b*.967]],.0079);
    board(m,-.068,.338,f*.969,.053,.063,.012,.006,trim,weave);
    m.box(-.068,.343,f*.969+.006,.031,.014,.003,0x9bafb9,weave)
  }
  return m.geometry()
}
