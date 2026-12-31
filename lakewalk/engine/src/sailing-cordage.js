import * as T from 'three';
import {clamp,TAU} from './geo.js';
import {rgb} from './mesh.js';
import {bend,crouch,handRelease} from './sailing-rules.js';
import {alloy,blue,boomLength,boomY,braid,cord,graphite,ivory,pinZ,rubber,
  rudderAngle,rudderZ,scarlet,steel} from './sailing-forms.js';
import {blockDrop,bridleZ,extension,sheetZ,vangZ} from './sailing-rig.js';
import {sheer} from './sailing-hull.js';

const V=T.Vector3;
const steady=new V(0,1,0),east=new V(1,0,0);
const along=new V(),xDir=new V(),yDir=new V();
const entry=new V(0,.458,.235);
const point=new V(),next=new V();
const dark=0x35393e,slack=new V(0,.452,.263);
const tail=[
  [0,.377,.331],[0,.341,.392],[.006,.314,.446],[.012,.217,.521],
  [.017,.128,.583],[.023,.082,.636],[.024,.064,.707],[.018,.063,.894],
  [-.012,.068,1.042],[-.036,.073,1.188],[-.016,.073,1.306],[.012,.069,1.348]
].map(p=>new V(...p));

// Contacts are shared by the rig and the two arm solvers. The articulated
// tiller extension keeps a constant length even with the helm hard over.
export class Controls{
  constructor(){
    for(const k of ['collection','sheet','hinge','stick','grip','tip','tiller','sheets','handoff','handle'])this[k]=new V();
  }
  place(pose){
    const {crew,rudder}=pose;
    this.duck=crouch(crew);
    this.side=clamp(crew/.54,-1,1);
    const t=this.side,d=this.duck,a=rudderAngle(rudder);
    const {hinge,grip,stick,tip,tiller,sheet,sheets,handoff,handle}=this;
    this.collection.set(.163*t,.695-.121*d,.312+.061*d);
    sheets.subVectors(this.collection,entry).normalize();
    sheet.copy(this.collection).lerp(slack,handRelease(crew));
    hinge.set(extension[2]*Math.sin(a),extension[1],rudderZ+extension[2]*Math.cos(a));
    grip.set(.137*t,.742-.054*d,.768+.048*d);
    stick.subVectors(grip,hinge);
    const length=clamp(stick.length(),.409,.663);
    stick.normalize();
    handoff.copy(stick);
    handle.copy(hinge).addScaledVector(handoff,length);
    // Allow the extension to fall on its hinge while hands exchange.
    // Aim the arc between the knees and the coil in the stern.
    const slip=bend(.027,.613,d);
    if(slip>0){
      point.set(-hinge.x,.088-hinge.y,.716-hinge.z).normalize();
      stick.lerp(point,slip).normalize()
    }
    grip.copy(hinge).addScaledVector(stick,length);
    tip.copy(hinge).addScaledVector(stick,.721);
    tiller.copy(hinge).addScaledVector(stick,.295)
  }
}

// Each segment owns two rings, so joint highlights remain in place as
// lines change length. Update only the position and normal streams.
export class Cordage{
  constructor(remote){
    this.remote=remote;
    const k=this.k=remote?4:7,count=(k+1)*2*36;
    const g=this.geometry=new T.BufferGeometry(),index=[];
    const stream=(name,dim,dynamic=false)=>{
      const a=new T.BufferAttribute(new Float32Array(dim*count),dim);
      if(dynamic)a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name,a);
      return a
    };
    this.p=stream('position',3,true);
    this.n=stream('normal',3,true);
    this.tint=stream('tint',3);
    this.t=stream('tile',1);
    this.uv=stream('uv',2,true);
    this.cos=[],this.sin=[];
    for(let i=0;i<=k;i++){
      this.cos[i]=Math.cos(TAU*i/k);
      this.sin[i]=Math.sin(TAU*i/k)
    }
    for(let i=0;i<count;i+=2*(k+1)){
      for(let j=0;j<k;j++){
        const a=i+2*j;
        index.push(a,a+2,a+3,a,a+3,a+1)
      }
    }
    g.setIndex(index);
    g.boundingSphere=new T.Sphere(new V(0,.768,.11),3.53);
    this.ends=Array.from({length:23},()=>new V());
    this.built=false
  }
  rope(a,b,r,color,id=braid){
    const {p,n,cos,sin,k}=this;
    along.subVectors(b,a);
    const len=along.length();
    along.normalize();
    xDir.crossVectors(along,Math.abs(along.y)>.96?east:steady).normalize();
    yDir.crossVectors(along,xDir);
    const c=rgb(color);
    for(let i=0;i<=k;i++){
      const u=cos[i],v=sin[i],j=this.base;
      const X=xDir.x*u+yDir.x*v,Y=xDir.y*u+yDir.y*v,Z=xDir.z*u+yDir.z*v;
      p.setXYZ(j,a.x+r*X,a.y+r*Y,a.z+r*Z);
      p.setXYZ(j+1,b.x+r*X,b.y+r*Y,b.z+r*Z);
      n.setXYZ(j,X,Y,Z);n.setXYZ(j+1,X,Y,Z);
      if(!this.built){
        this.tint.setXYZ(j,c[0],c[1],c[2]);
        this.tint.setXYZ(j+1,c[0],c[1],c[2]);
        this.t.setX(j,id);this.t.setX(j+1,id);
        this.uv.setXY(j,i/k,0);this.uv.setX(j+1,i/k)
      }
      this.uv.setY(j+1,len);
      this.base+=2
    }
  }
  update(pose,controls){
    this.base=0;
    const {grip,sheet,hinge,tip,tiller}=controls;
    const c=Math.cos(pose.boom),s=Math.sin(pose.boom);
    const P=this.ends;
    const block=(i,z,x=0,drop=blockDrop)=>P[i].set(z*s+x*c,boomY(z)-drop,pinZ+z*c-x*s);
    // Four-part tackle, from the bridle to the center block to the hand.
    const A=block(0,sheetZ,-.009),B=block(1,sheetZ,.016),C=block(2,bridleZ);
    const D=P[3].set(s*.224,.683,1.741);
    this.rope(A,P[4].set(-.016,.452,.22),.0056,blue);
    this.rope(B,P[5].set(.011,.451,.218),.0056,blue);
    this.rope(entry,sheet,.0061,blue);
    this.rope(A,C,.0051,blue);
    this.rope(C,D,.0052,blue);
    this.rope(D,block(6,boomLength,-.002,.041),.0053,blue);
    const h=sheer(1.744)+.036;
    this.rope(P[7].set(-.41,h,1.743),D,.0057,dark);
    this.rope(P[8].set(.41,h,1.743),D,.0057,dark);
    this.rope(block(9,vangZ,-.02),P[10].set(-.016,.553,-1.124),.0041,scarlet);
    this.rope(block(11,vangZ,.019),P[12].set(.016,.55,-1.125),.0041,ivory);
    // Stainless gooseneck at the bottom of the vang.
    this.rope(P[12],P[13].set(-.016,.546,-1.161),.014,steel,alloy);
    this.rope(hinge,tip,.0125,graphite,alloy);
    this.rope(tiller,tip,.0168,0x252b30,rubber);
    this.rope(P[14].copy(tip).lerp(tiller,.031),tip,.0178,0xb7b5a6,alloy);
    if(!this.remote){
      this.rope(block(15,vangZ,.005),P[16].set(.004,.502,-1.117),.0043,scarlet);
      this.rope(P[16],P[17].set(.056,.69,-1.149),.0042,scarlet);
      this.rope(P[17],P[18].set(.049,.714,-1.193),.0044,scarlet);
      this.rope(P[19].set(0,.679,1.741).setX(D.x),P[20].copy(D).addScaledVector(steady,.038),.019,graphite,rubber);
      // Let the sheet fall onto the aft lip of the trunk and trail
      // below both shins into the loose coil in the stern.
      point.copy(sheet);
      for(let i=1;i<=4;i++){
        const u=i*.25;
        next.lerpVectors(sheet,tail[0],u);
        next.y-=.118*u*(1-u)*Math.abs(controls.side);
        this.rope(point,next,.0058,blue);
        point.copy(next)
      }
      for(let i=1;i<tail.length;i++)this.rope(tail[i-1],tail[i],.0058,blue);
      this.rope(P[21].copy(grip).lerp(tip,.176),P[22].copy(grip).lerp(tip,.26),.0174,0x5b6266,cord)
    }
    if(!this.built){
      this.geometry.setDrawRange(0,this.base/(2*(this.k+1))*6*this.k);
      this.built=true
    }
    this.p.needsUpdate=this.n.needsUpdate=this.uv.needsUpdate=true
  }
}
