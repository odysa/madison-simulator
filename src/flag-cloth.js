// Unified GPU wind-wave cloth physics and subdivided cloth builders for all
// campus flags, pennants, banners, and overhead bunting across WebGL 2 & WebGPU.
import {rgb,shade} from './mesh.js';

export const US_FLAG_TILE=21;
export const LAMP_BANNER_TILE=20;
export const CLOTH_FLAG_TILE=-62;
export const CLOTH_HANGING_TILE=-62.25;

// Prevailing Madison lake breeze blows from 299° (WNW) toward ESE (+0.875, +0.485).
export const BREEZE_ANGLE=0.506;

// Registry of outdoor campus flag installations covered by the unified cloth shader.
export const CAMPUS_FLAGS=[
  {id:'bascom-us-flag',location:'Bascom Hall roof',tile:US_FLAG_TILE,kind:'pole-flag'},
  {id:'capitol-us-flag',location:'Wisconsin State Capitol pediment (upper)',tile:US_FLAG_TILE,kind:'pole-flag'},
  {id:'capitol-wi-flag',location:'Wisconsin State Capitol pediment (lower)',tile:CLOTH_FLAG_TILE,kind:'pole-flag'},
  {id:'street-flagpoles',location:'Campus street flagpoles (8 OSM locations)',tile:US_FLAG_TILE,kind:'pole-flag'},
  {id:'street-lamp-banners',location:'Campus street-lamp UW banners',tile:LAMP_BANNER_TILE,kind:'clamped-banner'},
  {id:'union-pennants',location:'Memorial Union Langdon St angled pennants (4)',tile:CLOTH_HANGING_TILE,kind:'angled-pennant'},
  {id:'union-terrace-banners',location:'Memorial Union upper Terrace sunburst banners (4)',tile:CLOTH_HANGING_TILE,kind:'hanging-banner'},
  {id:'kohl-banners',location:'Kohl Center plaza UW banners (12)',tile:CLOTH_HANGING_TILE,kind:'hanging-banner'},
  {id:'hilldale-mcdonalds-flag',location:'Hilldale McDonald\'s flagpole',tile:US_FLAG_TILE,kind:'pole-flag'},
  {id:'winter-carnival-bunting',location:'Winter Carnival Lake Mendota bunting',tile:CLOTH_HANGING_TILE,kind:'bunting'},
];

// Shared GLSL vertex cloth deformer (WebGL 2: light.js objVert, facadeMaterial,
// distantFacade, life-enamel.js). Matches flagClothWGSL and evaluateFlagCloth.
export const flagClothGLSL=`
void flagClothDeform(inout vec3 p,inout vec3 n,float tile,vec2 uv,float t,vec3 wind){
  bool isFree=abs(tile-21.)<.2||abs(tile+62.125)<.35;
  bool isBanner=abs(tile-20.)<.2;
  if(!isFree&&!isBanner)return;
  float u=clamp(uv.x,0.,1.),v=clamp(uv.y,0.,1.);
  float wSpeed=clamp(wind.z,0.,1.65);
  float seed=dot(p.xz,vec2(.071,.053))+p.y*.13;
  float gust=.78+.28*sin(t*.73+seed*1.9)+.14*sin(t*1.61-seed*1.1);
  float amp=gust*wSpeed;
  vec3 up=vec3(0.,1.,0.);
  vec3 nUnit=length(n)>1e-5?normalize(n):vec3(0.,0.,1.);
  vec3 tangent=cross(up,nUnit);
  tangent=length(tangent)>1e-4?normalize(tangent):vec3(1.,0.,0.);
  vec3 bitan=normalize(cross(nUnit,tangent));
  if(isBanner){
    float env=sin(3.14159265*v)*sin(3.14159265*u);
    float phA=u*5.4-t*4.4+seed;
    float phB=v*7.8-t*6.8+seed*1.4;
    float core=.038*sin(phA)+.016*sin(phB);
    float w=env*amp*core;
    float dEnvDu=3.14159265*cos(3.14159265*u)*sin(3.14159265*v);
    float dEnvDv=3.14159265*cos(3.14159265*v)*sin(3.14159265*u);
    float dwDu=amp*(dEnvDu*core+env*.038*5.4*cos(phA));
    float dwDv=amp*(dEnvDv*core+env*.016*7.8*cos(phB));
    p+=nUnit*w;
    n=normalize(nUnit-tangent*(dwDu/.85)-bitan*(dwDv/1.66));
    return;
  }
  bool hanging=tile<-62.1;
  float env=pow(u,1.35);
  float dEnv=1.35*pow(max(u,.0001),.35);
  float scale=hanging?.56:1.;
  float ph1=u*7.2-t*5.2+v*1.15+seed;
  float ph2=u*13.8-t*8.6-v*1.95+seed*1.7;
  float ph3=u*21.5-t*13.4+v*3.1+seed*2.3;
  float w1=.21*sin(ph1);
  float w2=.078*sin(ph2);
  float w3=.028*u*sin(ph3);
  float yaw=.11*sin(t*1.35+seed*.8);
  float wave=w1+w2+w3+yaw;
  float dispN=env*amp*scale*wave;
  float dWaveDu=.21*7.2*cos(ph1)+.078*13.8*cos(ph2)+.028*(sin(ph3)+u*21.5*cos(ph3));
  float dWaveDv=.21*1.15*cos(ph1)-.078*1.95*cos(ph2)+.028*u*3.1*cos(ph3);
  float dDispDu=amp*scale*(dEnv*wave+env*dWaveDu);
  float dDispDv=env*amp*scale*dWaveDv;
  if(hanging){
    float lift=.032*env*amp*amp*(.5+.5*cos(ph1*2.));
    p+=nUnit*dispN+up*lift;
    n=normalize(nUnit+bitan*(dDispDu/1.65)-tangent*(dDispDv/1.05));
  }else{
    float droop=-.15*u*u*(1.15-.35*clamp(amp,0.,1.5));
    float billowY=env*amp*(.088*sin(ph1+1.1)+.036*sin(ph2-.7));
    float pull=-.065*env*amp*amp*(.5+.5*cos(ph1*2.));
    p+=nUnit*dispN+up*(droop+billowY)+tangent*pull;
    n=normalize(nUnit-tangent*(dDispDu/1.75)-bitan*(dDispDv/1.15));
  }
}
`;

// Exact WGSL mirror of flagClothGLSL for native WebGPU (native-surface.js / native-shader.js).
export const flagClothWGSL=`
fn flagClothPoint(source:vec3f,normal:vec3f,tile:f32,uv:vec2f,t:f32,wind:vec3f)->Arm{
  let isFree=abs(tile-21.)<.2||abs(tile+62.125)<.35;
  let isBanner=abs(tile-20.)<.2;
  if(!isFree&&!isBanner){return Arm(source,normal);}
  let u=clamp(uv.x,0.,1.);
  let v=clamp(uv.y,0.,1.);
  let wSpeed=clamp(wind.z,0.,1.65);
  let seed=dot(source.xz,vec2f(.071,.053))+source.y*.13;
  let gust=.78+.28*sin(t*.73+seed*1.9)+.14*sin(t*1.61-seed*1.1);
  let amp=gust*wSpeed;
  let up=vec3f(0.,1.,0.);
  let nUnit=select(vec3f(0.,0.,1.),normalize(normal),length(normal)>1e-5);
  let rawT=cross(up,nUnit);
  let tangent=select(vec3f(1.,0.,0.),normalize(rawT),length(rawT)>1e-4);
  let bitan=normalize(cross(nUnit,tangent));
  if(isBanner){
    let env=sin(3.14159265*v)*sin(3.14159265*u);
    let phA=u*5.4-t*4.4+seed;
    let phB=v*7.8-t*6.8+seed*1.4;
    let core=.038*sin(phA)+.016*sin(phB);
    let w=env*amp*core;
    let dEnvDu=3.14159265*cos(3.14159265*u)*sin(3.14159265*v);
    let dEnvDv=3.14159265*cos(3.14159265*v)*sin(3.14159265*u);
    let dwDu=amp*(dEnvDu*core+env*.038*5.4*cos(phA));
    let dwDv=amp*(dEnvDv*core+env*.016*7.8*cos(phB));
    return Arm(source+nUnit*w,normalize(nUnit-tangent*(dwDu/.85)-bitan*(dwDv/1.66)));
  }
  let hanging=tile< -62.1;
  let env=pow(u,1.35);
  let dEnv=1.35*pow(max(u,.0001),.35);
  let scale=select(1.,.56,hanging);
  let ph1=u*7.2-t*5.2+v*1.15+seed;
  let ph2=u*13.8-t*8.6-v*1.95+seed*1.7;
  let ph3=u*21.5-t*13.4+v*3.1+seed*2.3;
  let w1=.21*sin(ph1);
  let w2=.078*sin(ph2);
  let w3=.028*u*sin(ph3);
  let yaw=.11*sin(t*1.35+seed*.8);
  let wave=w1+w2+w3+yaw;
  let dispN=env*amp*scale*wave;
  let dWaveDu=.21*7.2*cos(ph1)+.078*13.8*cos(ph2)+.028*(sin(ph3)+u*21.5*cos(ph3));
  let dWaveDv=.21*1.15*cos(ph1)-.078*1.95*cos(ph2)+.028*u*3.1*cos(ph3);
  let dDispDu=amp*scale*(dEnv*wave+env*dWaveDu);
  let dDispDv=env*amp*scale*dWaveDv;
  if(hanging){
    let lift=.032*env*amp*amp*(.5+.5*cos(ph1*2.));
    return Arm(source+nUnit*dispN+up*lift,normalize(nUnit+bitan*(dDispDu/1.65)-tangent*(dDispDv/1.05)));
  }
  let droop= -.15*u*u*(1.15-.35*clamp(amp,0.,1.5));
  let billowY=env*amp*(.088*sin(ph1+1.1)+.036*sin(ph2-.7));
  let pull= -.065*env*amp*amp*(.5+.5*cos(ph1*2.));
  return Arm(source+nUnit*dispN+up*(droop+billowY)+tangent*pull,
    normalize(nUnit-tangent*(dDispDu/1.75)-bitan*(dDispDv/1.15)));
}
`;

// Pure-JS mirror of flagClothGLSL / flagClothWGSL for deterministic testing.
export function evaluateFlagCloth(p,n,tile,uv,t,wind=[0.875,0.485,1.0]){
  const isFree=Math.abs(tile-21)<.2||Math.abs(tile+62.125)<.35;
  const isBanner=Math.abs(tile-20)<.2;
  if(!isFree&&!isBanner)return {p:[...p],n:[...n]};
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const u=clamp(uv[0],0,1),v=clamp(uv[1],0,1);
  const wSpeed=clamp(wind[2]??0,0,1.65);
  const seed=p[0]*.071+p[2]*.053+p[1]*.13;
  const gust=.78+.28*Math.sin(t*.73+seed*1.9)+.14*Math.sin(t*1.61-seed*1.1);
  const amp=gust*wSpeed;
  const norm=a=>{const l=Math.hypot(a[0],a[1],a[2]);return l>1e-5?[a[0]/l,a[1]/l,a[2]/l]:[0,0,1]};
  const cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const up=[0,1,0],nUnit=norm(n);
  const rawT=cr(up,nUnit);
  const tangent=Math.hypot(...rawT)>1e-4?norm(rawT):[1,0,0];
  const bitan=norm(cr(nUnit,tangent));
  if(isBanner){
    const env=Math.sin(Math.PI*v)*Math.sin(Math.PI*u);
    const phA=u*5.4-t*4.4+seed,phB=v*7.8-t*6.8+seed*1.4;
    const core=.038*Math.sin(phA)+.016*Math.sin(phB);
    const w=env*amp*core;
    const dEnvDu=Math.PI*Math.cos(Math.PI*u)*Math.sin(Math.PI*v);
    const dEnvDv=Math.PI*Math.cos(Math.PI*v)*Math.sin(Math.PI*u);
    const dwDu=amp*(dEnvDu*core+env*.038*5.4*Math.cos(phA));
    const dwDv=amp*(dEnvDv*core+env*.016*7.8*Math.cos(phB));
    return {
      p:[p[0]+nUnit[0]*w,p[1]+nUnit[1]*w,p[2]+nUnit[2]*w],
      n:norm([nUnit[0]-tangent[0]*(dwDu/.85)-bitan[0]*(dwDv/1.66),
        nUnit[1]-tangent[1]*(dwDu/.85)-bitan[1]*(dwDv/1.66),
        nUnit[2]-tangent[2]*(dwDu/.85)-bitan[2]*(dwDv/1.66)])
    };
  }
  const hanging=tile<-62.1;
  const env=Math.pow(u,1.35);
  const dEnv=1.35*Math.pow(Math.max(u,.0001),.35);
  const scale=hanging?.56:1;
  const ph1=u*7.2-t*5.2+v*1.15+seed;
  const ph2=u*13.8-t*8.6-v*1.95+seed*1.7;
  const ph3=u*21.5-t*13.4+v*3.1+seed*2.3;
  const w1=.21*Math.sin(ph1),w2=.078*Math.sin(ph2),w3=.028*u*Math.sin(ph3);
  const yaw=.11*Math.sin(t*1.35+seed*.8);
  const wave=w1+w2+w3+yaw;
  const dispN=env*amp*scale*wave;
  const dWaveDu=.21*7.2*Math.cos(ph1)+.078*13.8*Math.cos(ph2)+.028*(Math.sin(ph3)+u*21.5*Math.cos(ph3));
  const dWaveDv=.21*1.15*Math.cos(ph1)-.078*1.95*Math.cos(ph2)+.028*u*3.1*Math.cos(ph3);
  const dDispDu=amp*scale*(dEnv*wave+env*dWaveDu);
  const dDispDv=env*amp*scale*dWaveDv;
  if(hanging){
    const lift=.032*env*amp*amp*(.5+.5*Math.cos(ph1*2));
    return {
      p:[p[0]+nUnit[0]*dispN,p[1]+nUnit[1]*dispN+lift,p[2]+nUnit[2]*dispN],
      n:norm([nUnit[0]+bitan[0]*(dDispDu/1.65)-tangent[0]*(dDispDv/1.05),
        nUnit[1]+bitan[1]*(dDispDu/1.65)-tangent[1]*(dDispDv/1.05),
        nUnit[2]+bitan[2]*(dDispDu/1.65)-tangent[2]*(dDispDv/1.05)])
    };
  }
  const droop=-.15*u*u*(1.15-.35*clamp(amp,0,1.5));
  const billowY=env*amp*(.088*Math.sin(ph1+1.1)+.036*Math.sin(ph2-.7));
  const pull=-.065*env*amp*amp*(.5+.5*Math.cos(ph1*2));
  return {
    p:[p[0]+nUnit[0]*dispN+tangent[0]*pull,p[1]+nUnit[1]*dispN+droop+billowY+tangent[1]*pull,p[2]+nUnit[2]*dispN+tangent[2]*pull],
    n:norm([nUnit[0]-tangent[0]*(dDispDu/1.75)-bitan[0]*(dDispDv/1.15),
      nUnit[1]-tangent[1]*(dDispDu/1.75)-bitan[1]*(dDispDv/1.15),
      nUnit[2]-tangent[2]*(dDispDu/1.75)-bitan[2]*(dDispDv/1.15)])
  };
}

// Subdivided shared-vertex horizontal cloth flag pinned strictly at hoist (u=0).
// Supports arbitrary local fly direction flyDir=[fx,fz] so cross(up,n)===+u.
export function flagSheet(m,{
  x=0,y=0,z=0,width=3.0,height=1.6,poleR=0.05,
  flyDir=[1,0],cols=18,rows=8,tile=US_FLAG_TILE,color=0xffffff
}){
  const len=Math.hypot(flyDir[0],flyDir[1])||1;
  const fx=flyDir[0]/len,fz=flyDir[1]/len;
  // T=(fx,0,fz), B=(0,1,0) => N=cross(T,B)=(-fz,0,fx), so cross(B,N)=T (+u).
  const n=[-fz,0,fx];
  const colorFn=typeof color==='function'?color:null;
  const fixedCol=colorFn?null:rgb(color);
  const start=m.tile.length;
  for(let j=0;j<=rows;j++){
    const v=j/rows;
    const py=y-height*(1-v);
    for(let i=0;i<=cols;i++){
      const u=i/cols;
      const dist=poleR+u*width;
      const col=colorFn?rgb(colorFn(u,v)):fixedCol;
      m.v([x+fx*dist,py,z+fz*dist],n,col,u,v,tile);
      if(i&&j){
        const k=start+j*(cols+1)+i,below=k-(cols+1);
        m.idx.push(below-1,below,k,below-1,k,k-1)
      }
    }
  }
}

// Wisconsin State Capitol State Street pediment flags:
// Upper US Flag (tile 21, 50 stars & 13 stripes) + lower Wisconsin State Flag
// (royal blue with centered golden/cream coat-of-arms emblem).
export function capitolFlags(m,lod=0){
  const cols=lod===0?18:10,rows=lod===0?8:4;
  // Upper: United States flag pinned cleanly to the flagstaff at z=66.
  flagSheet(m,{
    x:0,y:36.9,z:66,width:2.94,height:1.51,poleR:0.045,
    flyDir:[-1,0],cols,rows,tile:US_FLAG_TILE,color:0xffffff
  });
  // Lower: Wisconsin State Flag (royal blue field with subtle centered gold/cream seal).
  const wiBlue=0x294476,wiGold=0xd9b85c,wiCream=0xede7d3;
  flagSheet(m,{
    x:0,y:34.65,z:66,width:2.76,height:1.48,poleR:0.048,
    flyDir:[-1,0],cols,rows,tile:CLOTH_FLAG_TILE,
    color:(u,v)=>{
      const du=(u-.5)/.16,dv=(v-.5)/.24,r2=du*du+dv*dv;
      if(r2<.42)return wiGold;
      if(r2<.95)return wiCream;
      // Top & bottom subtle white lettering band suggestion ("WISCONSIN" / "1848")
      if(Math.abs(u-.5)<.22&&(Math.abs(v-.82)<.06||Math.abs(v-.18)<.06))return wiCream;
      return wiBlue
    }
  });
}

// Subdivided angled cloth pennant pinned along a spar (Memorial Union entrance).
// u=0 along the spar from s0..s1, u=1 at the free hanging lower fly edge.
export function angledPennant(m,{x,y,z,spanY=.774,spanZ=1.726,s0=.271,s1=.98,dropY=1.889,dropZ=.107,color,cols=8,rows=5}){
  const baseCol=rgb(color);
  const start=m.tile.length;
  // Plane spans local +Z (along spar) and -Y (hanging down), outward normal is +X.
  const n=[1,0,0];
  for(let j=0;j<=rows;j++){
    const v=j/rows,s=s0+(s1-s0)*v;
    const tone=.86+.14*Math.cos(v*5.2);
    const col=[baseCol[0]*tone,baseCol[1]*tone,baseCol[2]*tone];
    for(let i=0;i<=cols;i++){
      const u=i/cols;
      const py=y+spanY*s-u*dropY-.035;
      const pz=z+spanZ*s-u*dropZ;
      m.v([x,py,pz],n,col,u,v,CLOTH_HANGING_TILE);
      if(i&&j){
        const k=start+j*(cols+1)+i,below=k-(cols+1);
        m.idx.push(below-1,below,k,below-1,k,k-1)
      }
    }
  }
}

// Subdivided top-pinned vertical cloth banner (u=0 at top crossbar, u=1 at bottom hem).
export function hangingBanner(m,{cx,topY,height,z=0,width,cols=4,rows=8,normalZ=1,color}){
  const n=[0,0,normalZ];
  const colorFn=typeof color==='function'?color:null;
  const fixedCol=colorFn?null:rgb(color);
  const start=m.tile.length;
  for(let j=0;j<=rows;j++){
    const u=j/rows;
    const py=topY-u*height;
    for(let i=0;i<=cols;i++){
      const v=i/cols;
      const px=cx+(v-.5)*width;
      const col=colorFn?rgb(colorFn(v,u)):fixedCol;
      m.v([px,py,z],n,col,u,v,CLOTH_HANGING_TILE);
      if(i&&j){
        const k=start+j*(cols+1)+i,below=k-(cols+1);
        if(normalZ>=0)m.idx.push(below-1,k,below,below-1,k-1,k);
        else m.idx.push(below-1,below,k,below-1,k,k-1)
      }
    }
  }
}

// Subdivided overhead bunting pennant pinned along rope edge a->b (u=0) to free tip (u=1).
export function buntingPennant(m,a,b,tip,color,cols=2,rows=4){
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)||1;
  // Horizontal normal perpendicular to the overhead bunting line.
  const n=[dz/len,0,-dx/len];
  const baseCol=rgb(color);
  const start=m.tile.length;
  for(let j=0;j<=rows;j++){
    const u=j/rows;
    const tone=1-.08*u;
    const col=[baseCol[0]*tone,baseCol[1]*tone,baseCol[2]*tone];
    for(let i=0;i<=cols;i++){
      const v=i/cols;
      const rx=a[0]+(b[0]-a[0])*v,ry=a[1]+(b[1]-a[1])*v,rz=a[2]+(b[2]-a[2])*v;
      const px=rx+(tip[0]-rx)*u,py=ry+(tip[1]-ry)*u,pz=rz+(tip[2]-rz)*u;
      m.v([px,py,pz],n,col,u,v,CLOTH_HANGING_TILE);
      if(i&&j){
        const k=start+j*(cols+1)+i,below=k-(cols+1);
        m.idx.push(below-1,below,k,below-1,k,k-1)
      }
    }
  }
}
