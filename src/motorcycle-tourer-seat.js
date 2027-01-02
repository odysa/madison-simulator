// What only the rider of the red touring motorcycle sees close up: the keys on
// both switch blocks, the lids of the fluid pots, the big knob with its keys on
// the console and the two loudspeakers beside it.
import {shell,plastic,metal,steel,paint,dial} from './motorcycle-shape.js';
import {face,both,silver,polished,shadow} from './motorcycle-tourer-kit.js';

const white=0xe9ebec,pale=0xb4b7b9,well=0x0b0c0d,keycap=0x2e3033;
const cut=(w,h,c=0)=>c?[[-w+c,-h],[w-c,-h],[w,-h+c],[w,h-c],[w-c,h],[-w+c,h],[-w,h-c],[-w,-h+c]]:[[-w,-h],[w,-h],[w,h],[-w,h]];
// A key with the outline `ring` round [a,b], `up` meters above the part that
// carries it. `hole` leaves only a rim. on(a,b,up) is a place on that part.
function key(m,on,[a,b],ring,up,color,id=plastic,hole){
  const n=ring.length,at=(r,h)=>r.map(([p,q])=>on(a+p,b+q,h)),next=i=>(i+1)%n;
  const points=[...at(ring,-.001),...at(ring,up)],faces=ring.map((_,i)=>[i,next(i),next(i)+n,i+n]);
  if(hole){points.push(...at(hole,up));ring.forEach((_,i)=>faces.push([i+n,next(i)+n,next(i)+2*n,i+2*n]))}
  else faces.push(ring.map((_,i)=>i+n));
  shell(m,points,faces,color,id,{crease:.4,about:on(a,b,-.05)})
}

// place(u,v,w) is in the block: u along the grip outward, v up, w forward.
// Its cross-section, from the lower edge round the side toward the rider to the top.
const section=[[-.014,-.044],[-.030,-.018],[-.030,.026],[-.012,.041]];
export function switches(m,s,place){
  const [low,front,top]=section.slice(1).map((q,i)=>{
    const p=section[i],l=Math.hypot(q[0]-p[0],q[1]-p[1]),w=(q[0]-p[0])/l,v=(q[1]-p[1])/l;
    return (a,b,h)=>place(a,p[1]+(l/2+b)*v+h*w,p[0]+(l/2+b)*w-h*v)
  });
  // A round-cornered pad in a bright rim.
  const pad=[0,.001],line=cut(.0062,.0007);
  key(m,front,pad,cut(.0190,.0172,.0075),.0022,polished,metal,cut(.0170,.0152,.0066));
  key(m,front,pad,cut(.0170,.0152,.0066),.0012,well);
  if(s>0){
    key(m,front,pad,cut(.0044,.0040,.0014),.0032,pale);
    for(const p of [[0,.0110],[0,-.0090]])key(m,front,p,cut(.0010,.0016),.0018,white);
    for(const p of [[-.0110,.001],[.0110,.001]])key(m,front,p,cut(.0022,.0007),.0018,white);
    for(const b of [.0115,-.0040]){key(m,front,[-.0290,b],cut(.0068,.0062,.002),.0022,well);key(m,front,[-.0290,b],cut(.0024,.0020),.0028,white)}
    key(m,front,[.0288,-.0110],cut(.0080,.0056,.001),.0030,pale);
    key(m,front,[.0280,.0100],cut(.0066,.0062,.002),.0018,well);
    // Two rockers on top, the slider for the turn signals and two light keys below.
    for(const a of [-.0150,.0110]){key(m,top,[a,-.001],cut(.0112,.0102,.002),.0022,well);key(m,top,[a,.002],line,.0030,white)}
    key(m,low,[-.004,.0065],cut(.0150,.0050,.002),.0040,keycap);key(m,low,[-.004,.0065],cut(.0022,.0022),.0060,well);
    key(m,low,[-.0160,-.0085],cut(.0092,.0052,.0015),.0060,pale);key(m,low,[.0100,-.0085],cut(.0130,.0052,.0015),.0060,pale)
  }else{
    for(const b of [.0095,-.0075])key(m,front,[0,b],cut(.0058,.0027,.001),.0026,pale);
    key(m,front,pad,cut(.0100,.0042),.0018,keycap);
    // The red switch that stops the engine.
    key(m,top,[.002,-.001],cut(.0180,.0108,.002),.0016,well);key(m,top,[.004,-.001],cut(.0125,.0082,.0025),.0085,0xc82a26);
    key(m,low,[-.0240,.0070],cut(.0096,.0070,.002),.0030,well);key(m,low,[-.0240,.0068],[[-.0040,-.0030],[.0040,-.0030],[0,.0040]],.0036,white);
    key(m,low,[-.0010,-.0010],cut(.0102,.0080,.002),.0046,keycap);key(m,low,[-.0010,-.0010],cut(.0026,.0024,.0008),.0052,white);
    key(m,low,[.0230,-.0020],cut(.0112,.0086,.002),.0036,well);key(m,low,[.0230,.0005],line,.0062,white)
  }
}
export function lidOfPot(m,s){
  const on=(a,b,h)=>[s*(.207+a),1.137+h,.243+b];
  key(m,on,[0,0],cut(.0390,.0225,.0110),.0013,0x2b2c2f);
  key(m,on,[.004,0],cut(.0180,.0060,.002),.0020,0x1d1e20);
  for(const a of [-.0290,.0290]){
    const at=on(a,0,.001);
    dial(m,at,[0,1,0],[[.0042,0],[.0036,.0016],[0,.0014]],8,pale,steel);
    dial(m,at,[0,1,0],[[.002,.0017],[0,.0017]],6,well,plastic)
  }
  // Raised ribs for grip along the two edges of the lid.
  for(const side of [-1,1])for(let i=-1;i<=1;i++)
    key(m,on,[i*.009,side*.015],cut(.002,.004,.001),.0026,0x56585b)
}
// at(x,z,up) is a place on the console.
export function controls(m,at){
  const up=[0,.88,-.48],n=26,ring=(rows,color,id=metal)=>dial(m,at(0,.255,-.001),up,rows,n,color,id);
  // The big knob: a bright flange, a black dish, a collar to turn and a cap.
  ring([[.0378,0],[.0374,.0055],[.0355,.0080],[.0325,.0074]],polished);
  ring([[.0325,.0074],[.0275,.0052],[.0205,.0052]],well,plastic);
  ring([[.0215,.0040],[.0215,.0175],[.0200,.0205],[.0180,.0212]],silver);
  ring([[.0180,.0212],[.0155,.0202]],well,plastic);
  ring([[.0172,.0195],[.0172,.0295],[.0160,.0312],[.0132,.0308]],polished);
  ring([[.0132,.0308],[.0070,.0302],[0,.0302]],0x1b1c1e,plastic);
  key(m,(a,b,h)=>at(a,.255+b,.0302+h),[0,0],cut(.0062,.0009),.0006,white);
  const on=(a,b,h)=>at(a,b,h);
  for(const s of [-1,1]){key(m,on,[s*.0152,.2070],cut(.0136,.0058,.003),.0030,keycap);key(m,on,[s*.0152,.2075],cut(.0026,.0018),.0036,white)}
  // Three columns with three keys each and a white line over every key.
  for(const x of [-.0300,0,.0300]){
    key(m,on,[x,.1705],cut(.0132,.0262,.004),.0016,well);
    for(let i=0;i<3;i++){const z=.1870-.0166*i;key(m,on,[x,z],cut(.0112,.0072,.0015),.0034,keycap);key(m,on,[x,z+.0036],cut(.0064,.0006),.0039,white)}
  }
  key(m,on,[0,.1300],cut(.0370,.0100,.002),.0012,0x3c3d40);
  // The ignition switch.
  dial(m,at(0,.332,0),up,[[.0195,0],[.0190,.012],[.0170,.014],[.0120,.0135]],18,0x202124,plastic);
  dial(m,at(0,.332,0),up,[[.0120,.0135],[.0115,.017],[0,.017]],14,well,plastic);
  key(m,(a,b,h)=>at(a,.332+b,.017+h),[0,0],cut(.0012,.0060),.0008,pale)
}
export function speakers(m){
  // Dark behind the corners of the dash, or the paint of the nose shows from inside.
  both(s=>face(m,[[.225,1.170],[.292,1.140],[.330,1.075],[.330,1.000],[.225,.960]].map(([x,y])=>[s*x,y,.461]),[0,0,-1],0x111214,plastic));
  both(s=>face(m,[[.080,1.046,.366],[.206,1.056,.386],[.232,.985,.392],[.205,.950,.392],[.086,.955,.372]].map(([x,y,z])=>[s*x,y,z]),[0,.5,-1],shadow,paint))
}
