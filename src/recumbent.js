import {bolt} from './cycle-bolt.js';
import * as T from 'three';
import {buildFoot,buildPedal,cleatMount} from './recumbent-shoes.js';
import {riderContact,riderSurfaces} from './recumbent-surface.js';
import {clothSwatch,textiles} from './cockpit-fabric.js';
import {Batch,vec,plus,unit,cross,shade,rgb} from './mesh.js';
import {PI,TAU,mix,clamp,wrap} from './geo.js';
import {material,common,relief} from './light.js';
import {CharacterLimbs} from './character-limbs.js';

// First-person recumbent bicycle cockpit: reclined aero boom, front crankset,
// rotating pedals, seamless 2-bone skinned muscular legs (quads, knees, calves),
// and clearly visible athletic cycling shoes/feet pumping in front of the rider.
const chrome=1,paint=3,anodized=4,rubber=6,satin=7;
const shorts=10,tread=12,spoke=13,skin=18,sock=19;

const silver=0xdadcda,nickel=0xbfc4c5,black=0x262629,dark=0x343538,red=0x9b1823;
const skinTone=0xd4966e,shortColor=0x232a36,sockColor=0xf3efe6;

function rod(m,a,b,r,tint,id=chrome,n=10){
  m.tube(a,b,r,r,tint,n,id,1,true)
}
function connect(m,first,n,i,j){
  if(i&&j){
    const k=first+i*(n+1)+j;
    m.idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
  }
}
function reverseFaces(m,start){
  const {idx}=m;
  for(let i=start;i<idx.length;i+=3){
    const a=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=a
  }
}
function sweep(m,path,r,tint,id,steps,n){
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
  const first=m.tile.length,color=rgb(tint);
  let top=[0,1,0];
  for(let i=0;i<=steps;i++){
    const t=i/steps,p=curve.getPoint(t).toArray(),axis=curve.getTangent(t).toArray();
    const side=unit(cross(axis,top));
    top=unit(cross(side,axis));
    const radius=typeof r==='function'?r(t):r;
    for(let j=0;j<=n;j++){
      const a=TAU*j/n;
      const normal=plus(side.map(v=>v*Math.sin(a)),top,Math.cos(a));
      m.v(plus(p,normal,radius),normal,color,j/n,t,id);
      connect(m,first,n,i,j)
    }
  }
}

const gauss=(x,c,w)=>{const d=(x-c)/w;return Math.exp(-d*d)};
const pos=x=>Math.max(0,x);
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};

// Leg profiles share a centre line, with split vertices only at the fabric
// boundaries. Every triangle belongs to one material, including the hems.
// Distances are measured from the knee along each bone, in metres.
const L1=.49,L2=.46,LEG_SEGS=28;
const hem=.365,cuff=.832;
const courses=[
  [shorts,[-.29,-.1,0,.065,.116,.164,.206,.247,.3,.321,.329,.334,.347,.359,hem]],
  [skin,[hem,.368,.375,.389,.4,.411,.426,.44,.454,.465,.474,.482,.491,.5,
    .509,.517,.525,.534,.546,.56,.574,.592,.612,.632,.652,.672,.694,.716,.737,.756,
    .777,.798,.817,.828,cuff]],
  [sock,[cuff,.835,.841,.851,.87,.894,.916,.942,.956,.97,.982,.995,1,1.037]]
];

function createLegData(s){
  const rings=[],cols=[],uvs=[],tiles=[],idx=[];
  for(const [id,rows] of courses)for(const u of rows){
    const isThigh=u<=.5,tT=clamp(u*2),tS=clamp((u-.5)*2);
    const along=2*(u-.5)*(isThigh?L1:L2);
    const distance=id===shorts?(hem-u)*2*L1:id===sock?(u-cuff)*2*L2:along;
    const girth=id===shorts?496:id===skin?344:222;
    const pts=new Float32Array((LEG_SEGS+1)*2);
    for(let j=0;j<=LEG_SEGS;j++){
      // Discontinuity in the UVs sits on the underside of the leg.
      const base=TAU*((j%LEG_SEGS)/LEG_SEGS-.5);
      const a=base-.147*Math.sin(base)*gauss(u,.5,.142);
      const out=s*Math.sin(a),up=Math.cos(a),inSide=-out;

      let rx,ry,bulge=0,yOff=0,groove=0,muscleHi=0;
      if(isThigh){
        rx=mix(.088,.049,tT**1.12);
        ry=mix(.092,.051,tT**1.15);
        // Sculpted athletic quadriceps:
        // 1) Rectus femoris: prominent central top quad belly.
        const rf=gauss(tT,.50,.25)*pos(up)**2.1;
        // 2) Vastus lateralis: sweeping outer quad bulge.
        const vl=gauss(tT,.52,.26)*pos(out)**1.65*(.45+.55*pos(up+.25));
        // 3) Vastus medialis (VMO teardrop): bold inner bulge above the knee.
        const vmo=gauss(tT,.79,.115)*pos(inSide)**1.55*pos(up+.4);
        // 4) Hamstring fullness underneath.
        const ham=gauss(tT,.42,.24)*pos(-up)**1.6;
        // 5) Crisp inter-muscular separation grooves between RF, VL & VMO.
        const gLat=gauss(tT,.58,.22)*gauss(out,.50,.15)*pos(up+.15);
        const gMed=gauss(tT,.67,.19)*gauss(inSide,.44,.15)*pos(up+.2);
        // 6) Patella (kneecap) and femoral condyles near knee.
        const pat=gauss(tT,.97,.083)*pos(up)**1.71;
        const condyle=gauss(tT,.956,.078)*Math.abs(out)**2.1;

        bulge=.025*rf+.029*vl+.023*vmo+.014*ham+.0078*pat+.00405*condyle-.0085*gLat-.008*gMed;
        yOff=.007*rf-.004*ham+.0031*pat;
        groove=gLat+gMed;
        muscleHi=.85*rf+.9*vl+1.0*vmo+.5*pat
      }else{
        rx=mix(.049,.033,tS**1.04);
        ry=mix(.051,.035,tS**1.04);
        // Sculpted athletic lower leg:
        // 1) Twin-headed gastrocnemius calf bellies (visible on both sides of the shin!).
        const gMed=gauss(tS,.36,.15)*pos(inSide+.35)**1.55*pos(-up+.55);
        const gLat=gauss(tS,.30,.14)*pos(out+.35)**1.55*pos(-up+.55);
        // 2) Sharp central diamond cleft between medial & lateral calf heads.
        const cleft=gauss(tS,.35,.13)*gauss(out,0,.17)*pos(-up);
        // 3) Chiseled tibialis anterior ridge along outer-front shin.
        const tib=gauss(tS,.38,.19)*gauss(out,.46,.22)*pos(up+.2);
        // 4) Sharp shinbone (tibia) crest & inner shin valley.
        const shinCrest=gauss(tS,.44,.28)*gauss(out,-.06,.13)*pos(up);
        const shinGroove=gauss(tS,.40,.20)*gauss(out,.22,.11)*pos(up+.1);
        // 5) Soleus & Achilles taper down into ankle malleoli.
        const soleus=gauss(tS,.58,.13)*(pos(out)**1.5+pos(inSide)**1.5)*.55*pos(-up+.45);
        const achilles=gauss(tS,.78,.14)*gauss(out,0,.20)*pos(-up);
        const malleolus=gauss(tS,.93,.045)*Math.abs(out)**2.5;
        // Smooth transition from patella at tS=0.
        const patFade=gauss(tS,0,.083)*pos(up)**1.71;

        bulge=.025*gMed+.023*gLat+.014*tib+.005*shinCrest+.011*soleus+.005*achilles
          +.004*malleolus+.0074*patFade-.008*cleft-.0055*shinGroove;
        yOff=-.007*(gMed+gLat)*.5+.005*tib+.0029*patFade;
        groove=cleft+shinGroove;
        muscleHi=.95*gMed+.9*gLat+.8*tib+.45*shinCrest
      }

      const rBase=1/Math.hypot(Math.sin(a)/rx,Math.cos(a)/ry);
      let r=rBase+bulge-.012*(1-smooth(-.101,.014,u));

      // Femoral condyles, a gently offset kneecap, and the channels
      // that narrow to either side of the patellar tendon below it.
      const crest=gauss(u,.495,.026)*gauss(out,-.067,.519)*pos(up);
      const channel=gauss(u,.508,.036)*gauss(Math.abs(out+.041),.57,.187)*pos(up);
      const tendon=gauss(u,.541,.027)*gauss(out,-.062,.198)*pos(up);
      const notch=gauss(u,.461,.012)*gauss(out,.167,.44)*pos(up);
      const pad=gauss(u,.5,.049)*gauss(Math.abs(out),.66,.44)*pos(up+.251);
      r+=.0034*crest-.0037*channel+.0026*tendon-.0038*notch+.0048*pad;
      groove+=.368*channel+.339*notch;

      // Lycra and the elastic gripper bridge the bare muscle channels.
      const tension=1-smooth(hem+.003,hem+.053,u);
      r+=(.0059*groove-.186*bulge)*tension;
      // The bound edges sit a few millimetres proud of the skin. Both
      // copies of the border use the same point, so the mesh stays closed.
      r+=(1-smooth(hem,hem+.003,u))*(.0024+.0015*gauss(u,hem,.009));
      r+=smooth(cuff-.004,cuff,u)*(.0022+.0014*gauss(u,cuff,.013));
      const pressure=gauss(u,hem+.005,.017)+gauss(u,cuff-.005,.011);
      r-=.0012*pressure;
      if(u<hem){
        r+=.00158*gauss(distance,.035,.006)-.00107*gauss(distance,.029,.004);
        r+=.00076*gauss(distance,.05,.023)*Math.sin(9*a+34.*distance)
      }
      pts[2*j]=Math.sin(a)*r;
      pts[2*j+1]=up*r+yOff;

      let tone=.984;
      if(id===skin){
        tone=(.958+.063*muscleHi-.112*groove)*(1-.205*pressure);
        tone*=.839+.161*smooth(-1,.26,up)
      }else if(id===sock){
        tone=(.956+.037*up)*(.54+.46*smooth(.97,.931,u))
      }else{
        tone=(.946+.048*up)*(.69+.31*smooth(-.04,.169,u))
      }
      const color=id===shorts?shortColor:id===sock?sockColor:skinTone;
      cols.push(...shade(color,tone));
      uvs.push(s*(j/LEG_SEGS-.5)*girth,distance*1000);
      tiles.push(id);
      if(j&&u!==rows[0]){
        const p=tiles.length-1;
        idx.push(p-LEG_SEGS-2,p-LEG_SEGS-1,p,p-LEG_SEGS-2,p,p-1)
      }
    }
    rings.push({along,pts})
  }
  const posArr=new Float32Array(tiles.length*3);
  const normArr=new Float32Array(posArr.length);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(posArr,3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('normal',new T.BufferAttribute(normArr,3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setAttribute('tint',new T.Float32BufferAttribute(cols,3));
  geometry.setAttribute('tile',new T.Float32BufferAttribute(tiles,1));
  geometry.setIndex(idx);
  // Conservative for the whole crank stroke, including the concealed bib.
  geometry.boundingSphere=new T.Sphere(new T.Vector3(s*.15,-.409,-.72),.962);
  return {geometry,rings,posArr,normArr}
}

// The thigh and shin share a lateral axis. Turn the rings on an arc
// tangent to both bones instead of collapsing the inner knee at full
// flexion. Preserve the prominence of the patella on the outer arc.
const _up=new T.Vector3(0,1,0);
const thigh=new T.Vector3(),shin=new T.Vector3(),across=new T.Vector3();
const thighTop=new T.Vector3(),shinTop=new T.Vector3(),axis=new T.Vector3();
const bisector=new T.Vector3(),origin=new T.Vector3(),centre=new T.Vector3(),radial=new T.Vector3();
function updateLegMesh(data,hip,knee,ankle){
  thigh.subVectors(knee,hip).normalize();
  shin.subVectors(ankle,knee).normalize();
  across.crossVectors(shin,thigh).normalize();
  thighTop.crossVectors(across,thigh);
  shinTop.crossVectors(across,shin);
  axis.addVectors(thigh,shin).normalize();
  bisector.crossVectors(across,axis);
  const radius=.062;
  const angle=Math.acos(clamp(axis.dot(thigh),-1,1));
  const end=radius*Math.tan(angle),apex=radius/Math.cos(angle);
  origin.copy(knee).addScaledVector(bisector,-apex);
  const {rings,posArr,normArr,geometry}=data;
  const stride=LEG_SEGS+1;

  let k=0;
  for(let i=0;i<rings.length;i++){
    const {along,pts}=rings[i];
    let lift=0;
    if(Math.abs(along)>=end){
      centre.copy(knee).addScaledVector(along<0?thigh:shin,along);
      if(along<-L1)centre.x=hip.x;
      radial.copy(along<0?thighTop:shinTop)
    }else{
      const w=along/end,theta=angle*w;
      radial.copy(bisector).multiplyScalar(Math.cos(theta)).addScaledVector(axis,Math.sin(theta));
      centre.copy(origin).addScaledVector(radial,radius);
      lift=(apex-radius)*4.98*(1-w*w)**2
    }
    for(let j=0;j<stride;j++){
      const lx=pts[j*2],ly=pts[j*2+1]+lift*Math.max(0,pts[j*2+1]);
      posArr[k++]=centre.x+across.x*lx+radial.x*ly;
      posArr[k++]=centre.y+across.y*lx+radial.y*ly;
      posArr[k++]=centre.z+across.z*lx+radial.z*ly
    }
  }

  // Smooth vertex normals from neighboring deformed ring vertices.
  for(let i=0;i<rings.length;i++){
    const i0=Math.max(0,i-1)*stride,i1=Math.min(rings.length-1,i+1)*stride,row=i*stride;
    for(let j=0;j<=LEG_SEGS;j++){
      const jL=(j+LEG_SEGS-1)%LEG_SEGS,jR=(j+1)%LEG_SEGS;
      const kL=(row+jL)*3,kR=(row+jR)*3,kB=(i0+j)*3,kF=(i1+j)*3;
      const sx=posArr[kR]-posArr[kL],sy=posArr[kR+1]-posArr[kL+1],sz=posArr[kR+2]-posArr[kL+2];
      const ax=posArr[kF]-posArr[kB],ay=posArr[kF+1]-posArr[kB+1],az=posArr[kF+2]-posArr[kB+2];
      let nx=sy*az-sz*ay,ny=sz*ax-sx*az,nz=sx*ay-sy*ax;
      const inv=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
      const k=(row+j)*3;
      normArr[k]=nx*inv;normArr[k+1]=ny*inv;normArr[k+2]=nz*inv
    }
  }
  geometry.attributes.position.needsUpdate=true;
  geometry.attributes.normal.needsUpdate=true;
}

// The 56-pitch ring and both exposed chain runs meet on a tangent.
// After the guides the upper run and return are in protective tubing.
const BB=[0,-.295,-1.22],drive=.052,pitchRadius=.117;
const teeth=56,chain=25,boom=26;
function chainSpan(s){
  const tail=[drive,s>0?-.487:-.623,-.108];
  const [,y,z]=vec(BB,tail);
  const d=y*y+z*z,k=pitchRadius*pitchRadius/d;
  const shift=s*pitchRadius*Math.sqrt(d-pitchRadius*pitchRadius)/d;
  const contact=[drive,BB[1]+k*y+shift*z,BB[2]+k*z-shift*y];
  return {contact,tail}
}
function transmission(m,s){
  const {contact,tail}=chainSpan(s);
  const length=Math.hypot(...vec(contact,tail));
  const axis=unit(vec(contact,tail)),distance=s>0?.453:.316;
  const at=t=>plus(contact,axis,t);
  const phase=s*distance*teeth/(TAU*pitchRadius);
  m.tube(contact,at(distance),.004,.004,0x8e8778,7,chain,phase);
  rod(m,at(distance-.003),at(distance+.013),.0072,nickel,satin,9);
  rod(m,at(distance+.013),tail,.00565,0x28272a,rubber,8);
  // Swept below the seat, behind the rider even in portrait.
  m.tube(tail,at(length+.362),.00565,.0054,0x242428,8,rubber)
}

function buildFrame(){
  const m=new Batch();
  sweep(m,[[0,-.66,.12],[0,-.58,-.22],[0,-.49,-.56],[0,-.40,-.88],[0,-.315,-1.14],BB],
    t=>.030-.004*t,red,boom,17,15);
  // Annular extension collar with a dark gasket and a clamping screw.
  const sleeve=t=>[0,-.432+.02*t,-.77-.07*t];
  m.tube(sleeve(-.08),sleeve(.09),.027,.032,black,16,rubber);
  m.tube(sleeve(.09),sleeve(.94),.032,.032,nickel,16,satin);
  m.tube(sleeve(.94),sleeve(1.1),.032,.0265,silver,16,chrome);
  m.tube(sleeve(.51),sleeve(.57),.0322,.0322,0x4c4c50,16,anodized);
  // Bolt ears straddle the split in the telescoping boom clamp.
  for(const s of [-1,1]){
    m.box(s*.008,-.390,-.809,.013,.011,.030,0x88898c,satin);
    bolt(m,[s*.008,-.385,-.808],[0,.962,.275],.0045)
  }
  bolt(m,[.031,-.422,-.805],[1,0,0],.006);

  // Bottom bracket bearings and the short front derailleur mast.
  rod(m,[-.062,BB[1],BB[2]],[.062,BB[1],BB[2]],.025,dark,anodized,18);
  for(const s of [-1,1]){
    rod(m,[s*.060,BB[1],BB[2]],[s*.067,BB[1],BB[2]],.027,silver,chrome,16);
    transmission(m,s)
  }
  const post=t=>[0,BB[1]+.01+.121*t,BB[2]+.02+.025*t];
  m.tube(post(.0),post(1),.014,.011,red,12,paint);
  rod(m,post(.64),post(.77),.0133,0x70747a,satin,12);
  // Split clamp tying the cable guide to the derailleur mast.
  m.tube(post(.66),post(.695),.014,.014,silver,12,chrome);
  m.tube(post(.745),post(.78),.014,.014,dark,12,anodized);
  m.box(.012,BB[1]+.097,BB[2]+.050,.012,.012,.011,dark,anodized);
  bolt(m,[.012,BB[1]+.097,BB[2]+.056],[0,0,1],.004);
  rod(m,post(.992),post(1.038),.0113,black,anodized,12);
  m.box(.021,BB[1]+.095,BB[2]+.038,.038,.016,.023,0x777575,satin);
  bolt(m,[.027,BB[1]+.095,BB[2]+.05],[0,0,1],.0052);
  // A narrow cage flanks the live chain.
  for(const x of [.042,.062]){
    m.tube([x,-.197,-1.182],[x,-.167,-1.157],.0031,.0026,silver,7,satin)
  }
  rod(m,[.042,-.167,-1.157],[.062,-.167,-1.157],.003,silver,satin,8);
  sweep(m,[[.02,-.201,-1.182],[.023,-.273,-1.152],[.02,-.308,-1.079],
    [.022,-.36,-.935],[.024,-.398,-.802],[.025,-.464,-.562]],.002,0x25262b,rubber,14,5);

  // Join the steerer, fork crown and dropouts. The tyre can turn
  // between the two blades without intersecting the old head tube.
  rod(m,[0,-.408,-.931],[0,-.357,-.915],.022,red,paint,14);
  rod(m,[0,-.364,-.917],[0,-.351,-.913],.023,nickel,satin,14);
  rod(m,[0,-.351,-.913],[0,-.346,-.911],.0214,dark,anodized,14);
  bolt(m,[0,-.345,-.911],[0,.96,.28],.0067);
  rod(m,[-.039,-.409,-.931],[.039,-.409,-.931],.012,black,anodized,10);
  for(const s of [-1,1]){
    const q=(x,y,z)=>[s*x,y,z];
    sweep(m,[q(.036,-.404,-.931),q(.04,-.435,-.942),q(.040,-.588,-.969),q(.045,-.70,-.96)],
      t=>.011-.005*t,red,paint,6,6);
    rod(m,q(.04,-.70,-.96),q(.05,-.7,-.96),.013,black,anodized,10);

    // Under-seat controls. The hinged lever wraps back to its perch.
    sweep(m,[q(0,-.646,.045),q(.142,-.678,-.103),q(.291,-.632,-.244),
      q(.389,-.503,-.315),q(.43,-.39,-.40)],.0115,nickel,chrome,12,8);
    rod(m,q(.43,-.39,-.40),q(.44,-.33,-.46),.0178,black,tread,14);
    rod(m,q(.44,-.33,-.46),q(.443,-.315,-.475),.016,0x393a3f,rubber,12);
    rod(m,q(.441,-.324,-.466),q(.441,-.32,-.47),.0164,nickel,satin,12);
    rod(m,q(.428,-.396,-.394),q(.433,-.383,-.407),.018,0x292931,anodized,12);
    rod(m,q(.43,-.39,-.4),q(.404,-.379,-.422),.009,black,anodized,9);
    sweep(m,[q(.404,-.379,-.422),q(.397,-.352,-.451),
      q(.391,-.311,-.477),q(.392,-.305,-.489)],.0049,silver,satin,7,7);
    bolt(m,q(.404,-.375,-.415),[0,.5,.866],.0048)
  }
  return m.geometry()
}

// Front 20" wheel (visible beneath the boom when looking down).
const WHEEL=[0,-.70,-.96];
function buildFrontWheel(){
  const m=new Batch(),y=0,z=0,index=m.idx.length;
  let first=m.tile.length;
  m.ring(0,y,z,.255,.020,0x1e1e21,40,8,'zy');
  m.tile.fill(tread,first);
  first=m.tile.length;
  m.ring(0,y,z,.234,.008,0xb0b2b2,34,5,'zy');
  m.tile.fill(satin,first);
  reverseFaces(m,index);
  rod(m,[-.048,y,z],[.048,y,z],.018,nickel,chrome,12);
  for(let i=0;i<20;i++){
    const a=TAU*i/20;
    m.tube([(i%2-.5)*.058,y,z],[0,y+.232*Math.sin(a),z+.232*Math.cos(a)],.0012,.0012,0x9f9fa1,3,spoke)
  }
  return m.geometry()
}

// Rotating front crankset (large 56T aero chainring + twin forged crank arms).
const CRANK_R=.152;
function buildCrankset(){
  const m=new Batch();
  rod(m,[-.093,0,0],[.093,0,0],.012,silver,chrome,12);
  const cx=drive,index=m.idx.length;
  const first=m.tile.length;
  m.ring(cx,0,0,.11,.0073,0x35373c,teeth,5,'zy');
  m.tile.fill(anodized,first);
  const teethStart=m.tile.length;
  m.ring(cx,0,0,pitchRadius,.0036,silver,teeth*2,4,'zy');
  m.tile.fill(chrome,teethStart);
  for(let i=1;i<2*teeth;i+=2){
    const a=i*PI/teeth;
    for(let j=0;j<=4;j++){
      const k=(teethStart+i*5+j)*3;
      m.pos[k+1]+=.0033*Math.sin(a);
      m.pos[k+2]+=.0033*Math.cos(a)
    }
  }
  reverseFaces(m,index);
  for(let i=0;i<5;i++){
    const a=TAU*i/5;
    rod(m,[cx,0,0],[cx,.108*Math.sin(a),.108*Math.cos(a)],.009,0x2e3035,anodized,8);
    bolt(m,[cx+.006,.092*Math.sin(a),.092*Math.cos(a)],[1,0,0],.0055)
  }
  for(const [s,dir] of [[-1,1],[1,-1]]){
    const x=s*.083;
    // Forged crank arms. A narrow machined shoulder changes from a
    // brushed face at the spindle to the dark, waisted midsection.
    const P=t=>[x,t*dir*CRANK_R,0];
    m.tube(P(0),P(.147),.014,.0133,0xbebfbc,11,satin);
    m.tube(P(.147),P(.235),.0133,.0122,0x83878a,11,satin);
    m.tube(P(.235),P(.87),.0122,.0097,0xb6b9bc,11,satin);
    m.tube(P(.87),P(.976),.0097,.0098,0x8c9194,11,satin);
    const hub=t=>[x+t,dir*CRANK_R,0];
    rod(m,hub(-.01),hub(.01),.0124,0x52555b,anodized,11);
    m.tube(hub(-.009),hub(-.007),.0125,.0125,silver,11,chrome);
    m.tube(hub(.007),hub(.009),.0125,.0125,silver,11,chrome);
    rod(m,[x-.01,0,0],[x+.01,0,0],.016,0x7c8187,satin,12);
    bolt(m,[x+s*.011,0,0],[s,0,0],.009);
    rod(m,[x,dir*CRANK_R,0],[x+s*.090,dir*CRANK_R,0],.0065,nickel,chrome,8)
  }
  return m.geometry()
}

const vertex=`
attribute float tile;
attribute vec3 tint;
varying vec3 vPosition,vNormal,vLocal,vTint;
varying vec2 vUv;
varying float part;
${riderContact}
void main(){
  vPosition=(modelMatrix*vec4(position,1.)).xyz;
  vNormal=normalize(transpose(mat3(viewMatrix))*normalMatrix*normal);
  vLocal=position;vUv=uv;vTint=tint;part=tile;
  vContact=riderShadow();
  gl_Position=projectionMatrix*viewMatrix*vec4(vPosition,1.);
}`;

const fragment=`uniform vec3 rider;
#define VIEW_EYE rider
`+common+relief+`
varying vec3 vPosition,vNormal,vLocal,vTint;
varying vec2 vUv;
varying float part;
uniform vec2 direction;
${textiles}
${riderSurfaces}
vec3 toWorld(vec3 p){
  vec2 a=direction;
  return vec3(a.x*p.x-a.y*p.z,p.y,a.y*p.x+a.x*p.z);
}
// The whole cockpit fits inside the near cascade. Use a fixed, soft
// footprint on it. The world shader changes its filter radius at each
// blocker texel, which causes rectangular jumps on a foreground knee.
float closeShade(vec3 pos,vec3 normal){
  if(shadeOn<.5)return 1.;
  vec3 q=(sunVP*vec4(pos+.014*normal,1.)).xyz*.5+.5;
  q.z-=.000119+.000236*(1.-max(0.,dot(normal,sun)));
  float middle=texture(shadows,q);
  if(highQuality<.5)return middle*directPower();
  vec2 d=vec2(.917,.446)*max(.000459,.834*texel);
  float taps=texture(shadows,q+vec3(d,0.))+texture(shadows,q-vec3(d,0.))+
    texture(shadows,q+vec3(d.y,-d.x,0.))+texture(shadows,q+vec3(-d.y,d.x,0.));
  return (.272*middle+.182*taps)*directPower();
}
vec3 reflected(vec3 r,float sh,float satin){
  vec3 cloud=skybox(r);
  vec3 noise=tex(31.,r.xz*1.13+.165*r.y).rgb;
  float t=r.y+.051*(noise.r-.5);
  float late=lowSun();
  vec3 sky=mix(cloud,climateSkyAt(mix(vec3(.731,.806,.901),vec3(.841,.762,.655),late),r),.126+satin*.183);
  vec3 road=mix(vec3(.191,.159,.124),vec3(.736,.697,.629),.75*sh+.19*noise.r);
  road*=.831+.197*noise.b;
  vec3 band=mix(road,vec3(.084,.091,.104),smoothstep(-.493,-.072,t));
  float top=.048+.2*noise.g+.166*(1.-sh);
  vec3 trees=mix(vec3(.108,.101,.08),vec3(.735,.372,.094),smoothstep(.389,.759,noise.r));
  band=mix(band,trees,smoothstep(-.034,.061,t));
  float softness=.017+satin*.104;
  vec3 env=mix(band,sky,smoothstep(top-softness,top+softness,t));
  // Dark, broad shapes of the rider and the red boom in the machined
  // edges of the crank. The horizon remains fixed while steering.
  vec2 local=vec2(dot(r.xz,direction),dot(r.xz,vec2(-direction.y,direction.x)));
  float back=smoothstep(.55,.9,local.y);
  float jersey=1.-smoothstep(.21,.65,abs(local.x));
  float frame=1.-smoothstep(.027,.121,abs(local.x));
  vec3 accent=mix(vec3(.135,.142,.157),vec3(.448,.095,.117),.83*frame);
  return mix(env,accent*(.84+.29*noise.b),back*jersey*.71);
}
void main(){
  float id=floor(part+.5);
  vec3 n=normalize(vNormal),view=normalize(-vPosition),albedo=vTint;
  vec2 uv=vUv;
  vec3 pos=rider+toWorld(vPosition)-vec3(0.,.206,0.);
  float sh=closeShade(pos,toWorld(n))*vContact.x;
  float ao=vContact.y,wear=.0;
  if(id==18.){
    skinSurface(n,albedo,ao,wear);
  }else if(id==10.||id==19.){
    knitSurface(id,n,albedo,ao,wear);
  }else if(id>=20.&&id<=24.){
    shoeSurface(id,n,albedo,ao,wear);
  }else if(id==26.){
    // The paired pinstripes follow the curved boom, in millimetres.
    vec2 p=vec2((uv.x-.5)*172.,uv.y*1378.);
    p.x=86.-abs(p.x);
    float px=max(.23,.55*length(fwidth(p)));
    float taper=1.-smoothstep(1051.,1256.,p.y);
    float panel=p.x-11.5-.0049*p.y;
    float trim=traceLine(panel,.79,px)*taper;
    // Extension marks on the crown of the sliding tube, every fourth one longer.
    float mark=floor((p.y-942.)/12.+.5);
    float tick=traceLine(p.y-942.-mark*12.,1.,px)*(1.-smoothstep(2.5,4.5,p.x-4.*step(mod(mark,4.),.5)));
    trim=max(trim,tick*step(0.,mark)*step(mark,8.));
    float gloss=edgeAA(panel+1.2,px);
    float band=traceLine(p.y+1.4*p.x-1081.,5.3,px);
    vec3 flake=tex(31.,uv*vec2(2.,12.)).rgb-.5;
    albedo*=1.-.18*gloss+.166*flake.r;
    albedo=mix(albedo,vec3(.857,.845,.786),.784*trim+.682*band);
    n=surfaceNormal(vPosition,n,flake.g-.36*trim,.000147);
  }else if(id==25.){
    // The drive and return runs move in opposite directions, locked to
    // the same 56 pitches as the spinning chainring.
    float t=uv.y-links;
    float cover=1.-smoothstep(.379,.962,fwidth(t));
    float edge=abs(fract(t)-.5)*2.;
    float joint=smoothstep(.516,.898,edge);
    float roller=1.-smoothstep(.058,.343,edge);
    albedo*=.916+cover*(.637*roller-.492*joint);
    n=surfaceNormal(vPosition,n,cover*(.25*roller-.53*joint),.00136);
  }else if(id==1.||id==2.||id==7.||id==8.){
    vec3 grain=tex(31.,uv*vec2(.973,3.91)).rgb;
    float ridge=id==8.?sin(113.0973*uv.x):0.;
    wear=.378*grain.r+.321*grain.g+.227*grain.b;
    n=surfaceNormal(vPosition,n,wear+.376*ridge,id==8.?.0004:id==7.?.00015:.00008);
    albedo*=.94+.109*wear+.119*ridge;
  }else if(id==12.){
    float t=uv.x*76.+sin(uv.y*12.5664)*.18;
    float knurl=sin(6.283185*t)*(1.-smoothstep(.15,.72,fwidth(t)));
    albedo*=.90+.18*knurl;
    n=surfaceNormal(vPosition,n,knurl,.00025);
  }else{
    float fleck=tex(31.,uv*vec2(1.7,3.7)).r;
    albedo*=.92+.14*fleck;
    n=surfaceNormal(vPosition,n,fleck,.00012);
  }

  vec3 N=toWorld(n),r=reflect(-toWorld(view),N);
  float facing=sat(dot(view,n));
  float fres=pow(1.-facing,4.);
  float a=sat(dot(sun,r));
  float softness=id==7.?.78:id==2.?.52:id==1.?.15:.42;
  vec3 c=lit(albedo,N,sh),tint=mix(vec3(1.,.89,.756),vec3(1.075,.805,.549),lowSun());

  if(id==18.){
    // Broad warm diffuse scatter with a narrow, low-energy surface lobe.
    // The highlights should roll across muscle, without a clear coat.
    float wrapped=sat((dot(N,sun)+.42)/1.42);
    c+=albedo*vec3(.137,.062,.046)*wrapped*(.436+.564*sh);
    float gloss=.041*pow(a,18.)+.044*pow(a,118.-93.*wear);
    c+=tint*(gloss*sh+.044*fres*(.73+.27*n.y));
  }else if(id==1.||id==2.||id==7.||id==8.||id==25.){
    vec3 env=reflected(r,sh,softness);
    float smoothness=1.-softness;
    float glint=.189*pow(a,17.)+.843*pow(a,101.+348.*smoothness);
    vec3 metal=albedo*(.049+env*1.116)*(.74+.26*vContact.x);
    c=mix(c,metal,.93-.28*softness);
    c+=tint*(glint*sh+fres*.12);
  }else if(id==3.||id==26.){
    vec3 env=reflected(r,sh,.26);
    c=mix(c,env,.092+.47*fres)+tint*sh*(.438*pow(a,169.)+.077*pow(a,27.));
  }else if(id==10.||id==19.||(id>=20.&&id<=24.)){
    float reflectedSky=.63+.37*n.y;
    c+=vec3(.67,.76,.84)*(.014+.096*fres)*reflectedSky;
    c+=tint*wear*sh*(.149*pow(a,27.)+.096*pow(a,8.));
  }else if(id==4.){
    vec3 env=reflected(r,sh,.72);
    c+=env*(.07+.20*fres)+tint*sh*.15*pow(a,80.);
  }else{
    c+=vec3(.91,.91,.97)*(.04*pow(a,30.)+.065*fres);
  }
  c*=max(.138,ao);
  c/=1.+max(vec3(0.),c-.87)*.87;
  lampSide=N;
  gl_FragColor=vec4(climateLit(c,pos),1.);
}`;

// Analytical 2-bone IK in 3D: given hip, ankle, thigh length L1 and shin length L2,
// compute the knee joint bent upward (+Y) with slight outward athletic splay.
const _dir=new T.Vector3(),_side=new T.Vector3(),_bend=new T.Vector3();
function solveKnee(hip,ankle,s,out){
  _dir.subVectors(ankle,hip);
  const d=clamp(_dir.length(),Math.abs(L1-L2)+.02,L1+L2-.008);
  _dir.normalize();
  const alongDist=(L1*L1-L2*L2+d*d)/(2*d);
  const height=Math.sqrt(Math.max(0,L1*L1-alongDist*alongDist));
  _side.crossVectors(_dir,_up).normalize();
  _bend.crossVectors(_side,_dir).normalize();
  if(_bend.y<0)_bend.negate();
  // Splay in the plane normal to the leg, retaining both bone lengths.
  _bend.addScaledVector(_side,s*.124);
  _bend.normalize();
  out.copy(hip).addScaledVector(_dir,alongDist).addScaledVector(_bend,height);
  return out
}

// Dyes and material indices are static 8-bit data. Keep the moving
// positions and normals at full precision and upload only those on a turn.
function cockpitMesh(geometry,material){
  const {tile,tint}=geometry.attributes;
  const dye=Uint8Array.from(tint.array,c=>Math.round(clamp(c)*255));
  geometry.setAttribute('tint',new T.BufferAttribute(dye,3,true));
  geometry.setAttribute('tile',new T.Uint8BufferAttribute(tile.array,1));
  return new T.Mesh(geometry,material)
}

const SEAT_LEAN=-.33;
export class Recumbent{
  constructor(light){
    this.scene=new T.Scene();
    this.cam=new T.PerspectiveCamera(56,1,.03,4);
    const u={
      ...light.u,
      swatch:{value:clothSwatch()},
      direction:{value:new T.Vector2()},
      links:{value:0},
      joints:{value:[]},bikeFrame:{value:null},crankTip:{value:null},
      bracket:{value:new T.Vector3(...BB)},
      chainStart:{value:new T.Vector3(...chainSpan(1).contact)},
      chainTail:{value:new T.Vector3(...chainSpan(1).tail)},
      rider:{value:new T.Vector3()}
    };
    this.mat=material(u,vertex,fragment,{side:T.FrontSide});
    this.root=new T.Group();
    this.scene.add(this.root);

    this.frame=cockpitMesh(buildFrame(),this.mat);
    this.root.add(this.frame);

    this.wheelPivot=new T.Group();
    this.wheelPivot.position.set(...WHEEL);
    this.wheel=cockpitMesh(buildFrontWheel(),this.mat);
    this.wheelPivot.add(this.wheel);
    this.root.add(this.wheelPivot);

    this.crank=cockpitMesh(buildCrankset(),this.mat);
    this.crank.position.set(...BB);
    this.root.add(this.crank);

    this.pedals=[-1,1].map(()=>{
      const p=cockpitMesh(buildPedal(),this.mat);
      this.root.add(p);return p
    });

    this.legs=[-1,1].map(s=>{
      const data=createLegData(s);
      const mesh=cockpitMesh(data.geometry,this.mat);
      const foot=cockpitMesh(buildFoot(s),this.mat);
      this.root.add(mesh,foot);
      return {s,data,mesh,foot,hip:new T.Vector3(s*.145,-.536,-.361),ankle:new T.Vector3(),knee:new T.Vector3()}
    });

    // These remain live references across all crank positions. The
    // contact shader sees the very same joint and frame transforms.
    this.trousers=new CharacterLimbs(light,'legs');
    this.root.add(this.trousers.mesh);
    this.seat=new T.Vector3(0,this.legs[0].hip.y,this.legs[0].hip.z);
    u.joints.value=this.legs.flatMap(({hip,knee,ankle})=>[hip,knee,ankle]);
    u.bikeFrame.value=this.root.matrix;
    u.crankTip.value=this.pedals[0].position;
    this.raising=this.turn=this.grade=this.speed=this.phase=0;
    this.rolling=this.lastTravel=0;
    this.lastYaw=null;
    this.updatePose(.65,0,0)
  }
  updatePose(crankAngle,steer,rolling){
    this.wheelPivot.rotation.y=steer;
    this.wheel.rotation.x=-rolling;
    if(this.stroke===crankAngle)return;
    this.stroke=crankAngle;
    this.crank.rotation.x=crankAngle;
    this.mat.uniforms.links.value=crankAngle*teeth/TAU;

    for(let i=0;i<2;i++){
      const leg=this.legs[i],s=leg.s;
      const a=crankAngle+(i===0?0:PI);
      const py=BB[1]+CRANK_R*Math.cos(a);
      const pz=BB[2]+CRANK_R*Math.sin(a);
      const px=s*.148;
      // Follow the shin through recovery and extension. The ankle angle
      // stays between 84 and 97 degrees over the stroke.
      const footPitch=-.4-.19*Math.sin(a)+.168*Math.cos(a);
      const pedal=this.pedals[i];
      pedal.position.set(px,py,pz);
      pedal.rotation.set(footPitch,0,0);

      // Ball of foot sits on the pedal; ankle lies slightly below/behind the spindle.
      const cp=Math.cos(footPitch),sp=Math.sin(footPitch);
      const offY=cleatMount.ball*cp+cleatMount.stack*sp;
      const offZ=cleatMount.ball*sp-cleatMount.stack*cp;
      leg.ankle.set(px+s*cleatMount.inset,py-offY,pz-offZ);

      solveKnee(leg.hip,leg.ankle,s,leg.knee);
      if(!this.trousers.id)updateLegMesh(leg.data,leg.hip,leg.knee,leg.ankle);
      leg.foot.position.copy(leg.ankle);
      leg.foot.rotation.set(footPitch,0,0);
      leg.foot.updateMatrix();
      this.trousers.leg(s,leg.hip,leg.knee,leg.foot.matrix)
    }
  }
  wear(id){
    if(!this.trousers.wear(id))return;
    for(const {mesh,foot} of this.legs)mesh.visible=foot.visible=false;
    this.trousers.hips(this.seat,SEAT_LEAN);
    this.stroke=null
  }
  render(renderer,cam,p,dt,photo,reduced){
    const {state,distance=0,recumbentTravel=distance}=p;
    const moved=recumbentTravel-this.lastTravel;
    this.lastTravel=recumbentTravel;
    const up=state.mode==='recumbent'&&!photo;
    this.raising=mix(this.raising,up?1:0,reduced?1:1-Math.exp(-12*dt));
    if(photo||this.raising<.01){
      this.lastYaw=null;this.speed=this.grade=this.turn=0;
      return
    }
    const aspect=cam.aspect,narrow=clamp(1.04-aspect);
    const u=this.mat.uniforms,yaw=state.yaw*PI/180;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const speed=p.speed||0,orientation=this.lastYaw===null||dt===0;
    let input=p.turn||0;
    if(!orientation&&speed>.38){
      const mouse=clamp(wrap(yaw-this.lastYaw)/(1.728*dt),-1,1);
      input=mix(input,mouse,.82)
    }
    this.lastYaw=yaw;
    const gain=1-Math.exp(-13*dt),damping=orientation?1:gain;
    this.turn=reduced?0:mix(this.turn,input,damping);
    const turn=this.turn,riding=clamp(speed/14);
    this.speed=speed;

    let grade=0;
    if(p.world&&speed>.06&&!reduced){
      const {x,z,foot}=state,w=p.world;
      const front=w.floor(x+.65*s,z-.65*c),rear=w.floor(x-.55*s,z+.55*c);
      if(Math.abs(front-foot)<.22&&Math.abs(rear-foot)<.22)grade=clamp((front-rear)/1.2,-.14,.14)
    }
    this.grade=reduced?0:mix(this.grade,grade,damping*.77);

    if(!reduced){
      // Forward is -Z in the cockpit. Both rotations follow signed travel.
      const rate=dt>0?Math.abs(moved)/dt:0;
      const cadence=rate>.15?Math.min(11.5,1.8+rate*.38):0;
      this.rolling=(this.rolling+moved/.255)%TAU;
      this.phase=(this.phase-Math.sign(moved)*cadence*dt)%TAU
    }
    const crankAngle=this.phase+.65;
    const steer=-turn*clamp(1.1/(speed+2.2),.06,.22);
    this.updatePose(crankAngle,steer,this.rolling);

    const bob=reduced?0:p.bob||0;
    const rumble=bob*riding*(.0012*Math.cos(distance*9.2)+.0007*Math.sin(distance*13.1));
    const bank=-.095*turn*riding;
    const pitch=(state.pitch??-3)+3;
    this.cam.aspect=aspect;
    this.cam.fov=56+(reduced?0:clamp(speed-3,0,22)*.26);
    this.cam.rotation.x=this.raising*clamp(pitch*.0115-.55*this.grade,-.45+.16*narrow,.48);
    this.cam.updateProjectionMatrix();

    // Keep the rear of the bib below the lower edge at full look-down
    // in portrait, with the toes still inside the horizontal field.
    const horizontal=clamp(aspect/(1.365-.655*narrow),.39,1);
    const body=clamp(horizontal+.037,.47,1);
    const low=-.01-.62*(1-this.raising)-.015*narrow+rumble;
    this.root.position.set(0,low-.14*(1-body),-.049*narrow-.308*(1-body));
    this.root.rotation.set(.006*bob,steer*.18,bank,'YXZ');
    this.root.scale.set(horizontal,body,body);

    this.root.updateMatrix();
    u.direction.value.set(c,s);
    u.rider.value.copy(cam.position);
    this.trousers.heading(yaw,cam.position);
    const clear=renderer.autoClear;renderer.autoClear=false;
    renderer.clearDepth();renderer.render(this.scene,this.cam);renderer.autoClear=clear
  }
}
