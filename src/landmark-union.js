import {UNION_STONE,TILE_ROOF} from './building-masonry.js';
import {cappedHip} from './building-roof.js';
/**
 * Memorial Union. The two Renaissance pavilions bracket a real loggia on
 * Langdon Street. The lake front has a rotunda over a wider curved balcony,
 * the Commons over a glazed cafeteria, and a lower Theater promenade.
 * Proportions follow the National Register photo survey, plans and 3DEP.
 */
import {PI} from './geo.js';
import {rotunda} from './union-rotunda.js';
import {commonsFront,monitor,galleryEave,galleryGlazing} from './union-commons.js';
import {shade} from './mesh.js';
import {unionBase,unionAxis as center} from './portico-floor.js';
import {pavilionFoot,approach,vault} from './portico-union.js';
import {colonnade,arch,leafDoor,steps,plaque,ivory,limestone} from './landmark-kit.js';
import {sash,sconce,leader} from './landmark-openings.js';
import {balustrade,casement,halfLight,metal,paint,green,pots,quoins,shelf} from './landmark-masonry.js';
import {GLASS,ENAMEL,BRONZE,CUT_STONE,PAVING,MILK_GLASS,IRON_SASH,
  COLUMN,CREST,TYMPANUM,GRILLE,BALUSTER} from './landmark-surfaces.js';
import {theater,glazedBay} from './landmark-theater.js';
import {angledPennant,hangingBanner,CLOTH_HANGING_TILE} from './flag-cloth.js';
import {rgb} from './mesh.js';

const {x:X,y:Y,z:Z,a:A}=unionBase;
const wall=0xf5e3c6,trim=0xe3d4b9,base=0xcbbaa0,slate=0x849489,light=0xf3e9d9;
const terrace=-1.24,platform=3.114;

export function union(m,b,w,lod){
  const local=(a=0)=>m.at(X,Y,Z,A+a);
  // Use the outer surveyed ring. Its nested courtyard is covered by a
  // public terrace at the height of the second-floor meeting rooms.
  m.at();
  const p=b[6][0],cap=Y+2.876;
  for(let j=p.length-2,i=0;i<p.length;j=i,i+=2){
    const x=p[i],z=p[i+1],a=p[j],d=p[j+1],len=Math.hypot(a-x,d-z);
    if(len<.012)continue;
    // The Rathskeller bay has real openings. Keep the mapped floor slab
    // and replace just the backing wall along this arc at the two near LODs.
    if(lod<2&&Math.max(z,d)<62.1&&Math.min(x,a)>2.13&&Math.max(x,a)<27.23)continue;
    m.quad([x,.103,z],[a,.103,d],[a,cap,d],[x,cap,z],base,PAVING,len/1.165,(cap-.103)/1.165)
  }
  m.flat([p],cap,0xd4c3a9,PAVING,1.667);
  local();
  // Main block, green tiled roofs, paired chimney pots.
  m.box(center,10.216,-18.873,34.27,14.89,26.826,wall,UNION_STONE,3.518);
  m.box(center,17.751,-18.89,35.211,.537,27.57,trim,CUT_STONE);
  cappedHip(m,center,18.018,-18.897,35.473,27.926,4.842,slate,TILE_ROOF,.99);
  for(const s of [-1,1]){
    m.box(center+s*12.585,8.635,-3.689,9.02,11.815,7.073,wall,UNION_STONE,3.529);
    m.box(center+s*12.585,8.615,-32.385,9.048,11.779,5.207,wall,UNION_STONE,3.535);
    if(lod<2){
      pots(m,center+s*5.632,19.793,-10.176);
      pots(m,center+s*5.703,20.081,-27.102)
    }
  }
  // East pavilion and recessed connector to the main block.
  m.box(36.86,8.616,-26.48,19.772,11.733,43.875,wall,UNION_STONE,3.529);
  m.box(23.481,8.603,-19.881,13.814,11.73,29.081,wall,UNION_STONE,3.529);
  cappedHip(m,36.843,14.42,-26.491,20.799,44.845,3.376,slate,TILE_ROOF,.949);
  if(lod<2)monitor(m,lod);
  m.box(22.146,12.54,-11.846,10.31,3.65,12.978,0xe6decf,PAVING,1.141);
  theater(m,local,lod,w);
  local();
  if(lod===2){
    sash(m,center,8.36,.052,33.641,10.887,0xf9ede1,19,9,2);
    sash(m,center,15.47,-5.36,33.594,3.819,light,16,11);
    sash(m,36.878,8.692,-4.45,19.539,11.003,light,16,5,3);
    local(PI);
    sash(m,-center,9.427,35.333,33.985,12.492,light,16,9,3);
    sash(m,-36.876,8.691,48.501,19.534,11.041,light,16,5,3);
    m.cyl(-center,9.166,33.402,5.212,13.126,trim,14,5.212,PAVING);
    m.oval(-center,15.657,33.401,5.176,1.516,5.176,0x899789,12,4,14,.5);
    m.panel(-34.21,.728,58.998,40.76,3.951,light,18,10);
    m.at();
    return
  }
  streetFront(m,local,lod,w);
  lakeFront(m,local,lod);
  commons(m,local,lod);
  m.at()
}

function endPavilion(m,x,z,lod,north=false){
  const bottom=north?2.988:3.108;
  shelf(m,x,bottom,north?z:-.006,9.087,.471,trim);
  if(!north)pavilionFoot(m,x);
  for(const s of [-1,1])quoins(m,x+s*3.876,bottom,z,10.916,1.169);
  for(const s of [-1,1]){
    const u=x+s*1.519;
    portrait(m,u,z);
  }
  shelf(m,x,10.179,z,7.044,.395,trim,1);
  if(!lod){
    for(let i=-2;i<=2;i++){
      const u=x+i*1.349;
      m.panel(u,10.768,z+.057,1.278,.672,0xab9b84,CUT_STONE);
      m.panel(u,10.763,z+.075,1.169,.565,trim,CUT_STONE)
    }
  }
  for(let i=-1;i<=1;i++)casement(m,x+i*1.633,11.185,z,1.287,2.088,3,5,paint);
  m.box(x,14.076,z-.846,9.067,.775,1.827,trim,PAVING,1.314);
  shelf(m,x,14.51,z,9.627,.836,trim,2);
  if(north){
    // Glass-clad roof enclosures installed on the reading room pavilions.
    m.box(x,15.827,z-1.362,8.78,2.617,2.574,0x6c7573,ENAMEL);
    m.panel(x,15.829,z-.019,8.644,2.522,0xe9f0ee,GLASS);
    for(let i=-3;i<=3;i++)m.panel(x+i*1.404,15.839,z+.023,.102,2.637,light,ENAMEL);
    m.panel(x,16.591,z+.032,8.635,.128,light,ENAMEL);
    m.box(x,17.194,z-1.036,8.977,.173,2.739,0xe1e1d4,ENAMEL)
  }
}

// The paired arches at each corner are blind panels carved with a staff
// and wings. The actual multi-pane opening sits immediately below.
function portrait(m,x,z){
  casement(m,x,4.395,z,1.603,2.493,4,6,paint,true);
  if(m.buildingLod)return;
  const spring=7.392;
  for(const s of [-1,1]){
    const u=x+s*1.32;
    m.box(u,5.314,z+.09,.177,4.209,.189,trim,CUT_STONE);
    m.box(u,7.378,z+.107,.346,.138,.281,light,CUT_STONE)
  }
  // The staff and wings stand in shallow relief against the same stone.
  // A flush backing prevents the free-standing carving casting a second
  // silhouette on a wall ten centimetres behind it.
  const backing=i=>[x+1.216*Math.cos(i*PI/13),spring+1.216*Math.sin(i*PI/13),z+.086];
  for(let i=0;i<13;i++)m.tri([x,spring,z+.086],backing(i),backing(i+1),base,CUT_STONE);
  m.panel(x,8.008,z+.094,2.287,1.314,trim,TYMPANUM);
  arch(m,x,spring,z+.072,1.213,.211,trim,13);
  m.box(x,8.818,z+.195,.352,.413,.247,light,CUT_STONE);
  m.box(x,7.312,z+.126,2.316,.147,.234,trim,CUT_STONE);
  m.box(x,4.04,z+.06,2.22,.108,.224,trim,CUT_STONE)
}

function streetFront(m,local,lod,w){
  local();
  for(const s of [-1,1])endPavilion(m,center+s*12.585,-.148,lod);
  // The shaded recess below the second-floor balcony.
  const wallZ=-5.452,pitch=3.056,z=-1.093,spring=6.882;
  m.box(center,5.922,wallZ+.029,16.443,5.99,.286,0xb6a78e,PAVING,1.222);
  m.box(center,2.994,-2.534,16.315,.345,5.936,trim,PAVING,1.419);
  m.box(center,8.726,-3.273,16.363,.412,4.951,0xd6c4a1,CUT_STONE);
  for(let i=-2;i<=2;i++){
    const x=center+i*pitch;
    if(Math.abs(i)<2){
      leafDoor(m,x,platform+.033,wallZ+.286,2.114,2.645,2,green);
      m.panel(x,6.154,wallZ+.311,2.125,.697,0xcad0c6,IRON_SASH,6,2)
    }else casement(m,x,3.483,wallZ+.238,2.096,3.051,5,7,green,true);
    halfLight(m,x,6.55,wallZ+.292,1.07,0xb8a686,green,6);
    loggiaArch(m,x,spring,z,pitch,lod);
    if(!lod)vault(m,x,spring,z,pitch,i);
    if(!lod&&(i%2===0)){
      const p=z-1.446;
      m.cyl(x,7.72,p,.021,1.601,metal,6);
      m.cyl(x,6.768,p,.161,.581,0xffe4a1,8,.201,MILK_GLASS);
      m.cyl(x,7.157,p,.246,.207,metal,8,.116,BRONZE);
      m.cyl(x,6.397,p,.046,.177,metal,8,.196,BRONZE);
      for(let k=0;k<8;k++){
        const a=k*PI/4,u=Math.sin(a),v=Math.cos(a);
        m.tube([x+u*.164,6.472,p+v*.164],[x+u*.207,7.063,p+v*.207],.014,.016,metal,4)
      }
    }
  }
  // Smooth limestone shafts on this balcony, with no deep flutes.
  const start=m.tile.length;
  colonnade(m,center,platform+.037,z,pitch*5,6,spring-platform,.244,trim,lod);
  for(let i=start;i<m.tile.length;i++)if(m.tile[i]===COLUMN)m.tile[i]=CUT_STONE;
  m.box(center,8.542,z,16.17,.458,.711,limestone,CUT_STONE);
  shelf(m,center,8.831,z,16.398,.907,trim,1);
  balustrade(m,center,8.949,z+.144,15.749,5,true);
  if(!lod){
    for(let i=-2.5;i<=2.5;i++){
      const u=center+i*pitch;
      m.cyl(u,6.67,z,.263,.11,trim,12,.318,CUT_STONE);
      m.box(u,5.245,wallZ+.391,.306,3.938,.327,base,CUT_STONE);
      for(const [r,d,co] of [[.327,.043,trim],[.275,.052,0x9d8a73],[.261,.056,base],[.049,.081,ivory]]){
        m.tube([u,7.981,z+.289],[u,7.981,z+.381+d],r,r,co,14,CUT_STONE,1,true)
      }
    }
  }
  for(let i=-2;i<=2;i++){
    const x=center+i*2.848;
    casement(m,x,9.382,wallZ,1.753,2.783,4,6,paint,true);
    shelf(m,x,12.648,wallZ+.146,2.622,.586,trim,2)
  }
  for(let i=-5;i<=5;i++)casement(m,center+i*2.884,13.662,wallZ,1.478,2.224,4,5,green);
  for(let i=-2.5;i<=2.5;i++)m.box(center+i*2.848,10.938,wallZ+.208,.236,3.555,.472,limestone,COLUMN);
  shelf(m,center,17.671,wallZ,35.624,1.279,trim,1);
  // The same pairs of carved windows return along both sides.
  for(const s of [-1,1]){
    local(-s*PI*.5);
    const outward=17.095+center*s;
    portrait(m,s*2.616,outward);
    casement(m,s*2.616,11.187,outward,1.278,2.083,3,5);
    shelf(m,s*2.823,14.497,outward,5.823,.821,trim,2);
    casement(m,s*2.806,-.612,outward,1.121,2.334,3,5,green);
    shelf(m,s*2.964,3.1,outward,5.697,.474,trim)
  }
  local();
  approach(m,w)
}

function loggiaArch(m,x,spring,z,pitch,lod){
  // The soffit, face and moulding have a common angular subdivision so
  // their meeting edge remains clean looking up from the stair.
  const n=lod?7:16,r=pitch*.5-.221;
  const P=(a,d,h)=>[x+Math.cos(a)*r,spring+(h===undefined?Math.sin(a)*r:h),z+d];
  const edge=(a,w,d)=>[x+Math.cos(a)*(r+w),spring+Math.sin(a)*(r+w),z+d];
  for(let i=0;i<n;i++){
    const a=i*PI/n,b=(i+1)*PI/n;
    m.quad(P(a,.347),P(a,.347,1.538),P(b,.347,1.538),P(b,.347),trim,CUT_STONE);
    const depth=lod?.347:.425;
    m.quad(P(a,-.344),P(a,depth),P(b,depth),P(b,-.344),base,CUT_STONE);
    if(!lod){
      m.quad(P(a,depth),edge(a,.156,depth),edge(b,.156,depth),P(b,depth),
        shade(light,1-.048*(i%2)),CUT_STONE);
      m.quad(edge(a,.156,depth),edge(a,.177,.347),edge(b,.177,.347),edge(b,.156,depth),base,CUT_STONE);
      m.quad(edge(a,.031,.429),edge(a,.047,.429),edge(b,.047,.429),edge(b,.031,.429),0x978566,CUT_STONE)
    }
  }
  for(const s of [-1,1])m.box(x+s*(pitch*.5-.111),spring+.723,z,.224,1.474,.688,trim,CUT_STONE);
  if(lod)return;
  // Flared consoles at the crown of each opening carry three rounded
  // lobes. Draw the two receding channels down the curved face.
  const profile=[[-.026,.137,.536],[.062,.136,.576],[.123,.144,.541],
    [.284,.182,.637],[.431,.197,.648],[.489,.191,.589]];
  for(let i=1;i<profile.length;i++){
    const [y,u,d]=profile[i-1],[h,v,t]=profile[i];
    const a=s=>[x+s*u,spring+r+y,z+d],b=s=>[x+s*v,spring+r+h,z+t];
    m.quad(a(-1),a(1),b(1),b(-1),i===2?base:trim,CUT_STONE);
    for(const s of [-1,1]){
      const c=[x+s*u,spring+r+y,z+.346],f=[x+s*v,spring+r+h,z+.346];
      m.quad(...(s>0?[a(s),c,f,b(s)]:[c,a(s),b(s),f]),base,CUT_STONE);
      const lo=s*.333-.078,hi=s*.333+.078;
      const channel=([x,y,z])=>[x,y,z+.006];
      m.quad(...[a(lo),a(hi),b(hi),b(lo)].map(channel),0x8f8169,CUT_STONE)
    }
  }
  m.box(x,spring+r-.053,z+.462,.287,.088,.192,light,CUT_STONE)
}

// The three long gallery walls deviate slightly from a right angle. Place
// the glass on the mapped edges so even a close approach clears the posts.
function faceSegment(m,local,left,right){
  const [x,z]=left,[X,Z]=right;
  local(PI);
  const p=m.point((x+X)*.5,0,(z+Z)*.5);
  m.at(...p,A+PI+Math.atan2(Z-z,X-x));
  return Math.hypot(X-x,Z-z)
}

function lakeFront(m,local,lod){
  local(PI);
  const x=-center;
  for(const s of [-1,1]){
    endPavilion(m,x+s*12.585,34.997,lod,true);
    const u=x+s*6.518;
    m.box(u,8.694,33.682,3.285,11.577,2.653,wall,UNION_STONE,3.518);
    leafDoor(m,u,2.988,35.044,1.523,2.448,2,green);
    casement(m,u,5.526,35.064,1.536,1.807,4,4,paint);
    casement(m,u,10.154,35.076,1.526,2.728,4,6,paint);
    shelf(m,u,9.239,35.064,3.396,.286,trim);
    m.box(u,15.507,33.435,3.44,4.911,3.465,wall,UNION_STONE,3.31);
    m.box(u,17.978,33.54,3.612,.173,3.403,base,CUT_STONE);
    quoins(m,u+s*1.319,3.037,35.177,14.892,.732)
  }
  m.box(x,16.972,33.613,10.633,2.713,3.467,wall,UNION_STONE,3.438);
  m.box(x,18.351,33.631,10.816,.238,3.61,trim,CUT_STONE);
  m.box(x,2.776,36.158,20.543,.398,3.676,trim,PAVING,1.289);
  rotunda(m,local,lod);
  local(PI);
  // The glazed entrance in the east connector leads down to the terrace.
  m.box(-20.174,8.569,32.311,6.531,11.722,5.289,wall,UNION_STONE,3.484);
  for(let j=-1;j<=1;j++){
    casement(m,-20.189+j*1.809,4.127,34.961,1.204,5.776,3,9,green);
    casement(m,-20.189+j*1.809,11.738,34.961,1.233,1.872,3,4)
  }
  shelf(m,-20.178,14.403,35.042,6.603,.518,trim);
  faceSegment(m,local,[-13.911,38.147],[-10.481,38.281]);
  m.box(0,.772,-.593,3.534,4.19,1.187,base,PAVING,1.363);
  glazedBay(m,0,terrace,.007,3.154,3.676,2,true);
  m.box(0,2.757,.091,3.822,.448,1.33,trim,CUT_STONE);
  m.box(0,3.063,.19,3.493,.206,.368,trim,CUT_STONE);
  m.box(0,3.914,.19,3.497,.188,.386,base,CUT_STONE);
  m.panel(0,3.483,.208,3.461,.789,trim,BALUSTER,13);
  // The west gallery eave turns into this corner above the doors. Mount
  // the name on the transom rail, clear of the overhanging roof.
  if(!lod){
    m.box(0,1.235,.128,2.545,.271,.168,0x6e756e,ENAMEL);
    plaque(m,'RATHSKELLER',0,1.235,.247,2.643,.328)
  }
  // The west face of the curved bay has its door on the short return.
  faceSegment(m,local,[10.342,35.059],[17.337,34.647]);
  m.box(0,.661,-1.087,7.023,4.591,2.174,base,PAVING,1.319);
  for(const u of [-2.286,0,2.286])casement(m,u,-.426,.003,1.372,2.268,4,5,green);
  shelf(m,0,2.853,.083,7.448,.864,trim);
  if(!lod)leader(m,3.246,-.462,.121,3.204);
  faceSegment(m,local,[10.303,38.86],[10.342,35.059]);
  m.box(0,.676,-.147,3.797,4.436,.295,trim,PAVING,1.287);
  glazedBay(m,0,terrace,.008,2.754,3.597,2,true);
  shelf(m,.021,2.821,.067,4.361,.816,trim);
  // Continue the barrier down both ends of the projecting balcony.
  m.box(0,3.08,.074,3.954,.232,.347,base,CUT_STONE);
  m.box(0,3.91,.074,3.954,.188,.371,trim,CUT_STONE);
  m.panel(0,3.487,.096,3.805,.771,trim,BALUSTER,14)
}

function commons(m,local,lod){
  const x=36.852,z=-4.529;
  local();
  for(const u of [20.001,23.183,25.493]){
    if(u<25)portrait(m,u,-5.324);
    casement(m,u,11.721,-5.324,1.252,1.83,3,5);
    casement(m,u,-.441,-5.273,1.383,2.17,4,5,green)
  }
  m.box(21.803,.726,-5.328,10.417,4.33,.166,0xd1c1a6,PAVING,1.309);
  shelf(m,21.968,2.955,-5.294,10.426,.432,trim);
  shelf(m,21.919,10.359,-5.326,10.304,.521,trim,1);
  shelf(m,22.023,14.324,-5.323,10.363,.562,trim,1);
  if(!lod){
    for(let i of [18.776,25.221])sconce(m,i,1.091,-5.027,.908);
    m.panel(21.891,10.939,-5.023,9.262,1.085,metal,GRILLE,14);
    m.box(21.891,11.493,-5.016,9.453,.111,.138,metal,ENAMEL);
    for(const s of [-1,1]){
      pots(m,x+s*6.114,15.337,-41.721,1);
      pots(m,x+s*6.114,15.361,-11.317,1)
    }
  }
  // Three round doorways, two balconies and the colored angled flags
  // mark the lower entrance at the east end of Langdon Street.
  m.box(x,.812,z-.098,19.617,4.469,.233,base,PAVING,1.217);
  for(let i=-2;i<=2;i++){
    const u=x+i*2.832+(Math.abs(i)===2?Math.sign(i)*1.147:0);
    if(Math.abs(i)<2){
      leafDoor(m,u,-.317,z+.065,1.828,2.164,2,green);
      halfLight(m,u,1.883,z+.093,.922,trim,green,5)
    }else casement(m,u,.478,z+.044,1.683,1.857,4,5,green,true);
    casement(m,u,3.867,z,1.528,2.19,4,6);
    casement(m,u,7.416,z,1.497,2.154,4,6);
    casement(m,u,11.619,z,1.512,1.809,4,5);
    if(Math.abs(i)<2&&!lod){
      m.box(u,6.734,z+.058,2.147,.816,.174,trim,CUT_STONE);
      m.panel(u,6.724,z+.154,1.736,.591,trim,TYMPANUM)
    }
  }
  shelf(m,x,3.031,z,19.768,.371,trim);
  shelf(m,x,10.82,z,19.768,.231,trim);
  shelf(m,x,14.399,z,20.632,.868,trim,1);
  for(const s of [-1,1])quoins(m,x+s*9.267,-1.192,z,15.276,1.162);
  for(const y of [3.31,10.553]){
    m.box(x,y-.187,z+.318,9.979,.364,1.282,base,CUT_STONE);
    shelf(m,x,y,z+.83,10.132,.586,trim,1);
    balustrade(m,x,y+.121,z+.932,9.781,3)
  }
  if(!lod){
    m.panel(x,14.776,z+.305,10.171,.622,trim,CREST,12);
    for(let j=0;j<4;j++){
      const u=x+(j-1.5)*3.081;
      for(const y of [2.946,10.159]){
        m.box(u,y-.29,z+.343,.319,.548,.734,base,CUT_STONE);
        m.box(u,y-.123,z+.567,.425,.317,.843,trim,CUT_STONE);
        m.box(u,y-.708,z+.144,.157,.324,.237,base,CUT_STONE);
        m.ring(u,y-.281,z+.826,.126,.035,light,10,4)
      }
      if(j===0||j===3)sconce(m,u,1.412,z+.193,.813);
      pennant(m,u,6.843,z+.223,[0xea4727,0xe4a123,0x69a595,0x457e84][j])
    }
    plaque(m,'MEMORIAL UNION',x-1.417,1.339,z+.164,.711,.92)
  }
  m.box(x,-.851,-3.236,11.58,1.104,2.782,base,PAVING,1.492);
  steps(m,x,-.341,-1.922,11.278,9,3.783,1.469,true,trim);
  // The canopy runs around the three exposed sides of the first-floor
  // cafeteria. Narrow enamel mullions support the terrace above.
  local(PI);
  commonsFront(m,-x,lod);
  // The parapet, canopy feet and banner posts all rest on the same slab.
  m.box(-34.186,2.966,53.577,40.751,.324,10.431,0x887f6d,10,2.116);
  m.box(-18.635,2.966,43.328,9.731,.321,10.162,0x847d6f,10,2.115);
  m.box(-50.523,2.965,26.794,7.946,.322,43.147,0x897f6f,10,2.122);
  const nw=[-13.78,58.848],ne=[-54.586,58.801];
  const sw=[-13.911,38.147],se=[-54.442,5.292];
  // The two corners use the actual exterior angle of the three walls.
  // Even a half-degree difference exposes sky through an open mitre.
  const mitre=(a,b,c)=>{
    const x=b[0]-a[0],z=b[1]-a[1],u=c[0]-b[0],v=c[1]-b[1];
    return (z*u-x*v)/(Math.hypot(x,z)*Math.hypot(u,v)+x*u+z*v)
  };
  const right=mitre(ne,nw,sw),left=mitre(se,ne,nw);
  lowGallery(m,local,ne,nw,11,[1,7,9],lod,left,right);
  local(PI);
  // Slim poles on the upper deck carry terrace sunburst banners.
  if(!lod){
    for(const [a,b,co] of [[-50.831,58.077,0x40889e],[-42.421,57.924,0x50894a],
      [-29.089,57.933,0xc09023],[-20.071,57.836,0x508249]]){
      verticalBanner(m,a,b,co)
    }
  }
  canopy(m,-19.736,53.189,lod);
  // Long west wall in the courtyard, facing the stage.
  local(PI/2);
  m.box(-41.512,8.577,-25.423,13.624,11.696,4.686,wall,UNION_STONE,3.528);
  shelf(m,-41.534,14.262,-23.061,14.304,.787,trim,1);
  for(let i=-1;i<=1;i++){
    casement(m,-41.499+i*3.426,3.825,-23.069,1.551,2.148);
    casement(m,-41.499+i*3.426,7.19,-23.069,1.544,2.163);
    for(const d of [-1,1])casement(m,-41.499+i*3.426+d*.718,11.116,-23.065,1.09,2.137,3,5)
  }
  lowGallery(m,local,nw,sw,6,[1,4],lod,right,0);
  // Alumni Park and Lake Lane. Eleven bays and a central balcony.
  local(-PI/2);
  const face=46.759;
  for(let j=-5;j<=5;j++){
    const u=26.471+j*3.568;
    casement(m,u,3.917,face,1.637,2.189,4,6,paint);
    casement(m,u,7.286,face,1.657,2.177,4,6,paint);
    casement(m,u,11.447,face,1.527,1.959,4,5,paint)
  }
  for(const u of [5.173,47.777])quoins(m,u,2.901,face,11.161,1.194);
  shelf(m,26.47,14.367,face,44.868,.939,trim,1);
  shelf(m,26.469,10.657,face,43.901,.217,trim);
  m.box(26.469,6.918,face+.313,11.483,.251,1.459,base,CUT_STONE);
  shelf(m,26.469,7.139,face+.971,11.809,.568,limestone,1);
  balustrade(m,26.469,7.259,face+.963,11.726,3);
  lowGallery(m,local,se,ne,14,[1,5,8,12],lod,0,left)
}

function lowGallery(m,local,start,end,n,doors,lod,left,right){
  const w=faceSegment(m,local,start,end);
  galleryEave(m,0,.004,w,n,left,right,lod);
  galleryGlazing(m,0,.004,w,n,doors,lod)
}

function pennant(m,x,y,z,color){
  const H=y+.774,L=z+1.726;
  m.tube([x,y,z],[x,H,L],.031,.028,0x48463e,6,ENAMEL);
  angledPennant(m,{x,y,z,color,cols:8,rows:5})
}

function verticalBanner(m,x,z,color){
  m.cyl(x,6.099,z,.051,6.038,0xd7dbcf,7,.041,ENAMEL);
  m.box(x,8.923,z,1.649,.069,.073,metal,ENAMEL);
  const height=7.438,topY=height+2.934*.5,bandH=2.934,rayCol=rgb(light);
  for(const s of [-1,1]){
    // Split banners straddle the pole. Subdivided top-pinned cloth panels
    // and their sunburst motif share identical (u,v) cloth coordinates so
    // the fabric and rays wave together in lockstep.
    const cx=x+s*.425,w=.732;
    hangingBanner(m,{
      cx,topY,height:bandH,z:z-.019,width:w,cols:4,rows:8,normalZ:1,
      color:(v,u)=>u>.97?shade(color,.837):(s>0?v>.94:v<.06)?shade(color,.71):color
    });
    const emitRay=(p0,p1,p2,p3)=>{
      const pts=[p0,p1,p2,p3],start=m.tile.length;
      for(const pt of pts){
        const u=Math.max(0,Math.min(1,(topY-pt[1])/bandH));
        const v=Math.max(0,Math.min(1,(pt[0]-(cx-w*.5))/w));
        m.v(pt,[0,0,1],rayCol,u,v,CLOTH_HANGING_TILE)
      }
      m.idx.push(start,start+1,start+2,start,start+2,start+3)
    };
    const p=(a,d)=>[x+s*(.059+Math.sin(a)*d),height+Math.cos(a)*d,z+.005];
    for(let j=0;j<9;j++){
      const a=(j+.5)*PI/9;
      emitRay(p(a-.094,.211),p(a-.032,.67),p(a+.032,.67),p(a+.094,.211));
      emitRay(p(a-PI/18,.168),p(a-PI/18,.216),p(a+PI/18,.216),p(a+PI/18,.168))
    }
  }
}

// Two peaked fabric covers over the meeting-room terrace. Each edge
// follows a shallow catenary, with a sewn hem and taut corner stays.
function canopy(m,x,z,lod){
  const w=4.867,d=6.859,edgeTint=0xd9d7c7;
  for(let j=-1;j<=1;j++)for(const t of [-1,1]){
    const a=x+j*w,b=z+t*d*.5;
    m.cyl(a,4.58,b,.047,3.031,light,5,.04,ENAMEL,false);
    if(!lod){
      m.cyl(a,5.947,b,.071,.186,metal,6,.064,ENAMEL,false);
      m.box(a,3.16,b,.239,.131,.218,metal,ENAMEL)
    }
  }
  for(const s of [-1,1]){
    const u=x+s*w*.5;
    const peak=[u,8.842,z],n=lod?2:5;
    for(const t of [-1,1]){
      for(let k=0;k<2;k++){
        const p=(f,g)=>[u+(k?t:f)*w*.5*g,peak[1]-g*(3.333+.566*f*f)+1.128*g*g,z+(k?f:t)*d*.5*g];
        for(let j=0;j<n;j++){
          // Orient the fabric upwards on all four faces of each tent.
          const dir=k?-t:t,a=(2*j/n-1)*dir,b=(2*(j+1)/n-1)*dir;
          const co=shade(light,k?.953:1.064);
          m.tri(p(a,.45),p(b,.45),peak,co);
          m.quad(p(a,1),p(b,1),p(b,.45),p(a,.45),co);
          const P=p(a,1),Q=p(b,1);
          if(!lod)m.quad(Q,P,[P[0],P[1]-.077,P[2]],[Q[0],Q[1]-.077,Q[2]],edgeTint)
        }
      }
    }
  }
}
