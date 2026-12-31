import {UNION_STONE,TILE_ROOF} from './building-masonry.js';
import {cappedHip} from './building-roof.js';
import {PI} from './geo.js';
import {sash,sconce} from './landmark-openings.js';
import {leafDoor,plaque,ivory,limestone} from './landmark-kit.js';
import {casement,shelf,metal,paint,quoins} from './landmark-masonry.js';
import {GLASS,ENAMEL,CUT_STONE,PAVING,GLASS_BLOCK,IRON_SASH} from './landmark-surfaces.js';

const wall=0xe6d7be,trim=0xe9dec6,block=0xded2bb,frame=0x95a095;
const aluminum=0xc3c8be;

export function glazedBay(m,x,y,z,w,h,n=3,doors=false,co=frame){
  const top=y+h;
  if(m.buildingLod){
    m.panel(x,y+h*.5,z+.122,w,h,0xe8ece6,IRON_SASH,3,3);
    return
  }
  const H=Math.min(2.44,h*.735);
  m.panel(x,y+h*.5,z+.028,w,h,0x353d3a);
  m.panel(x,y+(h+H)*.5,z+.067,w-.124,h-H-.103,0xd5dfdf,GLASS);
  if(doors){
    const count=w>4?4:2;
    for(let k=0;k<count;k++){
      const a=x+w*((k+.5)/count-.5),d=w/count;
      m.panel(a,y+H*.533,z+.077,d-.108,H*.907,0xe4e9e4,GLASS);
      m.box(a,y+.118,z+.112,d-.054,.195,.129,co,ENAMEL);
      m.box(a,y+.961,z+.111,d-.053,.131,.113,co,ENAMEL);
      m.box(a-d*.5,y+H*.5,z+.118,.095,H,.136,co,ENAMEL);
      const u=a+(k%2?-1:1)*(d*.5-.142);
      m.tube([u,y+.774,z+.233],[u,y+1.469,z+.233],.021,.021,0xd9dbd5,6,ENAMEL);
      for(const v of [.809,1.434])m.box(u,y+v,z+.177,.036,.036,.113,co,ENAMEL)
    }
    m.box(x,y+.036,z+.133,w,.067,.234,metal,ENAMEL)
  }else{
    const low=h*.154;
    m.box(x,y+low*.5,z+.069,w,low,.178,0x777f77,ENAMEL);
    m.panel(x,y+(H+low)*.5,z+.069,w-.136,H-low-.041,0xd2dfdd,GLASS);
    m.box(x,y+low,z+.144,w,.125,.181,co,ENAMEL);
    for(let j=1;j<n;j++){
      const u=x+w*(j/n-.5);
      m.box(u,y+H*.5,z+.087,.068,H,.091,co,ENAMEL)
    }
  }
  for(let j=1;j<n;j++)m.panel(x+w*(j/n-.5),y+(H+h)*.5,z+.112,.067,h-H,co,ENAMEL);
  for(const s of [-1,1])m.box(x+s*(w-.094)*.5,y+h*.5,z+.096,.101,h,.127,co,ENAMEL);
  for(const v of [y+H,top-.04]){
    m.box(x,v,z+.126,w,.118,.139,co,ENAMEL);
    m.panel(x,v-.074,z+.158,w,.033,0x41423c)
  }
}

// The Theater addition has a smooth, windowless stagehouse. Its curved
// auditorium roof slopes down toward Mendota and the glazed lake lounge.
export function theater(m,local,lod,w){
  local();
  m.box(-40.594,14.637,-31.913,27.172,25.456,13.984,wall,PAVING,1.299);
  m.box(-40.594,27.362,-31.913,27.68,.367,14.284,trim,CUT_STONE);
  m.box(-40.594,27.681,-31.913,25.859,.694,11.157,0x635f53,ENAMEL);
  cappedHip(m,-40.594,27.994,-31.913,26.174,11.453,1.046,0x94968f,TILE_ROOF,.966);
  m.box(-40.594,24.697,-31.913,27.248,.242,14.071,block,CUT_STONE);
  m.box(-39.806,9.852,-56.199,24.263,13.512,35.183,wall,PAVING,1.294);
  m.box(-39.806,16.377,-56.199,24.489,.372,35.632,0xa6a69c,ENAMEL);
  m.box(-36.102,9.145,-15.593,23.322,12.693,20.587,0xf6e9d2,UNION_STONE,3.412);
  cappedHip(m,-36.102,15.443,-15.593,23.923,21.204,3.395,0x96a28f,TILE_ROOF,.968);
  m.box(-37.82,6.846,-5.387,15.572,8.297,6.551,wall,UNION_STONE,3.32);
  m.box(-37.82,10.882,-5.387,15.648,.633,6.601,block,CUT_STONE);
  m.box(-22.811,8.974,-18.867,10.989,12.411,26.34,wall,PAVING,1.396);
  m.box(-22.811,14.239,-19.371,11.167,4.938,25.542,0xf4ede3,PAVING,1.392);
  m.box(-22.811,16.709,-19.371,11.446,.238,25.821,trim,CUT_STONE);
  // Flat-roofed vestibule and balcony wrapping the building on three sides.
  m.box(-41.212,3.555,-65.548,31.673,1.473,36.128,wall,PAVING,1.32);
  m.box(-39.271,3.469,-82.633,23.845,1.233,17.169,wall,PAVING,1.28);
  m.box(-51.799,6.788,-16.201,9.698,7.992,20.104,0xd1c7b1,PAVING,1.306);
  if(lod===2){
    sash(m,-35.839,12.938,-5.142,21.407,3.68,trim,16,6);
    sash(m,-22.726,9.493,-5.634,9.794,11.291,trim,16,2,3);
    local(PI);
    m.panel(39.172,1.929,91.412,23.166,3.752,trim,18,7);
    return
  }
  // West hyphen. The modern entrance has three pairs of glazed doors.
  m.box(-23.176,1.953,-5.023,8.42,3.633,1.807,0x576364,ENAMEL);
  for(let i=-1;i<=1;i++){
    const x=-23.214+i*2.621;
    glazedBay(m,x,.144,-4.055,2.569,3.315,2,true,0x8c9385);
    casement(m,x,11.363,-5.677,1.221,2.01,3,5,paint);
    casement(m,x,14.65,-6.582,1.268,1.134,3,3,paint)
  }
  for(const s of [-1,1]){
    casement(m,-23.229+s*2.308,4.217,-5.684,1.58,2.026,4,6,paint);
    casement(m,-23.229+s*2.308,7.463,-5.684,1.58,2.025,4,6,paint);
    quoins(m,-23.216+s*4.006,3.812,-5.68,10.176,.902)
  }
  m.box(-23.198,3.636,-4.227,9.21,.229,2.73,0x596664,ENAMEL);
  shelf(m,-23.203,14.098,-5.654,10.11,.648,limestone,1);
  if(!lod)plaque(m,'WISCONSIN UNION THEATER',-23.205,3.655,-2.806,6.867,.42);
  // Broad blank bay with a lower row of small windows on Langdon Street.
  for(let i=-4;i<=4;i++)casement(m,-37.796+i*1.528,.961,-1.972,1.021,1.648,3,5);
  for(let i=-2;i<=2;i++){
    const u=-36.165+i*4.236;
    for(let j=-1;j<=1;j++)casement(m,u+j*1.16,12.003,-5.258,.967,1.918,3,5)
  }
  for(let s of [-1,1]){
    quoins(m,-37.82+s*7.189,3.009,-2.081,7.704,1.116);
    quoins(m,-36.102+s*10.923,3.213,-5.261,11.189,1.323)
  }
  m.box(-37.819,2.883,-2.084,15.741,.225,.254,block,CUT_STONE);
  shelf(m,-37.805,11.047,-2.036,16.024,.683,trim,1);
  shelf(m,-36.101,15.284,-5.252,23.872,.782,trim,1);
  m.box(-50.639,4.084,-5.861,12.777,.234,1.639,0x8b938c,ENAMEL);
  m.panel(-51.024,7.18,-6.031,10.528,5.567,ivory,GLASS_BLOCK,49,26);
  m.box(-51.055,10.919,-6.148,11.351,.478,.431,trim,CUT_STONE);
  m.box(-40.566,26.09,-24.86,27.166,.195,.381,trim,CUT_STONE);
  if(!lod){
    for(let s of [-1,1])sconce(m,-23.195+s*4.383,2.137,-4.134,.697);
    // Louvered rooftop monitor on the Park Street side.
    m.box(-42.708,17.425,-15.796,5.237,1.444,8.628,0xe1dcc9,ENAMEL);
    m.box(-42.708,18.137,-15.796,5.566,.147,8.922,0x798477,ENAMEL)
  }
  local(PI/2);
  // Glass block lightbox at the southwest corner.
  m.box(-16.214,7.429,56.666,20.159,6.747,.302,block,PAVING,1.302);
  m.panel(-16.216,7.305,56.828,18.896,5.984,ivory,GLASS_BLOCK,83,27);
  m.box(-16.193,10.818,56.755,20.47,.379,.622,trim,CUT_STONE);
  m.box(-16.27,4.108,56.834,20.434,.259,1.136,0x909890,ENAMEL);
  m.box(-12.317,4.022,57.721,12.917,.087,2.744,0xd1d1c1,ENAMEL);
  for(const u of [-17.835,-13.136,-8.414]){
    for(const s of [-1,1])m.tube([u+s*1.974,6.71,56.886],[u,4.073,58.973],.031,.031,aluminum,6,ENAMEL);
    glazedBay(m,u,1.016,56.894,4.397,2.919,3,u!==-13.136)
  }
  m.panel(-15.801,17.584,45.359,7.744,1.111,metal,IRON_SASH,27,3);
  m.box(-31.856,26.161,54.203,14.073,.172,.254,trim,CUT_STONE);
  leafDoor(m,-34.661,.981,54.234,2.012,2.727,2,0x6f746e);
  if(!lod){
    m.box(-34.661,3.762,54.543,2.509,.168,.775,0x767d73,ENAMEL);
    sconce(m,-33.257,3.059,54.279,.661)
  }
  for(let i=0;i<8;i++)glazedBay(m,-81.194+i*4.238,-.023,57.091,4.116,3.94,3,i===1||i===7);
  m.box(-65.62,4.155,57.215,36.443,.352,1.583,trim,CUT_STONE);
  m.box(-65.606,4.389,57.402,36.599,.143,1.383,0x75847d,ENAMEL);
  m.box(-55.482,7.476,53.168,34.293,.291,3.457,0xd5d7cd,ENAMEL);
  m.panel(-56.332,5.738,51.979,29.211,2.076,lightWindow,IRON_SASH,32,4);
  m.box(-54.558,16.353,51.976,34.343,.261,.473,aluminum,ENAMEL);
  // North side. Glazing extends around the snowy-season lounge, with
  // slender steel piers stepping up the taller, faceted auditorium.
  local(PI);
  for(let i=0;i<6;i++){
    const u=29.413+i*3.899;
    glazedBay(m,u,-.049,91.271,3.823,3.907,3,i===2||i===4);
    if(!lod)m.box(u-1.947,1.981,91.318,.117,4.213,.238,aluminum,ENAMEL)
  }
  m.box(39.272,4.001,91.412,24.416,.294,1.338,trim,ENAMEL);
  m.box(39.272,4.209,91.486,24.488,.154,1.197,aluminum,ENAMEL);
  if(!lod){
    for(let k=0;k<=11;k++)m.box(27.431+k*2.168,4.834,91.169,.051,1.122,.057,metal,ENAMEL);
    for(let k=0;k<7;k++)m.panel(39.32,4.389+k*.157,91.207,23.89,k===6?.074:.03,aluminum,ENAMEL)
  }
  for(let i=-2;i<=2;i++){
    const x=39.807+i*4.714,z=74.891-i*i*.184;
    m.box(x,10.223,z-.996,4.765,12.421,2.075,block,PAVING,1.307);
    m.box(x+2.323,11.372,z+.193,.293,8.074,.478,0x9caaa5,ENAMEL);
    m.box(x,16.543,z,5.034,.279,.524,0x838e88,ENAMEL);
    m.box(x,7.533,z+1.111,5.129,.242,3.264,0xcdd3ce,ENAMEL);
    if(Math.abs(i)<2)glazedBay(m,x,4.312,z+.116,4.54,2.973,4,true)
  }
  m.box(39.827,26.777,39.013,27.334,.396,.469,trim,CUT_STONE);
  local(-PI/2);
  // A single long canopy faces east. Match each opening to its local
  // paving as the performance terrace ramps up to the theater.
  for(let i=0;i<8;i++){
    const u=51.002+i*3.999;
    const p=m.point(u,0,-24.731);
    const level=w.altitude(p[0],p[2])-5.519;
    glazedBay(m,u,level,-25.308,3.866,3.648-level,3,[0,3,6].includes(i));
    if(lod)continue;
    m.box(u-1.992,(3.652+level)*.5,-25.213,.144,3.673-level,.299,aluminum,ENAMEL);
    if(i%3===0)sconce(m,u-1.986,2.522,-25.043,.668)
  }
  m.box(65.141,3.867,-24.703,32.684,.463,2.172,trim,ENAMEL);
  m.box(65.141,4.148,-24.677,32.849,.149,2.358,0x889690,ENAMEL);
  m.box(55.822,7.494,-26.694,34.505,.324,3.489,aluminum,ENAMEL);
  m.box(55.822,7.654,-25.101,34.612,.119,.513,0x6a7671,ENAMEL);
  m.box(55.837,16.433,-27.651,35.519,.274,.529,0x929a96,ENAMEL);
  m.panel(67.891,5.725,-27.619,11.66,2.079,lightWindow,IRON_SASH,12,4);
  m.box(31.948,26.174,-26.991,14.031,.219,.372,trim,CUT_STONE);
  if(!lod){
    m.box(65.119,5.241,-24.438,32.832,.082,.104,aluminum,ENAMEL);
    for(let i=0;i<=16;i++)m.box(49.12+i*2,4.706,-24.459,.059,1.085,.074,metal,ENAMEL);
    for(let k=1;k<=6;k++)m.panel(65.129,4.234+k*.143,-24.426,32.242,.026,aluminum,ENAMEL)
  }
  // The enclosed staircase at the junction of the fly tower and gallery.
  m.box(44.171,3.547,-23.099,6.172,7.021,1.284,0x516464,ENAMEL);
  m.panel(44.149,3.648,-22.405,5.96,6.632,lightWindow,IRON_SASH,5,5);
  for(const a of [32.273,36.445,40.671,47.099])m.box(a,3.682,-22.838,.238,7.291,.668,trim,CUT_STONE);
  for(let i=0;i<=2;i++)glazedBay(m,33.74+i*2.79,.008,-22.964,2.689,3.183,2,i===1);
  m.box(39.781,3.302,-22.566,15.677,.194,1.111,aluminum,ENAMEL);
  m.box(39.659,7.215,-22.818,15.779,.229,1.439,aluminum,ENAMEL);
  m.panel(36.653,5.196,-22.859,8.564,3.676,lightWindow,IRON_SASH,6,3);
  local(PI);
  for(const x of [18.856,21.88]){
    casement(m,x,.866,32.199,1.294,1.879,3,5);
    for(let i=0;i<4;i++)casement(m,x,4.244+3.139*i,32.205,1.292,1.914,3,5)
  }
  shelf(m,20.326,14.218,32.245,6.463,.538,trim)
}
const lightWindow=0xe4e9e7;

