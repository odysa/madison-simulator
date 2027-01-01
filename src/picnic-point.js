// Ebling Circle (Fire Circle #6) at the tip of Picnic Point.
// Original curved stacked-limestone seating walls with two accessible walkable
// openings, unlit central stacked-fieldstone fire pit with ash bed and split
// unlit oak logs, weathered flagstone hearth apron, and the surveyed curved
// hillside stone retaining wall. Built into one distance-culled light.solid
// mesh for identical WebGPU and WebGL 2 shading, shadows and climate response.
import * as T from 'three';
import {Batch,shade} from './mesh.js';
import {TAU,dist,random} from './geo.js';
import {EBLING_CIRCLE,EBLING_ARCS,EBLING_RETAINING_WALL} from './picnic-point-site.js';

// Natural weathered Wisconsin dolostone, Madison buff limestone & glacial fieldstone swatches.
const LIMESTONE_WALL=[0xd9ceb7,0xd1c4aa,0xded4c0,0xc6beae,0xd4c6ab,0xc2b7a3];
const LIMESTONE_CAP=[0xe3dac6,0xdad0ba,0xe7dfd0,0xd2c8b4,0xddd3be];
const FIELDSTONE_PIT=[0xcabfa8,0xbab2a2,0xd5c9b3,0xa9a194,0xc3b49d,0x9e978b];
const HEARTH_SLAB=[0xc7beab,0xbdb5a4,0xd0c7b3,0xb4ac9c];
const MORTAR=0x5d574e;
const PIT_MORTAR=0x46423c;
const ASH_CENTER=0x827e78;
const ASH_EDGE=0x47433e;
const CHAR_STONE=0x2d2a28;
const OAK_BARK=0x655546;
const OAK_HEART=0xb49672;
const OAK_CHAR=0x2f2a26;

const TILE_MORTAR=0;
const TILE_GRAVEL=5;
const TILE_BARK=11;
const TILE_WOOD=12;
const TILE_SLAB=37;
const TILE_ROCK=45;
const TILE_STONE=46;

function pick(list,rng){
  return list[Math.floor(rng()*list.length)]
}

// Add one curved radial stone block between angles [a0, a1], radii [r0, r1],
// and heights [y0, y1] in local coordinates around the circle center.
// Optional top bevel softens coping lips so grazing sunlight catches the edge.
function addArcBlock(m,a0,a1,r0,r1,y0,y1,color,tile,{
  bevel=0,
  capEnds=true,
  innerShade=1,
  outerShade=1,
  topShade=1,
  uvScale=1.15,
  uvOffset=0
}={}){
  const ca0=Math.cos(a0),sa0=Math.sin(a0),ca1=Math.cos(a1),sa1=Math.sin(a1);
  const arcLen=Math.abs(a1-a0)*(r0+r1)*.5;
  const h=y1-y0,thick=r1-r0;
  const u0=uvOffset,uw=Math.max(.12,arcLen/uvScale),vh=Math.max(.08,h/uvScale),vd=Math.max(.12,thick/uvScale);
  const pt=(c,s,r,y)=>[c*r,y,s*r];

  const yTopSide=bevel>0?y1-bevel:y1;
  const r0Top=bevel>0?r0+bevel:r0;
  const r1Top=bevel>0?r1-bevel:r1;

  const coOut=outerShade===1?color:shade(color,outerShade);
  const coIn=innerShade===1?color:shade(color,innerShade);
  const coTop=topShade===1?color:shade(color,topShade);

  // Outer curved face (normal points radially outward).
  m.quad(
    pt(ca0,sa0,r1,y0),pt(ca0,sa0,r1,yTopSide),
    pt(ca1,sa1,r1,yTopSide),pt(ca1,sa1,r1,y0),
    coOut,tile,vh,uw,0,u0
  );
  // Inner curved face (normal points radially inward).
  m.quad(
    pt(ca1,sa1,r0,y0),pt(ca1,sa1,r0,yTopSide),
    pt(ca0,sa0,r0,yTopSide),pt(ca0,sa0,r0,y0),
    coIn,tile,vh,uw,0,u0
  );

  // Optional upper chamfers along outer & inner lips.
  if(bevel>0){
    m.quad(
      pt(ca0,sa0,r1,yTopSide),pt(ca0,sa0,r1Top,y1),
      pt(ca1,sa1,r1Top,y1),pt(ca1,sa1,r1,yTopSide),
      shade(coTop,.95),tile,.08,uw,0,u0
    );
    m.quad(
      pt(ca1,sa1,r0,yTopSide),pt(ca1,sa1,r0Top,y1),
      pt(ca0,sa0,r0Top,y1),pt(ca0,sa0,r0,yTopSide),
      shade(coTop,.96),tile,.08,uw,0,u0
    )
  }

  // Top face (CCW from above -> normal points +Y up).
  m.quad(
    pt(ca0,sa0,r1Top,y1),pt(ca0,sa0,r0Top,y1),
    pt(ca1,sa1,r0Top,y1),pt(ca1,sa1,r1Top,y1),
    coTop,tile,vd,uw,0,u0,[0,1,0]
  );

  // Radial end faces (outward-pointing CCW at a0 and a1).
  if(capEnds){
    const coEnd=shade(color,.92);
    m.quad(
      pt(ca0,sa0,r1,y0),pt(ca0,sa0,r0,y0),
      pt(ca0,sa0,r0,yTopSide),pt(ca0,sa0,r1,yTopSide),
      coEnd,tile,vd,vh
    );
    m.quad(
      pt(ca1,sa1,r0,y0),pt(ca1,sa1,r1,y0),
      pt(ca1,sa1,r1,yTopSide),pt(ca1,sa1,r0,yTopSide),
      coEnd,tile,vd,vh
    );
    if(bevel>0){
      m.quad(
        pt(ca0,sa0,r1,yTopSide),pt(ca0,sa0,r0,yTopSide),
        pt(ca0,sa0,r0Top,y1),pt(ca0,sa0,r1Top,y1),
        coEnd,tile,vd,.08
      );
      m.quad(
        pt(ca1,sa1,r0,yTopSide),pt(ca1,sa1,r1,yTopSide),
        pt(ca1,sa1,r1Top,y1),pt(ca1,sa1,r0Top,y1),
        coEnd,tile,vd,.08
      )
    }
  }
}

// 1. Weathered flagstone hearth apron ring framing the central fire pit.
function buildHearthApron(m,rng){
  const {pitOuter,apronOuter}=EBLING_CIRCLE;
  const count=18,gap=.018;
  for(let i=0;i<count;i++){
    const a0=i/count*TAU+gap*.5;
    const a1=(i+1)/count*TAU-gap*.5;
    const r0=pitOuter-.02;
    const r1=apronOuter+(rng()-.5)*.08;
    const top=.028+(rng()-.5)*.008;
    addArcBlock(m,a0,a1,r0,r1,-.08,top,pick(HEARTH_SLAB,rng),TILE_SLAB,{
      bevel:.011,
      topShade:.95+.08*rng(),
      uvScale:1.35,
      uvOffset:rng()*2
    })
  }
}

// 2. Central stacked-fieldstone fire pit ring — LEFT UNLIT (cold ash, gravel,
// charred stones and neatly resting dry split oak logs; no flames or glow).
function buildUnlitFirePit(m,rng){
  const {pitInner,pitOuter,pitHeight}=EBLING_CIRCLE;

  // Recessed dark mortar structural core sunk below grade so zero gaps appear.
  const coreSegs=24;
  for(let i=0;i<coreSegs;i++){
    const a0=i/coreSegs*TAU,a1=(i+1)/coreSegs*TAU;
    addArcBlock(m,a0,a1,pitInner+.025,pitOuter-.025,-.16,pitHeight-.065,PIT_MORTAR,TILE_MORTAR,{
      capEnds:false,innerShade:.74,outerShade:.92
    })
  }

  // Three staggered courses of individual weathered fieldstones & limestone blocks.
  const courses=[
    {y0:-.08,y1:.12,count:16,phase:0,charIn:.52},
    {y0:.128,y1:.245,count:18,phase:.52,charIn:.60},
    {y0:.253,y1:.355,count:17,phase:.18,charIn:.70}
  ];
  for(const c of courses){
    const step=TAU/c.count;
    for(let i=0;i<c.count;i++){
      const a0=(i+c.phase)*step+.014;
      const a1=(i+1+c.phase)*step-.014;
      const rIn=pitInner+(rng()-.5)*.024;
      const rOut=pitOuter+(rng()-.5)*.026;
      const baseColor=pick(FIELDSTONE_PIT,rng);
      const tile=TILE_STONE;
      addArcBlock(m,a0,a1,rIn,rOut,c.y0,c.y1,baseColor,tile,{
        bevel:.010,
        innerShade:c.charIn+.10*rng(),
        outerShade:.92+.12*rng(),
        uvScale:.95,
        uvOffset:rng()*3
      })
    }
  }

  // Thick overhanging wedge limestone capstones topping the fire pit ring.
  const capCount=14,capStep=TAU/capCount;
  for(let i=0;i<capCount;i++){
    const a0=i*capStep+.012;
    const a1=(i+1)*capStep-.012;
    const rIn=pitInner-.025+(rng()-.5)*.012;
    const rOut=pitOuter+.032+(rng()-.5)*.016;
    const top=pitHeight+(rng()-.5)*.008;
    addArcBlock(m,a0,a1,rIn,rOut,pitHeight-.072,top,pick(LIMESTONE_CAP,rng),TILE_SLAB,{
      bevel:.014,
      innerShade:.76,
      outerShade:.94,
      topShade:.95+.08*rng(),
      uvScale:1.1,
      uvOffset:rng()*2
    })
  }

  // Unlit interior hearth bed: slightly mounded cold wood-ash center transitioning
  // to darker charcoal-gravel around the inner stone ring.
  const bedSegs=18,rMid=.44,rEdge=pitInner+.04;
  const yCenter=.125,yMid=.092,yEdge=.062;
  for(let i=0;i<bedSegs;i++){
    const a0=i/bedSegs*TAU,a1=(i+1)/bedSegs*TAU;
    const c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1);
    // Center ash cone triangle (upward normal).
    m.tri(
      [0,yCenter,0],[c1*rMid,yMid,s1*rMid],[c0*rMid,yMid,s0*rMid],
      shade(ASH_CENTER,.94+.10*rng()),TILE_GRAVEL,.7,.7
    );
    // Outer charcoal-gravel ring quad (upward normal).
    m.quad(
      [c0*rMid,yMid,s0*rMid],[c1*rMid,yMid,s1*rMid],
      [c1*rEdge,yEdge,s1*rEdge],[c0*rEdge,yEdge,s0*rEdge],
      shade(ASH_EDGE,.92+.12*rng()),TILE_GRAVEL,.65,.45,0,0,[0,1,0]
    )
  }

  // Cold charred hearth cobbles scattered quietly in the ash bed.
  for(let i=0;i<11;i++){
    const ang=i*2.39996+rng()*.35;
    const rad=.14+.52*rng();
    const rx=.05+.04*rng(),ry=.03+.02*rng(),rz=.045+.035*rng();
    m.oval(Math.cos(ang)*rad,.085+ry*.35,Math.sin(ang)*rad,rx,ry,rz,
      shade(CHAR_STONE,.82+.42*rng()),6,4,TILE_ROCK)
  }

  // Unlit weathered split oak firewood & dry kindling resting quietly in the pit.
  // Built from angled cylindrical bark logs paired with flat split heartwood faces.
  const logs=[
    {a:[-.44,.11,-.12],b:[.26,.28,.08],r0:.058,r1:.048,charTip:true},
    {a:[.38,.11,-.28],b:[-.18,.29,.16],r0:.054,r1:.046,charTip:true},
    {a:[-.14,.11,.42],b:[.18,.26,-.24],r0:.052,r1:.044,charTip:false},
    {a:[-.36,.10,.26],b:[.32,.13,.22],r0:.046,r1:.042,charTip:false},
    {a:[.10,.10,-.40],b:[-.30,.14,-.24],r0:.044,r1:.038,charTip:false},
    // Smaller dry kindling sticks tucked underneath.
    {a:[-.24,.12,-.04],b:[.24,.19,-.14],r0:.022,r1:.019,charTip:false},
    {a:[.04,.12,.26],b:[-.16,.20,-.18],r0:.020,r1:.017,charTip:false}
  ];
  for(const log of logs){
    const tone=shade(OAK_BARK,.88+.22*rng());
    m.tube(log.a,log.b,log.r0,log.r1,tone,7,TILE_BARK,1.8,true);
    // Split pale heartwood stripe along top face of larger oak logs.
    if(log.r0>.04){
      const topA=[log.a[0],log.a[1]+log.r0*.58,log.a[2]];
      const topB=[log.b[0],log.b[1]+log.r1*.58,log.b[2]];
      m.tube(topA,topB,log.r0*.52,log.r1*.50,shade(OAK_HEART,.90+.16*rng()),5,TILE_WOOD,1.6,true)
    }
    // Cold dark charred tip on previously used logs (matte, zero glow).
    if(log.charTip){
      const mid=[
        log.a[0]+(log.b[0]-log.a[0])*.72,
        log.a[1]+(log.b[1]-log.a[1])*.72,
        log.a[2]+(log.b[2]-log.a[2])*.72
      ];
      m.tube(mid,log.b,log.r1*1.04,log.r1*.94,OAK_CHAR,6,TILE_MORTAR,1,true)
    }
  }
}

// 3. Curved stacked-limestone seating walls (two arcs with two walkable openings).
function buildCurvedSeatingWalls(m,rng){
  const {benchInner,benchOuter,benchMid,benchHeight}=EBLING_CIRCLE;
  const wallTop=benchHeight-.085; // 0.375 m below the 8.5 cm limestone seat coping.

  for(const arc of EBLING_ARCS){
    const span=arc.end-arc.start;
    const arcLen=span*benchMid;

    // Continuous recessed dark mortar core (sunk -0.22 m into ground so zero floating gaps).
    const coreSteps=Math.max(8,Math.ceil(arcLen/.55));
    for(let i=0;i<coreSteps;i++){
      const a0=arc.start+span*(i/coreSteps)+.004;
      const a1=arc.start+span*((i+1)/coreSteps)-.004;
      addArcBlock(m,a0,a1,benchInner+.024,benchOuter-.024,-.22,wallTop+.006,MORTAR,TILE_MORTAR,{
        capEnds:i===0||i===coreSteps-1,
        innerShade:.88,outerShade:.92
      })
    }

    // Three staggered ashlar/fieldstone courses on inner & outer curved faces.
    const courses=[
      {y0:-.08,y1:.125,targetLen:.60,phase:0},
      {y0:.134,y1:.252,targetLen:.54,phase:.48},
      {y0:.261,y1:wallTop,targetLen:.58,phase:.16}
    ];
    for(const c of courses){
      const count=Math.max(5,Math.round(arcLen/c.targetLen));
      const dAng=span/count;
      const jointGap=.011/benchMid;
      for(let i=0;i<count;i++){
        const raw0=arc.start+(i+(i>0?c.phase*(i%2?.12:-.08):0))*dAng;
        const raw1=arc.start+(i+1+(i<count-1?c.phase*((i+1)%2?.12:-.08):0))*dAng;
        const a0=Math.max(arc.start,raw0)+jointGap;
        const a1=Math.min(arc.end,raw1)-jointGap;
        if(a1<=a0+.005)continue;
        // Slight per-stone radial relief & natural buff/gray limestone variation.
        const rIn=benchInner+(rng()-.5)*.016;
        const rOut=benchOuter+(rng()-.5)*.018;
        const baseColor=pick(LIMESTONE_WALL,rng);
        addArcBlock(m,a0,a1,rIn,rOut,c.y0,c.y1,baseColor,TILE_STONE,{
          bevel:.008,
          innerShade:.96+.07*rng(),
          outerShade:.94+.07*rng(),
          uvScale:1.15,
          uvOffset:rng()*2.5
        })
      }
    }

    // Squared dressed-limestone end-cheek piers framing each walkable opening.
    const pierAngular=.34/benchMid;
    for(const isStart of [true,false]){
      const a0=isStart?arc.start-.006:arc.end-pierAngular;
      const a1=isStart?arc.start+pierAngular:arc.end+.006;
      addArcBlock(m,a0,a1,benchInner-.014,benchOuter+.014,-.14,wallTop,LIMESTONE_WALL[0],TILE_STONE,{
        bevel:.010,innerShade:.98,outerShade:.96,uvScale:1.1
      })
    }

    // Continuous overhanging weathered limestone seat coping slabs (y = 0.375..0.460 m).
    const capCount=Math.max(6,Math.round(arcLen/.68));
    const capStep=span/capCount;
    const capGap=.010/benchMid;
    // Recessed mortar strip between coping slabs so joints read dark, never sky.
    for(let i=0;i<capCount;i++){
      const a0=arc.start+i*capStep-capGap;
      const a1=arc.start+(i+1)*capStep+capGap;
      if(i>0){
        addArcBlock(m,a0-capGap,a0+capGap,benchInner-.012,benchOuter+.012,wallTop,benchHeight-.008,MORTAR,TILE_MORTAR,{
          capEnds:false
        })
      }
      const s0=arc.start+i*capStep+(i===0?-.014:capGap);
      const s1=arc.start+(i+1)*capStep+(i===capCount-1?.014:-capGap);
      const top=benchHeight+(rng()-.5)*.004;
      addArcBlock(m,s0,s1,benchInner-.026,benchOuter+.026,wallTop,top,pick(LIMESTONE_CAP,rng),TILE_SLAB,{
        bevel:.015,
        innerShade:.96,
        outerShade:.94,
        topShade:.97+.06*rng(),
        uvScale:1.25,
        uvOffset:rng()*2
      })
    }
  }
}

// Add one straight sloped stone block between local X in [-len/2, +len/2]
// whose top smoothly slopes from yTop0 (at -len/2) to yTop1 (at +len/2).
function addSlopedBox(m,len,yBot,yTop0,yTop1,halfD,color,tile,uvScale=1.15){
  const x0=-len*.5,x1=len*.5,z0=-halfD,z1=halfD;
  const uw=Math.max(.12,len/uvScale),vh=Math.max(.08,((yTop0+yTop1)*.5-yBot)/uvScale),vd=Math.max(.12,(halfD*2)/uvScale);
  // Front (+Z), Back (-Z), Left (-X), Right (+X), Top (+Y)
  m.quad([x0,yBot,z1],[x1,yBot,z1],[x1,yTop1,z1],[x0,yTop0,z1],color,tile,uw,vh);
  m.quad([x1,yBot,z0],[x0,yBot,z0],[x0,yTop0,z0],[x1,yTop1,z0],shade(color,.95),tile,uw,vh);
  m.quad([x0,yBot,z0],[x0,yBot,z1],[x0,yTop0,z1],[x0,yTop0,z0],shade(color,.92),tile,vd,vh);
  m.quad([x1,yBot,z1],[x1,yBot,z0],[x1,yTop1,z0],[x1,yTop1,z1],shade(color,.92),tile,vd,vh);
  m.quad([x0,yTop0,z1],[x1,yTop1,z1],[x1,yTop1,z0],[x0,yTop0,z0],shade(color,1.02),tile,uw,vd)
}

// 4. Surveyed OSM curved dry-stacked stone retaining wall on the NW-W-SW uphill slope.
function buildRetainingWall(m,world,rng){
  const {x:cx,z:cz,y:baseY}=EBLING_CIRCLE;
  const pts=EBLING_RETAINING_WALL;
  const halfW=.26;

  // Compute continuous smooth wall top heights at each surveyed OSM vertex.
  const vertexTops=pts.map(([px,pz],idx)=>{
    const dx=px-cx,dz=pz-cz,r=Math.hypot(dx,dz)||1;
    const ux=dx/r,uz=dz/r;
    const raw=Math.max(baseY+.50,world.altitude(px+ux*.45,pz+uz*.45)+.14)-baseY;
    const endTaper=(idx===0||idx===pts.length-1)?.80:1;
    return raw*endTaper
  });

  // Build each curved chord along the 9 surveyed OSM vertices with smooth
  // continuous sloped stone courses and overhanging limestone coping slabs.
  for(let i=1;i<pts.length;i++){
    const [ax,az]=pts[i-1],[bx,bz]=pts[i];
    const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
    if(len<.05)continue;
    const topA=vertexTops[i-1],topB=vertexTops[i];
    const bot=-.24;

    const segs=Math.max(2,Math.round(len/.68));
    for(let s=0;s<segs;s++){
      const t0=s/segs,t1=(s+1)/segs;
      const p0x=ax-cx+dx*t0,p0z=az-cz+dz*t0;
      const p1x=ax-cx+dx*t1,p1z=az-cz+dz*t1;
      const yTop0=topA+(topB-topA)*t0;
      const yTop1=topA+(topB-topA)*t1;
      const segLen=len/segs;
      const ang=Math.atan2(dz,dx);
      const midX=(p0x+p1x)*.5,midZ=(p0z+p1z)*.5;

      m.at(cx+midX,baseY,cz+midZ,ang);
      // Continuous recessed dark mortar core.
      addSlopedBox(m,segLen+.08,bot,yTop0-.072,yTop1-.072,halfW*.90,MORTAR,TILE_MORTAR,1);

      // 3 smooth coursed weathered-limestone bands.
      for(let row=0;row<3;row++){
        const f0=row/3,f1=(row+1)/3;
        const r0a=-.08+(yTop0-.075-(-.08))*f0;
        const r1a=-.08+(yTop0-.075-(-.08))*f1-.008;
        const r0b=-.08+(yTop1-.075-(-.08))*f0;
        const r1b=-.08+(yTop1-.075-(-.08))*f1-.008;
        addSlopedBox(m,segLen-.014,Math.min(r0a,r0b),r1a,r1b,halfW+(rng()-.5)*.014,
          pick(LIMESTONE_WALL,rng),TILE_STONE,1.15)
      }

      // Smooth overhanging weathered limestone capstone slab.
      addSlopedBox(m,segLen-.008,Math.min(yTop0,yTop1)-.078,yTop0,yTop1,halfW*1.12,
        pick(LIMESTONE_CAP,rng),TILE_SLAB,1.25)
    }
  }
  m.at()
}

export function buildEblingGeometry(world){
  const m=new Batch();
  const rng=random(89061979);
  const {x,z,y}=EBLING_CIRCLE;
  m.at(x,y,z,0);
  buildHearthApron(m,rng);
  buildUnlitFirePit(m,rng);
  buildCurvedSeatingWalls(m,rng);
  m.at();
  buildRetainingWall(m,world,rng);
  return m.geometry()
}

export class PicnicPoint{
  constructor(scene,world,light){
    this.group=new T.Group();
    this.group.name='Picnic Point Ebling Circle';
    const mesh=new T.Mesh(buildEblingGeometry(world),light.solid);
    mesh.name='Ebling Circle Fire Circle #6';
    mesh.layers.enable(1);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    this.mesh=mesh;
    this.group.add(mesh);
    this.group.visible=false;
    scene.add(this.group)
  }
  update(x,z){
    this.group.visible=dist(x,z,EBLING_CIRCLE.x,EBLING_CIRCLE.z)<EBLING_CIRCLE.cullRadius
  }
}
