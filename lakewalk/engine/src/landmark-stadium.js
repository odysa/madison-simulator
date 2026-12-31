import {PI,TAU} from './geo.js';
import {arch,inscription,ivory} from './landmark-kit.js';

const stone=0xc8bba7,white=0xdad7c9,shadow=0x6f6b63,steel=0x595b56,
      red=0xae1f26,brick=0xc99987,rail=0x323333;
const x0=-1032,z0=778;

// The two grandstands bow away from the field along different curves.
// Each segment gets a local facade facing the street to align all its bays.
function facade(m,side,s){
  const edge=t=>(side<0?93.58:96.85)-.00177*t*t-.0069*Math.max(0,Math.abs(t)-55)**2;
  const a=edge(s-6),b=edge(s+6),d=Math.hypot(b-a,12);
  m.at(x0+side*(a+b)*.5,0,z0+s,Math.atan2(12,side*(b-a))+(side>0?PI:0));
  return d
}

function gate(m,h,lod,i){
  const y=h+3.067,r=3.26;
  m.panel(0,y-2.011,.086,r*2,4.025,0x282724);
  const count=lod===0?14:8;
  for(let j=0;j<count;j++){
    const pt=i=>[r*Math.cos(PI*i/count),y+r*Math.sin(PI*i/count),.084];
    m.tri([0,y,.084],pt(j),pt(j+1),0x282724)
  }
  arch(m,0,y,.112,r,.536,stone,count+1);
  for(let s of [-1,1]){
    m.panel(s*(r+.273),y-2.013,.185,.549,4.078,stone);
    if(lod===0){
      m.box(s*(r+.264),y,.234,.748,.226,.396,0xd6c9b3);
      m.box(s*(r+.267),h+.37,.213,.786,.79,.423,stone)
    }
  }
  if(lod===0){
    for(let j=-12;j<=12;j++){
      const x=j*.255,H=y+Math.sqrt(r*r-x*x);
      m.panel(x,(h+H)*.5-.22,.159,.074,H-h+.44,steel)
    }
    m.box(0,y,.207,6.548,.104,.146,steel);
    m.panel(0,h+1.312,.198,6.55,.086,steel);
    if(i%3===0){
      m.box(0,y-.542,.225,4.212,.807,.18,red);
      inscription(m,'WISCONSIN',0,y-.54,.337,3.497,.409,ivory,.126)
    }else if(i%2===0)m.panel(0,y-.662,.306,1.246,1.064,0xffffff,22)
  }
}

function west(m,w,lod){
  const y=26.141;
  for(let i=-8;i<=8;i++){
    const s=i*12,d=facade(m,-1,s),x=d*.5;
    // Below the steel rakers, a curved brick arcade meets the hill.
    const base=w.altitude(m.x,m.z)-.041;
    m.panel(0,17.067,0,d+.032,18.177,brick,7,d/2.41,7.54);
    m.panel(0,21.073,.043,d+.06,.253,stone);
    m.panel(0,25.476,.087,d+.08,.555,stone);
    m.panel(0,24.167,.056,d,.67,shadow);
    m.panel(0,26.111,.096,d+.03,.381,0x9f9588);
    m.box(-x,17.683,.157,1.258,16.946,.988,brick,7,2.6);
    m.box(-x,25.857,.184,1.622,.541,1.28,stone);
    if(lod<2){
      gate(m,base,lod,i);
      if(lod===0){
        m.box(-x,11.177,.38,1.532,4.546,.886,stone,10,4);
        m.box(-x,21.121,.18,1.461,.345,1.201,stone);
        m.box(-x,23.764,.363,1.343,1.997,.669,white);
        m.panel(-x,23.776,.711,1.195,1.841,0xd2c2a9);
        m.box(0,25.936,.27,d+.071,.376,.543,stone);
        for(let j=-5;j<=5;j++)m.panel(j*.85,23.037,.045,.569,1.777,0x3e3933);
        if(i%3===0){
          m.box(-x,19.479,.984,.186,9.17,.6,steel);
          m.panel(-x,19.47,1.388,2.122,7.963,0xffffff,20);
          m.box(-x,23.499,1.314,2.31,.081,.162,0xb99a66)
        }
      }
    }
    // Raked upper deck and structural bracing against a recessed concourse.
    const u=i===0?39.3:39.64+.048*Math.abs(s);
    const a=j=>39.5+.043*Math.abs(j);
    const p=(t,h,z)=>[t,h,z];
    m.quad(p(-x,25.953,-27.2),p(-x,a(s-6),0),p(x,a(s+6),0),p(x,25.953,-27.2),0xb7afa2,10,8,4);
    m.quad(p(-x,a(s-6)+.26,0),p(-x,26.212,-27.2),p(x,26.212,-27.2),p(x,a(s+6)+.26,0),0xb14542);
    m.panel(0,29.277,-14.236,d+.77,8.114,0x787069,10,d/3.1,2.4);
    m.quad(p(-x,a(s-6)-1.41,.03),p(x,a(s+6)-1.41,.03),p(x,a(s+6)+.08,.03),p(-x,a(s-6)+.08,.03),white);
    m.quad(p(-x,a(s-6)+.06,.03),p(x,a(s+6)+.06,.03),p(x,a(s+6)+.61,.03),p(-x,a(s-6)+.61,.03),red);
    m.box(0,25.933,-9.83,d+.817,.554,20.12,shadow);
    if(lod<2){
      const end=a(s-6)-.07;
      m.tube(p(-x,25.992,-1.343),p(-x,end-.36,-1.343),.597,.597,stone,4);
      m.tube(p(-x,25.99,-19.02),p(-x,end,-.02),.766,.766,stone,4);
      m.tube(p(-x,26.291,-.539),p(-x,end-5.619,-11.178),.348,.348,shadow,4);
      m.tube(p(-x,26.446,-1.085),p(x,u-1.819,-1.085),.221,.221,stone,4);
      m.tube(p(x,26.446,-1.085),p(-x,u-1.819,-1.085),.221,.221,stone,4);
      m.box(0,30.68,-1.083,d+.41,.527,.682,white);
      if(lod===0){
        m.box(0,27.411,-.254,d+.138,.114,.219,rail);
        for(let j=-4;j<=4;j++)m.box(j*d/9,26.795,-.261,.084,1.257,.083,rail);
        m.box(0,35.226,-1.148,d+.47,.368,.38,shadow);
        m.tube(p(-x,25.974,-25.979),p(-x,end+.615,.251),.482,.482,shadow,4)
      }
    }
  }
  // The press box crowns the middle of the upper deck.
  m.at(x0-88.869,0,z0+2.757,PI*.5);
  m.box(0,42.154,0,60.881,8.693,17.751,0xc3beb3,10,3.58);
  m.box(0,46.733,0,62.007,.673,18.593,white);
  m.panel(0,44.656,8.956,57.958,2.607,0xf4faff,18,18,1);
  m.box(0,41.111,9.204,61.712,3.619,.92,red);
  if(lod<2){
    inscription(m,'CAMP RANDALL STADIUM',0,41.163,9.753,49.33,1.949,ivory,.151);
    for(const j of [-1,1])m.panel(j*28.273,41.111,9.777,3.326,2.881,0xffffff,22)
  }
  m.box(0,38.978,8.664,62.089,.505,2.871,white);
  m.box(0,43.032,8.862,62.023,.383,1.894,white);
  if(lod===0){
    for(let j=-8;j<=8;j++)m.box(j*3.233,44.688,9.106,.164,2.848,.414,white)
  }
}

function east(m,lod){
  for(let i=-8;i<=8;i++){
    const d=facade(m,1,i*12),x=d*.5;
    m.panel(0,21.307,0,d+.031,36.188,brick,7,d/2.472,14.638);
    m.panel(0,11.099,.041,d-.227,6.127,0x473d38);
    m.panel(0,18.264,.072,d-.077,5.775,0xf2dacb,19,3);
    m.panel(0,30.314,.065,d-.181,15.194,0xe3ddd2,18,4,4);
    m.panel(0,39.392,.147,d+.225,1.336,white);
    m.box(-x,22.135,.041,1.027,35.79,.711,stone);
    m.box(0,40.104,-8.667,d+1.495,.394,19.254,white);
    m.panel(0,29.399,-17.912,d+.829,20.893,0xc7c0b5,142,3,5);
    if(lod<2){
      for(let k=0;k<=4;k++)m.box(0,22.629+3.881*k,.152,d+.107,.542,.47,0x9f9b92);
      m.box(0,14.649,.188,d+.041,.56,.77,stone);
      m.box(0,21.814,.248,d+.031,.432,.938,red);
      for(let j=-2;j<=2;j++)m.panel(j*1.906,10.969,.096,.126,6.373,steel);
      if(i%3===0)m.panel(-x,16.413,.531,2.273,8.474,0xffffff,20)
    }
    if(Math.abs(i)===7||i===0){
      m.box(0,24.206,.689,8.181,39.715,8.777,brick,7,2.378);
      m.panel(0,33.593,5.142,6.359,5.766,0xffffff,22);
      m.panel(0,19.137,5.16,6.53,19.671,0xe6e1da,18,3,5);
      m.box(0,44.184,.696,8.696,.624,9.35,stone)
    }
  }
}

function ends(m,lod){
  for(const sign of [-1,1]){
    const n=sign<0?16:14,cz=sign<0?-128:115;
    const point=(t,h)=>[78*t,h,cz-sign*(sign<0?32:19)*t*t];
    m.at(x0,0,z0);
    for(let i=0;i<n;i++){
      const a=i*2/n-1,b=(i+1)*2/n-1;
      m.quad(point(a,2),point(b,2),point(b,25.84),point(a,25.84),brick,7,4,10);
      m.quad(point(a,25.394),point(b,25.394),point(b,26.27),point(a,26.27),white);
      const origin=point(a,0),q=point(b,0);
      m.box(origin[0],15.362,origin[2],1.417,22.476,1.426,stone);
      if(lod<2){
        const d=Math.hypot(q[0]-origin[0],q[2]-origin[2]);
        m.at(x0+(origin[0]+q[0])*.5,0,z0+(origin[2]+q[2])*.5,Math.atan2(q[2]-origin[2],q[0]-origin[0])+(sign<0?PI:0));
        m.panel(0,20.794,.087,d-2.036,7.761,0xf4e1d5,19,2,1);
        m.panel(0,11.955,.072,d-2.288,7.054,rail);
        m.panel(0,16.526,.144,d+.033,.472,stone);
        for(let j=-5;j<=5;j++)m.panel(j*.618,11.959,.121,.106,7.067,steel);
        m.at(x0,0,z0)
      }
    }
  }
  m.at(x0,0,z0-119.669);
  m.box(0,33.686,0,35.549,16.728,6.41,0x2b2d2d);
  m.box(0,42.369,0,36.129,1.027,6.692,0xb9bbb7);
  m.panel(0,33.824,3.261,15.16,12.548,0xffffff,22);
  m.at(x0,0,z0-119.669,PI);
  m.panel(0,33.664,3.258,35.111,16.528,red);
  m.panel(0,35.21,3.299,12.774,10.579,0xffffff,22);
  if(lod<2)inscription(m,'WISCONSIN',0,28.171,3.324,21.881,1.623,ivory,.131);
  m.at()
}

function field(m,lod){
  m.at(x0,5.041,z0);
  m.box(0,-.036,0,64.917,.263,118.28,0x487740);
  // The lower seating bowl, including the sideline aisles.
  for(let i=0,n=48;i<n;i++){
    const a=TAU*i/n,b=TAU*(i+1)/n;
    const p=(t,f)=>[Math.sin(t)*(34.271+43.78*f),1.081+19.858*f,Math.cos(t)*(68.8+49.8*f)];
    m.quad(p(a,1),p(b,1),p(b,0),p(a,0),i%3?0xa04b45:0xb3574f);
    // Close the front of the sloped seating all the way to the turf.
    const u=p(a,0),v=p(b,0);
    m.quad(u,v,[v[0],-.94,v[2]],[u[0],-.94,u[2]],0x813b35);
    if(lod===0)m.quad(p(a,1),p(a+.009,1),p(a+.017,0),p(a,0),stone)
  }
  if(lod!==0)return;
  m.box(0,.113,0,48.918,.041,109.73,0x50884c);
  for(let j=-10;j<=10;j++)m.box(0,.144,j*4.572,48.917,.019,.102,0xdedfcc);
  for(let s of [-1,1]){
    m.box(s*24.384,.141,0,.146,.048,109.746,white);
    m.box(0,.146,s*50.287,48.634,.059,8.926,red);
    m.cyl(0,1.628,s*55.109,.109,3.146,0xfdec79,6);
    m.box(0,3.142,s*55.109,5.755,.107,.143,0xfdec79);
    for(let j of [-1,1])m.cyl(j*2.816,7.342,s*55.109,.071,8.477,0xffed6c,6)
  }
}

export function stadium(m,b,w,lod){
  field(m,lod);
  west(m,w,lod);
  east(m,lod);
  ends(m,lod)
}
