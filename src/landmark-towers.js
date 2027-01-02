import {PI,TAU} from './geo.js';
import {rgb,unit} from './mesh.js';
import {hipRoof,cornice,entrance,archedEntry,plaque,steps,limestone,iron} from './landmark-kit.js';

const ashlar=0xf6e8ce,shadow=0x756959;

// Washburn's silver dome sits on its own cylindrical drum above a short
// limestone building. The slot cover and raised guide rails cross the crown.
function dome(m,x,y,z,lod){
  const n=[40,26,16][lod],r=5.458,h=5.253;
  m.at(x,y,z,.014);
  for(let i=0;i<n;i++){
    const next=(i+1)*TAU/n,t=i*TAU/n;
    const point=(a,v)=>[r*Math.sin(a),v,r*Math.cos(a)];
    m.quad(point(t,-2.99),point(next,-2.99),point(next,0),point(t,0),ashlar,9,10/n,1,i*10/n)
  }
  m.cyl(0,-.498,0,5.624,.262,0x8f908c,n,5.62,0,false);
  m.cyl(0,-.118,0,5.584,.576,0xc5c6c0,n,5.624,0,false);
  m.oval(0,.122,0,5.595,h,5.595,0xe5e5de,n,[11,8,4][lod],0,.5);
  if(lod===2)return;
  const pt=(a,u,w=0)=>[u,(h+w)*Math.sin(a)+.161,(5.595+w)*Math.cos(a)];
  const k=lod===0?25:14;
  for(let i=0;i<k;i++){
    const a=i*PI/k,b=(i+1)*PI/k;
    m.quad(pt(a,-.919),pt(a,.919),pt(b,.919),pt(b,-.919),0xc3cac8);
    for(let s of [-1,1]){
      m.tube(pt(a,s*1.11,-.045),pt(b,s*1.11,-.045),.084,.084,0x858f91,5);
      m.tube(pt(a,s*.964,.032),pt(b,s*.964,.032),.13,.13,0xe1e4e2,5)
    }
  }
  if(lod===0)for(let j=1;j<=16;j++){
    const a=j*TAU/18;
    if(j===9)continue;
    m.at(x,y,z,a+.014);
    const p=t=>[0,.128+h*Math.sin(t),5.596*Math.cos(t)];
    for(let k=0;k<9;k++)m.tube(p(k*.14),p((k+1)*.14),.017,.017,0xb1b7b8,3)
  }
}
export function observatory(m,b,w,lod){
  const y=b[3],a=.012;
  m.at(-736,y,99.254,a);
  m.box(0,6.433,-4.464,10.483,1.957,8.934,ashlar,9,3.57);
  m.box(0,7.373,-4.487,10.981,.347,9.231,0xcdbfa7);
  for(const s of [-1,1]){
    const x=s<0?-9.527:9.148,d=s<0?8.491:7.783;
    hipRoof(m,x,5.764,-5.028,d+.116,8.79,1.783,0xd7d1ba,13,.311);
    m.box(x,5.576,-.827,d+.161,.345,.482,limestone)
  }
  hipRoof(m,22.817,5.768,-10.783,10.732,16.883,1.766,0xc1c5b2,13,.973);
  hipRoof(m,15.155,5.733,-6.024,5.693,4.587,.797,0xc9ccbe,13,.282);
  if(lod<2){
    cornice(m,0,7.298,.134,10.799,limestone);
    for(let s of [-1,1]){
      m.panel(s*3.492,3.074,.107,2.531,4.681,0xf4ebe4,16);
      m.box(s*3.492,1.197,.156,1.889,.144,.316,limestone);
      m.box(s*3.492,4.916,.156,1.912,.236,.352,limestone);
      m.box(s*4.977,3.742,.073,.517,6.964,.267,0xcdb89d)
    }
    m.box(0,.643,.61,4.46,.799,1.459,0xc7b8a1);
    entrance(m,0,1.021,.153,2.059,3.216,2,limestone);
    m.panel(0,4.864,.183,2.299,.649,0x576365);
    cornice(m,0,5.572,.331,3.506,limestone,.676);
    steps(m,0,1.003,1.285,4.308,5,2.131,.778,true);
    plaque(m,'WASHBURN OBSERVATORY',0,6.344,.206,6.423,.694);
    m.box(-11.325,7.092,-6.133,1.094,3.639,1.099,ashlar,9,3.11);
    m.box(-11.325,8.971,-6.133,1.323,.261,1.34,limestone)
  }
  dome(m,-736,40.411,90.647,lod);
  m.at()
}

function bell(m,x,y,z,s){
  const metal=0x896641;
  for(const [level,r,top,h] of [[0,.532,.439,.116],[.111,.439,.362,.127],[.282,.362,.295,.215],[.469,.295,.288,.166],[.59,.288,.189,.079]])
    m.cyl(x,y+level*s,z,r*s,h*s,metal,8,top*s,0,false);
  m.cyl(x,y-.086*s,z,.067*s,.257*s,0x594229,6);
  m.cyl(x,y+.843*s,z,.088*s,.47*s,0x5b462e,5)
}
export function carillon(m,b,w,lod){
  const stone=0xf7e1bf,trim=0xe0ceb3,y=b[3],a=.146;
  const local=i=>m.at(b.x,y,b.z,a+i*PI/2);
  local(0);
  m.box(0,8.406,0,6.813,19.761,6.818,stone,9,3.385);
  m.box(0,19.116,0,7.163,.743,7.17,trim);
  m.box(0,24.415,0,6.943,.814,6.951,stone,9,3.41);
  for(let side=0;side<4;side++){
    local(side);
    m.box(3.117,8.176,3.135,.92,19.536,.927,stone,9,3.33);
    m.box(3.142,21.346,3.142,.897,7.235,.89,stone,9,3.33);
    m.panel(0,21.746,2.732,6.096,4.914,0x322c25);
    if(lod===2){
      for(const x of [-1.306,0,1.306])m.panel(x,21.739,3.376,.313,4.775,trim);
      continue
    }
    // Wall shafts and the raised corner piers.
    m.box(3.104,4.376,3.105,1.168,10.814,1.156,stone,9,3.32);
    m.box(3.104,9.794,3.105,1.23,.219,1.23,trim);
    m.box(3.13,17.711,3.13,.993,.37,.993,trim);
    m.box(0,1.416,3.439,6.272,.321,.237,trim);
    m.box(0,17.796,3.441,6.496,.266,.26,trim);
    m.box(0,18.355,3.452,6.779,.174,.344,shadow);
    m.box(0,19.341,3.48,7.015,.19,.291,limestone);
    m.box(0,24.012,3.457,7.423,.361,.616,0xcdbc9e);
    m.box(0,24.822,3.459,7.49,.199,.557,trim);
    for(let j=-2;j<=2;j++){
      const x=j*1.574;
      m.box(x,25.262,3.214,j%2===0?.864:.643,j%2===0?.947:.841,.658,stone,9,3.333);
      m.box(x,j%2===0?25.774:25.718,3.214,j%2===0?.974:.771,.094,.759,trim);
      m.box(x,21.682,3.195,.382,4.709,.521,trim);
      m.box(x,21.812,3.406,.166,4.575,.326,0xc4b69e);
      if(j===2)continue;
      if(lod!==0)continue;
      const u=x+.787;
      // The two arcs of a pointed opening meet above each bell.
      const l=23.043;
      for(let s of [-1,1]){
        const p=t=>[u+s*.568*(1-t*t),l+.917*t,3.428];
        for(let k=0;k<4;k++)m.tube(p(k*.25),p((k+1)*.25),.093,.093,trim,4);
        m.tri([u+s*.58,l,3.373],[u+s*.58,24.063,3.373],[u,24.063,3.373],0xcab89a)
      }
      if(lod===0){
        const s=j===0||j===-1?.948:.712;
        bell(m,u,20.236,3.115,s);bell(m,u,21.934,3.115,.581);
        m.box(u,21.21,3.099,1.247,.109,.159,iron);
        m.box(u,22.521,3.099,1.247,.127,.165,iron)
      }
    }
    for(let s of [-1,1])m.box(s*2.56,10.211,3.366,.302,14.659,.416,trim);
    for(let j=0;j<5;j++){
      const h=5.783+2.487*j;
      m.panel(0,h,3.443,.686,1.692,shadow);
      m.panel(0,h,3.454,.421,1.506,0x263237);
      m.box(0,h-.846,3.563,.838,.13,.283,trim)
    }
  }
  if(lod<2){
    local(3);
    archedEntry(m,0,.385,3.447,1.589,2.223,1,trim,0x5a3828);
    steps(m,0,.347,3.719,2.552,3,1.347,.407);
    plaque(m,'CARILLON',0,4.266,3.53,2.756,.468)
  }
  m.at()
}

// The State Street vista was checked against UW's 2026 fall telephoto
// (Fall-Campus-2026-10-07TW-5990). The four porticoes reach 67 m from
// the rotunda. Use those and the 86.7 m peak as scale references, not
// the apparent size of the dome in a long lens. Grade is the 23 m USGS
// downtown hill above Mendota, beyond the walkable elevation grid.
export function capitol(m,b){
  const x=b.x,z=b.z,y=23,tilt=.018;
  // Unified Bethel Vermont white granite tones for the permanent skyline mesh.
  // Outer shells stay slightly inset inside capitolDetail so LOD 0/1 overlays
  // have zero z-fighting while the >328 m distant skyline stays crisp and lean.
  const stone=0xe6e2da,light=0xf4f1ea,recess=0xb4aea4,shade=0x8e887f;
  const start=m.tile.length;
  // At 1.5 km the depth buffer can round two surfaces a metre apart
  // to the same value. Cut openings into the wall instead of laying
  // panes over it. Shape the columns with three shaded facets.
  const shaft=(u,t,lo,hi,r)=>{
    for(let k=0;k<3;k++){
      const a=u+(k-1.5)*r*.67,f=a+.67*r;
      const back=t-r*.57,L=k===0?back:t,R=k===2?back:t;
      m.quad([a,lo,L],[f,lo,R],[f,hi,R],[a,hi,L],
        [0xc4beb4,light,0xe2ddd4][k],0,1,1,0,0,[0,0,1])
    }
  };
  for(let j=0;j<4;j++){
    m.at(x,y,z,j*PI/2+tilt);
    m.box(0,8.53,33.99,39.10,22.94,44.23,0xdfdbd3);
    for(const s of [-1,1])m.box(s*15.72,8.53,59.08,7.62,22.94,5.96,0xdfdbd3);
    m.box(0,20.78,36.99,39.58,1.52,50.56,light);
    hipRoof(m,0,21.54,36.99,37.8,49.4,1.65,0xc6c3bd,0,.28);
    // State Street elevation. The basement reaches the column plinth.
    m.box(0,2.44,64.35,24.12,5.12,5.98,stone);
    m.panel(0,12.41,62.08,23.80,14.74,stone);
    for(let k=-2;k<=2;k++)for(const [h,rise] of [[7.27,3.63],[12.61,3.78],[17.19,2.72]])
      m.panel(k*4,h,62.10,1.91,rise,0x585c60);
    for(let k=-2.5;k<=2.5;k++)shaft(k*4,66.58,5.03,19.65,.54);
    m.box(0,20.86,64.42,24.14,2.24,5.88,stone);
    m.panel(0,22.225,67.38,24.58,.44,light);
    m.tri([-10.42,22.45,67.38],[10.42,22.45,67.38],[0,26.43,67.38],recess);
    for(const s of [-1,1])m.quad(
      [s*12.30,22.45,67.38],[s*10.42,22.45,67.38],[0,26.43,67.38],[0,27.24,67.38],
      light,0,1,1,0,0,[0,0,1]);
    hipRoof(m,0,22.05,59.8,23.8,14.5,4.85,0xc8c5bf,0,0);
    // Round pavilions at the re-entrant corners of the cross (inset under capitolDetail).
    m.cyl(19.62,10.05,19.62,9.02,20.16,stone,12);
    m.oval(19.62,20.12,19.62,8.94,3.30,8.94,0xc8c3bb,12,2,0,.5);
    // Diagonal drum-base statuary pedestal & sculptural silhouettes for distant views.
    const c45=Math.cos(j*PI/2+tilt-PI/4),s45=Math.sin(j*PI/2+tilt-PI/4);
    m.at(x+20.4*(-s45),y,z+20.4*c45,j*PI/2+tilt-PI/4);
    m.box(0,28.8,-.4,4.2,4.0,3.0,stone);
    m.cyl(0,32.9,0,.78,3.6,light,6,.48);
  }
  m.at(x,y,z,tilt);
  // Step the colonnade inward between two projecting cornices. Continuous
  // bands around the drum keep their top and bottom edges closed.
  const profile=(n,levels)=>{
    for(let j=1;j<levels.length;j++){
      const [Y,R]=levels[j-1],[h,r,color]=levels[j];
      if(!color)continue;
      const len=Math.hypot(h-Y,r-R),ny=(R-r)/len,out=(h-Y)/len;
      const co=rgb(color);
      for(let i=0;i<=n;i++){
        const a=(i+.5)*TAU/n,s=Math.sin(a),c=Math.cos(a),normal=[s*out,ny,c*out];
        const k=m.tile.length;
        m.v([s*R,Y,c*R],normal,co,0,0,0);m.v([s*r,h,c*r],normal,co,0,0,0);
        if(i)m.idx.push(k-2,k,k+1,k-2,k+1,k-1)
      }
    }
  };
  const bay=(n,r,bottom,top,sill,lintel,w,wall,glass)=>{
    const half=r*Math.sin(PI/n),t=r*Math.cos(PI/n),side=half-w*.5;
    m.panel(0,(bottom+sill)*.5,t,half*2,sill-bottom,wall);
    m.panel(0,(lintel+top)*.5,t,half*2,top-lintel,wall);
    for(const s of [-1,1])m.panel(s*(half-side*.5),(sill+lintel)*.5,t,side,lintel-sill,wall);
    m.panel(0,(sill+lintel)*.5,t,w,lintel-sill,glass)
  };
  profile(24,[
    [19,23.8],[26.20,23.3,stone],[27.31,16.05,0xc6c1b9],[30.48,16.05],
    [31.31,16.58,light],[31.52,14.02,stone],[42.71,14.02],
    [43.07,16.32,shade],[44.75,16.50,stone],[45.38,16.96,light],
    [45.62,15.62,recess],[47.31,15.58,stone],[47.57,13.74,shade],
    [51.86,13.74],[52.32,14.40,light],[52.62,14.22,shade],
    [55.17,12.66,0xdad5cc],[55.58,12.60,stone]
  ]);
  for(let j=0;j<24;j++){
    m.at(x,y,z,tilt+TAU*j/24);
    bay(24,16.05,27.31,30.48,28.29,29.82,.86,stone,0x666a6c);
    bay(24,14.02,31.52,42.71,32.35,38.62,1.68,0xd6d1c8,0x585c60);
    bay(24,13.74,47.57,51.86,48.6,50.96,1.46,stone,0x52565a);
  }
  // 36-column distant drum colonnade rhythm (slightly inset under capitolDetail's 36 fluted columns).
  for(let j=0;j<36;j++){
    m.at(x,y,z,tilt+TAU*j/36);
    shaft(0,15.98,32.42,41.88,.48);
    m.panel(0,42.26,16.04,1.16,.78,light);
    m.panel(0,32.02,16.04,1.10,.88,stone)
  }
  m.at(x,y,z,tilt);
  // Granite ribs rise to the lantern. Slightly inset under capitolDetail's
  // 16 sculpted 3D stone ribs so distant views stay crisp with zero z-fighting.
  const n=64,rows=14;
  for(let j=0;j<=rows;j++){
    const phi=1.37*j/rows,S=Math.sin(phi),C=Math.cos(phi);
    for(let i=0;i<=n;i++){
      const a=i*TAU/n,s=Math.sin(a),c=Math.cos(a),rib=i%4===0;
      const r=(rib?12.50:12.34)*C,h=55.58+16.21*S;
      const k=m.tile.length;
      m.v([s*r,h,c*r],unit([s*C,S*.777,c*C]),rgb(rib?0xf8f5ee:0xc9c4bc),0,0,0);
      if(i&&j)m.idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
  }
  profile(12,[
    [71.15,2.28],[71.95,3.34,0xc4bfb6],[73.26,2.98,stone],[73.87,2.04,shade],
    [78.95,2.04],[79.28,2.40,stone],[80.56,2.04,0xcac5bc],[81.79,.70,stone],
    [82.01,.66,recess]
  ]);
  for(let i=0;i<12;i++){
    m.at(x,y,z,tilt+i*TAU/12);
    bay(12,2.04,73.87,78.95,74.6,78.0,.62,light,0xbfa478)
  }
  // Wisconsin, the gilded bronze figure (slim distant silhouette inside capitolDetail's sculpted statue).
  m.at(x,y,z,tilt+.42);
  const gold=0xffba2e;
  m.cyl(0,83.68,0,.52,3.26,gold,7,.32,0,false);
  m.tube([.12,84.98,0],[1.42,85.82,.26],.16,.09,0xffcc48,5);
  m.tube([-.24,84.82,0],[-.48,84.56,.34],.15,.11,gold,5);
  m.oval(0,85.86,.02,.22,.28,.24,0xffd258,7,3);
  m.cyl(0,86.38,.02,.18,.34,gold,5,.08);
  // A broad skylight reflection gives pale granite a brighter shadow
  // side than the neighbouring brick. Retain the warm sun on the crown.
  const skylight=(m,end)=>{
    for(let k=start;k<end;k++){
      const i=k*3,lift=1-Math.max(0,m.ns[i+1]);
      m.col[i]*=1+.55*lift;m.col[i+1]*=1+.44*lift;m.col[i+2]*=1+.32*lift
    }
  };
  if(m.editVertices)m.editVertices(start,'light',[.55,.44,.32],skylight);
  else skylight(m,m.tile.length);
  m.at()
}
