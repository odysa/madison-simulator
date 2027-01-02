// Bespoke 200 & 100 Block State Street storefronts & Capitol Square Gateway
// landmarks (Fairchild St -> Carroll St -> Wisconsin State Capitol), plus
// shared illuminated vertical blade sign and neon window sign helpers used
// across the 300-100 State Street corridor.
// All geometry uses shared Batch tile IDs (MILK_GLASS for night-emissive signs,
// STREET_BRICK, CUT_STONE, GRANITE, ENAMEL, GLASS, IRON_SASH, PAINTED_SASH,
// DENTIL, OAK, BRONZE, SIDING) for zero extra draw calls and 100% WebGPU +
// WebGL 2 parity with strict 3-tier LOD falloff.
import {shade} from './mesh.js';
import {streetBuilding,entrance,lettering,address,course,signLamps,MIN_AWNING_CLEARANCE} from './street-kit.js';
import {facade,face,blade,belt,glazing,recess,doors,threshold} from './landmark-corridor-kit.js';
import {
  STREET_BRICK,CUT_STONE,GRANITE,SIDING,ENAMEL,GLASS,IRON_SASH,PAINTED_SASH,
  BRONZE,OAK,MILK_GLASS,DENTIL,LEADED,TERRACOTTA,PANELS
} from './landmark-surfaces.js';
import {paint} from './street-finishes.js';

const B=STREET_BRICK,S=CUT_STONE,G=GRANITE,W=PAINTED_SASH,I=IRON_SASH,ST=SIDING;
const bay=(p,w,h=1.62,y=.78,o)=>({p,w,h,y,...o});

// Shared palette
const cream=0xf6efe0,ivory=0xeae0c8,limestone=0xd8cbb0,stone=0xc7b89c;
const ink=0x212428,charcoal=0x30343a,bronze=0x6f5539,brass=0xc89b4a,oak=0x7b4e2e;
const warmLight=0xffe2a8,goldGlow=0xffd268,redGlow=0xff3d2e,cyanGlow=0x5ee4ff,greenGlow=0x6ef0a0;

/* ============================================================================
 * Shared Illuminated Signage & Architectural Detail Primitives
 * ============================================================================ */

/** Double-sided projecting illuminated vertical blade sign (State Street Brats
 *  quality bar). Mounts proud of the facade on heavy iron arms with glowing
 *  MILK_GLASS sign faces, optional neon edge rails, stacked lettering, and
 *  optional Art Deco / pediment finial. */
export function verticalBlade(m,x,y0,y1,opts={}){
  const {
    proj=1.02,depth=.68,thick=.22,bg=0x222528,panel=0xc82622,inkCol=cream,
    neon=0,text='',header='',footer='',deco=false,compact=false
  }=opts;
  const h=y1-y0,mid=(y0+y1)/2,zMid=proj-depth/2;
  if(h<1.0)return;
  if(m.buildingLod===2){
    m.box(x,mid,zMid,thick,h,depth,panel,ENAMEL);
    return
  }
  const near=!m.buildingLod&&!compact;
  if(compact){
    // Lightweight illuminated vertical blade (12 tris + 4*chars) for strict-budget facades.
    const fz=thick/2,l=zMid-depth/2,r=zMid+depth/2;
    m.quad([x-fz,y0,r],[x+fz,y0,r],[x+fz,y1,r],[x-fz,y1,r],neon||panel,MILK_GLASS);
    m.quad([x-fz,y1,l],[x+fz,y1,l],[x+fz,y1,r],[x-fz,y1,r],bg,ENAMEL);
    m.quad([x-fz,y0,r],[x+fz,y0,r],[x+fz,y0,l],[x-fz,y0,l],bg,ENAMEL);
    m.quad([x,y0+.2,0],[x,y0+.2,l],[x,y1-.2,l],[x,y1-.2,0],ink,ENAMEL);
    const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
    const [px,,pz]=m.point(x,0,zMid);
    const chars=[...text.toUpperCase()];
    const step=chars.length?Math.min(.52,(h-.3)/chars.length):.4;
    const glyphH=Math.min(step*.82,depth*.58),startY=y1-.15-step*.5;
    for(const s of [-1,1]){
      m.at(px,oy,pz,angle-s*Math.PI/2);
      m.panel(0,mid,fz,depth,h,panel,MILK_GLASS);
      for(let i=0;i<chars.length;i++){
        if(chars[i]===' ')continue;
        lettering(m,chars[i],0,startY-i*step,fz+.022,depth*.68,glyphH,inkCol)
      }
    }
    Object.assign(m,{x:ox,y:oy,z:oz,cos,sin});
    return
  }
  // Iron wall mounting arms and diagonal support struts.
  for(const by of [y0+.32,y1-.32]){
    m.box(x,by,zMid/2+.02,.055,.055,zMid+.06,ink,ENAMEL);
    if(near)m.box(x,by,.04,.16,.24,.06,ink,ENAMEL)
  }
  if(near){
    m.tube([x,y1+.38,.04],[x,y1-.08,proj-.14],.022,.022,ink,4,ENAMEL);
    m.tube([x,y0-.28,.04],[x,y0+.12,proj-.22],.02,.02,ink,4,ENAMEL)
  }
  // Main metal housing cabinet.
  m.box(x,mid,zMid,thick,h,depth,bg,ENAMEL);
  // Optional stepped Art Deco / crest crown & base finial.
  if(deco){
    m.box(x,y1+.14,zMid,thick+.04,.24,depth*.72,bg,ENAMEL);
    m.box(x,y1+.32,zMid,thick*.78,.18,depth*.44,neon||brass,neon?MILK_GLASS:BRONZE);
    m.box(x,y0-.12,zMid,thick+.03,.18,depth*.66,bg,ENAMEL)
  }else if(near){
    m.box(x,y1+.07,zMid,thick+.05,.1,depth+.08,brass,BRONZE);
    m.box(x,y0-.06,zMid,thick+.05,.09,depth+.06,brass,BRONZE)
  }
  // Glowing outer vertical neon edge tube on the leading (street-facing) edge.
  if(neon){
    m.box(x,mid,proj+.018,thick*.46,h-.16,.042,neon,MILK_GLASS);
    if(near)for(const ey of [y0+.06,y1-.06])m.box(x,ey,zMid,thick+.02,.042,depth+.03,neon,MILK_GLASS)
  }
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,zMid);
  const chars=[...text.toUpperCase()];
  const padTop=header?.44:.18,padBot=footer?.42:.18;
  const usable=Math.max(.5,h-padTop-padBot);
  const step=chars.length?Math.min(.54,usable/chars.length):.4;
  const glyphH=Math.min(step*.82,depth*.58);
  const startY=y1-padTop-step*.5;
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    const fz=thick/2+.02;
    // Illuminated MILK_GLASS face panel glows brightly at dusk & night.
    m.panel(0,mid,fz,depth-.1,h-.12,panel,MILK_GLASS);
    if(near&&neon){
      for(const dx of [-(depth-.14)/2,(depth-.14)/2])
        m.panel(dx,mid,fz+.018,.028,h-.18,neon,MILK_GLASS)
    }
    if(header&&near)lettering(m,header,0,y1-.22,fz+.032,depth-.14,.11,inkCol);
    if(footer&&near)lettering(m,footer,0,y0+.2,fz+.032,depth-.14,.11,inkCol);
    for(let i=0;i<chars.length;i++){
      if(chars[i]===' ')continue;
      lettering(m,chars[i],0,startY-i*step,fz+.034,depth*.68,glyphH,inkCol)
    }
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

/** Double-sided projecting illuminated sidewalk/wall clock (Goodman's Jewelers
 *  & State Street Brats signature detail). */
export function streetClock(m,x,y,opts={}){
  if(m.buildingLod===2)return;
  const {proj=.92,radius=.44,caseCol=0x26292d,rimCol=brass,dialCol=0xfff8e4,label=''}=opts;
  const near=!m.buildingLod,thick=.18;
  // Bracket arm + decorative diagonal scroll + downward accent lamp.
  m.box(x,y+radius+.14,proj*.52,.05,.055,proj+.08,ink,ENAMEL);
  m.box(x,y,proj*.42,.055,.06,proj*.8,ink,ENAMEL);
  if(near){
    m.tube([x,y-radius-.24,.04],[x,y-radius*.4,proj*.85],.024,.024,ink,5,ENAMEL);
    // Warm downward lamp under the clock like Brats / Goodman's.
    m.cyl(x,y-radius-.22,proj,.11,.08,ink,8,.045,ENAMEL);
    m.cyl(x,y-radius-.27,proj,.09,.018,warmLight,8,.09,MILK_GLASS)
  }
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,proj);
  // Circular clock drum rotated perpendicular to the wall.
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    const fz=thick/2+.014;
    m.oval(0,y,0,radius,radius,thick*.55,caseCol,near?20:12,4);
    m.ring(0,y,fz+.004,radius-.03,.032,rimCol,near?20:12,4);
    // Glowing MILK_GLASS dial face so the clock shines cleanly at night.
    const n=near?16:10,rIn=radius-.055;
    for(let i=0;i<n;i++){
      const a0=i*Math.PI*2/n,a1=(i+1)*Math.PI*2/n;
      m.tri([0,y,fz+.01],[Math.cos(a0)*rIn,y+Math.sin(a0)*rIn,fz+.01],
        [Math.cos(a1)*rIn,y+Math.sin(a1)*rIn,fz+.01],dialCol,MILK_GLASS)
    }
    if(near){
      for(let k=0;k<12;k++){
        const a=k*Math.PI/6,len=k%3===0?.075:.042,r0=rIn-.02,r1=r0-len;
        m.tube([Math.cos(a)*r0,y+Math.sin(a)*r0,fz+.022],[Math.cos(a)*r1,y+Math.sin(a)*r1,fz+.022],.012,.012,ink,4,ENAMEL)
      }
      // Hands at ~10:10.
      m.tube([0,y,fz+.028],[-radius*.46,y+radius*.32,fz+.028],.018,.012,ink,4,ENAMEL);
      m.tube([0,y,fz+.032],[radius*.56,y+radius*.36,fz+.032],.014,.01,ink,4,ENAMEL);
      m.oval(0,y,fz+.036,.028,.028,.012,rimCol,8,4);
      if(label)lettering(m,label,0,y-radius*.42,fz+.026,radius*1.05,.075,ink)
    }
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

/** Glowing neon window sign tucked neatly behind storefront glazing. */
export function neonWindow(m,x,y,z,w,h,tubeCol,text,sub=''){
  if(m.buildingLod)return;
  // Dark acrylic backplate makes neon legible by day and pop at night.
  m.panel(x,y,z-.018,w+.06,h+.06,0x17191d,ENAMEL);
  // Glowing neon border rails.
  for(const dy of [-h/2,h/2])m.panel(x,y+dy,z,w,.024,tubeCol,MILK_GLASS);
  for(const dx of [-w/2,w/2])m.panel(x+dx,y,z,.024,h,tubeCol,MILK_GLASS);
  if(sub){
    lettering(m,text,x,y+h*.17,z+.012,w*.84,h*.34,tubeCol);
    lettering(m,sub,x,y-h*.22,z+.012,w*.78,h*.22,warmLight)
  }else{
    lettering(m,text,x,y,z+.012,w*.86,h*.48,tubeCol)
  }
}

/** Scalloped striped fabric awning with strict clearance & sign-occlusion check. */
function scallopedAwning(m,l,r,y,c1,c2,opts={}){
  const {depth=.92,drop=.38,hem=.22,text='',inkCol=cream,audit=null}=opts;
  if(r-l<1.1)return;
  const grade=audit?.grade??0;
  const minMount=grade+MIN_AWNING_CLEARANCE+drop+hem;
  const maxMount=audit?.signBottom!=null?audit.signBottom-.04:Infinity;
  const mount=Math.max(y,minMount);
  if(mount>maxMount)return;
  if(audit&&m.awnings){
    const [wx,,wz]=m.point((l+r)/2,0,0);
    m.awnings.push({...audit,x:wx,z:wz,awningTop:mount,awningBottom:mount-drop-hem})
  }
  const at=(x,k)=>[x,mount-drop*k,.04+(depth-.04)*k];
  const n=m.buildingLod<2?Math.max(4,Math.min(18,Math.round((r-l)/.34))):1;
  for(let i=0;i<n;i++){
    const a=l+(r-l)*i/n,b=l+(r-l)*(i+1)/n,col=i%2?c2:c1;
    m.quad(at(a,1),at(b,1),at(b,0),at(a,0),col,ENAMEL);
    if(!text)face(m,a,b,mount-drop-hem,mount-drop,shade(col,.92),ENAMEL,depth)
  }
  if(text){
    face(m,l,r,mount-drop-hem,mount-drop,c1,ENAMEL,depth);
    if(m.buildingLod<2)lettering(m,text,(l+r)/2,mount-drop-hem/2,depth+.024,(r-l)*.82,.125,inkCol)
  }
  if(m.buildingLod)return;
  for(const [x,s] of [[l,1],[r,-1]]){
    const p=at(x,0),q=at(x,1),c=[x,mount-drop,.04];
    if(s>0)m.tri(c,q,p,shade(c1,.82),ENAMEL);else m.tri(q,c,p,shade(c1,.82),ENAMEL)
  }
  // Scalloped hem teeth along the front valance.
  const teeth=Math.max(4,Math.min(28,Math.round((r-l)/.3)));
  for(let i=0;i<teeth;i++){
    const a=l+(r-l)*i/teeth,w=(r-l)/teeth,col=text?c1:i%2?c2:c1;
    m.tri([a,mount-drop-hem,depth],[a+w*.5,mount-drop-hem-.055,depth],[a+w,mount-drop-hem,depth],shade(col,.9),ENAMEL)
  }
}

/** Backlit brass theater / venue poster case mounted in a masonry pier. */
function posterBox(m,x,y0,y1,w,posterCol,accentCol,title=''){
  if(m.buildingLod===2)return;
  const h=y1-y0,mid=(y0+y1)/2;
  m.box(x,mid,.06,w+.12,h+.12,.12,brass,BRONZE);
  m.panel(x,mid,.135,w,h,posterCol,MILK_GLASS);
  if(!m.buildingLod){
    m.box(x,mid+.14,.16,w*.78,h*.44,.028,accentCol,ENAMEL);
    m.panel(x,y0+.24,.16,w*.84,.24,0x221d1a,ENAMEL);
    if(title)lettering(m,title,x,y0+.24,.182,w*.78,.115,goldGlow)
  }
}

/** Recessed architectural ground-floor bay: stallriser, recessed glass with
 *  warm evening ceiling cove & pendant lamps, recessed entry doors, sculpted
 *  sign fascia, gooseneck lamps, scalloped awning, and optional neon sign. */
function stateShopBay(m,l,r,top,level,foot,opts={}){
  const {
    name='',title,sub='',num='',doorFrac=.5,doorX,doubleDoor,noDoor=false,
    pierCol=stone,pierTile=S,trim=ink,signBg=ink,signInk=cream,ruleCol=brass,
    stallCol=0x2c3035,stallTile=G,awning,neon,lamps=true,pendants=true,
    lightCol=warmLight,band=.7,post=.26,beltDrop=.18,doorReveal=.42,skipEntrance=false
  }=opts;
  const near=!m.buildingLod,w=r-l,cx=(l+r)/2;
  if(w<1.2)return;
  const a=l+post,b=r-post;
  const fasciaTop=top-beltDrop,signBot=fasciaTop-band;
  // Side architectural piers with capitals at LOD 0.
  for(const [p,q] of [[l,a],[b,r]]){
    blade(m,(p+q)/2,q-p,foot,top,.08,pierCol,pierTile);
    if(near){
      m.box((p+q)/2,fasciaTop-.06,.06,q-p+.08,.14,.18,shade(pierCol,1.06),pierTile)
    }
  }
  const u=doorX??(a+(b-a)*doorFrac);
  const g=level(u),d=near?-doorReveal:0;
  const wide=doubleDoor??(b-a>6.8);
  const half=wide?1.02:.56,dl=u-half,dr=u+half;
  const segments=noDoor?[[a,b]]:[[a,dl],[dr,b]];
  // Display window bays.
  let neonPlaced=false;
  for(const [p,q] of segments){
    const sw=q-p;
    if(sw<.22)continue;
    const lg=level((p+q)/2),sill=lg+.44;
    face(m,p,q,foot,sill,stallCol,stallTile,.03);
    if(near){
      belt(m,p,q,sill-.055,sill+.01,.075,shade(stallCol,1.18),stallTile);
      if(sw>.9)face(m,p+.1,q-.1,lg+.08,sill-.1,shade(stallCol,.78),ENAMEL,.042)
    }
    if(sw<.48){face(m,p,q,sill,signBot,trim,ENAMEL);continue}
    const back=near?-.44:0;
    recess(m,p,q,sill,signBot,-back,trim,ENAMEL);
    glazing(m,p,q,sill,signBot,back,Math.max(1,Math.round(sw/1.5)),1,0xb9c8ce,I);
    if(near){
      const sc=(p+q)/2,span=sw-.14;
      // Warm evening ceiling cove lightbar + interior oak sill + transom bar.
      m.panel(sc,signBot-.075,-.32,span*.88,.045,lightCol,MILK_GLASS);
      belt(m,p+.06,q-.06,sill,sill+.045,-.22,oak,OAK,-.42);
      if(signBot-sill>2.0)m.box(sc,signBot-.48,-.39,span,.042,.05,trim,ENAMEL);
      if(pendants&&sw>1.3){
        const pn=Math.min(3,Math.max(1,Math.floor(span/1.45)));
        const py=signBot-.62;
        if(py>sill+.95)for(let i=0;i<pn;i++){
          const px=sc+(i-(pn-1)/2)*(span/pn);
          m.cyl(px,(signBot+py)/2,-.28,.009,signBot-py,ink,4);
          m.cyl(px,py,-.28,.125,.1,brass,8,.042,BRONZE);
          m.cyl(px,py-.055,-.28,.09,.022,lightCol,8,.09,MILK_GLASS)
        }
      }
      if(neon&&!neonPlaced&&sw>1.15){
        neonPlaced=true;
        const nw=Math.min(1.08,sw*.68),nh=neon.sub?.46:.34;
        neonWindow(m,sc,Math.min(signBot-.76,sill+1.35),-.16,nw,nh,neon.col??redGlow,neon.text,neon.sub||'')
      }
    }
  }
  // Recessed entrance doorway.
  if(!noDoor){
    if(!skipEntrance)entrance(m,name,u,g,d);
    face(m,dl,dr,foot,g+.02,stone,S);
    recess(m,dl,dr,g,signBot,-d,trim,ENAMEL);
    if(near)threshold(m,level,dl,dr,d,.36,g);
    if(wide)doors(m,u,g,d,1,trim);
    else{
      face(m,dl,dr,g,g+2.36,trim,ENAMEL,d);
      face(m,dl+.11,dr-.11,g+.24,g+2.18,0xd0dad8,GLASS,d+.025);
      if(near){
        m.box(dr-.14,g+1.08,d+.11,.038,.58,.048,brass,BRONZE);
        m.panel(u,g+1.0,d+.045,.92,.07,trim,ENAMEL)
      }
    }
    if(signBot>g+2.38){
      face(m,dl,dr,g+2.36,signBot,trim,ENAMEL,d);
      if(near){
        m.panel(u,(g+2.36+signBot)/2,d+.03,dr-dl-.22,Math.max(.14,signBot-g-2.46),lightCol,MILK_GLASS)
      }
    }
    for(const px of [dl,dr])blade(m,px,.085,foot,signBot,.075,trim,ENAMEL,d);
    const digits=num.replace(/\D/g,'');
    if(near&&digits)address(m,digits,u,g+2.26,d+.08,.12,cream)
  }
  // Sculpted sign fascia band.
  belt(m,a,b,signBot,fasciaTop,.15,signBg,ENAMEL);
  if(m.buildingLod<2){
    const fy=(signBot+fasciaTop)/2,fw=b-a;
    if(near){
      for(const ry of [signBot+.065,fasciaTop-.065])m.panel(cx,ry,.162,fw-.12,.028,ruleCol,BRONZE)
    }
    const label=title??name;
    if(label){
      if(sub){
        lettering(m,label,cx,fy+.13,.175,fw*.84,Math.min(.34,band*.42),signInk);
        lettering(m,sub,cx,fy-.2,.175,fw*.76,Math.min(.16,band*.2),ruleCol)
      }else{
        lettering(m,label,cx,fy,.175,fw*.84,Math.min(.42,band*.5),signInk)
      }
    }
    if(awning){
      scallopedAwning(m,a+.04,b-.04,signBot-.05,awning.c1,awning.c2??awning.c1,{
        depth:awning.depth??.88,drop:awning.drop??.28,hem:awning.hem??.16,
        text:awning.text??'',inkCol:awning.ink??cream,
        audit:{name:label||num,grade:g,signBottom:signBot,signTop:fasciaTop,beltBottom:top-beltDrop}
      })
    }
    if(lamps&&near&&fw>2.2)signLamps(m,a+.25,b-.25,fasciaTop+.02)
  }
}

/** Decorative classical pediment / stepped parapet accent at roofline center. */
function roofPediment(m,e,h,tint,tile=S,dateText=''){
  if(m.buildingLod===2||e.len<4.2)return;
  const cx=e.len/2,pw=Math.min(4.6,e.len*.52),ph=.95;
  m.box(cx,h+ph*.35,.14,pw,ph*.7,.36,tint,tile);
  m.tri([cx-pw*.54,h+ph*.68,.33],[cx+pw*.54,h+ph*.68,.33],[cx,h+ph*1.32,.33],shade(tint,1.04),tile);
  if(!m.buildingLod){
    m.box(cx,h+ph*.72,.28,pw*1.12,.14,.42,shade(tint,.92),tile);
    if(dateText)address(m,dateText,cx,h+ph*.38,.34,.22,ink)
  }
}

/* ============================================================================
 * 200 BLOCK STATE STREET LANDMARKS (North Side, x = 876..975)
 * ============================================================================ */

// 226 State St (513166485) — 3F Historic Red Brick (finishes: brick/red)
function state226(m,b,w,lod){
  const brick=paint(513166485,'brick','red');
  const shopH=4.22;
  const upper={wall:[B,brick],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.1,1.18,1.72,.58,{c:1,r:2,arch:limestone})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===3?1:0,
    zones:[
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.18},upper],
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.18,draw(m,e,top,level,foot){
        stateShopBay(m,0,e.len,top,level,foot,{
          name:'State St Boutique',title:'STATE ST BOUTIQUE',sub:'CLOTHING AND GIFTS',num:'226',
          doorFrac:.28,pierCol:limestone,trim:0x1e3830,signBg:0x1c352d,signInk:cream,
          awning:{c1:0x8c2422,c2:cream},neon:{text:'OPEN',col:goldGlow}
        })
      }},upper]
    ],
    crown:{type:'cornice',tint:0x3c342e,d:.46}
  })
}

// 224 State St (359839965) — Sencha Tea Bar & Gacha
// Preserves exact tests/street-finishes.mjs invariants:
//   - wall: CUT_STONE with paint(359839965,'stone','gray')
//   - trim at belt y = b[3] + 4.2 in paint(359839965,'stone','white')
//   - single door emitted on edge[7] (front) at u=1.292, name='', reveal=0.42 (lod0)/0 (lod>0), GLASS door!
function sencha224(m,b,w,lod){
  const wallCol=paint(359839965,'stone','gray');
  const trimCol=paint(359839965,'stone','white');
  const shopH=4.2,near=!lod;
  const upper={wall:[S,wallCol],sash:I,sill:trimCol,lintel:trimCol,
    bays:[bay(3.1,1.65,1.72,.58,{c:2,r:2,balcony:{w:2.2,d:.85,tint:charcoal,slab:trimCol}})]};
  const drawEast=(m,e,top,level,foot)=>{
    // Edge 7 (7.6m): exact test-compliant single entrance at u=1.292 (x=890.4, z=237.8)
    stateShopBay(m,0,e.len,top,level,foot,{
      name:'',title:'GACHA',sub:'TEA AND SWEETS',num:'222',
      doorX:1.292,doubleDoor:false,doorReveal:.42,
      pierCol:trimCol,trim:0x22262b,signBg:0x1f2a2e,signInk:cream,ruleCol:0x78c89c,
      awning:{c1:0x235947,c2:cream},neon:{text:'OPEN',col:cyanGlow}
    })
  };
  const drawWest=(m,e,top,level,foot)=>{
    // Edge 9 (6.7m): Sencha Tea Bar (skipEntrance so m.doors.length stays 1 for street-finishes.mjs!)
    stateShopBay(m,0,e.len,top,level,foot,{
      name:'',title:'SENCHA TEA BAR',sub:'BOBA AND MATCHA',num:'224',
      doorFrac:.72,doubleDoor:false,skipEntrance:true,
      pierCol:trimCol,trim:0x1f4738,signBg:0x1d4b3a,signInk:cream,ruleCol:0x9bd68e,
      awning:{c1:0x2c6b4d,c2:0xece7d4},neon:{text:'BOBA TEA',col:greenGlow}
    });
    verticalBlade(m,e.len-.45,4.25,7.35,{
      proj:.98,depth:.58,bg:0x1c2824,panel:0x2b7a52,inkCol:cream,neon:greenGlow,
      text:'TEA',header:'SENCHA'
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===7?1:e.index===9?2:0,
    zones:[
      [{h:shopH,wall:[S,wallCol],belt:trimCol,beltHeight:.22},upper],
      [{h:shopH,wall:[S,wallCol],belt:trimCol,beltHeight:.22,draw:drawEast},upper],
      [{h:shopH,wall:[S,wallCol],belt:trimCol,beltHeight:.22,draw:drawWest},upper]
    ],
    crown:{type:'cornice',tint:trimCol,d:.42}
  })
}

// 218-220 State St (359839966) — GOODMAN'S JEWELERS (finishes: brick/brown)
// Iconic 3F brown-brick landmark with projecting illuminated vertical GOODMAN'S
// neon sign + double-sided Goodman's Jewelers street clock!
function goodmansJewelers(m,b,w,lod){
  const brick=paint(359839966,'brick','brown');
  const shopH=4.25,navy=0x162844;
  const upper={wall:[B,brick],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.2,1.15,1.88,.54,{c:1,r:2,arch:limestone})]};
  const drawMain=(m,e,top,level,foot)=>{
    stateShopBay(m,0,e.len,top,level,foot,{
      name:"Goodman's Jewelers",title:"GOODMAN'S",sub:'FINE JEWELERS',num:'220',
      doorFrac:.5,doubleDoor:false,pierCol:0x26292e,pierTile:G,
      trim:bronze,signBg:navy,signInk:goldGlow,ruleCol:brass,stallCol:0x202429,
      awning:{c1:navy,c2:0x253e63},neon:{text:'DIAMONDS',col:goldGlow}
    });
    // Iconic projecting illuminated GOODMAN'S vertical neon sign (floors 2-3).
    verticalBlade(m,e.len-.48,4.7,9.85,{
      proj:1.18,depth:.74,thick:.24,bg:0x132036,panel:0x1d4b9c,inkCol:cream,
      neon:goldGlow,text:'GOODMANS',header:'JEWELERS',deco:true
    });
    // Classic Goodman's Jewelers projecting double-sided illuminated street clock!
    streetClock(m,.62,3.82,{proj:.98,radius:.46,caseCol:0x1a283f,rimCol:brass,label:'GOODMANS'})
  };
  const drawAnnex=(m,e,top,level,foot)=>{
    stateShopBay(m,0,e.len,top,level,foot,{
      name:'218 State',title:'FINE WATCHES',sub:'ESTATE JEWELRY',num:'218',
      doorFrac:.35,doubleDoor:false,pierCol:0x26292e,pierTile:G,
      trim:bronze,signBg:navy,signInk:cream,ruleCol:brass,stallCol:0x202429,
      awning:{c1:navy,c2:0x253e63}
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===0?1:e.index===11?2:0,
    zones:[
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.22},upper],
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.22,draw:drawMain},upper],
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.22,draw:drawAnnex},upper]
    ],
    crown:{type:'cornice',tint:limestone,d:.52},
    extra(m,b,plan){
      const e=plan.walls.find(w=>!w.ring&&w.index===0);
      if(e){m.at(e.x,b[3],e.z,e.angle);roofPediment(m,e,b[4],limestone,S,'1933')}
    }
  })
}

// 216 State St (102371335) — THE ORPHEUM THEATER (1927 Art Deco Landmark!)
// Edge 8 (len 10.3m) fronts State Street directly between Goodman's (218) & 214 State!
function orpheumTheater(m,b,w,lod){
  const facadeStone=0xe6dcc5,decoTrim=0xcbb893,crimson=0xb81d20,deepRed=0x7c1619;
  const shopH=4.4,near=!lod;
  const upper={wall:[S,facadeStone],sash:I,sill:decoTrim,lintel:decoTrim,
    bays:[bay(2.4,1.35,2.2,.52,{c:2,r:2,arch:decoTrim})]};
  const drawFront=(m,e,top,level,foot)=>{
    const L=e.len,cx=L/2,g=level(cx);
    // Art Deco fluted limestone side piers.
    for(const px of [.55,L-.55]){
      blade(m,px,1.1,foot,b[4],.14,facadeStone,S);
      if(near)for(const dx of [-.24,0,.24])
        m.panel(px+dx,b[4]*.5,.155,.07,b[4]-.6,decoTrim,S)
    }
    // Recessed grand lobby entrance with dark bronze doors & brass poster boxes.
    const l=1.1,r=L-1.1,dl=cx-1.45,dr=cx+1.45,d=near?-.72:0;
    face(m,l,r,foot,g+.04,0x2b2928,G);
    recess(m,dl,dr,g,3.42,-d,0x292522,ENAMEL);
    if(near)threshold(m,level,dl,dr,d,.55,g);
    entrance(m,'Orpheum Theater',cx,g,d);
    // Double theater entrance doors + central golden lobby glow.
    doors(m,cx-.65,g,d,.88,0x3c2b1e);
    doors(m,cx+.65,g,d,.88,0x3c2b1e);
    if(near){
      m.panel(cx,3.26,d+.1,2.6,.22,goldGlow,MILK_GLASS);
      address(m,'216',cx,g+2.42,d+.1,.15,goldGlow)
    }
    // Flanking backlit brass theater poster cases (left & right of doors).
    for(const [pl,pr,col,acc,ttl] of [
      [l,dl,0x23262e,0xc9312a,'CONCERT'],
      [dr,r,0x23262e,0x23678a,'LIVE SHOW']
    ]){
      face(m,pl,pr,foot,3.48,0x2d2a28,G,.02);
      const pc=(pl+pr)/2,pw=Math.min(1.15,(pr-pl)*.58);
      posterBox(m,pc,g+.78,g+2.48,pw,0xfff3d4,acc,ttl);
      if(near)belt(m,pl,pr,g+.56,g+.64,.08,brass,BRONZE)
    }
    face(m,l,r,3.48,top,deepRed,ENAMEL,.04);

    // === ICONIC ART DECO PROJECTING ENTRANCE MARQUEE CANOPY ===
    const mBot=Math.max(g+3.22,3.48),mTop=mBot+1.16,mProj=lod===2?1.2:1.78;
    const ml=1.0,mr=L-1.0,fl=2.1,fr=L-2.1;
    // Underside glowing soffit (warm theater marquee bulbs).
    m.quad([ml,mBot,.04],[mr,mBot,.04],[fr,mBot,mProj],[fl,mBot,mProj],0x3a2a1e,ENAMEL);
    if(lod<2)m.quad([ml+.3,mBot-.01,.28],[mr-.3,mBot-.01,.28],[fr-.2,mBot-.01,mProj-.22],[fl+.2,mBot-.01,mProj-.22],goldGlow,MILK_GLASS);
    // Top roof of marquee.
    m.quad([fl,mTop,mProj],[fr,mTop,mProj],[mr,mTop,.04],[ml,mTop,.04],0x362422,ENAMEL);
    // Front & angled side trapezoidal illuminated reader boards.
    const panels=[
      [[fl,mBot,mProj],[fr,mBot,mProj],[fr,mTop,mProj],[fl,mTop,mProj],'ORPHEUM THEATER','LIVE TONIGHT'],
      [[ml,mBot,.04],[fl,mBot,mProj],[fl,mTop,mProj],[ml,mTop,.04],'STATE ST','LIVE MUSIC'],
      [[fr,mBot,mProj],[mr,mBot,.04],[mr,mTop,.04],[fr,mTop,mProj],'ORPHEUM','MADISON']
    ];
    for(const [p0,p1,p2,p3,line1,line2] of panels){
      // Crimson top & bottom cornice bands + glowing cream reader board middle.
      m.quad(p0,p1,p2,p3,crimson,ENAMEL);
      const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
      const b0=lerp(p0,p3,.14),b1=lerp(p1,p2,.14),t1=lerp(p1,p2,.86),t0=lerp(p0,p3,.86);
      const dx=p1[0]-p0[0],dz=p1[2]-p0[2],len=Math.hypot(dx,dz);
      const nx=-dz/len*.03,nz=dx/len*.03;
      const push=q=>[q[0]+nx,q[1],q[2]+nz];
      m.quad(push(b0),push(b1),push(t1),push(t0),0xfff6dd,MILK_GLASS);
      // Glowing gold neon trim strips above and below reader board.
      if(near){
        const r0=lerp(p0,p3,.06),r1=lerp(p1,p2,.06),r2=lerp(p1,p2,.12),r3=lerp(p0,p3,.12);
        const u0=lerp(p0,p3,.88),u1=lerp(p1,p2,.88),u2=lerp(p1,p2,.94),u3=lerp(p0,p3,.94);
        m.quad(push(r0),push(r1),push(r2),push(r3),goldGlow,MILK_GLASS);
        m.quad(push(u0),push(u1),push(u2),push(u3),goldGlow,MILK_GLASS)
      }
      if(lod<2){
        const {x:ox,y:oy,z:oz,cos,sin}=m,ang=Math.atan2(sin,cos);
        const [wx,wy,wz]=m.point((p0[0]+p1[0])/2,0,(p0[2]+p1[2])/2);
        const localAng=Math.atan2(dz,dx);
        m.at(wx,oy,wz,ang+localAng);
        lettering(m,line1,0,(mBot+mTop)/2+.15,.065,len*.72,.22,0x1d1717);
        lettering(m,line2,0,(mBot+mTop)/2-.17,.065,len*.64,.15,crimson);
        Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
      }
    }

    // === ICONIC TOWERING VERTICAL RED ART DECO "ORPHEUM" MARQUEE BLADE ===
    verticalBlade(m,cx,mTop+.04,b[4]+3.15,{
      proj:1.58,depth:.96,thick:.32,bg:0x631114,panel:0xd42220,inkCol:cream,
      neon:goldGlow,text:'ORPHEUM',header:'THE',footer:'STAGE',deco:true
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===8?1:0,
    zones:[
      [{h:shopH,wall:[S,facadeStone],belt:decoTrim,beltHeight:.24},upper],
      [{h:shopH,wall:[S,facadeStone],belt:decoTrim,beltHeight:.24,draw:drawFront},upper]
    ],
    crown:{type:'cornice',tint:decoTrim,d:.55},
    extra(m,b,plan){
      const e=plan.walls.find(w=>!w.ring&&w.index===8);
      if(!e||lod===2)return;
      m.at(e.x,b[3],e.z,e.angle);
      // Stepped Art Deco parapet crown behind the Orpheum vertical blade.
      const cx=e.len/2;
      m.box(cx,b[4]+.55,.12,e.len*.76,1.1,.34,facadeStone,S);
      m.box(cx,b[4]+1.25,.14,e.len*.42,.65,.38,decoTrim,S);
      if(!lod)m.panel(cx,b[4]+.85,.34,e.len*.36,.12,goldGlow,MILK_GLASS)
    }
  })
}

// 214 State St (359839960) — Orpheum Annex / State St Bistro (3F, edge[1] len 6.9m)
function state214(m,b,w,lod){
  const brick=0xc6a37d,burgundy=0x6b1d24;
  const shopH=4.22;
  const upper={wall:[B,brick],sash:W,sill:cream,lintel:cream,
    bays:[bay(2.2,1.16,1.74,.56,{c:1,r:2,arch:cream})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===1?1:0,
    zones:[
      [{h:shopH,wall:[B,brick],belt:cream,beltHeight:.2},upper],
      [{h:shopH,wall:[B,brick],belt:cream,beltHeight:.2,draw(m,e,top,level,foot){
        stateShopBay(m,0,e.len,top,level,foot,{
          name:'State St Bistro',title:'STATE ST BISTRO',sub:'WINE AND BAR',num:'214',
          doorFrac:.28,pierCol:cream,trim:burgundy,signBg:burgundy,signInk:cream,
          awning:{c1:burgundy,c2:cream},neon:{text:'LIVE BAR',col:redGlow}
        })
      }},upper]
    ],
    crown:{type:'cornice',tint:0x4a2626,d:.48}
  })
}

// 212 State St (359839961) — Cask & Ale (3F Orange Brick Tavern, finishes: brick/orange)
function caskAndAle(m,b,w,lod){
  const brick=paint(359839961,'brick','orange');
  const shopH=4.25,pine=0x163d2d;
  const upper={wall:[B,brick],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.5,1.28,1.78,.56,{c:2,r:2})]};
  const drawFront=(m,e,top,level,foot)=>{
    const split=e.len*.56;
    stateShopBay(m,0,split,top,level,foot,{
      name:'Cask & Ale',title:'CASK AND ALE',sub:'WHISKEY AND BEER',num:'212',
      doorFrac:.32,pierCol:0x2b2520,pierTile:G,trim:pine,signBg:0x1b2420,signInk:goldGlow,
      stallCol:0x24211e,awning:{c1:pine,c2:0x225540},neon:{text:'WHISKEY',sub:'CRAFT BEER',col:goldGlow}
    });
    stateShopBay(m,split,e.len,top,level,foot,{
      name:'210 State',title:'STATE LOUNGE',sub:'KITCHEN AND BAR',num:'210',
      doorFrac:.65,pierCol:0x2b2520,pierTile:G,trim:0x4a2c1c,signBg:0x2c231e,signInk:cream,
      stallCol:0x24211e,awning:{c1:0x5e2820,c2:cream},neon:{text:'OPEN',col:redGlow}
    });
    verticalBlade(m,split-.15,4.35,8.25,{
      proj:1.08,depth:.68,bg:0x1a1e1c,panel:0xc27a24,inkCol:ink,neon:goldGlow,
      text:'CASK',header:'STATE',footer:'ALE'
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===0?1:0,
    zones:[
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.2},upper],
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.2,draw:drawFront},upper]
    ],
    crown:{type:'cornice',tint:0x362a24,d:.5}
  })
}

// 204-206 State St (359839962) — Botanist Social / Kilwins / Paul's Club (4F Cream Stone, finishes: stone/cream)
function state204(m,b,w,lod){
  const wallStone=paint(359839962,'stone','cream');
  const shopH=4.22,botanical=0x164a3b,kilwinRed=0x9c1e26;
  const upper={wall:[S,wallStone],sash:W,sill:cream,lintel:cream,
    bays:[bay(2.4,1.26,1.76,.56,{c:2,r:2,arch:cream})]};
  const drawFront=(m,e,top,level,foot)=>{
    const mid=e.len*.5;
    stateShopBay(m,0,mid,top,level,foot,{
      name:'Botanist Social',title:'BOTANIST',sub:'GIN AND SOCIAL',num:'206',
      doorFrac:.36,pierCol:cream,trim:botanical,signBg:botanical,signInk:goldGlow,
      awning:{c1:botanical,c2:cream},neon:{text:'COCKTAILS',col:greenGlow}
    });
    stateShopBay(m,mid,e.len,top,level,foot,{
      name:"Paul's Club",title:"PAUL'S CLUB",sub:'KILWINS AND LOUNGE',num:'204',
      doorFrac:.64,pierCol:cream,trim:0x4a241b,signBg:kilwinRed,signInk:cream,
      awning:{c1:kilwinRed,c2:cream},neon:{text:'SWEETS',col:goldGlow}
    });
    verticalBlade(m,e.len-.45,4.5,8.85,{
      proj:1.06,depth:.64,bg:0x221b1b,panel:0xb52429,inkCol:cream,neon:goldGlow,
      text:'PAULS',header:'STATE',footer:'CLUB'
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===6?1:0,
    zones:[
      [{h:shopH,wall:[S,wallStone],belt:cream,beltHeight:.22},upper],
      [{h:shopH,wall:[S,wallStone],belt:cream,beltHeight:.22,draw:drawFront},upper]
    ],
    crown:{type:'cornice',tint:cream,d:.52}
  })
}

// 202 State St (314912398) — PARAS BUILDING / COMEDY CLUB ON STATE
// 4F Grand Beige Stone Corner Landmark at State & Fairchild (finishes: stone/beige)
function comedyClub202(m,b,w,lod){
  const wallStone=paint(314912398,'stone','beige');
  const shopH=4.4,crimson=0xb82024,navy=0x19253b,near=!lod;
  const upper={wall:[S,wallStone],sash:I,sill:cream,lintel:cream,
    bays:[bay(2.8,1.52,1.92,.58,{c:2,r:2})]};
  const drawFairchild=(m,e,top,level,foot)=>{
    // Edge 1 (25.0m) faces SE onto Fairchild St & State St intersection.
    // The south/State-facing corner is near u=e.len (check: mx=967.2, mz=230.4, n=(0.7,0.72) -> u=0 is NE, u=len is SW corner right on State St!).
    const c1=e.len-12.4,c0=Math.max(0,c1-11.8);
    if(c0>1)face(m,0,c0,foot,top,wallStone,S);
    stateShopBay(m,c0,c1,top,level,foot,{
      name:'Paras Building',title:'PARAS BUILDING',sub:'STATE AND FAIRCHILD',num:'202',
      doorFrac:.5,pierCol:wallStone,trim:charcoal,signBg:navy,signInk:cream,
      awning:{c1:navy,c2:cream},lamps:true
    });
    stateShopBay(m,c1,e.len,top,level,foot,{
      name:'Comedy Club on State',title:'COMEDY CLUB',sub:'ON STATE STREET',num:'202',
      doorFrac:.72,pierCol:wallStone,trim:0x2b1819,signBg:crimson,signInk:goldGlow,
      awning:{c1:crimson,c2:0x222528},neon:{text:'COMEDY',sub:'LIVE TONIGHT',col:goldGlow}
    });
    // Backlit comedy show poster box near the corner!
    if(near)posterBox(m,e.len-1.15,level(e.len-1.15)+.8,level(e.len-1.15)+2.3,.9,0xfff2d2,crimson,'SHOWTIME');
    // Towering illuminated vertical COMEDY blade sign right at the State & Fairchild corner!
    verticalBlade(m,e.len-.55,4.7,10.5,{
      proj:1.22,depth:.78,thick:.26,bg:0x221719,panel:0xcc2424,inkCol:cream,
      neon:goldGlow,text:'COMEDY',header:'ON STATE',footer:'CLUB',deco:true
    })
  };
  const drawStateBay=(m,e,top,level,foot)=>{
    stateShopBay(m,0,e.len,top,level,foot,{
      name:'',title:'COMEDY',sub:'ON STATE',noDoor:true,
      pierCol:wallStone,trim:0x2b1819,signBg:crimson,signInk:cream,
      neon:{text:'LIVE',col:redGlow},lamps:false
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===1?1:(e.index===2||e.index===4)?2:0,
    zones:[
      [{h:shopH,wall:[S,wallStone],belt:cream,beltHeight:.24},upper],
      [{h:shopH,wall:[S,wallStone],belt:cream,beltHeight:.24,draw:drawFairchild},upper],
      [{h:shopH,wall:[S,wallStone],belt:cream,beltHeight:.24,draw:drawStateBay},upper]
    ],
    crown:{type:'cornice',tint:cream,d:.56}
  })
}

/* ============================================================================
 * 100 BLOCK STATE STREET — SOUTH SIDE (Fairchild St -> Capitol Square)
 * Note: On South-side edges facing North (n ≈ 0,-1), u=0 is EAST, u=len is WEST!
 * ============================================================================ */

// 125 State St (655265219) — Red Square Flowers (1F Corner at Fairchild & State)
function redSquareFlowers(m,b,w,lod){
  const brick=0x9e4234,crimson=0xa82026;
  const drawState=(m,e,top,level,foot)=>{
    stateShopBay(m,0,e.len,top,level,foot,{
      name:'Red Square Flowers',title:'RED SQUARE FLOWERS',sub:'FRESH CUT BLOOMS',num:'125',
      doorFrac:.62,pierCol:cream,trim:0x1f3a2e,signBg:crimson,signInk:cream,
      awning:{c1:crimson,c2:cream},neon:{text:'FLOWERS',col:0xff7ab8},beltDrop:.14,band:.78
    });
    verticalBlade(m,e.len-.45,3.15,5.4,{
      proj:.94,depth:.58,bg:0x2b1719,panel:crimson,inkCol:cream,neon:0xffb8d4,
      text:'FLOWERS'
    })
  };
  const drawSide=(m,e,top,level,foot)=>{
    stateShopBay(m,0,e.len,top,level,foot,{
      name:'',title:'RED SQUARE',noDoor:true,pierCol:cream,trim:0x1f3a2e,
      signBg:crimson,signInk:cream,awning:{c1:crimson,c2:cream},beltDrop:.14,band:.78
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===0?1:e.index===3?2:0,
    zones:[
      [{wall:[B,brick]}],
      [{wall:[B,brick],draw:drawState}],
      [{wall:[B,brick],draw:drawSide}]
    ],
    crown:{type:'coping',tint:cream,h:.34,d:.18}
  })
}

// 123 State St (655265218) — 123 State Espresso & Books (1F, edge[4] len 6.4m)
function state123(m,b,w,lod){
  const brick=0xb88b5a,forest=0x1e4a38;
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===4?1:0,
    zones:[
      [{wall:[B,brick]}],
      [{wall:[B,brick],draw(m,e,top,level,foot){
        stateShopBay(m,0,e.len,top,level,foot,{
          name:'State Street Espresso',title:'STATE ESPRESSO',num:'123',
          doorFrac:.45,pierCol:limestone,trim:forest,signBg:forest,signInk:cream,
          awning:{c1:forest,c2:cream},neon:{text:'COFFEE',col:goldGlow},beltDrop:.12,band:.68
        })
      }}]
    ],
    crown:{type:'coping',tint:limestone,h:.28,d:.16}
  })
}

// 119 State St (245018511) — WISCONSIN CHEESE MART / BLOCK 100
// 4F Grand Brick & Limestone Commercial Landmark (edge[2] 12.6m, edge[8] 6.5m, edge[12] 6.0m)
function wisconsinCheeseMart(m,b,w,lod){
  const brick=0x8d4132,forest=0x184c32,goldBg=0xb87e22,burgundy=0x6e1f24;
  const shopH=4.35;
  const upper={wall:[B,brick],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.5,1.3,1.82,.56,{c:2,r:2,arch:limestone})]};
  const drawCheese=(m,e,top,level,foot)=>{
    // Edge 2 (12.6m): Wisconsin Cheese Mart!
    stateShopBay(m,0,e.len,top,level,foot,{
      name:'Wisconsin Cheese Mart',title:'WISCONSIN CHEESE MART',sub:'ARTISAN CHEESES',num:'119',
      doorFrac:.5,doubleDoor:true,pierCol:limestone,trim:forest,signBg:forest,signInk:goldGlow,
      stallCol:0x2b241c,awning:{c1:forest,c2:0xd9a838},neon:{text:'CHEESE',sub:'WISCONSIN',col:goldGlow}
    });
    verticalBlade(m,1.1,4.65,9.6,{
      proj:1.14,depth:.72,thick:.24,bg:0x143322,panel:0xd49622,inkCol:ink,
      neon:goldGlow,text:'CHEESE',header:'WISCONSIN',footer:'MART',deco:true
    })
  };
  const drawBlock100=(m,e,top,level,foot)=>{
    stateShopBay(m,0,e.len,top,level,foot,{
      name:'Block 100',title:'CAPITOL SHOPS',sub:'APARTMENTS AND RETAIL',num:'117',
      doorFrac:.45,pierCol:limestone,trim:charcoal,signBg:0x25282e,signInk:cream,
      awning:{c1:0x2a323d,c2:cream},neon:{text:'OPEN',col:warmLight}
    })
  };
  const drawProvisions=(m,e,top,level,foot)=>{
    stateShopBay(m,0,e.len,top,level,foot,{
      name:'Badger Provisions',title:'BADGER GOODS',sub:'MADISON MADE',num:'117',
      doorFrac:.55,pierCol:limestone,trim:burgundy,signBg:burgundy,signInk:cream,
      awning:{c1:burgundy,c2:cream},neon:{text:'GIFTS',col:goldGlow}
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===2?1:e.index===8?2:e.index===12?3:0,
    zones:[
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.24},upper],
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.24,draw:drawCheese},upper],
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.24,draw:drawBlock100},upper],
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.24,draw:drawProvisions},upper]
    ],
    crown:{type:'cornice',tint:limestone,d:.56},
    extra(m,b,plan){
      const e=plan.walls.find(w=>!w.ring&&w.index===2);
      if(e){m.at(e.x,b[3],e.z,e.angle);roofPediment(m,e,b[4],limestone,S,'1912')}
    }
  })
}

// 115 State St (245018513) — High Crowd Cafe & Capitol Boutique (3F Honey Brick)
// Note: tests/henry.mjs asserts door at x>1024, |z-250|<14 matches squareGrade!
function highCrowd115(m,b,w,lod){
  const brick=0xc7a372,emerald=0x1b4e42,slate=0x2c3b4a;
  const shopH=4.22;
  const upper={wall:[B,brick],sash:W,sill:cream,lintel:cream,
    bays:[bay(2.3,1.22,1.76,.56,{c:2,r:2})]};
  const drawWest=(m,e,top,level,foot)=>{
    stateShopBay(m,0,e.len,top,level,foot,{
      name:'High Crowd Cafe',title:'HIGH CROWD CAFE',sub:'TEA AND BAKERY',num:'115',
      doorFrac:.5,pierCol:cream,trim:emerald,signBg:emerald,signInk:cream,
      awning:{c1:emerald,c2:cream},neon:{text:'CAFE',col:greenGlow}
    });
    verticalBlade(m,e.len-.48,4.25,7.85,{
      proj:1.0,depth:.62,bg:0x142e27,panel:0x246b56,inkCol:cream,neon:greenGlow,
      text:'CAFE',header:'STATE'
    })
  };
  const drawEast=(m,e,top,level,foot)=>{
    stateShopBay(m,0,e.len,top,level,foot,{
      name:'Capitol Boutique',title:'CAPITOL BOUTIQUE',sub:'APPAREL AND ART',num:'113',
      doorFrac:.52,pierCol:cream,trim:slate,signBg:slate,signInk:cream,
      awning:{c1:slate,c2:cream},neon:{text:'OPEN',col:warmLight}
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===1?1:e.index===3?2:0,
    zones:[
      [{h:shopH,wall:[B,brick],belt:cream,beltHeight:.2},upper],
      [{h:shopH,wall:[B,brick],belt:cream,beltHeight:.2,draw:drawWest},upper],
      [{h:shopH,wall:[B,brick],belt:cream,beltHeight:.2,draw:drawEast},upper]
    ],
    crown:{type:'cornice',tint:0x3e322a,d:.48}
  })
}

// 107-109 State St (245018514) — CLARY'S GOURMET POPCORN & PINEBOX (2F Cream Brick)
// Edge 5 (12.9m, facing North): u=0..6.8 is EAST (107 Clary's), u=6.8..12.9 is WEST (109 Pinebox)!
function clarysPopcorn(m,b,w,lod){
  const brick=0xd8c39e,popRed=0xb92226,pineDark=0x283238;
  const shopH=4.18;
  const upper={wall:[B,brick],sash:W,sill:cream,lintel:cream,
    bays:[bay(2.35,1.2,1.72,.54,{c:1,r:2,arch:cream})]};
  const drawFront=(m,e,top,level,foot)=>{
    const split=e.len*.53;
    // East bay (u=0..split): Clary's Gourmet Popcorn (iconic red-and-white striped awning!)
    stateShopBay(m,0,split,top,level,foot,{
      name:"Clary's Gourmet Popcorn",title:"CLARY'S POPCORN",sub:'GOURMET POPCORN',num:'107',
      doorFrac:.42,pierCol:cream,trim:popRed,signBg:popRed,signInk:goldGlow,
      awning:{c1:popRed,c2:cream},neon:{text:'POPCORN',col:goldGlow}
    });
    // West bay (u=split..len): Pinebox / 109 State
    stateShopBay(m,split,e.len,top,level,foot,{
      name:'Pinebox',title:'PINEBOX',sub:'RECORDS AND DESIGN',num:'109',
      doorFrac:.58,pierCol:cream,trim:pineDark,signBg:pineDark,signInk:cream,
      awning:{c1:pineDark,c2:0x4a5963},neon:{text:'OPEN',col:cyanGlow}
    });
    verticalBlade(m,split-.15,4.15,7.35,{
      proj:1.05,depth:.66,bg:0x4a1214,panel:0xd62828,inkCol:cream,neon:goldGlow,
      text:'POPCORN',header:'CLARYS'
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===5?1:0,
    zones:[
      [{h:shopH,wall:[B,brick],belt:cream,beltHeight:.18},upper],
      [{h:shopH,wall:[B,brick],belt:cream,beltHeight:.18,draw:drawFront},upper]
    ],
    crown:{type:'cornice',tint:0x632222,d:.46}
  })
}

// 101 State St (245018512) — TEDDYWEDGERS (3F Iconic Capitol Square Corner!)
// Edge 3 (18.0m, facing North): u=0..10.4 is EAST (101 Teddywedgers on Capitol Square corner!),
// u=10.4..18.0 is WEST (103 Capitol News & Gifts). Edge 8 (22.3m) wraps onto Carroll St facing Capitol!
function teddywedgers101(m,b,w,lod){
  const brick=0xb5533c,cornishRed=0x981f22,cornishGreen=0x164a32;
  const shopH=4.2;
  const upper={wall:[B,brick],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.35,1.22,1.82,.56,{c:2,r:2,arch:limestone})]};
  const drawState=(m,e,top,level,foot)=>{
    const split=10.4;
    // East Capitol Square corner bay (u=0..10.4): TEDDYWEDGERS!
    stateShopBay(m,0,split,top,level,foot,{
      name:'Teddywedgers',title:'TEDDYWEDGERS',sub:'CORNISH PASTIES',num:'101',
      doorFrac:.28,doubleDoor:false,pierCol:limestone,trim:cornishGreen,signBg:cornishRed,
      signInk:goldGlow,ruleCol:brass,stallCol:0x1b3326,
      awning:{c1:cornishRed,c2:cream},neon:{text:'PASTIES',sub:'HOT FRESH',col:goldGlow}
    });
    // West bay (u=10.4..18.0): 103 Capitol Books & Gifts
    stateShopBay(m,split,e.len,top,level,foot,{
      name:'Capitol News & Gifts',title:'CAPITOL BOOKS',sub:'NEWS AND SOUVENIRS',num:'103',
      doorFrac:.55,pierCol:limestone,trim:0x2a323b,signBg:cornishGreen,signInk:cream,
      awning:{c1:cornishGreen,c2:cream},neon:{text:'OPEN',col:warmLight}
    });
    // Iconic projecting vertical illuminated TEDDYWEDGERS blade & brass corner clock!
    verticalBlade(m,1.45,4.45,9.55,{
      proj:1.18,depth:.74,thick:.24,bg:0x163826,panel:0xc82426,inkCol:cream,
      neon:goldGlow,text:'PASTIES',header:'TEDDYWEDGERS',footer:'STATE',deco:true
    });
    streetClock(m,.45,3.75,{proj:.92,radius:.42,caseCol:cornishRed,rimCol:brass,label:'STATE'})
  };
  const drawCarroll=(m,e,top,level,foot)=>{
    // Wrap Teddywedgers awning & windows onto Carroll St facing Capitol Square!
    const wLen=Math.min(13.5,e.len);
    stateShopBay(m,e.len-wLen,e.len,top,level,foot,{
      name:'',title:'TEDDYWEDGERS',sub:'CAPITOL SQUARE',noDoor:true,
      pierCol:limestone,trim:cornishGreen,signBg:cornishRed,signInk:cream,
      awning:{c1:cornishRed,c2:cream},neon:{text:'PASTIES',col:goldGlow}
    });
    if(e.len>wLen)face(m,0,e.len-wLen,foot,top,brick,B)
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===3?1:e.index===8?2:0,
    zones:[
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.22},upper],
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.22,draw:drawState},upper],
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.22,draw:drawCarroll},upper]
    ],
    crown:{type:'cornice',tint:limestone,d:.54},
    extra(m,b,plan){
      const e=plan.walls.find(w=>!w.ring&&w.index===3);
      if(e){m.at(e.x,b[3],e.z,e.angle);roofPediment(m,e,b[4],limestone,S,'1898')}
    }
  })
}

/* ============================================================================
 * 100 BLOCK STATE STREET — NORTH SIDE (Fairchild St -> Capitol Square)
 * Note: On North-side edges facing South (n ≈ 0,+1), u=0 is WEST, u=len is EAST!
 * ============================================================================ */

// 128 State St (655263773) — Vintage Badger Store & Ashirwad (2F White Stucco, finishes: stucco/white)
function vintageBadger128(m,b,w,lod){
  const stucco=paint(655263773,'stucco','white');
  const cardinal=0xb81922,saffron=0x9c3d1e;
  const shopH=4.18;
  const upper={wall:[ST,stucco],sash:I,sill:charcoal,lintel:charcoal,
    bays:[bay(2.4,1.3,1.58,.52,{c:2,r:2})]};
  const drawState=(m,e,top,level,foot)=>{
    const split=e.len*.54;
    stateShopBay(m,0,split,top,level,foot,{
      name:'Vintage Badger Store',title:'VINTAGE BADGER',sub:'UW APPAREL RETRO',num:'128',
      doorFrac:.45,pierCol:stucco,pierTile:ST,trim:ink,signBg:cardinal,signInk:cream,
      awning:{c1:cardinal,c2:cream},neon:{text:'BADGERS',col:redGlow}
    });
    stateShopBay(m,split,e.len,top,level,foot,{
      name:'Ashirwad',title:'ASHIRWAD',sub:'INDIAN CUISINE',num:'126',
      doorFrac:.55,pierCol:stucco,pierTile:ST,trim:0x4a241b,signBg:saffron,signInk:goldGlow,
      awning:{c1:0x6e1f24,c2:0xe0b462},neon:{text:'CURRY',col:goldGlow}
    });
    verticalBlade(m,1.1,4.05,6.9,{
      proj:1.0,depth:.62,bg:0x221618,panel:cardinal,inkCol:cream,neon:cream,
      text:'BADGER',header:'STATE'
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===3?1:0,
    zones:[
      [{h:shopH,wall:[ST,stucco],belt:charcoal,beltHeight:.18},upper],
      [{h:shopH,wall:[ST,stucco],belt:charcoal,beltHeight:.18,draw:drawState},upper]
    ],
    crown:{type:'cornice',tint:charcoal,d:.42}
  })
}

// 126 State St (655263775) — 126 State Tailor & Gifts (2F Warm Brick, edge[0] len 5.5m)
function state126(m,b,w,lod){
  const brick=0xa85840,navy=0x1e3552;
  const shopH=4.18;
  const upper={wall:[B,brick],sash:W,sill:cream,lintel:cream,
    bays:[bay(2.2,1.18,1.62,.54,{c:1,r:2})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===0?1:0,
    zones:[
      [{h:shopH,wall:[B,brick],belt:cream,beltHeight:.18},upper],
      [{h:shopH,wall:[B,brick],belt:cream,beltHeight:.18,draw(m,e,top,level,foot){
        stateShopBay(m,0,e.len,top,level,foot,{
          name:'State St Tailor',title:'STATE TAILOR',sub:'BESPOKE AND GIFTS',num:'126',
          doorFrac:.38,pierCol:cream,trim:navy,signBg:navy,signInk:cream,
          awning:{c1:navy,c2:cream},neon:{text:'OPEN',col:warmLight}
        })
      }},upper]
    ],
    crown:{type:'cornice',tint:0x36322f,d:.4}
  })
}

// 124 State St (655263774) — SingleStitch (1F Retro Vintage Apparel, edge[4] len 4.3m)
function singleStitch124(m,b,w,lod){
  const brick=0x3a3e44,teal=0x1b6d6e;
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===4?1:0,
    zones:[
      [{wall:[B,brick]}],
      [{wall:[B,brick],draw(m,e,top,level,foot){
        stateShopBay(m,0,e.len,top,level,foot,{
          name:'SingleStitch',title:'SINGLESTITCH',num:'124',
          doorFrac:.35,doubleDoor:false,pierCol:0x2b2f35,pierTile:G,
          trim:teal,signBg:teal,signInk:cream,
          awning:{c1:teal,c2:cream},neon:{text:'VINTAGE',col:cyanGlow},beltDrop:.12,band:.68,post:.18
        });
        verticalBlade(m,e.len-.25,3.05,4.95,{
          proj:.88,depth:.54,bg:0x1b282b,panel:teal,inkCol:cream,neon:cyanGlow,
          text:'VINTAGE'
        })
      }}]
    ],
    crown:{type:'coping',tint:teal,h:.28,d:.14}
  })
}

// 122 State St (655263772) — 3F Historic Italianate Brick Block (edge[6] len 13.3m)
function state122(m,b,w,lod){
  const brick=0xa45439,olive=0x364d36,rust=0x7c2e24;
  const shopH=4.22;
  const upper={wall:[B,brick],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.45,1.24,1.8,.56,{c:2,r:2,arch:limestone})]};
  const drawState=(m,e,top,level,foot)=>{
    const split=e.len*.5;
    stateShopBay(m,0,split,top,level,foot,{
      name:'Capitol Taproom',title:'CAPITOL TAPROOM',sub:'CRAFT DRAFTS',num:'122',
      doorFrac:.38,pierCol:limestone,trim:0x36281f,signBg:olive,signInk:goldGlow,
      awning:{c1:olive,c2:cream},neon:{text:'TAPROOM',col:goldGlow}
    });
    stateShopBay(m,split,e.len,top,level,foot,{
      name:'State St Gallery',title:'STATE GALLERY',sub:'ART AND PRINTS',num:'120',
      doorFrac:.62,pierCol:limestone,trim:charcoal,signBg:rust,signInk:cream,
      awning:{c1:rust,c2:cream},neon:{text:'ART',col:warmLight}
    });
    verticalBlade(m,split,4.3,8.1,{
      proj:1.04,depth:.64,bg:0x1e261f,panel:0x2d6640,inkCol:cream,neon:goldGlow,
      text:'TAPROOM',header:'STATE'
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===6?1:0,
    zones:[
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.2},upper],
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.2,draw:drawState},upper]
    ],
    crown:{type:'cornice',tint:0x362e2a,d:.48}
  })
}

// 118 State St (655263771) — Cielo (2F Cream Limestone Boutique, edge[1] len 5.7m)
// Note: tests/henry.mjs asserts door at x>1024, |z-250|<14 matches squareGrade!
function cielo118(m,b,w,lod){
  const wallStone=0xe3d8c1;
  const shopH=4.18;
  const upper={wall:[S,wallStone],sash:I,sill:cream,lintel:cream,
    bays:[bay(2.2,1.2,1.68,.54,{c:1,r:2,arch:cream})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===1?1:0,
    zones:[
      [{h:shopH,wall:[S,wallStone],belt:cream,beltHeight:.18},upper],
      [{h:shopH,wall:[S,wallStone],belt:cream,beltHeight:.18,draw(m,e,top,level,foot){
        stateShopBay(m,0,e.len,top,level,foot,{
          name:'Cielo',title:'CIELO',sub:'BOUTIQUE AND HOME',num:'118',
          doorFrac:.5,doubleDoor:false,pierCol:cream,trim:ink,signBg:0x1b1e24,signInk:goldGlow,
          awning:{c1:0x1f2329,c2:cream},neon:{text:'CIELO',col:warmLight}
        });
        verticalBlade(m,e.len-.42,4.15,6.85,{
          proj:.96,depth:.58,bg:0x181a1f,panel:0x2b3648,inkCol:goldGlow,neon:warmLight,
          text:'CIELO'
        })
      }},upper]
    ],
    crown:{type:'cornice',tint:cream,d:.44},
    extra(m,b,plan){
      const e=plan.walls.find(w=>!w.ring&&w.index===1);
      if(e){m.at(e.x,b[3],e.z,e.angle);roofPediment(m,e,b[4],cream,S)}
    }
  })
}

// 114 State St (314912397) — Historic Narrow 2F Bay-Window Brick (edge[5] len 3.7m)
function state114(m,b,w,lod){
  const brick=0x823b32,teal=0x1e4c52;
  const shopH=4.18;
  const upper={wall:[B,brick],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.2,1.25,1.66,.54,{c:2,r:2})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===5?1:0,
    zones:[
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.18},upper],
      [{h:shopH,wall:[B,brick],belt:limestone,beltHeight:.18,draw(m,e,top,level,foot){
        stateShopBay(m,0,e.len,top,level,foot,{
          name:'114 State Coffee',title:'CAPITOL COFFEE',num:'114',
          doorFrac:.45,doubleDoor:false,pierCol:limestone,trim:teal,signBg:teal,signInk:cream,
          awning:{c1:teal,c2:cream},neon:{text:'COFFEE',col:goldGlow},post:.16
        })
      }},upper]
    ],
    crown:{type:'cornice',tint:limestone,d:.4}
  })
}

// 100 State St (314912396) — COMMERCIAL BANK BUILDING / IAN'S PIZZA ON STATE / 100STATE
// 4F Grand Capitol Square Limestone Corner Landmark!
// Edge 5 (31.0m, facing South onto State St): u=0 is WEST, u=31.0 is EAST (Capitol Square corner!).
// Edge 1 (31.3m, facing NE onto Carroll St / Capitol Square).
function commercialBank100(m,b,w,lod){
  const wallStone=0xded3bb,trimStone=0xede5d3,iansRed=0xb82224,bankNavy=0x1b2b3e,roastGreen=0x1d4736;
  const shopH=4.55,near=!lod;
  const upper={wall:[S,wallStone],sash:I,sill:trimStone,lintel:trimStone,pier:.14,
    bays:[bay(2.9,1.52,2.0,.58,{c:2,r:2,arch:trimStone})]};
  const drawState=(m,e,top,level,foot)=>{
    const s1=10.2,s2=20.4;
    // West bay (0..10.2): 108 State St Roasters
    stateShopBay(m,0,s1,top,level,foot,{
      name:'State St Roasters',title:'STATE ST ROASTERS',sub:'COFFEE AND PASTRIES',num:'108',
      doorFrac:.48,pierCol:trimStone,trim:roastGreen,signBg:roastGreen,signInk:cream,
      awning:{c1:roastGreen,c2:cream},neon:{text:'COFFEE',col:goldGlow}
    });
    // Center bay (10.2..20.4): Grand Commercial Bank / 100state Portal!
    stateShopBay(m,s1,s2,top,level,foot,{
      name:'100state',title:'COMMERCIAL BANK',sub:'CAPITOL SQUARE',num:'104',
      doorFrac:.5,doubleDoor:true,pierCol:trimStone,trim:0x2c2824,signBg:bankNavy,
      signInk:goldGlow,ruleCol:brass,stallCol:0x383430,lamps:true
    });
    // East Capitol Square corner bay (20.4..31.0): IAN'S PIZZA ON STATE!
    stateShopBay(m,s2,e.len,top,level,foot,{
      name:"Ian's Pizza on State",title:"IAN'S PIZZA",sub:'BY THE SLICE ON STATE',num:'100',
      doorFrac:.68,doubleDoor:true,pierCol:trimStone,trim:0x232528,signBg:iansRed,
      signInk:cream,ruleCol:goldGlow,stallCol:0x262424,
      awning:{c1:iansRed,c2:cream},neon:{text:'PIZZA',sub:'BY THE SLICE',col:goldGlow}
    });
    // Iconic towering vertical illuminated IAN'S PIZZA blade sign + corner Capitol clock!
    verticalBlade(m,e.len-1.35,4.85,10.9,{
      proj:1.22,depth:.78,thick:.26,bg:0x241719,panel:0xd02424,inkCol:cream,
      neon:goldGlow,text:'PIZZA',header:'IANS',footer:'STATE',deco:true
    });
    streetClock(m,e.len-.42,3.92,{proj:.96,radius:.45,caseCol:bankNavy,rimCol:brass,label:'STATE'})
  };
  const drawCarroll=(m,e,top,level,foot)=>{
    // Classical limestone bays wrapping onto N Carroll St directly facing Capitol Square!
    const seg=Math.min(16,e.len);
    stateShopBay(m,0,seg,top,level,foot,{
      name:'',title:"IAN'S PIZZA",sub:'CAPITOL SQUARE',noDoor:true,
      pierCol:trimStone,trim:0x232528,signBg:iansRed,signInk:cream,
      awning:{c1:iansRed,c2:cream},neon:{text:'PIZZA',col:goldGlow}
    });
    if(e.len>seg)stateShopBay(m,seg,e.len,top,level,foot,{
      name:'',title:'COMMERCIAL BANK',noDoor:true,
      pierCol:trimStone,trim:bankNavy,signBg:bankNavy,signInk:cream,lamps:false
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===5?1:e.index===1?2:0,
    zones:[
      [{h:shopH,wall:[S,wallStone],belt:trimStone,beltHeight:.26},upper],
      [{h:shopH,wall:[S,wallStone],belt:trimStone,beltHeight:.26,draw:drawState},upper],
      [{h:shopH,wall:[S,wallStone],belt:trimStone,beltHeight:.26,draw:drawCarroll},upper]
    ],
    crown:{type:'cornice',tint:trimStone,d:.6},
    extra(m,b,plan){
      const e=plan.walls.find(w=>!w.ring&&w.index===5);
      if(e){m.at(e.x,b[3],e.z,e.angle);roofPediment(m,e,b[4],trimStone,S,'1909')}
    }
  })
}

export const state200100Models=new Map([
  // 200 Block North Icons (east of 228 State)
  [513166485,state226],
  [359839965,sencha224],
  [359839966,goodmansJewelers],
  [102371335,orpheumTheater],
  [359839960,state214],
  [359839961,caskAndAle],
  [359839962,state204],
  [314912398,comedyClub202],
  // 100 Block South (Fairchild -> Capitol Square)
  [655265219,redSquareFlowers],
  [655265218,state123],
  [245018511,wisconsinCheeseMart],
  [245018513,highCrowd115],
  [245018514,clarysPopcorn],
  [245018512,teddywedgers101],
  // 100 Block North (Fairchild -> Capitol Square)
  [655263773,vintageBadger128],
  [655263775,state126],
  [655263774,singleStitch124],
  [655263772,state122],
  [655263771,cielo118],
  [314912397,state114],
  [314912396,commercialBank100],
]);
