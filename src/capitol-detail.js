// The permanent skyline has a complete dome and wings. These street-level
// and mid-distance details share the neighbouring shop LODs instead of being
// drawn from campus, adding film-grade Beaux-Arts stonework, porticos,
// corner pavilions, 36-column drum colonnade, ribbed dome, lantern and statue.
import {PI} from './geo.js';
import {shrubs} from './landmark-planting.js';
import order from './capitol-order.json' with {type:'json'};
import {arch,leafDoor} from './landmark-kit.js';
import {CUT_STONE,GLASS,BRONZE,COLUMN,GRANITE,MILK_GLASS,STAIR,SHELTERED} from './landmark-surfaces.js';
import {square} from './capitol-square.js';
import {
  cornerPavilion,capitolCrown,
  GRANITE_TRIM,GRANITE_LIGHT,GRANITE_BODY,GRANITE_BASE,GRANITE_SHADE,GRANITE_DEEP,BRONZE_DARK
} from './capitol-dome.js';

const ivory=GRANITE_TRIM,granite=GRANITE_BASE,shadow=GRANITE_DEEP,bronze=BRONZE_DARK;
const CUT_SHELTER=CUT_STONE+SHELTERED;
const BRONZE_SHELTER=BRONZE+SHELTERED;

function relief(m,near){
  // Deeply shadowed recessed granite tympanum backing + sculpted classical
  // allegorical composition (Knowledge / Justice / Liberty) in bold relief.
  const pale=GRANITE_TRIM,mid=GRANITE_BODY,low=GRANITE_SHADE;
  m.tri([-10.55,22.46,67.44],[10.55,22.46,67.44],[0,26.52,67.44],0x9e988e,CUT_SHELTER);
  const figure=(x,h,seat,lean,side)=>{
    const at=(u,v,d=.12)=>[x+side*u*h,22.54+v*h,67.52+d*h];
    const limb=(a,b,r,t)=>m.tube(at(...a),at(...b),r*h,t*h,mid,6,CUT_STONE);
    const base=seat?.36:.05,waist=seat?.5:.49;
    const top=lean+.01;
    m.oval(...at(top,.91,.045),h*.066,h*.082,h*.078,pale,7,4,CUT_STONE);
    m.oval(...at(top,.948,.032),h*.076,h*.054,h*.07,mid,7,3,CUT_STONE);
    limb([lean,.79,.038],[top,.883,.038],.06,.038);
    limb([lean,.764,.045],[0,waist,.042],.136,.096);
    for(const s of [-1,1]){
      const arm=[lean+s*.122,.79,.042];
      const bend=[lean+s*.176,.675,.076];
      const hand=[s*(seat?.29:.27),s===1?.682:.574,.112];
      limb(arm,bend,.058,.041);
      limb(bend,hand,.041,.027);
      m.oval(...at(...hand),.035*h,.035*h,.035*h,pale,5,3,CUT_STONE)
    }
    const width=seat?.23:.142;
    for(let i=0;i<7;i++){
      const hem=k=>at((k/7-.5)*width*2,base+(k%2)*.02,.07+.055*(k%2));
      const belt=k=>at((k/7-.5)*.21,waist+.09,.066+.042*(k%2));
      const points=[hem(i),hem(i+1),belt(i+1),belt(i)];
      m.quad(...(side>0?points:points.reverse()),i%2?mid:pale,CUT_STONE)
    }
    if(seat){
      m.box(x,22.54+h*.18,67.56,h*.32,h*.36,.44,low,CUT_STONE);
      for(const s of [-1,1]){
        const knee=[.223,.371,.115+s*.038];
        limb([0,.42,.06],knee,.088,.07);
        limb(knee,[.23+s*.051,.062,.125],.062,.042);
        limb([.23+s*.051,.062,.125],[.34+s*.051,.041,.125],.042,.035)
      }
    }
    if(near)m.tube(at(-.11+lean,.79,.12),at(.11+lean,.704,.112),h*.026,h*.019,pale,6,CUT_STONE)
  };
  m.box(0,22.56,67.56,21.2,.24,.46,granite,CUT_STONE);
  figure(0,3.62,false,0,1);
  for(const s of [-1,1]){
    figure(s*1.92,2.94,true,-.09,-s);
    figure(s*3.3,2.36,false,.038,-s);
    figure(s*4.24,2.0,false,.095,-s);
    figure(s*5.42,1.62,true,.045,-s);
    m.tube([s*6.25,23.22,67.64],[s*8.04,22.74,67.65],.30,.15,mid,7,CUT_STONE);
    m.oval(s*6.1,23.46,67.69,.168,.205,.175,pale,6,3,CUT_STONE);
    // Inner raking bed molding framing the tympanum recess
    m.tube([0,26.46,67.54],[s*10.65,22.50,67.54],.11,.11,ivory,6,CUT_STONE)
  }
}

function bay(m,x,z,y,h,near){
  // Deeply shadowed stone reveal box + reflective glazing + bronze muntins
  m.box(x,y,z+.02,2.38,h+.24,.24,shadow,CUT_SHELTER);
  m.panel(x,y,z+.15,2.04,h,0x8e9798,GLASS);
  for(const d of [-.52,0,.52])m.panel(x+d,y,z+.19,.053,h,bronze,BRONZE_SHELTER);
  for(const d of [-.23,.215])m.panel(x,y+h*d,z+.195,2.04,.087,bronze,BRONZE_SHELTER);
  m.box(x,y-h*.5-.10,z+.20,2.56,.18,.42,ivory,CUT_SHELTER);
  if(near){
    for(const s of [-1,1])m.box(x+s*1.23,y,z+.16,.20,h+.26,.26,granite,CUT_SHELTER);
    m.box(x,y+h*.5+.13,z+.18,2.80,.20,.42,ivory,CUT_SHELTER)
  }
}

// Blender export, one fluted Corinthian column reused on all porticoes.
const [xyz,faces]=order;
const points=Array.from({length:xyz.length/3},(_,i)=>xyz.slice(3*i,3*i+3).map(v=>v/1000));
function column(m,x){
  const p=points.map(([u,y,v])=>[x+u,y,66.58+v]);
  for(let i=0;i<faces.length;i+=4){
    const a=p[faces[i]],b=p[faces[i+1]],c=p[faces[i+2]],d=p[faces[i+3]];
    const color=a[1]<17.6?GRANITE_LIGHT:a[1]<18.45?GRANITE_SHADE:GRANITE_BODY;
    m.quad(a,b,c,d,color,CUT_STONE,.51,.87)
  }
}

function podium(m,near){
  // Dressed Bethel granite backing wall inside the deep portico recess
  m.panel(0,12.40,62.14,23.90,14.84,GRANITE_BODY,GRANITE,8,5);
  // Inner flanking cheek walls of the portico recess (closing off the core box)
  for(const s of [-1,1]){
    const xw=s*11.90;
    // Facing inward toward the portico recess
    if(s>0){
      m.quad([xw,5.0,67.38],[xw,5.0,62.14],[xw,19.78,62.14],[xw,19.78,67.38],GRANITE_BODY,GRANITE,2,5);
    }else{
      m.quad([xw,5.0,62.14],[xw,5.0,67.38],[xw,19.78,67.38],[xw,19.78,62.14],GRANITE_BODY,GRANITE,2,5);
    }
    // Sheltered corner pilasters & horizontal stringcourses on inner portico walls
    m.box(s*11.78,12.40,62.42,.38,14.70,.68,GRANITE_LIGHT,CUT_SHELTER);
    m.box(s*11.78,12.40,65.20,.26,14.70,.52,GRANITE_LIGHT,CUT_SHELTER);
    for(const cy of [10.4,15.3,19.55])m.box(s*11.78,cy,64.76,.32,.22,5.16,GRANITE_TRIM,CUT_SHELTER);
  }
  // Coffered granite portico soffit ceiling (SHELTERED so snow never lands under it!)
  m.box(0,19.76,64.76,24.16,.24,5.32,GRANITE_SHADE,CUT_SHELTER);
  if(near){
    for(let k=-2;k<=2;k++){
      m.box(k*4,19.60,64.60,3.15,.16,3.40,GRANITE_DEEP,CUT_SHELTER);
      m.box(k*4,19.65,64.60,2.55,.10,2.75,GRANITE_BASE,CUT_SHELTER);
    }
  }

  for(let k=-2;k<=2;k++){
    const x=k*4,z=62.18;
    bay(m,x,z,7.27,3.63,near);
    bay(m,x,z,12.2,2.99,near);
    arch(m,x,13.69,z+.20,1.02,.30,GRANITE_LIGHT,near?11:7);
    const aSeg=near?10:6;
    for(let j=0;j<aSeg;j++){
      const p=i=>[x+Math.cos(i*PI/aSeg),13.69+Math.sin(i*PI/aSeg),z+.15];
      m.tri([x,13.69,z+.15],p(j),p(j+1),0x6b7477,GLASS)
    }
    if(near){
      // Radial bronze fanlight muntins inside the 3rd-story arch
      for(let j=1;j<4;j++){
        const a=j*PI/4;
        m.tube([x,13.69,z+.19],[x+Math.cos(a)*.98,13.69+Math.sin(a)*.98,z+.19],.026,.026,bronze,4,BRONZE_SHELTER);
      }
    }
    // 4th story paired recessed windows
    for(const s of [-1,1]){
      m.box(x+s*.57,17.05,z+.06,1.04,2.58,.18,shadow,CUT_SHELTER);
      m.panel(x+s*.57,17.05,z+.16,.92,2.45,0x7b8383,GLASS);
      m.panel(x+s*.57,17.25,z+.19,.95,.078,bronze,BRONZE_SHELTER);
      // 2nd story triangular pediment molding
      m.tube([x,10.10,z+.32],[x+s*1.42,9.50,z+.32],.10,.11,ivory,5,CUT_SHELTER);
      // Fluted engaged pilaster between bays
      m.box(x+s*1.90,12.40,z+.12,.54,14.32,.34,GRANITE_LIGHT,CUT_SHELTER);
      if(near){
        m.box(x+s*1.90,5.28,z+.16,.68,.40,.42,GRANITE_TRIM,CUT_SHELTER);
        m.box(x+s*1.90,19.35,z+.16,.72,.44,.44,GRANITE_TRIM,CUT_SHELTER);
      }
    }
    m.tri([x-1.36,9.48,z+.24],[x+1.36,9.48,z+.24],[x,10.08,z+.24],GRANITE_SHADE,CUT_SHELTER);
    m.box(x,15.72,z+.18,2.24,.16,.34,ivory,CUT_SHELTER);
    m.box(x,18.42,z+.18,2.30,.18,.36,ivory,CUT_SHELTER);
    // Bronze balcony balustrade on 2nd story bays
    m.box(x,5.86,z+.52,2.6,.085,.09,bronze,BRONZE_SHELTER);
    if(near)for(let j=-6;j<=6;j++)m.panel(x+j*.2,5.51,z+.53,.037,.69,bronze,BRONZE_SHELTER)
  }

  // Flanking blind ashlar granite returns + corner quoins + cornice + balustrade
  for(const s of [-1,1]){
    const x=s*15.76,z=62.14;
    m.panel(x,10.02,z,7.68,20.02,GRANITE_BODY,GRANITE,3,7);
    for(let j=1;j<32;j++)m.panel(x,j*.61,z+.04,7.66,j<8?.042:.018,GRANITE_SHADE);
    // Dressed corner quoins on outer wing edges (x = ±19.42)
    if(near){
      for(let j=0;j<24;j++){
        const qy=.55+j*.80,qw=j%2?.68:1.08;
        m.box(s*(19.62-qw*.5),qy,z+.09,qw,.66,.18,j%2?GRANITE_LIGHT:GRANITE_TRIM,CUT_STONE);
      }
    }
    for(const [y,h,d] of [[1.08,.26,.54],[4.98,.28,.64],[12.55,.22,.40],[19.68,.30,.58],[20.32,.22,.50],[21.52,.32,.86],[21.84,.20,.96]])
      m.box(x,y,z+.12,7.88,h,d,ivory,CUT_STONE);
    if(near){
      for(let j=-5;j<=5;j++)m.box(x+j*.66,21.24,z+.32,.28,.24,.34,ivory,CUT_STONE);
    }
    // Rooftop stone balustrade wrapping the flanking returns
    m.box(x,22.06,z-.06,7.92,.24,.56,granite,CUT_STONE);
    m.box(x,23.12,z-.06,7.96,.18,.62,ivory,CUT_STONE);
    const step=near?.38:.76;
    for(let u=-3.0;u<=3.01;u+=step)m.cyl(x+u,22.60,z-.06,.075,.86,ivory,near?6:4,.065,CUT_STONE,false);
    for(const d of [-3.36,3.36]){
      m.box(x+d,22.58,z-.06,1.18,1.28,.64,granite,CUT_STONE);
      m.box(x+d,23.26,z-.06,1.32,.14,.74,ivory,CUT_STONE);
    }
  }
}

function frontage(m,near){
  // Stepped granite stylobate (exact step coordinates preserved for stair collision tests!)
  for(let j=0;j<8;j++){
    const z=j?68+.3*(j-.5):67.675,y=.72-.145*j;
    m.box(0,y-.45,z,18.6,.9,j?.3:.65,granite,STAIR,1.75,true);
    m.panel(0,y-.117,z+(j?.151:.326),18.6,.04,shadow)
  }
  // Entrance cheek walls & molded stone plinth caps
  for(const s of [-1,1]){
    m.box(s*9.75,.14,68.83,1,1.89,2.96,granite,GRANITE,1.8);
    m.box(s*9.75,1.15,68.83,1.16,.18,3.06,ivory,CUT_STONE);
    m.box(s*9.75,1.32,70.05,.72,.20,.72,GRANITE_LIGHT,CUT_STONE);
  }
  // Rusticated Bethel granite ground base across portico front & both basement side returns
  m.panel(0,2.50,67.40,24.24,5.02,GRANITE_BASE,GRANITE-.25,10,3);
  for(let j=1;j<=8;j++)m.panel(0,.56*j,67.43,24.20,.055,GRANITE_SHADE);
  for(const s of [-1,1]){
    // Side faces of the projecting portico basement (z = 62.12..67.42, x = ±12.13)
    const xb=s*12.13;
    if(s>0)m.quad([xb,0,67.42],[xb,0,62.12],[xb,5.02,62.12],[xb,5.02,67.42],GRANITE_BASE,GRANITE-.25,3,3);
    else m.quad([xb,0,62.12],[xb,0,67.42],[xb,5.02,67.42],[xb,5.02,62.12],GRANITE_BASE,GRANITE-.25,3,3);
    // Corner quoins at portico basement edges
    if(near){
      for(let j=0;j<6;j++){
        const qy=.56+j*.74,qw=j%2?.58:.92;
        m.box(s*(12.13-qw*.5),qy,67.46,qw,.60,.16,GRANITE_LIGHT,CUT_STONE);
      }
    }
    // Side faces of the portico entablature (y = 19.70..22.45, x = ±12.16)
    m.box(s*12.12,21.02,64.78,.28,2.58,5.42,GRANITE_BODY,GRANITE,2);
    m.box(s*12.22,19.86,64.78,.36,.28,5.60,ivory,CUT_STONE);
    m.box(s*12.26,22.02,64.78,.54,.36,5.88,ivory,CUT_STONE);
  }
  // Three monumental recessed oak & bronze doorways with radiating stone voussoirs
  for(const x of [-3.85,0,3.85]){
    m.box(x,2.14,67.40,2.52,3.04,.22,shadow,CUT_SHELTER);
    leafDoor(m,x,.72,67.46,2.15,2.84,2,0x4e2a20);
    for(let j=-2;j<=2;j++)m.box(x+j*.49,3.87,67.54,.45,.55-.05*Math.abs(j),.28,granite,CUT_STONE);
    m.box(x,4.24,67.54,2.68,.16,.34,ivory,CUT_STONE);
  }
  // Flanking bronze-grilled ground-floor windows
  for(const x of [-8,8]){
    m.box(x,2.56,67.42,1.52,1.96,.18,shadow,CUT_SHELTER);
    m.panel(x,2.56,67.52,1.32,1.78,0x636262,GLASS);
    for(let j=-3;j<=3;j++)m.panel(x+j*.21,2.56,67.56,.038,1.86,bronze,BRONZE);
    m.box(x,1.60,67.56,1.74,.18,.36,ivory,CUT_STONE);
    m.box(x,3.56,67.56,1.74,.20,.34,GRANITE_LIGHT,CUT_STONE);
  }
  // Portico stylobate cornice & layered 3-part classical entablature
  for(const [y,h,d,c] of [
    [1.06,.20,.36,ivory],
    [4.56,.24,.36,GRANITE_LIGHT],[4.92,.28,.58,ivory],
    [19.86,.32,.66,ivory],[20.32,.20,.58,GRANITE_LIGHT],
    [20.88,.96,.40,GRANITE_BODY],[21.56,.26,.68,GRANITE_SHADE],
    [22.02,.32,.92,ivory],[22.36,.22,1.04,ivory]
  ])m.box(0,y,67.38,24.64,h,d,c,CUT_STONE);

  // 6 Tall Fluted Corinthian Portico Columns
  for(let i=-2.5;i<=2.5;i++){
    const x=i*4;
    if(near)column(m,x);
    else{
      m.cyl(x,5.42,66.58,.96,.48,GRANITE_LIGHT,10,.86,CUT_STONE);
      m.cyl(x,11.96,66.58,.78,12.86,GRANITE_LIGHT,10,.65,COLUMN,false);
      m.cyl(x,18.62,66.58,.68,.84,GRANITE_LIGHT,10,.98,CUT_STONE);
    }
    m.box(x,5.14,66.58,2.22,.30,2.22,granite,CUT_STONE);
    m.box(x,19.18,66.58,2.20,.76,2.20,ivory,CUT_STONE);
    m.box(x,19.56,66.58,2.38,.20,2.38,granite,CUT_STONE)
  }
  // Stepped classical raking cornice + dentils + corner & apex acroteria
  for(const s of [-1,1]){
    for(let j=0;j<14;j++)m.box(s*(j+.5)*.82,26.02-j*.315,67.62,.34,.28,.44,GRANITE_LIGHT,CUT_STONE);
    m.tube([0,27.28,67.54],[s*12.42,22.48,67.54],.24,.22,ivory,8,CUT_STONE);
    m.tube([0,27.46,67.74],[s*12.56,22.60,67.74],.18,.16,ivory,6,CUT_STONE);
    // Corner acroterion pedestal
    m.box(s*12.35,22.92,67.52,.92,.72,.82,ivory,CUT_STONE);
  }
  // Apex acroterion ornament
  m.box(0,27.58,67.52,1.18,.52,.82,ivory,CUT_STONE);
  m.oval(0,28.08,67.54,.44,.42,.26,GRANITE_TRIM,7,4,CUT_STONE);

  relief(m,near);
  podium(m,near);
  if(near)for(let i=-18;i<=18;i++)m.box(i*.64,21.66,67.64,.32,.28,.44,ivory,CUT_STONE)
}

// Complete side elevation of one wing face (from corner pavilion v=28.9 to outer
// front corner v=62.15), rendered in Bethel Vermont granite with rusticated base,
// 7 deep recessed 3-story window bays, pilasters, quoins, cornice & balustrade.
function wingSideWall(m,sign,near){
  const z=19.63;
  const xMin=sign>0?28.90:-62.15,xMax=sign>0?62.15:-28.90;
  const mid=(xMin+xMax)*.5,span=xMax-xMin;
  // Rusticated granite ground base (y = -0.6..5.22)
  m.panel(mid,2.31,z,span,5.82,GRANITE_BASE,GRANITE-.25,13,3);
  if(near){
    for(let j=1;j<=7;j++)m.panel(mid,.56*j+.72,z+.025,span,.035,GRANITE_SHADE);
  }
  // Main Bethel granite ashlar facade (y = 5.22..19.65)
  m.panel(mid,12.435,z,span,14.43,GRANITE_BODY,GRANITE,12,5);
  // Horizontal belt courses, water-table, and full projecting classical entablature
  for(const [y,h,d,c] of [
    [1.06,.26,.36,ivory],
    [5.14,.30,.46,ivory],
    [12.55,.24,.36,GRANITE_LIGHT],
    [19.68,.30,.44,ivory],
    [20.28,.20,.38,GRANITE_LIGHT],
    [20.84,.94,.26,GRANITE_BODY],
    [21.46,.28,.64,GRANITE_SHADE],
    [21.78,.28,.82,ivory]
  ])m.box(mid,y,z+.08,span+.12,h,d,c,CUT_STONE);

  // Dentils under projecting wing side cornice
  if(near){
    const nD=Math.floor(span/.95);
    for(let k=0;k<=nD;k++){
      const dx=xMin+.45+k*(span-.90)/nD;
      m.box(dx,21.26,z+.28,.28,.24,.32,ivory,CUT_STONE);
    }
  }
  // Horizontal ashlar course seams on the blind outer return bay (matching front returns)
  if(near){
    const blindMid=sign*59.45;
    for(let j=9;j<32;j++)m.panel(blindMid,j*.61,z+.025,5.1,.018,GRANITE_SHADE);
  }

  // Dressed corner quoins at the outer wing corner (v = 62.15)
  const outerEdge=sign>0?62.15:-62.15;
  if(near){
    for(let j=0;j<24;j++){
      const qy=.55+j*.80,qw=j%2?.68:1.08;
      m.box(outerEdge-sign*qw*.5,qy,z+.09,qw,.66,.18,j%2?GRANITE_LIGHT:GRANITE_TRIM,CUT_STONE);
    }
  }

  // 7 Deeply Recessed 3-Story Beaux-Arts Window Bays + Engaged Pilasters (v = 30.8..54.8)
  for(let i=0;i<7;i++){
    const wx=sign*(30.8+i*4.0);
    // Ground floor recessed window (y = 2.90, h = 2.52)
    m.box(wx,2.90,z+.02,2.24,2.68,.20,shadow,CUT_SHELTER);
    m.panel(wx,2.90,z+.13,1.90,2.40,0x848d8e,GLASS);
    m.box(wx,1.62,z+.18,2.44,.18,.34,ivory,CUT_STONE);
    m.box(wx,4.24,z+.16,2.42,.20,.30,GRANITE_LIGHT,CUT_STONE);
    // 2nd story tall arched Beaux-Arts window (y = 8.65, h = 4.03 + semicircular arch)
    m.box(wx,8.65,z+.02,2.32,4.16,.22,shadow,CUT_SHELTER);
    m.panel(wx,8.65,z+.14,1.94,3.96,0x8d9798,GLASS);
    const aSeg=near?10:6;
    for(let k=0;k<aSeg;k++){
      const p=q=>[wx+Math.cos(q*PI/aSeg)*.97,10.63+Math.sin(q*PI/aSeg)*.97,z+.14];
      m.tri([wx,10.63,z+.14],p(k),p(k+1),0x6f797c,GLASS);
    }
    arch(m,wx,10.63,z+.17,.99,.29,ivory,aSeg);
    m.box(wx,6.58,z+.20,2.56,.20,.40,ivory,CUT_STONE);
    // 3rd story rectangular pedimented/molded window (y = 15.62, h = 3.44)
    m.box(wx,15.62,z+.02,2.28,3.56,.22,shadow,CUT_SHELTER);
    m.panel(wx,15.62,z+.14,1.94,3.34,0x8d9798,GLASS);
    m.box(wx,13.86,z+.18,2.48,.18,.36,ivory,CUT_STONE);
    m.box(wx,17.44,z+.20,2.60,.22,.42,ivory,CUT_STONE);

    if(near){
      // Molded stone jambs, bronze mullions & 3rd-story window pediment hoods
      for(const s of [-1,1]){
        m.box(wx+s*1.12,8.65,z+.16,.22,4.04,.22,GRANITE_LIGHT,CUT_STONE);
        m.box(wx+s*.82,6.32,z+.24,.18,.40,.26,granite,CUT_STONE);
        m.box(wx+s*1.10,15.62,z+.15,.22,3.42,.20,GRANITE_LIGHT,CUT_STONE);
        m.tube([wx,18.06,z+.28],[wx+s*1.28,17.52,z+.28],.085,.085,ivory,5,CUT_STONE);
      }
      m.tri([wx-1.18,17.52,z+.22],[wx+1.18,17.52,z+.22],[wx,18.00,z+.22],GRANITE_SHADE,CUT_STONE);
      for(const [wy,wh] of [[2.90,2.40],[8.65,3.96],[15.62,3.34]]){
        m.panel(wx,wy,z+.18,.062,wh,bronze,BRONZE);
        m.panel(wx,wy+.28,z+.18,1.94,.072,bronze,BRONZE);
      }
      m.panel(wx,10.63,z+.18,1.96,.085,bronze,BRONZE);
    }
    // Engaged granite pilaster separating bays (between windows)
    if(i<6){
      const px=wx+sign*2.0;
      m.box(px,12.40,z+.12,.68,14.20,.26,GRANITE_LIGHT,CUT_STONE);
      if(near){
        m.box(px,5.42,z+.16,.84,.36,.34,ivory,CUT_STONE);
        m.box(px,19.34,z+.16,.88,.42,.36,ivory,CUT_STONE);
      }
    }
  }
  // Rusticated border pilaster separating window zone from blind outer return bay
  const endPil=sign*56.85;
  m.box(endPil,12.40,z+.14,.86,14.25,.30,GRANITE_LIGHT,CUT_STONE);

  // Continuous Rooftop Balustrade Parapet wrapping the entire wing side (y = 21.92..23.26)
  m.box(mid,22.06,z+.02,span+.10,.26,.54,granite,CUT_STONE);
  m.box(mid,23.12,z+.02,span+.14,.18,.62,ivory,CUT_STONE);
  // Solid balustrade pedestals aligned with bay rhythm + ends
  for(const px of [29.4,34.8,42.8,50.8,56.85,61.55]){
    const ux=sign*px;
    m.box(ux,22.58,z+.02,1.10,1.28,.62,granite,CUT_STONE);
    m.box(ux,23.26,z+.02,1.24,.14,.72,ivory,CUT_STONE);
  }
  // Open turned stone balusters between pedestals
  const balStep=near?.58:1.35;
  for(let v=30.3;v<60.8;v+=balStep){
    if([34.8,42.8,50.8,56.85].some(p=>Math.abs(v-p)<.72))continue;
    m.cyl(sign*v,22.60,z+.02,.075,.86,ivory,near?5:4,.065,CUT_STONE,false);
  }
}

// Subtle roof penthouse / skylight ridge massing sitting cleanly behind the
// wing balustrade parapet on each of the 4 wings.
function wingRoofPenthouse(m,near){
  // Low stepped granite roof deck & raised clerestory skylight monitor
  m.box(0,22.55,39.5,25.5,1.25,36.0,0xc4bfb6,CUT_STONE);
  m.box(0,23.85,38.0,14.8,1.55,24.5,GRANITE_BODY,GRANITE,4);
  m.box(0,24.72,38.0,15.3,.22,25.0,ivory,CUT_STONE);
  // Sloped skylight glass crown on monitor
  m.box(0,25.02,38.0,11.6,.48,21.2,0x7d8a8e,GLASS);
  if(near){
    for(let k=-4;k<=4;k++){
      m.box(0,25.28,38.0+k*2.4,11.8,.12,.14,GRANITE_LIGHT,CUT_STONE);
    }
  }
}

// West wing, facing State Street. The stone rail behind the hedges
// separates the entrance garden from the two return flights.
// Exact step, landing, pier & rail coordinates from PR #607 preserved verbatim!
function westGarden(m,w,near){
  for(const s of [-1,1]){
    const box=(u,y,v,b,h,d,c=granite)=>m.box(s*u,y,v,b,h,d,c,CUT_STONE,1.6,true);
    box(16.3,-.28,70.8,20,.83,.69);
    box(16.3,.89,70.8,20,.18,.76,ivory);
    for(let j=0;j<=4;j++){
      box(6.3+5*j,.39,70.8,.78,1.33,.79);
      box(6.3+5*j,1.1,70.8,.94,.16,.93,ivory)
    }
    for(let j=0;j<40;j++){
      const u=6.55+j*.5;
      box(u,.46,70.8,.17,.73,.24);
      if(near)box(u,.35,70.8,.27,.23,.33,ivory)
    }
    for(const v of [72,73])shrubs(m,w,s*17,v,10,13,1.18,120+v,-.32);
    for(const u of [6.3,21.3]){
      m.cyl(s*u,1.63,70.8,.093,.91,bronze,8,.093,BRONZE);
      m.cyl(s*u,2.16,70.8,.37,.23,bronze,8,.21,BRONZE);
      for(const k of [-1,0,1]){
        const y=k?2.52:2.99;
        m.cyl(s*u+k*.33,k?2.21:2.62,70.8,.058,k?.28:.78,bronze,6,.058,BRONZE);
        // MILK_GLASS globes glow warmly at night!
        m.oval(s*u+k*.33,y,70.8,.19,.27,.19,0xfff0cc,8,4,MILK_GLASS)
      }
    }
    // The last landing meets the granite return at u=19.59.
    for(let j=0;j<28;j++){
      const top=3.76-.145*j;
      box(20.95+j*.32,(top-.82)/2,59.5,.32,top+.82,4);
    }
    box(19.89,1.47,59.5,1.8,4.58,4);
    for(const v of [57.5,61.5]){
      for(let j=0;j<28;j++){
        const top=4.56-.145*j;
        box(20.95+j*.32,(top-.82)/2,v,.32,top+.82,.39)
      }
      m.tube([s*20.79,4.64,v],[s*29.75,.58,v],.29,.29,ivory,4,CUT_STONE);
      box(19.89,1.99,v,1.8,5.2,.58);
      box(29.75,.11,v,.69,1.45,.69)
    }
  }
}

export function capitolDetail(m,lod,w){
  if(lod===2)return;
  const near=!lod;
  const {x,z,y,angle}=square;
  for(let i=0;i<4;i++){
    const a=angle+i*PI/2;
    m.at(x,y,z,a);
    frontage(m,near);
    wingRoofPenthouse(m,near);
    if(i===1)westGarden(m,w,near);
    for(const s of [-1,1]){
      // Low planted beds and stone curbs on the walk to the doors.
      const bx=s*8;
      for(const v of [71.8,73.25]){
        m.box(bx,-.25,v,6.3,.44,.19,granite,GRANITE);
        shrubs(m,w,bx,v===71.8?72.25:72.84,5.7,8,.89,381+i*50+v*20,-.19)
      }
      for(const u of [-3,3])m.box(bx+u,-.24,72.5,.25,.46,1.55,granite,GRANITE);
      for(const u of [2,6]){
        const xx=s*u;
        m.cyl(xx,1.39,67.97,.062,1.52,bronze,8,.062,BRONZE);
        m.cyl(xx,2.16,67.97,.19,.22,bronze,8,.19,BRONZE);
        // MILK_GLASS entrance lamp globes glow warmly at night!
        m.oval(xx,2.48,67.97,.227,.313,.227,0xfff2d2,8,5,MILK_GLASS);
        m.cyl(xx,2.83,67.97,.21,.16,bronze,8,.06,BRONZE)
      }
    }
    // Both flanking wing side elevations facing +z in frame `a`
    wingSideWall(m,-1,near);
    wingSideWall(m,1,near);
    // Curved Beaux-Arts corner pavilion centered at local (19.62, 19.62), facing diagonal
    const c=Math.cos(a),sn=Math.sin(a);
    m.at(x+19.62*(c-sn),y,z+19.62*(sn+c),a-PI/4);
    cornerPavilion(m,near);
  }
  // Iconic 284-ft drum, 4 diagonal statuary groups, 36-column Corinthian colonnade,
  // 16-ribbed granite dome, 16 oculus dormers, 12-column glowing lantern & gilded statue
  capitolCrown(m,x,y,z,angle,near);

  // Flagstaff on the State Street pediment.
  m.at(x,y,z,angle+PI/2);
  m.tube([0,27.5,66],[0,37,66],.072,.043,granite,7,BRONZE);
  for(const [top,n] of [[36.9,13],[34.65,1]]){
    for(let j=0;j<n;j++)for(let i=0;i<7;i++){
      const p=(k,row)=>[-k*.42,top-row*1.51/n-.24*k/7+.13*Math.sin(k*1.2),66+.31*Math.sin(k*.9)];
      const color=n===1||i<3&&j<7?0x294476:j%2?ivory:0xb72433;
      m.quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),color)
    }
  }
  m.at()
}
