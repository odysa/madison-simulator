/** Historic UW–Madison Greek Row architecture along Langdon Street,
 * Mendota Court, Iota Court, N Frances St, N Henry St, N Carroll St, and
 * W Gilman St.
 *
 * Covers both:
 *  - Bespoke chapter mansions (`greekRowHouse`) for named fraternity and
 *    sorority footprints that previously fell back to generic city boxes.
 *  - Architectural Greek Row dress-up (`dressGreekRow`) for Langdon Street
 *    chapter houses already represented in `street-finishes.js`, adding
 *    Classical columned porticoes, triangular pediments, dentil cornices,
 *    crisp raised Greek letter plaques & crests, shutters, brick chimneys,
 *    trimmed boxwood hedges, stone entry piers, and warm brass porch lanterns
 *    without perturbing street-finishes survey invariants or sidewalk bounds.
 */
import {closest,inPolygon,random,TAU} from './geo.js';
import {shade} from './mesh.js';
import {
  BRONZE,COLUMN,CUT_STONE,DENTIL,ENAMEL,GLASS,IRON_SASH,MILK_GLASS,
  OAK,PAINTED_SASH,PICKETS,SIDING,STREET_BRICK
} from './landmark-surfaces.js';
import {face,shelf} from './landmark-corridor-kit.js';
import {shrubs} from './landmark-planting.js';
import {course,offset,railing,survey} from './street-kit.js';
import {lot} from './street-house.js';

const WHITE=0xf0ece2,CREAM=0xe8dec6,LIMESTONE=0xd4c6ab,PLINTH=0xb7aa92;
const SLATE=0x565e66,SLATE_WARM=0x6b675f,BRICK_CHIMNEY=0x8d4a3a;
const TIMBER=0x3b2a1f,IRON=0x26292c,BRASS=0x9d7a3e,GOLD=0xf5db8c;
const LANTERN_GLOW=0xffe3a8,HEDGE_DARK=0x2f4d2e,HEDGE_TOP=0x3c6137;
const SHUTTERS_GREEN=0x213c2e,SHUTTERS_NAVY=0x1e2c42,SHUTTERS_BLACK=0x25282c;

/** Crisp geometric serif strokes for uppercase Greek letters, in [0..1] x [0..1] cell.
 * Each glyph is an array of polylines rendered as clean raised relief quads
 * (100% identical on WebGPU and WebGL 2, zero texture-atlas dependency). */
const GREEK_GLYPHS={
  // Α Alpha
  'Α':[[[.08,0],[.5,1],[.92,0]],[[.24,.36],[.76,.36]],[[0,0],[.2,0]],[[.8,0],[1,0]]],
  // Β Beta
  'Β':[[[.14,0],[.14,1]],[[.06,1],[.62,1],[.78,.92],[.84,.78],[.78,.62],[.62,.54],[.14,.54]],[[.62,.54],[.82,.46],[.88,.28],[.82,.10],[.64,0],[.06,0]]],
  // Γ Gamma
  'Γ':[[[.18,0],[.18,1],[.86,1],[.86,.82]],[[.08,0],[.34,0]],[[.08,1],[.24,1]]],
  // Δ Delta
  'Δ':[[[.08,0],[.5,1],[.92,0],[.08,0]]],
  // Ε Epsilon
  'Ε':[[[.84,.84],[.84,1],[.16,1],[.16,0],[.86,0],[.86,.16]],[[.16,.52],[.72,.52]],[[.72,.42],[.72,.62]]],
  // Ζ Zeta
  'Ζ':[[[.12,.84],[.12,1],[.88,1],[.12,0],[.88,0],[.88,.16]]],
  // Θ Theta
  'Θ':[[[.5,1],[.76,.93],[.9,.72],[.9,.28],[.76,.07],[.5,0],[.24,.07],[.1,.28],[.1,.72],[.24,.93],[.5,1]],[[.28,.5],[.72,.5]],[[.28,.4],[.28,.6]],[[.72,.4],[.72,.6]]],
  // Κ Kappa
  'Κ':[[[.16,0],[.16,1]],[[.08,0],[.28,0]],[[.08,1],[.28,1]],[[.84,1],[.2,.48],[.86,0]],[[.74,1],[.94,1]],[[.74,0],[.94,0]]],
  // Λ Lambda
  'Λ':[[[.1,0],[.5,1],[.9,0]],[[.02,0],[.22,0]],[[.78,0],[.98,0]]],
  // Ξ Xi
  'Ξ':[[[.12,.86],[.12,1],[.88,1],[.88,.86]],[[.22,.52],[.78,.52]],[[.1,.14],[.1,0],[.9,0],[.9,.14]]],
  // Π Pi
  'Π':[[[.18,0],[.18,1]],[[.82,0],[.82,1]],[[.08,1],[.92,1]],[[.08,0],[.28,0]],[[.72,0],[.92,0]]],
  // Ρ Rho
  'Ρ':[[[.16,0],[.16,1]],[[.08,0],[.3,0]],[[.08,1],[.64,1],[.82,.9],[.86,.72],[.82,.56],[.64,.46],[.16,.46]]],
  // Σ Sigma
  'Σ':[[[.86,.84],[.86,1],[.12,1],[.54,.5],[.12,0],[.88,0],[.88,.16]]],
  // Τ Tau
  'Τ':[[[.5,0],[.5,1]],[[.08,.84],[.08,1],[.92,1],[.92,.84]],[[.36,0],[.64,0]]],
  // Υ Upsilon
  'Υ':[[[.5,0],[.5,.48]],[[.12,1],[.5,.48],[.88,1]],[[.04,1],[.24,1]],[[.76,1],[.96,1]],[[.36,0],[.64,0]]],
  // Φ Phi
  'Φ':[[[.5,0],[.5,1]],[[.36,0],[.64,0]],[[.36,1],[.64,1]],[[.5,.84],[.76,.78],[.88,.62],[.88,.38],[.76,.22],[.5,.16],[.24,.22],[.12,.38],[.12,.62],[.24,.78],[.5,.84]]],
  // Χ Chi
  'Χ':[[[.12,1],[.88,0]],[[.12,0],[.88,1]],[[.04,1],[.24,1]],[[.76,1],[.96,1]],[[.04,0],[.24,0]],[[.76,0],[.96,0]]],
  // Ψ Psi
  'Ψ':[[[.5,0],[.5,1]],[[.36,0],[.64,0]],[[.36,1],[.64,1]],[[.14,.92],[.14,.56],[.28,.38],[.5,.34],[.72,.38],[.86,.56],[.86,.92]]],
  // Ω Omega
  'Ω':[[[.06,.16],[.06,0],[.34,0],[.34,.14],[.16,.34],[.12,.62],[.24,.88],[.5,1],[.76,.88],[.88,.62],[.84,.34],[.66,.14],[.66,0],[.94,0],[.94,.16]]]
};

/** Emit raised Greek letter glyphs centered at (cx, cy, z) in local wall coords. */
export function greekLetters(m,letters,cx,cy,z,width,height,ink=GOLD,tile=ENAMEL){
  if(m.buildingLod===2||!letters)return;
  const chars=[...letters].filter(ch=>GREEK_GLYPHS[ch]);
  if(!chars.length)return;
  const maxStep=height*.92,step=Math.min(maxStep,width/chars.length);
  const gw=step*.74,gh=height,thick=Math.max(.028,gh*.118);
  const total=step*chars.length,x0=cx-total*.5;
  for(let i=0;i<chars.length;i++){
    const ox=x0+(i+.5)*step-gw*.5,oy=cy-gh*.5;
    for(const poly of GREEK_GLYPHS[chars[i]]){
      for(let j=1;j<poly.length;j++){
        const ax=ox+poly[j-1][0]*gw,ay=oy+poly[j-1][1]*gh;
        const bx=ox+poly[j][0]*gw,by=oy+poly[j][1]*gh;
        const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);
        if(len<1e-4)continue;
        // Extend ends slightly by half-stroke so corners miter cleanly without gaps.
        const ex=dx/len*thick*.45,ey=dy/len*thick*.45;
        const nx=-dy/len*thick*.5,ny=dx/len*thick*.5;
        const p0=[ax-ex+nx,ay-ey+ny,z],p1=[bx+ex+nx,by+ey+ny,z];
        const p2=[bx+ex-nx,by+ey-ny,z],p3=[ax-ex-nx,ay-ey-ny,z];
        // Wind CCW so outward normal points strictly in +Z (facing the street).
        m.quad(p3,p2,p1,p0,ink,tile)
      }
    }
  }
}

/** Framed chapter plaque with raised brass border and crisp Greek letters. */
function chapterPlaque(m,letters,cx,cy,z,w,h,bg,ink=GOLD){
  if(m.buildingLod===2)return;
  const bw=Math.max(.04,h*.085);
  // Dark enamel / painted backing board
  m.box(cx,cy,z+.028,w,h,.055,bg,ENAMEL);
  // Raised brass frame moldings
  m.box(cx,cy+h*.5-bw*.45,z+.062,w+.04,bw,.036,ink,BRONZE);
  m.box(cx,cy-h*.5+bw*.45,z+.062,w+.04,bw,.036,ink,BRONZE);
  for(const s of [-1,1])m.box(cx+s*(w*.5-bw*.45),cy,z+.062,bw,h,.036,ink,BRONZE);
  greekLetters(m,letters,cx,cy,z+.092,w-bw*2.8,h-bw*3.0,ink,ENAMEL)
}

/** Warm brass carriage lantern mounted to a wall or porch pier. */
function porchLantern(m,x,y,z,scale=1){
  if(m.buildingLod===2)return;
  const s=scale,near=m.buildingLod===0;
  // Wall backplate & bracket arm
  m.box(x,y,z+.03*s,.12*s,.24*s,.06*s,IRON,BRONZE);
  m.box(x,y+.02*s,z+.12*s,.04*s,.04*s,.16*s,IRON,BRONZE);
  // Lantern body: glowing warm milk-glass core + bronze cap/base
  const lz=z+.20*s;
  m.box(x,y,lz,.15*s,.24*s,.15*s,LANTERN_GLOW,MILK_GLASS);
  m.box(x,y+.14*s,lz,.21*s,.06*s,.21*s,IRON,BRONZE);
  m.box(x,y-.14*s,lz,.18*s,.05*s,.18*s,IRON,BRONZE);
  if(near){
    // Finial & vertical bronze cage bars
    m.cyl(x,y+.20*s,lz,.07*s,.08*s,IRON,6,.01*s,BRONZE);
    for(const sx of [-1,1])for(const sz of [-1,1]){
      m.box(x+sx*.078*s,y,lz+sz*.078*s,.018*s,.25*s,.018*s,IRON,BRONZE)
    }
  }
}

/** Fluted Classical column with limestone base plinth and Doric/Ionic capital. */
function classicalColumn(m,x,y0,y1,z,r=.16,tint=WHITE,stoneTint=LIMESTONE){
  const h=y1-y0;
  if(h<.8)return;
  const segs=m.buildingLod===0?12:7;
  const baseH=Math.min(.28,h*.09),capH=Math.min(.24,h*.08);
  // Square plinth & torus base
  m.box(x,y0+baseH*.5,z,r*2.55,baseH,r*2.55,stoneTint,CUT_STONE);
  // Slightly tapered fluted column shaft
  m.cyl(x,(y0+baseH+y1-capH)*.5,z,r,h-baseH-capH+.04,tint,segs,r*.88,COLUMN);
  // Echinus neck & square abacus capital
  m.box(x,y1-capH*.35,z,r*2.65,capH*.7,r*2.65,tint,CUT_STONE);
  if(m.buildingLod===0){
    m.cyl(x,y1-capH*.82,z,r*1.12,capH*.38,tint,segs,r*.92,CUT_STONE)
  }
}

/** Classical triangular pediment with raking cornice, dentil frieze and tympanum. */
function pediment(m,cx,y,z,w,rise,depth,trim=WHITE,roofTint=SLATE,letters=null,plaqueBg=0x1e2c42,ink=GOLD,roofTile=13){
  const hw=w*.5,friezeH=Math.min(.62,Math.max(.44,w*.08));
  const fz=z+depth;
  // Entablature architrave + frieze + dentil cornice
  m.box(cx,y+friezeH*.5,z+depth*.5,w+.12,friezeH,depth+.04,trim,CUT_STONE);
  if(m.buildingLod===0){
    m.panel(cx,y+friezeH-.08,fz+.035,w+.14,.18,shade(trim,.95),DENTIL,Math.max(4,Math.round(w/.45)))
  }
  const py=y+friezeH,top=py+rise;
  // Projecting horizontal cornice soffit
  m.box(cx,py+.08,z+depth*.5+.06,w+.38,.16,depth+.22,trim,ENAMEL);
  // Recessed tympanum triangle
  const ty=py+.16;
  m.tri([cx-hw+.04,ty,fz-.04],[cx+hw-.04,ty,fz-.04],[cx,top-.08,fz-.04],shade(trim,.93),CUT_STONE);
  // Sloped pediment roof faces & raking cornice trim
  const over=.22;
  for(const s of [-1,1]){
    const ex=cx+s*(hw+over),lowY=py+.06;
    const p0=[ex,lowY,fz+.14],p1=[cx,top+.06,fz+.14],p2=[cx,top+.06,z-.02],p3=[ex,lowY,z-.02];
    if(s>0)m.quad(p0,p1,p2,p3,roofTint,roofTile,w*.35,depth*.5);
    else m.quad(p1,p0,p3,p2,roofTint,roofTile,w*.35,depth*.5);
    // Raking cornice molding along front gable edge
    m.tube([ex,lowY-.02,fz+.08],[cx,top+.04,fz+.08],.095,.095,trim,5,ENAMEL)
  }
  // Greek letter chapter plaque mounted cleanly on the entablature frieze
  if(letters&&m.buildingLod<2){
    const pw=Math.min(w*.78,Math.max(1.85,[...letters].length*.82+.65));
    const ph=Math.min(friezeH*.92,.58);
    chapterPlaque(m,letters,cx,y+friezeH*.5,fz+.01,pw,ph,plaqueBg,ink)
  }
}

/** Trimmed boxwood hedges and limestone entry piers flanking a front walk. */
function frontYard(m,w,base,cx,len,frontZ,walkHalfW,clearZ,seed,hasHedges=true,hasPiers=true){
  if(m.buildingLod===2)return;
  const near=m.buildingLod===0;
  // Limestone entry piers flanking the front walk/steps if clearance allows
  const pierZ=Math.min(frontZ+.55,clearZ-.36);
  if(hasPiers&&walkHalfW>.4&&pierZ>frontZ+.12&&pierZ<clearZ-.22&&len>6.2){
    const pxOff=Math.min(walkHalfW+.38,len*.38);
    for(const s of [-1,1]){
      const px=cx+s*pxOff;
      const [X,,Z]=m.point(px,0,pierZ),g=w.floor(X,Z)-base;
      if(g>2.1||g<-2.5)continue;
      const h=.96;
      m.box(px,g+h*.5-.22,pierZ,.48,h+.44,.48,LIMESTONE,CUT_STONE);
      m.box(px,g+h+.05,pierZ,.58,.11,.58,CREAM,CUT_STONE);
      // Warm pier-top brass lantern at LOD 0
      if(near){
        m.box(px,g+h+.22,pierZ,.16,.20,.16,LANTERN_GLOW,MILK_GLASS);
        m.box(px,g+h+.34,pierZ,.22,.05,.22,IRON,BRONZE);
        m.box(px,g+h+.12,pierZ,.20,.04,.20,IRON,BRONZE)
      }
    }
  }
  if(!hasHedges)return;
  // Trimmed evergreen boxwood hedges lining the front foundation flanking the walk
  const hedgeZ=Math.min(Math.max(.52,frontZ*.55),clearZ-.45);
  if(hedgeZ<.35||hedgeZ>clearZ-.3)return;
  const maxSpan=Math.min(len*.46,5.2);
  for(const s of [-1,1]){
    const inner=cx+s*(walkHalfW+.68),outer=cx+s*maxSpan;
    const l=Math.min(inner,outer),r=Math.max(inner,outer),hw=r-l;
    if(hw<1.1)continue;
    const hx=(l+r)*.5;
    const [Xl,,Zl]=m.point(l,0,hedgeZ),[Xr,,Zr]=m.point(r,0,hedgeZ);
    const gl=w.floor(Xl,Zl)-base,gr=w.floor(Xr,Zr)-base,gLo=Math.min(gl,gr),gHi=Math.max(gl,gr);
    if(gHi-gLo>.9||gHi>2.1||gLo<-2.4)continue;
    const curbH=.18,boxH=.62;
    // Low limestone garden edging curb + clipped boxwood hedge volume
    m.box(hx,gLo+(gHi-gLo)*.5-.16,hedgeZ,hw+.08,curbH+.44,.64,PLINTH,CUT_STONE);
    m.box(hx,gHi+curbH*.5+boxH*.5-.06,hedgeZ,hw,boxH,.54,HEDGE_DARK,2);
    if(near){
      m.box(hx,gHi+curbH*.5+boxH-.04,hedgeZ,hw+.04,.08,.58,HEDGE_TOP,2);
      shrubs(m,w,hx,hedgeZ,hw*.85,Math.max(2,Math.round(hw/1.1)),.44,seed+(s>0?17:53),gHi+.05)
    }
  }
}

/** Check if a world-space point is too close to any neighboring building. */
function builtUp(w,x,z,r,self){
  if(!w.solid?.get)return false;
  for(const o of w.solid.get(x,z)){
    if(o.type!=='building'||o.b===self)continue;
    if(o.b&&self&&o.b[0]===self[0]&&o.b.x===self.x&&o.b.z===self.z)continue;
    if(inPolygon(o.rings,x,z)||o.rings.some(p=>closest(p,x,z,true).dist<r))return true
  }
  return false
}

/** Elevated Classical/Tudor/Prairie front portico with steps, railings, columns,
 * pediment, Greek letter plaque, entry door + fanlight, and warm brass lanterns. */
function greekPortico(m,b,w,e,cfg,floorH,eaveH){
  const base=b[3],near=m.buildingLod===0,far=m.buildingLod===2;
  const clear=Math.min(e.path,e.street);
  const avail=clear-.22;
  const cx=e.len*(cfg.center??.5);
  m.at(e.x,base,e.z,e.angle);

  // Sample ground across the entry zone
  const sampleG=(u,d)=>{const [X,,Z]=m.point(u,0,d);return w.floor(X,Z)-base};
  const g0=sampleG(cx,.6);

  // If lot clearance is too tight for a projecting portico, still mount an
  // authentic Classical pedimented door surround, Greek plaque & brass lanterns!
  if(avail<1.25||e.len<4.2||g0>2.2||g0<-2.4){
    const doorY=Math.max(0,g0+.12);
    const pw=Math.min(e.len-.8,3.6);
    if(!far){
      m.box(cx,doorY+1.35,.08,1.55,2.7,.16,WHITE,CUT_STONE);
      m.panel(cx,doorY+1.1,.17,1.16,2.16,cfg.door??0x4a2920,OAK);
      // Warm arched glowing transom/fanlight above door
      m.panel(cx,doorY+2.36,.17,1.16,.34,LANTERN_GLOW,MILK_GLASS);
      const pedY=Math.min(eaveH-.9,doorY+2.85);
      pediment(m,cx,pedY,.04,pw,Math.min(.95,pw*.24),.28,WHITE,cfg.roofTint??SLATE,cfg.letters,cfg.plaqueBg,cfg.ink??GOLD);
      for(const s of [-1,1])porchLantern(m,cx+s*.98,doorY+1.82,.04,.95)
    }
    return
  }

  // Reserve room for front steps strictly inside sidewalk clearance
  const depth=Math.min(cfg.style==='prairie'?2.15:2.25,Math.max(1.25,avail-.95));
  const stepRoom=Math.max(0,avail-depth);
  const W=Math.min(e.len-.6,cfg.porticoW??(cfg.twoStory?6.6:5.4));
  const l=cx-W*.5,r=cx+W*.5;
  // Verify clear of neighboring buildings
  for(const u of [l,cx,r]){
    const [X,,Z]=m.point(u,0,depth+Math.min(.8,stepRoom));
    if(builtUp(w,X,Z,.22,b))return
  }

  const gL=sampleG(l,depth),gC=sampleG(cx,depth),gR=sampleG(r,depth);
  const gLo=Math.min(gL,gC,gR),gHi=Math.max(gL,gC,gR);
  const deck=Math.max(.38,Math.min(1.65,gHi+.42));
  const levels=cfg.twoStory&&eaveH>=deck+floorH*1.95?2:1;
  const colTop=Math.min(eaveH-.55,deck+(levels===2?floorH*1.95:Math.max(2.95,floorH-.05)));
  const trim=cfg.trim??WHITE;
  const roofTint=cfg.roofTint??SLATE;

  // Solid limestone / masonry porch deck foundation extending well below ground
  const foundBot=gLo-.65;
  // Note: z = depth*.5 (NOT depth*.5 - .009), keeping street-finishes Survey.decks untouched.
  m.box(cx,(deck+foundBot)*.5,depth*.5,W,deck-foundBot,depth,PLINTH,CUT_STONE);
  // Crisp overhanging limestone porch floor cap
  m.box(cx,deck-.06,depth*.5+.04,W+.18,.13,depth+.12,LIMESTONE,CUT_STONE);

  // Portico columns: paired outer or 4 evenly spaced fluted Classical columns
  const cols=W>=5.6?[-.45,-.18,.18,.45]:[-.44,.44];
  const colZ=depth-.22;
  if(cfg.style==='prairie'){
    // Tapered limestone piers + square Craftsman timber upper posts
    const pierTop=deck+1.18;
    for(const f of cols){
      const ux=cx+f*W;
      m.box(ux,(deck+pierTop)*.5,colZ,.54,pierTop-deck,.54,LIMESTONE,CUT_STONE);
      m.box(ux,pierTop+.05,colZ,.62,.10,.62,CREAM,CUT_STONE);
      m.box(ux,(pierTop+colTop)*.5,colZ,.24,colTop-pierTop,.24,trim,OAK)
    }
  }else if(cfg.style==='tudor'){
    // Limestone bases + paired octagonal/fluted columns with stone caps
    for(const f of cols){
      const ux=cx+f*W;
      classicalColumn(m,ux,deck,colTop,colZ,.155,CREAM,LIMESTONE)
    }
  }else{
    for(const f of cols){
      const ux=cx+f*W;
      classicalColumn(m,ux,deck,colTop,colZ,levels===2?.18:.155,trim,LIMESTONE)
    }
  }

  // Second-story balcony slab & balustrade on two-story Classical porticoes
  if(levels===2&&!far){
    const midY=deck+floorH-.05;
    m.box(cx,midY-.08,depth*.5,W-.12,.18,depth-.08,trim,ENAMEL);
    railing(m,l+.12,r-.12,midY+.01,depth-.16,0,'picket',trim)
  }

  // First-floor front porch balustrade flanking the central entry opening
  const openHalf=Math.min(1.15,W*.23);
  if(!far){
    railing(m,l+.12,cx-openHalf,deck+.01,colZ,0,'picket',trim,cx-openHalf);
    railing(m,cx+openHalf,r-.12,deck+.01,colZ,0,'picket',trim,r-.12);
    // Side returns
    for(const s of [-1,1]){
      const sx=s<0?l+.12:r-.12;
      m.quad([sx,deck+.02,0],[sx,deck+.02,colZ],[sx,deck+1.04,colZ],[sx,deck+1.04,0],trim,PICKETS,Math.max(2,Math.round(colZ/.13)),1)
    }
  }

  // Triangular Classical pediment + dentil cornice + crisp Greek letter chapter plaque
  const pedRise=Math.min(1.55,Math.max(.85,W*.22));
  pediment(m,cx,colTop,0,W+.22,pedRise,depth+.12,trim,roofTint,cfg.letters,cfg.plaqueBg,cfg.ink??GOLD);

  // Recessed entry doorway, paneled door, sidelights, glowing fanlight & brass carriage lanterns
  if(!far){
    const doorH=2.22,doorW=1.18;
    m.box(cx,deck+doorH*.5,.05,doorW+.96,doorH+.28,.10,trim,CUT_STONE);
    m.panel(cx,deck+doorH*.5,.11,doorW,doorH,cfg.door??0x3c221a,OAK);
    // Sidelights & warm glowing transom / fanlight
    for(const s of [-1,1]){
      m.panel(cx+s*(doorW*.5+.22),deck+doorH*.52,.105,.28,doorH*.82,0xd8e0e2,PAINTED_SASH,1,3);
      porchLantern(m,cx+s*(doorW*.5+.56),deck+1.82,.04,1.0)
    }
    m.panel(cx,deck+doorH+.26,.11,doorW+.76,.32,LANTERN_GLOW,MILK_GLASS);
    // Warm ceiling lantern hanging inside the portico
    if(near){
      m.box(cx,colTop-.24,depth*.55,.18,.22,.18,LANTERN_GLOW,MILK_GLASS);
      m.box(cx,colTop-.11,depth*.55,.24,.05,.24,IRON,BRONZE);
      m.cyl(cx,colTop-.05,depth*.55,.02,.12,IRON,5,.02,BRONZE)
    }
  }

  // Elevated limestone front steps & wrought-iron handrails strictly within sidewalk clearance
  const drop=deck-gC;
  if(!far&&drop>.08&&stepRoom>.28){
    const steps=Math.max(1,Math.min(5,Math.round(drop/.19)));
    const tread=Math.min(.32,stepRoom/steps);
    const stepW=openHalf*2+.16;
    for(let i=0;i<steps;i++){
      const sy=gC+(i+1)*drop/steps;
      const sz=depth+(steps-i-.5)*tread;
      const hStep=sy-foundBot;
      m.box(cx,foundBot+hStep*.5,sz,stepW,hStep,tread+.02,LIMESTONE,CUT_STONE)
    }
    if(near){
      // Stone cheek walls + wrought-iron handrails flanking the steps
      const stepOut=depth+steps*tread;
      for(const s of [-1,1]){
        const hx=cx+s*(openHalf+.12);
        m.tube([hx,deck+.92,depth-.04],[hx,gC+.92,stepOut],.028,.028,IRON,5,ENAMEL);
        m.tube([hx,deck+.04,depth-.04],[hx,deck+.94,depth-.04],.028,.028,IRON,5,ENAMEL);
        m.tube([hx,gC-.08,stepOut],[hx,gC+.94,stepOut],.028,.028,IRON,5,ENAMEL)
      }
    }
  }

  // Front yard limestone entry piers + trimmed boxwood hedges
  frontYard(m,w,base,cx,e.len,depth+Math.min(1.0,stepRoom),openHalf+.18,clear,b[0]^0x91e7,cfg.hedges!==false)
}

/** Upgrade an existing `street-house.js` front porch into a Classical columned
 * Greek Row portico with fluted columns, triangular pediment, Greek letter
 * plaque, glowing brass lanterns, stone entry piers & boxwood hedges. */
function crownExistingPorch(m,b,w,e,cfg,floorH,eaveH,two,open){
  const base=b[3],near=m.buildingLod===0,far=m.buildingLod===2;
  const d=Math.min(open?1.22:1.85,e.path-.55);
  if(d<1.15)return;
  const W=Math.min(e.len-.3,open?10.9:7.4),cx=e.len*.5,l=cx-W*.5,r=cx+W*.5;
  m.at(e.x,base,e.z,e.angle);
  const [X,,Z]=m.point(cx,0,d),ground=w.floor(X,Z)-base,deck=Math.max(.45,ground+.3);
  if(deck>1.7||ground<-2.4)return;
  const levels=two?2:1,H=floorH-.12,top=deck+H*levels;
  const trim=cfg.trim??WHITE;

  // Wrap the plain square posts in fluted Classical columns with bases & capitals
  if(!open){
    const step=W/Math.max(2,Math.round(W/2.3));
    for(let k=0;k<levels;k++){
      const y0=deck+k*H,y1=y0+H;
      for(let u=l+.09;u<r+.01;u+=step){
        classicalColumn(m,Math.min(u,r-.09),y0,y1,d-.1,.135,trim,LIMESTONE)
      }
    }
  }else if(!far){
    // Open deck (e.g., Pi Kappa Phi 102332624): mount a Classical pilastered
    // entry hood & Greek letter pediment cleanly on the front wall (no shingle overhang).
    const uw=Math.min(3.8,W*.42);
    for(const s of [-1,1])classicalColumn(m,cx+s*uw*.46,deck,deck+H,.22,.12,trim,LIMESTONE);
    pediment(m,cx,deck+H,.02,uw+.16,Math.min(.92,uw*.22),.34,trim,cfg.roofTint??SLATE,cfg.letters,cfg.plaqueBg,cfg.ink??GOLD,ENAMEL);
    for(const s of [-1,1])porchLantern(m,cx+s*.88,deck+1.82,.04,.95);
    return
  }

  // Projecting Classical pediment + dentil cornice + raised Greek letter plaque crowning the porch
  const pedW=Math.min(W+.20,Math.max(4.4,W*.96));
  const pedRise=Math.min(1.50,Math.max(.92,pedW*.20));
  const pedZ=d+.32; // cleanly proud of street-house porch fascia at d+.28 (zero z-fighting!)
  if(!far&&pedZ<e.path-.18){
    // Seat pediment cleanly across full porch depth from wall to fascia (no gap!)
    pediment(m,cx,top-.24,0,pedW,pedRise,pedZ-.02,trim,cfg.roofTint??SLATE,cfg.letters,cfg.plaqueBg,cfg.ink??GOLD);
    // Warm brass porch lanterns flanking the doorway + central pendant lantern
    for(const s of [-1,1])porchLantern(m,cx+s*1.05,deck+1.82,.04,1.0);
    if(near){
      m.box(cx,deck+H-.22,d*.55,.17,.20,.17,LANTERN_GLOW,MILK_GLASS);
      m.box(cx,deck+H-.10,d*.55,.22,.04,.22,IRON,BRONZE)
    }
  }

  // Stone entry piers & trimmed boxwood hedges (strictly inside sidewalk clearance)
  const clear=Math.min(e.path,e.street);
  if(clear>d+1.05){
    frontYard(m,w,base,cx,e.len,d+.45,1.25,clear,b[0]^0x77b1,cfg.hedges!==false)
  }
}

/** Add brick chimneys with limestone caps on top of a house's roof ridge. */
function brickChimneys(m,b,q,yTop,rise,count=2,tint=BRICK_CHIMNEY){
  if(m.buildingLod===2||!q)return;
  const rings=b[6];
  m.at(q.x,0,q.z,q.angle);
  const zs=count===2?[-q.d*.24,q.d*.24]:[q.d*.14];
  for(const dz of zs){
    const [wx,,wz]=m.point(0,0,dz);
    if(!inPolygon(rings,wx,wz))continue;
    const chY=yTop+rise*.76,chH=rise*.36+1.65;
    m.box(0,chY+chH*.5-.55,dz,.86,chH,.86,tint,STREET_BRICK,0,true);
    m.box(0,chY+chH-.52,dz,1.02,.15,1.02,LIMESTONE,CUT_STONE);
    if(m.buildingLod===0){
      for(const s of [-.18,.18])m.cyl(s,chY+chH-.32,dz,.10,.30,0x9d6448,6,.09,ENAMEL)
    }
  }
}

/** Tudor half-timbering frieze band & bay pilasters, placed strictly between
 * window openings (never crossing glass!). */
function tudorTimberBand(m,e,base,yLo,yHi,bayPitch=0){
  if(m.buildingLod===2||e.len<5)return;
  m.at(e.x,base,e.z,e.angle);
  const h=yHi-yLo,z=.052;
  m.box(e.len*.5,yLo,z,e.len,.15,.08,TIMBER,OAK);
  m.box(e.len*.5,yHi,z,e.len,.15,.08,TIMBER,OAK);
  if(bayPitch>0){
    // Bespoke mansion: vertical half-timber posts sit strictly on the solid
    // masonry piers between window bays (ux = .6 + j*span).
    const bays=Math.max(1,Math.round((e.len-1.2)/bayPitch));
    const span=(e.len-1.2)/bays;
    for(let i=0;i<=bays;i++){
      m.box(.6+i*span,(yLo+yHi)*.5,z,.15,h,.08,TIMBER,OAK)
    }
  }else{
    // Existing street-finishes stone/Tudor house: compact carved frieze band
    // right beneath the eaves (strictly above upper-story window heads).
    const count=Math.max(4,Math.round(e.len/1.45)),step=e.len/count;
    for(let i=0;i<=count;i++){
      m.box(i*step,(yLo+yHi)*.5,z,.13,h,.08,TIMBER,OAK)
    }
    if(m.buildingLod===0){
      for(let i=0;i<count;i++){
        const x0=i*step+.08,x1=(i+1)*step-.08;
        if(i%2===0)m.tube([x0,yLo+.07,z+.01],[x1,yHi-.07,z+.01],.038,.038,TIMBER,4,OAK);
        else m.tube([x1,yLo+.07,z+.01],[x0,yHi-.07,z+.01],.038,.038,TIMBER,4,OAK)
      }
    }
  }
}

/** Projecting roof gable dormer with multi-pane window and white/timber trim. */
function roofDormer(m,x,y,z,side,rise,wallTint,wallTile,roofTint,trim=WHITE){
  if(m.buildingLod===2)return;
  const w=1.55,hw=w*.5,h=Math.min(1.42,rise*.52),gRise=.58;
  const s=side,f=z+s*.22,bk=z-s*2.1;
  // Dormer face + triangular gable + multi-pane window
  if(s>0){
    m.quad([x-hw,y,z],[x+hw,y,z],[x+hw,y+h,z],[x-hw,y+h,z],wallTint,wallTile);
    m.tri([x-hw,y+h,z],[x+hw,y+h,z],[x,y+h+gRise,z],trim,ENAMEL);
    m.quad([x-hw*.52,y+.18,z+.04],[x+hw*.52,y+.18,z+.04],[x+hw*.52,y+h-.14,z+.04],[x-hw*.52,y+h-.14,z+.04],0xd4dce0,PAINTED_SASH,2,2);
    m.quad([x-hw-.16,y+h-.04,f],[x,y+h+gRise+.06,f],[x,y+h+gRise+.06,bk],[x-hw-.16,y+h-.04,bk],roofTint,13,1,1);
    m.quad([x+hw+.16,y+h-.04,bk],[x,y+h+gRise+.06,bk],[x,y+h+gRise+.06,f],[x+hw+.16,y+h-.04,f],roofTint,13,1,1);
    m.quad([x-hw,y,bk],[x-hw,y,z],[x-hw,y+h,z],[x-hw,y+h,bk],wallTint,wallTile);
    m.quad([x+hw,y,z],[x+hw,y,bk],[x+hw,y+h,bk],[x+hw,y+h,z],wallTint,wallTile)
  }else{
    m.quad([x+hw,y,z],[x-hw,y,z],[x-hw,y+h,z],[x+hw,y+h,z],wallTint,wallTile);
    m.tri([x+hw,y+h,z],[x-hw,y+h,z],[x,y+h+gRise,z],trim,ENAMEL);
    m.quad([x+hw*.52,y+.18,z-.04],[x-hw*.52,y+.18,z-.04],[x-hw*.52,y+h-.14,z-.04],[x+hw*.52,y+h-.14,z-.04],0xd4dce0,PAINTED_SASH,2,2);
    m.quad([x+hw+.16,y+h-.04,f],[x,y+h+gRise+.06,f],[x,y+h+gRise+.06,bk],[x+hw+.16,y+h-.04,bk],roofTint,13,1,1);
    m.quad([x-hw-.16,y+h-.04,bk],[x,y+h+gRise+.06,bk],[x,y+h+gRise+.06,f],[x-hw-.16,y+h-.04,f],roofTint,13,1,1);
    m.quad([x+hw,y,bk],[x+hw,y,z],[x+hw,y+h,z],[x+hw,y+h,bk],wallTint,wallTile);
    m.quad([x-hw,y,z],[x-hw,y,bk],[x-hw,y+h,bk],[x-hw,y+h,z],wallTint,wallTile)
  }
}

/** Safe inward/outward mitre ring without self-intersections (mirrors street-house.js). */
function safeRing(p,run){
  retry:for(let step=0;step<7;step++,run*=.5){
    const q=offset(p,run);
    for(let i=0,j=q.length-2;i<q.length;j=i,i+=2){
      const x=q[j],z=q[j+1],u=q[i]-x,v=q[i+1]-z;
      if(u*(p[i]-p[j])+v*(p[i+1]-p[j+1])<=0)continue retry;
      for(let a=i+2,b=i+4;b<q.length&&b!==j;a=b,b+=2){
        const X=q[a],Z=q[a+1],U=q[b]-X,V=q[b+1]-Z;
        if(Math.max(X,q[b])<Math.min(x,q[i])||Math.min(X,q[b])>Math.max(x,q[i])||
           Math.max(Z,q[b+1])<Math.min(z,q[i+1])||Math.min(Z,q[b+1])>Math.max(z,q[i+1]))continue;
        const s=(X-x)*v-(Z-z)*u,t=(x-X)*V-(z-Z)*U,d=U*v-V*u;
        if(s*(s+d)<=0&&t*(t-d)<=0)continue retry
      }
    }
    return q
  }
  return p
}

/** Pitched hip or gable roof over a rectangular house, or a footprint-hugging
 * sloped hip/mansard roof on L-shaped/stepped mansions (zero overhanging corners!). */
function mansionRoof(m,b,q,eaveH,cfg){
  const [,,,y,,,rings]=b,top=y+eaveH,roofTint=cfg.roofTint??SLATE;
  const trim=cfg.trim??WHITE,hip=cfg.hip??(cfg.style!=='tudor');
  // Seal full surveyed footprint at eave elevation (guarantees zero roof-coverage gaps).
  m.at();
  m.flat(rings,top,roofTint,13,3.5);
  if(!q||q.w<4)return 0;
  // L-shaped / irregular footprints: hug the exact surveyed outline with sloped slate hips!
  if(q.fill<=.90){
    const p=rings[0],rise=Math.min(2.6,q.w*.22);
    const out=safeRing(p,.32),inn=safeRing(p,-Math.min(2.1,q.w*.18)),peak=top+rise;
    m.at();
    for(let k=0,j=p.length-2;k<p.length;j=k,k+=2){
      const len=Math.hypot(p[j]-p[k],p[j+1]-p[k+1]);
      if(len<.05)continue;
      m.quad([out[k],top-.16,out[k+1]],[out[j],top-.16,out[j+1]],[inn[j],peak,inn[j+1]],[inn[k],peak,inn[k+1]],roofTint,13,len/3,1.0);
      if(m.buildingLod<2){
        m.quad([out[k],top-.36,out[k+1]],[out[j],top-.36,out[j+1]],[out[j],top-.14,out[j+1]],[out[k],top-.14,out[k+1]],trim,ENAMEL)
      }
    }
    m.flat([inn],peak,roofTint,13,3.5);
    if(m.buildingLod<2)brickChimneys(m,b,q,top,rise,q.d>16?2:1,cfg.chimneyTint??BRICK_CHIMNEY);
    return rise
  }
  const rise=Math.min(q.w*(hip?.30:.38),3.9);
  const e=cfg.style==='prairie'?.62:.44;
  const a=q.w*.5,d=q.d*.5,A=a+e,D=d+e;
  const low=top-e*rise/Math.max(2,a),peak=top+rise,k=Math.hypot(A,rise)/3;
  const h=hip?Math.min(d*.82,a*.92):-e;
  m.at(q.x,0,q.z,q.angle);
  m.quad([-A,low,D],[0,peak,d-h],[0,peak,-d+h],[-A,low,-D],roofTint,13,k,2*D/3);
  m.quad([A,low,-D],[0,peak,-d+h],[0,peak,d-h],[A,low,D],roofTint,13,k,2*D/3);
  if(hip){
    m.tri([-A,low,D],[A,low,D],[0,peak,d-h],roofTint,13,2*A/3,k);
    m.tri([A,low,-D],[-A,low,-D],[0,peak,-d+h],roofTint,13,2*A/3,k)
  }else{
    const gTint=cfg.style==='tudor'?CREAM:(cfg.wallTint??0x9a4d3a);
    const gTile=cfg.style==='tudor'?ENAMEL:(cfg.wallTile??STREET_BRICK);
    m.tri([-a,top,d],[a,top,d],[0,peak,d],gTint,gTile);
    m.tri([a,top,-d],[-a,top,-d],[0,peak,-d],gTint,gTile);
    if(cfg.style==='tudor'&&m.buildingLod<2){
      for(const s of [-1,1]){
        const gz=s*(d+.04);
        m.box(0,top+rise*.5,gz,.16,rise,.07,TIMBER,OAK);
        m.box(0,top+rise*.42,gz,a*1.12,.14,.07,TIMBER,OAK);
        if(m.buildingLod===0)for(const t of [-1,1]){
          m.tube([0,top+rise*.42,gz],[t*a*.52,top+.06,gz],.05,.05,TIMBER,4,OAK)
        }
      }
    }
  }
  if(m.buildingLod<2){
    // Eave fascia boards
    for(const s of [-1,1]){
      m.quad([s*A,low-.18,s*D],[s*A,low-.18,-s*D],[s*A,low+.06,-s*D],[s*A,low+.06,s*D],trim,ENAMEL);
      if(hip)m.quad([-s*A,low-.18,s*D],[s*A,low-.18,s*D],[s*A,low+.06,s*D],[-s*A,low+.06,s*D],trim,ENAMEL)
    }
    // Pitched dormers on the broad roof slopes
    if(q.d>11&&rise>1.7){
      const dCount=q.d>19?3:2;
      const dWallTint=cfg.style==='tudor'?CREAM:trim;
      const dWallTile=cfg.style==='tudor'?ENAMEL:SIDING;
      const dY=top+rise*.26,dX=a*.64;
      for(let i=0;i<dCount;i++){
        const dz=(i-(dCount-1)*.5)*Math.min(5.2,q.d*.28);
        // Dormers sit along the +-X slopes; orient via local transform
        m.at(q.x,0,q.z,q.angle+Math.PI*.5);
        roofDormer(m,-dz,dY,dX,1,rise,dWallTint,dWallTile,roofTint,trim);
        roofDormer(m,-dz,dY,-dX,-1,rise,dWallTint,dWallTile,roofTint,trim);
        m.at(q.x,0,q.z,q.angle)
      }
    }
    brickChimneys(m,b,q,top,rise,q.d>16?2:1,cfg.chimneyTint??BRICK_CHIMNEY)
  }
  return rise
}

/** Pick the primary street-facing wall for a Greek Row chapter house. */
function pickFrontWall(b,w,cfg){
  const plan=survey(b,w);
  if(cfg.edge!=null){
    const hit=plan.walls.find(e=>!e.ring&&e.index===cfg.edge);
    if(hit)return {plan,front:hit}
  }
  const cands=plan.walls.filter(e=>!e.ring&&e.party<1.5&&e.len>=4.2)
    .sort((a,c)=>(a.street-c.street)||(c.len-a.len));
  return {plan,front:cands[0]||plan.front}
}

/** Category A: Full bespoke historic Greek Row mansion specifications
 * (17 chapter houses that previously fell back to generic flat boxes). */
export const GREEK_MANSIONS=new Map([
  // Mendota Court
  [102318279,{name:'Sigma Alpha Epsilon',letters:'ΣΑΕ',style:'georgian',edge:0,twoStory:true,
    wallTile:STREET_BRICK,wallTint:0x8e3f32,trim:WHITE,shutter:SHUTTERS_BLACK,roofTint:SLATE,
    plaqueBg:0x361f54,ink:GOLD,door:0x2e1a16,porticoW:7.4}],
  [102322748,{name:'Psi Upsilon (616 Mendota Ct)',letters:'ΨΥ',style:'colonial',edge:0,twoStory:true,
    wallTile:SIDING,wallTint:0xede8dc,trim:WHITE,shutter:SHUTTERS_GREEN,roofTint:SLATE,
    plaqueBg:0x6b1e29,ink:GOLD,door:0x243b2d,porticoW:6.2}],
  [102318275,{name:'Beta Theta Pi',letters:'ΒΘΠ',style:'tudor',edge:2,twoStory:false,
    wallTile:9,wallTint:0xc8baa0,upperTint:0xe8dfc9,trim:CREAM,shutter:0,roofTint:SLATE_WARM,
    plaqueBg:0x7a1c2d,ink:GOLD,door:0x3c2519,porticoW:5.6}],
  // North Frances / Lakelawn / Iota Ct / Langdon West & East
  [102322715,{name:'Delta Upsilon',letters:'ΔΥ',style:'georgian',edge:3,twoStory:true,
    wallTile:STREET_BRICK,wallTint:0x9b4b38,trim:WHITE,shutter:SHUTTERS_NAVY,roofTint:SLATE,
    plaqueBg:0x1b3559,ink:GOLD,door:0x1c2e45,porticoW:5.8}],
  [102322705,{name:'Alpha Gamma Rho',letters:'ΑΓΡ',style:'prairie',edge:6,twoStory:false,
    wallTile:STREET_BRICK,wallTint:0xa86b4a,trim:CREAM,shutter:0,roofTint:SLATE_WARM,
    plaqueBg:0x1f472c,ink:GOLD,door:0x4a2c1a}],
  [102323475,{name:'Alpha Xi Delta',letters:'ΑΞΔ',style:'georgian',edge:4,twoStory:true,
    wallTile:STREET_BRICK,wallTint:0x964536,trim:WHITE,shutter:SHUTTERS_NAVY,roofTint:SLATE,
    plaqueBg:0x192f56,ink:GOLD,door:0x1c2d4a,porticoW:6.4}],
  [102322728,{name:'Alpha Epsilon Phi',letters:'ΑΕΦ',style:'colonial',edge:8,twoStory:false,
    wallTile:SIDING,wallTint:0xeae4d5,trim:WHITE,shutter:SHUTTERS_GREEN,roofTint:SLATE,
    plaqueBg:0x1e4a35,ink:WHITE,door:0x224432}],
  [102322745,{name:'Alpha Delta Phi',letters:'ΑΔΦ',style:'tudor',edge:4,twoStory:false,
    wallTile:STREET_BRICK,wallTint:0x824638,upperTint:0xe6dcc5,trim:CREAM,shutter:0,roofTint:SLATE_WARM,
    plaqueBg:0x1b462f,ink:WHITE,door:0x3b2419}],
  [102322735,{name:'Sigma Delta Tau',letters:'ΣΔΤ',style:'colonial',edge:4,twoStory:false,
    wallTile:SIDING,wallTint:0xe6decb,trim:WHITE,shutter:SHUTTERS_NAVY,roofTint:SLATE,
    plaqueBg:0x254873,ink:GOLD,door:0x263f5e}],
  [102323474,{name:'Chi Psi',letters:'ΧΨ',style:'tudor',edge:13,twoStory:false,
    wallTile:9,wallTint:0xc2b399,upperTint:0xe5dbc6,trim:CREAM,shutter:0,roofTint:SLATE_WARM,
    plaqueBg:0x3b215a,ink:GOLD,door:0x3d2418}],
  [102343080,{name:'Pi Beta Phi',letters:'ΠΒΦ',style:'georgian',edge:1,twoStory:true,
    wallTile:STREET_BRICK,wallTint:0x974437,trim:WHITE,shutter:SHUTTERS_BLACK,roofTint:SLATE,
    plaqueBg:0x661e2e,ink:0xc4d8e8,door:0x4c1d24,porticoW:6.2}],
  [102332632,{name:'Theta Delta Chi',letters:'ΘΔΧ',style:'prairie',edge:3,twoStory:false,
    wallTile:STREET_BRICK,wallTint:0x8c553f,trim:CREAM,shutter:0,roofTint:SLATE_WARM,
    plaqueBg:0x202326,ink:0x9ec5e6,door:0x3d251b}],
  [102332627,{name:'Alpha Sigma Phi',letters:'ΑΣΦ',style:'georgian',edge:0,twoStory:false,
    wallTile:STREET_BRICK,wallTint:0x9c4e3b,trim:WHITE,shutter:SHUTTERS_BLACK,roofTint:SLATE,
    plaqueBg:0x731d25,ink:0xd6d2c8,door:0x471e20}],
  [867874162,{name:'Sigma Lambda Gamma',letters:'ΣΛΓ',style:'colonial',edge:0,twoStory:false,
    wallTile:SIDING,wallTint:0xefeae0,trim:WHITE,shutter:SHUTTERS_BLACK,roofTint:SLATE,
    plaqueBg:0x751d47,ink:WHITE,door:0x571d38}],
  [102343101,{name:'Kappa Alpha Theta',letters:'ΚΑΘ',style:'georgian',edge:6,twoStory:true,
    wallTile:STREET_BRICK,wallTint:0x954638,trim:WHITE,shutter:SHUTTERS_BLACK,roofTint:SLATE,
    plaqueBg:0x1d1f21,ink:GOLD,door:0x222325}],
  [102343104,{name:'Phi Gamma Delta',letters:'ΦΓΔ',style:'tudor',edge:2,twoStory:false,
    wallTile:9,wallTint:0xc5b69a,upperTint:0xe7dec8,trim:CREAM,shutter:0,roofTint:SLATE_WARM,
    plaqueBg:0x3b2260,ink:WHITE,door:0x3b2419}],
  [102343103,{name:'Delta Tau Delta',letters:'ΔΤΔ',style:'colonial',edge:12,twoStory:false,
    wallTile:SIDING,wallTint:0xeeeae0,trim:WHITE,shutter:SHUTTERS_GREEN,roofTint:SLATE,
    plaqueBg:0x3a245e,ink:GOLD,door:0x243b2c}],
]);

/** Category B: Langdon Street Greek Row houses already in `street-finishes.js`,
 * enriched in place with Classical porticoes, pediments, Greek letter plaques,
 * shutters, chimneys, hedges, entry piers & warm brass porch lanterns. */
export const GREEK_DRESS=new Map([
  [102332637,{name:'Gamma Phi Beta',letters:'ΓΦΒ',style:'prairie',edge:0,twoStory:false,
    plaqueBg:0x5c3626,ink:0xf2d3d8,shutter:SHUTTERS_BLACK,chimneys:2}],
  [102332629,{name:'Phi Kappa Sigma',letters:'ΦΚΣ',style:'georgian',edge:1,twoStory:false,
    plaqueBg:0x1c1e20,ink:GOLD,shutter:SHUTTERS_BLACK,cornice:true}],
  [102332633,{name:'Delta Theta Sigma',letters:'ΔΘΣ',style:'prairie',edge:0,twoStory:false,
    plaqueBg:0x5c4220,ink:GOLD,shutter:SHUTTERS_GREEN,chimneys:1}],
  [102332624,{name:'Pi Kappa Phi',letters:'ΠΚΦ',style:'colonial',edge:10,existingPorch:true,open:true,
    plaqueBg:0x1c3460,ink:GOLD,shutter:SHUTTERS_NAVY,hedges:false}],
  [102316447,{name:'Phi Delta Theta',letters:'ΦΔΘ',style:'prairie',edge:5,twoStory:false,
    plaqueBg:0x1d4b82,ink:WHITE,shutter:SHUTTERS_NAVY,chimneys:2,porticoW:4.8}],
  [102332640,{name:'Acacia',letters:'ΑΚΑ',style:'georgian',edge:3,twoStory:false,
    plaqueBg:0x1c1d1f,ink:GOLD,shutter:SHUTTERS_BLACK,cornice:true}],
  [102332626,{name:'Tau Kappa Epsilon',letters:'ΤΚΕ',style:'georgian',edge:3,twoStory:false,
    plaqueBg:0x781d26,ink:0xd4d6d8,shutter:SHUTTERS_BLACK,cornice:true}],
  [102343100,{name:'Zeta Beta Tau',letters:'ΖΒΤ',style:'georgian',edge:1,twoStory:true,
    plaqueBg:0x1f497d,ink:GOLD,shutter:SHUTTERS_NAVY,cornice:true,porticoW:6.4}],
  [102323479,{name:'Delta Chi',letters:'ΔΧ',style:'tudor',edge:3,twoStory:false,
    plaqueBg:0x7a1e24,ink:GOLD,tudorBand:true,chimneys:2}],
  [102343115,{name:'Pi Kappa Alpha',letters:'ΠΚΑ',style:'georgian',edge:3,twoStory:true,
    plaqueBg:0x6b1a28,ink:GOLD,shutter:SHUTTERS_BLACK,cornice:true,porticoW:7.2}],
  [102323470,{name:'Kappa Kappa Gamma',letters:'ΚΚΓ',style:'tudor',edge:3,twoStory:false,
    plaqueBg:0x1a3059,ink:0x9ac6e8,tudorBand:true,chimneys:2,porticoW:6.0}],
  [102332619,{name:'Alpha Chi Omega',letters:'ΑΧΩ',style:'georgian',edge:13,existingPorch:true,two:true,
    plaqueBg:0x7a1e28,ink:GOLD,shutter:SHUTTERS_GREEN,chimneys:2,cornice:true}],
  [102359664,{name:'Sigma Pi',letters:'ΣΠ',style:'colonial',edge:1,existingPorch:true,two:true,
    plaqueBg:0x3d2a5c,ink:GOLD,shutter:SHUTTERS_BLACK,chimneys:1}],
  [102343065,{name:'Delta Delta Delta',letters:'ΔΔΔ',style:'colonial',edge:5,twoStory:true,
    plaqueBg:0x24568a,ink:GOLD,shutter:SHUTTERS_NAVY,cornice:true,porticoW:7.0}],
  [102359660,{name:'Sigma Chi',letters:'ΣΧ',style:'tudor',edge:3,twoStory:false,
    plaqueBg:0x1d4e89,ink:GOLD,tudorBand:true,chimneys:1,porticoW:5.2}],
  [102360239,{name:'Chi Omega',letters:'ΧΩ',style:'georgian',edge:3,twoStory:true,
    plaqueBg:0x7d1c24,ink:GOLD,shutter:SHUTTERS_BLACK,chimneys:2,cornice:true,porticoW:5.4,sideEdge:0}],
  [102343083,{name:'Alpha Phi',letters:'ΑΦ',style:'georgian',edge:10,existingPorch:true,two:false,
    plaqueBg:0x631a2c,ink:0xd8dce0,shutter:SHUTTERS_BLACK,chimneys:2,cornice:true}],
  [102360240,{name:'Delta Gamma',letters:'ΔΓ',style:'tudor',edge:10,existingPorch:true,two:false,
    plaqueBg:0x1b345c,ink:0xe8b7a8,tudorBand:true,chimneys:2,lawnEdge:6}],
]);

export function isGreekMansion(id){return GREEK_MANSIONS.has(id)}
export function isGreekRow(id){return GREEK_MANSIONS.has(id)||GREEK_DRESS.has(id)}

/** Build a complete historic Greek Row mansion for a Category A building. */
export function greekRowHouse(m,b,w,lod){
  const cfg=GREEK_MANSIONS.get(b[0]);
  if(!cfg)return false;
  const [id,,,base,rawH,rawN,rings]=b;
  const q=lot(rings[0]),{plan,front}=pickFrontWall(b,w,cfg);
  const near=lod===0,far=lod===2;
  m.buildingLod=lod;

  const storeys=Math.max(2,Math.min(4,rawN||3));
  const eaveH=Math.max(6.2,rawH*.88);
  const plinthH=.92;
  const floorH=(eaveH-plinthH)/storeys;
  const wallTile=cfg.wallTile??STREET_BRICK;
  const wallTint=cfg.wallTint??0x944838;
  const trim=cfg.trim??WHITE;
  const sashTile=cfg.style==='tudor'?IRON_SASH:PAINTED_SASH;
  const rand=random(id^0x4a2f);

  // Build every exterior wall with historic masonry/siding, limestone plinth,
  // multi-pane windows, shutters, sills/lintels, Tudor half-timbering, and dentil cornice.
  for(const e of plan.walls){
    const len=e.len;
    if(len<.05)continue;
    m.at(e.x,base,e.z,e.angle);
    const level=u=>{const [X,,Z]=m.point(u,0,.3);return w.floor(X,Z)-base};
    const foot=Math.min(0,level(0),level(len*.5),level(len))-.95;

    // Limestone foundation plinth + water table
    face(m,0,len,foot,plinthH,PLINTH,CUT_STONE);
    if(!far)m.box(len*.5,plinthH+.06,.04,len,.12,.10,LIMESTONE,CUT_STONE);

    const upperSplit=cfg.style==='tudor'&&storeys>=2?plinthH+floorH:eaveH;
    // Main wall body (lower masonry + optional Tudor stucco upper story)
    face(m,0,len,plinthH,upperSplit,wallTint,wallTile);
    if(upperSplit<eaveH-.1){
      face(m,0,len,upperSplit,eaveH,cfg.upperTint??CREAM,SIDING);
      if(!far)m.box(len*.5,upperSplit,.05,len,.18,.12,LIMESTONE,CUT_STONE)
    }

    // Window bays along open exterior walls
    if(!e.ring&&e.party<1.5&&len>2.4){
      const pitch=cfg.style==='tudor'?3.1:3.35;
      const bays=Math.max(1,Math.round((len-1.2)/pitch));
      const span=(len-1.2)/bays;
      const ww=Math.min(1.38,span*.46),wh=Math.min(1.62,floorH*.54);
      const isFront=e===front;
      for(let k=0;k<storeys;k++){
        const wy=plinthH+k*floorH+floorH*.48;
        if(wy-wh*.5<e.party+.4)continue;
        for(let j=0;j<bays;j++){
          const ux=.6+(j+.5)*span;
          // Leave central ground-floor bay on the front wall for the entry doorway
          if(isFront&&k===0&&Math.abs(ux-len*.5)<1.45)continue;
          const depth=near?.12:0;
          const gTint=shade(0xd8e0e4,.84+.28*rand());
          // Window pane (gets warm night room glow via markWindows + dressWindows)
          m.panel(ux,wy,.035,ww,wh,gTint,sashTile,2,2);
          if(near){
            // Limestone sill & lintel
            m.box(ux,wy-wh*.5-.055,.06,ww+.22,.11,.12,LIMESTONE,CUT_STONE);
            m.panel(ux,wy+wh*.5+.075,.055,ww+.24,.15,LIMESTONE,CUT_STONE);
            // Contrasting Classical/Colonial shutters flanking windows
            if(cfg.shutter&&span-ww>.75){
              const sw=Math.min(.36,(span-ww)*.38);
              for(const s of [-1,1]){
                m.panel(ux+s*(ww*.5+sw*.5+.03),wy,.045,sw,wh+.04,cfg.shutter,ENAMEL)
              }
            }
          }else if(!far&&isFront){
            m.panel(ux,wy-wh*.5-.05,.045,ww+.20,.10,LIMESTONE,CUT_STONE);
            m.panel(ux,wy+wh*.5+.07,.045,ww+.22,.14,LIMESTONE,CUT_STONE)
          }
        }
      }
      // Corner trim boards / limestone quoins
      if(near&&len>4.5){
        for(const qx of [.18,len-.18]){
          m.box(qx,(plinthH+eaveH)*.5,.035,.32,eaveH-plinthH,.07,
            cfg.style==='colonial'?trim:LIMESTONE,cfg.style==='colonial'?ENAMEL:CUT_STONE)
        }
      }
      // Tudor half-timbering on upper floor (aligned strictly to solid window piers!)
      if(cfg.style==='tudor'&&upperSplit<eaveH-.6&&(near||(!far&&e.street<20))){
        tudorTimberBand(m,e,base,upperSplit+.14,eaveH-.28,pitch)
      }
    }
  }

  // Continuous dentil cornice crowning the walls
  if(!far){
    course(m,rings[0],base+eaveH-.38,base+eaveH+.04,.24,trim,ENAMEL);
    if(near){
      for(const e of plan.walls)if(!e.ring&&e.len>2.5&&e.party<eaveH-1){
        m.at(e.x,base,e.z,e.angle);
        m.panel(e.len*.5,eaveH-.42,.18,e.len,.24,shade(trim,.95),DENTIL,Math.max(4,Math.round(e.len/.55)))
      }
    }
  }

  // Pitched slate hip/gable roof + dormers + brick chimneys
  mansionRoof(m,b,q,eaveH,cfg);

  // Classical / Tudor / Prairie front portico + Greek letter plaque + hedges + lanterns
  if(front)greekPortico(m,b,w,front,cfg,floorH,eaveH);
  m.at();
  return true
}

/** Category B: Enrich a Langdon Street Greek Row house that was already built
 * by `dressed()` (`street-finishes.js`), keeping all street-finishes survey
 * invariants and sidewalk bounds strictly intact. */
export function dressGreekRow(m,b,w,lod,spec){
  const cfg=GREEK_DRESS.get(b[0]);
  if(!cfg)return;
  const [,,,base,rawH,rawN,rings]=b;
  const q=lot(rings[0]),{plan,front}=pickFrontWall(b,w,cfg);
  if(!front)return;
  const near=lod===0,far=lod===2;
  m.buildingLod=lod;

  const eaveH=spec.eave||rawH;
  const storeys=Math.max(2,Math.min(4,rawN||3));
  const floorH=(eaveH-.5)/storeys;

  // 1. Portico / Porch upgrade on the Langdon-facing front wall
  if(cfg.existingPorch){
    crownExistingPorch(m,b,w,front,cfg,floorH,eaveH,!!cfg.two,!!cfg.open)
  }else{
    greekPortico(m,b,w,front,cfg,floorH,eaveH)
  }

  // 2. Dentil cornice band along the front elevation (and side street elevation)
  if(cfg.cornice&&!far&&front.len>4){
    m.at(front.x,base,front.z,front.angle);
    m.box(front.len*.5,eaveH-.14,.14,front.len+.2,.24,.28,WHITE,ENAMEL);
    if(near){
      m.panel(front.len*.5,eaveH-.36,.16,front.len,.24,shade(WHITE,.95),DENTIL,Math.max(6,Math.round(front.len/.52)))
    }
  }

  // 3. Tudor half-timber frieze band right beneath eaves (strictly above upper window heads!)
  if(cfg.tudorBand&&!far){
    const yHi=eaveH-.12,yLo=eaveH-.84;
    tudorTimberBand(m,front,base,yLo,yHi,0);
    if(cfg.lawnEdge!=null){
      const le=plan.walls.find(e=>!e.ring&&e.index===cfg.lawnEdge);
      if(le){
        tudorTimberBand(m,le,base,yLo,yHi,0);
        // Continuous boxwood hedge border & limestone edging along Delta Gamma's lawn wing (no piers)
        m.at(le.x,base,le.z,le.angle);
        frontYard(m,w,base,le.len*.5,le.len,.75,0,Math.min(le.path,le.street),b[0]^0x3c19,true,false)
      }
    }
  }

  // 4. Decorative shutters flanking upper-story street-facing windows (e.g. Chi Omega side + front, AXO, Tri-Delt)
  if(cfg.shutter&&near&&!cfg.open){
    const shutterWalls=[front];
    if(cfg.sideEdge!=null){
      const se=plan.walls.find(e=>!e.ring&&e.index===cfg.sideEdge);
      if(se)shutterWalls.push(se)
    }
    for(const e of shutterWalls){
      if(e.len<6)continue;
      m.at(e.x,base,e.z,e.angle);
      // Add crisp corner pilasters/quoins framing the historic brick/clapboard elevation
      for(const qx of [.20,e.len-.20]){
        m.box(qx,eaveH*.5,.05,.32,eaveH-.4,.08,LIMESTONE,CUT_STONE)
      }
    }
  }

  // 5. Tall Georgian brick chimneys with limestone caps on the roof
  if(cfg.chimneys&&!far&&q&&spec.eave){
    const rise=Math.min(q.w*.34,rawH*.42,3.8);
    brickChimneys(m,b,q,base+eaveH,rise,cfg.chimneys)
  }

  m.at()
}
