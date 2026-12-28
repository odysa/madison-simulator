// Lawn east of Lakeside Steps, facing northwest toward the lakeside path.
export function terraceBadger(b,w){
  const x=92,z=12.5;
  b.at(x,w.altitude(x,z),z,-.65);
  w.circle(x,z,.62,'monument');
  const bronze=0x504039,ink=0x252329,cream=0xf1e2bf,red=0xb52f32;
  b.box(0,-.02,0,1.32,.28,1.04,0xcbb799);
  for(let i=0;i<3;i++){
    const u=i%2?.06:-.04,y=.21+i*.18;
    b.box(u,y,.11,1.02,.15,.65,0xa48660);
    for(const side of [-1,1])b.box(u,y+side*.075,.11,1.08,.03,.7,bronze);
    b.box(u-.51,y,.11,.06,.18,.7,bronze);
  }

  // Seated reader with a red vest and an open book across its lap.
  b.oval(0,.82,.08,.36,.23,.29,bronze);
  b.oval(0,1.13,.06,.37,.42,.29,red);
  b.cyl(0,1.42,.06,.28,.08,cream,12);
  b.oval(0,1.72,0,.44,.37,.36,cream,14,8);
  for(const s of [-1,1]){
    b.oval(s*.31,1.96,.05,.115,.13,.08,ink);
    b.oval(s*.31,1.96,-.005,.073,.084,.04,bronze);
    b.oval(s*.196,1.75,-.245,.127,.225,.104,ink);
    b.oval(s*.17,1.77,-.344,.044,.05,.03,0x100f0e);
    b.oval(s*.17-.01,1.785,-.372,.012,.012,.008,cream,6,4);

    b.oval(s*.245,.77,-.22,.16,.16,.28,bronze);
    b.oval(s*.245,.49,-.33,.13,.305,.125,bronze);
    b.oval(s*.245,.22,-.38,.14,.105,.19,ink);
    b.tube([s*.28,1.28,.04],[s*.415,1.04,-.25],.135,.09,bronze,9);
    b.oval(s*.386,1.04,-.33,.097,.09,.13,ink);
  }
  b.box(0,.966,-.36,.74,.04,.34,0x315451);
  b.box(0,1.016,-.36,.7,.06,.31,cream);
  for(const [l,r] of [[-.35,0],[0,.35]]){
    const page=(u,v)=>[u,1.046+Math.abs(u)*.16,v];
    b.quad(page(l,-.515),page(l,-.205),page(r,-.205),page(r,-.515),cream);
    b.tri([l||r,1.046,-.515],page(l,-.515),page(r,-.515),0xb69760);
  }
  b.oval(0,1.61,-.33,.183,.132,.182,cream);
  b.oval(0,1.64,-.49,.092,.061,.052,ink);
  b.at();
}
