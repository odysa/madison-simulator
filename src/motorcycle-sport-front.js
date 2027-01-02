// Parts of the lime motorcycle's front end that both views share: the one from
// outside (motorcycle-sport-body.js) and the one from the seat. Each function draws into a Shape. Level 0 is the cheapest, 2 is for a machine
// close by and 3 for the parts right under the rider's eyes.
import {trimBand,shell,net,whole,loft,solid,block,both,rod,sweep,dial,gripRadius,
  plastic,metal,rubber,steel,shellPaint,mirror,clear,visor,black,bright} from './motorcycle-shape.js';
import {vec,unit,cross,plus} from './mesh.js';
import {TAU} from './geo.js';
import {sport} from './motorcycle-sport.js';

export {panels,nose,tank,flank} from './motorcycle-sport-cowl.js';
const {size,stem,grips}=sport;
// The fork sits 34 mm ahead of the line about which it turns.
export const fork=y=>stem(y)+.0345;
// The clear screen, right half: a tall arch whose lower corners stand out like
// ears over the legs beside the clocks.
const arch=[
  [[0,1.140,.497],[.050,1.130,.494],[.106,1.104,.487],[.158,1.080,.477]],
  [[0,1.104,.533],[.052,1.094,.529],[.102,1.070,.520],[.135,1.047,.519]],
  [[0,1.048,.592],[.058,1.039,.584],[.110,1.010,.566],[.1475,.989,.563]],
  [[0,.985,.660],[.062,.978,.650],[.118,.955,.622],[.1550,.949,.587]],
  [[0,.936,.735],[.066,.931,.725],[.128,.915,.690],[.1835,.910,.580]]];
export function screen(m,level=2){
  const fine=level>1,[a,b]=fine?[3,2]:[1,1],rows=whole(fine?arch:arch.filter((_,i)=>i!==1));
  const [points,faces]=net(rows,a,b),n=6*a+1,long=(rows.length-1)*b,look={crease:1.4,about:[0,.95,.4]};
  // u and v follow the panel, so the shader can draw its polished edge.
  shell(m,points,faces,0xdfe8ec,clear,{...look,uv:(p,i)=>[(i%n)/(n-1),Math.floor(i/n)/long]});
  if(!fine)return;
  // The sheet is 3 mm thick, seen along its free edge. v below 0 tells the shader.
  const edge=[...Array.from({length:long},(_,i)=>(long-i)*n),...Array.from({length:n},(_,i)=>i),...Array.from({length:long},(_,i)=>(i+2)*n-1)];
  const rim=edge.map(i=>points[i]),deep=rim.map(([x,y,z])=>[x*.985,y-.0024,z+.0024]),k=rim.length;
  shell(m,[...rim,...deep],rim.slice(1).map((_,i)=>[i,i+1,i+1+k,i+k]),0xdfe8ec,clear,{crease:.9,about:[0,1,.62],uv:(_,i)=>[.5,i<k?-.1:-.2]})
}

// The upper yoke that holds both fork legs, as [ahead of the stem, sideways].
const half=[[-.036,0],[-.034,.020],[-.024,.036],[-.008,.053],[-.001,.074],[-.0002,.0930],[.0006,.1100],[.0072,.1247],[.0205,.1343],[.0374,.1370],[.0575,.1254],[.0655,.1035],[.0575,.0816],[.046,.060],[.040,.030],[.038,0]];
const yoke=[...half,...half.slice(1,-1).reverse().map(([d,x])=>[d,-x])].map(([d,x])=>[-d,x]);
const [tall,slant]=[Math.cos(size.rake),Math.sin(size.rake)];
// A point of the steering head: up the stem, sideways and ahead of it.
const head=(h,x,d)=>[x,.940+h*tall+d*slant,stem(.940)-h*slant+d*tall];
// A point beside a tube: outward along it, up from it and back toward the
// rider. The bar bends a little under the switches, so it has two of them.
const beside=(at,out)=>{
  const over=unit(plus([0,1,0],out,-out[1])),aft=cross(over,out);
  return (s,u,v=0,w=0)=>at.map((c,i)=>(c+out[i]*u+over[i]*v+aft[i]*w)*(i?1:s))
};
const [near,far]=grips,out=unit(vec(near,far)),onGrip=beside(near,out);
const bent=[.2239,.9969,.3193],inward=unit(vec([.096,1.006,.385],bent)),onBar=beside(bent,inward);
// The switch housing in cross-section, as [up, back], from its front top edge round to the front.
const pod=[[.032,-.016],[.033,.006],[.014,.030],[-.018,.034],[-.040,.024],[-.043,-.004],[-.028,-.024],[.012,-.027]];
// A key on the housing. It lies between two points [up, back] of a face and
// from u0 to u1 along the bar, h high, with its top drawn in by `slim`.
function key(m,s,[u0,u1],[a,b],h,color,id=plastic,{slim=.0012,cut=.0022,from=0}={}){
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]),t=[(b[0]-a[0])/l,(b[1]-a[1])/l],n=[-t[1],t[0]],sign=n[0]*(a[0]+b[0])+n[1]*(a[1]+b[1])<0?-1:1;
  const ring=(i,d)=>{
    const p=u0+i,q=u1-i,e=i,f=l-i,c=cut;
    return (c?[[p+c,e],[q-c,e],[q,e+c],[q,f-c],[q-c,f],[p+c,f],[p,f-c],[p,e+c]]:[[p,e],[q,e],[q,f],[p,f]]).map(([u,k])=>onBar(s,u,a[0]+t[0]*k+sign*n[0]*d,a[1]+t[1]*k+sign*n[1]*d))
  };
  const rings=[ring(0,from-.001),ring(0,from+h-Math.min(h,slim)),ring(slim,from+h)],k=rings[0].length;
  shell(m,rings.flat(),[...[0,1].flatMap(j=>rings[0].map((_,i)=>{const o=(i+1)%k;return [j*k+i,j*k+o,(j+1)*k+o,(j+1)*k+i]})),rings[2].map((_,i)=>2*k+i)],color,id,
    {crease:.5,about:onBar(s,(u0+u1)/2,0,0)})
}

// `levers` collects [first vertex, last, side] of each lever, for the seat view.
export function handlebars(m,level=2,levers){
  const n=[4,6,10,18][level],up=[0,tall,-slant],close=level>2,fine=level>1;
  // Turned edges that only the rider is close enough to see.
  const some=(rows,...keep)=>close?rows:keep.map(i=>rows[i]);
  if(fine)solid(m,yoke,-.012,.012,0x252424,metal,{bevel:.003,crease:.45,place:([h,x,d])=>head(h,x,-d)});
  else block(m,head(0,0,.014),[.250,.024,.074],-.42,0x2c2b2b,metal);
  // The bright steering nut on a black washer.
  if(close)dial(m,head(.012,0,0),up,[[.0216,0],[.0216,.0022],[.0204,.0032],[.0160,.0032]],24,0x151618,metal);
  if(level)dial(m,head(.012,0,0),up,some([[.0186,.003],[.0186,.0062],[.0172,.0078],[.0076,.0078],[.0066,.0060]],1,2,4),close?24:n,bright,steel);
  if(fine)dial(m,head(.012,0,0),up,[[.0067,.0060],[.0045,.0072],[0,.0072]].slice(close?0:1),close?12:6,0x111214,plastic);
  both(s=>{
    const away=out.map((v,i)=>i?v:s*v),into=inward.map((v,i)=>i?-v:-s*v);
    // A black cap on each fork leg.
    if(level)dial(m,head(.012,s*.1035,.0345),up,some([[.0190,0],[.0190,.0045],[.0172,.0062],[.0100,.0062],[.0088,.0036],[0,.0036]],0,2,5),fine?n:5,0x1b1c1e,metal);
    // The riser: a cast arm on the yoke that carries the clamp of the bar.
    if(level){
      const top=[[-.140,-.002,.012],[-.102,-.002,.012],[-.102,-.004,-.012],[-.140,-.004,-.012]].map(p=>onBar(s,...p));
      const foot=(h,k=0)=>[[.024+k,-.024+k],[.090-k,-.012+k],[.090-k,.015],[.030+k,.018]].map(([x,d])=>head(h,s*x,d));
      loft(m,[foot(.008),...(fine?[foot(.024),foot(.028,.004)]:[]),top],0x282727,plastic,{caps:false,crease:.3})
    }
    rod(m,onBar(s,-.144),onBar(s,-.090),.0168,0x252424,metal,n,.0168,!close);
    // The end of the tube is turned bright.
    if(close)dial(m,onBar(s,-.144),into,[[.0168,-.0035],[.0171,-.0030],[.0171,0],[.0150,.0018],[.0120,.0018],[0,.0010]],n,0xd2d5d6,steel);
    if(level)rod(m,onBar(s,-.092),onBar(s,-.062),fine?.0195:.014,0x17181a,shellPaint,n,fine?.0195:.014,fine);
    else rod(m,onBar(s,-.092),onGrip(s,.001),.012,0x17181a,metal,3,.012,false);
    // The switch housing runs into the grip with a round neck.
    const cross=close?pod.flatMap((p,i)=>[pod[(i+7)%8],pod[(i+1)%8]].map(q=>p.map((v,j)=>v+(q[j]-v)*.0035/Math.hypot(q[0]-p[0],q[1]-p[1])))):level?pod:pod.filter((_,i)=>i%2),slab=(u,k=1,on=onBar)=>cross.map(([v,w])=>on(s,u,v*k-.004*(1-k),w*k));
    loft(m,fine?[slab(-.068,.90),slab(-.065),slab(-.0125,1,onGrip),slab(-.0080,.90,onGrip)]:[slab(-.068),slab(-.0080,1,onGrip)],0x272626,plastic,{crease:.45});
    const [a,b]=[near,far].map(([p,q,r])=>[s*p,q,r]);
    if(fine)rod(m,onGrip(s,-.0095),onGrip(s,.0075),.0245,0x232222,plastic,n,.0200);
    rod(m,a,b,gripRadius,0x232222,rubber,fine?n+(close?2:0):n,gripRadius,!close);
    // The metal end weight, with a neck where the grip ends.
    if(fine)dial(m,b,away,some([[.0188,-.004],[.0188,.0010],[.0158,.0030],[.0148,.0110],[.0168,.0135],[.0176,.0170],[.0176,.0285],[.0150,.0365],[.0070,.0365],[.0060,.034],[0,.034]],1,3,5,6,7,10),n,0x232222,metal,1);
    else rod(m,b,[s*.366,.964,.240],.0170,0x232222,metal,n);
    if(!level)return;
    // Lever with a ball end, and its perch.
    block(m,[s*.178,1.008,.370],[.040,.028,.044],-.2,0x1f1e1e,metal,fine?.005:0);
    const first=m.tile.length;
    sweep(m,sport.lever.map(([x,...p])=>[s*x,...p]),t=>.0072-.0012*t,bright,metal,fine?9:4,close?10:fine?7:3);
    if(close)rod(m,[s*.324,.9757,.3483],[s*.336,.9738,.3454],.0060,bright,metal,8,.0060,false);
    if(fine)m.oval(s*(close?.338:.332),close?.9735:.9745,close?.3450:.3465,.0092,.0092,.0092,bright,close?14:8,close?9:5,metal);
    levers?.push([first,m.tile.length,s]);
    if(!fine)return;
    dial(m,[s*.189,s>0?1.0205:1.0145,.383],[0,1,-.25],some([[.0112,-.004],[.0112,.0040],[.0098,.0056],[0,.0056]],1,3),close?16:8,bright,metal);
    // The bolt of the bar's clamp.
    if(close)dial(m,onBar(s,-.0775,.0115,.0150),[0,.60,-.80],[[.0050,-.002],[.0050,.0035],[.0030,.0035],[.0028,.001],[0,.001]],10,0x232426,metal)
  });
  // Brake fluid in a box ahead of the right switches.
  const lid=(v,i)=>[[-.045,-.012],[-.033,-.024],[.034,-.024],[.046,-.010],[.046,.014],[.036,.024],[-.036,.024],[-.045,.014]].filter((_,j)=>level||j%2)
    .map(([u,w])=>onBar(-1,-.103+u*(1-i/.046),v,-.017+w*(1-i/.024)));
  loft(m,fine?[lid(.016,.005),lid(.034,.0015),lid(.0345,0),lid(.044,0),lid(.048,.004)]:level?[lid(.016,.003),lid(.046,0)]:[lid(.016,0),lid(.046,0)],0x201f1f,plastic,{crease:.4});
  if(!fine)return;
  if(close){
    // Raised reservoir cover with a silver bevel and two socket screws.
    loft(m,[lid(.0478,.007),lid(.0496,.009)],0x3d3f42,metal,{crease:.4});
    trimBand(m,lid(.0497,.009),lid(.0481,.006),onBar(-1,-.103,0,-.017),0x828487,steel);
    const normal=vec(onBar(-1,0,0),onBar(-1,0,1));
    both(s=>{
      const at=onBar(-1,-.103+s*.026,.0496,-.017);
      dial(m,at,normal,[[.0045,0],[.0038,.0015],[0,.0015]],10,0xb4b6b7,steel);
      dial(m,at,normal,[[.002,.0017],[0,.0017]],6,0x17181a,plastic)
    })
  }
  const [slope,rear,low]=[[pod[1],pod[2]],[pod[2],pod[3]],[pod[3],pod[4]]],on=([a,b],p,q)=>[p,q].map(t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
  key(m,-1,[-.046,-.029],on(slope,.30,1.02),.005,0x94201c,plastic,{cut:close?.0022:0});
  const hose=(path,r)=>sweep(m,path,r,0x141516,plastic,close?12:6,close?6:4);
  hose([[.163,1.004,.392],[.128,1.002,.412],[.090,.980,.432],[.070,.900,.440]],.0042);
  hose([onBar(-1,-.110,.016,-.034),[-.085,.985,.440],[-.070,.920,.445],[-.075,.840,.430]],.0045);
  if(!close)return;
  // Left: dimmer, menu rocker on a raised pad, signals, horn and hazard. Right: the starter.
  key(m,1,[-.027,-.011],on(slope,.30,1.0),.0035,0x101113,shellPaint);
  key(m,1,[-.0615,-.031],on(slope,.02,1.0),.0040,0x2a2929,plastic,{slim:.002});
  key(m,1,[-.054,-.0385],on(slope,.12,.94),.0022,0x74777b,plastic,{from:.004});
  key(m,1,[-.0508,-.0417],on(slope,.40,.66),.0022,0x0f1012,shellPaint,{from:.0058});
  key(m,1,[-.050,-.016],on(rear,.28,.62),.0004,0x0b0b0c,plastic,{slim:.0001});
  key(m,1,[-.038,-.028],on(rear,.20,.70),.0055,0x18191b,shellPaint);
  key(m,1,[-.026,-.008],on(low,-.12,.50),.0045,0x101113,shellPaint);
  key(m,1,[-.060,-.047],on(low,-.12,.45),.0040,0x101113,shellPaint);
  key(m,1,[-.0567,-.0503],on(low,.04,.26),.0008,0xc3261f,plastic,{cut:0,slim:.0004,from:.004});
  key(m,-1,[-.032,-.012],on(low,-.12,.42),.0040,0x101113,shellPaint);
  key(m,-1,[-.0253,-.0187],on(low,.02,.26),.0006,0x9a9da0,plastic,{slim:.0003,from:.004});
  // The clutch cable's adjuster and the wiring down to the steering head.
  rod(m,[.147,1.005,.402],[.133,1.003,.410],.0078,0x202122,metal,12);
  both(s=>hose([onBar(s,-.045,-.040,-.006),[s*.150,.955,.345],[s*.118,.922,.345],[s*.080,.880,.365]],.0036))
}

// The rider's left mirror as the rider sees it: outward and up from the middle
// of the glass, and how far each corner is rounded. A flat top, a blunt point
// at the arm and a low point halfway back out.
const kite=[[.081,.0515,.009],[.001,.0514,.009],[-.0850,-.0010,.015],[-.0800,-.0300,.015],[.023,-.046,.009],[.062,-.030,.010]];
export const mirrorAt=[.385,1.071,.585];
// It looks 19 degrees inward and 13 up. Offsets: outward, up and away from the rider.
const [cy,sy,cp,sp]=[19,13].flatMap(a=>[Math.cos(a*TAU/360),Math.sin(a*TAU/360)]);
const onMirror=(s,a,b,d)=>[s*(mirrorAt[0]+a*cy+b*sy*sp+d*sy*cp),mirrorAt[1]+b*cp-d*sp,mirrorAt[2]-a*sy+b*cy*sp+d*cy*cp];
// The outline drawn in by i, with k points on every corner.
function rim(i,k){
  const n=kite.length,edge=(p,q)=>{const a=q[0]-p[0],b=q[1]-p[1],l=Math.hypot(a,b);return [-b/l,a/l]};
  const ring=kite.map((p,j)=>{
    const a=edge(kite[(j+n-1)%n],p),b=edge(p,kite[(j+1)%n]),f=i/(1+a[0]*b[0]+a[1]*b[1]);
    return [p[0]+(a[0]+b[0])*f,p[1]+(a[1]+b[1])*f,p[2]+i*.7]
  });
  return ring.flatMap((p,j)=>{
    const to=q=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]);return [0,1].map(e=>p[e]+(q[e]-p[e])*Math.min(p[2]/l,.46))};
    const a=to(ring[(j+n-1)%n]),b=to(ring[(j+1)%n]);
    return Array.from({length:k},(_,h)=>{const t=k>1?h/(k-1):.5;return [0,1].map(e=>a[e]*(1-t)*(1-t)+2*p[e]*t*(1-t)+b[e]*t*t)})
  })
}
// Both mirrors stand on the fairing beside the screen, so they stay with the
// machine when the bars turn.
export function mirrors(m,level=2){
  const k=[1,1,2,4][level],fine=level>1;
  both(s=>{
    const at=([a,b],d)=>onMirror(s,a,b,d),behind=onMirror(s,0,0,.02),n=6*k;
    // An even bezel, then a shell of flat faces. Its ridge runs from the arm to the outer tip.
    const rings=(fine?[[.0050,.0014],[.0038,0],...(level>2?[[.0012,0]]:[]),[0,.0016],[0,.0085]]:[[.0050,0],[0,.0060]]).map(([i,d])=>rim(i,k).map(p=>at(p,d)));
    const points=[...rings.flat(),at([.034,.006],.052),at([-.066,-.020],.040)],last=(rings.length-1)*n,faces=[];
    for(let j=0;j<last;j+=n)for(let i=0;i<n;i++){const o=(i+1)%n;faces.push([j+i,j+o,j+n+o,j+n+i])}
    const apex=i=>last+n+(i>=2*k&&i<4*k?1:0);
    for(let i=0;i<n;i++){const o=(i+1)%n,[a,b]=[apex(i),apex(o)];faces.push([last+i,last+o,b]);if(a!==b)faces.push([last+i,b,a])}
    shell(m,points,faces,0x302f2f,plastic,{crease:.38,about:behind});
    if(level>2){
      const ridge=rim(.0026,k).map(p=>at(p,-.001));
      trimBand(m,rings[1],ridge,behind,0x17191b,plastic);
      trimBand(m,ridge,rings[2],behind,0x67696b,metal)
    }
    // u runs from left to right and v from bottom to top, as the rider sees either glass.
    const glass=rim(.0050,k),[left,right,base,top]=[0,1].flatMap(e=>[Math.min,Math.max].map(f=>f(...glass.map(p=>p[e]))));
    shell(m,glass.map(p=>at(p,fine?.0014:0)),[glass.map((_,i)=>i)],0xb9c6cf,mirror,{about:behind,
      uv:(_,i)=>[s>0?(right-glass[i][0])/(right-left):(glass[i][0]-left)/(right-left),(glass[i][1]-base)/(top-base)]});
    // The straight arm: flat, thickest near its foot, and flared where it runs into the shell.
    const [a,b]=[[.1712,.947,.630],[.292,1.0252,.636]],way=unit(vec(a,b)),rise=[-way[1],way[0],0],sides=[3,4,8,10][level];
    const cut=(t,h,d)=>Array.from({length:sides},(_,i)=>{const e=TAU*(i+.5)/sides,p=plus(plus(a,vec(a,b),t),rise,h*Math.cos(e));return [s*p[0],p[1],p[2]+d*Math.sin(e)]});
    // Its end lies inside the shell.
    const tip=cut(1.40,.0050,.0050).map(([x,y,z])=>[x,y-.004,z-.020]);
    loft(m,fine?[cut(-.02,.0062,.0095),cut(.10,.0076,.0120),cut(.27,.0088,.0122),cut(.66,.0079,.0096),cut(.93,.0066,.0074),cut(1.06,.0088,.0088),cut(1.14,.0140,.0125),cut(1.24,.0118,.0115),tip]:[...(level?[]:[cut(0,.0095,.0095).map(([x,y,z])=>[x,y-.060,z-.030])]),cut(0,.0095,.0110),tip],
      0x2a2929,metal,{caps:false,crease:1.3});
    if(!level)return;
    // Its foot is a short round boss in two parts, leaning forward with the fairing it stands in.
    dial(m,[s*.165,.957,.630],[0,.81,.58],level>2?[[.0090,-.050],[.0090,-.0318],[.0118,-.0318],[.0130,-.0306],[.0130,-.0168],[.0118,-.0156],[.0118,-.0142],[.0130,-.0130],[.0130,-.0016],[.0114,0],[0,0]]:fine?[[.0105,-.050],[.0130,-.0168],[.0118,-.0149],[.0130,-.0130],[.0130,0],[0,0]]:[[.0130,-.050],[.0130,0],[0,0]],level>2?16:fine?8:4,0x1f1e1e,plastic);
    if(!fine)return;
    // A lug ahead of it, bolted down through the edge of the screen.
    rod(m,[s*.163,.922,.608],[s*.147,.914,.655],.0085,0x1f1e1e,plastic,6,.0075,false);
    dial(m,[s*.147,.923,.655],[0,.86,.51],[[.0090,-.016],[.0090,0],[.0050,.0004],[.0044,-.003],[0,-.003]],8,0x1f1e1e,plastic)
  })
}
// The display faces the rider from the bottom of a deep cowl: its centre, its
// upward direction and half its size.
export const display={at:[0,.974,.535],up:[0,.783,.623],w:.078,h:.045};
// Right halves of the outlines round the display, from the top to the bottom.
const frame=[[.066,.054],[.087,.038],[.087,-.030],[.081,-.043],[.070,-.054],[.034,-.054]],opening=[[.064,.0445],[.0775,.033],[.0775,-.025],[.0715,-.0325],[.044,-.0325],[.034,-.0445]];
export function clocks(m,level=2){
  const {at:[,y,z],up:[,c,k],w,h}=display,on=(x,v,d=0)=>[x,y+c*v+k*d,z+k*v-c*d],fine=level>1;
  if(!level)return block(m,on(0,0,-.019),[2*w+.028,2*h+.026,.030],Math.atan2(k,c),0x17181a,plastic);
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]],round=half=>[...half,...[...half].reverse().map(([x,...r])=>[-x,...r])],back=on(0,0,-.10);
  const ring=(half,d)=>round(half).map(([x,v,e=d])=>on(x,v,e));
  // Bands between closed outlines of equally many points.
  const bands=(rings,color,id,crease,way,tone)=>{
    const n=rings[0].length;
    shell(m,rings.flat(),rings.slice(1).flatMap((_,j)=>rings[0].map((_,i)=>{const o=(i+1)%n,q=[j*n+i,j*n+o,j*n+n+o,j*n+n+i];return way?q:q.reverse()})),color,id,{crease,tone})
  };
  shell(m,corners.map(([a,b])=>on(a*w,b*h,-.0008)),[[0,1,2,3]],0x9fc4d4,visor,{about:back,uv:(p,i)=>[.5-corners[i][0]/2,.5+corners[i][1]/2]});
  // The eight-sided frame, with a button in each lower corner.
  bands([ring(frame,-.028),ring(frame,.0035),...(fine?[ring(frame.map(([x,v])=>[x*.985,v*.975]),.0050)]:[]),ring(opening,fine?.0050:.0035),...(level>2?[ring(opening,-.0008)]:[])],0x302f2f,plastic,.4,true);
  if(level>2){
    const lip=frame.map(([x,v])=>[x*.985,v*.975]);
    trimBand(m,ring(lip,.0051),ring(frame,.0036),back,0x848687,steel)
  }
  if(level>2)both(s=>{
    const p=[[.0765,-.0365],[.0475,-.0365],[.0395,-.0500],[.0680,-.0500]],mid=[.058,-.043],at=(q,d)=>q.map(([x,v])=>on(s*x,v,d)),slim=p.map(q=>q.map((v,i)=>v+(mid[i]-v)*.10));
    shell(m,[...at(p,.0048),...at(p,.0066),...at(slim,.0074)],[...[0,4].flatMap(j=>[0,1,2,3].map(i=>[j+i,j+(i+1)%4,j+4+(i+1)%4,j+4+i])),[8,9,10,11]],0x272626,plastic,{crease:.4,about:on(s*.058,-.043,-.05)})
  });
  // The cowl is an open bowl round the display: its outside down to the nose,
  // the lip, and two steps inside. From the seat its outside cannot be seen.
  const lip=[[0,1.0618,.555],[.036,1.0605,.555],[.078,1.0450,.558],[.115,1.0145,.562],[.122,.973,.547],[.101,.938,.522],[.072,.918,.500],[0,.918,.500]];
  const inner=lip.map(([x,y,z])=>[x*.97,y-.0035,z-.0010]),low=[[0,.945,.690],[.050,.940,.685],[.092,.928,.665],[.135,.925,.620],[.150,.910,.580],[.115,.885,.545],[.066,.875,.505],[0,.875,.505]];
  const skirt=[[0,1.036,.585],[.043,1.031,.584],[.079,1.012,.582],[.117,.985,.576],[.127,.950,.557],[.106,.912,.532],[.074,.892,.505],[0,.892,.505]];
  const step=[[0,.070,.014],[.047,.069,.012],[.071,.061,.006],[.100,.041,-.006],[.104,.002,-.014],[.094,-.038,-.018],[.071,-.063,-.014],[0,-.063,-.012]];
  const floor=[[0,.050,-.010],[.044,.050,-.010],[.062,.049,-.011],[.083,.036,-.016],[.083,-.028,-.026],[.077,-.041,-.028],[.067,-.050,-.026],[0,-.050,-.022]];
  const loop=half=>[...half,...half.slice(1,-1).reverse().map(([x,...r])=>[-x,...r])],flat=half=>loop(half).map(p=>on(...p));
  // The step is a post with a flat face round three sides of the display. It
  // catches the light, as the lip does. Under the hood and behind it is dark.
  const post=[[0,.066,.010],[.047,.065,.008],[.067,.056,.005],[.091,.035,-.007],[.094,.002,-.015],[.085,-.033,-.019],[.064,-.056,-.015],[0,-.055,-.013]];
  const rows=[level<3&&[loop(low)],level===2&&[loop(skirt)],[loop(lip),1.7],fine&&[loop(inner),.9],[flat(step),.55,.55,.8,1.75],level>2&&[flat(post),.5,.5,.8,1.75],fine&&[flat(floor),.5]].filter(Boolean);
  // Each row's light from the top down, the last number for all that follow.
  const light=(_,i)=>{const [,...t]=rows[Math.floor(i/14)],k=i%14;return t[Math.min(k<8?k:14-k,t.length-1)]??1};
  bands(rows.map(r=>r[0]),0x242323,plastic,.42,true,light)
}
