// The permanent skyline has a complete dome and wings. These street-level
// details share the neighbouring shop LODs instead of being drawn from campus.
import {arch,archedEntry,plaque} from './landmark-kit.js';
import {CUT_STONE,GLASS,BRONZE,COLUMN} from './landmark-surfaces.js';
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
function podium(m,near){
  for(let k=-2;k<=2;k++){
    bay(m,k*4,62.156,10.31,4.21,near);
    bay(m,k*4,62.156,15.56,4.78,near)
  }
  for(const s of [-1,1]){
    const x=s*15.76,z=62.14;
    for(const [y,h] of [[2.79,2.51],[8.58,3.79],[15.59,3.32]])bay(m,x,z,y,h,near);
    arch(m,x,10.54,z+.16,1.062,.35,ivory,near?13:7);
    m.panel(x,11.05,z+.09,2.05,1.08,0x909ba0,GLASS);
    for(const d of [-2.27,2.27]){
      m.box(x+d,10.46,z+.13,.93,17.7,.41,granite,CUT_STONE);
      for(const y of [1.44,5.92,18.84])m.box(x+d,y,z+.27,1.33,.47,.61,ivory,CUT_STONE)
    }
    for(const y of [1.1,5.8,6.81,12.71,19.14,19.74,21.29])
      m.box(x,y,z+.083,7.86,.26,.62,ivory,CUT_STONE)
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
    if(near)plaque(m,'WISCONSIN',s*5.93,2.33,67.43,1.32,.38)
  }
  // Bronze ground doors, a rusticated base and a colonnaded upper loggia.
  for(const x of [-3.85,0,3.85])archedEntry(m,x,.72,67.39,2.72,3.18,2,ivory,bronze);
  for(const x of [-8,8]){
    m.panel(x,2.61,67.43,1.96,3.01,shadow);
    m.panel(x,2.61,67.45,1.68,2.83,0x7b858b,GLASS);
    m.box(x,1.04,67.52,2.16,.16,.32,ivory,CUT_STONE)
  }
  for(const [y,h,d] of [[5.82,.36,.22],[6.39,.55,.46],[6.96,.24,.57],[19.93,.3,.59],[21.97,.21,.73]])
    m.box(0,y,67.35,24.54,h,d,ivory,CUT_STONE);
  for(let i=-2.5;i<=2.5;i++){
    const x=i*4;
    m.cyl(x,13.42,66.8,.858,12,ivory,near?14:9,.733,COLUMN,false);
    for(const [y,r,h] of [[7.39,1.04,.59],[7.83,.938,.28],[19.08,.9,.53],[19.57,1.125,.47]])
      m.cyl(x,y,66.8,r,h,granite,near?12:8,r,CUT_STONE,false);
    if(near){
      m.box(x,19.73,66.8,2.22,.22,2.22,ivory,CUT_STONE);
      for(const side of [-1,1])m.oval(x+side*.74,19.36,67.6,.32,.28,.27,ivory,7,3)
    }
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

export function capitolDetail(m,lod){
  if(lod===2)return;
  const {x,z,y,angle}=square;
  for(let i=0;i<4;i++){
    const a=angle+i*Math.PI/2;
    m.at(x,y,z,a);
    frontage(m,!lod);
    sideWall(m,!lod);
    // The facing side of the adjacent wing.
    m.at(x+81.6*Math.cos(a),y,z+81.6*Math.sin(a),a);
    sideWall(m,!lod)
  }
  m.at()
}
