// Memorial Union, Langdon side. National Register 15000255, photo 6.
// The west stair has three risers, the east six. Both turn at a short
// cross-flight before meeting the broad stair into the loggia.
import {unionBase,unionAxis as axis,main,east,west,porch} from './portico-floor.js';
import {slab,flight,joinWalk,rail} from './portico-steps.js';
import {casement,green} from './landmark-masonry.js';
import {inscription} from './landmark-kit.js';
import {shade,rgb} from './mesh.js';
import {ENAMEL,BRONZE,CUT_STONE,MILK_GLASS,PAVING,SCROLL} from './landmark-surfaces.js';
import {UNION_STONE} from './building-masonry.js';

const stone=0xd6c6ab,base=0xc9b89d,worn=0xbba98e,pale=0xe5d7bd;
const alloy=0xb4b5ab,patina=0x403a2d;

// The mapped wall runs a few centimeters farther forward on the west.
// Carry the basement windows past it and recess them inside the plinth.
export function pavilionFoot(m,x){
  const z=.086,bottom=-.227,head=1.671,half=.694;
  const face=(a,b,c,h)=>m.panel(x+(a+b)*.5,(c+h)*.5,z,b-a,h-c,stone,UNION_STONE);
  face(-4.492,4.492,-1.154,bottom);
  face(-4.492,4.492,head,2.936);
  face(-.919,.919,bottom,head);
  for(const s of [-1,1]){
    face(s<0?-4.492:2.307,s<0?-2.307:4.492,bottom,head);
    const u=x+s*1.613;
    casement(m,u,bottom,-.014,half*2,head-bottom,3,4,green);
    if(m.buildingLod)continue;
    // A flat keystone is let into the course above each lower window.
    m.quad([u-.182,head,z+.012],[u+.182,head,z+.012],
      [u+.306,2.271,z+.061],[u-.306,2.271,z+.061],base,CUT_STONE);
    for(const t of [-1,1]){
      const v=u+t*half,a=t>0?.02:.126,b=t>0?.126:.02;
      m.quad([v,bottom,a],[v,bottom,b],[v,head,b],[v,head,a],worn,CUT_STONE)
    }
  }
  if(m.buildingLod)return;
  m.box(x,2.744,.038,8.975,.404,.246,pale,CUT_STONE);
  m.box(x,2.481,.067,9.034,.151,.276,worn,CUT_STONE);
  m.panel(x,2.381,.102,8.995,.068,0x92836b,CUT_STONE);
  m.panel(x,2.432,.209,8.992,.027,0x786b57,ENAMEL);
  inscription(m,'THE UNIVERSITY OF WISCONSIN   MEMORIAL UNION',x,2.762,.176,
    7.693,.163,0x938471)
}

// One profile serves the stepped cheek walls and scrolled end caps on
// either side of the inscription. The underside stays below the lawn.
function cheek(m,x,width,z,end,high,low,curved=false){
  const l=x-width*.5,r=x+width*.5;
  const n=m.buildingLod?1:curved?7:1;
  const y=high-m.y,t=low-m.y;
  const Y=u=>y+(t-y)*(curved?u*u*(3-2*u):u);
  for(let i=0;i<n;i++){
    const a=z+(end-z)*i/n,b=z+(end-z)*(i+1)/n;
    const g=Y(i/n),h=Y((i+1)/n);
    for(const s of [-1,1]){
      const u=x+s*width*.5;
      const [A,B,G,H]=s>0?[b,a,h,g]:[a,b,g,h];
      m.quad([u,-2.12,A],[u,-2.12,B],[u,H,B],[u,G,A],base,PAVING,(b-a)/1.437,2.661);
      if(!m.buildingLod){
        const v=u+s*.029;
        m.quad([v,G-.133,A],[v,H-.133,B],[v,H-.076,B],[v,G-.076,A],stone,CUT_STONE);
        m.quad([v,G-.076,A],[v,H-.076,B],[u-s*.035,H,B],[u-s*.035,G,A],pale,CUT_STONE)
      }
    }
    m.quad([l,g,a],[l,h,b],[r,h,b],[r,g,a],pale,CUT_STONE);
  }
  for(const [v,h,s] of [[z,y,-1],[end,t,1]]){
    const a=s>0?l:r,b=s>0?r:l;
    m.quad([a,-2.12,v],[b,-2.12,v],[b,h,v],[a,h,v],base,PAVING,width/1.437,2.676)
  }
}

function standard(m,x,z){
  const y=main.bottom+.709-m.y;
  // Cast-iron lantern on a stepped limestone pedestal at the foot of
  // each main ramp. Taper its shaft between the turned collars.
  m.box(x,y+.071,z,.472,.157,.475,pale,CUT_STONE);
  m.cyl(x,y+.341,z,.183,.407,patina,8,.096,BRONZE);
  m.cyl(x,y+1.011,z,.071,.983,patina,8,.042,BRONZE,false);
  for(const [h,r] of [[.198,.218],[.497,.118],[.612,.093],[1.216,.082],[1.452,.136]]){
    m.cyl(x,y+h,z,r,.071,patina,8,r*.869,BRONZE)
  }
  m.cyl(x,y+1.551,z,.09,.152,patina,6,.202,BRONZE);
  m.cyl(x,y+1.871,z,.173,.488,0xdcd7bd,6,.204,MILK_GLASS,false);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,c=Math.cos(a),s=Math.sin(a);
    m.tube([x+c*.172,y+1.602,z+s*.172],[x+c*.213,y+2.132,z+s*.213],
      .016,.019,patina,4,BRONZE)
  }
  m.cyl(x,y+2.134,z,.239,.065,patina,6,.206,BRONZE);
  m.cyl(x,y+2.234,z,.216,.158,patina,6,.046,BRONZE,false);
  m.cyl(x,y+2.356,z,.056,.101,patina,6,.017,BRONZE)
}

function memorial(m){
  const x=axis,w=15.848,h=7.132-m.y,v=9.528;
  const z=v+.347;
  m.box(x,h-1.693,v,w,3.246,.694,base,PAVING,1.771);
  m.box(x,h-.046,v,w+.173,.132,.794,pale,CUT_STONE);
  if(m.buildingLod)return;
  m.box(x,h-.158,v,w+.059,.097,.739,stone,CUT_STONE);
  m.panel(x,h-.214,z+.022,w,.021,0x8e806c);
  // Stagger joints under the continuous dedication. Roughly cut block
  // faces catch damp at their lower edge, visible from the sidewalk.
  let high=h-.227;
  for(const [j,d] of [.538,.466,.367].entries()){
    const low=high-d;
    let l=x-w/2;
    for(let i=0;l<x+w/2-.002;i++){
      let r=l+(1.371+.274*Math.sin(i*134.49+j*13.91))*(i||j===1?1:.62);
      if(r>x+w/2-.548)r=x+w/2;
      const color=shade(stone,.921+.075*Math.cos(i*26.62+j*352.1));
      m.panel((l+r)*.5,(high+low)*.5,z+.012,r-l-.007,d-.009,color,CUT_STONE);
      l=r
    }
    high=low
  }
  const text="ERECTED AND DEDICATED TO THE MEMORY OF THE MEN AND WOMEN OF THE UNIVERSITY OF WISCONSIN WHO SERVED IN OUR COUNTRY'S WARS";
  inscription(m,text,x,h-.478,z+.026,15.028,.143,0x847560);
  m.box(x,h-1.588,z+.038,w+.133,.106,.242,worn,CUT_STONE);
  // The planting bed is lower than the carved panels. Leave enough
  // clearance to read the lettering even from the opposite sidewalk.
  m.box(x,-.914,10.613,18.942,1.391,1.422,0x65533a,6,1.376);
  m.box(x,-.943,11.225,19.021,1.453,.214,base,PAVING,1.271);
  m.box(x,-.241,11.216,19.067,.111,.248,worn,CUT_STONE);
  for(let i=0;i<53;i++){
    const u=x+.347*(i-26),size=1.03+.226*Math.sin(i*137.1);
    const tile=i%3===1?42:i%8===0?43:41;
    for(let t=0;t<3;t++){
      const a=i*.773+t*Math.PI/3,c=Math.cos(a)*.579*size,d=Math.sin(a)*.382*size;
      const z=10.651+.266*Math.sin(i*86.21),h=-.294+size*(Math.abs(i-26)>23?1.773:.851);
      const co=tile===42?[1.236,.427,.557]:tile===41?[.987,.938,.779]:[1.143,.714,.589];
      m.quad([u-c,-.317,z-d],[u+c,-.317,z+d],[u+c,h,z+d],[u-c,h,z-d],co,tile,1,1,0,0,[0,.61,.77])
    }
  }
}

export function approach(m,w){
  const local=()=>m.at(unionBase.x,unionBase.y,unionBase.z,unionBase.a);
  const cross=(s,z)=>{
    local();
    m.at(...m.point(axis,0,z),unionBase.a-s*Math.PI*.5)
  };
  const x=axis;
  local();
  flight(m,x,15.824,main,stone);
  for(const u of [x-7.608,x,x+7.608])rail(m,u,main,alloy,true);
  // All approaches meet this flat, sheltered strip. Keep the landing
  // open between the main banisters and the two stairways up from Langdon.
  const front=porch.wall-.181;
  slab(m,x,west.across.start*2,main.end,front,main.bottom,stone);
  for(const s of [-1,1]){
    local();
    const {across,down}=s<0?west:east;
    const edge=porch.edge,span=edge-across.end,u=x+s*(across.end+span*.5);
    cheek(m,x+s*8.049,.414,-.204,porch.rear,main.top+.644,main.bottom+.719);
    if(!m.buildingLod)standard(m,x+s*8.048,5.178);
    slab(m,u,span,porch.rear,down.start,across.bottom,stone);
    if(s<0){
      // The gap in the west parapet links to the walk beside the Theater.
      m.at(...m.point(x-(12.285+edge)*.5,0,porch.rear),unionBase.a+Math.PI);
      joinWalk(m,w,0,edge-12.285,{end:0,bottom:down.top},stone);
      local()
    }
    flight(m,u,span,down,stone);
    joinWalk(m,w,u,span,down,stone);
    rail(m,x+s*14.269,down,alloy);
    rail(m,x+s*10.565,down,alloy);
    for(const j of [10.132,14.823]){
      cheek(m,x+s*j,.421,down.start-.045,down.end+.337,
        down.top+.731,down.bottom+.578,true)
    }
    cheek(m,x+s*14.824,.421,5.064,down.start,down.top+.731,down.top+.731);
    cheek(m,x+s*10.132,.421,front,down.start,down.top+.731,down.top+.731);
    cross(s,(front+porch.rear)*.5);
    flight(m,0,front-porch.rear,across,stone);
    // The two rear walls are different lengths. The west opening gives
    // a clear approach from the side without climbing the street stair.
    cross(s,5.259);
    cheek(m,0,.438,across.start,across.end,main.bottom+.719,across.bottom+.731);
    cheek(m,0,.438,across.end,s<0?12.285:14.824,down.top+.731,down.top+.731);
    cross(s,9.523);
    cheek(m,0,.685,across.start,across.end,7.132,across.bottom+.731,true)
  }
  local();
  memorial(m)
}

// The two directions of each groin vault meet at a diagonal springing
// from the front column or rear pier. The open cross-aisle carries the
// painted plaster through from one entrance to the next. Share the
// curved strips' vertices, including the UVs of the painted ornament.
export function vault(m,x,y,z,pitch,bay){
  const front=z-.344,back=-5.298,middle=(front+back)*.5;
  const r=pitch*.5-.221,d=(front-back)*.5,count=8;
  const plaster=rgb(0x716c49),gilt=rgb(0xf0dfaf);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const vertex=(a,b,h)=>[x+sx*a,y+h,middle+sz*b];
    for(const cross of [false,true]){
      const span=cross?r:d;
      const positive=(sx===sz)!==cross;
      for(const painted of [false,true]){
        const R=painted?r-.014:r,D=painted?d-.016:d;
        for(let i=0;i<=count;i++){
          const theta=i*Math.PI/(2*count),s=Math.sin(theta),c=Math.cos(theta);
          const h=R*c,normal=cross?[0,-c*d,-sz*s*r]:[-sx*s,-c,0];
          const len=Math.hypot(...normal);
          const n=normal.map(v=>v/len);
          const point=(end)=>{
            const p=cross?vertex(R*end,D*s,h):vertex(R*s,D*end,h);
            m.v(p,n,painted?gilt:plaster,.5+sx*sz*(1-end)*span*.683,
              .511+theta*.936,painted?SCROLL:CUT_STONE)
          };
          const j=m.tile.length;
          point(s);
          if(i<count)point(1);
          if(i>0){
            const put=(a,b,c)=>positive?m.idx.push(a,b,c):m.idx.push(c,b,a);
            put(j-2,j,j-1);
            if(i<count)put(j,j+1,j-1)
          }
        }
      }
    }
    // Fine pale ribs follow the diagonals where the scroll panels meet.
    const corner=(i,k)=>{
      const theta=i*Math.PI/(2*count),s=Math.sin(theta);
      const extra=Math.min(.047,(1-s)*.573);
      return vertex((r-.023)*s+(k?extra:0),(d-.028)*s+(k?0:extra),(r-.022)*Math.cos(theta))
    };
    for(let i=0;i<count;i++){
      const side=sx===sz?0:1;
      const p=corner(i,side),q=corner(i,1-side),t=corner(i+1,1-side);
      if(i<count-1)m.quad(p,q,t,corner(i+1,side),pale,CUT_STONE);
      else m.tri(p,q,t,pale,CUT_STONE)
    }
  }
  // Arched reveals rising between adjoining bays. The pilasters line up
  // with the front columns and carry the same impost moulding.
  for(const s of [-1,1]){
    if(s<0&&bay!==-2)continue;
    const u=x+s*pitch*.5;
    const left=u-.221,right=u+.221;
    const point=(i,offset)=>{
      const a=i*Math.PI/(2*count);
      return [offset,y+r*Math.sin(a),middle+d*Math.cos(a)]
    };
    for(let i=0;i<2*count;i++){
      m.quad(point(i,left),point(i+1,left),point(i+1,right),point(i,right),0xb09d7f,CUT_STONE);
      for(const t of [left+.028,right-.028]){
        const p=(i,sign)=>{
          const a=i*Math.PI/(2*count);
          return [t+.024*sign,y+(r-.021)*Math.sin(a),middle+(d-.023)*Math.cos(a)]
        };
        m.quad(p(i,-1),p(i+1,-1),p(i+1,1),p(i,1),base,CUT_STONE)
      }
    }
    m.box(u,y-.114,-5.017,.494,.126,.479,stone,CUT_STONE);
    m.box(u,y-.226,-5.017,.426,.087,.453,base,CUT_STONE);
    m.box(u,3.289,-5.039,.392,.273,.388,base,CUT_STONE)
  }
}
