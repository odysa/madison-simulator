// Vilas Communication Hall and Mosse Humanities. Flat parapets, glazed
// double-height rooms, exposed structure and projecting stair towers.
// Massing from the 1 m 3DEP roof grid. Photographic studies from UW News:
// https://news.wisc.edu/content/uploads/2020/06/Vilas_Hall20_6488-e1645032307489.jpg
// https://news.wisc.edu/content/uploads/2026/05/campus-autumn-2025-10-20JM_7933.jpg
// https://news.wisc.edu/content/uploads/2023/02/Snow-Removal-Campus-02-09-23BR-0788.jpg
import {BUFF_BRICK,ENAMEL,CUT_STONE,PAINTED_SASH,LOUVRES,IRON_SASH,GRANITE} from './landmark-surfaces.js';
import {facade,face,glazing,blade,belt,graniteBase,recess,doors,sign,shelf} from './landmark-corridor-kit.js';

const plaster=0xddd2bc,khaki=0xa18468,slate=0x504e47,deep=0x3a3530,
  sand=0xc9b599,metal=0x695d50,sky=0xb7c3c7;
const angle=.018;
function mechanical(m,b,x,z,w,d,y,h,co=khaki){
  m.at(x,b[3]+y,z,angle);
  m.box(0,h/2,0,w,h+.081,d,co,BUFF_BRICK,3.8,true);
  m.box(0,h-.043,0,w+.189,.189,d+.189,0x63413a,ENAMEL);
  if(!m.buildingLod){
    m.box(0,h+.134,0,w-.912,.214,d-.912,0x847c71,10,2.36,true);
    if(w>9)for(const f of [-1,1]){
      m.panel(f*w*.281,h-1.488,d*.5+.044,1.958,1.561,0x8b8a7d,LOUVRES,4,13)
    }
  }
}
function atrium(m,len,foot,wallH,doorX,g,name='',pier=0){
  const back=m.buildingLod?0:-.889;
  // Terminate the atrium at the inside edge of the end piers. Their
  // side faces only cover the projection forward of the masonry plane.
  const l=pier,r=len-pier;
  recess(m,l,r,g,wallH,-back,sand,10);
  face(m,l,r,foot,g,deep,GRANITE);
  glazing(m,l,r,g,wallH,back,Math.max(2,Math.round(len/.873)),3,sky,PAINTED_SASH);
  if(doorX!=null){
    doors(m,doorX,g,back,len>10?2:1,slate);
    if(name)sign(m,name,doorX,g+2.84,back+.094,Math.min(5.436,len-.027),0x594a3f,0xf0e6d6,.207)
  }
  if(!m.buildingLod){
    belt(m,l,r,g+2.362,g+2.524,back+.126,plaster,ENAMEL,back);
    const n=Math.max(2,Math.round(len/3.51));
    for(let k=1;k<n;k++){
      const x=k*len/n;
      if(doorX==null||Math.abs(x-doorX)>2.2)blade(m,x,.094,g,wallH,back+.168,plaster,ENAMEL,back)
    }
  }
}

function loading(m,l,r,g,foot,top){
  const back=m.buildingLod?0:-.694;
  const jamb=.244,h=Math.min(g+3.714,top-.277);
  face(m,l,l+jamb,foot,top,sand,10);
  face(m,r-jamb,r,foot,top,sand,10);
  face(m,l+jamb,r-jamb,foot,g,deep,GRANITE);
  face(m,l+jamb,r-jamb,h,top,khaki,BUFF_BRICK);
  const a=l+jamb,b=r-jamb;
  recess(m,a,b,g,h,-back,sand,10);
  face(m,a,b,g,h,0x67655d,ENAMEL,back);
  if(m.buildingLod)return;
  for(let i=0;i<13;i++){
    const y=g+(h-g)*i/13;
    face(m,a,b,y,y+.036,0x423f38,0,back+.027)
  }
  glazing(m,a+.197,b-.197,g+1.735,g+2.209,back+.049,5,1,sky);
  for(const x of [a-.065,b+.065]){
    blade(m,x,.227,g-.025,g+.667,.057,0x312e28,ENAMEL,-.302);
    m.panel(x,g+.411,.071,.166,.061,0xffcc72,ENAMEL)
  }
}
function utility(m,i,{len:a,level,foot}){
  const south=i===29,right=i===12,side=i===30;
  const high=10.227,near=!m.buildingLod;
  const h=4.931,upper=i===26||i===27?5.913:high;
  const c=south?8.452:side?30.65:right?13.512:a*.5;
  const door=(south||side||right||i===11)&&a>7.2;
  const L=door?c-2.49:a,R=door?c+2.49:a;
  for(const [l,r] of [[0,L],[R,a]]){
    if(r-l<.1)continue;
    const g=level((l+r)/2),lintel=h-.221;
    graniteBase(m,l,r,foot,g+.667);
    face(m,l,r,g+.667,lintel,khaki,BUFF_BRICK);
    if(near&&r-l>5){
      const n=Math.round((r-l)/7.166);
      for(let j=0;j<n;j++){
        const x=l+(j+.5)*(r-l)/n;
        if(j%2===1||n===1){
          m.panel(x,g+2.027,.046,1.632,1.536,0x393832,ENAMEL);
          m.panel(x,g+2.027,.073,1.448,1.354,metal,LOUVRES,5,15);
          belt(m,x-.896,x+.896,g+1.187,g+1.29,.104,sand)
        }
        blade(m,l+j*(r-l)/n+.115,.196,g+.513,lintel,.097,sand,10)
      }
    }
  }
  if(door)atriumSection(m,L,R,foot,h-.221,level(c)-.024,i===11?'VILAS HALL':'');
  belt(m,0,a,h-.221,h+.035,.129,slate,ENAMEL);
  face(m,0,a,h+.035,upper,0xb19779,BUFF_BRICK);
  if(near&&a>3.05){
    belt(m,0,a,upper-.382,upper-.068,.154,sand,10);
    belt(m,0,a,upper-.089,upper+.059,.197,0x63544b,ENAMEL);
    if(door){
      blade(m,L-.268,.529,foot,upper-.405,.155,khaki,BUFF_BRICK);
      blade(m,R+.268,.529,foot,upper-.405,.155,khaki,BUFF_BRICK)
    }
    if(a>20)face(m,.845,a-.841,h+.419,h+1.516,0x514d45,LOUVRES,.039,.281)
  }
}
function atriumSection(m,l,r,foot,h,g,name){
  const old=[m.x,m.y,m.z,Math.atan2(m.sin,m.cos)];
  m.at(...m.point(l,0,0),old[3]);
  atrium(m,r-l,foot,h,(r-l)/2,g,name);
  m.at(...old)
}
function vilasBase(m,i,wall){
  const {len:a,level,foot}=wall;
  if(i>=10&&i<=13||i>=26&&i<=31){
    utility(m,i,wall);
    return
  }
  const g=level(a/2),north=i>=3&&i<=9&&i!==7;
  const h=north?2.108:5.913;
  if(i===7||i===20){
    const x=i===7?a/2:4.66;
    const pier=.474;
    atrium(m,a,foot,h,x,level(x)-.026,'VILAS COMMUNICATION HALL',pier);
    for(const pos of [pier/2,a-pier/2])blade(m,pos,pier,foot,h,m.buildingLod?0:.036,khaki,BUFF_BRICK);
    if(!m.buildingLod){
      if(i===7)for(const s of [-1,1])blade(m,x+s*6.112,.453,foot,h,.104,sand,10,-.886)
    }
  }else if(i===0){
    // The service road and the path to the theatre end at different bays.
    face(m,0,16.412,foot,h,khaki,BUFF_BRICK);
    face(m,28.18,33.088,foot,h,khaki,BUFF_BRICK);
    face(m,40.448,a,foot,h,khaki,BUFF_BRICK);
    loading(m,16.412,22.296,level(19.354),foot,h);
    loading(m,22.296,28.18,level(25.238),foot,h);
    atriumSection(m,33.088,40.448,foot,h,level(36.76),'VILAS HALL');
    if(!m.buildingLod){
      face(m,.253,16.217,3.131,4.235,0x575149,LOUVRES,.061,.266);
      belt(m,0,16.413,2.951,3.174,.159,sand,10);
      belt(m,0,16.413,4.212,4.407,.128,metal,10);
      blade(m,30.51,.332,foot,h,.115,sand,10);
      sign(m,'VILAS HALL',13.248,1.835,.092,3.465,0xddc9a8,0x62191b,.263)
    }
  }else{
    face(m,0,a,foot,h,khaki,BUFF_BRICK);
    if(!m.buildingLod&&a>1.62){
      belt(m,0,a,Math.min(g+.288,h-.487),Math.min(g+.465,h-.281),.076,metal,10);
      if(!north&&a>4.222)face(m,.49,a-.497,3.274,4.416,0x554d41,LOUVRES,.031,.227)
    }
  }
  if(m.buildingLod<2&&a>1.13)belt(m,0,a,h-.167,h+.069,.125,sand,10)
}

function vilasWall(m,len){
  const bays=Math.round(len/8.164),dx=len/bays,near=!m.buildingLod;
  const clear=near?-1.661:-.617,v=near?-.663:0;
  const pier=.632;
  glazing(m,0,len,5.874,10.518,clear,bays*5,2,0x86847d);
  glazing(m,0,len,10.518,17.615,v,bays*10,3,sky,PAINTED_SASH);
  for(let k=0;k<=bays;k++){
    const x=Math.min(len-pier/2,Math.max(pier/2,k*dx));
    blade(m,x,pier,5.805,17.646,.051,sand,10,clear);
    if(near&&k<bays){
      blade(m,k*dx+.5*dx,.131,10.572,17.5,.011,plaster,CUT_STONE,v);
      for(const y of [12.702,15.01])
        face(m,k*dx+.25,(k+1)*dx-.25,y,y+.081,sand,ENAMEL,-.417)
    }
  }
  // Deep sunshade under the running top tier of narrow lights.
  const d=m.buildingLod===2?.189:1.196;
  belt(m,0,len,9.962,10.654,.11,sand,10,clear);
  belt(m,-d,len+d,17.277,18.286,d,khaki,BUFF_BRICK,v);
  face(m,-d,len+d,18.286,18.806,sand,10,d);
  const count=Math.round((len+2*d)/1.683),pitch=(len+2*d)/count;
  if(m.buildingLod===2){
    m.panel(len/2,20.801,d,len+2*d,4.01,0xdac7ae,136,count,1);
    return
  }
  const back=near?d-.284:d;
  glazing(m,-d,len+d,18.806,21.281,back,count,1,0x889299);
  for(let j=0;j<=count;j++){
    const a=j*pitch-d,b=Math.max(-d,a-pitch*.263),c=Math.min(len+d,a+pitch*.263);
    if(near)blade(m,(b+c)/2,c-b,18.806,21.281,d,khaki,BUFF_BRICK,back);
    else face(m,b,c,18.806,21.281,khaki,BUFF_BRICK,d+.035)
  }
  if(near){
    shelf(m,-d,len+d,21.281,back,d,khaki,false);
    belt(m,-d,len+d,18.635,18.847,d+.086,0xb9ad99,10,back);
    face(m,-d,len+d,18.285,18.407,0x7c6a55,0,d+.015)
  }
  face(m,-d,len+d,21.281,22.791,khaki,BUFF_BRICK,d);
  belt(m,-d,len+d,21.372,21.812,d+.116,0xbaad91,10,d);
  face(m,-d,len+d,22.687,22.873,slate,ENAMEL,d+.043)
}
export function vilas(m,b,w,lod){
  const p=b[6][0],y=b[3];
  m.flat(b[6],y+2.108,0x9b9183,10,2.862);
  const deck=[...p.slice(0,6),...p.slice(12,16),37.2,446.5,...p.slice(26)];
  m.flat([deck],y+5.912,0xb1a99a,10,2.742);
  const studio=[...p.slice(20,28),36.914,462.362];
  const south=[...p.slice(54,64),10.556,500.364];
  for(const q of [studio,south]){
    m.flat([q],y+10.227,0x928d83,10,3.019);
    const [x,z,X,Z]=q.slice(-4);
    m.quad([X,y+5.802,Z],[x,y+5.802,z],[x,y+10.227,z],[X,y+10.227,Z],khaki,BUFF_BRICK);
    const a=q.at(-2),d=q.at(-1);
    m.quad([q[0],y+5.806,q[1]],[a,y+5.806,d],[a,y+10.227,d],[q[0],y+10.227,q[1]],khaki,BUFF_BRICK)
  }
  // Vertical faces of the higher walkway behind the two low front courts.
  for(const [x,z,X,Z] of [[-27.1,445.3,-5.6,445.7],[17.5,446.1,37.2,446.5]]){
    m.quad([X,y+2.108,Z],[x,y+2.108,z],[x,y+5.917,z],[X,y+5.917,Z],khaki,BUFF_BRICK)
  }
  for(let i=0;i<p.length/2;i++)vilasBase(m,i,facade(m,b,w,i));
  const halfWidth=32.556,halfDepth=21.314,x=3.551,z=476.352;
  for(let i=0;i<4;i++){
    const a=angle+i*Math.PI/2,r=i%2?halfDepth:halfWidth,d=i%2?halfWidth:halfDepth;
    m.at(x-r*Math.cos(a)-d*Math.sin(a),y,z-r*Math.sin(a)+d*Math.cos(a),a);
    vilasWall(m,2*r)
  }
  m.at(x,y,z,angle);
  m.box(0,22.774,0,2*halfWidth+(lod===2?.415:2.408),.135,2*halfDepth+(lod===2?.415:2.408),0x776e61,10,3.7,true);
  for(const [x,z,width,depth] of [[-8.014,450.172,7.312,12.645],[24.132,453.523,6.236,7.356],
    [-7.911,500.137,8.682,10.798],[24.014,498.277,5.745,5.089]]){
    mechanical(m,b,x,z,width,depth,2.045,26.192)
  }
  mechanical(m,b,6.912,463.116,24.506,6.992,22.769,3.989);
  mechanical(m,b,12.95,479.936,14.318,26.095,22.732,4.04);
  if(!lod){
    m.at(11,y+26.76,474);
    for(const x of [-2.16,4.17]){
      m.cyl(x,2.37,0,.047,4.87,slate,5,.018,ENAMEL);
      for(let j=0;j<3;j++)m.tube([x-.513,3.162+j*.523,0],[x+.513,3.162+j*.523,0],.025,.025,metal,4)
    }
  }
}


// Mosse has open recesses below a massive belt course. Door and deck of
// the second-storey bridge at z=255.08 are a separate walkable object.
export function mosse(m,b,w,lod){
  const roof=21.257,ivory=0xded6c7,pale=0xd0c5b2,marble=0xb6aa96;
  m.flat(b[6],b[3]+roof,0x968e83,10,3.749);
  for(let ring=0;ring<b[6].length;ring++)for(let i=0;i<b[6][ring].length/2;i++){
    const wall=facade(m,b,w,i,ring),{len:a,foot,level}=wall;
    if(a<2.403||ring||lod===2){
      if(a<3.09)face(m,0,a,foot,roof,ivory,10);
      else{
        const at=3.971;
        face(m,0,a,foot,at,pale,10);
        glazing(m,0,a,at,roof-.93,0,Math.round(a/1.043),6,0xa6a9a3);
        face(m,0,a,10.65,14.741,ivory,10,.029);
        face(m,0,a,roof-.93,roof,ivory,10);
        if(a>10){
          const n=Math.round(a/7.274);
          for(let j=0;j<=n;j++)blade(m,(a-.641)*j/n+.321,.641,at,roof-.93,.081,ivory,10)
        }
      }
      continue
    }
    const south=i===0,street=i===3,n=street?16:Math.max(1,Math.round(a/7.575)),dx=a/n;
    const near=lod===0,back=near?-1.064:0,highBack=near?-.627:0;
    const base=level(a/2)+.482;
    const front=i===1||i===4;
    if(front){
      const q=i===1?8.49:7.61,g=level(q)-.033,l=q-4.329,r=q+4.329;
      for(const [a,b] of [[0,l],[r,wall.len]]){
        graniteBase(m,a,b,foot,base);
        glazing(m,a,b,base,3.762,back,Math.round((b-a)/.987),2,sky)
      }
      atriumSection(m,l,r,foot,3.762,g,'MOSSE HUMANITIES');
    }else{
      graniteBase(m,0,a,foot,base);
      glazing(m,0,a,base,3.762,back,Math.round(a/1.152),2,sky)
    }
    belt(m,0,a,3.762,4.268,.106,pale,10,back);
    // A backing wall at the raised landing meets the entrance surround.
    if(street)face(m,7.521,14.143,3.906,7.781,marble,10,.129);
    glazing(m,0,a,4.268,9.938,back,n*7,3,0xc6bfb1,IRON_SASH);
    face(m,0,a,9.938,13.119,marble,10,back+.023);
    glazing(m,0,a,13.119,19.957,highBack,n*10,3,sky);
    belt(m,0,a,9.61,10.512,.209,pale,10,back);
    belt(m,0,a,12.821,13.447,.07,ivory,10,back);
    belt(m,0,a,19.959,roof,.226,ivory,10,highBack);
    if(near){
      face(m,0,a,9.49,9.684,deep,0,.138);
      face(m,0,a,roof-.273,roof-.152,metal,ENAMEL,.257);
      belt(m,0,a,roof-.156,roof+.106,.353,ivory);
    }
    for(let k=0;k<=n;k++){
      const x=k===0?.354:k===n?a-.354:k*dx;
      const width=k===0||k===n?.709:.894;
      if(front&&Math.abs(x-(i===1?8.49:7.61))<2.721){
        blade(m,x,width,4.268,19.976,.063,ivory,10,back);
      }else{
        blade(m,x,width,foot,19.976,.058,ivory,10,back);
        if(near)blade(m,x,width+.032,foot,level(x)+.48,.074,marble,10,back)
      }
      if(!near||!k)continue;
      const mid=(k-.5)*dx;
      for(const side of [-1,0,1]){
        const u=mid+side*dx*.212;
        blade(m,u,.181,13.421,19.946,-.212,slate,ENAMEL,highBack)
      }
      if(south||street){
        blade(m,mid,.173,4.272,9.615,-.608,marble,CUT_STONE,back);
        face(m,x-.066,x+.066,4.283,9.614,0xb3a58b,10,.071)
      }
    }
  }
  m.at(-4.408,b[3]+roof,313.256,.022);
  for(const s of [-1,1]){
    m.box(19*s,.736,0,10.498,1.523,124.166,0xaca38e,10,3.483,true);
    if(lod!==2)for(const z of [-52.952,1.53,51.671]){
      m.box(19*s,2.612,z,9.41,2.621,7.948,0xafa28f,10,2.968,true);
      m.box(19*s,3.978,z,9.666,.169,8.18,slate,ENAMEL)
    }
  }
}

