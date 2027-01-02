/** Student apartment buildings near campus, each after open street photographs
 * listed in tests/street-references.md. Outlines are the surveyed ones. Where
 * one outline holds blocks of clearly different heights, `masses` splits it.
 * Lower heights come from floor counts or surveyed roof elevations. */
import {face,doors,glazing} from './landmark-corridor-kit.js';
import {larkId,larkCorner,columnRadius,cut} from './lark-corner.js';
import {shade} from './mesh.js';
import {ENAMEL,CUT_STONE,PAINTED_SASH,IRON_SASH,STREET_BRICK,PANELS,PICKETS,LOUVRES,SIDING} from './landmark-surfaces.js';
import {offset,course,lettering,address,part} from './street-kit.js';

const B=STREET_BRICK,P=PANELS,S=CUT_STONE,W=PAINTED_SASH,I=IRON_SASH;
const bay=(p,w,h=1.55,y=.86,o)=>({p,w,h,y,...o});
const blank=p=>({p});
/** Glass that runs through every floor, pane against pane. */
const curtain=(p,w,o)=>bay(p,w,3.6,.1,{c:2,r:2,tight:true,depth:.04,blind:false,...o});
/** A balcony cut into the wall, with a railing on the wall line. */
const loggia=(p,w,juliet,o)=>bay(p,w,2.5,.12,{c:2,depth:1.2,glass:0x535b60,blind:false,juliet,...o});
const wallOf=(plan,i)=>plan.walls.find(e=>e.index===i&&!e.ring);
/** Corner i of the surveyed outline. */
const corner=b=>i=>[b[6][0][2*i],b[6][0][2*i+1]];
const span=(from,to)=>Array.from({length:to-from+1},(_,i)=>from+i);
/** A straight bar in the plane of a wall, with its four edges. */
function bar(m,[ax,ay],[bx,by],w,z0,z1,tint){
  const len=Math.hypot(bx-ax,by-ay),nx=-(by-ay)/len*w/2,ny=(bx-ax)/len*w/2;
  const p=[[ax-nx,ay-ny],[bx-nx,by-ny],[bx+nx,by+ny],[ax+nx,ay+ny]];
  m.quad(...p.map(([x,y])=>[x,y,z1]),tint,ENAMEL);
  if(m.buildingLod<2)p.forEach(([x,y],i)=>{
    const [X,Y]=p[(i+1)%4];
    m.quad([x,y,z0],[X,Y,z0],[X,Y,z1],[x,y,z1],shade(tint,.7),ENAMEL)
  })
}

/* ---- X01 ----------------------------------------------------------------
 * Tan masonry with a glass corner on Brooks Street, and four floors
 * over the lobby on University Avenue that carry the blue X. */
const sand=0xc8a878,sky=0x86b0dc,chrome=0xd6dadb;
const x01Glass=(o)=>curtain(2.9,2.9,{strip:[P,0x9fb4c4],sash:W,glass:sky,...o});
const x01Strip=curtain(4.2,2.5,{strip:[P,0x9fb4c4],sash:W,glass:sky});
const x01Window=p=>bay(p,1.35,2.15,.62,{c:2,r:2,sash:W,glass:sky,blind:false});
const x01Balcony=p=>loggia(p,2.5,chrome);
const x01Wall=(...bays)=>[{h:5.2,n:1,wall:[B,sand],bays:[bay(5.2,1.5,2.4,.9,{c:2,glass:0x59656c})]},{n:7,wall:[B,sand],margin:.4,bays}];
const x01={
  masses:b=>{
    // The lobby roof ends just behind the jog on University Avenue.
    // Cut the slanted west wall at that depth so both pieces meet.
    const c=corner(b),z=c(1)[1]+1.55,t=(z-c(0)[1])/(c(37)[1]-c(0)[1]);
    const west=[c(0)[0]+t*(c(37)[0]-c(0)[0]),z],east=[c(4)[0],z];
    return [
      [[...span(4,37).map(c),west,east].flat(),b[4],x01Main],
      [[...span(0,3).map(c),east,west].flat(),19.1,x01Lobby]]
  }
};
const x01Main={
  split:e=>e.index===2?[part(e,0,e.len-8.4,1),part(e,e.len-8.4,e.len,4)]:null,
  pick:e=>e.part??(e.index<2||e.index>32||e.index===30?4:e.index>2&&e.index<10?e.index===6?5:4:e.index===10?2:e.index===24?3:0),
  zones:[
    x01Wall(x01Window(3),x01Window(3),x01Balcony(4)),
    x01Wall(x01Window(3),x01Balcony(4.3),x01Strip,x01Window(3.6)),
    x01Wall(x01Window(3.2),x01Balcony(4.4),x01Window(3.2)),
    x01Wall(x01Window(3.2),x01Window(3.2),x01Strip,x01Balcony(4.3),x01Window(3.2)),
    [{h:5.2,n:1,wall:[P,0x565c5f],margin:.1,bays:[bay(2.9,2.6,4.2,.4,{c:2,r:2,glass:0x7c919d,blind:false})]},{n:7,wall:[P,chrome],margin:.05,bays:[x01Glass()]}],
    [{h:5.2,n:1,wall:[P,0x565c5f],bays:[bay(2.9,2.3,3.4,.4,{glass:0x454c50,blind:false})]},
      {n:7,wall:[P,chrome],margin:.05,bays:[x01Glass({balcony:{d:1.4,w:2.9,rail:'picket',tint:chrome,slab:0xb9bcba}})]}]],
  crown:{type:'coping',tint:0xb99c70},plant:sand,
  extra(m,b,plan,lod){
    // The two upper balconies look out over the lobby roof.
    if(lod===2)return;
    const e=wallOf(plan,35);
    m.at(e.x,b[3],e.z,e.angle);
    for(const y of [20.9,24])m.box(e.len*.27,y,.65,3.4,.2,1.3,0xb9bcba,ENAMEL),
      m.panel(e.len*.27,y+.62,1.29,3.4,1.05,chrome,PICKETS,27,1)
  }
};
const x01Lobby={
  pick:e=>e.index,
  zones:[
    ...[[],[x01Balcony(4)],[],[x01Balcony(3.9),x01Window(3),x01Strip],[]].map((bays,i)=>[
      {h:5.2,n:1,wall:[B,sand],margin:.5,bays:[bay(3.4,2.9,3.9,.4,{c:2,r:2,glass:0x5f6c73,blind:false})]},
      // The floors line up with the tower. Plain brick finishes the top.
      {h:12.4,n:4,wall:[B,sand],margin:.35,...(i&&!bays.length?{}:{bays:bays.length?bays:[x01Window(4),x01Window(4)]})},{h:1.5,n:1,wall:[B,sand]}]),
    [{wall:[B,sand]}]],
  crown:{type:'coping',tint:0xb99c70},roof:0xb9b2a4,plant:null,
  extra(m,b,plan,lod){
    // The gray canopy wraps the street sides only.
    for(const i of [0,1,2,3,4]){
      const e=wallOf(plan,i);
      m.at(e.x,b[3],e.z,e.angle);
      m.box(e.len/2,5.15,.6,e.len+(i===3?2.4:0),.42,1.2,0xa3a8a9,ENAMEL)
    }
    // The glass corner hides this wall beyond the first two meters from the
    // avenue, so the X has to fit between there and the corner.
    const e=wallOf(plan,4),x=e.len-1.07,y=13.6;
    m.at(e.x,b[3],e.z,e.angle);
    bar(m,[x-.7,y-1.25],[x+.7,y+1.25],.7,.02,.42,0x1f86b8);
    bar(m,[x-.7,y+1.25],[x+.7,y-1.25],.7,.02,.44,0x1c78a8)
  }
};

/* ---- Round House --------------------------------------------------------
 * A round tower. Six brick walls stand forward of the balconies between
 * them, under a heavy concrete ring. A lower brick block joins it on the
 * east side. */
const clay=0xb4663c,concrete=0xb9a88c,ivory=0xecebe4,ember=0xa9583c,soot=0x45494c;
const HUB=[279.3,103.8];
const circle=r=>Array.from({length:32},(_,i)=>[HUB[0]+r*Math.cos(i*Math.PI/16),HUB[1]+r*Math.sin(i*Math.PI/16)]).flat();
const roundHouse={
  masses:b=>{
    const c=corner(b),east=[[293.5,100],[294.6,104.5],[293.2,110],[289.6,115]];
    return [
      [[...span(2,25).map(c),...east].flat(),b[4],roundTower],
      [[...span(0,2).map(c),...east.slice().reverse(),...span(25,28).map(c)].flat(),25.3,roundBlock]]
  }
};
const roundFoot=[bay(2.4,1.65,1.85,.75,{c:2,r:2,sash:W,glass:0x8ea6a0})];
// Walls of the tower that hold balconies. The others are plain brick.
const roundOpen=new Set([3,7,11,15,19,23]);
const roundTower={
  pick:e=>roundOpen.has(e.index)?1:e.len>4?0:2,
  zones:[
    [{h:6,n:2,wall:[B,clay],margin:.3,bays:roundFoot},{h:37.4,wall:[B,clay]},{h:2.4,wall:[S,0x6d5a48]}],
    [{h:6,n:2,wall:[B,clay],margin:.3,bays:roundFoot},
      {h:37.4,n:13,wall:[B,shade(clay,.86)],margin:.05,bays:[bay(4.9,4.3,2.2,.12,{c:4,sash:W,glass:0xb9c4c6,depth:.3,balcony:{d:1.55,w:4.9,rail:'picket',tint:ivory,slab:concrete}})]},
      {h:2.4,wall:[S,0x5d4c3d]}],
    [{h:43.4,wall:[B,clay]},{h:2.4,wall:[S,0x6d5a48]}]],
  crown:{type:'none'},plant:0x9b8b76,
  extra(m,b,plan,lod){
    const top=b[3]+b[4];
    course(m,circle(14.3),top-1.25,top+.18,1.7,concrete,CUT_STONE,0x7d6c58);
    if(lod===2)return;
    for(const e of plan.walls){
      if(e.len<4)continue;
      m.at(e.x,b[3],e.z,e.angle);
      const open=roundOpen.has(e.index);
      // Short piers carry the ring over the open top floor.
      for(const x of [.4,e.len-.4])m.box(x,b[4]-1.8,.2,.5,1.35,.5,concrete,CUT_STONE);
      if(lod)continue;
      if(open){
        // One slanted post runs up the right-hand end of every balcony.
        for(let k=0;k<12;k++){
          const y=6.05+k*37.4/13;
          m.tube([e.len-.3,y+.1,.12],[e.len-.3,y+37.4/13-.1,1.45],.05,.05,ivory,4,ENAMEL)
        }
      }else for(let k=0;k<13;k++)for(const x of [.36,.62])
        m.panel(e.len*x,6+(k+.55)*37.4/13,.02,.62,.26,0x6f5440,LOUVRES,1,1)
    }
  }
};
const roundWindow=p=>bay(p,2.5,1.5,.85,{c:3,sash:I,glass:0x93a5ab,frame:soot});
const roundBalcony=o=>bay(4.2,3.2,2.45,.12,{c:3,depth:1.25,glass:0x3f474b,blind:false,strip:[P,0x3a3431],juliet:0x6e6c6b,...o});
const roundBlock={
  pick:e=>e.index===1?1:e.index===2?2:0,
  zones:[
    ...[[roundWindow(4)],[roundWindow(5.2),roundBalcony(),roundWindow(5.2)],
      [bay(3,2.2,2.2,.12,{glass:0x4c5559,blind:false,balcony:{d:1.5,w:3,rail:'picket',tint:0x6e6c6b,slab:0x55585a}})]].map(bays=>[
      {h:4.6,n:1,wall:[B,ember],margin:.7,bays:[bay(4.9,3.5,2.7,.55,{c:3,glass:0x4a5357,blind:false})],belt:0x35373a,beltHeight:.8,beltDepth:.75,beltTile:ENAMEL},
      {n:7,wall:[B,ember],margin:.5,bays}])],
  crown:{type:'coping',tint:0x57504a},plant:0x8b7a6a
};

/* ---- Grand Central ------------------------------------------------------
 * Red brick between a tan four-floor base and two yellow top floors, with a
 * wide eave over both. The Mills Street corner has a clock over two arches. */
const rust=0x8e4a3c,honey=0xdcbc80,ashlar=0xd6b98a;
const gcWindow=p=>bay(p,1.75,1.85,.7,{c:2,r:2,glass:0xa8bac2,blind:false});
const gcBalcony=p=>loggia(p,2.3,0x54585a,{strip:[B,0x6d382f],balcony:{d:.75,w:2.7,rail:'picket',tint:0x76767a,slab:0xb7ac98}});
const gcPodium=12.1,clockTop=36.3;
const gcBase=[
  {h:3.7,n:1,wall:[S,ashlar],bays:[bay(3.3,1.4,1.6,1.1,{c:2,glass:0x6d7a80})]},
  {h:6.7,n:1,wall:[S,ashlar],bays:[bay(3.3,1.6,5.6,.6,{c:2,r:4,glass:0x7f9098,blind:false,strip:[P,0x6f5f4b]})],belt:0xc9aa78},
  {h:1.7,wall:[P,honey],n:1,bays:[bay(3.3,1.85,1.22,.22,{c:2,glass:0x93a5ad})]}];
// The clock faces are on the square Mills / Johnson return. Keep them on
// the original outline while the brick upper floors step back on three sides.
const gcStreet={
  pick:e=>e.index>=9&&e.index<=12?1:0,
  zones:[gcBase,[
    {h:9.8,n:1,wall:[S,ashlar],margin:.8,bays:[bay(4.6,3,4.6,.2,{c:3,r:3,glass:0x4a5357,blind:false,arch:0xc2a678})]},
    {h:2.3,wall:[P,honey],n:1,margin:.6,bays:[bay(4.6,3,1.5,.35,{c:3,glass:0x77838b,blind:false})]}]],
  crown:{type:'eave',tint:honey,d:.68,soffit:0xb29664},roof:0x777773,plant:null,
  extra(m,b,plan,lod){
    // A square clock hangs on the corner, with a face to each street.
    const e=wallOf(plan,11);
    m.at(e.x,b[3],e.z,e.angle);
    m.box(-.1,8.6,.1,1.9,2.2,1.9,0x3b3d3f,ENAMEL);
    if(lod===2)return;
    m.oval(-.1,8.7,1.07,.66,.66,.03,0xf1eee2,16,4,ENAMEL);
    m.box(-.1,8.95,1.12,.06,.5,.03,0x222426,ENAMEL);m.box(.08,8.7,1.12,.36,.06,.03,0x222426,ENAMEL);
    const w=wallOf(plan,12);
    m.at(w.x,b[3],w.z,w.angle);
    m.oval(w.len+.1,8.7,1.07,.66,.66,.03,0xf1eee2,16,4,ENAMEL)
  }
};
const gcWall=(...bays)=>[
  {h:gcPodium,wall:[B,rust]},
  {h:2,n:1,wall:[P,honey],bays:[bay(3.3,1.8,1.5,.25,{c:2,glass:0x93a5ad})],belt:honey,beltTile:ENAMEL,beltHeight:.32,beltDepth:.78},
  {h:21.7,n:7,wall:[B,rust],bays},
  {h:6.26,n:1,wall:[P,honey],pier:.36,bays:[bay(3.3,2,5.1,.4,{c:2,r:4,glass:0x93a5ad,blind:false,strip:[P,0xc3a56e]})]}];
const gcTower={
  from:gcPodium,pick:e=>e.len>9?(e.nz<-.7?1:2):0,
  zones:[gcWall(gcWindow(3.3)),gcWall(gcBalcony(3.3)),
    gcWall(gcWindow(3.1),gcBalcony(3.4),gcWindow(3.1))],
  crown:{type:'eave',tint:honey,d:.81,soffit:0xb29664},roof:0x777773,plant:null,
  extra(m,b,plan,lod){
    // Rooftop equipment has its own upper surface. A square vent and a
    // compact exhaust bank are discernible in the county orthophoto.
    m.at(-296.98,b[3]+b[4],502.94,.014);
    m.box(0,1.95,0,13.76,3.9,12.32,0x777672,ENAMEL,2.4,true);
    if(lod===2)return;
    m.box(-3.72,4.13,-3.25,2.91,.46,2.94,0xa7a9a4,ENAMEL);
    m.panel(-3.72,4.13,-1.76,2.63,.31,0x474a4b,LOUVRES);
    for(const x of [.7,1.85,3])for(const z of [1.45,2.83])
      m.box(x,4.23,z,.52,.66,.55,0xa9aaa9,ENAMEL)
  }
};
const gcClock={
  from:gcPodium,zones:[
    {h:gcPodium,wall:[B,rust]},
    {h:21,n:7,wall:[B,rust],margin:.5,bays:[bay(5,3.2,1.95,.66,{c:4,glass:0xa8bac2,blind:false,strip:[P,0x8d7f70]})]},
    {h:3.2,n:1,wall:[P,honey],margin:.48,bays:[bay(5,3.3,2.24,.45,{c:4,r:2,glass:0x7f9098,blind:false})]}],
  crown:{type:'eave',tint:honey,d:.63,soffit:0xb29664},plant:null,roof:0x777773
};
const grandCentral={
  masses:b=>{
    const c=corner(b);
    // Offsets follow the 2024 overhead and 1 m roof returns. Continuous
    // sections of the lower roof carry the clock wing and the main block.
    return [
      [b[6][0],gcPodium,gcStreet],
      [[c(11),c(12),c(13),c(14),[-308.38,511.79],[-308.46,518.73],[-308.48,520.8],c(9),c(10)].flat(),clockTop,gcClock],
      [[-317.08,490.0,-314.03,490.05,-314,487.16,-300.3,487.35,-300.3,488.15,
        -297.35,488.2,-297.33,487.08,-283.14,487.27,-283.19,490.4,-278.71,490.46,
        -278.9,502.61,-280.58,502.59,-280.63,506.25,-280.07,506.26,-280.27,519.65,
        -282.64,519.61,-282.68,522.55,-295.4,522.38,-298.4,522.32,-298.4,521.49,-304.81,521.37,
        -304.81,518.78,-308.46,518.73,-308.38,511.79,-314.31,511.73,-314.27,508.89,
        -317.35,508.85],b[4],gcTower]
    ]
  }
};

/* ---- Alchemy ------------------------------------------------------------
 * Tan panels and dark bronze windows, set low in each floor. */
const wheat=0xcdb48c,umber=0x4c4238;
const alWindow=(p,w=1.6,o)=>bay(p,w,1.95,.6,{c:2,r:2,sash:I,glass:0x86939a,trim:umber,frame:umber,...o});
const alWall=(tint,...bays)=>[{h:3.6,n:1,wall:[S,0xa39a8a],bays:[bay(4,2.3,2.2,.6,{c:2,glass:0x5c676c})],belt:0xb7a27c},
  {wall:[P,tint],n:7,margin:.9,bays}];
const alchemy={
  pick:e=>e.index===9||e.index===0?1:e.index===12||e.index===14||e.index===10?2:0,
  zones:[alWall(wheat,alWindow(3.4)),alWall(wheat,alWindow(3.3),alWindow(3.3),alWindow(2.6,.9,{c:1})),
    alWall(0xaaa294,alWindow(3.3),alWindow(2.7,.9,{c:1,sash:W}))],
  crown:{type:'coping',tint:0xb09a74,h:.5},plant:0xb8a684
};

/* ---- Collegiate Madison -------------------------------------------------
 * Brick with pale quoins and a steep green mansard. Tall white windows join
 * the top two brick floors under pointed dormers. */
const oxblood=0x8d5748,chalk=0xdcd6c6,verdigris=0x7fae99;
const coWindow=(p,w=1.3)=>bay(p,w,1.75,.75,{c:2,r:2,sash:W,sill:chalk,glass:0x92a3a8});
const coTall=(p,w=1.35)=>bay(p,w,4.7,.3,{c:2,r:5,sash:W,glass:0x92a3a8,blind:false,frame:chalk});
const coWall=(...pitch)=>[
  {h:3.9,n:1,wall:[S,0xd4d0c3],bays:[bay(3.7,2.6,2.7,.45,{c:3,glass:0x56645f,blind:false})],belt:chalk,beltHeight:.4,beltDepth:.2},
  {h:11.6,n:4,wall:[B,oxblood],margin:1,bays:pitch.map(p=>coWindow(p)),belt:chalk},
  {h:6.1,n:1,wall:[B,oxblood],margin:1,bays:pitch.map(p=>coTall(p))}];
const collegiate={
  pick:e=>e.index===1?1:0,
  zones:[coWall(3.2),coWall(3.9,4.4,3.9)],
  mansard:{tint:verdigris,tile:PANELS,dormers:false,trim:chalk},roof:0x6f8f80,
  extra(m,b,plan,lod){
    const eave=b[4]-3.6;
    if(lod===2)return;
    for(const e of plan.walls){
      if(e.len<2)continue;
      m.at(e.x,b[3],e.z,e.angle);
      // Quoins are thin plates: there are too many of them for solid blocks.
      if(!lod)for(const end of [0,1])for(let y=4.2,k=0;y<eave-.5;y+=.62,k++){
        const w=k%2?.5:.78;
        m.panel(end?e.len-w/2:w/2,y+.28,.035,w,.5,k%2?shade(chalk,.94):chalk,CUT_STONE)
      }
      if(e.len<12)continue;
      // Pointed dormers rise from the eave to just over the roof.
      const n=e.index===1?2:3;
      for(let i=0;i<n;i++){
        const x=e.len*(i+.5)/n,h=3.9,w=1.75,Y=eave+.1;
        m.tri([x-w,Y,.24],[x+w,Y,.24],[x,Y+h,.24],chalk,CUT_STONE);
        m.tri([x-w+.42,Y+.2,.28],[x+w-.42,Y+.2,.28],[x,Y+h-.8,.28],0x4d625b,ENAMEL);
        m.quad([x+w,Y,.24],[x+w,Y,-2.2],[x,Y+h,-2.2],[x,Y+h,.24],shade(verdigris,.86),PANELS);
        m.quad([x-w,Y,-2.2],[x-w,Y,.24],[x,Y+h,.24],[x,Y+h,-2.2],shade(verdigris,.86),PANELS)
      }
      if(e.index===1)m.oval(e.len/2,eave-3.2,.05,.55,.85,.09,chalk,14,4,CUT_STONE)
    }
  }
};

/* ---- The Waterfront -----------------------------------------------------
 * Brown-red brick with tan end bays and a recessed top floor. Only the
 * southeast end shows in the photographs; the other sides repeat it. */
const russet=0x9a5c46,biscuit=0xc9a77d;
const wfWindow=(p,o)=>bay(p,1.8,1.75,.7,{c:2,r:2,sash:W,glass:0x8fa1a8,lintel:0xc9b08c,...o});
const wfBalcony=p=>bay(p,2.4,2.3,.12,{c:2,depth:.9,glass:0x5b666b,blind:false,balcony:{d:1.1,w:3,rail:'picket',tint:0x54575a,slab:0x8c8274}});
const wfWall=(tint,...bays)=>[{h:3.6,n:1,wall:[S,0xb7a88f],bays:[bay(3.6,2,1.8,.9)],belt:0xc9b99d},
  {n:4,wall:[B,tint],margin:.6,bays}];
const waterfront={
  masses:b=>[[b[6][0],16.9,wfBrick],[offset(b[6][0],-2.3),b[4],wfRoof]]
};
const wfBrick={
  // The southeast gable is plain red brick from corner to corner.
  split:e=>e.len>14&&e.nx+e.nz<1.2?[part(e,0,3.9,1),part(e,3.9,e.len-3.9,0),part(e,e.len-3.9,e.len,1)]:null,
  pick:e=>e.part??2,
  zones:[wfWall(russet,wfWindow(3.3),wfBalcony(3.5),wfWindow(3.3)),wfWall(biscuit,wfWindow(3.9)),wfWall(russet,wfWindow(3.2))],
  crown:{type:'cornice',tint:0xb9a07c,d:.35},roof:0x99948a,plant:null
};
const wfRoof={
  from:16.8,
  zones:[{h:16.8,wall:[B,russet]},{h:4,n:1,wall:[P,0x5b6367],bays:[bay(3.4,2,2.2,.5,{c:2,glass:0x8fa1a8})]}],
  crown:{type:'eave',tint:0x4b5154,d:.5},plant:0x6c7376
};

/* ---- Humbucker ----------------------------------------------------------
 * A tall block with solid brown balconies behind a three-floor street wing
 * in gray and tan, trimmed with white. */
const oat=0xc0aa88,smoke=0x77736e,cinnamon=0xa05f43,slip=0xe8e6df;
const hbWindow=(p,w=1.8)=>bay(p,w,1.25,1.05,{c:2,sash:W,glass:0x9fb0b8});
const hbBalcony=(p=5.1)=>bay(p,p-1.6,2.2,.12,{c:3,sash:W,glass:0x7b878c,depth:.3,strip:[S,shade(oat,.8)],balcony:{d:1.6,w:p-.1,rail:'panel',tint:cinnamon,slab:0x55504b}});
const hbWall=(tint,...bays)=>[{h:3.4,n:1,wall:[S,0x5f5d5a],bays:[hbWindow(3.4)]},{n:7,wall:[S,tint],margin:.5,bays}];
const humbucker={
  masses:b=>{
    // The 2017 Dane County returns put the break between the 26.4 m
    // and 11 m roofs near z = 803. The eastern jog belongs to the tower.
    const c=corner(b),z=c(4)[1]-3.2,west=[c(5)[0],z],east=[c(4)[0],z];
    return [
      [[c(0),c(1),c(2),c(3),east,west].flat(),b[4],hbTower],
      [[west,east,c(4),c(5)].flat(),10.95,hbWing]]
  }
};
const hbTower={
  // From the street: a balcony, windows, two wide balconies, then gray. The
  // east wall has one row of balconies beside the inner corner.
  split:e=>e.index===5?[part(e,0,4.4,1),part(e,4.4,12.4,0),part(e,12.4,24.8,1),part(e,24.8,e.len,2)]:
    e.index===2?[part(e,0,3.6,0),part(e,3.6,7.6,3),part(e,7.6,e.len,4)]:null,
  pick:e=>e.part??(e.index>2?2:0),
  zones:[hbWall(oat,hbWindow(3.1,1.6)),hbWall(oat,hbBalcony(4.9)),hbWall(smoke,hbWindow(3.6)),hbWall(oat,hbBalcony(4)),
    [{h:3.4,n:1,wall:[S,0x5f5d5a],bays:[hbWindow(3.6)]},{h:16.4,n:5,wall:[S,smoke],margin:.5,bays:[hbWindow(3.6)]},{h:6.5,n:2,wall:[S,oat],margin:.5,bays:[hbWindow(3.6)]}]],
  crown:{type:'coping',tint:slip,h:.7,d:.2},plant:0x8a5a48
};
const hbStreet=(...bays)=>[
  {h:3.6,n:1,wall:[S,oat],plinth:0x6a6865,bays,belt:slip,beltHeight:.5},
  {h:3.2,n:1,wall:[S,oat],bays,belt:slip,beltHeight:.5},{n:1,wall:[S,smoke],bays}];
const hbWing={
  pick:e=>e.index===0?1:0,
  zones:[hbStreet(hbWindow(3),hbWindow(3),hbWindow(3.3,2.4)),hbStreet(hbBalcony(3.6))],
  crown:{type:'coping',tint:slip,h:.85,d:.4},roof:0xb3aea3,plant:null,
  extra(m,b,plan,lod){
    const e=wallOf(plan,3),x=e.len*.761;
    m.at(e.x,b[3],e.z,e.angle);
    m.box(x,3.7,.22,2.3,6.9,.44,0x2f5f8c,ENAMEL);
    if(lod<2)address(m,'1216',x,1.54,.453,.421,slip)
  }
};

/* ---- Vantage Point ------------------------------------------------------
 * Dark red brick with wide black windows, black balconies in dark bays and
 * gray upper floors on the west side. */
const maroon=0x84402f,jet=0x33373a,iron=0x6e6c6b,pewter=0x7e8388;
const vpWindow=(p,w=1.9)=>bay(p,w,2,.55,{c:2,r:2,sash:I,glass:0x7f949a,frame:jet});
const vpBalcony=(p=4)=>bay(p,2.6,2.45,.12,{c:3,sash:I,glass:0x6c7f85,depth:.45,blind:false,strip:[P,0x33373a],balcony:{d:1.45,w:3.6,rail:'picket',tint:iron,slab:0x8b867d}});
const vpWall=(...bays)=>[{h:6,n:2,wall:[B,maroon],plinth:0xa9a296,bays,belt:0xb7a78f},{n:6,wall:[B,maroon],bays}];
const vantage={
  pick:e=>e.index===2||e.index===1?1:e.index===7||e.index===5?2:e.index===3?3:0,
  zones:[vpWall(vpWindow(3.2,2)),
    vpWall(vpBalcony(),vpWindow(3.3),vpWindow(3.3),vpWindow(3.3),vpBalcony(),vpWindow(3.3),vpWindow(3.3),vpBalcony()),
    [{h:6,n:2,wall:[B,maroon],plinth:0xa9a296,bays:[vpWindow(3.6)],belt:0xb7a78f},{h:6.4,n:2,wall:[B,maroon],bays:[vpWindow(3.6)]},
      {n:4,wall:[P,pewter],bays:[vpWindow(3.4),vpWindow(3.4,1.6)]}],
    vpWall(vpBalcony(3.8),vpWindow(3.8))],
  crown:{type:'coping',tint:0x6b4034},plant:pewter
};

/* ---- Lark at Randall ----------------------------------------------------
 * White frames over a dark brick ground floor, filled with green glass,
 * ribbed gray bands and orange panels. The upper floors step back from the
 * east side, and a white box with the name hangs over Monroe Street. */
const frost=0xe9ebeb,slate=0x5f666c,tango=0xb7552d,wine=0x4a2226,mint=0xa7c2b6,mocha=0x5a463b;
const lrGlass=(p,w,o)=>bay(p,w,2.35,.45,{c:3,r:2,sash:W,glass:mint,strip:[LOUVRES,slate],blind:false,...o});
const lrOrange=(p=1.1)=>bay(p,p-.25,2.35,.45,{c:1,sash:I,glass:0x4c4038,strip:[P,tango],tight:true,blind:false});
const lrRise=3.4;
const lrFloors=(tint,...bays)=>[{h:4.9,wall:[B,mocha]},{h:lrRise,n:1,wall:tint===slate?[LOUVRES,slate]:[P,tango],margin:.6,bays:tint===slate?bays:[lrGlass(3.4,2.4),lrOrange(1.2)],belt:tint===frost?frost:0,beltHeight:.5},
  {h:14.1,n:4,wall:[P,tint],margin:.8,bays}];
const larkUpper={
  from:4.9,
  split:e=>e.index===1?[part(e,0,9,1),part(e,9,40.5,0),part(e,40.5,49.5,2),part(e,49.5,e.len,3)]:
    e.index===2?[part(e,0,e.len-9,0),part(e,e.len-9,e.len,1)]:null,
  pick:e=>e.part??(e.index===3?3:e.index===4?1:0),
  zones:[
    lrFloors(frost,lrGlass(3.3,2.7),lrOrange(),lrGlass(2.6,2),blank(1.3)),
    lrFloors(slate,lrGlass(3,2.8,{tight:true}),lrGlass(3,2.8,{tight:true})),
    lrFloors(frost,lrGlass(3,2.6)),
    lrFloors(tango,lrGlass(3.3,2.7),lrOrange(),lrGlass(3.3,2.7),lrOrange())],
  crown:{type:'coping',tint:0x6a7176,h:.5},plant:0xcfd3d3,
  extra(m,b,plan,lod){
    if(lod<2)for(const e of plan.walls){
      // Dark red fins stand between the panes.
      if(e.len<14)continue;
      m.at(e.x,b[3],e.z,e.angle);
      const n=Math.round(e.len/5.2);
      for(let i=1;i<n;i++)if(e.index!==1||e.len*i/n<39||e.len*i/n>51)m.box(e.len*i/n,15.1,.16,.24,13.2,.34,wine,ENAMEL)
    }
    const e=wallOf(plan,1),x=45,w=8.2,y0=5.4,y1=18.4,mid=(y0+y1)/2,H=y1-y0;
    m.at(e.x,b[3],e.z,e.angle);
    m.box(x,mid,.8,w,H,1.6,frost,P);
    m.panel(x,mid,1.63,w-1,H-1,0xb9bf3a,ENAMEL);
    m.panel(x-.9,mid,1.66,w-3.1,H-2,0x6d93b8,W,5,6);
    m.panel(x+2.45,mid,1.66,1,H-1.6,wine,ENAMEL);
    m.box(x+w/2-.2,mid-1.6,2.35,.3,7.4,1.5,0x25407c,ENAMEL);
    if(lod<2)lettering(m,'LARK',x-.9,y0+.42,1.68,3.2,.62,0x25407c)
  }
};
// The steel band wraps both walls above the clipped glass corner.
// Local x increases toward the west on Monroe, north on Randall.
const lrHead=3.54,lrPane=0x9caaab;
function lrCornerWall(m,e,h,level,foot){
  const front=e.index===1,l=front?cut:0,r=front?e.len:e.len-cut;
  face(m,0,e.len,lrHead,h,slate,LOUVRES,0,1.65);
  face(m,l,r,foot,.34,mocha,B);
  glazing(m,l,r,.34,lrHead,0,3,3,lrPane,W)
}
function lrShop(m,e,h,level,foot){
  const door=4.4,step=level(door),lintel=step+2.45;
  face(m,0,e.len,lrHead,h,mocha,B);
  face(m,0,1.5,foot,lrHead,mocha,B);
  face(m,1.5,e.len,foot,step,mocha,B);
  glazing(m,1.5,door-1,step,lrHead,0,2,3,lrPane,W);
  glazing(m,door+1,e.len,step,lrHead,0,17,3,lrPane,W);
  glazing(m,door-1,door+1,lintel,lrHead,0,2,1,lrPane,W);
  face(m,door-1,door+1,step,lintel,0x282622);
  doors(m,door,step,0,1,0xbeb9ae,lrPane);
  if(!m.buildingLod)address(m,'1421',door,lintel+.18,.046,.14,0xf4f0e0);
  lettering(m,'KWIK TRIP',door,4.18,.075,3.85,.54,0xe52330)
}
const larkBase={
  split:e=>e.index===1?[part(e,0,9,3),part(e,9,38.6,4),part(e,38.6,e.len,0)]:
    e.index===2?[part(e,0,e.len-9,1),part(e,e.len-9,e.len,3)]:null,
  pick:e=>e.part??2,
  extra(m,b,plan,lod,wld){
    const p=b[6][0],{front,side,column}=larkCorner(p),[x,z]=column;
    const dx=front[0]-side[0],dz=front[1]-side[1];
    m.at(side[0],b[3],side[1],Math.atan2(dz,dx));
    const w=Math.hypot(dx,dz);
    face(m,0,w,-1,.34,mocha,B);
    glazing(m,0,w,.34,lrHead,0,4,3,lrPane,W);
    m.at(0,b[3],0);
    m.tri([front[0],lrHead,front[1]],[p[2],lrHead,p[3]],[side[0],lrHead,side[1]],0xb8b6ac,S);
    const pave=([u,v])=>[u,wld.floor(u,v)-b[3]+.044,v];
    m.tri(pave(front),pave(side),pave([p[2],p[3]]),0xaca59b,S);
    m.tube([x,-1,z],[x,lrHead,z],columnRadius,columnRadius,0xd1cbbb,lod?8:16,S,2)
  },
  zones:[
    [{wall:[B,mocha],n:1,margin:1,bays:[bay(5.6,4.4,3.6,.4,{c:4,r:3,glass:0x71858a,blind:false})]}],
    [{wall:[B,mocha],n:1,margin:1,bays:[blank(5),bay(7,5,2.4,1.4,{c:5,r:2,glass:0x71858a,blind:false}),blank(5)]}],
    [{wall:[B,mocha]}],[{wall:[B,mocha],draw:lrCornerWall}],[{wall:[B,mocha],draw:lrShop}]],
  crown:{type:'coping',tint:0x8f8272},roof:0x9f9a90,plant:null
};
const lark={
  masses:b=>{
    const c=corner(b),x=c(2)[0];
    return [[[c(0),c(1),[x-.4,815],[x-10.6,823.4],...span(3,6).map(c)].flat(),b[4],larkUpper],[b[6][0],4.9,larkBase]]
  }
};

/* ---- Park Regent --------------------------------------------------------
 * Brick and pale panels over a brick arcade, with ribbed metal at the top.
 * The Regent Street corner is a glass curve under a slatted sunshade. */
const brickred=0x8c4a35,zinc=0xaab1b6,ribbed=0x9ea5a9;
const prWindow=(p,w=1.6)=>bay(p,w,1.6,.75,{c:2,r:2,sash:W,glass:0x9db4bc});
const prArcade={h:4.1,n:1,wall:[B,brickred],margin:.2,bays:[bay(4.7,3.7,3.1,.02,{c:3,glass:0x3b3531,depth:1.3,blind:false})],belt:0x8f9496,beltTile:ENAMEL,beltDepth:.55};
const prWall=(wall,...bays)=>[prArcade,{h:12.3,n:4,wall,margin:.4,bays},{h:3.1,n:1,wall:[SIDING,zinc],margin:.4,bays}];
const parkRegent={
  split:e=>{
    if(e.index!==5&&e.index!==4&&e.index!==0)return null;
    // South to north on Park Street: brick and pale bays take turns.
    const cuts=e.index===5?[[2.4,3],[10.6,0],[16.6,1],[20.2,2],[26.8,1],[30.6,2],[e.len,4]]:
      e.index===4?[[7,4],[e.len,0]]:[[7,1],[14,0],[e.len,1]];
    let x=0;
    return cuts.map(([to,z])=>{const q=part(e,x,to,z);x=to;return q})
  },
  pick:e=>e.part??(e.index>5&&e.index<11?6:5),
  zones:[
    prWall([B,brickred],prWindow(2.5),prWindow(3.1)),
    prWall([P,zinc],prWindow(3,1.8),prWindow(2.6,1.3)),
    prWall([B,brickred],prWindow(3.6)),
    [{h:4.1,wall:[S,0xcbbfa6]},{wall:[P,zinc]}],
    [{h:4.1,n:1,wall:[S,0xa9a498],bays:[bay(4.4,3.2,3,.05,{c:2,glass:0x3b3531,depth:1.3,blind:false})]},{n:5,wall:[SIDING,ribbed],bays:[bay(2.4,.8,1.5,.8,{c:1,sash:W}),bay(4.6,3,1.9,.6,{c:3,r:2,sash:W,glass:0x9db4bc})]}],
    [{h:4.1,wall:[B,0x6f5a4d]},{n:5,wall:[SIDING,0xa4aaae],bays:[prWindow(3.4),prWindow(3.4),bay(2.2,.9,1.5,.8,{c:1,sash:W})]}],
    [{h:4.1,n:1,wall:[S,0xcbbfa6],margin:.3,bays:[bay(2.8,2.2,3,.1,{c:2,r:2,glass:0x5d686b,blind:false})],belt:0x8f9496,beltTile:ENAMEL,beltDepth:.7},
      {n:5,wall:[P,zinc],margin:.02,bays:[bay(1.7,1.7,1.95,.62,{c:1,r:1,tight:true,sash:W,glass:0x8fa9ac,blind:false})]}]],
  crown:{type:'coping',tint:0xb9bec0,h:.4},plant:0xb9bec0,
  extra(m,b,plan,lod){
    if(lod===2)return;
    const street=wallOf(plan,5);
    m.at(street.x,b[3],street.z,street.angle);
    m.box(9.2,10.4,.75,.22,7.6,1.2,0x4d4f50,ENAMEL);
    lettering(m,'QDOBA',5.4,4.75,.12,2.6,.62,0xe0a32e);
    // The sunshade follows the curve on thin brackets.
    const q=offset(b[6][0],1.5),p=offset(b[6][0],.1),y=b[3]+b[4]+.1;
    m.at();
    for(const i of [7,8,9,10]){
      const [A,B2,C,D]=[[p,i],[p,i-1],[q,i-1],[q,i]].map(([r,j])=>[r[2*j],y,r[2*j+1]]);
      const n=Math.max(4,Math.round(wallOf(plan,i).len/.3));
      m.quad(D,C,B2,A,0xc3c8ca,PICKETS,n,1);m.quad(A,B2,C,D,0x8f9698,PICKETS,n,1);
      m.quad([D[0],y-.12,D[2]],[C[0],y-.12,C[2]],[C[0],y+.12,C[2]],[D[0],y+.12,D[2]],0xb9bec0,ENAMEL)
    }
  }
};

export const students=[
  [360724943,x01],
  [880849782,roundHouse],
  [153640727,grandCentral],
  [102318274,alchemy],
  [1430664958,collegiate],
  [603742823,waterfront],
  [159530353,humbucker],
  [295320000,vantage],
  [larkId,lark],
  [163535154,parkRegent],
];
