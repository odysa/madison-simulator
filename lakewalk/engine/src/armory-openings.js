import {PI} from './geo.js';
import {rgb,shade} from './mesh.js';
import {ARMORY,TOWER_BOND,SPLIT_STONE,GAUGED_BRICK} from './building-masonry.js';
import {CUT_STONE,OAK,IRON_SASH,ENAMEL,BRONZE,TERRACOTTA,CARTOUCHE} from './landmark-surfaces.js';
import {floor} from './redgym-plan.js';

// Section coordinates are in metres. Each elevation faces local +Z. The
// painted sash, its reveals and the brick arch share a springing line.
export const brick=0xf2cebf,stone=0x936953,iron=0x373332,oak=0x684333,copper=0x655641;
export const signs=[-1,1];
const recess=0xc9a397,shadow=0x4b3027;
const shingle=13;
const face=[0,0,1];

// A projecting moulding set into a wall. The rear, and the two ends
// where the course runs through to other masonry, are buried.
export function ledge(m,x,y,z,w,h,d,c=stone,f=CUT_STONE,ends=false){
  const l=x-.5*w,r=x+.5*w,b=y-h*.5,t=b+h,q=z+d;
  m.panel(x,y,q,w,h,c,f);
  m.quad([l,t,q],[r,t,q],[r,t,z],[l,t,z],shade(c,1.039),f);
  m.quad([l,b,z],[r,b,z],[r,b,q],[l,b,q],shade(c,.786),f);
  if(ends){
    m.quad([l,b,z],[l,b,q],[l,t,q],[l,t,z],c,f);
    m.quad([r,b,q],[r,b,z],[r,t,z],[r,t,q],c,f)
  }
}

export function wall(m,l,r,b,t,z,c=brick,material=ARMORY,offset=0){
  if(r<=l||t<=b)return;
  const u=material===shingle?2.687:1,v=material===shingle?2.13:1;
  m.quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],c,material,(r-l)/u,(t-b)/v,(l+offset)/u,(floor+b)/v)
}

// A continuous strip around a semicircle. Radii increase on the front
// face and the jamb runs outwards from the sash to the face of the wall.
// Two vertices per sector keep smooth radial normals on the reveal.
export function arch(m,n,x,y,r,R,z,Z,c,material,u=0,v=0,ds=1,dt=1){
  const start=m.tile.length,color=rgb(c);
  const l=1/Math.hypot(R-r,Z-z),radial=(z-Z)*l,normalZ=(R-r)*l;
  for(let j=0;j<=n;j++){
    const t=j/n,a=t*PI,h=Math.cos(a),k=Math.sin(a);
    const normal=radial?[h*radial,k*radial,normalZ]:face;
    m.v([x+r*h,y+r*k,z],normal,color,u,v+t*dt,material);
    m.v([x+R*h,y+R*k,Z],normal,color,u+ds,v+t*dt,material);
    const i=start+j*2;
    if(j)m.idx.push(i-2,i-1,i,i-1,i+1,i)
  }
}

// The wall outside an arch is a concave polygon. Split it at the crown.
// Every radial boundary meets the corresponding vertex on the reveal.
export function spandrel(m,n,x,y,r,top,z,c=brick,material=ARMORY,offset=0){
  const start=m.tile.length,color=rgb(c);
  const u=material===shingle?2.687:1,v=material===shingle?2.13:1;
  const vertex=(a,b)=>m.v([a,b,z],face,color,(a+offset)/u,(b+floor)/v,material);
  vertex(x+r,top);vertex(x-r,top);
  for(let j=0;j<=n;j++){
    const a=j*PI/n;
    vertex(x+r*Math.cos(a),y+r*Math.sin(a));
    const i=start+2+j;
    if(j)m.idx.push(i-1,j<=n/2?start:start+1,i);
    if(j===n/2&&top>y+r+.00001)m.idx.push(i,start,start+1)
  }
}

export function fan(m,n,x,y,r,z,c,mat=IRON_SASH,columns=4,rows=2){
  const color=rgb(c),start=m.tile.length;
  m.v([x,y,z],face,color,columns*.5,0,mat);
  for(let j=0;j<=n;j++){
    const t=j*PI/n,u=Math.cos(t),v=Math.sin(t);
    m.v([x+r*u,y+r*v,z],face,color,columns*(.5+.5*u),rows*v,mat);
    if(j)m.idx.push(start,start+j,start+j+1)
  }
}

export function voussoirs(m,n,x,y,r,z,rows=1,thickness=rows*.211,c=brick,projection=0){
  const delta=thickness/rows;
  for(let i=0;i<rows;i++){
    const a=r+i*delta;
    const span=Math.round((a+delta*.5)*PI/.0687)*.0687;
    // Project the intrados into the light. The outer bed dies back
    // into the plane of the wall. The two large portals are flush.
    const nose=z+projection*(1-i/rows),back=z+projection*(1-(i+1)/rows);
    arch(m,n,x,y,a,a+delta,nose,back,projection&&i===0?shade(c,.921):c,
      GAUGED_BRICK,i*.211,i%2?.03435:0,.211,span);
    if(projection)for(const side of signs){
      const l=x+side*a,r=x+side*(a+delta);
      const A=[l,y,z-.008],B=[r,y,z-.008],C=[r,y,back],D=[l,y,nose];
      if(side>0)m.quad(A,B,C,D,0x804830,TERRACOTTA);
      else m.quad(B,A,D,C,0x804830,TERRACOTTA)
    }
  }
}

// Flat arches are laid with the long dimension of the brick upright.
function soldier(m,x,y,z,w,h){
  const l=x-w*.5,r=x+w*.5;
  m.quad([r,y,z],[r,y+h,z],[l,y+h,z],[l,y,z],brick,GAUGED_BRICK,.211,w)
}

export function jambs(m,x,y,z,w,h,depth,color=recess){
  const t=y+h,d=z-depth;
  for(const s of signs){
    const u=x+w*.5*s,a=s>0?d:z,b=s>0?z:d;
    m.quad([u,y,a],[u,y,b],[u,t,b],[u,t,a],color,TOWER_BOND,depth,h,0,y+floor)
  }
}

// The upper sashes behind the clear clerestory and the drill hall
// transoms return more sky than the lower office windows. Keep a single
// response across the whole opening, including the rounded fan.
export function paneTint(x,y){
  const light=(y>6.1?1.329:1.159)+.112*Math.sin(7.73*x+3.91*y);
  return [light,light*.964,light*.913]
}

function glazing(m,z,a,n){
  const {x,y,w,h,round,kind,cols=1,rows=2,c=paneTint(x,y)}=a;
  const r=w*.5,t=y+h;
  if(m.buildingLod!==2)frame(m,z,a,n);
  if(h>0)m.panel(x,y+h*.5,z,w,h,c,IRON_SASH,cols,rows);
  const divisions=kind==='drill'||kind==='stair'?4:cols;
  if(round)fan(m,n,x,t,r,z,c,IRON_SASH,divisions,Math.ceil(divisions*.5));
}

function frame(m,z,{x,y,w,h,round,kind,depth=.166},n){
  const r=w*.5,t=y+h;
  const main=kind==='drill',pair=main||kind==='stair';
  if(pair){
    // A pair of double-hung frames under a single divided fanlight.
    // The heavy timber post carries the horizontal transom.
    const mid=main?.221:.292;
    const lintel=main?.343:.278;
    if(m.buildingLod){
      m.panel(x,y+h*.5,z+.021,mid,h,main?oak:0xa36147,ENAMEL);
      m.panel(x,t,z+.022,w,lintel,main?oak:stone,CUT_STONE)
    }else{
      const post=main?.11:depth+.011;
      const color=main?oak:brick,f=main?OAK:ARMORY;
      m.panel(x,y+h*.5,z+post,mid,h,color,f);
      for(const s of signs){
        const u=x+s*mid*.5,l=s>0?z+post:z,d=s>0?z:z+post;
        m.quad([u,y,l],[u,y,d],[u,t,d],[u,t,l],main?0x513323:recess,main?OAK:TOWER_BOND,post,h,0,y+floor);
        if(main){
          m.panel(u,y+h*.5,z+post+.005,.036,h,0x896145,OAK);
          m.panel(x+s*(r-.045),y+h*.5,z+.016,.09,h,oak,OAK)
        }
      }
      const d=main?.132:depth+.061;
      ledge(m,x,t,z,w+.062,lintel,d,main?0x89563a:stone,main?OAK:CUT_STONE);
      m.panel(x,t-lintel*.391,z+d+.002,w,.031,shadow,ENAMEL);
      m.panel(x,t+lintel*.392,z+d+.003,w,.024,main?0xbf9364:0xba8c78,main?OAK:CUT_STONE);
      if(main)m.panel(x,y+h*.5,z+.018,w,.064,oak,OAK)
    }
  }
  if(m.buildingLod)return;
  if(round){
    if(kind!=='hopper'&&r>.32)arch(m,n,x,t,r-.051,r,z+.034,z+.034,kind==='roof'?iron:oak,ENAMEL);
    if(kind==='tower'&&w<1.4)ledge(m,x,t,z,w+.132,.138,depth+.103,stone,CUT_STONE,true);
    else if(!pair)m.panel(x,t,z+.021,w,r>.4?.065:.025,oak,ENAMEL)
  }
  if(kind==='tower'||kind==='lower'||kind==='lake'){
    for(const s of signs)m.panel(x+s*(r-.029),y+h*.5,z+.013,.058,h,oak,OAK);
    m.panel(x,y+h*.5,z+.017,w,.052,oak,OAK)
  }
}

// A sloped sandstone sill drains outwards and folds back into the masonry.
// The underside remains visible when looking up from the park.
function sill(m,x,y,w,d,z,large){
  const h=large?.193:.151,reach=large?.164:.111;
  const l=x-w*.5-.087,r=x+w*.5+.087;
  const q=z+reach,b=y-h,t=y-.037;
  const color=large?0xb48b72:0xa97d64;
  m.quad([l,t,q],[r,t,q],[r,y,d],[l,y,d],0xc0997d,CUT_STONE);
  m.quad([l,b+.034,q],[r,b+.034,q],[r,t,q],[l,t,q],color,CUT_STONE);
  m.quad([l,b,d],[r,b,d],[r,b+.034,q],[l,b+.034,q],0x78513f,CUT_STONE);
  for(const side of signs){
    const u=side>0?r:l;
    const A=[u,b,d],B=[u,b+.034,q],C=[u,t,q],D=[u,y,d];
    if(side>0)m.quad(B,A,D,C,color,CUT_STONE);
    else m.quad(A,B,C,D,color,CUT_STONE)
  }
  m.panel(x,b-.033,z+.009,w+.108,.066,shadow,TERRACOTTA)
}

function windowBay(m,a,z,n){
  const {x,y,w,h,round,kind,depth=.166}=a;
  const r=w*.5,t=y+h,d=z-depth;
  const roof=kind==='roof',small=kind==='hopper',drill=kind==='drill'||kind==='lake';
  if(h>0)jambs(m,x,y,z,w,h,depth,roof?0x765f49:recess);
  if(round){
    const rings=a.courses||1;
    const projection=(drill||kind==='stair')?.083:kind==='slit'?.043:0;
    const mouth=projection?z+.008+projection:z;
    arch(m,n,x,t,r,r,d,mouth,roof?0x846551:recess,TOWER_BOND,0,t+floor,mouth-d,r*PI);
    if(!roof&&kind!=='tower')voussoirs(m,n,x,t,r,z+.008,rings,rings*.211,brick,projection)
  }else{
    m.quad([x-r,t,d],[x+r,t,d],[x+r,t,z],[x-r,t,z],0x995946,TERRACOTTA);
    if(!small&&kind!=='tower')soldier(m,x,t,z+.007,w+.081,.211)
  }
  if(!h||small||roof){
    m.quad([x-r,y,z],[x+r,y,z],[x+r,y,d],[x-r,y,d],stone,CUT_STONE);
  }else sill(m,x,y,w,d,z,drill||kind==='stair');
  glazing(m,d,a,n)
}

// Cut each opening all the way to the pane in the detailed elevation.
// At a distance retain the same locations, span, spring and glazing grid.
export function course(m,l,r,b,t,z,holes,c=brick,material=ARMORY,offset=0){
  const lod=m.buildingLod;
  let u=l;
  for(const a of holes){
    const {x,y,w,h,round}=a;
    const radius=w*.5,L=x-radius,R=x+radius;
    const n=lod===2?4:lod||w<.8||a.kind==='roof'?6:w<1.55?8:14;
    if(lod){
      if(lod===1&&h&&a.kind!=='roof'&&a.kind!=='hopper'){
        const large=a.kind==='drill'||a.kind==='lake'||a.kind==='stair';
        const thickness=large?.193:.151;
        m.panel(x,y-thickness*.5,z+.086,w+.174,thickness,0xa97d64,CUT_STONE);
        if(round){
          const rings=a.courses||1;
          arch(m,n,x,y+h,radius,radius+.211*rings,z+.072,z+.032,shade(brick,.94),
            GAUGED_BRICK,0,0,.211*rings,(radius+.1055*rings)*PI)
        }
      }
      glazing(m,z+(lod===1?.036:.053),a,n);
      continue
    }
    windowBay(m,a,z,n);
    wall(m,u,L,b,t,z,c,material,offset);
    wall(m,L,R,b,y,z,c,material,offset);
    if(round)spandrel(m,n,x,y+h,radius,t,z,c,material,offset);
    else wall(m,L,R,y+h,t,z,c,material,offset);
    u=R
  }
  if(lod)wall(m,l,r,b,t,z,c,material,offset);
  else wall(m,u,r,b,t,z,c,material,offset);
}

// Split-faced sandstone plinth. The closest stones along Langdon retain
// their individual relief. Along the sides the same coursing runs through
// in one strip so the smaller joints can fade naturally with distance.
export function plinth(m,l,r,z,top,individual=false){
  const w=r-l,center=(r+l)*.5;
  if(w<=0)return;
  const h=.403,N=Math.max(1,Math.round(w/1.193));
  const face=z+(individual?.086:.059);
  const depth=individual?.168:.092;
  if(!m.buildingLod)for(const x of [l,r]){
    const a=x===l?z:face,b=x===l?face:z;
    m.quad([x,-1.394,a],[x,-1.394,b],[x,top,b],[x,top,a],0x987666,CUT_STONE)
  }
  if(individual&&!m.buildingLod){
    for(let j=0;j<Math.ceil((top+.566)/h);j++){
      const y=top-j*h-.005,low=y-h+.012,k=N+j%2;
      let a=l;
      for(let i=0;i<k;i++){
        const s=Math.sin(26.729*l+i*72.611+j*7.31);
        const b=i===k-1?r:l+(i+1-.5*(j%2)+.146*s)*w/N;
        const q=z+.145+.023*Math.cos(4.17*i+2.395*j);
        const L=a+.008,R=b-.008;
        a=b;
        if(R-L<.038)continue;
        const c=shade(0x967262,.984+.079*s);
        m.quad([L,low,q],[R,low,q],[R,y,q],[L,y,q],c,SPLIT_STONE,1,1,j*7+i,j*2);
        m.quad([L,y,q],[R,y,q],[R,y+.006,face],[L,y+.006,face],0xb08a74,CUT_STONE);
        m.quad([L,low,face],[L,low,q],[L,y,q],[L,y,face],0x704d3e,CUT_STONE);
        m.quad([R,low,q],[R,low,face],[R,y,face],[R,y,q],0x714d41,CUT_STONE)
      }
    }
  }
  m.quad([l,-1.394,face],[r,-1.394,face],[r,top,face],[l,top,face],
    0x987666,SPLIT_STONE,N,(top+1.394)/h,0,-(top+1.394)/h);
  // The projecting water table throws runoff clear of the rough stone.
  // Its continuous sloped cap also catches sky light in the middle LOD.
  const q=z+depth;
  m.panel(center,top+.061,q,w,.122,individual?0xb38a73:0xa78067,CUT_STONE);
  m.quad([l,top+.122,q],[r,top+.122,q],[r,top+.195,z],[l,top+.195,z],0xbd967d,CUT_STONE);
  if(!m.buildingLod){
    m.quad([l,top,z],[r,top,z],[r,top,q],[l,top,q],0x745343,CUT_STONE);
    m.quad([l,top,z],[l,top,q],[l,top+.122,q],[l,top+.195,z],0x9d745e,CUT_STONE);
    m.quad([r,top,q],[r,top,z],[r,top+.195,z],[r,top+.122,q],0x9d745e,CUT_STONE)
  }
}

// Tapered rainwater heads with chased fronts, lead straps and offsets.
// A pipe passes across each upper stone string and returns to the wall.
export function pipe(m,x,z,top,bottom=.11,offset=0,lower=z){
  if(m.buildingLod===2)return;
  if(m.buildingLod){
    m.panel(x,(top+bottom)*.5,z+.168,.131,top-bottom,copper,ENAMEL);
    return
  }
  const d=z+.136,t=top-.695;
  const a=x+offset,low=lower+.087;
  const bent=bottom<4.6&&(offset||lower!==z);
  if(bent){
    m.tube([x,t,d],[x,5.55,d],.076,.076,copper,7,BRONZE);
    m.tube([x,5.581,d],[a,4.826,low],.077,.054,copper,7,BRONZE);
    m.tube([a,4.861,low],[a,bottom,low],.054,.054,copper,7,BRONZE)
  }else m.tube([x,t,d],[x,bottom,d],.076,.076,copper,7,BRONZE);
  for(let y=top-1.048;y>bottom;y-=3.09){
    const foot=bent&&y<5,u=foot?a:x,p=foot?low:d;
    m.panel(u,y,p+(foot?.056:.078),.157,.058,0x897e6b,ENAMEL);
    m.panel(u,y-.025,p-.025,.233,.046,copper,BRONZE)
  }
  const basket=(b,h,r,R,f)=>{
    const l=x-r,L=x-R,k=x+r,K=x+R,u=d+r,U=d+R;
    m.quad([l,b,u],[k,b,u],[K,h,U],[L,h,U],copper,f);
    m.quad([l,b,z],[l,b,u],[L,h,U],[L,h,z],copper,f);
    m.quad([k,b,u],[k,b,z],[K,h,z],[K,h,U],copper,f)
  };
  basket(t-.029,t+.137,.083,.19,ENAMEL);
  basket(t+.137,top,.195,.298,ENAMEL);
  m.quad([x-.195,t+.177,d+.213],[x+.195,t+.177,d+.213],
    [x+.274,top-.038,d+.303],[x-.274,top-.038,d+.303],0xab9c80,CARTOUCHE);
  ledge(m,x,top-.038,z,.651,.084,.458,0x887e68,BRONZE,true);
  ledge(m,x,t+.133,z,.451,.092,.377,0x928778,BRONZE,true)
}
