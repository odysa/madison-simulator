import {nearbyTrees} from './tree-index.js';
import {nativeKernels} from './walk-bridge.js';
import * as T from 'three';
import {nearPoint,pointShrub} from './progress-point.js';
import {shade,unit,release,fixedLocal} from './mesh.js';
import {staticBatch} from './panel-batch.js';
import {random,bbox,contains,inPolygon,clamp,TAU} from './geo.js';
import {isShore} from './waterfront.js';
import {grassPatch,meadowMaterial} from './meadow.js';
import {groundcover} from './near-groundcover.js';
import {LawnGround} from './lawn-ground.js';
import {GroundView,patchView} from './ground-view.js';
import {riverbank,pathLeaves} from './understory.js';
import {bough} from './botany.js';
import {collectLitter} from './litter-kernel.js';
import {Litter,fallMaterial,leafPockets} from './leaf-fall.js';
import {identity} from './foliage.js';
import {WalkDrains,gutterDrifts} from './walk-drain.js';

// At most one step of incoming grass and loose scatter. Keep this
// bounded even after a long frame in flight or on a fast bike.
const maxAhead=4;
const pos=(x,y,z,a,r,h=0)=>[x+r*Math.sin(a),y+h,z+r*Math.cos(a)];
const litter=[0xd55516,0xf5ab21,0x963a16,0xf39b18,0xd97716,0xffbc30,0xd65914,0xb06621,0x974213,0xeda72b,0xa34314,0xd58b1f,0xdaa935];
const randColor=(list,r)=>list[Math.floor(r()*list.length)];

function plant(b,x,y,z,height,width,tile,c,r,n=3){
  b.roots?.push([x,y,z,height,width,tile,c]);
  const a0=r()*TAU;
  for(let j=0;j<n;j++){
    const a=a0+j*(TAU/n)+r()*.25;
    const base=pos(x,y,z,a,width*.071,-height*(tile===41?.124:.079));
    const dir=pos(0,height*(.824+.267*r()),0,a,width*(tile===41?.278:.178));
    const light=unit([Math.sin(a),1.36,Math.cos(a)]);
    bough(b,base,dir,width*(.812+.263*r()),(r()-.5)*.21,shade(c,.908+.184*r()),tile,light,.087)
  }
}
function bed(b,w,x,z,r,scale){
  const a=r();
  const kind=a<.163?74:a<.284?43:a<.447?42:a<.641?75:a<.87?41:40;
  let h=(kind===42?.41:kind===41?.59:kind===74?.715:.528)*(.51+r()*.926)*scale;
  // The mapped bed above Alumni Park extends over the Red Gym's west
  // stair. Train its two borders back from the outer tread and the
  // central approach. Keep the same plants and the same random stream.
  if(x>96.78&&x<101.86&&z>65.91&&z<74.89){
    const middle=70.49+(x-108.962)*.016;
    const u=z-middle;
    if(Math.abs(u)<3.78)z=middle+(u<0?-1:1)*(1.7+.55*Math.abs(u));
    if(x>99.42){
      x=99.42+(x-99.42)*.174;
      h*=.676
    }
  }
  if(nearPoint(x,z)){
    const spot=pointShrub(x,z);
    if(spot){x=spot.x;z=spot.z}
  }
  const y=w.altitude(x,z);
  const c=kind===41?randColor([0xb8c3b0,0xd3d39f,0xebab74,0xabbbb3],r):0xe1e6d0;
  plant(b,x,y,z,h,h*(kind===41?1.39:1.025),kind,c,r,kind===41?4:3)
}
function square(w,light,x,z,size,layer,q,turf,fall,parent){
  if(layer===1||layer===3)return leafSquare(w,x,z,size,layer,q,fall,parent,nativeKernels('litter'));
  if(layer===2)return grassPatch(w,turf,x,z,q,nativeKernels('meadow'),nativeKernels('lawn'));
  return shrubSquare(w,light,x,z,size,q,turf,nativeKernels('shrubs'),nativeKernels('groundcover'))
}

export function shrubSquare(w,light,x,z,size,q,turf,wasm,cover){
  const seed=6719*x+15373*z,r=random(seed);
  const bush=staticBatch(wasm);
  if(q===2)bush.roots=[];
  riverbank(w,bush,x,z);
  // Planted borders are sampled in the actual mapped garden outlines.
  for(const p of w.gardensGrid.get(x,z)){
    const [x0,z0,x1,z1]=bbox(p);
    if(x1<x||z1<z||x0>=x+size||z0>=z+size)continue;
    const step=(x1-x0)*(z1-z0)>240?.842:.609;
    for(let i=Math.max(x,x0);i<Math.min(x+size,x1);i+=step)for(let j=Math.max(z,z0);j<Math.min(z+size,z1);j+=step){
      const u=i+r()*step,v=j+r()*step;
      if(isShore(u,v)||!contains(p,u,v)||w.roadway(u,v)||w.collide(u,v,.035))continue;
      bed(bush,w,u,v,r,1.14)
    }
  }
  for(const [type,p] of w.wallsGrid.get(x,z)){
    if(type!==2)continue;
    for(let i=2;i<p.length;i+=2){
      const X=p[i]-p[i-2],Z=p[i+1]-p[i-1],n=Math.ceil(Math.hypot(X,Z)/.61);
      for(let k=0;k<n;k++){
        const u=p[i-2]+X*k/n,v=p[i-1]+Z*k/n;
        if(u<x||v<z||u>=x+size||v>=z+size)continue;
        plant(bush,u,w.altitude(u,v),v,.973+r()*.252,1.27,41,0xc4d4b2,r)
      }
    }
  }
  const covers=w.areasGrid.get(x,z).filter(a=>a[0]===6);
  // The paths wind between open stretches and patches of woodland.
  for(let i=0;i<(w.texturedShore?14:45);i++){
    const u=x+size*r(),v=z+size*r(),y=w.altitude(u,v);
    const shore=u< -35&&v<36&&y<2.36;
    const outdoors=covers.some(([,p])=>inPolygon(p,u,v));
    if(!(shore||outdoors)||y<.29||!w.onLawn(u,v))continue;
    const hedge=r()<.34,straw=shore&&!w.texturedShore&&r()<.286;
    const H=(.156+r()**1.46*.61)*(hedge?1.42:1);
    const co=hedge?0xd5b892:straw?0xd2b58e:0xb9b574;
    const n=3+Math.ceil(r()*5);
    for(let j=0;j<n;j++){
      const rho=r()*1.02,ang=r()*TAU,X=u+Math.sin(ang)*rho,Z=v+Math.cos(ang)*rho;
      if(!w.onLawn(X,Z)||w.floor(X,Z)<.26)continue;
      const h=H*(1.-rho*.647);
      plant(bush,X,w.altitude(X,Z)-h*.137,Z,h*1.16,h*(hedge?1.65:.89),hedge?41:straw?43:40,shade(co,.73+.44*r()),r,hedge?3:2)
    }
  }
  if(!bush.idx.length&&!bush.roots)return null;
  const g=new T.Group();
  if(bush.idx.length){
    const m=(bush.finish?.()??bush).mesh(light.plants,true);
    m.userData.depth=light.plantDepth;g.add(m)
  }
  if(bush.roots)groundcover(g,bush.roots,w,x,z,size,turf,seed,cover);
  return g.children.length?g:null
}

export function leafSquare(w,x,z,size,layer,q,fall,parent,wasm){
  const seed=6719*x+15373*z+layer*772,r=random(seed);
  const native=collectLitter(wasm,w,x,z,size,parent);
  const ground=native??new Litter(x,z,size,parent);
  const draw=()=>{
    if(!native)return ground.draw(fall,x,z,size,q);
    const result=native.finish();
    return result?result.draw(fall,x,z,size,q):leafSquare(w,x,z,size,layer,q,fall,parent,null)
  };
  // Pocket seeds travel 2 m plus .575 h. A loose leaf can shift .079 h
  // and scatter .586 * 1.035 h, or .86 * 1.035 m at a small tree well.
  const half=size*.5;
  const trees=nearbyTrees(w,x+half,z+half,half+12,half+(layer===3?2:1),layer===3?.575:.69,true);
  if(layer===3){
    const species=new Map();
    // leafPockets seeds extend 2 m beyond a cell. Cover can only
    // be positive within sqrt(.33) times the tree's height.
    const close=[];
    for(const t of trees){
      if(t[3])continue;
      const reach=2+.575*t[2];
      if(t[0]+reach>=x&&t[0]-reach<=x+size&&t[1]+reach>=z&&t[1]-reach<=z+size)close.push(t)
    }
    leafPockets(w,x,z,size,q,close,(u,v,a,width,col,t)=>{
      // Small isolated tree wells on paved walks have no deep drifts.
      if(t?.crownScale)return;
      if(t&&!species.has(t))species.set(t,identity(t).species);
      ground.add(w,u,v,a,width,col,species.get(t),true)
    });
    return draw()
  }
  if(layer===1){
    pathLeaves(w,x,z,size,q,(u,v)=>{
      const color=shade(randColor(litter,r),.539+r()*.493);
      ground.add(w,u,v,r()*TAU,.059+r()*.102,color);
    });
    // Each path leaf consumes four draws from the cell seed. Gutter
    // leaves have their own generator and never advance this sequence.
    if(native)native.seed=seed+4*native.count*0x6d2b79f5;
    gutterDrifts(w,x,z,size,q,(u,v,a,width,c)=>ground.add(w,u,v,a,width,c));
    // A light scattering of curled leaves with heavier drifts under crowns.
    for(const t of trees){
      const [a,c,h,pine]=t;if(pine)continue;
      // The broad spatial grid extends well beyond a cell. Skip trees
      // whose entire wind-shifted scatter misses it. Those samples only
      // advance the tree's private seed, never the cell's random stream.
      const radius=t.crownScale ? .86 : Math.min(11,.586*h);
      const shift=h*.079,center=a-shift,reach=radius*1.035;
      if(center+reach<x||center-reach>x+size||c+reach<z||c-reach>z+size)continue;
      const species=identity(t).species;
      // A few leaves caught in each small well. Isolate their seed
      // so surrounding scatter and mature trees retain their colors.
      const n=t.crownScale?4:q===2?627:q===1?462:306;
      if(native){native.tree(a,c,radius,shift,t.id,species,n,!!t.crownScale);continue}
      const k=random(t.id*742+983),sample=t.crownScale?random(t.id*742+984):r;
      for(let i=0;i<n;i++){
        const angle=k()*TAU,l=radius*(.034+Math.pow(k(),.692));
        const u=a+Math.sin(angle)*l-shift,v=c+Math.cos(angle)*l;
        if(u<x||v<z||u>=x+size||v>=z+size||w.altitude(u,v)<.322)continue;
        ground.add(w,u,v,sample()*TAU,.076+sample()*.117,shade(randColor(litter,sample),.728+.59*sample()),species)
      }
    }
    if(!native)for(let j=0;j<98;j++){
      const u=x+r()*size,v=z+r()*size;
      if(w.altitude(u,v)<.31)continue;
      ground.add(w,u,v,r()*TAU,.072+r()*.094,randColor(litter,r))
    }
  }
  return draw()
}
export class Landscape{
  constructor(scene,w,light){
    this.scene=scene;this.w=w;this.light=light;
    this.grade=new LawnGround();
    this.view=new GroundView();
    this.drains=new WalkDrains(scene,w,light.solid);
    this.turf=meadowMaterial(light,this.grade);
    this.fall=fallMaterial(light,this.grade);
    this.cells=new Map();this.px=this.pz=Infinity
  }
  update(x,z,q=1,sync=false){
    // Keep the grass radius ahead of its fade even at riding speed,
    // without rebuilding the shrub and fallen-leaf cells any sooner.
    const dx=x-this.px,dz=z-this.pz,d=Math.hypot(dx,dz);
    const continuous=!sync&&q===this.q;
    const ahead=continuous?this.ahead:null;
    if(continuous&&d<.969){
      // Use a frame between refreshes for at most one upcoming patch.
      // Stop preparing cells if the player stops or turns away.
      if(ahead?.jobs.length&&d>ahead.progress){
        if(dx*ahead.dx+dz*ahead.dz<.8*d*ahead.step)this.ahead=null;
        else{
          ahead.progress=d;
          const [key,a,b,size,l]=ahead.jobs.shift();
          ahead.ready.set(key,square(this.w,this.light,a,b,size,l,q,this.turf,this.fall))
        }
      }
      return false
    }
    this.ahead=null;
    const all=!continuous||Math.hypot(x-this.plantX,z-this.plantZ)>=2.45;
    this.px=x;this.pz=z;this.q=q;
    this.grade.update(this.w,x,z);
    this.drains?.update(x,z,q);
    const jobs=[],seen=new Set();
    const layer=(size,radius,l,plan=null)=>{
      const queue=plan||jobs;
      const X=plan?x+dx:x,Z=plan?z+dz:z;
      for(let i=Math.floor((X-radius)/size);i<=Math.floor((X+radius)/size);i++){
        for(let j=Math.floor((Z-radius)/size);j<=Math.floor((Z+radius)/size);j++){
          const a=i*size,b=j*size;
          if(Math.hypot(X-clamp(X,a,a+size),Z-clamp(Z,b,b+size))>radius)continue;
          const key=q+'-'+l+'-'+i+'_'+j;
          if(!plan)seen.add(key);
          if(this.cells.has(key))continue;
          queue.push([key,a,b,size,l]);
          if(plan&&queue.length===maxAhead)return
        }
      }
    };
    const loose=q===0?19:31,grass=[8.6,10.,11.7][q];
    if(all){
      this.plantX=x;this.plantZ=z;
      layer(16,q===0?39:q===1?59:79,0);
      layer(16,loose,1);
      layer(8,12.24,3)
    }
    layer(4,grass,2);
    const turfPrefix=q+'-2-';
    for(const [key,m] of this.cells)if((all||key.startsWith(turfPrefix))&&!seen.has(key)){
      if(m)release(m);this.cells.delete(key)
    }
    let changed=false;
    for(const [key,a,b,size,l] of jobs){
      // The 16 m loose scatter always streams ahead of its four 8 m
      // pockets. Reserve even the leaves just outside each pocket.
      const parent=l===3?this.cells.get(q+'-1-'+Math.floor(a/16)+'_'+Math.floor(b/16)):null;
      const older=parent?.userData.patch.source;
      // Only use a prepared result when this exact key is requested.
      // Empty cells are valid hits. A miss always builds synchronously.
      const m=ahead?.ready.has(key)?ahead.ready.get(key):
        square(this.w,this.light,a,b,size,l,q,this.turf,this.fall,older);
      this.cells.set(key,m);
      if(m&&l){
        m.userData.patch=patchView(m,l,q);
        if(this.view)this.view.changed=true
      }
      if(m){this.scene.add(fixedLocal(m));if(!l)changed=true}
    }
    for(const m of this.cells.values())m?.userData.detail?.(x,z);
    // Forecast one normal step. Skip jumps, forced refreshes and quality changes.
    // Dense pockets depend on the neighbouring loose scatter and must
    // stay in the main pass. Unused patches never acquire GPU buffers.
    if(continuous&&d<1.4){
      const next=[];
      layer(4,grass,2,next);
      if(!all&&next.length<maxAhead&&Math.hypot(x+dx-this.plantX,z+dz-this.plantZ)>=2.45)
        layer(16,loose,1,next);
      if(next.length)this.ahead={dx,dz,step:d,progress:.03,jobs:next,ready:new Map()}
    }
    return changed
  }
}


