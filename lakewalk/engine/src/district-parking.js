import {CUT_STONE,ENAMEL} from './landmark-surfaces.js';
import {elevations,blade} from './district-kit.js';

// OSM lot reference, elevation of the open roof deck over the base,
// number of covered parking levels. Lots 17 and 75 have five levels
// including the roof. The 3DEP roof returns are only 12–13 m up.
// Heights at Lots 20, 41 and 67 have limited support in the 2017 data.
export const decks={
  56997833:[17,12.97,4],
  175146005:[20,3.78,1],
  37516021:[36,9.86,3],
  '-13436948':[41,3.14,1],
  103242253:[46,15.43,5],
  870590652:[63,7.63,2],
  894733524:[67,16.58,5],
  107463322:[75,12.29,4],
  38064536:[76,10.38,3]
};

const barriers=0xc6beb2,under=0x7e786e,back=0x302e29;

export function parking(m,b,w,lod){
  const [id,,,y,,,rings]=b;
  const [lot,h,n]=decks[id],H=h/n;
  const warm=lot===17||lot===36||lot===46;
  for(const ring of rings)elevations(m,ring,y,a=>{
    const [x,,z]=m.point(a/2,0,0);
    const floor=Math.min(-1.2,w.altitude(x,z)-y-1.49);
    const trim=warm?0xc3ae92:barriers;
    if(a<3.15){
      m.panel(a/2,(h+1.06+floor)/2,0,a,h+1.06-floor,trim,10);
      return
    }
    // The dark interior is set back from the slab edge. Guard walls
    // and columns cast their own shadows over the openings.
    const r=lod?.002:.451;
    m.panel(a/2,(1.02+floor)/2,0,a,1.02-floor,trim,10);
    for(let j=0;j<n;j++){
      const top=H*(j+1),l=top-H+1.02,t=top-.3;
      m.panel(a/2,t+.66,0,a,1.32,trim,10);
      m.panel(a/2,(l+t)/2,-r,a,t-l,back);
      if(lod)continue;
      m.quad([0,l,.021],[a,l,.021],[a,l,-r],[0,l,-r],under,CUT_STONE);
      m.quad([0,t,-r],[a,t,-r],[a,t,.021],[0,t,.021],under,CUT_STONE);
      m.panel(a/2,t+.1,.016,a,.18,0x999083,ENAMEL);
      if(j===n-1)m.panel(a/2,top+.962,.033,a,.116,0xded7c7,CUT_STONE);
      if(a>5.04){
        const pitch=7.81;
        for(let x=1.91;x<a-1.62;x+=pitch){
          m.panel(x,t-.184,-r+.04,1.86,.043,0xb8b7a2,ENAMEL)
        }
      }
    }
    if(!lod){
      const count=Math.max(1,Math.round(a/7.946));
      for(let j=0;j<=count;j++){
        const x=.28+(a-.56)*j/count;
        blade(m,x,floor,h+1.02,.56,.56,0xada79e,CUT_STONE,-r)
      }
    }
  });
  m.flat(rings,y+h,0x958e85,10,3.14)
}
