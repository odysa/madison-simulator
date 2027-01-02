// Shared woody framework. A far silhouette needs the span of the same
// branches as the close mesh, including the lean over the Temin Path.
import {trailGrowth} from './woodbine.js';
import {through} from './arbor.js';
import {random,clamp,closest,TAU} from './geo.js';
import {onStateMall} from './state-street.js';

const lerp=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t];
const shifted=(p,a,r,h)=>[p[0]+Math.sin(a)*r,p[1]+h,p[2]+Math.cos(a)*r];
export const boughs=7;

// The Temin Path sits above parts of the shore. The low branches there
// grow up across the bank before extending over the trail. Allow the whole
// spread of a shoot, including the lower edge of a rolled projection.
export function lift(trail,p,nx,nz){
  const r=Math.abs((p[0]-trail.x)*nx+(p[2]-trail.z)*nz);
  p[1]=Math.max(p[1],trail.y+3.708-.9*Math.max(0,r-2.27))
}

// Along named streets, a young tree may sit downhill of the sidewalk.
// On State, the broad paving extends beyond the mapped paths and some
// taller trees reach across it. See tests/street-canopy.md for estimates.
function sidewalkGrade(t,ground,world){
  const [x,z,h]=t;
  if(!world.street||h<4)return null;
  // Young trees and trees rooted low on the bank can reach the bike
  // lane without qualifying for trailGrowth's mature leaning trunks.
  // Use the higher walk when two branches of the path run side by side.
  if(x<0&&z<32){
    let lane=null;
    for(const [,width,,name,line] of world.street.near(x,z,10)){
      if(name!=='Howard Temin Lakeshore Path')continue;
      const q=closest(line,x,z);
      if(q.dist<=width*.5+Math.min(8,h*.64))
        lane=Math.max(lane??ground,world.altitude(q.x,q.z))
    }
    if(lane!==null)return lane+.28
  }
  if(h>11)return null;
  const mall=onStateMall(x,z);
  // The larger of two surveyed North Allen trees also overhangs a
  // walk. The 2024 survey shows open space below it.
  if(!mall&&h>6&&!t.raisedCrown)return null;
  let street=mall,grade=mall?ground:null;
  for(const [kind,width,,name,line] of world.street.near(x,z,4)){
    if(kind===0&&width>=1.25){
      const q=closest(line,x,z);
      if(q.dist<=width*.5+1.8)
        grade=Math.max(grade??ground,world.altitude(q.x,q.z))
    }else if(!street&&kind>=1&&kind<=3&&name)
      street=closest(line,x,z).dist<=width*.5+6
  }
  return street?grade:null
}

export function trunkFrame(t,ground,traits,world){
  const [x,z,H]=t,{wide,s,species}=traits;
  const rng=random(s);
  const sway=rng()*TAU,lean=H*(rng()-.51)*.131;
  const Y=ground,h=H*(.946+.123*rng()),W=wide*(.947+.18*rng());
  const clipped=x>28&&x<56&&z>=10&&z<64;
  const taper=H*(.014+.008*rng()),split=h*(.18+.142*rng());
  const groundPt=[x,Y,z],fork=shifted(groundPt,sway,lean*.58,split);
  const head=shifted(fork,sway+.44,lean*.59,h*.354);
  const foot=shifted(groundPt,sway+1.7,lean*.134,h*.065);
  const belly=shifted(groundPt,sway+.33,lean*.38,split*.6);
  const column=shifted(groundPt,sway,lean*.64,h*.469);
  const bark=0xd3cbc2,skin=H<5.32?11:species===2||s%5===2?11.2:11.1;
  const path=[[x,Y-.49,z],groundPt,lerp(groundPt,foot,.39),foot,belly,fork,column,head];
  const trail=trailGrowth(t,path,world,s);
  const walk=trail||clipped?null:sidewalkGrade(t,ground,world);
  const nx=trail?-Math.sin(trail.angle):0,nz=trail?Math.cos(trail.angle):0;
  const highCrown=clamp(7/h)*.138;
  const site=random(s+11943),gap=site()*TAU;
  const form=clipped?0:clamp((h-5.)/7)*(.69+.471*site());
  const habit=traits.type,spread=habit===0,spire=habit===1;
  return {rng,x,z,H,s,species,sway,Y,h,W,clipped,taper,groundPt,fork,head,foot,belly,column,
    bark,skin,path,trail,walk,nx,nz,highCrown,gap,form,spread,spire}
}

// The west wall of Middleton Building is 5.8 m from this trunk.
// Shorten the growth beyond 1.25 m toward the wall, leaving room for
// the lateral twigs, folded sprays and wind. Keep the other arms intact.
const middletonLimit=-693.75;
function shortenBough(p){
  if(p[0]>middletonLimit)p[0]-=.85*(p[0]-middletonLimit)
}

export function scaffold(frame,i){
  const {rng,sway,Y,h,W,taper,head,path,trail,highCrown,gap,form,spread,spire}=frame;
  const f=(i+rng()*.64)/(boughs-.58),a=sway+i*2.399+(rng()-.5)*.59;
  // A mature open-grown tree reaches into one side of the available
  // sky. Its lower arms, taller vase-shaped crown or dominant leader
  // give it a different habit even when the measured height is equal.
  const sunward=Math.cos(a-gap);
  const height=spread?-.073*(1.-f):spire?.052*f-.013:.041*(1.-f*f);
  const spreadAt=spread?.121*(1.-f):spire?-.093*f:.121*(f-.472);
  const reach=1.+form*(spreadAt+.153*sunward);
  const outward=(i===boughs-1?.19:(.72+.229*rng())*(1.-f*f*.48))*reach;
  const altitude=height*(trail?.57:1)+.031*sunward*(.54-f);
  const crownH=(.459+highCrown+f*(.393-highCrown)+(rng()-.48)*.13+form*altitude)*h;
  const attach=clamp(f**.82*.95);
  const anchor=through(path,5.+2.*attach);
  const meet=shifted(head,a,outward*W+.012,-(head[1]-Y)+crownH);
  const prune=frame.x===-695&&frame.z===251&&frame.H===16&&meet[0]>middletonLimit;
  if(prune)shortenBough(meet);
  const elbow=shifted(lerp(anchor,meet,.46),a+(rng()-.5)*2.26,W*(rng()-.39)*.37,h*(rng()-.324)*.08);
  const R=taper*(.445+.17*rng())*(1.-.53*f);
  return {f,a,sunward,attach,anchor,meet,elbow,R,count:4+i%2,prune}
}

export function terminal(frame,arm,j,out={tip:[0,0,0]}){
  const {rng,Y,h,W,trail,nx,nz}=frame,{elbow,meet,a,count}=arm;
  const {tip}=out;
  const b=a+j*2.399+.53*rng();
  out.b=b;out.part=(j+rng())/count;
  const off=(.124+.354*rng())*W,t=.689+.365*rng();
  tip[0]=elbow[0]+(meet[0]-elbow[0])*t+Math.sin(b)*off;
  tip[1]=Math.max(Y+Math.min(3.42,h*.48),elbow[1]+(meet[1]-elbow[1])*t+h*(rng()-.416)*.29);
  tip[2]=elbow[2]+(meet[2]-elbow[2])*t+Math.cos(b)*off;
  if(arm.prune)shortenBough(tip);
  if(trail)lift(trail,tip,nx,nz);
  // Retain the original height for the seed's branching decisions.
  // Stagger the lowest forks so the crown keeps an irregular profile.
  out.height=tip[1];
  if(frame.walk!==null)tip[1]=Math.max(tip[1],frame.walk+2.66+.09*Math.sin(b));
  return out
}
