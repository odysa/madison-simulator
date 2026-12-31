import * as T from 'three';
import {Batch,shade,unit,release} from './mesh.js';
import {random,bbox,contains,inPolygon,clamp,TAU} from './geo.js';
import {isShore} from './waterfront.js';
import {meadow,meadowMaterial} from './meadow.js';
import {groundcover} from './near-groundcover.js';
import {colorGrass} from './grass-field.js';
import {LawnGround} from './lawn-ground.js';
import {GroundView,patchView} from './ground-view.js';
import {riverbank,pathLeaves} from './understory.js';
import {bough} from './botany.js';
import {Litter,fallMaterial,leafPockets} from './leaf-fall.js';
import {identity} from './foliage.js';
import {WalkDrains,gutterDrifts} from './walk-drain.js';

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
  const y=w.altitude(x,z);
  const c=kind===41?randColor([0xb8c3b0,0xd3d39f,0xebab74,0xabbbb3],r):0xe1e6d0;
  plant(b,x,y,z,h,h*(kind===41?1.39:1.025),kind,c,r,kind===41?4:3)
}
function square(w,light,x,z,size,layer,q,turf,fall,parent){
  const seed=6719*x+15373*z;
  const r=random(seed+layer*772);
  if(layer===2)return colorGrass(meadow(w,turf,x,z,size,q,r));
  const ground=layer===0?null:new Litter(x,z,size,parent),bush=new Batch();
  const covers=w.areasGrid.get(x,z).filter(a=>a[0]===5||a[0]===6);
  const trees=[...w.treesGrid.near(x+size*.5,z+size*.5,size*.5+12)];
  if(layer===3){
    const species=new Map();
    leafPockets(w,x,z,size,q,trees,(u,v,a,width,col,t)=>{
      if(t&&!species.has(t))species.set(t,identity(t).species);
      ground.add(w,u,v,a,width,col,species.get(t),true)
    });
    return ground.draw(fall,x,z,size,q)
  }
  if(layer===0){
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
    // The paths wind between open stretches and patches of woodland.
    for(let i=0;i<(w.texturedShore?14:45);i++){
      const u=x+size*r(),v=z+size*r(),y=w.altitude(u,v);
      const shore=u< -35&&v<36&&y<2.36;
      const outdoors=covers.some(([type,p])=>type===6&&inPolygon(p,u,v));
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
  }else if(layer===1){
    pathLeaves(w,x,z,size,q,(u,v)=>{
      const color=shade(randColor(litter,r),.539+r()*.493);
      ground.add(w,u,v,r()*TAU,.059+r()*.102,color);
    });
    gutterDrifts(w,x,z,size,q,(u,v,a,width,c)=>ground.add(w,u,v,a,width,c));
    // A light scattering of curled leaves with heavier drifts under crowns.
    for(const t of trees){
      const [a,c,h,pine]=t;if(pine)continue;
      const k=random(t.id*742+983),radius=Math.min(11,.586*h),species=identity(t).species;
      const n=q===2?627:q===1?462:306;
      for(let i=0;i<n;i++){
        const angle=k()*TAU,l=radius*(.034+Math.pow(k(),.692));
        const u=a+Math.sin(angle)*l-h*.079,v=c+Math.cos(angle)*l;
        if(u<x||v<z||u>=x+size||v>=z+size||w.altitude(u,v)<.322)continue;
        ground.add(w,u,v,r()*TAU,.076+r()*.117,shade(randColor(litter,r),.728+.59*r()),species)
      }
    }
    for(let j=0;j<98;j++){
      const u=x+r()*size,v=z+r()*size;
      if(w.altitude(u,v)<.31)continue;
      ground.add(w,u,v,r()*TAU,.072+r()*.094,randColor(litter,r))
    }
  }
  const g=new T.Group();
  if(bush.idx.length){
    const m=bush.mesh(light.plants,true);
    m.userData.depth=light.plantDepth;g.add(m)
  }
  if(bush.roots)groundcover(g,bush.roots,w,x,z,size,turf,seed);
  if(ground?.count)return ground.draw(fall,x,z,size,q);
  if(!g.children.length)return null;
  return g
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
    if(!sync&&q===this.q&&Math.hypot(x-this.px,z-this.pz)<.969)return false;
    const all=sync||q!==this.q||Math.hypot(x-this.plantX,z-this.plantZ)>=2.45;
    this.px=x;this.pz=z;this.q=q;
    this.grade.update(this.w,x,z);
    this.drains?.update(x,z,q);
    const jobs=[],seen=new Set();
    const layer=(size,radius,l)=>{
      for(let i=Math.floor((x-radius)/size);i<=Math.floor((x+radius)/size);i++){
        for(let j=Math.floor((z-radius)/size);j<=Math.floor((z+radius)/size);j++){
          const a=i*size,b=j*size,key=q+'-'+l+'-'+i+'_'+j;
          if(Math.hypot(x-clamp(x,a,a+size),z-clamp(z,b,b+size))>radius)continue;
          seen.add(key);
          if(!this.cells.has(key))jobs.push([key,a,b,size,l]);
        }
      }
    };
    if(all){
      this.plantX=x;this.plantZ=z;
      layer(16,q===0?39:q===1?59:79,0);
      layer(16,q===0?19:31,1);
      layer(8,12.24,3)
    }
    layer(4,[8.6,10.,11.7][q],2);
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
      const m=square(this.w,this.light,a,b,size,l,q,this.turf,this.fall,older);
      this.cells.set(key,m);
      if(m&&l){
        m.userData.patch=patchView(m,l,q);
        if(this.view)this.view.changed=true
      }
      if(m){this.scene.add(m);if(!l)changed=true}
    }
    for(const m of this.cells.values())m?.userData.detail?.(x,z);
    return changed
  }
}


