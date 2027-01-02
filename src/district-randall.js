// East side between Randall Court and Spring. See tests/randall-fronts.md.
// Each street elevation faces west, with positive local x pointing south.
import {elevations} from './district-kit.js';
import {hipRoof,gable} from './landmark-kit.js';
import {CUT_STONE,ENAMEL,IRON_SASH,OAK,PAINTED_SASH,SIDING,STREET_BRICK} from './landmark-surfaces.js';

const trim=0xf3ecdb,slate=0x363941,timber=0x70462f,roof=0x929697;
const buff=0xc99368,cream=0xe5d6b9,clay=0x9d633e;

function sash(m,x,y,w,h,z=0,frame=trim){
  m.panel(x,y,z+.035,w+.14,h+.14,frame,ENAMEL);
  m.panel(x,y,z+.062,w,h,0xc7c6bf,PAINTED_SASH,1,2);
  if(!m.buildingLod)m.box(x,y-h/2-.07,z+.085,w+.26,.085,.17,frame,CUT_STONE)
}

// The garage and single broad bay face Randall. Use the west elevation photo here.
function court(m,c){
  m.panel(c,.68,.045,5.8,1.68,0xd1cbc0,SIDING);
  m.panel(c-4.16,.72,.045,1.14,2.08,slate,ENAMEL);
  for(const s of [-1,1])sash(m,c+s*2.56,3.03,1.78,1.93,0,slate);
  m.box(c,7.06,.35,7.48,6.12,.74,slate,ENAMEL);
  for(const y of [5.68,8.49]){
    m.panel(c,y,.74,7.17,2.65,0x9ba3aa,ENAMEL);
    for(const s of [-1,1]){
      m.panel(c+s*2.45,y+.48,.78,2.13,1.55,0xbac3c5,IRON_SASH,2,1);
      m.panel(c+s*1.25,y,.76,.16,2.66,slate,ENAMEL)
    }
  }
  m.box(c,10.32,.35,15.88,.37,1.36,slate,ENAMEL);
  m.tri([0,10.47,.08],[2*c,10.47,.08],[c,15.36,.08],slate,ENAMEL);
  for(const s of [-1,1]){
    const a=c+s*7.35;
    const p=[a,11,.09],q=[a,13.03,.09],r=[c,15.37,.09];
    m.tri(s>0?p:q,s>0?q:p,r,0x9b3328,ENAMEL);
    m.tube(q,r,.15,.15,slate,5);
    m.tube(p,r,.18,.18,slate,5)
  }
  gable(m,c,12.38,.86,4.5,1.67,3.3,0xa4a6aa,ENAMEL,roof,.16);
  m.box(c,11.45,.42,4.5,1.9,.86,0xa4a6aa,ENAMEL);
  for(const s of [-1,1])sash(m,c+s*.94,11.46,1.69,1.47,.86,slate);
  if(!m.buildingLod){
    m.panel(c,1.61,.08,6.13,.18,slate,ENAMEL);
    for(const s of [-1,1]){
      m.panel(c+s*5.56,.93,.08,.84,.55,slate,ENAMEL);
      for(let j=0;j<4;j++)m.panel(c+s*5.56,.76+j*.11,.09,.84,.037,0xb3b2a9,ENAMEL)
    }
  }
}

function porch(m){
  const deck=1.08,landing=4.03;
  m.box(2.66,.43,-.83,5.42,1.3,1.73,timber,OAK);
  m.box(2.66,landing-.14,-.83,5.62,.28,1.94,trim,ENAMEL);
  m.panel(1.4,2.18,-1.61,1.07,2.21,0x43322b,OAK);
  sash(m,3.84,2.51,1.28,1.72,-1.63);
  sash(m,2.68,5.38,1.06,1.73,-1.63);
  for(const x of [.19,2.53,5.18])m.box(x,2.55,0,.16,3,.17,trim,ENAMEL);
  for(let i=0;i<6;i++)m.box(1.35,deck-.18*i-.09,.15+i*.24,2.05,.18,.26,timber,OAK);
  m.box(3.86,2.07,.04,2.65,.1,.13,timber,OAK);
  if(!m.buildingLod)for(let i=0;i<14;i++)m.box(2.69+i*.18,1.55,0,.064,.96,.064,timber,OAK);
  // The outdoor stair runs across the porch roof up to the attic.
  m.box(.62,6.61,-.75,1.28,.23,1.54,timber,OAK);
  for(const y of [4.03,4.49,4.98]){
    m.quad([1.22,y+2.52,.06],[5.2,y-.11,.06],[5.2,y+.04,.06],[1.22,y+2.67,.06],timber,OAK)
  }
  if(!m.buildingLod)for(let i=0;i<14;i++)m.box(5.05-i*.282,4.11+i*.187,-.56,.31,.116,1.21,0x946345,OAK);
  for(const x of [.08,1.19,5.15])m.box(x,x>2?4.52:5.85,-.04,.135,x>2?1.14:3.64,.135,timber,OAK);
  m.box(.63,7.61,0,1.29,.13,.16,timber,OAK);
  if(!m.buildingLod){
    for(let i=1;i<6;i++)m.box(.075+.184*i,7.15,.02,.064,.92,.064,timber,OAK);
    for(let i=1;i<4;i++)m.box(1.22+i*.98,7.07-i*.65,0,.106,1.09,.11,timber,OAK);
    for(const x of [.32,2.38]){
      m.box(x,1.24,1.35,.12,1.13,.12,timber,OAK);
      m.box(x,1.54,.11,.12,1.18,.12,timber,OAK);
      m.tube([x,2.1,.11],[x,1.33,1.45],.06,.06,timber,5)
    }
  }
}

function turret(m){
  // Octagonal clapboard bay with a continuous cornice and green cap.
  const point=(i,y,r=1.98)=>[6.84+Math.sin(i*Math.PI/4)*r,y,-1.49+Math.cos(i*Math.PI/4)*r];
  for(let i=-3;i<5;i++){
    const a=i-.5,b=i+.5;
    m.tri(point(a,7.25,2.19),point(b,7.25,2.19),[6.84,9.87,-1.49],0x365535,ENAMEL);
    if(Math.abs(i)>1)continue;
    const band=(y,h,r,color,tile)=>m.quad(point(a,y,r),point(b,y,r),point(b,y+h,r),point(a,y+h,r),color,tile);
    band(-.35,7.48,1.98,cream,SIDING);
    band(7.09,.17,2.16,trim,ENAMEL);
    for(const y of [1.56,4.65]){
      const pane=(q,bottom,h,r,color,tile)=>m.quad(point(i-q,bottom,r),point(i+q,bottom,r),
        point(i+q,bottom+h,r),point(i-q,bottom+h,r),color,tile,1,2);
      pane(.385,y,1.89,1.96,trim,ENAMEL);
      pane(.33,y+.09,1.71,1.97,0xb7b3aa,PAINTED_SASH)
    }
  }
}

// Paired apartments framing the courtyard. The centre openings on 107
// are infilled with lighter brick. 103 retains dark recessed panels.
function flats(m,c,north){
  for(const y of [.27,.67,1.07,1.47,1.87,4.93])m.panel(c,y,.045,c*2,.09,0x70432e,STREET_BRICK);
  for(const x of [c-4.48,c+4.48]){
    sash(m,x,.87,1.11,1.17,.06);
    for(const y of [3.52,6.62])sash(m,x,y,1.16,1.86)
  }
  for(const x of [c-1.47,c+1.47]){
    m.panel(x,.94,.076,1.24,1.44,0x453429,ENAMEL);
    for(const y of [3.52,6.62]){
      m.panel(x,y,.026,1.48,1.96,north?0xb87d50:0x533624,STREET_BRICK);
      if(north)m.panel(x,y,.042,.28,.32,0x804b31,STREET_BRICK)
    }
  }
}

export function randallFront(m,building,lod){
  const id=building[0];
  const hall=id===102738531,house=id===265146746,north=id===102878311;
  if(!hall&&!house&&!north&&id!==102878303)return false;
  const base=building[3],p=building[6][0];
  if(p.length!==(house?12:8))return false;
  const height=hall?10.37:house?7.19:8.13;
  const color=hall?buff:house?cream:clay;
  const front=north?1:0;
  elevations(m,p,base,(w,i)=>{
    const west=i===front;
    const ground=hall?1.82:house?.82:1.95;
    const x0=west&&house?1.65:0;
    m.panel(w/2,(ground-2)/2,-x0,w,ground+2,house?0x846652:hall?0x94918b:0x815033,hall?CUT_STONE:STREET_BRICK);
    m.panel(w/2,(height+ground)/2,-x0,w,height-ground,color,house?SIDING:STREET_BRICK);
    if(w>2&&lod!==2)m.box(w/2,height-.09,0,w+.24,.22,.5,house?trim:slate,ENAMEL);
    if(west){
      if(hall){
        gable(m,w/2,height,0,w,4.99,27.54,slate,ENAMEL,roof,.23);
        if(lod===2)m.panel(w/2,7.06,.1,7.48,6.12,0x73808c,IRON_SASH,3,2);
        else court(m,w/2)
      }else if(house){
        hipRoof(m,w/2,height,-8.35,w+.53,16.94,2.23,roof);
        gable(m,3.09,height,.18,3.43,1.92,4,cream,SIDING,roof,.13);
        if(lod===2)m.panel(2.6,2.6,.01,4.9,3,timber,OAK);
        else porch(m);
        turret(m)
      }else{
        hipRoof(m,w/2,height,-11.81,w+.73,24.68,2.08,roof);
        if(lod===2)for(const x of [2,w-2])m.panel(x,5,.04,1.3,4.52,trim,PAINTED_SASH,1,2);
        else flats(m,w/2,north)
      }
      return
    }
    if(w<3)return;
    if(hall&&i===3&&lod!==2){
      for(const y of [1.92,4.94,7.96]){
        m.box(w-3.39,y,1.04,4.32,.19,2.11,slate,ENAMEL);
        m.box(w-3.39,y+.57,2.02,4.31,1.02,.16,0x9da0a4,SIDING);
        m.box(w-1.31,y+.57,1.01,.15,1.02,2.02,0x9da0a4,SIDING)
      }
    }
    const n=Math.max(1,Math.round(w/3.52));
    if(lod===2)return;
    if(!house&&!hall){
      for(const y of [.61,1.14,1.71,4.93])m.panel(w/2,y,.033,w,.095,0x70432e,STREET_BRICK)
    }
    for(let j=0;j<n;j++){
      const x=w*(j+.5)/n;
      if(house&&(i===1&&x>w-1.9||i===5&&x<2))continue;
      if(!house&&!hall&&!lod)sash(m,x,.87,1.11,1.17,.06);
      for(const y of hall?[3.07,6.07,9.04]:house?[2.46,5.54]:[3.52,6.62])
        sash(m,x,y,1.12,1.52,0,hall?slate:trim)
    }
  });
  return true
}
