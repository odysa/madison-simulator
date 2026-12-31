import {CUT_STONE,ENAMEL,PAINTED_SASH,GLASS_BLOCK,IRON_SASH} from './landmark-surfaces.js';
import {leafDoor} from './landmark-kit.js';
import {elevations,blade} from './district-kit.js';
import {streetWindows} from './building-reveals.js';

import {kronEntries,kronPositions} from './district-ground.js';

// Kronshage. The small residence houses form courts facing the
// pedestrian walks. The doors are inferred from those courts and UW
// Housing photographs, not survey points for the academic directory.
const stone=0xf5e4cb,lintel=0xd0c09e,metal=0x51473f;

// The wall shader recognizes one extra sixteenth for the narrow
// buff-and-charcoal stone beds visible on Kronshage and Slichter.
// Keep the quarter-step modifier on physically inset windows.
export function lakeStone(m,start){
  for(let i=start;i<m.tile.length;i++){
    const t=m.tile[i];
    if(t===9||t>=136&&t<140)m.tile[i]=t+.0625
  }
}

function entrance(m,t,y,h,lod){
  const width=3.195;
  m.panel(t,y+.992,.022,width,2.988,0x937b5d,CUT_STONE);
  if(!lod){
    leafDoor(m,t,y+.057,.069,1.913,2.289,2,0x4c3b2c);
    for(let s of [-1,1]){
      blade(m,t+s*1.423,y-.416,y+2.613,.392,.229,lintel,CUT_STONE);
      m.panel(t+s*.849,y+3.859,.108,.125,2.962,0xb4a581,CUT_STONE)
    }
    m.box(t,y+.061,.264,2.657,.132,.565,lintel,CUT_STONE);
    m.box(t,y+2.603,.612,width+.44,.262,1.789,metal,ENAMEL);
    m.box(t,y+2.514,.659,width+.37,.202,1.703,0x6f645c,ENAMEL)
  }else{
    m.panel(t,y+1.228,.097,1.966,2.315,0x776854,IRON_SASH,2,1)
  }
  m.panel(t,(h+y+2.913)/2,.047,1.487,h-y-2.913,0xbcb4a0,GLASS_BLOCK,8,13);
  m.panel(t,h+.023,.093,1.846,.153,lintel,CUT_STONE)
}

export function kronshage(m,b,w,lod){
  const [id,,,y,h,,rings]=b,start=m.tile.length;
  // Most roofs are very flat, including the three-storey Jorns wing.
  const height=id===38060694?9.978:h,crown=height-2.806;
  const wall=id===37970664||id===37862320?0xd8c4ac:stone;
  m.flat(rings,y+height,0xa79a86,10);
  elevations(m,rings[0],y,(a,i)=>{
    const [x,,z]=m.point(a/2,0,.05),low=Math.min(-1.97,w.altitude(x,z)-y-1.355);
    const n=Math.max(1,Math.round(a/3.229));
    if(a<4.057){
      m.panel(a/2,(height+low)/2,0,a,height-low,wall,9);
      return
    }
    // Paired lintels on the rooms. Two narrower banks of glass block
    // mark the staircases below the band around the upper floor.
    const entry=i===kronEntries[id]?.[0];
    if(lod===2){
      m.panel(a/2,(height+low)/2,0,a,height-low,wall,137,n,3);
      return
    }
    m.panel(a/2,low/2,0,a,-low,wall,136,n,1);
    m.panel(a/2,(height+crown)/2,0,a,height-crown,wall,137,n,1);
    if(entry){
      const [first,second]=kronPositions(id,a);
      const room=(l,r,cols)=>m.panel((l+r)/2,crown/2,0,r-l,crown,wall,137,Math.max(1,cols),2);
      room(0,first-1.752,Math.round((first-1.752)/3.366));
      room(first+1.752,second-1.752,Math.round((second-first-3.504)/3.633));
      room(second+1.752,a,Math.round((a-second-1.752)/3.31));
      for(const t of [first,second]){
        const [x,,z]=m.point(t,0,.288);
        const base=w.altitude(x,z)-y;
        m.panel(t,crown/2,0,3.504,crown,wall,9);
        entrance(m,t,base,crown-.627,lod)
      }
    }else if(!lod&&a>23){
      const a0=Math.atan2(m.sin,m.cos),x=m.x,z=m.z;
      streetWindows(m,x,z,a0,a,y,y+crown,wall,9,1,n,2,1,null);
      m.at(x,y,z,a0)
    }else m.panel(a/2,crown/2,0,a,crown,wall,137,n,2);
    m.panel(a/2,crown,.166,a,.224,lintel,CUT_STONE);
    m.panel(a/2,height-.088,.117,a,.202,0xb6aa94,CUT_STONE);
    if(!lod){
      m.panel(a/2,crown-.129,.067,a,.09,0x6d6454);
      for(let j=0;j<n;j++)m.panel((j+.5)*a/n,height-.387,.043,a/n*.718,.172,lintel,CUT_STONE)
    }
  });
  lakeStone(m,start)
}

// Slichter has a tall central stair light facing Babcock Drive. Only
// this projecting section rises above the roof of the bedroom wings.
export function slichter(m,b,w,lod){
  const [,,,y,,,[p]]=b,i=7*2;
  const x=p[i],z=p[i+1],dx=p[i-2]-x,dz=p[i-1]-z;
  const d=Math.hypot(dx,dz),u=d*.5,h=15.595;
  const g=w.altitude(x+dx*.5,z+dz*.5)-y;
  m.at(x,y,z,Math.atan2(dz,dx));
  m.panel(u,(h-2.271)/2,0,d,h+2.271,stone,9);
  for(const s of [-1,1]){
    m.panel(u+s*4.68,6.745,.071,2.916,12.832,0xf3e4ca,136,1,4);
    blade(m,u+s*2.247,g-.136,13.614,.438,.224,lintel,CUT_STONE)
  }
  m.panel(u,8.003,.056,3.616,9.844,0xb1acad,PAINTED_SASH,3,3);
  for(let i of [-1,1])m.panel(u+i*.663,8.003,.184,.173,9.844,lintel,CUT_STONE);
  for(let i of [3.194,6.446,9.695,12.934])m.panel(u,i,.223,3.997,.277,lintel,CUT_STONE);
  m.panel(u,13.473,.091,d,.326,lintel,CUT_STONE);
  m.box(u,14.344,-1.197,d,2.417,2.287,stone,9,3.07,true);
  m.box(u,14.135,-7.935,d+.484,1.292,11.184,stone,9,3.08,true);
  m.box(u,h-.16,-1.144,d+.196,.312,2.516,0xcdbfa8,CUT_STONE);
  leafDoor(m,u,g,.055,2.183,2.647,2,metal);
  if(!lod){
    m.box(u,g+2.839,.86,5.226,.237,2.045,metal,ENAMEL);
    m.box(u,g+2.709,.804,4.947,.119,2.036,0x73654d,ENAMEL)
  }
  m.at()
}
