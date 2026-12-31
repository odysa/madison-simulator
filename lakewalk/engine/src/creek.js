import {Batch} from './mesh.js';
import {teminBridge,teminMaterial} from './temin-bridge.js';
import {creekSpans,spanGrade} from './campus-surfaces.js';
import {overpasses} from './overpasses.js';
import {buildAshman} from './ashman.js';

const sides=[-1,1],concrete=0xe0ded3,steel=0x665953;
const structures=[...creekSpans,...overpasses];
const up=[0,1,0];
// All pieces use the same deck curvature as Campus.floor. Segment the
// beams at each post so they track the crown without floating above it.
function slab(m,o){
  const {r,l,style}=o,road=style==='road'||style==='divided'||style==='street';
  const track=style==='track'||style==='tracks',path=style==='path',raised=track||path||style==='divided'||style==='street';
  const half=r+.27,depth=road?.44:.345;
  const panels=Math.ceil(l*1.21);
  const cap=(a,b,y,w,t,material,tile,period=1.89)=>{
    m.quad([a,y,w],[b,y,w],[b,y,t],[a,y,t],material,tile,
      (b-a)/period,(w-t)/period,a/period,t/period,up);
  };
  for(let i=0;i<panels;i++){
    const a=(2*i/panels-1)*l,b=(2*(i+1)/panels-1)*l;
    const color=track?0x887763:road||path?0xf5f6f5:0xe5dfd6;
    cap(a,b,0,half,-half,color,track?5:road||path?3:37,road||path?2.47:1.37);
    if(path&&i%3===1)cap(a,b,.006,.054,-.054,0xffca36,37);
    if(track)for(const v of style==='track'?[0]:[-2.23,2.23]){
      for(let j=0;j<3;j++){
        const x=a+(b-a)*(j+.5)/3;
        m.box(x,.019,v,.212,.08,2.57,0x584331,12,1.24,true);
      }
      for(const s of sides)m.box((a+b)*.5,.079,v+s*.718,b-a,.079,.065,0x8a8377,0,0,true);
    }
    if(style==='divided'){
      cap(a,b,.006,.22,-.22,0x858475,37);
      for(const s of sides){
        if(i%4===2||i%4===3)cap(a,b,.006,s*4.328+.059,s*4.328-.059,0xf7f6f0,37);
        cap(a,b,.006,s*.69+.057,s*.69-.057,0xfcc330,37);
        cap(a,b,.006,s*7.711+.063,s*7.711-.063,0xfafaf6,37);
      }
    }else if(style==='street'){
      for(const s of sides){
        m.box((a+b)*.5,.067,s*4.536,b-a,.131,1.93,0xf0eee8,37,1.4,true);
        cap(a,b,.006,s*.097+.046,s*.097-.046,0xffc93c,37);
      }
    }
    m.quad([a,-depth,-half],[b,-depth,-half],[b,-depth,half],
      [a,-depth,half],0x888078,37,b-a,half,a,-half*.5);
    if(style==='road'&&o.z<100){
      for(const side of sides){
        cap(a,b,.006,side*.097+.046,side*.097-.046,0xffc93c,37);
        cap(a,b,.006,side*3.105+.054,side*3.105-.054,0xfffef9,37);
      }
    }
    for(const s of sides){
      const v=s*half;
      m.quad([a,-depth,v],[b,-depth,v],[b,0,v],[a,0,v],
        concrete,37,(b-a)/1.17,depth/1.17,a/1.17,.15,[0,0,s]);
      if(road)m.box((a+b)*.5,.068,s*(r+.012),b-a,.14,.41,0xe3e2de,37,1.31,true);
    }
  }
  for(const s of sides){
    if(raised){
      const x=s*(l-4.81);
      m.box(x,-3.45,0,.69,6.41,2*half,0xc4bcac,37,1.32,true);
      m.box(x,-.563,0,.872,.45,2*half+.083,0xb8b4ad,37,1.24,true);
    }else m.box(s*(l-1.35),-1.54,0,.74,2.59,2*half,0xc4bcac,37,1.32,true);
    const pos=s*(l-.012);
    m.quad([pos,-depth,-half],[pos,-depth,half],[pos,0,half],[pos,0,-half],
      concrete,37,2*half,depth,0,0,[s,0,0]);
  }
  if(raised){
    const n=Math.ceil(2*r/1.59);
    for(let j=0;j<n;j++){
      const v=(2*j+1-n)*r/n;
      const low=o.x>0?.214:.393;
      m.box(0,-depth-low*.5,v,2*l-9.32,low,.28,0x6d665f,37,1.2);
    }
  }
}

function rail(m,o){
  const {l,r,style}=o,road=style==='road'||style==='divided'||style==='street';
  const stepCount=Math.ceil(l*1.08),step=2*(l-.187)/stepCount;
  const low=road?.21:.088,height=road?1.059:1.268;
  const frame=road?0xabaaa5:steel;
  for(const s of sides){
    const v=(r+.067)*s;
    for(let j=0;j<=stepCount;j++){
      const a=.187-l+step*j,b=a+step;
      m.box(a,height*.5,v,.092,height,.112,frame,0,0,true);
      m.box(a,low-.052,v,.165,.078,.18,frame,0,0,true);
      if(j===stepCount)continue;
      for(const h of [low,(low+height)*.5,height-.036])
        m.box((a+b)*.5,h,v,step+.01,.078,.128,frame,0,0,true);
      if(road)continue;
      m.tube([a,j%2?low:height-.04,v+.07*s],
        [b,j%2?height-.04:low,v+.07*s],.039,.039,0x59453a,5);
      for(let i=1;i<6;i++){
        const x=a+i*step/6;
        m.quad([x-.014,low,v],[x+.014,low,v],[x+.014,height,v],
          [x-.014,height,v],steel,0);
      }
    }
  }
}
function crossing(o,mat,w,fine){
  const m=new Batch();
  if(o.style==='stone')teminBridge(m,o,w,fine);
  else {slab(m,o);rail(m,o)}
  for(let i=0;i<m.pos.length;i+=3){
    const u=m.pos[i],v=m.pos[i+2];
    m.pos[i]=o.x+u*o.c-v*o.s;
    m.pos[i+1]+=spanGrade(o,u);
    m.pos[i+2]=o.z+u*o.s+v*o.c;
    const x=m.ns[i]-(2*o.a*u+o.b)*m.ns[i+1],z=m.ns[i+2];
    m.ns[i]=x*o.c-z*o.s;
    m.ns[i+2]=x*o.s+z*o.c;
  }
  const mesh=m.mesh(o.style==='stone'?mat.main:mat);
  if(o.style==='stone')mesh.userData.depth=mat.depth;
  mesh.userData.fine=fine;
  mesh.name=o.style==='stone'?'Lakeshore Path at Willow Creek':overpasses.includes(o)?'Madison overpass':'Willow Creek span';
  return mesh;
}

export class SurfaceBridges{
  constructor(scene,material,world){
    this.scene=scene;this.material=material;this.world=world;
    this.active=new Map();
  }
  update(x,z,q){
    let changed=false;
    const nearArch=(x+1296.65)**2+(z-290)**2<([150,194,236][q]+(this.ashman?15:0))**2;
    if(nearArch!==Boolean(this.ashman)){
      if(nearArch){
        this.ashman=buildAshman(new Batch(),this.material);
        this.scene.add(this.ashman);
      }else{
        this.ashman.removeFromParent();
        this.ashman.geometry.dispose();
        this.ashman=null;
      }
      changed=true;
    }
    for(const o of structures){
      const old=this.active.get(o);
      const radius=[85,116,139][q]+(old?11:0);
      const d2=(o.x-x)**2+(o.z-z)**2;
      const near=d2<radius*radius,temin=o.style==='stone';
      const fine=temin&&d2<([18,25,32][q]+(old?.userData.fine?6:0))**2;
      if(near===Boolean(old)&&(!near||fine===old.userData.fine))continue;
      if(old){
        old.removeFromParent();
        old.geometry.dispose();
        this.active.delete(o);
      }
      if(near){
        if(temin)this.stone??=teminMaterial(this.material);
        const mesh=crossing(o,temin?this.stone:this.material,this.world,fine);
        this.scene.add(mesh);
        this.active.set(o,mesh);
      }
      changed=true;
    }
    return changed;
  }
}
