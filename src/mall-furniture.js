import * as T from 'three';
import {random,TAU} from './geo.js';
import {shade} from './mesh.js';
import {back,front,span,atStop,backScreen,eastFrame,westFrame,canopy,eastStop} from './street-station.js';
import {streetCenter} from './state-street.js';

// Street furniture in the recesses beside the carriageway. Actual map
// objects are placed first. Keep room to pass every shop door and use
// the racks and benches without putting a pot in the path of a cyclist.
export function furnishMall(w,tiles,add){
  const lampXs=[245,278,309,338.1,365.4,388.9,411,445,470,502,527,560,591,625,652,700,726,749,778,855];
  for(const [i,x0] of lampXs.entries()){
    const side=i%2===0?1:-1;
    for(const dx of [0,.74,-.74,1.53,-1.53,2.42,-2.42]){
      const x=x0+dx,z=streetCenter(x)+side*4.41;
      if(w.collide(x,z,.56))continue;
      const others=tiles.near(x,z,10);
      if([...others].some(o=>o.kind==='street_lamp'&&Math.hypot(o.x-x,o.z-z)<8))break;
      if(add('mall-light',x,z,.022+(side>0?Math.PI:0)))break
    }
  }
  // Repeated pairs at either end of the longer planted beds.
  for(const [x0,side] of [[246,-1],[253,1],[280,1],[291,-1],[312,1],[320.9,1],
    [332,1],[335,-1],[348,-1],[356,-1],[369,-1],[380,1],[398.5,1],[436,1],[463,-1],[484,1],[512,-1],
    [696,1],[709,1],[725,-1],[731,-1],[750.8,-1],[762,1],[772,-1]]){
    for(const offset of [0,-.76,.76,-1.44,1.44]){
      const x=x0+offset,z=streetCenter(x)+side*5.66;
      if(w.collide(x,z,.91))continue;
      if(add('mall-pot',x,z,.022))break
    }
  }
  // Iconic blue USPS collection boxes outside the Lake St Post Office and
  // near State Street cross-street intersections (Lake, Frances, Gilman, Gorham).
  for(const [x,z,a] of [
    [220.25,274.4,Math.PI/2],   // 441 N Lake St USPS Post Office (north box, chute faces Lake St)
    [220.20,275.3,Math.PI/2],   // 441 N Lake St USPS Post Office (south box, chute faces Lake St)
    [224.2,238.9,Math.PI],      // State St & N Lake St (outside 7-Eleven, chute faces State St)
    [334.7,275.9,-Math.PI/2],   // N Frances St (outside The UPS Store, chute faces Frances St)
    [530.5,245.2,Math.PI],      // State St & W Gilman St (chute faces State St)
    [654.2,248.1,Math.PI],      // State St & W Gorham St (chute faces State St)
  ]){
    if(!w.collide(x,z,.42))add('usps-box',x,z,a)
  }
  // Sidewalk café bistro tables tucked into wide State Street café recesses,
  // well behind the 3.66 m carriageway and 4.41 m lamp line.
  for(const [x0,side] of [[259,-1],[303,1],[430,-1],[479,1],[516,-1],[582,1],[626,-1]]){
    for(const offset of [0,-.85,.85]){
      const x=x0+offset,z=streetCenter(x)+side*6.15;
      if(w.collide(x,z,.88))continue;
      if(add('cafe-table',x,z,.022))break
    }
  }
  // The Four Lakes (2009) by Andrea Myklebust & Stanton Gray Sears:
  // granite trough, four carved glacial boulders, and bronze mother badger
  // with two cubs in Frances Plaza immediately east of State Street Brats.
  if(!w.collide(338.2,249.0,1.4)){
    const fx=338.2,fz=249.0,fa=.022,fy=w.altitude(fx,fz);
    tiles.insert({kind:'four-lakes',x:fx,y:fy,z:fz,a:fa},fx,fz);
    for(const [dx,dz,r,h] of [
      [-1.0,0,.58,.62],[0,0,.58,.62],[1.0,0,.58,.62],
      [-2.05,.45,.66,.92],[1.95,.55,.58,.78],[-1.65,-.95,.54,.54],[1.65,-.88,.48,.48]
    ]){
      const wx=fx+dx*Math.cos(fa)-dz*Math.sin(fa),wz=fz+dx*Math.sin(fa)+dz*Math.cos(fa);
      w.circle(wx,wz,r,'furniture',{height:h})
    }
  }
  if(w.east){
    const x=717.5,z=streetCenter(x)+5.66;
    const rack=!w.collide(x,z,1.67)&&add('bicycle_parking',x,z,.022);
    // Keep the parked pair stable when unrelated survey props change.
    if(rack){
      rack.seed=1310765228;
      for(const u of [-.7,.926])for(const v of [-.6,.6])w.circle(x+u,z+v,.231,'furniture',{height:1.05})
    }
    stateStation(w,tiles,westFrame,false,add);
    if(w.buildingsGrid.get(eastFrame.x,eastFrame.z).some(b=>b[0]===eastStop))
      stateStation(w,tiles,eastFrame,true,add)
  }
}
const steel=0x202222,seam=0x343534;

// OSM 1310765228 (west, 10077) and 1310765325 (east, 10078).
// The two stops are in different 52 m batches. Each has one glass screen.
function stateStation(w,tiles,frame,east,add){
  const {x,z,a}=frame,y=w.altitude(x,z);
  tiles.insert({kind:'bus_shelter',x,y,z,a,east},x,z);
  for(const s of [-1,1])w.circle(...atStop(frame,span*s,front),.092,'furniture');
  if(east){
    // The east stop is at the edge of the playable area. Keep its
    // western end and the through aisle clear of the seating.
    const [bx,bz]=atStop(frame,.32,-.99);
    tiles.insert({kind:'bench',x:bx,y:w.altitude(bx,bz),z:bz,a},bx,bz);
    add('waste_basket',...atStop(frame,4.19,-1.12),a);
    return
  }
  // The westbound benches and waste bin are mapped individually.
  const p=backScreen(frame);
  w.solid.extent({type:'furniture',rings:[p]},p,.6);
  for(const o of tiles.near(x,z,5)){
    if(o.kind==='bench'&&Math.abs(o.x-x)<span&&Math.abs(o.z-z)<1.5)o.a=a
  }
}

// Vector lettering for the two fascia boards, in the street batch's
// solid paint material. The traffic shader has no letter texture.
function stationLabel(m,side,text,c,h,z,scale,ink){
  const glyphs={
    1:[[0,4],[2,6],[2,0],[0,0],[4,0]],
    P:[[0,0],[0,6],[4,6],[4,3],[0,3]],
    S:[[4,6],[0,6],[0,3],[4,3],[4,0],[0,0]],
    T:[[0,6],[4,6],[2,6],[2,0]],
    A:[[0,0],[2,6],[4,0],[3.33,2],[.67,2]],
    E:[[4,6],[0,6],[0,3],[3,3],[0,3],[0,0],[4,0]],
    R:[[0,0],[0,6],[4,6],[4,3],[0,3],[2,3],[4,0]],
    J:[[0,1.5],[1,0],[3,0],[4,1],[4,6],[1,6]],
    U:[[0,6],[0,1],[1,0],[3,0],[4,1],[4,6]],
    N:[[0,0],[0,6],[4,0],[4,6]],
    C:[[4,6],[1,6],[0,5],[0,1],[1,0],[4,0]],
    I:[[0,6],[4,6],[2,6],[2,0],[0,0],[4,0]],
    O:[[4,1],[4,5],[3,6],[1,6],[0,5],[0,1],[1,0],[3,0],[4,1]]
  };
  for(const [i,ch] of [...text].entries()){
    const points=glyphs[ch];
    if(!points)continue;
    const pt=([x,y])=>[c+side*((i-(text.length-1)/2)*6+x-2)*scale,h+(y-3)*scale];
    for(let j=1;j<points.length;j++){
      const [x,y]=pt(points[j-1]),[u,v]=pt(points[j]);
      const f=side*.47*scale/Math.hypot(u-x,v-y),a=(v-y)*f,b=(x-u)*f;
      m.quad([x+a,y+b,z],[u+a,v+b,z],[u-a,v-b,z],[x-a,y-b,z],ink)
    }
  }
}

// Compact State Street BRT canopy and its suspended amber display.
// https://chi.streetsblog.org/2025/01/14/taking-a-ride-on-madisons-new-and-quick-bus-rapid-transit-line
export function shelter(m,o,lod,w){
  const frame=0x262d30,trim=0x50595a,blue=0x1e4871;
  // The east frame is already part of the building batch. This keeps
  // the canopy visible at distance and opaque up close without overlap.
  if(!o.east)canopy(m,o,lod,w);
  if(lod===2)return;
  for(const s of [-1,1]){
    stationLabel(m,s,'STATE STREET',0,2.835,s>0?1.54:-1.676,.034,0xfbf9ed);
    // Static termini only. Route A1 runs east to Sun Prairie.
    // https://www.cityofmadison.com/metro/routes-schedules/route-a
    if(!lod)stationLabel(m,s,o.east?'A1 SUN PRAIRIE':'A  JUNCTION',1.71,2.337,.831+s*.073,o.east?.022:.027,[1.62,.913,.273]);
    m.box(0,2.657,s>0?1.53:-1.667,6.99,.049,.026,blue,-2);
    m.box(0,2.62,s*.705,5.86,.042,.11,0xfff3c4);
    m.box(s*1.055,1.359,back,.047,2.55,.054,frame);
    m.box(0,1.285+s*.047,back,6.34,.024,.025,0xbccac8,-3)
  }
  m.box(0,.204,back,6.34,.121,.084,frame);
  m.box(0,2.489,back,6.34,.26,.087,frame);
  // Keep the timetable out of the line of sight to the storefronts.
  m.box(-2.49,1.44,back+.052,.798,1.17,.074,frame);
  m.panel(-2.49,1.44,back+.093,.726,1.092,0xf7eed7);
  m.panel(-2.49,1.884,back+.096,.726,.181,blue);
  m.box(1.71,2.337,.831,2.033,.414,.134,steel);
  for(const x of [.92,2.50])m.box(x,2.58,.831,.06,.154,.06,trim);
  if(!lod){
    for(let j=0;j<11;j++){
      m.panel(-2.49,1.726-j*.07,back+.099,.578,.019,j%3?0x7a8187:blue);
      m.panel(-2.777,1.726-j*.07,back+.101,.047,.042,j%2?0xb04937:blue)
    }
    // Flush tactile strip follows the surveyed slope instead of raising
    // the whole curb above the walkable terrain.
    const pad=(x,z,raise=.013)=>{
      const [X,,Z]=m.point(x,0,z);
      return [x,w.altitude(X,Z)-o.y+raise,z]
    };
    for(let i=-15;i<15;i++){
      const x=i*.445;
      m.quad(pad(x,1.05),pad(x,1.406),pad(x+.437,1.406),pad(x+.437,1.05),0xd8af50);
      for(const z of [1.152,1.305])for(let j=0;j<5;j++){
        const u=x+.052+j*.083;
        m.quad(pad(u-.019,z,.016),pad(u,z+.019,.016),pad(u+.019,z,.016),pad(u,z-.019,.016),0x936b31)
      }
    }
  }
  // Only the rear screen needs translucency. Keep it out of the opaque
  // shadow batch so shop windows remain visible through the shelter.
  const pane=new T.Mesh(new T.PlaneGeometry(span*2,2.12),
    new T.MeshBasicMaterial({color:0x77a1ae,transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide}));
  pane.position.set(...m.point(0,1.31,back));
  pane.rotation.y=-o.a;
  return pane
}

export function lamp(m,lod){
  const n=lod===0?10:6;
  m.cyl(0,2.394,0,.082,4.89,steel,n,.05,0,false);
  if(lod<2){
    m.cyl(0,.344,0,.197,.815,steel,n,.141);
    m.cyl(0,.798,0,.141,.098,seam,n,.089);
    if(!lod)for(const [y,r] of [[.097,.215],[.153,.201],[.696,.153],[.781,.159],[4.241,.074],[4.835,.093]])
      m.cyl(0,y,0,r,.041,seam,n,r,0,false);
    m.box(0,4.412,.434,.067,.056,.853,steel)
  }
  // Crook with a flared, down-facing bell shade and frosted globe.
  const arc=t=>[0,4.157+.912*Math.sin(t),.935-.935*Math.cos(t)];
  const steps=lod===0?9:4;
  for(let i=0;i<steps;i++)m.tube(arc(i*1.756/steps),arc((i+1)*1.756/steps),.0435,.0435,steel,lod===0?6:4);
  const [,y,z]=arc(1.756);
  m.cyl(0,y-.181,z,.089,.379,steel,n,.035);
  m.cyl(0,y-.444,z,.238,.192,steel,n,.09);
  m.cyl(0,y-.591,z,.286,.112,seam,n,.227);
  if(lod<2){
    m.cyl(0,y-.662,z,.307,.043,steel,n,.307);
    m.cyl(0,y-.734,z,.174,.108,0xc8c3a7,n,.241)
  }
}

export function planter(m,o,lod){
  if(lod===2)return;
  const r=random(0x51e4^Math.round(1024*o.x)),n=lod===0?16:8;
  const stone=[0x777777,0x93938c,0x857e78,0x666c70][Math.floor(r()*4)];
  m.cyl(0,.065,0,.305,.24,shade(stone,.74),n,.375);
  m.cyl(0,.278,0,.34,.331,stone,n,.547,0,false);
  m.cyl(0,.449,0,.545,.053,shade(stone,1.13),n,.559);
  m.cyl(0,.476,0,.493,.009,0x452e24,n);
  // Compact, domed fall chrysanthemums above dark lanceolate leaves.
  const flowers=[0xffc345,0xcd5422,0xf0a62b,0xd68347,0xbb4141];
  const hue=Math.floor(r()*flowers.length);
  for(let i=0;i<5;i++){
    const a=i*2.51,span=i?.276:0,X=Math.cos(a)*span,Z=Math.sin(a)*span;
    const c=flowers[(hue+(i%3===1?2:0))%flowers.length];
    const green=i%2?0x556222:0x556331;
    const height=i?.122:.206;
    m.oval(X,.554,Z,.255,height,.255,green,lod?5:7,lod?2:3,0,.69);
    if(lod){
      m.oval(X,.604+height*.38,Z,.184,.07,.189,c,5,2,0,.58);
      continue
    }
    for(let j=0;j<21;j++){
      const t=TAU*r(),R=Math.sqrt(r())*.234,x=X+Math.cos(t)*R,z=Z+Math.sin(t)*R;
      const y=.558+Math.sqrt(1-(R/.244)**2)*height+r()*.054;
      const width=.024+.022*r(),paint=shade(c,.74+r()*.43);
      const p=[x,y+.026,z];
      for(let k=0;k<5;k++){
        const tip=s=>[x+width*Math.cos(s),y+width*.15*Math.sin(s*2.),z+width*Math.sin(s)];
        m.tri(p,tip(t+TAU*(k+1)/5),tip(t+TAU*k/5),k%2?shade(paint,.817):paint)
      }
      if(j%2===0){
        const b=t+.39,u=Math.cos(b),v=Math.sin(b);
        m.tri([x-.028*v,y-.018,z+.028*u],[x+.028*v,y-.018,z-.028*u],[x+.116*u,y+.023,z+.116*v],shade(green,1.23))
      }
    }
  }
}

// Iconic dark-blue USPS steel collection box (curved top, pull-down chute,
// red & white U.S. Mail stripe band, four legs). Local +z is the front face.
export function uspsBox(m,lod){
  const blue=0x1b3c73,darkBlue=0x122a52,white=0xf4f2ea,red=0xc82333,steel=0xb8bfc4;
  // Four sturdy steel legs resting cleanly on the sidewalk.
  for(const sx of [-.21,.21])for(const sz of [-.21,.21])
    m.box(sx,.11,sz,.055,.22,.055,darkBlue,0);
  // Main rectangular steel cabinet body.
  m.box(0,.62,0,.52,.82,.52,blue,-2);
  // Curved barrel dome roof.
  const segs=lod?4:8,r=.26,y0=1.03;
  for(let i=0;i<segs;i++){
    const a0=Math.PI*i/segs,a1=Math.PI*(i+1)/segs;
    const z0=Math.cos(a0)*r,yA=y0+Math.sin(a0)*r*.74;
    const z1=Math.cos(a1)*r,yB=y0+Math.sin(a1)*r*.74;
    m.quad([-.26,yA,z0],[.26,yA,z0],[.26,yB,z1],[-.26,yB,z1],shade(blue,.94+.09*Math.sin((a0+a1)/2)),-2);
    if(!lod){
      for(const sx of [-.26,.26]){
        const p0=[sx,y0,0],p1=[sx,yA,z0],p2=[sx,yB,z1];
        if(sx>0)m.tri(p0,p1,p2,shade(blue,.88),-2);else m.tri(p0,p2,p1,shade(blue,.88),-2)
      }
    }
  }
  if(lod===2)return;
  // White & red USPS stripe wrap around upper cabinet + front pickup schedule card.
  for(const s of [-1,1]){
    m.panel(0,.78,s*.266,.5,.075,white,-2);
    m.panel(0,.72,s*.266,.5,.036,red,-2);
    m.box(s*.264,.78,0,.01,.075,.5,white,-2);
    m.box(s*.264,.72,0,.01,.036,.5,red,-2)
  }
  // Angled pull-down mail chute hood & stainless handle on front (+z).
  m.box(0,.95,.285,.44,.16,.075,shade(blue,1.12),-2);
  m.box(0,.875,.315,.32,.026,.042,steel,-3);
  if(!lod){
    // Collection schedule placard & snorkel rim.
    m.panel(0,.52,.266,.22,.26,white,-2);
    m.panel(0,.61,.269,.19,.045,blue,-2);
    for(let k=0;k<4;k++)m.panel(0,.54-k*.042,.269,.16,.012,0x495057,-2)
  }
}

// Compact State Street sidewalk café bistro table with two wrought-iron chairs.
export function cafeTable(m,lod){
  if(lod===2)return;
  const iron=0x262a2d,topCol=0xe9e1cf,wood=0x8d5e3a,n=lod?8:14;
  // Cast-iron pedestal base + column + round bistro tabletop.
  m.cyl(0,.025,0,.22,.05,iron,n,.16);
  m.cyl(0,.37,0,.028,.69,iron,8);
  m.cyl(0,.73,0,.35,.036,topCol,n,.35);
  if(!lod)m.cyl(0,.71,0,.365,.018,iron,n,.365);
  // Two opposing slim café chairs tucked neatly beside the table.
  for(const s of [-1,1]){
    const cx=s*.52;
    for(const dx of [-.14,.14])for(const dz of [-.14,.14])
      m.box(cx+dx,.225,dz,.024,.45,.024,iron);
    m.box(cx,.455,0,.33,.036,.33,wood,12);
    for(const dz of [-.14,.14])m.box(cx+s*.15,.67,dz,.022,.43,.022,iron);
    m.box(cx+s*.15,.79,0,.028,.16,.31,wood,12)
  }
}

// Sculpted cast-bronze badger helper (mother or cub) in local coordinates.
function bronzeBadger(m,ox,oy,oz,yaw,s,headPitch,lod){
  const bronze=0x6a4c31,deepBronze=0x4d3724,patina=0x495b4e,burnished=0xc89a56;
  const seg=lod?6:10,ring=lod?4:6;
  const {x:mx,y:my,z:mz,cos:mc,sin:ms}=m,baseA=Math.atan2(ms,mc);
  const [px,py,pz]=m.point(ox,oy,oz);
  m.at(px,py,pz,baseA+yaw);
  // Low-slung broad muscular badger torso, rounded haunches, and shoulder hump.
  m.oval(0,.205*s,0,.35*s,.128*s,.175*s,bronze,seg,ring,0);
  m.oval(-.19*s,.19*s,0,.19*s,.125*s,.165*s,deepBronze,seg,ring,0);
  m.oval(.18*s,.22*s,0,.16*s,.118*s,.152*s,bronze,seg,ring,0);
  // Subtle warm burnished bronze catchlight along the rubbed dorsal ridge.
  if(!lod)m.oval(.02*s,.305*s,0,.22*s,.034*s,.082*s,burnished,8,4,-3);
  // Muscular neck, tapered wedge badger head, and distinct striped snout.
  const hy=(.235+headPitch*.055)*s,hx=.355*s;
  m.oval(.27*s,.225*s,0,.105*s,.09*s,.105*s,bronze,seg,ring,0);
  m.oval(hx,hy,0,.145*s,.082*s,.098*s,deepBronze,seg,ring,0);
  m.oval(hx+.125*s,hy-.024*s,0,.098*s,.048*s,.055*s,bronze,seg,ring,0);
  if(!lod){
    // Iconic rubbed golden-bronze facial stripe & nose bridge flanked by dark cheeks.
    m.oval(hx+.045*s,hy+.056*s,0,.135*s,.024*s,.028*s,burnished,7,3,-3);
    for(const side of [-1,1]){
      m.oval(hx+.02*s,hy+.005*s,side*.075*s,.07*s,.036*s,.028*s,0x2f251c,6,3,0);
      m.oval(hx-.035*s,hy+.068*s,side*.072*s,.028*s,.034*s,.02*s,deepBronze,6,3,0)
    }
    m.oval(hx+.205*s,hy-.026*s,0,.026*s,.022*s,.026*s,0x2a2119,6,3,0)
  }
  // Four sturdy splayed bronze legs with subtle verdigris patina & clawed paws.
  for(const [lx,lz] of [[.19,.11],[.19,-.11],[-.21,.115],[-.21,-.115]]){
    m.tube([lx*s,.145*s,lz*s],[lx*s+.028*s,.016*s,lz*s*1.06],.048*s,.038*s,patina,lod?4:6,0);
    if(!lod)m.oval(lx*s+.048*s,.024*s,lz*s*1.08,.06*s,.024*s,.04*s,deepBronze,6,3,0)
  }
  // Short tufted badger tail.
  m.tube([-.33*s,.18*s,0],[-.45*s,.11*s,0],.052*s,.03*s,patina,lod?4:6,0);
  Object.assign(m,{x:mx,y:my,z:mz,cos:mc,sin:ms})
}

// Sculpted Wisconsin glacial granite boulder built from overlapping organic
// faceted rock masses (warm speckled pinkish-gray granite).
function graniteBoulder(m,x,z,rx,ry,rz,tint,yaw,lod){
  const n=lod===2?6:lod===1?8:10,r=lod?3:4;
  const {x:mx,y:my,z:mz,cos:mc,sin:ms}=m,baseA=Math.atan2(ms,mc);
  const [px,py,pz]=m.point(x,0,z);
  m.at(px,py,pz,baseA+yaw);
  // Broad grounded primary glacial granite body embedded cleanly in plaza.
  m.oval(0,ry*.4,0,rx,ry*.52,rz,tint,n,r,37);
  // Asymmetric sculpted shoulder & lower rock shelf so it reads as natural stone.
  m.oval(rx*.24,ry*.32,-rz*.16,rx*.74,ry*.42,rz*.72,shade(tint,.94),n,r,37);
  if(!lod){
    m.oval(-rx*.22,ry*.28,rz*.18,rx*.68,ry*.34,rz*.64,shade(tint,1.04),8,4,37);
    m.oval(rx*.05,ry*.62,rz*.04,rx*.64,ry*.26,rz*.58,shade(tint,1.06),8,3,37)
  }
  Object.assign(m,{x:mx,y:my,z:mz,cos:mc,sin:ms})
}

// "The Four Lakes" (2009) by Andrea Myklebust & Stanton Gray Sears in Frances
// Plaza beside State Street Brats (603 State St): carved Wisconsin granite
// trough, four sculptural glacial granite boulders, and bronze mother badger + cubs.
export function fourLakes(m,lod){
  const granite=0xa59b93,darkGranite=0x887f78,rimGranite=0xb4aaa1,basin=0x5e6569;
  // Stepped rectangular granite plaza plinth resting solidly into pavement.
  m.box(0,.03,0,3.34,.18,1.02,darkGranite,37);
  // Long carved granite slab/trough body.
  m.box(0,.33,0,3.08,.44,.82,granite,37);
  // Solid granite cap slab with shallow carved water-channel recess on east half,
  // giving the mother badger and cubs solid carved granite ledges to stand on.
  if(lod<2){
    m.box(0,.56,.32,3.12,.08,.2,rimGranite,37);
    m.box(0,.56,-.32,3.12,.08,.2,rimGranite,37);
    m.box(-1.02,.56,0,1.08,.08,.56,rimGranite,37);
    m.box(1.48,.56,0,.16,.08,.56,rimGranite,37);
    m.quad([-.48,.558,.24],[1.4,.558,.24],[1.4,.558,-.24],[-.48,.558,-.24],basin,37,1.9,.48);
    // Cast-bronze commemorative plaque inset on the north (State Street) face.
    m.box(0,.34,-.422,.38,.18,.024,0xa58148,-3);
    if(!lod)m.box(0,.34,-.435,.32,.12,.01,0x5a432d,0)
  }
  // Bronze mother badger standing squarely on the west granite slab looking over
  // her two playful bronze cubs perched along the trough rims!
  bronzeBadger(m,-.82,.60,.02,.22,1.02,.14,lod);
  if(lod<2){
    bronzeBadger(m,.22,.60,-.28,-.45,.52,-.22,lod);
    bronzeBadger(m,.82,.60,.26,2.45,.46,.1,lod)
  }
  // Four carved glacial granite "Four Lakes" boulders (Mendota, Monona, Waubesa, Kegonsa).
  graniteBoulder(m,-2.05,.42,.74,.96,.62,0xa29890,.42,lod);
  graniteBoulder(m,1.95,.52,.66,.82,.56,0xada39a,-.55,lod);
  graniteBoulder(m,-1.65,-.92,.6,.58,.52,0x988e86,1.15,lod);
  graniteBoulder(m,1.65,-.86,.54,.52,.48,0xb0a69d,-.92,lod)
}
