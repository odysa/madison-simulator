// Ovation 309, W Johnson to W Dayton. Street, portal and roof references:
// https://eua.com/wp-content/uploads/2023/06/Ovation-309-scaled.jpg
// https://eua.com/wp-content/uploads/2023/06/Ovation-309-4.jpg
// https://eua.com/wp-content/uploads/2023/06/Ovation-309-6-scaled.jpg
// https://hovdeapartments.com/wp-content/uploads/EXTERIOR08.jpg
import {capitals,ENAMEL,GRANITE,LOUVRES,OAK,PANELS,PAINTED_SASH,FAR_STRIP,MILK_GLASS} from './landmark-surfaces.js';
import {facade,face,blade,belt,threshold,doors,glazing,canopy,recess} from './landmark-corridor-kit.js';
import {entrance as recordDoor} from './street-kit.js';

const white=0xf6f2e9,pearl=0xe5dfd3,silver=0xaaa9a6,zinc=0x858387,
  wine=0x781f32,steel=0x434346,glass=0xb4d1e3,trim=0xd6d3c9;
const podium=8.53,veranda=21.51;

// The floating O is an annulus with brushed-metal returns. The address sits
// on the transom glass behind it, so it follows the door in oblique views.
function lettering(m,c,y,d){
  const near=!m.buildingLod,n=near?36:20;
  const ring=(a,r,z)=>[c+r*Math.cos(a),y+6.07+r*Math.sin(a),z];
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
    m.quad(ring(a,.837,d),ring(a,1.039,d),ring(b,1.039,d),ring(b,.837,d),white,ENAMEL);
    if(near)for(const r of [.837,1.039]){
      m.quad(ring(a,r,d-.32),ring(b,r,d-.32),ring(b,r,d),ring(a,r,d),silver,ENAMEL)
    }
  }
  m.box(c,y+4.963,d-.113,3.448,.126,.243,steel,ENAMEL);
  capitals(m,'OVATION',c,y+5.22,d+.063,2.986,.461,0x201e1e);
  capitals(m,'OVATION',c,y+5.238,d+.085,2.943,.442,white);
  if(!near)return;
  function arc(x,v,w,h,start,end){
    const p=(a,t)=>[c+x+(w+t)*Math.cos(a),y+4.07+v+(h+t)*Math.sin(a),.194];
    const count=Math.ceil((end-start)*3);
    for(let i=0;i<count;i++){
      const a=start+(end-start)*i/count,b=start+(end-start)*(i+1)/count;
      m.quad(p(a,-.022),p(a,.022),p(b,.022),p(b,-.022),0xffefae,ENAMEL)
    }
  }
  arc(-.335,.073,.091,.074,-1.571,2.682);
  arc(-.335,-.073,.096,.074,-2.83,1.571);
  arc(0,0,.121,.15,0,2*Math.PI);
  arc(.321,.053,.098,.097,0,2*Math.PI);
  arc(.321,.039,.098,.187,-2.19,.094)
}

function entrance(m,{len:a,level,foot}){
  // The main entrance node 9555439589 is centered on this stretch of
  // curtain wall, between the two recessed retail doors.
  const c=a/2,g=level(c,.18),d=1.35,l=c-2.12,r=c+2.12;
  recordDoor(m,'Ovation 309',c,g,.089);
  face(m,0,a,foot,g,steel,GRANITE);
  glazing(m,0,c-.99,g,podium,0,3,7,glass,PAINTED_SASH);
  glazing(m,c+.99,a,g,podium,0,3,7,glass,PAINTED_SASH);
  glazing(m,c-.99,c+.99,g,g+4.482,0,1,1,glass,PAINTED_SASH);
  glazing(m,c-.99,c+.99,g+4.482,podium,0,2,3,glass,PAINTED_SASH);
  if(m.buildingLod===2)return;
  for(const x of [l+.213,r-.213]){
    const s=x<c?1:-1;
    blade(m,x,.429,g+4.819,podium,.219,pearl,PANELS);
    blade(m,x-s*1.974,.449,foot,podium,.222,pearl,PANELS);
    face(m,s>0?0:r,s>0?l:a,g,g+.625,pearl,GRANITE,.065);
    if(!m.buildingLod)streetSeat(m,x-s*1.03,level,true);
    // Seat the posts behind the glazing without a coincident back panel.
    m.box(x,(g+4.53+foot)/2,(d-.038)/2,.453,g+4.53-foot,d+.038,silver,PANELS);
    if(!m.buildingLod){
      m.box(x+s*.242,g+2.255,d/2,.036,4.51,d-.36,wine,ENAMEL);
      m.box(x,g+2.74,d+.041,.126,.251,.102,white,MILK_GLASS);
      for(let j=1;j<=9;j++)m.panel(x,g+j*.49,d+.005,.451,.013,steel)
    }
  }
  m.box(c,g+4.708,d/2,r-l+.027,.389,d+.022,silver,PANELS);
  m.box(c,g+4.489,d/2,r-l-.876,.058,d-.32,wine,ENAMEL);
  lettering(m,c,g,d);
  doors(m,c,g,.089,1,trim,0xdedbc8);
  if(m.buildingLod)return;
  threshold(m,level,l+.455,r-.455,-.11,d+.46,g);
  for(const x of [c-.99,c+.99])blade(m,x,.064,g,g+4.5,.138,trim,ENAMEL);
  for(const h of [2.441,3.713,4.482])belt(m,l+.423,r-.423,g+h-.05,g+h+.034,.147,trim,ENAMEL);
  m.box(r-.216,g+1.21,d+.027,.17,.263,.058,steel,ENAMEL);
  m.panel(r-.216,g+1.247,d+.065,.127,.075,0x80b6b2);
  for(let j=0;j<3;j++)m.panel(r-.216,g+1.201-j*.036,d+.066,.114,.011,silver)
}

function streetSeat(m,x,level,planterOnly=false){
  const g=level(x,.54);
  m.box(x,g+.203,.583,1.332,.716,.746,pearl,GRANITE);
  m.box(x,g+.566,.583,1.219,.037,.639,0x42322a);
  for(let i=0;i<5;i++){
    const h=i%2?.157:.233;
    m.oval(x+(i-2)*.206,g+.6,.556,.256,h,.25,i%2?0x677534:0x405526,6,3);
    m.oval(x+(i-2)*.206,g+.592+h,.533,.123,.079,.144,i%2?0xae5143:0xe2a450,5,2)
  }
  if(planterOnly)return;
  const u=x+1.696,y=level(u,.6);
  for(const side of [-1,1])m.box(u+side*.789,y+.153,.593,.251,.523,.607,pearl,GRANITE);
  for(let j=0;j<4;j++)m.box(u,y+.452,.379+j*.142,1.836,.092,.131,0xc18a54,OAK)
}

function street(m,i,{len:a,foot,level}){
  const near=!m.buildingLod,johnson=i===1||i===9,dayton=i===19;
  if(i===2||i===4||i===6||i===8||a<3){
    face(m,0,a,foot,podium,pearl,PANELS);
    return
  }
  if(i===7||i===3){
    const g=level(a/2);
    face(m,0,a,foot,g,trim,GRANITE);
    glazing(m,0,a,g,podium,0,3,6,glass,PAINTED_SASH);
    doors(m,a/2,g,.03,1,trim);
    if(near){
      threshold(m,level,.102,a-.102,-.05,1.86,g);
      if(i===7){
        m.panel(a/2,g+3.095,.068,a,.549,steel,ENAMEL);
        capitals(m,'TURNSTYLE',a/2,g+3.1,.086,2.72,.258,white)
      }
    }
    return
  }
  if(!johnson&&!dayton||m.buildingLod===2){
    const h=level(a/2)+.914;
    face(m,0,a,foot,h,zinc,GRANITE);
    glazing(m,0,a,h,podium,0,Math.ceil(a/1.46),4,glass,PAINTED_SASH);
    face(m,0,a,4.177,5.684,johnson?wine:silver,PANELS,.092);
    return
  }
  // The bays on the right start at the full-height lobby glazing. The
  // garage aligns to the driveway at the southwest end of Johnson Street.
  const lobby=i===1?5.31:0,n=dayton?5:i===1?6:3,dx=(a-lobby)/n;
  if(lobby){
    const g=level(lobby*.5);
    face(m,0,lobby,foot,g+.679,pearl,GRANITE);
    glazing(m,0,lobby,g+.679,podium,0,4,6,glass,PAINTED_SASH);
    blade(m,lobby/2,.34,foot,podium,.155,pearl,PANELS);
    if(near)streetSeat(m,1.03,level)
  }
  for(let k=0;k<n;k++){
    const l=lobby+k*dx,r=l+dx,x=(l+r)/2,g=level(x);
    const garage=i===1&&k===n-2||dayton&&k===n-1,door=dayton&&k===1;
    if(garage){
      const back=near?-.68:0;
      face(m,l,r,foot,4.123,steel,LOUVRES,back);
      recess(m,l,r,foot,4.123,-back,trim);
      glazing(m,l+.24,r-.24,g+1.37,g+1.937,back+.036,7,1,glass);
      if(near){
        threshold(m,level,l+.359,r-.359,back,.87,g);
        for(const u of [l+.678,r-.678])m.cyl(u,g+.422,.192,.089,1.062,0xdaa038,7)
      }
    }else{
      const sill=g+(door?0:.361);
      face(m,l,r,foot,sill,trim,GRANITE);
      glazing(m,l,r,sill,3.279,0,5,1,0xdadacc,PAINTED_SASH);
      glazing(m,l,r,3.279,4.123,0,5,1,glass,PAINTED_SASH);
      if(door){
        doors(m,x,g,.033,1,silver);
        if(near)threshold(m,level,l+.35,r-.35,-.07,1.23,g)
      }
      canopy(m,l+.047,r-.047,3.267,0,1.67,steel,silver,.154);
      if(near)for(const u of [l+.7,r-.7])m.tube([u,4.017,.046],[u,3.345,1.548],.024,.024,silver,4)
    }
    face(m,l,r,4.123,4.758,silver,LOUVRES);
    face(m,l,r,4.758,6.062,dayton?zinc:wine,PANELS);
    glazing(m,l,r,6.062,podium,0,5,1,glass,PAINTED_SASH);
    if(near){
      belt(m,l,r,7.629,7.693,.064,trim,ENAMEL);
      for(let j=0;j<4;j++)face(m,l,r,4.16+j*.15,4.212+j*.15,trim,ENAMEL,.039)
    }
  }
  for(let k=0;k<=n;k++){
    const x=k===n?a-.327:k?lobby+dx*k:lobby+.327;
    blade(m,x,.654,foot,podium,.178,pearl,PANELS);
    if(near){
      blade(m,x,.669,foot,level(x)+.688,.207,silver,GRANITE);
      m.box(x,4.53,.24,.161,.299,.15,white,MILK_GLASS)
    }
  }
}

// Flat panels of glazing are shared across floors. Only the projecting
// slabs, corner rails and the deep balcony returns need separate geometry.
function apartments(m,len,base,top,floors,kind){
  const gray=kind==='gray',front=kind==='front',court=kind==='court';
  const rise=(top-base)/floors,near=!m.buildingLod;
  const bays=Math.max(1,Math.round(len/(gray?5.61:6.17)));
  const wall=gray?zinc:white;
  if(m.buildingLod===2){
    m.panel(len/2,(top+base)/2,0,len,top-base,wall,FAR_STRIP,bays,floors);
    return
  }
  if(front){
    // The eight-light white oriel is distinctly forward of both flanking
    // balcony stacks, and is centered on the recessed street door below.
    const l=len/2-4.544,r=len-l;
    glazing(m,0,len,base,top,0,Math.round(len/1.194),floors,glass,PAINTED_SASH);
    m.box(len/2,(base+top)/2,.839,r-l,top-base,1.698,pearl,PANELS);
    glazing(m,l,r,base,top,1.699,8,floors,0xc5e0f6,PAINTED_SASH);
    for(const x of [.193,l-.208,r+.208,len-.193])blade(m,x,.386,base,top,.343,white,PANELS);
    for(let j=0;j<floors;j++){
      const y=base+rise*j;
      belt(m,l-.088,r+.088,y,y+.434,1.798,white,ENAMEL,1.602);
      if(near)face(m,l,r,y+1.198,y+1.257,trim,ENAMEL,1.728);
      for(const [a,b] of [[.41,l-.401],[r+.401,len-.41]]){
        const c=(a+b)/2;
        face(m,a,b,y,y+rise,j%3===2?0x91a646:pearl,PANELS,.024);
        glazing(m,a+.341,b-.341,y+.19,y+rise-.488,.051,3,1,glass,PAINTED_SASH);
        m.box(c,y+.167,.687,b-a+.026,.322,1.399,silver,PANELS);
        glazing(m,a,b,y+.333,y+1.278,1.293,3,1,0xe1ece6,PAINTED_SASH);
        face(m,a,b,y+1.279,y+1.353,white,ENAMEL,1.327)
      }
    }
    return
  }
  glazing(m,0,len,base,top,0,bays*5,floors,glass,PAINTED_SASH);
  const dx=len/bays;
  for(let i=0;i<bays;i++){
    const x=i*dx;
    face(m,x,x+.409,base,top,wall,PANELS,.07);
    if(gray)face(m,x+dx-.886,x+dx,base,top,wine,PANELS,.066);
    if(!court||i%2===0)continue;
    for(let j=0;j<floors;j++){
      const y=base+j*rise;
      const l=x+.446,r=x+dx-.101;
      face(m,l,r,y,y+rise,(j+(i>>1))%2?0x83a434:pearl,PANELS,.022);
      glazing(m,l+.959,r-.961,y+.081,y+rise-.608,.066,3,1,glass,PAINTED_SASH);
      if(near){
        m.box((l+r)/2,y+.166,.554,r-l,.254,1.024,white,PANELS);
        glazing(m,l,r,y+.299,y+1.199,1.03,4,1,0xd7e3de,PAINTED_SASH);
        face(m,l,r,y+1.19,y+1.253,white,ENAMEL,1.07)
      }
    }
  }
  face(m,len-.314,len,base,top,wall,PANELS,.091);
  for(let j=0;j<floors;j++){
    const y=base+j*rise;
    belt(m,0,len,y,y+.439,.152,wall,PANELS);
    if(near&&gray)face(m,0,len,y+1.033,y+1.091,trim,ENAMEL,.054)
  }
}

export function ovation(m,b,w,lod){
  const p=b[6][0];
  m.buildingLod=lod;
  m.at();
  m.flat(b[6],b[3]+podium,0x96938c,10,4);
  for(let i=0;i<p.length/2;i++){
    const wall=facade(m,b,w,i);
    if(i===5)entrance(m,wall);
    else street(m,i,wall)
  }

  // Local X follows Johnson from the southwest corner to the northeast
  // corner. Local Z goes into the block towards Dayton. The OSM perimeter
  // determines the entire ground floor. Roof setbacks and heights above
  // are estimates from the photographs and the City staff report, pp. 3–4.
  // https://www.cityofmadison.com/planning/projects/rezoning/documents/27649StaffComments.pdf
  const angle=Math.atan2(p[19]-p[1],p[18]-p[0]),C=Math.cos(angle),S=Math.sin(angle);
  const at=(x,z,a=0)=>m.at(p[0]+C*x-S*z,b[3],p[1]+S*x+C*z,angle+a);
  function wing(l,r,front,back,base,top,floors,streetFace,west='white',east='white'){
    const width=r-l,depth=back-front,c=(l+r)/2,t=(front+back)/2;
    at(r,front,Math.PI);
    apartments(m,width,base,top,floors,streetFace);
    at(l,front,Math.PI/2);
    apartments(m,depth,base,top,floors,west);
    at(r,back,-Math.PI/2);
    apartments(m,depth,base,top,floors,east);
    at(l,back);
    apartments(m,width,base,top,floors,'white');
    at(c,t);
    // The overhangs have exposed undersides where the footprint steps in.
    if(base===podium)m.box(0,base-.084,0,width+.081,.204,depth+.083,steel,PANELS);
    m.box(0,top-.137,0,width+.233,.284,depth+.235,streetFace==='gray'?zinc:white,PANELS);
    m.quad([-width/2,top+.015,depth/2],[width/2,top+.015,depth/2],
      [width/2,top+.015,-depth/2],[-width/2,top+.015,-depth/2],0x918f8a,10,width/4,depth/4)
  }
  wing(.09,42.358,.245,35.504,podium,veranda,4,'gray');
  wing(42.336,61.266,1.723,36.238,podium,veranda,4,'front');
  wing(61.244,79.882,.106,19.106,podium,veranda,4,'gray');
  wing(61.211,70.815,18.976,36.161,podium,veranda,4,'white');
  wing(2.74,34.13,5.519,23.091,veranda,27.856,2,'white');
  wing(40.877,62.719,5.391,36.275,veranda,40.981,7,'front','court','court');
  wing(31.651,71.041,36.014,80.923,podium,b[4],11,'white','court');
  if(lod!==2){
    at(0,0);
    m.box(46,41.313,23,8,.728,11,silver,LOUVRES,2,true);
    m.box(52,b[4]+.404,59,12,.88,9,silver,LOUVRES,2,true);
    m.box(19,veranda+.053,28.31,22,.14,4.78,0x748147);
    m.box(18.342,27.92,14.211,32.303,.175,18.473,white,PANELS)
  }
  m.at()
}
