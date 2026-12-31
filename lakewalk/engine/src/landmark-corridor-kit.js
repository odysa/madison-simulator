// Local façade coordinates run left-to-right as seen from the street.
// Face numbers are the end vertices of the surveyed perimeter, clockwise.
import {shade} from './mesh.js';
import {capitals,ENAMEL,BRONZE,IRON_SASH,GLASS,CUT_STONE,GRANITE} from './landmark-surfaces.js';

export function facade(m,b,w,index,ring=0){
  const p=b[6][ring],i=2*index,j=i?i-2:p.length-2;
  const x=p[i],z=p[i+1],dx=p[j]-x,dz=p[j+1]-z;
  m.at(x,b[3],z,Math.atan2(dz,dx));
  const len=Math.hypot(dx,dz);
  const level=(u,z=.231)=>{
    const [X,,Z]=m.point(u,0,z);
    return w.floor(X,Z)-b[3]
  };
  const foot=Math.min(level(0),level(len),level(len/2),0)-.92;
  return {len,level,foot}
}
export function face(m,l,r,y,h,tint,tile=0,d=0,repeat=3.25){
  if(r-l<.004||h-y<.004)return;
  m.quad([l,y,d],[r,y,d],[r,h,d],[l,h,d],tint,tile,(r-l)/repeat,(h-y)/repeat,l/repeat,y/repeat)
}
// Slab top or soffit, with its front edge at d. No hidden back faces.
export function shelf(m,l,r,y,back,d,tint,up=true,tile=0){
  const z=up?d:back,D=up?back:d;
  m.quad([l,y,z],[r,y,z],[r,y,D],[l,y,D],tint,tile,(r-l)/2,Math.abs(d-back)/2)
}
function end(m,x,y,h,front,back,tint,tile){
  m.quad([x,y,front],[x,y,back],[x,h,back],[x,h,front],tint,tile,Math.abs(front-back)/3,(h-y)/3,0,y/3)
}
export function blade(m,x,width,y,h,d,tint,tile=CUT_STONE,back=0){
  const l=x-width/2,r=x+width/2;
  face(m,l,r,y,h,tint,tile,d);
  if(m.buildingLod||d<=back)return;
  const occluded=shade(tint,.811);
  end(m,l,y,h,back,d,occluded,tile);
  end(m,r,y,h,d,back,occluded,tile)
}
export function belt(m,l,r,y,h,d,tint,tile=CUT_STONE,back=0){
  face(m,l,r,y,h,tint,tile,d);
  if(m.buildingLod||d<=back)return;
  shelf(m,l,r,y,back,d,shade(tint,.725),false,tile);
  shelf(m,l,r,h,back,d,shade(tint,1.05),true,tile)
}
// The floor of a window reveal comes all the way forward to the drip line.
// Its four edges are common to the adjoining masonry and the glass.
export function recess(m,l,r,y,h,depth,tint,tile=CUT_STONE,d=0){
  if(m.buildingLod||depth<.001)return;
  const occluded=shade(tint,.704);
  end(m,l,y,h,d,d-depth,occluded,tile);
  end(m,r,y,h,d-depth,d,occluded,tile);
  shelf(m,l,r,h,d-depth,d,shade(tint,.568),false,tile);
  shelf(m,l,r,y,d-depth,d,shade(tint,.89),true,tile)
}
export function glazing(m,l,r,y,h,z,cols,rows,glass=0xd6dde3,sash=IRON_SASH){
  if(h-y<.002||r-l<.002)return;
  m.panel((l+r)/2,(y+h)/2,z,r-l,h-y,glass,sash,cols,rows)
}
export function aperture(m,l,r,y,h,depth,cols,rows,glass,trim,sash=IRON_SASH,d=0){
  const a=m.buildingLod?0:depth;
  recess(m,l,r,y,h,a,trim,CUT_STONE,d);
  glazing(m,l,r,y,h,d-a,cols,rows,glass,sash);
  if(m.buildingLod||a<=.05)return;
  face(m,l,r,y-.088,y+.003,trim,ENAMEL,d+.04);
  shelf(m,l,r,y+.004,d,d+.04,trim);
  face(m,l,r,h-.087,h,0x272826,0,d-.018)
}

// Modern glazed entrance, behind the edge of the building footprint.
// Horizontal panic bars, low kick plates, dark gasket and vertical pulls.
export function doors(m,c,y,d,pairs=1,metal=0x3e3833,glass=0xf5f6ed){
  const a=1.924,l=c-a*pairs/2,r=c+a*pairs/2,h=2.33;
  if(m.buildingLod){
    glazing(m,l,r,y,y+h,d+.068,pairs*2,1,0x817c6c);
    return
  }
  m.panel(c,y+h*.5,d+.012,r-l+.152,h+.103,0x241f1a);
  face(m,l-.041,r+.041,y-.02,y+h+.036,metal,ENAMEL,d+.045);
  const side=shade(metal,1.2),nickel=0xb3ad9a;
  for(let i=0;i<2*pairs;i++){
    const x=l+(i+.5)*a*.5,f=i%2?-1:1,u=x+f*.352;
    m.panel(x,y+1.23,d+.056,.782,1.914,0x1b1916);
    m.panel(x,y+1.23,d+.067,.751,1.88,glass,GLASS);
    m.panel(x,y+.13,d+.06,.886,.165,shade(nickel,.717),ENAMEL);
    // One gasket per pair. Both leaves used to project overlapping strips
    // 2 mm off the enamel. Keep the same 22 mm union, centered on the joint.
    if(!(i%2))m.panel(x+a*.25,y+1.16,d+.053,.022,2.32,0x141412);
    m.panel(x,y+.989,d+.076,.772,.085,side,ENAMEL);
    m.panel(x,y+1.57,d+.077,.196,.085,0xdeceb0,ENAMEL);
    m.panel(x,y+1.57,d+.08,.165,.021,0x636052);
    m.box(u,y+1.1,d+.167,.034,.655,.042,nickel,ENAMEL);
    for(const t of [.81,1.398]){
      const X=u+.016;
      m.quad([X,y+t-.015,d+.162],[X,y+t-.015,d+.049],
        [X,y+t+.015,d+.049],[X,y+t+.015,d+.162],nickel,ENAMEL)
    }
  }
  for(const x of [l,r])blade(m,x,.095,y,y+h+.089,d+.118,side,ENAMEL,d);
  belt(m,l-.052,r+.052,y+h-.018,y+h+.108,d+.119,side,ENAMEL,d);
  belt(m,l-.107,r+.107,y-.043,y+.037,d+.214,nickel,ENAMEL,d)
}
export function canopy(m,l,r,y,d,front,color,trim=0x312d28,height=.271){
  const x=(l+r)/2,w=r-l,z=(d+front)/2;
  if(m.buildingLod===2)return;
  // Embed the concealed back cap in the wall, clear of the glazing.
  m.box(x,y,z-.012,w,height,front-d+.024,color,ENAMEL);
  if(m.buildingLod)return;
  belt(m,l-.035,r+.035,y+height*.5-.025,y+height*.5+.065,front+.063,trim,ENAMEL,front-.123);
  m.panel(x,y-height*.5+.03,front+.013,w,.055,shade(trim,.622));
  const count=Math.max(2,Math.round(w/2.54));
  for(let i=0;i<count;i++){
    const u=l+w*(i+.5)/count;
    m.quad([u-.145,y-height*.5-.009,z-.073],[u+.145,y-height*.5-.009,z-.073],
      [u+.145,y-height*.5-.009,z+.073],[u-.145,y-height*.5-.009,z+.073],0xfceab8,-7)
  }
}
export function sign(m,name,x,y,d,width,co=0x36342f,letters=0xf4eddc,height=.293){
  if(m.buildingLod)return;
  m.box(x,y,d+.042,width,height+.293,.091,co,ENAMEL);
  capitals(m,name,x,y,d+.102,width-.289,height,letters)
}
export function crest(m,x,y,d,r){
  // Bevelled bronze surround with a red enamel centre.
  const outline=[[0,.881],[-.561,.83],[-.873,.589],[-.853,.069],
    [-.702,-.398],[-.485,-.728],[0,-1],[.485,-.728],[.702,-.398],
    [.853,.069],[.873,.589],[.561,.83]];
  for(let i=0;i<outline.length;i++){
    const A=outline[i],B=outline[(i+1)%outline.length];
    const p=([u,v],s,z)=>[x+u*s*r,y+v*s*r,d+z];
    for(const [a,b,c,e,tint] of [[1.084,1.041,-.262,.09,0x926130],
      [1.041,.978,.09,.16,0xe6c787],[.978,.887,.16,.11,0xa37c4a],[.887,.811,.11,.133,0xd9b97d]]){
      m.quad(p(A,a,c),p(B,a,c),p(B,b,e),p(A,b,e),tint,BRONZE)
    }
    m.tri([x,y,d+.16],p(A,.811,.133),p(B,.811,.133),0xb1192b,ENAMEL)
  }
  capitals(m,'W',x,y+.071*r,d+.175,r*1.153,r*.948,0xfff5dc);
  if(m.buildingLod)return;
  m.oval(x,y+r*.983,d+.119,r*.264,r*.207,r*.097,0xc69f66,7,3,BRONZE);
  for(const s of [-1,1])m.tube([x,y+r*.996,d+.152],[x+s*r*.512,y+r*.898,d+.075],.111,.036,0xcfa564,5,BRONZE)
}
export function graniteBase(m,l,r,foot,h){
  face(m,l,r,foot,h,0x8f8272,GRANITE);
  if(!m.buildingLod)belt(m,l,r,h-.122,h,.065,0xa69e8d,GRANITE)
}

// Stone door saddles slope back into the existing paving. Follow the
// surveyed grade at each joint and stop at the edge of the adjacent walk.
export function threshold(m,level,l,r,inner,outer,y){
  if(m.buildingLod)return;
  const count=Math.ceil((r-l)/1.093),rows=Math.ceil(outer/1.273);
  for(let i=0;i<count;i++)for(let j=-1;j<rows;j++){
    const L=l+(r-l)*i/count,R=l+(r-l)*(i+1)/count;
    const back=j===-1?inner:outer*j/rows,d=outer*(j+1)/rows;
    const pt=(x,z)=>[x,z<0?Math.max(y+.036,level(x,z)+.039):level(x,z)+.042,z];
    const A=pt(L,d),B=pt(R,d);
    m.quad(A,B,pt(R,back),pt(L,back),i%3===1?0xb9ae9f:0xb6ae9d,10,1,1);
    if(j+1===rows)m.quad([L,A[1]-.109,d],[R,B[1]-.109,d],B,A,0x8e8679)
  }
}
