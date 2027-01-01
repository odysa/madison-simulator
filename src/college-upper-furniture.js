// Furniture of Room 2191. In 2024 the library replaced its oak tables here.
// Shapes, sizes and colours follow the library's own photographs. The
// print on the sofas is drawn for the game, not copied.
import {random} from './geo.js';
import {C,mat,half,pi,sides,turn} from './college-frame.js';

const black=0x26272a,wheel=0x1b1c1e,chrome=0xc3c6c8,white=0xe9e8e3;
const plum=0x5a2b3f,walnut=0xa58a69,dark=0x4a3a2f;
const teal=0x2a5366,stone=0xa99f92,seats=[teal,plum,stone,teal,plum];
const oatmeal=0xcbc2b4,warm=0xa79c8a,pale=0xadafae,print=0xa79887;

// A flat top in strips from back to front, [z, half width] each. One fan
// around the centre would show its spokes in the baked light.
function cap(m,x,y,z,rows,c,f){
  for(let i=1;i<rows.length;i++){
    const [n,a]=rows[i-1],[s,b]=rows[i];
    const q=[[x-b,y,z+s],[x+b,y,z+s],[x+a,y,z+n],[x-a,y,z+n]];
    const uv=q.flatMap(p=>[p[0],-p[2]]);
    if(a&&b)m.quad(...q,c,f,uv,[0,1,0]);
    else if(b)m.tri(q[0],q[1],q[2],c,f,uv.slice(0,6),[0,1,0]);
    else m.tri(q[0],q[2],q[3],c,f,[...uv.slice(0,2),...uv.slice(4)],[0,1,0])
  }
}
// Upholstered block with rounded corners and a soft upper edge.
function pad(m,x,y,z,w,h,d,r,c,{f=mat.vinyl,e=.02,n=2}={}){
  const rows=[];
  for(let i=0;i<=n;i++){
    const t=i/n*half;
    rows.push([r-d*.5-(r-e)*Math.cos(t),w*.5-r+(r-e)*Math.sin(t)])
  }
  m.oblong(x,y,z,w,h,d,r,c,f,n,e,false);
  cap(m,x,y+h*.5,z,[...rows,...rows.map(([v,u])=>[-v,u]).reverse()],c,f)
}
// Five legs on casters under a gas lift.
function star(m,h){
  for(let i=0;i<5;i++){
    const a=i*turn/5+.31,x=Math.sin(a),z=Math.cos(a);
    m.tube([x*.03,.112,z*.03],[x*.281,.071,z*.281],.024,.015,black,mat.poly,4);
    m.box(x*.286,.029,z*.286,.052,.057,.031,wheel,mat.rubber,16)
  }
  m.cyl(0,h*.5+.012,0,.024,h-.17,0x77797c,mat.nickel,6,false);
  m.box(0,h-.083,.018,.186,.042,.241,black,mat.poly,16)
}
function footRing(m,y,r=.222){
  for(let i=0;i<12;i++){
    const a=i*turn/12,b=(i+1)*turn/12;
    m.tube([r*Math.sin(a),y,r*Math.cos(a)],[r*Math.sin(b),y,r*Math.cos(b)],.011,.011,chrome,mat.nickel,4);
    if(i%3===0)m.tube([.02*Math.sin(a),y+.012,.02*Math.cos(a)],[r*Math.sin(a),y,r*Math.cos(a)],.012,.009,chrome,mat.nickel,3)
  }
}
// One moulded shell, wrapped around the sitter. Its holes are cut by the
// surface shader, so the outline costs 30 triangles.
function shell(m,h,w,t,taper=-.08,tall=false){
  const n=5,p=(i,j)=>{
    const u=2*i/n-1,v=j/3,y=h+.06+t*v;
    return [u*w*.5*(1-taper*v)*(j?1:.9),y+(j===3?.014*u*u:0),.243+.092*v-.074*u*u+.016*(1-(2*v-1)**2)]
  };
  m.pierced(()=>{
    for(let j=0;j<3;j++)for(let i=0;i<n;i++)
      m.quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),black,mat.mesh,[i/n+(tall?2:0),j/3,1/n,1/3])
  })
}
export function taskChair(m,room,tableY,c,{h=.452,arms=true,ring=false}={}){
  m.seat(h,tableY,room);
  // No corner beyond .346 m, where besideChair() starts to look for a way.
  m.block(0,.02,.37,.41,.05);
  star(m,h);
  pad(m,0,h-.033,-.006,.482,.066,.456,.15,c,{n:3});
  shell(m,h,ring?.44:.446,ring?.545:.4,ring?-.06:-.09,ring);
  if(ring)footRing(m,.25);
  if(!arms)return;
  for(const s of sides){
    m.tube([s*.205,h+.165,.196],[s*.266,h+.178,-.052],.019,.018,black,mat.poly,4);
    m.tube([s*.266,h+.178,-.052],[s*.15,h-.075,.1],.018,.016,black,mat.poly,4)
  }
}
export function stool(m,c){
  const h=.76;
  m.block(0,.02,.41,.44,.05);
  star(m,h);footRing(m,.31,.238);
  pad(m,0,h-.03,-.004,.45,.06,.43,.12,c,{n:3,e:.018});
  shell(m,h,.43,.35)
}
function grommet(m,x,y,z){m.cyl(x,y+.003,z,.043,.007,0x36373a,mat.poly,12)}
function top(m,x,y,z,w,d,c){m.box(x,y-.015,z,w,.03,d,c,mat.desk,32)}

// A task chair at (x, z) facing the table. Readers sit squarely with
// their work in front of them. Other chairs stand as people left them.
function place(m,room,h,x,z,a,R,reader,loose=1){
  if(reader)m.readers.push([m.seats.length,reader]);
  const c=seats[Math.floor(R()*seats.length)],t=reader?0:.24*loose*(R()-.5),v=reader?.06:.05*loose*R();
  m.side(x-Math.sin(a)*v,z+Math.cos(a)*v,a+t,()=>taskChair(m,room,h,c))
}
// Two flip-top tables side by side on T-legs with locking casters.
export const pairSize=[1.83,1.22,.735];
export function flipPair(m,x,z,room,id,reader={}){
  const [w,D,h]=pairSize,d=D*.5,R=random(31+id*77);
  m.side(x,z,0,()=>{
    m.block(0,0,w-.066,D-.05,.033);
    for(const s of sides){
      const v=s*d*.5;
      top(m,0,h,v,w,d-.004,walnut);
      for(const k of sides){
        const u=k*(w*.5-.232);
        m.box(u,.392,v,.05,.638,.05,black,mat.gloss,48);
        m.box(u,.08,v,.052,.034,d-.09,black,mat.gloss);
        m.box(u,.694,v,.061,.024,d-.171,black,mat.gloss,16);
        for(const j of sides)m.box(u,.031,v+j*(d*.5-.066),.036,.061,.057,wheel,mat.rubber,16)
      }
      grommet(m,s*.19,h,v*.22)
    }
    for(const [i,[u,k]] of [[-.46,1],[.46,1],[-.46,-1],[.46,-1]].entries())
      place(m,room,h,u,k*(d+.24),k===1?0:pi,R,reader[i])
  })
}
// Dark walnut tables on solid end panels. They stand end-on to the glass.
// Chairs stand close to these, so there is a way through between two.
export const longSize=[1.22,.745],tucked=.15;
export function longTable(m,x,z,a,l,n,room,id,{reader={},skip=[]}={}){
  const [d,h]=longSize,R=random(517+id*61),units=Math.round(l/1.83);
  m.side(x,z,a,()=>{
    m.block(0,0,d-.05,l-.03,.02);
    for(let i=0;i<units;i++){
      const v=(i-(units-1)*.5)*l/units,q=l/units;
      m.side(0,v,half,()=>top(m,0,h,0,q-.004,d,dark));
      grommet(m,-.16,h,v-.2);grommet(m,.16,h,v+.2);
      m.box(0,h*.5-.02,v,.032,h-.06,q-.1,0x3b2e26,mat.grain,48)
    }
    for(const s of sides)m.box(0,h*.5-.016,s*(l*.5-.022),d-.03,h-.033,.036,dark,mat.grain,48);
    for(let i=0;i<n;i++)for(const k of sides){
      const slot=2*i+(k===1?1:0);
      if(skip.includes(slot))continue;
      place(m,room,h,k*(d*.5+tucked),((i+.5)/n-.5)*(l-.1),-k*half,R,reader[slot],.4)
    }
  })
}
export function highTable(m,x,z){
  const w=1.2,l=1.9,h=1.04;
  m.side(x,z,0,()=>{
    m.block(0,0,w-.04,l-.04);
    m.side(0,0,half,()=>top(m,0,h,0,l,w,dark));
    for(const s of sides){
      m.box(0,h*.5-.016,s*(l*.5-.025),w-.02,h-.033,.045,dark,mat.grain,48);
      m.side(s*.85,.45,-s*half,()=>stool(m,s>0?teal:stone));
      m.side(s*.85,-.4,-s*half+.12,()=>stool(m,stone))
    }
    m.box(0,h*.5-.016,0,.04,h-.033,l-.1,0x3b2e26,mat.grain,48);
    grommet(m,-.15,h,-.3);grommet(m,.15,h,.3)
  })
}
// Window counter with panel legs, over the heater.
export function counter(m,x,z,l){
  const h=1.04,d=.6;
  m.side(x,z,0,()=>{
    m.block(0,0,l,d-.02);
    for(const s of sides){
      top(m,s*l*.25,h,0,l*.5-.003,d,dark);
      grommet(m,s*l*.25,h,-.06);
      for(const u of [s*.045,s*(l*.5-.025)])m.box(u,h*.5-.016,0,.045,h-.033,d-.03,dark,mat.grain,48)
    }
  })
}

// Felt screens on three sides, a black rail and walnut legs on casters.
export function tallCarrel(m,x,z,a,room,id){
  const w=1.08,d=.84,lift=[.80,.79,.86,.80,.97,.80][id%6],h=1.54,t=.05;
  m.side(x,z,a,()=>{
    m.block(0,-d*.5+.03,w,.06);
    m.oblong(0,.95,-d*.5+.025,w,1.18,t,.024,oatmeal,mat.cloth,2,.012);
    for(const s of sides){
      const u=s*(w*.5-.025);
      m.block(u,0,.06,d);
      m.oblong(u,.95,.02,t,1.18,d-.04,.024,oatmeal,mat.cloth,2,.012);
      m.box(u+s*.036,.815,.02,.024,.037,d-.03,0x1f2022,mat.gloss);
      m.box(u+s*.036,.44,d*.5-.06,.03,.72,.045,0x5b4330,mat.grain,48);
      m.box(u,.2,-d*.5+.09,.03,.28,.045,0x5b4330,mat.grain,48);
      for(const v of [d*.5-.06,-d*.5+.09])m.box(u+s*.03,.036,v,.034,.071,.058,wheel,mat.rubber,16)
    }
    m.box(0,lift-.014,-.07,w-.11,.028,.6,walnut,mat.desk);
    m.block(0,-.07,w-.12,.56);
    grommet(m,.33,lift,-.3);
    m.side(-.02,.4+.03*(id%2),.1*(id%3-1),()=>taskChair(m,room,lift,plum,{h:Math.min(.55,lift-.27),arms:false,ring:true}))
  })
}
export function greyCarrel(m,x,z,a,room,id,reader){
  const w=.9,d=.8,h=.74,R=random(911+id*37),felt=0x7e7f77;
  m.side(x,z,a,()=>{
    m.block(0,-d*.5+.02,w,.04);
    m.oblong(0,.75,-d*.5+.02,w,1.04,.036,.016,felt,mat.cloth,1,.008);
    for(const s of sides){
      const u=s*(w*.5-.02);
      m.block(u,-.02,.04,d-.04);
      m.oblong(u,.75,.01,.036,1.04,d-.03,.016,felt,mat.cloth,1,.008);
      for(const v of sides){
        m.box(u,.15,v*(d*.5-.08),.026,.2,.036,black,mat.gloss,48);
        m.box(u,.031,v*(d*.5-.08),.034,.061,.055,wheel,mat.rubber,16)
      }
    }
    m.box(0,h-.013,-.04,w-.08,.026,d-.12,walnut,mat.desk);
    m.block(0,-.04,w-.1,d-.14);
    place(m,room,h,0,.45,0,R,reader)
  })
}

// Upholstered bench, seen from outside by its printed back. `wing` closes
// one or both ends.
function feet(m,w,d,h=.12){
  for(const s of sides)for(const v of sides)
    m.tube([s*(w*.5-.08),h,v*(d*.5-.08)],[s*(w*.5-.07),0,v*(d*.5-.07)],.036,.022,0x1f1b19,mat.gloss,4)
}
function socket(m,x,y,z,a=0){
  m.side(x,z,a,()=>{
    m.box(0,y,0,.13,.062,.012,0x17181a,mat.poly,2);
    for(const u of [-.034,.034])m.box(u,y,.007,.03,.03,.006,0x3f4043,mat.poly,2)
  })
}
function settle(m,w,d,h,wings,seams=[.76],tuft=false){
  const t=.11,y=.12,line=0x837968;
  m.block(0,.02,w,d-.04);feet(m,w,d);
  const lo=-w*.5+(wings.includes('l')?t:0),hi=w*.5-(wings.includes('r')?t:0);
  pad(m,(lo+hi)*.5,.29,-.05,hi-lo-.006,.335,d-.13,.03,plum,{e:.016});
  // The back leans a little. Seams divide it into cushions.
  const Z=d*.5,lean=v=>Z-.19+.085*(v-.44)/(h-.44);
  const back=(l,r,b,u,o,c)=>m.quad([l,b,lean(b)-o],[r,b,lean(b)-o],[r,u,lean(u)-o],[l,u,lean(u)-o],c,mat.cloth,[l,b,r-l,u-b],[0,.06,-1]);
  back(lo,hi,.44,h,0,warm);
  for(const v of seams)back(lo,hi,v-.004,v+.004,.002,line);
  if(tuft)back(-.004,.004,.46,h-.01,.002,line);
  m.quad([-w*.5,h,Z],[w*.5,h,Z],[w*.5,h,Z-.105],[-w*.5,h,Z-.105],warm,mat.cloth);
  m.quad([w*.5,y,Z],[-w*.5,y,Z],[-w*.5,h,Z],[w*.5,h,Z],print,mat.kite,[0,y,w,h-y]);
  for(const s of sides){
    const u=s*w*.5,closed=wings.includes(s<0?'l':'r');
    if(closed){
      const depth=d-.02,X=u-s*t*.5,q=u-s*(t+.002),f=Z-depth+.004;
      m.box(X,(y+h)*.5,Z-depth*.5,t,h-y,depth,warm,mat.cloth,(s<0?4:8)|1);
      m.side(u,Z-depth*.5,-s*half,()=>m.face(0,(y+h)*.5,.001,depth,h-y,print,mat.kite,[0,y,depth,h-y]));
      for(const v of seams){
        const e=[[q,v-.004,f],[q,v-.004,lean(v)],[q,v+.004,lean(v)],[q,v+.004,f]];
        m.quad(...(s>0?e:e.reverse()),line,mat.cloth)
      }
    }else{
      const a=[u,y,Z],b=[u,y,Z-.19],c=[u,h,Z-.105],e=[u,h,Z];
      m.quad(...(s>0?[a,b,c,e]:[b,a,e,c]),warm,mat.cloth)
    }
  }
}
// Two benches face each other across a table. The end next to the wall
// has a wing.
export function booth(m,x,z,gap,wing='r'){
  m.side(x,z,0,()=>{
    const w=1.83,h=1.05,flip=wing==='r'?'l':'r';
    m.side(0,gap*.5-.31,0,()=>settle(m,w,.62,h,wing));
    m.side(0,-gap*.5+.31,pi,()=>settle(m,w,.62,h,flip));
    m.block(0,0,w-.04,.72);
    top(m,0,.74,0,w,.75,dark);
    for(const s of sides){
      grommet(m,s*.18,.74,s*.05);
      m.box(s*.68,.39,0,.05,.65,.05,black,mat.gloss,48);
      m.box(s*.68,.03,0,.05,.035,.62,black,mat.gloss);
      m.box(s*.68,.69,0,.055,.03,.5,black,mat.gloss,16)
    }
  })
}
export function highBack(m,x,z,a){
  m.side(x,z,a,()=>{
    settle(m,1.24,.72,1.26,'lr',[.62,.95],true);
    socket(m,.18,.3,-.361,pi)
  })
}
// A white teardrop top on one post. The crescent foot slides under a seat.
export function pebble(m,x,z,a=0,y=.7){
  const n=9,rows=[];
  for(let i=0;i<=n;i++){
    const t=i*pi/n;
    rows.push([-.265*Math.cos(t),.2*Math.sin(t)*(1+.26*Math.cos(t))])
  }
  m.side(x,z,a,()=>{
    cap(m,0,y,0,rows,white,mat.poly);
    for(const s of sides)for(let i=1;i<=n;i++){
      const [n0,a0]=rows[i-1],[n1,a1]=rows[i],p=[s*a0,y,n0],q=[s*a1,y,n1],P=[s*a0,y-.022,n0],Q=[s*a1,y-.022,n1];
      m.quad(...(s>0?[Q,P,p,q]:[P,Q,q,p]),white,mat.poly)
    }
    m.cyl(0,y*.5,.09,.018,y-.03,0x1f2022,mat.poly,8,false);
    // A disc of 20 cm with a bite of 17 cm radius out of one side.
    const o=t=>[.2*Math.sin(t),.012,.09-.2*Math.cos(t)],i=t=>[.17*Math.sin(t)*.92,.012,.21-.17*Math.cos(t)*.98];
    for(let k=0;k<9;k++){
      const t=(k/9-.5)*3.7,u=((k+1)/9-.5)*3.7,v=t*.82,w=u*.82;
      m.quad(i(v),i(w),o(u),o(t),0x1f2022,mat.poly,undefined,[0,1,0])
    }
    m.post(0,.09,.12)
  })
}
// Ring sofa around a column. Four felt fins divide it.
export function ringSofa(m,x,z,a=.42){
  m.side(x,z,a,()=>{
    m.post(0,0,1.075);
    m.lathe(0,0,[[.12,1.04],[.36,1.075],[.425,1.06],[.45,1.0],[.462,.6]],plum,mat.vinyl,32);
    for(let i=0;i<4;i++)m.side(0,0,i*half,()=>{
      // Each back is a quarter of a drum that leans toward the column.
      m.lathe(0,0,[[.45,.63],[.8,.565],[1.12,.5],[1.4,.47],[1.42,.41]],print,mat.kite,7,.09,half-.09);
      m.oblong(0,.76,.755,.115,1.28,.67,.03,pale,mat.cloth,2,.014);
      m.box(0,.27,1.094,.06,.15,.01,0x17181a,mat.poly,2);
      for(const y of [.235,.305])m.box(0,y,1.1,.03,.03,.006,0x3f4043,mat.poly,2);
      for(const t of [.35,1.2]){
        const u=.95*Math.sin(t),v=.95*Math.cos(t);
        m.tube([u,.13,v],[u*1.01,0,v*1.01],.036,.022,0x1f1b19,mat.gloss,4)
      }
    })
  })
}
// A soft seat is closed at the back, so one steps up to it from the front.
// Hands rest in the lap unless there is a tray.
function soft(m,x,z,h,room,tray){
  m.side(x,z,0,()=>m.seat(h,tray??h+.27,room));
  Object.assign(m.seats.at(-1),{front:true},tray?{}:{depth:.6})
}
// Wrap-around pod. The occupant has the curved bolster on the right and
// a small cabinet with a swivel tray on the left.
export function pod(m,x,z,a){
  const blue=0x739fad,inside=0x608f9f,h=1.25,w=1.22,d=.82,r=.42;
  m.side(x,z,a,()=>{
    m.block(0,.02,w-.04,d-.06,.02);soft(m,.1,-.09,.43,'2191',.72);
    // Outline from the front right corner, around the back, to the left.
    const rim=[[w*.5,-d*.5]];
    for(let i=0;i<=5;i++){const t=i/5*half;rim.push([w*.5-r+r*Math.cos(t),d*.5-r+r*Math.sin(t)])}
    rim.push([-w*.5,d*.5],[-w*.5,-d*.5]);
    const inner=rim.map(([u,v],i)=>[u-.05*Math.sign(u),i&&i<rim.length-1?v-.05:v]);
    for(let i=1;i<rim.length;i++){
      const [a,b]=rim[i-1],[c,e]=rim[i],[A,B]=inner[i-1],[D,E]=inner[i];
      m.quad([c,.2,e],[a,.2,b],[a,h,b],[c,h,e],blue,mat.cloth);
      m.quad([A,.27,B],[D,.27,E],[D,h,E],[A,h,B],inside,mat.cloth);
      m.quad([a,h,b],[A,h,B],[D,h,E],[c,h,e],blue,mat.cloth,undefined,[0,1,0])
    }
    for(const s of sides)m.box(s*(w*.5-.025),(h+.2)*.5,-d*.5+.004,.05,h-.2,.012,blue,mat.cloth,1);
    m.box(0,.235,-.02,w-.08,.07,d-.05,blue,mat.cloth,1);
    // Seat, then a rolled bolster that follows the same corner.
    pad(m,.1,.345,-.06,.8,.16,.66,.06,0x1d638a,{e:.03});
    const mint=0x98c2bb,path=[[.45,-.4],[.45,-.08],[.415,.12],[.31,.245],[.14,.29],[-.27,.29]];
    const roll=path.map(([u,v],i)=>{
      const [a,b]=path[Math.max(0,i-1)],[c,e]=path[Math.min(path.length-1,i+1)],l=Math.hypot(c-a,e-b);
      const p=(o,y)=>[u+(e-b)/l*o,y,v-(c-a)/l*o];
      return [p(-.105,.4),p(-.09,.58),p(-.05,.64),p(.02,.665),p(.105,.63)]
    });
    for(let i=1;i<roll.length;i++)for(let j=1;j<5;j++)
      m.quad(roll[i-1][j-1],roll[i][j-1],roll[i][j],roll[i-1][j],mint,mat.cloth);
    for(const [r,k] of [[roll[0],1],[roll.at(-1),-1]]){
      const [a,b,c,d,e]=r,f=[e[0],.4,e[2]];
      for(const q of [[a,b,c,d],[a,d,e,f]])m.quad(...(k>0?q:q.reverse()),mint,mat.cloth)
    }
    m.box(-.445,.42,-.04,.25,.3,.68,0x5d4a3c,mat.grain);
    m.cyl(-.42,.62,-.08,.021,.12,black,mat.gloss,8,false);
    m.oblong(-.3,.695,-.13,.5,.014,.32,.11,0xc9a877,mat.gloss,3,0,false);
    pad(m,-.3,.708,-.13,.5,.012,.32,.11,white,{f:mat.gloss,e:.003,n:3});
    for(const s of sides)for(const v of sides)m.cyl(s*(w*.5-.09),.1,v*(d*.5-.09),.019,.2,black,mat.gloss,6,false)
  })
}
// Tall white shell with a plum lining on splayed legs.
export function eggChair(m,x,z,a){
  const shell=0xcacccd,liner=0x453c49;
  m.side(x,z,a,()=>{
    m.post(0,.02,.33);soft(m,0,-.08,.475,'2191');
    const line=[[.24,.4,.02],[.35,.62,-.09],[.345,.76,-.03],[.24,.96,.17],[.13,1.09,.25]];
    const back=[.1,.27,.3,.31,.3];
    for(let j=1;j<line.length;j++){
      const [w,y,z]=line[j-1],[W,Y,Z]=line[j],b=back[j-1],B=back[j];
      // The centre of the back, then one curved wing on each side.
      m.quad([-w*.5,y,b],[w*.5,y,b],[W*.5,Y,B],[-W*.5,Y,B],liner,mat.vinyl,undefined,[0,.2,-1]);
      m.quad([w*.5,y,b+.03],[-w*.5,y,b+.03],[-W*.5,Y,B+.03],[W*.5,Y,B+.03],shell,mat.gloss,undefined,[0,-.1,1]);
      for(const s of sides){
        const p=[s*w*.5,y,b],q=[s*w,y,z],P=[s*W*.5,Y,B],Q=[s*W,Y,Z],o=v=>[v[0]+s*.022,v[1],v[2]+.024];
        m.quad(p,q,Q,P,liner,mat.vinyl,undefined,[-s*.7,.2,-.7]);
        m.quad(o(q),o(p),o(P),o(Q),shell,mat.gloss,undefined,[s*.7,-.1,.7]);
        m.quad(q,o(q),o(Q),Q,shell,mat.gloss)
      }
    }
    const [W,Y,Z]=line.at(-1),B=back.at(-1);
    m.quad([-W,Y,Z],[W,Y,Z],[W*.5,Y,B+.03],[-W*.5,Y,B+.03],shell,mat.gloss,undefined,[0,1,0]);
    m.oblong(0,.4,-.04,.52,.045,.5,.2,shell,mat.gloss,3,.012,false);
    pad(m,0,.445,-.05,.47,.055,.45,.2,liner,{e:.022,n:3});
    for(const s of sides)for(const v of sides)
      m.tube([s*.09,.385,v*.09-.02],[s*.27,.0,v*.27-.02],.017,.012,0xd9d8d3,mat.gloss,5)
  })
}
export function armchair(m,x,z,a,room='2191'){
  const c=0x4f6670;
  m.side(x,z,a,()=>{
    m.block(0,0,.8,.78);feet(m,.8,.76,.13);soft(m,0,-.06,.47,room);
    m.oblong(0,.3,-.03,.56,.34,.68,.04,c,mat.cloth,1,.02);
    m.oblong(0,.64,.3,.62,.44,.15,.05,c,mat.cloth,2,.03);
    for(const s of sides)m.oblong(s*.34,.375,0,.12,.49,.76,.04,c,mat.cloth,2,.025)
  })
}
export function sideTable(m,x,z){
  m.side(x,z,0,()=>{
    m.block(0,0,.5,.5);
    pad(m,0,.45,0,.52,.03,.52,.06,white,{f:mat.gloss,e:.006});
    m.box(0,.22,0,.38,.43,.38,white,mat.gloss,48);
    socket(m,.19,.32,.0,-half)
  })
}
// Whiteboard on casters, taller than wide.
export function board(m,x,z,a){
  m.side(x,z,a,()=>{
    m.block(0,0,.92,.42);
    m.box(0,1.12,0,.9,1.42,.028,0xeff0ec,mat.gloss);
    for(const s of sides){
      m.box(s*.45,.98,0,.03,1.78,.036,0x2d2e31,mat.gloss);
      m.box(s*.45,.075,0,.034,.03,.52,0x2d2e31,mat.gloss);
      for(const v of sides)m.box(s*.45,.031,v*.23,.036,.062,.06,wheel,mat.rubber,16)
    }
    for(const y of [.4,1.84])m.box(0,y,0,.93,.024,.04,0x2d2e31,mat.gloss);
    m.box(0,.43,.04,.6,.016,.07,C.satin,mat.nickel);
    for(let i=0;i<2;i++)m.rod([-.08+.16*i,.446,.05],[.03+.16*i,.446,.05],.009,i?0x1956a2:0x22252b,mat.gloss,6,true)
  })
}
// Corn plant: a bare cane and two crowns of long drooping leaves.
export function cornPlant(m,x,z,h=1.88){
  const r=random(3217);
  m.post(x,z,.28);
  m.at(x,0,z,0,()=>{
    m.lathe(0,0,[[0,.135],[.27,.172],[.29,.176],[.29,.15],[.27,.15],[.265,0,0x33291f]],0x222326,mat.porcelain,14);
    m.tube([0,.26,0],[.03,h-.42,.02],.031,.024,0x8a7350,mat.trunk,7);
    m.tube([.04,.26,-.03],[.07,.92,-.04],.022,.018,0x8a7350,mat.trunk,6);
    for(const [X,Y,Z,n,l] of [[.03,h-.45,.02,19,.52],[.07,.9,-.04,12,.38]])for(let i=0;i<n;i++){
      const a=i*2.39996+r()*.4,t0=i/n,L=l*(.72+.4*r()),w=.041+.014*r(),dx=Math.sin(a),dz=Math.cos(a);
      const up=.28+.34*t0,at=(t,s)=>[X+dx*L*t+s*dz*w*Math.sin(pi*Math.min(1,.12+t*.88)),
        Y+.3*t0*l+L*(up*3.1*t-(2.6+.5*r())*t*t*.72),Z+dz*L*t-s*dx*w*Math.sin(pi*Math.min(1,.12+t*.88))];
      const g=[0x2f5a2c,0x3f7133,0x558a3c][i%3];
      const b=[0,.3,.65].map(t=>[at(t,-1),at(t,1)]),end=at(1,0);
      for(let j=1;j<3;j++)m.quad(b[j-1][0],b[j-1][1],b[j][1],b[j][0],g,mat.frond);
      m.tri(b[2][0],b[2][1],end,g,mat.frond)
    }
  })
}
