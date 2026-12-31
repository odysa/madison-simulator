// What only the rider sees of the white sport motorcycle, up close: the keys
// on both switch housings, the key in its lock, hoses and wiring.
import {shell,loft,block,both,rod,sweep,dial,plastic,metal,steel,shellPaint} from './motorcycle-shape.js';
import {vec,unit,cross,plus} from './mesh.js';
import {racer} from './motorcycle-racer.js';
import {fairing,tank,pair,matte,coal} from './motorcycle-racer-fairing.js';
import {handlebars,mirrors,clocks,plate,screen as pane} from './motorcycle-racer-front.js';

// A point beside a grip: u outward along it from its inner end, v up from it
// and w back toward the rider.
const [near,far]=racer.grips,out=unit(vec(near,far)),over=unit(plus([0,1,0],out,-out[1])),aft=cross(over,out);
const beside=(s,u,v=0,w=0)=>near.map((c,i)=>(c+out[i]*u+over[i]*v+aft[i]*w)*(i?1:s));
// Both housings in cross-section as [up, back]: top, the broad face that looks
// at the rider, and the narrow one below it.
const pod=[[.030,-.022],[.031,.002],[.004,.0325],[-.020,.0330],[-.036,.019],[-.037,-.010],[-.020,-.025],[.012,-.027]];
const [top,front,low]=[[0,1],[1,2],[3,4]].map(([a,b])=>[pod[a],pod[b]]);
// A key on one of these faces: from u0 to u1 along the bar, from a to b of the
// way down the face, h high and drawn in by `slim` at its top.
function key(m,s,[u0,u1],[p,q],[a,b],h,color,{id=plastic,slim=.0014,cut=.0022,from=0}={}){
  const at=t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],[e,f]=[at(a),at(b)],l=Math.hypot(f[0]-e[0],f[1]-e[1]),t=[(f[0]-e[0])/l,(f[1]-e[1])/l],n=[-t[1],t[0]],g=n[0]*(e[0]+f[0])+n[1]*(e[1]+f[1])<0?-1:1;
  const ring=(i,d)=>[[u0+i+cut,i],[u1-i-cut,i],[u1-i,i+cut],[u1-i,l-i-cut],[u1-i-cut,l-i],[u0+i+cut,l-i],[u0+i,l-i-cut],[u0+i,i+cut]].map(([u,k])=>beside(s,u,e[0]+t[0]*k+g*n[0]*d,e[1]+t[1]*k+g*n[1]*d));
  const rings=[ring(0,from-.001),ring(0,from+h*.6),ring(slim,from+h)];
  shell(m,rings.flat(),[...[0,1].flatMap(j=>rings[0].map((_,i)=>{const o=(i+1)%8;return [j*8+i,j*8+o,j*8+o+8,j*8+i+8]})),rings[2].map((_,i)=>16+i)],color,id,{crease:.5,about:beside(s,(u0+u1)/2)})
}
const black=0x1d1e20,cap=0x111214,red=0xb3231e,print=0x9b9ea2;

function switches(m){
  both(s=>{
    const body=(u,k=1)=>pod.map(([v,w])=>beside(s,u,v*k,w*k));
    loft(m,[body(-.072,.86),body(-.068),body(s>0?-.012:-.030),body(s>0?-.009:-.027,.90)],black,plastic,{crease:.4});
    // The clamp of the clip-on with its screws, seen between housing and fork.
    const tube=t=>[s*.108,.932,.452].map((v,i)=>v+([s*near[0],near[1],near[2]][i]-v)*t);
    rod(m,tube(.10),tube(.30),.0185,0x1b1c1e,metal,10);
    for(const [t,h,d] of [[.14,.0165,.006],[.27,.004,.0185]]){const [a,b,c]=tube(t);dial(m,[a,b+h,c-d],[0,.75,-.66],[[.0062,-.004],[.0062,.0036],[.0036,.0036],[.0032,.001],[0,.001]],8,0x3a3c3f,metal)}
  });
  // Left: hazard and cruise on top, menu and traction control on the broad
  // face, signals and the red horn below, and the ribbed ring beside the grip.
  key(m,1,[-.050,-.034],top,[.30,1.0],.0050,red);
  key(m,1,[-.031,-.017],top,[.20,.95],.0034,cap);
  key(m,1,[-.066,-.053],top,[-.25,.70],.0090,cap,{slim:.003});
  key(m,1,[-.060,-.040],front,[.12,.94],.0036,cap,{id:shellPaint});
  key(m,1,[-.036,-.015],front,[.08,.94],.0036,cap,{id:shellPaint});
  for(const [u0,u1,a,b] of [[-.0545,-.0455,.50,.57],[-.0310,-.0200,.47,.545],[-.0275,-.0235,.24,.28],[-.0275,-.0235,.74,.78]])key(m,1,[u0,u1],front,[a,b],.0004,print,{slim:.0001,cut:.0004,from:.0036});
  key(m,1,[-.050,-.026],low,[-.60,.30],.0075,cap,{slim:.002});
  key(m,1,[-.030,-.013],low,[.45,1.15],.0085,red,{slim:.002});
  const ring=(u,r,flat)=>Array.from({length:24},(_,i)=>{const a=i*Math.PI/12,k=flat&&i%3===0?r-.0022:r;return beside(1,u,k*Math.cos(a),k*Math.sin(a))});
  loft(m,[ring(-.010,.0225),ring(-.009,.0262,1),ring(.003,.0262,1),ring(.0045,.0225)],0x222326,plastic,{crease:.35});
  for(const i of [0,1,2,3,4,5,6,7]){const a=i*Math.PI/4;rod(m,beside(1,-.0088,.0258*Math.cos(a),.0258*Math.sin(a)),beside(1,.0028,.0258*Math.cos(a),.0258*Math.sin(a)),.0011,0x6d7074,metal,4,.0011,false)}
  // Right: the long red rocker, the mode key above it, and the throttle's drum.
  key(m,-1,[-.058,-.038],front,[.02,.98],.0042,red,{slim:.002});
  key(m,-1,[-.0535,-.0425],front,[.62,.86],.0004,0xd8d9da,{slim:.0001,cut:.0012,from:.0042});
  key(m,-1,[-.0535,-.0425],front,[.16,.21],.0004,0xd8d9da,{slim:.0001,cut:.0003,from:.0042});
  key(m,-1,[-.062,-.044],top,[.35,1.0],.0040,cap,{id:shellPaint});
  key(m,-1,[-.041,-.030],top,[.10,.90],.0070,cap,{slim:.003});
  const drum=(u,r)=>Array.from({length:16},(_,i)=>{const a=i*Math.PI/8;return beside(-1,u,r*Math.cos(a)-.002,r*Math.sin(a))});
  loft(m,[drum(-.031,.029),drum(-.029,.0325),drum(-.010,.0325),drum(-.0085,.031),drum(-.0085,.0255),drum(.003,.0245),drum(.0045,.0215)],0x1a1b1d,plastic,{crease:.4})
}

// Hoses and wiring, black, down into the dark behind the nose.
function hoses(m){
  const line=(path,r,n=8)=>sweep(m,path,r,0x141516,plastic,n,5);
  line([[.150,.948,.476],[.118,.945,.520],[.075,.925,.530],[.055,.850,.500]],.0045);
  line([[-.132,.994,.482],[-.150,.991,.490],[-.169,.973,.488],[-.166,.950,.472]],.0058,10);
  dial(m,[-.131,.994,.482],[-1,-.1,.2],[[.0078,-.004],[.0078,.006],[.0062,.007],[0,.007]],8,0x8f9296,steel);
  both(s=>line([beside(s,-.060,-.036,-.004),[s*.140,.900,.430],[s*.110,.885,.420],[s*.072,.850,.420]],.0038));
  line([plate(.052,.474,-.004),plate(.078,.492,.004),[.094,.965,.520],[.104,.930,.540]],.0034);
}

export const screen=m=>pane(m,3);
// The frame, as far as the rider sees it: its arms between tank and fairing, and
// the dark below them. Without it the road shows through the machine in a curve.
function frame(m){
  const flat={across:1,along:1};
  pair(m,[[[.150,.840,.432],[.040,.848,.392]],[[.154,.834,.390],[.095,.860,.342]],[[.178,.796,.342],[.138,.850,.332]],[[.200,.756,.303],[.164,.832,.298]],[[.216,.724,.264],[.194,.802,.261]],[[.228,.699,.228],[.210,.762,.206]]],matte,plastic,[.05,.70,.25],flat);
  pair(m,[[[.150,.645,.240],[.232,.645,.240]],[[.150,.645,.060],[.226,.645,.060]],[[.120,.645,-.110],[.200,.645,-.080]]],coal,plastic,[.18,0,.05],flat)
}
export function fixed(m){fairing(m,2);mirrors(m,3);clocks(m,3);tank(m,3);frame(m)}
export function steered(m,levers){
  handlebars(m,3,levers);switches(m);hoses(m);
  // The key, left in its lock.
  const tilt=-racer.size.rake;
  block(m,plate(.031,.473,.018),[.0085,.010,.0026],tilt,0x9da0a3,steel);
  block(m,plate(.031,.473,.025),[.0190,.011,.0062],tilt,0x232427,plastic,.0022)
}
