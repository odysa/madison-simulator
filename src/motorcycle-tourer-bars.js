// Handlebar of the red touring motorcycle: grips, levers, switches and the two
// fluid pots, drawn for both views.
import {block,rod,sweep,plastic,metal,rubber,gripRadius,dial} from './motorcycle-shape.js';
import {hull,both,silver} from './motorcycle-tourer-kit.js';
import {switches,lidOfPot} from './motorcycle-tourer-seat.js';
import {tourer} from './motorcycle-tourer.js';

const [from,to]=tourer.grips,lever=tourer.lever;
const along=(t,v=0,w=0)=>from.map((a,i)=>a+(to[i]-a)*t+(i===1?v:0)+(i===2?w:0));
// `levers` collects [first vertex, last, side] of each lever, for the seat view.
export function bars(m,level=2,levers){
  const n=[4,5,10,20][level],fine=level>1,close=level>2;
  both(s=>{
    const f=([x,y,z])=>[s*x,y,z];
    sweep(m,[[.215,1.083,.188],[.172,1.050,.222],[.128,.985,.260],[.060,.940,.290]].map(f),t=>.0165+.004*t,0x1d1e20,metal,fine?5:2,n);
    rod(m,f(from),f(to),gripRadius,0x1a1a1c,rubber,fine?Math.max(12,n):n);
    if(close)for(const t of [.005,.965])rod(m,f(along(t)),f(along(t+.030)),.0190,0x17181a,plastic,n);
    const end=[.4355,1.0388,.0661],way=[s*.864,-.183,-.497];
    if(level)dial(m,f(to),way,[[.0165,0],[.0180,.002],[.0180,.0150],[.0145,.0185],[0,.0185]],n,0x141516,metal);
    else rod(m,f(to),f(end),.0175,0x141516,metal,n);
    // Switches: a cut box along the grip.
    const at=(u,v,w)=>[s*(.254+.858*u+.472*w),1.071-.19*u+v,.168-.480*u+.862*w];
    const slab=(u,k)=>[[-.030*k,-.018],[-.030*k,.026*k],[-.012,.041*k],[.022,.041*k],[.034*k,.022],[.034*k,-.030*k],[.014,-.044*k],[-.014,-.044*k]].map(([w,v])=>at(u,v,w));
    hull(m,fine?[slab(-.046,.86),slab(-.038,1),slab(.036,1),slab(.045,.84)]:[slab(-.044,1),slab(.044,1)].map(r=>r.filter((_,i)=>i%2)),0x202123,plastic,{only:1,crease:.45});
    if(close)switches(m,s,at);
    else if(fine){
      // Keys on the side that faces the rider.
      const key=(u,v,a,b,color,id=plastic)=>{const p=(x,y,d)=>at(u+x,v+y,-.0300-d);hull(m,[[p(-a,-b,-.002),p(a,-b,-.002),p(a,b,-.002),p(-a,b,-.002)],[p(-a,-b,.0025),p(a,-b,.0025),p(a,b,.0025),p(-a,b,.0025)]],color,id,{only:1})};
      if(s<0)key(-.012,.029,.013,.0075,0xc0352c);else{key(-.022,.029,.009,.0060,0x3a3b3e);key(.004,.029,.009,.0060,0x3a3b3e)}
      key(-.004,.004,.015,.0125,0x8f9193,metal);key(-.004,.0045,.0110,.0090,0x26272a);
      key(-.018,-.018,.010,.0052,0x8a8c8e);key(.006,-.018,.010,.0052,0x3a3b3e)
    }
    // Lever with a ball end and its holder.
    if(level)block(m,at(-.028,-.004,.046),[.036,.026,.044],-.1,0x242527,metal,fine?.005:0);
    const first=m.tile.length;
    if(level){
      sweep(m,lever.map(f),t=>.0074-.0012*t,silver,metal,fine?6:3,close?10:fine?5:3);
      if(fine)m.oval(...f(lever.at(-1)),.0095,.0095,.0095,silver,close?14:7,close?9:4,metal)
    }
    levers?.push([first,m.tile.length,s]);
    // Fluid pot beside the switches.
    if(level){
      const pot=(k,y)=>[[-1,-.5],[-.6,-1],[.6,-1],[1,-.5],[1,.5],[.6,1],[-.6,1],[-1,.5]].map(([a,b])=>[s*(.207+.050*k*a),y,.243+.034*k*b]);
      hull(m,[pot(.80,1.074),pot(.94,1.086),pot(.94,1.120),pot(1.02,1.122),pot(1.02,1.132),pot(.94,1.137)].filter((_,i)=>fine||i===0||i===5).map(r=>fine?r:r.filter((_,i)=>i%2)),0x1e1f21,plastic,{only:1,crease:.5});
      if(close)lidOfPot(m,s);
      if(fine)sweep(m,[[.180,1.080,.250],[.155,1.040,.278],[.125,.980,.290],[.100,.930,.290]].map(f),.0048,0x141516,plastic,close?12:4,close?6:4)
    }
  });
  // Clamp in the middle, under the console.
  if(level)block(m,[0,.940,.290],[.130,.044,.050],-.52,0x1c1d1f,metal,fine?.010:0)
}
