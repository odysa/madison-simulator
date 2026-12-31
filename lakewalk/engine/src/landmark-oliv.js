// ōLiv Madison, 339 W Gorham. The Broom and Johnson wings rise above a
// shallow row of stores, with the lower terrace stepping toward State.
// https://www.jacobsoncre.com/s/JCRE-Flyer-oLiv-GorhamSt-0925.pdf pp. 1, 3
// https://www.antunovich.com/oliv-madison
// https://www.harmonichg.com/madison/
import {facade,face,glazing,belt,blade,doors,shelf,recess} from './landmark-corridor-kit.js';
import {entrance,railing} from './street-kit.js';
import {capitals,STREET_BRICK,PANELS,ENAMEL,IRON_SASH,OAK,CUT_STONE,
  LOUVRES,MILK_GLASS,FAR_BRICK} from './landmark-surfaces.js';

const clay=0xa66049,coal=0x454140,metal=0x313338,brass=0xb69665,cream=0xede5d3;
const deck=8.12,base=5.08,terrace=14.33;
const stuffed='STUFFED OLIVE',coffee='NEW HERE COFFEE',tap='DOUBLE TAP';
const shopInk={[stuffed]:0xf4efd5,ROXXY:0xff5147,[tap]:0xffb943,'GM BANH MI':0xf4cc58};

// Small folded steel blade signs are double-sided for both approaches.
function bladeSign(m,x,y,name){
  const {cos,sin}=m,angle=Math.atan2(sin,cos),pivot=m.point(x,y,.755);
  const origin=[m.x,m.y,m.z,angle];
  const olive=name===stuffed;
  m.box(x,y,.755,.179,2.89,1.01,metal,ENAMEL);
  for(const v of [y-.86,y+.86])m.box(x,v,.145,.12,.103,.35,metal,ENAMEL);
  for(const side of [-1,1]){
    m.at(...pivot,angle+side*Math.PI/2);
    m.panel(0,0,.095,.915,2.778,olive?0x242621:0x25232d);
    if(olive){
      m.oval(0,.873,.112,.282,.255,.019,0x8fac41,14,5);
      m.oval(.07,.932,.135,.109,.095,.017,0xcf4736,10,4);
      m.tube([-.31,.62,.157],[.347,1.211,.157],.015,.015,cream,4);
      capitals(m,'STUFFED',0,.365,.122,.788,.13,cream)
    }
    const word=olive?'OLIVE':'ROXXY';
    for(let i=0;i<5;i++)capitals(m,word[i],0,.037-i*.303,.117,.264,.245,shopInk[name]);
    if(!olive)for(let i=0;i<3;i++)m.panel(0,.68+i*.132,.124,.72-i*.136,.045,0xdc3d46);
  }
  m.at(...origin)
}

// Macron and circular O on the projecting entrance cap.
function lobby(m,x,y){
  const d=1.24;
  m.box(x,y,d/2,5.45,.94,d,0x343432,ENAMEL);
  if(m.buildingLod===2)return;
  const p=(i,r)=>[x-.54+Math.cos(Math.PI*i/12)*r,y-.044+Math.sin(Math.PI*i/12)*r,d+.015];
  for(let i=0;i<24;i++)m.quad(p(i,.224),p(i,.3),p(i+1,.3),p(i+1,.224),cream,MILK_GLASS);
  m.panel(x-.54,y+.335,d+.016,.572,.058,cream,MILK_GLASS);
  capitals(m,'LIV',x+.368,y-.016,d+.025,1.071,.547,cream);
  if(m.buildingLod)return;
  shelf(m,x-2.71,x+2.71,y-.479,0,d,0x9d764e,false,OAK);
  for(let i=-2;i<=2;i++)m.cyl(x+i,y-.487,.788,.083,.021,0xffecd3,8,.083,MILK_GLASS)
}

// Door offsets follow the entrance nodes on each surveyed segment.
// Two of the portals on State share a vestibule at the change of bearing.
function shop(m,l,r,u,name,level,foot){
  const lod=m.buildingLod,near=!lod,entry=u!=null;
  const centre=(l+r)/2,g=level(entry?u:centre),back=near?-.33:0;
  const L=l+.287,R=r-.287,head=base-.88,sill=g+.177;
  const tint=name===coffee?brass:metal;
  for(const [a,b] of [[l,L],[R,r]])face(m,a,b,foot,base,clay,STREET_BRICK);
  face(m,L,R,head,base,metal,ENAMEL);
  face(m,L,R,foot,sill,0x645a51,CUT_STONE,back-.035);
  if(near){
    recess(m,L,R,foot,head,-back,metal,ENAMEL);
    shelf(m,L,R,g+.018,back,.04,0xb5aa9c,true,CUT_STONE)
  }
  function pane(a,b){
    if(b<=a)return;
    const n=Math.max(1,Math.round((b-a)/1.54));
    glazing(m,a,b,sill,head,back,n,1,0xc9dcea);
    if(near){
      belt(m,a,b,g+2.43,g+2.505,back+.048,tint,ENAMEL,back);
      belt(m,a,b,sill-.088,sill+.036,back+.048,tint,ENAMEL,back);
      for(let j=1;j<n;j++)blade(m,a+(b-a)*j/n,.051,sill,head,back+.07,tint,ENAMEL,back)
      // Hint at dining counters and the coffee bar behind the tall panes.
      if(n>=2&&[coffee,stuffed,'ROXXY','OLIV','GM BANH MI'].includes(name)){
        m.box((a+b)/2,g+.914,-.225,b-a-.094,.079,.173,0x906946,OAK);
        for(let j=0;j<n;j+=2){
          const x=a+(j+.5)*(b-a)/n;
          m.panel(x,g+2.276,-.226,.017,.46,metal);
          m.cyl(x,g+2.025,-.226,.136,.108,brass,8,.053,ENAMEL);
          m.cyl(x,g+1.963,-.226,.091,.022,0xffce8f,8,.091,MILK_GLASS);
          m.panel(x,g+1.106,-.129,.184,.271,0xcbb993);
          for(let k=0;k<4;k++)m.panel(x,g+1.15-k*.032,-.122,.127,.009,metal)
        }
      }
    }
  }
  if(entry){
    entrance(m,name,u,g,0);
    const a=u-.989,b=u+.989;
    pane(L,a);pane(b,R);
    face(m,a,b,g,head,metal,ENAMEL,back-.024);
    glazing(m,a,b,g+2.435,head,back,2,1);
    doors(m,u,g,back,1,tint);
    if(near){
      m.panel(u+.492,g+1.555,back+.096,.244,.308,0xd8d7c7);
      for(let k=0;k<5;k++)m.panel(u+.492,g+1.636-k*.039,back+.105,.19,.012,metal)
    }
  }else pane(L,R);
  if(name==='OLIV'){lobby(m,u,head+.397);return}
  if(lod===2||!name)return;
  const ink=shopInk[name]??cream;
  const text=name===coffee?'NEW HERE':name;
  m.box(centre,head+.414,.078,R-L,.853,.16,name==='GM BANH MI'?0x1e503c:0x282928,ENAMEL);
  capitals(m,text,centre,head+.428,.173,Math.min(R-L-.67,text.length*.362),.409,ink);
  if(!near)return;
  // Recessed lighting beneath a narrow folded lip over the doors.
  m.box(centre,head-.035,.201,R-L,.089,.47,metal,ENAMEL);
  for(const x of [u-.728,u+.728])shelf(m,x-.21,x+.21,head-.082,.2,.33,0xffe8bd,false,MILK_GLASS);
  if(name===stuffed||name==='ROXXY')bladeSign(m,R-.141,head+.664,name);
  if(name===coffee||name===tap){
    const x=R-1.91;
    capitals(m,name===coffee?'COFFEE':'ARCADE',x,g+1.864,back+.086,1.653,.222,cream)
  }
}

function street(m,b,w,i){
  const {len,foot,level}=facade(m,b,w,i);
  const front=(l,r,u,name)=>shop(m,l,r,u,name,level,foot);
  switch(i){
    case 0: front(0,11.84,null,'');front(11.84,len,15.5,tap);break;
    case 38: front(0,len,4.712,stuffed);break;
    case 37:
      front(0,10.51,null,'');front(10.51,23.72,16.34,'ROXXY');front(23.72,len,null,'');break;
    case 35: {
      const u=len/2,g=level(u);
      face(m,0,len,foot,base,metal,ENAMEL);
      entrance(m,'',u,g,0);doors(m,u,g,0,1,metal);break
    }
    case 33: front(0,10.14,null,'');front(10.14,len,null,'');break;
    case 29: front(0,6.07,null,'');front(6.07,13.65,9.98,'OLIV');front(13.65,len,null,'');break;
    case 23: front(0,len,2.059,coffee);break;
    case 21: case 20: front(0,len,null,'');break;
    case 9:
      face(m,0,31,foot,base,coal,STREET_BRICK);
      for(const x of [17,24])face(m,x-2.85,x+2.85,level(x),base-.52,metal,LOUVRES,.025);
      front(31,45.6,40.05,'GM BANH MI');front(45.6,63.8,58.7,'');front(63.8,len,72.4,'');break;
    default: face(m,0,len,foot,base,i<20?coal:clay,STREET_BRICK)
  }
  const light=i===29||i===33;
  const tint=light?0xc4b18c:i<21&&i!==0?coal:clay;
  face(m,0,len,base,deck,tint,STREET_BRICK);
  if(len>3.35&&i!==1){
    const n=Math.max(1,Math.round(len/(light?3:3.84)));
    for(let j=0;j<n;j++){
      const x=len*(j+.5)/n,a=len/n*(light?.355:.299);
      glazing(m,x-a,x+a,base+.34,deck-.534,.06,2,1,0xc9d7df)
    }
  }
  if(m.buildingLod<2&&len>2.5){
    belt(m,0,len,base-.102,base+.045,.125,tint,STREET_BRICK);
    belt(m,0,len,deck-.164,deck,.189,light?cream:tint,CUT_STONE)
  }
}

// Dark metal spandrels tie windows into vertical stacks, alternating
// with narrow single lights and wider glazed doors onto balconies.
function elevation(m,len,bottom,top,floors,tint,balconies){
  const lod=m.buildingLod,n=Math.max(1,Math.round(len/3.53)),pitch=len/n,H=(top-bottom)/floors;
  if(len<2.34){face(m,0,len,bottom,top,tint,STREET_BRICK);return}
  if(lod===2){
    m.quad([0,bottom,0],[len,bottom,0],[len,top,0],[0,top,0],tint,FAR_BRICK,n,floors);
    return
  }
  face(m,0,len,bottom,top,tint,STREET_BRICK);
  for(let j=0;j<n;j++){
    const x=(j+.5)*pitch,porch=balconies&&j%5===2;
    const wide=porch||j%3===0,a=pitch*(wide?.364:.208);
    if(wide)face(m,x-a,x+a,bottom+.04,top-.397,metal,PANELS,.046);
    for(let k=0;k<floors;k++){
      const y=bottom+k*H,low=y+(porch?.125:.53),high=y+H-.472;
      const glass=(j+2*k)%5===1?0x96a5b4:0xc7d2dd;
      glazing(m,x-a,x+a,low,high,.085,wide?3:1,1,glass,IRON_SASH);
      if(porch){
        if(!lod)shelf(m,x-a-.17,x+a+.17,y+.014,0,1.21,0x77746e,false);
        face(m,x-a-.17,x+a+.17,y-.071,y+.057,metal,ENAMEL,1.21);
        railing(m,x-a-.146,x+a+.146,y+.053,1.179,0,'picket',metal)
      }
      if(!lod&&k===0)belt(m,x-a-.085,x+a+.085,low-.095,low,.182,metal,ENAMEL)
    }
    if(!lod){
      for(const s of [-1,1])blade(m,x+s*a,.089,bottom+.04,top-.39,.159,tint,STREET_BRICK)
    }
  }
  belt(m,0,len,top-.317,top+.032,.127,metal,ENAMEL)
}

function wing(m,ring,base,y,h,n,color,porches=[]){
  m.at().flat([ring],base+h,0x978f84,10,4.25);
  for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
    const x=ring[i],z=ring[i+1],dx=ring[j]-x,dz=ring[j+1]-z;
    m.at(x,base,z,Math.atan2(dz,dx));
    elevation(m,Math.hypot(dx,dz),y,h,n,color[i/2]??color.default,porches.includes(i/2))
  }
}

export function olive(m,b,w,lod){
  m.buildingLod=lod;
  const p=b[6][0],base=b[3],h=b[4];
  m.at().flat([p],base+deck,0x968979,10,4.25);
  for(let i=0;i<p.length/2;i++)street(m,b,w,i);
  // Local axes follow Gorham and Broom. The main mass turns the corner
  // toward Johnson, leaving the historic storefronts below a roof garden.
  const pt=(u,v)=>[617.2+.722*u+.692*v,314.6-.692*u+.722*v];
  const tower=[...p.slice(26,52),...pt(20.02,18.4),...pt(43,18.4),
    ...pt(43,55.8),...pt(77.8,55.8),...pt(77.8,42.4),...p.slice(6,26)];
  wing(m,tower,base,deck,h,8,{default:coal,3:clay,7:clay,14:clay,16:clay,21:clay,23:clay},[12,16,24]);
  const corner=[...p.slice(66),...p.slice(0,6),...pt(79,41.6),...pt(61.28,41.6)];
  wing(m,corner,base,deck,terrace,2,{default:clay});
  const upper=[...pt(63.65,4.1),...pt(88,4.1),...pt(103.9,20),...pt(82.9,41),
    ...pt(63.65,41)];
  wing(m,upper,base,terrace,23.72,3,{default:0x423e3d,2:0x363339},[1,3]);
  if(lod<2){
    for(const [u,v,y,width] of [[8,26,h,8],[32,38,h,13],[54,67,h,18],[75,28,23.72,11]]){
      const [x,z]=pt(u,v);
      m.at(x,base+y,z,-.764);
      m.box(0,1.191,0,width,2.383,6.42,0x555254,LOUVRES,3,true)
    }
    for(const i of [29,33,37,38,0,9]){
      const {len}=facade(m,b,w,i);
      const y=i===9?h:i===29||i===33?deck:terrace;
      railing(m,.18,len-.18,y,.01,.01,'glass',metal)
    }
  }
  m.at()
}
