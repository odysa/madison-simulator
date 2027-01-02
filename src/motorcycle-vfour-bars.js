// What the rider of the red four-cylinder motorcycle holds and looks back with:
// the upper yoke with its fork caps, two short bars below it, levers, switches,
// fluid cups, and the mirrors on the fairing. Both views share these parts.
// Level 0 is the cheapest, 2 is for a machine close by, 3 for the rider's eyes.
import {shell,loft,solid,block,both,rod,sweep,dial,flow,gripRadius,
  plastic,metal,rubber,steel,amber,shellPaint,mirror} from './motorcycle-shape.js';
import {vec,unit,plus} from './mesh.js';
import {TAU} from './geo.js';
import {vfour} from './motorcycle-vfour.js';
import {stem,fork,legs,gold,black,coal} from './motorcycle-vfour-front.js';

const {rake}=vfour.size,{grips,lever,bar}=vfour,[tall,slant]=[Math.cos(rake),Math.sin(rake)];
const cast=0x77797c,tube=0x9b9ea1,blue=0x2272b4,nut=0xc6c9cb;
// A point of the steering head: up the stem, sideways and ahead of it.
const head=(h,x,d)=>[x,.930+h*tall+d*slant,stem(.930)-h*slant+d*tall];
// Right half of the upper yoke, as [ahead, sideways]: two arms that run back to the stem.
const half=[[-.036,0],[-.034,.015],[-.025,.027],[-.004,.056],[.003,.080],[-.001,.097],[.006,.128],[.024,.145],[.046,.146],[.064,.133],[.071,.110],[.062,.086],[.051,.064],[.050,0]];
const yoke=[...half,...half.slice(1,-1).reverse().map(([d,x])=>[d,-x])].map(([d,x])=>[-d,x]);
// A thin convex piece on a surface. `place` takes a point of its outline and a
// height. `slim` draws the upper edge in toward the middle.
function pad(m,outline,place,h0,h1,color,id,slim=0,crease=.5){
  const n=outline.length,mid=outline.reduce((a,p)=>a.map((v,i)=>v+p[i]/n),[0,0]);
  const top=outline.map(p=>{const l=Math.hypot(p[0]-mid[0],p[1]-mid[1]);return p.map((v,i)=>v+(mid[i]-v)*slim/l)});
  shell(m,[...outline.map(p=>place(p,h0)),...top.map(p=>place(p,h1))],
    [...outline.map((_,i)=>[i,(i+1)%n,n+(i+1)%n,n+i]),outline.map((_,i)=>n+i)],color,id,{crease,about:place(mid,h0-.05)})
}
// A ring of dark holes round `at`.
const holes=(m,at,axis,r,size,n,h)=>{
  const up=unit(axis),z=[0,-up[2],up[1]];
  for(let i=0;i<n;i++){
    const a=(i+.5)*TAU/n,p=plus(plus(plus(at,[1,0,0],r*Math.cos(a)),z,r*Math.sin(a)),up,h);
    dial(m,p,axis,[[size,0],[0,0]],6,0x0c0d0f,plastic)
  }
};

// Around the bar, in millimetres of the grip's frame: up from it and back to
// the rider. The widest face looks up at the rider and carries the switches.
const pod=[[10,-21],[21,-11],[23,3],[4,26],[-13,25],[-23,10],[-21,-11],[-8,-21]];
// `levers` collects [first vertex, last, side] of each lever, for the seat view.
export function handlebars(m,level=2,levers){
  const n=[4,6,10,20][level],up=[0,tall,-slant],close=level>2,fine=level>1;
  // Turned edges that only the rider is close enough to see.
  const some=(rows,...keep)=>close?rows:keep.map(i=>rows[i]),plate=([d,x],h)=>head(.013+h,x,d);
  if(fine)solid(m,yoke,-.013,.013,0x1c1d20,metal,{bevel:.003,crease:.45,place:([h,x,d])=>head(h,x,-d)});
  else block(m,head(0,0,.014),[.270,.026,.076],-rake,0x1c1d20,metal);
  if(close){
    // Three pockets are milled into the yoke. Their cut edges shine.
    for(const o of [[[.044,-.043],[.044,.043],[.025,.027],[.025,-.027]],...[1,-1].map(s=>[[.042,.075],[.042,.050],[.011,.029],[.011,.041],[.031,.071]].map(([d,x])=>[d,s*x]))]){
      pad(m,o,plate,0,.0004,0x8d9093,steel,.0004);
      pad(m,o.map(([d,x])=>{const c=o.reduce((a,p)=>a.map((v,i)=>v+p[i]/o.length),[0,0]),l=Math.hypot(d-c[0],x-c[1]);return [d+(c[0]-d)*.0020/l,x+(c[1]-x)*.0020/l]}),plate,.0004,.0007,0x121315,metal,.0003)
    }
  }
  // The nut on the stem has a wide hole and a ring of small ones.
  if(fine)dial(m,head(.013,0,0),up,some([[.0215,0],[.0215,.0060],[.0200,.0078],[.0088,.0078],[.0080,.0030],[0,.0030]],0,1,3,5),close?24:10,nut,steel);
  if(close){
    dial(m,head(.013,0,0),up,[[.0079,.0034],[0,.0034]],14,0x0b0c0e,plastic);
    holes(m,head(.013,0,0),up,.0145,.0019,8,.0081);
    pad(m,[[-.0205,.0006],[-.0205,-.0006],[-.0085,-.0006],[-.0085,.0006]],plate,.0070,.0081,0x0c0d0f,plastic)
  }
  // Damper across the front of the yoke, gold at both ends of its black tube.
  if(level){
    const [y,z]=[.949,.4965],at=x=>[x,y,z];
    rod(m,at(-.069),at(.048),.0098,0x101113,shellPaint,close?16:fine?10:4);
    if(fine){
      for(const [a,b,r] of [[-.072,-.067,.0106],[.046,.051,.0106],[.051,.056,.0080]])rod(m,at(a),at(b),r,gold,steel,close?14:8);
      rod(m,at(-.094),at(.084),.0040,0xc4c7c9,steel,close?8:5);
      both(s=>block(m,[s*.086,y-.002,z-.006],[.012,.016,.022],-rake,coal,metal))
    }
  }
  both(s=>{
    const x=s*legs,cap=[x,.954,fork(.954)],on=(u,v,w)=>bar(-s,[u,v,w]),way=unit(vec(...grips.map(([p,q,r])=>[s*p,q,r])));
    // Fork cap: a bright ring with small holes, a blue nut with six sides, a bolt.
    if(level)dial(m,cap,up,some([[.0268,-.016],[.0268,.0030],[.0252,.0050],[.0166,.0050],[.0156,.0030],[0,.0030]],0,2,3,5),close?24:fine?12:n,nut,steel);
    if(fine)dial(m,cap,up,some([[.0156,.0030],[.0156,.0110],[.0138,.0130],[.0070,.0130]],0,2,3),close?6:6,blue,steel,.3);
    if(fine)dial(m,cap,up,some([[.0074,.0128],[.0074,.0180],[.0062,.0195],[.0032,.0195],[.0030,.0160],[0,.0160]],0,2,5),close?12:6,close?nut:blue,steel);
    if(close){
      dial(m,cap,up,[[.0030,.0164],[0,.0164]],6,0x0c0d0f,plastic);holes(m,cap,up,.0212,.0016,12,.0053);
      // The gold leg shows between the yoke and the bar's clamp, and below it.
      rod(m,[x,.800,fork(.800)],[x,.944,fork(.944)],.0255,gold,steel,20,.0255,false)
    }
    // Clamp round the leg, and an arm out to the bar. Low enough to pass below the dash at full lock.
    // Both ends of the short tubes sit inside clamps, switches or grips.
    rod(m,[x,.880,fork(.880)],[x,.898,fork(.898)],.030,cast,metal,close?12:n);
    rod(m,[x,.899,fork(.899)+.010],on(-176,0,0),.0150,cast,metal,close?10:fine?n:4,.0165,!close);
    rod(m,on(-190,0,0),on(-50,0,0),.0122,tube,steel,close?10:n,.0122,!close);
    const [a,b]=grips.map(([p,q,r])=>[s*p,q,r]);
    rod(m,a,b,gripRadius,0x1a1a1c,rubber,close?16:fine?14:n,gripRadius,!close);
    if(fine)dial(m,b,way,some([[.0172,-.002],[.0172,.0010],[.0150,.0026],[.0150,.0070],[.0168,.0088],[.0170,.0190],[.0120,.0225],[0,.0225]],1,5,6,7),close?10:n,0xb4b7b9,steel);
    else rod(m,b,plus(b,way,.0215),.0165,0xb4b7b9,steel,n);
    // Switches: a housing round the bar that runs into the grip with a round neck.
    const ring=(u,k=1)=>pod.filter((_,i)=>level||i%2).map(([v,w])=>on(u,v*k,w*k));
    loft(m,fine?[ring(-110,.86),ring(-106),ring(-68),ring(-63,.86)]:[ring(-108),ring(-64)],0x1b1c1e,plastic,{crease:.45});
    if(fine)rod(m,on(-66,0,0),on(-54,0,0),.0215,0x151618,plastic,close?12:n,.0190,!close);
    if(!level)return;
    // Lever with a ball end on its hinge, held by a clamp with two bolts.
    const from=m.tile.length,line=lever.map(([p,q,r])=>[s*p,q,r]),dark=0x26272a;
    sweep(m,line,t=>.0072-.0012*t,dark,metal,close?8:fine?6:4,fine?6:3);
    if(fine)m.oval(...line.at(-1),.0078,.0078,.0078,dark,close?8:6,close?5:3,metal);
    levers?.push([from,m.tile.length,s]);
    if(!fine)return block(m,on(-138,-8,-22),[.034,.024,.030],-.3,coal,metal);
    rod(m,on(-134,0,0),on(-115,0,0),.0195,coal,metal,close?10:n,.0195,!close);
    loft(m,[[-152,-134],[-150,-122]].map(([p,q],i)=>[[p,-1],[q,1],[q,-18],[p,-18]].map(([u,v])=>on(u,v,i?-12:-36))),coal,metal,{crease:.4});
    dial(m,on(-146.7,-1,-27.4),vfour.grip.above.map((v,i)=>i?v:s*v),some([[.0100,-.020],[.0100,.0020],[.0085,.0036],[0,.0036]],1,3),close?14:6,0x3a3c3f,metal);
    if(!close)return;
    for(const v of [9,-9])dial(m,on(-124.5,v,17),[...on(0,0,100)].map((c,i)=>c-on(0,0,0)[i]),[[.0044,-.004],[.0044,.0030],[0,.0030]],8,0x55585b,steel);
    // The pump lies ahead of the bar and points forward. Its hose starts at a red or silver bolt.
    rod(m,on(-150,-6,-30),on(-168,-4,-66),.0100,0x2b2c2f,metal,8);
    dial(m,on(-166,6,-60),vfour.grip.above.map((v,i)=>i?v:s*v),[[.0068,-.004],[.0068,.0030],[.0050,.0044],[0,.0044]],10,s<0?0x9f2320:0xa9acae,steel);
    // The face of the housing with the switches on it: along the bar and across.
    const [p,q]=[pod[2],pod[3]],l=Math.hypot(q[0]-p[0],q[1]-p[1]),out=[(q[1]-p[1])/l,-(q[0]-p[0])/l];
    const face=([u,t],h)=>on(u,p[0]+(q[0]-p[0])*t/l+out[0]*h,p[1]+(q[1]-p[1])*t/l+out[1]*h);
    const box=(u0,u1,t0,t1,c=2.5)=>[[u0+c,t0],[u1-c,t0],[u1,t0+c],[u1,t1-c],[u1-c,t1],[u0+c,t1],[u0,t1-c],[u0,t0+c]];
    const key=(o,h0,h1,color,id=plastic,slim=.8)=>pad(m,o,face,h0,h1,color,id,slim);
    if(s>0){
      // Left: two six-sided rockers with pale signs, dimmer and hazard above, signals below.
      const six=(u,t,r)=>Array.from({length:6},(_,i)=>[u+r*1.05*Math.cos(i*TAU/6),t+r*Math.sin(i*TAU/6)]);
      for(const [u,t] of [[-96,12],[-79,17]]){
        key(six(u,t,8.6),0,3.2,0x0d0e10,shellPaint,1.2);
        key(six(u,t,2.6),3.2,3.7,0x2b2d30,shellPaint,.3);
        for(const [a,b] of [[-5.2,0],[5.2,0]])key([[u+a-.8,t+b-.8],[u+a+.8,t+b-.8],[u+a+.8,t+b+.8],[u+a-.8,t+b+.8]],3.2,3.4,0xa7aaad,plastic,.1)
      }
      key(box(-103,-92,-3.5,1.5,1.2),-1,2.6,0xa3211d);key(box(-90,-76,-3.5,2,1.2),-1,2.4,0x8f9295);
      key(box(-92,-74,27,33,1.5),-3,2.6,0x101113,shellPaint)
    }else{
      // Right: the red switch that stops the engine over the starter, and the lever that finds neutral.
      key(box(-97,-79,6,21,3.5),0,4.2,0xa3211d,plastic,1.4);
      key(box(-92,-84,9.5,12,.8),4.2,4.5,0xd9dadb,plastic,.2);
      key(box(-97,-79,23,31,2),-1.5,2.2,0x131416,shellPaint);
      loft(m,[[-1,5],[9,8],[20,9]].map(([h,r],i)=>[[-r,-2],[r,-2],[r,2],[-r,2]].map(([u,t])=>face([-74+u*.55+i*2,-2+t-i*1.5],h))),0x101113,plastic,{crease:.4});
      key([[-76.5,-4],[-74.5,-4],[-74.5,-1],[-76.5,-1]],20,20.3,0xc9cbcd,plastic,.1)
    }
  });
  // Fluid cups with metal lids: the larger one on the right. At the stops of the
  // steering they just clear the display.
  const cup=(x,y,z,r,h)=>{
    const s=Math.sign(x),low=y-h/2,top=y+h/2-.020,axis=[0,1,-.05];
    dial(m,[x,low,z],axis,some([[r*.80,0],[r*.90,.004],[r*.90,top-low]],0,2),close?18:n,0x2a2219,shellPaint);
    if(fine)dial(m,[x,top,z],axis,some([[r*.90,0],[r,.0015],[r,.0170],[r*.93,.0200],[r*.55,.0200],[r*.52,.0190],[0,.0190]],0,2,3,6),close?20:n,0x2e2f32,metal);
    if(close){
      // Amber sight band below the cap, with a rolled lip and two recessed screws.
      const lid=[x,top,z];
      dial(m,[x,low,z],axis,[[r*.916,.006],[r*.916,top-low-.006]],18,0x87572a,shellPaint);
      dial(m,lid,axis,[[r,.012],[r+.0008,.013],[r+.0008,.015]],20,0x56595d,metal);
      for(const side of [-1,1]){
        const screw=[x+side*r*.73,top+.020,z-.001];
        dial(m,screw,axis,[[.0028,0],[.0023,.0012],[0,.0012]],8,0x989b9e,steel);
        dial(m,screw,axis,[[.00135,.0014],[0,.0014]],6,0x101113,plastic)
      }
    }
    if(fine)rod(m,[x+s*.010,low+.006,z],[x+s*.034,.908,z+.010],.0055,cast,steel,6)
  };
  cup(-.152,.979,.480,.0225,.053);if(level)cup(.147,.982,.484,.0165,.046);
  if(!fine)return;
  const hose=(path,r,steps=7)=>sweep(m,path,r,0x141516,plastic,close?steps:5,close?5:4);
  both(s=>{
    hose([bar(-s,[-166,8,-60]),[s*.150,.915,.565],[s*.105,.900,.572],[s*.066,.860,.535],[s*.060,.800,.510]],.0040);
    if(close)hose([bar(-s,[-100,-20,-8]),[s*.170,.880,.470],[s*.100,.880,.438],[s*.050,.830,.455]],.0034,6)
  })
}

// ---- Mirrors on the fairing: a flat twisted arm and a pointed leaf.
const leaf=[[.247,1.012],[.256,1.041],[.275,1.064],[.307,1.085],[.350,1.097],[.377,1.099],[.395,1.090],[.409,1.072],[.402,1.045],[.382,1.027],[.361,1.019],[.318,1.011],[.275,1.004],[.253,1.001]];
const sight=[[.284,1.021],[.292,1.050],[.318,1.074],[.352,1.086],[.380,1.087],[.397,1.069],[.390,1.045],[.372,1.032],[.330,1.022]];
export function mirrors(m,level=2){
  const close=level>2,round=ring=>close?flow([...ring,ring[0]],2).slice(0,-1):ring;
  // The glass is flat, turned a little toward the rider.
  const glass=round(sight),[u0,u1,v0,v1]=[0,1].flatMap(k=>[Math.min,Math.max].map(f=>f(...glass.map(p=>p[k]))));
  const rim=round(leaf.filter((_,i)=>level>1||i%2===0)),fit=k=>k>.40?.553+(.40-k)*.4:.553+(.40-k)*.42;
  both(s=>{
    // It comes out from below the ear of the fairing and passes it on the outside.
    const arm=[[.196,.902,.588,.011,.009],[.228,.914,.592,.015,.009],[.248,.938,.597,.017,.008],[.258,.975,.600,.015,.008],[.266,1.022,.600,.012,.010]].filter((_,i)=>level>1||i%(level?2:4)===0);
    loft(m,arm.map(([x,y,z,w,t],i)=>{
      const [a,b]=[arm[Math.max(0,i-1)],arm[Math.min(arm.length-1,i+1)]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[1]-a[1])/l,v=(a[0]-b[0])/l;
      return [[t,0],[t*.6,w],[-t*.6,w],[-t,0],[-t*.6,-w],[t*.6,-w]].map(([o,d])=>[s*(x+u*o),y+v*o,z+d])
    }),0x17181a,plastic,{crease:.9});
    const mid=[.335,1.052],ring=(k,d,push=0)=>rim.map(([x,y])=>[s*(mid[0]+(x-mid[0])*k),mid[1]+(y-mid[1])*k,fit(x)+d-push*Math.max(0,x-.34)]);
    loft(m,[...(level>1?[ring(.96,.001)]:[]),ring(1,.006),...(level?[ring(.97,.024)]:[]),...(level===2?[ring(.80,.044,.10)]:[]),...(level>2?[]:[ring(level?.48:.7,.058,.16)])],0x1b1c1f,plastic,{crease:level>1?.8:.6});
    // The rider sees neither the front of the shell nor the clear signal in it.
    if(level===2)shell(m,ring(.45,.0590,.16),[rim.map((_,i)=>i)],0x2a2b2e,amber,{about:[s*.335,1.05,.50]});
    if(close){
      // A bevel around the glass, leaving its outline and reflected image intact.
      const lip=(k,d)=>glass.map(([x,y])=>{
        const u=.343+(x-.343)*k;
        return [s*u,1.054+(y-1.054)*k,fit(u)-d]
      });
      const n=glass.length,strip=glass.map((_,i)=>[i,(i+1)%n,n+(i+1)%n,n+i]);
      const edge=(a,b,color,id)=>shell(m,[...a,...b],strip,color,id,{about:[s*.343,1.054,.80]});
      edge(lip(1,.0006),lip(1.04,.0025),0x111214,plastic);
      edge(lip(1.04,.0025),lip(1.08,-.0008),0x505357,metal);
      // Folding pivot in the heel of the mirror.
      const at=[s*.266,1.022,fit(.266)],axis=[-s*.38,0,-.92];
      dial(m,at,axis,[[.012,-.003],[.011,.002],[.008,.004],[0,.004]],12,0x393b40,metal);
      dial(m,at,axis,[[.005,.0042],[0,.0042]],6,0x101113,plastic)
    }
    // u runs from left to right and v from bottom to top, as the rider sees either glass.
    const u=x=>(u1-x)/(u1-u0);
    shell(m,glass.map(([x,y])=>[s*x,y,fit(x)-.0006]),[glass.map((_,i)=>i)],0xb9c6cf,mirror,{about:[s*.335,1.05,.80],
      uv:q=>[s>0?u(q[0]):1-u(-q[0]),(q[1]-v0)/(v1-v0)]})
  })
}
