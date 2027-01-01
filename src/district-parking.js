import {BUFF_BRICK,CUT_STONE,ENAMEL,IRON_SASH,LOUVRES,PARKING_BAY,PARKING_PANEL,PARKING_PRECAST,PARKING_RIB} from './landmark-surfaces.js';
import {garageLip,highlandWalls,northDeck} from './district-highland.js';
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

// Distinct architectural finishes per UW-Madison parking structure:
//   36 Observatory Dr: weathered cool grey ribbed precast, pale piers, red-brown brick stair returns
//   76 University Bay (Nielsen): warm tan-terracotta buff brick spandrels framed by crisp pale limestone piers & slab bands
//   17 Engineering Dr (Camp Randall): warm sandy-buff vertical-scored precast & chunky buff piers
//   46 Lake & Johnson (East Campus): bright ivory-cream smooth architectural precast, contrasting warm buff piers, brick base
//   67 Linden Dr: warm red-tan masonry spandrels, pale concrete fascia bands, slatted bronze screens
//   75 Hospital / Highland: pale clinical limestone ribbed precast, dark charcoal-bronze fascia trim
//   20 University Ave: warm buff brick spandrels & limestone trim
//   41 West Campus: weathered grey ribbed precast concrete
export const deckStyles={
  17:{
    spandrelTile:PARKING_PRECAST,spandrelColor:0xcab492,
    baseTile:PARKING_PRECAST,baseColor:0xbba685,
    pierTile:CUT_STONE,pierColor:0xc2ad8e,pierWidth:.66,
    soffitColor:0x8c8273,fasciaTile:ENAMEL,fasciaColor:0x7e7260,
    copingColor:0xded1b8,towerTile:CUT_STONE,towerColor:0xc8b89b,towerGlass:true,
    warmth:.52,bayStyle:.28
  },
  20:{
    spandrelTile:BUFF_BRICK,spandrelColor:0xc8b08c,
    baseTile:CUT_STONE,baseColor:0xbab1a1,
    pierTile:CUT_STONE,pierColor:0xd4cbb8,pierWidth:.58,
    soffitColor:0x8b8478,fasciaTile:CUT_STONE,fasciaColor:0xcfc6b5,
    copingColor:0xe1dacb,towerTile:BUFF_BRICK,towerColor:0xc8b08c,towerGlass:false,
    warmth:.58,bayStyle:.70
  },
  36:{
    spandrelTile:PARKING_RIB,spandrelColor:0xb4b0a7,
    baseTile:PARKING_RIB,baseColor:0xa7a39a,
    pierTile:CUT_STONE,pierColor:0xc8c3b9,pierWidth:.58,
    soffitColor:0x7f7c75,fasciaTile:ENAMEL,fasciaColor:0x68655e,
    copingColor:0xdad6cb,towerTile:7,towerColor:0xb47058,towerGlass:true,
    warmth:.42,bayStyle:.22
  },
  41:{
    spandrelTile:PARKING_RIB,spandrelColor:0xb9b6ae,
    baseTile:PARKING_RIB,baseColor:0xaeaba3,
    pierTile:CUT_STONE,pierColor:0xc4c0b7,pierWidth:.56,
    soffitColor:0x807d76,fasciaTile:ENAMEL,fasciaColor:0x7c7870,
    copingColor:0xd4d0c6,towerTile:PARKING_RIB,towerColor:0xb9b6ae,towerGlass:false,
    warmth:.45,bayStyle:.25
  },
  46:{
    spandrelTile:PARKING_PANEL,spandrelColor:0xdad1be,
    baseTile:BUFF_BRICK,baseColor:0xb89a7a,
    pierTile:CUT_STONE,pierColor:0xc1b298,pierWidth:.62,
    soffitColor:0x969084,fasciaTile:CUT_STONE,fasciaColor:0xcac0ac,
    copingColor:0xe6dfd0,towerTile:CUT_STONE,towerColor:0xd2c8b4,towerGlass:true,
    warmth:.14,bayStyle:.74
  },
  67:{
    spandrelTile:BUFF_BRICK,spandrelColor:0xb98765,
    baseTile:CUT_STONE,baseColor:0xb6aea1,
    pierTile:BUFF_BRICK,pierColor:0xc6a382,pierWidth:.60,
    soffitColor:0x827b71,fasciaTile:CUT_STONE,fasciaColor:0xd0c9ba,
    copingColor:0xdcd5c6,towerTile:LOUVRES,towerColor:0x57524a,towerGlass:false,
    warmth:.84,bayStyle:.92
  },
  75:{
    spandrelTile:PARKING_RIB,spandrelColor:0xd2cdc2,
    baseTile:CUT_STONE,baseColor:0xc5c0b5,
    pierTile:CUT_STONE,pierColor:0xdad6cc,pierWidth:.58,
    soffitColor:0x8e8b84,fasciaTile:ENAMEL,fasciaColor:0x5b5d5a,
    copingColor:0xe2ded4,towerTile:CUT_STONE,towerColor:0xd2cdc2,towerGlass:true,
    warmth:.18,bayStyle:.50
  },
  76:{
    spandrelTile:BUFF_BRICK,spandrelColor:0xc8996e,
    baseTile:CUT_STONE,baseColor:0xbeb9af,
    pierTile:CUT_STONE,pierColor:0xd6d2c8,pierWidth:.62,
    soffitColor:0x8e8980,fasciaTile:CUT_STONE,fasciaColor:0xd4d0c6,
    copingColor:0xe2ded3,towerTile:CUT_STONE,towerColor:0xd2cec4,towerGlass:false,
    warmth:.78,bayStyle:.48
  }
};

export function parking(m,b,w,lod){
  const [id,,,y,,,rings]=b;
  const [lot,h,n]=decks[id],H=h/n;
  if(lot===63){
    m.at();
    northDeck(m,lod);
    garageLip(m,b,lod);
    highlandWalls(m,w,lod);
    return
  }
  const style=deckStyles[lot]||deckStyles[41];
  const openFrac=Math.max(.45,Math.min(.75,(H-1.32)/H));
  const bayTint=[openFrac,style.warmth,style.bayStyle];
  for(const ring of rings)elevations(m,ring,y,a=>{
    const [x,,z]=m.point(a/2,0,0);
    const floor=Math.min(-1.2,w.altitude(x,z)-y-1.49);
    if(a<3.15){
      m.panel(a/2,(h+1.06+floor)/2,0,a,h+1.06-floor,style.towerColor,style.towerTile,a/3.6,(h+1.06-floor)/3.2);
      if(!lod&&style.towerGlass&&a>=1.65&&h>=8){
        const gw=Math.min(1.4,a*.48),gh=h-2.1;
        m.panel(a/2,1.5+gh/2,.024,gw,gh,0x9fb2b8,IRON_SASH,Math.max(1,Math.round(gw/.65)),Math.max(2,Math.round(gh/1.6)))
      }
      return
    }
    // Continuous recessed bay behind every opening. U carries meters along
    // the edge and V carries level phase (0 at sill, openFrac at soffit)
    // so both WebGL 2 and WebGPU trace real 3D soffits, columns and backlit gaps.
    const r=lod?.002:.451;
    const spanH=h-.3-1.02;
    m.panel(a/2,(1.02+h-.3)/2,-r,a,spanH,bayTint,PARKING_BAY,a,spanH/H);
    m.panel(a/2,(1.02+floor)/2,0,a,1.02-floor,style.baseColor,style.baseTile,a/3.6,(1.02-floor)/1.32);
    for(let j=0;j<n;j++){
      const top=H*(j+1),l=top-H+1.02,t=top-.3;
      m.panel(a/2,t+.66,0,a,1.32,style.spandrelColor,style.spandrelTile,a/3.6,1);
      if(lod)continue;
      m.quad([0,l,.021],[a,l,.021],[a,l,-r],[0,l,-r],style.soffitColor,CUT_STONE);
      m.quad([0,t,-r],[a,t,-r],[a,t,.021],[0,t,.021],style.soffitColor,CUT_STONE);
      m.panel(a/2,t+.1,.016,a,.18,style.fasciaColor,style.fasciaTile);
      if(j===n-1)m.panel(a/2,top+.962,.033,a,.116,style.copingColor,CUT_STONE);
    }
    if(!lod){
      const count=Math.max(1,Math.round(a/7.946));
      const pw=style.pierWidth;
      for(let j=0;j<=count;j++){
        const u=pw*.5+(a-pw)*j/count;
        const corner=(j===0||j===count)&&lot===36;
        blade(m,u,floor,h+1.02,pw,.56,corner?style.towerColor:style.pierColor,corner?style.towerTile:style.pierTile,-r)
      }
    }
  });
  m.flat(rings,y+h,0x958e85,10,3.14)
}
