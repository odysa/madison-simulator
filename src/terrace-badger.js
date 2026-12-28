import {cross,unit,vec,plus} from './mesh.js';

// Lawn east of Lakeside Steps, facing northwest toward the lakeside path.
export function terraceBadger(b,w){
  const x=92,z=12.5;
  b.at(x,w.altitude(x,z),z,-.65);
  w.circle(x,z,.62,'monument');
  const bronze=0x51463c,ink=0x28292c,cream=0xf1e2bf,red=0xb52f32;
  b.box(0,-.02,0,1.32,.28,1.04,0xcbb799);
  for(let i=0;i<3;i++){
    const u=i%2?.06:-.04,y=.21+i*.18;
    b.box(u,y,.11,1.02,.15,.65,0x82705a);
    for(const side of [-1,1])b.box(u,y+side*.075,.11,1.08,.03,.7,bronze);
    b.box(u-.51,y,.11,.06,.18,.7,bronze);
  }
  // Staggered books under the boots.
  for(const s of [-1,1]){
    const h=s<0?.29:.14;
    b.box(s*.3,.12+h/2,-.36,.56,h,.31,bronze);
    b.box(s*.3,.12+h,-.36,.58,.025,.34,ink);
    b.oval(s*.3,.22+h,-.4,.13,.097,.18,ink);
    b.tube([s*.3,.22+h,-.32],[s*.38,.82-s*.065,-.33],.094,.14,bronze,12);
    b.oval(s*.38,.82-s*.065,-.33,.144,.145,.15,bronze);
    b.tube([s*.16,.8,.08],[s*.38,.82-s*.065,-.33],.18,.14,bronze,12);
  }
  b.oval(0,.81,.07,.36,.18,.27,ink);

  // Horizontal profiles: center, half width and depth. Index zero faces forward.
  function loft(rows,paint){
    const rings=rows.map(([u,y,v,a,d])=>Array.from({length:32},(_,i)=>{
      const t=i*Math.PI/16;
      return [u+a*Math.sin(t),y,v-d*Math.cos(t)]
    }));
    for(let j=1;j<rings.length;j++)for(let i=0;i<32;i++){
      const k=(i+1)%32,lo=rings[j-1],hi=rings[j];
      b.quad(lo[i],hi[i],hi[k],lo[k],paint(j,i))
    }
  }
  loft([[0,.84,.04,.26,.2],[-.01,.94,.03,.3,.23],[-.07,1.19,0,.31,.24],
    [-.14,1.43,-.04,.36,.25],[-.16,1.51,-.05,.23,.19]],
    (j,i)=>j===1||i%2?red:cream);
  b.cyl(-.16,1.5,-.05,.235,.08,red,24);

  // One paw on the low knee, the other propping up the cheek.
  function sleeve(a,c,r,t){
    const axis=unit(vec(a,c)),u=unit(cross(axis,[0,0,1])),v=cross(axis,u);
    const edge=(p,r,i)=>plus(plus(p,u,r*Math.cos(i*Math.PI/6)),v,r*Math.sin(i*Math.PI/6));
    for(let i=0;i<12;i++){
      b.quad(edge(a,r,i),edge(a,r,i+1),edge(c,t,i+1),edge(c,t,i),i%2?cream:red);
    }
  }
  for(const s of [-1,1]){
    const shoulder=[-.13+s*.29,1.36,-.03];
    const elbow=s>0?[.55,1.22,-.09]:[-.51,1.06,-.28];
    const paw=s>0?[.356,.93,-.35]:[-.47,1.51,-.24];
    sleeve(shoulder,elbow,.135,.095);
    b.oval(...elbow,.1,.1,.1,red);
    sleeve(elbow,paw,.095,.076);
    b.oval(...paw,.112,.094,.117,ink);
  }

  // Turn the tapered muzzle away from the raised paw.
  const center=b.point(-.235,1.79,-.125);
  b.at(...center,-.14);
  const stone=0xb4a58e;
  loft([[.07,-.31,0,.04,.04],[.05,-.25,0,.235,.21],
    [.02,-.135,-.04,.32,.32],[0,.015,-.04,.345,.365],
    [-.022,.11,0,.33,.32],[-.046,.23,.025,.225,.225],
    [-.065,.32,.055,.11,.12],[-.074,.375,.075,.005,.005]],
    (j,i)=>j<=3?stone:(i<2||i>=30?cream:ink));
  for(const s of [-1,1]){
    b.oval(s*.163,-.022,-.353,.055,.018,.03,ink);
    b.tube([s*.1,-.16,-.299],[s*.285,-.108,-.19],.018,.038,ink,8);
    b.tube([s*.285,-.108,-.19],[s*.32,-.045,-.135],.038,.004,ink,8);
  }
  b.tube([0,-.079,-.235],[0,-.066,-.55],.165,.077,stone,16);
  b.oval(0,-.058,-.55,.096,.076,.067,ink);
  b.at();
}
