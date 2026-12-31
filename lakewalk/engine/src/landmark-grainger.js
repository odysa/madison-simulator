// Grainger Hall, 975 University Avenue. Street and roof studies, UW News:
// https://news.wisc.edu/content/uploads/2016/10/Grainger_Hall_sunrise16_7582.jpg
// https://news.wisc.edu/content/uploads/2020/06/Grainger_Hall20_3925.jpg
// https://news.wisc.edu/content/uploads/2025/12/Drone-dawn-2025-08-13AD-58.jpg
import {hipRoof} from './landmark-kit.js';
import {capitals,CUT_STONE,IRON_SASH,ENAMEL,GRANITE,TERRACOTTA,MILK_GLASS,PAVING} from './landmark-surfaces.js';
import {facade,threshold,face,aperture,belt,blade,canopy,glazing,recess,crest,doors,graniteBase,shelf} from './landmark-corridor-kit.js';

const stone=0xe0d3ba,cream=0xeee0c3,shadow=0xb9ab95,basalt=0x817566,
  trim=0x823e2d,glass=0xafbecb,tile=0xb86f53,slate=0x514b44;
const eave=19.24;
function greatWindow(m,l,r,lo,hi,n,ornament){
  const near=!m.buildingLod,d=near?-.168:0;
  aperture(m,l,r,lo,hi,-d,n,2,glass,shadow);
  const dx=(r-l)/n;
  face(m,l,r,lo-.07,lo+1.855,cream,CUT_STONE,d+.047);
  if(near&&ornament)for(let i=0;i<n;i++){
    const x=l+(i+.5)*dx;
    for(const side of [-1,1]){
      m.panel(x+side*dx*.296,lo+.925,d+.052,.044,1.378,shadow);
      m.panel(x,lo+.925+side*.68,d+.052,dx*.595,.037,shadow)
    }
    m.panel(x,lo+.925,d+.053,.037,1.393,shadow);
    m.panel(x,lo+.851,d+.054,.541,.034,shadow);
    m.panel(x,lo+.94,d+.058,.182,.154,basalt,ENAMEL)
  }
  if(!near)return;
  for(let k=0;k<=n;k++){
    const x=l+k*dx;
    face(m,x-.089,x+.089,lo,hi,0x4a2924,ENAMEL,d+.061);
    if(ornament)blade(m,x,.104,lo,hi,d+.151,trim,ENAMEL,d+.045)
  }
  for(const y of [lo+.032,hi-.066,lo+1.88]){
    face(m,l,r,y-.048,y+.048,trim,ENAMEL,d+.082)
  }
}
function rotunda(m,segment,{len:a,level,foot}){
  const n=Math.round(a/1.494),c=a/2,near=!m.buildingLod,center=segment===27;
  const outer=segment>=26&&segment<=29;
  const jamb=outer?.421:.338,entry=segment>=26&&segment<=28;
  const depth=near?(entry?1.475:.468):0;
  const g=entry?Math.max(level(c-1,-1.475),level(c+1,-1.475))+.02:level(c);
  if(m.buildingLod===2){
    face(m,0,a,foot,8.19,stone,9);
    glazing(m,jamb,a-jamb,g+.135,7.52,.037,n,2,glass);
  }else{
    face(m,0,jamb,foot,8.19,stone,PAVING);
    face(m,a-jamb,a,foot,8.19,stone,PAVING);
    recess(m,jamb,a-jamb,g-.072,8.19,depth,shadow,CUT_STONE);
    face(m,jamb,a-jamb,foot,g,basalt,GRANITE);
    if(entry){
      // The two-storey loggia sits behind the curved line of square piers.
      glazing(m,jamb,a-jamb,g,3.217,-depth,3,2,0x939998);
      doors(m,c,g-.03,-depth,1,trim);
      face(m,jamb,a-jamb,3.217,4.844,shadow,PAVING,-depth);
      belt(m,jamb,a-jamb,4.754,4.877,.051-depth,cream,CUT_STONE,-depth);
      glazing(m,jamb,a-jamb,4.844,8.191,-depth,3,3,glass);
      if(near){
        for(let k=1;k<3;k++)blade(m,jamb+k*(a-2*jamb)/3,.139,4.844,8.19,.116-depth,trim,ENAMEL,-depth);
        face(m,jamb,a-jamb,2.71,2.859,trim,ENAMEL,.051-depth);
        m.panel(c,3.664,.064-depth,a*.76,.055,basalt);
        threshold(m,level,.041,a-.041,-depth,center?2.795:1.568,g)
      }
    }else{
      face(m,jamb,a-jamb,g,1.271,shadow,CUT_STONE,-depth);
      glazing(m,jamb,a-jamb,1.271,3.542,-depth,n,2,glass);
      face(m,jamb,a-jamb,3.542,4.92,stone,CUT_STONE,-depth);
      glazing(m,jamb,a-jamb,4.92,8.19,-depth,n,3,glass);
    }
    if(near)for(const x of [jamb/2,a-jamb/2]){
      blade(m,x,jamb+.043,foot,g+.785,.096,basalt,GRANITE);
      blade(m,x,jamb+.028,g+.785,g+.922,.113,cream,CUT_STONE);
      for(const y of [1.896,3.098,4.299,5.5,6.7])
        face(m,x-jamb*.49,x+jamb*.49,y,y+.019,shadow,0,.017);
      // Frosted bronze wall lights attached to the inner faces of piers.
      if(x>c&&outer){
        m.box(x,3.07,.138,.236,.511,.304,slate,ENAMEL);
        m.panel(x,3.061,.297,.192,.334,0xd5d0c3,MILK_GLASS)
      }
    }
  }
  face(m,0,a,8.187,10.179,cream,CUT_STONE);
  belt(m,0,a,9.958,10.164,.18,stone);
  if(near)belt(m,0,a,8.177,8.27,.078,basalt);
  const left=.317,right=a-.317;
  face(m,0,left,10.16,18.028,stone,CUT_STONE);
  face(m,right,a,10.16,18.028,stone,CUT_STONE);
  greatWindow(m,left,right,10.16,14.203,n,outer);
  greatWindow(m,left,right,14.203,18.028,n,outer);
  if(near)face(m,left,right,14.13,14.224,slate,0,.007);
  face(m,0,a,18.028,eave,cream,CUT_STONE);
  if(m.buildingLod<2){
    for(const x of [0,a-.317]){
      face(m,x,x+.317,10.168,10.677,basalt,GRANITE,.024);
      face(m,x,x+.317,17.534,18.025,basalt,GRANITE,.024)
    }
    belt(m,0,a,eave-.127,eave+.074,.199,stone);
    if(center){
      crest(m,c,10.856,.222,1.076);
      capitals(m,'WISCONSIN',c,9.328,.081,4.639,.457,0x302a20);
      capitals(m,'SCHOOL OF BUSINESS',c,8.756,.081,4.78,.263,0x302a20)
    }
  }
}
function curvedWing(m,segment,{len:a,foot,level}){
  const north=segment<9,l=.34,r=a-.34,n=Math.max(2,Math.round(a/1.35));
  const g=level(a/2);
  // Older corner pavilions have a deep polished granite base and small
  // square punched windows, with a three-storey shaft above.
  face(m,0,a,foot,2.965,stone,9);
  face(m,0,a,2.965,4.608,shadow,CUT_STONE);
  face(m,0,a,4.608,7.616,stone,9);
  if(!m.buildingLod){
    belt(m,0,a,g-.035,g+.361,.105,basalt,GRANITE);
    belt(m,0,a,4.495,4.728,.123,cream);
    belt(m,0,a,7.389,7.633,.134,shadow);
  }
  if(a>1.52)for(const y of [g+1.028,5.121]){
    const w=Math.min(a*.42,1.327),x=a/2;
    glazing(m,x-w/2,x+w/2,y,y+1.405,.021,1,1,glass);
    if(!m.buildingLod)belt(m,x-w/2-.047,x+w/2+.047,y-.105,y,.129,shadow)
  }
  face(m,0,l,7.616,18.11,stone,CUT_STONE);
  face(m,r,a,7.616,18.11,stone,CUT_STONE);
  glazing(m,l,r,7.616,18.11,m.buildingLod?0:-.196,n,3,glass);
  if(!m.buildingLod)recess(m,l,r,7.616,18.11,.196,basalt);
  for(let q=1;q<3;q++){
    const y=7.616+3.498*q;
    face(m,l,r,y-.956,y+.276,north?stone:cream,CUT_STONE,-(m.buildingLod?-.03:.104));
    if(!m.buildingLod)for(let k=1;k<n;k++){
      const x=l+k*(r-l)/n;
      face(m,x-.037,x+.037,y-.956,y+.276,slate,ENAMEL,-.079)
    }
  }
  face(m,0,a,18.11,eave,stone,CUT_STONE);
  if(m.buildingLod<2)belt(m,0,a,eave-.105,eave+.07,.112,cream)
}

function galleries(m,i,{len:a,foot,level}){
  const near=!m.buildingLod;
  const side=i===37,west=i===80,portal=side||west;
  const lobby=side?38.55:west?5.8:a*.5;
  const recessWidth=side?7.68:Math.min(7.217,a-1.05);
  const atrium=portal||i===13||i===35||i===63||i===50;
  const n=Math.round(a/2.865);
  if(!near||!atrium&&i!==0&&i!==15&&i!==78&&i!==11){
    if(a<2.82||i===23||i===30){
      face(m,0,a,foot,eave,stone,9);
    }else{
      const base=Math.min(level(a/2)+.36,.93);
      graniteBase(m,0,a,foot,base);
      m.panel(a/2,(eave+base)/2,0,a,eave-base,0xfff5eb,136,Math.max(1,n),5)
    }
    if(a>2.172&&near){
      belt(m,0,a,6.723,7.344,.119,shadow);
      face(m,0,a,eave-.245,eave,cream,CUT_STONE,.083)
    }
    return
  }
  const full=(l,r)=>{
    if(r-l<.2)return;
    const count=Math.max(1,Math.round((r-l)/2.812)),dx=(r-l)/count;
    const ground=level((l+r)/2)+.739;
    graniteBase(m,l,r,foot,ground);
    face(m,l,r,ground,ground+.327,stone,9);
    if(r-l<1.6){
      face(m,l,r,ground+.327,eave,stone,9);
      return
    }
    let j=ground+.327;
    // Continuous ashlar spandrels and isolated bronze window openings.
    for(const [row,head,next] of [[0,3.061,4.096],[1,6.73,8.069],[2,10.382,11.887],[3,14.187,15.698],[4,18.005,eave]]){
      const depth=row<2?.154:.051;
      const half=dx*(row<2?.351:.308);
      const a=l+dx*.5-half,b=r-dx*.5+half;
      glazing(m,a,b,j,head,-depth,2*count-1,1,glass);
      for(let k=0;k<=count;k++){
        const x=l+dx*k,d=dx/2-half,L=Math.max(l,x-d),R=Math.min(r,x+d);
        if(near&&row<2)blade(m,(L+R)/2,R-L,j,head,0,stone,9,-depth);
        else face(m,L,R,j,head,stone,9)
      }
      face(m,l,r,head,next,stone,9);
      if(near&&row<2){
        shelf(m,a,b,j,-depth,.05,basalt);
        shelf(m,a,b,head,-depth,0,shadow,false);
        face(m,a,b,j-.115,j,basalt,CUT_STONE,.051);
        face(m,a,b,head-.264,head-.214,trim,ENAMEL,-depth+.073);
        for(let k=0;k<count;k++){
          const x=l+dx*(k+.5);
          face(m,x-.034,x+.034,j,head,trim,ENAMEL,-depth+.093)
        }
      }
      j=next
    }
    if(near){
      for(let k=0;k<=count;k+=3){
        const x=l+(k===0?.172:k===count?r-l-.172:k*dx);
        blade(m,x,.354,ground,7.19,.142,cream);
        blade(m,x,.407,foot,ground+.26,.176,basalt,GRANITE)
      }
    }
    belt(m,l,r,6.846,7.387,.19,shadow);
    belt(m,l,r,7.366,7.487,.271,cream);
    belt(m,l,r,eave-.231,eave+.057,.221,cream)
  };
  if(!atrium){full(0,a);return}
  const l=lobby-recessWidth/2,r=lobby+recessWidth/2;
  full(0,l);full(r,a);
  const g=level(lobby)-.026,back=near?-.883:0;
  face(m,l,r,foot,g,slate,GRANITE);
  recess(m,l,r,g,7.336,-back,shadow);
  glazing(m,l,r,g,7.336,back,6,4,0xbdc9d0);
  if(portal){
    doors(m,lobby,g,back,2,trim);
    if(near){
      canopy(m,l-.257,r+.257,3.182,back,1.537,trim,basalt,.365);
      capitals(m,'GRAINGER HALL',lobby,3.172,1.573,3.657,.247,0xffefd9)
    }
  }
  const t=near?-.228:0;
  recess(m,l,r,7.336,eave-.74,-t,basalt);
  glazing(m,l,r,7.336,eave-.74,t,6,6,glass);
  for(const y of [7.336,10.987,14.692])
    belt(m,l,r,y-.425,y+.326,.106,basalt,GRANITE,t);
  if(near)for(let i=0;i<=6;i++){
    const x=l+(r-l)*i/6;
    blade(m,x,i%2?.074:.125,7.135,eave-.74,.029,trim,ENAMEL,t)
  }
  face(m,l,r,eave-.74,eave,cream,CUT_STONE)
}

// The west addition is about one storey higher. Continue the stone piers
// of its rounded corners around the eaves, following the LiDAR shoulder.
function westWing(m,b,front){
  const p=b[6][0],cap=23.776;
  const line=front?[...p.slice(4,18),-157.472,469.55,-175.632,469.26]:
    [...p.slice(130,146),-147.145,478.582,-128.669,478.811];
  m.at();
  m.flat([line],b[3]+cap,0xb3937a,10,3.672);
  for(let i=0,j=line.length-2;i<line.length;j=i,i+=2){
    const dx=line[j]-line[i],dz=line[j+1]-line[i+1],a=Math.hypot(dx,dz);
    m.at(line[i],b[3],line[i+1],Math.atan2(dz,dx));
    if(m.buildingLod||a>8.03){
      m.panel(a/2,(eave+cap)/2,0,a,cap-eave,0xfff5eb,136,Math.max(1,Math.round(a/2.673)),1)
    }else{
      face(m,0,a,eave,eave+.839,stone,CUT_STONE);
      face(m,0,a,cap-1.232,cap,stone,CUT_STONE);
      glazing(m,0,a,eave+.839,cap-1.232,0,Math.max(2,Math.round(a/1.241)),2,glass);
      for(const x of [.161,a-.161])blade(m,x,.327,eave+.817,cap-1.184,.089,cream)
    }
    if(m.buildingLod===0)belt(m,0,a,cap-.231,cap+.046,.114,cream)
  }
  m.at(0,b[3]+cap,0);
  const x=front?-166.498:-138.347,z=front?452.742:498.734;
  hipRoof(m,x,.007,z,16.771,front?32.351:37.451,4.486,tile,TERRACOTTA);
  m.cyl(x,1.077,front?440.009:518.199,8.868,2.172,tile,16,3.4,TERRACOTTA,true);
}
export function grainger(m,b,w,lod){
  const y=b[3],p=b[6][0];
  m.flat(b[6],y+eave,0x8d7a6b,10,4.5);
  for(let i=0;i<p.length/2;i++){
    const wall=facade(m,b,w,i);
    if(lod===2&&(i<26||i>28)||lod===1&&(i<18||i>34)){
      const {len:a,foot}=wall;
      if(a<2.08)face(m,0,a,foot,eave,stone,9);
      else m.panel(a/2,(eave+foot)/2,0,a,eave-foot,0xfff4df,137,Math.max(1,Math.round(a/3.316)),5)
    }else if(i===24||i>=26&&i<=29||i>=31&&i<=33||i>=18&&i<=22)rotunda(m,i,wall);
    else if(i>=3&&i<=8||i>=39&&i<=46||i>=66&&i<=72)curvedWing(m,i,wall);
    else galleries(m,i,wall)
  }
  westWing(m,b,true);westWing(m,b,false);
  m.at(0,y+eave,0);
  // Red hipped roofs and low clerestory at the northeast entrance. The
  // corner is a lantern with a ring of lights, not a spherical dome.
  for(const [x,z,r] of [[-87.5,445.75,13.984],[-86.712,518.29,12.318]]){
    const primary=z===445.75;
    const sz=lod===2?12:22;
    m.cyl(x,1.288,z,r,2.652,tile,sz,primary?6.022:3,TERRACOTTA,false);
    if(!primary){
      m.cyl(x,2.615,z,3,.085,slate,sz,3,CUT_STONE);
      continue
    }
    const h=2.619;
    m.cyl(x,h+.954,z,5.642,1.936,cream,sz,5.642,CUT_STONE,false);
    if(lod<2){
      for(let j=0;j<20;j++){
        const a=j*Math.PI/10;
        m.at(x-Math.sin(a)*5.729,y+eave,z+Math.cos(a)*5.729,a);
        m.panel(0,h+.97,0,.805,1.021,glass,IRON_SASH,1,1)
      }
      m.at(0,y+eave,0);
      m.cyl(x,h+1.903,z,5.749,.193,shadow,sz,5.871,CUT_STONE,false)
    }
    m.cyl(x,h+2.666,z,5.975,1.555,tile,sz,.185,TERRACOTTA,false);
    m.cyl(x,h+4.207,z,.091,1.688,slate,6,.045,ENAMEL,false)
  }
  hipRoof(m,-82.57,.009,492.162,21.172,53.959,3.6,tile,TERRACOTTA);
  hipRoof(m,-124.49,.009,448.918,54.14,20.773,3.471,tile,TERRACOTTA);
  hipRoof(m,-170.178,.008,489.12,21.621,42.73,3.401,tile,TERRACOTTA);
  if(lod!==2){
    for(const z of [471.317,479.111,506.767]){
      m.box(-83.73,2.375,z,3.511,4.913,3.517,shadow,9,3);
      m.box(-83.73,4.822,z,3.842,.131,3.792,slate,ENAMEL)
    }
  }
}

