// Educational Sciences, UW 373. The lecture box and office tower share
// the Johnson Street slab but stand on opposite sides of a covered walk.
// Sources, survey checks and estimates in tests/educational-sciences.md.
import {BUFF_BRICK,CUT_STONE,ENAMEL,GLASS,IRON_SASH,LETTERS,LOUVRES,capitals} from './landmark-surfaces.js';
import {belt,blade,face,glazing,recess,shelf,sign} from './landmark-corridor-kit.js';
import {elevations,soffit} from './district-kit.js';
import {rises} from './district-roofs.js';
import {educationWalls,educationPiers,beds,lawnSign,pierWidth} from './education-site.js';

const brick=0xb49a7e,cream=0xe3d6bd,stone=0xc7b99f,soot=0x3c3530,metal=0x5a4b3e;
const glass=[.85,.922,.952],office=[.941,1.017,1.079],roof=0xbdb8ac;
const slab=3.53,sill=4.62,lecture=6.66;

// The narrow panes run past the floor plates, in pairs separated by
// alternating widths of brick. Keep the openings even at the skyline.
function slots(m,l,r,y,t,pairs,high=false){
  const lod=m.buildingLod,bay=(r-l)/pairs,depth=lod?0:.212;
  let last=l;
  for(let j=0;j<pairs;j++)for(const f of [.292,.708]){
    const c=l+(j+f)*bay,a=c-.434,b=c+.434;
    face(m,last,a,y,t,brick,BUFF_BRICK);
    recess(m,a,b,y,t,depth,metal,ENAMEL);
    glazing(m,a,b,y,t,-depth,1,high?10:1,office);
    if(!lod){
      if(high){
        // Bronze spandrels below the taller vision lights.
        const h=(t-y)/10;
        for(let k=1;k<10;k++)face(m,a,b,y+h*k-.49,y+h*k+.13,0x473e35,0,-depth+.034)
      }else face(m,a,b,y+.66,y+.759,soot,ENAMEL,-depth+.043)
    }
    last=b
  }
  face(m,last,r,y,t,brick,BUFF_BRICK)
}

// End returns close both exposed edges of the projecting concrete.
function apron(m,l,r,base,top,depth,color){
  const d=m.buildingLod?0:depth;
  belt(m,l,r,base,top,d,color,CUT_STONE);
  if(!d)return;
  m.quad([l,base,0],[l,base,d],[l,top,d],[l,top,0],color,CUT_STONE);
  m.quad([r,base,d],[r,base,0],[r,top,0],[r,top,d],color,CUT_STONE)
}

function coping(m,l,r,top,h=.61){
  const lod=m.buildingLod;
  if(lod===2){face(m,l,r,top-h,top,cream,CUT_STONE);return}
  apron(m,l,r,top-h,top,.16,cream);
  if(!lod)face(m,l,r,top-.072,top,0x968e80,ENAMEL,.189)
}

// The lidar mask smooths the two stair projections. Restore the north
// return at its original wall and follow the east tab in the OSM trace.
// Extend the two long sides to the northern edge of the roof mask.
// The packed sides missed the top of the slab by up to 3 cm.
const northwest=[-251.24875,560.24],northeast=[-221.35203,560.829];
const northReturn=[-246.59,560.33,-246.57,559.18,-241.88,559.26];
function tower(m,p,y,rise){
  const [base,top]=rise[2],[,peak]=rise[3];
  const lod=m.buildingLod;
  const shaft=[...p.slice(0,12),...northwest,...northReturn,
    -241.9,560.42,...northeast];
  elevations(m,shaft,y,(a,i)=>{
    const low=i>0&&i<6?slab:base;
    if(i>0&&i<5||i>6&&i<11){
      face(m,0,a,low,top,brick,BUFF_BRICK);
      return
    }
    // The bases of the east and west walls stop at the adjoining slab.
    if(i===0)face(m,0,3.90128,slab,base,brick,BUFF_BRICK);
    const left=i===0||i===6?a-20.24:0,right=left+20.24;
    face(m,0,left,low,top,brick,BUFF_BRICK);
    face(m,right,a,low,top,brick,BUFF_BRICK);
    if(i===6)face(m,a-27.90448,left,slab,base,brick,BUFF_BRICK);
    const porch=i===5||i===6;
    if(porch){
      apron(m,left,right,slab,sill,.12,stone);
      if(!lod)face(m,left,right,slab+.084,slab+.151,metal,ENAMEL,.143)
    }
    slots(m,left,right,porch?sill:base,top-.77,4,true);
    coping(m,left,right,top,.77)
  });
  m.flat([shaft],y+top,roof,10,4.35);

  // 2017 returns resolve two solid corner towers, including their
  // projecting returns, and a slightly narrower mechanical link between.
  const screen=[...northwest,...northReturn,
    -241.96,567.94,-227.17,568.22,-227.44,582.11,
    ...p.slice(0,10),-231.15,591.35,-231.06,587.44,-245.45,587.19,
    -245.19,571.01,-251.46,570.91];
  elevations(m,screen,y,(a,i)=>{
    const vent=i===5||i===6||i===14||i===15;
    face(m,0,a,top,peak,vent?0x989280:brick,vent?LOUVRES:BUFF_BRICK);
    if(lod===0)face(m,0,a,peak-.139,peak+.002,cream,CUT_STONE,.052)
  });
  m.flat([screen],y+peak,roof,10,4.35)
}

function lowRoof(m,p,y,rise){
  const [height]=rise;
  const corner=[-296.37,569.29],end=[-296.85,598.113];
  const main=[...p.slice(12,24),...corner,...end,...p.slice(26),
    ...northeast,-241.9,560.42,...northReturn.slice(4),
    ...northReturn.slice(2,4),...northReturn.slice(0,2),...northwest];
  m.flat([main],y+height,roof,10,4.32);
  const hall=[...p.slice(22,26),...end,...corner];
  m.flat([hall],y+lecture,roof,10,4.32);
  elevations(m,main,y,(a,i)=>{
    if(i!==6&&i!==7)return;
    face(m,0,a,lecture,height-.28,brick,BUFF_BRICK);
    coping(m,0,a,height,.28)
  })
}

function podium(m,p,y,height){
  const lod=m.buildingLod;
  elevations(m,p,y,(a,i)=>{
    if(i<=6)return;
    if(i===12||i===13){
      const left=i===13 ? .7501 : 0;
      face(m,0,left,slab,height-.21,brick,BUFF_BRICK);
      if(left)coping(m,0,left,height,.21);
      face(m,left,a,slab,lecture-.306,brick,BUFF_BRICK);
      coping(m,left,a,lecture,.306);
      return
    }
    const main=i===19,l=main?20.19:0,r=main?97.55:a;
    if(main||i===7||i===18){
      const edge=height-.86;
      face(m,0,l,slab,height,brick,BUFF_BRICK);
      face(m,r,a,slab,height,brick,BUFF_BRICK);
      apron(m,l,r,slab,sill,.147,stone);
      if(!lod)face(m,l,r,slab+.12,slab+.183,metal,ENAMEL,.178);
      if(lod===2)face(m,l,r,sill,edge,brick,BUFF_BRICK);
      else slots(m,l,r,sill,edge,main?13:i===7?3:7);
      coping(m,l,r,height,.86)
    }else{
      face(m,0,a,slab,height-.21,brick,BUFF_BRICK);
      coping(m,0,a,height,.21)
    }
  })
}

function wall(m,l,r){
  face(m,l,r,-3,.37,stone,CUT_STONE);
  face(m,l,r,.37,slab,brick,BUFF_BRICK)
}

// Shallow bronze reveals with glazed transoms and narrow sidelights.
// Cut the panes out of the door frames to keep the reflections legible
// at oblique angles. No flush layer of glass over a continuous backing.
function entrance(m,x,level,porch=false){
  const w=porch?1.45:1.996,l=x-w,r=x+w;
  const y=Math.max(level(x,0)+.031,level(x-1,0)+.021,level(x+1,0)+.021);
  const t=y+2.895;
  face(m,l,r,-3,y,stone,CUT_STONE);
  face(m,l,r,t,slab,brick,BUFF_BRICK);
  if(m.buildingLod){
    glazing(m,l,r,y,t,0,4,1,glass);
    return
  }
  const d=-.143,f=d+.047;
  recess(m,l,r,y,t,-d,soot,ENAMEL);
  for(const dir of [-1,1]){
    const c=x+dir*.48,a=c-.48,b=c+.48;
    face(m,a,b,y,y+.26,metal,ENAMEL,d);
    face(m,a,b,y+2.09,y+2.24,metal,ENAMEL,d);
    face(m,a,a+.101,y+.26,y+2.09,metal,ENAMEL,d);
    face(m,b-.101,b,y+.26,y+2.09,metal,ENAMEL,d);
    glazing(m,a+.101,b-.101,y+.26,y+2.09,d-.017,1,1,glass,GLASS);
    m.panel(c,y+.94,f,.81,.069,metal,ENAMEL);
    m.panel(c,y+.127,f,.842,.163,0x716558,ENAMEL);
    const u=c-dir*.357;
    m.box(u,y+1.164,f+.071,.039,.428,.047,0xab9b82,ENAMEL);
    for(const h of [.975,1.35])m.box(u,y+h,f+.009,.038,.045,.091,0x8b7b63,ENAMEL);
    const j=dir>0?b:l,k=dir>0?r:a;
    face(m,j,k,y,y+.176,metal,ENAMEL,d);
    glazing(m,j,k,y+.176,t,d,1,1,glass);
    m.panel((j+k)/2,y+.94,f,k-j,.076,metal,ENAMEL)
  }
  glazing(m,x-.96,x+.96,y+2.24,t,d,2,1,glass);
  for(const u of [l+.032,x-.96,x,x+.96,r-.032])
    m.panel(u,(y+t)/2,f,.064,t-y,soot,ENAMEL);
  for(const h of [y+.049,t-.049])m.panel(x,h,f,r-l,.1,soot,ENAMEL);
  if(!porch){
    const c=x+(w+.96)/2;
    capitals(m,'EDUCATIONAL',c,y+1.634,f+.018,.861,.099,0xfff9ea);
    capitals(m,'SCIENCES',c,y+1.514,f+.018,.672,.098,0xfff9ea)
  }
  // Very shallow sills follow the sloped raster. The extra two nosings
  // are confined to the photographed porch, off the public through-path.
  const n=porch?3:1;
  for(let i=0;i<n;i++){
    const near=.34*i,far=near+.34,lift=porch ? .079-.021*i : .036;
    for(let j=0;j<4;j++){
      const a=l+j*w*.5,b=a+w*.5;
      const pts=(u,v)=>[u,level(u,v)+lift,v];
      const A=pts(a,far),B=pts(b,far);
      m.quad(A,B,pts(b,near),pts(a,near),stone,CUT_STONE);
      m.quad([a,A[1]-.095,far],[b,B[1]-.095,far],B,A,0x958978,CUT_STONE)
    }
  }
}

function lobby(m,l,r,count){
  const z=m.buildingLod?0:-.111;
  face(m,l,r,-3,.414,stone,CUT_STONE);
  recess(m,l,r,.414,slab,-z,soot);
  glazing(m,l,r,.414,slab,z,count,1,glass);
  if(m.buildingLod)return;
  for(let j=1;j<count;j++)m.panel(l+(r-l)*j/count,1.93,z+.046,.092,3.05,soot,ENAMEL);
  m.panel((l+r)/2,2.711,z+.067,r-l,.086,metal,ENAMEL)
}

function displayCases(m){
  sign(m,'EDUCATIONAL SCIENCES',18.36,1.694,.003,3.074,0x34322f,0xfff9e7,.186);
  for(const u of [6.924,9.549,12.174,14.799]){
    m.box(u,1.659,.074,1.253,1.947,.153,soot,ENAMEL);
    m.panel(u,1.66,.166,1.115,1.714,0x726e6a,GLASS);
    m.panel(u,2.556,.176,1.249,.041,0x917e62,ENAMEL)
  }
}

function downstairs(m,west,east,w,y){
  // Measured heights include a two metre fall beyond the west end.
  // Join every wall and plinth to the terrain without regrading roads.
  const level=(u,v)=>{
    const [x,,z]=m.point(u,0,v);
    return w.altitude(x,z)-y
  };
  elevations(m,west,y,(a,i)=>{
    if(i===5||i===6){
      const [left,right]=i===5?[11.24,22.38]:[7.192,19.46];
      wall(m,0,left-1.996);
      entrance(m,left,level);
      wall(m,left+1.996,right-1.996);
      entrance(m,right,level);
      wall(m,right+1.996,a)
    }else if(i===11){
      wall(m,0,6.62-1.996);
      entrance(m,6.62,level);
      wall(m,6.62+1.996,13.1);
      lobby(m,13.1,31.24,14);
      wall(m,31.24,a)
    }else if(i===14){
      lobby(m,0,38.555-1.996,27);
      entrance(m,38.555,level);
      wall(m,38.555+1.996,a)
    }else if(i===0)lobby(m,0,a,6);
    else wall(m,0,a)
  });
  elevations(m,east,y,(a,i)=>{
    if(i===7||i===9||i===12)lobby(m,0,a,i===12?5:12);
    else if(i===8){
      wall(m,0,a/2-1.45);
      entrance(m,a/2,level,true);
      wall(m,a/2+1.45,a)
    }else{
      wall(m,0,a);
      if(i===15&&!m.buildingLod)displayCases(m)
    }
  })
}

// Bake the soft daylight falloff behind the arcade into its existing
// vertices. Keep the outside faces of the piers and both portals bright.
function sheltered(m,first,y){
  const west=-270,east=-233.26,front=563.39,left=-251.8,right=-231.45,back=570.69;
  const base=.88,fall=.31,down=-.9;
  const clear=t=>t===LETTERS||t===GLASS||t===IRON_SASH;
  const shade=(batch,start,end)=>{
    for(let i=start;i<end;i++){
      const k=i*3,x=batch.pos[k],z=batch.pos[k+2],h=batch.pos[k+1]-y;
      if(batch.ns[k+1]<down)continue;
      if(!(x>west&&x<east&&z<front||x>left&&x<right&&z>back))continue;
      const dark=base-fall*Math.max(0,h/slab);
      batch.col[k]*=dark;batch.col[k+1]*=dark;batch.col[k+2]*=dark
    }
  };
  // Material tags stay in the building model. Transform only the masonry
  // spans, keeping their original coordinates until the final f32 write.
  const args=[west,east,front,left,right,back,y,slab,base,fall,down];
  for(let i=first;i<m.tile.length;){
    if(clear(m.tile[i])){i++;continue}
    const start=i++;
    while(i<m.tile.length&&!clear(m.tile[i]))i++;
    if(m.editVertices)m.editVertices(start,'arcade',args,(batch,end)=>shade(batch,start,end),i);
    else shade(m,start,i)
  }
}

// The fixtures touch the piers. Leave out their backs and both hidden
// caps on each section of the masonry column.
function sconce(m,width,low,high,back,front,color){
  blade(m,0,width,low,high,front,color,ENAMEL,back);
  shelf(m,-width/2,width/2,low,back,front,color,false,ENAMEL);
  shelf(m,-width/2,width/2,high,back,front,color,true,ENAMEL)
}
function colonnade(m,w,y,lod){
  for(const [x,z,angle] of educationPiers){
    const h=w.altitude(x,z)-y+.617,a=pierWidth;
    for(let i=0;i<4;i++){
      m.at(x,y,z,angle-i*Math.PI/2);
      if(!i&&!lod){
        sconce(m,.154,2.205,2.668,.407,.511,metal);
        sconce(m,.141,2.239,2.636,.475,.588,0xffeed4)
      }
      if(!lod)m.panel(0,h-.72,a/2,a,1.44,stone,CUT_STONE,a/3,1.44/3);
      const foot=lod?slab-4.88:h;
      m.panel(0,(foot+slab)/2,a/2,a,slab-foot,brick,BUFF_BRICK,a/3,(slab-foot)/3)
    }
  }
  m.at()
}

// Two concrete planters against the display wall, modelled close up.
function flowers(m,w){
  for(const [i,[x,z,a]] of beds.entries()){
    m.at(x,w.altitude(x,z),z,a);
    m.box(0,.173,0,1.866,.675,.89,0xb8ac99,CUT_STONE,1,true);
    m.box(0,.521,0,1.896,.081,.937,0xd3c5ad,CUT_STONE);
    m.box(0,.567,0,1.743,.021,.79,0x423528);
    for(let j=0;j<9;j++){
      const t=(j-4)*.185;
      m.oval(t,.571+.026*Math.cos(j),.145*Math.sin(j*2.54),.236,.142,.211,
        i?0xcc8322:0x7f4038,5,2,0,.5)
    }
  }
  m.at()
}

function marker(m,w){
  const [x,z,angle]=lawnSign;
  m.at(x,w.altitude(x,z),z,angle);
  for(const u of [-.805,.805])m.box(u,.517,0,.126,1.718,.161,0xbdb9ae,ENAMEL,0,true);
  m.box(0,.823,0,1.511,1.043,.119,0x302d2e,ENAMEL);
  m.panel(0,.606,.076,1.488,.026,0x963433,ENAMEL);
  capitals(m,'EDUCATIONAL',0,.997,.081,1.224,.142,0xfff6e8);
  capitals(m,'SCIENCES',0,.828,.081,.92,.142,0xfff6e8);
  m.at()
}

export function educationalSciences(m,b,w,lod){
  const [id,,,y,,,rings]=b,p=rings[0],rise=rises[id];
  const [west,east]=b.groundRings??educationWalls(p);
  const first=m.tile.length;
  downstairs(m,west,east,w,y);
  if(lod<2){
    soffit(m,p,y+slab,0x8e816a);
    sheltered(m,first,y);
    colonnade(m,w,y,lod);
    if(!lod){marker(m,w);flowers(m,w)}
  }
  podium(m,p,y,rise[0]);
  lowRoof(m,p,y,rise);
  tower(m,p,y,rise);
  m.at()
}
