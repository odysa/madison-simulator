import {nearbyTrees} from './tree-index.js';
import {ecbId,skywalkId,bridgeFloor,bridgeTop} from './ecb-site.js';
import {ecbShadow} from './ecb-roof.js';
import {warfId,warfShadow} from './warf-site.js';
import * as T from 'three';
import {loftsId} from './art-lofts-site.js';
import {loftsShadow} from './art-lofts-roof.js';
import {hamelShadow} from './hamel-roof.js';
import {roofVolumes} from './library-roof.js';
import {rennebohmId,rennebohmShadow} from './rennebohm-site.js';
import {hslcId,hslcShadow} from './hslc-site.js';
import {followSun} from './light-grid.js';
import {staticBatch} from './panel-batch.js';
import {nativeKernels} from './walk-bridge.js';
import {angle,origin,floor} from './redgym-plan.js';
import {nielsenId,nielsenShadow} from './district-nielsen-site.js';
import {luckysId,luckysShadow} from './street-luckys-site.js';

function volume(m,rings,base,top,parapet=top){
  m.flat(rings,top,0xffffff);
  for(const p of rings){
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const a=p[i],c=p[i+1],d=p[j],e=p[j+1];
      const bottom=typeof base==='function'?base(a,c,d,e):base;
      m.quad([a,bottom,c],[d,bottom,e],[d,parapet,e],[a,parapet,c])
    }
  }
}

// A full-height extrusion through a setback shadows the wall behind it.
// Use simple masses in the same local frames as the detailed facades. All
// heights are relative to the building datum. No render LOD is needed.
function block(m,x,w,back,front,bottom,top){
  m.box(x,(bottom+top)*.5,(back+front)*.5,w,top-bottom,front-back,0xffffff,0,0,true)
}
function ridge(m,back,front,r,eave,peak,hip=0){
  const a=[-r,eave,front],b=[r,eave,front],c=[r,eave,back],d=[-r,eave,back];
  if(!hip){
    const l=[0,peak,front],h=[0,peak,back];
    m.quad(a,d,h,l);m.quad(b,c,h,l);
    m.tri(a,b,l,0xffffff);m.tri(c,d,h,0xffffff)
  }else{
    const z=(back+front)*.5,l=[-r+hip,peak,z],h=[r-hip,peak,z];
    m.quad(a,b,h,l);m.quad(c,d,l,h);
    m.tri(a,d,l,0xffffff);m.tri(b,c,h,0xffffff)
  }
}

function bascom(m,b,w){
  // The measured west wings and the courtyard still follow the survey.
  // Remove the three entrance projections from the full-height wall.
  const [outline,...courts]=b[6],shell=[];
  const x=-317.33,z=184.48,a=-1.423,c=Math.cos(a),s=Math.sin(a);
  for(let i=0;i<outline.length;i+=2){
    const X=outline[i]-x,Z=outline[i+1]-z,u=Math.abs(c*X+s*Z),v=c*Z-s*X;
    if((u<8&&v>-2)||(u>18&&u<26&&v>-10.8))continue;
    shell.push(outline[i],outline[i+1])
  }
  // The west side descends almost 4 m. Follow the same three-point
  // terrain sample per edge as architecture.js so light stays outside.
  const base=(x,z,u,v)=>Math.min(w.altitude(x,z),w.altitude(u,v),
    w.altitude((x+u)*.5,(z+v)*.5),b[3]-.75)-.91;
  volume(m,[shell,...courts],base,b[3]+16.3,b[3]+16.53);
  m.at(x,b[3],z,a);
  // Shallow side porches and the open central colonnade in landmark-bascom.
  block(m,0,13.94,-8.16,.152,.6,6.76);
  block(m,0,13.94,.152,.841,.6,2.472);
  m.panel(0,7.396,-.058,13.181,1.262,0xffffff);
  for(const sign of [-1,1]){
    const north=sign>0,porch=north?21.742:-21.452;
    block(m,porch,3.14,-11.12,-9.16,2.34,6.13);
    // The balustrades and coping rise about a metre above the eave.
    m.panel(porch,17.074,-11.102,17.09,1.088,0xffffff);
    m.panel(north?36.901:-36.633,17.074,north?-6.044:-6.27,12.956,1.088,0xffffff);
    for(const u of [1.72,5.177,6.659])m.cyl(sign*u,10.56,-.137,.399,7.91,0xffffff,7,.364,0,false);
    for(const v of [-3.356,-6.595])m.cyl(sign*6.659,10.56,v,.399,7.91,0xffffff,7,.364,0,false)
  }
  block(m,0,14.76,-8.15,.625,14.31,15.6);
  ridge(m,-8.535,1.092,7.853,15.6,19.074);
  block(m,0,26.21,-27.96,-7.92,16.26,19.39);
  ridge(m,-28.517,-7.461,13.46,19.39,23.643,9.446);
  // Rear rooftop pavilion and its hip.
  block(m,0,10.77,-65.86,-56.32,16.215,18.71);
  ridge(m,-65.995,-56.185,5.53,18.71,20.42,3.39);
  m.at()
}

function redGym(m){
  m.at(origin.x,floor,origin.z,angle);
  // The Langdon headhouse ends a full 6.44 m ahead of the drill hall.
  // The two shed roofs stop below the long clerestory (armory-hall).
  const back=-58.316,front=-6.63;
  block(m,0,25.324,front,-.189,-1.394,12.61);
  block(m,0,29.78,back,front,-1.37,15.42);
  block(m,0,19.61,back,front,15.42,21.27);
  ridge(m,back,front,10.046,21.27,27.9);
  // Shoulder and parapet above the roof slope at both ends.
  for(const z of [front,back]){
    m.panel(0,22.854,z,19.254,3.17,0xffffff);
    m.tri([-6.44,24.439,z],[6.44,24.439,z],[0,28.49,z],0xffffff)
  }
  block(m,-18.514,7.36,-41.454,-27.682,-1.37,11.94);
  // One tapered drum per tower up to the projecting crown in armory-towers.
  const tower=(x,z,base,top,r,rim,sides)=>
    m.tube([x,base,z],[x,top,z],r,r+rim,0xffffff,sides,0,1,true);
  for(const s of [-1,1]){
    const a=15.259*s,b=9.822*s;
    m.quad([a,15.424,back],[a,15.424,front],[b,19.007,front],[b,19.007,back]);
    for(const z of [back,front])m.tri([a,15.424,z],[b,15.424,z],[b,19.007,z],0xffffff);
    tower(12.561*s,-4.528,-1.379,20.167,4.272,.279,16);
    tower(13.666*s,-56.732,-1.379,20.088,3.088,.391,14);
    tower(-21.413,-34.56+s*5.978,-1.379,14.086,1.978,.225,10);
    tower(8.862*s,-6.599,12.17,26.985,1.084,.216,8);
    tower(8.834*s,-58.13,-1.215,26.985,1.045,.216,8)
  }
  tower(0,-6.599,21.961,30.656,1.129,.216,8);
  tower(0,-58.251,21.961,30.773,1.129,.216,8);
  m.at()
}

// Far cascade. Use the footprints, measured heights and canopy silhouettes
// outside the detailed shadow frustum, cached until the next 40 m cell.
// This pass is independent of which high-detail city chunks have streamed in.
export class DistantShadow{
  constructor(world,uniforms){
    this.world=world;this.scene=new T.Scene();
    this.camera=new T.OrthographicCamera(-195,195,195,-195,1,701);
    this.hard=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
    this.leaves=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false,alphaTest:.316});
    this.u=uniforms;
    uniforms.outsideVP={value:new T.Matrix4()};
    uniforms.outsideMap={value:null};
    uniforms.farPixel={value:1}
  }
  setQuality(q){
    const size=[1024,1536,2048][q];
    const depth=new T.DepthTexture(size,size,T.UnsignedIntType);
    depth.magFilter=depth.minFilter=T.LinearFilter;depth.compareFunction=T.LessEqualCompare;
    this.target?.dispose();
    this.target=new T.WebGLRenderTarget(size,size,{depthTexture:depth,format:T.RedFormat});
    this.u.outsideMap.value=depth;this.u.farPixel.value=1/size;
    this.cell=null;
  }
  rebuild(x,z,sun,treetops,wasm=nativeKernels('shadows')){
    const w=this.world;
    for(const m of this.scene.children)m.geometry.dispose();
    this.scene.clear();
    if(!w)return;
    const blocks=staticBatch(wasm),wood=staticBatch(wasm);
    const radius=297;
    for(const b of w.buildingsGrid.near(x,z,radius)){
      if(Math.hypot(b.x-x,b.z-z)>radius+b.r)continue;
      if(b[0]===-17672451)bascom(blocks,b,w);
      else if(b[0]===nielsenId&&b[6][0].length===32)nielsenShadow(blocks,b,volume);
      else if(b[0]===rennebohmId&&b[6][0].length===58)rennebohmShadow(blocks,b,volume);
      else if(b[0]===hslcId&&b[6][0].length===86)hslcShadow(blocks,b,volume);
      else if(b[0]===luckysId&&b[6][0].length===80)luckysShadow(blocks,b,volume);
      else if(b[0]===37804098)redGym(blocks);
      else if(b[0]===loftsId&&b[6][0].length===26)loftsShadow(blocks,b);
      else if(b[0]===ecbId&&b[6][0].length===40)ecbShadow(blocks,b,volume);
      else if(b[0]===warfId&&b[6][0].length===36)warfShadow(blocks,b,volume);
      else if(b[0]===skywalkId&&b[6][0].length===8)volume(blocks,b[6],bridgeFloor,bridgeTop);
      else if(b[0]===484383229&&b[6][0].length===52)hamelShadow(blocks);
      else roofVolumes(b,(rings,lo,hi)=>volume(blocks,rings,lo,hi))
    }
    const az=Math.atan2(-sun.x,sun.z);
    for(const [u,v,h,pine] of nearbyTrees(w,x,z,radius,radius,0)){
      if(Math.hypot(u-x,v-z)>radius||h<2)continue;
      const y=w.altitude(u,v)-.31;
      const width=h*(pine?.297:.421);
      const dx=Math.cos(az)*width,dz=Math.sin(az)*width;
      const tile=pine?3:Math.abs(Math.round(u*39+v*81))%3;
      wood.quad([u-dx,y,v-dz],[u+dx,y,v+dz],[u+dx,y+h,v+dz],[u-dx,y+h,v-dz],
        0xffffff,0,.491,.491,.005+(tile%2)*.5,.005+(tile<2?.5:0))
    }
    this.leaves.map=treetops;
    if(blocks.idx.length)this.scene.add((blocks.finish?.()??blocks).mesh(this.hard,false));
    if(wood.idx.length&&treetops)this.scene.add((wood.finish?.()??wood).mesh(this.leaves,false))
  }
  update(r,pos,sun,treetops){
    const x=Math.round(pos.x/40)*40,z=Math.round(pos.z/40)*40,key=x+'_'+z;
    if(this.cell===key)return;
    this.rebuild(x,z,sun,treetops);
    this.cell=key;
    const camera=this.camera;
    const y=Math.round(pos.y);
    followSun(camera,this.target,sun,x,y,z,350);
    this.u.outsideVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    r.setRenderTarget(this.target);
    r.render(this.scene,camera)
  }
}

