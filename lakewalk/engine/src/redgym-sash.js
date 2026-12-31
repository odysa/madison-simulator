import {pi,C,M,signs,shade,ring,archField,fan,hinge,nail} from './redgym-kit.js';
import {art,exitSign} from './redgym-print.js';

// Arched openings in the mass of masonry. The glass sits behind the actual
// extrados, jamb and sill so direct light is cut by the thickness of the wall.
export function windows(m,a,b,top,openings,c=C.lime,f=M.wash,base=0){
  let l=a;
  for(const [x,y,w,h,d=.518,side=0] of openings){
    const left=x-w*.5,right=x+w*.5;
    if(left>l)m.face((l+left)*.5,(base+top)*.5,0,left-l,top-base,c,f);
    if(y>base)m.face(x,(base+y)*.5,0,w,y-base,c,f);
    sash(m,x,y,w,h,d,top,side,c,f);
    l=right
  }
  if(l<b)m.face((l+b)*.5,(base+top)*.5,0,b-l,top-base,c,f)
}

function sash(m,x,y,w,h,d,top,side,c,f){
  const r=w*.5,s=y+h,n=w>1.5?16:10;
  const trim=w>1.44?.073:.042,edge=w>1.44?.098:.059;
  const brown=side===2?0x75402c:0x5b3a31;
  const reveal=shade(c,.971),depth=-d,back=depth+.019;
  archField(m,x,s,0,r,top,c,f,n);
  ring(m,x,s,.007,r,edge,d+.007,reveal,f,n);
  for(const j of signs){
    const u=x+r*j;
    const corners=[[u,y,0],[u,y,depth],[u,s,depth],[u,s,0]];
    if(j>0)corners.reverse();
    m.quad(...corners,reveal,f);
    m.box(u-j*trim*.5,(y+s)*.5,back+.025,trim,h+.033,.139,brown,M.oakY,2);
  }
  m.box(x,y-.062,-d*.50+.041,w+.133,.124,d+.102,C.sill,M.sill,2);
  m.box(x,y-.031,.086,w+.184,.071,.057,shade(C.sill,1.1),M.sill,2);
  m.face(x,(y+s)*.5,depth,w,h,0xe7eff5,M.window);
  fan(m,x,s,depth,r,0xe7eff5,M.window,n);
  ring(m,x,s,back+.085,r-trim,trim,.105,brown,M.oak,n);
  m.box(x,s,back+.047,w,trim*1.72,.167,brown,M.oak,2);
  m.box(x,y+.042,back+.035,w,.081,.135,brown,M.oak,2);
  const leaves=w>1.44?2:1;
  const span=(w-2*trim)/leaves;
  const rows=w>1.44?4:2;
  if(leaves===2){
    const post=w>2.42?.221:.108;
    m.box(x,y+h*.5,back+.042,post,h,.161,brown,M.oakY,2);
    if(w>2.42){
      for(const side of signs)m.box(x+side*.119,y+h*.5,back+.114,.027,h,.046,0x705047,M.oakY,2);
      m.box(x,y+h*.5,back+.128,.046,h,.045,0x55382e,M.oakY,2)
    }
  }
  // Divided-light sash. The broad central muntin of the fanlight lines
  // up with the meeting stile. A slimmer bar spans its springing line.
  for(let j=0;j<leaves;j++){
    const u=x+(j-(leaves-1)*.5)*span;
    if(w>1.44){
      // In the paired lights above the MSC cabinet each half sash
      // has one narrow divider and four ranks of glass below the head.
      if(w>2.42)m.box(u+(j?.039:-.039),y+h*.5,back+.008,.021,h,.049,0x705042,M.oakY,2);
      else for(const sign of signs){
        m.box(u+sign*span/6,y+h*.5,back+.005,.024,h,.047,0x705042,M.oakY,2);
      }
      const v=u-x;
      const p=Math.sqrt(r*r-v*v);
      m.box(u,s+p*.5,back+.005,.026,p,.047,brown,M.oakY,2)
    }
    for(let i=1;i<rows;i++){
      const heavy=i===rows/2;
      m.box(u,y+h*i/rows,back+(heavy?.027:.006),span,heavy?.047:.024,heavy?.092:.038,brown,M.oak,2)
    }
  }
  m.box(x,s+r*.5,back+.021,w>1?.048:.027,r,.067,brown,M.oakY,2);
  if(w>1.44)m.box(x,s+r*.47,back+.004,r*1.756,.025,.044,brown,M.oak,2);
  if(!side)return;
  // The surviving roller blinds stop short of the sill. The cords and
  // rolled edge make the lowered ones distinct from tinted glass.
  const k=side===2?.84:side===3?.19:.132;
  const width=w-trim*1.24;
  m.box(x,s-.009,back+.136,width,.141,.149,0x523f32,M.paint,2);
  m.box(x,s-.035-h*k*.5,back+.113,width-.033,h*k,.023,0x8e7463,M.fabric,2);
  m.box(x,s-.042-h*k,back+.12,width-.016,.03,.036,0x674838,M.paint,2);
  m.box(x+w*.5-.13,s-h*.502,back+.154,.012,h*.916,.015,0xb2947b,M.paint,2)
}

// 4.63 m portal in the 1894 headhouse. The exterior's open upper fan
// wraps around the two curved oak leaves. Add the brass push bars and a
// second, clear inner leaf at either side of the public opening.
export function entrance(m){
  const r=2.314,h=2.174,u=r*.596,z=.676;
  archField(m,0,h,z+.556,r,4.596,C.lime,M.wash,32);
  ring(m,0,h,z+.558,r,.132,.58,C.brick,M.bond,32);
  for(const s of signs){
    const x=s*r;
    m.box(x+s*.081,h*.5,z+.25,.171,h,.611,C.brick,M.wash,3)
  }
  fan(m,0,h,z,r,0xedeeee,M.window,32);
  fan(m,0,h,z+.017,u,0x9d5934,M.oakY,32);
  m.face(0,h*.5,z+.017,2*r,h,0xa26438,M.oakY);
  m.face(0,h*.5,z+.036,2*u-.15,h-.063,0x9e602f,M.oakY);
  for(const [a,b,w]of [[u-.111,.115,.141],[u+.004,.043,.159],[u+.043,.065,.136],[r-.198,.108,.139],[r-.097,.1,.199]]){
    ring(m,0,h,z+w,a,b,.163,a>u?C.panel:C.oak,M.oak,30,0,pi,true)
  }
  for(const s of signs){
    for(const x of [u,r-.078])m.box(s*x,h*.5,z+.114,.139,h+.057,.171,C.rail,M.oakY,2);
    m.box((r+u)*.5*s,h,z+.112,r-u,.128,.169,C.oak,M.oak,2);
    m.box(s*(r+u)*.5,h*.5,z+.067,r-u-.123,h-.109,.077,C.panel,M.oakY,2);
    const a=pi*.5+s*.469;
    m.rod([Math.cos(a)*u,h+Math.sin(a)*u,z+.086],[Math.cos(a)*r,h+Math.sin(a)*r,z+.086],.059,C.rail,M.oak,7);
    for(const j of [.151,1.342,h-.108]){
      m.box(s*u*.5,j,z+.089,u-.059,.156,.117,C.oak,M.oak,2);
      for(let i=0;i<5;i++)nail(m,s*(.171+i*.255),j,z+.146,.012,C.iron,M.iron)
    }
    for(let i=1;i<=7;i++){
      const a=s*u*i/8,hh=h+Math.sqrt(u*u-a*a);
      m.face(a,hh*.5,z+.038,.0075,hh,C.rail,M.oakY)
    }
    m.box(s*u*.5,.127,z+.132,u-.09,.227,.034,0x995f35,M.oak,2);
    m.box(s*.094,h*.5,z+.097,.119,h,.123,C.rail,M.oakY,2);
    for(const y of [.22,1.236,2.071])hinge(m,s*(u-.089),y,z+.179);
    // The historic outer leaves are shut as in the outdoor mesh. Behind
    // them the inner glass pair has its own transom, kick and push rail.
    const d=z+.445;
    m.pane(s*.66,1.077,d,1.294,2.084,0xb9bbb4);
    m.box(s*.652,.064,d,1.297,.128,.057,0xa57346,M.brass);
    m.box(s*.66,2.136,d,1.31,.078,.068,C.bronze,M.brass);
    m.box(s*.012,1.092,d,.016,2.11,.022,C.bronze,M.brass,32);
    m.box(s*1.291,1.091,d,.039,2.103,.042,C.bronze,M.brass,32);
    for(const x of [.178,1.124]){
      m.box(s*x,.961,d+.037,.044,.059,.084,C.bronze,M.brass);
      m.rod([s*x,.967,d+.076],[s*x,1.163,d+.076],.018,C.brass,M.brass,8,true)
    }
    m.rod([s*.162,.973,d+.076],[s*1.14,.973,d+.076],.022,C.brass,M.brass,10,true);
    m.box(s*.178,1.357,d,.084,.236,.024,C.bronze,M.brass);
    art(m,'push',s*.178,1.357,d+.014,.073,.228);
    // Side transoms of the secondary glass vestibule.
    m.pane(s*1.79,1.06,z+.45,.84,2.12,0x8ca29b);
    m.box(s*1.325,1.09,z+.43,.048,2.18,.067,C.bronze,M.brass,2);
    m.box(s*2.215,1.09,z+.43,.048,2.18,.067,C.bronze,M.brass,2);
    m.box(s*1.77,.021,z+.43,.9,.041,.067,C.bronze,M.brass,2);
    m.box(s*1.77,2.142,z+.43,.9,.089,.067,C.bronze,M.brass,2)
  }
  m.box(0,(h+u)*.5,z+.104,.071,h+u,.144,C.rail,M.oakY,2);
  m.box(0,.012,z+.286,2*r,.026,.563,C.brass,M.brass,34);
  m.flat(0,.009,z+1.269,3.59,1.731,0x46413b,M.mat);
  for(const s of signs)m.box(s*1.793,.008,z+1.269,.019,.016,1.741,C.nickel,M.nickel,32);
  m.box(0,.008,z+2.132,3.601,.016,.022,C.nickel,M.nickel,32);
  m.box(0,2.18,z+.443,4.537,.095,.106,C.bronze,M.brass);
  exitSign(m,0,h+.051,z+.518,.068)
}
