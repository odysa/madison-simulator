// Film-grade Beaux-Arts rotunda drum, 36-column Corinthian colonnade,
// 16-ribbed granite dome, open 12-column lantern cupola, sculpted gilded
// Wisconsin ("Forward") statue, 4 diagonal statuary groups, and 4 curved
// corner pavilions for the Wisconsin State Capitol.
import {PI,TAU} from './geo.js';
import {rgb,shade,unit} from './mesh.js';
import {arch} from './landmark-kit.js';
import {CUT_STONE,GLASS,BRONZE,COLUMN,GRANITE,MILK_GLASS,PATINA,SHELTERED} from './landmark-surfaces.js';

// Unified Bethel Vermont white granite & bronze palette.
export const GRANITE_TRIM=0xf3f0e9;
export const GRANITE_LIGHT=0xebe7df;
export const GRANITE_BODY=0xe1ddd5;
export const GRANITE_BASE=0xd4cfc6;
export const GRANITE_SHADE=0xb6b0a6;
export const GRANITE_DEEP=0x7c766d;
export const BRONZE_DARK=0x39342d;

const CUT_SHELTER=CUT_STONE+SHELTERED;
const BRONZE_SHELTER=BRONZE+SHELTERED;

// Smooth curved band along local +z arc: theta in [a0, a1] with outward normals.
function arcBand(m,r0,r1,y0,y1,a0,a1,steps,color,mat=GRANITE,uScale=1,vScale=1){
  const len=Math.hypot(y1-y0,r1-r0)||1;
  const ny=(r0-r1)/len,out=(y1-y0)/len;
  const co=rgb(color),start=m.tile.length;
  for(let i=0;i<=steps;i++){
    const f=i/steps,t=a0+(a1-a0)*f,s=Math.sin(t),c=Math.cos(t);
    const n=[s*out,ny,c*out];
    m.v([s*r0,y0,c*r0],n,co,f*uScale,0,mat);
    m.v([s*r1,y1,c*r1],n,co,f*uScale,vScale,mat);
    if(i){
      const k=start+2*i;
      m.idx.push(k-2,k,k+1,k-2,k+1,k-1);
    }
  }
}

// Closed full-revolution granite molding profile (with clean normals & stone UVs).
function latheProfile(m,n,levels,mat=CUT_STONE,uRepeat=12){
  for(let j=1;j<levels.length;j++){
    const [Y,R]=levels[j-1],[h,r,color,stepMat]=levels[j];
    if(!color)continue;
    const tile=stepMat??mat;
    const len=Math.hypot(h-Y,r-R)||1,ny=(R-r)/len,out=(h-Y)/len;
    const co=rgb(color),start=m.tile.length;
    const vSpan=Math.max(.25,len/2.2);
    for(let i=0;i<=n;i++){
      const f=i/n,a=f*TAU,s=Math.sin(a),c=Math.cos(a),normal=[s*out,ny,c*out];
      m.v([s*R,Y,c*R],normal,co,f*uRepeat,0,tile);
      m.v([s*r,h,c*r],normal,co,f*uRepeat,vSpan,tile);
      if(i){
        const k=start+2*i;
        m.idx.push(k-2,k,k+1,k-2,k+1,k-1);
      }
    }
  }
}

// Curved Beaux-Arts corner pavilion bridging two adjacent wings.
// Called in a local frame centered at the pavilion axis (19.62, 19.62) with
// +z pointing outward along the 45-degree diagonal.
export function cornerPavilion(m,near){
  const sweep=PI/4+.06;
  const segs=near?14:8;
  // Rusticated granite ground base (y = -0.6..5.22)
  arcBand(m,9.54,9.54,-.6,1.06,-sweep,sweep,segs,GRANITE_BASE,GRANITE-.25,7,1);
  arcBand(m,9.58,9.48,1.06,1.26,-sweep,sweep,segs,GRANITE_LIGHT,CUT_STONE,6,1);
  arcBand(m,9.48,9.48,1.26,4.96,-sweep,sweep,segs,GRANITE_BASE,GRANITE-.25,7,2);
  // Horizontal rustication joints across the curved ground base
  if(near){
    for(let j=1;j<=6;j++){
      const y=1.26+j*.55;
      arcBand(m,9.51,9.51,y-.025,y+.025,-sweep,sweep,segs,GRANITE_SHADE,CUT_STONE,6,1);
    }
  }
  // Belt course / main story water-table cornice (y = 4.96..5.34)
  arcBand(m,9.48,9.68,4.96,5.08,-sweep,sweep,segs,GRANITE_SHADE,CUT_STONE,6,1);
  arcBand(m,9.68,9.68,5.08,5.30,-sweep,sweep,segs,GRANITE_TRIM,CUT_STONE,6,1);
  arcBand(m,9.68,9.38,5.30,5.38,-sweep,sweep,segs,GRANITE_LIGHT,CUT_STONE,6,1);
  // Main curved granite shaft (y = 5.38..19.62)
  arcBand(m,9.38,9.38,5.38,19.62,-sweep,sweep,segs,GRANITE_BODY,GRANITE,6,5);
  // Stringcourse between 2nd & 3rd stories (y = 12.44..12.68)
  arcBand(m,9.38,9.56,12.42,12.50,-sweep,sweep,segs,GRANITE_SHADE,CUT_STONE,6,1);
  arcBand(m,9.56,9.56,12.50,12.66,-sweep,sweep,segs,GRANITE_LIGHT,CUT_STONE,6,1);
  arcBand(m,9.56,9.38,12.66,12.74,-sweep,sweep,segs,GRANITE_LIGHT,CUT_STONE,6,1);
  // Curved classical entablature & projecting dentil cornice (y = 19.62..21.95)
  arcBand(m,9.38,9.54,19.62,20.22,-sweep,sweep,segs,GRANITE_LIGHT,CUT_STONE,6,1);
  arcBand(m,9.54,9.62,20.22,20.38,-sweep,sweep,segs,GRANITE_TRIM,CUT_STONE,6,1);
  arcBand(m,9.50,9.50,20.38,21.22,-sweep,sweep,segs,GRANITE_BODY,GRANITE,6,1);
  arcBand(m,9.50,9.86,21.22,21.52,-sweep,sweep,segs,GRANITE_SHADE,CUT_STONE,6,1);
  arcBand(m,9.86,10.02,21.52,21.86,-sweep,sweep,segs,GRANITE_TRIM,CUT_STONE,6,1);
  arcBand(m,10.02,9.62,21.86,21.98,-sweep,sweep,segs,GRANITE_LIGHT,CUT_STONE,6,1);
  // Curved rooftop balustrade plinth & top rail (y = 21.98..23.22)
  arcBand(m,9.68,9.68,21.98,22.28,-sweep,sweep,segs,GRANITE_BASE,CUT_STONE,6,1);
  arcBand(m,9.68,9.34,22.28,22.34,-sweep,sweep,segs,GRANITE_LIGHT,CUT_STONE,6,1);
  arcBand(m,9.72,9.72,23.02,23.22,-sweep,sweep,segs,GRANITE_TRIM,CUT_STONE,6,1);
  arcBand(m,9.72,9.32,23.22,23.25,-sweep,sweep,segs,GRANITE_TRIM,CUT_STONE,6,1);
  // Stepped curved granite roof cap behind the balustrade
  arcBand(m,9.36,8.45,21.98,23.05,-sweep,sweep,segs,GRANITE_SHADE,CUT_STONE,4,1);
  arcBand(m,8.45,5.2,23.05,24.45,-sweep,sweep,segs,0xc6c1b8,CUT_STONE,4,1);
  arcBand(m,5.2,0.5,24.45,24.85,-sweep,sweep,segs,0xc6c1b8,CUT_STONE,2,1);

  // Place 3 recessed curved-bay windows, 4 engaged fluted columns/pilasters,
  // cornice dentils, and rooftop balusters along the curve.
  const cx=m.x,cy=m.y,cz=m.z,baseCos=m.cos,baseSin=m.sin;
  const baseA=Math.atan2(baseSin,baseCos);
  const atAngle=(theta,r)=>{
    const a=baseA-theta;
    const wx=cx+(r*Math.sin(theta))*baseCos-(r*Math.cos(theta))*baseSin;
    const wz=cz+(r*Math.sin(theta))*baseSin+(r*Math.cos(theta))*baseCos;
    m.at(wx,cy,wz,a);
  };
  // 4 engaged Corinthian columns framing the 3 curved bays
  const colAngles=[-.70,-.24,.24,.70];
  for(const th of colAngles){
    atAngle(th,9.48);
    // Ground-story rusticated pier below column
    m.box(0,3.12,.06,1.18,4.15,.36,GRANITE_BASE,CUT_STONE);
    // Molded column base
    m.box(0,5.52,.10,1.22,.36,.52,GRANITE_LIGHT,CUT_STONE);
    m.cyl(0,5.84,.12,.48,.32,GRANITE_TRIM,near?8:6,.44,CUT_STONE);
    // Engaged fluted shaft
    m.cyl(0,12.25,.12,.43,12.55,GRANITE_LIGHT,near?10:6,.38,COLUMN,false);
    // Corinthian capital + abacus
    m.cyl(0,18.78,.12,.39,.66,GRANITE_LIGHT,near?8:6,.56,CUT_STONE);
    m.box(0,19.34,.12,1.28,.44,.62,GRANITE_TRIM,CUT_STONE);
    // Balustrade pedestal directly above each column
    m.box(0,22.62,.02,1.16,1.32,.56,GRANITE_BASE,CUT_STONE);
    m.box(0,23.26,.02,1.30,.14,.66,GRANITE_TRIM,CUT_STONE);
  }
  // 3 grand recessed window bays (ground, tall arched 2nd, pedimented 3rd)
  for(const th of [-.47,0,.47]){
    atAngle(th,9.40);
    // Ground floor recessed rectangular window
    m.box(0,3.10,.12,2.14,2.42,.24,GRANITE_DEEP,CUT_SHELTER);
    m.panel(0,3.10,.25,1.80,2.14,0x7e8788,GLASS);
    m.box(0,1.84,.26,2.30,.18,.36,GRANITE_TRIM,CUT_STONE);
    m.box(0,4.36,.24,2.34,.22,.32,GRANITE_LIGHT,CUT_STONE);
    if(near){
      for(const dx of [-.45,0,.45])m.panel(dx,3.10,.28,.045,2.14,BRONZE_DARK,BRONZE);
      m.panel(0,3.10,.28,1.80,.05,BRONZE_DARK,BRONZE);
    }
    // 2nd story tall arched Beaux-Arts window (y = 6.6..11.7)
    m.box(0,8.72,.04,2.28,4.16,.24,GRANITE_DEEP,CUT_SHELTER);
    m.panel(0,8.72,.17,1.90,3.92,0x8b9596,GLASS);
    // Semicircular arched fanlight
    for(let k=0;k<(near?10:6);k++){
      const sN=near?10:6;
      const p=q=>[Math.cos(q*PI/sN)*.95,10.68+Math.sin(q*PI/sN)*.95,.17];
      m.tri([0,10.68,.17],p(k),p(k+1),0x6f797c,GLASS);
    }
    arch(m,0,10.68,.20,.96,.29,GRANITE_TRIM,near?11:7);
    // Molded jambs, bronze mullions, projecting sill & console brackets
    for(const s of [-1,1]){
      m.box(s*1.12,8.72,.20,.24,4.08,.24,GRANITE_LIGHT,CUT_STONE);
      if(near)m.box(s*.82,6.42,.30,.18,.42,.28,GRANITE_BASE,CUT_STONE);
    }
    m.box(0,6.68,.26,2.56,.20,.44,GRANITE_TRIM,CUT_STONE);
    if(near){
      m.panel(0,8.72,.21,.06,3.92,BRONZE_DARK,BRONZE);
      m.panel(0,9.55,.21,1.90,.07,BRONZE_DARK,BRONZE);
      m.panel(0,10.68,.21,1.92,.09,BRONZE_DARK,BRONZE);
    }
    // 3rd story pedimented rectangular window (y = 13.8..17.4)
    m.box(0,15.62,.04,2.24,3.48,.24,GRANITE_DEEP,CUT_SHELTER);
    m.panel(0,15.62,.17,1.88,3.26,0x8b9596,GLASS);
    m.box(0,13.90,.24,2.46,.18,.38,GRANITE_TRIM,CUT_STONE);
    m.box(0,17.44,.26,2.58,.22,.44,GRANITE_TRIM,CUT_STONE);
    if(near){
      for(const s of [-1,1]){
        m.box(s*1.08,15.62,.18,.22,3.40,.22,GRANITE_LIGHT,CUT_STONE);
        m.tube([0,18.08,.34],[s*1.28,17.52,.34],.09,.09,GRANITE_TRIM,5,CUT_STONE);
      }
      m.tri([-1.18,17.52,.26],[1.18,17.52,.26],[0,18.02,.26],GRANITE_SHADE,CUT_STONE);
      m.panel(0,15.62,.21,.055,3.26,BRONZE_DARK,BRONZE);
      m.panel(0,15.95,.21,1.88,.065,BRONZE_DARK,BRONZE);
    }
  }
  // Balusters & cornice dentils along the curved arc
  const balCount=near?14:6;
  for(let j=0;j<=balCount;j++){
    const th=-.68+1.36*j/balCount;
    if(colAngles.some(c=>Math.abs(th-c)<.07))continue;
    atAngle(th,9.52);
    m.cyl(0,22.66,0,.075,.72,GRANITE_TRIM,near?5:4,.065,CUT_STONE,false);
  }
  if(near){
    for(let j=-9;j<=9;j++){
      atAngle(j*.082,9.72);
      m.box(0,21.38,0,.20,.24,.32,GRANITE_TRIM,CUT_STONE);
    }
  }
  m.at(cx,cy,cz,baseA);
}

// One of Karl Bitter's 4 iconic diagonal drum-base allegorical sculptural groups
// (Faith, Strength, Prosperity, Knowledge) on a monumental Beaux-Arts pedestal.
// Placed in diagonal frame (+z outward) at r = 20.6, y = 24.5..35.4.
function drumStatuaryGroup(m,near,variant){
  const z0=21.5;
  // Monumental tiered granite pedestal anchored cleanly onto the corner pavilion crown
  m.box(0,26.0,z0-.6,5.4,4.2,4.4,GRANITE_BASE,GRANITE,2.2);
  m.box(0,28.25,z0-.3,5.6,.34,4.6,GRANITE_TRIM,CUT_STONE);
  m.box(0,29.35,z0-.1,4.6,1.95,3.5,GRANITE_BODY,GRANITE,2);
  // Recessed bronze/granite front tablet plaque on pedestal
  m.panel(0,29.35,z0+1.67,2.8,1.20,GRANITE_SHADE,CUT_STONE);
  m.panel(0,29.35,z0+1.70,2.35,.88,BRONZE_DARK,PATINA);
  // Projecting pedestal cornice cap
  m.box(0,30.42,z0-.1,5.1,.30,4.0,GRANITE_TRIM,CUT_STONE);
  m.box(0,30.68,z0-.1,4.4,.24,3.3,GRANITE_LIGHT,CUT_STONE);

  // Sculpted allegorical triad: central towering draped figure + 2 flanking figures
  const stoneHi=0xf7f4ed,stoneMid=GRANITE_LIGHT,stoneLow=GRANITE_SHADE;
  const seg=near?7:5;
  const baseY=30.80;
  // Central enthroned/standing allegorical figure (height ~4.5m -> y = 35.3)
  m.box(0,baseY+.70,z0-.35,1.55,1.4,1.3,stoneLow,CUT_STONE);
  m.cyl(0,baseY+1.22,z0+.08,.68,2.35,stoneMid,seg,.50,CUT_STONE);
  // Vertical sculpted drapery folds on central gown
  for(let k=-2;k<=2;k++){
    m.tube([k*.20,baseY+.12,z0+.64],[k*.15,baseY+2.38,z0+.46],.15,.095,k%2?stoneMid:stoneHi,near?5:4,CUT_STONE);
  }
  // Upper torso, shoulders, neck, classical head & crest
  m.oval(0,baseY+2.90,z0+.08,.54,.68,.38,stoneHi,seg,near?5:3,CUT_STONE);
  m.cyl(0,baseY+3.52,z0+.10,.20,.34,stoneMid,seg,.16,CUT_STONE);
  m.oval(0,baseY+3.92,z0+.12,.28,.36,.30,stoneHi,seg,near?5:3,CUT_STONE);
  m.oval(0,baseY+4.18,z0+.06,.30,.18,.26,stoneMid,seg,3,CUT_STONE);
  // Outstretched/raised sculptural arms (varied subtly across the 4 groups)
  const raise=variant%2?.72:.42;
  m.tube([.46,baseY+3.22,z0+.10],[1.02,baseY+3.24+raise,z0+.52],.18,.12,stoneHi,seg,CUT_STONE);
  m.tube([-.46,baseY+3.22,z0+.10],[-.96,baseY+2.82,z0+.56],.18,.12,stoneHi,seg,CUT_STONE);
  // Bronze symbolic attribute (torch / wreath / globe / shield)
  m.oval(1.06,baseY+3.38+raise,z0+.56,.22,.28,.22,0xc4a25e,near?6:5,4,PATINA);

  // Two flanking seated/leaning attendant figures forming classical pyramid
  for(const s of [-1,1]){
    const fx=s*1.42,fz=z0+.18;
    m.box(fx,baseY+.52,fz-.18,1.02,1.04,1.0,stoneLow,CUT_STONE);
    m.tube([fx,baseY+.22,fz+.26],[fx-s*.20,baseY+1.88,fz+.10],.48,.35,stoneMid,seg,CUT_STONE);
    m.oval(fx-s*.20,baseY+2.24,fz+.14,.38,.46,.30,stoneHi,seg,4,CUT_STONE);
    m.oval(fx-s*.24,baseY+2.88,fz+.16,.23,.30,.24,stoneHi,seg,4,CUT_STONE);
    // Extended knee & leg
    m.tube([fx,baseY+.98,fz+.24],[fx+s*.30,baseY+.72,fz+.74],.24,.17,stoneMid,seg,CUT_STONE);
    m.tube([fx+s*.30,baseY+.72,fz+.74],[fx+s*.38,baseY+.14,fz+.68],.16,.12,stoneLow,seg,CUT_STONE);
    // Inner arm gesturing toward central figure
    if(near){
      m.tube([fx-s*.30,baseY+2.34,fz+.20],[fx-s*.68,baseY+2.72,fz+.40],.13,.09,stoneHi,5,CUT_STONE);
    }
  }
}

// Sculpted gilded bronze Wisconsin ("Forward") statue by Daniel Chester French.
// Local y = 82.08..86.66 -> world y = 105.08..109.66 (within [107, 110] peak test).
function wisconsinStatue(m,near){
  const gHi=0xffdd68,gMid=0xffc234,gLow=0xd8981c;
  const seg=near?10:7;
  // Sculpted circular bronze base collar on top of lantern finial pedestal
  m.cyl(0,82.22,0,.76,.28,gLow,seg,.66,BRONZE);
  // Flowing classical draped skirt (contrapposto lower garment)
  m.cyl(0,82.92,0,.62,1.18,gMid,seg,.48,BRONZE,false);
  m.cyl(0,83.86,0,.48,.78,gHi,seg,.36,BRONZE,false);
  // Carved sculptural drapery ridges catching sunlight around the skirt
  const folds=near?8:5;
  for(let i=0;i<folds;i++){
    const a=i*TAU/folds,s=Math.sin(a),c=Math.cos(a);
    const r0=.58+(i%2?.07:-.02),r1=.37+(i%2?.05:0);
    m.tube([s*r0,82.34,c*r0],[s*r1,84.22,c*r1],.095,.055,i%2?gHi:gMid,near?5:4,BRONZE);
  }
  // Forward-striding knee & mantle fold
  m.tube([.10,83.42,.22],[.14,82.42,.44],.16,.11,gHi,near?6:4,BRONZE);
  // Waisted upper torso, classical draped bodice & broad shoulders
  m.cyl(0,84.66,0,.35,.86,gMid,seg,.42,BRONZE,false);
  m.oval(0,85.16,0,.46,.34,.30,gHi,seg,near?5:3,BRONZE);
  // Diagonal mantle sash across chest
  m.tube([-.32,85.30,.22],[.26,84.28,.34],.10,.085,gHi,near?6:4,BRONZE);
  // Neck & sculpted classical head
  m.cyl(0,85.56,0,.15,.26,gMid,seg,.14,BRONZE,false);
  m.oval(0,85.88,.04,.24,.30,.26,gHi,seg,near?6:4,BRONZE);
  // Sculpted classical helmet & badger crest peaking cleanly at y = 86.66
  m.oval(0,86.14,-.02,.25,.20,.28,gMid,seg,near?5:3,BRONZE);
  m.tube([0,86.26,-.14],[0,86.62,.14],.11,.06,gHi,near?6:4,BRONZE);
  m.oval(0,86.58,.04,.09,.08,.16,gHi,6,3,BRONZE);
  // Right arm extended boldly forward and upward ("Forward")
  m.tube([.34,85.22,.08],[.96,85.56,.24],.15,.11,gHi,near?7:5,BRONZE);
  m.tube([.96,85.56,.24],[1.56,86.02,.32],.11,.075,gHi,near?7:5,BRONZE);
  m.oval(1.64,86.08,.33,.11,.08,.07,gHi,6,3,BRONZE);
  // Flowing drapery sleeve hanging beneath right arm
  m.quad([.34,85.10,.06],[.94,85.46,.22],[.82,84.88,.18],[.32,84.54,.08],gMid,BRONZE);
  // Left arm cradling the badger-topped globe
  m.tube([-.36,85.18,.04],[-.62,84.66,.18],.14,.10,gMid,near?7:5,BRONZE);
  m.tube([-.62,84.66,.18],[-.44,84.60,.46],.10,.08,gHi,near?6:4,BRONZE);
  // Gilded globe + perched eagle/badger crest in left hand
  m.oval(-.44,84.86,.52,.23,.23,.23,gHi,near?9:6,near?5:3,BRONZE);
  m.oval(-.44,85.13,.52,.11,.08,.14,gMid,6,3,BRONZE);
}

// Complete iconic 284-ft Capitol rotunda drum, 4 diagonal statuary groups,
// 36-column Corinthian drum colonnade, 16-ribbed granite dome with oculus dormers,
// open 12-column glowing lantern cupola, and gilded Wisconsin statue.
export function capitolCrown(m,x,y,z,angle,near){
  const drumSegs=near?36:24;
  m.at(x,y,z,angle);

  // 1. Octagonal/circular granite drum base & lower attic (y = 20.5..31.65)
  latheProfile(m,drumSegs,[
    [20.5,24.18],
    [26.28,23.66,GRANITE_BODY,GRANITE],
    [26.60,23.95,GRANITE_TRIM,CUT_STONE],
    [27.38,16.40,GRANITE_SHADE,CUT_STONE],
    [30.52,16.40,GRANITE_BODY,GRANITE],
    [30.86,16.92,GRANITE_LIGHT,CUT_STONE],
    [31.42,17.02,GRANITE_TRIM,CUT_STONE],
    [31.65,14.32,GRANITE_LIGHT,CUT_STONE],
  ],CUT_STONE,16);

  // 2. Deeply shadowed recessed drum wall behind the 36-column colonnade (y = 31.65..42.85)
  latheProfile(m,drumSegs,[
    [31.65,14.32],
    [42.85,14.32,GRANITE_SHADE,CUT_SHELTER],
  ],CUT_SHELTER,18);

  // 3. Projecting drum entablature, dentil cornice & observation balustrade rings (y = 42.85..55.65)
  latheProfile(m,drumSegs,[
    [42.85,14.32],
    [42.98,16.72,GRANITE_DEEP,CUT_SHELTER],
    [43.62,16.76,GRANITE_LIGHT,CUT_STONE],
    [43.80,16.94,GRANITE_TRIM,CUT_STONE],
    [44.62,16.78,GRANITE_BODY,GRANITE],
    [44.92,17.24,GRANITE_SHADE,CUT_STONE],
    [45.48,17.46,GRANITE_TRIM,CUT_STONE],
    [45.65,16.32,GRANITE_LIGHT,CUT_STONE],
    [46.08,16.32,GRANITE_BASE,CUT_STONE],
    [46.16,15.86,GRANITE_LIGHT,CUT_STONE],
    [47.55,14.08,GRANITE_SHADE,CUT_STONE],
    [52.00,14.08,GRANITE_BODY,GRANITE],
    [52.32,14.84,GRANITE_SHADE,CUT_STONE],
    [52.78,14.94,GRANITE_TRIM,CUT_STONE],
    [53.02,14.56,GRANITE_LIGHT,CUT_STONE],
    [55.35,13.00,GRANITE_BODY,GRANITE],
    [55.65,12.82,GRANITE_TRIM,CUT_STONE],
  ],CUT_STONE,18);

  // Observation-deck balustrade top rail ring (y = 47.08..47.34, r = 16.34)
  latheProfile(m,drumSegs,[
    [47.08,16.36],[47.34,16.36,GRANITE_TRIM,CUT_STONE],[47.36,15.92,GRANITE_TRIM,CUT_STONE],
    [47.08,15.92,GRANITE_SHADE,CUT_STONE],[47.08,16.36,GRANITE_SHADE,CUT_STONE]
  ],CUT_STONE,16);

  // Recessed downward-facing warm cove tucked inside the drum colonnade soffit
  // (shaded in daylight, casts warm architectural glow along the colonnade at night).
  latheProfile(m,drumSegs,[
    [42.84,15.65],[42.84,15.10,0xe2cca4,MILK_GLASS]
  ],MILK_GLASS,12);

  // 4. 36-Column Corinthian Drum Colonnade + 18 Arched Clerestory Windows + Balustrade Piers
  const colSeg=near?8:6;
  for(let j=0;j<36;j++){
    const a=angle+TAU*j/36;
    m.at(x,y,z,a);
    const rC=16.32;
    // Square plinth & double-torus Attic base
    m.box(0,31.86,rC,1.34,.42,1.34,GRANITE_BASE,CUT_STONE);
    m.cyl(0,32.26,rC,.60,.38,GRANITE_TRIM,colSeg,.54,CUT_STONE);
    // Tall fluted Corinthian column shaft
    m.cyl(0,36.96,rC,.53,9.02,GRANITE_LIGHT,colSeg,.45,COLUMN,false);
    // Corinthian capital bell, flared acanthus collar & abacus
    m.cyl(0,41.84,rC,.46,.76,GRANITE_LIGHT,colSeg,.68,CUT_STONE);
    m.box(0,42.48,rC,1.36,.44,1.36,GRANITE_TRIM,CUT_STONE);
    m.box(0,42.74,rC,1.46,.16,1.46,GRANITE_LIGHT,CUT_STONE);
    // Cornice dentils & observation balustrade
    if(near){
      m.box(0,44.82,17.08,.36,.28,.36,GRANITE_TRIM,CUT_STONE);
      m.box(.62,44.82,17.08,.36,.28,.36,GRANITE_TRIM,CUT_STONE);
    }
    if(j%2===0){
      // Pedestal pier aligned with every second column (18 piers around observation deck)
      m.box(0,46.68,16.16,.96,1.38,.52,GRANITE_BASE,CUT_STONE);
      m.box(0,47.38,16.16,1.12,.14,.62,GRANITE_TRIM,CUT_STONE);
    }else{
      // Open turned balusters between piers
      for(const du of (near?[-.75,-.25,.25,.75]:[-.55,.55])){
        m.cyl(du,46.62,16.16,.075,.96,GRANITE_TRIM,4,.065,CUT_STONE,false);
      }
    }
  }

  // 18 Grand Arched Drum Clerestory Windows + 18 Lower Attic & Upper Attic Windows.
  // Each glass pane stays <= 5.5 m tall so registerGlazing adds crisp sky
  // reflections by day and rich warm interior window glow automatically at night!
  for(let j=0;j<18;j++){
    const a=angle+TAU*(j+.5)/18;
    m.at(x,y,z,a);
    // Lower drum attic window (y = 28.1..29.9, r = 16.46)
    m.box(0,29.02,16.44,1.56,1.66,.16,GRANITE_DEEP,CUT_STONE);
    m.panel(0,29.02,16.54,1.24,1.42,0x737d80,GLASS);
    m.box(0,28.16,16.56,1.76,.16,.28,GRANITE_TRIM,CUT_STONE);
    // Main colonnade tall arched clerestory window (split into 2 <=5.5m GLASS tiers)
    m.box(0,36.05,14.36,2.52,6.40,.22,GRANITE_DEEP,CUT_SHELTER);
    m.panel(0,34.48,14.48,2.10,3.16,0x798487,GLASS);
    m.panel(0,37.48,14.48,2.10,2.72,0x798487,GLASS);
    // Semicircular arched fanlight glazing + sculpted granite archivolt
    const aSeg=near?8:5;
    for(let k=0;k<aSeg;k++){
      const p=q=>[Math.cos(q*PI/aSeg)*1.05,38.82+Math.sin(q*PI/aSeg)*1.05,14.49];
      m.tri([0,38.82,14.49],p(k),p(k+1),0x6b7578,GLASS);
    }
    arch(m,0,38.82,14.52,1.06,.30,GRANITE_LIGHT,aSeg);
    m.box(0,32.72,14.56,2.78,.24,.40,GRANITE_TRIM,CUT_SHELTER);
    if(near){
      for(const dx of [-.52,0,.52])m.panel(dx,35.85,14.53,.055,5.96,BRONZE_DARK,BRONZE_SHELTER);
      for(const wy of [34.4,36.08,38.82])m.panel(0,wy,14.53,2.10,.08,BRONZE_DARK,BRONZE_SHELTER);
    }
    // Upper attic rectangular clerestory window (y = 48.4..51.1, r = 14.12)
    m.box(0,49.75,14.10,1.92,2.62,.20,GRANITE_DEEP,CUT_STONE);
    m.panel(0,49.75,14.22,1.56,2.34,0x768082,GLASS);
    m.box(0,48.40,14.24,2.16,.18,.34,GRANITE_TRIM,CUT_STONE);
    m.box(0,51.12,14.24,2.22,.20,.36,GRANITE_LIGHT,CUT_STONE);
    // Flanking paired pilasters on upper attic
    m.box(2.44,49.75,14.16,.58,4.35,.28,GRANITE_LIGHT,CUT_STONE);
  }

  // 5. Four Iconic Diagonal Drum Statuary Groups (Faith, Strength, Prosperity, Knowledge)
  for(let i=0;i<4;i++){
    m.at(x,y,z,angle+i*PI/2-PI/4);
    drumStatuaryGroup(m,near,i);
  }

  // 6. High-Resolution Smooth Bethel Granite Dome + 16 Sculpted Raised Stone Ribs + Oculus Dormers
  m.at(x,y,z,angle);
  const dN=near?40:28,dRows=near?14:10;
  const domeStart=m.tile.length;
  const domeR=12.58,domeH=16.21,domeBase=55.58;
  for(let j=0;j<=dRows;j++){
    const phi=1.37*j/dRows,S=Math.sin(phi),C=Math.cos(phi);
    for(let i=0;i<=dN;i++){
      const f=i/dN,a=f*TAU,s=Math.sin(a),c=Math.cos(a);
      const r=domeR*C,h=domeBase+domeH*S;
      m.v([s*r,h,c*r],unit([s*C,S*.777,c*C]),rgb(GRANITE_BODY),f*16,j/dRows*6,GRANITE);
      if(i&&j){
        const k=domeStart+j*(dN+1)+i;
        m.idx.push(k-dN-2,k-dN-1,k,k-dN-2,k,k-1);
      }
    }
  }
  // Horizontal coffered masonry stringcourse bands wrapping the dome
  for(const phi of (near?[.20,.46,.72,.98,1.22]:[.32,.72,1.12])){
    const S=Math.sin(phi),C=Math.cos(phi),r=domeR*C+.11,h=domeBase+domeH*S;
    latheProfile(m,dN,[
      [h-.14,r-.08],[h-.08,r,GRANITE_SHADE,CUT_STONE],
      [h+.08,r,GRANITE_TRIM,CUT_STONE],[h+.14,r-.08,GRANITE_LIGHT,CUT_STONE]
    ],CUT_STONE,16);
  }
  // 16 Sculpted 3D Raised Stone Ribs climbing smoothly from collar to lantern crown
  const ribRows=near?12:8;
  for(let k=0;k<16;k++){
    const a=angle+k*TAU/16;
    m.at(x,y,z,a);
    for(let j=0;j<ribRows;j++){
      const p0=1.37*j/ribRows,p1=1.37*(j+1)/ribRows;
      const S0=Math.sin(p0),C0=Math.cos(p0),S1=Math.sin(p1),C1=Math.cos(p1);
      const w0=.26*C0+.09,w1=.26*C1+.09;
      const lift0=.25*C0+.09,lift1=.25*C1+.09;
      const r0In=domeR*C0-.04,r0Out=domeR*C0+lift0;
      const r1In=domeR*C1-.04,r1Out=domeR*C1+lift1;
      const y0=domeBase+domeH*S0,y1=domeBase+domeH*S1;
      // Front sunlit crown face of rib
      m.quad([-w0*.72,y0,r0Out],[w0*.72,y0,r0Out],[w1*.72,y1,r1Out],[-w1*.72,y1,r1Out],GRANITE_TRIM,CUT_STONE);
      // Left & right beveled granite flanks catching oblique shadows
      m.quad([-w0,y0,r0In],[-w0*.72,y0,r0Out],[-w1*.72,y1,r1Out],[-w1,y1,r1In],GRANITE_SHADE,CUT_STONE);
      m.quad([w0*.72,y0,r0Out],[w0,y0,r0In],[w1,y1,r1In],[w1*.72,y1,r1Out],GRANITE_LIGHT,CUT_STONE);
    }
  }
  // 16 Ornate Arched Oculus / Dormer Windows around the lower dome collar (between the 16 ribs!)
  for(let k=0;k<16;k++){
    const a=angle+(k+.5)*TAU/16;
    m.at(x,y,z,a);
    // Projecting granite dormer casing anchored into the sloped collar
    m.box(0,54.55,13.52,2.08,2.15,.92,GRANITE_LIGHT,CUT_STONE);
    m.box(0,53.45,13.78,2.34,.22,.64,GRANITE_TRIM,CUT_STONE);
    // Recessed oculus/arched bullseye opening (GLASS reflects sky by day, glows warmly at night)
    m.box(0,54.58,13.94,1.38,1.52,.16,GRANITE_DEEP,CUT_STONE);
    m.panel(0,54.58,14.04,1.08,1.22,0x747e80,GLASS);
    // Arched stone pediment hood + keystone crown
    arch(m,0,55.12,14.06,.66,.26,GRANITE_TRIM,near?7:5);
    m.box(0,55.94,13.92,1.62,.18,.58,GRANITE_TRIM,CUT_STONE);
    if(near){
      m.panel(0,54.58,14.07,.045,1.22,BRONZE_DARK,BRONZE);
      m.panel(0,54.58,14.07,1.08,.045,BRONZE_DARK,BRONZE);
    }
  }

  // 7. Upper Dome Crown Collar & Open 12-Column Colonnaded Lantern Cupola (y = 71.1..82.08)
  m.at(x,y,z,angle);
  const lSeg=near?24:16;
  // Lantern granite stylobate & base balustrade collar
  latheProfile(m,lSeg,[
    [71.00,3.20],
    [71.45,3.72,GRANITE_SHADE,CUT_STONE],
    [72.10,3.78,GRANITE_TRIM,CUT_STONE],
    [72.42,3.28,GRANITE_LIGHT,CUT_STONE],
    [73.55,3.22,GRANITE_BODY,GRANITE],
    [73.92,3.34,GRANITE_TRIM,CUT_STONE],
    [74.02,2.14,GRANITE_LIGHT,CUT_STONE],
  ],CUT_STONE,10);

  // Recessed glowing lantern core (soft shaded ivory by day, warm golden beacon at night!)
  latheProfile(m,12,[
    [74.02,2.14],[78.92,2.14,0xe8d9b8,MILK_GLASS]
  ],MILK_GLASS,8);

  // Lantern projecting entablature, conical ribbed cupola cap & statue pedestal
  latheProfile(m,lSeg,[
    [78.92,2.14],
    [79.05,2.82,GRANITE_DEEP,CUT_SHELTER],
    [79.42,2.88,GRANITE_LIGHT,CUT_STONE],
    [79.68,3.12,GRANITE_TRIM,CUT_STONE],
    [79.88,2.60,GRANITE_LIGHT,CUT_STONE],
    [80.62,2.18,GRANITE_BODY,GRANITE],
    [81.38,1.22,GRANITE_LIGHT,CUT_STONE],
    [81.65,.94,GRANITE_TRIM,CUT_STONE],
    [82.08,.78,GRANITE_LIGHT,CUT_STONE],
  ],CUT_STONE,10);

  // 12 Slender Fluted Lantern Columns + Arched Stone Piers + Cupola Finial Ribs
  for(let j=0;j<12;j++){
    const a=angle+j*TAU/12;
    m.at(x,y,z,a);
    // Slender fluted Corinthian lantern column at r = 2.64
    m.box(0,74.16,2.64,.42,.28,.42,GRANITE_BASE,CUT_STONE);
    m.cyl(0,76.46,2.64,.175,4.34,GRANITE_TRIM,near?8:5,.15,COLUMN,false);
    m.cyl(0,78.72,2.64,.16,.28,GRANITE_LIGHT,near?7:5,.24,CUT_STONE);
    m.box(0,78.92,2.64,.44,.16,.44,GRANITE_TRIM,CUT_STONE);
    // Slender recessed mullion pier on glowing inner core
    m.box(0,76.46,2.18,.26,4.88,.14,GRANITE_SHADE,CUT_SHELTER);
    // Subtle raised rib on conical lantern dome cap
    m.tube([0,79.88,2.58],[0,81.45,1.18],.09,.05,GRANITE_TRIM,near?5:4,CUT_STONE);
    if(near){
      // Miniature finial urn/post around lantern parapet
      m.cyl(0,74.12,3.14,.09,.44,GRANITE_TRIM,6,.07,CUT_STONE);
    }
  }

  // 8. Sculpted Gilded Bronze Wisconsin ("Forward") Statue
  // Oriented ~30 deg off East so her extended arm & globe silhouette cleanly from
  // State Street, Capitol Square, AND diagonal corners.
  m.at(x,y,z,angle+0.42);
  wisconsinStatue(m,near);
  m.at();
}
