// At University Square the 3DEP survey resolves three towers and the shared
// retail podium. Street study, 333 East Campus Mall and its cantilevered flag:
// https://news.wisc.edu/content/uploads/2021/06/CAVR_tour_guides21_8316.jpg
// https://news.wisc.edu/content/uploads/2024/08/Aerial-Southeast-neighborhood-2023-10-22JM-4476.jpg
import {capitals,ENAMEL,GRANITE,PAINTED_SASH,CUT_STONE,LOUVRES,MILK_GLASS} from './landmark-surfaces.js';
import {facade,threshold,face,glazing,blade,belt,recess,doors,canopy,graniteBase,shelf,sign} from './landmark-corridor-kit.js';
import {entrance} from './street-kit.js';

const cream=0xdfd1b8,steel=0xabadab,slate=0x4f5555,silver=0xd5d3c8,
  red=0x8b1b28,copper=0xb57558,glass=0xa6c6d5,brick=0xf4dcd1;
const platform=11.722,angle=.018;
function address(m,x,y,z,h,tint){
  for(const k of [-1,0,1])for(const s of [-1,1]){
    const p=(a,r)=>[x+h*(.716*k+r*Math.cos(a)),y+h*s*(.218+r*Math.sin(a)),z];
    for(let j=0;j<10;j++){
      const a=-1.55+.401*j,b=a+.401;
      m.quad(p(a,.167),p(a,.273),p(b,.273),p(b,.167),tint,ENAMEL)
    }
  }
}
function bladeFlag(m,x){
  const old=[m.x,m.y,m.z,Math.atan2(m.sin,m.cos)];
  const location=m.point(x,7.683,1.221);
  for(const side of [-1,1]){
    m.at(...location,old[3]+side*Math.PI/2);
    m.panel(0,0,.021,1.634,6.372,0xfef9ed,CUT_STONE);
    const first=m.tile.length;
    capitals(m,'WISCONSIN',-.856,0,.043,4.166,.453,red);
    const p=m.point(0,0,.043),{x:ox,y,z,cos,sin}=m;
    const rotate=(m,end)=>{
      for(let j=first*3;j<3*end;j+=3){
        const u=(m.pos[j]-p[0])*cos+(m.pos[j+2]-p[2])*sin,v=m.pos[j+1]-p[1];
        m.pos[j]=ox-v*cos-.043*sin;m.pos[j+1]=y+u;m.pos[j+2]=z-v*sin+.043*cos
      }
    };
    if(m.editVertices)m.editVertices(first,'rotate',[...p,cos,sin,ox,y,z,.043],rotate);
    else rotate(m,m.tile.length);
    for(let k=0;k<20;k++){
      const a=k*Math.PI/10,b=a+Math.PI/10;
      const at=t=>[Math.cos(t)*.684,2.104+Math.sin(t)*.831,.049];
      m.tri([0,2.104,.049],at(a),at(b),red)
    }
    capitals(m,'W',0,2.112,.082,1.08,.85,0xfff2d9)
  }
  m.at(...old);
  for(const y of [4.463,10.917])m.box(x,y,1.121,.112,.126,2.093,steel,ENAMEL)
}
function studentServices(m,{len:a,level,foot}){
  const g=level(a/2),near=!m.buildingLod,back=near?-1.381:0;
  const l=.998,r=a-.997,c=a*.5;
  face(m,0,a,foot,g,slate,GRANITE);
  blade(m,l*.5,l,g,platform,.119,cream,10,0,back);
  blade(m,r+l*.5,l,g,platform,.119,cream,10,back,0);
  glazing(m,l,r,g,g+4.265,back,6,3,0xdde2da,PAINTED_SASH);
  glazing(m,l,r,g+4.265,platform,back,6,2,glass,PAINTED_SASH);
  doors(m,c,g-.035,back,2,steel);
  if(!near)return;
  threshold(m,level,.018,a-.018,back,2.934,g);
  shelf(m,l,r,platform,back,.138,slate,false,ENAMEL);
  canopy(m,l,r,g+4.144,back,.028,copper,slate,.555);
  bladeFlag(m,l*.607);
  address(m,l*.5,g+2.685,.183,.39,red);
  address(m,c,g+2.872,back+.16,.278,cream);
  for(const [k,x] of [.501,a-.501].entries()){
    const w=1.033,px=k?a-w*.5:w*.5;
    blade(m,px,w,foot,g+.478,.155,steel,GRANITE,k?back:0,k?0:back);
    for(let y=1.345;y<11.7;y+=1.564)face(m,x-.478,x+.478,y,y+.037,slate,0,.136)
  }
}

function arcade(m,i,{len:a,level,foot}){
  const near=!m.buildingLod,front=[0,1,7,18,26].includes(i);
  const n=Math.max(1,Math.round(a/7.522)),dx=a/n,g=level(a/2);
  const back=near?-.603:0;
  if(i===24){studentServices(m,{len:a,level,foot});return}
  if(!front||m.buildingLod===2){
    face(m,0,a,foot,g+.542,slate,GRANITE);
    if(a<3.067)face(m,0,a,g+.542,platform,cream,10);
    else{
      glazing(m,0,a,g+.542,platform,0,Math.round(a/1.383),5,glass);
      face(m,0,a,4.347,4.862,copper,ENAMEL,.151)
    }
    return
  }
  const entryIndex=i===7?Math.floor(n*.281):Math.floor(n*.5);
  for(let j=0;j<n;j++){
    const l=j*dx,r=l+dx,x=(l+r)/2,G=level(x)-.02;
    const entry=j===entryIndex,sill=G+(entry?0:.422);
    graniteBase(m,l,r,foot,sill);
    glazing(m,l,r,sill,4.23,back,5,2,0xd4dcd7);
    if(entry){
      doors(m,x,G,back,2,steel);
      if(i===7)entrance(m,'Fresh Madison Market',x,G,back);
      else if(i===1)entrance(m,'University Square',x,G,back)
    }
    if(!near)continue;
    for(let q=1;q<5;q++){
      const u=l+q*dx/5;
      if(!entry||Math.abs(u-x)>2.031)blade(m,u,.072,sill,4.23,back+.116,steel,ENAMEL,back)
    }
    if(entry)threshold(m,level,l,r,back,1.95,sill);
    else shelf(m,l,r,sill,back,.008,0xb2ada3,true,10);
    belt(m,l,r,3.252,3.339,back+.141,steel,ENAMEL,back);
    // Warm recessed interior ceiling lightbar for realistic evening retail glow.
    m.panel(x,3.16,back+.06,dx-.58,.085,0xffe4ad,MILK_GLASS);
    if(!entry)face(m,l,r,.581,.788,0x373431,ENAMEL,back+.027)
  }
  glazing(m,0,a,4.23,platform,back,n*5,4,glass,PAINTED_SASH);
  for(let k=0;k<=n;k++){
    const leftBack=k===0?0:back,rightBack=k===n?0:back;
    const x=k===0?.268:k===n?a-.268:k*dx;
    blade(m,x,.536,foot,platform,.09,steel,10,leftBack,rightBack);
    if(near){
      const w=k===0||k===n?.5725:.609,px=k===0?w*.5:k===n?a-w*.5:x;
      blade(m,px,w,foot,level(x)+.504,.138,0x928b7d,GRANITE,leftBack,rightBack)
    }
  }
  belt(m,0,a,8.438,8.782,.218,slate,ENAMEL,back);
  if(near){
    // Copper retail arcade canopy: bottom = 3.954 m (>= 2.65 m), top = 4.421 m.
    // All tenant signs sit cleanly above at y = 4.78 m (bottom = 4.48 m >= 4.421 + 0.05 m).
    canopy(m,.004,a-.004,4.187,back,1.794,copper,0xd89e79,.467);
    if(i===7){
      sign(m,'FRESH MADISON MARKET',(entryIndex+.5)*dx,4.78,1.751,Math.min(a,8.8),0x214a32,0xf6f0dd,.336);
      if(n>=4)sign(m,'DELI  GROCERY',(n-1.5)*dx,4.78,1.751,Math.min(dx*1.5,6.8),0x2d4a38,0xf6f0dd,.30)
    }else if(i===1){
      const tenants=[
        [0.8,'LUCKY APARTMENTS',0x2b2826,0xf4d896,6.8],
        [2.6,'UW CREDIT UNION',0x1d3557,0xf6f0dd,7.2],
        [entryIndex+.5,'UNIVERSITY SQUARE',0x473c35,0xf6f0dd,8.6],
        [n-1.2,'CAMPUS CAFE',0x3a261e,0xf4ddb0,6.2]
      ];
      for(const [bayIdx,label,bg,fg,w] of tenants){
        const sx=bayIdx*dx;
        if(sx-w/2>.2&&sx+w/2<a-.2)sign(m,label,sx,4.78,1.751,w,bg,fg,.32)
      }
    }else if(i===26){
      sign(m,'UNIVERSITY SQUARE',(entryIndex+.5)*dx,4.78,1.751,Math.min(a,8.726),0x473c35,0xf6f0dd,.336)
    }
    for(let q=1;q<n;q++)m.tube([q*dx,5.896,.115],[q*dx,4.392,1.581],.042,.042,slate,4)
  }else face(m,0,a,4.008,4.492,copper,ENAMEL,.151)
}
function service(m,i,{len:a,level,foot}){
  const near=!m.buildingLod,n=Math.max(1,Math.round(a/7.779)),dx=a/n;
  const positions=i===17?[[32.61,40.77],[55.997,60.221]]:i===10?[[5.32,14.471],[17.48,21.67]]:[];
  let l=0;
  const head=4.773;
  for(const [start,end] of [...positions,[a,a]]){
    const y=level((l+start)/2)+.672;
    graniteBase(m,l,start,foot,y);
    face(m,l,start,y,head,brick,7,0,1.417);
    if(start-l>4.185){
      const L=l+1.149,R=start-1.149;
      const width=Math.max(1,Math.round((R-L)/1.519));
      glazing(m,L,R,y+.312,head-.772,.071,width,2,0xb3bdbe);
      if(near){
        belt(m,L-.076,R+.076,y+.113,y+.358,.139,cream);
        belt(m,L-.076,R+.076,head-.886,head-.652,.143,slate,ENAMEL);
        for(let j=1;j<width;j+=2)blade(m,L+j*(R-L)/width,.149,y+.332,head-.713,.133,slate,ENAMEL)
      }
    }
    if(start===a)break;
    const back=near?-.776:0,g=level((start+end)*.5);
    face(m,start,end,foot,g,slate,GRANITE);
    recess(m,start,end,g,head,-back,cream,10);
    face(m,start,end,g,head,0x68655e,LOUVRES,back);
    if(near){
      glazing(m,start+.327,end-.327,g+1.76,g+2.158,back+.04,Math.round(end-start),1,glass);
      for(const x of [start,end])blade(m,x,.224,foot,head,.078,silver,10,back)
    }
    l=end
  }
  face(m,0,a,head,platform,brick,7,0,1.376);
  if(a>5.1){
    glazing(m,.63,a-.63,6.513,9.824,.051,n*5,2,glass);
    for(let j=1;j<n;j++)blade(m,dx*j,1.072,6.393,10.143,.132,brick,7)
  }
  if(near)belt(m,0,a,head,5.134,.531,steel,10)
}

function block(m,b,x,z,w,d,top,kind){
  const hw=w/2,hd=d/2,base=platform-.04;
  const residential=kind===1,south=kind===2;
  const head=south?40.437:top-3.079;
  for(let i=0;i<4;i++){
    const a=angle+i*Math.PI/2,r=i%2?hd:hw,t=i%2?hw:hd;
    m.at(x-r*Math.cos(a)-t*Math.sin(a),b[3],z-r*Math.sin(a)+t*Math.cos(a),a);
    const len=2*r,n=Math.max(2,Math.round(len/4.964));
    if(m.buildingLod===2||residential){
      m.panel(r,(head+base)/2,0,len,head-base,0xf4dfd7,129,n,Math.round((head-base)/3.318));
      if(!m.buildingLod){
        for(let k=1;k<n;k+=4)blade(m,len*k/n,1.353,base,head,.227,cream,10);
        if(i%2===0)for(let h=base+3.279;h<head;h+=3.279)belt(m,0,len,h-.083,h+.105,.231,silver,ENAMEL)
      }
    }else{
      glazing(m,0,len,base,head,0,n*3,16,glass,PAINTED_SASH);
      for(let j=0;j<=n;j++){
        const width=j===0||j===n?.91:len/n*(south?.483:.304);
        const x=j===0?width/2:j===n?len-width/2:j*len/n;
        blade(m,x,width,base,head,.228,brick,7);
        if(!m.buildingLod&&south){
          face(m,x-width/2-.081,x-width/2+.07,base,head,cream,ENAMEL,.249);
          face(m,x+width/2-.07,x+width/2+.081,base,head,cream,ENAMEL,.249)
        }
      }
      belt(m,0,len,base,base+.522,.251,silver,ENAMEL)
    }
    glazing(m,0,len,head,top,0,n*4,south?4:2,0x95adbc,PAINTED_SASH);
    if(m.buildingLod!==2){
      belt(m,0,len,head-.168,head+.267,.343,silver,ENAMEL);
      belt(m,0,len,top-.191,top+.139,.353,silver,ENAMEL)
    }
  }
  m.at(x,b[3],z,angle);
  m.box(0,top-.038,0,w+.113,.237,d+.118,slate,10,3.113,true);
  if(m.buildingLod!==2){
    m.box(0,top+.673,0,w*.378,1.379,d*.472,steel,10,3.613,true);
    m.box(0,top+1.4,0,w*.38,.107,d*.475,slate,ENAMEL)
  }
}
export function universitySquare(m,b,w,lod){
  m.flat(b[6],b[3]+platform,0x97938e,10,4.281);
  for(let i=0;i<b[6][0].length/2;i++){
    const wall=facade(m,b,w,i);
    if(i>=8&&i<=17&&wall.len>3.173)service(m,i,wall);
    else arcade(m,i,wall);
    if(lod!==2&&wall.len>2.35)belt(m,0,wall.len,platform-.461,platform+.114,.238,silver,10)
  }
  block(m,b,131.945,449.025,91.515,24.421,42.701,1);
  block(m,b,179.214,488.046,21.257,96.583,42.411,1);
  block(m,b,128.547,518.119,62.741,33.979,49.317,2);
  block(m,b,90.224,517.096,10.902,36.276,40.059,0);
  block(m,b,119.691,495.774,79.189,10.611,20.188,0);
}

