// The 1950s Library Mall elevation has nine continuous window bays,
// paired slit windows at each end and a low stone surround at the doors.
// https://s6.localdatacdn.com/wi/madison/4947485/original/1VxcCBSNqu.jpg
import {LIBRARY_EAVE} from './library-roof.js';
import {CIVIC_STONE} from './building-masonry.js';
import {face,aperture,belt,doors,glazing} from './landmark-corridor-kit.js';
import {steps,handrail,inscription} from './landmark-kit.js';
import {CUT_STONE,GRANITE,PAINTED_SASH,PAVING,ENAMEL} from './landmark-surfaces.js';
import {westEntry} from './library-steps.js';

const trim=0xe4d9c8,base=0xd9cfbe,glass=0xd5e0e4;

function elevation(m,x,z,X,Z,top,bays){
  const width=Math.hypot(X-x,Z-z);
  m.at(x,0,z,Math.atan2(Z-z,X-x));
  // The stonework is continuous between the upper lights. At sidewalk
  // level each wide bay becomes two separate, narrower windows.
  const sill=10.14,head=top-2.46;
  function band(low,high,openings,tint,tile,rows){
    let edge=0;
    for(const [u,w,cols] of openings){
      const l=u-w/2,r=u+w/2;
      face(m,edge,l,low,high,tint,tile);
      aperture(m,l,r,low,high,.227,cols,rows,glass,trim,PAINTED_SASH);
      if(!m.buildingLod&&cols===2){
        for(let i=1;i<4;i++){
          const h=low+(high-low)*i/4;
          face(m,l,r,h-.091,h+.091,0xbebeb1,ENAMEL,-.212)
        }
      }
      edge=r
    }
    face(m,edge,width,low,high,tint,tile)
  }
  const upper=[],lower=[];
  for(const [station,narrow] of bays){
    const u=station-z;
    upper.push([u,narrow?1.11:3.49,narrow?1:2]);
    if(Math.abs(station-westEntry.z)<7)continue;
    if(narrow)lower.push([u,1.11,1]);
    else for(const s of [-1,1])lower.push([u+s*1.015,1.487,1])
  }
  face(m,0,width,2,4.18,0xaaa69c,GRANITE);
  face(m,0,width,4.18,4.56,base,CUT_STONE);
  band(4.56,8.17,lower,base,CUT_STONE,3);
  face(m,0,width,8.17,sill,base,CUT_STONE);
  band(sill,head,upper,0xcfc4ad,CIVIC_STONE,12);
  face(m,0,width,head,top,0xcfc4ad,CIVIC_STONE);
  if(m.buildingLod<2){
    belt(m,0,width,sill-.25,sill-.14,.08,0x7b756d);
    belt(m,0,width,sill-.14,sill,.125,trim);
    belt(m,0,width,top-.18,top,.066,trim)
  }
}

function entrance(m,lod){
  const {x,y,z,landing,run,rise,half}=westEntry;
  m.at(x,y,z,Math.PI/2);
  const stone=0xcab6a4;
  for(const s of [-1,1]){
    m.box(s*3.856,2.12,-.182,3.62,5.88,.574,stone,CUT_STONE);
    if(lod===0)m.box(s*2.193,1.62,.135,.268,3.409,.242,trim,CUT_STONE)
  }
  doors(m,0,0,.002,2,0xaaa99d);
  glazing(m,-2.048,2.048,2.344,3.18,.045,4,1,glass,PAINTED_SASH);
  m.box(0,4.12,.029,5.662,1.878,.526,stone,CUT_STONE);
  inscription(m,'MEMORIAL LIBRARY',0,3.793,.307,4.798,.335,0x30271f);
  m.box(0,-.612,landing/2,half*2,1.224,landing,base,PAVING,1.3);
  steps(m,0,-.046,landing,half*2,6,run,rise,false,base);
  for(const s of [-1,1]){
    m.box(s*half,-.423,(landing+run)/2,.28,1.201,landing+run,stone,CUT_STONE);
    if(!lod)handrail(m,s*westEntry.rail,-.046,landing,6,run,rise)
  }
}

export function libraryWest(m,b,w,lod){
  const top=b[3]+LIBRARY_EAVE;
  elevation(m,124.5,144.5,124.5,172,top,[[148.53,true],[150.58,true],[158.15],[163.73],[169.31]]);
  elevation(m,123.2,172,123.2,189,top,[[175.43],[181.544],[186.66]]);
  elevation(m,123.972,189,123.7,204.6,top,[[191.67],[196.72],[201.77]]);
  elevation(m,123.2,204.6,123,215,top,[[208.53,true],[210.58,true]]);
  // Returns at the changes in wall plane and coping over the top edge.
  m.at();
  for(const [x,z,X] of [[124.5,172,123.2],[123.2,189,123.972],[123.7,204.6,123.2]])
    m.quad([x,2,z],[X,2,z],[X,top,z],[x,top,z],trim,CUT_STONE);
  m.box(123.57,top+.021,180.5,1.73,.043,17,0xb5ac9e);
  entrance(m,lod);
  m.at()
}
