// The permanent skyline has a complete dome and wings. These street-level
// details share the neighbouring shop LODs instead of being drawn from campus.
import {shrubs} from './landmark-planting.js';
import order from './capitol-order.json' with {type:'json'};
import {arch,leafDoor} from './landmark-kit.js';
import {CUT_STONE,GLASS,BRONZE,COLUMN,GRANITE} from './landmark-surfaces.js';
import {square} from './capitol-square.js';

const ivory=0xf0e8db,granite=0xd7cdbe,shadow=0x796e61,bronze=0x443c32;
function relief(m,near){
  // Draped central figure, seated groups and reclining attendants, in
  // shallow relief against the tympanum. Fold planes catch oblique sun.
  const pale=0xede5d7,mid=0xd1c9bd,low=0xb3aba2;
  const figure=(x,h,seat,lean,side)=>{
    const at=(u,v,d=.1)=>[x+side*u*h,22.54+v*h,67.52+d*h];
    const limb=(a,b,r,t)=>m.tube(at(...a),at(...b),r*h,t*h,mid,6,CUT_STONE);
    const base=seat?.36:.05,waist=seat?.5:.49;
    const top=lean+.01;
    m.oval(...at(top,.91,.042),h*.064,h*.081,h*.075,pale,7,4);
    m.oval(...at(top,.948,.03),h*.075,h*.053,h*.068,mid,7,3);
    limb([lean,.79,.036],[top,.883,.036],.06,.038);
    limb([lean,.764,.043],[0,waist,.04],.134,.095);
    for(const s of [-1,1]){
      const arm=[lean+s*.122,.79,.04];
      const bend=[lean+s*.176,.675,.073];
      const hand=[s*(seat?.29:.27),s===1?.682:.574,.105];
      limb(arm,bend,.058,.041);
      limb(bend,hand,.041,.027);
      m.oval(...at(...hand),.034*h,.034*h,.034*h,pale,5,3)
    }
    const width=seat?.23:.138;
    for(let i=0;i<7;i++){
      const hem=k=>at((k/7-.5)*width*2,base+(k%2)*.02,.065+.05*(k%2));
      const belt=k=>at((k/7-.5)*.21,waist+.09,.062+.04*(k%2));
      const points=[hem(i),hem(i+1),belt(i+1),belt(i)];
      m.quad(...(side>0?points:points.reverse()),i%2?mid:pale,CUT_STONE)
    }
    if(seat){
      m.box(x,22.54+h*.18,67.56,h*.32,h*.36,.42,low,CUT_STONE);
      for(const s of [-1,1]){
        const knee=[.223,.371,.11+s*.038];
        limb([0,.42,.06],knee,.087,.069);
        limb(knee,[.23+s*.051,.062,.12],.062,.042);
        limb([.23+s*.051,.062,.12],[.34+s*.051,.041,.12],.042,.035)
      }
    }
    if(near)m.tube(at(-.11+lean,.79,.115),at(.11+lean,.704,.108),h*.025,h*.018,pale,6)
  };
  m.box(0,22.57,67.51,20.5,.23,.38,granite,CUT_STONE);
  figure(0,3.56,false,0,1);
  for(const s of [-1,1]){
    figure(s*1.92,2.91,true,-.09,-s);
    figure(s*3.3,2.34,false,.038,-s);
    figure(s*4.22,1.98,false,.095,-s);
    figure(s*5.41,1.59,true,.045,-s);
    m.tube([s*6.25,23.21,67.62],[s*7.96,22.73,67.63],.29,.15,mid,7);
    m.oval(s*6.1,23.44,67.67,.165,.203,.17,pale,6,3);
    m.tube([0,26.37,67.49],[s*10.59,22.49,67.49],.094,.094,ivory,6)
  }
}
function bay(m,x,z,y,h,near){
  m.panel(x,y,z,2.33,h+.21,shadow);
  m.panel(x,y,z+.06,2.04,h,0x9ba3a4,GLASS);
  for(const d of [-.52,0,.52])m.panel(x+d,y,z+.125,.053,h,bronze,BRONZE);
  for(const d of [-.23,.215])m.panel(x,y+h*d,z+.129,2.04,.087,bronze,BRONZE);
  m.box(x,y-h*.5-.09,z+.11,2.52,.167,.37,ivory,CUT_STONE);
  if(near){
    for(const s of [-1,1])m.box(x+s*1.226,y,z+.09,.18,h+.24,.22,granite,CUT_STONE);
    m.box(x,y+h*.5+.125,z+.12,2.78,.193,.394,ivory,CUT_STONE)
  }
}
// Blender export, one column reused on all porticoes. Keep the distant
// silhouette behind the turned stone. Face tint simulates occlusion in folds.
const [xyz,faces]=order;
const points=Array.from({length:xyz.length/3},(_,i)=>xyz.slice(3*i,3*i+3).map(v=>v/1000));
function column(m,x){
  const p=points.map(([u,y,v])=>[x+u,y,66.58+v]);
  for(let i=0;i<faces.length;i+=4){
    const a=p[faces[i]],b=p[faces[i+1]],c=p[faces[i+2]],d=p[faces[i+3]];
    const color=a[1]<17.6?ivory:a[1]<18.45?0xbdb1a1:granite;
    m.quad(a,b,c,d,color,CUT_STONE,.51,.87)
  }
}
function podium(m,near){
  for(let k=-2;k<=2;k++){
    const x=k*4,z=62.2;
    bay(m,x,z,7.27,3.63,near);
    bay(m,x,z,12.2,2.99,near);
    arch(m,x,13.69,z+.14,1.02,.29,granite,11);
    for(let j=0;j<10;j++){
      const p=i=>[x+Math.cos(i*Math.PI/10),13.69+Math.sin(i*Math.PI/10),z+.09];
      m.tri([x,13.69,z+.09],p(j),p(j+1),0x6b7477,GLASS)
    }
    for(const s of [-1,1]){
      m.panel(x+s*.57,17.05,z+.08,.92,2.45,0x7b8383,GLASS);
      m.panel(x+s*.57,17.25,z+.12,.95,.078,bronze);
      m.tube([x,10.03,z+.27],[x+s*1.38,9.47,z+.27],.1,.11,ivory,5);
      m.box(x+s*1.9,12.4,z+.05,.51,14.32,.25,0xd4ccbe,CUT_STONE)
    }
    m.tri([x-1.34,9.46,z+.18],[x+1.34,9.46,z+.18],[x,10.04,z+.18],0x978877);
    m.box(x,5.86,z+.49,2.6,.085,.09,bronze);
    if(near)for(let j=-6;j<=6;j++)m.panel(x+j*.2,5.51,z+.5,.037,.69,bronze)
  }
  for(const s of [-1,1]){
    const x=s*15.76,z=62.14;
    // The returns flanking the columns are blind ashlar, not glazed bays.
    m.panel(x,10.02,z,7.66,19.96,0xe2ded5,GRANITE,3,7);
    for(let j=1;j<32;j++)m.panel(x,j*.61,z+.04,7.65,j<8?.039:.017,0xbfb9ae);
    for(const y of [1.1,4.9,18.8,19.74,21.29])
      m.box(x,y,z+.083,7.86,.26,.62,ivory,CUT_STONE);
    m.box(x,22.64,z-.14,7.9,.16,.5,granite,CUT_STONE);
    for(let j=-10;j<=10;j++)m.box(x+j*.35,22,z-.15,.14,1.23,.22,ivory);
    for(const d of [-3.36,3.36])m.box(x+d,22,z-.13,1.2,1.4,.58,granite)
  }
}
function frontage(m,near){
  for(let j=0;j<8;j++){
    const z=j?68+.3*(j-.5):67.675,y=.72-.145*j;
    m.box(0,y-.45,z,18.6,.9,j?.3:.65,granite,CUT_STONE,1.75,true);
    m.panel(0,y-.117,z+(j?.151:.326),18.6,.04,shadow)
  }
  for(const s of [-1,1]){
    m.box(s*9.75,.14,68.83,1,1.89,2.96,granite,CUT_STONE);
    m.box(s*9.75,1.15,68.83,1.14,.17,3.02,ivory,CUT_STONE);
  }
  for(let j=1;j<=8;j++)m.panel(0,.56*j,67.405,24.18,.055,0x91897c);
  for(const x of [-3.85,0,3.85]){
    leafDoor(m,x,.72,67.46,2.15,2.84,2,0x4e2a20);
    for(let j=-2;j<=2;j++)m.box(x+j*.49,3.87,67.52,.45,.53-.05*Math.abs(j),.26,granite,CUT_STONE)
  }
  for(const x of [-8,8]){
    m.panel(x,2.56,67.45,1.32,1.78,0x636262,GLASS);
    for(let j=-3;j<=3;j++)m.panel(x+j*.21,2.56,67.5,.038,1.86,bronze);
    m.box(x,1.61,67.52,1.69,.16,.32,ivory,CUT_STONE)
  }
  for(const [y,h,d] of [[4.56,.22,.29],[4.9,.25,.48],[19.83,.3,.59],[21.97,.21,.73]])
    m.box(0,y,67.35,24.54,h,d,ivory,CUT_STONE);
  for(let i=-2.5;i<=2.5;i++){
    const x=i*4;
    if(near)column(m,x);
    else m.cyl(x,11.96,66.58,.79,13.86,ivory,12,.66,COLUMN,false);
    m.box(x,5.14,66.58,2.17,.29,2.17,granite,CUT_STONE);
    m.box(x,19.18,66.58,2.17,.76,2.17,ivory,CUT_STONE);
    m.box(x,19.55,66.58,2.33,.19,2.33,granite,CUT_STONE)
  }
  for(const s of [-1,1]){
    for(let j=0;j<14;j++)m.box(s*(j+.5)*.82,25.97-j*.31,67.55,.33,.27,.39,0xcac1b2);
    m.tube([0,27.23,67.49],[s*12.29,22.52,67.49],.205,.2,ivory,8)
  }
  relief(m,near);
  podium(m,near);
  if(near)for(let i=-18;i<=18;i++)m.box(i*.64,21.62,67.52,.32,.27,.4,ivory,CUT_STONE)
}

function sideWall(m,near){
  for(const y of [1,5.22,12.53,18.91])m.box(-40.8,y,19.67,32.25,.23,.25,ivory,CUT_STONE);
  for(let i=0;i<7;i++){
    const x=-53.5+i*4.07;
    for(const [y,h] of [[2.9,2.52],[8.65,4.03],[15.62,3.44]]){
      m.panel(x,y,19.61,2.28,h+.32,shadow);
      m.panel(x,y,19.64,1.95,h,0x9ba3a4,GLASS);
      if(near){
        m.panel(x,y,19.67,.068,h,bronze,BRONZE);
        m.panel(x,y+.32,19.67,2.04,.076,bronze,BRONZE);
        m.box(x,y-h*.5-.095,19.72,2.48,.19,.34,granite,CUT_STONE)
      }
    }
    const y=10.64;
    m.panel(x,y+.52,19.64,1.95,1.05,0x9ba3a4,GLASS);
    arch(m,x,y,19.65,1.015,.275,ivory,near?9:5)
  }
}

// West wing, facing State Street. The stone rail behind the hedges
// separates the entrance garden from the two return flights.
function westGarden(m,w,near){
  for(const s of [-1,1]){
    const box=(u,y,v,b,h,d,c=granite)=>m.box(s*u,y,v,b,h,d,c,CUT_STONE,1.6,true);
    box(16.3,-.28,70.8,20,.83,.69);
    box(16.3,.89,70.8,20,.18,.76,ivory);
    for(let j=0;j<=4;j++){
      box(6.3+5*j,.39,70.8,.78,1.33,.79);
      box(6.3+5*j,1.1,70.8,.94,.16,.93,ivory)
    }
    for(let j=0;j<40;j++){
      const u=6.55+j*.5;
      box(u,.46,70.8,.17,.73,.24);
      if(near)box(u,.35,70.8,.27,.23,.33,ivory)
    }
    for(const v of [72,73])shrubs(m,w,s*17,v,10,13,1.18,120+v,-.32);
    for(const u of [6.3,21.3]){
      m.cyl(s*u,1.63,70.8,.093,.91,bronze,8);
      m.cyl(s*u,2.16,70.8,.37,.23,bronze,8,.21);
      for(const k of [-1,0,1]){
        const y=k?2.52:2.99;
        m.cyl(s*u+k*.33,k?2.21:2.62,70.8,.058,k?.28:.78,bronze,6);
        m.oval(s*u+k*.33,y,70.8,.19,.27,.19,0xf7eed3,8,4)
      }
    }
    // The last landing meets the granite return at u=19.59.
    for(let j=0;j<28;j++){
      const top=3.76-.145*j;
      box(20.95+j*.32,(top-.82)/2,59.5,.32,top+.82,4);
    }
    box(19.89,1.47,59.5,1.8,4.58,4);
    for(const v of [57.5,61.5]){
      for(let j=0;j<28;j++){
        const top=4.56-.145*j;
        box(20.95+j*.32,(top-.82)/2,v,.32,top+.82,.39)
      }
      m.tube([s*20.79,4.64,v],[s*29.75,.58,v],.29,.29,ivory,4,CUT_STONE);
      box(19.89,1.99,v,1.8,5.2,.58);
      box(29.75,.11,v,.69,1.45,.69)
    }
  }
}

export function capitolDetail(m,lod,w){
  if(lod===2)return;
  const {x,z,y,angle}=square;
  for(let i=0;i<4;i++){
    const a=angle+i*Math.PI/2;
    m.at(x,y,z,a);
    frontage(m,!lod);
    if(i===1)westGarden(m,w,!lod);
    for(const s of [-1,1]){
      // Low planted beds and stone curbs on the walk to the State St doors.
      const x=s*8;
      for(const v of [71.8,73.25]){
        m.box(x,-.25,v,6.3,.44,.19,granite,GRANITE);
        shrubs(m,w,x,v===71.8?72.25:72.84,5.7,8,.89,381+i*50+v*20,-.19)
      }
      for(const u of [-3,3])m.box(x+u,-.24,72.5,.25,.46,1.55,granite,GRANITE);
      for(const u of [2,6]){
        const xx=s*u;
        m.cyl(xx,1.39,67.97,.062,1.52,bronze,8);
        m.cyl(xx,2.16,67.97,.19,.22,bronze,8);
        m.oval(xx,2.48,67.97,.227,.313,.227,0xfffae0,8,5);
        m.cyl(xx,2.83,67.97,.21,.16,bronze,8,.06)
      }
    }
    sideWall(m,!lod);
    // The facing side of the adjacent wing.
    m.at(x+81.6*Math.cos(a),y,z+81.6*Math.sin(a),a);
    sideWall(m,!lod)
  }
  // Flagstaff on the State Street pediment.
  m.at(x,y,z,angle+Math.PI/2);
  m.tube([0,27,66],[0,37,66],.072,.043,granite,7);
  for(const [top,n] of [[36.9,13],[34.65,1]]){
    for(let j=0;j<n;j++)for(let i=0;i<7;i++){
      const p=(k,row)=>[-k*.42,top-row*1.51/n-.24*k/7+.13*Math.sin(k*1.2),66+.31*Math.sin(k*.9)];
      const color=n===1||i<3&&j<7?0x294476:j%2?ivory:0xb72433;
      m.quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),color)
    }
  }
  m.at()
}
