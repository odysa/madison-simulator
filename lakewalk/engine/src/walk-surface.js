import * as T from 'three';
import {clamp,TAU} from './geo.js';

// A local field is enough for millimetre scale joints. Use signed
// distances instead of rasterising a hairline into the city basemap.
// Green and blue encode a continuous joint phase across the angle wrap.
// Alpha encodes the longitudinal joint on wide concrete paths.
const density=8,side=64,res=side*density;
const distanceByte=d=>Math.round(255*clamp(.5+d));
const sine=Uint8Array.from({length:2048},(_,i)=>Math.round(127.5+127.5*Math.sin(TAU*i/2048)));
export function writeWalk(data,roads,X,Z,left=0,top=0,right=res,bottom=res){
  if(left===0&&right===res)data.fill(0,top*res*4,bottom*res*4);
  else for(let y=top;y<bottom;y++)data.fill(0,(y*res+left)*4,(y*res+right)*4);
  for(const [kind,width,surface,name,p] of roads){
    if(surface!==1||kind===5||kind===6||kind===7||width<.72||width>12)continue;
    const half=.5*width,pad=half+.55;
    const twin=width>3.12;
    let start=0;
    // An uneven number of sections is fine. Stop the cuts at the end
    // of each continuous ramp rather than changing stride at each vertex.
    let length=0;
    for(let k=2;k<p.length;k+=2)
      length+=Math.hypot(p[k]-p[k-2],p[k+1]-p[k-1]);
    if(length<.63)continue;
    const aim=clamp(width*(twin?.515:1.),1.52,2.37);
    const pitch=2048*Math.max(1,Math.round(length/aim))/length;
    for(let k=2;k<p.length;k+=2){
      const a=p[k-2],b=p[k-1],c=p[k],d=p[k+1];
      const dx=c-a,dz=d-b,L=Math.hypot(dx,dz);
      if(!L)continue;
      const ax=dx/L,az=dz/L,along=start;
      start+=L;
      const x0=Math.max(left,Math.floor((Math.min(a,c)-pad-X)*density));
      const x1=Math.min(right,Math.ceil((Math.max(a,c)+pad-X)*density));
      const z0=Math.max(top,Math.floor((Math.min(b,d)-pad-Z)*density));
      const z1=Math.min(bottom,Math.ceil((Math.max(b,d)+pad-Z)*density));
      if(x0>=x1||z0>=z1)continue;
      for(let j=z0;j<z1;j++){
        const z=Z+(j+.5)/density-b;
        for(let i=x0;i<x1;i++){
          const x=X+(i+.5)/density-a;
          const travel=ax*x+az*z,t=clamp(travel,0,L);
          const u=x-ax*t,v=z-az*t;
          const d2=u*u+v*v;
          if(d2>pad*pad)continue;
          const index=4*(i+j*res),signed=half-Math.sqrt(d2);
          const code=distanceByte(signed);
          if(!code||code<data[index])continue;
          // Where two footprints overlap use the nearer centreline,
          // even if both distances saturate inside a wide walkway.
          const axis=distanceByte(az*x-ax*z);
          if(code===255&&data[index]===255&&Math.abs(data[index+3]-127.5)<=Math.abs(axis-127.5))continue;
          const phase=Math.round((along+travel)*pitch)&2047;
          data[index]=code;
          data[index+1]=sine[phase];
          data[index+2]=sine[(phase+512)&2047];
          data[index+3]=twin?axis:255
        }
      }
    }
  }
}

export class WalkField{
  constructor(){
    this.data=new Uint8Array(res*res*4);
    const t=this.texture=new T.DataTexture(this.data,res,res);
    t.minFilter=t.magFilter=T.LinearFilter;
    this.origin=new T.Vector2(Infinity,Infinity);
    this.u={walkField:{value:t},walkCorner:{value:this.origin},walkMix:{value:1}}
  }
  update(w,x,z){
    if(Math.abs(x-this.origin.x-side/2)<=8&&Math.abs(z-this.origin.y-side/2)<=8)return false;
    const a=Math.round(x/8)*8,b=Math.round(z/8)*8;
    const X=a-side/2,Z=b-side/2;
    const dx=(X-this.origin.x)*density,dz=(Z-this.origin.y)*density;
    // Slide the old patch by whole texels. At a normal riding pace only
    // an eight-metre strip needs new distances. Preserve the path order at
    // grid boundaries so a junction never selects a different phase.
    const roads=Array.from(w.roadsGrid.near(a,b,side/2+1)).filter(r=>r[2]===1);
    roads.sort((p,q)=>p[4][0]-q[4][0]||p[4][1]-q[4][1]||p[1]-q[1]||p[4][2]-q[4][2]||p[4][3]-q[4][3]);
    if(Math.abs(dx)<res&&Math.abs(dz)<res){
      const change=4*(dx+dz*res);
      this.data.copyWithin(Math.max(0,-change),Math.max(0,change));
      if(dz<0)writeWalk(this.data,roads,X,Z,0,0,res,-dz);
      if(dz>0)writeWalk(this.data,roads,X,Z,0,res-dz,res,res);
      const first=Math.max(0,-dz),last=res-Math.max(0,dz);
      if(dx<0)writeWalk(this.data,roads,X,Z,0,first,-dx,last);
      if(dx>0)writeWalk(this.data,roads,X,Z,res-dx,first,res,last)
    }else writeWalk(this.data,roads,X,Z);
    this.origin.set(X,Z);
    this.texture.needsUpdate=true;
    return true
  }
}


// The ordinary campus-wide splat still decides which surface has priority.
// Resolve a concrete edge more precisely where a sidewalk meets a lawn.
// Preserve drains, curb profiles, crosswalks, gravel and painted pavement.
export const walkPreamble=`
#ifdef WALK_FIELD
  uniform sampler2D walkField;
  uniform vec2 walkCorner;
  uniform float walkMix;
#endif
`;

export const walkSample=`
  float sidewalk=0.,sideCut=0.,sideSeal=0.,sideLip=0.,soilRim=0.,broom=0.;
  #ifdef WALK_FIELD
    vec2 tile=(p-walkCorner)/64.;
    vec4 stripInfo=texture2D(walkField,tile);
    float range=(1.-smoothstep(13.,22.,d))*walkMix;
    vec2 rot=stripInfo.gb*2.-1.;
    float continuous=smoothstep(.429,.863,dot(rot,rot));
    float edgeSignal=stripInfo.r-.5;
    float foot=clamp(max(length(dFdx(p)),length(dFdy(p))),.0003,.169);
    float tolerance=.00271+foot*.557;
    float noMark=range*(1.-smoothstep(.072,.282,m.g+m.b));
    float fringe=(1.-smoothstep(.12,.471,abs(m.r-.5)))*noMark;
    float hasLine=smoothstep(.018,.147,stripInfo.r);
    float grassDistance=mix((m.r-.5)*.189,edgeSignal,hasLine);
    float wear=textureLod(palette,vec3(p*.831,31.),clamp(log2(1.+143.*foot),0.,4.)).g-.5;
    grassDistance+=wear*.014;
    float border=smoothstep(-tolerance,tolerance,grassDistance);
    m.r=mix(m.r,border,fringe);
    sideLip=(1.-smoothstep(.006,.018+foot,abs(grassDistance)))*fringe;
    soilRim=(1.-smoothstep(.013,.074+foot,-grassDistance))*fringe*(1.-border);
    float influence=range*continuous*hasLine*smoothstep(-.096,.008,edgeSignal);
    sidewalk=influence*(1.-smoothstep(.12,.432,m.g+m.b));
    // Transverse cut distance from the tangential phase. Blend wider at
    // grazing angles to avoid a crawling row of subpixel seams.
    float alongCut=rot.y>.0?abs(rot.x)*.31:.35;
    float widthCut=abs(stripInfo.a-.5);
    float cutDistance=min(widthCut,alongCut);
    sideCut=(1.-smoothstep(.0011-tolerance,.0048+tolerance,cutDistance))*
      min(1.,.015/tolerance)*(1.-smoothstep(.038,.152,foot));
    sideSeal=(1.-smoothstep(.006,.024+tolerance,cutDistance))*min(1.,.033/tolerance);
    float textureScale=max(.001,foot);
    broom=(textureGrad(palette,vec3(p*vec2(1.33,3.77),31.),dFdx(p)*vec2(1.33,3.77),dFdy(p)*vec2(1.33,3.77)).r-.5)*
      (1.-smoothstep(.0017,.016,textureScale))*sidewalk;
  #endif
`;
export const walkJoints=`
  joint=mix(joint,.323*sideCut+.067*sideSeal,sidewalk);
`;
export const walkEdges=`
  // A bevel catches sunlight first. Fill the narrow shadow between the
  // slab and the turf with soil and tawny, windblown fragments.
  base=mix(base,vec3(.322,.257,.174)*(.903+detail.b*.661),soilRim*.792);
  base*=1.-sideLip*.136+.163*broom;
`;
