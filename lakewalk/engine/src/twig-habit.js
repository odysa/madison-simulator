// Shared woody framework. A far silhouette needs the span of the same
// branches as the close mesh, including the lean over the Temin Path.
import {trailGrowth} from './woodbine.js';
import {through} from './arbor.js';
import {random,clamp,TAU} from './geo.js';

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
  const nx=trail?-Math.sin(trail.angle):0,nz=trail?Math.cos(trail.angle):0;
  const highCrown=clamp(7/h)*.138;
  const site=random(s+11943),gap=site()*TAU;
  const form=clipped?0:clamp((h-5.)/7)*(.69+.471*site());
  const habit=traits.type,spread=habit===0,spire=habit===1;
  return {rng,x,z,H,s,species,sway,Y,h,W,clipped,taper,groundPt,fork,head,foot,belly,column,
    bark,skin,path,trail,nx,nz,highCrown,gap,form,spread,spire}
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
  const elbow=shifted(lerp(anchor,meet,.46),a+(rng()-.5)*2.26,W*(rng()-.39)*.37,h*(rng()-.324)*.08);
  const R=taper*(.445+.17*rng())*(1.-.53*f);
  return {f,a,sunward,attach,anchor,meet,elbow,R,count:4+i%2}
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
  if(trail)lift(trail,tip,nx,nz);
  return out
}
